import type { User } from "@privy-io/react-auth";
import type { PrivyBridgeValue } from "@/contexts/privy-bridge-context";
import { readShadowSession, type ShadowSession } from "@/utilities/auth/shadow-session";

/**
 * The auth state of a shadow tab. There is no Privy session behind it, so it
 * carries only what the app reads off a user, and no wallet: nothing can be
 * signed. `walletsReady` stays false so the empty wallet list is not taken for
 * a disconnected wallet.
 */
export function toShadowBridge(session: ShadowSession): Partial<PrivyBridgeValue> {
  const { address, email, linkedAddresses } = session.target;
  const user = {
    id: `shadow:${address}`,
    wallet: { address },
    ...(email ? { email: { address: email } } : {}),
    linkedAccounts: linkedAddresses.map((linked) => ({
      type: "wallet",
      address: linked,
      walletClientType: "privy",
    })),
  };
  return {
    ready: true,
    authenticated: true,
    isConnected: true,
    // Privy's `User` has no public constructor; the cast is confined to this seam.
    user: user as unknown as User,
    viewAsAddress: address,
    logout: async () => {
      const { stopShadowSession } = await import(
        "@/src/features/community-users/services/stop-shadow-session"
      );
      await stopShadowSession();
    },
    getAccessToken: async () => readShadowSession()?.token ?? null,
  };
}
