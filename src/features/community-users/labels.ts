import { formatDate } from "@/utilities/formatDate";
import type { CommunityUser, CommunityUserRole, CommunityUserSort, LoginMethod } from "./types";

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
  "community-admin": "Community admin",
};

export const SORT_LABELS: Record<CommunityUserSort, string> = {
  name: "Name, A to Z",
  "last-login": "Most recent sign-in",
};

const WALLET_LABELS: Record<string, string> = {
  metamask: "MetaMask",
  okx: "OKX Wallet",
  coinbase: "Coinbase Wallet",
  trust: "Trust Wallet",
  rabby: "Rabby",
};

const WALLET_OPTION_PREFIX = "wallet:";

/** Wallets nobody named here are shown as Privy reports them, in title case. */
export function walletLabel(wallet: string): string {
  return (
    WALLET_LABELS[wallet] ??
    wallet
      .split("_")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ")
  );
}

export function signInOptionLabel(value: string): string {
  if (value === "never") return "Never signed in";
  if (value === "wallet") return "Any wallet";
  if (value.startsWith(WALLET_OPTION_PREFIX)) {
    return walletLabel(value.slice(WALLET_OPTION_PREFIX.length));
  }
  return Object.entries(LOGIN_METHOD_LABELS).find(([method]) => method === value)?.[1] ?? value;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const RELATIVE_DAYS = 7;

/** Recent sign-ins read as an age, older ones as a date. */
export function lastSignInLabel(at: string, now: number = Date.now()): string {
  const startOfDay = (time: number) => new Date(time).setHours(0, 0, 0, 0);
  const days = Math.round((startOfDay(now) - startOfDay(new Date(at).getTime())) / DAY_MS);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  return days < RELATIVE_DAYS ? `${days} days ago` : formatDate(at);
}
