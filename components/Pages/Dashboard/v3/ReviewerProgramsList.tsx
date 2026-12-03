"use client";

import pluralize from "pluralize";
import { memo, useDeferredValue, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { FundingProgram } from "@/services/fundingPlatformService";
import { Link } from "@/src/components/navigation/Link";
import { PAGES } from "@/utilities/pages";
import { cn } from "@/utilities/tailwind";
import { SoftIcon } from "./SoftIcon";
import { THUMB_BASE } from "./soft-classes";

const COLLAPSED_COUNT = 5;
const SEARCH_THRESHOLD = 8;

export interface ReviewerProgramLink {
  key: string;
  name: string;
  communityName: string;
  communityImage?: string;
  href: string;
}

export function toReviewerProgramLinks(programs: FundingProgram[]): ReviewerProgramLink[] {
  const seen = new Set<string>();
  const links: ReviewerProgramLink[] = [];
  for (const program of programs) {
    const community = program.communitySlug || program.communityUID;
    if (!community || !program.programId) continue;
    const key = `${community}:${program.programId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    links.push({
      key,
      name: program.name || program.metadata?.title || `Program ${program.programId}`,
      communityName: program.communityName || community,
      communityImage: program.communityImage,
      href: PAGES.MANAGE.FUNDING_PLATFORM.APPLICATIONS(community, program.programId),
    });
  }
  return links.sort(
    (a, b) => a.communityName.localeCompare(b.communityName) || a.name.localeCompare(b.name)
  );
}

function matches(link: ReviewerProgramLink, query: string): boolean {
  return (
    link.name.toLowerCase().includes(query) || link.communityName.toLowerCase().includes(query)
  );
}

const ProgramRow = memo(function ProgramRow({ link }: { link: ReviewerProgramLink }) {
  return (
    <li className="group relative flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-sf-hover has-[:focus-visible]:bg-sf-hover has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-inset has-[:focus-visible]:ring-brand-500/40">
      <div className={cn(THUMB_BASE, "h-8 w-8 rounded-lg")}>
        {link.communityImage ? (
          <img className="h-full w-full object-cover" src={link.communityImage} alt="" />
        ) : (
          <SoftIcon name="file" className="h-[18px] w-[18px]" />
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <Link
          className="truncate text-left text-sm font-[650] tracking-tight text-sf-heading after:absolute after:inset-0 after:content-[''] focus-visible:outline-none"
          href={link.href}
        >
          {link.name}
        </Link>
        <p className="m-0 truncate text-xs leading-normal text-sf-muted">{link.communityName}</p>
      </div>
      <SoftIcon
        name="arrow"
        className="h-4 w-4 flex-none text-sf-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-sf-heading"
      />
    </li>
  );
});

export function ReviewerProgramsList({ programs }: { programs: FundingProgram[] }) {
  const links = useMemo(() => toReviewerProgramLinks(programs), [programs]);
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState(false);
  const deferredQuery = useDeferredValue(query.trim().toLowerCase());

  const filtered = useMemo(
    () => (deferredQuery ? links.filter((link) => matches(link, deferredQuery)) : links),
    [links, deferredQuery]
  );

  if (links.length === 0) return null;

  const isSearching = deferredQuery.length > 0;
  const visible = expanded || isSearching ? filtered : filtered.slice(0, COLLAPSED_COUNT);
  const hiddenCount = filtered.length - visible.length;

  return (
    <section className="mt-6 flex flex-col gap-3" aria-labelledby="reviewer-programs-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id="reviewer-programs-heading"
          className="m-0 flex items-baseline gap-2 text-base font-[650] tracking-tight text-sf-heading"
        >
          Programs you review
          <span className="text-sm font-medium tabular-nums text-sf-muted">{links.length}</span>
        </h2>
        {links.length > SEARCH_THRESHOLD ? (
          <div className="relative w-full sm:w-64">
            <SoftIcon
              name="search"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-sf-muted"
            />
            <Input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search programs"
              aria-label="Search programs you review"
              className="h-9 rounded-full border-sf-line-strong bg-sf-card pl-9 text-sm text-sf-heading placeholder:text-sf-muted"
            />
          </div>
        ) : null}
      </div>

      {visible.length > 0 ? (
        <ul className="m-0 flex list-none flex-col divide-y divide-sf-line overflow-hidden rounded-sf-card border border-sf-line bg-sf-card p-0">
          {visible.map((link) => (
            <ProgramRow key={link.key} link={link} />
          ))}
          {hiddenCount > 0 ? (
            <li>
              <Button
                variant="ghost"
                onClick={() => setExpanded(true)}
                className="h-auto w-full justify-center rounded-none px-4 py-3 text-sm font-semibold text-sf-muted hover:bg-sf-hover hover:text-sf-heading"
              >
                Show {hiddenCount} more {pluralize("program", hiddenCount)}
              </Button>
            </li>
          ) : null}
        </ul>
      ) : (
        <div className="flex flex-col items-center gap-2 rounded-sf-card border border-sf-line bg-sf-card px-4 py-8 text-center">
          <p className="m-0 text-sm text-sf-muted">No programs match “{query.trim()}”.</p>
          <Button
            variant="ghost"
            onClick={() => setQuery("")}
            className="h-8 text-sm font-semibold text-sf-heading hover:bg-sf-hover"
          >
            Clear search
          </Button>
        </div>
      )}

      {expanded && !isSearching && filtered.length > COLLAPSED_COUNT ? (
        <Button
          variant="ghost"
          onClick={() => setExpanded(false)}
          className="h-8 self-center text-sm font-semibold text-sf-muted hover:bg-sf-hover hover:text-sf-heading"
        >
          Show fewer
        </Button>
      ) : null}
    </section>
  );
}
