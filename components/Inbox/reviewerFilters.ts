import type { InboxItem, InboxKind, ReviewBucket } from "./types";

export type ReviewerScope = "mine" | "program";
export type ReviewerSort = "priority" | "recent";

export interface ReviewerFilters {
  kind: InboxKind | null;
  bucket: ReviewBucket | null;
  search: string;
  sort: ReviewerSort;
}

export function sortReviewerItems(items: InboxItem[], sort: ReviewerSort): InboxItem[] {
  if (sort !== "recent") return items;
  return [...items].sort((a, b) => b.activitySort - a.activitySort);
}
