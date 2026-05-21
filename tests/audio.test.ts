import { describe, it, expect } from "vitest";
import {
  float32ToBase64Pcm16,
  base64Pcm16ToFloat32,
} from "../src/core/audio.js";

describe("float32ToBase64Pcm16", () => {
  it("encodes silence (all zeros) to a base64 string", () => {
    const silence = new Float32Array(480).fill(0);
    const b64 = float32ToBase64Pcm16(silence);
    expect(typeof b64).toBe("string");
    expect(b64.length).toBeGreaterThan(0);
  });

  it("round-trips through base64Pcm16ToFloat32", () => {
    const input = new Float32Array([0, 0.5, -0.5, 1, -1]);
    const b64 = float32ToBase64Pcm16(input);
    const output = base64Pcm16ToFloat32(b64);
    expect(output.length).toBe(input.length);
    for (let i = 0; i < input.length; i++) {
      expect(output[i]).toBeCloseTo(input[i] ?? 0, 2);
    }
  });

  it("clamps values outside [-1, 1]", () => {
    const clamped = new Float32Array([2, -2]);
    const b64 = float32ToBase64Pcm16(clamped);
    const output = base64Pcm16ToFloat32(b64);
    expect(output[0]).toBeCloseTo(1, 1);
    expect(output[1]).toBeCloseTo(-1, 1);
  });
});

describe("base64Pcm16ToFloat32", () => {
  it("decodes known silent PCM16 bytes", () => {
    // 4 bytes = 2 samples of 0
    const silentB64 = btoa("\x00\x00\x00\x00");
    const output = base64Pcm16ToFloat32(silentB64);
    expect(output.length).toBe(2);
    expect(output[0]).toBe(0);
    expect(output[1]).toBe(0);
  });
});
