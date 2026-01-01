/**
 * AnkiConnect HTTP Client
 *
 * Handles all communication with Anki via the AnkiConnect plugin.
 * AnkiConnect must be installed in Anki (addon code: 2055492159).
 */

// Configuration
const ANKI_CONNECT_URL = process.env.ANKI_CONNECT_URL ?? "http://localhost:8765";
const ANKI_CONNECT_VERSION = 6;
const DEFAULT_TIMEOUT = 10000; // 10 seconds

/**
 * Response from AnkiConnect API
 */
interface AnkiConnectResponse<T = unknown> {
  result: T;
  error: string | null;
}

/**
 * Error thrown when AnkiConnect is not available
 */
export class AnkiConnectError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AnkiConnectError";
  }
}

/**
 * Make a request to the AnkiConnect API
 *
 * @param action - The AnkiConnect action to perform
 * @param params - Optional parameters for the action
 * @returns The result from AnkiConnect
 * @throws AnkiConnectError if connection fails or Anki returns an error
 */
export async function ankiRequest<T = unknown>(
  action: string,
  params?: Record<string, unknown>
): Promise<T> {
  const payload = {
    action,
    version: ANKI_CONNECT_VERSION,
    ...(params && { params }),
  };

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT);

  try {
    const response = await fetch(ANKI_CONNECT_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new AnkiConnectError(
        `HTTP error from AnkiConnect: ${response.status} ${response.statusText}`
      );
    }

    const data = (await response.json()) as AnkiConnectResponse<T>;

    if (data.error) {
      throw new AnkiConnectError(`AnkiConnect error: ${data.error}`);
    }

    return data.result;
  } catch (error) {
    clearTimeout(timeoutId);

    if (error instanceof AnkiConnectError) {
      throw error;
    }

    if (error instanceof Error) {
      if (error.name === "AbortError") {
        throw new AnkiConnectError("AnkiConnect request timed out.");
      }

      if (error.message.includes("ECONNREFUSED") || error.message.includes("fetch failed")) {
        throw new AnkiConnectError(
          "Cannot connect to AnkiConnect. Make sure Anki is running " +
          "with the AnkiConnect plugin installed (addon code: 2055492159)."
        );
      }
    }

    throw new AnkiConnectError(
      `Failed to communicate with AnkiConnect: ${error instanceof Error ? error.message : String(error)}`
    );
  }
}

/**
 * Check if AnkiConnect is available and return version
 */
export async function checkConnection(): Promise<number> {
  return ankiRequest<number>("version");
}
