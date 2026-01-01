/**
 * NexusQL Database Service
 *
 * Provides access to kanji, radical, and vocabulary data stored in NexusQL.
 */

import { NexusDb } from "@nguyenetic/nexusql";
import * as path from "path";
import * as fs from "fs";
import { fileURLToPath } from "url";
import type { KanjiEntry, RadicalEntry, VocabEntry } from "../types.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, "..", "..", "data");
const DB_PATH = path.join(DATA_DIR, "japanese.db");
const IMAGES_DIR = path.join(DATA_DIR, "media", "images");
const AUDIO_DIR = path.join(DATA_DIR, "media", "audio");

// Database row types (raw from SQLite)
interface KanjiRow {
  character: string;
  stroke_count: number;
  grade: number | null;
  jlpt_level: number | null;
  frequency: number | null;
  radical_number: number | null;
  on_yomi: string | null;
  kun_yomi: string | null;
  meanings: string | null;
  stroke_svg_url: string | null;
}

interface RadicalRow {
  radical: string;
  stroke_count: number;
  meaning: string | null;
  kanji_list: string | null;
}

interface VocabRow {
  id: number;
  word: string;
  reading: string | null;
  meaning: string | null;
  jlpt_level: number | null;
  audio_filename: string | null;
  image_filename: string | null;
  example_sentence: string | null;
  example_translation: string | null;
  pitch_accent: string | null;
  frequency: number | null;
}

export class JapaneseDb {
  private db: NexusDb | null = null;

  constructor() {
    this.ensureDatabase();
  }

  private ensureDatabase(): void {
    if (!fs.existsSync(DB_PATH)) {
      throw new Error(
        `Database not found at ${DB_PATH}. Run 'npm run import-data' first.`
      );
    }
  }

  private getDb(): NexusDb {
    if (!this.db) {
      this.db = new NexusDb(DB_PATH);
    }
    return this.db;
  }

  async close(): Promise<void> {
    if (this.db) {
      await this.db.close();
      this.db = null;
    }
  }

  // =========================================================================
  // Kanji Lookups
  // =========================================================================

  async lookupKanji(character: string): Promise<KanjiEntry | null> {
    const db = this.getDb();
    const result = await db.query(
      "SELECT * FROM kanji WHERE character = $1",
      [character]
    );

    if (result.rows.length === 0) return null;

    return this.parseKanjiRow(result.rows[0] as KanjiRow);
  }

  async lookupKanjiByJlpt(level: number): Promise<KanjiEntry[]> {
    const db = this.getDb();
    const result = await db.query(
      "SELECT * FROM kanji WHERE jlpt_level = $1 ORDER BY frequency ASC",
      [level]
    );

    return (result.rows as KanjiRow[]).map((row) => this.parseKanjiRow(row));
  }

  async getKanjiForWord(word: string): Promise<KanjiEntry[]> {
    const kanjiChars = this.extractKanji(word);
    const results: KanjiEntry[] = [];

    for (const char of kanjiChars) {
      const kanji = await this.lookupKanji(char);
      if (kanji) results.push(kanji);
    }

    return results;
  }

  private parseKanjiRow(row: KanjiRow): KanjiEntry {
    return {
      character: row.character,
      stroke_count: row.stroke_count,
      grade: row.grade,
      jlpt_level: row.jlpt_level,
      frequency: row.frequency,
      radical_number: row.radical_number,
      on_yomi: row.on_yomi ? JSON.parse(row.on_yomi) : [],
      kun_yomi: row.kun_yomi ? JSON.parse(row.kun_yomi) : [],
      meanings: row.meanings ? JSON.parse(row.meanings) : [],
      stroke_svg_url: row.stroke_svg_url,
    };
  }

  // =========================================================================
  // Radical Lookups
  // =========================================================================

  async lookupRadical(radical: string): Promise<RadicalEntry | null> {
    const db = this.getDb();
    const result = await db.query(
      "SELECT * FROM radicals WHERE radical = $1",
      [radical]
    );

    if (result.rows.length === 0) return null;

    return this.parseRadicalRow(result.rows[0] as RadicalRow);
  }

  async getRadicalsForKanji(character: string): Promise<RadicalEntry[]> {
    const db = this.getDb();

    // Find radicals that contain this kanji
    const result = await db.query(
      "SELECT * FROM radicals WHERE kanji_list LIKE $1",
      [`%"${character}"%`]
    );

    return (result.rows as RadicalRow[]).map((row) => this.parseRadicalRow(row));
  }

  private parseRadicalRow(row: RadicalRow): RadicalEntry {
    return {
      radical: row.radical,
      stroke_count: row.stroke_count,
      meaning: row.meaning || "",
      kanji_list: row.kanji_list ? JSON.parse(row.kanji_list) : [],
    };
  }

  // =========================================================================
  // Vocabulary Lookups
  // =========================================================================

  async lookupVocabulary(word: string): Promise<VocabEntry | null> {
    const db = this.getDb();
    const result = await db.query(
      "SELECT * FROM vocabulary WHERE word = $1",
      [word]
    );

    if (result.rows.length === 0) return null;

    return this.parseVocabRow(result.rows[0] as VocabRow);
  }

