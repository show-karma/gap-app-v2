"use client";

import { Lock } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { Spinner } from "@/components/Utilities/Spinner";
import { useAuth } from "@/hooks/useAuth";
import { Link } from "@/src/components/navigation/Link";
import { hasPersistedPrivySession } from "@/utilities/auth/persisted-privy-session";
import { PAGES } from "@/utilities/pages";

const SESSION_RETRY_TIMEOUT_MS = 10_000;

const subscribeToNothing = () => () => {};
const readServerSession = () => null;

export function ApplicationUnavailable({ communityId }: { communityId: string }) {
  const { ready, authenticated, getAccessToken } = useAuth();
  const { refresh } = useRouter();
  const [isRefreshing, startRefresh] = useTransition();
  const hasSession = useSyncExternalStore<boolean | null>(
    subscribeToNothing,
    hasPersistedPrivySession,
    readServerSession
  );
  const [hasRefreshed, setHasRefreshed] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const startedRef = useRef(false);

  useEffect(() => {
    if (!hasSession) return;
    const timer = setTimeout(() => setTimedOut(true), SESSION_RETRY_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [hasSession]);

  // Privy's privy-token cookie is SameSite=Strict, so a link followed from
  // another site renders this page server-side without the session. Re-render
  // once from here, where the navigation is same-site and the cookie is sent.
  useEffect(() => {
    if (!hasSession || !ready || !authenticated || startedRef.current) return;
    startedRef.current = true;
    Promise.resolve(getAccessToken?.())
      .catch(() => null)
      .finally(() => {
        startRefresh(() => {
          refresh();
          setHasRefreshed(true);
        });
      });
  }, [hasSession, ready, authenticated, getAccessToken, refresh]);

  const retryPending = !ready || (authenticated && (!hasRefreshed || isRefreshing));
  const awaitingSessionRetry = hasSession === null || (hasSession && !timedOut && retryPending);

  if (awaitingSessionRetry) {
    return (
      <div className="flex min-h-[400px] w-full items-center justify-center">
        <Spinner />
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-24 text-center">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-muted">
        <Lock className="h-8 w-8 text-muted-foreground" />
      </div>
      <h1 className="mb-2 text-2xl font-semibold text-foreground">Application Not Available</h1>
      <p className="mb-6 max-w-md text-muted-foreground">
        This application may be private or does not exist. If this is your application, please sign
        in to view it.
      </p>
      <Link
        href={PAGES.COMMUNITY.ALL_GRANTS(communityId)}
        className="inline-flex items-center rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
      >
        Back to community
      </Link>
    </div>
  );
}
