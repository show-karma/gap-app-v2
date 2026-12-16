import { renderHook } from "@testing-library/react";
import { SHADOW_WRITE_REFUSED_EVENT, writeShadowSession } from "@/utilities/auth/shadow-session";
import { ensureCorrectChain } from "@/utilities/ensureCorrectChain";
// The "@/hooks" alias resolves to a stub in tests.
import { useSetupChainAndWallet } from "../../hooks/useSetupChainAndWallet";

const getAttestationSigner = vi.hoisted(() => vi.fn());

vi.mock("@/utilities/ensureCorrectChain", () => ({ ensureCorrectChain: vi.fn() }));
vi.mock("../../hooks/useZeroDevSigner", () => ({
  useZeroDevSigner: () => ({ getAttestationSigner }),
}));

describe("useSetupChainAndWallet in a shadow tab", () => {
  afterEach(() => window.sessionStorage.clear());

  it("reports the refusal and never reaches a wallet", async () => {
    writeShadowSession({
      token: "kshadow_abc",
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      communityId: "filecoin",
      target: { address: "0xa", linkedAddresses: ["0xa"], name: null, email: null },
    });
    const refused = vi.fn();
    window.addEventListener(SHADOW_WRITE_REFUSED_EVENT, refused, { once: true });
    const { result } = renderHook(() => useSetupChainAndWallet());

    const setup = await result.current.setupChainAndWallet({
      targetChainId: 10,
      switchChainAsync: vi.fn(),
    });

    expect(setup).toBeNull();
    expect(refused).toHaveBeenCalledTimes(1);
    expect(ensureCorrectChain).not.toHaveBeenCalled();
    expect(getAttestationSigner).not.toHaveBeenCalled();
  });
});
