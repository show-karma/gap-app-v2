import type { ReviewerRecommendationOption } from "@/types/funding-platform";
import { cn } from "@/utilities/tailwind";
import { RECOMMENDATION_TONE_STYLES } from "../lib/recommendations";

interface RecommendationChipProps {
  value: string;
  option?: ReviewerRecommendationOption;
  /** An earlier verdict the reviewer has since replaced. */
  superseded?: boolean;
}

export function RecommendationChip({ value, option, superseded = false }: RecommendationChipProps) {
  const style = option ? RECOMMENDATION_TONE_STYLES[option.tone] : undefined;
  const label = option?.label ?? value;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium",
        superseded || !style
          ? "border-gray-200 bg-transparent text-gray-500 dark:border-zinc-700 dark:text-gray-400"
          : style.chip
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "h-1.5 w-1.5 rounded-full",
          superseded || !style ? "bg-gray-400 dark:bg-zinc-500" : style.dot
        )}
      />
      <span className={cn(superseded && "line-through decoration-gray-400")}>{label}</span>
      <span className="sr-only">{superseded ? "(earlier verdict)" : "(verdict)"}</span>
    </span>
  );
}
