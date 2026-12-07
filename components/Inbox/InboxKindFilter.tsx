"use client";

import React, { type FC } from "react";
import type { IReviewerInboxStats, InboxKindFilter as Kind } from "@/types/funding-platform";
import { InboxSelectFilter } from "./InboxSelectFilter";

interface InboxKindFilterProps {
  stats: IReviewerInboxStats;
  /** `null` = both streams. */
  value: Kind | null;
  onChange: (value: Kind | null) => void;
}

/**
 * Which stream the queue shows. Counts come from the full-feed stats so they
 * hold steady while a stage filter is active.
 */
const InboxKindFilterComponent: FC<InboxKindFilterProps> = ({ stats, value, onChange }) => (
  <InboxSelectFilter
    name="type"
    value={value}
    onChange={onChange}
    options={[
      { key: null, label: "All types", count: stats.applications + stats.milestones },
      { key: "application", label: "Applications", count: stats.applications },
      { key: "milestone", label: "Approved Projects", count: stats.milestones },
    ]}
  />
);

export const InboxKindFilter = React.memo(InboxKindFilterComponent);
InboxKindFilter.displayName = "InboxKindFilter";
