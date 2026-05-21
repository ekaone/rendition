import type { TranslationServerEvent } from "../types/index.js";

type Handler<T> = (event: T) => void;
type EventMap = {
  [K in TranslationServerEvent["type"]]?: Set<
    Handler<Extract<TranslationServerEvent, { type: K }>>
  >;
};

export class TypedEmitter {
  private _map: EventMap = {};

  on<T extends TranslationServerEvent["type"]>(
    event: T,
    handler: Handler<Extract<TranslationServerEvent, { type: T }>>
  ): () => void {
    if (!this._map[event]) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (this._map as any)[event] = new Set();
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (this._map as any)[event].add(handler);
    return () => this.off(event, handler);
  }

  off<T extends TranslationServerEvent["type"]>(
    event: T,
    handler: Handler<Extract<TranslationServerEvent, { type: T }>>
  ): void {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (this._map as any)[event]?.delete(handler);
  }

  emit<T extends TranslationServerEvent>(event: T): void {
    const handlers = this._map[event.type as T["type"]];
    if (handlers) {
      for (const h of handlers) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (h as any)(event);
      }
    }
  }

  removeAllListeners(): void {
    this._map = {};
  }
}
