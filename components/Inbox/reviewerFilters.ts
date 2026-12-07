import type { PendingVerificationMilestone } from "@/hooks/usePendingVerificationMilestones";
import type { IFundingApplication, IReviewerInboxStats } from "@/types/funding-platform";
import type { InboxItem, InboxKind, ReviewBucket } from "./types";

export type ReviewerScope = "mine" | "program";
export type ReviewerSort = "priority" | "recent";

export interface ReviewerFilters {
  kind: InboxKind | null;
  bucket: ReviewBucket | null;
  search: string;
  sort: ReviewerSort;
}

const APPLICATION_BUCKET: Record<string, ReviewBucket> = {
  pending: "action",
  under_review: "action",
  resubmitted: "action",
  revision_requested: "waiting",
  approved: "done",
  rejected: "done",
};

function matchesSearch(item: InboxItem, term: string): boolean {
  return [item.title, item.subtitle, item.project, item.who, item.referenceNumber].some((value) =>
    value?.toLowerCase().includes(term)
  );
}

export function applyReviewerFilters(items: InboxItem[], filters: ReviewerFilters): InboxItem[] {
  const term = filters.search.trim().toLowerCase();
  const filtered = items.filter(
    (item) =>
      (!filters.kind || item.kind === filters.kind) &&
      (!filters.bucket || item.bucket === filters.bucket) &&
      (!term || item.kind === "application" || matchesSearch(item, term))
  );
  if (filters.sort === "recent") {
    return [...filtered].sort((a, b) => b.activitySort - a.activitySort);
  }
  return filtered;
}

export function applicationToInboxItem(application: IFundingApplication): InboxItem {
  const updatedAt = new Date(application.updatedAt).toISOString();
  return {
    id: application.referenceNumber,
    kind: "application",
    bucket: APPLICATION_BUCKET[application.status] ?? "waiting",
    status: application.status,
    title: application.resolvedProjectName || application.referenceNumber,
    who: application.applicantEmail,
    programId: application.programId,
    chainID: application.chainID,
    activitySort: new Date(application.updatedAt).getTime(),
    submittedAt: new Date(application.createdAt).toISOString(),
    updatedAt,
    referenceNumber: application.referenceNumber,
    projectUid: application.projectUID,
  };
}

export function pendingMilestoneToInboxItem(milestone: PendingVerificationMilestone): InboxItem {
  return {
    id: milestone.milestoneUid,
    kind: "milestone",
    bucket: milestone.status === "pending_verification" ? "action" : "waiting",
    status: milestone.status === "pending_verification" ? "completed" : "pending",
    title: milestone.milestoneTitle,
    subtitle: milestone.grantTitle,
    project: milestone.projectTitle,
    programId: milestone.programId ?? "",
    activitySort: milestone.completedAt ? new Date(milestone.completedAt).getTime() : 0,
    projectUid: milestone.projectUid,
    grantUid: milestone.grantUid,
    projectSlug: milestone.projectSlug,
    milestoneUid: milestone.milestoneUid,
  };
}

export function statsFromItems(items: InboxItem[]): IReviewerInboxStats {
  const count = (match: (item: InboxItem) => boolean) => items.filter(match).length;
  return {
    action: count((item) => item.bucket === "action"),
    waiting: count((item) => item.bucket === "waiting"),
    done: count((item) => item.bucket === "done"),
    overdue: count((item) => Boolean(item.overdue)),
    applications: count((item) => item.kind === "application"),
    milestones: count((item) => item.kind === "milestone"),
  };
}
