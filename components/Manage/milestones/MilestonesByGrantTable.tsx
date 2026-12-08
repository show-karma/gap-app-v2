"use client";

import type { FC } from "react";
import { SortableHeader } from "@/components/Utilities/SortableHeader";
import TablePagination from "@/components/Utilities/TablePagination";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type {
  MilestoneReportRow,
  MilestoneReportSortField,
} from "@/services/milestone-report.service";
import { Link } from "@/src/components/navigation/Link";
import { normalizeProgramId } from "@/utilities/normalizeProgramId";
import { PAGES } from "@/utilities/pages";
import { cn } from "@/utilities/tailwind";
import { CompletionBar } from "./MilestoneFigures";
import type { MilestoneReportState } from "./useMilestoneReport";

const SKELETON_ROWS = ["a", "b", "c", "d", "e"];

const Count: FC<{ value: number; tone?: "pending" | "late" }> = ({ value, tone }) => (
  <span
    className={cn(
      "tabular-nums",
      value === 0 && "text-gray-400 dark:text-zinc-500",
      value > 0 && tone === "pending" && "font-medium text-gray-900 dark:text-white",
      value > 0 && tone === "late" && "font-medium text-red-600 dark:text-red-400",
      value > 0 && !tone && "text-gray-900 dark:text-white"
    )}
  >
    {value}
  </span>
);

function completionPercent(row: MilestoneReportRow) {
  return row.totalMilestones > 0
    ? Math.round((row.completedMilestones / row.totalMilestones) * 100)
    : 0;
}

function milestonesHref(communityId: string, row: MilestoneReportRow) {
  return row.programId
    ? PAGES.MANAGE.FUNDING_PLATFORM.MILESTONES(
        communityId,
        normalizeProgramId(row.programId),
        row.projectUid
      )
    : PAGES.PROJECT.MILESTONES_AND_UPDATES(row.projectSlug, row.grantUid);
}

interface MilestonesByGrantTableProps {
  report: MilestoneReportState;
  communityId: string;
}

