"use client";

import { useQuery } from "@tanstack/react-query";
import { getRecommendationOptions } from "../api/reviewer-comments-service";

export const recommendationOptionsQueryKey = ["reviewer-recommendation-options"];

export function useRecommendationOptions() {
  const query = useQuery({
    queryKey: recommendationOptionsQueryKey,
    queryFn: getRecommendationOptions,
    staleTime: Number.POSITIVE_INFINITY,
  });

  return {
    options: query.data ?? [],
    isLoading: query.isLoading,
    error: query.error,
  };
}
