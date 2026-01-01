/**
 * Sync Tools
 *
 * Tools for synchronizing with AnkiWeb.
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { ankiRequest } from "../lib/ankiConnect.js";

/**
 * Register sync tools with the MCP server
 */
export function registerSyncTools(server: McpServer): void {
  server.tool(
    "anki_sync",
    "Synchronize with AnkiWeb. Pushes local changes and pulls remote changes.",
    {},
    async () => {
      try {
        await ankiRequest("sync");
        return {
          content: [{ type: "text", text: "Sync completed successfully!" }],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Error syncing: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
          isError: true,
        };
      }
    }
  );
}
