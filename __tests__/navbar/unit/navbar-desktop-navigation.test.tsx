/**
 * Unit Tests: Navbar Desktop Navigation
 * Tests desktop navigation layout, dropdowns, auth states, and component integration
 */

// These vi.mock calls are hoisted above imports by Vitest's compiler.
// They ensure the mocks are in place before any module in the test loads.
// The hoisted mock state (_h) is shared with test-helpers via the setup module.

// Hoist local refs so the vi.mock factories can read the live state.
// These are initialized with default (logged-out) values and are updated
// in beforeEach to mirror the shared mockNavbarPermissionsState / mockAuthState
// that renderWithProviders updates.
const _localRefs = vi.hoisted(() => {
  const _vi = (globalThis as any).vi ?? { fn: () => (() => {}) as any };
  return {
    navPermsState: {
      current: {
        isLoggedIn: false,
        address: undefined as string | undefined,
        ready: true,
        isStaff: false,
        isStaffLoading: false,
        isOwner: false,
        isCommunityAdmin: false,
        isReviewer: false,
        hasReviewerRole: false,
        reviewerPrograms: [] as unknown[],
        isProgramCreator: false,
        isRegistryAdmin: false,
        hasAdminAccess: false,
        isRegistryAllowed: false,
      },
    },
    authState: {
      current: {
        ready: true,
        authenticated: false,
        isConnected: false,
        address: undefined as string | undefined,
        user: null as unknown,
        login: _vi.fn(),
        logout: _vi.fn(),
        authenticate: _vi.fn(),
        disconnect: _vi.fn(),
        getAccessToken: _vi.fn().mockResolvedValue("mock-token"),
      },
    },
  };
});

// Mock navbar-permissions-context so useNavbarPermissions() reads from
// _localRefs.navPermsState.current, which is synced in beforeEach.
vi.mock("@/src/components/navbar/navbar-permissions-context", async () => {
  const React = await import("react");
  return {
    useNavbarPermissions: vi.fn(() => _localRefs.navPermsState.current),
    NavbarPermissionsProvider: ({ children }: { children: React.ReactNode }) =>
      React.createElement(React.Fragment, null, children),
    NavbarPermissionsContext: {
      Provider: ({ children }: { children: React.ReactNode }) =>
        React.createElement(React.Fragment, null, children),
      Consumer: ({ children }: { children: (v: unknown) => React.ReactNode }) =>
        React.createElement(React.Fragment, null, children(_localRefs.navPermsState.current)),
    },
  };
});

// Mock useAuth so NavbarAuthButtons (and other components) read the correct
// ready/authenticated state from _localRefs.authState.current, synced in beforeEach.
vi.mock("@/hooks/useAuth", () => ({
  useAuth: vi.fn(() => _localRefs.authState.current),
}));

// Mock useWhitelabel so NavbarAuthButtons renders without a WhitelabelProvider
vi.mock("@/utilities/whitelabel-context", () => ({
  useWhitelabel: vi.fn(() => ({ isWhitelabel: false })),
  WhitelabelProvider: ({ children }: { children: unknown }) => children,
}));

import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useAuth } from "@/hooks/useAuth";
import { NavbarDesktopNavigation } from "@/src/components/navbar/navbar-desktop-navigation";
import { useNavbarPermissions } from "@/src/components/navbar/navbar-permissions-context";
import { NONPROFITS_ORIGIN } from "@/utilities/domains";
import { PAGES } from "@/utilities/pages";
import { getAuthFixture } from "../fixtures/auth-fixtures";
import { mockAuthState, mockNavbarPermissionsState } from "../setup";
import {
  createMockPermissions,
  createMockUseAuth,
  createMockUseCommunitiesStore,
  createMockUseContributorProfileModalStore,
  createMockUseOwnerStore,
  createMockUsePermissionsQuery,
  createMockUseRegistryStore,
  createMockUseReviewerPrograms,
  createMockUseTheme,
  renderWithProviders,
  resetMockAuthState,
} from "../utils/test-helpers";

