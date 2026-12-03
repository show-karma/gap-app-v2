"use client";

import { memo, useDeferredValue, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Link } from "@/src/components/navigation/Link";
import { cn } from "@/utilities/tailwind";
import { EmptyState, Section } from "./primitives";
import type { ReviewerProgramLink } from "./reviewerProgramLinks";
import { SoftIcon } from "./SoftIcon";
import { THUMB_BASE } from "./soft-classes";

const SEARCH_THRESHOLD = 8;

function matches(link: ReviewerProgramLink, query: string): boolean {
  return (
    link.name.toLowerCase().includes(query) || link.communityName.toLowerCase().includes(query)
  );
}

const ProgramRow = memo(function ProgramRow({ link }: { link: ReviewerProgramLink }) {
  return (
    <li className="group relative flex items-center gap-3 px-3 py-3.5 transition-colors hover:bg-sf-hover has-[:focus-visible]:bg-sf-hover has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-inset has-[:focus-visible]:ring-brand-500/40">
      <div className={cn(THUMB_BASE, "h-8 w-8 rounded-lg")}>
        {link.communityImage ? (
          <img className="h-full w-full object-cover" src={link.communityImage} alt="" />
        ) : (
          <SoftIcon name="grid" className="h-[18px] w-[18px]" />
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

export function ReviewerProgramsFullView({ links }: { links: ReviewerProgramLink[] }) {
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query.trim().toLowerCase());

  const visible = useMemo(
    () => (deferredQuery ? links.filter((link) => matches(link, deferredQuery)) : links),
    [links, deferredQuery]
  );

  const search =
    links.length > SEARCH_THRESHOLD ? (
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
    ) : null;

  return (
    <Section
      id="programs"
      icon="grid"
      title="My programs"
      sub="Programs you review — open one to see its applications"
      action={search}
    >
      {links.length === 0 ? (
        <EmptyState
          icon="grid"
          title="No programs to review yet"
          body="Community admins can add you as a reviewer to their funding programs."
        />
      ) : visible.length > 0 ? (
        <ul className="m-0 flex list-none flex-col divide-y divide-sf-line p-0">
          {visible.map((link) => (
            <ProgramRow key={link.key} link={link} />
          ))}
        </ul>
      ) : (
        <div className="flex flex-col items-center gap-2 py-8 text-center">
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
    </Section>
  );
}
