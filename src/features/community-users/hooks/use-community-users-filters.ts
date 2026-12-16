"use client";

import { parseAsInteger, parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";
import {
  COMMUNITY_USER_ROLES,
  COMMUNITY_USER_SORTS,
  type CommunityUserRole,
  type CommunityUserSort,
} from "../types";

export function useCommunityUsersFilters() {
  const [filters, setFilters] = useQueryStates({
    search: parseAsString.withDefault(""),
    role: parseAsStringLiteral(COMMUNITY_USER_ROLES),
    signIn: parseAsString,
    sort: parseAsStringLiteral(COMMUNITY_USER_SORTS).withDefault("name"),
    page: parseAsInteger.withDefault(1),
  });

  return {
    ...filters,
    page: Math.max(1, filters.page),
    setSearch: (search: string) => setFilters({ search: search || null, page: null }),
    setRole: (role: CommunityUserRole | null) => setFilters({ role, page: null }),
    setSignIn: (signIn: string | null) => setFilters({ signIn, page: null }),
    setSort: (sort: CommunityUserSort) => setFilters({ sort, page: null }),
    setPage: (page: number) => setFilters({ page }),
    clear: () => setFilters({ search: null, role: null, signIn: null, page: null }),
  };
}
