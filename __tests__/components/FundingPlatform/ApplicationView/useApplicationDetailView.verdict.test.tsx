import { act, waitFor } from "@testing-library/react";
import { renderHookWithProviders } from "@/__tests__/utils/render";

const mockToastError = vi.fn();
const mockToastSuccess = vi.fn();
let mockIsAdmin = false;
let mockIsReviewer = true;
const mockUpdateStatusAsync = vi.fn();
const mockRefetchApplication = vi.fn();

let mockApplication: { id: string; referenceNumber: string; status: string } | undefined;
let mockIsUpdatingStatus = false;
let mockDeniedPermissions: string[] = [];

vi.mock("react-hot-toast", () => ({
  __esModule: true,
  default: {
    error: (...args: unknown[]) => mockToastError(...args),
    success: (...args: unknown[]) => mockToastSuccess(...args),
  },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => ({ get: () => null }),
}));

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ address: "0xreviewer" }),
}));

vi.mock("@/hooks/useBackNavigation", () => ({
  useBackNavigation: () => vi.fn(),
}));

vi.mock("@/hooks/useFundingPlatform", () => ({
  useApplication: () => ({
    application: mockApplication,
    isLoading: false,
    refetch: mockRefetchApplication,
  }),
  useApplicationComments: () => ({
    comments: [],
    isLoading: false,
    createCommentAsync: vi.fn(),
    editCommentAsync: vi.fn(),
    deleteCommentAsync: vi.fn(),
    refetch: vi.fn(),
  }),
  useApplicationStatus: () => ({
    updateStatusAsync: mockUpdateStatusAsync,
    isUpdating: mockIsUpdatingStatus,
  }),
  useApplicationVersions: () => ({ versions: [], refetch: vi.fn() }),
  useDeleteApplication: () => ({ deleteApplicationAsync: vi.fn(), isDeleting: false }),
  useProgramConfig: () => ({ data: undefined, config: undefined }),
}));

vi.mock("@/hooks/useKycStatus", () => ({
  useKycStatus: () => ({ status: undefined }),
  useKycConfig: () => ({ isEnabled: false }),
}));

vi.mock("@/src/core/rbac", async () => {
  const actual = await vi.importActual<typeof import("@/src/core/rbac")>("@/src/core/rbac");
  return {
    ...actual,
    useIsFundingPlatformAdmin: () => mockIsAdmin,
    useIsFundingPlatformReviewer: () => mockIsReviewer,
  };
});

vi.mock("@/src/core/rbac/context/permission-context", () => ({
  usePermissionContext: () => ({
    isLoading: false,
    can: (permission: string) => !mockDeniedPermissions.includes(permission),
    roles: { primaryRole: "PROGRAM_REVIEWER", roles: ["PROGRAM_REVIEWER"] },
  }),
}));

vi.mock("@/src/features/applications/hooks/use-milestones-admin-refetch", () => ({
  useMilestonesAdminRefetch: () => undefined,
}));

vi.mock("@/store/applicationVersions", () => ({
  useApplicationVersionsStore: () => ({ selectVersion: vi.fn() }),
}));

import { useApplicationDetailView } from "@/components/FundingPlatform/ApplicationView/useApplicationDetailView";
import { Permission } from "@/src/core/rbac";

const renderDetailView = () =>
  renderHookWithProviders(() =>
    useApplicationDetailView({
      applicationId: "APP-001",
      programId: "prog-1",
      combinedProgramId: "prog-1_42161",
      communityId: "octant",
    })
  );

beforeEach(() => {
  vi.clearAllMocks();
  mockIsAdmin = false;
  mockIsReviewer = true;
  mockIsUpdatingStatus = false;
  mockDeniedPermissions = [];
  mockApplication = { id: "app-1", referenceNumber: "APP-001", status: "under_review" };
  mockRefetchApplication.mockResolvedValue({ data: mockApplication });
});

describe("useApplicationDetailView reviewer verdict", () => {
  it("should_offer_a_verdict_when_a_reviewer_views_an_application_under_review", () => {
    const { result } = renderDetailView();

    expect(result.current.canGiveVerdict).toBe(true);
  });

  it("should_offer_a_verdict_when_an_admin_views_an_application_under_review", () => {
    mockIsAdmin = true;
    mockIsReviewer = false;

    const { result } = renderDetailView();

    expect(result.current.canGiveVerdict).toBe(true);
  });

  it("should_not_offer_a_verdict_when_the_viewer_is_neither_reviewer_nor_admin", () => {
    mockIsReviewer = false;

    const { result } = renderDetailView();

    expect(result.current.canGiveVerdict).toBe(false);
    expect(result.current.showVerdictReadOnly).toBe(false);
  });

  describe.each([
    ["reviewer", false],
    ["admin", true],
  ])("as a %s", (_role, isAdmin) => {
    it.each([
      "draft",
      "pending",
      "resubmitted",
      "revision_requested",
      "approved",
      "rejected",
      "withdrawn",
    ])("should_only_show_an_existing_verdict_when_the_application_is_%s", (status) => {
      mockIsAdmin = isAdmin;
      mockIsReviewer = !isAdmin;
      mockApplication = { id: "app-1", referenceNumber: "APP-001", status };

      const { result } = renderDetailView();

      expect(result.current.canGiveVerdict).toBe(false);
      expect(result.current.showVerdictReadOnly).toBe(true);
    });
  });

  it("should_close_an_open_status_form_when_the_verdict_form_opens", async () => {
    const { result } = renderDetailView();
    await act(async () => {
      await result.current.handleStatusChangeClick("revision_requested");
    });

    act(() => result.current.openVerdict());

    expect(result.current.selectedStatus).toBeNull();
    expect(result.current.isVerdictOpen).toBe(true);
  });

  it("should_close_the_verdict_form_when_a_status_action_is_clicked", async () => {
    const { result } = renderDetailView();
    act(() => result.current.openVerdict());

    await act(async () => {
      await result.current.handleStatusChangeClick("revision_requested");
    });

    expect(result.current.isVerdictOpen).toBe(false);
  });

  it("should_switch_to_reviewer_discussion_and_confirm_when_a_verdict_is_posted", () => {
    const { result } = renderDetailView();
    act(() => result.current.openVerdict());

    act(() => result.current.handleVerdictPosted());

    expect(result.current.isVerdictOpen).toBe(false);
    expect(result.current.activeTabId).toBe("reviewer-discussion");
    expect(mockToastSuccess).toHaveBeenCalledWith("Verdict posted to Reviewer Discussion");
  });
});

describe("useApplicationDetailView status actions", () => {
  it("should_show_status_actions_when_the_application_is_rejected_and_the_viewer_can_reject", () => {
    mockApplication = { id: "app-1", referenceNumber: "APP-001", status: "rejected" };

    const { result } = renderDetailView();

    expect(result.current.showStatusActions).toBe(true);
  });

  it("should_hide_status_actions_when_the_application_is_rejected_and_the_viewer_cannot_reject", () => {
    mockDeniedPermissions = [Permission.APPLICATION_REJECT];
    mockApplication = { id: "app-1", referenceNumber: "APP-001", status: "rejected" };

    const { result } = renderDetailView();

    expect(result.current.showStatusActions).toBe(false);
  });

  it("should_hide_status_actions_when_the_application_is_approved", () => {
    mockApplication = { id: "app-1", referenceNumber: "APP-001", status: "approved" };

    const { result } = renderDetailView();

    expect(result.current.showStatusActions).toBe(false);
  });
});
