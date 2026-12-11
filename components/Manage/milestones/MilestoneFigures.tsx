"use client";

import {
  CalendarDaysIcon,
  CheckBadgeIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon,
  FlagIcon,
  ShieldCheckIcon,
} from "@heroicons/react/24/outline";
import type { FC } from "react";
import { ATTENTION_META } from "@/components/Inbox/attentionMeta";
import { StatTile } from "@/components/Manage/OverviewFigure";
import { Skeleton } from "@/components/ui/skeleton";
import { attentionCount } from "@/hooks/useCommunityOverviewStats";
import type { OverviewScopeStats } from "@/services/community-overview.service";
import { PAGES } from "@/utilities/pages";

const SKELETON_TILES = ["a", "b", "c", "d", "e", "f"];

const GRID = "grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6";

interface MilestoneFiguresProps {
  stats: OverviewScopeStats | undefined;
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
  if (isLoading || !stats) {
    return (
      <div aria-busy="true" className={GRID}>
        {SKELETON_TILES.map((key) => (
          <Skeleton key={key} className="h-[4.75rem] rounded-xl" />
        ))}
      </div>
    );
  }

  const queueHref = (stage: "awaiting_review" | "past_due") =>
    PAGES.MANAGE.ACTION_ITEMS_FILTERED(communityId, {
      kind: "milestone",
      stage,
      programId: programId ?? undefined,
    });
  const { milestones, attention } = stats;

  return (
    <dl aria-label="Milestone indicators" className={GRID}>
      <StatTile
        label={ATTENTION_META.awaiting_review.label}
        value={attentionCount(attention, "awaiting_review")}
        href={queueHref("awaiting_review")}
        icon={<ShieldCheckIcon className="h-5 w-5 text-primary-600 dark:text-primary-400" />}
        accentColor="bg-primary-50 dark:bg-primary-900/20"
      />
      <StatTile
        label={ATTENTION_META.past_due.label}
        value={attentionCount(attention, "past_due")}
        href={queueHref("past_due")}
        icon={<ExclamationTriangleIcon className="h-5 w-5 text-red-600 dark:text-red-400" />}
        accentColor="bg-red-50 dark:bg-red-900/20"
      />
      <StatTile
        label="Total Milestones"
        value={milestones.total}
        icon={<FlagIcon className="h-5 w-5 text-purple-600 dark:text-purple-400" />}
        accentColor="bg-purple-50 dark:bg-purple-900/20"
      />
      <StatTile
        label="Delivered"
        value={milestones.delivered}
        icon={<CheckCircleIcon className="h-5 w-5 text-green-600 dark:text-green-400" />}
        accentColor="bg-green-50 dark:bg-green-900/20"
      />
      <StatTile
        label="Verified"
        value={milestones.verified}
        icon={<CheckBadgeIcon className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />}
        accentColor="bg-emerald-50 dark:bg-emerald-900/20"
      />
      <StatTile
        label="Not yet due"
        value={milestones.notDue}
        icon={<CalendarDaysIcon className="h-5 w-5 text-sky-600 dark:text-sky-400" />}
        accentColor="bg-sky-50 dark:bg-sky-900/20"
      />
    </dl>
  );
};
