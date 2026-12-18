"use client";

import { Button } from "@/components/ui/button";
import { MigrationPanel } from "@/src/features/email-migration/components/MigrationPanel";

export default function ErrorBoundary({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto w-full max-w-lg px-4 py-12 sm:py-20">
      <MigrationPanel
        title="This page could not be loaded"
        actions={
          <Button size="xl" variant="outline" onClick={reset}>
            Try again
          </Button>
        }
      >
        <p>Something went wrong on our side.</p>
      </MigrationPanel>
    </main>
  );
}
