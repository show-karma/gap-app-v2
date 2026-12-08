import { render, screen } from "@testing-library/react";
import { DashboardOverview } from "@/components/Manage/DashboardOverview";
import type { Community } from "@/types/v2/community";

vi.mock("next/navigation", () => ({ useParams: () => ({ communityId: "filecoin" }) }));
vi.mock("@/components/Manage/milestones/OverviewMilestones", () => ({
  OverviewMilestones: () => null,
}));

const programs = [
  {
    programId: "184",
    metadata: { title: "Filecoin" },
    applicationConfig: { isEnabled: true, formSchema: { fields: [{ id: "a" }] } },
    metrics: { totalApplications: 15, pendingApplications: 5, approvedApplications: 7 },
  },
  {
    programId: "9",
    metadata: { title: "Draft program" },
    applicationConfig: {},
    metrics: { totalApplications: 0, pendingApplications: 0, approvedApplications: 0 },
  },
];

vi.mock("@/hooks/useFundingPlatform", () => ({
  useFundingPrograms: () => ({ programs, isLoading: false, error: null, refetch: vi.fn() }),
}));

const community = { uid: "c1", details: { slug: "filecoin" } } as unknown as Community;

function tileLink(label: string) {
  const term = screen.getAllByText(label).find((node) => node.tagName === "DT");
  return term ? term.closest("a") : null;
}

describe("DashboardOverview card links", () => {
  it("opens each card's filtered view", () => {
    render(<DashboardOverview community={community} />);

    expect(tileLink("Pending Review")).toHaveAttribute(
      "href",
      "/community/filecoin/manage/action-items?kind=application&stage=pending_review"
    );
    expect(tileLink("Total Applications")).toHaveAttribute(
      "href",
      "/community/filecoin/manage/action-items?kind=application"
    );
    expect(tileLink("Approved")).toHaveAttribute(
      "href",
      "/community/filecoin/manage/action-items?kind=application"
    );
    expect(tileLink("Active Programs")).toHaveAttribute(
      "href",
      "/community/filecoin/manage/funding-platform?status=enabled"
    );
    expect(tileLink("Need configuration")).toHaveAttribute(
      "href",
      "/community/filecoin/manage/funding-platform"
    );
  });
});
