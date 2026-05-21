/**
 * Example: Browser WebRTC translation (Vite + React)
 *
 * In production, the apiKey here should be a short-lived ephemeral client
 * secret fetched from your backend — never ship your raw OpenAI key to the browser.
 *
 * Backend endpoint example (Express / Next.js API route):
 *   POST /api/translation-token
 *   → { clientSecret: "eph-..." }
 */

import { useTranslationSession } from "@ekaone/realtime-translate/react";

export function TranslationWidget() {
  const {
    status,
    outputTranscript,
    inputTranscript,
    connect,
    disconnect,
    error,
  } = useTranslationSession({
    apiKey: "eph-your-ephemeral-client-secret",
    targetLanguage: "es", // BCP-47 tag
    transport: "webrtc",  // mic → WebRTC → OpenAI
  });

  return (
    <div>
      <p>Status: {status}</p>

      <button onClick={connect} disabled={status !== "idle" && status !== "closed"}>
        Start
      </button>
      <button onClick={disconnect} disabled={status === "idle" || status === "closed"}>
        Stop
      </button>

      {error && <p style={{ color: "red" }}>Error: {error}</p>}

      <div>
        <h3>You said (source)</h3>
        <p>{inputTranscript || "—"}</p>
      </div>

      <div>
        <h3>Translation</h3>
        <p>{outputTranscript || "—"}</p>
      </div>
    </div>
  );
}
