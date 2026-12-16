import { errorManager } from "@/components/Utilities/errorManager";
import { api } from "@/utilities/api/client";
import { clearShadowSession, readShadowSession } from "@/utilities/auth/shadow-session";
import { INDEXER } from "@/utilities/indexer";
import { PAGES } from "@/utilities/pages";

/**
 * Ends the session and closes the tab. When the browser refuses to close it,
 * the tab reloads as the admin, on the users list.
 */
export async function stopShadowSession(): Promise<void> {
  const session = readShadowSession();
  if (!session) return;
  if (new Date(session.expiresAt).getTime() > Date.now()) {
    try {
      // Signed by the shadow token itself, so it only ends this session.
      await api.delete(INDEXER.V2.COMMUNITY_USERS.END_SHADOW());
    } catch (error) {
      errorManager("Error ending shadow session", error);
    }
  }
  clearShadowSession();
  window.close();
  window.location.replace(PAGES.ADMIN.USERS(session.communityId));
}
