import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { type CommunityUsersQuery, getCommunityUsers } from "../services/community-users.service";

export function useCommunityUsers(
  communityId: string,
  query: CommunityUsersQuery,
  options: { enabled: boolean }
) {
  return useQuery({
    queryKey: ["community-users", communityId, query],
    queryFn: ({ signal }) => getCommunityUsers(communityId, query, signal),
    enabled: options.enabled,
    placeholderData: keepPreviousData,
    staleTime: 1000 * 60,
  });
}
