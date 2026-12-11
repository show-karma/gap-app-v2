import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { fundingPlatformService } from "@/services/fundingPlatformService";
import {
  applicationToInboxItem,
  milestoneRefToInboxItem,
  type SelectedItemRef,
} from "./reviewerUrlState";
import type { InboxItem } from "./types";

export function useRestoredInboxItem(
  ref: SelectedItemRef | null,
  items: InboxItem[],
  feedSettled: boolean
): { item: InboxItem | undefined; failed: boolean } {
  const isListed = ref != null && items.some((item) => item.id === ref.id);
  const applicationId = ref?.kind === "application" && !isListed ? ref.id : null;

  const { data: application, isError } = useQuery({
    queryKey: ["inbox-restored-application", applicationId],
    queryFn: () =>
      fundingPlatformService.applications.getApplicationByReference(applicationId ?? ""),
    enabled: feedSettled && applicationId != null,
    staleTime: 60 * 1000,
  });

  const item = useMemo(() => {
    if (!ref || isListed) return undefined;
    if (ref.kind === "milestone") return milestoneRefToInboxItem(ref);
    if (ref.kind === "application" && application?.referenceNumber === ref.id) {
      return applicationToInboxItem(application);
    }
    return undefined;
  }, [ref, isListed, application]);
  return { item, failed: applicationId != null && isError };
}
