import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { ShadowLauncher } from "@/src/features/community-users/components/ShadowLauncher";
import { ShadowSessionBanner } from "@/src/features/community-users/components/ShadowSessionBanner";
import { useKeepShadowTab } from "@/src/features/community-users/hooks/use-keep-shadow-tab";
import { shadowLandingPage } from "@/src/features/community-users/hooks/use-start-shadow-session";
import { startShadowSession } from "@/src/features/community-users/services/community-users.service";
import { track } from "@/utilities/analytics/client";
import { api } from "@/utilities/api/client";
import { HttpError } from "@/utilities/api/errors";
import {
  noteShadowSessionEnded,
  readShadowSession,
  writeShadowSession,
} from "@/utilities/auth/shadow-session";

const access = vi.hoisted(() => ({ value: { hasAccess: true, isLoading: false } }));

vi.mock("@/hooks/communities/useCommunityAdminAccess", () => ({
  useCommunityAdminAccess: () => access.value,
}));
vi.mock("@/src/components/ui/AccessDenied", () => ({
  AccessDenied: () => <p>Access denied</p>,
}));
vi.mock("@/utilities/api/client", () => ({ api: { delete: vi.fn() } }));
vi.mock("@/utilities/analytics/client", () => ({ track: vi.fn() }));
vi.mock("@/components/Utilities/errorManager", () => ({ errorManager: vi.fn() }));
vi.mock("@/src/features/community-users/services/community-users.service", () => ({
  startShadowSession: vi.fn(),
}));

const start = vi.mocked(startShadowSession);
const end = vi.mocked(api.delete);
const replace = vi.fn();
const close = vi.fn();
const inOneHour = () => new Date(Date.now() + 60 * 60 * 1000).toISOString();

const target = {
  address: "0xtarget",
  linkedAddresses: ["0xtarget"],
  name: "Molly",
  email: "molly@example.com",
};

const renderWithQuery = (ui: ReactNode) =>
  render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);

function Guard() {
  useKeepShadowTab(true);
  return null;
}

describe("shadow flow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
    access.value = { hasAccess: true, isLoading: false };
    vi.stubGlobal("location", { ...window.location, replace });
    vi.spyOn(window, "close").mockImplementation(close);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    window.sessionStorage.clear();
  });

  describe("starting", () => {
    it("stores the session in this tab, then loads the app again as the user", async () => {
      start.mockResolvedValue({
        token: "kshadow_abc",
        expiresAt: inOneHour(),
        target: { ...target, roles: ["applicant"] },
      });
      renderWithQuery(<ShadowLauncher communityId="filecoin" address="0xtarget" />);

      await waitFor(() => expect(replace).toHaveBeenCalledWith("/dashboard"));
      expect(start).toHaveBeenCalledTimes(1);
      expect(start).toHaveBeenCalledWith("filecoin", "0xtarget");
      expect(readShadowSession()).toMatchObject({ token: "kshadow_abc", communityId: "filecoin" });
      expect(track).toHaveBeenCalledWith("shadow_session_started", { target_role: "applicant" });
    });

    it("explains a refusal and stores nothing", async () => {
      start.mockRejectedValue(
        new HttpError(403, {
          body: { message: "Karma staff accounts cannot be shadowed" },
          endpoint: "/x",
          method: "POST",
        })
      );
      renderWithQuery(<ShadowLauncher communityId="filecoin" address="0xtarget" />);

      expect(
        await screen.findByText("Karma staff accounts cannot be shadowed")
      ).toBeInTheDocument();
      expect(readShadowSession()).toBeNull();
      expect(replace).not.toHaveBeenCalled();
    });

    it("starts nothing for someone who is not an admin here", () => {
      access.value = { hasAccess: false, isLoading: false };
      renderWithQuery(<ShadowLauncher communityId="filecoin" address="0xtarget" />);

      expect(screen.getByText("Access denied")).toBeInTheDocument();
      expect(start).not.toHaveBeenCalled();
    });

    it("lands reviewers and admins in the community admin area", () => {
      expect(shadowLandingPage("filecoin", ["applicant", "milestone-reviewer"])).toBe(
        "/community/filecoin/manage"
      );
      expect(shadowLandingPage("filecoin", ["co-applicant"])).toBe("/dashboard");
    });
  });

  describe("banner", () => {
    const store = (expiresAt: string) =>
      writeShadowSession({ token: "kshadow_abc", expiresAt, communityId: "filecoin", target });

    it("is absent from an ordinary tab", () => {
      renderWithQuery(<ShadowSessionBanner />);
      expect(screen.queryByRole("region", { name: "Shadow session" })).not.toBeInTheDocument();
    });

    it("names the person and stops the session", async () => {
      store(inOneHour());
      end.mockResolvedValue(undefined);
      renderWithQuery(<ShadowSessionBanner />);

      expect(screen.getByText("Molly")).toBeInTheDocument();
      expect(screen.getByText("Read-only, 60 minutes left")).toBeInTheDocument();
      await userEvent.click(screen.getByRole("button", { name: "Stop viewing" }));

      await waitFor(() => expect(close).toHaveBeenCalled());
      expect(end).toHaveBeenCalledTimes(1);
      expect(readShadowSession()).toBeNull();
      expect(replace).toHaveBeenCalledWith("/community/filecoin/manage/users");
    });

    it("leaves the shadow tab even when the server cannot be told", async () => {
      store(inOneHour());
      end.mockRejectedValue(new Error("offline"));
      renderWithQuery(<ShadowSessionBanner />);

      await userEvent.click(screen.getByRole("button", { name: "Stop viewing" }));

      await waitFor(() => expect(readShadowSession()).toBeNull());
    });

    it.each([
      ["a link that opens a new tab", {}, "_blank"],
      ["a ctrl-click", { ctrlKey: true }, ""],
    ])("keeps %s in the shadow tab", (_name, init, linkTarget) => {
      store(inOneHour());
      const assign = vi.fn();
      vi.stubGlobal("location", {
        href: "http://localhost:3000/dashboard",
        origin: "http://localhost:3000",
        assign,
      });
      renderWithQuery(
        <>
          <Guard />
          <a href="http://localhost:3000/community/filecoin" target={linkTarget}>
            Community
          </a>
        </>
      );

      const notCancelled = fireEvent.click(screen.getByText("Community"), init);

      expect(notCancelled).toBe(false);
      expect(assign).toHaveBeenCalledWith("http://localhost:3000/community/filecoin");
    });

    it("notices a session that was ended somewhere else", async () => {
      store(inOneHour());
      renderWithQuery(<ShadowSessionBanner />);

      act(() => noteShadowSessionEnded({ error: "Unauthorized" }));
      expect(screen.getByRole("button", { name: "Stop viewing" })).toBeInTheDocument();

      act(() => noteShadowSessionEnded({ error: "ShadowSessionEnded" }));
      expect(screen.getByText("This session has ended")).toBeInTheDocument();
      expect(readShadowSession()?.token).toBe("kshadow_abc");
    });

    it("says the session ended once its time is up", () => {
      store("2000-01-01T00:00:00.000Z");
      renderWithQuery(<ShadowSessionBanner />);

      expect(screen.getByText("This session has ended")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Close" })).toBeInTheDocument();
    });
  });
});
