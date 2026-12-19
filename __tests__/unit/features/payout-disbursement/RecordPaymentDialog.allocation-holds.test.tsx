/**
 * @file RecordPaymentDialog: allocations held by existing disbursements (#42).
 */
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockMutate = vi.fn();
let capturedOnError: ((error: Error) => void) | undefined;

vi.mock("@/src/features/payout-disbursement/hooks/use-payout-disbursement", () => ({
  useRecordPayment: (options?: { onError?: (error: Error) => void }) => {
    capturedOnError = options?.onError;
    return { mutate: mockMutate, isPending: false };
  },
}));

const mockToastError = vi.fn();
vi.mock("react-hot-toast", () => ({
  default: { error: (...args: unknown[]) => mockToastError(...args), success: vi.fn() },
}));

vi.mock("@/config/tokens", () => ({
  TOKENS: { usdc: { decimals: 6 } },
  DEFAULT_USDC_CHAIN_ID: 1,
  TOKEN_ADDRESSES: { usdc: { 1: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48" } },
}));

vi.mock("@/src/features/payout-disbursement/utils/format-token-amount", () => ({
  toSmallestUnit: vi.fn((amount: string) => `${Number(amount) * 1_000_000}`),
}));

import { RecordPaymentDialog } from "@/src/features/payout-disbursement/components/RecordPaymentDialog";
import { PayoutDisbursementStatus } from "@/src/features/payout-disbursement/types/payout-disbursement";
import { PayoutAllocationConflictError } from "@/src/features/payout-disbursement/utils/allocation-holds";

const allocations = [
  { id: "alloc-1", milestoneUID: "ms-1", label: "Milestone 1", amount: "25000" },
  { id: "alloc-2", milestoneUID: "ms-2", label: "Milestone 2", amount: "50000" },
];

// Both rows read "pending" on purpose: a manual override can pin the badge
// while a disbursement still holds the allocation (the #42 trap).
const invoices = [
  {
    milestoneLabel: "Milestone 1",
    milestoneUID: "ms-1",
    allocatedAmount: "25000",
    paymentStatus: "pending",
  },
  {
    milestoneLabel: "Milestone 2",
    milestoneUID: "ms-2",
    allocatedAmount: "50000",
    paymentStatus: "pending",
  },
];

function renderDialog(history: unknown[] = []) {
  return render(
    <RecordPaymentDialog
      isOpen
      onClose={vi.fn()}
      grantUID="grant-1"
      projectUID="project-1"
      communityUID="community-1"
      chainID={1}
      milestoneAllocations={allocations}
      milestoneInvoices={invoices as never}
      disbursementHistory={history as never}
      todayLocal="2026-12-18"
    />
  );
}

const checkboxFor = (label: string) =>
  screen
    .getByText(label)
    .closest("label")!
    .querySelector("input[type='checkbox']") as HTMLInputElement;

describe("RecordPaymentDialog allocation holds", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    capturedOnError = undefined;
  });

  it.each([
    [PayoutDisbursementStatus.DISBURSED, "Paid"],
    [PayoutDisbursementStatus.AWAITING_SIGNATURES, "Awaiting signatures"],
    [PayoutDisbursementStatus.PENDING, "Payout pending"],
  ])("disables an allocation held by a %s disbursement and labels it", (status, badge) => {
    renderDialog([{ status, paidAllocationIds: ["alloc-1"] }]);

    expect(checkboxFor("Milestone 1")).toBeDisabled();
    expect(screen.getByText(badge)).toBeInTheDocument();
    expect(checkboxFor("Milestone 2")).not.toBeDisabled();
  });

  it("keeps allocations of cancelled or failed disbursements selectable", () => {
    renderDialog([
      { status: PayoutDisbursementStatus.CANCELLED, paidAllocationIds: ["alloc-1"] },
      { status: PayoutDisbursementStatus.FAILED, paidAllocationIds: ["alloc-2"] },
    ]);

    expect(checkboxFor("Milestone 1")).not.toBeDisabled();
    expect(checkboxFor("Milestone 2")).not.toBeDisabled();
  });

  it("on a 409 conflict, deselects the held row and names it by its label", async () => {
    const user = userEvent.setup();
    renderDialog();

    await user.click(checkboxFor("Milestone 1"));
    await user.click(checkboxFor("Milestone 2"));
    expect(checkboxFor("Milestone 1")).toBeChecked();

    act(() => {
      capturedOnError?.(
        new PayoutAllocationConflictError("server message", [
          { allocationId: "alloc-1", status: PayoutDisbursementStatus.AWAITING_SIGNATURES },
        ])
      );
    });

    expect(mockToastError).toHaveBeenCalledWith(
      "Milestone 1 is awaiting Safe signatures. The list has been refreshed, so pick another allocation."
    );
    expect(checkboxFor("Milestone 1")).not.toBeChecked();
    expect(checkboxFor("Milestone 2")).toBeChecked();
  });

  it("shows other errors as before", () => {
    renderDialog();
    act(() => {
      capturedOnError?.(new Error("Failed to record payment: boom"));
    });
    expect(mockToastError).toHaveBeenCalledWith("Failed to record payment: boom");
  });
});
