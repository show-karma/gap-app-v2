import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { DashboardOverview } from "@/components/Manage/DashboardOverview";
import type { Community } from "@/types/v2/community";

vi.mock("next/navigation", () => ({ useParams: () => ({ communityId: "filecoin" }) }));
vi.mock("@/components/Manage/milestones/OverviewMilestones", () => ({
  OverviewMilestones: () => null,
}));

const applications = {
  total: 105,
  draft: 18,
  pending: 22,
  resubmitted: 0,
  underReview: 9,
  revisionRequested: 0,
  approved: 53,
  rejected: 3,
};
const milestones = {
  total: 0,
  notDue: 0,
  pastDue: 0,
  awaitingVerification: 0,
  verified: 0,
  delivered: 0,
};
const attention = { action: 0, waiting: 0, done: 0, overdue: 0, applications: 84, milestones: 0 };

const program = (programId: string, name: string, isEnabled: boolean, hasConfig: boolean) => ({
  programId,
  name,
  isEnabled,
  hasConfig,
  applications: {
    ...applications,
    total: 0,
    draft: 0,
    pending: 0,
    underReview: 0,
    approved: 0,
    rejected: 0,
  },
  milestones,
  attention,
});

vi.mock("@/services/community-overview.service", () => ({
  getCommunityOverviewStats: vi.fn(() =>
    Promise.resolve({
      community: { applications, milestones, attention: { ...attention, pendingReview: 22 } },
      programs: [
        program("184", "Filecoin", true, true),
        program("9", "Draft program", false, false),
        program("10", "Old program", false, true),
      ],
      unassignedMilestones: { total: 0 },
    })
  ),
}));

const community = { uid: "c1", details: { slug: "filecoin" } } as unknown as Community;

function renderOverview() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <DashboardOverview community={community} />
    </QueryClientProvider>
  );
}

async function tile(label: string) {
  const terms = await screen.findAllByText(label);
  const term = terms.find((node) => node.tagName === "DT");
  return { value: term?.nextElementSibling, link: term?.closest("a") ?? null };
}

describe("DashboardOverview cards", () => {
  it("counts Pending review from the queue and links it to that stage", async () => {
    renderOverview();
    const { value, link } = await tile("Pending review");

    expect(value).toHaveTextContent("22");
    expect(link).toHaveAttribute(
      "href",
      "/community/filecoin/manage/action-items?kind=application&stage=pending_review"
    );
  });

  it("links Approved and Active Programs to the Funding Platform views that show the same numbers", async () => {
    renderOverview();
    const approved = await tile("Approved");
    const active = await tile("Active Programs");

    expect(approved.value).toHaveTextContent("53");
    expect(approved.link).toHaveAttribute("href", "/community/filecoin/manage/funding-platform");
    expect(active.value).toHaveTextContent("1");
    expect(active.link).toHaveAttribute(
      "href",
      "/community/filecoin/manage/funding-platform?status=enabled"
    );
  });

  it("leaves Total Applications and Need configuration unlinked", async () => {
    renderOverview();
    const total = await tile("Total Applications");
    const unconfigured = await tile("Need configuration");

    expect(total.value).toHaveTextContent("105");
    expect(total.link).toBeNull();
    expect(unconfigured.value).toHaveTextContent("1");
    expect(unconfigured.link).toBeNull();
  });

  it("lists every program, including ones without a config", async () => {
    renderOverview();
    await tile("Total Applications");

    expect(screen.getByRole("row", { name: /Filecoin/ })).toBeInTheDocument();
    expect(screen.getByText(/Show 2 inactive programs/)).toBeInTheDocument();
  });
});
