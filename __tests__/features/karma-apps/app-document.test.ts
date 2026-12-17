import { describe, expect, it } from "vitest";
import {
  AppDocumentError,
  appContentSecurityPolicy,
  buildAppDocument,
} from "@/src/features/karma-apps/lib/app-document";

const HASH = `${"A".repeat(43)}=`;
const STYLE_HASH = `${"B".repeat(43)}=`;

function bundle(overrides: Partial<Parameters<typeof buildAppDocument>[0]> = {}) {
  return {
    versionId: "v1",
    script: "console.info(1)",
    scriptSha256: HASH,
    style: ".a{color:red}",
    styleSha256: STYLE_HASH,
    ...overrides,
  };
}

describe("appContentSecurityPolicy", () => {
  it("allows only the hashed script and stylesheet and no network", () => {
    const csp = appContentSecurityPolicy(bundle());

    expect(csp).toContain(`script-src 'sha256-${HASH}'`);
    expect(csp).toContain(`style-src 'sha256-${STYLE_HASH}'`);
    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain("connect-src 'none'");
    expect(csp).toContain("form-action 'none'");
    expect(csp).toContain("require-trusted-types-for 'script'");
    expect(csp).not.toContain("unsafe");
  });

  it("forbids styles entirely when the app has none", () => {
    expect(appContentSecurityPolicy(bundle({ style: null, styleSha256: null }))).toContain(
      "style-src 'none'"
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
  it("puts the policy before the app's script", () => {
    const html = buildAppDocument(bundle());

    expect(html.indexOf("Content-Security-Policy")).toBeLessThan(html.indexOf("<script>"));
    expect(html).toContain("<script>console.info(1)</script>");
  });

  it.each([
    ["a script that closes its element", { script: "a='</SCRIPT><img src=x>'" }],
    ["a stylesheet that closes its element", { style: "</style><script>x</script>" }],
  ])("refuses %s", (_label, overrides) => {
    expect(() => buildAppDocument(bundle(overrides))).toThrow(AppDocumentError);
  });
});
