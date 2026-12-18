"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { Link } from "@/src/components/navigation/Link";
import { PAGES } from "@/utilities/pages";
import { useEmailMigration, useStartEmailMigration } from "../hooks/use-email-migration";
import type { VerifiedEmail } from "../types";
import { CodeStep } from "./CodeStep";
import { EmailMigrationSkeleton } from "./EmailMigrationSkeleton";
import { EmailStep } from "./EmailStep";
import { MigrationPanel } from "./MigrationPanel";
import { CompletedStep, RetryStep, RunningStep } from "./ProgressSteps";
import { ReviewStep } from "./ReviewStep";

function MigrationSteps({
  userId,
  isLoggingOut,
  onLogOut,
}: {
  userId: string;
  isLoggingOut: boolean;
  onLogOut: (email: string) => void;
}) {
  const migration = useEmailMigration(userId);
  const start = useStartEmailMigration(userId);
  const [email, setEmail] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [verified, setVerified] = useState<VerifiedEmail | null>(null);

  if (migration.isPending) return <EmailMigrationSkeleton />;
  if (migration.isError) {
    return (
      <MigrationPanel
        title="This page could not be loaded"
        actions={
          <Button size="xl" variant="outline" onClick={() => void migration.refetch()}>
            Try again
          </Button>
        }
      >
        <p>Something went wrong on our side.</p>
      </MigrationPanel>
    );
  }

  const { data } = migration;
  if (data.status === "not-available") {
    return (
      <MigrationPanel
        title="You're all set"
        actions={
          <Button size="xl" asChild>
            <Link href={PAGES.MY_PROJECTS}>Go to my projects</Link>
          </Button>
        }
      >
        <p>You already log in without a wallet, so there is nothing to migrate.</p>
      </MigrationPanel>
    );
  }
  if (data.status === "completed") {
    return (
      <CompletedStep
        email={data.email ?? ""}
        walletSignedIn
        isBusy={isLoggingOut}
        onAction={() => onLogOut(data.email ?? "")}
      />
    );
  }
  if (data.canRetry) {
    return (
      <RetryStep
        migration={data}
        isRetrying={start.isPending}
        error={start.error}
        onRetry={() => start.mutate()}
      />
    );
  }
  if (data.status === "running") return <RunningStep />;

  const changeEmail = () => {
    start.reset();
    setVerified(null);
    setCodeSent(false);
  };
  if (verified) {
    return (
      <ReviewStep
        verified={verified}
        isStarting={start.isPending}
        error={start.error}
        onStart={() => start.mutate()}
        onChangeEmail={changeEmail}
      />
    );
  }
  if (codeSent) {
    return <CodeStep email={email} onVerified={setVerified} onChangeEmail={changeEmail} />;
  }
  return (
    <EmailStep
      initialEmail={email}
      onSent={(sentTo) => {
        setEmail(sentTo);
        setCodeSent(true);
      }}
    />
  );
}

export function EmailMigrationPage() {
  const { ready, authenticated, user, login, logout } = useAuth();
  // Logging out clears every query, so the email is kept here for the last step.
  const [movedTo, setMovedTo] = useState<string | null>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  // Privy ignores a login() called while its logout is still settling, so the
  // email login is a second click rather than chained to the logout.
  const logOutOfWallet = async (email: string) => {
    setMovedTo(email);
    setIsLoggingOut(true);
    try {
      await logout();
    } catch {
      // SUPPRESSED: the session is still here, so the same button tries again.
    } finally {
      setIsLoggingOut(false);
    }
  };

  if (!ready) return <EmailMigrationSkeleton />;
  if (authenticated && user?.id) {
    return (
      <MigrationSteps
        key={user.id}
        userId={user.id}
        isLoggingOut={isLoggingOut}
        onLogOut={(email) => void logOutOfWallet(email)}
      />
    );
  }
  if (movedTo) {
    return (
      <CompletedStep
        email={movedTo}
        walletSignedIn={false}
        isBusy={false}
        onAction={() => void login()}
      />
    );
  }
  return (
    <MigrationPanel
      title="Migrate to email"
      actions={
        <Button size="xl" onClick={() => void login()}>
          Log in
        </Button>
      }
    >
      <p>Log in with the wallet you use on Karma to move your account to your email.</p>
    </MigrationPanel>
  );
}