  async searchVocabulary(query: string, limit: number = 10): Promise<VocabEntry[]> {
    const db = this.getDb();
    const searchPattern = `%${query}%`;
    const result = await db.query(
      "SELECT * FROM vocabulary WHERE word LIKE $1 OR reading LIKE $2 OR meaning LIKE $3 LIMIT $4",
      [searchPattern, searchPattern, searchPattern, limit]
    );

    return (result.rows as VocabRow[]).map((row) => this.parseVocabRow(row));
  }

  async getVocabularyByJlpt(level: number, limit: number = 100): Promise<VocabEntry[]> {
    const db = this.getDb();
    const result = await db.query(
      "SELECT * FROM vocabulary WHERE jlpt_level = $1 ORDER BY frequency ASC LIMIT $2",
      [level, limit]
    );

    return (result.rows as VocabRow[]).map((row) => this.parseVocabRow(row));
  }

  private parseVocabRow(row: VocabRow): VocabEntry {
    return {
      id: row.id,
      word: row.word,
      reading: row.reading,
      meaning: row.meaning,
      jlpt_level: row.jlpt_level,
      audio_path: row.audio_filename
        ? path.join(AUDIO_DIR, row.audio_filename)
        : null,
      image_path: row.image_filename
        ? path.join(IMAGES_DIR, row.image_filename)
        : null,
      example_sentence: row.example_sentence,
      example_translation: row.example_translation,
      pitch_accent: row.pitch_accent,
      frequency: row.frequency,
    };
  }

  // =========================================================================
  // Stroke Order
  // =========================================================================

  async getStrokeOrderSvgUrl(character: string): Promise<string | null> {
    const kanji = await this.lookupKanji(character);
    return kanji?.stroke_svg_url ?? null;
  }

  async fetchStrokeOrderSvg(character: string): Promise<string | null> {
    const url = await this.getStrokeOrderSvgUrl(character);
    if (!url) return null;

    try {
      const response = await fetch(url);
      if (!response.ok) return null;
      return await response.text();
    } catch {
      return null;
    }
  }

  // =========================================================================
  // Media Paths
  // =========================================================================

  getImagePath(filename: string): string | null {
    const imagePath = path.join(IMAGES_DIR, filename);
    return fs.existsSync(imagePath) ? imagePath : null;
  }

  getAudioPath(filename: string): string | null {
    const audioPath = path.join(AUDIO_DIR, filename);
    return fs.existsSync(audioPath) ? audioPath : null;
  }

  hasImage(filename: string): boolean {
    return fs.existsSync(path.join(IMAGES_DIR, filename));
  }

  hasAudio(filename: string): boolean {
    return fs.existsSync(path.join(AUDIO_DIR, filename));
  }

  // =========================================================================
  // Utility Functions
  // =========================================================================

  extractKanji(text: string): string[] {
    // Kanji Unicode range: U+4E00 to U+9FFF (CJK Unified Ideographs)
    const kanjiRegex = /[\u4e00-\u9fff]/g;
    const matches = text.match(kanjiRegex);
    return matches ? [...new Set(matches)] : [];
  }

  isKanji(char: string): boolean {
    const code = char.charCodeAt(0);
    return code >= 0x4e00 && code <= 0x9fff;
  }

  isHiragana(char: string): boolean {
    const code = char.charCodeAt(0);
    return code >= 0x3040 && code <= 0x309f;
  }

  isKatakana(char: string): boolean {
    const code = char.charCodeAt(0);
    return code >= 0x30a0 && code <= 0x30ff;
  }

  // =========================================================================
  // JapanesePod101 Audio URL
  // =========================================================================

  generateJapanesePod101Url(word: string, reading?: string): string {
    // JapanesePod101 audio URL format
    const kana = reading || word;
    return `https://assets.languagepod101.com/dictionary/japanese/audiomp3.php?kanji=${encodeURIComponent(word)}&kana=${encodeURIComponent(kana)}`;
  }

  // =========================================================================
  // Statistics
  // =========================================================================

  async getStats(): Promise<{ kanji: number; radicals: number; vocabulary: number }> {
    const db = this.getDb();

    const kanjiResult = await db.query("SELECT COUNT(*) as count FROM kanji");
    const radicalResult = await db.query("SELECT COUNT(*) as count FROM radicals");
    const vocabResult = await db.query("SELECT COUNT(*) as count FROM vocabulary");

    return {
      kanji: (kanjiResult.rows[0] as { count: number }).count,
      radicals: (radicalResult.rows[0] as { count: number }).count,
      vocabulary: (vocabResult.rows[0] as { count: number }).count,
    };
  }
}

// Singleton instance
let instance: JapaneseDb | null = null;

export function getJapaneseDb(): JapaneseDb {
  if (!instance) {
    instance = new JapaneseDb();
  }
  return instance;
}

export async function closeJapaneseDb(): Promise<void> {
  if (instance) {
    await instance.close();
    instance = null;
  }
}
