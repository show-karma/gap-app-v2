"use client";

import {
  ArrowTrendingUpIcon,
  ChartBarIcon,
  CheckCircleIcon,
  ClipboardDocumentListIcon,
  ClockIcon,
  ExclamationCircleIcon,
  ExclamationTriangleIcon,
  FlagIcon,
  FolderOpenIcon,
  ShieldCheckIcon,
} from "@heroicons/react/24/outline";
import type { FC } from "react";
import { ATTENTION_META } from "@/components/Inbox/attentionMeta";
import { StatTile } from "@/components/Manage/OverviewFigure";
import { useQueueCounts } from "@/components/Manage/useQueueCounts";
import { Skeleton } from "@/components/ui/skeleton";
import type { MilestoneReportStats } from "@/services/milestone-report.service";
import { PAGES } from "@/utilities/pages";
import { cn } from "@/utilities/tailwind";

const percent = (value: number | undefined) => `${(value ?? 0).toFixed(1)}%`;

const SKELETON_TILES = ["a", "b", "c", "d", "e", "f", "g", "h"];

const GRID = "grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5";

export const CompletionBar: FC<{ completed: number; total: number; className?: string }> = ({
  completed,
  total,
  className,
}) => {
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
  return (
    <div
      aria-hidden="true"
      className={cn(
        "h-1.5 w-full overflow-hidden rounded-full bg-gray-200 dark:bg-zinc-700",
        className
      )}
    >
      <div
        className="h-full rounded-full bg-primary-500 transition-[width] duration-300 ease-out motion-reduce:transition-none"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
};

interface MilestoneFiguresProps {
  stats: MilestoneReportStats | undefined;
  isLoading: boolean;
  communityId: string;
  programId: string | null;
}

export const MilestoneFigures: FC<MilestoneFiguresProps> = ({
  stats,
  isLoading,
  communityId,
  programId,
}) => {
  const queueCount = useQueueCounts(communityId, programId);
  const queueHref = (stage: "awaiting_review" | "past_due") =>
    PAGES.MANAGE.ACTION_ITEMS_FILTERED(communityId, {
      kind: "milestone",
      stage,
      programId: programId ?? undefined,
    });
  const queueTiles = (
    <>
      <StatTile
        label={ATTENTION_META.awaiting_review.label}
        value={queueCount("awaiting_review")}
        href={queueHref("awaiting_review")}
        icon={<ShieldCheckIcon className="h-5 w-5 text-primary-600 dark:text-primary-400" />}
        accentColor="bg-primary-50 dark:bg-primary-900/20"
      />
      <StatTile
        label={ATTENTION_META.past_due.label}
        value={queueCount("past_due")}
        href={queueHref("past_due")}
        icon={<ExclamationTriangleIcon className="h-5 w-5 text-red-600 dark:text-red-400" />}
        accentColor="bg-red-50 dark:bg-red-900/20"
      />
    </>
  );

  if (isLoading || !stats) {
    return (
      <dl aria-busy="true" className={GRID}>
        {queueTiles}
        {SKELETON_TILES.map((key) => (
          <Skeleton key={key} className="h-[4.75rem] rounded-xl" />
        ))}
      </dl>
    );
  }

  return (
    <dl aria-label="Milestone indicators" className={GRID}>
      {queueTiles}
      <StatTile
        label="Total Grants"
        value={stats.totalGrants}
        icon={<ClipboardDocumentListIcon className="h-5 w-5 text-blue-600 dark:text-blue-400" />}
        accentColor="bg-blue-50 dark:bg-blue-900/20"
      />
      <StatTile
        label="Projects with Milestones"
        value={stats.totalProjectsWithMilestones}
        icon={<FolderOpenIcon className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />}
        accentColor="bg-indigo-50 dark:bg-indigo-900/20"
      />
      <StatTile
        label="% with Milestones"
        value={percent(stats.percentageProjectsWithMilestones)}
        icon={<ChartBarIcon className="h-5 w-5 text-sky-600 dark:text-sky-400" />}
        accentColor="bg-sky-50 dark:bg-sky-900/20"
      />
      <StatTile
        label="Total Milestones"
        value={stats.totalMilestones}
        icon={<FlagIcon className="h-5 w-5 text-purple-600 dark:text-purple-400" />}
        accentColor="bg-purple-50 dark:bg-purple-900/20"
      />
      <StatTile
        label="Completed"
        value={stats.totalCompletedMilestones}
        icon={<CheckCircleIcon className="h-5 w-5 text-green-600 dark:text-green-400" />}
        accentColor="bg-green-50 dark:bg-green-900/20"
      />
      <StatTile
        label="Pending"
        value={stats.totalPendingMilestones}
        icon={<ClockIcon className="h-5 w-5 text-orange-600 dark:text-orange-400" />}
        accentColor="bg-orange-50 dark:bg-orange-900/20"
      />
      <StatTile
        label="Completion Rate"
        value={percent(stats.percentageCompletedMilestones)}
        icon={<ArrowTrendingUpIcon className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />}
        accentColor="bg-emerald-50 dark:bg-emerald-900/20"
      >
        <CompletionBar
          className="mt-2"
          completed={stats.totalCompletedMilestones}
          total={stats.totalMilestones}
        />
      </StatTile>
      <StatTile
        label="Pending Rate"
        value={percent(stats.percentagePendingMilestones)}
        icon={<ExclamationCircleIcon className="h-5 w-5 text-amber-600 dark:text-amber-400" />}
        accentColor="bg-amber-50 dark:bg-amber-900/20"
      />
    </dl>
  );
};
