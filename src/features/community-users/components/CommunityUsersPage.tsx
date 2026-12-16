"use client";

import pluralize from "pluralize";
import { Button } from "@/components/ui/button";
import { useCommunityAdminAccess } from "@/hooks/communities/useCommunityAdminAccess";
import { useDebounce } from "@/hooks/use-debounce";
import { AccessDenied } from "@/src/components/ui/AccessDenied";
import { communityAdminDenial } from "@/src/components/ui/access-denied-presets";
import { Pagination } from "@/src/components/ui/Pagination";
import { HttpError } from "@/utilities/api/errors";
import { readShadowSession } from "@/utilities/auth/shadow-session";
import { useCommunityUsers } from "../hooks/use-community-users";
import { useCommunityUsersFilters } from "../hooks/use-community-users-filters";
import type { CommunityUserSort } from "../types";
import { CommunityUsersSkeleton } from "./CommunityUsersSkeleton";
import { CommunityUsersTable } from "./CommunityUsersTable";
import { CommunityUsersToolbar } from "./CommunityUsersToolbar";

const SEARCH_DEBOUNCE_MS = 300;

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

/** Why the indexer will never show this list to the current viewer, if so. */
function permissionBlock(error: unknown): string | null {
  if (!(error instanceof HttpError)) return null;
  const { status } = error;
  if (readShadowSession() && (status === 401 || status === 403)) {
    return "This list is not available while viewing as another user.";
  }
  return status === 403 ? "Only admins of this community can see its users." : null;
}

function UsersResult({
  communityId,
  query,
  sort,
  onSort,
  isFiltered,
  onClearFilters,
}: {
  communityId: string;
  query: ReturnType<typeof useCommunityUsers>;
  sort: CommunityUserSort;
  onSort: (sort: CommunityUserSort) => void;
  isFiltered: boolean;
  onClearFilters: () => void;
}) {
  if (query.isError) {
    const blocked = permissionBlock(query.error);
    if (blocked) return <Message title="You don't have access to this list" detail={blocked} />;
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
        sort={sort}
        onSort={onSort}
        isStale={query.isPlaceholderData}
      />
    );
  }
  return isFiltered ? (
    <Message
      title="No one matches these filters"
      detail="Try another name, role or sign-in method."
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
  const filters = useCommunityUsersFilters();
  const { search, role, signIn, sort, page, setPage, clear } = filters;
  const debouncedSearch = useDebounce(search.trim(), SEARCH_DEBOUNCE_MS);
  const usersQuery = useCommunityUsers(
    communityId,
    { page, search: debouncedSearch, role, signIn, sort },
    { enabled: hasAccess && !isCheckingAccess }
  );

  if (!isCheckingAccess && !hasAccess) {
    return <AccessDenied {...communityAdminDenial()} communitySlug={communityId} />;
  }

  const { data } = usersQuery;

  return (
    <div className="w-full space-y-6">
      <header>
        <div className="flex items-baseline gap-3">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Users</h1>
          {data ? (
            <output className="text-sm tabular-nums text-muted-foreground">
              {pluralize("user", data.pagination.totalCount, true)}
            </output>
          ) : null}
        </div>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Applicants, project members, reviewers and admins of this community. Shadow opens a
          read-only tab that shows what that person sees here.
        </p>
      </header>

      <CommunityUsersToolbar filters={filters} signInOptions={data?.signInOptions ?? []} />

      {data && !data.adminsComplete ? (
        <output className="block text-sm text-amber-700 dark:text-amber-400">
          Community admins could not be loaded, so some may be missing from this list.
        </output>
      ) : null}

      <UsersResult
        communityId={communityId}
        query={usersQuery}
        sort={sort}
        onSort={filters.setSort}
        isFiltered={Boolean(debouncedSearch || role || signIn) || page > 1}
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
