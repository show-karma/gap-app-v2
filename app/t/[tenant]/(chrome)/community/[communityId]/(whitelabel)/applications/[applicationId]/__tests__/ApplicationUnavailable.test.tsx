import { act, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApplicationUnavailable } from "../ApplicationUnavailable";

const { refresh, auth, session } = vi.hoisted(() => ({
  refresh: vi.fn(),
  session: { persisted: true },
  auth: {
    ready: true,
    authenticated: false,
    getAccessToken: vi.fn(() => Promise.resolve("token")),
  },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh }),
}));

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => auth,
}));

vi.mock("@/utilities/auth/persisted-privy-session", () => ({
  hasPersistedPrivySession: () => session.persisted,
}));

vi.mock("@/components/Utilities/Spinner", () => ({
  Spinner: () => <div data-testid="spinner" />,
}));

vi.mock("@/src/components/navigation/Link", () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

describe("ApplicationUnavailable", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.ready = true;
    auth.authenticated = false;
    session.persisted = true;
  });

  it("shows a spinner while auth is loading", () => {
    auth.ready = false;

    render(<ApplicationUnavailable communityId="filecoin" />);

    expect(screen.getByTestId("spinner")).toBeInTheDocument();
    expect(refresh).not.toHaveBeenCalled();
  });

  it("shows the unavailable message at once when there is no stored session", () => {
    session.persisted = false;
    auth.ready = false;

    render(<ApplicationUnavailable communityId="filecoin" />);

    expect(screen.getByText("Application Not Available")).toBeInTheDocument();
    expect(refresh).not.toHaveBeenCalled();
  });

  it("shows the unavailable message to signed-out visitors without refreshing", () => {
    render(<ApplicationUnavailable communityId="filecoin" />);

    expect(screen.getByText("Application Not Available")).toBeInTheDocument();
    expect(refresh).not.toHaveBeenCalled();
  });

  it("refreshes once for a signed-in user so the server retries with the session", async () => {
    auth.authenticated = true;

    const { rerender } = render(<ApplicationUnavailable communityId="filecoin" />);

    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
    expect(auth.getAccessToken).toHaveBeenCalledTimes(1);

    rerender(<ApplicationUnavailable communityId="filecoin" />);

    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("shows the unavailable message when the refresh still finds nothing", async () => {
    auth.authenticated = true;

    render(<ApplicationUnavailable communityId="filecoin" />);

    expect(screen.getByTestId("spinner")).toBeInTheDocument();
    expect(await screen.findByText("Application Not Available")).toBeInTheDocument();
  });

  it("still refreshes when the token refresh fails", async () => {
    auth.authenticated = true;
    auth.getAccessToken.mockRejectedValueOnce(new Error("privy down"));

    render(<ApplicationUnavailable communityId="filecoin" />);

    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
  });

  it("gives up waiting when auth never becomes ready", () => {
    vi.useFakeTimers();
    auth.ready = false;

    render(<ApplicationUnavailable communityId="filecoin" />);
    expect(screen.getByTestId("spinner")).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(10_000);
    });

    expect(screen.getByText("Application Not Available")).toBeInTheDocument();
    vi.useRealTimers();
  });
});
