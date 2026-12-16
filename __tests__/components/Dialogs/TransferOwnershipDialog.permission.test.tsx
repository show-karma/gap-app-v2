import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AxiosError, type AxiosResponse } from "axios";

const { resolveEmailToWallet, transferOwnership, toast } = vi.hoisted(() => ({
  resolveEmailToWallet: vi.fn(),
  transferOwnership: vi.fn(),
  toast: {
    changeStepperStep: vi.fn(),
    setIsStepper: vi.fn(),
    startAttestation: vi.fn(),
    showSuccess: vi.fn(),
    showError: vi.fn(),
  },
}));

const project = { uid: "0xproject", chainID: 42161, owner: "0xowner", details: { slug: "demo" } };

vi.mock("wagmi", () => ({ useAccount: () => ({ chain: { id: 42161 }, address: "0xowner" }) }));
vi.mock("@/hooks/useWallet", () => ({ useWallet: () => ({ switchChainAsync: vi.fn() }) }));
vi.mock("@/hooks/useSetupChainAndWallet", () => ({
  useSetupChainAndWallet: () => ({
    setupChainAndWallet: vi.fn(async () => ({ walletSigner: {} })),
  }),
}));
vi.mock("@/hooks/useAttestationToast", () => ({ useAttestationToast: () => toast }));
vi.mock("@/services/community-admins.service", () => ({
  communityAdminsService: { resolveEmailToWallet },
}));
vi.mock("@/store", () => ({
  useProjectStore: (selector: (state: unknown) => unknown) =>
    selector({
      project,
      refreshProject: vi.fn(),
      isProjectAdmin: true,
      setIsProjectOwner: vi.fn(),
    }),
}));
vi.mock("@/store/modals/transferOwnership", () => ({
  useTransferOwnershipModalStore: () => ({
    isTransferOwnershipModalOpen: true,
    openTransferOwnershipModal: vi.fn(),
    closeTransferOwnershipModal: vi.fn(),
  }),
}));
vi.mock("@/utilities/api/client", () => ({ api: { post: vi.fn() } }));
vi.mock("@/utilities/eas-wagmi-utils", () => ({ useSigner: () => ({}) }));
vi.mock("@/utilities/sdk", () => ({
  getProjectById: vi.fn(async () => ({ transferOwnership })),
  isOwnershipTransfered: vi.fn(async () => true),
}));
vi.mock("@/components/Utilities/errorManager", () => ({ errorManager: vi.fn() }));

import { TransferOwnershipDialog } from "@/components/Dialogs/TransferOwnershipDialog";

async function submitEmail() {
  render(<TransferOwnershipDialog buttonElement={null} />);
  fireEvent.change(await screen.findByLabelText("New Owner Email"), {
    target: { value: "new-owner@example.com" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
}

describe("TransferOwnershipDialog permissions", () => {
  beforeEach(() => vi.clearAllMocks());

  it("transfers to the wallet resolved for this project", async () => {
    resolveEmailToWallet.mockResolvedValue("0xnewowner");
    transferOwnership.mockResolvedValue({ tx: [{ hash: "0xtx" }] });

    await submitEmail();

    await waitFor(() => expect(transferOwnership).toHaveBeenCalled());
    expect(resolveEmailToWallet).toHaveBeenCalledWith("new-owner@example.com", {
      projectId: "0xproject",
    });
    expect(transferOwnership.mock.calls[0][1]).toBe("0xnewowner");
  });

  it("tells a user who is not the owner that they lack permission", async () => {
    resolveEmailToWallet.mockRejectedValue(
      new AxiosError("Forbidden", "ERR_BAD_REQUEST", undefined, undefined, {
        status: 403,
      } as AxiosResponse)
    );

    await submitEmail();

    await waitFor(() =>
      expect(toast.showError).toHaveBeenCalledWith("Only the project owner can transfer ownership.")
    );
    expect(transferOwnership).not.toHaveBeenCalled();
  });
});
