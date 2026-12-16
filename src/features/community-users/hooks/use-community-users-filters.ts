"use client";

import { parseAsInteger, parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";
import { COMMUNITY_USER_ROLES, type CommunityUserRole } from "../types";

export function useCommunityUsersFilters() {
  const [filters, setFilters] = useQueryStates({
    search: parseAsString.withDefault(""),
    role: parseAsStringLiteral(COMMUNITY_USER_ROLES),
    page: parseAsInteger.withDefault(1),
  });

  return {
    ...filters,
    page: Math.max(1, filters.page),
    setSearch: (search: string) => setFilters({ search: search || null, page: null }),
    setRole: (role: CommunityUserRole | null) => setFilters({ role, page: null }),
    setPage: (page: number) => setFilters({ page }),
    clear: () => setFilters({ search: null, role: null, page: null }),
  };
}
