"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { errorManager } from "@/components/Utilities/errorManager";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { AppSession } from "@/services/karma-apps.service";
import { envVars } from "@/utilities/enviromentVars";
import {
  BRIDGE_LIMITS,
  type BridgeRequest,
  type BridgeResponse,
  performBridgeRequest,
} from "../lib/app-bridge";
import { FRAME_MIN_HEIGHT, readFrameMessage } from "../lib/frame-messages";
import { WriteGuard } from "../lib/write-guard";

interface AppFrameProps {
  readonly session: AppSession;
  /** The frame's document, from `buildAppDocument`. */
  readonly srcDoc: string;
  /** A fresh token after the API refused the current one, or null. */
  readonly renew: () => Promise<string | null>;
  readonly onReady?: () => void;
}

/**
 * Runs one app version in a sandboxed frame and answers its API calls.
 *
 * The frame holds Karma's wrapper document, and the app runs in the wrapper's
 * one child frame (see `buildAppDocument`). Both are `sandbox="allow-scripts"`
 * with no other permission: opaque origins that cannot read Karma's cookies or
 * storage, open windows, navigate the page or submit forms. Messages are only
 * accepted from the app's own window, and every request goes through the
 * bridge with the app token.
 */
export function AppFrame({ session, srcDoc, renew, onReady }: AppFrameProps) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const tokenRef = useRef(session.token);
  const guardRef = useRef(new WriteGuard());
  const inFlightRef = useRef(0);
  const waitingRef = useRef<Array<(allowed: boolean) => void>>([]);
  const [height, setHeight] = useState(FRAME_MIN_HEIGHT);
  const [confirming, setConfirming] = useState(false);
  const loadsRef = useRef(0);
  const [stopped, setStopped] = useState(false);

  /** The app's window: the wrapper's only child frame. */
  const appWindow = useCallback(
    (): Window | null => frameRef.current?.contentWindow?.[0] ?? null,
    []
  );

  tokenRef.current = session.token;

  const reply = useCallback(
    (id: number, response: BridgeResponse) => {
      // An opaque origin cannot be named, so the target is the app's window itself.
      appWindow()?.postMessage(
        { type: "karma:response", id, status: response.status, body: response.body },
        "*"
      );
    },
    [appWindow]
  );

  const confirmWrite = useCallback((): Promise<boolean> => {
    return new Promise((resolve) => {
      waitingRef.current.push(resolve);
      setConfirming(true);
    });
  }, []);

  const settle = useCallback((allowed: boolean) => {
    if (allowed) guardRef.current.allow();
    else guardRef.current.block();
    setConfirming(false);
    for (const resolve of waitingRef.current.splice(0)) resolve(allowed);
  }, []);

  const handleRequest = useCallback(
    async (request: BridgeRequest): Promise<BridgeResponse> => {
      if (request.method !== "GET") {
        let verdict = guardRef.current.check();
        if (verdict === "confirm") {
          verdict = (await confirmWrite()) ? guardRef.current.check() : "refuse";
        }
        if (verdict === "refuse") {
          return { status: 403, body: { error: "You stopped this app from making changes" } };
        }
      }
      const baseURL = envVars.NEXT_PUBLIC_GAP_INDEXER_URL;
      const used = tokenRef.current;
      const first = await performBridgeRequest(request, { baseURL, token: used });
      if (first.status !== 401) return first;
      // SUPPRESSED: a failed renewal leaves the API's 401 as the answer the app gets.
      const renewed = await renew().catch(() => null);
      if (!renewed || renewed === used) return first;
      return performBridgeRequest(request, { baseURL, token: renewed });
    },
    [confirmWrite, renew]
  );

  useEffect(() => {
    const run = (request: BridgeRequest) => {
      if (inFlightRef.current >= BRIDGE_LIMITS.maxInFlight) {
        reply(request.id, { status: 429, body: { error: "Too many requests at once" } });
        return;
      }
      inFlightRef.current += 1;
      handleRequest(request)
        .then((response) => reply(request.id, response))
        .catch((error: unknown) => {
          // A bug in the bridge itself: errorManager reports it to Sentry.
          errorManager("Karma app bridge request failed", error);
          reply(request.id, { status: 0, body: { error: "Request failed" } });
        })
        .finally(() => {
          inFlightRef.current -= 1;
        });
    };
    const onMessage = (event: MessageEvent) => {
      const source = appWindow();
      if (!source || event.source !== source) return;
      const message = readFrameMessage(event.data);
      if (message.kind === "resize") setHeight(message.height);
      else if (message.kind === "ready") onReady?.();
      else if (message.kind === "request") run(message.request);
      else if (message.kind === "invalid") {
        reply(message.id, { status: 400, body: { error: "Invalid request" } });
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [appWindow, handleRequest, onReady, reply]);

  const onLoad = useCallback(() => {
    loadsRef.current += 1;
    // The wrapper runs no script and the sandbox bars the app from navigating
    // it, so a second load means something navigated it anyway: stop the app
    // rather than keep answering a document Karma did not build.
    if (loadsRef.current > 1) {
      setStopped(true);
      return;
    }
    // The wrapper's load waits for its child frame, so the app is loaded too.
    appWindow()?.postMessage({ type: "karma:init", context: session.context }, "*");
  }, [appWindow, session.context]);

  if (stopped) {
    return (
      <div role="alert" className="px-4 py-12 text-center text-sm text-muted-foreground">
        {session.app.name} tried to leave its frame, so Karma stopped it. Reload the page to open it
        again.
      </div>
    );
  }

  return (
    <>
      <iframe
        ref={frameRef}
        title={session.app.name}
        srcDoc={srcDoc}
        sandbox="allow-scripts"
        referrerPolicy="no-referrer"
        onLoad={onLoad}
        className="block w-full border-0 bg-background"
        style={{ height }}
      />
      <Dialog open={confirming} onOpenChange={(open) => !open && settle(false)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Let {session.app.name} keep making changes?</DialogTitle>
            <DialogDescription>
              This app is changing a lot of data quickly, faster than someone clicking. If you did
              not ask it to, stop it.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => settle(false)}>
              Stop changes
            </Button>
            <Button onClick={() => settle(true)}>Allow</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
