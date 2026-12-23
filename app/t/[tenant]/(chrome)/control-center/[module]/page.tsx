"use client";

import { ArrowLeftIcon } from "@heroicons/react/24/outline";
import { notFound, redirect, useParams } from "next/navigation";
import { type MouseEvent, useEffect, useState } from "react";
import { useDashboardContext } from "@/components/Pages/Dashboard/DashboardProvider";
import { DASHBOARD_MODULE_KEYS, DRILL_IN_MODULE_KEY } from "@/components/Pages/Dashboard/v3/module";
import { SkeletonList } from "@/components/Pages/Dashboard/v3/primitives";
import { moduleTransitionName } from "@/components/Pages/Dashboard/v3/soft-classes";
import {
  signalDashboardRoutePainted,
  supportsViewTransitions,
  useDashboardTransition,
} from "@/components/Pages/Dashboard/v3/useDashboardTransition";
import { Link } from "@/src/components/navigation/Link";
import { PAGES } from "@/utilities/pages";

/**
 * `/control-center/[module]` — a single role module's full drill-in view. The module
 * is resolved from the shared context by its route key.
 *
 * A key resolves in three ways, in order:
 *  - **still resolving** (`!isSettled`): hold a skeleton — never 404 while the
 *    module queries are in flight, or a hard load / refresh / deep link would
 *    404 before its module appears;
 *  - **known but not gated for this user**: send them back to the overview;
 *  - **unknown key**: a genuine 404.
 *
 * "Back to overview" is a plain `<Link href="/control-center">`, so browser Back
 * closes the drill-in natively; the container carries the module's
 * `view-transition-name` so opening/closing morphs across the route change.
 */
export default function DashboardModulePage() {
  const { modules, isSettled } = useDashboardContext();
  const params = useParams<{ module: string }>();
  const navigate = useDashboardTransition();
  const activeModule = modules.find((m) => m.key === params.module);
  const isKnownKey = (DASHBOARD_MODULE_KEYS as readonly string[]).includes(params.module);
  const hasOwnPage = params.module === DRILL_IN_MODULE_KEY;

  // Tell an in-flight open transition the drill-in has painted so it can
  // capture the "after" snapshot and run the morph.
  useEffect(() => {
    signalDashboardRoutePainted();
  }, []);

  // A gated module can be briefly absent from `modules` right after its query
  // resolves — some hooks (e.g. useUserApplications) land the data in a Zustand
  // store one render later. Wait out a short grace before treating a known key
  // as "not gated", so a hard load / deep link of a module the user DOES have
  // renders instead of bouncing to the overview.
  const [graceExpired, setGraceExpired] = useState(false);
  useEffect(() => {
    if (activeModule || !isSettled) {
      setGraceExpired(false);
      return;
    }
    const timer = setTimeout(() => setGraceExpired(true), 600);
    return () => clearTimeout(timer);
  }, [activeModule, isSettled]);

  if (!isKnownKey) {
    notFound();
  }
  if (!hasOwnPage) {
    redirect(PAGES.DASHBOARD);
  }

  if (!activeModule) {
    // Known key: hold a skeleton while data resolves (and through the grace),
    // then — if the module still hasn't appeared — the user isn't gated for it.
    if (!isSettled || !graceExpired) {
      return <SkeletonList count={4} />;
    }
    redirect(PAGES.DASHBOARD);
  }

  const handleBack = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    if (!supportsViewTransitions()) return;
    e.preventDefault();
    navigate(PAGES.DASHBOARD);
  };

  return (
    <div>
      <Link
        href={PAGES.DASHBOARD}
        onClick={handleBack}
        className="mb-4 inline-flex w-fit items-center gap-2 text-sm font-medium text-gray-600 transition-colors hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
      >
        <ArrowLeftIcon className="h-4 w-4" />
        Back to overview
      </Link>
      <div style={{ viewTransitionName: moduleTransitionName(activeModule.key) }}>
        {activeModule.render?.()}
      </div>
    </div>
  );
}
