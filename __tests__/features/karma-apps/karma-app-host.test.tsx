import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HttpError } from "@/utilities/api/errors";

const { mockUseAuth, mockList, mockOpen, mockTrack } = vi.hoisted(() => ({
  mockUseAuth: vi.fn(),
  mockList: vi.fn(),
  mockOpen: vi.fn(),
  mockTrack: vi.fn(),
}));

vi.mock("@/hooks/useAuth", () => ({ useAuth: mockUseAuth }));
vi.mock("@/services/karma-apps.service", () => ({
  listInstalledApps: mockList,
  openAppSession: mockOpen,
}));
vi.mock("@/utilities/analytics/client", () => ({ track: mockTrack }));
vi.mock("@/src/features/karma-apps/components/app-frame", () => ({
  AppFrame: ({ onReady }: { onReady: () => void }) => (
    <button type="button" onClick={onReady}>
      frame
    </button>
  ),
}));

import { KarmaAppHost } from "@/src/features/karma-apps/components/karma-app-host";

const install = {
  installId: "i-1",
  appId: "app-1",
  slug: "board",
  name: "Board",
  slot: "community-page",
};
const session = {
  token: "kapp_x",
  expiresAt: "2099-01-01T00:00:00Z",
  scopes: [],
  app: { id: "app-1", slug: "board", name: "Board" },
  bundle: {
    versionId: "v1",
    script: "x",
    scriptSha256: `${"A".repeat(43)}=`,
    style: null,
    styleSha256: null,
  },
  context: { communityId: "0xc", appId: "app-1", versionId: "v1", viewer: { address: "0xu" } },
};

let queryClient: QueryClient;
function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

function renderHost(slug = "board") {
  return render(<KarmaAppHost communityId="my-dao" communityName="My DAO" slug={slug} />, {
    wrapper,
  });
}

describe("KarmaAppHost", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    mockUseAuth.mockReturnValue({
      ready: true,
      authenticated: true,
      address: "0xU",
      authenticate: vi.fn(),
    });
  });

  afterEach(() => queryClient.clear());

  describe("loading", () => {
    it("shows a skeleton until sign-in state is known", () => {
      mockUseAuth.mockReturnValue({
        ready: false,
        authenticated: false,
        address: undefined,
        authenticate: vi.fn(),
      });

      renderHost();

      expect(screen.getByLabelText("Loading app")).toBeInTheDocument();
    });
  });

  describe("empty", () => {
    it("asks a signed-out visitor to sign in, without fetching anything", () => {
      mockUseAuth.mockReturnValue({
        ready: true,
        authenticated: false,
        address: undefined,
        authenticate: vi.fn(),
      });

      renderHost();

      expect(screen.getByRole("button", { name: "Sign in" })).toBeInTheDocument();
      expect(mockList).not.toHaveBeenCalled();
    });

    it("says the app is unavailable when it is not installed for this viewer", async () => {
      mockList.mockResolvedValue([install]);

      renderHost("missing");

      expect(await screen.findByText("This app is not available")).toBeInTheDocument();
      expect(mockOpen).not.toHaveBeenCalled();
    });

    it("treats a refused session as unavailable, not as an error", async () => {
      mockList.mockResolvedValue([install]);
      mockOpen.mockRejectedValue(new HttpError(403, { endpoint: "/v2/x", method: "POST" }));

      renderHost();

      expect(await screen.findByText("This app is not available")).toBeInTheDocument();
    });
  });

  describe("error", () => {
    it("offers a retry when the apps cannot be loaded", async () => {
      mockList.mockRejectedValue(new Error("down"));

      renderHost();

      expect(await screen.findByRole("button", { name: "Try again" })).toBeInTheDocument();
    });
  });

  describe("success", () => {
    it("frames the app with whose it is", async () => {
      mockList.mockResolvedValue([install]);
      mockOpen.mockResolvedValue(session);

      renderHost();

      expect(await screen.findByText("App by My DAO admins")).toBeInTheDocument();
      expect(screen.getByRole("heading", { name: "Board" })).toBeInTheDocument();
      expect(mockOpen).toHaveBeenCalledWith("i-1");
    });

    it("emits karma_app_opened once when the app reports it is ready", async () => {
      mockList.mockResolvedValue([install]);
      mockOpen.mockResolvedValue(session);
      renderHost();
      const frame = await screen.findByRole("button", { name: "frame" });

      frame.click();
      frame.click();

      expect(mockTrack).toHaveBeenCalledTimes(1);
      expect(mockTrack).toHaveBeenCalledWith("karma_app_opened", { app_id: "app-1" });
    });
  });
});
