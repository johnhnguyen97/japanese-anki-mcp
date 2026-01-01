#!/usr/bin/env tsx
/**
 * Import Data Script
 *
 * Imports kanji data from gojun project and extracts media from Kaishi 1.5k deck
 * into the NexusQL database.
 */

import { NexusDb } from "@nguyenetic/nexusql";
import AdmZip from "adm-zip";
import * as fs from "fs";
import * as path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Paths
const PROJECT_ROOT = path.resolve(__dirname, "..");
const DATA_DIR = path.join(PROJECT_ROOT, "data");
const DB_PATH = path.join(DATA_DIR, "japanese.db");
const MEDIA_DIR = path.join(DATA_DIR, "media");
const IMAGES_DIR = path.join(MEDIA_DIR, "images");
const AUDIO_DIR = path.join(MEDIA_DIR, "audio");

// Source data paths
const GOJUN_DATA_DIR = "C:/Users/jnguyen/Documents/Work/Website/gojun/dist/data";
const KANJI_JSON_PATH = path.join(GOJUN_DATA_DIR, "kanji.json");
const RADICAL_JSON_PATH = path.join(GOJUN_DATA_DIR, "radical-kanji.json");
const KAISHI_APKG_PATH = path.join(PROJECT_ROOT, "Kaishi_15k_-_Basic_Japanese_Vocabulary.apkg");

// Gojun data types
interface GojunKanjiEntry {
  c: string;      // character
  s: number;      // stroke count
  g?: number;     // grade
  j?: number;     // JLPT level
  f?: number;     // frequency
  r?: number;     // radical number
  o?: string[];   // on'yomi
  k?: string[];   // kun'yomi
  m?: string[];   // meanings
  n?: string[];   // nanori (name readings)
}

interface GojunKanjiData {
  version: string;
  count: number;
  data: GojunKanjiEntry[];
}

interface GojunRadicalEntry {
  sc: number;     // stroke count
  m: string;      // meaning
  k: string[];    // kanji list
}

interface GojunRadicalData {
  version: string;
  radicalCount: number;
  kanjiCount: number;
  radicalToKanji: Record<string, GojunRadicalEntry>;
}

// Anki note structure from Kaishi
interface AnkiNote {
  id: number;
  guid: string;
  mid: number;
  mod: number;
  usn: number;
  tags: string;
  flds: string;
  sfld: string;
  csum: number;
  flags: number;
  data: string;
}

async function main() {
  console.log("=== Japanese Anki MCP Data Import ===\n");

  // Ensure directories exist
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(IMAGES_DIR, { recursive: true });
  fs.mkdirSync(AUDIO_DIR, { recursive: true });

  // Remove existing database if present (NexusQL creates a directory)
  if (fs.existsSync(DB_PATH)) {
    console.log("Removing existing database...");
    fs.rmSync(DB_PATH, { recursive: true, force: true });
  }

  // Initialize NexusQL database
  console.log("Initializing NexusQL database...");
  const db = new NexusDb(DB_PATH);

  try {
    // Create tables
    await createTables(db);

    // Import kanji data
    await importKanjiData(db);

    // Import radical data
    await importRadicalData(db);

    // Extract Kaishi media and import vocabulary
    await importKaishiData(db);

    console.log("\n=== Import Complete ===");

    // Print summary
    await printSummary(db);

  } finally {
    await db.close();
  }
}

async function createTables(db: NexusDb) {
  console.log("\nCreating database tables...");

  // Kanji table
  await db.execute(`
    CREATE TABLE IF NOT EXISTS kanji (
      character TEXT PRIMARY KEY,
      stroke_count INTEGER NOT NULL,
      grade INTEGER,
      jlpt_level INTEGER,
      frequency INTEGER,
      radical_number INTEGER,
      on_yomi TEXT,
      kun_yomi TEXT,
      meanings TEXT,
      stroke_svg_url TEXT
    )
  `);

  // Radicals table
  await db.execute(`
    CREATE TABLE IF NOT EXISTS radicals (
      radical TEXT PRIMARY KEY,
      stroke_count INTEGER NOT NULL,
      meaning TEXT,
      kanji_list TEXT
    )
  `);

  // Vocabulary table (from Kaishi)
  await db.execute(`
    CREATE TABLE IF NOT EXISTS vocabulary (
      id INTEGER PRIMARY KEY,
      word TEXT NOT NULL,
      reading TEXT,
      meaning TEXT,
      jlpt_level INTEGER,
      audio_filename TEXT,
      image_filename TEXT,
      example_sentence TEXT,
      example_translation TEXT,
      pitch_accent TEXT,
      frequency INTEGER,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Create indexes
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_vocab_word ON vocabulary(word)`);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_vocab_jlpt ON vocabulary(jlpt_level)`);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_kanji_jlpt ON kanji(jlpt_level)`);

  console.log("Tables created successfully.");
}

