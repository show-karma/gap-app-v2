import type { InboxItem } from "./types";

export type ReviewerScope = "mine" | "program";
export type ReviewerSort = "priority" | "recent";

export function sortReviewerItems(items: InboxItem[], sort: ReviewerSort): InboxItem[] {
  if (sort !== "recent") return items;
  return [...items].sort((a, b) => b.activitySort - a.activitySort);
}
