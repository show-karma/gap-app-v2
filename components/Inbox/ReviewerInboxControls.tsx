"use client";

import type { FC, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { IReviewerInboxStats } from "@/types/funding-platform";
import { cn } from "@/utilities/tailwind";
import { InboxFiltersMenu } from "./InboxFiltersMenu";
import { InboxKindFilter } from "./InboxKindFilter";
import { InboxProgramFilter } from "./InboxProgramFilter";
import type { ReviewerFilters, ReviewerScope, ReviewerSort } from "./reviewerFilters";
import { BUCKET_META } from "./statusToBucket";
import type { ReviewBucket } from "./types";

interface SegmentedOption<T> {
  key: T;
  label: string;
}

function Segmented<T extends string | null>({
  label,
  value,
  options,
  onChange,
  className,
}: {
  label: string;
  value: T;
  options: SegmentedOption<T>[];
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <fieldset
      aria-label={label}
      className={cn("inline-flex rounded-lg bg-gray-100 p-0.5 dark:bg-zinc-800", className)}
    >
      {options.map((option) => {
        const active = option.key === value;
        return (
          <Button
            key={option.key ?? "all"}
            type="button"
            variant="ghost"
            size="chip"
            aria-pressed={active}
            onClick={() => onChange(option.key)}
            className={cn(
              "flex-1 whitespace-nowrap rounded-md font-medium focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-500",
              active
                ? "bg-white text-gray-900 shadow-sm hover:bg-white dark:bg-zinc-950 dark:text-white dark:hover:bg-zinc-950"
                : "text-gray-500 hover:bg-transparent hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
            )}
          >
            {option.label}
          </Button>
        );
      })}
    </fieldset>
  );
}

const SCOPE_OPTIONS: SegmentedOption<ReviewerScope>[] = [
  { key: "mine", label: "Assigned to me" },
  { key: "program", label: "All in program" },
];

const BUCKET_OPTIONS: SegmentedOption<ReviewBucket | null>[] = [
  { key: null, label: "All" },
  ...(Object.keys(BUCKET_META) as ReviewBucket[]).map((bucket) => ({
    key: bucket,
    label: BUCKET_META[bucket].label,
  })),
];

const SORT_OPTIONS: SegmentedOption<ReviewerSort>[] = [
  { key: "priority", label: "Priority" },
  { key: "recent", label: "Most recent" },
];

interface ReviewerInboxControlsProps {
  communityId: string;
  stats: IReviewerInboxStats;
  scope: ReviewerScope;
  onScopeChange: (scope: ReviewerScope) => void;
  programId: string | null;
  onProgramChange: (programId: string | null) => void;
  filters: ReviewerFilters;
  onFiltersChange: (filters: ReviewerFilters) => void;
  onClear: () => void;
}

export const ReviewerInboxControls: FC<ReviewerInboxControlsProps> = ({
  communityId,
  stats,
  scope,
  onScopeChange,
  programId,
  onProgramChange,
  filters,
  onFiltersChange,
  onClear,
}) => {
  const set = (patch: Partial<ReviewerFilters>) => onFiltersChange({ ...filters, ...patch });
  const activeCount = [
    filters.kind,
    filters.bucket,
    programId,
    filters.search.trim() || null,
    filters.sort === "recent" ? filters.sort : null,
  ].filter(Boolean).length;

  const rows: { label: string; control: ReactNode }[] = [
    {
      label: "Type",
      control: (
        <InboxKindFilter stats={stats} value={filters.kind} onChange={(kind) => set({ kind })} />
      ),
    },
    {
      label: "Status",
      control: (
        <Segmented
          label="Status"
          value={filters.bucket}
          options={BUCKET_OPTIONS}
          onChange={(bucket) => set({ bucket })}
          className="grid w-full grid-cols-2"
        />
      ),
    },
    {
      label: "Program",
      control: (
        <InboxProgramFilter
          communityId={communityId}
          value={programId}
          onChange={onProgramChange}
        />
      ),
    },
    {
      label: "Order",
      control: (
        <Segmented
          label="Order"
          value={filters.sort}
          options={SORT_OPTIONS}
          onChange={(sort) => set({ sort })}
        />
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-3 border-b border-gray-200 pb-3 dark:border-zinc-700 sm:flex-row sm:items-center">
      <Segmented
        label="Show"
        value={scope}
        options={SCOPE_OPTIONS}
        onChange={onScopeChange}
        className="w-full sm:w-auto"
      />
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <Input
          type="search"
          aria-label="Search action items"
          placeholder="Search action items"
          value={filters.search}
          onChange={(event) => set({ search: event.target.value })}
          className="h-9 min-w-0 flex-1"
        />
        <InboxFiltersMenu activeCount={activeCount} rows={rows} onClear={onClear} />
      </div>
    </div>
  );
};

export function ProgramScopeEmpty({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-gray-200 bg-gray-50 p-8 text-center dark:border-zinc-700 dark:bg-zinc-900/60">
      {children}
    </div>
  );
}
