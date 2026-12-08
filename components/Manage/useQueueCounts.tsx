import type { ReactNode } from "react";
import { STAT_KEY } from "@/components/Inbox/InboxAttentionFilter";
import { Skeleton } from "@/components/ui/skeleton";
import { useReviewerInbox } from "@/hooks/useReviewerInbox";
import type { InboxAttentionReason } from "@/types/funding-platform";

export function useQueueCounts(communityId: string, programId: string | null = null) {
  const inbox = useReviewerInbox(communityId, programId ? { limit: 1, programId } : { limit: 1 });
  return (reason: InboxAttentionReason): ReactNode => {
    if (inbox.isLoading) return <Skeleton className="h-7 w-10" />;
    if (inbox.error) return "–";
    return inbox.stats[STAT_KEY[reason]] ?? 0;
  };
}
