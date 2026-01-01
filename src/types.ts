/**
 * Shared TypeScript Types
 *
 * Common types used across the MCP server.
 */

import { z } from "zod";

// ============================================================================
// Response Format
// ============================================================================

export const ResponseFormatSchema = z.enum(["markdown", "json"]).default("markdown");
export type ResponseFormat = z.infer<typeof ResponseFormatSchema>;

// ============================================================================
// Anki Types
// ============================================================================

/**
 * Note information returned by AnkiConnect
 */
export interface AnkiNoteInfo {
  noteId: number;
  modelName: string;
  tags: string[];
  fields: Record<string, { value: string; order: number }>;
  cards: number[];
}

/**
 * Deck statistics from AnkiConnect
 */
export interface DeckStats {
  deck_id: number;
  name: string;
  new_count: number;
  learn_count: number;
  review_count: number;
  total_in_deck: number;
}

/**
 * Note to add to Anki
 */
export interface AnkiNote {
  deckName: string;
  modelName: string;
  fields: Record<string, string>;
  tags: string[];
  options: {
    allowDuplicate: boolean;
    duplicateScope: string;
  };
  audio?: Array<{
    url: string;
    filename: string;
    fields: string[];
  }>;
  picture?: Array<{
    url?: string;
    path?: string;
    filename: string;
    fields: string[];
  }>;
}

// ============================================================================
// Japanese Vocabulary Types
// ============================================================================

/**
 * Input for adding a single Japanese vocabulary card
 */
export const AddJapaneseVocabSchema = z.object({
  deck_name: z.string().min(1).max(200).describe("Name of the deck to add the card to"),
  model_name: z.string().min(1).max(200).describe("Name of the note model to use"),
  word: z.string().min(1).max(100).describe("The Japanese word in kanji or kana"),
  reading: z.string().min(1).max(100).describe("The reading in hiragana"),
  meaning: z.string().min(1).max(500).describe("English meaning/translation"),
  front_field: z.string().min(1).max(100).default("Front").describe("Name of the front field"),
  back_field: z.string().min(1).max(100).default("Back").describe("Name of the back field"),
  example_sentence: z.string().max(1000).optional().describe("Optional example sentence in Japanese"),
  example_translation: z.string().max(1000).optional().describe("Optional English translation"),
  pitch_accent: z.string().max(50).optional().describe("Pitch accent pattern"),
  part_of_speech: z.string().max(100).optional().describe("Part of speech"),
  jlpt_level: z.string().regex(/^N[1-5]$/).optional().describe("JLPT level (N1-N5)"),
  tags: z.array(z.string()).max(20).default([]).describe("Tags to add to the card"),
  add_audio: z.boolean().default(true).describe("Whether to add audio pronunciation"),
  audio_field: z.string().optional().describe("Field name to add audio to"),
  allow_duplicate: z.boolean().default(false).describe("Whether to allow duplicates"),
});

export type AddJapaneseVocabInput = z.infer<typeof AddJapaneseVocabSchema>;

/**
 * Word data for bulk vocabulary import
 */
export const BulkWordSchema = z.object({
  word: z.string().min(1),
  reading: z.string().min(1),
  meaning: z.string().min(1),
  example_sentence: z.string().optional(),
  example_translation: z.string().optional(),
  pitch_accent: z.string().optional(),
  part_of_speech: z.string().optional(),
  jlpt_level: z.string().optional(),
  tags: z.array(z.string()).optional(),
});

export type BulkWord = z.infer<typeof BulkWordSchema>;

/**
 * Input for bulk vocabulary import
 */
export const AddBulkVocabSchema = z.object({
  deck_name: z.string().min(1).max(200).describe("Name of the deck to add cards to"),
  model_name: z.string().min(1).max(200).describe("Name of the note model to use"),
  front_field: z.string().default("Front").describe("Name of the front field"),
  back_field: z.string().default("Back").describe("Name of the back field"),
  words: z.array(BulkWordSchema).min(1).max(100).describe("List of word objects"),
  add_audio: z.boolean().default(true).describe("Whether to add audio"),
  audio_field: z.string().optional().describe("Field name for audio"),
  allow_duplicate: z.boolean().default(false).describe("Whether to allow duplicates"),
});

