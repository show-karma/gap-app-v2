// Sponsored attestations fail above the bundler's gas cap, and gas grows linearly
// with text length: 11.9k characters is the longest seen to pass, 14k fails.
export const ATTESTATION_TEXT_MAX_LENGTH = 12000;
export const ATTESTATION_TEXT_COUNTER_THRESHOLD = 10000;

export const MILESTONE_DESCRIPTION_MAX_LENGTH = 5000;
export const MILESTONE_DESCRIPTION_COUNTER_THRESHOLD = 4000;

const formatLimit = (limit: number) => limit.toLocaleString("en-US");

export const ATTESTATION_TOO_LONG_MESSAGE = `This text is too long. Please keep it to ${formatLimit(ATTESTATION_TEXT_MAX_LENGTH)} characters or fewer.`;
export const ATTESTATION_COMBINED_TOO_LONG_MESSAGE = `These fields are too long combined. Please keep them to ${formatLimit(ATTESTATION_TEXT_MAX_LENGTH)} characters or fewer in total.`;
export const deliverablesTooLongMessage = (limit = ATTESTATION_TEXT_MAX_LENGTH) =>
  `This is too long. Please keep the text and deliverables to ${formatLimit(limit)} characters or fewer in total.`;
export const MILESTONE_DESCRIPTION_TOO_LONG_MESSAGE = `This description is too long. Please keep it to ${formatLimit(MILESTONE_DESCRIPTION_MAX_LENGTH)} characters or fewer.`;

/** Total characters of every string nested in the given value. */
export function attestationTextLength(value: unknown): number {
  if (typeof value === "string") return value.length;
  if (!value || typeof value !== "object" || value instanceof Date) return 0;
  return Object.values(value).reduce<number>((sum, item) => sum + attestationTextLength(item), 0);
}

// Each extra attestation in a transaction costs about as much gas as 350 characters.
const EXTRA_ATTESTATION_COST = 350;

/** Characters available to a transaction that makes this many attestations. */
export function attestationTextBudget(attestations: number): number {
  return Math.max(0, ATTESTATION_TEXT_MAX_LENGTH - EXTRA_ATTESTATION_COST * (attestations - 1));
}

export function isAttestationTooLong(...texts: unknown[]): boolean {
  return attestationTextLength(texts) > ATTESTATION_TEXT_MAX_LENGTH;
}

/** The same attestation sent to several grants on one chain goes in one transaction. */
export function attestationsPerTransaction(chainIds: number[]): number {
  return Math.max(1, ...chainIds.map((id) => chainIds.filter((other) => other === id).length));
}
