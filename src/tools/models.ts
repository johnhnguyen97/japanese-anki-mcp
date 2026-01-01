/**
 * Model Tools
 *
 * Tools for managing Anki note models (note types).
 */

import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { ankiRequest } from "../lib/ankiConnect.js";
import { ResponseFormatSchema } from "../types.js";

/**
 * Register model tools with the MCP server
 */
export function registerModelTools(server: McpServer): void {
  // List all models
  server.tool(
    "anki_list_models",
    "List all available note models (note types).",
    {
      response_format: ResponseFormatSchema,
    },
    async ({ response_format }) => {
      try {
        const models = await ankiRequest<string[]>("modelNames");

        if (response_format === "json") {
          return {
            content: [{ type: "text", text: JSON.stringify(models, null, 2) }],
          };
        }

        const lines = ["## Note Models", ""];
        for (const model of models.sort()) {
          lines.push(`- ${model}`);
        }
        lines.push("", `**Total:** ${models.length} model(s)`);

        return {
          content: [{ type: "text", text: lines.join("\n") }],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Error listing models: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
          isError: true,
        };
      }
    }
  );

  // Get model fields
  server.tool(
    "anki_get_model_fields",
    "Get the field names for a specific note model.",
    {
      model_name: z
        .string()
        .min(1)
        .max(200)
        .describe("Name of the note model"),
      response_format: ResponseFormatSchema,
    },
    async ({ model_name, response_format }) => {
      try {
        const fields = await ankiRequest<string[]>("modelFieldNames", {
          modelName: model_name,
        });

        if (response_format === "json") {
          return {
            content: [{ type: "text", text: JSON.stringify(fields, null, 2) }],
          };
        }

        const lines = [`## Fields for '${model_name}'`, ""];
        fields.forEach((field, i) => {
          lines.push(`${i + 1}. ${field}`);
        });

        return {
          content: [{ type: "text", text: lines.join("\n") }],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Error getting model fields: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
          isError: true,
        };
      }
    }
  );

  // Create Japanese vocabulary model
  server.tool(
    "anki_create_japanese_model",
    "Create a specialized note model for Japanese vocabulary with customizable fields.",
    {
      model_name: z
        .string()
        .min(1)
        .max(200)
        .default("Japanese Vocab")
        .describe("Name for the new model"),
      include_pitch_accent: z
        .boolean()
        .default(true)
        .describe("Include a pitch accent field"),
      include_example: z
        .boolean()
        .default(true)
        .describe("Include example sentence fields"),
      include_part_of_speech: z
        .boolean()
        .default(true)
        .describe("Include part of speech field"),
      include_jlpt: z
        .boolean()
        .default(true)
        .describe("Include JLPT level field"),
    },
    async ({
      model_name,
      include_pitch_accent,
      include_example,
      include_part_of_speech,
      include_jlpt,
    }) => {
      try {
        // Check if model already exists
        const existingModels = await ankiRequest<string[]>("modelNames");
        if (existingModels.includes(model_name)) {
          return {
            content: [
              { type: "text", text: `Model '${model_name}' already exists.` },
            ],
          };
        }

        // Build fields list
        const fields = ["Word", "Reading", "Meaning"];
        if (include_pitch_accent) fields.push("Pitch Accent");
        if (include_example) {
          fields.push("Example Sentence", "Example Translation");
        }
        if (include_part_of_speech) fields.push("Part of Speech");
        if (include_jlpt) fields.push("JLPT Level");

        // Card templates
        const frontTemplate = `
<div class="word">{{Word}}</div>
<div class="reading">{{Reading}}</div>
{{#Pitch Accent}}<div class="pitch">{{Pitch Accent}}</div>{{/Pitch Accent}}
`;

        const backTemplate = `
{{FrontSide}}
<hr id="answer">
<div class="meaning">{{Meaning}}</div>
{{#Part of Speech}}<div class="pos">{{Part of Speech}}</div>{{/Part of Speech}}
{{#JLPT Level}}<div class="jlpt">{{JLPT Level}}</div>{{/JLPT Level}}
{{#Example Sentence}}
<div class="example">
  <div class="jp">{{Example Sentence}}</div>
  {{#Example Translation}}<div class="en">{{Example Translation}}</div>{{/Example Translation}}
</div>
{{/Example Sentence}}
`;

        const css = `
.card {
    font-family: "Hiragino Kaku Gothic Pro", "Meiryo", "MS Gothic", sans-serif;
    font-size: 24px;
    text-align: center;
    color: #333;
    background-color: #f9f9f9;
}
.word {
    font-size: 48px;
    font-weight: bold;
    margin: 20px 0;
}
.reading {
    font-size: 28px;
    color: #666;
}
.pitch {
    font-size: 18px;
    color: #888;
    margin-top: 10px;
}
.meaning {
    font-size: 28px;
    margin: 20px 0;
}
.pos {
    font-size: 16px;
    color: #888;
    font-style: italic;
}
.jlpt {
    font-size: 14px;
    color: #0066cc;
    margin-top: 10px;
}
.example {
    margin-top: 20px;
    padding: 15px;
    background-color: #fff;
    border-radius: 8px;
    box-shadow: 0 2px 4px rgba(0,0,0,0.1);
}
.example .jp {
    font-size: 20px;
    margin-bottom: 10px;
}
.example .en {
    font-size: 16px;
    color: #666;
}
`;

        await ankiRequest("createModel", {
          modelName: model_name,
          inOrderFields: fields,
          css,
          cardTemplates: [
            {
              Name: "Recognition",
              Front: frontTemplate,
              Back: backTemplate,
            },
          ],
        });

        return {
          content: [
            {
              type: "text",
              text: [
                `Model '${model_name}' created successfully!`,
                "",
                `**Fields:** ${fields.join(", ")}`,
                "",
                "You can now use this model when creating Japanese vocabulary cards.",
              ].join("\n"),
            },
          ],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Error creating model: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
          isError: true,
        };
      }
    }
  );
}
