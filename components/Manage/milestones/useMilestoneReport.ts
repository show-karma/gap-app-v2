import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import {
  type MilestoneReportSortField,
  milestoneReportService,
} from "@/services/milestone-report.service";
import { QUERY_KEYS } from "@/utilities/queryKeys";

const PAGE_LIMIT = 10;

export function useMilestoneReport(communityId: string, programIds: string[]) {
  const [page, setPage] = useState(1);
  const [sortField, setSortField] = useState<MilestoneReportSortField>("pendingMilestones");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const scopeKey = programIds.join(",");
  const [lastScopeKey, setLastScopeKey] = useState(scopeKey);
  if (lastScopeKey !== scopeKey) {
    setLastScopeKey(scopeKey);
    setPage(1);
  }

  const query = useQuery({
    queryKey: QUERY_KEYS.COMMUNITY.REPORT_MILESTONES(
      communityId,
      page,
      sortField,
      sortOrder,
      programIds,
      PAGE_LIMIT
    ),
    queryFn: () =>
      milestoneReportService.getReport(
        communityId,
        page,
        PAGE_LIMIT,
        sortField,
        sortOrder,
        programIds
      ),
    enabled: Boolean(communityId),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });

  const handleSort = useCallback(
    (field: MilestoneReportSortField) => {
      if (field === sortField) {
        setSortOrder((current) => (current === "desc" ? "asc" : "desc"));
      } else {
        setSortField(field);
        setSortOrder(field === "grantTitle" || field === "projectTitle" ? "asc" : "desc");
      }
      setPage(1);
    },
    [sortField]
  );

  return {
    stats: query.data?.stats,
    rows: query.data?.data ?? [],
    totalItems: query.data?.pageInfo.totalItems ?? 0,
    isLoading: query.isPending,
    isFetching: query.isFetching,
    error: query.error,
    refetch: query.refetch,
    page,
    setPage,
    pageLimit: PAGE_LIMIT,
    sortField,
    sortOrder,
    handleSort,
  };
}

export type MilestoneReportState = ReturnType<typeof useMilestoneReport>;
