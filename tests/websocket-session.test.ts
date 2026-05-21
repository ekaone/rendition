import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { WebSocketSession } from "../src/core/websocket-session.js";

// ─── Minimal WebSocket mock ──────────────────────────────────────────────────

type WsHandler = (data?: unknown) => void;

class MockWebSocket {
  static OPEN = 1;
  readyState = MockWebSocket.OPEN;

  onopen: WsHandler | null = null;
  onerror: WsHandler | null = null;
  onmessage: ((evt: { data: string }) => void) | null = null;
  onclose: WsHandler | null = null;

  sent: string[] = [];

  constructor(public url: string) {
    // Simulate async open
    setTimeout(() => this.onopen?.(), 0);
  }

  send(data: string) {
    this.sent.push(data);
  }

  close() {
    this.onclose?.();
  }

  /** Test helper — push a server event into the session */
  serverSend(event: object) {
    this.onmessage?.({ data: JSON.stringify(event) });
  }
}

let mockWsInstance: MockWebSocket;

beforeEach(() => {
  vi.stubGlobal(
    "WebSocket",
    class extends MockWebSocket {
      constructor(url: string) {
        super(url);
        mockWsInstance = this;
      }
    }
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

// ─── Helpers ─────────────────────────────────────────────────────────────────

function makeSession(targetLanguage = "es") {
  return new WebSocketSession({
    apiKey: "test-key",
    targetLanguage,
    transport: "websocket",
  });
}

async function connectSession(session: WebSocketSession) {
  const connectPromise = (
    session as unknown as { connect(): Promise<void> }
  ).connect();
  // Wait for the microtask that triggers onopen
  await new Promise((r) => setTimeout(r, 10));
  await connectPromise;
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe("WebSocketSession", () => {
  it("transitions to ready after open", async () => {
    const session = makeSession();
    await connectSession(session);
    expect(session.status).toBe("ready");
  });

  it("sends session.update with target language on open", async () => {
    const session = makeSession("fr");
    await connectSession(session);
    const messages = mockWsInstance.sent.map((s) => JSON.parse(s));
    const update = messages.find((m) => m.type === "session.update");
    expect(update).toBeDefined();
    expect(update.session.audio.output.language).toBe("fr");
  });

  it("appendAudio sends session.input_audio_buffer.append", async () => {
    const session = makeSession();
    await connectSession(session);
    session.appendAudio("base64audiodata==");
    const messages = mockWsInstance.sent.map((s) => JSON.parse(s));
    const append = messages.find(
      (m) => m.type === "session.input_audio_buffer.append"
    );
    expect(append).toBeDefined();
    expect(append.audio).toBe("base64audiodata==");
  });

  it("transitions to translating after appendAudio", async () => {
    const session = makeSession();
    await connectSession(session);
    session.appendAudio("abc==");
    expect(session.status).toBe("translating");
  });

  it("emits output_transcript.delta events", async () => {
    const session = makeSession();
    await connectSession(session);
    const handler = vi.fn();
    session.on("session.output_transcript.delta", handler);
    mockWsInstance.serverSend({
      type: "session.output_transcript.delta",
      delta: "Hola",
    });
    expect(handler).toHaveBeenCalledWith(
      expect.objectContaining({ delta: "Hola" })
    );
  });

  it("emits input_transcript.delta events", async () => {
    const session = makeSession();
    await connectSession(session);
    const handler = vi.fn();
    session.on("session.input_transcript.delta", handler);
    mockWsInstance.serverSend({
      type: "session.input_transcript.delta",
      delta: "Hello",
    });
    expect(handler).toHaveBeenCalledWith(
      expect.objectContaining({ delta: "Hello" })
    );
  });

  it("emits output_audio.delta events", async () => {
    const session = makeSession();
    await connectSession(session);
    const handler = vi.fn();
    session.on("session.output_audio.delta", handler);
    mockWsInstance.serverSend({
      type: "session.output_audio.delta",
      delta: "pcmbase64==",
    });
    expect(handler).toHaveBeenCalledWith(
      expect.objectContaining({ delta: "pcmbase64==" })
    );
  });

  it("close() sends session.close and waits for session.closed", async () => {
    const session = makeSession();
    await connectSession(session);

    let closeResolved = false;
    const closePromise = session.close().then(() => {
      closeResolved = true;
    });

    // session.close event should have been sent
    const messages = mockWsInstance.sent.map((s) => JSON.parse(s));
    expect(messages.some((m) => m.type === "session.close")).toBe(true);

    // Not yet resolved
    expect(closeResolved).toBe(false);

    // Server confirms close
    mockWsInstance.serverSend({ type: "session.closed" });
    await closePromise;

    expect(closeResolved).toBe(true);
    expect(session.status).toBe("closed");
  });

  it("does not send audio after close() is initiated", async () => {
    const session = makeSession();
    await connectSession(session);

    session.close();
    const sentBefore = mockWsInstance.sent.length;
    session.appendAudio("shouldbedropped==");
    expect(mockWsInstance.sent.length).toBe(sentBefore);
  });

  it("removeAllListeners stops all event handlers", async () => {
    const session = makeSession();
    await connectSession(session);
    const handler = vi.fn();
    session.on("session.output_transcript.delta", handler);
    session.removeAllListeners();
    mockWsInstance.serverSend({
      type: "session.output_transcript.delta",
      delta: "test",
    });
    expect(handler).not.toHaveBeenCalled();
  });

  it("emits error events", async () => {
    const session = makeSession();
    await connectSession(session);
    const handler = vi.fn();
    session.on("error", handler);
    mockWsInstance.serverSend({
      type: "error",
      error: { type: "server_error", message: "something went wrong" },
    });
    expect(handler).toHaveBeenCalledWith(
      expect.objectContaining({
        error: expect.objectContaining({ message: "something went wrong" }),
      })
    );
  });

  it("ignores malformed JSON messages", async () => {
    const session = makeSession();
    await connectSession(session);
    expect(() =>
      mockWsInstance.onmessage?.({ data: "not-json{{" })
    ).not.toThrow();
  });

  it("connect() is idempotent — second call is a no-op", async () => {
    const session = makeSession();
    await connectSession(session);
    const firstStatus = session.status;
    await connectSession(session); // should not throw or reset
    expect(session.status).toBe(firstStatus);
  });
});
