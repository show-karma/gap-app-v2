import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { Mock } from "vitest";
import { OverviewMilestones } from "@/components/Manage/milestones/OverviewMilestones";
import { getCommunityOverviewStats } from "@/services/community-overview.service";
import { milestoneReportService } from "@/services/milestone-report.service";
import { downloadCommunityReport } from "@/utilities/downloadReports";

vi.mock("@/services/milestone-report.service", () => ({
  milestoneReportService: { getReport: vi.fn() },
}));

vi.mock("@/utilities/downloadReports", () => ({ downloadCommunityReport: vi.fn() }));

vi.mock("@/services/community-overview.service", () => ({ getCommunityOverviewStats: vi.fn() }));

vi.mock("@/components/Inbox/InboxProgramFilter", () => ({
  InboxProgramFilter: ({ onChange }: { onChange: (value: string | null) => void }) => (
    <button type="button" onClick={() => onChange("959")}>
      Pick program
    </button>
  ),
}));

const getReport = milestoneReportService.getReport as unknown as Mock;
const getOverview = getCommunityOverviewStats as unknown as Mock;

const scope = (milestones: Record<string, number>, attention: Record<string, number>) => ({
  applications: {},
  milestones,
  attention: {
    action: 0,
    waiting: 0,
    done: 0,
    overdue: 0,
    applications: 0,
    milestones: 0,
    ...attention,
  },
});

const overviewFor = (_community: string, programIds: string[]) =>
  Promise.resolve({
    community: programIds.length
      ? scope(
          {
            total: 21,
            notDue: 0,
            pastDue: 5,
            awaitingVerification: 12,
            verified: 4,
            delivered: 16,
          },
          { awaitingReview: 12, pastDue: 5 }
        )
      : scope(
          {
            total: 124,
            notDue: 30,
            pastDue: 30,
            awaitingVerification: 54,
            verified: 10,
            delivered: 64,
          },
          { awaitingReview: 54, pastDue: 30 }
        ),
    programs: [],
    unassignedMilestones: { total: 0 },
  });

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
    getOverview.mockImplementation(overviewFor);
  });

  it("shows the community's milestone indicators and the grants table", async () => {
    renderOverview();

    const figures = await screen.findByLabelText("Milestone indicators");
    for (const [label, value] of [
      ["Milestone awaiting review", "54"],
      ["Milestone overdue", "30"],
      ["Total Milestones", "124"],
      ["Delivered", "64"],
      ["Verified", "10"],
      ["Not yet due", "30"],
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

  it("links only the queue tiles, with the queue's counts for the picked program", async () => {
    renderOverview();
    const figures = await screen.findByLabelText("Milestone indicators");
    const term = (label: string) => within(figures).getByText(label);

    expect(term("Milestone awaiting review").closest("a")).toHaveAttribute(
      "href",
      "/community/filecoin/manage/action-items?kind=milestone&stage=awaiting_review"
    );
    for (const label of ["Total Milestones", "Delivered", "Verified", "Not yet due"]) {
      expect(term(label).closest("a")).toBeNull();
    }

    fireEvent.click(screen.getByRole("button", { name: "Pick program" }));

    await waitFor(() =>
      expect(term("Milestone awaiting review").nextElementSibling).toHaveTextContent("12")
    );
    expect(term("Milestone overdue").nextElementSibling).toHaveTextContent("5");
    expect(term("Milestone overdue").closest("a")).toHaveAttribute(
      "href",
      "/community/filecoin/manage/action-items?kind=milestone&stage=past_due&programId=959"
    );
    expect(getOverview).toHaveBeenLastCalledWith("filecoin", ["959"]);
  });

  it("offers a retry when the figures fail to load", async () => {
    getOverview.mockRejectedValue(new Error("boom"));
    renderOverview();

    expect(await screen.findByText("Failed to load milestone figures.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("exports the CSV for the whole community, then for the picked program", async () => {
    renderOverview();
    await screen.findByLabelText("Milestone indicators");

    fireEvent.click(screen.getByRole("button", { name: "Export CSV" }));
    expect(downloadCommunityReport).toHaveBeenLastCalledWith({
      communityId: "filecoin",
      selectedProgramIds: [],
      pageLimit: 5000,
    });

    fireEvent.click(screen.getByRole("button", { name: "Pick program" }));
    fireEvent.click(screen.getByRole("button", { name: "Export CSV" }));
    expect(downloadCommunityReport).toHaveBeenLastCalledWith({
      communityId: "filecoin",
      selectedProgramIds: ["959"],
      pageLimit: 5000,
    });
  });
});
