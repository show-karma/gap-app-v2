import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  AppDocumentError,
  appContentSecurityPolicy,
  buildAppDocument,
} from "@/src/features/karma-apps/lib/app-document";
import {
  APP_FRAME_GUARD,
  APP_FRAME_GUARD_SHA256,
  APP_WRAPPER_STYLE,
  APP_WRAPPER_STYLE_SHA256,
} from "@/src/features/karma-apps/lib/app-frame-guard";

const HASH = `${"A".repeat(43)}=`;
const STYLE_HASH = `${"B".repeat(43)}=`;

function bundle(overrides: Partial<Parameters<typeof buildAppDocument>[0]> = {}) {
  return {
    versionId: "v1",
    script: 'console.info("a & b")',
    scriptSha256: HASH,
    style: ".a{color:red}",
    styleSha256: STYLE_HASH,
    ...overrides,
  };
}

const sha256 = (text: string) => createHash("sha256").update(text).digest("base64");

/** The wrapper and the app's document, as a browser would parse them. */
function parse(html: string) {
  const wrapper = new DOMParser().parseFromString(html, "text/html");
  const frame = wrapper.querySelector("iframe");
  const app = new DOMParser().parseFromString(frame?.getAttribute("srcdoc") ?? "", "text/html");
  return { wrapper, frame, app };
}

const policyOf = (doc: Document) =>
  doc.querySelector('meta[http-equiv="Content-Security-Policy"]')?.getAttribute("content");

describe("pinned hashes", () => {
  it("match the guard and wrapper style they allow", () => {
    expect(sha256(APP_FRAME_GUARD)).toBe(APP_FRAME_GUARD_SHA256);
    expect(sha256(APP_WRAPPER_STYLE)).toBe(APP_WRAPPER_STYLE_SHA256);
  });
});

describe("appContentSecurityPolicy", () => {
  it("allows only the guard, the app's script and the hashed stylesheets, and no network", () => {
    const csp = appContentSecurityPolicy(bundle());

    expect(csp).toContain(`script-src 'sha256-${APP_FRAME_GUARD_SHA256}' 'sha256-${HASH}';`);
    expect(csp).toContain(`style-src 'sha256-${APP_WRAPPER_STYLE_SHA256}' 'sha256-${STYLE_HASH}';`);
    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain("connect-src 'none'");
    expect(csp).toContain("form-action 'none'");
    expect(csp).toContain("require-trusted-types-for 'script'");
    expect(csp).toContain("webrtc 'block'");
    expect(csp).not.toContain("unsafe");
  });

  it("allows only the wrapper's style when the app has none", () => {
    expect(appContentSecurityPolicy(bundle({ style: null, styleSha256: null }))).toContain(
      `style-src 'sha256-${APP_WRAPPER_STYLE_SHA256}';`
    );
  });

  it.each([
    ["a script hash that could break out of the policy", "x' 'unsafe-inline"],
    ["an empty script hash", ""],
  ])("refuses %s", (_label, scriptSha256) => {
    expect(() => appContentSecurityPolicy(bundle({ scriptSha256 }))).toThrow(AppDocumentError);
  });
});

describe("buildAppDocument", () => {
  it("runs the app in a sandboxed frame inside a wrapper that runs no script", () => {
    const { wrapper, frame } = parse(buildAppDocument(bundle()));

    expect(frame?.getAttribute("sandbox")).toBe("allow-scripts");
    expect(wrapper.querySelectorAll("iframe")).toHaveLength(1);
    expect(wrapper.querySelector("script")).toBeNull();
  });

  it("gives the wrapper and the app the same policy", () => {
    const { wrapper, app } = parse(buildAppDocument(bundle()));

    expect(policyOf(wrapper)).toBe(appContentSecurityPolicy(bundle()));
    expect(policyOf(app)).toBe(appContentSecurityPolicy(bundle()));
  });

  it("runs Karma's guard before the app's script, text intact", () => {
    const { app } = parse(buildAppDocument(bundle()));
    const scripts = [...app.querySelectorAll("script")].map((script) => script.textContent);

    expect(scripts).toEqual([APP_FRAME_GUARD, 'console.info("a & b")']);
  });

  it("puts each policy before anything it governs", () => {
    const html = buildAppDocument(bundle());
    const { frame } = parse(html);
    const inner = frame?.getAttribute("srcdoc") ?? "";

    expect(html.indexOf("Content-Security-Policy")).toBeLessThan(html.indexOf("<iframe"));
    expect(inner.indexOf("Content-Security-Policy")).toBeLessThan(inner.indexOf("<script>"));
  });

  it.each([
    ["a script that closes its element", { script: "a='</SCRIPT><img src=x>'" }],
    ["a stylesheet that closes its element", { style: "</style><script>x</script>" }],
  ])("refuses %s", (_label, overrides) => {
    expect(() => buildAppDocument(bundle(overrides))).toThrow(AppDocumentError);
  });

  it("keeps a quote in the app's code inside the frame's srcdoc", () => {
    const { wrapper, app } = parse(
      buildAppDocument(bundle({ script: 'x="\\" onload=alert(1) a="' }))
    );

    expect(wrapper.querySelectorAll("iframe")[0]?.getAttributeNames().sort()).toEqual([
      "referrerpolicy",
      "sandbox",
      "srcdoc",
      "title",
    ]);
    expect(app.querySelectorAll("script")[1]?.textContent).toBe('x="\\" onload=alert(1) a="');
  });
});
