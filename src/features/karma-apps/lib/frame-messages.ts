import { type BridgeRequest, parseBridgeRequest } from "./app-bridge";

export const FRAME_MIN_HEIGHT = 320;
export const FRAME_MAX_HEIGHT = 20_000;

/** What a message from an app's frame asks the page to do. */
export type FrameMessage =
  | { readonly kind: "resize"; readonly height: number }
  | { readonly kind: "ready" }
  | { readonly kind: "request"; readonly request: BridgeRequest }
  /** A request too malformed to make, answered so the app's call settles. */
  | { readonly kind: "invalid"; readonly id: number }
  | { readonly kind: "ignore" };

function field(data: unknown, key: string): unknown {
  if (typeof data !== "object" || data === null || !(key in data)) return undefined;
  return (data as Record<string, unknown>)[key];
}

function clampHeight(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return Math.min(Math.max(Math.ceil(value), FRAME_MIN_HEIGHT), FRAME_MAX_HEIGHT);
}

export function readFrameMessage(data: unknown): FrameMessage {
  switch (field(data, "type")) {
    case "karma:resize": {
      const height = clampHeight(field(data, "height"));
      return height === null ? { kind: "ignore" } : { kind: "resize", height };
    }
    case "karma:ready":
      return { kind: "ready" };
    case "karma:request": {
      const request = parseBridgeRequest(data);
      if (request) return { kind: "request", request };
      const id = field(data, "id");
      return typeof id === "number" && Number.isSafeInteger(id)
        ? { kind: "invalid", id }
        : { kind: "ignore" };
    }
    default:
      return { kind: "ignore" };
  }
}
