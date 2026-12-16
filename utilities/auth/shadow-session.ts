import { z } from "zod";

/**
 * A shadow session: this one tab shows a community as one of its users sees it.
 *
 * It lives in `sessionStorage` because that is the only storage scoped to a
 * tab; the admin's own tabs keep their own session. While a session is stored
 * the tab never falls back to the admin's identity, not even after it expires —
 * the only way out is `clearShadowSession`.
 */
const STORAGE_KEY = "karma:shadow-session";

const shadowSessionSchema = z.object({
  token: z.string().min(1),
  expiresAt: z.string(),
  communityId: z.string(),
  target: z.object({
    address: z.string(),
    linkedAddresses: z.array(z.string()),
    name: z.string().nullable(),
    email: z.string().nullable(),
  }),
});

export type ShadowSession = z.infer<typeof shadowSessionSchema>;

export function readShadowSession(): ShadowSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = shadowSessionSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    // SUPPRESSED: storage can be blocked by policy, and then no session was
    // ever stored either, because `writeShadowSession` throws.
    return null;
  }
}

/** Throws when the tab cannot store the session, so it is never half started. */
export function writeShadowSession(session: ShadowSession): void {
  window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
}

export function clearShadowSession(): void {
  window.sessionStorage.removeItem(STORAGE_KEY);
}
