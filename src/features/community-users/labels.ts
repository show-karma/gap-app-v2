import type { CommunityUser, CommunityUserRole, LoginMethod } from "./types";

export const ROLE_LABELS: Record<CommunityUserRole, string> = {
  "community-admin": "Community admin",
  "application-reviewer": "Application reviewer",
  "milestone-reviewer": "Milestone reviewer",
  applicant: "Applicant",
  "co-applicant": "Co-applicant",
  "project-member": "Project member",
};

export const LOGIN_METHOD_LABELS: Record<LoginMethod, string> = {
  email: "Email",
  google: "Google",
  wallet: "Wallet",
  farcaster: "Farcaster",
};

export const SHADOW_REFUSAL_LABELS: Record<NonNullable<CommunityUser["shadowRefusal"]>, string> = {
  self: "You",
  staff: "Karma staff",
};
