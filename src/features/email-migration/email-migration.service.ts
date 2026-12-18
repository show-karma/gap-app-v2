import { api } from "@/utilities/api/client";
import { INDEXER } from "@/utilities/indexer";
import {
  type EmailMigration,
  emailMigrationSchema,
  type VerifiedEmail,
  verifiedEmailSchema,
} from "./types";

export const getEmailMigration = (signal?: AbortSignal): Promise<EmailMigration> =>
  api.get(INDEXER.V2.EMAIL_MIGRATION.GET, { schema: emailMigrationSchema, signal });

export const sendEmailMigrationCode = (email: string): Promise<unknown> =>
  api.post(INDEXER.V2.EMAIL_MIGRATION.SEND_CODE, { email });

export const verifyEmailMigrationCode = (email: string, code: string): Promise<VerifiedEmail> =>
  api.post(INDEXER.V2.EMAIL_MIGRATION.VERIFY, { email, code }, { schema: verifiedEmailSchema });

export const startEmailMigration = (): Promise<EmailMigration> =>
  api.post(INDEXER.V2.EMAIL_MIGRATION.START, {}, { schema: emailMigrationSchema });
