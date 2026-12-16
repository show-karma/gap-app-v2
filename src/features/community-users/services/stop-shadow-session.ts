import { errorManager } from "@/components/Utilities/errorManager";
import { clearShadowSession, readShadowSession } from "@/utilities/auth/shadow-session";
import { PAGES } from "@/utilities/pages";
import { endShadowSession } from "./community-users.service";

/**
 * Ends the session and closes the tab. When the browser refuses to close it,
 * the tab reloads as the admin, on the users list.
 */
export async function stopShadowSession(): Promise<void> {
  const session = readShadowSession();
  if (!session) return;
  if (new Date(session.expiresAt).getTime() > Date.now()) {
    try {
      await endShadowSession();
    } catch (error) {
      errorManager("Error ending shadow session", error);
    }
  }
  clearShadowSession();
  window.close();
  window.location.replace(PAGES.ADMIN.USERS(session.communityId));
}
