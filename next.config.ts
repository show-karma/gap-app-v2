import type { NextConfig } from "next";
import {
  deploymentBuildEnv,
  isPreviewDeployment,
  isVercelPlatform,
} from "./utilities/deployment-env";
import { NONPROFITS_ORIGIN, RFP_SEARCH_ORIGIN } from "./utilities/domains";
import { allTokenBridgeOrigins, TOKEN_BRIDGE_PATH } from "./utilities/token-bridge/origins";

const withBundleAnalyzer = require("@next/bundle-analyzer")({
  enabled: process.env.ANALYZE === "true",
});

const FRAME_SRC =
  "frame-src 'self' https://auth.privy.io https://*.privy.io https://privy.karmahq.xyz https://privy.karmahq.org https://paragraph.com https://*.paragraph.com https://js.stripe.com https://crypto-js.stripe.com";

const securityHeaders = [
  {
    key: "X-Frame-Options",
    value: "SAMEORIGIN",
  },
  {
    key: "Content-Security-Policy",
    value: `${FRAME_SRC}; frame-ancestors 'self';`,
  },
];

/**
 * The token bridge is the one route a tenant's marketing site may frame: it
 * hands a signed-in visitor's access token to that site over postMessage, so
 * the chat there can answer as them. See `utilities/token-bridge/origins.ts`
 * for the allowlist and `src/features/token-bridge/` for the route.
 *
 * X-Frame-Options has no allowlist form, so this route drops it and relies on
 * frame-ancestors, which supersedes it in every browser that supports CSP2.
 * Browsers old enough to lack that support refuse the frame — the site then
 * answers as a visitor, not on an unprotected page.
 */
const tokenBridgeHeaders = [
  {
    key: "Content-Security-Policy",
    value: `${FRAME_SRC}; frame-ancestors 'self' ${allTokenBridgeOrigins().join(" ")};`,
  },
];

const removeImports = require("next-remove-imports")();

// Read straight from package.json rather than from `npm_package_version`: the
// hosting platform runs `next build` directly, with no package-manager script
// wrapper, so that variable is unset there and every production event would
// report `app_version: "unknown"`.
const { version: APP_VERSION } = require("./package.json");

// Set only by `pnpm cf:build` (the Cloudflare Workers build, see
// docs/cloudflare-opennext-feasibility.md). Vercel and the CI standalone build
// never set it, so everything gated on it is a no-op there.
const isCloudflareBuild = process.env.KARMA_BUILD_TARGET === "cloudflare";