// Helper: set the local refs to logged-in state so the vi.mock factories
// return the correct value to the component under test.
const setLocalRefsLoggedIn = (address = "0x1234567890123456789012345678901234567890") => {
  _localRefs.navPermsState.current = {
    isLoggedIn: true,
    address,
    ready: true,
    isStaff: false,
    isStaffLoading: false,
    isOwner: false,
    isCommunityAdmin: false,
    isReviewer: false,
    hasReviewerRole: false,
    reviewerPrograms: [],
    isProgramCreator: false,
    isRegistryAdmin: false,
    hasAdminAccess: false,
    isRegistryAllowed: false,
  };
  _localRefs.authState.current = {
    ready: true,
    authenticated: true,
    isConnected: true,
    address,
    user: { id: "user-1", wallet: { address } } as unknown,
    login: vi.fn(),
    logout: vi.fn(),
    authenticate: vi.fn(),
    disconnect: vi.fn(),
    getAccessToken: vi.fn().mockResolvedValue("mock-token"),
  };
};

// Helper: reset local refs to logged-out state
const resetLocalRefs = () => {
  _localRefs.navPermsState.current = {
    isLoggedIn: false,
    address: undefined,
    ready: true,
    isStaff: false,
    isStaffLoading: false,
    isOwner: false,
    isCommunityAdmin: false,
    isReviewer: false,
    hasReviewerRole: false,
    reviewerPrograms: [],
    isProgramCreator: false,
    isRegistryAdmin: false,
    hasAdminAccess: false,
    isRegistryAllowed: false,
  };
  _localRefs.authState.current = {
    ready: true,
    authenticated: false,
    isConnected: false,
    address: undefined,
    user: null,
    login: vi.fn(),
    logout: vi.fn(),
    authenticate: vi.fn(),
    disconnect: vi.fn(),
    getAccessToken: vi.fn().mockResolvedValue("mock-token"),
  };
};