export const MilestonesByGrantTable: FC<MilestonesByGrantTableProps> = ({
  report,
  communityId,
}) => {
  const { rows, isLoading, isFetching, error, refetch, sortField, sortOrder, handleSort } = report;
  const header = (label: string, field: MilestoneReportSortField, className?: string) => (
    <SortableHeader
      label={label}
      field={field}
      sortBy={sortField}
      sortOrder={sortOrder}
      onSort={handleSort}
      className={className}
    />
  );

  if (error) {
    return (
      <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
        <p className="text-sm text-gray-600 dark:text-gray-400">Failed to load milestones.</p>
        <Button variant="outline" size="sm" onClick={() => void refetch()}>
          Try again
        </Button>
      </div>
    );
  }

  return (
    <div className={cn("transition-opacity", isFetching && !isLoading && "opacity-60")}>
      <ul className="divide-y divide-gray-100 border-t border-gray-200 sm:hidden dark:divide-zinc-800 dark:border-zinc-700">
        {isLoading ? (
          SKELETON_ROWS.map((key) => (
            <li key={key} className="px-4 py-3">
              <Skeleton className="h-10 w-full" />
            </li>
          ))
        ) : rows.length === 0 ? (
          <li className="px-4 py-10 text-center text-sm text-gray-500 dark:text-gray-400">
            No grants with milestones yet.
          </li>
        ) : (
          rows.map((row) => (
            <li key={`${row.grantUid}-${row.programId ?? ""}`} className="px-4 py-3">
              <Link
                href={milestonesHref(communityId, row)}
                className="line-clamp-2 text-sm font-medium text-gray-900 hover:text-primary-700 hover:underline dark:text-white dark:hover:text-primary-300"
              >
                {row.grantTitle || "Untitled grant"}
              </Link>
              <p className="line-clamp-1 text-xs text-gray-500 dark:text-gray-400">
                {row.projectTitle}
              </p>
              <dl className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500 dark:text-gray-400">
                <div className="flex gap-1">
                  <dt>Total</dt>
                  <dd>
                    <Count value={row.totalMilestones} />
                  </dd>
                </div>
                <div className="flex gap-1">
                  <dt>Pending</dt>
                  <dd>
                    <Count value={row.pendingMilestones} tone="pending" />
                  </dd>
                </div>
                <div className="flex gap-1">
                  <dt>Past due</dt>
                  <dd>
                    <Count value={row.pastDueMilestones ?? 0} tone="late" />
                  </dd>
                </div>
                <div className="flex items-center gap-1.5">
                  <dt>Completed</dt>
                  <dd className="flex items-center gap-1.5">
                    <Count value={row.completedMilestones} />
                    <CompletionBar
                      className="w-10"
                      completed={row.completedMilestones}
                      total={row.totalMilestones}
                    />
                    <span className="tabular-nums">{completionPercent(row)}%</span>
                  </dd>
                </div>
              </dl>
            </li>
          ))
        )}
      </ul>
      <div className="relative hidden overflow-x-auto sm:block">
        <table className="w-full min-w-[36rem] text-sm">
          <thead className="border-y border-gray-200 dark:border-zinc-700">
            <tr>
              {header("Grant", "grantTitle")}
              {header("Project", "projectTitle", "hidden lg:table-cell")}
              {header("Total", "totalMilestones")}
              {header("Pending", "pendingMilestones")}
              {header("Past due", "pastDueMilestones")}
              {header("Completed", "completedMilestones")}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-zinc-800">
            {isLoading ? (
              SKELETON_ROWS.map((key) => (
                <tr key={key}>
                  <td colSpan={6} className="px-4 py-3">
                    <Skeleton className="h-5 w-full" />
                  </td>
                </tr>
              ))
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-gray-500 dark:text-gray-400">
                  No grants with milestones yet.
                </td>
              </tr>
            ) : (
              rows.map((row) => {
                const pct = completionPercent(row);
                return (
                  <tr
                    key={`${row.grantUid}-${row.programId ?? ""}`}
                    className="hover:bg-gray-50 dark:hover:bg-zinc-800/50"
                  >
                    <td className="min-w-[11rem] max-w-[260px] px-4 py-2.5">
                      <Link
                        href={milestonesHref(communityId, row)}
                        className="line-clamp-1 font-medium text-gray-900 hover:text-primary-700 hover:underline dark:text-white dark:hover:text-primary-300"
                      >
                        {row.grantTitle || "Untitled grant"}
                      </Link>
                      <span className="line-clamp-1 text-xs text-gray-500 lg:hidden dark:text-gray-400">
                        {row.projectTitle}
                      </span>
                    </td>
                    <td className="hidden max-w-[220px] px-4 py-2.5 text-gray-600 lg:table-cell dark:text-gray-300">
                      <span className="line-clamp-1">{row.projectTitle}</span>
                    </td>
                    <td className="px-4 py-2.5">
                      <Count value={row.totalMilestones} />
                    </td>
                    <td className="px-4 py-2.5">
                      <Count value={row.pendingMilestones} tone="pending" />
                    </td>
                    <td className="px-4 py-2.5">
                      <Count value={row.pastDueMilestones ?? 0} tone="late" />
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2">
                        <Count value={row.completedMilestones} />
                        <CompletionBar
                          className="w-14"
                          completed={row.completedMilestones}
                          total={row.totalMilestones}
                        />
                        <span className="w-9 text-xs tabular-nums text-gray-500 dark:text-gray-400">
                          {pct}%
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      {report.totalItems > report.pageLimit && (
        <TablePagination
          currentPage={report.page}
          setCurrentPage={report.setPage}
          postsPerPage={report.pageLimit}
          totalPosts={report.totalItems}
        />
      )}
    </div>
  );
};
