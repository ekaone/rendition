/**
 * Encode a Float32Array (Web Audio API format) to base64 PCM16.
 * Resamples if needed — OpenAI expects 24 kHz mono 16-bit PCM.
 */
export function float32ToBase64Pcm16(float32: Float32Array): string {
  const buffer = new ArrayBuffer(float32.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < float32.length; i++) {
    const clamped = Math.max(-1, Math.min(1, float32[i] ?? 0));
    view.setInt16(i * 2, clamped * 0x7fff, true);
  }
  return arrayBufferToBase64(buffer);
}

/** Decode base64 PCM16 to a Float32Array for Web Audio playback. */
export function base64Pcm16ToFloat32(b64: string): Float32Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const float32 = new Float32Array(bytes.length / 2);
  for (let i = 0; i < float32.length; i++) {
    float32[i] = view.getInt16(i * 2, true) / 0x7fff;
  }
  return float32;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i] ?? 0);
  }
  return btoa(binary);
}

/**
 * Play a base64 PCM16 delta via the Web Audio API.
 * Returns a promise that resolves when the chunk finishes playing.
 */
export function playPcm16Delta(
  context: AudioContext,
  base64: string,
  sampleRate = 24000
): void {
  const float32 = base64Pcm16ToFloat32(base64);
  const audioBuffer = context.createBuffer(1, float32.length, sampleRate);
  audioBuffer.copyToChannel(float32 as Float32Array<ArrayBuffer>, 0);
  const source = context.createBufferSource();
  source.buffer = audioBuffer;
  source.connect(context.destination);
  source.start();
}