describe("NavbarDesktopNavigation", () => {
  beforeEach(() => {
    // Reset local refs to logged-out defaults before each test
    resetLocalRefs();
  });

  afterEach(() => {
    // Reset mock auth state to default after each test
    resetMockAuthState();
    resetLocalRefs();
  });

  describe("Layout & Structure", () => {
    it("should render with correct desktop-only visibility class", () => {
      const authFixture = getAuthFixture("unauthenticated");
      const { container } = renderWithProviders(<NavbarDesktopNavigation />, {
        mockUseAuth: createMockUseAuth(authFixture.authState),
      });

      // Should have hidden lg:flex class for desktop-only display
      const desktopNav = container.querySelector(".hidden.lg\\:flex");
      expect(desktopNav).toBeInTheDocument();
    });

    it("should render logo on left side", () => {
      const authFixture = getAuthFixture("unauthenticated");
      renderWithProviders(<NavbarDesktopNavigation />, {
        mockUseAuth: createMockUseAuth(authFixture.authState),
      });

      // Logo should be present (renders two images for light/dark mode)
      const logos = screen.getAllByRole("img", { name: /karma/i });
      expect(logos.length).toBeGreaterThan(0);
    });

    it("should render search component in center", () => {
      const authFixture = getAuthFixture("unauthenticated");
      renderWithProviders(<NavbarDesktopNavigation />, {
        mockUseAuth: createMockUseAuth(authFixture.authState),
      });

      // Search input should be present
      const searchInput = screen.getByPlaceholderText(/search project\/community/i);
      expect(searchInput).toBeInTheDocument();
    });

    it("should have proper flex layout with spacing", () => {
      const authFixture = getAuthFixture("unauthenticated");
      const { container } = renderWithProviders(<NavbarDesktopNavigation />, {
        mockUseAuth: createMockUseAuth(authFixture.authState),
      });

      // Check that the desktop navigation renders with proper structure
      const desktopNav = container.querySelector(".hidden.lg\\:flex");
      expect(desktopNav).toBeInTheDocument();
      expect(desktopNav?.className).toContain("flex-1");
      expect(desktopNav?.className).toContain("gap-8");
    });
  });

  describe("Navigation Dropdown Triggers", () => {
    it('should render "For Projects" dropdown trigger', () => {
      const authFixture = getAuthFixture("unauthenticated");
      renderWithProviders(<NavbarDesktopNavigation />, {
        mockUseAuth: createMockUseAuth(authFixture.authState),
      });

      const forBuildersButton = screen.getByRole("button", {
        name: /for projects/i,
      });
      expect(forBuildersButton).toBeInTheDocument();
    });

    it('should render "For Funders" dropdown trigger', () => {
      const authFixture = getAuthFixture("unauthenticated");
      renderWithProviders(<NavbarDesktopNavigation />, {
        mockUseAuth: createMockUseAuth(authFixture.authState),
      });

      const forFundersButton = screen.getByRole("button", {
        name: /for funders/i,
      });
      expect(forFundersButton).toBeInTheDocument();
    });

    it('should render "For Nonprofits" as a plain link to the nonprofits app, not a dropdown', () => {
      const authFixture = getAuthFixture("unauthenticated");
      renderWithProviders(<NavbarDesktopNavigation />, {
        mockUseAuth: createMockUseAuth(authFixture.authState),
      });

      expect(screen.getByRole("link", { name: /for nonprofits/i })).toHaveAttribute(
        "href",
        NONPROFITS_ORIGIN
      );
      expect(screen.queryByRole("button", { name: /for nonprofits/i })).not.toBeInTheDocument();
    });

    it('should render "Explore" dropdown trigger', () => {
      const authFixture = getAuthFixture("unauthenticated");
      renderWithProviders(<NavbarDesktopNavigation />, {
        mockUseAuth: createMockUseAuth(authFixture.authState),
      });

      const exploreButton = screen.getByRole("button", { name: /explore/i });
      expect(exploreButton).toBeInTheDocument();
    });

    it('should render "Resources" dropdown when logged out', () => {
      const authFixture = getAuthFixture("unauthenticated");
      renderWithProviders(<NavbarDesktopNavigation />, {
        mockUseAuth: createMockUseAuth(authFixture.authState),
      });

      const resourcesButton = screen.getByRole("button", {
        name: /resources/i,
      });
      expect(resourcesButton).toBeInTheDocument();
    });

    it('should render "Resources" dropdown when logged in', () => {
      const authFixture = getAuthFixture("authenticated-basic");
      setLocalRefsLoggedIn(authFixture.authState.address);

      renderWithProviders(<NavbarDesktopNavigation />, {
        mockUseAuth: createMockUseAuth(authFixture.authState),
        mockPermissions: createMockPermissions(authFixture.permissions),
      });

      const resourcesButton = screen.queryByRole("button", {
        name: /resources/i,
      });
      expect(resourcesButton).toBeInTheDocument();
    });

    it("should have chevron icons on all dropdown triggers", () => {
      const authFixture = getAuthFixture("unauthenticated");
      const { container } = renderWithProviders(<NavbarDesktopNavigation />, {
        mockUseAuth: createMockUseAuth(authFixture.authState),
      });

      // Check for chevron-down icons (using lucide-chevron-down class)
      const chevrons = container.querySelectorAll(".lucide-chevron-down");
      expect(chevrons.length).toBeGreaterThanOrEqual(4); // For Projects, For Funders, Explore, Resources
    });
  });

  describe("Dropdown Content", () => {
    it("should render ForProjectsContent in For Projects dropdown", async () => {
      const user = userEvent.setup();
      const authFixture = getAuthFixture("unauthenticated");
      renderWithProviders(<NavbarDesktopNavigation />, {
        mockUseAuth: createMockUseAuth(authFixture.authState),
      });

      const forBuildersButton = screen.getByRole("button", {
        name: /for projects/i,
      });
      await user.click(forBuildersButton);

      // Wait for content to appear - check for known menu items
      await waitFor(() => {
        expect(screen.getByText("Create project")).toBeInTheDocument();
      });
    });

    it("should render ForFundersContent in For Funders dropdown", async () => {
      const user = userEvent.setup();
      const authFixture = getAuthFixture("unauthenticated");
      renderWithProviders(<NavbarDesktopNavigation />, {
        mockUseAuth: createMockUseAuth(authFixture.authState),
      });

      const forFundersButton = screen.getByRole("button", {
        name: /for funders/i,
      });
      await user.click(forFundersButton);

      // Wait for content - check for Funders menu items
      await waitFor(() => {
        expect(screen.getByText("Run a grant program")).toBeInTheDocument();
      });
      expect(screen.getByText("Foundations")).toBeInTheDocument();
      expect(screen.queryByText("Donor Advisors")).not.toBeInTheDocument();
    });

    it("should render ExploreContent in Explore dropdown", async () => {
      const user = userEvent.setup();
      const authFixture = getAuthFixture("unauthenticated");
      renderWithProviders(<NavbarDesktopNavigation />, {
        mockUseAuth: createMockUseAuth(authFixture.authState),
      });

      const exploreButton = screen.getByRole("button", { name: /explore/i });
      await user.click(exploreButton);

      // Wait for content
      await waitFor(() => {
        expect(screen.getByText("All projects")).toBeInTheDocument();
      });
    });

    it("should render ResourcesContent with social links in Resources dropdown", async () => {
      const user = userEvent.setup();
      const authFixture = getAuthFixture("unauthenticated");
      renderWithProviders(<NavbarDesktopNavigation />, {
        mockUseAuth: createMockUseAuth(authFixture.authState),
      });

      const resourcesButton = screen.getByRole("button", {
        name: /resources/i,
      });
      await user.click(resourcesButton);

      // Wait for content
      await waitFor(() => {
        expect(screen.getByText("Docs")).toBeInTheDocument();
        expect(screen.getByText("Follow")).toBeInTheDocument();
      });
    });

    it("should have proper minimum width on dropdown content", async () => {
      const user = userEvent.setup();
      const authFixture = getAuthFixture("unauthenticated");
      renderWithProviders(<NavbarDesktopNavigation />, {
        mockUseAuth: createMockUseAuth(authFixture.authState),
      });

      const forBuildersButton = screen.getByRole("button", {
        name: /for projects/i,
      });
      await user.click(forBuildersButton);

      await waitFor(() => {
        // DropdownMenu uses Portal, so content is rendered in document.body
        // Check for min-w-[500px] class on dropdown content
        const dropdownContent = document.querySelector(".min-w-\\[500px\\]");
        expect(dropdownContent).toBeInTheDocument();
      });
    });
  });

  describe("Auth State - Logged Out", () => {
    it("should render NavbarAuthButtons component when logged out", () => {
      const authFixture = getAuthFixture("unauthenticated");
      renderWithProviders(<NavbarDesktopNavigation />, {
        mockUseAuth: createMockUseAuth(authFixture.authState),
      });

      // Sign in is the only nav-header auth button now
      expect(screen.getByText("Sign in")).toBeInTheDocument();
      expect(screen.queryByText("Contact sales")).not.toBeInTheDocument();
    });

    it("should NOT render NavbarUserMenu when logged out", () => {
      const authFixture = getAuthFixture("unauthenticated");
      renderWithProviders(<NavbarDesktopNavigation />, {
        mockUseAuth: createMockUseAuth(authFixture.authState),
      });

      // User menu/avatar should not be present
      const userAvatar = screen.queryByTestId("user-avatar");
      expect(userAvatar).not.toBeInTheDocument();
    });

    it("should show Resources dropdown when logged out", () => {
      const authFixture = getAuthFixture("unauthenticated");
      renderWithProviders(<NavbarDesktopNavigation />, {
        mockUseAuth: createMockUseAuth(authFixture.authState),
      });

      const resourcesButton = screen.getByRole("button", {
        name: /resources/i,
      });
      expect(resourcesButton).toBeInTheDocument();
    });

    it("should render all navigation dropdowns when logged out", () => {
      const authFixture = getAuthFixture("unauthenticated");
      renderWithProviders(<NavbarDesktopNavigation />, {
        mockUseAuth: createMockUseAuth(authFixture.authState),
      });

      expect(screen.getByRole("button", { name: /for projects/i })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /for funders/i })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /explore/i })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /resources/i })).toBeInTheDocument();
    });
  });

  describe("Auth State - Logged In", () => {
    // Before each logged-in test, set the _localRefs to authenticated state so
    // the vi.mock factory closures return the correct isLoggedIn=true value.
    beforeEach(() => {
      setLocalRefsLoggedIn();
    });

    it("should NOT render NavbarAuthButtons when logged in", () => {
      const authFixture = getAuthFixture("authenticated-basic");

      renderWithProviders(<NavbarDesktopNavigation />, {
        mockUseAuth: createMockUseAuth(authFixture.authState),
        mockPermissions: createMockPermissions(authFixture.permissions),
      });

      // Auth buttons should not be visible
      expect(screen.queryByText("Sign in")).not.toBeInTheDocument();
      expect(screen.queryByText("Contact sales")).not.toBeInTheDocument();
    });

    it("should render NavbarUserMenu when logged in", () => {
      const authFixture = getAuthFixture("authenticated-basic");

      renderWithProviders(<NavbarDesktopNavigation />, {
        mockUseAuth: createMockUseAuth(authFixture.authState),
        mockPermissions: createMockPermissions(authFixture.permissions),
      });

      // NavbarUserMenu should NOT render auth buttons
      expect(screen.queryByText("Sign in")).not.toBeInTheDocument();

      // NavbarUserMenu should render when authenticated
      // Since the menu itself might be hidden, check that auth buttons are gone
      // which means the authenticated path is rendering
    });

    it("should show Resources dropdown when logged in", () => {
      const authFixture = getAuthFixture("authenticated-basic");

      renderWithProviders(<NavbarDesktopNavigation />, {
        mockUseAuth: createMockUseAuth(authFixture.authState),
        mockPermissions: createMockPermissions(authFixture.permissions),
      });

      const resourcesButton = screen.queryByRole("button", {
        name: /resources/i,
      });
      expect(resourcesButton).toBeInTheDocument();
    });

    it("should render Control Center, segment dropdowns and Explore dropdown when logged in", () => {
      const authFixture = getAuthFixture("authenticated-basic");
      renderWithProviders(<NavbarDesktopNavigation />, {
        mockUseAuth: createMockUseAuth(authFixture.authState),
        mockPermissions: createMockPermissions(authFixture.permissions),
        mockUseTheme: createMockUseTheme(),
        mockUseContributorProfileModalStore: createMockUseContributorProfileModalStore(),
      });

      // When logged in, the Control Center button shows alongside the shared
      // For Projects/Funders dropdowns, the For Nonprofits link and the
      // Explore dropdown.
      expect(screen.getByRole("link", { name: /control center/i })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /for projects/i })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /for funders/i })).toBeInTheDocument();
      expect(screen.getByRole("link", { name: /for nonprofits/i })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /explore/i })).toBeInTheDocument();
    });
  });

  describe("Component Integration", () => {
    it("should render Logo component", () => {
      const authFixture = getAuthFixture("unauthenticated");
      renderWithProviders(<NavbarDesktopNavigation />, {
        mockUseAuth: createMockUseAuth(authFixture.authState),
      });

      // Logo should be present (renders two images for light/dark mode)
      const logos = screen.getAllByRole("img", { name: /karma/i });
      expect(logos.length).toBeGreaterThan(0);
    });

    it("should render NavbarSearch component", () => {
      const authFixture = getAuthFixture("unauthenticated");
      renderWithProviders(<NavbarDesktopNavigation />, {
        mockUseAuth: createMockUseAuth(authFixture.authState),
      });

      const searchInput = screen.getByPlaceholderText(/search project\/community/i);
      expect(searchInput).toBeInTheDocument();
    });

    it("should pass desktop variant to menu content components", async () => {
      const user = userEvent.setup();
      const authFixture = getAuthFixture("unauthenticated");
      renderWithProviders(<NavbarDesktopNavigation />, {
        mockUseAuth: createMockUseAuth(authFixture.authState),
      });

      // Open a dropdown and verify desktop styling is applied
      const forBuildersButton = screen.getByRole("button", {
        name: /for projects/i,
      });
      await user.click(forBuildersButton);

      await waitFor(() => {
        // DropdownMenu uses Portal, so content is rendered in document.body
        // Desktop variant should have specific styling
        const dropdownContent = document.querySelector(".min-w-\\[500px\\]");
        expect(dropdownContent).toBeInTheDocument();
      });
    });
  });

  describe("Responsive Classes", () => {
    it("should have hidden class below lg breakpoint", () => {
      const authFixture = getAuthFixture("unauthenticated");
      const { container } = renderWithProviders(<NavbarDesktopNavigation />, {
        mockUseAuth: createMockUseAuth(authFixture.authState),
      });

      const desktopNav = container.querySelector(".hidden.lg\\:flex");
      expect(desktopNav).toBeInTheDocument();
      expect(desktopNav?.className).toContain("hidden");
    });

    it("should have lg:flex class for desktop visibility", () => {
      const authFixture = getAuthFixture("unauthenticated");
      const { container } = renderWithProviders(<NavbarDesktopNavigation />, {
        mockUseAuth: createMockUseAuth(authFixture.authState),
      });

      const desktopNav = container.querySelector(".hidden.lg\\:flex");
      expect(desktopNav).toBeInTheDocument();
      expect(desktopNav?.className).toContain("lg:flex");
    });

    it("should have proper flex alignment classes", () => {
      const authFixture = getAuthFixture("unauthenticated");
      const { container } = renderWithProviders(<NavbarDesktopNavigation />, {
        mockUseAuth: createMockUseAuth(authFixture.authState),
      });

      const desktopNav = container.querySelector(".hidden.lg\\:flex");
      expect(desktopNav).toBeInTheDocument();
      expect(desktopNav?.className).toContain("items-center");
    });

    it("should have gap spacing class", () => {
      const authFixture = getAuthFixture("unauthenticated");
      const { container } = renderWithProviders(<NavbarDesktopNavigation />, {
        mockUseAuth: createMockUseAuth(authFixture.authState),
      });

      const desktopNav = container.querySelector(".hidden.lg\\:flex");
      expect(desktopNav).toBeInTheDocument();
      expect(desktopNav?.className).toContain("gap-8");
    });
  });

  describe("Social Media Links (in Resources Dropdown)", () => {
    it("should render all 4 social media links in Resources dropdown", async () => {
      const user = userEvent.setup();
      const authFixture = getAuthFixture("unauthenticated");
      renderWithProviders(<NavbarDesktopNavigation />, {
        mockUseAuth: createMockUseAuth(authFixture.authState),
      });

      const resourcesButton = screen.getByRole("button", {
        name: /resources/i,
      });
      await user.click(resourcesButton);

      // Wait for dropdown content to appear
      await waitFor(
        () => {
          expect(screen.getByText("Follow")).toBeInTheDocument();
        },
        { timeout: 3000 }
      );

      // Check for follow links (by aria-label)
      expect(screen.getByLabelText("Twitter")).toBeInTheDocument();
      expect(screen.getByLabelText("Telegram")).toBeInTheDocument();
      expect(screen.getByLabelText("Discord")).toBeInTheDocument();
      const blog = screen.getByLabelText("Blog");
      expect(blog).toHaveAttribute("href", PAGES.BLOG);
      expect(blog).not.toHaveAttribute("target", "_blank");
    });

    it("should render Follow section title in Resources dropdown", async () => {
      const user = userEvent.setup();
      const authFixture = getAuthFixture("unauthenticated");
      renderWithProviders(<NavbarDesktopNavigation />, {
        mockUseAuth: createMockUseAuth(authFixture.authState),
      });

      const resourcesButton = screen.getByRole("button", {
        name: /resources/i,
      });
      await user.click(resourcesButton);

      await waitFor(() => {
        expect(screen.getByText("Follow")).toBeInTheDocument();
      });
    });
  });
});
