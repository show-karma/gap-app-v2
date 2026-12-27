import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import ApplicationHeader from "@/components/FundingPlatform/ApplicationView/ApplicationHeader";
import { useUserProfiles } from "@/store/userProfiles";
import type { IFundingApplication } from "@/types/funding-platform";

// Fresh QueryClient per render — no afterEach cleanup required
const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
};

const renderWithProviders = (ui: React.ReactElement) => {
  return render(ui, { wrapper: createWrapper() });
};

const OWNER = "0x8353e73573194d9275d82f775d248d30235e403a";
const getPublicUserProfiles = vi.hoisted(() => vi.fn());
vi.mock("@/services/community-admins.service", () => ({
  communityAdminsService: { getPublicUserProfiles },
}));

// Mock the formatDate utility
vi.mock("@/utilities/formatDate", () => ({
  formatDate: (date: Date | string) => {
    const d = new Date(date);
    return d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  },
}));

// Mock the getProjectTitle helper
vi.mock("@/components/FundingPlatform/helper/getProjectTitle", () => ({
  getProjectTitle: (application: any) =>
    application.applicationData?.projectName || "Untitled Project",
}));

// Mock Heroicons
vi.mock("@heroicons/react/24/outline", () => ({
  CheckCircleIcon: (props: any) => <svg data-testid="check-icon" {...props} />,
  ClockIcon: (props: any) => <svg data-testid="clock-icon" {...props} />,
  ExclamationTriangleIcon: (props: any) => <svg data-testid="warning-icon" {...props} />,
  XMarkIcon: (props: any) => <svg data-testid="x-icon" {...props} />,
  EllipsisHorizontalIcon: (props: any) => <svg data-testid="ellipsis-icon" {...props} />,
}));

const createMockApplication = (
  overrides: Partial<IFundingApplication> = {}
): IFundingApplication => ({
  id: "test-id-123",
  programId: "program-123",
  chainID: 42161,
  applicantEmail: "test@example.com",
  applicationData: {
    projectName: "Test Project",
    description: "A test project description",
  },
  status: "pending",
  statusHistory: [],
  referenceNumber: "APP-TEST-12345",
  submissionIP: "127.0.0.1",
  createdAt: "2024-01-15T10:00:00Z",
  updatedAt: "2024-01-16T14:30:00Z",
  ...overrides,
});

