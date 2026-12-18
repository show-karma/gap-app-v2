import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toErrorMessage } from "../error-message";
import {
  useSendEmailMigrationCode,
  useVerifyEmailMigrationCode,
} from "../hooks/use-email-migration";
import type { VerifiedEmail } from "../types";
import { FieldError, MigrationPanel } from "./MigrationPanel";

const CODE_LENGTH = 6;

export function CodeStep({
  email,
  onVerified,
  onChangeEmail,
}: {
  email: string;
  onVerified: (verified: VerifiedEmail) => void;
  onChangeEmail: () => void;
}) {
  const [code, setCode] = useState("");
  const verify = useVerifyEmailMigrationCode();
  const resend = useSendEmailMigrationCode();
  const error = verify.error ?? resend.error;

  return (
    <MigrationPanel title="Check your email">
      <p>
        We sent a {CODE_LENGTH}-digit code to{" "}
        <strong className="font-medium break-all text-foreground">{email}</strong>. It expires in 10
        minutes.
      </p>
      <form
        className="space-y-2"
        onSubmit={(event) => {
          event.preventDefault();
          resend.reset();
          verify.mutate({ email, code }, { onSuccess: onVerified });
        }}
      >
        <Label htmlFor="migration-code" className="text-foreground">
          Code
        </Label>
        <Input
          id="migration-code"
          inputMode="numeric"
          autoComplete="one-time-code"
          required
          className="h-11 max-w-48 text-lg tracking-widest tabular-nums text-foreground md:text-lg"
          value={code}
          onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, CODE_LENGTH))}
          aria-invalid={verify.isError}
          aria-describedby={error ? "migration-code-error" : undefined}
        />
        {error ? <FieldError id="migration-code-error">{toErrorMessage(error)}</FieldError> : null}
        {resend.isSuccess ? <output className="block">New code sent.</output> : null}
        <div className="flex flex-wrap items-center gap-3 pt-4">
          <Button
            type="submit"
            size="xl"
            isLoading={verify.isPending}
            disabled={code.length !== CODE_LENGTH || verify.isPending}
          >
            Confirm email
          </Button>
          <Button
            type="button"
            size="xl"
            variant="ghost"
            disabled={resend.isPending}
            onClick={() => {
              verify.reset();
              resend.mutate(email);
            }}
          >
            Send a new code
          </Button>
          <Button type="button" size="xl" variant="ghost" onClick={onChangeEmail}>
            Change email
          </Button>
        </div>
      </form>
    </MigrationPanel>
  );
}
