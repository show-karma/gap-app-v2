// @vitest-environment node
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  batcherFiles,
  MARKER,
  patchBatcher,
  standaloneNextDirs,
} from "../../../scripts/patch-next-batcher.mjs";

// Next's ResponseCache shares one pending render per page across requests. On
// Cloudflare a request that ends early strands that promise, and every later
// request for the page threw "This promise was created by a request that has
// since ended" (Sentry GAP-FRONTEND-29Z, 2A1). The build patches the Batcher so
// a waiter that hits a stranded promise renders in its own request instead.

const require = createRequire(import.meta.url);
const NEXT_DIR = path.dirname(require.resolve("next/package.json"));
const BATCHER_FILE = path.join(NEXT_DIR, "dist/lib/batcher.js");

const STRANDED = new Error(
  "This promise was created by a request that has since ended, so it can never settle."
);

type Batch = (key: string, fn: () => Promise<string>) => Promise<string>;
type BatcherLike = { pending: Map<string, Promise<unknown>>; batch: Batch };

/** Loads Next's own Batcher module, patched, with its real dependencies. */
function loadPatchedBatcher(): BatcherLike {
  const { code, count } = patchBatcher(readFileSync(BATCHER_FILE, "utf8"));
  expect(count).toBe(1);
  const module = { exports: {} as Record<string, unknown> };
  new Function("require", "module", "exports", code)(
    createRequire(BATCHER_FILE),
    module,
    module.exports
  );
  const { Batcher } = module.exports as {
    Batcher: { create: (options: { schedulerFn: (cb: () => void) => void }) => BatcherLike };
  };
  return Batcher.create({ schedulerFn: (cb) => queueMicrotask(cb) });
}

describe("patched Batcher", () => {
  it("renders in the waiter's own request when the shared promise was stranded", async () => {
    const batcher = loadPatchedBatcher();
    // What an earlier request that ended mid-render leaves behind.
    const stranded = Promise.reject(STRANDED);
    stranded.catch(() => {});
    batcher.pending.set("/project/a", stranded);

    const render = vi.fn(async () => "html");
    await expect(batcher.batch("/project/a", render)).resolves.toBe("html");
    expect(render).toHaveBeenCalledTimes(1);
    // The dead entry is gone, so the next request does not hit it either.
    expect(batcher.pending.has("/project/a")).toBe(false);
  });

  it("still shares one render between healthy concurrent requests", async () => {
    const batcher = loadPatchedBatcher();
    const render = vi.fn(async () => "html");
    const results = await Promise.all([
      batcher.batch("/project/a", render),
      batcher.batch("/project/a", render),
    ]);
    expect(results).toEqual(["html", "html"]);
    expect(render).toHaveBeenCalledTimes(1);
  });

  it("passes any other error to the waiters without rendering again", async () => {
    const batcher = loadPatchedBatcher();
    const render = vi.fn(async () => {
      throw new Error("render failed");
    });
    const first = batcher.batch("/project/a", render);
    const second = batcher.batch("/project/a", render);
    await expect(first).rejects.toThrow("render failed");
    await expect(second).rejects.toThrow("render failed");
    expect(render).toHaveBeenCalledTimes(1);
  });
});

describe("patchBatcher", () => {
  it("patches the minified copy inlined in the runtimes", () => {
    const minified =
      "async batch(e,t){let r=this.cacheKeyFn?await this.cacheKeyFn(e):e;if(null===r)return t({resolve:e=>Promise.resolve(e),key:e});let n=this.pending.get(r);if(n)return n;let{promise:a}=x();return a}";
    const { code, count } = patchBatcher(minified);
    expect(count).toBe(1);
    expect(code).toContain("this.pending.get(r)===n)this.pending.delete(r);return this.batch(e,t)");
    expect(code).not.toContain("if(n)return n;");
  });

  it("leaves an already patched file alone", () => {
    const { code } = patchBatcher(readFileSync(BATCHER_FILE, "utf8"));
    expect(patchBatcher(code)).toMatchObject({ count: 0, alreadyPatched: true });
    expect(code).toContain(MARKER);
  });

  it("finds exactly one Batcher in every copy the installed Next ships", () => {
    const files = batcherFiles(NEXT_DIR);
    expect(files.length).toBeGreaterThanOrEqual(14);
    for (const file of files) {
      const source = readFileSync(file, "utf8");
      if (source.includes(MARKER)) continue;
      expect({ file, count: patchBatcher(source).count }).toEqual({ file, count: 1 });
    }
  });
});

describe("standaloneNextDirs", () => {
  it("finds the copy of Next that next build writes for pnpm", () => {
    const root = mkdtempSync(path.join(tmpdir(), "standalone-"));
    try {
      const next = path.join(root, "node_modules/.pnpm/next@16.4.6_x/node_modules/next");
      mkdirSync(next, { recursive: true });
      writeFileSync(path.join(next, "package.json"), "{}");
      symlinkSync(next, path.join(root, "node_modules/next"));
      expect(standaloneNextDirs(root)).toEqual([realpathSync(next)]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
