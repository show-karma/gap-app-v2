import {
  ATTESTATION_TEXT_MAX_LENGTH,
  attestationsPerTransaction,
  attestationTextBudget,
  isAttestationTooLong,
} from "@/utilities/attestationLimits";

describe("isAttestationTooLong", () => {
  it("adds up every text sent in the transaction, nested ones included", () => {
    const text = "a".repeat(ATTESTATION_TEXT_MAX_LENGTH - 10);
    const deliverables = [{ name: "12345", proof: "12345", description: undefined }];

    expect(isAttestationTooLong(text, deliverables)).toBe(false);
    expect(isAttestationTooLong(`${text}a`, deliverables)).toBe(true);
  });
});

describe("attestationsPerTransaction", () => {
  it("counts the grants that share a chain", () => {
    expect(attestationsPerTransaction([10, 42161, 10])).toBe(2);
    expect(attestationsPerTransaction([])).toBe(1);
  });
});

describe("attestationTextBudget", () => {
  it("shrinks as more attestations share the transaction", () => {
    expect(attestationTextBudget(1)).toBe(ATTESTATION_TEXT_MAX_LENGTH);
    expect(attestationTextBudget(4)).toBeLessThan(attestationTextBudget(2));
    expect(attestationTextBudget(1000)).toBe(0);
  });
});
