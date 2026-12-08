import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { Mock } from "vitest";
import { OverviewMilestones } from "@/components/Manage/milestones/OverviewMilestones";
import { milestoneReportService } from "@/services/milestone-report.service";

vi.mock("@/services/milestone-report.service", () => ({
  milestoneReportService: { getReport: vi.fn() },
}));

vi.mock("@/components/Inbox/InboxProgramFilter", () => ({
  InboxProgramFilter: ({ onChange }: { onChange: (value: string | null) => void }) => (
    <button type="button" onClick={() => onChange("959")}>
      Pick program
    </button>
  ),
}));

const getReport = milestoneReportService.getReport as unknown as Mock;

const report = {
  data: [
    {
      grantUid: "0xgrant",
      grantTitle: "Storage tooling",
      projectUid: "0xproject",
      projectTitle: "Acme",
      projectSlug: "acme",
      programId: "959",
      totalMilestones: 4,
      pendingMilestones: 1,
      pastDueMilestones: 2,
      completedMilestones: 1,
    },
  ],
  pageInfo: { totalItems: 1, page: 1, pageLimit: 10 },
  uniqueProjectCount: 1,
  stats: {
    totalGrants: 107,
    totalProjectsWithMilestones: 54,
    totalMilestones: 320,
    totalCompletedMilestones: 200,
    totalPendingMilestones: 120,
    percentageProjectsWithMilestones: 50.4,
    percentageCompletedMilestones: 62.5,
    percentagePendingMilestones: 37.5,
  },
};

function renderOverview() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <OverviewMilestones communityId="filecoin" />
    </QueryClientProvider>
  );
}

describe("OverviewMilestones", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getReport.mockResolvedValue(report);
  });

  it("shows the community's milestone indicators and the grants table", async () => {
    renderOverview();

    const figures = await screen.findByLabelText("Milestone indicators");
    for (const [label, value] of [
      ["Total Grants", "107"],
      ["Projects with Milestones", "54"],
      ["% with Milestones", "50.4%"],
      ["Total Milestones", "320"],
      ["Completed", "200"],
      ["Pending", "120"],
      ["Completion Rate", "62.5%"],
      ["Pending Rate", "37.5%"],
    ]) {
      const term = within(figures).getByText(label);
      expect(term.nextElementSibling).toHaveTextContent(value);
    }

    const row = screen.getByRole("row", { name: /Storage tooling/ });
    expect(
      within(row)
        .getAllByRole("cell")
        .map((cell) => cell.textContent)
    ).toEqual(expect.arrayContaining(["4", "1", "2"]));
    expect(getReport).toHaveBeenCalledWith("filecoin", 1, 10, "pendingMilestones", "desc", []);
  });

  it("scopes the figures and table to the picked program", async () => {
    renderOverview();
    await screen.findByRole("row", { name: /Storage tooling/ });

    fireEvent.click(screen.getByRole("button", { name: "Pick program" }));

    await waitFor(() =>
      expect(getReport).toHaveBeenLastCalledWith("filecoin", 1, 10, "pendingMilestones", "desc", [
        "959",
      ])
    );
  });

  it("sorts the table by the clicked column", async () => {
    renderOverview();
    await screen.findByRole("row", { name: /Storage tooling/ });

    fireEvent.click(screen.getByRole("button", { name: "Sort by Past due" }));

    await waitFor(() =>
      expect(getReport).toHaveBeenLastCalledWith("filecoin", 1, 10, "pastDueMilestones", "desc", [])
    );
  });

  it("links the milestone tiles to the milestone queue, scoped to the picked program", async () => {
    renderOverview();
    const figures = await screen.findByLabelText("Milestone indicators");
    const link = (label: string) => within(figures).getByText(label).closest("a");

    expect(link("Total Milestones")).toHaveAttribute(
      "href",
      "/community/filecoin/manage/action-items?kind=milestone"
    );
    expect(link("Completed")).toHaveAttribute(
      "href",
      "/community/filecoin/manage/action-items?kind=milestone&stage=awaiting_review"
    );
    expect(link("Total Grants")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Pick program" }));

    await waitFor(() =>
      expect(link("Pending")).toHaveAttribute(
        "href",
        "/community/filecoin/manage/action-items?kind=milestone&programId=959"
      )
    );
  });
});
