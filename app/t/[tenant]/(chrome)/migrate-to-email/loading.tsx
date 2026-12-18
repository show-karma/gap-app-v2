import { EmailMigrationSkeleton } from "@/src/features/email-migration/components/EmailMigrationSkeleton";

export default function Loading() {
  return (
    <main className="mx-auto w-full max-w-lg px-4 py-12 sm:py-20">
      <EmailMigrationSkeleton />
    </main>
  );
}
