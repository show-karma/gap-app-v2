"use client";

import { useState } from "react";
import { InboxProgramFilter } from "@/components/Inbox/InboxProgramFilter";
import { SectionHeading } from "@/components/Manage/OverviewFigure";
import { Button } from "@/components/ui/button";
import { useCommunityOverviewStats } from "@/hooks/useCommunityOverviewStats";
import { MilestoneFigures } from "./MilestoneFigures";
import { MilestonesByGrantTable } from "./MilestonesByGrantTable";
import { MilestonesExportCsvButton } from "./MilestonesExportCsvButton";
import { useMilestoneReport } from "./useMilestoneReport";

export function OverviewMilestones({ communityId }: { communityId: string }) {
  const [programId, setProgramId] = useState<string | null>(null);
  const programIds = programId ? [programId] : [];
  const overview = useCommunityOverviewStats(communityId, programIds);
  const report = useMilestoneReport(communityId, programIds);

  return (
    <section aria-label="Grants and milestones">
      <SectionHeading
        title="Grants and milestones"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <InboxProgramFilter
              communityId={communityId}
              value={programId}
              onChange={setProgramId}
            />
            <MilestonesExportCsvButton communityId={communityId} programId={programId} />
          </div>
        }
      />
      {overview.isError ? (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-gray-400">
          Failed to load milestone figures.
          <Button type="button" variant="ghost" size="sm" onClick={() => overview.refetch()}>
            Try again
          </Button>
        </div>
      ) : (
        <MilestoneFigures
          stats={overview.data?.community}
          isLoading={overview.isLoading}
          communityId={communityId}
          programId={programId}
        />
      )}
      <div className="mt-4 overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-zinc-700 dark:bg-zinc-900">
        <h3 className="px-4 py-3 text-sm font-medium text-gray-900 dark:text-white">
          Milestones by grant
        </h3>
        <MilestonesByGrantTable report={report} communityId={communityId} />
      </div>
    </section>
  );
}
