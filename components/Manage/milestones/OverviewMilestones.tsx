"use client";

import { useState } from "react";
import { InboxProgramFilter } from "@/components/Inbox/InboxProgramFilter";
import { SectionHeading } from "@/components/Manage/OverviewFigure";
import { MilestoneFigures } from "./MilestoneFigures";
import { MilestonesByGrantTable } from "./MilestonesByGrantTable";
import { useMilestoneReport } from "./useMilestoneReport";

export function OverviewMilestones({ communityId }: { communityId: string }) {
  const [programId, setProgramId] = useState<string | null>(null);
  const report = useMilestoneReport(communityId, programId ? [programId] : []);

  return (
    <section aria-label="Grants and milestones">
      <SectionHeading
        title="Grants and milestones"
        action={
          <InboxProgramFilter communityId={communityId} value={programId} onChange={setProgramId} />
        }
      />
      <MilestoneFigures
        stats={report.stats}
        isLoading={report.isLoading}
        communityId={communityId}
        programId={programId}
      />
      <div className="mt-4 overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-zinc-700 dark:bg-zinc-900">
        <h3 className="px-4 py-3 text-sm font-medium text-gray-900 dark:text-white">
          Milestones by grant
        </h3>
        <MilestonesByGrantTable report={report} communityId={communityId} />
      </div>
    </section>
  );
}
