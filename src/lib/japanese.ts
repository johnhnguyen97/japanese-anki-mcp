/**
 * Japanese Language Utilities
 *
 * Helper functions for Japanese vocabulary formatting,
 * audio URL generation, and furigana handling.
 */

/**
 * Format word with furigana in Anki bracket notation
 *
 * @example
 * formatFurigana("食べる", "たべる") // "食べる[たべる]"
 * formatFurigana("たべる", "たべる") // "たべる"
 */
export function formatFurigana(word: string, reading: string): string {
  if (word === reading) {
    return word;
  }
  return `${word}[${reading}]`;
}

/**
 * Generate JapanesePod101 audio URL for a word
 *
 * @param word - The Japanese word in kanji/kana
 * @param reading - The reading in hiragana
 * @returns URL to the audio file
 */
export function generateAudioUrl(word: string, reading: string): string {
  const encodedWord = encodeURIComponent(word);
  const encodedReading = encodeURIComponent(reading);
  return `https://assets.languagepod101.com/dictionary/japanese/audiomp3.php?kanji=${encodedWord}&kana=${encodedReading}`;
}

/**
 * Generate filename for downloaded audio file
 *
 * @param word - The Japanese word
 * @param reading - The reading in hiragana
 * @returns Filename for the audio file
 */
export function generateAudioFilename(word: string, reading: string): string {
  // Sanitize for filesystem (remove problematic characters)
  const safeWord = word.replace(/[<>:"/\\|?*]/g, "_");
  const safeReading = reading.replace(/[<>:"/\\|?*]/g, "_");
  return `jpod_${safeReading}_${safeWord}.mp3`;
}

/**
 * Build HTML content for the back of a vocabulary card
 */
export function buildBackContent(params: {
  meaning: string;
  partOfSpeech?: string;
  pitchAccent?: string;
  jlptLevel?: string;
  exampleSentence?: string;
  exampleTranslation?: string;
}): string {
  const parts: string[] = [];

  if (params.partOfSpeech) {
    parts.push(`<i>${escapeHtml(params.partOfSpeech)}</i>`);
  }

  parts.push(escapeHtml(params.meaning));

  if (params.pitchAccent) {
    parts.push(`<br><small>Pitch: ${escapeHtml(params.pitchAccent)}</small>`);
  }

  if (params.jlptLevel) {
    parts.push(`<br><small>JLPT: ${escapeHtml(params.jlptLevel)}</small>`);
  }

  if (params.exampleSentence) {
    parts.push(`<br><br><b>例文:</b> ${escapeHtml(params.exampleSentence)}`);
    if (params.exampleTranslation) {
      parts.push(`<br>${escapeHtml(params.exampleTranslation)}`);
    }
  }

  return parts.join("");
}

/**
 * Escape HTML special characters
 */
function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/**
 * Build tags array for a Japanese vocabulary card
 */
export function buildTags(baseTags: string[], jlptLevel?: string): string[] {
  const tags = [...baseTags, "japanese"];
  if (jlptLevel) {
    tags.push(jlptLevel);
  }
  return [...new Set(tags)]; // Remove duplicates
}
