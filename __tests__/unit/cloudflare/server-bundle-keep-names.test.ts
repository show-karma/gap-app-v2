/**
 * @vitest-environment node
 *
 * Sentry GAP-FRONTEND-29Y: "Expected the resume to render <io> in this slot but
 * instead it rendered <io2>". OpenNext bundles the Next server with esbuild, which
 * renames a function whose name collides with a top-level name of another module.
 * React records component names in a prerender's postponed state and checks them
 * on resume, so a shell prerendered by `next build` (in Node, Router named `io`)
 * could not be resumed by the Worker (Router renamed `io2`). Our pnpm patch turns
 * on esbuild `keepNames` for that bundle; these tests keep it from being lost.
 */
import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";

// The package's `exports` hide dist/cli, so locate the file from the package root.
const openNextRoot = realpathSync(join(process.cwd(), "node_modules/@opennextjs/cloudflare"));
const bundleServerPath = join(openNextRoot, "dist/cli/build/bundle-server.js");
// The esbuild OpenNext itself bundles with, not whichever one the repo hoists.
// esbuild is not a direct dependency of the app, so type the one call we make.
const esbuild = createRequire(bundleServerPath)("esbuild") as {
  buildSync(options: Record<string, unknown>): { outputFiles: { text: string }[] };
};

describe("OpenNext server bundle keeps function names", () => {
  let dir: string;

  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), "keep-names-"));
    // A module with a top-level `io`, like another chunk of the server bundle.
    writeFileSync(join(dir, "other.mjs"), "export function io() { return 1; }\n");
    // A CommonJS module whose nested `io` is a component, like Next's Router in
    // app-page-turbo.runtime.prod.js.
    writeFileSync(
      join(dir, "runtime.cjs"),
      "module.exports = (function () { function io() { return null; } return io; })();\n"
    );
    writeFileSync(
      join(dir, "entry.mjs"),
      [
        'import { io } from "./other.mjs";',
        'import Router from "./runtime.cjs";',
        "globalThis.__keepNamesResult = { other: io(), router: Router.name };",
      ].join("\n")
    );
  });

  afterAll(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  function routerNameAfterBundling(keepNames: boolean): string {
    const result = esbuild.buildSync({
      entryPoints: [join(dir, "entry.mjs")],
      bundle: true,
      write: false,
      format: "esm",
      platform: "node",
      minifyIdentifiers: false,
      keepNames,
    });
    const code = result.outputFiles[0].text;
    const scope = globalThis as { __keepNamesResult?: { router: string } };
    delete scope.__keepNamesResult;
    new Function(code)();
    return scope.__keepNamesResult?.router ?? "";
  }

  it("the installed OpenNext bundler sets keepNames (pnpm patch applied)", () => {
    const source = readFileSync(bundleServerPath, "utf8");
    expect(source).toMatch(/minifyIdentifiers:\s*false,[\s\S]{0,1200}keepNames:\s*true/);
  });

  it("renames a colliding component without keepNames", () => {
    expect(routerNameAfterBundling(false)).toBe("io2");
  });

  it("keeps the component name with keepNames", () => {
    expect(routerNameAfterBundling(true)).toBe("io");
  });
});
