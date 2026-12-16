"use client";

import type { ReactNode } from "react";
import { Spinner } from "@/components/Utilities/Spinner";
import { usePrivyBridge } from "@/contexts/privy-bridge-context";
import type { Application } from "@/types/whitelabel-entities";
import { useApplication } from "../hooks/use-application";

interface ApplicationAsViewerProps {
  communityId: string;
  applicationId: string;
  /** Read by the server with the cookie of whoever is signed in to the browser. */
  application: Application | null;
  /** Shown when the server could not read the application. */
  unavailable: ReactNode;
  children: (application: Application) => ReactNode;
}

/**
 * Hands over the application as the viewer is allowed to see it. In a shadow
 * tab the cookie belongs to the admin, or is gone, so the server's answer is
 * dropped and the application is read again as the person being viewed.
 */
export function ApplicationAsViewer({
  communityId,
  applicationId,
  application,
  unavailable,
  children,
}: ApplicationAsViewerProps) {
  const isShadow = Boolean(usePrivyBridge().viewAsAddress);
  const { application: asTarget, isLoading } = useApplication(communityId, applicationId, {
    enabled: isShadow,
  });

  if (!isShadow) return application ? children(application) : unavailable;
  if (asTarget) return children(asTarget);
  if (isLoading) {
    return (
      <div className="flex min-h-[400px] w-full items-center justify-center">
        <Spinner />
      </div>
    );
  }
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-2 py-24 text-center">
      <h1 className="text-2xl font-semibold text-foreground">Application Not Available</h1>
      <p className="text-muted-foreground">The person you are viewing as cannot open it.</p>
    </div>
  );
}
