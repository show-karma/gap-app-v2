"use client";

import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { useMyVerdict } from "../hooks/use-my-verdict";
import { RecommendationChip } from "./RecommendationChip";

interface ReviewerVerdictButtonProps {
  referenceNumber: string;
  isOpen: boolean;
  onOpen: () => void;
}

export function ReviewerVerdictButton({
  referenceNumber,
  isOpen,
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

  return (
    <div className="flex flex-wrap items-center gap-2">
      {verdict?.recommendation && (
        <RecommendationChip value={verdict.recommendation} option={option} />
      )}
      <Button
        ref={buttonRef}
        size="sm"
        variant={verdict ? "outline" : "default"}
        onClick={onOpen}
        disabled={isOpen}
        aria-expanded={isOpen}
        aria-controls="reviewer-verdict-form"
      >
        {verdict ? "Change verdict" : "Verdict"}
      </Button>
    </div>
  );
}
