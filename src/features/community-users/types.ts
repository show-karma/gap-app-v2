import { z } from "zod";

export const COMMUNITY_USER_ROLES = [
  "community-admin",
  "application-reviewer",
  "milestone-reviewer",
  "applicant",
  "co-applicant",
  "project-member",
] as const;

export type CommunityUserRole = (typeof COMMUNITY_USER_ROLES)[number];

const LOGIN_METHODS = ["email", "google", "wallet", "farcaster"] as const;

export type LoginMethod = (typeof LOGIN_METHODS)[number];

const communityUserSchema = z.object({
  address: z.string(),
  name: z.string().nullable(),
  email: z.string().nullable(),
  loginMethods: z.array(z.enum(LOGIN_METHODS)).nullable(),
  lastLogin: z.object({ method: z.enum(LOGIN_METHODS), at: z.string() }).nullable(),
  loginLookupFailed: z.boolean(),
  roles: z.array(z.enum(COMMUNITY_USER_ROLES)),
  shadowRefusal: z.enum(["self", "staff"]).nullable(),
});

export type CommunityUser = z.infer<typeof communityUserSchema>;

export const communityUsersPageSchema = z.object({
  payload: z.array(communityUserSchema),
  pagination: z.object({
    totalCount: z.number(),
    page: z.number(),
    limit: z.number(),
    totalPages: z.number(),
  }),
  adminsComplete: z.boolean(),
});

export type CommunityUsersPage = z.infer<typeof communityUsersPageSchema>;

export const startedShadowSessionSchema = z.object({
  token: z.string(),
  expiresAt: z.string(),
  communityUID: z.string(),
  target: z.object({
    address: z.string(),
    linkedAddresses: z.array(z.string()),
    name: z.string().nullable(),
    email: z.string().nullable(),
    roles: z.array(z.enum(COMMUNITY_USER_ROLES)),
  }),
});

export type StartedShadowSession = z.infer<typeof startedShadowSessionSchema>;
