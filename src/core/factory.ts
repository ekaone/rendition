import { WebSocketSession } from "./websocket-session.js";
import { WebRTCSession } from "./webrtc-session.js";
import type {
  TranslationSession,
  TranslationSessionConfig,
} from "../types/index.js";

/**
 * Create a translation session.
 *
 * - transport: "webrtc"     → browser mic/audio (default in browser environments)
 * - transport: "websocket"  → server-side or manual audio pipeline
 *
 * @example — Browser (WebRTC)
 * ```ts
 * const session = await createTranslationSession({
 *   apiKey: ephemeralClientSecret,
 *   targetLanguage: "es",
 *   transport: "webrtc",
 * });
 * ```
 *
 * @example — Server (WebSocket)
 * ```ts
 * const session = await createTranslationSession({
 *   apiKey: process.env.OPENAI_API_KEY,
 *   targetLanguage: "fr",
 *   transport: "websocket",
 * });
 * session.appendAudio(base64Pcm16Chunk);
 * ```
 */
export async function createTranslationSession(
  config: TranslationSessionConfig
): Promise<TranslationSession> {
  const transport =
    config.transport ??
    (typeof window !== "undefined" ? "webrtc" : "websocket");

  if (transport === "webrtc") {
    const session = new WebRTCSession(config);
    await session.connect();
    return session;
  }

  const session = new WebSocketSession(config);
  await (session as WebSocketSession & { connect(): Promise<void> }).connect();
  return session;
}
