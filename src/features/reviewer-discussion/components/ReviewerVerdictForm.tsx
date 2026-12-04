"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";
import { MarkdownEditor } from "@/components/Utilities/MarkdownEditor";
import { Button } from "@/components/ui/button";
import type { ReviewerRecommendation } from "@/types/funding-platform";
import { useMyVerdict } from "../hooks/use-my-verdict";
import { useRecommendationOptions } from "../hooks/use-recommendation-options";
import { useReviewerComments } from "../hooks/use-reviewer-comments";
import { RecommendationPicker } from "./RecommendationPicker";

interface ReviewerVerdictFormProps {
  referenceNumber: string;
  onCancel: () => void;
  onPosted: () => void;
}

export function ReviewerVerdictForm({
  referenceNumber,
  onCancel,
  onPosted,
}: ReviewerVerdictFormProps) {
  const { addComment } = useReviewerComments(referenceNumber);
  const { options, isLoading, error } = useRecommendationOptions();
  const { verdict: currentVerdict } = useMyVerdict(referenceNumber);
  const [verdict, setVerdict] = useState<ReviewerRecommendation | null>(null);
  const [reason, setReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const heading = headingRef.current;
    if (!heading) return;
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    heading.focus({ preventScroll: true });
    heading
      .closest("form")
      ?.scrollIntoView?.({ behavior: reduceMotion ? "auto" : "smooth", block: "nearest" });
  }, []);

  const canSubmit = !!verdict && reason.trim().length > 0 && !isSubmitting;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!verdict || !reason.trim()) return;
    setIsSubmitting(true);
    try {
      await addComment(reason.trim(), verdict);
      onPosted();
    } catch {
      setIsSubmitting(false);
    }
  };

  return (
    <form
      id="reviewer-verdict-form"
      aria-labelledby="reviewer-verdict-heading"
      onSubmit={handleSubmit}
      className="mt-4 rounded-lg border border-gray-200 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900"
    >
      <h3
        ref={headingRef}
        tabIndex={-1}
        id="reviewer-verdict-heading"
        className="scroll-mt-24 text-sm font-semibold text-gray-900 focus:outline-none dark:text-white"
      >
        {currentVerdict ? "Change your verdict" : "Your verdict"}
      </h3>
      <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
        Posted to Reviewer Discussion, where only reviewers and admins can see it. Your latest
        verdict is the one that counts.
      </p>

      <div className="mt-4 space-y-4">
        <RecommendationPicker
          options={options}
          isLoading={isLoading}
          hasError={!!error}
          value={verdict}
          onChange={setVerdict}
          disabled={isSubmitting}
        />

        <div>
          <label
            htmlFor="reviewer-verdict-reason"
            className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300"
          >
            Reason{" "}
            <span aria-hidden="true" className="text-red-500">
              *
            </span>
            <span className="sr-only">(required)</span>
          </label>
          <MarkdownEditor
            id="reviewer-verdict-reason"
            value={reason}
            onChange={setReason}
            placeholder="Explain your verdict for the other reviewers..."
            height={180}
            minHeight={140}
            disabled={isSubmitting}
          />
        </div>
      </div>

      <div className="mt-4 flex justify-end gap-3">
        <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" disabled={!canSubmit}>
          {isSubmitting ? "Posting..." : "Post verdict"}
        </Button>
      </div>
    </form>
  );
}
