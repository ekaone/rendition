import { TranslationWidget } from "./components/TranslationWidget";

export default function Home() {
  return (
    <main style={{ maxWidth: 640, margin: "2rem auto", padding: "0 1rem" }}>
      <h1>Realtime Translation</h1>
      <p style={{ color: "#666", fontSize: "0.9rem" }}>
        Powered by <code>@ekaone/rendition</code> + OpenAI WebRTC transport.
        Your mic audio is translated in real time — the API key never reaches the browser.
      </p>
      <TranslationWidget />
    </main>
  );
}
