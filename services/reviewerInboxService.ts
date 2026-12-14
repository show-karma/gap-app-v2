import type { IApplicationFilters } from "@/services/fundingPlatformService";
import type { IReviewerInboxResponse } from "@/types/funding-platform";
import { api } from "@/utilities/api/client";
import { INDEXER } from "@/utilities/indexer";
import { buildApplicationQueryParams } from "./fundingApplicationParams";

/**
 * Get the reviewer inbox: a unified, server-merged feed of the caller's
 * pending application reviews and milestone verifications across every
 * program in a community. The indexer buckets, sorts and paginates
 * server-side. Admins may pass `reviewerAddress` to view another reviewer's
 * queue. `programId` narrows the feed to one program.
 */
export async function getReviewerInbox(
  communityId: string,
  filters: IApplicationFilters = {}
): Promise<IReviewerInboxResponse> {
  const params = buildApplicationQueryParams(filters);
  if (filters.page) params.append("page", filters.page.toString());
  if (filters.limit) params.append("limit", filters.limit.toString());
  if (filters.reviewerAddress) params.append("reviewerAddress", filters.reviewerAddress);
  // Admin-queue stage filter. Inert for reviewer-scoped callers: the indexer
  // resolves scope from the authenticated caller, so this cannot widen a
  // reviewer's feed.
  if (filters.attention) params.append("attention", filters.attention);
  if (filters.kind) params.append("kind", filters.kind);
  if (filters.programId) params.append("programId", filters.programId);
  if (filters.projectUid) params.append("projectUid", filters.projectUid);
  if (filters.pendingActionItems) params.append("pendingActionItems", "true");
  if (filters.scope) params.append("scope", filters.scope);
  if (filters.bucket) params.append("bucket", filters.bucket);
  // Ordering mode. Omitted for "priority" so the server owns the default and
  // the two cannot drift; an unrecognised value is a 400, never a silent
  // fallback to priority order while the UI shows follow-up as active.
  if (filters.inboxSort && filters.inboxSort !== "priority") {
    params.append("inboxSort", filters.inboxSort);
  }

  // TODO(#1775): add zod schema
  const data = await api.get<IReviewerInboxResponse>(
    INDEXER.V2.FUNDING_APPLICATIONS.REVIEWER_INBOX(communityId, params.toString())
  );

  if (!data) {
    throw new Error("Failed to fetch reviewer inbox");
  }

  return {
    items: data.items ?? [],
    pagination: data.pagination ?? {
      page: filters.page || 1,
      limit: filters.limit || 25,
      total: 0,
      totalPages: 0,
    },
    // Fallback when the server sends no stats block at all. Mirrors the
    // loading-state defaults in `useReviewerInbox` so the header renders the
    // same shape whichever path produced it.
    stats: data.stats ?? {
      action: 0,
      waiting: 0,
      done: 0,
      overdue: 0,
      applications: 0,
      milestones: 0,
      pastDue: 0,
      awaitingReview: 0,
      awaitingInvoice: 0,
      invoiceUnpaid: 0,
      followUpDue: 0,
    },
  };
}
