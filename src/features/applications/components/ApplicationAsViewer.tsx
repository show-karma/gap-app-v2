"use client";

import type { ReactNode } from "react";
import { Spinner } from "@/components/Utilities/Spinner";
import { usePrivyBridge } from "@/contexts/privy-bridge-context";
import type { Application } from "@/types/whitelabel-entities";
import { useApplication } from "../hooks/use-application";

interface ApplicationAsViewerProps {
  communityId: string;
  /** Rendered by the server, with the cookie of whoever is signed in to the browser. */
  application: Application;
  children: (application: Application) => ReactNode;
}

/**
 * Hands over the application as the viewer is allowed to see it. In a shadow
 * tab the cookie belongs to the admin, so the server's copy is dropped and the
 * application is read again as the person being viewed.
 */
export function ApplicationAsViewer({
  communityId,
  application,
  children,
}: ApplicationAsViewerProps) {
  const isShadow = Boolean(usePrivyBridge().viewAsAddress);
  const { application: asTarget, isLoading } = useApplication(
    communityId,
    application.referenceNumber,
    { enabled: isShadow }
  );

  if (!isShadow) return children(application);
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
