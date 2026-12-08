"use client";

import { MagnifyingGlassIcon } from "@heroicons/react/20/solid";
import { parseAsString, useQueryState, useQueryStates } from "nuqs";
import pluralize from "pluralize";
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/Utilities/Button";
import { Spinner } from "@/components/Utilities/Spinner";
import { Button as FilterButton } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCommunityAdminAccess } from "@/hooks/communities/useCommunityAdminAccess";
import { useAuth } from "@/hooks/useAuth";
import { useReviewerPrograms } from "@/hooks/usePermissions";
import { useCommunityPrograms } from "@/hooks/usePrograms";
import { AccessDenied } from "@/src/components/ui/AccessDenied";
import {
  useIsReviewerType,
  usePermissionContext,
} from "@/src/core/rbac/context/permission-context";
import { ReviewerType } from "@/src/core/rbac/types";
import type { InboxKindFilter as InboxKind, ReviewerInboxSort } from "@/types/funding-platform";
import type { Community } from "@/types/v2/community";
import type { MilestoneStatusEntry } from "@/types/whitelabel-entities";
import { normalizeProgramId } from "@/utilities/normalizeProgramId";
import { cn } from "@/utilities/tailwind";
import { isApplicationReason, parseQueueFilter } from "./attentionMeta";
import { CommunityActionItemsView } from "./CommunityActionItemsView";
import { InboxApplicationDetail } from "./InboxApplicationDetail";
import {
  InboxAttentionFilter,
  type InboxStageFilterValue,
  OPEN_NOTES_FILTER,
} from "./InboxAttentionFilter";
import { InboxExportCsvButton } from "./InboxExportCsvButton";
import { InboxFiltersMenu } from "./InboxFiltersMenu";
import { InboxHeader } from "./InboxHeader";
import { InboxKindFilter } from "./InboxKindFilter";
import { InboxList, type InboxKindFilter as ListKindFilter } from "./InboxList";
import { InboxMilestoneDetail } from "./InboxMilestoneDetail";
import { InboxProgramFilter } from "./InboxProgramFilter";
import { InboxProjectFilter } from "./InboxProjectFilter";
import {
  InboxSegmentedControl,
  type InboxSegmentOption,
  InboxSortControl,
} from "./InboxSortControl";
import { InboxTabs, InboxViewTabs } from "./InboxViewTabs";
import { subscribeOpenNote } from "./noteNavigation";
import { type ReviewerScope, type ReviewerSort, sortReviewerItems } from "./reviewerFilters";
import {
  bucketFromView,
  itemToParams,
  LEGACY_REVIEW_HASH_PREFIX,
  parseItemParams,
  REVIEWER_SEARCH_PARAM,
  searchToParam,
  sortFromParam,
  sortToParam,
  viewFromBucket,
} from "./reviewerUrlState";
import { BUCKET_META, BUCKET_RANK } from "./statusToBucket";
import type { InboxItem, ReviewBucket } from "./types";
import { useInboxFeed } from "./useInboxFeed";
import { useRestoredInboxItem } from "./useRestoredInboxItem";

const INBOX_PAGE_SIZE = 25;

const SCOPE_OPTIONS: InboxSegmentOption<ReviewerScope>[] = [
  { key: "mine", label: "Assigned to me" },
  { key: "program", label: "All in program" },
];

const REVIEWER_SORT_OPTIONS: InboxSegmentOption<ReviewerSort>[] = [
  { key: "priority", label: "Priority", hint: "Waiting on you first, then in progress" },
  { key: "recent", label: "Most recent", hint: "Latest activity first" },
];

const ORDERED_BUCKETS: ReviewBucket[] = (Object.keys(BUCKET_META) as ReviewBucket[]).sort(
  (a, b) => BUCKET_RANK[a] - BUCKET_RANK[b]
);

/** How far "open this note" will page through the queue looking for its item. */
const FIND_LIMIT_MAX = 500;
const SEARCH_DEBOUNCE_MS = 300;

const ITEM_QUERY_KEYS = {
  item: parseAsString,
  itemProject: parseAsString,
  itemProgram: parseAsString,
  panel: parseAsString,
  tab: parseAsString,
  mode: parseAsString,
};

const CLOSED_ITEM_QUERY = {
  item: null,
  itemProject: null,
  itemProgram: null,
  panel: null,
  tab: null,
  mode: null,
};

function reviewerEmptyMessage(
  programScope: boolean,
  programId: string | null,
  programCount: number
): string {
  if (!programScope) return "Nothing assigned to you yet. New reviews will appear here.";
  if (programId) return "This program has no applications or milestones to review yet.";
  if (programCount === 0) return "You are not a reviewer of any program in this community yet.";
  return "Your programs have no applications or milestones to review yet.";
}

function readLegacyHashId(): string | null {
  const hash = readLegacyHash();
  return hash ? decodeURIComponent(hash.slice(LEGACY_REVIEW_HASH_PREFIX.length)) || null : null;
}

function readLegacyHash(): string {
  if (typeof window === "undefined") return "";
  const { hash } = window.location;
  return hash.startsWith(LEGACY_REVIEW_HASH_PREFIX) ? hash : "";
}