export type AddBulkVocabInput = z.infer<typeof AddBulkVocabSchema>;

// ============================================================================
// Database Types (NexusQL)
// ============================================================================

/**
 * Kanji entry from the database
 */
export interface KanjiEntry {
  character: string;
  stroke_count: number;
  grade: number | null;
  jlpt_level: number | null;
  frequency: number | null;
  radical_number: number | null;
  on_yomi: string[];
  kun_yomi: string[];
  meanings: string[];
  stroke_svg_url: string | null;
}

/**
 * Radical entry from the database
 */
export interface RadicalEntry {
  radical: string;
  stroke_count: number;
  meaning: string;
  kanji_list: string[];
}

/**
 * Vocabulary entry from the database (Kaishi 1.5k)
 */
export interface VocabEntry {
  id: number;
  word: string;
  reading: string | null;
  meaning: string | null;
  jlpt_level: number | null;
  audio_path: string | null;
  image_path: string | null;
  example_sentence: string | null;
  example_translation: string | null;
  pitch_accent: string | null;
  frequency: number | null;
}

/**
 * Semantic search result with similarity score
 */
export interface SemanticSearchResult extends VocabEntry {
  similarity: number;
}

// ============================================================================
// Easy Card Creation Types
// ============================================================================

/**
 * Input for easy Japanese card creation
 */
export const CreateJapaneseCardSchema = z.object({
  word: z.string().min(1).max(100).describe("The Japanese word (kanji or kana)"),
  meaning: z.string().min(1).max(500).describe("English meaning/translation"),
  reading: z.string().max(100).optional().describe("Reading in hiragana (auto-detected if omitted for kanji)"),
  deck_name: z.string().default("Japanese").describe("Deck name (default: Japanese)"),
  pitch_accent: z.string().max(50).optional().describe("Pitch accent pattern (e.g., LH, HLL)"),
  example_sentence: z.string().max(1000).optional().describe("Example sentence in Japanese"),
  example_translation: z.string().max(1000).optional().describe("English translation of example"),
  picture_url: z.string().url().optional().describe("Custom image URL (overrides Kaishi image)"),
  add_audio: z.boolean().default(true).describe("Add JapanesePod101 audio"),
  add_stroke_animation: z.boolean().default(true).describe("Add kanji stroke order animation"),
  add_kaishi_image: z.boolean().default(true).describe("Use Kaishi 1.5k image if available"),
  tags: z.array(z.string()).max(20).default([]).describe("Tags to add to the card"),
});

export type CreateJapaneseCardInput = z.infer<typeof CreateJapaneseCardSchema>;

/**
 * Input for semantic vocabulary search
 */
export const FindSimilarVocabSchema = z.object({
  meaning: z.string().min(1).max(200).describe("English meaning to search for"),
  limit: z.number().min(1).max(50).default(10).describe("Maximum results to return"),
});

export type FindSimilarVocabInput = z.infer<typeof FindSimilarVocabSchema>;

/**
 * Input for kanji lookup
 */
export const LookupKanjiSchema = z.object({
  character: z.string().length(1).describe("Single kanji character to look up"),
});

export type LookupKanjiInput = z.infer<typeof LookupKanjiSchema>;

// ============================================================================
// Gojun Data Types (for import)
// ============================================================================

/**
 * Kanji data structure from gojun kanji.json
 */
export interface GojunKanji {
  c: string;           // character
  sc: number;          // stroke count
  g?: number;          // grade
  jlpt?: number;       // JLPT level
  frq?: number;        // frequency
  rad?: number;        // radical number
  on?: string[];       // on'yomi readings
  kun?: string[];      // kun'yomi readings
  m?: string[];        // meanings
}

/**
 * Radical-kanji mapping from gojun radical-kanji.json
 */
export interface GojunRadicalKanji {
  [radical: string]: {
    sc: number;        // stroke count
    m: string;         // meaning
    k: string[];       // kanji list
  };
}
