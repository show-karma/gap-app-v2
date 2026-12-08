"use client";

import { useState } from "react";
import { InboxProgramFilter } from "@/components/Inbox/InboxProgramFilter";
import { MilestoneFigures } from "./MilestoneFigures";
import { MilestonesByGrantTable } from "./MilestonesByGrantTable";
import { useMilestoneReport } from "./useMilestoneReport";

export function OverviewMilestones({ communityId }: { communityId: string }) {
  const [programId, setProgramId] = useState<string | null>(null);
  const report = useMilestoneReport(communityId, programId ? [programId] : []);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-900 dark:text-white">
          Grants and milestones
        </h2>
        <InboxProgramFilter communityId={communityId} value={programId} onChange={setProgramId} />
      </div>
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-zinc-700 dark:bg-zinc-900">
        <MilestoneFigures stats={report.stats} isLoading={report.isLoading} />
        <h3 className="border-t border-gray-200 px-4 pb-2 pt-4 text-sm font-medium text-gray-900 dark:border-zinc-700 dark:text-white">
          Milestones by grant
        </h3>
        <MilestonesByGrantTable report={report} communityId={communityId} />
      </div>
    </div>
  );
}