describe("ApplicationHeader", () => {
  beforeEach(() => {
    getPublicUserProfiles.mockReset();
    useUserProfiles.setState({ profiles: {} });
  });

  describe("Rendering", () => {
    it("should render project title", () => {
      const application = createMockApplication();
      renderWithProviders(<ApplicationHeader application={application} />);

      expect(screen.getByText("Test Project")).toBeInTheDocument();
    });

    it("should render reference number", () => {
      const application = createMockApplication();
      renderWithProviders(<ApplicationHeader application={application} />);

      expect(screen.getByText("APP-TEST-12345")).toBeInTheDocument();
    });

    it("shows the form email when the application has no submitting account", () => {
      const application = createMockApplication();
      renderWithProviders(<ApplicationHeader application={application} />);

      expect(screen.getByText("test@example.com")).toBeInTheDocument();
    });

    it("shows the email of the account that submitted, not the form email", async () => {
      getPublicUserProfiles.mockResolvedValue(
        new Map([[OWNER, { publicAddress: OWNER, name: "Erin", email: "erin@example.com" }]])
      );
      const application = createMockApplication({
        ownerAddress: OWNER,
        applicantEmail: "eva@example.com",
      });
      renderWithProviders(<ApplicationHeader application={application} />);

      expect(await screen.findByText("erin@example.com")).toBeInTheDocument();
      expect(screen.queryByText("eva@example.com")).not.toBeInTheDocument();
    });

    it("falls back to the form email when the submitting account has no email", async () => {
      getPublicUserProfiles.mockResolvedValue(
        new Map([[OWNER, { publicAddress: OWNER, name: "Eva" }]])
      );
      const application = createMockApplication({
        ownerAddress: OWNER,
        applicantEmail: "eva@example.com",
      });
      renderWithProviders(<ApplicationHeader application={application} />);

      expect(await screen.findByText("eva@example.com")).toBeInTheDocument();
    });

    it("should render submitted date", () => {
      const application = createMockApplication();
      renderWithProviders(<ApplicationHeader application={application} />);

      expect(screen.getByText("Submitted")).toBeInTheDocument();
    });

    it("should render last updated date", () => {
      const application = createMockApplication();
      renderWithProviders(<ApplicationHeader application={application} />);

      expect(screen.getByText("Last updated")).toBeInTheDocument();
    });
  });

  describe("Status Badge", () => {
    it("should display pending status", () => {
      const application = createMockApplication({ status: "pending" });
      renderWithProviders(<ApplicationHeader application={application} />);

      expect(screen.getByText("Pending")).toBeInTheDocument();
      expect(screen.getByTestId("clock-icon")).toBeInTheDocument();
    });

    it("should display under_review status formatted correctly", () => {
      const application = createMockApplication({ status: "under_review" });
      renderWithProviders(<ApplicationHeader application={application} />);

      expect(screen.getByText("Under Review")).toBeInTheDocument();
    });

    it("should display revision_requested status formatted correctly", () => {
      const application = createMockApplication({ status: "revision_requested" });
      renderWithProviders(<ApplicationHeader application={application} />);

      expect(screen.getByText("Revision Requested")).toBeInTheDocument();
      expect(screen.getByTestId("warning-icon")).toBeInTheDocument();
    });

    it("should display approved status", () => {
      const application = createMockApplication({ status: "approved" });
      renderWithProviders(<ApplicationHeader application={application} />);

      expect(screen.getByText("Approved")).toBeInTheDocument();
      expect(screen.getByTestId("check-icon")).toBeInTheDocument();
    });

    it("should display rejected status", () => {
      const application = createMockApplication({ status: "rejected" });
      renderWithProviders(<ApplicationHeader application={application} />);

      expect(screen.getByText("Declined")).toBeInTheDocument();
      expect(screen.getByTestId("x-icon")).toBeInTheDocument();
    });

    it("should display resubmitted status", () => {
      const application = createMockApplication({ status: "resubmitted" });
      renderWithProviders(<ApplicationHeader application={application} />);

      expect(screen.getByText("Resubmitted")).toBeInTheDocument();
    });
  });

  describe("Status Colors", () => {
    it("should apply blue color for pending status", () => {
      const application = createMockApplication({ status: "pending" });
      const { container } = renderWithProviders(<ApplicationHeader application={application} />);

      const statusBadge = container.querySelector('[class*="bg-blue-100"]');
      expect(statusBadge).toBeInTheDocument();
    });

    it("should apply purple color for under_review status", () => {
      const application = createMockApplication({ status: "under_review" });
      const { container } = renderWithProviders(<ApplicationHeader application={application} />);

      const statusBadge = container.querySelector('[class*="bg-purple-100"]');
      expect(statusBadge).toBeInTheDocument();
    });

    it("should apply yellow color for revision_requested status", () => {
      const application = createMockApplication({ status: "revision_requested" });
      const { container } = renderWithProviders(<ApplicationHeader application={application} />);

      const statusBadge = container.querySelector('[class*="bg-yellow-100"]');
      expect(statusBadge).toBeInTheDocument();
    });

    it("should apply green color for approved status", () => {
      const application = createMockApplication({ status: "approved" });
      const { container } = renderWithProviders(<ApplicationHeader application={application} />);

      const statusBadge = container.querySelector('[class*="bg-green-100"]');
      expect(statusBadge).toBeInTheDocument();
    });

    it("should apply red color for rejected status", () => {
      const application = createMockApplication({ status: "rejected" });
      const { container } = renderWithProviders(<ApplicationHeader application={application} />);

      const statusBadge = container.querySelector('[class*="bg-red-100"]');
      expect(statusBadge).toBeInTheDocument();
    });
  });

  describe("Edge Cases", () => {
    it("should handle missing project name gracefully", () => {
      const application = createMockApplication({
        applicationData: {},
      });
      renderWithProviders(<ApplicationHeader application={application} />);

      expect(screen.getByText("Untitled Project")).toBeInTheDocument();
    });

    it("should handle unknown status gracefully", () => {
      const application = createMockApplication({
        status: "unknown_status" as any,
      });
      renderWithProviders(<ApplicationHeader application={application} />);

      expect(screen.getByText("Unknown Status")).toBeInTheDocument();
    });
  });

  describe("Dark Mode Support", () => {
    it("should have dark mode classes", () => {
      const application = createMockApplication();
      const { container } = renderWithProviders(<ApplicationHeader application={application} />);

      const htmlContent = container.innerHTML;
      expect(htmlContent).toContain("dark:bg-zinc-800");
      expect(htmlContent).toContain("dark:text-white");
    });
  });

  describe("Actions", () => {
    it("should render status actions when provided", () => {
      const application = createMockApplication();
      renderWithProviders(
        <ApplicationHeader application={application} statusActions={<button>Test Action</button>} />
      );

      expect(screen.getByRole("button", { name: /test action/i })).toBeInTheDocument();
    });

    it("should render more actions when provided", () => {
      const application = createMockApplication();
      renderWithProviders(
        <ApplicationHeader application={application} moreActions={<button>More</button>} />
      );

      expect(screen.getByRole("button", { name: /more/i })).toBeInTheDocument();
    });

    it("renders status actions next to the more-actions menu", () => {
      const application = createMockApplication();
      renderWithProviders(
        <ApplicationHeader
          application={application}
          statusActions={<button type="button">Start Review</button>}
          moreActions={<button type="button">More</button>}
        />
      );

      const startReview = screen.getByRole("button", { name: "Start Review" });
      const more = screen.getByRole("button", { name: "More" });
      expect(startReview.parentElement).toBe(more.parentElement?.parentElement);
    });
  });
});
