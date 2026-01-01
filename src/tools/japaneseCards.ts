/**
 * Japanese Cards Tool
 *
 * Easy card creation with auto-enrichment from NexusQL database.
 * Features:
 * - Auto-fetch kanji details (strokes, radicals, JLPT)
 * - Stroke order animations from KanjiVG
 * - JapanesePod101 audio
 * - Kaishi 1.5k images
 * - Semantic vocabulary search
 */

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { ankiRequest } from "../lib/ankiConnect.js";
import { getJapaneseDb } from "../lib/nexusDb.js";
import {
  JAPANESE_MODEL_NAME,
  ensureJapaneseModel,
  buildKanjiDetailsHtml,
} from "../lib/ankiModels.js";
import {
  CreateJapaneseCardSchema,
  FindSimilarVocabSchema,
  LookupKanjiSchema,
} from "../types.js";

export function registerJapaneseCardTools(server: McpServer): void {
  // =========================================================================
  // Easy Japanese Card Creation
  // =========================================================================
  server.tool(
    "anki_create_japanese_card",
    "Create a Japanese vocabulary card with auto-enrichment. Just provide the word and meaning - kanji details, audio, and images are auto-fetched.",
    CreateJapaneseCardSchema.shape,
    async (args) => {
      try {
        const input = CreateJapaneseCardSchema.parse(args);
        const db = getJapaneseDb();

        // Ensure the Japanese model exists
        await ensureJapaneseModel();

        // Ensure deck exists
        await ankiRequest("createDeck", { deck: input.deck_name });

        // Get vocabulary info from Kaishi if available
        const vocabEntry = await db.lookupVocabulary(input.word);

        // Use provided reading or get from vocab entry
        const reading = input.reading || vocabEntry?.reading || "";

        // Get kanji details for the word
        let kanjiDetailsHtml = "";
        if (input.add_stroke_animation) {
          const kanjiChars = db.extractKanji(input.word);
          const kanjiData = [];

          for (const char of kanjiChars) {
            const kanji = await db.lookupKanji(char);
            const radicals = await db.getRadicalsForKanji(char);
            kanjiData.push({
              character: char,
              strokeCount: kanji?.stroke_count ?? 0,
              jlptLevel: kanji?.jlpt_level ?? null,
              meanings: kanji?.meanings ?? [],
              onYomi: kanji?.on_yomi ?? [],
              kunYomi: kanji?.kun_yomi ?? [],
              radicals: radicals.map((r) => r.radical),
              strokeSvgUrl: kanji?.stroke_svg_url ?? null,
            });
          }
          kanjiDetailsHtml = buildKanjiDetailsHtml(kanjiData);
        }

        // Determine JLPT level
        let jlptLevel = "";
        if (vocabEntry?.jlpt_level) {
          jlptLevel = `n${vocabEntry.jlpt_level}`;
        } else {
          // Try to infer from kanji
          const kanjiChars = db.extractKanji(input.word);
          for (const char of kanjiChars) {
            const kanji = await db.lookupKanji(char);
            if (kanji?.jlpt_level) {
              jlptLevel = `n${kanji.jlpt_level}`;
              break;
            }
          }
        }

        // Build note fields
        const fields: Record<string, string> = {
          Expression: input.word,
          Reading: reading,
          Meaning: input.meaning,
          PitchAccent: input.pitch_accent || vocabEntry?.pitch_accent || "",
          JLPTLevel: jlptLevel,
          ExampleSentence:
            input.example_sentence || vocabEntry?.example_sentence || "",
          ExampleTranslation:
            input.example_translation ||
            vocabEntry?.example_translation ||
            "",
          KanjiDetails: kanjiDetailsHtml,
          Picture: "",
          Audio: "",
        };

        // Build note object
        const note: {
          deckName: string;
          modelName: string;
          fields: Record<string, string>;
          tags: string[];
          options: { allowDuplicate: boolean; duplicateScope: string };
          audio?: Array<{ url: string; filename: string; fields: string[] }>;
          picture?: Array<{
            url?: string;
            path?: string;
            filename: string;
            fields: string[];
          }>;
        } = {
          deckName: input.deck_name,
          modelName: JAPANESE_MODEL_NAME,
          fields,
          tags: [...input.tags],
          options: {
            allowDuplicate: false,
            duplicateScope: "deck",
          },
        };

        // Add JLPT tag if available
        if (jlptLevel) {
          note.tags.push(jlptLevel.toUpperCase());
        }

        // Add audio
        if (input.add_audio) {
          // Check for Kaishi audio first
          if (vocabEntry?.audio_path) {
            note.picture = note.picture || [];
            // Use local audio file from Kaishi
            const audioFilename = vocabEntry.audio_path.split(/[/\\]/).pop()!;
            note.audio = [
              {
                url: "", // Will use path instead
                filename: audioFilename,
                fields: ["Audio"],
              },
            ];
            // Actually we need to use the path for local files
            // AnkiConnect supports "path" for local files
            note.audio = undefined;
            fields.Audio = `[sound:${audioFilename}]`;
          } else {
            // Use JapanesePod101 audio
            const audioUrl = db.generateJapanesePod101Url(input.word, reading);
            const audioFilename = `jpod_${input.word}_${reading || input.word}.mp3`;
            note.audio = [
              {
                url: audioUrl,
                filename: audioFilename,
                fields: ["Audio"],
              },
            ];
          }
        }

        // Add picture
        if (input.add_kaishi_image && vocabEntry?.image_path) {
          // Use Kaishi image (local file)
          const imageFilename = vocabEntry.image_path.split(/[/\\]/).pop()!;
          note.picture = [
            {
              path: vocabEntry.image_path,
              filename: imageFilename,
              fields: ["Picture"],
            },
          ];
        } else if (input.picture_url) {
          // Use custom URL
          const urlParts = input.picture_url.split("/");
          const imageFilename = urlParts[urlParts.length - 1] || `${input.word}.jpg`;
          note.picture = [
            {
              url: input.picture_url,
              filename: imageFilename,
              fields: ["Picture"],
            },
          ];
        }

        // Add the note
        const noteId = await ankiRequest("addNote", { note });

        // Build response
        const kanjiInfo = await db.getKanjiForWord(input.word);
        const response = {
          success: true,
          noteId,
          word: input.word,
          reading,
          meaning: input.meaning,
          deck: input.deck_name,
          jlptLevel: jlptLevel || "unknown",
          kanjiCount: kanjiInfo.length,
          hasAudio: input.add_audio,
          hasImage: !!(
            (input.add_kaishi_image && vocabEntry?.image_path) ||
            input.picture_url
          ),
          hasStrokeAnimation: input.add_stroke_animation && kanjiInfo.length > 0,
        };

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(response, null, 2),
            },
          ],
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return {
          content: [{ type: "text", text: `Error creating card: ${message}` }],
          isError: true,
        };
      }
    }
  );

  // =========================================================================
  // Kanji Lookup
  // =========================================================================
  server.tool(
    "anki_lookup_kanji",
    "Look up detailed information about a kanji character including strokes, radicals, readings, and meanings.",
    LookupKanjiSchema.shape,
    async (args) => {
      try {
        const input = LookupKanjiSchema.parse(args);
        const db = getJapaneseDb();

        const kanji = await db.lookupKanji(input.character);
        if (!kanji) {
          return {
            content: [
              {
                type: "text",
                text: `Kanji "${input.character}" not found in database.`,
              },
            ],
            isError: true,
          };
        }

        const radicals = await db.getRadicalsForKanji(input.character);

        const response = {
          character: kanji.character,
          strokeCount: kanji.stroke_count,
          grade: kanji.grade,
          jlptLevel: kanji.jlpt_level ? `N${kanji.jlpt_level}` : null,
          frequency: kanji.frequency,
          meanings: kanji.meanings,
          onYomi: kanji.on_yomi,
          kunYomi: kanji.kun_yomi,
          radicals: radicals.map((r) => ({
            radical: r.radical,
            meaning: r.meaning,
            strokeCount: r.stroke_count,
          })),
          strokeOrderUrl: kanji.stroke_svg_url,
        };

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(response, null, 2),
            },
          ],
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return {
          content: [{ type: "text", text: `Error looking up kanji: ${message}` }],
          isError: true,
        };
      }
    }
  );

  // =========================================================================
  // Find Similar Vocabulary (Semantic Search placeholder)
  // =========================================================================
  server.tool(
    "anki_find_similar_vocab",
    "Search for vocabulary words by meaning. Returns words from the Kaishi 1.5k deck that match the search query.",
    FindSimilarVocabSchema.shape,
    async (args) => {
      try {
        const input = FindSimilarVocabSchema.parse(args);
        const db = getJapaneseDb();

        // For now, use simple text search
        // TODO: Implement vector embeddings for true semantic search
        const results = await db.searchVocabulary(input.meaning, input.limit);

        const response = {
          query: input.meaning,
          count: results.length,
          results: results.map((v) => ({
            word: v.word,
            reading: v.reading,
            meaning: v.meaning,
            jlptLevel: v.jlpt_level ? `N${v.jlpt_level}` : null,
            hasImage: !!v.image_path,
            hasAudio: !!v.audio_path,
          })),
        };

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(response, null, 2),
            },
          ],
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return {
          content: [
            { type: "text", text: `Error searching vocabulary: ${message}` },
          ],
          isError: true,
        };
      }
    }
  );

  // =========================================================================
  // Get Database Stats
  // =========================================================================
  server.tool(
    "anki_japanese_db_stats",
    "Get statistics about the Japanese vocabulary database (kanji, radicals, vocabulary counts).",
    {},
    async () => {
      try {
        const db = getJapaneseDb();
        const stats = await db.getStats();

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(
                {
                  kanjiCount: stats.kanji,
                  radicalCount: stats.radicals,
                  vocabularyCount: stats.vocabulary,
                  description:
                    "Database contains kanji from KANJIDIC, radicals from KRADFILE, and vocabulary from Kaishi 1.5k deck.",
                },
                null,
                2
              ),
            },
          ],
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return {
          content: [{ type: "text", text: `Error getting stats: ${message}` }],
          isError: true,
        };
      }
    }
  );

  // =========================================================================
  // Create Japanese Model
  // =========================================================================
  server.tool(
    "anki_create_japanese_model",
    "Create the Japanese vocabulary note model with stroke animation CSS. Call this before creating cards if the model doesn't exist.",
    {},
    async () => {
      try {
        await ensureJapaneseModel();

        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                success: true,
                modelName: JAPANESE_MODEL_NAME,
                fields: [
                  "Expression",
                  "Reading",
                  "Meaning",
                  "PitchAccent",
                  "JLPTLevel",
                  "ExampleSentence",
                  "ExampleTranslation",
                  "KanjiDetails",
                  "Picture",
                  "Audio",
                ],
                features: [
                  "Stroke order animations",
                  "Radical tags",
                  "JLPT badges",
                  "Pitch accent display",
                  "Example sentences",
                  "Night mode support",
                ],
              }, null, 2),
            },
          ],
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return {
          content: [{ type: "text", text: `Error creating model: ${message}` }],
          isError: true,
        };
      }
    }
  );
}
