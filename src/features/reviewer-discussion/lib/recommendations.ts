import type { ApplicationComment, ReviewerRecommendationTone } from "@/types/funding-platform";
import { renderMentionsAsMarkdown } from "@/utilities/mentions";

interface ToneStyle {
  chip: string;
  dot: string;
  selected: string;
}

export const RECOMMENDATION_TONE_STYLES: Record<ReviewerRecommendationTone, ToneStyle> = {
  positive: {
    chip: "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
    dot: "bg-emerald-500",
    selected:
      "border-emerald-500 bg-emerald-50 text-emerald-900 hover:bg-emerald-100 dark:border-emerald-500 dark:bg-emerald-950 dark:text-emerald-100 dark:hover:bg-emerald-900",
  },
  caution: {
    chip: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200",
    dot: "bg-amber-500",
    selected:
      "border-amber-500 bg-amber-50 text-amber-900 hover:bg-amber-100 dark:border-amber-500 dark:bg-amber-950 dark:text-amber-100 dark:hover:bg-amber-900",
  },
  negative: {
    chip: "border-red-200 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-200",
    dot: "bg-red-500",
    selected:
      "border-red-500 bg-red-50 text-red-900 hover:bg-red-100 dark:border-red-500 dark:bg-red-950 dark:text-red-100 dark:hover:bg-red-900",
  },
  neutral: {
    chip: "border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-800 dark:bg-sky-950 dark:text-sky-200",
    dot: "bg-sky-500",
    selected:
      "border-sky-500 bg-sky-50 text-sky-900 hover:bg-sky-100 dark:border-sky-500 dark:bg-sky-950 dark:text-sky-100 dark:hover:bg-sky-900",
  },
};

/**
 * A reviewer's final recommendation is the newest live comment of theirs that
 * carries one. Earlier ones stay in the thread as history.
 */
export function getFinalRecommendations(comments: ApplicationComment[]): ApplicationComment[] {
  const latestByAuthor = new Map<string, ApplicationComment>();
  for (const comment of comments) {
    if (!comment.recommendation || comment.isDeleted) continue;
    const author = comment.authorAddress.toLowerCase();
    const current = latestByAuthor.get(author);
    if (!current || new Date(comment.createdAt) >= new Date(current.createdAt)) {
      latestByAuthor.set(author, comment);
    }
  }
  return [...latestByAuthor.values()].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

/** One-line plain text of a markdown comment, for the summary rows. */
export function toCommentExcerpt(content: string): string {
  return renderMentionsAsMarkdown(content)
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^\s{0,3}(#{1,6}|>|[-+*]|\d+\.)\s+/gm, "")
    .replace(/[*_~`]+/g, "")
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

const FLASH_CLASSES = [
  "outline",
  "outline-2",
  "outline-offset-8",
  "outline-gray-300",
  "dark:outline-zinc-600",
];
const FLASH_MS = 1800;

/** Scrolls a thread comment into view, focuses it and outlines it briefly. */
export function revealComment(anchorId: string): void {
  const element = document.getElementById(anchorId);
  if (!element) return;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  element.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
  element.setAttribute("tabindex", "-1");
  element.focus({ preventScroll: true });
  element.classList.add(...FLASH_CLASSES);
  window.setTimeout(() => element.classList.remove(...FLASH_CLASSES), FLASH_MS);
}
