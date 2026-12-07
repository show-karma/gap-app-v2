"use client";

import type { FC } from "react";
import React from "react";
import type { InboxStats } from "@/components/Inbox/types";
import { cn } from "@/utilities/tailwind";

interface InboxHeaderProps {
  stats: InboxStats;
  /**
   * Community admins get the stage chips below the header instead of these
   * pills. The two used to render side by side over the same four filters —
   * same keys, same handler, same counts — so clicking either lit up both.
   * The chips win: they also carry "All" and "Follow-up due", and they read
   * as controls rather than as statistics that happen to be clickable.
   */
  isCommunityAdmin?: boolean;
  showQueueSummary?: boolean;
}

const InboxHeaderComponent: FC<InboxHeaderProps> = ({
  stats,
  isCommunityAdmin = false,
  showQueueSummary = true,
}) => {
  // The admin queue is a working surface, not a landing page: the title drops
  // to breadcrumb scale and the summary moves inline, which is ~230px of
  // vertical space handed back to the queue itself.
  if (isCommunityAdmin) {
    return (
      <div>
        <h1 className="text-base font-semibold leading-tight text-gray-900 dark:text-white">
          Action Items
        </h1>
        {showQueueSummary && (
          <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">
            What needs a nudge from you, ordered by when you said you&apos;d follow up.
          </p>
        )}
      </div>
    );
  }

  const counts = [
    { key: "action", value: stats.action, label: "waiting on you", urgent: false },
    { key: "overdue", value: stats.overdue, label: "overdue", urgent: true },
    { key: "waiting", value: stats.waiting, label: "in progress", urgent: false },
    { key: "done", value: stats.done, label: "cleared", urgent: false },
  ].filter((count) => count.key !== "overdue" || count.value > 0);

  return (
    <div>
      <h1 className="text-base font-semibold leading-tight text-gray-900 dark:text-white">
        Action Items
      </h1>
      <p className="mt-0.5 flex flex-wrap gap-x-1.5 text-sm text-gray-500 dark:text-gray-400">
        <span>Assigned to you:</span>
        {counts.map((count, index) => (
          <span
            key={count.key}
            className={cn(count.urgent && "font-medium text-red-600 dark:text-red-400")}
          >
            <span
              className={cn(
                "font-medium tabular-nums",
                !count.urgent && "text-gray-900 dark:text-white"
              )}
            >
              {count.value}
            </span>{" "}
            {count.label}
            {index < counts.length - 1 && <span aria-hidden="true"> ·</span>}
          </span>
        ))}
      </p>
    </div>
  );
};

export const InboxHeader = React.memo(InboxHeaderComponent);
InboxHeader.displayName = "InboxHeader";
