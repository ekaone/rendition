import { TypedEmitter } from "./emitter.js";
import type {
  TranslationSession,
  TranslationSessionConfig,
  TranslationSessionStatus,
  TranslationServerEvent,
} from "../types/index.js";

const WEBRTC_SESSION_ENDPOINT =
  "https://api.openai.com/v1/realtime/translations/sessions";

/**
 * WebRTC-based translation session.
 *
 * Architecture:
 *   browser mic (MediaStreamTrack) → RTCPeerConnection → OpenAI
 *   OpenAI → remote audio track → Web Audio playback
 *   OpenAI → RTCDataChannel → transcript/event deltas
 */
export class WebRTCSession implements TranslationSession {
  private _pc: RTCPeerConnection | null = null;
  private _dc: RTCDataChannel | null = null;
  private _emitter = new TypedEmitter();
  private _status: TranslationSessionStatus = "idle";
  private _audioContext: AudioContext | null = null;
  private _mediaStream: MediaStream | null = null;

  constructor(private readonly _config: TranslationSessionConfig) {}

  get status(): TranslationSessionStatus {
    return this._status;
  }

  get mediaStream(): MediaStream | null {
    return this._mediaStream;
  }

  on<T extends TranslationServerEvent["type"]>(
    event: T,
    handler: (event: Extract<TranslationServerEvent, { type: T }>) => void
  ): () => void {
    return this._emitter.on(event, handler);
  }

  removeAllListeners(): void {
    this._emitter.removeAllListeners();
  }

  async connect(stream?: MediaStream): Promise<void> {
    if (this._status !== "idle") return;
    this._setStatus("connecting");

    const { apiKey, targetLanguage, model = "gpt-realtime-translate" } =
      this._config;

    // 1. Create peer connection
    this._pc = new RTCPeerConnection();

    // 2. Set up remote audio playback
    this._audioContext = new AudioContext({ sampleRate: 24000 });
    this._pc.ontrack = (evt) => {
      if (evt.track.kind !== "audio") return;
      const [remoteStream] = evt.streams;
      if (!remoteStream || !this._audioContext) return;
      const source = this._audioContext.createMediaStreamSource(remoteStream);
      source.connect(this._audioContext.destination);
      this._setStatus("translating");
    };

    // 3. Attach mic track (or provided stream)
    this._mediaStream =
      stream ??
      (await navigator.mediaDevices.getUserMedia({ audio: true }));
    for (const track of this._mediaStream.getAudioTracks()) {
      this._pc.addTrack(track, this._mediaStream);
    }

    // 4. Open data channel for events
    this._dc = this._pc.createDataChannel("oai-events");
    this._dc.onmessage = (evt) => {
      this._handleDataChannelMessage(evt.data as string);
    };

    // 5. Create SDP offer
    const offer = await this._pc.createOffer();
    await this._pc.setLocalDescription(offer);

    // 6. Exchange SDP with OpenAI
    const sdpResponse = await fetch(
      `${WEBRTC_SESSION_ENDPOINT}?model=${encodeURIComponent(model)}`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/sdp",
        },
        body: offer.sdp ?? null,
      }
    );

    if (!sdpResponse.ok) {
      this._setStatus("error");
      throw new Error(
        `SDP exchange failed: ${sdpResponse.status} ${sdpResponse.statusText}`
      );
    }

    const answerSdp = await sdpResponse.text();
    await this._pc.setRemoteDescription({
      type: "answer",
      sdp: answerSdp,
    });

    // 7. Configure target language via data channel once open
    await this._waitForDataChannel();
    this._sendDataChannel({
      type: "session.update",
      session: { audio: { output: { language: targetLanguage } } },
    });

    this._setStatus("ready");
  }

  /**
   * Not applicable for WebRTC (mic audio is sent via the media track).
   * Provided to satisfy the TranslationSession interface for interop.
   */
  appendAudio(_base64Pcm16: string): void {
    // WebRTC sends audio via the RTCPeerConnection media track.
    // Manual audio appending is a WebSocket concern.
  }

  async close(): Promise<void> {
    this._setStatus("closing");
    this._dc?.close();
    this._pc?.close();
    await this._audioContext?.close();
    this._mediaStream = null;
    this._setStatus("closed");
    this._emitter.emit({ type: "session.closed" });
  }

  // ─── Private helpers ───────────────────────────────────────────────────────

  private _waitForDataChannel(): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this._dc) return reject(new Error("No data channel"));
      if (this._dc.readyState === "open") return resolve();
      this._dc.onopen = () => resolve();
      this._dc.onerror = () =>
        reject(new Error("Data channel failed to open"));
    });
  }

  private _sendDataChannel(payload: Record<string, unknown>): void {
    if (this._dc?.readyState === "open") {
      this._dc.send(JSON.stringify(payload));
    }
  }

  private _handleDataChannelMessage(raw: string): void {
    let event: TranslationServerEvent;
    try {
      event = JSON.parse(raw) as TranslationServerEvent;
    } catch {
      return;
    }
    this._emitter.emit(event);
  }

  private _setStatus(status: TranslationSessionStatus): void {
    this._status = status;
  }
}
