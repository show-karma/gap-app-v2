#!/usr/bin/env node
// Lets a page render that another request left stranded run again, instead of
// failing every later request for that page in the same Worker isolate.
//
// Why. Next's ResponseCache dedupes concurrent renders of one page with a
// `Batcher`: the first request creates a pending promise under the page's
// cache key, and every request that arrives before it settles awaits that same
// promise. On Cloudflare (`handle_cross_request_promise_resolution`, on by
// default since 2024-10-14), a promise can only settle in the request that
// created it. When that first request ends early (a client or uptime monitor
// that disconnects, often on HEAD), its continuations are dropped: the promise
// never settles, the Batcher's `finally { pending.delete(key) }` never runs, and
// every later request for that page awaits a dead promise and throws "This
// promise was created by a request that has since ended". The key stays
// poisoned until the isolate is recycled (Sentry GAP-FRONTEND-29Z and 2A1).
//
// What. Where `batch` hands a waiter the pending promise of an earlier call,
// the waiter now awaits it inside its own request. If it fails with that
// Cloudflare error, the waiter removes the dead entry (only if it is still the
// same promise) and calls `batch` again, so it renders in its own request.
// Healthy concurrent requests still share one render. Same approach as Astro
// (withastro/astro#18764, fixed in #18765).
//
// The Batcher is inlined (minified) in each `next/dist/compiled/next-server/
// *.runtime.prod.js` and also lives in `next/dist/lib/batcher.js` and its ESM
// copy, so every copy is patched. OpenNext bundles the copy of Next that
// `next build` writes to `.next/standalone`, so that is the copy patched;
// node_modules is left alone. Files are replaced by rename, never written in
// place, in case they are hard links.
//
// Runs between `next build` and OpenNext's bundling, as part of the build
// command in open-next.config.ts, on the Cloudflare build only. It fails the
// build when a copy no longer matches, so a Next upgrade can't drop the fix
// silently.
//
// Usage: node scripts/patch-next-batcher.mjs [next package dir ...]
//        (default: every copy of Next in .next/standalone)
import {
  existsSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

export const MARKER = "__karmaStrandedBatch";

// `async batch(key, fn) { ... const pending = this.pending.get(cacheKey); if (pending) return pending;`
// in the readable copies, `async batch(e,t){...let n=this.pending.get(r);if(n)return n;` in the minified ones.
const BATCH =
  /(async batch\(\s*([\w$]+),\s*([\w$]+)\s*\)\s*\{[\s\S]{0,600}?(?:let|const|var) ([\w$]+)\s*=\s*this\.pending\.get\(([\w$]+)\);\s*if\s*\(\4\)\s*)return \4;/g;

/** Returns the source with every Batcher copy patched, and how many it patched. */
export function patchBatcher(source) {
  if (source.includes(MARKER)) return { code: source, count: 0, alreadyPatched: true };
  let count = 0;
  const code = source.replace(BATCH, (_match, head, key, fn, pending, cacheKey) => {
    count += 1;
    return (
      `${head}return (async()=>{/*${MARKER}*/try{return await ${pending}}catch(err){` +
      `if(!/created by a request that has since ended/.test(String(err&&err.message)))throw err;` +
      `if(this.pending.get(${cacheKey})===${pending})this.pending.delete(${cacheKey});` +
      `return this.batch(${key},${fn})}})();`
    );
  });
  return { code, count, alreadyPatched: false };
}

/** The files that carry a copy of Next's Batcher. */
export function batcherFiles(nextDir) {
  const runtimes = path.join(nextDir, "dist/compiled/next-server");
  return [
    path.join(nextDir, "dist/lib/batcher.js"),
    path.join(nextDir, "dist/esm/lib/batcher.js"),
    ...(existsSync(runtimes) ? readdirSync(runtimes) : [])
      .filter((name) => name.endsWith(".runtime.prod.js") && !name.startsWith("server."))
      .sort()
      .map((name) => path.join(runtimes, name)),
  ].filter((file) => existsSync(file));
}

/** Every copy of the `next` package in the standalone output, by real path. */
export function standaloneNextDirs(standaloneDir) {
  const modules = path.join(standaloneDir, "node_modules");
  const candidates = [path.join(modules, "next")];
  const store = path.join(modules, ".pnpm");
  if (existsSync(store)) {
    for (const name of readdirSync(store)) {
      if (name.startsWith("next@")) candidates.push(path.join(store, name, "node_modules/next"));
    }
  }
  const dirs = candidates
    .filter((dir) => existsSync(path.join(dir, "package.json")))
    .map((dir) => realpathSync(dir));
  return [...new Set(dirs)].sort();
}

/** Patches every copy under `nextDir`. Throws when a file has no copy to patch. */
export function patchNextBatcher(nextDir) {
  const patched = [];
  const files = batcherFiles(nextDir);
  if (files.length === 0) throw new Error(`No copy of Next's Batcher found in ${nextDir}.`);
  for (const file of files) {
    const { code, count, alreadyPatched } = patchBatcher(readFileSync(file, "utf8"));
    if (alreadyPatched) continue;
    if (count !== 1) {
      throw new Error(
        `Expected one Batcher in ${file}, found ${count}. Check this patch after upgrading Next.`
      );
    }
    // A new file, then a rename, so a hard-linked original is never changed.
    const tmp = `${file}.karma-tmp`;
    writeFileSync(tmp, code);
    renameSync(tmp, file);
    patched.push(file);
  }
  return patched;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const nextDirs =
    process.argv.length > 2 ? process.argv.slice(2) : standaloneNextDirs(".next/standalone");
  if (nextDirs.length === 0) throw new Error("No copy of Next found in .next/standalone.");
  for (const nextDir of nextDirs) {
    const patched = patchNextBatcher(nextDir);
    console.log(`patch-next-batcher: patched ${patched.length} Batcher copies in ${nextDir}`);
  }
}
