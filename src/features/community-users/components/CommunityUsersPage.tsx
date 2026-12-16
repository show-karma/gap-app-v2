"use client";

import { Search } from "lucide-react";
import pluralize from "pluralize";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCommunityAdminAccess } from "@/hooks/communities/useCommunityAdminAccess";
import { useDebounce } from "@/hooks/use-debounce";
import { AccessDenied } from "@/src/components/ui/AccessDenied";
import { communityAdminDenial } from "@/src/components/ui/access-denied-presets";
import { Pagination } from "@/src/components/ui/Pagination";
import { useCommunityUsers } from "../hooks/use-community-users";
import { useCommunityUsersFilters } from "../hooks/use-community-users-filters";
import { ROLE_LABELS } from "../labels";
import { COMMUNITY_USER_ROLES } from "../types";
import { CommunityUsersSkeleton } from "./CommunityUsersSkeleton";
import { CommunityUsersTable } from "./CommunityUsersTable";

const ALL_ROLES = "all";
const SEARCH_DEBOUNCE_MS = 300;
const SEARCH_MAX_LENGTH = 120;

function Message({
  title,
  detail,
  action,
}: {
  title: string;
  detail: string;
  action?: { label: string; onClick: () => void };
}) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-border px-4 py-16 text-center">
      <p className="font-medium text-foreground">{title}</p>
      <p className="max-w-md text-sm text-muted-foreground">{detail}</p>
      {action ? (
        <Button variant="outline" className="mt-2" onClick={action.onClick}>
          {action.label}
        </Button>
      ) : null}
    </div>
  );
}

function UsersResult({
  communityId,
  query,
  isFiltered,
  onClearFilters,
}: {
  communityId: string;
  query: ReturnType<typeof useCommunityUsers>;
  isFiltered: boolean;
  onClearFilters: () => void;
}) {
  if (query.isError) {
    return (
      <Message
        title="Users could not be loaded"
        detail="Something went wrong on our side."
        action={{ label: "Try again", onClick: () => void query.refetch() }}
      />
    );
  }
  if (query.isPending) return <CommunityUsersSkeleton />;
  if (query.data.payload.length > 0) {
    return (
      <CommunityUsersTable
        users={query.data.payload}
        communityId={communityId}
        isStale={query.isPlaceholderData}
      />
    );
  }
  return isFiltered ? (
    <Message
      title="No one matches these filters"
      detail="Try another name, email or role."
      action={{ label: "Clear filters", onClick: onClearFilters }}
    />
  ) : (
    <Message
      title="No users yet"
      detail="People show up here once they apply to a program or are added as a reviewer."
    />
  );
}

export function CommunityUsersPage({ communityId }: { communityId: string }) {
  const { hasAccess, isLoading: isCheckingAccess } = useCommunityAdminAccess(communityId);
  const { search, role, page, setSearch, setRole, setPage, clear } = useCommunityUsersFilters();
  const debouncedSearch = useDebounce(search.trim(), SEARCH_DEBOUNCE_MS);
  const usersQuery = useCommunityUsers(
    communityId,
    { page, search: debouncedSearch, role },
    { enabled: hasAccess && !isCheckingAccess }
  );

  if (!isCheckingAccess && !hasAccess) {
    return <AccessDenied {...communityAdminDenial()} communitySlug={communityId} />;
  }

  const { data } = usersQuery;
  const total = data?.pagination.totalCount ?? 0;

  return (
    <div className="w-full space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Users</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Applicants, project members, reviewers and admins of this community. Shadow opens a
          read-only tab that shows what that person sees here.
        </p>
      </header>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-80">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            aria-label="Search users"
            placeholder="Name, email or wallet address"
            className="pl-9"
            maxLength={SEARCH_MAX_LENGTH}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <Select
          value={role ?? ALL_ROLES}
          onValueChange={(value) =>
            setRole(COMMUNITY_USER_ROLES.find((option) => option === value) ?? null)
          }
        >
          <SelectTrigger aria-label="Filter by role" className="w-full sm:w-52">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_ROLES}>All roles</SelectItem>
            {COMMUNITY_USER_ROLES.map((option) => (
              <SelectItem key={option} value={option}>
                {ROLE_LABELS[option]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {total > 0 ? (
          <output className="block text-sm text-muted-foreground sm:ml-auto">
            {pluralize("user", total, true)}
          </output>
        ) : null}
      </div>

      {data && !data.adminsComplete ? (
        <output className="block text-sm text-amber-700 dark:text-amber-400">
          Community admins could not be loaded, so some may be missing from this list.
        </output>
      ) : null}

      <UsersResult
        communityId={communityId}
        query={usersQuery}
        isFiltered={Boolean(debouncedSearch || role) || page > 1}
        onClearFilters={() => void clear()}
      />

      <Pagination
        total={data?.pagination.totalPages ?? 0}
        page={page}
        onChange={setPage}
        className="justify-center"
      />
    </div>
  );
}
