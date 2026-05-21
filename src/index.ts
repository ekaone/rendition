/**
 * @file index.ts
 * @description Core entry point for @ekaone/rendition.
 * @author Eka Prasetia
 * @website https://prasetia.me
 * @license MIT
 */

export { createTranslationSession } from "./core/factory.js";
export { WebSocketSession } from "./core/websocket-session.js";
export { createNodeWebSocketSession } from "./core/websocket-session.js";
export { WebRTCSession } from "./core/webrtc-session.js";
export {
  float32ToBase64Pcm16,
  base64Pcm16ToFloat32,
  playPcm16Delta,
} from "./core/audio.js";
export type {
  TranslationSession,
  TranslationSessionConfig,
  TranslationSessionStatus,
  TranslationServerEvent,
  OutputAudioDeltaEvent,
  OutputTranscriptDeltaEvent,
  InputTranscriptDeltaEvent,
  SessionClosedEvent,
  UseTranslationSessionOptions,
  UseTranslationSessionResult,
} from "./types/index.js";
