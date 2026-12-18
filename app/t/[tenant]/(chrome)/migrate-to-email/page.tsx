import type { Metadata } from "next";
import { EmailMigrationPage } from "@/src/features/email-migration/components/EmailMigrationPage";
import { customMetadata } from "@/utilities/meta";
import { PAGES } from "@/utilities/pages";

export const metadata: Metadata = customMetadata({
  title: "Migrate to email",
  description: "Move your Karma account from a wallet to your email.",
  path: PAGES.MIGRATE_TO_EMAIL,
  robots: { index: false, follow: false },
});

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-lg px-4 py-12 sm:py-20">
      <EmailMigrationPage />
    </main>
  );
}