interface ReviewerInboxPageProps {
  community: Community;
  /**
   * Optional placeholder shown while permissions resolve, in place of the
   * default centered spinner. Lets a host (e.g. the dashboard drill-in) supply
   * a themed skeleton so the loading state doesn't jump.
   */
  loadingSlot?: ReactNode;
  syncSelectionToHash?: boolean;
}

interface InboxAccess {
  /** Fetch the application review stream. */
  includeApplications: boolean;
  /** Fetch the milestone stream. */
  includeMilestones: boolean;
  /** The caller may see this page at all. */
  isAuthorized: boolean;
  /** Permission resolution is still in flight — render a placeholder. */
  isCheckingPermissions: boolean;
  /**
   * RESOLVED community-admin access. Distinct from a bare `hasAccess`, which is
   * false while the check is in flight — gating the admin UI on the raw flag
   * would flash the reviewer layout in before the admin one.
   */
  isCommunityAdmin: boolean;
}

/**
 * Resolves what this caller may see in the inbox. Extracted from the page
 * component so the tri-state permission logic lives in one place and reads
 * independently of the rendering.
 */
function useInboxAccess(community: Community): InboxAccess {
  const { authenticated, ready } = useAuth();
  const { isLoading: isRbacLoading } = usePermissionContext();
  const { hasAccess, isLoading: isAdminLoading } = useCommunityAdminAccess(community?.uid);
  const isProgramReviewer = useIsReviewerType(ReviewerType.PROGRAM);
  const isMilestoneReviewer = useIsReviewerType(ReviewerType.MILESTONE);

  return {
    includeApplications: hasAccess || isProgramReviewer,
    includeMilestones: hasAccess || isMilestoneReviewer,
    isAuthorized: authenticated && (hasAccess || isProgramReviewer || isMilestoneReviewer),
    isCheckingPermissions: !ready || isRbacLoading || isAdminLoading,
    isCommunityAdmin: hasAccess && !isAdminLoading,
  };
}

const URL_REPLACE = { history: "replace" } as const;

