import type { IFundingApplication } from "@/types/funding-platform";
import type { ReviewerScope, ReviewerSort } from "./reviewerFilters";
import type { InboxItem, ReviewBucket } from "./types";

export const REVIEWER_SEARCH_PARAM = "q";
export const LEGACY_REVIEW_HASH_PREFIX = "#review-";

const BUCKETS: readonly ReviewBucket[] = ["action", "waiting", "done"];

const APPLICATION_BUCKET: Record<string, ReviewBucket> = {
  pending: "action",
  under_review: "action",
  resubmitted: "action",
  draft: "waiting",
  revision_requested: "waiting",
  approved: "done",
  rejected: "done",
  withdrawn: "done",
};

export function bucketFromView(view: string | null): ReviewBucket | null {
  if (view === "all") return null;
  if (view === "actions") return "action";
  return BUCKETS.find((bucket) => bucket === view) ?? "action";
}

export function viewFromBucket(bucket: ReviewBucket | null): string | null {
  if (bucket === null) return "all";
  return bucket === "action" ? null : bucket;
}

export function scopeFromParam(value: string | null): ReviewerScope {
  return value === "program" ? "program" : "mine";
}

export function scopeToParam(scope: ReviewerScope): string | null {
  return scope === "program" ? "program" : null;
}

export function sortFromParam(value: string | null): ReviewerSort {
  return value === "recent" ? "recent" : "priority";
}

export function sortToParam(sort: ReviewerSort): string | null {
  return sort === "recent" ? "recent" : null;
}

export function searchToParam(search: string): string | null {
  const trimmed = search.trim();
  return trimmed ? trimmed : null;
}

export interface ItemParams {
  item: string | null;
  itemProject: string | null;
  itemProgram: string | null;
}

export type SelectedItemRef =
  | { kind: "application"; id: string }
  | { kind: "milestone"; id: string; projectUid: string; programId: string }
  | { kind: "unknown"; id: string };

const ON_CHAIN_UID = /^0x[0-9a-f]+$/i;

export function parseItemParams(params: ItemParams, legacyHash = ""): SelectedItemRef | null {
  const { item, itemProject, itemProgram } = params;
  if (item) {
    if (itemProject && itemProgram) {
      return { kind: "milestone", id: item, projectUid: itemProject, programId: itemProgram };
    }
    return ON_CHAIN_UID.test(item)
      ? { kind: "unknown", id: item }
      : { kind: "application", id: item };
  }
  if (legacyHash.startsWith(LEGACY_REVIEW_HASH_PREFIX)) {
    const id = decodeURIComponent(legacyHash.slice(LEGACY_REVIEW_HASH_PREFIX.length));
    return id ? { kind: "unknown", id } : null;
  }
  return null;
}

export function itemToParams(item: InboxItem | null): ItemParams {
  if (!item) return { item: null, itemProject: null, itemProgram: null };
  if (item.kind === "milestone" && item.projectUid && item.programId) {
    return { item: item.id, itemProject: item.projectUid, itemProgram: item.programId };
  }
  return { item: item.id, itemProject: null, itemProgram: null };
}

export function milestoneRefToInboxItem(
  ref: Extract<SelectedItemRef, { kind: "milestone" }>
): InboxItem {
  return {
    id: ref.id,
    kind: "milestone",
    bucket: "action",
    status: "",
    title: "",
    programId: ref.programId,
    projectUid: ref.projectUid,
    milestoneUid: ref.id,
    activitySort: 0,
  };
}

export function applicationToInboxItem(application: IFundingApplication): InboxItem {
  return {
    id: application.referenceNumber,
    kind: "application",
    bucket: APPLICATION_BUCKET[application.status] ?? "action",
    status: application.status,
    title: application.resolvedProjectName || application.referenceNumber,
    who: application.applicantEmail,
    programId: application.programId,
    chainID: application.chainID,
    activitySort: new Date(application.updatedAt).getTime(),
    submittedAt: new Date(application.createdAt).toISOString(),
    updatedAt: new Date(application.updatedAt).toISOString(),
    referenceNumber: application.referenceNumber,
    projectUid: application.projectUID,
  };
}

export function parsePanelTab<T extends string>(
  value: string | null | undefined,
  tabs: readonly T[],
  fallback: T
): T {
  return tabs.find((tab) => tab === value) ?? fallback;
}
