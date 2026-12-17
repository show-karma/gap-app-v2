import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockUseAuth, mockUseInstalledApps } = vi.hoisted(() => ({
  mockUseAuth: vi.fn(),
  mockUseInstalledApps: vi.fn(),
}));

vi.mock("@/hooks/useAuth", () => ({ useAuth: mockUseAuth }));
vi.mock("@/src/features/karma-apps/hooks/use-installed-apps", () => ({
  useInstalledApps: mockUseInstalledApps,
}));
vi.mock("@/src/components/navigation/Link", () => ({
  Link: ({ children, ...props }: { children: React.ReactNode; href: string }) => (
    <a {...props}>{children}</a>
  ),
}));

import {
  InstalledAppTabs,
  resolveAppSlug,
} from "@/src/features/karma-apps/components/installed-app-tabs";

const apps = [
  { installId: "i-1", appId: "a-1", slug: "board", name: "Board", slot: "community-page" },
  { installId: "i-2", appId: "a-2", slug: "tracker", name: "Tracker", slot: "community-page" },
];

function renderTabs(pathname = "/community/my-dao") {
  return render(
    <InstalledAppTabs
      communityId="my-dao"
      pathname={pathname}
      linkClassName={(active) => (active ? "active" : "inactive")}
      iconClassName={() => "icon"}
    />
  );
}

describe("InstalledAppTabs", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuth.mockReturnValue({ ready: true, authenticated: true, address: "0xU" });
  });

  it("asks for installs as the signed-in viewer", () => {
    mockUseInstalledApps.mockReturnValue({ data: [] });

    renderTabs();

    expect(mockUseInstalledApps).toHaveBeenCalledWith("my-dao", "0xu");
  });

  it("does not ask for installs before sign-in", () => {
    mockUseAuth.mockReturnValue({ ready: true, authenticated: false, address: undefined });
    mockUseInstalledApps.mockReturnValue({ data: undefined });

    renderTabs();

    expect(mockUseInstalledApps).toHaveBeenCalledWith("my-dao", null);
  });

  it("renders no tabs when the viewer has no apps", () => {
    mockUseInstalledApps.mockReturnValue({ data: [] });

    renderTabs();

    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("links each app and marks the open one", () => {
    mockUseInstalledApps.mockReturnValue({ data: apps });

    renderTabs("/community/my-dao/apps/tracker");

    expect(screen.getByRole("link", { name: "Board" })).toHaveAttribute(
      "href",
      "/community/my-dao/apps/board"
    );
    expect(screen.getByRole("link", { name: "Tracker" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Board" })).not.toHaveAttribute("aria-current");
  });
});

describe("resolveAppSlug", () => {
  it.each([
    ["/community/my-dao/apps/board", "board"],
    ["/apps/board", "board"],
    ["/community/my-dao/apps", null],
    ["/community/my-dao/projects", null],
  ])("reads %s as %s", (pathname, slug) => {
    expect(resolveAppSlug(pathname)).toBe(slug);
  });
});
