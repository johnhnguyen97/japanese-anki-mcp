/**
 * Deck Tools
 *
 * Tools for managing Anki decks: list, create, get stats.
 */

import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { ankiRequest } from "../lib/ankiConnect.js";
import { ResponseFormatSchema, type DeckStats } from "../types.js";

/**
 * Register deck tools with the MCP server
 */
export function registerDeckTools(server: McpServer): void {
  // List all decks
  server.tool(
    "anki_list_decks",
    "List all available Anki decks.",
    {
      response_format: ResponseFormatSchema.describe(
        "Output format: 'markdown' for human-readable or 'json' for machine-readable"
      ),
    },
    async ({ response_format }) => {
      try {
        const decks = await ankiRequest<string[]>("deckNames");

        if (response_format === "json") {
          return {
            content: [
              {
                type: "text",
                text: JSON.stringify(decks, null, 2),
              },
            ],
          };
        }

        // Markdown format with hierarchy
        const lines = ["## Anki Decks", ""];
        for (const deck of decks.sort()) {
          const depth = deck.split("::").length - 1;
          const indent = "  ".repeat(depth);
          const name = deck.split("::").pop() ?? deck;
          lines.push(`${indent}- ${name}`);
        }
        lines.push("", `**Total:** ${decks.length} deck(s)`);

        return {
          content: [{ type: "text", text: lines.join("\n") }],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Error listing decks: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
          isError: true,
        };
      }
    }
  );

  // Create deck
  server.tool(
    "anki_create_deck",
    "Create a new deck. Use :: for nested decks (e.g., 'Japanese::JLPT::N5').",
    {
      deck_name: z
        .string()
        .min(1)
        .max(200)
        .describe("Name of the deck to create"),
    },
    async ({ deck_name }) => {
      try {
        const deckId = await ankiRequest<number>("createDeck", {
          deck: deck_name,
        });
        return {
          content: [
            {
              type: "text",
              text: `Deck '${deck_name}' created with ID: ${deckId}`,
            },
          ],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Error creating deck: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
          isError: true,
        };
      }
    }
  );

  // Get deck statistics
  server.tool(
    "anki_get_deck_stats",
    "Get statistics for a deck including card counts.",
    {
      deck_name: z
        .string()
        .min(1)
        .max(200)
        .describe("Name of the deck to get stats for"),
      response_format: ResponseFormatSchema,
    },
    async ({ deck_name, response_format }) => {
      try {
        // Get deck ID
        const decksAndIds = await ankiRequest<Record<string, number>>(
          "deckNamesAndIds"
        );
        const deckId = decksAndIds[deck_name];

        if (deckId === undefined) {
          return {
            content: [
              { type: "text", text: `Deck '${deck_name}' not found.` },
            ],
            isError: true,
          };
        }

        const stats = await ankiRequest<Record<string, DeckStats>>(
          "getDeckStats",
          { decks: [deck_name] }
        );
        const deckStats = stats[String(deckId)];

        if (response_format === "json") {
          return {
            content: [
              {
                type: "text",
                text: JSON.stringify({ deckId, ...deckStats }, null, 2),
              },
            ],
          };
        }

        const lines = [
          `## Statistics for '${deck_name}'`,
          "",
          `**Deck ID:** ${deckId}`,
          `**Total Cards:** ${deckStats?.total_in_deck ?? 0}`,
          "",
          "### Due Today:",
          `- New: ${deckStats?.new_count ?? 0}`,
          `- Learning: ${deckStats?.learn_count ?? 0}`,
          `- Review: ${deckStats?.review_count ?? 0}`,
        ];

        return {
          content: [{ type: "text", text: lines.join("\n") }],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Error getting deck stats: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
          isError: true,
        };
      }
    }
  );
}
