/**
 * Anki Model Templates
 *
 * Defines the Japanese vocabulary note model with stroke animation CSS.
 */

import { ankiRequest } from "./ankiConnect.js";

export const JAPANESE_MODEL_NAME = "Japanese Vocabulary (MCP)";

export const JAPANESE_MODEL_FIELDS = [
  "Expression",      // The word (好き)
  "Reading",         // Hiragana reading (すき)
  "Meaning",         // English definition
  "PitchAccent",     // Pitch pattern (optional)
  "JLPTLevel",       // N1-N5 badge
  "ExampleSentence", // Japanese example
  "ExampleTranslation", // English translation
  "KanjiDetails",    // HTML with stroke animation, radicals
  "Picture",         // Image
  "Audio",           // Audio file
];

// CSS for the Japanese vocabulary card
export const JAPANESE_MODEL_CSS = `
/* Card Base Styles */
.card {
  font-family: "Hiragino Kaku Gothic Pro", "Meiryo", "MS Gothic", sans-serif;
  font-size: 20px;
  text-align: center;
  color: #333;
  background: linear-gradient(135deg, #f5f7fa 0%, #e4e8ec 100%);
  padding: 20px;
  min-height: 100vh;
  box-sizing: border-box;
}

/* Expression (Main Word) */
.expression {
  font-size: 48px;
  font-weight: bold;
  color: #2c3e50;
  margin: 20px 0;
  text-shadow: 1px 1px 2px rgba(0,0,0,0.1);
}

/* Reading (Furigana) */
.reading {
  font-size: 24px;
  color: #7f8c8d;
  margin-bottom: 15px;
}

/* Meaning */
.meaning {
  font-size: 22px;
  color: #34495e;
  margin: 20px 0;
  padding: 15px;
  background: rgba(255,255,255,0.8);
  border-radius: 10px;
  box-shadow: 0 2px 5px rgba(0,0,0,0.1);
}

/* JLPT Badge */
.jlpt-badge {
  display: inline-block;
  padding: 5px 15px;
  border-radius: 20px;
  font-size: 14px;
  font-weight: bold;
  color: white;
  margin: 10px 0;
}

.jlpt-n5 { background: #27ae60; }
.jlpt-n4 { background: #2ecc71; }
.jlpt-n3 { background: #f39c12; }
.jlpt-n2 { background: #e74c3c; }
.jlpt-n1 { background: #9b59b6; }

/* Pitch Accent */
.pitch-accent {
  font-size: 16px;
  color: #95a5a6;
  margin: 10px 0;
}

.pitch-high {
  text-decoration: overline;
  color: #e74c3c;
}

.pitch-low {
  color: #3498db;
}

/* Example Sentences */
.example-section {
  margin: 20px 0;
  padding: 15px;
  background: rgba(255,255,255,0.9);
  border-radius: 10px;
  border-left: 4px solid #3498db;
  text-align: left;
}

.example-japanese {
  font-size: 18px;
  color: #2c3e50;
  margin-bottom: 10px;
}

.example-english {
  font-size: 16px;
  color: #7f8c8d;
  font-style: italic;
}

/* Kanji Details Section */
.kanji-details {
  margin: 25px 0;
  padding: 20px;
  background: white;
  border-radius: 15px;
  box-shadow: 0 4px 15px rgba(0,0,0,0.1);
}

.kanji-grid {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 20px;
}

.kanji-card {
  width: 180px;
  padding: 15px;
  background: #f8f9fa;
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.08);
}

.kanji-character {
  font-size: 64px;
  color: #2c3e50;
  margin-bottom: 10px;
}

.kanji-info {
  font-size: 12px;
  color: #7f8c8d;
  text-align: left;
}

.kanji-info-row {
  display: flex;
  justify-content: space-between;
  padding: 3px 0;
  border-bottom: 1px solid #eee;
}

.kanji-info-label {
  font-weight: bold;
  color: #95a5a6;
}

/* Stroke Animation Container */
.stroke-animation {
  width: 150px;
  height: 150px;
  margin: 10px auto;
  border: 2px solid #ddd;
  border-radius: 10px;
  background: white;
  overflow: hidden;
}

.stroke-animation svg {
  width: 100%;
  height: 100%;
}

/* Stroke Animation Keyframes */
@keyframes stroke-draw {
  0% {
    stroke-dashoffset: 1000;
  }
  100% {
    stroke-dashoffset: 0;
  }
}

.stroke-animation svg path {
  stroke: #333;
  stroke-width: 4;
  fill: none;
  stroke-dasharray: 1000;
  stroke-dashoffset: 1000;
  animation: stroke-draw 2s ease-in-out forwards;
}

.stroke-animation svg path:nth-child(1) { animation-delay: 0s; }
.stroke-animation svg path:nth-child(2) { animation-delay: 0.3s; }
.stroke-animation svg path:nth-child(3) { animation-delay: 0.6s; }
.stroke-animation svg path:nth-child(4) { animation-delay: 0.9s; }
.stroke-animation svg path:nth-child(5) { animation-delay: 1.2s; }
.stroke-animation svg path:nth-child(6) { animation-delay: 1.5s; }
.stroke-animation svg path:nth-child(7) { animation-delay: 1.8s; }
.stroke-animation svg path:nth-child(8) { animation-delay: 2.1s; }
.stroke-animation svg path:nth-child(9) { animation-delay: 2.4s; }
.stroke-animation svg path:nth-child(10) { animation-delay: 2.7s; }
.stroke-animation svg path:nth-child(11) { animation-delay: 3.0s; }
.stroke-animation svg path:nth-child(12) { animation-delay: 3.3s; }
.stroke-animation svg path:nth-child(13) { animation-delay: 3.6s; }
.stroke-animation svg path:nth-child(14) { animation-delay: 3.9s; }
.stroke-animation svg path:nth-child(15) { animation-delay: 4.2s; }

/* Radical Tags */
.radicals {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  margin: 10px 0;
}

.radical-tag {
  display: inline-block;
  padding: 4px 10px;
  background: #ecf0f1;
  color: #2c3e50;
  border-radius: 15px;
  font-size: 14px;
  border: 1px solid #bdc3c7;
}

.radical-tag:hover {
  background: #3498db;
  color: white;
  border-color: #3498db;
}

/* Readings */
.readings {
  font-size: 14px;
  color: #7f8c8d;
  margin: 8px 0;
}

.on-reading {
  color: #e74c3c;
}

.kun-reading {
  color: #3498db;
}

/* Picture */
.picture {
  max-width: 300px;
  max-height: 200px;
  margin: 15px auto;
  border-radius: 10px;
  box-shadow: 0 4px 10px rgba(0,0,0,0.15);
}

.picture img {
  max-width: 100%;
  max-height: 100%;
  border-radius: 10px;
}

/* Audio Button */
.replay-button {
  display: inline-block;
  padding: 10px 20px;
  background: #3498db;
  color: white;
  border-radius: 25px;
  cursor: pointer;
  font-size: 14px;
  margin: 10px 0;
  transition: background 0.2s;
}

.replay-button:hover {
  background: #2980b9;
}

/* Divider */
.divider {
  height: 1px;
  background: linear-gradient(to right, transparent, #bdc3c7, transparent);
  margin: 20px 0;
}

/* Night Mode */
.nightMode .card {
  background: linear-gradient(135deg, #2c3e50 0%, #1a252f 100%);
  color: #ecf0f1;
}

.nightMode .expression { color: #ecf0f1; }
.nightMode .reading { color: #95a5a6; }
.nightMode .meaning {
  background: rgba(0,0,0,0.3);
  color: #ecf0f1;
}
.nightMode .kanji-details { background: #34495e; }
.nightMode .kanji-card { background: #2c3e50; }
.nightMode .kanji-character { color: #ecf0f1; }
.nightMode .example-section {
  background: rgba(0,0,0,0.3);
  border-left-color: #3498db;
}
.nightMode .example-japanese { color: #ecf0f1; }
`;

