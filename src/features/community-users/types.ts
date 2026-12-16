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
  signIn: z
    .object({
      loginMethods: z.array(z.enum(LOGIN_METHODS)),
      wallets: z.array(z.string()),
      lastLogin: z
        .object({
          method: z.enum(LOGIN_METHODS),
          wallet: z.string().nullable(),
          at: z.string(),
        })
        .nullable(),
    })
    .nullable(),
  loginLookupFailed: z.boolean(),
  roles: z.array(z.enum(COMMUNITY_USER_ROLES)),
  shadowRefusal: z.enum(["self", "staff"]).nullable(),
});

export type CommunityUser = z.infer<typeof communityUserSchema>;

export const COMMUNITY_USER_SORTS = ["name", "last-login"] as const;

export type CommunityUserSort = (typeof COMMUNITY_USER_SORTS)[number];

const signInOptionSchema = z.object({ value: z.string(), count: z.number() });

export type SignInOption = z.infer<typeof signInOptionSchema>;

export const communityUsersPageSchema = z.object({
  payload: z.array(communityUserSchema),
  pagination: z.object({
    totalCount: z.number(),
    page: z.number(),
    limit: z.number(),
    totalPages: z.number(),
  }),
  signInOptions: z.array(signInOptionSchema),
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
