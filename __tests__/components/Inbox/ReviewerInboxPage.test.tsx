import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ReviewerInboxPage } from "@/components/Inbox/ReviewerInboxPage";
import type { InboxItem, InboxStats } from "@/components/Inbox/types";
import type { Community } from "@/types/v2/community";

// --- Dependency mocks: keep the test focused on the selection/history logic ---
const filterState = vi.hoisted(() => ({
  isAdmin: false,
  setPending: vi.fn(),
  params: {} as Record<string, string>,
  feedArgs: [] as import("@/components/Inbox/useInboxFeed").UseInboxFeedOptions[],
}));
vi.mock("nuqs", () => ({
  useQueryState: (key: string, options?: { defaultValue?: string }) =>
    [
      filterState.params[key] ?? options?.defaultValue ?? null,
      key === "pendingActionItems" ? filterState.setPending : vi.fn(),
    ] as const,
}));

vi.mock("@/components/Inbox/InboxProgramFilter", () => ({
  InboxProgramFilter: () => null,
}));
vi.mock("@/components/Inbox/InboxProjectFilter", () => ({
  InboxProjectFilter: () => null,
}));

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ authenticated: true, ready: true }),
}));

vi.mock("@/src/core/rbac/context/permission-context", () => ({
  usePermissionContext: () => ({ isLoading: false }),
  useIsReviewerType: () => true, // milestone + program reviewer → authorized
}));

vi.mock("@/hooks/communities/useCommunityAdminAccess", () => ({
  useCommunityAdminAccess: () => ({ hasAccess: filterState.isAdmin, isLoading: false }),
}));

const mockStats: InboxStats = {
  action: 2,
  waiting: 0,
  done: 0,
  overdue: 0,
  applications: 0,
  milestones: 2,
  pastDue: 2,
};
let mockItems: InboxItem[] = [];
vi.mock("@/components/Inbox/useInboxFeed", () => ({
  useInboxFeed: (args: import("@/components/Inbox/useInboxFeed").UseInboxFeedOptions) => {
    filterState.feedArgs.push(args);
    const search = args.applicationFilters?.search?.toLowerCase();
    const items = mockItems.filter(
      (item) =>
        (!args.bucket || item.bucket === args.bucket) &&
        (!search || item.title.toLowerCase().includes(search))
    );
    return {
      items,
      stats: mockStats,
      totalCount: items.length,
      isLoading: false,
      isFetching: false,
      error: null,
      refetch: vi.fn(),
    };
  },
}));
vi.mock("@/hooks/usePermissions", () => ({
  useReviewerPrograms: () => ({ programs: [], isLoading: false }),
}));
vi.mock("@/hooks/usePrograms", () => ({
  useCommunityPrograms: () => ({ data: [] }),
}));

vi.mock("@/components/Inbox/InboxMilestoneDetail", () => ({
  InboxMilestoneDetail: ({ milestoneUid }: { milestoneUid: string }) => (
    <div>MILESTONE DETAIL {milestoneUid}</div>
  ),
}));
vi.mock("@/components/FundingPlatform/ApplicationView/ApplicationDetailView", () => ({
  default: () => <div>APPLICATION DETAIL</div>,
}));

const milestone = (n: number): InboxItem => ({
  id: `m-${n}`,
  kind: "milestone",
  bucket: "action",
  status: "pending",
  title: `Milestone ${n}`,
  project: "Optimism Season 8",
  programId: "prog-1",
  activitySort: n,
  projectUid: `proj-${n}`,
  grantUid: `grant-${n}`,
  milestoneUid: `mu-${n}`,
});

const community = {
  uid: "c1",
  details: { slug: "octant", name: "Octant" },
} as unknown as Community;

