import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { basename, dirname, join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * GAP-FRONTEND-27A: before 3.39.0, Privy's proxy provider called
 * `walletProvider.on(...)` on every injected provider without checking it.
 * A provider with no `on`, or a Proxy that breaks the `on` property invariant
 * (two wallet extensions fighting over `window.ethereum`), threw an unhandled
 * rejection and left the wallet uninitialized. 3.39.0 checks that `on` is a
 * function and catches a throwing subscribe. This keeps the dependency from
 * sliding back below that.
 */
const FIRST_GUARDED = [3, 39, 0];

function installedPrivyVersion(): number[] {
  // The package's `exports` map hides ./package.json, so walk up from its entry.
  const require = createRequire(import.meta.url);
  let dir = dirname(require.resolve("@privy-io/react-auth"));
  while (!existsSync(join(dir, "package.json")) || basename(dir) !== "react-auth") {
    const parent = dirname(dir);
    if (parent === dir) throw new Error("@privy-io/react-auth package.json not found");
    dir = parent;
  }
  const { version } = JSON.parse(readFileSync(join(dir, "package.json"), "utf8")) as {
    version: string;
  };
  return version.split("-")[0].split(".").map(Number);
}

function atLeast(actual: number[], minimum: number[]): boolean {
  for (let i = 0; i < minimum.length; i++) {
    if ((actual[i] ?? 0) !== minimum[i]) return (actual[i] ?? 0) > minimum[i];
  }
  return true;
}

describe("Privy injected-provider listener guard", () => {
  it("resolves a @privy-io/react-auth that guards injected providers without a usable `on`", () => {
    expect(atLeast(installedPrivyVersion(), FIRST_GUARDED)).toBe(true);
  });

  it("compares versions numerically", () => {
    expect(atLeast([3, 27, 0], FIRST_GUARDED)).toBe(false);
    expect(atLeast([3, 39, 0], FIRST_GUARDED)).toBe(true);
    expect(atLeast([3, 100, 0], FIRST_GUARDED)).toBe(true);
    expect(atLeast([4, 0, 0], FIRST_GUARDED)).toBe(true);
  });
});
