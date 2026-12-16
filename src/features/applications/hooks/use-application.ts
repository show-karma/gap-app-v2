"use client";

import { useQuery } from "@tanstack/react-query";
import { usePrivyBridge } from "@/contexts/privy-bridge-context";
import { useAuth } from "@/hooks/useAuth";
import { applicationKeys } from "@/src/lib/query-keys";
import type { Application } from "@/types/whitelabel-entities";
import { api } from "@/utilities/api/client";
import { INDEXER } from "@/utilities/indexer";
import type { UseApplicationReturn } from "../types";

interface UseApplicationOptions {
  enabled?: boolean;
  initialData?: Application;
}

export function useApplication(
  communityId: string,
  applicationId: string | undefined,
  options: UseApplicationOptions = {}
): UseApplicationReturn {
  const { enabled = true, initialData } = options;
  const { authenticated, ready } = useAuth();
  const { viewAsAddress } = usePrivyBridge();

  const {
    data: application,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: applicationId
      ? [
          ...applicationKeys.detail(communityId, applicationId, authenticated),
          ...(viewAsAddress ? [viewAsAddress] : []),
        ]
      : applicationKeys.all,
    queryFn: async () => {
      if (!applicationId) {
        throw new Error("Application ID is required");
      }
      // TODO(#1775): add zod schema
      const response = await api.get<Application>(
        INDEXER.V2.FUNDING_APPLICATIONS.GET(applicationId)
      );
      if (!response) throw new Error("Application not found");
      return response;
    },
    enabled: !!applicationId && enabled && ready,
    // In a shadow tab the server rendered this with the admin's cookie, so it is
    // read again as the target, under a key of its own.
    initialData: viewAsAddress ? undefined : initialData,
    staleTime: 1000 * 60 * 5,
    gcTime: 1000 * 60 * 10,
  });

  return {
    application: application || null,
    isLoading,
    error: error as Error | null,
    refetch,
  };
}
