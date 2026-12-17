import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  __resetChunkRecoveryStateForTests,
  handleWindowChunkFailure,
  handleWindowScriptError,
  installChunkRecoveryListeners,
  isTruncatedChunkEvent,
  isTruncatedChunkScript,
  shouldDropChunkErrorEvent,
  shouldDropTruncatedChunkEvent,
} from "../chunkRecovery";

const RELOAD_FLAG_KEY = "chunk-reload-attempted";

describe("chunkRecovery", () => {
  const reloadMock = vi.fn();

  beforeEach(() => {
    window.sessionStorage.clear();
    reloadMock.mockClear();
    __resetChunkRecoveryStateForTests();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...window.location, reload: reloadMock },
    });
  });

  afterEach(() => {
    window.sessionStorage.clear();
    __resetChunkRecoveryStateForTests();
  });

  describe("handleWindowChunkFailure — GAP-FRONTEND-20T regression (unhandledrejection shape)", () => {
    it("reloads once and reports recovery in flight for the Turbopack chunk-runtime rejection", () => {
      const reason = new Error(
        "Failed to load chunk /_next/static/chunks/f1658854a5637c9c.js from module 572682"
      );

      expect(handleWindowChunkFailure(reason)).toBe(true);
      expect(reloadMock).toHaveBeenCalledTimes(1);
      expect(shouldDropChunkErrorEvent(reason)).toBe(true);
    });
  });

  describe("reload-loop guard", () => {
    it("does not reload again once a reload was already attempted this session, and the exhausted event is reported", () => {
      // Simulate: an earlier failure this pageload already triggered the
      // reload (flag persisted in sessionStorage), then a *new* pageload
      // (module state reset) observes the same chunk still failing.
      window.sessionStorage.setItem(RELOAD_FLAG_KEY, String(Date.now()));
      __resetChunkRecoveryStateForTests();

      const reason = new Error("Failed to load chunk /_next/static/chunks/abc.js from module 1");

      expect(handleWindowChunkFailure(reason)).toBe(false);
      expect(reloadMock).not.toHaveBeenCalled();
      // Recovery is exhausted — Sentry must see this one.
      expect(shouldDropChunkErrorEvent(reason)).toBe(false);
    });
  });

  describe("ordering-independence with Sentry's GlobalHandlers", () => {
    it("drops the event when checked before the reload has been triggered by our listener (guard unset, not yet in flight)", () => {
      const reason = new Error("Failed to load chunk /_next/static/chunks/xyz.js from module 2");
      // Neither the sessionStorage flag nor `reloadInFlight` has been set yet
      // — this models Sentry's handler running first on the same event.
      expect(shouldDropChunkErrorEvent(reason)).toBe(true);
    });
  });

  describe("truncated chunk — GAP-FRONTEND-29R regression", () => {
    const CHUNK_URL = "https://www.karmahq.org/_next/static/chunks/33abiutyz3eeo.js";

    function truncatedSyntaxError(): SyntaxError {
      return new SyntaxError("Unexpected end of input");
    }

    // The live event shape: onerror mechanism, one synthesized frame at the
    // point the chunk's bytes stopped.
    function liveEvent(overrides: { type?: string; value?: string; filename?: string } = {}) {
      return {
        exception: {
          values: [
            {
              type: overrides.type ?? "SyntaxError",
              value: overrides.value ?? "Unexpected end of input",
              mechanism: { type: "auto.browser.global_handlers.onerror", handled: false },
              stacktrace: {
                frames: [
                  {
                    filename: overrides.filename ?? "app:///_next/static/chunks/33abiutyz3eeo.js",
                    lineno: 2,
                    colno: 24041,
                  },
                ],
              },
            },
          ],
        },
      };
    }

    it("recognises the parse failure of one of our chunks in Chrome, Safari and Firefox wording", () => {
      expect(isTruncatedChunkScript(truncatedSyntaxError(), CHUNK_URL)).toBe(true);
      expect(isTruncatedChunkScript(new SyntaxError("Unexpected end of script"), CHUNK_URL)).toBe(
        true
      );
      expect(
        isTruncatedChunkScript(new SyntaxError("expected expression, got end of script"), CHUNK_URL)
      ).toBe(true);
      // Browser left event.error null: only the event message is available.
      expect(
        isTruncatedChunkScript("Uncaught SyntaxError: Unexpected end of input", CHUNK_URL)
      ).toBe(true);
    });

    it("leaves our own JSON.parse failures and third-party scripts alone", () => {
      expect(
        isTruncatedChunkScript(new SyntaxError("Unexpected end of JSON input"), CHUNK_URL)
      ).toBe(false);
      expect(
        isTruncatedChunkScript(truncatedSyntaxError(), "https://cdn.example.com/widget.js")
      ).toBe(false);
      expect(isTruncatedChunkScript(truncatedSyntaxError(), undefined)).toBe(false);
      expect(isTruncatedChunkScript(new TypeError("Unexpected end of input"), CHUNK_URL)).toBe(
        false
      );
    });

    it("reloads once for the window error event and drops the Sentry event while recovery runs", () => {
      expect(handleWindowScriptError({ error: truncatedSyntaxError(), filename: CHUNK_URL })).toBe(
        true
      );
      expect(reloadMock).toHaveBeenCalledTimes(1);
      expect(isTruncatedChunkEvent(liveEvent())).toBe(true);
      expect(shouldDropTruncatedChunkEvent(liveEvent())).toBe(true);
    });

    it("drops the event when Sentry sees it before our listener has reloaded", () => {
      expect(shouldDropTruncatedChunkEvent(liveEvent())).toBe(true);
    });

    it("reports the event once the reload already ran and the chunk came back cut short again", () => {
      window.sessionStorage.setItem(RELOAD_FLAG_KEY, String(Date.now()));

      expect(handleWindowScriptError({ error: truncatedSyntaxError(), filename: CHUNK_URL })).toBe(
        false
      );
      expect(reloadMock).not.toHaveBeenCalled();
      expect(shouldDropTruncatedChunkEvent(liveEvent())).toBe(false);
    });

    it("never drops a JSON parse error or a SyntaxError from outside our chunks", () => {
      expect(
        shouldDropTruncatedChunkEvent(liveEvent({ value: "Unexpected end of JSON input" }))
      ).toBe(false);
      expect(
        shouldDropTruncatedChunkEvent(liveEvent({ filename: "https://cdn.example.com/widget.js" }))
      ).toBe(false);
      expect(shouldDropTruncatedChunkEvent({})).toBe(false);
    });

    it("the installed error listener triggers recovery for a truncated chunk", () => {
      const addEventListenerSpy = vi.spyOn(window, "addEventListener");
      installChunkRecoveryListeners();

      const errorHandler = addEventListenerSpy.mock.calls.find(
        ([eventName]) => eventName === "error"
      )?.[1] as (event: { error: unknown; message: string; filename: string }) => void;

      errorHandler({
        error: truncatedSyntaxError(),
        message: "Uncaught SyntaxError: Unexpected end of input",
        filename: CHUNK_URL,
      });

      expect(reloadMock).toHaveBeenCalledTimes(1);
      addEventListenerSpy.mockRestore();
    });
  });

  describe("non-chunk errors", () => {
    it("is a no-op: no reload, and the event is never dropped from Sentry", () => {
      const reason = new TypeError("Cannot read properties of undefined (reading 'x')");

      expect(handleWindowChunkFailure(reason)).toBe(false);
      expect(reloadMock).not.toHaveBeenCalled();
      expect(shouldDropChunkErrorEvent(reason)).toBe(false);
    });
  });

  describe("installChunkRecoveryListeners", () => {
    it("is SSR-safe: does not throw and installs no listeners without window", () => {
      const originalWindow = globalThis.window;
      // @ts-expect-error simulating an SSR environment where window is undefined
      delete globalThis.window;

      expect(() => installChunkRecoveryListeners()).not.toThrow();

      globalThis.window = originalWindow;
    });

    it("registers unhandledrejection and error listeners that trigger recovery", () => {
      const addEventListenerSpy = vi.spyOn(window, "addEventListener");

      installChunkRecoveryListeners();

      expect(addEventListenerSpy).toHaveBeenCalledWith("unhandledrejection", expect.any(Function));
      expect(addEventListenerSpy).toHaveBeenCalledWith("error", expect.any(Function));

      const unhandledRejectionHandler = addEventListenerSpy.mock.calls.find(
        ([eventName]) => eventName === "unhandledrejection"
      )?.[1] as (event: { reason: unknown; preventDefault: () => void }) => void;

      const preventDefault = vi.fn();
      unhandledRejectionHandler({
        reason: new Error("Failed to load chunk /_next/static/chunks/qux.js from module 3"),
        preventDefault,
      });

      expect(reloadMock).toHaveBeenCalledTimes(1);
      expect(preventDefault).toHaveBeenCalledTimes(1);

      addEventListenerSpy.mockRestore();
    });
  });
});
