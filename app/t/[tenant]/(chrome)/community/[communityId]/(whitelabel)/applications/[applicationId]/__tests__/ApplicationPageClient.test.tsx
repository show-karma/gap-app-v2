import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Application, ApplicationStatus, FundingProgram } from "@/types/whitelabel-entities";
import { ApplicationPageClient } from "../ApplicationPageClient";

const mockAccess = vi.fn();
const { replace, permission } = vi.hoisted(() => ({
  replace: vi.fn(),
  permission: { isReviewer: false, isLoading: false },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace, push: vi.fn(), prefetch: vi.fn() }),
}));

vi.mock("@/src/features/application-notes/hooks/use-application-note", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@/src/features/application-notes/hooks/use-application-note")
  >()),
  useCanAccessApplicationNotes: () => false,
}));
vi.mock("@/src/features/applications/hooks/use-application-access", () => ({
  useApplicationAccess: () => mockAccess(),
}));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: null, authenticated: true }) }));
vi.mock("@/src/core/rbac", () => ({ useIsFundingPlatformAdmin: () => false }));
vi.mock("@/src/core/rbac/context/permission-context", () => ({
  usePermissionContext: () => ({
    hasRoleOrHigher: () => false,
    isReviewer: permission.isReviewer,
    can: () => false,
    isLoading: permission.isLoading,
  }),
}));
vi.mock("@/src/features/applications/hooks/use-application", () => ({
  useApplication: () => ({ application: undefined }),
}));
vi.mock("@/hooks/useApplicationIntegrations", () => ({
  useApplicationIntegrations: () => ({ data: undefined }),
}));
vi.mock("@/services/fundingApplicationIntegrations.service", () => ({
  isIntegrationEnabled: () => false,
}));
vi.mock("@/src/components/navigation/Link", () => ({
  Link: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));
vi.mock("../components/use-url-tab-state", () => ({ useUrlTabState: () => ["details", vi.fn()] }));
vi.mock("../components/ApplicationHeader", () => ({
  ApplicationHeader: ({ showEditButton }: { showEditButton: boolean }) =>
    showEditButton ? <a href="/edit">Edit</a> : null,
}));
vi.mock("../components/ApplicationSidebar", () => ({ ApplicationSidebar: () => null }));
vi.mock("@/components/FundingPlatform/ApplicationView/ApplicationTab/ApplicationDataView", () => ({
  ApplicationDataView: () => null,
}));

const application = {
  referenceNumber: "APP-1",
  programId: "1508",
  status: "pending",
  applicationData: {},
  updatedAt: "2026-11-10T00:00:00.000Z",
} as unknown as Application;

const PAST_DEADLINE = "2020-01-01T00:00:00.000Z";
const FUTURE_DEADLINE = "2999-01-01T00:00:00.000Z";

function renderPage({
  status = "pending",
  endsAt,
}: {
  status?: ApplicationStatus;
  endsAt?: string;
} = {}) {
  const program = endsAt ? ({ metadata: { endsAt } } as unknown as FundingProgram) : null;
  return render(
    <ApplicationPageClient
      communityId="filecoin"
      application={{ ...application, status }}
      program={program}
    />
  );
}

describe("ApplicationPageClient edit access", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    permission.isReviewer = false;
    permission.isLoading = false;
  });

  it("lets an application team member edit", () => {
    mockAccess.mockReturnValue({ isApplicant: true });
    renderPage();
    expect(screen.getByRole("link", { name: "Edit" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Back to Control Center/ })).toBeInTheDocument();
  });

  it("hides edit from viewers without applicant access", () => {
    mockAccess.mockReturnValue({ isApplicant: false });
    renderPage();
    expect(screen.queryByRole("link", { name: "Edit" })).not.toBeInTheDocument();
  });

  describe("draft applications", () => {
    beforeEach(() => {
      mockAccess.mockReturnValue({ isApplicant: true });
    });

    it("lets the owner edit a draft before the deadline", () => {
      renderPage({ status: "draft", endsAt: FUTURE_DEADLINE });
      expect(screen.getByRole("link", { name: "Edit" })).toBeInTheDocument();
    });

    it("hides edit on a draft once the deadline has passed, like pending", () => {
      renderPage({ status: "draft", endsAt: PAST_DEADLINE });
      expect(screen.queryByRole("link", { name: "Edit" })).not.toBeInTheDocument();
    });

    it("still allows editing a revision request after the deadline", () => {
      renderPage({ status: "revision_requested", endsAt: PAST_DEADLINE });
      expect(screen.getByRole("link", { name: "Edit" })).toBeInTheDocument();
    });
  });
});

describe("ApplicationPageClient reviewer redirect", () => {
  const reviewHref = "/community/filecoin/manage/funding-platform/1508/applications/APP-1";

  beforeEach(() => {
    vi.clearAllMocks();
    permission.isReviewer = true;
    permission.isLoading = false;
  });

  it("sends a reviewer to the manage page", () => {
    mockAccess.mockReturnValue({ isApplicant: false, isLoading: false });
    renderPage();
    expect(replace).toHaveBeenCalledWith(reviewHref);
    expect(screen.queryByRole("link", { name: /Back to/ })).not.toBeInTheDocument();
  });

  it("keeps the applicant on the public page even when they also review", () => {
    mockAccess.mockReturnValue({ isApplicant: true, isLoading: false });
    renderPage();
    expect(replace).not.toHaveBeenCalled();
  });

  it("waits while permissions or access are still resolving", () => {
    permission.isLoading = true;
    mockAccess.mockReturnValue({ isApplicant: false, isLoading: false });
    renderPage();
    expect(replace).not.toHaveBeenCalled();

    permission.isLoading = false;
    mockAccess.mockReturnValue({ isApplicant: false, isLoading: true });
    renderPage();
    expect(replace).not.toHaveBeenCalled();
  });

  it("does not redirect a viewer without reviewer access", () => {
    permission.isReviewer = false;
    mockAccess.mockReturnValue({ isApplicant: false, isLoading: false });
    renderPage();
    expect(replace).not.toHaveBeenCalled();
  });
});
