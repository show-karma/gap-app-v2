import { api } from "@/utilities/api/client";
import { INDEXER } from "@/utilities/indexer";
import {
  type CommunityUserRole,
  type CommunityUserSort,
  type CommunityUsersPage,
  communityUsersPageSchema,
  type StartedShadowSession,
  startedShadowSessionSchema,
} from "../types";

export interface CommunityUsersQuery {
  page: number;
  search: string;
  role: CommunityUserRole | null;
  signIn: string | null;
  sort: CommunityUserSort;
}

export const COMMUNITY_USERS_PAGE_SIZE = 25;

export function getCommunityUsers(
  communityId: string,
  query: CommunityUsersQuery,
  signal?: AbortSignal
): Promise<CommunityUsersPage> {
  return api.get(INDEXER.V2.COMMUNITY_USERS.LIST(communityId), {
    schema: communityUsersPageSchema,
    signal,
    params: {
      page: query.page,
      limit: COMMUNITY_USERS_PAGE_SIZE,
      ...(query.search ? { search: query.search } : {}),
      ...(query.role ? { role: query.role } : {}),
      ...(query.signIn ? { signIn: query.signIn } : {}),
      sort: query.sort,
    },
  });
}

export function startShadowSession(
  communityId: string,
  address: string
): Promise<StartedShadowSession> {
  return api.post(
    INDEXER.V2.COMMUNITY_USERS.START_SHADOW(communityId, address),
    {},
    { schema: startedShadowSessionSchema }
  );
}

/** Signed by the shadow token itself, so it only works from the shadow tab. */
export function endShadowSession(): Promise<void> {
  return api.delete(INDEXER.V2.COMMUNITY_USERS.END_SHADOW());
}
