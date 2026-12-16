"use client";

import { AlertTriangle } from "lucide-react";
import { useEffect, useRef } from "react";
import { Spinner } from "@/components/Utilities/Spinner";
import { Button } from "@/components/ui/button";
import { useCommunityAdminAccess } from "@/hooks/communities/useCommunityAdminAccess";
import { Link } from "@/src/components/navigation/Link";
import { AccessDenied } from "@/src/components/ui/AccessDenied";
import { communityAdminDenial } from "@/src/components/ui/access-denied-presets";
import { HttpError } from "@/utilities/api/errors";
import { PAGES } from "@/utilities/pages";
import { useStartShadowSession } from "../hooks/use-start-shadow-session";

const FALLBACK_MESSAGE = "Something went wrong on our side. Try again in a moment.";

function refusalMessage(error: unknown): string {
  if (!(error instanceof HttpError)) return FALLBACK_MESSAGE;
  const { body } = error;
  return typeof body === "object" &&
    body !== null &&
    "message" in body &&
    typeof body.message === "string" &&
    error.status < 500
    ? body.message
    : FALLBACK_MESSAGE;
}

export function ShadowLauncher({ communityId, address }: { communityId: string; address: string }) {
  const { hasAccess, isLoading } = useCommunityAdminAccess(communityId);
  const { mutate, error } = useStartShadowSession(communityId);
  const started = useRef(false);
  const canStart = hasAccess && !isLoading;

  useEffect(() => {
    if (!canStart || started.current) return;
    started.current = true;
    mutate(address);
  }, [canStart, address, mutate]);

  if (!isLoading && !hasAccess) {
    return <AccessDenied {...communityAdminDenial()} communitySlug={communityId} />;
  }

  if (error) {
    return (
      <div
        role="alert"
        className="mx-auto flex max-w-md flex-col items-center gap-3 py-20 text-center"
      >
        <AlertTriangle className="h-6 w-6 text-destructive" aria-hidden="true" />
        <h1 className="text-lg font-semibold text-foreground">This account could not be opened</h1>
        <p className="text-sm text-muted-foreground">{refusalMessage(error)}</p>
        {error instanceof HttpError && error.status === 403 ? (
          <Button asChild variant="outline">
            <Link href={PAGES.ADMIN.USERS(communityId)}>Back to users</Link>
          </Button>
        ) : (
          <Button variant="outline" onClick={() => mutate(address)}>
            Try again
          </Button>
        )}
      </div>
    );
  }

  return (
    <output className="flex flex-col items-center gap-4 py-20 text-center">
      <Spinner />
      <span className="text-sm text-muted-foreground">Opening this account in read-only mode</span>
    </output>
  );
}
