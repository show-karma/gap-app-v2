import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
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

vi.mock("@/services/reviewerInboxService", () => ({
  getReviewerInbox: vi.fn(() =>
    Promise.resolve({ items: [], pagination: { total: 22 }, stats: { pendingReview: 22 } })
  ),
}));

vi.mock("@/hooks/useFundingPlatform", () => ({
  useFundingPrograms: () => ({ programs, isLoading: false, error: null, refetch: vi.fn() }),
}));

const community = { uid: "c1", details: { slug: "filecoin" } } as unknown as Community;

function tileLink(label: string) {
  const term = screen.getAllByText(label).find((node) => node.tagName === "DT");
  return term ? term.closest("a") : null;
}

function renderOverview() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <DashboardOverview community={community} />
    </QueryClientProvider>
  );
}

describe("DashboardOverview cards", () => {
  it("counts Pending review from the queue and links it to that stage", async () => {
    renderOverview();
    const term = () => screen.getAllByText("Pending review").find((node) => node.tagName === "DT");

    await waitFor(() => expect(term()?.nextElementSibling).toHaveTextContent("22"));
    expect(tileLink("Pending review")).toHaveAttribute(
      "href",
      "/community/filecoin/manage/action-items?kind=application&stage=pending_review"
    );
  });

  it("links the totals to the pages that show the same numbers", () => {
    renderOverview();

    expect(tileLink("Total Applications")).toHaveAttribute(
      "href",
      "/community/filecoin/manage/funding-platform"
    );
    expect(tileLink("Approved")).toHaveAttribute(
      "href",
      "/community/filecoin/manage/funding-platform"
    );
    expect(tileLink("Active Programs")).toHaveAttribute(
      "href",
      "/community/filecoin/manage/funding-platform?status=enabled"
    );
    expect(tileLink("Need configuration")).toBeNull();
  });
});