async function importKanjiData(db: NexusDb) {
  console.log("\nImporting kanji data from gojun...");

  if (!fs.existsSync(KANJI_JSON_PATH)) {
    console.error(`Kanji data not found at: ${KANJI_JSON_PATH}`);
    return;
  }

  const rawData = fs.readFileSync(KANJI_JSON_PATH, "utf-8");
  const kanjiData: GojunKanjiData = JSON.parse(rawData);

  console.log(`Found ${kanjiData.count} kanji entries (version ${kanjiData.version})`);

  // Batch insert - build VALUES for multiple rows at once
  const BATCH_SIZE = 500;
  let count = 0;

  for (let i = 0; i < kanjiData.data.length; i += BATCH_SIZE) {
    const batch = kanjiData.data.slice(i, i + BATCH_SIZE);

    // Build multi-row VALUES clause
    const placeholders: string[] = [];
    const params: (string | number)[] = [];

    batch.forEach((entry, idx) => {
      const offset = idx * 10;
      placeholders.push(`($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4}, $${offset + 5}, $${offset + 6}, $${offset + 7}, $${offset + 8}, $${offset + 9}, $${offset + 10})`);

      const unicode = entry.c.charCodeAt(0).toString(16).padStart(5, "0");
      const strokeSvgUrl = `https://kan-g.vnaka.dev/k/${unicode}.svg`;

      params.push(
        entry.c,
        entry.s,
        entry.g ?? 0,
        entry.j ?? 0,
        entry.f ?? 0,
        entry.r ?? 0,
        entry.o ? JSON.stringify(entry.o) : "",
        entry.k ? JSON.stringify(entry.k) : "",
        entry.m ? JSON.stringify(entry.m) : "",
        strokeSvgUrl
      );
    });

    await db.execute(
      `INSERT INTO kanji
       (character, stroke_count, grade, jlpt_level, frequency, radical_number, on_yomi, kun_yomi, meanings, stroke_svg_url)
       VALUES ${placeholders.join(', ')}
       ON CONFLICT (character) DO UPDATE SET
         stroke_count = EXCLUDED.stroke_count,
         grade = EXCLUDED.grade,
         jlpt_level = EXCLUDED.jlpt_level,
         frequency = EXCLUDED.frequency,
         radical_number = EXCLUDED.radical_number,
         on_yomi = EXCLUDED.on_yomi,
         kun_yomi = EXCLUDED.kun_yomi,
         meanings = EXCLUDED.meanings,
         stroke_svg_url = EXCLUDED.stroke_svg_url`,
      params
    );

    count += batch.length;
    console.log(`  Imported ${count} kanji...`);
  }

  console.log(`Imported ${count} kanji entries.`);
}

async function importRadicalData(db: NexusDb) {
  console.log("\nImporting radical data from gojun...");

  if (!fs.existsSync(RADICAL_JSON_PATH)) {
    console.error(`Radical data not found at: ${RADICAL_JSON_PATH}`);
    return;
  }

  const rawData = fs.readFileSync(RADICAL_JSON_PATH, "utf-8");
  const radicalData: GojunRadicalData = JSON.parse(rawData);

  console.log(`Found ${radicalData.radicalCount} radicals (version ${radicalData.version})`);

  // Convert to array for batch processing
  const entries = Object.entries(radicalData.radicalToKanji);
  const BATCH_SIZE = 100;
  let count = 0;

  for (let i = 0; i < entries.length; i += BATCH_SIZE) {
    const batch = entries.slice(i, i + BATCH_SIZE);

    const placeholders: string[] = [];
    const params: (string | number)[] = [];

    batch.forEach(([radical, entry], idx) => {
      const offset = idx * 4;
      placeholders.push(`($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4})`);

      const strokeCount = typeof entry.sc === 'number' ? entry.sc : 0;
      const meaning = typeof entry.m === 'string' ? entry.m : "";
      const kanjiList = Array.isArray(entry.k) ? JSON.stringify(entry.k) : "[]";

      params.push(radical, strokeCount, meaning, kanjiList);
    });

    await db.execute(
      `INSERT INTO radicals (radical, stroke_count, meaning, kanji_list)
       VALUES ${placeholders.join(', ')}
       ON CONFLICT (radical) DO UPDATE SET
         stroke_count = EXCLUDED.stroke_count,
         meaning = EXCLUDED.meaning,
         kanji_list = EXCLUDED.kanji_list`,
      params
    );

    count += batch.length;
  }

  console.log(`Imported ${count} radical entries.`);
}

