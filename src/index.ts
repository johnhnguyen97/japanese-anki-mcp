#!/usr/bin/env node
/**
 * Japanese Anki MCP Server
 *
 * A specialized MCP server for Japanese language learning with Anki.
 * Features:
 * - Easy vocabulary card creation with auto-enrichment
 * - Kanji stroke animations and radical lookup
 * - Semantic search for related vocabulary
 * - Integration with Kaishi 1.5k deck media
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { config } from "dotenv";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

// Load environment variables from the package directory
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
config({ path: join(__dirname, "..", ".env") });

// Import tool registrations
import { registerConnectionTools } from "./tools/connection.js";
import { registerDeckTools } from "./tools/decks.js";
import { registerModelTools } from "./tools/models.js";
import { registerNoteTools } from "./tools/notes.js";
import { registerSyncTools } from "./tools/sync.js";
import { registerJapaneseCardTools } from "./tools/japaneseCards.js";

// Create MCP server
const server = new McpServer({
  name: "japanese-anki-mcp",
  version: "2.0.0",
});

// Register all tools
registerConnectionTools(server);
registerDeckTools(server);
registerModelTools(server);
registerNoteTools(server);
registerSyncTools(server);
registerJapaneseCardTools(server);

// Start the server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Japanese Anki MCP server started");
}

main().catch((error) => {
  console.error("Failed to start server:", error);
  process.exit(1);
});
