import type { IReviewerInboxStats } from "@/types/funding-platform";
import { api } from "@/utilities/api/client";
import { INDEXER } from "@/utilities/indexer";
import { normalizeProgramId } from "@/utilities/normalizeProgramId";

export interface OverviewApplicationCounts {
  total: number;
  draft: number;
  pending: number;
  resubmitted: number;
  underReview: number;
  revisionRequested: number;
  approved: number;
  rejected: number;
}

export interface OverviewMilestoneCounts {
  total: number;
  notDue: number;
  pastDue: number;
  awaitingVerification: number;
  verified: number;
  delivered: number;
}

export interface OverviewScopeStats {
  applications: OverviewApplicationCounts;
  milestones: OverviewMilestoneCounts;
  attention: IReviewerInboxStats;
}

export interface OverviewProgramStats extends OverviewScopeStats {
  programId: string;
  name: string;
  hasConfig: boolean;
  isEnabled: boolean;
}

export interface CommunityOverviewStats {
  community: OverviewScopeStats;
  programs: OverviewProgramStats[];
  unassignedMilestones: { total: number };
}

export async function getCommunityOverviewStats(
  communityId: string,
  programIds: string[] = []
): Promise<CommunityOverviewStats> {
  const ids = programIds.map(normalizeProgramId).join(",");
  const url = `${INDEXER.COMMUNITY.OVERVIEW_STATS(communityId)}${
    ids ? `?programIds=${encodeURIComponent(ids)}` : ""
  }`;
  const data = await api.get<CommunityOverviewStats>(url);
  if (!data) throw new Error("Overview stats are unavailable");
  return data;
}
