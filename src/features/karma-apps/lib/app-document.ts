import type { AppSession } from "@/services/karma-apps.service";
import {
  APP_FRAME_GUARD,
  APP_FRAME_GUARD_SHA256,
  APP_WRAPPER_STYLE,
  APP_WRAPPER_STYLE_SHA256,
} from "./app-frame-guard";

/**
 * The HTML an app runs in. Two nested `srcdoc` documents, each in a frame
 * sandboxed with `allow-scripts` only (opaque origins, no cookies or storage
 * of Karma's, no way to reach the page except by postMessage):
 *
 * - the wrapper, Karma's, which runs no script and only holds the app's frame;
 * - the app's document, which runs Karma's guard and then the app.
 *
 * The wrapper exists because a frame may always navigate itself, and that
 * navigation is checked against its *embedder's* policy, not its own. With the
 * Karma page as embedder, `location = "/_next/image?url=…"` would carry data
 * out through any host the page may frame. With the wrapper as embedder, every
 * navigation of the app's frame is refused (`default-src 'none'`), and the
 * sandbox stops the app from navigating the wrapper or the page.
 *
 * Both documents share one policy (the app's document inherits the wrapper's
 * too): exactly the guard, the app's script and the stylesheets by hash, no
 * network, no forms, no HTML built from strings.
 */
export class AppDocumentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AppDocumentError";
  }
}

const SHA256_BASE64 = /^[A-Za-z0-9+/]{43}=$/;

export function appContentSecurityPolicy(bundle: AppSession["bundle"]): string {
  if (!SHA256_BASE64.test(bundle.scriptSha256)) {
    throw new AppDocumentError("The app's script hash is malformed");
  }
  if (bundle.styleSha256 !== null && !SHA256_BASE64.test(bundle.styleSha256)) {
    throw new AppDocumentError("The app's stylesheet hash is malformed");
  }
  const appStyle = bundle.styleSha256 ? ` 'sha256-${bundle.styleSha256}'` : "";
  return [
    "default-src 'none'",
    `script-src 'sha256-${APP_FRAME_GUARD_SHA256}' 'sha256-${bundle.scriptSha256}'`,
    `style-src 'sha256-${APP_WRAPPER_STYLE_SHA256}'${appStyle}`,
    "img-src data: blob:",
    "font-src data:",
    "connect-src 'none'",
    "form-action 'none'",
    "base-uri 'none'",
    "require-trusted-types-for 'script'",
    "trusted-types 'none'",
    // Not yet enforced by any engine; the guard covers WebRTC until it is.
    "webrtc 'block'",
  ].join("; ");
}

/** Escapes a document for a double-quoted attribute value. */
function asAttribute(html: string): string {
  return html.replaceAll("&", "&amp;").replaceAll('"', "&quot;");
}

function head(csp: string, extra: string): string {
  return [
    "<!DOCTYPE html>",
    '<html lang="en"><head>',
    `<meta http-equiv="Content-Security-Policy" content="${csp}">`,
    '<meta http-equiv="x-dns-prefetch-control" content="off">',
    '<meta name="referrer" content="no-referrer">',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    extra,
    "</head>",
  ].join("");
}

export function buildAppDocument(bundle: AppSession["bundle"]): string {
  // The script and stylesheet are inlined verbatim (their hashes cover the
  // exact text), so they must not be able to close their own element.
  if (/<\/script/i.test(bundle.script)) {
    throw new AppDocumentError("The app's script cannot be embedded safely");
  }
  if (bundle.style !== null && /<\/style/i.test(bundle.style)) {
    throw new AppDocumentError("The app's stylesheet cannot be embedded safely");
  }
  const csp = appContentSecurityPolicy(bundle);
  const style = bundle.style === null ? "" : `<style>${bundle.style}</style>`;
  const app = [
    head(csp, style),
    '<body><div id="root"></div>',
    `<script>${APP_FRAME_GUARD}</script>`,
    `<script>${bundle.script}</script>`,
    "</body></html>",
  ].join("");
  return [
    head(csp, `<style>${APP_WRAPPER_STYLE}</style>`),
    `<body><iframe sandbox="allow-scripts" referrerpolicy="no-referrer" title="App" srcdoc="${asAttribute(app)}"></iframe>`,
    "</body></html>",
  ].join("");
}