// Front template (question side)
export const JAPANESE_MODEL_FRONT = `
<div class="expression">{{Expression}}</div>
{{#Picture}}
<div class="picture">{{Picture}}</div>
{{/Picture}}
`;

// Back template (answer side)
export const JAPANESE_MODEL_BACK = `
{{FrontSide}}

<div class="divider"></div>

<div class="reading">{{Reading}}</div>

{{#JLPTLevel}}
<span class="jlpt-badge jlpt-{{JLPTLevel}}">{{JLPTLevel}}</span>
{{/JLPTLevel}}

<div class="meaning">{{Meaning}}</div>

{{#PitchAccent}}
<div class="pitch-accent">Pitch: {{PitchAccent}}</div>
{{/PitchAccent}}

{{#ExampleSentence}}
<div class="example-section">
  <div class="example-japanese">{{ExampleSentence}}</div>
  {{#ExampleTranslation}}
  <div class="example-english">{{ExampleTranslation}}</div>
  {{/ExampleTranslation}}
</div>
{{/ExampleSentence}}

{{#KanjiDetails}}
<div class="kanji-details">
  {{KanjiDetails}}
</div>
{{/KanjiDetails}}

{{#Audio}}
<div>{{Audio}}</div>
{{/Audio}}
`;

export async function createJapaneseModel(): Promise<boolean> {
  try {
    // Check if model already exists
    const models = await ankiRequest("modelNames") as string[];
    if (models.includes(JAPANESE_MODEL_NAME)) {
      console.log(`Model "${JAPANESE_MODEL_NAME}" already exists`);
      return true;
    }

    // Create the model
    await ankiRequest("createModel", {
      modelName: JAPANESE_MODEL_NAME,
      inOrderFields: JAPANESE_MODEL_FIELDS,
      css: JAPANESE_MODEL_CSS,
      cardTemplates: [
        {
          Name: "Recognition",
          Front: JAPANESE_MODEL_FRONT,
          Back: JAPANESE_MODEL_BACK,
        },
      ],
    });

    console.log(`Created model "${JAPANESE_MODEL_NAME}"`);
    return true;
  } catch (error) {
    console.error("Failed to create Japanese model:", error);
    return false;
  }
}

