/**
 * Window-level complement to the React error-boundary recovery in
 * `isChunkLoadError.ts`.
 *
 * Context: GAP-FRONTEND-20T kept firing after the boundary-based recovery
 * (`app/error.tsx`, `app/global-error.tsx`, `components/ErrorBoundary.tsx`)
 * shipped, because the live event's `mechanism` is `onunhandledrejection` —
 * the Turbopack runtime chunk loader rejects a `Promise.all` (router
 * prefetch, deferred module preloads) outside of any React render, so it
 * never reaches a boundary. This module listens at the `window` level and
 * applies the same one-time-reload recovery, plus gates Sentry reporting so
 * only a *genuinely exhausted* recovery (chunk still fails after the reload)
 * is reported.
 *
 * GAP-FRONTEND-29R adds a second failure shape: a chunk that *arrived
 * truncated*. The browser parses the partial file, throws
 * `SyntaxError: Unexpected end of input` at the point the bytes stop, and
 * reports it through `window.onerror` with the chunk as the location. All 49
 * live events point at the same spot, `33abiutyz3eeo.js:2:24041`, which is
 * byte 24,325 of a 418,732-byte vendor chunk and exactly the first block
 * boundary of the zstd stream Cloudflare serves for it. The file never ran,
 * so its Turbopack modules never registered and the page is left half
 * hydrated. A fresh document load re-requests the chunk, which is the same
 * recovery as a stale-deploy chunk.
 */
import type { Event as SentryEvent } from "@sentry/nextjs";
import {
  attemptChunkReload,
  hasChunkReloadBeenAttempted,
  isChunkLoadError,
} from "./isChunkLoadError";

// True from the moment THIS pageload triggered the recovery reload until the
// navigation completes. Module-scoped on purpose: it must reset on reload.
let reloadInFlight = false;

// Parse-time "the source stopped early" messages: V8 (Chrome/Edge),
// JavaScriptCore (Safari) and SpiderMonkey (Firefox). Deliberately does NOT
// match V8's `Unexpected end of JSON input`, which is our own code parsing a
// short response body and must keep reporting.
const TRUNCATED_SOURCE_MESSAGE =
  /Unexpected end of input|Unexpected end of script|got end of script/;

