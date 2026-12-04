import { render, screen } from "@testing-library/react";
import type { IFundingApplication } from "@/types/funding-platform";
import { ApplicationTableRow } from "../ApplicationTableRow";
import "@testing-library/jest-dom";

vi.mock("../ReviewerAssignmentDropdown", () => ({
  ReviewerAssignmentDropdown: ({
    reviewerType,
    needsReviewer,
  }: {
    reviewerType: string;
    needsReviewer?: boolean;
  }) => (
    <div
      data-testid={`reviewers-${reviewerType}`}
      data-needs-reviewer={String(Boolean(needsReviewer))}
    />
  ),
}));
vi.mock("../AIEvaluationModal", () => ({ AIEvaluationModal: () => null }));
vi.mock("@/components/KycStatusBadgeWithActions", () => ({
  KycStatusBadgeWithActions: () => null,
}));

const application = (overrides: Partial<IFundingApplication>) =>
  ({
    id: "1",
    programId: "779",
    referenceNumber: "APP-1",
    applicantEmail: "a@b.io",
    status: "pending",
    appReviewers: [],
    milestoneReviewers: [],
    ...overrides,
  }) as IFundingApplication;

const renderRow = (
  app: IFundingApplication,
  showAppReviewersColumn = true,
  showMilestoneReviewersColumn = true
) =>
  render(
    <table>
      <tbody>
        <ApplicationTableRow
          programId="779"
          application={app}
          showAIScoreColumn={false}
          showInternalAIScoreColumn={false}
          showAppReviewersColumn={showAppReviewersColumn}
          showMilestoneReviewersColumn={showMilestoneReviewersColumn}
          showStatusActions={false}
          programReviewers={[]}
          milestoneReviewers={[]}
          onAddProgramReviewer={vi.fn()}
          onAddMilestoneReviewer={vi.fn()}
        />
      </tbody>
    </table>
  );

describe("ApplicationTableRow missing app reviewer", () => {
  it("should_flag_the_dropdown_when_an_open_application_has_no_reviewer", () => {
    renderRow(application({ status: "under_review" }));

    expect(screen.getByTestId("reviewers-app")).toHaveAttribute("data-needs-reviewer", "true");
  });

  it.each(["draft", "approved", "rejected"])("should_leave_a_%s_application_alone", (status) => {
    renderRow(application({ status: status as IFundingApplication["status"] }));

    expect(screen.getByTestId("reviewers-app")).toHaveAttribute("data-needs-reviewer", "false");
  });

  it("should_leave_an_application_with_a_reviewer_alone", () => {
    renderRow(application({ appReviewers: ["0xabc"] }));

    expect(screen.getByTestId("reviewers-app")).toHaveAttribute("data-needs-reviewer", "false");
  });
});

describe("ApplicationTableRow missing milestone reviewer", () => {
  it("should_flag_the_milestone_dropdown_when_an_approved_application_has_none", () => {
    renderRow(application({ status: "approved" }));

    expect(screen.getByTestId("reviewers-milestone")).toHaveAttribute(
      "data-needs-reviewer",
      "true"
    );
  });

  it.each(["pending", "under_review", "rejected"])(
    "should_leave_the_milestone_dropdown_of_a_%s_application_alone",
    (status) => {
      renderRow(application({ status: status as IFundingApplication["status"] }));

      expect(screen.getByTestId("reviewers-milestone")).toHaveAttribute(
        "data-needs-reviewer",
        "false"
      );
    }
  );

  it("should_leave_an_approved_application_with_a_milestone_reviewer_alone", () => {
    renderRow(application({ status: "approved", milestoneReviewers: ["0xabc"] }));

    expect(screen.getByTestId("reviewers-milestone")).toHaveAttribute(
      "data-needs-reviewer",
      "false"
    );
  });
});
