"use client";

import { ChevronRightIcon } from "@heroicons/react/20/solid";
import pluralize from "pluralize";
import { type FC, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import type {
  OverviewApplicationCounts,
  OverviewProgramStats,
} from "@/services/community-overview.service";
import { Link } from "@/src/components/navigation/Link";
import { PAGES } from "@/utilities/pages";
import { cn } from "@/utilities/tailwind";

type Counts = OverviewApplicationCounts & { withdrawn: number };

interface StatusColumn {
  key: keyof Counts;
  label: string;
  optional?: boolean;
  accent?: boolean;
}

const STATUS_COLUMNS: StatusColumn[] = [
  { key: "pending", label: "Pending", accent: true },
  { key: "underReview", label: "Under review" },
  { key: "revisionRequested", label: "Revision requested", optional: true },
  { key: "resubmitted", label: "Resubmitted", optional: true },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Declined" },
  { key: "draft", label: "Drafts", optional: true },
  { key: "withdrawn", label: "Withdrawn", optional: true },
];

interface ProgramSummary {
  id: string;
  name: string;
  isActive: boolean;
  total: number;
  pending: number;
  counts: Counts;
}

function summarize(program: OverviewProgramStats): ProgramSummary {
  const apps = program.applications;
  const listed =
    apps.draft +
    apps.pending +
    apps.resubmitted +
    apps.underReview +
    apps.revisionRequested +
    apps.approved +
    apps.rejected;
  return {
    id: program.programId,
    name: program.name || "Untitled Program",
    isActive: program.isEnabled,
    total: apps.total,
    pending: apps.pending,
    counts: { ...apps, withdrawn: Math.max(apps.total - listed, 0) },
  };
}

const HEADER_CELL =
  "h-11 px-2 align-middle sm:px-4 text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400";

const CountCell: FC<{ value: number; accent?: boolean; testId?: string }> = ({
  value,
  accent,
  testId,
}) => (
  <td data-testid={testId} className="whitespace-nowrap px-2 py-3 text-right tabular-nums sm:px-4">
    {value > 0 ? (
      <span
        className={cn(
          accent
            ? "font-medium text-orange-600 dark:text-orange-400"
            : "text-gray-900 dark:text-white"
        )}
      >
        {value}
      </span>
    ) : (
      <>
        <span aria-hidden="true" className="text-gray-300 dark:text-zinc-600">
          –
        </span>
        <span className="sr-only">0</span>
      </>
    )}
  </td>
);

interface OverviewProgramsProps {
  programs: OverviewProgramStats[];
  slug: string;
}

export const OverviewPrograms: FC<OverviewProgramsProps> = ({ programs, slug }) => {
  const [showQuiet, setShowQuiet] = useState(false);
  const { busy, quiet, columns } = useMemo(() => {
    const all = programs
      .map(summarize)
      .sort(
        (a, b) =>
          Number(b.isActive) - Number(a.isActive) || b.pending - a.pending || b.total - a.total
      );
    return {
      busy: all.filter((program) => program.isActive || program.total > 0),
      quiet: all.filter((program) => !program.isActive && program.total === 0),
      columns: STATUS_COLUMNS.filter(
        (column) => !column.optional || all.some((program) => program.counts[column.key] > 0)
      ),
    };
  }, [programs]);
  const visible = showQuiet ? [...busy, ...quiet] : busy;
  const columnCount = columns.length + 4;

  return (
    <div className="overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-zinc-700 dark:bg-zinc-900">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-gray-200 dark:border-zinc-700">
            <tr>
              <th scope="col" className={cn(HEADER_CELL, "pl-3 text-left sm:pl-4")}>
                Program
              </th>
              <th scope="col" className={cn(HEADER_CELL, "text-left")}>
                Status
              </th>
              <th scope="col" className={cn(HEADER_CELL, "text-right")}>
                Total
              </th>
              {columns.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  className={cn(HEADER_CELL, "whitespace-nowrap text-right")}
                >
                  {column.label}
                </th>
              ))}
              <th scope="col" className="w-10">
                <span className="sr-only">Open</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-zinc-800">
            {visible.length > 0 ? (
              visible.map((program) => (
                <tr
                  key={program.id}
                  className="relative hover:bg-gray-50 dark:hover:bg-zinc-800/50"
                >
                  <td className="min-w-[7rem] py-3 pr-2 pl-3 sm:px-4">
                    <Link
                      href={PAGES.MANAGE.FUNDING_PLATFORM.APPLICATIONS(slug, program.id)}
                      className="font-medium text-gray-900 after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-primary-500 dark:text-white"
                    >
                      {program.name}
                    </Link>
                  </td>
                  <td className="px-2 py-3 sm:px-4">
                    <span
                      className={cn(
                        "rounded-full px-1.5 py-0.5 text-xs font-medium",
                        program.isActive
                          ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                          : "bg-gray-100 text-gray-500 dark:bg-gray-700 dark:text-gray-400"
                      )}
                    >
                      {program.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <CountCell value={program.total} testId="application-total" />
                  {columns.map((column) => (
                    <CountCell
                      key={column.key}
                      value={program.counts[column.key]}
                      accent={column.accent}
                      testId="application-count"
                    />
                  ))}
                  <td className="w-10 pr-4 text-right">
                    <ChevronRightIcon className="inline h-4 w-4 text-gray-400" aria-hidden="true" />
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td
                  colSpan={columnCount}
                  className="px-4 py-6 text-center text-gray-500 dark:text-gray-400"
                >
                  No programs with applications yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {quiet.length > 0 && (
        <div className="border-t border-gray-200 px-2 py-1.5 dark:border-zinc-700">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-expanded={showQuiet}
            onClick={() => setShowQuiet((current) => !current)}
          >
            {showQuiet
              ? `Hide ${pluralize("inactive program", quiet.length, true)} with no applications`
              : `Show ${pluralize("inactive program", quiet.length, true)} with no applications`}
          </Button>
        </div>
      )}
    </div>
  );
};
