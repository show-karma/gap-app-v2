import { useMutation } from "@tanstack/react-query";
import { track } from "@/utilities/analytics/client";
import { writeShadowSession } from "@/utilities/auth/shadow-session";
import { PAGES } from "@/utilities/pages";
import { startShadowSession } from "../services/community-users.service";
import type { CommunityUserRole } from "../types";

const MANAGE_ROLES: ReadonlySet<CommunityUserRole> = new Set([
  "community-admin",
  "application-reviewer",
  "milestone-reviewer",
]);

/** Opens where the person spends their time: the community admin area or their own dashboard. */
export function shadowLandingPage(communityId: string, roles: CommunityUserRole[]): string {
  return roles.some((role) => MANAGE_ROLES.has(role))
    ? PAGES.ADMIN.ROOT(communityId)
    : PAGES.DASHBOARD;
}

export function useStartShadowSession(communityId: string) {
  return useMutation({
    mutationFn: async (address: string) => {
      const started = await startShadowSession(communityId, address);
      const { token, expiresAt, target } = started;
      writeShadowSession({ token, expiresAt, communityId, target });
      return started;
    },
    onSuccess: ({ target }) => {
      track("shadow_session_started", { target_role: target.roles[0] });
      // A full load, so no provider keeps anything it read as the admin.
      window.location.replace(shadowLandingPage(communityId, target.roles));
    },
  });
}
