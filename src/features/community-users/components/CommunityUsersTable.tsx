import { ArrowDown, ArrowUp, ExternalLink } from "lucide-react";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/utilities/formatDate";
import { PAGES } from "@/utilities/pages";
import { cn } from "@/utilities/tailwind";
import {
  LOGIN_METHOD_LABELS,
  lastSignInLabel,
  ROLE_LABELS,
  SHADOW_REFUSAL_LABELS,
  walletLabel,
} from "../labels";
import type { CommunityUser, CommunityUserSort } from "../types";

const shortAddress = (address: string) => `${address.slice(0, 6)}…${address.slice(-4)}`;

const CELL = "px-4 py-3.5 max-md:p-0";

function SignInMethods({ user }: { user: CommunityUser }) {
  if (user.loginLookupFailed) {
    return <span className="text-muted-foreground">Could not be checked</span>;
  }
  if (!user.signIn) return <span className="text-muted-foreground">No account yet</span>;
  const { loginMethods, wallets } = user.signIn;
  const methods = loginMethods.flatMap((method) =>
    method === "wallet" && wallets.length > 0
      ? wallets.map(walletLabel)
      : [LOGIN_METHOD_LABELS[method]]
  );
  return <span className="text-foreground">{methods.join(", ") || "Other"}</span>;
}

function LastSignIn({ user }: { user: CommunityUser }) {
  if (!user.signIn) {
    return (
      <span className="text-muted-foreground max-md:hidden">
        <span aria-hidden="true">–</span>
        <span className="sr-only">Unknown</span>
      </span>
    );
  }
  const { lastLogin, loginMethods, wallets } = user.signIn;
  if (!lastLogin) return <span className="text-muted-foreground">Never signed in</span>;
  const method = lastLogin.wallet
    ? walletLabel(lastLogin.wallet)
    : LOGIN_METHOD_LABELS[lastLogin.method];
  return (
    <>
      <time
        dateTime={lastLogin.at}
        title={formatDate(lastLogin.at)}
        className="block tabular-nums text-foreground"
      >
        {lastSignInLabel(lastLogin.at)}
      </time>
      {loginMethods.length + Math.max(0, wallets.length - 1) > 1 ? (
        <span className="text-muted-foreground">with {method}</span>
      ) : null}
    </>
  );
}

function ShadowAction({
  user,
  label,
  communityId,
}: {
  user: CommunityUser;
  label: string;
  communityId: string;
}) {
  if (user.shadowRefusal) {
    return (
      <span className="inline-flex h-8 items-center text-muted-foreground">
        {SHADOW_REFUSAL_LABELS[user.shadowRefusal]}
      </span>
    );
  }
  return (
    <Button asChild variant="outline" size="sm" className="gap-1.5 px-3 max-md:h-11 max-md:w-full">
      <a
        href={PAGES.ADMIN.SHADOW_USER(communityId, user.address)}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Shadow ${label}, opens in a new tab`}
      >
        Shadow
        <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
      </a>
    </Button>
  );
}

function UserRow({ user, communityId }: { user: CommunityUser; communityId: string }) {
  const label = user.name ?? user.email ?? shortAddress(user.address);
  const detail = user.name ? (user.email ?? shortAddress(user.address)) : null;

  return (
    <tr className="border-t border-border align-top transition-colors hover:bg-muted/40 max-md:flex max-md:flex-col max-md:gap-3 max-md:p-4 max-md:first:border-t-0">
      <td className={cn(CELL, "md:max-w-72")}>
        <p className="truncate font-medium text-foreground" title={label}>
          {label}
        </p>
        {detail ? (
          <p className="truncate text-muted-foreground" title={user.email ?? user.address}>
            {detail}
          </p>
        ) : null}
      </td>
      <td className={CELL}>
        <ul className="flex max-w-72 flex-wrap gap-1.5">
          {user.roles.map((role) => (
            <li key={role}>
              <Badge
                variant="secondary"
                className={cn(
                  "whitespace-nowrap font-medium",
                  role === "community-admin" && "bg-primary/10 text-foreground hover:bg-primary/10"
                )}
              >
                {ROLE_LABELS[role]}
              </Badge>
            </li>
          ))}
        </ul>
      </td>
      <td className={CELL}>
        <SignInMethods user={user} />
      </td>
      <td className={cn(CELL, "whitespace-nowrap")}>
        <LastSignIn user={user} />
      </td>
      <td className={cn(CELL, "whitespace-nowrap md:py-2.5 md:text-right")}>
        <ShadowAction user={user} label={label} communityId={communityId} />
      </td>
    </tr>
  );
}

function SortableHeader({
  column,
  direction,
  sort,
  onSort,
  children,
}: {
  column: CommunityUserSort;
  direction: "ascending" | "descending";
  sort: CommunityUserSort;
  onSort: (sort: CommunityUserSort) => void;
  children: ReactNode;
}) {
  const isSorted = sort === column;
  const Arrow = direction === "ascending" ? ArrowUp : ArrowDown;
  return (
    <th scope="col" aria-sort={isSorted ? direction : "none"} className="px-2 py-1.5 font-medium">
      <Button
        variant="ghost"
        size="sm"
        className={cn("group gap-1 font-medium", isSorted && "text-foreground")}
        onClick={() => onSort(column)}
      >
        {children}
        <Arrow
          className={cn(
            "h-3.5 w-3.5 transition-opacity",
            !isSorted && "opacity-0 group-hover:opacity-60 group-focus-visible:opacity-60"
          )}
          aria-hidden="true"
        />
      </Button>
    </th>
  );
}

export function CommunityUsersTable({
  users,
  communityId,
  sort,
  onSort,
  isStale,
}: {
  users: CommunityUser[];
  communityId: string;
  sort: CommunityUserSort;
  onSort: (sort: CommunityUserSort) => void;
  isStale: boolean;
}) {
  return (
    <section
      aria-label="Users table"
      aria-busy={isStale}
      // biome-ignore lint/a11y/noNoninteractiveTabindex: a scrollable region has to be reachable by keyboard
      tabIndex={0}
      className={cn(
        "overflow-x-auto rounded-xl border border-border bg-card transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        isStale && "opacity-60"
      )}
    >
      <table className="w-full text-left text-sm max-md:block md:min-w-[52rem]">
        <thead className="text-muted-foreground max-md:hidden">
          <tr>
            <SortableHeader column="name" direction="ascending" sort={sort} onSort={onSort}>
              User
            </SortableHeader>
            <th scope="col" className="px-4 py-1.5 font-medium">
              Roles
            </th>
            <th scope="col" className="px-4 py-1.5 font-medium">
              Signs in with
            </th>
            <SortableHeader column="last-login" direction="descending" sort={sort} onSort={onSort}>
              Last sign-in
            </SortableHeader>
            <th scope="col" className="px-4 py-1.5">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody className="max-md:block">
          {users.map((user) => (
            <UserRow key={user.address} user={user} communityId={communityId} />
          ))}
        </tbody>
      </table>
    </section>
  );
}