export function ReviewerInboxPage({
  community,
  loadingSlot,
  syncSelectionToHash = true,
}: ReviewerInboxPageProps) {
  const communityId = community?.details?.slug || community?.uid || "";
  const {
    includeApplications,
    includeMilestones,
    isAuthorized,
    isCheckingPermissions,
    isCommunityAdmin,
  } = useInboxAccess(community);

  // Community admins get the community-wide milestone queue in the SAME list,
  // with a stage filter. The server decides scope from the authenticated
  // caller — this flag only drives what the page renders, never what it is
  // allowed to see.
  const [stageParam, setStageParam] = useQueryState("stage");
  const attentionFilter = isCommunityAdmin ? parseQueueFilter(stageParam) : null;
  // Admins work the queue as a chase list, so it opens by next follow-up.
  const [limit, setLimit] = useState(INBOX_PAGE_SIZE);
  const [kindParam, setKindParam] = useQueryState("kind");
  const queueKind: InboxKind | null =
    kindParam === "application" || kindParam === "milestone" ? kindParam : null;
  const [programId, setProgramId] = useQueryState("programId");
  const [projectUid, setProjectUid] = useQueryState("projectUid");
  const [pendingParam, setPendingParam] = useQueryState("pendingActionItems");
  const pendingActionItems = pendingParam === "true";
  const [viewParam, setViewParam] = useQueryState("view");
  const showActionItems = isCommunityAdmin && syncSelectionToHash && viewParam === "actions";
  const [scopeParam, setScopeParam] = useQueryState("scope");
  const reviewerScope: ReviewerScope = scopeParam === "program" ? "program" : "mine";
  const reviewerBucket = bucketFromView(viewParam);
  const [sortParam, setSortParam] = useQueryState("sort");
  const reviewerSort = sortFromParam(sortParam);
  const inboxSort: ReviewerInboxSort = sortParam === "priority" ? "priority" : "follow_up_date";
  const [searchParam, setSearchParam] = useQueryState(REVIEWER_SEARCH_PARAM);
  const [searchInput, setSearchInput] = useState(() => searchParam ?? "");
  const searchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(searchTimer.current), []);
  const handleSearchChange = useCallback(
    (value: string) => {
      setSearchInput(value);
      clearTimeout(searchTimer.current);
      searchTimer.current = setTimeout(
        () => void setSearchParam(searchToParam(value), URL_REPLACE),
        SEARCH_DEBOUNCE_MS
      );
    },
    [setSearchParam]
  );
  const handleBucketChange = useCallback(
    (bucket: ReviewBucket | null) => void setViewParam(viewFromBucket(bucket), URL_REPLACE),
    [setViewParam]
  );
  const handleReviewerSortChange = useCallback(
    (sort: ReviewerSort) => void setSortParam(sortToParam(sort), URL_REPLACE),
    [setSortParam]
  );
  const reviewerSearch = isCommunityAdmin ? "" : (searchParam ?? "").trim();
  const isSearching = reviewerSearch !== "";
  const showProgramScope = !isCommunityAdmin && reviewerScope === "program";
  const usesProgramScope = showProgramScope || isSearching;

  const feed = useInboxFeed({
    communityId,
    includeApplications: includeApplications && !showActionItems,
    includeMilestones: includeMilestones && !showActionItems,
    applicationFilters: { limit, ...(reviewerSearch ? { search: reviewerSearch } : {}) },
    attention: attentionFilter,
    kind: isSearching ? null : queueKind,
    bucket: isCommunityAdmin || isSearching ? null : reviewerBucket,
    scope: usesProgramScope ? "program" : null,
    programId: isSearching ? null : programId,
    projectUid: isSearching ? null : projectUid,
    pendingActionItems,
    inboxSort,
  });
  const { programs: reviewerPrograms } = useReviewerPrograms({
    enabled: !isCommunityAdmin && isAuthorized,
  });
  const reviewerProgramIds = useMemo(() => {
    const ids = new Set<string>();
    for (const program of reviewerPrograms ?? []) {
      if (
        program.communityUID === community?.uid ||
        program.communitySlug === community?.details?.slug
      ) {
        ids.add(normalizeProgramId(program.programId));
      }
    }
    for (const item of feed.items) {
      if (item.programId) ids.add(normalizeProgramId(item.programId));
    }
    return [...ids].sort();
  }, [reviewerPrograms, community?.uid, community?.details?.slug, feed.items]);
  const { items, stats, totalCount, isLoading, isFetching, error, refetch } = feed;
  const listTotal = totalCount ?? undefined;
  const { data: communityPrograms } = useCommunityPrograms(communityId);
  const programNames = useMemo(
    () =>
      new Map(
        (communityPrograms ?? []).map((program) => [
          normalizeProgramId(program.programId),
          program.metadata?.title || program.name || "",
        ])
      ),
    [communityPrograms]
  );
  const listItems = useMemo(
    () =>
      isCommunityAdmin
        ? items
        : sortReviewerItems(items, isSearching ? sortFromParam(null) : reviewerSort).map(
            (item) => ({
              ...item,
              programName: programNames.get(normalizeProgramId(item.programId)) || item.subtitle,
            })
          ),
    [isCommunityAdmin, items, isSearching, reviewerSort, programNames]
  );
  const [openedMilestone, setOpenedMilestone] = useState<InboxItem | null>(null);

  const feedTotal = stats.action + stats.waiting + stats.done + (stats.drafts ?? 0);
  const bucketLabels: Record<ReviewBucket, string> = {
    action: BUCKET_META.action.label,
    waiting: BUCKET_META.waiting.label,
    done: BUCKET_META.done.label,
  };

  const hasBothRoles = includeApplications && includeMilestones;

  const itemQuerySync = syncSelectionToHash && !isCommunityAdmin && !isCheckingPermissions;
  const adminHashSync = syncSelectionToHash && isCommunityAdmin;
  const [itemQuery, setItemQuery] = useQueryStates(ITEM_QUERY_KEYS, URL_REPLACE);
  const [legacyHash, setLegacyHash] = useState(() => (syncSelectionToHash ? readLegacyHash() : ""));
  const [adminHashId, setAdminHashId] = useState<string | null>(() =>
    syncSelectionToHash ? readLegacyHashId() : null
  );
  const {
    item: itemParam,
    itemProject: itemProjectParam,
    itemProgram: itemProgramParam,
  } = itemQuery;
  const selectedRef = useMemo(() => {
    const params = {
      item: itemParam,
      itemProject: itemProjectParam,
      itemProgram: itemProgramParam,
    };
    if (itemQuerySync) return parseItemParams(params, legacyHash);
    if (adminHashSync && itemParam) return parseItemParams(params);
    return null;
  }, [itemQuerySync, adminHashSync, itemParam, itemProjectParam, itemProgramParam, legacyHash]);
  const isAdminItemLink = adminHashSync && selectedRef != null;
  const [localSelectedId, setLocalSelectedId] = useState<string | null>(null);
  const selectedId = itemQuerySync
    ? (selectedRef?.id ?? null)
    : adminHashSync
      ? (selectedRef?.id ?? adminHashId)
      : localSelectedId;
  const [kindFilter, setKindFilter] = useState<ListKindFilter>("all");
  const selectedIdRef = useRef(selectedId);
  selectedIdRef.current = selectedId;
  /** A filter change asked for the first item of the incoming list. */
  const autoSelectPending = useRef(false);
  const detailRef = useRef<HTMLElement>(null);

  const selectItem = useCallback(
    (target: InboxItem | string, options?: { replace?: boolean }) => {
      const id = typeof target === "string" ? target : target.id;
      const replace = options?.replace ?? selectedIdRef.current != null;
      if (adminHashSync) {
        const url = new URL(window.location.href);
        url.hash = `${LEGACY_REVIEW_HASH_PREFIX}${encodeURIComponent(id)}`;
        if (replace) window.history.replaceState({}, "", url.toString());
        else window.history.pushState({}, "", url.toString());
        setAdminHashId(id);
        if (itemParam) void setItemQuery(CLOSED_ITEM_QUERY, URL_REPLACE);
        return;
      }
      if (!syncSelectionToHash) {
        setLocalSelectedId(id);
        return;
      }
      void setItemQuery(
        {
          ...CLOSED_ITEM_QUERY,
          ...(typeof target === "string" ? { item: target } : itemToParams(target)),
        },
        { history: replace ? "replace" : "push" }
      );
    },
    [adminHashSync, syncSelectionToHash, setItemQuery, itemParam]
  );

  useEffect(() => {
    if (!adminHashSync) return;
    const sync = () => setAdminHashId(readLegacyHashId());
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, [adminHashSync]);

  const handlePanelTabChange = useCallback(
    (panel: string | null) => void setItemQuery({ panel }, URL_REPLACE),
    [setItemQuery]
  );

  const handleSelect = useCallback(
    (id: string) => {
      selectItem(listItems.find((item) => item.id === id) ?? id);
      // Below the two-column breakpoint the detail sits under the whole list.
      if (!window.matchMedia("(min-width: 1280px)").matches) {
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        requestAnimationFrame(() => {
          const detail = detailRef.current;
          if (detail && typeof detail.scrollIntoView === "function") {
            detail.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
          }
        });
      }
    },
    [selectItem, listItems]
  );

  // A stage filter or sort change both yield a new page-one list: drop a
  // selection the new list may no longer contain, so the URL hash never points
  // at a hidden item.
  const resetToNewList = useCallback(() => {
    setLimit(INBOX_PAGE_SIZE);
    autoSelectPending.current = true;
    if (selectedIdRef.current == null) return;
    if (adminHashSync) {
      const url = new URL(window.location.href);
      url.hash = "";
      window.history.replaceState({}, "", url.toString());
      setAdminHashId(null);
      if (itemParam) void setItemQuery(CLOSED_ITEM_QUERY, URL_REPLACE);
    } else if (syncSelectionToHash) {
      void setItemQuery(CLOSED_ITEM_QUERY, URL_REPLACE);
    } else {
      setLocalSelectedId(null);
    }
  }, [adminHashSync, syncSelectionToHash, setItemQuery, itemParam]);

  // "Has open notes" lives in the stage menu but is a different server
  // parameter, so the menu's value is derived from both pieces of state.
  const stageFilterValue: InboxStageFilterValue | null = pendingActionItems
    ? OPEN_NOTES_FILTER
    : attentionFilter;

  const handleAttentionChange = useCallback(
    (value: InboxStageFilterValue | null) => {
      if (value === OPEN_NOTES_FILTER) {
        void setStageParam(null, URL_REPLACE);
        void setPendingParam("true", URL_REPLACE);
      } else {
        void setStageParam(value, URL_REPLACE);
        void setPendingParam(null, URL_REPLACE);
      }
      resetToNewList();
    },
    [resetToNewList, setPendingParam]
  );

  // Switching stream drops a stage filter that belongs to the other stream, so
  // "Applications" never shows an empty list filtered to a milestone stage.
  const handleKindChange = useCallback(
    (value: InboxKind | null) => {
      void setKindParam(value, URL_REPLACE);
      if (attentionFilter !== null && value !== null && attentionFilter !== "followup_due") {
        const currentKind: InboxKind = isApplicationReason(attentionFilter)
          ? "application"
          : "milestone";
        if (currentKind !== value) void setStageParam(null, URL_REPLACE);
      }
      resetToNewList();
    },
    [setKindParam, setStageParam, attentionFilter, resetToNewList]
  );

  const handleProgramChange = useCallback(
    (value: string | null) => {
      void setProgramId(value, URL_REPLACE);
      void setProjectUid(null, URL_REPLACE);
      void setStageParam(null, URL_REPLACE);
      resetToNewList();
    },
    [setProgramId, setProjectUid, resetToNewList]
  );

  const handleReviewMilestone = useCallback(
    (application: InboxItem, target: { entry: MilestoneStatusEntry; projectUid?: string }) => {
      const { entry } = target;
      const milestoneUid = entry.milestoneUID;
      const projectUid = target.projectUid ?? application.projectUid;
      if (!milestoneUid || !projectUid) return;
      const existing = items.find((item) => item.id === milestoneUid);
      const milestone: InboxItem = existing ?? {
        id: milestoneUid,
        kind: "milestone",
        bucket: entry.verified ? "done" : "action",
        status: entry.currentStatus,
        title: entry.title,
        project: application.title,
        programId: application.programId,
        programName: application.programName,
        activitySort: 0,
        projectUid,
        grantUid: entry.grantUID,
        milestoneUid,
      };
      if (!existing) setOpenedMilestone(milestone);
      selectItem(milestone);
    },
    [items, selectItem]
  );

  const handleScopeChange = useCallback(
    (value: ReviewerScope) => {
      void setScopeParam(value === "program" ? value : null, URL_REPLACE);
      resetToNewList();
    },
    [setScopeParam, resetToNewList]
  );

  const handleProjectChange = useCallback(
    (value: string | null) => {
      void setProjectUid(value, URL_REPLACE);
      void setStageParam(null, URL_REPLACE);
      resetToNewList();
    },
    [setProjectUid, resetToNewList]
  );

  const handleClearFilters = useCallback(() => {
    void setKindParam(null, URL_REPLACE);
    void setProgramId(null, URL_REPLACE);
    void setProjectUid(null, URL_REPLACE);
    void setPendingParam(null, URL_REPLACE);
    void setScopeParam(null, URL_REPLACE);
    void setSortParam(null, URL_REPLACE);
    if (!isCommunityAdmin) void setViewParam(viewFromBucket(null), URL_REPLACE);
    clearTimeout(searchTimer.current);
    setSearchInput("");
    void setSearchParam(null);
    void setStageParam(null, URL_REPLACE);
    resetToNewList();
  }, [
    isCommunityAdmin,
    setKindParam,
    setProgramId,
    setProjectUid,
    setPendingParam,
    setScopeParam,
    setSortParam,
    setViewParam,
    setSearchParam,
    resetToNewList,
  ]);

  // Following a note mention: show the whole queue again, select the target
  // item, and keep loading pages until it is in the list.
  const findPending = useRef(false);
  useEffect(
    () =>
      subscribeOpenNote(({ itemId }) => {
        if (selectedIdRef.current === itemId) return;
        findPending.current = true;
        void setViewParam(null, URL_REPLACE);
        handleClearFilters();
        selectItem(itemId);
      }),
    [setViewParam, handleClearFilters, selectItem]
  );
  useEffect(() => {
    if (!findPending.current || selectedId == null || isFetching) return;
    if (items.some((item) => item.id === selectedId)) {
      findPending.current = false;
      return;
    }
    if (totalCount != null && items.length < totalCount && limit < FIND_LIMIT_MAX) {
      setLimit((current) => current + INBOX_PAGE_SIZE);
      return;
    }
    findPending.current = false;
  }, [selectedId, items, isFetching, totalCount, limit]);

  const handleSortChange = useCallback(
    (value: ReviewerInboxSort) => {
      void setSortParam(value === "priority" ? value : null, URL_REPLACE);
      resetToNewList();
    },
    [setSortParam, resetToNewList]
  );

  useEffect(() => {
    if (!itemQuerySync || !legacyHash || itemParam) return;
    const id = parseItemParams(CLOSED_ITEM_QUERY, legacyHash)?.id ?? null;
    const url = new URL(window.location.href);
    url.hash = "";
    window.history.replaceState(window.history.state, "", url.toString());
    setLegacyHash("");
    if (id) void setItemQuery({ item: id }, URL_REPLACE);
  }, [itemQuerySync, legacyHash, itemParam, setItemQuery]);

  useEffect(() => {
    if (!selectedRef || selectedRef.kind === "milestone") return;
    const listed = items.find((item) => item.id === selectedRef.id);
    if (listed?.kind !== "milestone") return;
    const params = itemToParams(listed);
    if (params.itemProject) void setItemQuery(params, URL_REPLACE);
  }, [selectedRef, items, setItemQuery]);

  // Auto-select the first item once the feed loads, so the detail pane isn't
  // stuck on the "select an item" placeholder. Picks the first item in the
  // currently visible (kind-filtered) list, ordered the same way InboxList
  // groups them — by bucket rank, then feed order within a bucket.
  const hasAutoSelected = useRef(false);
  useEffect(() => {
    const allowed = syncSelectionToHash ? autoSelectPending.current : !hasAutoSelected.current;
    if (showActionItems || !allowed || selectedId != null || items.length === 0 || isFetching)
      return;
    const visible = kindFilter === "all" ? items : items.filter((i) => i.kind === kindFilter);
    if (visible.length === 0) return;
    const first = visible.reduce((best, current) =>
      BUCKET_RANK[current.bucket] < BUCKET_RANK[best.bucket] ? current : best
    );
    hasAutoSelected.current = true;
    autoSelectPending.current = false;
    selectItem(first, { replace: true });
  }, [items, selectedId, kindFilter, syncSelectionToHash, selectItem, isFetching, showActionItems]);

  const { item: restoredItem, failed: restoreFailed } = useRestoredInboxItem(
    selectedRef,
    items,
    !isLoading
  );
  const selectedItem: InboxItem | undefined = useMemo(() => {
    const found =
      listItems.find((i) => i.id === selectedId) ??
      items.find((i) => i.id === selectedId) ??
      (openedMilestone?.id === selectedId ? openedMilestone : undefined);
    if (found) return found;
    if (!restoredItem || restoredItem.id !== selectedId) return undefined;
    return {
      ...restoredItem,
      programName: programNames.get(normalizeProgramId(restoredItem.programId)) || undefined,
    };
  }, [listItems, items, selectedId, openedMilestone, restoredItem, programNames]);

  if (isCheckingPermissions) {
    if (loadingSlot) return <>{loadingSlot}</>;
    return (
      <div className="flex w-full items-center justify-center py-24">
        <Spinner />
      </div>
    );
  }

  if (!isAuthorized) {
    return (
      <AccessDenied
        title="No reviewer access"
        message="Action Items are available to application and milestone reviewers for this community."
        communityName={community?.details?.name}
      />
    );
  }

  const programFilter = (
    <InboxProgramFilter
      communityId={communityId}
      allowedProgramIds={isCommunityAdmin ? undefined : reviewerProgramIds}
      value={programId}
      onChange={handleProgramChange}
    />
  );

  const adminFilterRows = [
    {
      label: "Type",
      control: <InboxKindFilter stats={stats} value={queueKind} onChange={handleKindChange} />,
    },
    {
      label: "Stage",
      control: (
        <InboxAttentionFilter
          stats={stats}
          value={stageFilterValue}
          onChange={handleAttentionChange}
          kind={queueKind}
        />
      ),
    },
    { label: "Program", control: programFilter },
    {
      label: "Project",
      control: (
        <InboxProjectFilter
          communityId={communityId}
          programId={programId ? normalizeProgramId(programId) : null}
          value={projectUid}
          onChange={handleProjectChange}
          onlyWithActionItems={false}
        />
      ),
    },
    {
      label: "Order",
      control: <InboxSortControl value={inboxSort} onChange={handleSortChange} />,
    },
  ];

  const reviewerFilterRows = [
    {
      label: "Show",
      control: (
        <InboxSegmentedControl
          label="Show"
          value={reviewerScope}
          options={SCOPE_OPTIONS}
          onChange={handleScopeChange}
        />
      ),
    },
    {
      label: "Type",
      control: <InboxKindFilter stats={stats} value={queueKind} onChange={handleKindChange} />,
    },
    { label: "Program", control: programFilter },
    {
      label: "Order",
      control: (
        <InboxSegmentedControl
          label="Order"
          value={reviewerSort}
          options={REVIEWER_SORT_OPTIONS}
          onChange={handleReviewerSortChange}
        />
      ),
    },
  ];

  const scopeFilterControls = (
    <>
      <InboxProgramFilter
        communityId={communityId}
        value={programId}
        onChange={handleProgramChange}
      />
      <InboxProjectFilter
        communityId={communityId}
        programId={programId ? normalizeProgramId(programId) : null}
        value={projectUid}
        onChange={handleProjectChange}
        onlyWithActionItems={showActionItems}
      />
    </>
  );

  return (
    <div className="w-full space-y-4">
      <div
        className={cn(
          "flex flex-wrap items-center gap-x-5 gap-y-2",
          isCommunityAdmin &&
            syncSelectionToHash &&
            "border-b border-gray-200 pb-3 dark:border-zinc-700"
        )}
      >
        <InboxHeader
          stats={stats}
          isCommunityAdmin={isCommunityAdmin}
          showQueueSummary={!showActionItems}
        />
        {isCommunityAdmin && !showActionItems && (
          <InboxExportCsvButton
            communityId={communityId}
            programId={programId}
            className={syncSelectionToHash ? "ml-auto" : undefined}
          />
        )}
        {isCommunityAdmin && syncSelectionToHash && (
          <div
            className={cn(
              "inline-flex items-center gap-1 rounded-lg bg-gray-100 p-1 dark:bg-zinc-800",
              showActionItems && "ml-auto"
            )}
          >
            <FilterButton
              type="button"
              size="chip"
              aria-pressed={!showActionItems}
              variant="ghost"
              className={cn(
                "font-medium",
                !showActionItems
                  ? "bg-white text-gray-950 shadow-sm hover:bg-white dark:bg-zinc-900 dark:text-white dark:hover:bg-zinc-900"
                  : "text-gray-600 hover:bg-gray-200 dark:text-gray-400 dark:hover:bg-zinc-700"
              )}
              onClick={() => void setViewParam(null, URL_REPLACE)}
            >
              Queue
            </FilterButton>
            <FilterButton
              type="button"
              size="chip"
              aria-pressed={showActionItems}
              variant="ghost"
              className={cn(
                "font-medium",
                showActionItems
                  ? "bg-white text-gray-950 shadow-sm hover:bg-white dark:bg-zinc-900 dark:text-white dark:hover:bg-zinc-900"
                  : "text-gray-600 hover:bg-gray-200 dark:text-gray-400 dark:hover:bg-zinc-700"
              )}
              onClick={() => void setViewParam("actions", URL_REPLACE)}
            >
              Action items
            </FilterButton>
          </div>
        )}
      </div>

      {!showActionItems && (
        <div
          className={cn(
            "flex items-end justify-between gap-x-4 border-b border-gray-200 dark:border-zinc-700",
            !isCommunityAdmin && "flex-wrap"
          )}
        >
          {isCommunityAdmin ? (
            <InboxViewTabs
              stats={stats}
              value={pendingActionItems ? null : attentionFilter}
              onChange={handleAttentionChange}
              kind={queueKind}
            />
          ) : isSearching ? (
            <output className="order-2 block w-full min-w-0 pb-3 text-sm text-gray-600 sm:order-1 sm:w-auto sm:flex-1 dark:text-gray-400">
              {isFetching
                ? "Searching all your programs…"
                : `${pluralize("result", listTotal ?? listItems.length, true)} in all your programs · filters paused`}
            </output>
          ) : (
            <div className="order-2 w-full min-w-0 sm:order-1 sm:w-auto sm:flex-1">
              <InboxTabs
                label="Stages"
                views={[
                  {
                    key: null,
                    label: "All",
                    count: feedTotal,
                  },
                  ...ORDERED_BUCKETS.map((bucket) => ({
                    key: bucket,
                    label: bucketLabels[bucket],
                    count: stats[bucket],
                  })).filter((view) => view.count > 0 || view.key === reviewerBucket),
                ]}
                value={reviewerBucket}
                onChange={handleBucketChange}
              />
            </div>
          )}
          <div
            className={cn(
              "flex shrink-0 items-center gap-2 pb-2",
              !isCommunityAdmin && "order-1 w-full sm:order-2 sm:w-auto"
            )}
          >
            {!isCommunityAdmin && (
              <div className="relative min-w-0 flex-1 sm:w-56 sm:flex-none">
                <MagnifyingGlassIcon
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
                  aria-hidden="true"
                />
                <Input
                  type="search"
                  aria-label="Search action items"
                  placeholder="Search"
                  value={searchInput}
                  onChange={(event) => handleSearchChange(event.target.value)}
                  className="h-11 rounded-lg pl-9 xl:h-8"
                />
              </div>
            )}
            <InboxFiltersMenu
              activeCount={
                isSearching
                  ? 0
                  : isCommunityAdmin
                    ? [queueKind, stageFilterValue, programId, projectUid].filter(Boolean).length
                    : [
                        showProgramScope,
                        queueKind,
                        reviewerBucket,
                        programId,
                        reviewerSort === "recent",
                      ].filter(Boolean).length
              }
              onClear={handleClearFilters}
              rows={isCommunityAdmin ? adminFilterRows : reviewerFilterRows}
            />
            {!isCommunityAdmin && (
              <InboxExportCsvButton
                communityId={communityId}
                programId={programId}
                reviewerProgramIds={reviewerProgramIds}
              />
            )}
          </div>
        </div>
      )}

      {showActionItems ? (
        <CommunityActionItemsView
          communityId={communityId}
          programId={programId}
          projectUid={projectUid}
          active={showActionItems}
          scopeFilters={
            <div className="flex flex-wrap items-center gap-2">{scopeFilterControls}</div>
          }
        />
      ) : error ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-gray-200 bg-white p-12 text-center dark:border-zinc-700 dark:bg-zinc-900">
          <p className="text-gray-600 dark:text-gray-400">
            There was an error loading your action items. Please try again.
          </p>
          <Button variant="secondary" onClick={() => refetch()}>
            Try again
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(320px,400px)_minmax(0,1fr)]">
          <aside className="min-w-0 xl:sticky xl:top-4 xl:max-h-[calc(100vh-2rem)] xl:self-start xl:overflow-y-auto">
            {isLoading && items.length === 0 ? (
              <div className="flex items-center justify-center rounded-2xl border border-gray-200 bg-white py-16 dark:border-zinc-700 dark:bg-zinc-900">
                <Spinner />
              </div>
            ) : listItems.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-gray-200 bg-gray-50 p-8 text-center dark:border-zinc-700 dark:bg-zinc-900/60">
                <p className="text-gray-500 dark:text-gray-400">
                  {isCommunityAdmin
                    ? pendingActionItems
                      ? "Nothing with open action items matches these filters."
                      : "Nothing needs attention right now."
                    : isSearching
                      ? `Nothing in your programs matches “${reviewerSearch}”.`
                      : feedTotal > 0
                        ? reviewerBucket === "action"
                          ? "Nothing is waiting on you right now."
                          : "Nothing matches these filters."
                        : reviewerEmptyMessage(
                            showProgramScope,
                            programId,
                            reviewerProgramIds.length
                          )}
                </p>
              </div>
            ) : (
              <div
                className={cn("relative", isFetching && "pointer-events-none")}
                aria-busy={isFetching}
              >
                {isFetching && (
                  <output className="absolute inset-x-0 top-0 z-10 flex items-center justify-center gap-2 rounded-t-2xl bg-white/90 py-2 text-xs font-medium text-gray-600 dark:bg-zinc-900/90 dark:text-gray-300">
                    <Spinner aria-hidden className="h-4 w-4 border-2" />
                    Updating list…
                  </output>
                )}
                <div
                  className={cn(
                    "transition-opacity motion-reduce:transition-none",
                    isFetching && "opacity-40"
                  )}
                >
                  <InboxList
                    items={listItems}
                    selectedId={selectedId ?? undefined}
                    onSelect={handleSelect}
                    hasBothRoles={isCommunityAdmin && hasBothRoles}
                    heading={
                      isSearching
                        ? "Search results"
                        : showProgramScope
                          ? programId
                            ? "All in program"
                            : "All your programs"
                          : undefined
                    }
                    isCommunityAdmin={isCommunityAdmin}
                    kindFilter={kindFilter}
                    onKindFilterChange={setKindFilter}
                    totalCount={listTotal}
                    sort={inboxSort}
                  />
                </div>
                {listTotal != null && listTotal > items.length && (
                  <Button
                    variant="secondary"
                    className="mt-3 w-full"
                    onClick={() => setLimit((current) => current + INBOX_PAGE_SIZE)}
                    disabled={isFetching}
                  >
                    Show {Math.min(INBOX_PAGE_SIZE, listTotal - items.length)} more (
                    {listTotal - items.length} remaining)
                  </Button>
                )}
              </div>
            )}
          </aside>

          <section ref={detailRef} className="min-w-0 scroll-mt-4">
            <InboxDetailPane
              item={selectedItem}
              communityId={communityId}
              isCommunityAdmin={isCommunityAdmin}
              onReviewMilestone={
                isCommunityAdmin && !isAdminItemLink ? undefined : handleReviewMilestone
              }
              panelTab={itemQuerySync || isAdminItemLink ? itemQuery.panel : undefined}
              onPanelTabChange={itemQuerySync || isAdminItemLink ? handlePanelTabChange : undefined}
              restoreFailed={restoreFailed}
            />
          </section>
        </div>
      )}
    </div>
  );
}

