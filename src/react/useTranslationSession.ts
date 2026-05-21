import { useCallback, useEffect, useRef, useState } from "react";
import { WebRTCSession } from "../core/webrtc-session.js";
import { WebSocketSession } from "../core/websocket-session.js";
import { playPcm16Delta } from "../core/audio.js";
import type {
  TranslationSession,
  TranslationSessionConfig,
  TranslationSessionStatus,
  UseTranslationSessionOptions,
  UseTranslationSessionResult,
} from "../types/index.js";

/**
 * React hook for OpenAI Realtime Translation.
 *
 * Handles session lifecycle, transcript accumulation, and audio playback.
 * Works with Vite + React and Next.js (client components only).
 *
 * @example
 * ```tsx
 * const { status, outputTranscript, inputTranscript, connect, disconnect } =
 *   useTranslationSession({
 *     apiKey: ephemeralSecret,
 *     targetLanguage: "es",
 *   });
 * ```
 */
export function useTranslationSession(
  options: UseTranslationSessionOptions,
): UseTranslationSessionResult {
  const {
    apiKey,
    targetLanguage,
    transport,
    safetyIdentifier,
    wsEndpoint,
    model,
    onAudioDelta,
    autoConnect = false,
  } = options;

  const [status, setStatus] = useState<TranslationSessionStatus>("idle");
  const [outputTranscript, setOutputTranscript] = useState("");
  const [inputTranscript, setInputTranscript] = useState("");
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [mediaStream, setMediaStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);

  const sessionRef = useRef<TranslationSession | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const isSpeakingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Determine effective transport
  const effectiveTransport =
    transport ?? (typeof window !== "undefined" ? "webrtc" : "websocket");

  const connect = useCallback(async () => {
    if (sessionRef.current) return;
    setError(null);
    setOutputTranscript("");
    setInputTranscript("");
    setStatus("connecting");

    try {
      const config: TranslationSessionConfig = {
        apiKey,
        targetLanguage,
        transport: effectiveTransport,
        ...(safetyIdentifier !== undefined && { safetyIdentifier }),
        ...(wsEndpoint !== undefined && { wsEndpoint }),
        ...(model !== undefined && { model }),
      };

      let session: TranslationSession;

      if (effectiveTransport === "webrtc") {
        const s = new WebRTCSession(config);
        await s.connect();
        setMediaStream(s.mediaStream);
        session = s;
      } else {
        const s = new WebSocketSession(config);
        await (s as WebSocketSession & { connect(): Promise<void> }).connect();
        session = s;
      }

      sessionRef.current = session;

      // Audio context for PCM16 playback (WebSocket path only;
      // WebRTC plays via the remote track automatically)
      if (effectiveTransport === "websocket") {
        audioContextRef.current = new AudioContext({ sampleRate: 24000 });
      }

      session.on("session.output_audio.delta", (evt) => {
        if (onAudioDelta) {
          onAudioDelta(evt.delta);
        } else if (
          effectiveTransport === "websocket" &&
          audioContextRef.current
        ) {
          playPcm16Delta(audioContextRef.current, evt.delta);
        }
      });

      session.on("session.output_transcript.delta", (evt) => {
        setOutputTranscript((prev) => prev + evt.delta);
        setIsSpeaking(true);
        if (isSpeakingTimerRef.current) clearTimeout(isSpeakingTimerRef.current);
        isSpeakingTimerRef.current = setTimeout(() => setIsSpeaking(false), 700);
      });

      session.on("session.input_transcript.delta", (evt) => {
        setInputTranscript((prev) => prev + evt.delta);
      });

      session.on("session.closed", () => {
        setStatus("closed");
        sessionRef.current = null;
      });

      session.on("error", (evt) => {
        setError(evt.error.message);
        setStatus("error");
      });

      // Reflect translating status from session
      const originalAppend = session.appendAudio.bind(session);
      session.appendAudio = (b64: string) => {
        setStatus("translating");
        originalAppend(b64);
      };

      setStatus(session.status === "ready" ? "ready" : "translating");
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(message);
      setStatus("error");
    }
  }, [
    apiKey,
    targetLanguage,
    effectiveTransport,
    safetyIdentifier,
    wsEndpoint,
    model,
    onAudioDelta,
  ]);

  const disconnect = useCallback(async () => {
    if (!sessionRef.current) return;
    await sessionRef.current.close();
    sessionRef.current = null;
    await audioContextRef.current?.close();
    audioContextRef.current = null;
    if (isSpeakingTimerRef.current) {
      clearTimeout(isSpeakingTimerRef.current);
      isSpeakingTimerRef.current = null;
    }
    setIsSpeaking(false);
    setMediaStream(null);
    setStatus("closed");
  }, []);

  const appendAudio = useCallback((base64Pcm16: string) => {
    sessionRef.current?.appendAudio(base64Pcm16);
  }, []);

  // Auto-connect
  useEffect(() => {
    if (autoConnect) {
      void connect();
    }
    return () => {
      void disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoConnect]);

  return {
    status,
    outputTranscript,
    inputTranscript,
    isSpeaking,
    mediaStream,
    connect,
    disconnect,
    appendAudio,
    error,
  };
}