async function importKaishiData(db: NexusDb) {
  console.log("\nExtracting Kaishi 1.5k deck...");

  if (!fs.existsSync(KAISHI_APKG_PATH)) {
    console.error(`Kaishi deck not found at: ${KAISHI_APKG_PATH}`);
    return;
  }

  // Extract .apkg (it's a ZIP file)
  const zip = new AdmZip(KAISHI_APKG_PATH);
  const tempDir = path.join(DATA_DIR, "temp_apkg");

  // Clean up temp dir if exists
  if (fs.existsSync(tempDir)) {
    fs.rmSync(tempDir, { recursive: true });
  }
  fs.mkdirSync(tempDir, { recursive: true });

  console.log("Extracting apkg contents...");
  zip.extractAllTo(tempDir, true);

  // List extracted files
  const extractedFiles = fs.readdirSync(tempDir);
  console.log(`Extracted files: ${extractedFiles.join(", ")}`);

  // Find the SQLite database (collection.anki2 or collection.anki21)
  const dbFile = extractedFiles.find(f => f.startsWith("collection.anki"));
  if (!dbFile) {
    console.error("No Anki database found in apkg");
    return;
  }

  // Read the Anki database using NexusQL
  const ankiDbPath = path.join(tempDir, dbFile);
  console.log(`Reading Anki database: ${dbFile}`);

  const ankiDb = new NexusDb(ankiDbPath);

  try {
    // Get notes from Anki database
    const notesResult = await ankiDb.query("SELECT * FROM notes");
    const notes = notesResult.rows as AnkiNote[];
    console.log(`Found ${notes.length} notes in Kaishi deck`);

    // Parse the media file mapping
    const mediaJsonPath = path.join(tempDir, "media");
    let mediaMap: Record<string, string> = {};

    if (fs.existsSync(mediaJsonPath)) {
      const mediaContent = fs.readFileSync(mediaJsonPath, "utf-8");
      mediaMap = JSON.parse(mediaContent);
      console.log(`Found ${Object.keys(mediaMap).length} media files`);
    }

    // Extract media files
    let imageCount = 0;
    let audioCount = 0;

    for (const [numericId, filename] of Object.entries(mediaMap)) {
      const sourcePath = path.join(tempDir, numericId);
      if (!fs.existsSync(sourcePath)) continue;

      const ext = path.extname(filename).toLowerCase();

      if ([".jpg", ".jpeg", ".png", ".webp", ".gif"].includes(ext)) {
        const destPath = path.join(IMAGES_DIR, filename);
        fs.copyFileSync(sourcePath, destPath);
        imageCount++;
      } else if ([".mp3", ".ogg", ".wav"].includes(ext)) {
        const destPath = path.join(AUDIO_DIR, filename);
        fs.copyFileSync(sourcePath, destPath);
        audioCount++;
      }
    }

    console.log(`Extracted ${imageCount} images and ${audioCount} audio files`);

    // Parse vocabulary entries first
    interface VocabEntry {
      id: number;
      word: string;
      reading: string;
      meaning: string;
      audioFilename: string;
      imageFilename: string;
      exampleSentence: string;
      exampleTranslation: string;
    }

    const vocabEntries: VocabEntry[] = [];
    let vocabId = 1;

    for (const note of notes) {
      // Kaishi fields are separated by \x1f (unit separator)
      const fields = note.flds.split("\x1f");

      // Kaishi 1.5k field order (typical):
      // 0: Vocabulary-Kanji (word)
      // 1: Vocabulary-Furigana (reading with furigana markup)
      // 2: Vocabulary-Kana (kana only)
      // 3: Vocabulary-English (meaning)
      // 4: Vocabulary-Audio (audio tag)
      // 5: Vocabulary-Pos (part of speech)
      // 6: Sentence-Kanji
      // 7: Sentence-Furigana
      // 8: Sentence-Kana
      // 9: Sentence-English
      // 10: Sentence-Audio
      // 11: Sentence-Cloze-Kanji
      // 12: Sentence-Cloze-Furigana
      // 13: Sentence-Cloze-Kana
      // 14: Word Image
      // 15: Sentence-Cloze-English

      if (fields.length < 4) continue;

      const word = stripHtml(fields[0] || "");
      if (!word) continue;

      const reading = stripHtml(fields[2] || fields[1] || "");
      const meaning = stripHtml(fields[3] || "");
      const exampleSentence = stripHtml(fields[6] || "");
      const exampleTranslation = stripHtml(fields[9] || "");

      // Extract audio filename from field
      const audioMatch = (fields[4] || "").match(/\[sound:([^\]]+)\]/);
      const audioFilename = audioMatch ? audioMatch[1] : "";

      // Extract image filename from field
      const imageMatch = (fields[14] || "").match(/<img[^>]+src="([^"]+)"/);
      const imageFilename = imageMatch ? imageMatch[1] : "";

      vocabEntries.push({
        id: vocabId++,
        word,
        reading: reading || "",
        meaning: meaning || "",
        audioFilename,
        imageFilename,
        exampleSentence: exampleSentence || "",
        exampleTranslation: exampleTranslation || ""
      });
    }

    // Batch insert vocabulary
    const VOCAB_BATCH_SIZE = 100;
    let vocabCount = 0;

    for (let i = 0; i < vocabEntries.length; i += VOCAB_BATCH_SIZE) {
      const batch = vocabEntries.slice(i, i + VOCAB_BATCH_SIZE);

      const placeholders: string[] = [];
      const params: (string | number)[] = [];

      batch.forEach((entry, idx) => {
        const offset = idx * 9;
        placeholders.push(`($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4}, $${offset + 5}, $${offset + 6}, $${offset + 7}, $${offset + 8}, $${offset + 9})`);

        params.push(
          entry.id,
          entry.word,
          entry.reading,
          entry.meaning,
          entry.audioFilename,
          entry.imageFilename,
          entry.exampleSentence,
          entry.exampleTranslation,
          "" // pitch accent
        );
      });

      await db.execute(
        `INSERT INTO vocabulary
         (id, word, reading, meaning, audio_filename, image_filename, example_sentence, example_translation, pitch_accent)
         VALUES ${placeholders.join(', ')}`,
        params
      );

      vocabCount += batch.length;
      if (vocabCount % 500 === 0) {
        console.log(`  Imported ${vocabCount} vocabulary entries...`);
      }
    }

    console.log(`Imported ${vocabCount} vocabulary entries from Kaishi`);

  } finally {
    await ankiDb.close();

    // Clean up temp directory
    console.log("Cleaning up temporary files...");
    fs.rmSync(tempDir, { recursive: true });
  }
}

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

