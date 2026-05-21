import { describe, it, expect, vi } from "vitest";
import { TypedEmitter } from "../src/core/emitter.js";
import type { TranslationServerEvent } from "../src/types/index.js";

describe("TypedEmitter", () => {
  it("calls registered handler on emit", () => {
    const emitter = new TypedEmitter();
    const handler = vi.fn();
    emitter.on("session.output_transcript.delta", handler);
    const event: TranslationServerEvent = {
      type: "session.output_transcript.delta",
      delta: "hola",
    };
    emitter.emit(event);
    expect(handler).toHaveBeenCalledWith(event);
  });

  it("returns an unsubscribe function", () => {
    const emitter = new TypedEmitter();
    const handler = vi.fn();
    const unsub = emitter.on("session.input_transcript.delta", handler);
    unsub();
    emitter.emit({ type: "session.input_transcript.delta", delta: "x" });
    expect(handler).not.toHaveBeenCalled();
  });

  it("supports multiple handlers for the same event", () => {
    const emitter = new TypedEmitter();
    const h1 = vi.fn();
    const h2 = vi.fn();
    emitter.on("session.closed", h1);
    emitter.on("session.closed", h2);
    emitter.emit({ type: "session.closed" });
    expect(h1).toHaveBeenCalledOnce();
    expect(h2).toHaveBeenCalledOnce();
  });

  it("removeAllListeners clears all handlers", () => {
    const emitter = new TypedEmitter();
    const handler = vi.fn();
    emitter.on("session.closed", handler);
    emitter.removeAllListeners();
    emitter.emit({ type: "session.closed" });
    expect(handler).not.toHaveBeenCalled();
  });

  it("does not call handlers for different event types", () => {
    const emitter = new TypedEmitter();
    const handler = vi.fn();
    emitter.on("session.output_audio.delta", handler);
    emitter.emit({ type: "session.closed" });
    expect(handler).not.toHaveBeenCalled();
  });

  it("handles error events", () => {
    const emitter = new TypedEmitter();
    const handler = vi.fn();
    emitter.on("error", handler);
    const errEvent: TranslationServerEvent = {
      type: "error",
      error: { type: "invalid_request_error", message: "bad input" },
    };
    emitter.emit(errEvent);
    expect(handler).toHaveBeenCalledWith(errEvent);
  });
});
