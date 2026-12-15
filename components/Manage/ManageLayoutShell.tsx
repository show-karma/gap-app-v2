"use client";

import { Skeleton } from "@/components/Utilities/Skeleton";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { useCommunityDetails } from "@/hooks/communities/useCommunityDetails";
import { usePermissionContext } from "@/src/core/rbac/context/permission-context";
import { useOwnerStore } from "@/store/owner";
import { ManageBreadcrumbs } from "./ManageBreadcrumbs";
import { ManageChromeBoundary } from "./ManageChromeBoundary";
import { ManageDeniedView } from "./ManageDeniedView";
import { ManageSidebar } from "./ManageSidebar";

/**
 * `communityId` is a prop for the same reason it is one on ManageLayoutClient:
 * `useParams()` here read the whole matched route, unknown nested segment
 * included. This component renders above `children` on every manage route, so
 * the read had to go too -- fixing only the client layout would have moved the
 * CLIENT_HOOK_DYNAMIC failure one component down rather than removing it.
 */
export function ManageLayoutShell({
  communityId,
  children,
}: {
  communityId: string;
  children: React.ReactNode;
}) {
  const { data: community, isLoading, isError } = useCommunityDetails(communityId);
  const {
    isCommunityAdmin,
    isProgramAdmin,
    isReviewer,
    isRegistryAdmin,
    isLoading: permissionsLoading,
  } = usePermissionContext();
  const isOwner = useOwnerStore((state) => state.isOwner);
  const isOwnerLoading = useOwnerStore((state) => state.isOwnerLoading);

  // Expose Zustand store setters for E2E tests.
  // Set during render (not useEffect) to ensure availability immediately.
  if (process.env.NEXT_PUBLIC_E2E_AUTH_BYPASS === "true" && typeof window !== "undefined") {
    (window as Window & { __E2E_STORES__?: Record<string, unknown> }).__E2E_STORES__ = {
      ...((window as Window & { __E2E_STORES__?: Record<string, unknown> }).__E2E_STORES__ || {}),
      setIsOwner: useOwnerStore.getState().setIsOwner,
      setIsOwnerLoading: useOwnerStore.getState().setIsOwnerLoading,
    };
  }

  const hasManageAccess =
    isCommunityAdmin || isProgramAdmin || isReviewer || isRegistryAdmin || isOwner;

  if (isLoading || permissionsLoading || isOwnerLoading) {
    return (
      <div className="flex w-full min-h-[60vh]">
        {/* Sidebar skeleton */}
        <div className="hidden md:block w-64 flex-shrink-0 border-r border-gray-200 dark:border-zinc-700 p-4">
          <Skeleton className="h-12 w-full rounded-lg mb-6" />
          <div className="space-y-2">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <Skeleton key={i} className="h-9 w-full rounded-lg" />
            ))}
          </div>
        </div>
        <div className="flex-1 p-6">
          <Skeleton className="h-8 w-48 rounded-lg mb-4" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-24 w-full rounded-xl" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex w-full min-h-[60vh] items-center justify-center">
        <div className="text-center">
          <p className="text-gray-500 dark:text-gray-400 mb-2">Failed to load community data</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="text-sm text-primary-600 hover:text-primary-700 dark:text-primary-400 dark:hover:text-primary-300"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!hasManageAccess) {
    return <ManageDeniedView communityId={communityId} communityName={community?.details?.name} />;
  }

  if (!community) {
    return <div className="p-6">{children}</div>;
  }

  const slug = community.details?.slug || communityId;

  return (
    // `relative` anchors the rail's absolute positioning (see
    // SIDEBAR_BELOW_NAVBAR_CLASSES) so the body-level footer stays clear.
    <SidebarProvider className="relative">
      {/* Both pieces of chrome read usePathname(); the boundary is what keeps
          that read from making every manage route dynamic. Fallbacks mirror
          each one's footprint so nothing shifts when they stream in. */}
      <ManageChromeBoundary
        fallback={
          <div className="hidden md:block w-64 flex-shrink-0 border-r border-gray-200 dark:border-zinc-700 p-4">
            <Skeleton className="h-12 w-full rounded-lg mb-6" />
            <div className="space-y-2">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <Skeleton key={i} className="h-9 w-full rounded-lg" />
              ))}
            </div>
          </div>
        }
      >
        <ManageSidebar communityId={communityId} community={community} />
      </ManageChromeBoundary>
      <SidebarInset className="min-w-0">
        <header className="flex h-12 shrink-0 items-center gap-2 border-b px-4">
          <SidebarTrigger className="-ml-1" />
          <ManageChromeBoundary fallback={<Skeleton className="h-4 w-48 rounded" />}>
            <ManageBreadcrumbs communitySlug={slug} />
          </ManageChromeBoundary>
        </header>
        <div className="flex-1 p-6 lg:p-8">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}
