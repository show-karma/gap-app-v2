import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { STAT_KEY } from "@/components/Inbox/InboxAttentionFilter";
import { getCommunityOverviewStats } from "@/services/community-overview.service";
import type { InboxAttentionReason, IReviewerInboxStats } from "@/types/funding-platform";
import { QUERY_KEYS } from "@/utilities/queryKeys";

export function useCommunityOverviewStats(communityId: string, programIds: string[] = []) {
  return useQuery({
    queryKey: QUERY_KEYS.COMMUNITY.OVERVIEW_STATS(communityId, programIds),
    queryFn: () => getCommunityOverviewStats(communityId, programIds),
    enabled: Boolean(communityId),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
}

export function attentionCount(attention: IReviewerInboxStats, reason: InboxAttentionReason) {
  return attention[STAT_KEY[reason]] ?? 0;
}
