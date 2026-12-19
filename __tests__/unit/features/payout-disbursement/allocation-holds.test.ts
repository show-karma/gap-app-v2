/**
 * @file Allocation holds and the indexer's 409 allocation conflict (#42).
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockErrorManager = vi.fn();
vi.mock("@/components/Utilities/errorManager", () => ({
  errorManager: (...args: unknown[]) => mockErrorManager(...args),
}));

vi.mock("@/utilities/api/client", () => ({
  api: { get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

import {
  createDisbursements,
  recordPayment,
} from "@/src/features/payout-disbursement/services/payout-disbursement.service";
import {
  type CreateDisbursementsRequest,
  PayoutDisbursementStatus,
  type RecordPaymentRequest,
} from "@/src/features/payout-disbursement/types/payout-disbursement";
import {
  describeAllocationConflicts,
  getHeldAllocations,
  PayoutAllocationConflictError,
  toAllocationConflictError,
} from "@/src/features/payout-disbursement/utils/allocation-holds";
import { api } from "@/utilities/api/client";
import { HttpError } from "@/utilities/api/errors";

const mockPost = api.post as ReturnType<typeof vi.fn>;

const conflict409 = (conflictingAllocations: unknown) =>
  new HttpError(409, {
    endpoint: "/v2/payouts/record-payment",
    method: "POST",
    body: {
      error: "Allocation Conflict",
      message: "Some selected allocations for grant g are already paid: alloc-1 (already paid).",
      conflictingAllocations,
    },
  });

const recordRequest = {
  grantUID: "grant-1",
  projectUID: "project-1",
  communityUID: "community-1",
  chainID: 10,
  disbursedAmount: "1",
  tokenDecimals: 6,
  token: "USDC",
  tokenAddress: "0x0",
  paidAllocationIds: ["alloc-1"],
  paymentDate: "2026-12-18T00:00:00.000Z",
} as RecordPaymentRequest;

describe("getHeldAllocations", () => {
  it("holds allocations of DISBURSED, AWAITING_SIGNATURES and PENDING rows only", () => {
    const held = getHeldAllocations([
      { status: PayoutDisbursementStatus.DISBURSED, paidAllocationIds: ["a"] },
      { status: PayoutDisbursementStatus.AWAITING_SIGNATURES, paidAllocationIds: ["b"] },
      { status: PayoutDisbursementStatus.PENDING, paidAllocationIds: ["c"] },
      { status: PayoutDisbursementStatus.CANCELLED, paidAllocationIds: ["d"] },
      { status: PayoutDisbursementStatus.FAILED, paidAllocationIds: ["e"] },
    ]);

    expect(Object.fromEntries(held)).toEqual({
      a: PayoutDisbursementStatus.DISBURSED,
      b: PayoutDisbursementStatus.AWAITING_SIGNATURES,
      c: PayoutDisbursementStatus.PENDING,
    });
  });

  it("reports the most settled status whatever the order of the history", () => {
    const pending = { status: PayoutDisbursementStatus.PENDING, paidAllocationIds: ["a"] };
    const paid = { status: PayoutDisbursementStatus.DISBURSED, paidAllocationIds: ["a"] };

    expect(getHeldAllocations([pending, paid]).get("a")).toBe(PayoutDisbursementStatus.DISBURSED);
    expect(getHeldAllocations([paid, pending]).get("a")).toBe(PayoutDisbursementStatus.DISBURSED);
  });

  it("is empty without a history", () => {
    expect(getHeldAllocations(undefined).size).toBe(0);
  });
});

describe("toAllocationConflictError", () => {
  it("reads the conflicts from a 409 body", () => {
    const error = toAllocationConflictError(
      conflict409([{ allocationId: "alloc-1", status: "AWAITING_SIGNATURES" }])
    );

    expect(error).toBeInstanceOf(PayoutAllocationConflictError);
    expect(error?.conflicts).toEqual([
      { allocationId: "alloc-1", status: PayoutDisbursementStatus.AWAITING_SIGNATURES },
    ]);
    expect(error?.message).toContain("alloc-1");
  });

  it("drops malformed entries instead of trusting them", () => {
    const error = toAllocationConflictError(
      conflict409([{ allocationId: "x", status: "CANCELLED" }, { status: "PENDING" }, null])
    );
    expect(error?.conflicts).toEqual([]);
  });

  it("ignores other errors, including 409s without conflict details", () => {
    expect(toAllocationConflictError(new Error("boom"))).toBeNull();
    expect(
      toAllocationConflictError(new HttpError(500, { endpoint: "/x", method: "POST", body: {} }))
    ).toBeNull();
    expect(
      toAllocationConflictError(
        new HttpError(409, { endpoint: "/x", method: "POST", body: { message: "other" } })
      )
    ).toBeNull();
  });
});

describe("describeAllocationConflicts", () => {
  const error = new PayoutAllocationConflictError("server message", [
    { allocationId: "a", status: PayoutDisbursementStatus.DISBURSED },
    { allocationId: "b", status: PayoutDisbursementStatus.PENDING },
  ]);

  it("names each allocation by its label and says why", () => {
    const labels: Record<string, string> = { a: "Milestone 1", b: "Final payment" };
    expect(describeAllocationConflicts(error, (id) => labels[id])).toBe(
      "Milestone 1 is already paid; Final payment is in a pending payout. The list has been refreshed, so pick another allocation."
    );
  });

  it("falls back to the server message when a label is missing", () => {
    expect(describeAllocationConflicts(error, (id) => (id === "a" ? "M1" : undefined))).toBe(
      "server message"
    );
  });
});

describe("payout service on a 409 allocation conflict", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it.each(["DISBURSED", "AWAITING_SIGNATURES", "PENDING"])(
    "recordPayment throws the typed conflict for a %s hold and doesn't report it as a failure",
    async (status) => {
      mockPost.mockRejectedValue(conflict409([{ allocationId: "alloc-1", status }]));

      const error = await recordPayment(recordRequest).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(PayoutAllocationConflictError);
      expect((error as PayoutAllocationConflictError).conflicts).toEqual([
        { allocationId: "alloc-1", status },
      ]);
      expect(mockErrorManager).not.toHaveBeenCalled();
    }
  );

  it("createDisbursements throws the typed conflict too", async () => {
    mockPost.mockRejectedValue(conflict409([{ allocationId: "alloc-1", status: "PENDING" }]));

    await expect(
      createDisbursements({ grants: [] } as unknown as CreateDisbursementsRequest)
    ).rejects.toBeInstanceOf(PayoutAllocationConflictError);
    expect(mockErrorManager).not.toHaveBeenCalled();
  });

  it("still reports a real server error", async () => {
    mockPost.mockRejectedValue(
      new HttpError(500, { endpoint: "/v2/payouts/record-payment", method: "POST", body: {} })
    );

    await expect(recordPayment(recordRequest)).rejects.toThrow(/Failed to record payment/);
    expect(mockErrorManager).toHaveBeenCalledTimes(1);
  });
});
