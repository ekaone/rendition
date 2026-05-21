# CLAUDE.md — @ekaone/rendition

## Package identity

- **npm:** `@ekaone/rendition`
- **Version:** `0.1.0`
- **Purpose:** OpenAI Realtime Translation SDK — WebSocket + WebRTC transports, React hook, zero-dependency core
- **Toolchain:** pnpm + tsup + vitest + OIDC trusted publishing (no NPM_TOKEN, no NODE_AUTH_TOKEN)

---

## Commands

```bash
pnpm install        # install deps
pnpm build          # tsup — ESM + CJS + DTS for both entry points
pnpm test           # vitest run
pnpm test:watch     # vitest watch
pnpm typecheck      # tsc --noEmit
pnpm dev            # tsup --watch
```

---

## Source layout

```
src/
├── types/
│   └── index.ts                  # All shared TypeScript types
├── core/
│   ├── emitter.ts                # Typed zero-dep event emitter (no external deps)
│   ├── audio.ts                  # PCM16 ↔ Float32 conversion + Web Audio playback
│   ├── websocket-session.ts      # WebSocketSession class + createNodeWebSocketSession()
│   ├── webrtc-session.ts         # WebRTCSession class (browser mic → RTCPeerConnection)
│   └── factory.ts                # createTranslationSession() — auto-detects transport
├── react/
│   ├── useTranslationSession.ts  # React hook — lifecycle, transcripts, audio playback
│   └── index.ts                  # React barrel
└── index.ts                      # Core barrel
```

---

## Exports

| Import path | Contents |
|---|---|
| `@ekaone/rendition` | `createTranslationSession`, `createNodeWebSocketSession`, `WebSocketSession`, `WebRTCSession`, audio utils, all types |
| `@ekaone/rendition/react` | `useTranslationSession`, hook types |

---

## Transport decision

| Transport | Entry point | When to use |
|---|---|---|
| `"webrtc"` | `WebRTCSession` | Browser mic capture — audio flows via `RTCPeerConnection` media track, playback via remote track |
| `"websocket"` | `WebSocketSession` / `createNodeWebSocketSession` | Server-side pipelines (Twilio, SIP, broadcast) — manual `appendAudio(base64Pcm16)` |

`createTranslationSession()` auto-selects: `"webrtc"` when `window` is defined, `"websocket"` otherwise.

---

## OpenAI API endpoints used

| Purpose | Endpoint |
|---|---|
| WebSocket session | `wss://api.openai.com/v1/realtime/translations?model=gpt-realtime-translate` |
| WebRTC SDP exchange | `https://api.openai.com/v1/realtime/translations/sessions` |

**Headers (WebSocket / Node only):**
- `Authorization: Bearer <apiKey>`
- `OpenAI-Safety-Identifier: <hashedUserId>` (optional)

Browser WebSocket uses the subprotocol array for auth:
`["realtime", "openai-insecure-api-key.<key>", "openai-beta.realtime-v1"]`

---

## Session lifecycle

```
idle → connecting → ready → translating → closing → closed
                                        ↘ error
```

**Graceful WebSocket teardown (spec requirement):**
1. Send `{ type: "session.close" }`
2. Keep reading events — do NOT close the socket yet
3. Receive `{ type: "session.closed" }` → then close

Skipping step 2 drops buffered translated audio still draining from the session.

---

## Server events handled

| Event type | Payload | Description |
|---|---|---|
| `session.output_audio.delta` | `{ delta: string }` | Base64 PCM16 translated audio chunk |
| `session.output_transcript.delta` | `{ delta: string }` | Translated transcript delta |
| `session.input_transcript.delta` | `{ delta: string }` | Source transcript delta |
| `session.closed` | — | Session fully flushed and closed |
| `session.created` | `{ session }` | Confirmed session created |
| `session.updated` | `{ session }` | Confirmed session config update |
| `error` | `{ error }` | API error object |

---

## Audio utilities (`src/core/audio.ts`)

- `float32ToBase64Pcm16(float32)` — Web Audio Float32 → base64 PCM16 (for WebSocket `appendAudio`)
- `base64Pcm16ToFloat32(b64)` — base64 PCM16 → Float32 (for custom playback)
- `playPcm16Delta(context, b64, sampleRate?)` — play an output delta via Web Audio API

> **Open design question (v0.2.0):** Consider moving these to a `/utils` subpath export
> (`@ekaone/rendition/utils`) to signal they are helpers, not session protocol.
> Longer term candidate for a standalone `@ekaone/pcm-utils` package.

---

## Key implementation details

### `ws` dynamic import (websocket-session.ts)
The `createNodeWebSocketSession` function imports `ws` at runtime via:
```ts
const wsId = "ws";
const { default: WS } = await import(/* @vite-ignore */ wsId);
```
The indirect variable + `@vite-ignore` prevents bundlers and Vitest from trying to
statically resolve `ws` in browser/test environments. Consumers must `pnpm add ws` themselves.

### `exactOptionalPropertyTypes: true`
tsconfig has strict optional property checking. When spreading optional config fields,
use conditional spread:
```ts
const config: TranslationSessionConfig = {
  apiKey,
  targetLanguage,
  ...(safetyIdentifier !== undefined && { safetyIdentifier }),
  ...(wsEndpoint !== undefined && { wsEndpoint }),
};
```

### React hook auto-cleanup
`useTranslationSession` calls `disconnect()` on unmount when `autoConnect: true`.
Manual `connect()` usage does not auto-cleanup — caller owns the lifecycle.

---

## Tests (`tests/`)

| File | Coverage |
|---|---|
| `audio.test.ts` | PCM16 encode/decode round-trip, clamping, silence |
| `emitter.test.ts` | Handler registration, unsubscribe, multi-handler, removeAllListeners |
| `websocket-session.test.ts` | Full session lifecycle with mocked WebSocket global |
| `factory.test.ts` | `createTranslationSession` with mocked WebSocket |

**Test environment:** `jsdom` (vitest). WebSocket is stubbed globally via `vi.stubGlobal`.
`ws` package is never imported in tests — the mock replaces the global before any session code runs.

Run: `pnpm test` — all 26 tests must pass before any PR.

---

## CI/CD

- **CI** (`.github/workflows/ci.yml`): push/PR to `main` → typecheck + test + build
- **Release** (`.github/workflows/release.yml`): push tag `v*` → typecheck + test + build + `npm publish --provenance`
- **Auth:** OIDC trusted publishing — no `NPM_TOKEN`, no `NODE_AUTH_TOKEN` secret needed
- **`paths-ignore`:** `**.md`, `LICENSE`, `.gitignore`

---

## v0.1.0 shipped

- `/utils` subpath export (`@ekaone/rendition/utils`) — `float32ToBase64Pcm16`, `base64Pcm16ToFloat32`, `playPcm16Delta`
- `useTranslationSession` — `isSpeaking` boolean (700 ms debounce on output transcript deltas)
- `useTranslationSession` — `mediaStream: MediaStream | null` (WebRTC mic stream, for mute/replace)
- `WebRTCSession.mediaStream` getter exposing the local mic `MediaStream`
- Fixed `"types "` typo in `package.json` exports map
- Demo app at `examples/demo/` (Vite + React, path-aliased to local `dist/`)

## v0.2.0 planned

- Conversational mode helper: `createBidirectionalSession(configA, configB)` — two sessions, two directions
- `@ekaone/pcm-utils` candidate if other packages need PCM utilities