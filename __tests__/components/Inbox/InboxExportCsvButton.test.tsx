import { fireEvent, render, screen } from "@testing-library/react";
import { InboxExportCsvButton } from "@/components/Inbox/InboxExportCsvButton";
import { downloadCommunityReport } from "@/utilities/downloadReports";

vi.mock("@/utilities/downloadReports", () => ({ downloadCommunityReport: vi.fn() }));

describe("InboxExportCsvButton", () => {
  beforeEach(() => vi.clearAllMocks());

  it("exports the picked program", () => {
    render(<InboxExportCsvButton communityId="filecoin" programId="959_42161" />);

    fireEvent.click(screen.getByRole("button", { name: "Export CSV" }));

    expect(downloadCommunityReport).toHaveBeenCalledWith({
      communityId: "filecoin",
      selectedProgramIds: ["959"],
      pageLimit: 5000,
    });
  });

  it("exports the whole community for an admin with no program picked", () => {
    render(<InboxExportCsvButton communityId="filecoin" programId={null} />);

    fireEvent.click(screen.getByRole("button", { name: "Export CSV" }));

    expect(downloadCommunityReport).toHaveBeenCalledWith({
      communityId: "filecoin",
      selectedProgramIds: [],
      pageLimit: 5000,
    });
  });

  it("exports only a reviewer's programs when no program is picked", () => {
    render(
      <InboxExportCsvButton
        communityId="filecoin"
        programId={null}
        reviewerProgramIds={["101124", "101125"]}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Export CSV" }));

    expect(downloadCommunityReport).toHaveBeenCalledWith({
      communityId: "filecoin",
      selectedProgramIds: ["101124", "101125"],
      pageLimit: 5000,
    });
  });

  it("is disabled for a reviewer with no programs", () => {
    render(
      <InboxExportCsvButton communityId="filecoin" programId={null} reviewerProgramIds={[]} />
    );

    expect(screen.getByRole("button", { name: "Export CSV" })).toBeDisabled();
  });
});
