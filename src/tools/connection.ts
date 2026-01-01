/**
 * Connection Tools
 *
 * Tools for checking AnkiConnect connection status.
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { checkConnection } from "../lib/ankiConnect.js";

/**
 * Register connection tools with the MCP server
 */
export function registerConnectionTools(server: McpServer): void {
  server.tool(
    "anki_check_connection",
    "Check if AnkiConnect is running and accessible. Returns the AnkiConnect version if successful.",
    {},
    async () => {
      try {
        const version = await checkConnection();
        return {
          content: [
            {
              type: "text",
              text: `Connected to AnkiConnect version ${version}`,
            },
          ],
        };
      } catch (error) {
        return {
          content: [
            {
              type: "text",
              text: `Connection failed: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
          isError: true,
        };
      }
    }
  );
}
