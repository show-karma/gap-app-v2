"use client";

import { useCallback, useMemo, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/useAuth";
import { track } from "@/utilities/analytics/client";
import { HttpError } from "@/utilities/api/errors";
import { useAppSession } from "../hooks/use-app-session";
import { useInstalledApps } from "../hooks/use-installed-apps";
import { AppDocumentError, buildAppDocument } from "../lib/app-document";
import { AppFrame } from "./app-frame";

interface KarmaAppHostProps {
  readonly communityId: string;
  readonly communityName: string;
  readonly slug: string;
}

function HostSkeleton() {
  return (
    <output className="flex flex-col gap-4" aria-busy="true" aria-label="Loading app">
      <Skeleton className="h-6 w-48" />
      <Skeleton className="h-96 w-full" />
    </output>
  );
}

function HostMessage({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: { label: string; onClick: () => void };
}) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-lg border border-border p-6">
      <h1 className="text-lg font-semibold text-foreground">{title}</h1>
      <p className="text-sm text-muted-foreground">{body}</p>
      {action ? (
        <Button variant="outline" onClick={action.onClick}>
          {action.label}
        </Button>
      ) : null}
    </div>
  );
}

function isRefusal(error: unknown): boolean {
  return error instanceof HttpError && (error.status === 403 || error.status === 404);
}

/**
 * Opens an app installed in the community, inside Karma's page. The visible
 * frame around it says whose app it is, so nothing an app draws can pass for
 * Karma's own interface.
 */
export function KarmaAppHost({ communityId, communityName, slug }: KarmaAppHostProps) {
  const { ready, authenticated, address, authenticate } = useAuth();
  const viewer = ready && authenticated && address ? address.toLowerCase() : null;

  const installs = useInstalledApps(communityId, viewer);
  const install = installs.data?.find((candidate) => candidate.slug === slug) ?? null;
  const session = useAppSession(install?.installId ?? null, viewer);

  const reportedRef = useRef<string | null>(null);
  const appId = session.data?.app.id ?? null;
  const onReady = useCallback(() => {
    if (!appId || reportedRef.current === appId) return;
    reportedRef.current = appId;
    track("karma_app_opened", { app_id: appId });
  }, [appId]);

  if (!ready) return <HostSkeleton />;
  if (!authenticated) {
    return (
      <HostMessage
        title="Sign in to open this app"
        body={`Apps in ${communityName} open for signed-in members, with their own access.`}
        action={{ label: "Sign in", onClick: () => authenticate() }}
      />
    );
  }
  if (!viewer || installs.isPending) return <HostSkeleton />;
  if (installs.isError) {
    return (
      <HostMessage
        title="Apps could not be loaded"
        body="Something went wrong loading this community's apps."
        action={{ label: "Try again", onClick: () => installs.refetch() }}
      />
    );
  }
  if (!install) {
    return (
      <HostMessage
        title="This app is not available"
        body="It may have been turned off, or it is not shared with you."
      />
    );
  }
  if (session.isPending) return <HostSkeleton />;
  if (session.isError) {
    return isRefusal(session.error) ? (
      <HostMessage
        title="This app is not available"
        body="It may have been turned off, or it is not shared with you."
      />
    ) : (
      <HostMessage
        title="This app could not be opened"
        body="Something went wrong starting it."
        action={{ label: "Try again", onClick: () => session.refetch() }}
      />
    );
  }

  return (
    <section className="flex flex-col gap-3" aria-label={session.data.app.name}>
      <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-2">
        <h1 className="text-lg font-semibold text-foreground">{session.data.app.name}</h1>
        <p className="text-xs text-muted-foreground">App by {communityName} admins</p>
      </header>
      <SafeAppFrame
        key={session.data.bundle.versionId}
        session={session.data}
        renew={session.renew}
        onReady={onReady}
      />
    </section>
  );
}

type SafeAppFrameProps = Omit<Parameters<typeof AppFrame>[0], "srcDoc">;

function SafeAppFrame(props: SafeAppFrameProps) {
  const { bundle } = props.session;
  const built = useMemo(() => {
    try {
      return { srcDoc: buildAppDocument(bundle) };
    } catch (error) {
      if (error instanceof AppDocumentError) return { refused: true as const };
      throw error;
    }
  }, [bundle]);
  if ("refused" in built) {
    return (
      <HostMessage
        title="This app cannot be shown"
        body="Its published files failed a safety check."
      />
    );
  }
  return <AppFrame {...props} srcDoc={built.srcDoc} />;
}
