import { useQueries } from "@tanstack/react-query";
import { useMemo } from "react";
import { QUERY_KEYS } from "@/hooks/fundingPlatformQueryKeys";
import type { DashboardAdminCommunity } from "@/hooks/useDashboardAdmin";
import type { FundingProgram } from "@/services/fundingPlatformService";
import { getReviewerInbox } from "@/services/reviewerInboxService";
import type { ModuleStatus, ModuleSummary } from "./primitives";
import { deriveReviewerCommunities } from "./reviewCommunities";
import { buildReviewsSummary } from "./summaries";

// Fetch only the header stats: they're community-wide regardless of page size,
// so `limit: 1` keeps the item payload minimal.
const STATS_ONLY_FILTERS = { limit: 1 } as const;

export interface ReviewsSummaryResult {
  status: ModuleStatus;
  summary?: ModuleSummary;
  retry: () => void;
}

/**
 * Builds the "My reviews" tile summary from the *actionable* count the reviewer
 * inbox actually shows — its server-decided "action" bucket ("Waiting on you") —
 * fetched per community, rather than a metrics approximation that overcounts.
 * So the tile's "N to review" agrees with what the drill-in inbox lists.
 */
export function useReviewsSummary(
  programs: FundingProgram[],
  adminCommunities: DashboardAdminCommunity[],
  enabled: boolean
): ReviewsSummaryResult {
  const communities = useMemo(
    () => deriveReviewerCommunities(programs, adminCommunities),
    [programs, adminCommunities]
  );

  const queries = useQueries({
    queries: communities.map((c) => ({
      queryKey: QUERY_KEYS.reviewerInbox(c.id, STATS_ONLY_FILTERS),
      queryFn: () => getReviewerInbox(c.id, STATS_ONLY_FILTERS),
      enabled,
      staleTime: 1000 * 60 * 2,
    })),
  });

  const retry = () => {
    for (const q of queries) {
      if (q.isError) void q.refetch();
    }
  };

  if (communities.length === 0) return { status: "empty", retry };
  if (queries.some((q) => q.isLoading)) return { status: "loading", retry };
  if (queries.length > 0 && queries.every((q) => q.isError)) return { status: "error", retry };

  const summary = buildReviewsSummary(
    communities,
    queries.map((q) => ({ action: q.data?.stats?.action ?? 0, isError: q.isError }))
  );
  return { status: "ready", summary, retry };
}
