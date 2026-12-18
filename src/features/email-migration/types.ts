import { z } from "zod";

export const emailMigrationSchema = z.object({
  status: z.enum([
    "not-available",
    "not-started",
    "verified",
    "running",
    "incomplete",
    "completed",
  ]),
  email: z.string().nullable(),
  stepsDone: z.number(),
  stepsFailed: z.number(),
  canRetry: z.boolean(),
});

export type EmailMigration = z.infer<typeof emailMigrationSchema>;

export const verifiedEmailSchema = z.object({
  email: z.string(),
  accountExists: z.boolean(),
  projects: z.array(
    z.object({ uid: z.string(), title: z.string(), role: z.enum(["owner", "member"]) })
  ),
  communities: z.array(z.object({ uid: z.string(), name: z.string() })),
  applications: z.number(),
  reviewerPrograms: z.number(),
});

export type VerifiedEmail = z.infer<typeof verifiedEmailSchema>;
