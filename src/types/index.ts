// Session config

export interface TranslationSessionConfig {
  /** OpenAI API key (server-side) or ephemeral client secret (browser WebRTC). */
  apiKey: string;
  /** BCP-47 language tag for translated output, e.g. "es", "fr", "ja". */
  targetLanguage: string;
  /**
   * Transport to use.
   * - "websocket" — server-side or Node.js pipeline (default)
   * - "webrtc"    — browser mic/audio capture
   */
  transport?: "websocket" | "webrtc";
  /** Safety identifier — hashed user ID sent as OpenAI-Safety-Identifier header. */
  safetyIdentifier?: string;
  /** Custom WebSocket endpoint. Defaults to wss://api.openai.com/v1/realtime/translations */
  wsEndpoint?: string;
  /** Model override. Defaults to "gpt-realtime-translate". */
  model?: string;
}

// Session status

export type TranslationSessionStatus =
  | "idle"
  | "connecting"
  | "ready"
  | "translating"
  | "closing"
  | "closed"
  | "error";

// Server → client events

export interface OutputAudioDeltaEvent {
  type: "session.output_audio.delta";
  delta: string; // base64 PCM16
}

export interface OutputTranscriptDeltaEvent {
  type: "session.output_transcript.delta";
  delta: string;
}

export interface InputTranscriptDeltaEvent {
  type: "session.input_transcript.delta";
  delta: string;
}

export interface SessionClosedEvent {
  type: "session.closed";
}

export interface SessionCreatedEvent {
  type: "session.created";
  session: Record<string, unknown>;
}

export interface SessionUpdatedEvent {
  type: "session.updated";
  session: Record<string, unknown>;
}

export interface ErrorEvent {
  type: "error";
  error: {
    type: string;
    code?: string;
    message: string;
    param?: string;
    event_id?: string;
  };
}

export type TranslationServerEvent =
  | OutputAudioDeltaEvent
  | OutputTranscriptDeltaEvent
  | InputTranscriptDeltaEvent
  | SessionClosedEvent
  | SessionCreatedEvent
  | SessionUpdatedEvent
  | ErrorEvent;

// Session handle

export interface TranslationSession {
  /** Append raw base64-encoded PCM16 audio (24 kHz, mono, 16-bit). */
  appendAudio(base64Pcm16: string): void;
  /**
   * Gracefully close: sends session.close, waits for session.closed,
   * then tears down the underlying transport.
   */
  close(): Promise<void>;
  /** Current session status. */
  readonly status: TranslationSessionStatus;
  /** Register an event handler. */
  on<T extends TranslationServerEvent["type"]>(
    event: T,
    handler: (event: Extract<TranslationServerEvent, { type: T }>) => void,
  ): () => void;
  /** Remove all handlers. */
  removeAllListeners(): void;
}

// React hook types

export interface UseTranslationSessionOptions extends Omit<
  TranslationSessionConfig,
  "transport"
> {
  /**
   * Transport to use. Defaults to "webrtc" in browser environments,
   * "websocket" in server environments.
   */
  transport?: "websocket" | "webrtc";
  /**
   * Called on each translated audio delta (base64 PCM16).
   * The hook handles playback automatically unless you pass this override.
   */
  onAudioDelta?: (delta: string) => void;
  /** Auto-connect on mount. Default: false. */
  autoConnect?: boolean;
}

export interface UseTranslationSessionResult {
  status: TranslationSessionStatus;
  /** Accumulated translated transcript. */
  outputTranscript: string;
  /** Accumulated source transcript. */
  inputTranscript: string;
  /** True while translated transcript deltas are actively arriving (~700 ms idle timeout). */
  isSpeaking: boolean;
  /** The local mic MediaStream (WebRTC transport only). Null for WebSocket or before connect. */
  mediaStream: MediaStream | null;
  /** Connect and start the session. */
  connect(): Promise<void>;
  /** Gracefully close the session. */
  disconnect(): Promise<void>;
  /** Append audio manually (useful when transport is "websocket"). */
  appendAudio(base64Pcm16: string): void;
  /** Last error, if any. */
  error: string | null;
}
