// Sponsored attestations fail above the bundler's gas cap, and gas grows linearly
// with text length: 11.9k characters is the longest seen to pass, 14k fails.
export const ATTESTATION_TEXT_MAX_LENGTH = 12000;
export const ATTESTATION_TEXT_COUNTER_THRESHOLD = 10000;
