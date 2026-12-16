import { ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/utilities/formatDate";
import { PAGES } from "@/utilities/pages";
import { LOGIN_METHOD_LABELS, ROLE_LABELS, SHADOW_REFUSAL_LABELS, walletLabel } from "../labels";
import type { CommunityUser, LoginMethod } from "../types";

const shortAddress = (address: string) => `${address.slice(0, 6)}…${address.slice(-4)}`;

const methodLabel = (method: LoginMethod, wallet: string | null) =>
  wallet ? walletLabel(wallet) : LOGIN_METHOD_LABELS[method];

function signInLines(user: CommunityUser): { methods: string; last: string | null } {
  if (user.loginLookupFailed) return { methods: "Could not be checked", last: null };
  if (!user.signIn) return { methods: "No account yet", last: null };
  const { loginMethods, wallets, lastLogin } = user.signIn;
  const methods = loginMethods.flatMap((method) =>
    method === "wallet" && wallets.length > 0
      ? wallets.map(walletLabel)
      : [LOGIN_METHOD_LABELS[method]]
  );
  return {
    methods: methods.join(", ") || "Other",
    last: lastLogin
      ? `Last on ${formatDate(lastLogin.at)}${
          methods.length > 1 ? ` with ${methodLabel(lastLogin.method, lastLogin.wallet)}` : ""
        }`
      : "Never signed in",
  };
}

function UserRow({ user, communityId }: { user: CommunityUser; communityId: string }) {
  const label = user.name ?? user.email ?? shortAddress(user.address);
  const signIn = signInLines(user);

  return (
    <tr className="border-t border-border align-top max-md:flex max-md:flex-col max-md:gap-3 max-md:p-4 max-md:first:border-t-0">
      <td className="px-4 py-3 max-md:p-0 md:max-w-72">
        <p className="truncate font-medium text-foreground" title={label}>
          {label}
        </p>
        {user.name && user.email ? (
          <p className="truncate text-muted-foreground" title={user.email}>
            {user.email}
          </p>
        ) : null}
        {!user.email ? (
          <p className="text-muted-foreground" title={user.address}>
            {user.name ? shortAddress(user.address) : "No email"}
          </p>
        ) : null}
      </td>
      <td className="whitespace-nowrap px-4 py-3 max-md:p-0">
        <p className="text-foreground">{signIn.methods}</p>
        {signIn.last ? <p className="text-muted-foreground">{signIn.last}</p> : null}
      </td>
      <td className="px-4 py-3 max-md:p-0">
        <ul className="flex flex-wrap gap-1.5">
          {user.roles.map((role) => (
            <li key={role}>
              <Badge variant="secondary" className="whitespace-nowrap font-medium">
                {ROLE_LABELS[role]}
              </Badge>
            </li>
          ))}
        </ul>
      </td>
      <td className="whitespace-nowrap px-4 py-3 max-md:p-0 md:text-right">
        {user.shadowRefusal ? (
          <span className="text-muted-foreground">{SHADOW_REFUSAL_LABELS[user.shadowRefusal]}</span>
        ) : (
          <Button asChild variant="outline" size="sm" className="gap-1.5 px-3 max-md:h-11">
            <a
              href={PAGES.ADMIN.SHADOW_USER(communityId, user.address)}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Shadow ${label}, opens in a new tab`}
            >
              Shadow
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </Button>
        )}
      </td>
    </tr>
  );
}

export function CommunityUsersTable({
  users,
  communityId,
  isStale,
}: {
  users: CommunityUser[];
  communityId: string;
  isStale: boolean;
}) {
  return (
    <section
      aria-label="Users table"
      aria-busy={isStale}
      // biome-ignore lint/a11y/noNoninteractiveTabindex: a scrollable region has to be reachable by keyboard
      tabIndex={0}
      className={`overflow-x-auto rounded-xl border border-border bg-card transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${isStale ? "opacity-60" : ""}`}
    >
      <table className="w-full text-left text-sm max-md:block md:min-w-[46rem]">
        <thead className="text-muted-foreground max-md:sr-only">
          <tr>
            <th scope="col" className="px-4 py-2.5 font-medium">
              User
            </th>
            <th scope="col" className="px-4 py-2.5 font-medium">
              Sign-in
            </th>
            <th scope="col" className="px-4 py-2.5 font-medium">
              Roles
            </th>
            <th scope="col" className="px-4 py-2.5">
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
