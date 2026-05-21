import { useTranslationSession } from "@ekaone/rendition/react";

export default function App() {
  const {
    status,
    outputTranscript,
    inputTranscript,
    isSpeaking,
    mediaStream,
    connect,
    disconnect,
    error,
  } = useTranslationSession({
    apiKey: import.meta.env.VITE_OPENAI_API_KEY ?? "",
    targetLanguage: "es",
    transport: "webrtc",
  });

  function toggleMic() {
    if (!mediaStream) return;
    for (const track of mediaStream.getAudioTracks()) {
      track.enabled = !track.enabled;
    }
  }

  return (
    <main style={{ fontFamily: "sans-serif", maxWidth: 640, margin: "2rem auto", padding: "0 1rem" }}>
      <h1>Rendition — Realtime Translation Demo</h1>

      <p>
        Status: <strong>{status}</strong>
        {isSpeaking && <span style={{ marginLeft: "0.5rem", color: "#0070f3" }}>(speaking)</span>}
      </p>

      <div style={{ display: "flex", gap: "0.5rem", margin: "1rem 0" }}>
        <button onClick={connect} disabled={status !== "idle" && status !== "closed"}>
          Start
        </button>
        <button onClick={disconnect} disabled={status === "idle" || status === "closed"}>
          Stop
        </button>
        <button onClick={toggleMic} disabled={!mediaStream}>
          Mute / Unmute mic
        </button>
      </div>

      {error && <p style={{ color: "red" }}>Error: {error}</p>}

      <section>
        <h2>You said (source)</h2>
        <p>{inputTranscript || "—"}</p>
      </section>

      <section>
        <h2>Translation (Spanish)</h2>
        <p>{outputTranscript || "—"}</p>
      </section>
    </main>
  );
}
