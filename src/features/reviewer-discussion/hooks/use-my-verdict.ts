"use client";

import { useMemo } from "react";
import { useAuth } from "@/hooks/useAuth";
import { compareAllWallets } from "@/utilities/auth/compare-all-wallets";
import { getFinalRecommendations } from "../lib/recommendations";
import { useRecommendationOptions } from "./use-recommendation-options";
import { useReviewerComments } from "./use-reviewer-comments";

/** The signed-in reviewer's current verdict on an application, if any. */
export function useMyVerdict(referenceNumber: string) {
  const { user, address } = useAuth();
  const { comments, isLoading } = useReviewerComments(referenceNumber);
  const { options } = useRecommendationOptions();

  const verdict = useMemo(() => {
    const isMine = (authorAddress: string) =>
      (!!address && address.toLowerCase() === authorAddress.toLowerCase()) ||
      (!!user && compareAllWallets(user, authorAddress));
    return (
      getFinalRecommendations(comments).find((comment) => isMine(comment.authorAddress)) ?? null
    );
  }, [comments, user, address]);

  const option = verdict ? options.find((o) => o.value === verdict.recommendation) : undefined;

  return { verdict, option, isLoading };
}
