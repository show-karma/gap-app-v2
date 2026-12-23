import type { Metadata } from "next";
import { Suspense } from "react";
import { DashboardProvider } from "@/components/Pages/Dashboard/DashboardProvider";
import { SlackResultToast } from "@/components/Pages/Dashboard/SlackResultToast";
import { PermissionProvider } from "@/src/core/rbac/context/permission-context";
import { customMetadata } from "@/utilities/meta";
import { PAGES } from "@/utilities/pages";

export const metadata: Metadata = customMetadata({
  title: "Control Center",
  description:
    "Your Karma Control Center. Manage projects, review grants, track milestones, and monitor your ecosystem activity.",
  path: PAGES.DASHBOARD,
  robots: { index: false, follow: true },
});

/**
 * The `/control-center` route tree renders the bento overview (`/control-center`) and each
 * role drill-in (`/control-center/[module]`) as sibling segments under one layout.
 *
 * `DashboardProvider` lives here (not in a page) so the data orchestration and
 * the `SoftShell` chrome stay mounted across overview↔drill-in navigation — the
 * layout is not re-created on child-segment changes, so nothing refetches and
 * the shell doesn't re-animate. Browser Back/Forward move between segments
 * natively (no hash bookkeeping).
 */
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex w-full flex-col">
      <Suspense fallback={null}>
        <SlackResultToast />
      </Suspense>
      <PermissionProvider>
        <DashboardProvider>{children}</DashboardProvider>
      </PermissionProvider>
    </main>
  );
}
