import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toErrorMessage } from "../error-message";
import { useSendEmailMigrationCode } from "../hooks/use-email-migration";
import { FieldError, MigrationPanel } from "./MigrationPanel";

export function EmailStep({
  initialEmail,
  onSent,
}: {
  initialEmail: string;
  onSent: (email: string) => void;
}) {
  const [email, setEmail] = useState(initialEmail);
  const sendCode = useSendEmailMigrationCode();
  const trimmed = email.trim();

  return (
    <MigrationPanel title="Migrate to email">
      <p>
        You log in to Karma with a wallet. Move your account to your email and you can log in with a
        code, with no wallet to connect and no gas to pay.
      </p>
      <p>
        Your projects, applications, reviewer roles and community admin access move with you. Past
        comments and payout addresses stay as they are.
      </p>
      <form
        className="space-y-2"
        onSubmit={(event) => {
          event.preventDefault();
          sendCode.mutate(trimmed, { onSuccess: () => onSent(trimmed) });
        }}
      >
        <Label htmlFor="migration-email" className="text-foreground">
          Your email
        </Label>
        <Input
          id="migration-email"
          type="email"
          autoComplete="email"
          required
          className="h-11 text-foreground"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          aria-invalid={sendCode.isError}
          aria-describedby={sendCode.isError ? "migration-email-error" : undefined}
        />
        {sendCode.isError ? (
          <FieldError id="migration-email-error">{toErrorMessage(sendCode.error)}</FieldError>
        ) : null}
        <div className="pt-4">
          <Button
            type="submit"
            size="xl"
            className="w-full sm:w-auto"
            isLoading={sendCode.isPending}
            disabled={!trimmed || sendCode.isPending}
          >
            Send code
          </Button>
        </div>
      </form>
    </MigrationPanel>
  );
}
