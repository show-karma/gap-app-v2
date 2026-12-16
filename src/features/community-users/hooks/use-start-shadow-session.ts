import { useMutation } from "@tanstack/react-query";
import { track } from "@/utilities/analytics/client";
import { writeShadowSession } from "@/utilities/auth/shadow-session";
import { PAGES } from "@/utilities/pages";
import { startShadowSession } from "../services/community-users.service";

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
      window.location.replace(PAGES.DASHBOARD);
    },
  });
}
