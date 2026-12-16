import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { PrivyBridgeProvider, usePrivyBridge } from "@/contexts/privy-bridge-context";
import {
  clearShadowSession,
  readShadowSession,
  type ShadowSession,
  writeShadowSession,
} from "@/utilities/auth/shadow-session";
import { TokenManager } from "@/utilities/auth/token-manager";

const session: ShadowSession = {
  token: "kshadow_abc",
  expiresAt: "2026-01-01T11:00:00.000Z",
  communityId: "filecoin",
  target: {
    address: "0xtarget",
    linkedAddresses: ["0xtarget", "0xlinked"],
    name: "Molly",
    email: "molly@example.com",
  },
};

const wrapper = ({ children }: { children: ReactNode }) => (
  <PrivyBridgeProvider>{children}</PrivyBridgeProvider>
);

describe("shadow tab identity", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    TokenManager.clearCache();
    TokenManager.setPrivyInstance({ getAccessToken: async () => "admin-jwt" });
  });

  afterEach(() => {
    window.sessionStorage.clear();
    TokenManager.clearCache();
    TokenManager.setPrivyInstance(null);
  });

  it("sends the shadow token even when the admin's token is cached", async () => {
    await expect(TokenManager.getToken()).resolves.toBe("admin-jwt");

    writeShadowSession(session);

    await expect(TokenManager.getToken()).resolves.toBe("kshadow_abc");
  });

  it("keeps sending the shadow token after the session expires", async () => {
    writeShadowSession({ ...session, expiresAt: "2000-01-01T00:00:00.000Z" });

    await expect(TokenManager.getToken()).resolves.toBe("kshadow_abc");
  });

  it("goes back to the admin once the session is cleared", async () => {
    writeShadowSession(session);
    clearShadowSession();

    await expect(TokenManager.getToken()).resolves.toBe("admin-jwt");
  });

  it("ignores a stored value it does not recognise", () => {
    window.sessionStorage.setItem("karma:shadow-session", '{"token":1}');
    expect(readShadowSession()).toBeNull();

    window.sessionStorage.setItem("karma:shadow-session", "not json");
    expect(readShadowSession()).toBeNull();
  });

  it("presents the target as signed in, with no wallet to sign with", async () => {
    writeShadowSession(session);

    const { result } = renderHook(() => usePrivyBridge(), { wrapper });

    await waitFor(() => expect(result.current.authenticated).toBe(true));
    expect(result.current).toMatchObject({
      ready: true,
      viewAsAddress: "0xtarget",
      wallets: [],
      walletsReady: false,
    });
    expect(result.current.user?.email?.address).toBe("molly@example.com");
    expect(result.current.user?.id).not.toMatch(/^did:privy:/);
  });

  it("changes nothing in an ordinary tab", () => {
    const { result } = renderHook(() => usePrivyBridge(), { wrapper });

    expect(result.current.authenticated).toBe(false);
    expect(result.current.viewAsAddress).toBeUndefined();
  });
});
