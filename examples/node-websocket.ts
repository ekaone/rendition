/**
 * Example: Server-side WebSocket translation (Node.js / Twilio / SIP)
 *
 * pnpm add ws
 * pnpm add @ekaone/realtime-translate
 */

import { createNodeWebSocketSession } from "../dist/index.js";
import { float32ToBase64Pcm16 } from "@ekaone/realtime-translate";

async function main() {
  const session = await createNodeWebSocketSession({
    apiKey: process.env.OPENAI_API_KEY ?? "",
    targetLanguage: "fr",
    safetyIdentifier: "hashed-user-id-abc123",
  });

  console.log("Session ready, status:", session.status);

  session.on("session.output_transcript.delta", (evt) => {
    process.stdout.write(evt.delta);
  });

  session.on("session.input_transcript.delta", (evt) => {
    process.stderr.write(`[src] ${evt.delta}`);
  });

  session.on("session.output_audio.delta", (evt) => {
    // Write PCM16 audio delta to your media output (Twilio, SIP, etc.)
    console.log(`[audio delta] ${evt.delta.length} base64 chars`);
  });

  // Simulate appending audio from an incoming stream
  // In production: pipe Twilio Media Streams / SIP RTP here
  const silenceChunk = float32ToBase64Pcm16(new Float32Array(4800)); // 200ms of silence
  for (let i = 0; i < 5; i++) {
    session.appendAudio(silenceChunk);
    await new Promise((r) => setTimeout(r, 200));
  }

  // Gracefully close
  await session.close();
  console.log("\nSession closed.");
}

main().catch(console.error);
