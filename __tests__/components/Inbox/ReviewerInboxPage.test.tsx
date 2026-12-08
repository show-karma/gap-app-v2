import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ReviewerInboxPage } from "@/components/Inbox/ReviewerInboxPage";
import type { InboxItem, InboxStats } from "@/components/Inbox/types";
import type { Community } from "@/types/v2/community";

type UrlUpdate = Record<string, string | null>;

const url = vi.hoisted(() => {
  let params: Record<string, string> = {};
  const listeners = new Set<() => void>();
  const calls: Array<{ update: Record<string, string | null>; history?: string }> = [];
  const notify = () => {
    for (const listener of listeners) listener();
  };
  return {
    calls,
    get: () => params,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    load: (next: Record<string, string>) => {
      params = { ...next };
      calls.length = 0;
      notify();
    },
    navigate: (next: Record<string, string>) => {
      params = { ...next };
      notify();
    },
    set: (update: Record<string, string | null>, options?: { history?: string }) => {
      calls.push({ update, history: options?.history });
      const next = { ...params };
      for (const [key, value] of Object.entries(update)) {
        if (value == null) delete next[key];
        else next[key] = value;
      }
      params = next;
      notify();
    },
  };
});

const filterState = vi.hoisted(() => ({
  isAdmin: false,
  feedArgs: [] as import("@/components/Inbox/useInboxFeed").UseInboxFeedOptions[],
  restored: undefined as import("@/components/Inbox/types").InboxItem | undefined,
  restoreArgs: [] as unknown[][],
}));

vi.mock("nuqs", async () => {
  const React = await import("react");
  const useParams = () => React.useSyncExternalStore(url.subscribe, url.get, url.get);
  return {
    parseAsString: {},
    useQueryState: (key: string) => {
      const params = useParams();
      return [
        params[key] ?? null,
        (value: string | null, options?: { history?: string }) =>
          url.set({ [key]: value }, options),
      ] as const;
    },
    useQueryStates: (keys: Record<string, unknown>) => {
      const params = useParams();
      const value = Object.fromEntries(Object.keys(keys).map((key) => [key, params[key] ?? null]));
      return [
        value,
        (update: UrlUpdate, options?: { history?: string }) => url.set(update, options),
      ];
    },
  };
});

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
  useIsReviewerType: () => true,
}));

vi.mock("@/hooks/communities/useCommunityAdminAccess", () => ({
  useCommunityAdminAccess: () => ({ hasAccess: filterState.isAdmin, isLoading: false }),
}));

const baseStats: InboxStats = {
  action: 2,
  waiting: 1,
  done: 0,
  overdue: 0,
  applications: 0,
  milestones: 3,
  pastDue: 2,
};
let mockStats: InboxStats = baseStats;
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

vi.mock("@/components/Inbox/useRestoredInboxItem", () => ({
  useRestoredInboxItem: (...args: unknown[]) => {
    filterState.restoreArgs.push(args);
    return { item: filterState.restored, failed: false };
  },
}));

vi.mock("@/hooks/usePermissions", () => ({
  useReviewerPrograms: () => ({ programs: [], isLoading: false }),
}));
vi.mock("@/hooks/usePrograms", () => ({
  useCommunityPrograms: () => ({ data: [] }),
}));

