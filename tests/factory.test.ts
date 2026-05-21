import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createTranslationSession } from "../src/core/factory.js";

// ─── Minimal WebSocket mock (same as websocket-session tests) ─────────────

class MockWebSocket {
  static OPEN = 1;
  readyState = MockWebSocket.OPEN;
  onopen: (() => void) | null = null;
  onerror: ((e: unknown) => void) | null = null;
  onmessage: ((evt: { data: string }) => void) | null = null;
  onclose: (() => void) | null = null;
  sent: string[] = [];

  constructor(_url: string) {
    setTimeout(() => this.onopen?.(), 0);
  }
  send(data: string) {
    this.sent.push(data);
  }
  close() {
    this.onclose?.();
  }
}

beforeEach(() => {
  vi.stubGlobal("WebSocket", MockWebSocket);
  // Ensure we're in a "server-like" env so factory defaults to websocket
  vi.stubGlobal("window", undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("createTranslationSession", () => {
  it("returns a session in ready state", async () => {
    const session = await createTranslationSession({
      apiKey: "sk-test",
      targetLanguage: "es",
      transport: "websocket",
    });
    expect(session.status).toBe("ready");
  });

  it("exposes appendAudio, close, on, removeAllListeners", async () => {
    const session = await createTranslationSession({
      apiKey: "sk-test",
      targetLanguage: "ja",
      transport: "websocket",
    });
    expect(typeof session.appendAudio).toBe("function");
    expect(typeof session.close).toBe("function");
    expect(typeof session.on).toBe("function");
    expect(typeof session.removeAllListeners).toBe("function");
  });

  it("defaults to websocket when window is undefined", async () => {
    const session = await createTranslationSession({
      apiKey: "sk-test",
      targetLanguage: "fr",
      // no transport specified
    });
    expect(session.status).toBe("ready");
  });
});
