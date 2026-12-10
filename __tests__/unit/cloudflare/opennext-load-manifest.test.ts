// @vitest-environment node
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

// On Workers, OpenNext replaces Next's `evalManifest` (which reads files at run
// time) with one that returns each client reference manifest inlined at build
// time. Next sets its manifests singleton from that manifest before it runs a
// route; a route whose manifest is missing has no singleton, and any
// `"use cache"` function it calls throws "The manifests singleton was not
// initialized" (Sentry GAP-FRONTEND-2A0, every route under app/.well-known/).
//
// This drives the adapter's own build step (the patched @opennextjs/cloudflare
// in node_modules) on a fake `.next` output and runs the code it generates.

type ContentUpdate = {
  callback: (args: { contents: string; path: string }) => Promise<string>;
};
type InlineLoadManifest = (
  updater: { updateContent: (name: string, updates: ContentUpdate[]) => ContentUpdate[] },
  buildOpts: { outputDir: string; monorepoRoot: string; appBuildOutputPath: string }
) => ContentUpdate[];

const require = createRequire(import.meta.url);
const pluginPath = path.join(
  path.dirname(require.resolve("@opennextjs/cloudflare")),
  "../cli/build/patches/plugins/load-manifest.js"
);

// Next's own file, as the server bundle has it. Its one relative require is
// pointed back at Next, since the patched copy is written to a temp folder.
const nextLoadManifestPath = require.resolve("next/dist/server/load-manifest.external.js");
const deepFreezePath = require.resolve("next/dist/shared/lib/deep-freeze");

function clientReferenceManifest(route: string) {
  return `globalThis.__RSC_MANIFEST = globalThis.__RSC_MANIFEST || {};
globalThis.__RSC_MANIFEST[${JSON.stringify(route)}] = ${JSON.stringify({
    moduleLoading: { prefix: "/_next/" },
    clientModules: {},
    ssrModuleMapping: {},
    edgeSSRModuleMapping: {},
    rscModuleMapping: {},
    edgeRscModuleMapping: {},
    entryCSSFiles: {},
    entryJSFiles: { route },
  })};
`;
}

describe("OpenNext inlined client reference manifests", () => {
  let root: string;
  let appDir: string;
  let evalManifest: (
    p: string,
    shouldCache: boolean
  ) => { __RSC_MANIFEST: Record<string, unknown> } | undefined;

  beforeAll(async () => {
    root = mkdtempSync(path.join(tmpdir(), "opennext-manifests-"));
    const dotNext = path.join(root, "server-functions/default/.next");
    appDir = path.join(dotNext, "server/app");

    for (const route of [
      "/openapi.json/route",
      "/.well-known/api-catalog/route",
      "/.well-known/mcp/server-card.json/route",
    ]) {
      const file = path.join(appDir, `${route}_client-reference-manifest.js`);
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, clientReferenceManifest(route));
    }

    const { inlineLoadManifest } = (await import(pathToFileURL(pluginPath).href)) as {
      inlineLoadManifest: InlineLoadManifest;
    };
    const [update] = inlineLoadManifest(
      { updateContent: (_name, updates) => updates },
      { outputDir: root, monorepoRoot: root, appBuildOutputPath: root }
    );
    const patched = await update.callback({
      contents: readFileSync(nextLoadManifestPath, "utf8"),
      path: nextLoadManifestPath,
    });

    const patchedFile = path.join(root, "load-manifest.external.cjs");
    writeFileSync(
      patchedFile,
      patched.replace(
        'require("../shared/lib/deep-freeze")',
        `require(${JSON.stringify(deepFreezePath)})`
      )
    );
    ({ evalManifest } = require(patchedFile));
  });

  afterAll(() => {
    rmSync(root, { recursive: true, force: true });
    delete (globalThis as { __RSC_MANIFEST?: unknown }).__RSC_MANIFEST;
  });

  it.each([
    "/openapi.json/route",
    "/.well-known/api-catalog/route",
    "/.well-known/mcp/server-card.json/route",
  ])("returns the manifest of %s", (route) => {
    const manifest = evalManifest(
      path.join(appDir, `${route}_client-reference-manifest.js`),
      false
    );

    expect(manifest?.__RSC_MANIFEST[route]).toMatchObject({ entryJSFiles: { route } });
  });
});
