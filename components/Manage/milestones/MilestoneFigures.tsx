"use client";

import type { FC } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import type { MilestoneReportStats } from "@/services/milestone-report.service";
import { cn } from "@/utilities/tailwind";

const percent = (value: number | undefined) => `${Math.round(value ?? 0)}%`;

const Figure: FC<{ label: string; value: string; muted?: boolean }> = ({ label, value, muted }) => (
  <div className="flex min-w-0 flex-col-reverse justify-end gap-0.5">
    <dt className="text-sm leading-snug text-gray-500 dark:text-gray-400">{label}</dt>
    <dd
      className={cn(
        "text-2xl font-bold tabular-nums",
        muted ? "text-gray-500 dark:text-gray-400" : "text-gray-900 dark:text-white"
      )}
    >
      {value}
    </dd>
  </div>
);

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
}

export const MilestoneFigures: FC<MilestoneFiguresProps> = ({ stats, isLoading }) => {
  if (isLoading || !stats) {
    return (
      <div className="grid gap-6 p-4 lg:grid-cols-[3fr_5fr]" aria-busy="true">
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
      </div>
    );
  }

  return (
    <section
      aria-label="Milestone indicators"
      className="grid gap-x-8 gap-y-6 p-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,5fr)] lg:divide-x lg:divide-gray-200 dark:lg:divide-zinc-700"
    >
      <div>
        <h3 className="text-sm font-medium text-gray-900 dark:text-white">Grants</h3>
        <dl className="mt-3 grid grid-cols-3 gap-4">
          <Figure label="Total grants" value={`${stats.totalGrants}`} />
          <Figure label="Projects with milestones" value={`${stats.totalProjectsWithMilestones}`} />
          <Figure
            label="% with milestones"
            value={percent(stats.percentageProjectsWithMilestones)}
          />
        </dl>
      </div>
      <div className="lg:pl-8">
        <h3 className="text-sm font-medium text-gray-900 dark:text-white">Milestones</h3>
        <dl className="mt-3 grid grid-cols-3 gap-4 sm:grid-cols-5">
          <Figure label="Total milestones" value={`${stats.totalMilestones}`} />
          <Figure label="Completed" value={`${stats.totalCompletedMilestones}`} />
          <Figure label="Pending" value={`${stats.totalPendingMilestones}`} />
          <Figure label="Completion rate" value={percent(stats.percentageCompletedMilestones)} />
          <Figure label="Pending rate" value={percent(stats.percentagePendingMilestones)} muted />
        </dl>
        <CompletionBar
          className="mt-4"
          completed={stats.totalCompletedMilestones}
          total={stats.totalMilestones}
        />
      </div>
    </section>
  );
};