describe("ReviewerInboxPage selection ↔ URL hash", () => {
  beforeEach(() => {
    mockItems = [milestone(1), milestone(2)];
    filterState.isAdmin = false;
    filterState.params = {};
    filterState.setPending.mockClear();
    window.history.replaceState({}, "", "/community/octant/manage/action-items");
  });

  it("offers the pending milestone filter to admins", () => {
    filterState.isAdmin = true;
    render(<ReviewerInboxPage community={community} />);

    fireEvent.click(screen.getByRole("button", { name: /^Filters/ }));
    fireEvent.click(screen.getByRole("button", { name: /filter by stage/i }));
    fireEvent.click(screen.getByText("Has open notes"));

    expect(filterState.setPending).toHaveBeenCalledWith("true");
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("pushes a history entry when opening the first item so browser Back returns to the list", () => {
    const pushSpy = vi.spyOn(window.history, "pushState");
    render(<ReviewerInboxPage community={community} />);

    fireEvent.click(screen.getByRole("button", { name: /Milestone 1/i }));

    expect(pushSpy).toHaveBeenCalledTimes(1);
    expect(window.location.hash).toBe("#review-m-1");
    expect(screen.getByText(/MILESTONE DETAIL mu-1/)).toBeInTheDocument();
  });

  it("replaces the entry when switching items so the history stack isn't spammed", () => {
    const pushSpy = vi.spyOn(window.history, "pushState");
    const replaceSpy = vi.spyOn(window.history, "replaceState");
    render(<ReviewerInboxPage community={community} />);

    fireEvent.click(screen.getByRole("button", { name: /Milestone 1/i }));
    replaceSpy.mockClear();
    fireEvent.click(screen.getByRole("button", { name: /Milestone 2/i }));

    // One push (first open) + a replace on the switch — not a second push.
    expect(pushSpy).toHaveBeenCalledTimes(1);
    expect(replaceSpy).toHaveBeenCalledTimes(1);
    expect(window.location.hash).toBe("#review-m-2");
  });

  it("clears the selection when the browser navigates back off the hash", async () => {
    render(<ReviewerInboxPage community={community} />);
    fireEvent.click(screen.getByRole("button", { name: /Milestone 1/i }));
    expect(screen.getByText(/MILESTONE DETAIL mu-1/)).toBeInTheDocument();

    // Simulate browser Back: the pushed hash is popped and hashchange fires.
    window.history.replaceState({}, "", window.location.pathname);
    act(() => {
      window.dispatchEvent(new Event("hashchange"));
    });

    await waitFor(() =>
      expect(screen.queryByText(/MILESTONE DETAIL mu-1/)).not.toBeInTheDocument()
    );
    expect(screen.getByText(/Select an item to start reviewing/i)).toBeInTheDocument();
  });

  it("never touches the URL hash when syncSelectionToHash is disabled (dashboard host owns it)", () => {
    const pushSpy = vi.spyOn(window.history, "pushState");
    const replaceSpy = vi.spyOn(window.history, "replaceState");
    render(<ReviewerInboxPage community={community} syncSelectionToHash={false} />);

    fireEvent.click(screen.getByRole("button", { name: /Milestone 1/i }));

    expect(pushSpy).not.toHaveBeenCalled();
    expect(replaceSpy).not.toHaveBeenCalled();
    expect(window.location.hash).toBe("");
    // Selection is still pure component state — the detail renders.
    expect(screen.getByText(/MILESTONE DETAIL mu-1/)).toBeInTheDocument();
  });
});

describe("ReviewerInboxPage reviewer defaults and search", () => {
  const waiting: InboxItem = { ...milestone(3), bucket: "waiting", title: "Community garden" };

  beforeEach(() => {
    mockItems = [milestone(1), waiting];
    filterState.isAdmin = false;
    filterState.params = {};
    filterState.feedArgs = [];
    window.history.replaceState({}, "", "/community/octant/manage/action-items");
  });

  it("opens on the items waiting on the reviewer when the URL has no filter", () => {
    render(<ReviewerInboxPage community={community} />);

    expect(screen.getByText("Milestone 1")).toBeInTheDocument();
    expect(screen.queryByText("Community garden")).not.toBeInTheDocument();
    expect(filterState.feedArgs.at(-1)).toMatchObject({ bucket: "action", scope: null });
  });

  it("asks the server for the program-wide list with the URL filters", () => {
    filterState.params = { programId: "prog-1", kind: "milestone", scope: "program" };
    render(<ReviewerInboxPage community={community} />);

    expect(screen.getByText("Milestone 1")).toBeInTheDocument();
    expect(screen.queryByText("Community garden")).not.toBeInTheDocument();
    expect(filterState.feedArgs.at(-1)).toMatchObject({
      scope: "program",
      kind: "milestone",
      bucket: "action",
      programId: "prog-1",
    });
  });

  it("asks for every program in one call when the scope has no program", () => {
    filterState.params = { scope: "program" };
    render(<ReviewerInboxPage community={community} />);

    expect(filterState.feedArgs.at(-1)).toMatchObject({ scope: "program", programId: null });
  });

  it("shows every stage when the URL asks for the all view", () => {
    filterState.params = { view: "all", programId: "prog-1" };
    render(<ReviewerInboxPage community={community} />);

    expect(screen.getByText("Milestone 1")).toBeInTheDocument();
    expect(screen.getByText("Community garden")).toBeInTheDocument();
    expect(filterState.feedArgs.at(-1)).toMatchObject({ bucket: null });
  });

  it("searches every reviewer program on the server and pauses the dropdown filters", async () => {
    filterState.params = { kind: "application", programId: "prog-1" };
    mockItems = [
      { ...milestone(4), bucket: "done", title: "Garden beds", programId: "prog-2" },
      { ...milestone(5), title: "Solar panels" },
    ];
    render(<ReviewerInboxPage community={community} />);

    fireEvent.change(screen.getByRole("searchbox", { name: "Search action items" }), {
      target: { value: "garden" },
    });

    expect(await screen.findByText("Garden beds")).toBeInTheDocument();
    expect(screen.queryByText("Solar panels")).not.toBeInTheDocument();
    expect(screen.getByText(/1 result in all your programs · filters paused/)).toBeInTheDocument();
    expect(filterState.feedArgs.at(-1)).toMatchObject({
      applicationFilters: expect.objectContaining({ search: "garden" }),
      scope: "program",
      kind: null,
      bucket: null,
      programId: null,
    });
  });
});
