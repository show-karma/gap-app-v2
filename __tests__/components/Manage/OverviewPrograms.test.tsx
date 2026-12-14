import { fireEvent, render, screen, within } from "@testing-library/react";
import { OverviewPrograms } from "@/components/Manage/OverviewPrograms";

import type { OverviewApplicationCounts } from "@/services/community-overview.service";

type Programs = Parameters<typeof OverviewPrograms>[0]["programs"];

const NO_APPS: OverviewApplicationCounts = {
  total: 0,
  draft: 0,
  pending: 0,
  resubmitted: 0,
  underReview: 0,
  revisionRequested: 0,
  approved: 0,
  rejected: 0,
};

const program = (
  programId: string,
  name: string,
  isEnabled: boolean,
  applications: Partial<OverviewApplicationCounts>
) => ({
  programId,
  name,
  isEnabled,
  hasConfig: isEnabled,
  applications: { ...NO_APPS, ...applications },
  milestones: {
    total: 0,
    notDue: 0,
    pastDue: 0,
    awaitingVerification: 0,
    verified: 0,
    delivered: 0,
  },
  attention: { action: 0, waiting: 0, done: 0, overdue: 0, applications: 0, milestones: 0 },
});

const programs: Programs = [
  program("184", "Filecoin", true, {
    total: 15,
    pending: 5,
    underReview: 2,
    approved: 7,
    rejected: 1,
  }),
  program("101125", "Kernel", true, {
    total: 23,
    pending: 1,
    underReview: 3,
    approved: 3,
    draft: 16,
  }),
  program("9", "Dormant", false, {}),
];

function partsOf(row: HTMLElement) {
  return within(row)
    .getAllByTestId("application-count")
    .map((cell) => Number(cell.textContent?.replace("–", "")));
}

function headers() {
  return screen.getAllByRole("columnheader").map((header) => header.textContent);
}

describe("OverviewPrograms", () => {
  it("shows one column per status whose cells add up to each program's total", () => {
    render(<OverviewPrograms programs={programs} slug="filecoin" />);

    expect(headers()).toEqual([
      "Program",
      "Status",
      "Total",
      "Pending",
      "Under review",
      "Approved",
      "Declined",
      "Drafts",
      "Open",
    ]);

    const filecoin = screen.getByRole("row", { name: /Filecoin/ });
    expect(within(filecoin).getByTestId("application-total")).toHaveTextContent("15");
    expect(partsOf(filecoin)).toEqual([5, 2, 7, 1, 0]);
    expect(partsOf(filecoin).reduce((sum, n) => sum + n, 0)).toBe(15);

    const kernel = screen.getByRole("row", { name: /Kernel/ });
    expect(partsOf(kernel).reduce((sum, n) => sum + n, 0)).toBe(23);
  });

  it("keeps inactive programs with no applications behind a toggle", () => {
    render(<OverviewPrograms programs={programs} slug="filecoin" />);

    expect(screen.queryByRole("row", { name: /Dormant/ })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Show 1 inactive program/ }));

    expect(screen.getByRole("row", { name: /Dormant/ })).toBeInTheDocument();
  });

  it("adds a Withdrawn column when a total holds applications no status lists", () => {
    render(
      <OverviewPrograms
        programs={[program("7", "Withdrawals", true, { total: 4, pending: 1, approved: 1 })]}
        slug="filecoin"
      />
    );

    expect(headers()).toContain("Withdrawn");
    const row = screen.getByRole("row", { name: /Withdrawals/ });
    expect(partsOf(row).reduce((sum, n) => sum + n, 0)).toBe(4);
  });
});
