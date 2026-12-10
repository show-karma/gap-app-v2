"use client";

import { CheckCircle2, ChevronDown } from "lucide-react";
import pluralize from "pluralize";
import { type RefObject, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Link } from "@/src/components/navigation/Link";
import { cn } from "@/utilities/tailwind";
import { TileFaceSkeleton, TileRowItem } from "./BentoTileFace";
import type { DashModule } from "./module";
import type { ModuleSummary, TileRow } from "./primitives";
import { SoftIcon } from "./SoftIcon";
import {
  BTN_BASE,
  BTN_PRIMARY,
  BTN_SM,
  badgeClasses,
  THUMB_BASE,
  TILE_STATIC,
  tileSpanClasses,
} from "./soft-classes";

const PREVIEW_ROWS = 4;
const SCROLL_AFTER_ROWS = 12;

const CAUGHT_UP_ROW: TileRow = {
  icon: CheckCircle2,
  label: "All caught up",
  badge: { tone: "gray", label: "Done" },
};

const REVEAL_ROW_CLASS =
  "motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-top-1 motion-safe:duration-200";

const INNER_SCROLL_CLASS =
  "max-h-[26rem] overflow-y-auto overscroll-contain pr-1 [scrollbar-width:thin] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40";

const BOTTOM_FADE_CLASS =
  "[mask-image:linear-gradient(to_bottom,black_calc(100%-32px),transparent)]";

function rowKey(row: TileRow, index: number): string {
  return row.href ?? `${row.label}-${index}`;
}

function TileError({ onRetry }: { onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-start gap-2">
      <p className="my-0.5 text-[12.5px] leading-[1.5] text-sf-muted">
        Couldn&apos;t load this section.
      </p>
      {onRetry ? (
        <Button variant="outline" size="sm" onClick={onRetry}>
          Try again
        </Button>
      ) : null}
    </div>
  );
}

function TileEmpty({ empty }: { empty: DashModule["empty"] }) {
  return (
    <>
      <p className="my-0.5 text-[12.5px] leading-[1.5] text-sf-muted">{empty.prompt}</p>
      {empty.cta.href ? (
        <Link href={empty.cta.href} className={cn(BTN_BASE, BTN_SM, BTN_PRIMARY, "self-start")}>
          {empty.cta.icon ? <SoftIcon name={empty.cta.icon} className="h-4 w-4" /> : null}
          {empty.cta.label}
        </Link>
      ) : null}
    </>
  );
}

/**
 * The tile's rows. Up to four show by default; longer lists get one "View all"
 * toggle. Past twelve rows the opened list scrolls inside the tile, so no list
 * length can stretch the page.
 */
