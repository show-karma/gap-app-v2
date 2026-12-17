"use client";

import { AppWindow } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Link } from "@/src/components/navigation/Link";
import { PAGES } from "@/utilities/pages";
import { useInstalledApps } from "../hooks/use-installed-apps";

/** The app slug of `/community/<id>/apps/<slug>`, or `/apps/<slug>` on whitelabel hosts. */
export function resolveAppSlug(pathname: string): string | null {
  const segments = pathname.split("/").filter(Boolean);
  const rest = segments[0] === "community" ? segments.slice(2) : segments;
  return rest[0] === "apps" ? (rest[1] ?? null) : null;
}

interface InstalledAppTabsProps {
  readonly communityId: string;
  readonly pathname: string;
  /** The tab bar's own link and icon styles, so app tabs match the rest. */
  readonly linkClassName: (active: boolean) => string;
  readonly iconClassName: (active: boolean) => string;
}

/**
 * Tabs for the apps installed in the community. Each viewer sees only the
 * apps they may open, so these render after sign-in and are not part of the
 * crawlable tab graph.
 */
export function InstalledAppTabs({
  communityId,
  pathname,
  linkClassName,
  iconClassName,
}: InstalledAppTabsProps) {
  const { ready, authenticated, address } = useAuth();
  const viewer = ready && authenticated && address ? address.toLowerCase() : null;
  const { data: apps } = useInstalledApps(communityId, viewer);
  const activeSlug = resolveAppSlug(pathname);

  // No apps for this viewer (or not signed in): no tabs, not an empty state.
  if (!apps?.length) return null;
  return (
    <>
      {apps.map((app) => {
        const active = app.slug === activeSlug;
        return (
          <Link
            key={app.installId}
            href={PAGES.COMMUNITY.APP(communityId, app.slug)}
            className={linkClassName(active)}
            aria-current={active ? "page" : undefined}
          >
            <AppWindow className={iconClassName(active)} />
            {app.name}
          </Link>
        );
      })}
    </>
  );
}
