"use client";

import { useQuery } from "@tanstack/react-query";
import { listInstalledApps } from "@/services/karma-apps.service";
import { karmaAppKeys } from "@/src/lib/query-keys";

/** Apps installed in the community that this viewer may open. */
export function useInstalledApps(communityId: string, viewer: string | null) {
  return useQuery({
    queryKey: karmaAppKeys.installs(communityId, viewer ?? ""),
    queryFn: () => listInstalledApps(communityId),
    enabled: viewer !== null,
    staleTime: 60_000,
  });
}