export async function ensureJapaneseModel(): Promise<void> {
  const created = await createJapaneseModel();
  if (!created) {
    throw new Error("Failed to create or verify Japanese vocabulary model");
  }
}

// Build kanji details HTML for a word
export function buildKanjiDetailsHtml(
  kanjiData: Array<{
    character: string;
    strokeCount: number;
    jlptLevel: number | null;
    meanings: string[];
    onYomi: string[];
    kunYomi: string[];
    radicals: string[];
    strokeSvgUrl: string | null;
  }>
): string {
  if (kanjiData.length === 0) {
    return "";
  }

  const cards = kanjiData.map((kanji) => {
    const meaningsStr = kanji.meanings.slice(0, 3).join(", ");
    const onStr = kanji.onYomi.slice(0, 3).join("、");
    const kunStr = kanji.kunYomi.slice(0, 3).join("、");
    const radicalsHtml = kanji.radicals
      .map((r) => `<span class="radical-tag">${r}</span>`)
      .join("");

    return `
      <div class="kanji-card">
        <div class="kanji-character">${kanji.character}</div>
        ${
          kanji.strokeSvgUrl
            ? `<div class="stroke-animation" data-src="${kanji.strokeSvgUrl}">
                <img src="${kanji.strokeSvgUrl}" alt="Stroke order" style="width:100%;height:100%;">
               </div>`
            : ""
        }
        <div class="kanji-info">
          <div class="kanji-info-row">
            <span class="kanji-info-label">Strokes</span>
            <span>${kanji.strokeCount}</span>
          </div>
          ${
            kanji.jlptLevel
              ? `<div class="kanji-info-row">
                  <span class="kanji-info-label">JLPT</span>
                  <span>N${kanji.jlptLevel}</span>
                 </div>`
              : ""
          }
          <div class="kanji-info-row">
            <span class="kanji-info-label">Meaning</span>
            <span>${meaningsStr}</span>
          </div>
          ${
            onStr
              ? `<div class="readings">
                  <span class="on-reading">音: ${onStr}</span>
                 </div>`
              : ""
          }
          ${
            kunStr
              ? `<div class="readings">
                  <span class="kun-reading">訓: ${kunStr}</span>
                 </div>`
              : ""
          }
        </div>
        ${radicalsHtml ? `<div class="radicals">${radicalsHtml}</div>` : ""}
      </div>
    `;
  });

  return `<div class="kanji-grid">${cards.join("")}</div>`;
}
