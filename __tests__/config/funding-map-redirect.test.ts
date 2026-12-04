import { describe, expect, it } from "vitest";
import nextConfig from "@/next.config";
import { RFP_SEARCH_ORIGIN } from "@/utilities/domains";
import { PAGES } from "@/utilities/pages";

async function redirectsTo(destination: string) {
  const redirects = (await nextConfig.redirects?.()) ?? [];
  return redirects.filter((rule) => rule.destination === destination);
}

describe("funding map redirect", () => {
  it("permanently redirects /funding-map to RFP Search", async () => {
    expect(await redirectsTo(RFP_SEARCH_ORIGIN)).toEqual([
      { source: "/funding-map", destination: RFP_SEARCH_ORIGIN, permanent: true },
    ]);
  });

  it("leaves the registry tools under /funding-map in the app", async () => {
    const sources = (await redirectsTo(RFP_SEARCH_ORIGIN)).map((rule) => rule.source);
    expect(sources).not.toContain("/funding-map/:path*");
    expect(PAGES.REGISTRY.ADD_PROGRAM).toBe("/funding-map/add-program");
    expect(PAGES.REGISTRY.MANAGE_PROGRAMS).toBe("/funding-map/manage-programs");
  });

  it("points in-app funding map links straight at RFP Search", () => {
    expect(PAGES.REGISTRY.ROOT).toBe(RFP_SEARCH_ORIGIN);
  });
});
