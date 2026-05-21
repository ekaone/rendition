# > Under development, not released yet

# @ekaone/rendition

OpenAI Realtime Translation SDK, including WebSocket + WebRTC, React hook, zero-dependency core.

---

## Install

```bash
# using npm
npm install @ekaone/rendition

# using yarn
yarn add @ekaone/rendition

# using bun
bun add @ekaone/rendition
```

Peer dependency for React adapter:

```bash
# using npm
npm install react react-dom

# using yarn
yarn add react react-dom

# using bun
bun add react react-dom
```

---

## Transports

| Transport   | When to use |
|-------------|-------------|
| `"webrtc"`  | Browser mic/audio capture (default in browser environments) |
| `"websocket"` | Server-side pipelines — Twilio, SIP, broadcast ingest, media workers |

---

## React hook (Vite / Next.js)

```tsx
import { useTranslationSession } from "@ekaone/rendition/react";

function TranslationWidget() {
  const {
    status,
    outputTranscript,
    inputTranscript,
    connect,
    disconnect,
    error,
  } = useTranslationSession({
    apiKey: ephemeralClientSecret, // from your backend — never ship raw key to browser
    targetLanguage: "es",          // BCP-47 tag
    transport: "webrtc",           // mic → WebRTC → OpenAI
  });

  return (
    <div>
      <p>Status: {status}</p>
      <button onClick={connect}>Start</button>
      <button onClick={disconnect}>Stop</button>
      {error && <p>Error: {error}</p>}
      <p><strong>Source:</strong> {inputTranscript}</p>
      <p><strong>Translation:</strong> {outputTranscript}</p>
    </div>
  );
}
```

### Hook options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `apiKey` | `string` | required | OpenAI API key or ephemeral client secret |
| `targetLanguage` | `string` | required | BCP-47 output language tag, e.g. `"es"`, `"fr"`, `"ja"` |
| `transport` | `"webrtc" \| "websocket"` | `"webrtc"` in browser | Transport to use |
| `safetyIdentifier` | `string` | — | Hashed user ID for OpenAI-Safety-Identifier header |
| `model` | `string` | `"gpt-realtime-translate"` | Model override |
| `wsEndpoint` | `string` | OpenAI default | Custom WebSocket endpoint |
| `onAudioDelta` | `(delta: string) => void` | — | Override audio playback (WebSocket path) |
| `autoConnect` | `boolean` | `false` | Connect automatically on mount |

### Hook result

| Field | Type | Description |
|-------|------|-------------|
| `status` | `TranslationSessionStatus` | `idle \| connecting \| ready \| translating \| closing \| closed \| error` |
| `outputTranscript` | `string` | Accumulated translated transcript |
| `inputTranscript` | `string` | Accumulated source transcript |
| `connect` | `() => Promise<void>` | Start the session |
| `disconnect` | `() => Promise<void>` | Gracefully close |
| `appendAudio` | `(b64: string) => void` | Append audio (WebSocket path) |
| `error` | `string \| null` | Last error message |

---

## Core API (framework-agnostic)

### `createTranslationSession(config)`

```ts
import { createTranslationSession } from "@ekaone/rendition";

const session = await createTranslationSession({
  apiKey: process.env.OPENAI_API_KEY,
  targetLanguage: "fr",
  transport: "websocket",
});

session.on("session.output_transcript.delta", (evt) => {
  process.stdout.write(evt.delta);
});

session.on("session.output_audio.delta", (evt) => {
  // write evt.delta (base64 PCM16) to your media output
});

session.appendAudio(base64Pcm16Chunk);

// When source stream ends:
await session.close();
```

### `createNodeWebSocketSession(config)`

Server-side variant using the `ws` package — supports `Authorization` and
`OpenAI-Safety-Identifier` headers correctly.

```ts
import { createNodeWebSocketSession } from "@ekaone/rendition";

const session = await createNodeWebSocketSession({
  apiKey: process.env.OPENAI_API_KEY,
  targetLanguage: "ja",
  safetyIdentifier: "hashed-user-id",
});
```

Requires `ws` installed as a dependency:

```bash
pnpm add ws
```

---

## Audio utilities

```ts
import {
  float32ToBase64Pcm16,
  base64Pcm16ToFloat32,
  playPcm16Delta,
} from "@ekaone/rendition";

// Web Audio Float32 → base64 PCM16 (for appendAudio)
const b64 = float32ToBase64Pcm16(float32Array);

// base64 PCM16 → Float32 (for custom playback)
const float32 = base64Pcm16ToFloat32(b64);

// Play a delta chunk directly via Web Audio API
playPcm16Delta(audioContext, b64, 24000);
```

---

## Session events

| Event | Payload | Description |
|-------|---------|-------------|
| `session.output_audio.delta` | `{ delta: string }` | Base64 PCM16 translated audio chunk |
| `session.output_transcript.delta` | `{ delta: string }` | Translated transcript delta |
| `session.input_transcript.delta` | `{ delta: string }` | Source transcript delta |
| `session.closed` | — | Session fully closed |
| `session.created` | `{ session }` | Session created |
| `session.updated` | `{ session }` | Session config updated |
| `error` | `{ error }` | API error |

---

## Session lifecycle

```
idle → connecting → ready → translating → closing → closed
                                        ↘ error
```

WebSocket teardown follows the spec exactly:

1. Send `session.close`
2. Continue reading events
3. Receive `session.closed` → close the socket

---

## Architecture

```
@ekaone/rendition
├── src/
│   ├── types/         # Shared TypeScript types
│   ├── core/
│   │   ├── emitter.ts          # Typed zero-dep event emitter
│   │   ├── audio.ts            # PCM16 ↔ Float32, Web Audio playback
│   │   ├── websocket-session.ts # Browser + Node WS sessions
│   │   ├── webrtc-session.ts   # Browser WebRTC session
│   │   └── factory.ts          # createTranslationSession()
│   ├── react/
│   │   ├── useTranslationSession.ts
│   │   └── index.ts
│   └── index.ts       # Core barrel
├── tests/
└── examples/
```

---

## License

MIT © [Eka Prasetia](./LICENSE)

## Links

- [npm Package](https://www.npmjs.com/package/@ekaone/rendition)
- [GitHub Repository](https://github.com/ekaone/rendition)
- [Issue Tracker](https://github.com/ekaone/rendition/issues)

---

⭐ If this library helps you, please consider giving it a star on GitHub!