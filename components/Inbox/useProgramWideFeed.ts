import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { fundingPlatformService } from "@/services/fundingPlatformService";
import { milestoneReportService } from "@/services/milestone-report.service";
import { normalizeProgramId } from "@/utilities/normalizeProgramId";
import { applicationToInboxItem, pendingMilestoneToInboxItem } from "./reviewerFilters";
import type { InboxItem } from "./types";

const PROGRAM_PAGE_SIZE = 50;

interface UseProgramWideFeedOptions {
  communityId: string;
  programId: string | null;
  search: string;
  includeApplications: boolean;
  includeMilestones: boolean;
  enabled: boolean;
}

interface ProgramWideFeed {
  items: InboxItem[];
  isLoading: boolean;
  isFetching: boolean;
  error: Error | null;
  refetch: () => void;
}

export function useProgramWideFeed({
  communityId,
  programId,
  search,
  includeApplications,
  includeMilestones,
  enabled,
}: UseProgramWideFeedOptions): ProgramWideFeed {
  const bareProgramId = programId ? normalizeProgramId(programId) : null;
  const active = enabled && bareProgramId !== null;

  const applications = useQuery({
    queryKey: ["program-wide-applications", bareProgramId, search],
    queryFn: () =>
      fundingPlatformService.applications.getApplicationsByProgram(bareProgramId ?? "", {
        limit: PROGRAM_PAGE_SIZE,
        ...(search ? { search } : {}),
      }),
    enabled: active && includeApplications,
    staleTime: 60 * 1000,
  });

  const milestones = useQuery({
    queryKey: ["program-wide-milestones", communityId, bareProgramId],
    queryFn: () =>
      milestoneReportService.getPendingVerification(communityId, 1, PROGRAM_PAGE_SIZE, [
        bareProgramId ?? "",
      ]),
    enabled: active && includeMilestones,
    staleTime: 60 * 1000,
  });

  const items = useMemo(
    () => [
      ...(applications.data?.applications ?? []).map(applicationToInboxItem),
      ...(milestones.data?.data ?? []).map(pendingMilestoneToInboxItem),
    ],
    [applications.data, milestones.data]
  );

  return {
    items,
    isLoading: applications.isLoading || milestones.isLoading,
    isFetching: applications.isFetching || milestones.isFetching,
    error: (applications.error as Error | null) ?? (milestones.error as Error | null) ?? null,
    refetch: () => {
      void applications.refetch();
      void milestones.refetch();
    },
  };
}
