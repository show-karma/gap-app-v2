"use client";

import {
  ArrowRightIcon,
  ClipboardDocumentListIcon,
  ClockIcon,
  CurrencyDollarIcon,
  ExclamationTriangleIcon,
  FlagIcon,
} from "@heroicons/react/24/outline";
import { useParams } from "next/navigation";
import { useMemo } from "react";
import { NoProgramsEmptyState } from "@/components/FundingPlatform/NoProgramsEmptyState";
import { ATTENTION_META } from "@/components/Inbox/attentionMeta";
import { OverviewMilestones } from "@/components/Manage/milestones/OverviewMilestones";
import { SectionHeading, StatTile } from "@/components/Manage/OverviewFigure";
import { OverviewPrograms } from "@/components/Manage/OverviewPrograms";
import { useQueueCounts } from "@/components/Manage/useQueueCounts";
import { Spinner } from "@/components/Utilities/Spinner";
import { useFundingPrograms } from "@/hooks/useFundingPlatform";
import { Link } from "@/src/components/navigation/Link";
import type { Community } from "@/types/v2/community";
import { PAGES } from "@/utilities/pages";
import { cn } from "@/utilities/tailwind";

export function DashboardOverview({ community }: { community: Community }) {
  const { communityId } = useParams() as { communityId: string };
  const slug = community?.details?.slug || communityId;

  const {
    programs,
    isLoading: programsLoading,
    error: programsError,
    refetch: refetchPrograms,
  } = useFundingPrograms(communityId);
  const queueCount = useQueueCounts(slug);

  const stats = useMemo(() => {
    if (!programs || programs.length === 0) {
      return {
        totalPrograms: 0,
        totalApplications: 0,
        approvedApplications: 0,
        activePrograms: 0,
      };
    }

    return programs.reduce(
      (acc, program) => {
        const metrics = program.metrics;
        const isActive = program.applicationConfig?.isEnabled || false;
        return {
          totalPrograms: acc.totalPrograms + 1,
          totalApplications: acc.totalApplications + (metrics?.totalApplications || 0),
          approvedApplications: acc.approvedApplications + (metrics?.approvedApplications || 0),
          activePrograms: acc.activePrograms + (isActive ? 1 : 0),
        };
      },
      {
        totalPrograms: 0,
        totalApplications: 0,
        approvedApplications: 0,
        activePrograms: 0,
      }
    );
  }, [programs]);

  const unconfiguredCount =
    programs?.filter((p) => !p.applicationConfig?.formSchema?.fields?.length).length ?? 0;

  if (programsLoading) {
    return (
      <div className="flex items-center justify-center min-h-[300px]">
        <Spinner />
      </div>
    );
  }

  if (programsError) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[300px] gap-3">
        <p className="text-sm text-gray-500 dark:text-gray-400">Failed to load program data.</p>
        <button
          type="button"
          onClick={() => refetchPrograms()}
          className="text-sm font-medium text-primary-600 hover:text-primary-700 dark:text-primary-400 dark:hover:text-primary-300"
        >
          Try again
        </button>
      </div>
    );
  }

  const hasPrograms = Boolean(programs && programs.length > 0);
  const fundingPlatformHref = PAGES.ADMIN.FUNDING_PLATFORM(slug);
  const programsHref = PAGES.MANAGE.FUNDING_PLATFORM.ROOT(slug);
  const viewAll = (
    <Link
      href={fundingPlatformHref}
      className="text-xs font-medium text-primary-600 dark:text-primary-400 hover:text-primary-700 dark:hover:text-primary-300 flex items-center gap-1"
    >
      View all
      <ArrowRightIcon className="w-3 h-3" />
    </Link>
  );

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Overview</h1>

      <div className="grid gap-x-4 gap-y-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section aria-label="Applications">
          <SectionHeading title="Applications" />
          <dl className="grid grid-cols-3 gap-3 sm:gap-4">
            <StatTile
              label={ATTENTION_META.pending_review.label}
              value={queueCount("pending_review")}
              icon={<ClockIcon className="w-5 h-5 text-orange-600 dark:text-orange-400" />}
              accentColor="bg-orange-50 dark:bg-orange-900/20"
              href={PAGES.MANAGE.ACTION_ITEMS_FILTERED(slug, {
                kind: "application",
                stage: "pending_review",
              })}
            />
            <StatTile
              label="Total Applications"
              value={stats.totalApplications}
              icon={
                <ClipboardDocumentListIcon className="w-5 h-5 text-purple-600 dark:text-purple-400" />
              }
              accentColor="bg-purple-50 dark:bg-purple-900/20"
              href={programsHref}
            />
            <StatTile
              label="Approved"
              value={stats.approvedApplications}
              icon={<FlagIcon className="w-5 h-5 text-green-600 dark:text-green-400" />}
              accentColor="bg-green-50 dark:bg-green-900/20"
              href={programsHref}
            />
          </dl>
        </section>

        <section aria-label="Programs">
          <SectionHeading title="Programs" action={hasPrograms ? viewAll : undefined} />
          <dl className={cn("grid gap-3 sm:gap-4", unconfiguredCount > 0 && "grid-cols-2")}>
            <StatTile
              label="Active Programs"
              value={stats.activePrograms}
              icon={<CurrencyDollarIcon className="w-5 h-5 text-blue-600 dark:text-blue-400" />}
              accentColor="bg-blue-50 dark:bg-blue-900/20"
              href={PAGES.MANAGE.FUNDING_PLATFORM.ROOT(slug, "enabled")}
            />
            {unconfiguredCount > 0 && (
              <StatTile
                label="Need configuration"
                value={unconfiguredCount}
                icon={
                  <ExclamationTriangleIcon className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                }
                accentColor="bg-amber-50 dark:bg-amber-900/20"
              />
            )}
          </dl>
        </section>
      </div>

      {hasPrograms && programs ? (
        <OverviewPrograms programs={programs} slug={slug} />
      ) : (
        <NoProgramsEmptyState
          title="Create your first program"
          className="bg-white dark:bg-zinc-900 rounded-xl border border-gray-200 dark:border-zinc-700"
          action={
            <Link
              href={`${fundingPlatformHref}?create=true`}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 rounded-lg transition-colors"
            >
              Create your first program
            </Link>
          }
        />
      )}

      {hasPrograms && <OverviewMilestones communityId={slug} />}
    </div>
  );
}
