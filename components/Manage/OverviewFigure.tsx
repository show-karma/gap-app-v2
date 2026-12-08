import type { FC, ReactNode } from "react";
import { Link } from "@/src/components/navigation/Link";
import { cn } from "@/utilities/tailwind";

interface StatTileProps {
  label: string;
  value: string | number;
  icon: ReactNode;
  accentColor: string;
  href?: string;
  children?: ReactNode;
}

export const StatTile: FC<StatTileProps> = ({
  label,
  value,
  icon,
  accentColor,
  href,
  children,
}) => {
  const body = (
    <div
      className={cn(
        "flex h-full flex-col items-start gap-2 rounded-xl border border-gray-200 bg-white p-3 transition-colors sm:flex-row sm:items-center sm:gap-3 dark:border-zinc-700 dark:bg-zinc-800/50",
        href && "hover:border-gray-300 hover:shadow-sm dark:hover:border-zinc-600"
      )}
    >
      <div className={cn("shrink-0 rounded-lg p-2", accentColor)}>{icon}</div>
      <div className="w-full min-w-0 flex-1">
        <div className="flex flex-col-reverse">
          <dt className="text-xs leading-snug text-gray-500 sm:text-sm dark:text-gray-400">
            {label}
          </dt>
          <dd className="text-xl font-bold tabular-nums text-gray-900 dark:text-white">{value}</dd>
        </div>
        {children}
      </div>
    </div>
  );
  return href ? (
    <Link href={href} className="block h-full rounded-xl">
      {body}
    </Link>
  ) : (
    body
  );
};

export const SectionHeading: FC<{ title: string; action?: ReactNode }> = ({ title, action }) => (
  <div className="mb-3 flex min-h-9 flex-wrap items-center justify-between gap-2">
    <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-900 dark:text-white">
      {title}
    </h2>
    {action}
  </div>
);
