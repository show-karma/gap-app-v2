import { type UseQueryResult, useQueries, useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { fundingPlatformService } from "@/services/fundingPlatformService";
import { milestoneReportService } from "@/services/milestone-report.service";
import type { IPaginatedApplicationsResponse } from "@/types/funding-platform";
import { applicationToInboxItem, pendingMilestoneToInboxItem } from "./reviewerFilters";
import type { InboxItem } from "./types";

function combineApplications(results: UseQueryResult<IPaginatedApplicationsResponse>[]) {
  return {
    items: results.flatMap((result) =>
      (result.data?.applications ?? []).map(applicationToInboxItem)
    ),
    total: results.reduce((sum, result) => sum + (result.data?.pagination.total ?? 0), 0),
    isLoading: results.some((result) => result.isLoading),
    isFetching: results.some((result) => result.isFetching),
    error: (results.find((result) => result.error)?.error as Error | undefined) ?? null,
    refetch: () => {
      for (const result of results) void result.refetch();
    },
  };
}

interface UseProgramWideFeedOptions {
  communityId: string;
  programIds: string[];
  search: string;
  limit: number;
  includeApplications: boolean;
  includeMilestones: boolean;
  enabled: boolean;
}

interface ProgramWideFeed {
  items: InboxItem[];
  totalCount: number;
  isLoading: boolean;
  isFetching: boolean;
  error: Error | null;
  refetch: () => void;
}

export function useProgramWideFeed({
  communityId,
  programIds,
  search,
  limit,
  includeApplications,
  includeMilestones,
  enabled,
}: UseProgramWideFeedOptions): ProgramWideFeed {
  const active = enabled && programIds.length > 0;

  const applications = useQueries({
    queries: programIds.map((programId) => ({
      queryKey: ["program-wide-applications", programId, search, limit],
      queryFn: () =>
        fundingPlatformService.applications.getApplicationsByProgram(programId, {
          limit,
          ...(search ? { search } : {}),
        }),
      enabled: active && includeApplications,
      staleTime: 60 * 1000,
    })),
    combine: combineApplications,
  });

  const milestones = useQuery({
    queryKey: ["program-wide-milestones", communityId, programIds, limit],
    queryFn: () => milestoneReportService.getPendingVerification(communityId, 1, limit, programIds),
    enabled: active && includeMilestones,
    staleTime: 60 * 1000,
  });

  const items = useMemo(
    () => [
      ...applications.items,
      ...(milestones.data?.data ?? []).map(pendingMilestoneToInboxItem),
    ],
    [applications.items, milestones.data]
  );

  return {
    items,
    totalCount: applications.total + (milestones.data?.pageInfo.totalItems ?? 0),
    isLoading: applications.isLoading || milestones.isLoading,
    isFetching: applications.isFetching || milestones.isFetching,
    error: applications.error ?? (milestones.error as Error | null) ?? null,
    refetch: () => {
      applications.refetch();
      void milestones.refetch();
    },
  };
}
