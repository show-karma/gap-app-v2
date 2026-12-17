// This file configures the initialization of Sentry on the client.
// The added config here will be used whenever a users loads a page in their browser.
// https://docs.sentry.io/platforms/javascript/guides/nextjs/

import * as Sentry from "@sentry/nextjs";
import { isAttestRetryExhaustedError } from "./utilities/attestWithRetry";
import {
  installChunkRecoveryListeners,
  isTruncatedChunkEvent,
  shouldDropChunkErrorEvent,
  shouldDropTruncatedChunkEvent,
} from "./utilities/chunkRecovery";
import { isProductionDeployment } from "./utilities/deployment-env";
import { isChunkLoadError } from "./utilities/isChunkLoadError";
import {
  isBrowserExtensionOnlyError,
  isUrbanVpnExtensionError,
} from "./utilities/sentry/browserExtensionErrors";
import { sentryIgnoreErrors } from "./utilities/sentry/ignoreErrors";
import {
  isTransientHttpError,
  isTransientNetworkError,
  isTransientWalletTimeoutError,
} from "./utilities/sentry/transientErrors";
import { isIndexedDbInternalError } from "./utilities/sentry/walletStorageErrors";

Sentry.init({
  enabled: isProductionDeployment(),
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  ignoreErrors: sentryIgnoreErrors,
  // Browser-extension content scripts (wallet extensions and similar) inject
  // `injectedScript.bundle.js` into every page and throw against it — most
  // commonly `Cannot read properties of undefined (reading 'sendMessage')`
  // when their `chrome.runtime` handle is invalidated. We never ship a file by
  // that name, so drop any event whose crash frame is that injected bundle.
  // Sibling to the chrome.runtime.sendMessage signature already in
  // utilities/sentry/ignoreErrors.ts (browserExtensionErrors).
  // NOTE: `denyUrls` only inspects the crash frame, so it misses extension
  // noise whose crash frame is `<anonymous>` or a different injected file.
  // `isBrowserExtensionOnlyError` in `beforeSend` walks the whole stack and
  // subsumes this entry; kept as defence in depth.
  // See https://karma-crypto-inc.sentry.io/issues/GAP-FRONTEND-257
  denyUrls: [/injectedScript\.bundle\.js/],
  integrations: [],
  // Defence in depth for transient Axios "Network Error" events that
  // bubble through code paths bypassing `errorManager` (raw React errors,
  // third-party SDK fetches). See DEV-236 / GAP-FRONTEND-13P. Transient
  // upstream gateway timeouts (504 etc.) get the same treatment — see
  // DEV-271 / GAP-FRONTEND-1R1.
  beforeSend(event, hint) {
    const original = hint?.originalException;
    // The exhausted-retry wrapper is actionable and MUST report, even though
    // its `.cause` is a transient wallet timeout that would otherwise be
    // dropped below. Key off the structural flag, not message wording. See
    // GAP-FRONTEND-1Y2 and ./utilities/attestWithRetry.ts
    if (isAttestRetryExhaustedError(original)) {
      return event;
    }
    // Stale-deploy chunk failures: drop while one-time reload recovery is
    // possible/in flight; report only when recovery is exhausted. See
    // GAP-FRONTEND-20T / utilities/chunkRecovery.ts. Deliberately NOT in
    // `sentryIgnoreErrors` — see the note in utilities/sentry/ignoreErrors.ts.
    if (shouldDropChunkErrorEvent(original)) {
      return null;
    }
    // A chunk that arrived truncated fails to parse ("Unexpected end of
    // input" at the chunk's own URL). Same recovery and gating as above.
    // See GAP-FRONTEND-29R / utilities/chunkRecovery.ts.
    if (shouldDropTruncatedChunkEvent(event)) {
      return null;
    }
    if (isTruncatedChunkEvent(event)) {
      event.tags = { ...event.tags, chunk_recovery: "exhausted", chunk_failure: "truncated" };
      return event;
    }
    // Drop extension-only stacks and Urban VPN's known M_ID rejection at its
    // executor throw site. A matching message alone never suppresses an app
    // exception. See GAP-FRONTEND-26Q / GAP-FRONTEND-28K.
    if (isBrowserExtensionOnlyError(event) || isUrbanVpnExtensionError(event)) {
      return null;
    }
    if (isChunkLoadError(original)) {
      // Recovery already ran once this session and the chunk still failed —
      // tag as exhausted so surviving events are triage-ready (offline
      // client, blocked chunk, genuine 404 in the new build).
      event.tags = { ...event.tags, chunk_recovery: "exhausted" };
    }
    if (
      isTransientNetworkError(original) ||
      isTransientHttpError(original) ||
      // ethers "could not coalesce error" / "Wallet timeout" surfaced by a
      // transient wallet/bundler blip during attestation. Retried at the send
      // layer, so a recovered timeout never reaches here; this drops the raw
      // signature that leaks through paths bypassing the retry (an un-awaited
      // rejection from an abandoned attempt, a third-party SDK fetch). See
      // GAP-FRONTEND-1Y2 and ./utilities/sentry/transientErrors.ts
      isTransientWalletTimeoutError(original) ||
      // Wallet SDKs (WalletConnect/Coinbase/base-account) leak an un-awaited
      // IndexedDB read rejection on startup when the browser's IDB store is
      // corrupted/unavailable. Environmental and not actionable from our code.
      // See GAP-FRONTEND-WS and ./utilities/sentry/walletStorageErrors.ts
      isIndexedDbInternalError(original)
    ) {
      return null;
    }
    return event;
  },

  // Define how likely traces are sampled. Adjust this value in production, or use tracesSampler for greater control.
  tracesSampleRate: 0.01,

  // Define how likely Replay events are sampled.
  // This sets the sample rate to be 10%. You may want this to be 100% while
  // in development and sample at a lower rate in production
  replaysSessionSampleRate: 0.1,

  // Define how likely Replay events are sampled when an error occurs.
  replaysOnErrorSampleRate: 1.0,

  // Setting this option to true will print useful information to the console while you're setting up Sentry.
  debug: false,
});

// Runs as early as possible on the client (before the app's own chunks
// evaluate), so it catches a chunk-load rejection even during initial
// hydration. See GAP-FRONTEND-20T / utilities/chunkRecovery.ts.
installChunkRecoveryListeners();

// Lazy-load Replay after init — keeps ~400KB out of the shared bundle.
// The Replay SDK is fetched on-demand and added to the existing Sentry client.
// The `.catch` below covers any failure in this bootstrap chain — lazy fetch
// (chunk eviction, network blip, ad-blocker, CSP), the factory call, or
// `addIntegration` itself — so optional telemetry never crashes the page.
// The error signature is also filtered via `sentryIgnoreErrors` (defense in
// depth) and we keep a console.warn locally for debugging.
if (typeof window !== "undefined") {
  void Sentry.lazyLoadIntegration("replayIntegration")
    .then((replayIntegration) => {
      if (typeof replayIntegration !== "function") {
        return;
      }

      Sentry.addIntegration(replayIntegration());
    })
    .catch((error) => {
      console.warn("Sentry Replay lazy-load failed:", error);
    });
}

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
