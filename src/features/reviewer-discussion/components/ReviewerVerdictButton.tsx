"use client";

import { PencilSquareIcon } from "@heroicons/react/20/solid";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { useMyVerdict } from "../hooks/use-my-verdict";
import { RecommendationChip } from "./RecommendationChip";

type ReviewerVerdictButtonProps =
  | { referenceNumber: string; readOnly?: false; isOpen: boolean; onOpen: () => void }
  | { referenceNumber: string; readOnly: true; isOpen?: never; onOpen?: never };

export function ReviewerVerdictButton({
  referenceNumber,
  readOnly = false,
  isOpen = false,
  onOpen,
}: ReviewerVerdictButtonProps) {
  const { verdict, option, isLoading } = useMyVerdict(referenceNumber);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(isOpen);

  useEffect(() => {
    if (wasOpen.current && !isOpen) buttonRef.current?.focus();
    wasOpen.current = isOpen;
  }, [isOpen]);

  if (isLoading) {
    return (
      <output
        aria-label="Loading your verdict"
        className="block h-8 w-28 animate-pulse rounded-md bg-gray-100 motion-reduce:animate-none dark:bg-zinc-800"
      />
    );
  }

  if (readOnly) {
    if (!verdict?.recommendation) return null;
    return (
      <span className="inline-flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
        <span>Your verdict:</span>
        <RecommendationChip value={verdict.recommendation} option={option} />
      </span>
    );
  }

  if (verdict?.recommendation) {
    const label = option?.label ?? verdict.recommendation;
    return (
      <Button
        ref={buttonRef}
        size="sm"
        variant="outline"
        onClick={onOpen}
        disabled={isOpen}
        aria-expanded={isOpen}
        aria-controls="reviewer-verdict-form"
        aria-label={`Change your verdict, currently ${label}`}
        className="gap-2"
      >
        <span>Your verdict:</span>
        <RecommendationChip value={verdict.recommendation} option={option} />
        <PencilSquareIcon aria-hidden className="h-4 w-4 text-gray-500 dark:text-gray-400" />
      </Button>
    );
  }

  return (
    <Button
      ref={buttonRef}
      size="sm"
      onClick={onOpen}
      disabled={isOpen}
      aria-expanded={isOpen}
      aria-controls="reviewer-verdict-form"
    >
      Verdict
    </Button>
  );
}
