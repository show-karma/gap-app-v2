import pluralize from "pluralize";
import { Button } from "@/components/ui/button";
import { toErrorMessage } from "../error-message";
import type { VerifiedEmail } from "../types";
import { FieldError, MigrationPanel } from "./MigrationPanel";

function listItems({ projects, communities, applications, reviewerPrograms }: VerifiedEmail) {
  return [
    {
      label: pluralize("project", projects.length, true),
      names: projects.map(({ title }) => title || "Untitled project"),
      show: projects.length > 0,
    },
    { label: pluralize("application", applications, true), names: [], show: applications > 0 },
    {
      label: `Reviewer in ${pluralize("program", reviewerPrograms, true)}`,
      names: [],
      show: reviewerPrograms > 0,
    },
    {
      label: `Admin of ${pluralize("community", communities.length, true)}`,
      names: communities.map(({ name }) => name || "Unnamed community"),
      show: communities.length > 0,
    },
  ].filter(({ show }) => show);
}

export function ReviewStep({
  verified,
  isStarting,
  error,
  onStart,
  onChangeEmail,
}: {
  verified: VerifiedEmail;
  isStarting: boolean;
  error: unknown;
  onStart: () => void;
  onChangeEmail: () => void;
}) {
  const items = listItems(verified);
  const email = <strong className="font-medium break-all text-foreground">{verified.email}</strong>;

  return (
    <MigrationPanel
      title="Confirm what moves"
      actions={
        <>
          <Button size="xl" isLoading={isStarting} disabled={isStarting} onClick={onStart}>
            Migrate to this email
          </Button>
          <Button size="xl" variant="ghost" disabled={isStarting} onClick={onChangeEmail}>
            Use another email
          </Button>
        </>
      }
    >
      {verified.accountExists ? (
        <p className="rounded-lg bg-secondary px-4 py-3 text-foreground">
          {email} already has a Karma account. Everything below will be added to that account.
        </p>
      ) : (
        <p>We will create a Karma account for {email} and move everything below to it.</p>
      )}
      {items.length > 0 ? (
        <ul className="divide-y divide-border border-y border-border">
          {items.map(({ label, names }) => (
            <li key={label} className="py-3">
              <p className="font-medium text-foreground">{label}</p>
              {names.length > 0 ? <p className="break-words">{names.join(", ")}</p> : null}
            </li>
          ))}
        </ul>
      ) : (
        <p>You have no projects, applications or roles yet, so only your login changes.</p>
      )}
      <p>You can't undo this. After the move, log in with your email instead of your wallet.</p>
      {error ? <FieldError id="migration-start-error">{toErrorMessage(error)}</FieldError> : null}
    </MigrationPanel>
  );
}
