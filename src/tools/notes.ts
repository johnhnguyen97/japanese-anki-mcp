/**
 * Note Tools
 *
 * Tools for managing Anki notes: add, search, update, delete, manage tags.
 */

import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { ankiRequest } from "../lib/ankiConnect.js";
import {
  formatFurigana,
  generateAudioUrl,
  generateAudioFilename,
  buildBackContent,
  buildTags,
} from "../lib/japanese.js";
import {
  ResponseFormatSchema,
  AddJapaneseVocabSchema,
  AddBulkVocabSchema,
  type AnkiNoteInfo,
  type AnkiNote,
} from "../types.js";

/**
 * Register note tools with the MCP server
 */
export function registerNoteTools(server: McpServer): void {
  // Add single Japanese vocabulary card
  server.tool(
    "anki_add_japanese_vocab",
    "Add a Japanese vocabulary card with optional audio and furigana.",
    AddJapaneseVocabSchema.shape,
    async (params) => {
      try {
        const {
          deck_name,
          model_name,
          word,
          reading,
          meaning,
          front_field,
          back_field,
          example_sentence,
          example_translation,
          pitch_accent,
          part_of_speech,
          jlpt_level,
          tags,
          add_audio,
          audio_field,
          allow_duplicate,
        } = params;

        // Build front content with furigana
        const frontContent = formatFurigana(word, reading);

        // Build back content
        const backContent = buildBackContent({
          meaning,
          partOfSpeech: part_of_speech,
          pitchAccent: pitch_accent,
          jlptLevel: jlpt_level,
          exampleSentence: example_sentence,
          exampleTranslation: example_translation,
        });

        // Build tags
        const cardTags = buildTags(tags ?? [], jlpt_level);

        // Build note
        const note: AnkiNote = {
          deckName: deck_name,
          modelName: model_name,
          fields: {
            [front_field]: frontContent,
            [back_field]: backContent,
          },
          tags: cardTags,
          options: {
            allowDuplicate: allow_duplicate,
            duplicateScope: "deck",
          },
        };

        // Add audio if requested
        if (add_audio) {
          const targetField = audio_field ?? front_field;
          note.audio = [
            {
              url: generateAudioUrl(word, reading),
              filename: generateAudioFilename(word, reading),
              fields: [targetField],
            },
          ];
        }

        const noteId = await ankiRequest<number | null>("addNote", { note });

        if (noteId) {
          return {
            content: [
              {
                type: "text",
                text: [
                  "Card added successfully!",
                  "",
                  `**Note ID:** ${noteId}`,
                  `**Word:** ${word} (${reading})`,
                  `**Meaning:** ${meaning}`,
                  `**Deck:** ${deck_name}`,
                  `**Tags:** ${cardTags.join(", ")}`,
                ].join("\n"),
              },
            ],
          };
        } else {
          return {
            content: [
              {
                type: "text",
                text: "Failed to add card. It might be a duplicate.",
              },
            ],
            isError: true,
          };
        }
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Error adding card: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
          isError: true,
        };
      }
    }
  );

  // Add multiple vocabulary cards
  server.tool(
    "anki_add_bulk_vocab",
    "Add multiple Japanese vocabulary cards at once.",
    AddBulkVocabSchema.shape,
    async (params) => {
      try {
        const {
          deck_name,
          model_name,
          front_field,
          back_field,
          words,
          add_audio,
          audio_field,
          allow_duplicate,
        } = params;

        const notes: AnkiNote[] = [];

        for (const wordData of words) {
          const { word, reading, meaning } = wordData;

          if (!word || !reading || !meaning) continue;

          const frontContent = formatFurigana(word, reading);
          const backContent = buildBackContent({
            meaning,
            partOfSpeech: wordData.part_of_speech,
            pitchAccent: wordData.pitch_accent,
            jlptLevel: wordData.jlpt_level,
            exampleSentence: wordData.example_sentence,
            exampleTranslation: wordData.example_translation,
          });

          const cardTags = buildTags(
            wordData.tags ?? [],
            wordData.jlpt_level
          );

          const note: AnkiNote = {
            deckName: deck_name,
            modelName: model_name,
            fields: {
              [front_field]: frontContent,
              [back_field]: backContent,
            },
            tags: cardTags,
            options: {
              allowDuplicate: allow_duplicate,
              duplicateScope: "deck",
            },
          };

          if (add_audio) {
            const targetField = audio_field ?? front_field;
            note.audio = [
              {
                url: generateAudioUrl(word, reading),
                filename: generateAudioFilename(word, reading),
                fields: [targetField],
              },
            ];
          }

          notes.push(note);
        }

        if (notes.length === 0) {
          return {
            content: [{ type: "text", text: "No valid words provided." }],
            isError: true,
          };
        }

        const results = await ankiRequest<(number | null)[]>("addNotes", {
          notes,
        });

        const successes = results.filter((id) => id !== null);
        const failures = results.length - successes.length;

        const lines = [
          "## Bulk Add Results",
          "",
          `**Successfully added:** ${successes.length} card(s)`,
          `**Failed (duplicates or errors):** ${failures}`,
          "",
          "### Added Cards:",
        ];

        words.forEach((wordData, i) => {
          const noteId = results[i];
          if (noteId) {
            lines.push(
              `- ${wordData.word} (${wordData.reading}) - ID: ${noteId}`
            );
          } else {
            lines.push(`- ${wordData.word} (${wordData.reading}) - Failed`);
          }
        });

        return {
          content: [{ type: "text", text: lines.join("\n") }],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Error adding cards: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
          isError: true,
        };
      }
    }
  );

  // Search notes
  server.tool(
    "anki_search_notes",
    "Search for notes using Anki's search syntax (e.g., 'deck:Japanese', 'tag:N5', 'added:7').",
    {
      query: z
        .string()
        .min(1)
        .max(500)
        .describe("Anki search query"),
      limit: z
        .number()
        .int()
        .min(1)
        .max(100)
        .default(20)
        .describe("Maximum number of results"),
      response_format: ResponseFormatSchema,
    },
    async ({ query, limit, response_format }) => {
      try {
        const noteIds = await ankiRequest<number[]>("findNotes", { query });

        if (noteIds.length === 0) {
          return {
            content: [
              { type: "text", text: `No notes found matching: ${query}` },
            ],
          };
        }

        const limitedIds = noteIds.slice(0, limit);
        const notesInfo = await ankiRequest<AnkiNoteInfo[]>("notesInfo", {
          notes: limitedIds,
        });

        if (response_format === "json") {
          return {
            content: [
              { type: "text", text: JSON.stringify(notesInfo, null, 2) },
            ],
          };
        }

        const lines = [
          `## Search Results for: ${query}`,
          "",
          `Found ${noteIds.length} note(s), showing ${limitedIds.length}`,
          "",
        ];

        for (const note of notesInfo) {
          lines.push(`### Note ID: ${note.noteId}`);
          lines.push(`**Model:** ${note.modelName}`);
          lines.push(
            `**Tags:** ${note.tags.length > 0 ? note.tags.join(", ") : "None"}`
          );
          lines.push("**Fields:**");
          for (const [fieldName, fieldData] of Object.entries(note.fields)) {
            let value = fieldData.value;
            if (value.length > 100) value = value.slice(0, 100) + "...";
            // Strip HTML for display
            value = value.replace(/<[^>]*>/g, "");
            lines.push(`  - ${fieldName}: ${value}`);
          }
          lines.push("");
        }

        return {
          content: [{ type: "text", text: lines.join("\n") }],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Error searching notes: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
          isError: true,
        };
      }
    }
  );

  // Get note info
  server.tool(
    "anki_get_note_info",
    "Get detailed information about specific notes.",
    {
      note_ids: z
        .array(z.number().int().positive())
        .min(1)
        .max(50)
        .describe("List of note IDs"),
      response_format: ResponseFormatSchema,
    },
    async ({ note_ids, response_format }) => {
      try {
        const notesInfo = await ankiRequest<AnkiNoteInfo[]>("notesInfo", {
          notes: note_ids,
        });

        if (response_format === "json") {
          return {
            content: [
              { type: "text", text: JSON.stringify(notesInfo, null, 2) },
            ],
          };
        }

        const lines = ["## Note Information", ""];

        for (const note of notesInfo) {
          lines.push(`### Note ID: ${note.noteId}`);
          lines.push(`**Model:** ${note.modelName}`);
          lines.push(
            `**Tags:** ${note.tags.length > 0 ? note.tags.join(", ") : "None"}`
          );
          lines.push(`**Cards:** ${note.cards.join(", ")}`);
          lines.push("**Fields:**");
          for (const [fieldName, fieldData] of Object.entries(note.fields)) {
            lines.push(`  - **${fieldName}:** ${fieldData.value}`);
          }
          lines.push("");
        }

        return {
          content: [{ type: "text", text: lines.join("\n") }],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Error getting note info: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
          isError: true,
        };
      }
    }
  );

  // Update note
  server.tool(
    "anki_update_note",
    "Update the fields of an existing note.",
    {
      note_id: z.number().int().positive().describe("ID of the note to update"),
      fields: z
        .record(z.string())
        .describe("Dictionary of field names to new values"),
    },
    async ({ note_id, fields }) => {
      try {
        await ankiRequest("updateNoteFields", {
          note: { id: note_id, fields },
        });

        return {
          content: [
            { type: "text", text: `Note ${note_id} updated successfully!` },
          ],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Error updating note: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
          isError: true,
        };
      }
    }
  );

  // Delete notes
  server.tool(
    "anki_delete_notes",
    "Delete notes and their associated cards. Warning: This is permanent!",
    {
      note_ids: z
        .array(z.number().int().positive())
        .min(1)
        .max(100)
        .describe("List of note IDs to delete"),
    },
    async ({ note_ids }) => {
      try {
        await ankiRequest("deleteNotes", { notes: note_ids });

        return {
          content: [
            {
              type: "text",
              text: `Deleted ${note_ids.length} note(s) successfully.`,
            },
          ],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Error deleting notes: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
          isError: true,
        };
      }
    }
  );

  // Manage tags
  server.tool(
    "anki_manage_tags",
    "Add or remove tags from notes.",
    {
      note_ids: z
        .array(z.number().int().positive())
        .min(1)
        .max(100)
        .describe("List of note IDs to modify"),
      tags: z.string().min(1).max(500).describe("Space-separated list of tags"),
      action: z
        .enum(["add", "remove"])
        .describe("'add' to add tags or 'remove' to remove tags"),
    },
    async ({ note_ids, tags, action }) => {
      try {
        const ankiAction = action === "add" ? "addTags" : "removeTags";
        await ankiRequest(ankiAction, { notes: note_ids, tags });

        const verb = action === "add" ? "Added" : "Removed";
        return {
          content: [
            {
              type: "text",
              text: `${verb} tags '${tags}' for ${note_ids.length} note(s).`,
            },
          ],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Error managing tags: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
          isError: true,
        };
      }
    }
  );
}
