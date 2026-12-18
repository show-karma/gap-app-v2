import pluralize from "pluralize";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { toErrorMessage } from "../error-message";
import type { EmailMigration } from "../types";
import { FieldError, MigrationPanel } from "./MigrationPanel";

export function RunningStep() {
  return (
    <MigrationPanel title="Moving your account">
      <p className="flex items-center gap-2" aria-live="polite">
        <Spinner aria-hidden="true" />
        This can take a few minutes. You can close this page and come back later.
      </p>
    </MigrationPanel>
  );
}

export function RetryStep({
  migration,
  isRetrying,
  error,
  onRetry,
}: {
  migration: EmailMigration;
  isRetrying: boolean;
  error: unknown;
  onRetry: () => void;
}) {
  return (
    <MigrationPanel
      title="Your account is not fully moved"
      actions={
        <Button size="xl" isLoading={isRetrying} disabled={isRetrying} onClick={onRetry}>
          Try again
        </Button>
      }
    >
      <p>
        {migration.stepsFailed > 0
          ? `${pluralize("item", migration.stepsFailed, true)} could not be moved. `
          : "The move stopped before it finished. "}
        Try again and we will pick up where it stopped. Nothing is moved twice.
      </p>
      {error ? <FieldError id="migration-retry-error">{toErrorMessage(error)}</FieldError> : null}
    </MigrationPanel>
  );
}

export function CompletedStep({
  email,
  walletSignedIn,
  isBusy,
  onAction,
}: {
  email: string;
  walletSignedIn: boolean;
  isBusy: boolean;
  onAction: () => void;
}) {
  return (
    <MigrationPanel
      title="Your account moved"
      actions={
        <Button size="xl" isLoading={isBusy} disabled={isBusy} onClick={onAction}>
          {walletSignedIn ? "Log out of your wallet" : "Log in with email"}
        </Button>
      }
    >
      <p>
        From now on, log in with{" "}
        <strong className="font-medium break-all text-foreground">{email}</strong>. Projects can
        take a few minutes to show up there.
      </p>
      <p>
        Your payout addresses did not change. If you want payments to go somewhere else, update them
        in each project.
      </p>
    </MigrationPanel>
  );
}
