"use client";

import { useEffect } from "react";
import { errorManager } from "@/components/Utilities/errorManager";
import { Button } from "@/components/ui/button";

export default function CommunityAppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    errorManager("Community app page error", error);
  }, [error]);

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col items-start gap-3 px-4 py-6">
      <h1 className="text-lg font-semibold text-foreground">This app could not be opened</h1>
      <p className="text-sm text-muted-foreground">Something went wrong. Please try again.</p>
      <Button variant="outline" onClick={() => reset()}>
        Try again
      </Button>
    </main>
  );
}
