import { fireEvent, render, screen, within } from "@testing-library/react";
import { OverviewPrograms } from "@/components/Manage/OverviewPrograms";

type Programs = Parameters<typeof OverviewPrograms>[0]["programs"];

const program = (
  programId: string,
  title: string,
  isEnabled: boolean,
  metrics: Record<string, number>
) => ({ programId, metadata: { title }, applicationConfig: { isEnabled }, metrics });

const programs = [
  program("184", "Filecoin", true, {
    totalApplications: 15,
    pendingApplications: 5,
    underReviewApplications: 2,
    revisionRequestedApplications: 0,
    resubmittedApplications: 0,
    approvedApplications: 7,
    rejectedApplications: 1,
    draftApplications: 0,
  }),
  program("101125", "Kernel", true, {
    totalApplications: 23,
    pendingApplications: 1,
    underReviewApplications: 3,
    approvedApplications: 3,
    rejectedApplications: 0,
    draftApplications: 16,
  }),
  program("9", "Dormant", false, { totalApplications: 0, approvedApplications: 0 }),
] as unknown as Programs;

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
});
