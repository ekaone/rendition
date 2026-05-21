import { TypedEmitter } from "./emitter.js";
import type {
  TranslationSession,
  TranslationSessionConfig,
  TranslationSessionStatus,
  TranslationServerEvent,
} from "../types/index.js";

const DEFAULT_ENDPOINT = "wss://api.openai.com/v1/realtime/translations";
const DEFAULT_MODEL = "gpt-realtime-translate";

export class WebSocketSession implements TranslationSession {
  private _ws: WebSocket | null = null;
  private _emitter = new TypedEmitter();
  private _status: TranslationSessionStatus = "idle";
  private _closing = false;
  private _closePromise: Promise<void> | null = null;
  private _closeResolve: (() => void) | null = null;

  constructor(private readonly _config: TranslationSessionConfig) {}

  get status(): TranslationSessionStatus {
    return this._status;
  }

  on<T extends TranslationServerEvent["type"]>(
    event: T,
    handler: (event: Extract<TranslationServerEvent, { type: T }>) => void
  ): () => void {
    return this._emitter.on(event, handler);
  }

  removeAllListeners(): void {
    this._emitter.removeAllListeners();
  }

  async connect(): Promise<void> {
    if (this._status !== "idle") return;
    this._setStatus("connecting");

    const {
      apiKey,
      targetLanguage,
      safetyIdentifier,
      wsEndpoint = DEFAULT_ENDPOINT,
      model = DEFAULT_MODEL,
    } = this._config;

    const url = `${wsEndpoint}?model=${encodeURIComponent(model)}`;

    this._ws = new WebSocket(url, [
      "realtime",
      `openai-insecure-api-key.${apiKey}`,
      `openai-beta.realtime-v1`,
    ]);

    // Node.js WebSocket (ws package) supports headers differently.
    // If running server-side, consumers should pass headers via a custom wsEndpoint
    // or use the NodeWebSocketSession variant (see below).

    if (safetyIdentifier) {
      // Headers can't be set on browser WebSocket — this is a no-op in browsers
      // but preserved for documentation / server-side subclassing.
      void safetyIdentifier;
    }

    return new Promise((resolve, reject) => {
      if (!this._ws) return reject(new Error("WebSocket not initialized"));

      this._ws.onopen = () => {
        this._setStatus("ready");
        this._sendSessionUpdate(targetLanguage);
        resolve();
      };

      this._ws.onerror = (evt) => {
        this._setStatus("error");
        reject(new Error(`WebSocket error: ${JSON.stringify(evt)}`));
      };

      this._ws.onmessage = (evt) => {
        this._handleMessage(evt.data as string);
      };

      this._ws.onclose = () => {
        if (this._status !== "closed") {
          this._setStatus("closed");
        }
        this._closeResolve?.();
      };
    });
  }

  appendAudio(base64Pcm16: string): void {
    if (!this._ws || this._closing) return;
    this._setStatus("translating");
    this._send({
      type: "session.input_audio_buffer.append",
      audio: base64Pcm16,
    });
  }

  async close(): Promise<void> {
    if (this._closing || !this._ws) return;
    this._closing = true;
    this._setStatus("closing");

    this._closePromise = new Promise((resolve) => {
      this._closeResolve = resolve;
    });

    this._send({ type: "session.close" });
    await this._closePromise;
  }

  // ─── Private helpers ───────────────────────────────────────────────────────

  private _sendSessionUpdate(targetLanguage: string): void {
    this._send({
      type: "session.update",
      session: {
        audio: {
          output: {
            language: targetLanguage,
          },
        },
      },
    });
  }

  private _send(payload: Record<string, unknown>): void {
    if (this._ws?.readyState === WebSocket.OPEN) {
      this._ws.send(JSON.stringify(payload));
    }
  }

  private _handleMessage(raw: string): void {
    let event: TranslationServerEvent;
    try {
      event = JSON.parse(raw) as TranslationServerEvent;
    } catch {
      return;
    }

    this._emitter.emit(event);

    if (event.type === "session.closed") {
      this._setStatus("closed");
      this._ws?.close();
    }
  }

  private _setStatus(status: TranslationSessionStatus): void {
    this._status = status;
  }
}

// ─── Node.js variant (ws package) with proper headers ─────────────────────

/**
 * Server-side WebSocket session using the `ws` package.
 * Supports Authorization and OpenAI-Safety-Identifier headers.
 *
 * Usage:
 *   import { createNodeWebSocketSession } from "@ekaone/realtime-translate"
 *   const session = await createNodeWebSocketSession({ apiKey, targetLanguage })
 */
export async function createNodeWebSocketSession(
  config: TranslationSessionConfig
): Promise<TranslationSession> {
  const {
    apiKey,
    targetLanguage,
    safetyIdentifier,
    wsEndpoint = DEFAULT_ENDPOINT,
    model = DEFAULT_MODEL,
  } = config;

  // Dynamically import `ws` — only available server-side.
  // Consumers must have `ws` installed.
  // The indirect string form prevents bundlers from statically analysing
  // this import (which would fail in browser/test environments).
  const wsId = "ws";
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { default: WS } = (await import(/* @vite-ignore */ wsId)) as any;

  const url = `${wsEndpoint}?model=${encodeURIComponent(model)}`;
  const headers: Record<string, string> = {
    Authorization: `Bearer ${apiKey}`,
  };
  if (safetyIdentifier) {
    headers["OpenAI-Safety-Identifier"] = safetyIdentifier;
  }

  const emitter = new TypedEmitter();
  let status: TranslationSessionStatus = "idle";
  let closing = false;
  let closeResolve: (() => void) | null = null;

  const ws = new WS(url, { headers });

  await new Promise<void>((resolve, reject) => {
    ws.on("open", () => {
      status = "ready";
      ws.send(
        JSON.stringify({
          type: "session.update",
          session: { audio: { output: { language: targetLanguage } } },
        })
      );
      resolve();
    });
    ws.on("error", (err: Error) => {
      status = "error";
      reject(err);
    });
  });

  ws.on("message", (raw: Buffer | string) => {
    let event: TranslationServerEvent;
    try {
      event = JSON.parse(raw.toString()) as TranslationServerEvent;
    } catch {
      return;
    }
    emitter.emit(event);
    if (event.type === "session.closed") {
      status = "closed";
      ws.close();
      closeResolve?.();
    }
  });

  ws.on("close", () => {
    if (status !== "closed") status = "closed";
    closeResolve?.();
  });

  const session: TranslationSession = {
    get status() {
      return status;
    },
    on: emitter.on.bind(emitter),
    removeAllListeners: emitter.removeAllListeners.bind(emitter),
    appendAudio(base64Pcm16: string) {
      if (closing) return;
      status = "translating";
      ws.send(
        JSON.stringify({
          type: "session.input_audio_buffer.append",
          audio: base64Pcm16,
        })
      );
    },
    async close() {
      if (closing) return;
      closing = true;
      status = "closing";
      await new Promise<void>((resolve) => {
        closeResolve = resolve;
        ws.send(JSON.stringify({ type: "session.close" }));
      });
    },
  };

  return session;
}
