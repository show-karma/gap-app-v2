import { describe, expect, it } from "vitest";
import { toReviewerProgramLinks } from "@/components/Pages/Dashboard/v3/reviewerProgramLinks";
import { buildReviewerProgramsSummary } from "@/components/Pages/Dashboard/v3/summaries";
import type { FundingProgram } from "@/services/fundingPlatformService";

const program = (overrides: Partial<FundingProgram> = {}): FundingProgram =>
  ({
    programId: "1508",
    chainID: 10,
    name: "Kernel 2027",
    metadata: {} as FundingProgram["metadata"],
    applicationConfig: {} as FundingProgram["applicationConfig"],
    communitySlug: "filecoin",
    communityName: "Filecoin",
    communityUID: "0xfil",
    ...overrides,
  }) as FundingProgram;

describe("toReviewerProgramLinks", () => {
  it("dedupes programs and links each to its applications page", () => {
    const links = toReviewerProgramLinks([
      program(),
      program(),
      program({ programId: "977", name: "RetroPGF" }),
    ]);

    expect(links.map((l) => l.href)).toEqual([
      "/community/filecoin/manage/funding-platform/1508/applications",
      "/community/filecoin/manage/funding-platform/977/applications",
    ]);
  });

  it("falls back to the community UID when the slug is missing", () => {
    const [link] = toReviewerProgramLinks([program({ communitySlug: undefined })]);
    expect(link.href).toBe("/community/0xfil/manage/funding-platform/1508/applications");
  });
});

describe("buildReviewerProgramsSummary", () => {
  it("counts every program and returns each as a linked row", () => {
    const links = toReviewerProgramLinks(
      Array.from({ length: 5 }, (_, i) => program({ programId: String(i), name: `Wave ${i}` }))
    );

    const summary = buildReviewerProgramsSummary(links);

    expect(summary.big).toBe(5);
    expect(summary.rows.map((r) => r.label)).toEqual([
      "Wave 0",
      "Wave 1",
      "Wave 2",
      "Wave 3",
      "Wave 4",
    ]);
    expect(summary.rows[0].href).toBe("/community/filecoin/manage/funding-platform/0/applications");
  });
});