function ExpandableRows({
  summary,
  label,
  rowNoun,
  tileRef,
}: {
  summary: ModuleSummary | undefined;
  label: string;
  rowNoun: string;
  tileRef: RefObject<HTMLElement | null>;
}) {
  const [expanded, setExpanded] = useState(false);
  const [scrolledToEnd, setScrolledToEnd] = useState(false);
  const listId = useId();
  const listRef = useRef<HTMLUListElement>(null);

  const rows = summary?.rows ?? [];
  const canExpand = rows.length > PREVIEW_ROWS;
  const showsEveryRow = !canExpand || expanded;
  const visibleRows = showsEveryRow ? rows : rows.slice(0, PREVIEW_ROWS);
  const rowsTotal = summary?.rowsTotal ?? rows.length;
  const scrollsInside = expanded && rows.length > SCROLL_AFTER_ROWS;

  const toggle = () => {
    if (expanded) {
      if (listRef.current) listRef.current.scrollTop = 0;
      setScrolledToEnd(false);
      if ((tileRef.current?.getBoundingClientRect().top ?? 0) < 0) {
        tileRef.current?.scrollIntoView({ block: "nearest" });
      }
    }
    setExpanded((value) => !value);
  };

  return (
    <>
      <ul
        ref={listRef}
        id={listId}
        tabIndex={scrollsInside ? 0 : undefined}
        aria-label={scrollsInside ? `All ${label.toLowerCase()}` : undefined}
        onScroll={
          scrollsInside
            ? (event) => {
                const el = event.currentTarget;
                setScrolledToEnd(el.scrollTop + el.clientHeight >= el.scrollHeight - 2);
              }
            : undefined
        }
        className={cn(
          "m-0 flex min-h-[6.5rem] list-none flex-col gap-2.5 p-0",
          scrollsInside && INNER_SCROLL_CLASS,
          scrollsInside && !scrolledToEnd && BOTTOM_FADE_CLASS
        )}
      >
        {(rows.length > 0 ? visibleRows : [CAUGHT_UP_ROW]).map((row, index, list) => (
          <li
            key={rowKey(row, index)}
            className={index >= PREVIEW_ROWS ? REVEAL_ROW_CLASS : undefined}
          >
            {row.group && row.group !== list[index - 1]?.group ? (
              <p
                className={cn(
                  "m-0 mb-1 flex min-w-0 items-center gap-[9px] text-[13px] font-[550] text-sf-ink-soft",
                  index > 0 && "mt-2"
                )}
              >
                <row.icon className="h-[13px] w-[13px] flex-none text-sf-muted" aria-hidden />
                <span className="truncate">{row.group}</span>
              </p>
            ) : null}
            <TileRowItem
              row={row}
              className={row.group ? "pl-[22px] font-normal text-sf-muted" : undefined}
            />
          </li>
        ))}
      </ul>
      {showsEveryRow && rowsTotal > rows.length ? (
        <p className="m-0 text-[12px] text-sf-muted">
          Showing {rows.length} of {rowsTotal} {pluralize(rowNoun, rowsTotal)}
        </p>
      ) : null}
      {canExpand ? (
        <Button
          variant="ghost"
          size="sm"
          aria-expanded={expanded}
          aria-controls={listId}
          onClick={toggle}
          className="-ml-2 mt-auto self-start text-[12.5px] font-[650] text-sf-muted hover:bg-sf-hover hover:text-sf-heading"
        >
          {expanded ? "Show fewer" : `View all ${rows.length} ${pluralize(rowNoun, rows.length)}`}
          <ChevronDown
            aria-hidden
            className={cn(
              "h-3.5 w-3.5 transition-transform duration-200 motion-reduce:transition-none",
              expanded && "rotate-180"
            )}
          />
        </Button>
      ) : null}
    </>
  );
}

/**
 * A dashboard tile whose list expands in place instead of opening a page.
 */
export function BentoTileExpandable({ module, wide }: { module: DashModule; wide?: boolean }) {
  const { key, label, icon, status, summary, rowNoun = "item" } = module;
  const headingId = useId();
  const tileRef = useRef<HTMLElement>(null);

  if (status === "loading") {
    return (
      <div className={cn(TILE_STATIC, tileSpanClasses(wide))} data-comment-anchor={`tile-${key}`}>
        <TileFaceSkeleton />
      </div>
    );
  }

  return (
    <section
      ref={tileRef}
      aria-labelledby={headingId}
      className={cn(TILE_STATIC, tileSpanClasses(wide))}
      data-comment-anchor={`tile-${key}`}
    >
      <div className="flex items-center gap-2.5">
        <div className={cn("h-[34px] w-[34px] rounded-[10px]", THUMB_BASE)}>
          <SoftIcon name={icon} className="h-5 w-5" />
        </div>
        <h2 id={headingId} className="m-0 text-base font-[650] tracking-tight text-sf-heading">
          {label}
        </h2>
        {status === "ready" && summary ? (
          <span className={cn(badgeClasses("gray"), "ml-auto")}>{summary.big}</span>
        ) : null}
      </div>

      {status === "error" ? <TileError onRetry={module.onRetry} /> : null}
      {status === "empty" ? <TileEmpty empty={module.empty} /> : null}
      {status === "ready" ? (
        <ExpandableRows summary={summary} label={label} rowNoun={rowNoun} tileRef={tileRef} />
      ) : null}
    </section>
  );
}