vi.mock("@/components/Inbox/InboxMilestoneDetail", () => ({
  InboxMilestoneDetail: ({
    milestoneUid,
    panelTab,
    onPanelTabChange,
  }: {
    milestoneUid: string;
    panelTab?: string | null;
    onPanelTabChange?: (tab: string | null) => void;
  }) => (
    <div>
      MILESTONE DETAIL {milestoneUid} TAB {panelTab ?? "default"}
      {onPanelTabChange && (
        <button type="button" onClick={() => onPanelTabChange("comments")}>
          open comments tab
        </button>
      )}
    </div>
  ),
}));
vi.mock("@/components/Inbox/InboxApplicationDetail", () => ({
  InboxApplicationDetail: ({
    item,
    onReviewMilestone,
    panelTab,
  }: {
    item: InboxItem;
    onReviewMilestone?: unknown;
    panelTab?: string | null;
  }) => (
    <div>
      APPLICATION DETAIL {item.id}
      {onReviewMilestone ? " CAN VERIFY MILESTONES" : ""}
      {panelTab ? ` PANEL ${panelTab}` : ""}
    </div>
  ),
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

const lastCall = () => url.calls.at(-1);

beforeEach(() => {
  mockItems = [milestone(1), milestone(2)];
  mockStats = baseStats;
  filterState.isAdmin = false;
  filterState.feedArgs = [];
  filterState.restored = undefined;
  filterState.restoreArgs = [];
  url.load({});
  window.history.replaceState({}, "", "/community/octant/manage/action-items");
});

describe("ReviewerInboxPage open item ↔ URL", () => {
  it("offers the pending milestone filter to admins", () => {
    filterState.isAdmin = true;
    render(<ReviewerInboxPage community={community} />);

    fireEvent.click(screen.getByRole("button", { name: /^Filters/ }));
    fireEvent.click(screen.getByRole("button", { name: /filter by stage/i }));
    fireEvent.click(screen.getByText("Has open notes"));

    expect(url.get().pendingActionItems).toBe("true");
  });

  it("pushes the item into the URL when opening the first item so Back closes the panel", () => {
    render(<ReviewerInboxPage community={community} />);

    fireEvent.click(screen.getByRole("button", { name: /Milestone 1/i }));

    expect(lastCall()).toEqual({
      update: {
        item: "m-1",
        itemProject: "proj-1",
        itemProgram: "prog-1",
        panel: null,
        tab: null,
        mode: null,
      },
      history: "push",
    });
    expect(screen.getByText(/MILESTONE DETAIL mu-1/)).toBeInTheDocument();
  });

  it("replaces the entry when switching items so the history stack isn't spammed", () => {
    render(<ReviewerInboxPage community={community} />);

    fireEvent.click(screen.getByRole("button", { name: /Milestone 1/i }));
    fireEvent.click(screen.getByRole("button", { name: /Milestone 2/i }));

    expect(url.calls.filter((call) => call.history === "push")).toHaveLength(1);
    expect(lastCall()?.history).toBe("replace");
    expect(url.get().item).toBe("m-2");
  });

  it("closes the panel when Back removes the item param", () => {
    render(<ReviewerInboxPage community={community} />);
    fireEvent.click(screen.getByRole("button", { name: /Milestone 1/i }));

    act(() => url.navigate({}));

    expect(screen.queryByText(/MILESTONE DETAIL mu-1/)).not.toBeInTheDocument();
    expect(screen.getByText(/Select an item to start reviewing/i)).toBeInTheDocument();
  });

  it("reopens the item named in the URL", () => {
    url.load({ item: "m-2", itemProject: "proj-2", itemProgram: "prog-1" });

    render(<ReviewerInboxPage community={community} />);

    expect(screen.getByText(/MILESTONE DETAIL mu-2/)).toBeInTheDocument();
  });

  it("restores an item that is not on the loaded page", () => {
    url.load({ item: "APP-9" });
    filterState.restored = {
      id: "APP-9",
      kind: "application",
      bucket: "done",
      status: "approved",
      title: "Far away",
      programId: "prog-2",
      activitySort: 0,
      referenceNumber: "APP-9",
    };

    render(<ReviewerInboxPage community={community} />);

    expect(filterState.restoreArgs.at(-1)?.[0]).toEqual({ kind: "application", id: "APP-9" });
    expect(screen.getByText(/APPLICATION DETAIL APP-9/)).toBeInTheDocument();
  });

  it("restores the detail tab and writes tab changes with replace", () => {
    url.load({ item: "m-1", itemProject: "proj-1", itemProgram: "prog-1", panel: "ai" });
    render(<ReviewerInboxPage community={community} />);

    expect(screen.getByText(/TAB ai/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "open comments tab" }));

    expect(lastCall()).toEqual({ update: { panel: "comments" }, history: "replace" });
  });

  it("moves a legacy #review- link into the item param", () => {
    window.history.replaceState({}, "", "/community/octant/manage/action-items#review-m-2");

    render(<ReviewerInboxPage community={community} />);

    expect(screen.getByText(/MILESTONE DETAIL mu-2/)).toBeInTheDocument();
    expect(url.get()).toMatchObject({ item: "m-2", itemProject: "proj-2", itemProgram: "prog-1" });
  });

  it("keeps the #review- hash and no item param for admins", () => {
    filterState.isAdmin = true;
    window.history.replaceState({}, "", "/community/octant/manage/action-items#review-m-2");

    render(<ReviewerInboxPage community={community} />);
    fireEvent.click(screen.getByRole("button", { name: /Milestone 1/i }));

    expect(window.location.hash).toBe("#review-m-1");
    expect(url.calls.filter((call) => "item" in call.update)).toHaveLength(0);
  });

  it("opens an application from the item param for admins, even outside their queue", () => {
    filterState.isAdmin = true;
    url.load({ item: "APP-9", panel: "application", tab: "milestones" });
    filterState.restored = {
      id: "APP-9",
      kind: "application",
      bucket: "done",
      status: "approved",
      title: "Far away",
      programId: "prog-2",
      activitySort: 0,
      referenceNumber: "APP-9",
    };

    render(<ReviewerInboxPage community={community} />);

    expect(filterState.restoreArgs.at(-1)?.[0]).toEqual({ kind: "application", id: "APP-9" });
    expect(
      screen.getByText(/APPLICATION DETAIL APP-9 CAN VERIFY MILESTONES PANEL application/)
    ).toBeInTheDocument();
    expect(url.get()).toMatchObject({ item: "APP-9", panel: "application", tab: "milestones" });
  });

  it("returns an admin to the #review- hash when they pick a queue item after an item link", () => {
    filterState.isAdmin = true;
    url.load({ item: "APP-9", tab: "milestones" });

    render(<ReviewerInboxPage community={community} />);
    fireEvent.click(screen.getByRole("button", { name: /Milestone 1/i }));

    expect(window.location.hash).toBe("#review-m-1");
    expect(url.get().item).toBeUndefined();
    expect(url.get().tab).toBeUndefined();
    expect(screen.getByText(/MILESTONE DETAIL mu-1/)).toBeInTheDocument();
  });

  it("never touches the URL when syncSelectionToHash is disabled (dashboard host owns it)", () => {
    render(<ReviewerInboxPage community={community} syncSelectionToHash={false} />);

    fireEvent.click(screen.getByRole("button", { name: /Milestone 1/i }));

    expect(url.calls).toHaveLength(0);
    expect(screen.getByText(/MILESTONE DETAIL mu-1/)).toBeInTheDocument();
  });
});

describe("ReviewerInboxPage filters ↔ URL", () => {
  const waiting: InboxItem = { ...milestone(3), bucket: "waiting", title: "Community garden" };

  beforeEach(() => {
    mockItems = [milestone(1), waiting];
  });

  it("opens on the items waiting on the reviewer when the URL has no filter", () => {
    render(<ReviewerInboxPage community={community} />);

    expect(screen.getByText("Milestone 1")).toBeInTheDocument();
    expect(screen.queryByText("Community garden")).not.toBeInTheDocument();
    expect(filterState.feedArgs.at(-1)).toMatchObject({ bucket: "action", scope: null });
    expect(url.calls).toHaveLength(0);
  });

  it("asks the server for the program-wide list with the URL filters", () => {
    url.load({ programId: "prog-1", kind: "milestone", scope: "program" });
    render(<ReviewerInboxPage community={community} />);

    expect(filterState.feedArgs.at(-1)).toMatchObject({
      scope: "program",
      kind: "milestone",
      bucket: "action",
      programId: "prog-1",
    });
  });

  it("restores the stage, sort and search from the URL", () => {
    url.load({ view: "waiting", sort: "recent", q: "garden" });
    render(<ReviewerInboxPage community={community} />);

    expect(screen.getByRole("searchbox", { name: "Search action items" })).toHaveValue("garden");
    expect(filterState.feedArgs.at(-1)).toMatchObject({
      applicationFilters: expect.objectContaining({ search: "garden" }),
      bucket: null,
    });
    expect(screen.getByText("Community garden")).toBeInTheDocument();
  });

  it("counts the program drafts the server lists under All", () => {
    mockStats = { ...baseStats, drafts: 2 };
    render(<ReviewerInboxPage community={community} />);

    expect(screen.getByRole("tab", { name: /^All\s*5$/ })).toBeInTheDocument();
  });

  it("shows every stage when the URL asks for the all view", () => {
    url.load({ view: "all", programId: "prog-1" });
    render(<ReviewerInboxPage community={community} />);

    expect(screen.getByText("Milestone 1")).toBeInTheDocument();
    expect(screen.getByText("Community garden")).toBeInTheDocument();
    expect(filterState.feedArgs.at(-1)).toMatchObject({ bucket: null });
  });

  it("writes a stage change to view with replace and keeps the default implicit", () => {
    render(<ReviewerInboxPage community={community} />);

    fireEvent.click(screen.getByRole("tab", { name: /In progress/i }));
    expect(lastCall()).toEqual({ update: { view: "waiting" }, history: "replace" });

    fireEvent.click(screen.getByRole("tab", { name: /Waiting on you/i }));
    expect(lastCall()).toEqual({ update: { view: null }, history: "replace" });
  });

  it("writes the search to q once typing settles, with replace", () => {
    vi.useFakeTimers();
    try {
      render(<ReviewerInboxPage community={community} />);
      const box = screen.getByRole("searchbox", { name: "Search action items" });

      fireEvent.change(box, { target: { value: "gar" } });
      fireEvent.change(box, { target: { value: "garden" } });
      expect(url.calls.filter((call) => "q" in call.update)).toHaveLength(0);

      act(() => {
        vi.advanceTimersByTime(400);
      });

      expect(url.calls.filter((call) => "q" in call.update)).toEqual([
        { update: { q: "garden" }, history: "replace" },
      ]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("searches every reviewer program on the server and pauses the dropdown filters", () => {
    url.load({ kind: "application", programId: "prog-1", q: "garden" });
    mockItems = [
      { ...milestone(4), bucket: "done", title: "Garden beds", programId: "prog-2" },
      { ...milestone(5), title: "Solar panels" },
    ];
    render(<ReviewerInboxPage community={community} />);

    expect(screen.getByText("Garden beds")).toBeInTheDocument();
    expect(screen.queryByText("Solar panels")).not.toBeInTheDocument();
    expect(screen.getByText(/1 result in all your programs · filters paused/)).toBeInTheDocument();
    expect(filterState.feedArgs.at(-1)).toMatchObject({
      scope: "program",
      kind: null,
      bucket: null,
      programId: null,
    });
  });
});

describe("ReviewerInboxPage admin filters ↔ URL", () => {
  beforeEach(() => {
    filterState.isAdmin = true;
  });

  it("opens the admin queue unfiltered, by next follow-up, when the URL has no filter", () => {
    render(<ReviewerInboxPage community={community} />);

    expect(filterState.feedArgs.at(-1)).toMatchObject({
      attention: null,
      kind: null,
      programId: null,
      projectUid: null,
      pendingActionItems: false,
      inboxSort: "follow_up_date",
    });
    expect(url.calls).toHaveLength(0);
  });

  it("restores the stage, type, program, project, notes and order from the URL", () => {
    url.load({
      stage: "pending_review",
      kind: "application",
      programId: "prog-1",
      projectUid: "proj-1",
      sort: "priority",
    });
    render(<ReviewerInboxPage community={community} />);

    expect(filterState.feedArgs.at(-1)).toMatchObject({
      attention: "pending_review",
      kind: "application",
      programId: "prog-1",
      projectUid: "proj-1",
      inboxSort: "priority",
    });
  });

  it("restores the open notes filter from the URL", () => {
    url.load({ pendingActionItems: "true" });
    render(<ReviewerInboxPage community={community} />);

    expect(filterState.feedArgs.at(-1)).toMatchObject({ pendingActionItems: true });
  });

  it("ignores stage, type and order values it does not know", () => {
    url.load({ stage: "bogus", kind: "grant", sort: "loudest" });
    render(<ReviewerInboxPage community={community} />);

    expect(filterState.feedArgs.at(-1)).toMatchObject({
      attention: null,
      kind: null,
      inboxSort: "follow_up_date",
    });
  });

  it("writes a stage tab change to stage with replace", () => {
    render(<ReviewerInboxPage community={community} />);

    fireEvent.click(screen.getByRole("tab", { name: /Milestone overdue/ }));

    expect(url.calls).toContainEqual({ update: { stage: "past_due" }, history: "replace" });
    expect(filterState.feedArgs.at(-1)).toMatchObject({ attention: "past_due" });
  });

  it("writes an order change to sort with replace and keeps the default implicit", () => {
    render(<ReviewerInboxPage community={community} />);

    fireEvent.click(screen.getByRole("button", { name: /^Filters/ }));
    fireEvent.click(screen.getByRole("button", { name: "Priority" }));
    expect(lastCall()).toEqual({ update: { sort: "priority" }, history: "replace" });

    fireEvent.click(screen.getByRole("button", { name: "Next follow-up" }));
    expect(lastCall()).toEqual({ update: { sort: null }, history: "replace" });
  });

  it("drops a stage from the other stream when the type changes", () => {
    url.load({ stage: "past_due" });
    render(<ReviewerInboxPage community={community} />);

    fireEvent.click(screen.getByRole("button", { name: /^Filters/ }));
    fireEvent.click(screen.getByRole("button", { name: "Filter by type: All types" }));
    fireEvent.click(screen.getByRole("option", { name: /^Applications/ }));

    expect(url.get()).toEqual({ kind: "application" });
  });
});

describe("ReviewerInboxPage reviewer filters ↔ URL", () => {
  it("ignores an admin stage or order in the URL", () => {
    url.load({ stage: "pending_review", sort: "priority" });
    render(<ReviewerInboxPage community={community} />);

    expect(filterState.feedArgs.at(-1)).toMatchObject({ attention: null });
  });

  it("writes the type, scope and order to the URL with replace", () => {
    render(<ReviewerInboxPage community={community} />);

    fireEvent.click(screen.getByRole("button", { name: /^Filters/ }));
    fireEvent.click(screen.getByRole("button", { name: "Filter by type: All types" }));
    fireEvent.click(screen.getByRole("option", { name: /^Approved Projects/ }));
    expect(url.calls).toContainEqual({ update: { kind: "milestone" }, history: "replace" });

    fireEvent.click(screen.getByRole("button", { name: /All in program/ }));
    expect(url.calls).toContainEqual({ update: { scope: "program" }, history: "replace" });

    fireEvent.click(screen.getByRole("button", { name: /Most recent/ }));
    expect(url.calls).toContainEqual({ update: { sort: "recent" }, history: "replace" });
  });
});
