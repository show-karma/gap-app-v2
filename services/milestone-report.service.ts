import { api } from "@/utilities/api/client";
import { HttpError } from "@/utilities/api/errors";
import { INDEXER } from "@/utilities/indexer";
import { normalizeProgramId } from "@/utilities/normalizeProgramId";

export interface MilestoneReportRow {
  grantUid: string;
  grantTitle: string;
  grantChainID?: number;
  projectUid: string;
  projectTitle: string;
  projectSlug: string;
  programId?: string | null;
  totalMilestones: number;
  pendingMilestones: number;
  pastDueMilestones?: number;
  completedMilestones: number;
}

export interface MilestoneReportStats {
  totalGrants: number;
  totalProjectsWithMilestones: number;
  totalMilestones: number;
  totalCompletedMilestones: number;
  totalPendingMilestones: number;
  percentageProjectsWithMilestones: number;
  percentageCompletedMilestones: number;
  percentagePendingMilestones: number;
}

export interface MilestoneReport {
  data: MilestoneReportRow[];
  pageInfo: {
    totalItems: number;
    page: number;
    pageLimit: number;
  };
  uniqueProjectCount: number;
  stats: MilestoneReportStats;
}

export type MilestoneReportSortField =
  | "grantTitle"
  | "projectTitle"
  | "totalMilestones"
  | "pendingMilestones"
  | "pastDueMilestones"
  | "completedMilestones";

function httpErrorMessage(error: unknown): string {
  if (error instanceof HttpError) {
    const bodyMessage = (error.body as { message?: string } | undefined)?.message;
    const causeMessage = (error.cause as { message?: string } | undefined)?.message;
    return bodyMessage || causeMessage || error.message;
  }
  return error instanceof Error ? error.message : String(error);
}

const EMPTY_STATS: MilestoneReportStats = {
  totalGrants: 0,
  totalProjectsWithMilestones: 0,
  totalMilestones: 0,
  totalCompletedMilestones: 0,
  totalPendingMilestones: 0,
  percentageProjectsWithMilestones: 0,
  percentageCompletedMilestones: 0,
  percentagePendingMilestones: 0,
};

export const milestoneReportService = {
  async getReport(
    communityId: string,
    page: number,
    pageLimit: number,
    sortBy: MilestoneReportSortField = "totalMilestones",
    sortOrder: "asc" | "desc" = "desc",
    selectedProgramIds: string[] = []
  ): Promise<MilestoneReport> {
    const queryProgramIds = selectedProgramIds.map(normalizeProgramId).join(",");
    const url = `${INDEXER.COMMUNITY.REPORT.GET(
      communityId
    )}?pageLimit=${pageLimit}&page=${page}&sortField=${sortBy}&sortOrder=${sortOrder}${
      queryProgramIds ? `&programIds=${encodeURIComponent(queryProgramIds)}` : ""
    }`;

    let data: MilestoneReport | null;
    try {
      data = await api.get<MilestoneReport>(url);
    } catch (error) {
      throw new Error(httpErrorMessage(error));
    }
    return (
      data || {
        data: [],
        pageInfo: { totalItems: 0, page: 1, pageLimit },
        uniqueProjectCount: 0,
        stats: EMPTY_STATS,
      }
    );
  },
};
