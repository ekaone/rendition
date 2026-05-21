"use client";

import { useState, useCallback } from "react";
import { useTranslationSession } from "@ekaone/rendition/react";

const LANGUAGES: { label: string; value: string }[] = [
  { label: "Spanish", value: "es" },
  { label: "French", value: "fr" },
  { label: "Japanese", value: "ja" },
  { label: "German", value: "de" },
  { label: "Portuguese", value: "pt" },
  { label: "Indonesian", value: "id" },
];

// ─── Outer shell — owns token fetching ───────────────────────────────────────

export function TranslationWidget() {
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [targetLanguage, setTargetLanguage] = useState("es");
  const [fetching, setFetching] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const fetchToken = useCallback(async () => {
    setFetching(true);
    setFetchError(null);
    try {
      const res = await fetch("/api/translation-token", { method: "POST" });
      if (!res.ok) throw new Error(`Token request failed: ${res.status}`);
      const data = (await res.json()) as { clientSecret?: string; error?: string };
      if (data.error) throw new Error(data.error);
      setClientSecret(data.clientSecret!);
    } catch (err) {
      setFetchError(err instanceof Error ? err.message : String(err));
    } finally {
      setFetching(false);
    }
  }, []);

  if (!clientSecret) {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
        <label>
          Translate into:{" "}
          <select
            value={targetLanguage}
            onChange={(e) => setTargetLanguage(e.target.value)}
          >
            {LANGUAGES.map((l) => (
              <option key={l.value} value={l.value}>
                {l.label}
              </option>
            ))}
          </select>
        </label>

        <button onClick={fetchToken} disabled={fetching} style={{ width: "fit-content" }}>
          {fetching ? "Getting session…" : "Start Translation"}
        </button>

        {fetchError && <p style={{ color: "red" }}>Error: {fetchError}</p>}
      </div>
    );
  }

  return (
    <TranslationSession
      clientSecret={clientSecret}
      targetLanguage={targetLanguage}
      onReset={() => setClientSecret(null)}
    />
  );
}

// ─── Inner session — owns the hook ───────────────────────────────────────────

function TranslationSession({
  clientSecret,
  targetLanguage,
  onReset,
}: {
  clientSecret: string;
  targetLanguage: string;
  onReset: () => void;
}) {
  const {
    status,
    outputTranscript,
    inputTranscript,
    isSpeaking,
    mediaStream,
    disconnect,
    error,
  } = useTranslationSession({
    apiKey: clientSecret,
    targetLanguage,
    transport: "webrtc",
    autoConnect: true, // connects immediately — token is already in hand
  });

  function toggleMic() {
    if (!mediaStream) return;
    for (const track of mediaStream.getAudioTracks()) {
      track.enabled = !track.enabled;
    }
  }

  const isMicMuted =
    !!mediaStream && mediaStream.getAudioTracks().every((t) => !t.enabled);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
      <p>
        Status: <strong>{status}</strong>
        {isSpeaking && (
          <span style={{ marginLeft: "0.5rem", color: "#0070f3" }}>— speaking</span>
        )}
      </p>

      <div style={{ display: "flex", gap: "0.5rem" }}>
        <button onClick={toggleMic} disabled={!mediaStream}>
          {isMicMuted ? "Unmute mic" : "Mute mic"}
        </button>
        <button
          onClick={async () => {
            await disconnect();
            onReset();
          }}
          disabled={status === "closing"}
        >
          Stop
        </button>
      </div>

      {error && <p style={{ color: "red" }}>Error: {error}</p>}

      <section>
        <h2 style={{ fontSize: "1rem", margin: "0 0 0.25rem" }}>You said (source)</h2>
        <p style={{ margin: 0, minHeight: "1.4rem" }}>{inputTranscript || "—"}</p>
      </section>

      <section>
        <h2 style={{ fontSize: "1rem", margin: "0 0 0.25rem" }}>Translation</h2>
        <p style={{ margin: 0, minHeight: "1.4rem" }}>{outputTranscript || "—"}</p>
      </section>
    </div>
  );
}
