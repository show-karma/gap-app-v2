"use client";

import { Button } from "@/components/ui/button";
import type {
  ReviewerRecommendation,
  ReviewerRecommendationOption,
} from "@/types/funding-platform";
import { cn } from "@/utilities/tailwind";
import { RECOMMENDATION_TONE_STYLES } from "../lib/recommendations";

interface RecommendationPickerProps {
  options: ReviewerRecommendationOption[];
  isLoading: boolean;
  hasError: boolean;
  value: ReviewerRecommendation | null;
  onChange: (value: ReviewerRecommendation) => void;
  disabled?: boolean;
}

export function RecommendationPicker({
  options,
  isLoading,
  hasError,
  value,
  onChange,
  disabled = false,
}: RecommendationPickerProps) {
  if (isLoading) {
    return (
      <output
        aria-label="Loading verdict options"
        className="block h-9 w-80 max-w-full animate-pulse rounded-md bg-gray-100 motion-reduce:animate-none dark:bg-zinc-800"
      />
    );
  }

  if (hasError || options.length === 0) {
    return (
      <p role="alert" className="text-sm text-red-700 dark:text-red-300">
        Verdict options couldn't load. Refresh the page and try again.
      </p>
    );
  }

  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-300">
        Verdict{" "}
        <span aria-hidden="true" className="text-red-500">
          *
        </span>
        <span className="sr-only">(required)</span>
      </legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const isSelected = value === option.value;
          const style = RECOMMENDATION_TONE_STYLES[option.tone];
          return (
            <Button
              key={option.value}
              type="button"
              variant="outline"
              aria-pressed={isSelected}
              aria-label={`Verdict: ${option.label}`}
              disabled={disabled}
              onClick={() => onChange(option.value)}
              className={cn("gap-2 rounded-full px-3.5 shadow-none", isSelected && style.selected)}
            >
              <span aria-hidden="true" className={cn("h-2 w-2 rounded-full", style.dot)} />
              {option.label}
            </Button>
          );
        })}
      </div>
    </fieldset>
  );
}
