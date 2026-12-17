import { describe, expect, it } from "vitest";
import { renewalDelay } from "@/src/features/karma-apps/hooks/use-app-session";
import { readFrameMessage } from "@/src/features/karma-apps/lib/frame-messages";
import { WriteGuard } from "@/src/features/karma-apps/lib/write-guard";

describe("readFrameMessage", () => {
  it("clamps a resize to the frame's bounds", () => {
    expect(readFrameMessage({ type: "karma:resize", height: 10 })).toEqual({
      kind: "resize",
      height: 320,
    });
    expect(readFrameMessage({ type: "karma:resize", height: 1e9 })).toEqual({
      kind: "resize",
      height: 20_000,
    });
  });

  it("answers a malformed request so the app's call settles", () => {
    expect(
      readFrameMessage({ type: "karma:request", id: 4, method: "GET", path: "/v1/x" })
    ).toEqual({
      kind: "invalid",
      id: 4,
    });
  });

  it.each([null, "karma:ready", { type: "other" }, { type: "karma:resize", height: "big" }])(
    "ignores %s",
    (data) => {
      const message = readFrameMessage(data);
      expect(message.kind === "ignore" || message.kind === "ready").toBe(true);
    }
  );
});

describe("WriteGuard", () => {
  it("asks once writes outpace the threshold, then follows the answer", () => {
    const guard = new WriteGuard({ threshold: 2, windowMs: 1_000 }, () => 0);

    expect(guard.check()).toBe("proceed");
    expect(guard.check()).toBe("proceed");
    expect(guard.check()).toBe("confirm");
    guard.allow();
    expect(guard.check()).toBe("proceed");
  });

  it("lets writes through again once the window has passed", () => {
    let now = 0;
    const guard = new WriteGuard({ threshold: 1, windowMs: 1_000 }, () => now);

    guard.check();
    now = 1_001;

    expect(guard.check()).toBe("proceed");
  });

  it("refuses every write after the viewer stops the app", () => {
    const guard = new WriteGuard({ threshold: 1, windowMs: 1_000 }, () => 0);

    guard.block();

    expect(guard.check()).toBe("refuse");
  });
});

describe("renewalDelay", () => {
  it("renews two minutes before the token expires", () => {
    const now = Date.parse("2026-12-17T10:00:00Z");

    expect(renewalDelay({ expiresAt: "2026-12-17T10:15:00Z" }, now)).toBe(13 * 60_000);
  });

  it("never renews more often than every 30 seconds", () => {
    const now = Date.parse("2026-12-17T10:14:00Z");

    expect(renewalDelay({ expiresAt: "2026-12-17T10:15:00Z" }, now)).toBe(30_000);
  });
});