interface InboxDetailPaneProps {
  item: InboxItem | undefined;
  communityId: string;
  isCommunityAdmin: boolean;
  onReviewMilestone?: (
    application: InboxItem,
    target: { entry: MilestoneStatusEntry; projectUid?: string }
  ) => void;
  panelTab?: string | null;
  onPanelTabChange?: (tab: string | null) => void;
  restoreFailed?: boolean;
}

function InboxDetailPane({
  item,
  communityId,
  isCommunityAdmin,
  onReviewMilestone,
  panelTab,
  onPanelTabChange,
  restoreFailed,
}: InboxDetailPaneProps) {
  if (!item) {
    if (isCommunityAdmin) {
      return (
        <div className="flex min-h-[420px] flex-col items-center justify-center rounded-2xl border border-dashed border-gray-200 bg-gray-50 p-8 text-center dark:border-zinc-700 dark:bg-zinc-900/60">
          <p className="text-gray-500 dark:text-gray-400">
            Select an item on the left to start reviewing.
          </p>
        </div>
      );
    }
    if (restoreFailed) {
      return (
        <div className="flex min-h-[420px] flex-col items-center justify-center rounded-2xl border border-dashed border-gray-200 bg-gray-50 p-8 text-center dark:border-zinc-700 dark:bg-zinc-900/60">
          <p className="text-gray-500 dark:text-gray-400">
            This item couldn&apos;t be loaded. Pick another item from the list.
          </p>
        </div>
      );
    }
    return (
      <div className="hidden min-h-[420px] flex-col xl:flex items-center justify-center rounded-2xl border border-dashed border-gray-200 bg-gray-50 p-8 text-center dark:border-zinc-700 dark:bg-zinc-900/60">
        <p className="text-gray-500 dark:text-gray-400">Select an item to start reviewing.</p>
      </div>
    );
  }

  if (item.kind === "application") {
    if (!item.programId) {
      return (
        <div className="flex min-h-[420px] flex-col items-center justify-center rounded-2xl border border-dashed border-gray-200 bg-gray-50 p-8 text-center dark:border-zinc-700 dark:bg-zinc-900/60">
          <p className="text-gray-500 dark:text-gray-400">
            This application can&apos;t be opened here — open it from the program&apos;s
            applications view.
          </p>
        </div>
      );
    }
    return (
      <InboxApplicationDetail
        key={item.id}
        item={item}
        communityId={communityId}
        showAdminTools={isCommunityAdmin}
        onReviewMilestone={
          onReviewMilestone ? (target) => onReviewMilestone(item, target) : undefined
        }
        panelTab={panelTab}
        onPanelTabChange={onPanelTabChange}
      />
    );
  }

  if (item.kind === "milestone") {
    if (!item.programId || !item.projectUid || !item.milestoneUid) {
      return (
        <div className="flex min-h-[420px] flex-col items-center justify-center rounded-2xl border border-dashed border-gray-200 bg-gray-50 p-8 text-center dark:border-zinc-700 dark:bg-zinc-900/60">
          <p className="text-gray-500 dark:text-gray-400">
            This milestone can&apos;t be opened here — open it from the program&apos;s milestones
            view.
          </p>
        </div>
      );
    }
    return (
      <InboxMilestoneDetail
        key={item.id}
        showAdminTools={isCommunityAdmin}
        attentionReason={
          item.attentionReason && !isApplicationReason(item.attentionReason)
            ? item.attentionReason
            : undefined
        }
        stageAgeDays={item.stageAgeDays}
        nextFollowUpAt={item.nextFollowUpAt}
        projectUid={item.projectUid}
        programId={item.programId}
        grantUid={item.grantUid}
        projectSlug={item.projectSlug}
        projectTitle={item.project}
        programName={item.programName ?? item.subtitle}
        milestoneUid={item.milestoneUid}
        communityId={communityId}
        panelTab={panelTab}
        onPanelTabChange={onPanelTabChange}
      />
    );
  }

  return (
    <div className="flex min-h-[420px] flex-col items-center justify-center rounded-2xl border border-dashed border-gray-200 bg-gray-50 p-8 text-center dark:border-zinc-700 dark:bg-zinc-900/60">
      <p className="text-gray-500 dark:text-gray-400">This item can&apos;t be displayed.</p>
    </div>
  );
}
