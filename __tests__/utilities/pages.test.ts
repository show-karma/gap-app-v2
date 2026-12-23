import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { EXPLORER_NAV_OVERRIDES } from "@/utilities/community-flags";
import { PAGES } from "@/utilities/pages";

describe("PAGES constants", () => {
  describe("COMMUNITY.REPORT_DETAIL", () => {
    it("appends the config slug so same-date reports get distinct URLs", () => {
      const quarterly = PAGES.COMMUNITY.REPORT_DETAIL("filpgf", "2026-07-06", "quarterly-review");
      const health = PAGES.COMMUNITY.REPORT_DETAIL("filpgf", "2026-07-06", "portfolio-health");

      expect(quarterly).toBe("/community/filpgf/reports/2026-07-06/quarterly-review");
      expect(health).toBe("/community/filpgf/reports/2026-07-06/portfolio-health");
      expect(quarterly).not.toBe(health);
    });

    it("falls back to the run-date-only URL when no slug is available", () => {
      expect(PAGES.COMMUNITY.REPORT_DETAIL("filpgf", "2026-07-06")).toBe(
        "/community/filpgf/reports/2026-07-06"
      );
      expect(PAGES.COMMUNITY.REPORT_DETAIL("filpgf", "2026-07-06", null)).toBe(
        "/community/filpgf/reports/2026-07-06"
      );
    });
  });

  describe("COMMUNITY.APPLICATION_SUCCESS", () => {
    it("returns correct path format", () => {
      const result = PAGES.COMMUNITY.APPLICATION_SUCCESS("optimism", "app-123");
      expect(result).toBe("/community/optimism/applications/app-123/success");
    });

    it("includes the community slug in the path", () => {
      const result = PAGES.COMMUNITY.APPLICATION_SUCCESS("arbitrum", "ref-456");
      expect(result).toContain("/community/arbitrum/");
    });

    it("includes the applicationId in the path", () => {
      const result = PAGES.COMMUNITY.APPLICATION_SUCCESS("celo", "REF-789");
      expect(result).toContain("REF-789");
    });

    it("ends with /success", () => {
      const result = PAGES.COMMUNITY.APPLICATION_SUCCESS("polygon", "app-001");
      expect(result.endsWith("/success")).toBe(true);
    });

    it("handles different community and applicationId values", () => {
      const path1 = PAGES.COMMUNITY.APPLICATION_SUCCESS("comm-a", "app-1");
      const path2 = PAGES.COMMUNITY.APPLICATION_SUCCESS("comm-b", "app-2");
      expect(path1).not.toBe(path2);
    });
  });

  describe("COMMUNITY.APPLICATION_DETAIL", () => {
    it("returns correct path format", () => {
      const result = PAGES.COMMUNITY.APPLICATION_DETAIL("optimism", "app-123");
      expect(result).toBe("/community/optimism/applications/app-123");
    });
  });

  describe("COMMUNITY.PROGRAM_APPLY", () => {
    it("returns correct path format", () => {
      const result = PAGES.COMMUNITY.PROGRAM_APPLY("optimism", "prog-1");
      expect(result).toBe("/community/optimism/programs/prog-1/apply");
    });
  });

  describe("COMMUNITY.ALL_GRANTS", () => {
    it("returns base path without programId", () => {
      const result = PAGES.COMMUNITY.ALL_GRANTS("optimism");
      expect(result).toBe("/community/optimism");
    });

    it("returns path with programId query param when provided", () => {
      const result = PAGES.COMMUNITY.ALL_GRANTS("optimism", "prog-1");
      expect(result).toBe("/community/optimism?programId=prog-1");
    });
  });

  describe("MANAGE.FUNDING_PLATFORM.MILESTONES", () => {
    it("returns the project milestone review path without a selected milestone", () => {
      const result = PAGES.MANAGE.FUNDING_PLATFORM.MILESTONES("filecoin", "992", "project-uid");

      expect(result).toBe("/community/filecoin/manage/funding-platform/992/milestones/project-uid");
    });

    it("adds an encoded milestone hash when a milestone is selected", () => {
      const result = PAGES.MANAGE.FUNDING_PLATFORM.MILESTONES(
        "filecoin",
        "992",
        "project-uid",
        "milestone uid/1"
      );

      expect(result).toBe(
        "/community/filecoin/manage/funding-platform/992/milestones/project-uid#milestone-milestone%20uid%2F1"
      );
    });
  });

  describe("MANAGE.FUNDING_PLATFORM.MILESTONES", () => {
    it("adds an encoded milestone hash for reviewer milestone review links", () => {
      const result = PAGES.MANAGE.FUNDING_PLATFORM.MILESTONES(
        "filecoin",
        "992",
        "project-uid",
        "0xmilestone/1"
      );

      expect(result).toBe(
        "/community/filecoin/manage/funding-platform/992/milestones/project-uid#milestone-0xmilestone%2F1"
      );
    });
  });

  describe("PAGES static routes", () => {
    it("HOME is /", () => {
      expect(PAGES.HOME).toBe("/");
    });

    it("DASHBOARD is /control-center", () => {
      expect(PAGES.DASHBOARD).toBe("/control-center");
    });

    it("COMMUNITIES is /communities", () => {
      expect(PAGES.COMMUNITIES).toBe("/communities");
    });
  });

  describe("PAGES.BLOG", () => {
    it("BLOG is /blog", () => {
      expect(PAGES.BLOG).toBe("/blog");
    });

    it("BLOG_POST builds a slug path", () => {
      const result = PAGES.BLOG_POST("my-first-post");
      expect(result).toBe("/blog/my-first-post");
    });

    it("BLOG_POST handles different slugs distinctly", () => {
      const path1 = PAGES.BLOG_POST("post-a");
      const path2 = PAGES.BLOG_POST("post-b");
      expect(path1).not.toBe(path2);
    });
  });

  describe("PAGES.KNOWLEDGE", () => {
    it("ROOT is /knowledge", () => {
      expect(PAGES.KNOWLEDGE.ROOT).toBe("/knowledge");
    });

    it("ARTICLE builds a slug path under the index route", () => {
      expect(PAGES.KNOWLEDGE.ARTICLE("grant-lifecycle")).toBe("/knowledge/grant-lifecycle");
      expect(PAGES.KNOWLEDGE.ARTICLE("onchain-reputation")).toBe("/knowledge/onchain-reputation");
    });

    it("ARTICLE resolves every article directory to its own route", () => {
      const dir = path.resolve(__dirname, "../../app/t/[tenant]/(chrome)/knowledge");
      const slugs = readdirSync(dir, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name);

      expect(slugs.length).toBeGreaterThan(0);
      for (const slug of slugs) {
        expect(PAGES.KNOWLEDGE.ARTICLE(slug)).toBe(`${PAGES.KNOWLEDGE.ROOT}/${slug}`);
      }
      expect(new Set(slugs.map(PAGES.KNOWLEDGE.ARTICLE)).size).toBe(slugs.length);
    });

    it("is the only source of knowledge routes in the article pages", () => {
      const dir = path.resolve(__dirname, "../../app/t/[tenant]/(chrome)/knowledge");
      const pages = readdirSync(dir, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => path.join(dir, entry.name, "page.tsx"))
        .concat(path.join(dir, "page.tsx"));

      // A quote immediately before the path catches a hardcoded route in any
      // string form — "/knowledge", '/knowledge' and `/knowledge`. Asserting on
      // the bare substring would not work: every article imports
      // `@/app/t/[tenant]/(chrome)/knowledge/articleDates`, so the path appears legitimately.
      const hardcodedRoute = /["'`]\/knowledge/;

      for (const page of pages) {
        expect(readFileSync(page, "utf8")).not.toMatch(hardcodedRoute);
      }
    });
  });
});
