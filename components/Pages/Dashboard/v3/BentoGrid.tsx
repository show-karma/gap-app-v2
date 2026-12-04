"use client";

import { BentoTileExpandable } from "./BentoTileExpandable";
import { BentoTileLink } from "./BentoTileLink";
import { type DashModule, DRILL_IN_MODULE_KEY } from "./module";

/**
 * The dashboard overview: one tile per active module in a 6-column grid. List
 * tiles expand in place; the advisor tile links to its own page. Tiles share a
 * row height until one is expanded, then its neighbours keep their own height.
 */
export function BentoGrid({ modules }: { modules: DashModule[] }) {
  const n = modules.length;
  return (
    <div className="grid grid-cols-2 gap-[14px] has-[[aria-expanded=true]]:items-start min-[980px]:grid-cols-6">
      {modules.map((module, i) => {
        const wide = n <= 2 || (i < 2 && n !== 3);
        return module.key === DRILL_IN_MODULE_KEY ? (
          <BentoTileLink key={module.key} module={module} wide={wide} />
        ) : (
          <BentoTileExpandable key={module.key} module={module} wide={wide} />
        );
      })}
    </div>
  );
}
