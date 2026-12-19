import { HttpError } from "@/utilities/api/errors";
import { type PayoutDisbursement, PayoutDisbursementStatus } from "../types/payout-disbursement";

/**
 * Disbursement statuses that hold an allocation. The indexer rejects any new
 * payment (recorded or via Safe) for an allocation held by one of these, so
 * the UI must not offer it either. Ordered by precedence: when two rows hold
 * the same allocation, the most settled one wins.
 */
export const ALLOCATION_HOLDING_STATUSES = [
  PayoutDisbursementStatus.DISBURSED,
  PayoutDisbursementStatus.AWAITING_SIGNATURES,
  PayoutDisbursementStatus.PENDING,
] as const;

export type AllocationHoldingStatus = (typeof ALLOCATION_HOLDING_STATUSES)[number];

export const ALLOCATION_HOLD_LABEL: Record<AllocationHoldingStatus, string> = {
  [PayoutDisbursementStatus.DISBURSED]: "Paid",
  [PayoutDisbursementStatus.AWAITING_SIGNATURES]: "Awaiting signatures",
  [PayoutDisbursementStatus.PENDING]: "Payout pending",
};

const HOLD_PHRASE: Record<AllocationHoldingStatus, string> = {
  [PayoutDisbursementStatus.DISBURSED]: "is already paid",
  [PayoutDisbursementStatus.AWAITING_SIGNATURES]: "is awaiting Safe signatures",
  [PayoutDisbursementStatus.PENDING]: "is in a pending payout",
};

function isHoldingStatus(value: unknown): value is AllocationHoldingStatus {
  return (ALLOCATION_HOLDING_STATUSES as readonly unknown[]).includes(value);
}

/**
 * Which allocations the grant's disbursement history already holds, mirroring
 * the indexer's duplicate-allocation guard. A payment status on the milestone
 * row is not enough: a manual override can pin it to "pending" or "unpaid"
 * while a real disbursement still holds the allocation, and vice versa.
 */
export function getHeldAllocations(
  history: Pick<PayoutDisbursement, "status" | "paidAllocationIds">[] | null | undefined
): Map<string, AllocationHoldingStatus> {
  const held = new Map<string, AllocationHoldingStatus>();
  for (const status of ALLOCATION_HOLDING_STATUSES) {
    for (const disbursement of history ?? []) {
      if (disbursement.status !== status) continue;
      for (const id of disbursement.paidAllocationIds ?? []) {
        if (!held.has(id)) held.set(id, status);
      }
    }
  }
  return held;
}

export interface AllocationConflict {
  allocationId: string;
  status: AllocationHoldingStatus;
}

/**
 * The indexer answered 409 because another disbursement already holds some of
 * the selected allocations. A normal outcome when the list on screen is stale
 * (another admin, another tab, a retried click), not a defect.
 */
export class PayoutAllocationConflictError extends Error {
  readonly conflicts: AllocationConflict[];
  readonly expected = true;

  constructor(message: string, conflicts: AllocationConflict[]) {
    super(message);
    this.name = "PayoutAllocationConflictError";
    this.conflicts = conflicts;
  }
}

/** Reads the indexer's 409 allocation-conflict body, or null for anything else. */
export function toAllocationConflictError(error: unknown): PayoutAllocationConflictError | null {
  if (!(error instanceof HttpError) || error.status !== 409) return null;
  const body = error.body as
    | { message?: unknown; conflictingAllocations?: unknown }
    | null
    | undefined;
  if (!body || !Array.isArray(body.conflictingAllocations)) return null;

  const conflicts: AllocationConflict[] = [];
  for (const entry of body.conflictingAllocations as unknown[]) {
    const candidate = entry as { allocationId?: unknown; status?: unknown } | null;
    if (typeof candidate?.allocationId === "string" && isHoldingStatus(candidate.status)) {
      conflicts.push({ allocationId: candidate.allocationId, status: candidate.status });
    }
  }
  const message =
    typeof body.message === "string" && body.message
      ? body.message
      : "Some selected allocations are already paid or have a payment in progress.";
  return new PayoutAllocationConflictError(message, conflicts);
}

/**
 * One sentence an admin can act on, using the labels on screen instead of
 * allocation ids. Falls back to the server's message when no label matches.
 */
export function describeAllocationConflicts(
  error: PayoutAllocationConflictError,
  labelForAllocation: (allocationId: string) => string | undefined
): string {
  const parts = error.conflicts
    .map((conflict) => {
      const label = labelForAllocation(conflict.allocationId);
      return label ? `${label} ${HOLD_PHRASE[conflict.status]}` : null;
    })
    .filter((part): part is string => part !== null);
  if (parts.length === 0 || parts.length !== error.conflicts.length) {
    return error.message;
  }
  return `${parts.join("; ")}. The list has been refreshed, so pick another allocation.`;
}
