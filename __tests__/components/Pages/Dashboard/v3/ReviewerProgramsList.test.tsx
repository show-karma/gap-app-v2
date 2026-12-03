import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ReviewerProgramsList } from "@/components/Pages/Dashboard/v3/ReviewerProgramsList";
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

describe("ReviewerProgramsList", () => {
  it("lists each reviewed program once, linking to its applications page", () => {
    render(
      <ReviewerProgramsList
        programs={[program(), program(), program({ programId: "977", name: "RetroPGF" })]}
      />
    );

    expect(screen.getAllByRole("link", { name: /Kernel 2027/ })).toHaveLength(1);
    expect(screen.getByRole("link", { name: /Kernel 2027/ })).toHaveAttribute(
      "href",
      "/community/filecoin/manage/funding-platform/1508/applications"
    );
    expect(screen.getByRole("link", { name: /RetroPGF/ })).toHaveAttribute(
      "href",
      "/community/filecoin/manage/funding-platform/977/applications"
    );
  });

  it("falls back to the community UID when the slug is missing", () => {
    render(<ReviewerProgramsList programs={[program({ communitySlug: undefined })]} />);
    expect(screen.getByRole("link", { name: /Kernel 2027/ })).toHaveAttribute(
      "href",
      "/community/0xfil/manage/funding-platform/1508/applications"
    );
  });

  it("collapses a long list behind a show-more control", () => {
    const many = Array.from({ length: 12 }, (_, i) =>
      program({ programId: String(i), name: `Program ${String(i).padStart(2, "0")}` })
    );
    render(<ReviewerProgramsList programs={many} />);

    expect(screen.getAllByRole("listitem")).toHaveLength(6);
    fireEvent.click(screen.getByRole("button", { name: "Show 7 more programs" }));
    expect(screen.getAllByRole("link")).toHaveLength(12);
    fireEvent.click(screen.getByRole("button", { name: "Show fewer" }));
    expect(screen.getAllByRole("link")).toHaveLength(5);
  });

  it("filters by program or community name and offers to clear a miss", async () => {
    const many = [
      ...Array.from({ length: 8 }, (_, i) => program({ programId: String(i), name: `Wave ${i}` })),
      program({
        programId: "op",
        name: "Retro Funding",
        communitySlug: "optimism",
        communityName: "Optimism",
      }),
    ];
    render(<ReviewerProgramsList programs={many} />);
    const search = screen.getByRole("searchbox", { name: "Search programs you review" });

    fireEvent.change(search, { target: { value: "optimism" } });
    expect(await screen.findAllByRole("link")).toHaveLength(1);
    expect(screen.getByRole("link", { name: /Retro Funding/ })).toBeInTheDocument();

    fireEvent.change(search, { target: { value: "nothing-here" } });
    fireEvent.click(await screen.findByRole("button", { name: "Clear search" }));
    expect(screen.getAllByRole("link")).toHaveLength(5);
  });

  it("hides search for short lists", () => {
    render(<ReviewerProgramsList programs={[program()]} />);
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
  });

  it("renders nothing when the user reviews no programs", () => {
    const { container } = render(<ReviewerProgramsList programs={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});