/** @type {import('next').NextConfig} */
const nextConfig: NextConfig = {
  reactStrictMode: true,
  // The Sanity Studio route files are named `*.studio.tsx`. Vercel and the CI
  // build compile them as the /admin/studio route; the Cloudflare build leaves
  // them out and serves a static `sanity build` of the same Studio instead, so
  // its ~13 MiB never reach the Worker bundle (docs/cloudflare-opennext-feasibility.md).
  pageExtensions: isCloudflareBuild
    ? ["tsx", "ts", "jsx", "js"]
    : ["tsx", "ts", "jsx", "js", "studio.tsx"],
  // Stamped into the client bundle at build time so every analytics event
  // carries the release it came from (see the `app_version` super property in
  // utilities/analytics/client.ts).
  env: {
    NEXT_PUBLIC_APP_VERSION: APP_VERSION,
    // NEXT_PUBLIC_VERCEL_ANALYTICS, plus NEXT_PUBLIC_APP_ENV when only APP_ENV
    // is configured. See utilities/deployment-env.ts.
    ...deploymentBuildEnv(),
  },
  // Cap per-page static generation at 2 min. The app has no
  // generateStaticParams and builds in ~5 min, so nothing legitimately
  // approaches this — a longer stall means a hung build-time fetch that
  // should fail fast and name the page, not silently burn the build.
  staticPageGenerationTimeout: 120,
  // Standalone output produces a self-contained server.js bundle in
  // .next/standalone with traced node_modules. Cuts CI artifact size
  // from ~200MB to ~30-50MB and boots in ~2s vs ~25s for `pnpm start`.
  //
  // Deliberately NOT set on Vercel. Vercel ignores the setting -- it builds
  // its own Lambda format from the adapter's onBuildComplete hook, which runs
  // to completion before this step -- so assembling a standalone bundle there
  // was always pure waste on the build container. Since 16.3 it is worse than
  // waste: it fails the build outright. Next skips collectBuildTraces when the
  // bundler is Turbopack (build/index.js "#region NFT"), so
  // .next/next-server.js.nft.json is never written, and the standalone copy
  // step (copyTracedFiles) opens that exact path and dies with ENOENT.
  // CI still gets the bundle: VERCEL is unset on GitHub Actions, which is
  // where build-main.yml and e2e-tests.yml pack .next/standalone.
  ...(isVercelPlatform() ? {} : { output: "standalone" as const }),
  turbopack: {
    resolveAlias: {
      // Force CJS to work around Turbopack ESM bundling bug with markdown-it's isSpace export
      "markdown-it": "markdown-it/dist/index.cjs.js",
    },
  },
  // Cache Components. A route now combines a prerendered shell with dynamic
  // content streamed into it, and `"use cache"` / `cacheLife` / `cacheTag`
  // become available, instead of every route being either fully static or
  // fully dynamic.
  //
  // Top-level in 16.3.3, not experimental, and it subsumes
  // `experimental.useCache`: `server/config.js` backfills useCache from this
  // option and warns "no longer needed" when both are set, so the old flag is
  // removed rather than left to warn on every build. Removing it is NOT the
  // same as setting it to false — an explicit `useCache: false` alongside
  // cacheComponents throws E1465.
  cacheComponents: true,
  // Opts the whole app into Partial Prefetching: `<Link prefetch>` fetches
  // only a route's static part, never its dynamic data, and the default
  // segment-level prefetch becomes 'partial'. Per-segment `prefetch` exports
  // still win. Requires cacheComponents and does nothing without it.
  partialPrefetching: true,
  experimental: {
    // Workers only. Next inflates the PPR resume data cache with
    // `maxOutputLength` = 5 x maxPostponedStateSize (100 MB by default, so
    // 500 MB), and workerd's node:zlib rejects anything above 128 MiB with a
    // RangeError. The resume then fails and every route with a postponed
    // shell (/project/*, /community/*) is served as the bare static shell:
    // no <title>, no content, still a 200. 20 MB keeps the inflate cap at
    // 100 MB; real postponed states here are 9-24 KB.
    ...(isCloudflareBuild ? { maxPostponedStateSize: "20mb" as const } : {}),
    // app/global-not-found.tsx is the 404 for everything the router cannot
    // match. The flag still exists in 16.3.3 and defaults to false; without it
    // the file is ignored and Next serves its own unbranded 404.
    globalNotFound: true,
    optimizePackageImports: [
      "@tremor/react",
      "lucide-react",
      "@radix-ui/react-icons",
      "@radix-ui/react-dialog",
      "@radix-ui/react-dropdown-menu",
      "@radix-ui/react-popover",
      "@radix-ui/react-select",
      "@radix-ui/react-tabs",
      "@radix-ui/react-tooltip",
      "react-hot-toast",
      "@heroicons/react",
      "date-fns",
      "@headlessui/react",
      "@radix-ui/react-accordion",
      "@radix-ui/react-avatar",
      "@radix-ui/react-checkbox",
      "@radix-ui/react-label",
      "@radix-ui/react-scroll-area",
      "@radix-ui/react-separator",
      "@radix-ui/react-slider",
      "@radix-ui/react-slot",
      "wagmi",
      "@wagmi/core",
      "viem",
      "@wagmi/connectors",
      "axios",
      "semver",
    ],
  },
  typescript: {
    ignoreBuildErrors: false,
  },
  transpilePackages: ["@show-karma/karma-gap-sdk"],
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**",
      },
    ],
    // Next 16 defaults images.qualities to [75], coercing any other quality
    // prop to the closest listed value. The app uses quality={50}/{100} in a
    // few places (CommunityProjectEvaluatorPage) — list them explicitly so
    // those renders keep their existing quality instead of silently
    // shifting to 75.
    qualities: [50, 75, 100],
  },
  async headers() {
    // The catch-all skips the token bridge rather than layering over it: two
    // rules setting Content-Security-Policy on one path emit the header twice,
    // and browsers enforce the intersection — which would keep the stricter
    // frame-ancestors and silently block the frame.
    const headerRules = [
      {
        source: `/((?!${TOKEN_BRIDGE_PATH.slice(1)}$).*)`,
        headers: securityHeaders,
      },
      {
        source: TOKEN_BRIDGE_PATH,
        headers: tokenBridgeHeaders,
      },
    ];
    // Content-hashed build assets are safe to cache forever: a new deploy emits
    // new filenames, so a stale cache entry is never served for new code. This
    // ONLY holds in production. In dev, Turbopack reuses stable chunk
    // filenames, so an immutable cache pins stale code in the browser and edits
    // never appear without a hard refresh — so we apply it in production only.
    if (process.env.NODE_ENV === "production") {
      headerRules.push({
        source: "/_next/static/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      });
    }
    return headerRules;
  },
  async redirects() {
    return [
      // The OG card background became a JPEG. Deployments built before that
      // still fetch the PNG from the canonical origin; without this they would
      // render white card text on no background.
      {
        source: "/assets/previews/background.png",
        destination: "/assets/previews/background.jpg",
        permanent: true,
      },
      // Dashboard sections expand inline now; only the advisor keeps its page.
      {
        source:
          "/:root(dashboard|control-center)/:module(projects|reviews|programs|communities|applications)",
        destination: "/control-center",
        permanent: false,
      },
      {
        source: "/dashboard",
        destination: "/control-center",
        permanent: true,
      },
      {
        source: "/dashboard/:path*",
        destination: "/control-center/:path*",
        permanent: true,
      },
      // The admin Control Center became the Financial Center. Both the
      // community path and the clean whitelabel path are matched, since this
      // runs before the proxy rewrites a whitelabel request.
      {
        source: "/community/:communityId/manage/control-center",
        destination: "/community/:communityId/manage/financial-center",
        permanent: true,
      },
      {
        source: "/manage/control-center",
        destination: "/manage/financial-center",
        permanent: true,
      },
      // The foundations landing page became the homepage.
      {
        source: "/foundations",
        destination: "/",
        permanent: true,
      },
      // The nonprofit surfaces (the /nonprofits landing, Find Funders and its
      // deep-research intake) moved to their own app. That app has no
      // equivalent deep links, so every path lands on its root. The
      // /nonprofits/is-ai-ready checker stays here and is deliberately not
      // matched.
      {
        source: "/nonprofits",
        destination: NONPROFITS_ORIGIN,
        permanent: true,
      },
      {
        source: "/nonprofits/find-funders/:path*",
        destination: NONPROFITS_ORIGIN,
        permanent: true,
      },
      {
        source: "/nonprofits/find-funders-deep-research",
        destination: NONPROFITS_ORIGIN,
        permanent: true,
      },
      // The Funding Map moved to RFP Search, a separate app. Program URLs there
      // cannot be derived from ours, so /funding-map lands on its root whatever
      // the query string. Exact match on purpose: the registry tools under
      // /funding-map/add-program and /funding-map/manage-programs stay here.
      {
        source: "/funding-map",
        destination: RFP_SEARCH_ORIGIN,
        permanent: true,
      },
      // Donor research renamed the advisor-facing "Clients" concept to
      // "Personas". Keep existing bookmarks and shared internal links valid.
      {
        source: "/nonprofit-research/clients/:path*",
        destination: "/nonprofit-research/personas/:path*",
        permanent: true,
      },
      // The AI-readiness checker moved from /scanner to /nonprofits/is-ai-ready.
      // The wildcard covers both the landing page and the /scans/:id report so
      // old links (including v1.7.74 shares) keep working.
      {
        source: "/scanner/:path*",
        destination: "/nonprofits/is-ai-ready/:path*",
        permanent: true,
      },
      // Bare /community has no content of its own — the listing lives at /communities.
      // Redirecting at the edge (vs. a page that calls permanentRedirect) keeps the bare
      // path from 404'ing without shipping a route bundle. Closes #1312.
      {
        source: "/community",
        destination: "/communities",
        permanent: true,
      },
      // Redirect all old /community/:communityId/admin routes to /community/:communityId/manage
      {
        source: "/community/:communityId/admin",
        destination: "/community/:communityId/manage",
        permanent: true,
      },
      {
        source: "/community/:communityId/admin/:path*",
        destination: "/community/:communityId/manage/:path*",
        permanent: true,
      },
      // Redirect all old /community/:communityId/reviewer routes to /community/:communityId/manage
      {
        source: "/community/:communityId/reviewer",
        destination: "/community/:communityId/manage",
        permanent: true,
      },
      {
        source: "/community/:communityId/reviewer/:path*",
        destination: "/community/:communityId/manage/:path*",
        permanent: true,
      },
      // Reviewer Inbox was renamed to Action Items. The second rule covers
      // whitelabel domains, where the /community/<slug> prefix is stripped
      // from browser URLs before the middleware rewrite runs.
      {
        source: "/community/:communityId/manage/inbox",
        destination: "/community/:communityId/manage/action-items",
        permanent: true,
      },
      {
        source: "/manage/inbox",
        destination: "/manage/action-items",
        permanent: true,
      },
      // Redirect /grants to /funding-opportunities (common alias)
      {
        source: "/community/:communityId/grants",
        destination: "/community/:communityId/funding-opportunities",
        permanent: true,
      },
      // The project Updates view is consolidated into the project root
      // (/project/:projectId now renders the v2 UpdatesContent). Redirect the
      // legacy singular /update AND plural /updates paths there so old links,
      // bookmarks, and shared update URLs land on the canonical page. The
      // separate Updates tab has been removed and share links now point to the
      // root, so this no longer bounces the tab (the earlier breakage).
      {
        source: "/project/:projectId/update",
        destination: "/project/:projectId",
        permanent: true,
      },
      {
        source: "/project/:projectId/updates",
        destination: "/project/:projectId",
        permanent: true,
      },
    ];
  },
};

const bundleAnalyzer = withBundleAnalyzer(removeImports(nextConfig));

// Injected content via Sentry wizard below

const { withSentryConfig } = require("@sentry/nextjs");

const withSentry = withSentryConfig(
  bundleAnalyzer,
  {
    // For all available options, see:
    // https://github.com/getsentry/sentry-webpack-plugin#options

    // Suppresses source map uploading logs during build
    // An auth token is required for uploading source maps.
    authToken: process.env.SENTRY_AUTH_TOKEN,
    silent: true,
    org: "karma-crypto-inc",
    project: "gap-frontend",
    tunnelRoute: "/monitoring",
    reactComponentAnnotation: true,
    // `silent: true` above already suppresses plugin logging; `debug: true`
    // contradicted it and re-enabled verbose sourcemap diagnostics on every
    // build for output nobody reads.
    debug: false,
  },
  {
    // Sentry's "widen" mode uploads source maps for a larger set of client
    // files than the ones actually referenced by the emitted bundles — its
    // own docs note this increases build time, and it grows the sourcemap
    // set held/processed during the build. The Next 16 Turbopack build is
    // already at the edge of the 8 GB build container, so the marginally
    // prettier frames are not worth the headroom. Sourcemaps for the real
    // bundles are still generated and uploaded, so stack traces stay
    // symbolicated.
    widenClientFileUpload: false,

    // Remove transpileClientSDK as it's deprecated in Next.js 15
    // transpileClientSDK: true,

    // Uncomment to route browser requests to Sentry through a Next.js rewrite to circumvent ad-blockers.
    // This can increase your server load as well as your hosting bill.
    // Note: Check that the configured route will not match with your Next.js middleware, otherwise reporting of client-
    // side errors will fail.
    // tunnelRoute: "/monitoring",

    // Hides source maps from generated client bundles
    hideSourceMaps: true,

    // Automatically tree-shake Sentry logger statements to reduce bundle size
    disableLogger: true,

    // Cron check-ins are explicitly instrumented via Sentry.withMonitor in
    // app/api/cron/warm-sitemaps/route.ts so Cloudflare Workers and Vercel
    // report to the same monitor without duplicates.
    automaticVercelMonitors: false,
  }
);

// The Sentry SDK is switched OFF at runtime on every non-production
// deployment — sentry.server.config.ts, sentry.edge.config.ts and
// instrumentation-client.ts all set `enabled: isProductionDeployment()`
// (utilities/deployment-env.ts). Preview builds were still paying the full build-time cost
// of the Sentry plugin (source map generation/processing/upload plus
// reactComponentAnnotation, an SWC transform applied to every component in
// the tree) to produce artifacts for an SDK that never initializes on those
// deployments.
//
// That work happens inside the Turbopack compile phase, which is exactly
// where the 8 GB preview build container is OOM-killed (exit 137), so
// skipping it on previews removes pure waste rather than trading anything
// away.
//
// Deliberately fail-safe: only an explicit "preview" opts out. If the
// variable is missing or holds anything else — including a production build
// or a local build — Sentry stays fully enabled, so production
// instrumentation can never be dropped by accident.
const isPreviewBuild = isPreviewDeployment();

export default isPreviewBuild ? bundleAnalyzer : withSentry;
