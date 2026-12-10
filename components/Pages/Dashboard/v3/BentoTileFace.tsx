"use client";

import { CheckCircle2, ChevronDown } from "lucide-react";
import { memo, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Link } from "@/src/components/navigation/Link";
import { cn } from "@/utilities/tailwind";
import type { DashModule } from "./module";
import type { TileRow } from "./primitives";
import { SoftIcon } from "./SoftIcon";
import {
  BTN_BASE,
  BTN_PRIMARY,
  BTN_SM,
  badgeClasses,
  SK,
  THUMB_BASE,
  THUMB_BRAND,
} from "./soft-classes";

/**
 * The visual contents of a bento tile (icon row + summary rows / empty / error),
 * independent of whether the tile is a drill-in button (BentoTile) or a route
 * link (BentoTileLink). Kept separate so both wrappers render an identical face.
 */
export function TileFace({ module }: { module: DashModule }) {
  const { key, label, icon, brand, status, summary } = module;

  const isEmpty = status === "empty";
  const isError = status === "error";
  const rows =
    summary && summary.rows.length > 0
      ? summary.rows.slice(0, 3)
      : [
          {
            icon: CheckCircle2,
            label: "All caught up",
            badge: { tone: "gray" as const, label: "Done" },
          },
        ];
  const showHeadcount = status === "ready" && Boolean(summary);

  return (
    <>
      <div className="flex items-center gap-2.5">
        <div className={cn("h-[34px] w-[34px] rounded-[10px]", THUMB_BASE, brand && THUMB_BRAND)}>
          <SoftIcon name={icon} className="h-5 w-5" />
        </div>
        <span className="text-base font-[650] tracking-tight text-sf-heading">{label}</span>
        {showHeadcount && summary ? (
          <span className={cn(badgeClasses("gray"), "ml-auto")}>{summary.big}</span>
        ) : null}
        <SoftIcon
          name="arrow"
          className={cn("h-4 w-4 text-sf-muted", showHeadcount ? "ml-2.5" : "ml-auto")}
        />
      </div>

      {isError ? (
        <p className="my-0.5 text-[12.5px] leading-[1.5] text-sf-muted">
          Couldn&apos;t load this section. Open to retry.
        </p>
      ) : isEmpty ? (
        <>
          <p className="my-0.5 text-[12.5px] leading-[1.5] text-sf-muted">{module.empty.prompt}</p>
          <span className={cn(BTN_BASE, BTN_SM, BTN_PRIMARY, "self-start")}>
            {module.empty.cta.icon ? (
              <SoftIcon name={module.empty.cta.icon} className="h-4 w-4" />
            ) : null}
            {module.empty.cta.label}
          </span>
        </>
      ) : (
        <div className="flex flex-col gap-2.5">
          {rows.map((r, i) => (
            <TileRowItem key={r.href ?? `${key}-row-${i}`} row={r} />
          ))}
        </div>
      )}
    </>
  );
}

const ROW_CLASS = "flex min-w-0 items-center gap-[9px] text-[13px] font-[550] text-sf-ink-soft";

/**
 * One summary row. A row with a target deep-links to where its work lives; on
 * the advisor tile it sits above the stretched "open module" link (z-[1]).
 */
function TileRowIcon({ row }: { row: TileRow }) {
  return row.imageUrl ? (
    <img
      className="h-[18px] w-[18px] flex-none rounded-[5px] bg-sf-chip object-cover"
      src={row.imageUrl}
      alt=""
    />
  ) : (
    <row.icon className="h-[13px] w-[13px] flex-none text-sf-muted" aria-hidden />
  );
}

export const TileRowItem = memo(function TileRowItem({
  row,
  className,
}: {
  row: TileRow;
  className?: string;
}) {
  const inner = (
    <>
      {row.group ? null : <TileRowIcon row={row} />}
      <span
        className={cn(
          "overflow-hidden text-ellipsis whitespace-nowrap",
          row.href && "group-hover/row:underline"
        )}
      >
        {row.label}
      </span>
      {row.badge ? (
        <span className={cn(badgeClasses(row.badge.tone), "ml-auto flex-none")}>
          {row.badge.label}
        </span>
      ) : null}
    </>
  );
  if (row.subItems && row.href) {
    return (
      <ExpandableTileRow row={row} subItems={row.subItems} href={row.href} className={className} />
    );
  }
  return row.href ? (
    <Link
      className={cn(
        "group/row relative z-[1] transition-colors hover:text-sf-heading",
        ROW_CLASS,
        className
      )}
      href={row.href}
    >
      {inner}
    </Link>
  ) : (
    <div className={cn(ROW_CLASS, className)}>{inner}</div>
  );
});

function ExpandableTileRow({
  row,
  subItems,
  href,
  className,
}: {
  row: TileRow;
  subItems: NonNullable<TileRow["subItems"]>;
  href: string;
  className?: string;
}) {
  const [open, setOpen] = useState(subItems.defaultExpanded);
  const listId = useId();
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="flex min-w-0 items-center gap-1">
        <div className={cn("relative z-[1] min-w-0 flex-1", ROW_CLASS)}>
          <TileRowIcon row={row} />
          <Link
            href={href}
            className="overflow-hidden text-ellipsis whitespace-nowrap transition-colors hover:text-sf-heading hover:underline"
          >
            {row.label}
          </Link>
          {row.badge && row.badgeHref ? (
            <Link
              href={row.badgeHref}
              className={cn(
                badgeClasses(row.badge.tone),
                "ml-auto flex-none transition-opacity hover:opacity-80"
              )}
            >
              {row.badge.label}
            </Link>
          ) : row.badge ? (
            <span className={cn(badgeClasses(row.badge.tone), "ml-auto flex-none")}>
              {row.badge.label}
            </span>
          ) : null}
        </div>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-expanded={open}
          aria-controls={listId}
          aria-label={`Show programs for ${row.label}`}
          onClick={() => setOpen((value) => !value)}
          className="relative z-[1] flex-none text-sf-muted after:absolute after:-inset-2 hover:bg-sf-hover hover:text-sf-heading"
        >
          <ChevronDown
            aria-hidden
            className={cn(
              "h-3.5 w-3.5 transition-transform duration-200 motion-reduce:transition-none",
              open && "rotate-180"
            )}
          />
        </Button>
      </div>
      <ul id={listId} hidden={!open} className="m-0 list-none space-y-1.5 p-0 pl-5">
        {subItems.items.map((item) => (
          <li key={item.href} className="min-w-0">
            <Link
              href={item.href}
              className="block overflow-hidden text-ellipsis whitespace-nowrap text-xs text-sf-muted transition-colors hover:text-sf-heading hover:underline"
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The loading (skeleton) face — a tile with no data yet. */
export function TileFaceSkeleton() {
  return (
    <>
      <div className="flex items-center gap-2.5">
        <span className={cn(SK, "h-[34px] w-[34px] !rounded-[10px]")} />
        <span className={cn(SK, "h-[13px] w-[110px]")} />
      </div>
      <span className={cn(SK, "h-[30px] w-16")} />
      <span className={cn(SK, "h-[11px] w-[85%]")} />
    </>
  );
}