async function printSummary(db: NexusDb) {
  console.log("\n=== Database Summary ===");

  const kanjiResult = await db.query("SELECT COUNT(*) as count FROM kanji");
  const radicalResult = await db.query("SELECT COUNT(*) as count FROM radicals");
  const vocabResult = await db.query("SELECT COUNT(*) as count FROM vocabulary");

  const kanjiCount = (kanjiResult.rows[0] as { count: number }).count;
  const radicalCount = (radicalResult.rows[0] as { count: number }).count;
  const vocabCount = (vocabResult.rows[0] as { count: number }).count;

  console.log(`Kanji entries: ${kanjiCount}`);
  console.log(`Radical entries: ${radicalCount}`);
  console.log(`Vocabulary entries: ${vocabCount}`);

  // Count media files
  const imageFiles = fs.existsSync(IMAGES_DIR) ? fs.readdirSync(IMAGES_DIR).length : 0;
  const audioFiles = fs.existsSync(AUDIO_DIR) ? fs.readdirSync(AUDIO_DIR).length : 0;

  console.log(`Image files: ${imageFiles}`);
  console.log(`Audio files: ${audioFiles}`);

  console.log(`\nDatabase location: ${DB_PATH}`);
}

// Run the script
main().catch((error) => {
  console.error("Import failed:", error);
  process.exit(1);
});
