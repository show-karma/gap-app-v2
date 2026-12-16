"use client";

import { useEffect } from "react";
import { errorManager } from "@/components/Utilities/errorManager";
import { Button } from "@/components/ui/button";

export default function UsersError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    errorManager(`Community users page error: ${error.message}`, error);
  }, [error]);

  return (
    <div
      role="alert"
      className="mx-auto flex max-w-md flex-col items-center gap-3 py-20 text-center"
    >
      <h1 className="text-lg font-semibold text-foreground">This page could not be loaded</h1>
      <p className="text-sm text-muted-foreground">Something went wrong on our side.</p>
      {error.digest ? (
        <p className="text-xs text-muted-foreground">Error ID: {error.digest}</p>
      ) : null}
      <Button variant="outline" onClick={reset}>
        Try again
      </Button>
    </div>
  );
}
