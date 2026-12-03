import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ReviewerProgramsFullView } from "@/components/Pages/Dashboard/v3/ReviewerProgramsFullView";
import { toReviewerProgramLinks } from "@/components/Pages/Dashboard/v3/reviewerProgramLinks";
import { buildReviewerProgramsSummary } from "@/components/Pages/Dashboard/v3/summaries";
import type { FundingProgram } from "@/services/fundingPlatformService";

vi.mock("@/src/components/navigation/Link", () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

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
  it("counts every program and previews the first three as linked rows", () => {
    const links = toReviewerProgramLinks(
      Array.from({ length: 5 }, (_, i) => program({ programId: String(i), name: `Wave ${i}` }))
    );

    const summary = buildReviewerProgramsSummary(links);

    expect(summary.big).toBe(5);
    expect(summary.rows.map((r) => r.label)).toEqual(["Wave 0", "Wave 1", "Wave 2"]);
    expect(summary.rows[0].href).toBe("/community/filecoin/manage/funding-platform/0/applications");
  });
});

describe("ReviewerProgramsFullView", () => {
  it("lists every program without collapsing", () => {
    const links = toReviewerProgramLinks(
      Array.from({ length: 12 }, (_, i) => program({ programId: String(i), name: `Wave ${i}` }))
    );
    render(<ReviewerProgramsFullView links={links} />);
    expect(screen.getAllByRole("link")).toHaveLength(12);
  });

  it("filters by program or community name and offers to clear a miss", async () => {
    const links = toReviewerProgramLinks([
      ...Array.from({ length: 8 }, (_, i) => program({ programId: String(i), name: `Wave ${i}` })),
      program({
        programId: "op",
        name: "Retro Funding",
        communitySlug: "optimism",
        communityName: "Optimism",
      }),
    ]);
    render(<ReviewerProgramsFullView links={links} />);
    const search = screen.getByRole("searchbox", { name: "Search programs you review" });

    fireEvent.change(search, { target: { value: "optimism" } });
    expect(await screen.findAllByRole("link")).toHaveLength(1);

    fireEvent.change(search, { target: { value: "nothing-here" } });
    fireEvent.click(await screen.findByRole("button", { name: "Clear search" }));
    expect(screen.getAllByRole("link")).toHaveLength(9);
  });

  it("hides search for short lists", () => {
    render(<ReviewerProgramsFullView links={toReviewerProgramLinks([program()])} />);
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
  });

  it("shows an empty state when there are no programs", () => {
    render(<ReviewerProgramsFullView links={[]} />);
    expect(screen.getByText("No programs to review yet")).toBeInTheDocument();
  });
});
