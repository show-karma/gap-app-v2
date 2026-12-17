"use client";

import { useQuery } from "@tanstack/react-query";
import { useCallback } from "react";
import { type AppSession, openAppSession } from "@/services/karma-apps.service";
import { karmaAppKeys } from "@/src/lib/query-keys";
import { HttpError } from "@/utilities/api/errors";

/** Renew this long before the token runs out. */
const RENEW_BEFORE_MS = 2 * 60_000;
const MIN_RENEW_INTERVAL_MS = 30_000;

export function renewalDelay(
  session: Pick<AppSession, "expiresAt"> | undefined,
  now: number
): number | false {
  if (!session) return false;
  const expiresAt = Date.parse(session.expiresAt);
  if (Number.isNaN(expiresAt)) return MIN_RENEW_INTERVAL_MS;
  return Math.max(expiresAt - now - RENEW_BEFORE_MS, MIN_RENEW_INTERVAL_MS);
}

/**
 * An app token for one install, renewed before it expires. A refusal (the
 * viewer is not in the audience, the app was disabled) is final, not retried.
 */
export function useAppSession(installId: string | null, viewer: string | null) {
  const query = useQuery({
    queryKey: karmaAppKeys.session(installId ?? "", viewer ?? ""),
    queryFn: () => {
      if (!installId) throw new Error("No app to open");
      return openAppSession(installId);
    },
    enabled: installId !== null && viewer !== null,
    // The token lives only as long as the app is open.
    gcTime: 0,
    staleTime: Number.POSITIVE_INFINITY,
    refetchOnWindowFocus: false,
    refetchInterval: (current) => renewalDelay(current.state.data, Date.now()),
    retry: (failures, error) => failures < 1 && !(error instanceof HttpError && error.status < 500),
  });

  const { refetch } = query;
  /** A fresh token after the API refused the current one, or null. */
  const renew = useCallback(async () => {
    const result = await refetch();
    return result.data?.token ?? null;
  }, [refetch]);

  return { ...query, renew };
}
