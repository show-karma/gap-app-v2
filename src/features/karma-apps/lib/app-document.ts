import type { AppSession } from "@/services/karma-apps.service";

/**
 * The HTML an app runs in: a `srcdoc` document in a frame sandboxed with
 * `allow-scripts` only, so it has an opaque origin, no cookies or storage of
 * Karma's, and no way to reach the page except by postMessage.
 *
 * Its policy allows exactly the app's own script and stylesheet (by hash), no
 * network at all, no forms, and no HTML built from strings: an app cannot be
 * made to run code a grantee wrote, and cannot send data anywhere.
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
  const style = bundle.styleSha256 ? `'sha256-${bundle.styleSha256}'` : "'none'";
  return [
    "default-src 'none'",
    `script-src 'sha256-${bundle.scriptSha256}'`,
    `style-src ${style}`,
    "img-src data: blob:",
    "font-src data:",
    "connect-src 'none'",
    "form-action 'none'",
    "base-uri 'none'",
    "require-trusted-types-for 'script'",
    "trusted-types 'none'",
  ].join("; ");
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
  return [
    "<!DOCTYPE html>",
    '<html lang="en"><head>',
    `<meta http-equiv="Content-Security-Policy" content="${csp}">`,
    '<meta name="referrer" content="no-referrer">',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    style,
    '</head><body><div id="root"></div>',
    `<script>${bundle.script}</script>`,
    "</body></html>",
  ].join("");
}