// One of our own Turbopack chunks, as a page URL (`https://…/_next/static/
// chunks/x.js`) or as Sentry rewrites it (`app:///_next/static/chunks/x.js`).
const OWN_CHUNK_URL = /\/_next\/static\/chunks\/[^/?#]+\.js(?:[?#]|$)/;

function messageOf(value: unknown): string {
  if (typeof value === "string") return value;
  if (value && typeof value === "object" && "message" in value) {
    const message = (value as { message?: unknown }).message;
    if (typeof message === "string") return message;
  }
  return "";
}

function nameOf(value: unknown): string {
  if (value && typeof value === "object" && "name" in value) {
    const name = (value as { name?: unknown }).name;
    if (typeof name === "string") return name;
  }
  return "";
}

/**
 * True when a window `error` event is the parse failure of one of our chunks
 * that arrived cut short. Needs the event's `filename`: the SyntaxError object
 * itself carries no stack frame pointing at the script that failed to parse.
 */
export function isTruncatedChunkScript(error: unknown, filename: string | undefined): boolean {
  if (!filename || !OWN_CHUNK_URL.test(filename)) return false;
  const message = messageOf(error);
  // `event.error` is a SyntaxError; when a browser leaves it null, the event
  // message reads "Uncaught SyntaxError: Unexpected end of input".
  const isSyntaxError = nameOf(error) === "SyntaxError" || message.includes("SyntaxError");
  return isSyntaxError && TRUNCATED_SOURCE_MESSAGE.test(message);
}

/**
 * Same check on a Sentry event, for `beforeSend`: the SDK keeps the onerror
 * location as the exception's only frame, so the chunk URL is read from there.
 */
export function isTruncatedChunkEvent(event: SentryEvent): boolean {
  const exceptions = event.exception?.values;
  const exception = exceptions?.[exceptions.length - 1];
  if (!exception || exception.type !== "SyntaxError") return false;
  const frames = exception.stacktrace?.frames;
  const filename = frames?.[frames.length - 1]?.filename;
  return isTruncatedChunkScript(
    { name: "SyntaxError", message: exception.value ?? "" },
    filename ?? undefined
  );
}

function recoverFromChunkFailure(): boolean {
  if (attemptChunkReload()) {
    reloadInFlight = true;
  }
  return reloadInFlight;
}

function isChunkRecoveryPending(): boolean {
  return reloadInFlight || !hasChunkReloadBeenAttempted();
}

/**
 * Handles a chunk failure observed outside React (an unhandled rejection or
 * a window `error` event). Returns `true` when recovery is in flight
 * (reload triggered by this call, or already triggered earlier this
 * pageload) so the caller can suppress default browser logging.
 */
export function handleWindowChunkFailure(reason: unknown): boolean {
  if (!isChunkLoadError(reason)) return false;
  return recoverFromChunkFailure();
}

/**
 * Handles a window `error` event: a chunk runtime throw (same as above) or a
 * chunk that arrived truncated and failed to parse (GAP-FRONTEND-29R).
 */
export function handleWindowScriptError(event: {
  error?: unknown;
  message?: string;
  filename?: string;
}): boolean {
  const reason = event.error ?? event.message;
  if (isTruncatedChunkScript(reason, event.filename)) {
    return recoverFromChunkFailure();
  }
  return handleWindowChunkFailure(reason);
}

/**
 * Wires the window-level listeners. Call once, as early as possible on the
 * client (see `instrumentation-client.ts`). SSR-safe: no-ops without
 * `window`.
 */
export function installChunkRecoveryListeners(): void {
  if (typeof window === "undefined") return;

  window.addEventListener("unhandledrejection", (event) => {
    if (handleWindowChunkFailure(event.reason)) {
      // Cosmetic only (silences the default "Uncaught (in promise)" console
      // logging); Sentry suppression is authoritative in
      // `shouldDropChunkErrorEvent` below, independent of event ordering.
      event.preventDefault();
    }
  });

  // Belt-and-braces for the `mechanism: onerror` variant of the same error
  // class (siblings GAP-FRONTEND-1XX / 12C): synchronous throws from the
  // chunk runtime that bubble to `window.onerror` instead of a rejection.
  // Also catches a truncated chunk's parse failure (GAP-FRONTEND-29R).
  window.addEventListener("error", (event) => {
    handleWindowScriptError(event);
  });
}

/**
 * Sentry `beforeSend` gate. Drop a chunk-load event iff recovery is still
 * possible or already in flight; keep it when recovery is exhausted (a
 * reload was already attempted this session and the chunk STILL failed) —
 * that is the genuinely-broken case we must see.
 *
 * State-based (not signature-based like `ignoreErrors`) so it distinguishes
 * first-failure (drop, recover) from post-reload failure (report), and is
 * race-free regardless of whether Sentry's own `GlobalHandlers` integration
 * or our `window` listener runs first on the same event:
 * - Sentry first: guard flag not yet set → dropped; our listener then reloads.
 * - Our listener first: `reloadInFlight` set → dropped.
 * - Post-reload repeat failure: guard flag persisted (within TTL),
 *   `attemptChunkReload()` returns `false`, `reloadInFlight` stays `false`
 *   → reported.
 */
export function shouldDropChunkErrorEvent(error: unknown): boolean {
  if (!isChunkLoadError(error)) return false;
  return isChunkRecoveryPending();
}

/**
 * The same gate for a truncated-chunk event (GAP-FRONTEND-29R). Reported only
 * once the reload ran and the chunk still came back cut short, e.g. when the
 * browser cached the partial copy under our `immutable` cache header.
 */
export function shouldDropTruncatedChunkEvent(event: SentryEvent): boolean {
  if (!isTruncatedChunkEvent(event)) return false;
  return isChunkRecoveryPending();
}

/** Test-only reset of the in-flight flag between test cases. */
export function __resetChunkRecoveryStateForTests(): void {
  reloadInFlight = false;
}
