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

export const shadowTargetSchema = z.object({
  address: z.string(),
  linkedAddresses: z.array(z.string()),
  name: z.string().nullable(),
  email: z.string().nullable(),
});

const shadowSessionSchema = z.object({
  token: z.string().min(1),
  expiresAt: z.string(),
  communityId: z.string(),
  target: shadowTargetSchema,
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

export const SHADOW_READ_ONLY_MESSAGE = "Nothing can be changed while viewing as another user";

/** Fired on `window` when the indexer refuses a write from this tab. */
export const SHADOW_WRITE_REFUSED_EVENT = "karma:shadow-write-refused";

/** Safe to call with any failed response. */
export function noteShadowWriteRefused(body: unknown): void {
  const isRefusal =
    typeof body === "object" &&
    body !== null &&
    "error" in body &&
    body.error === "ShadowSessionReadOnly";
  if (isRefusal) window.dispatchEvent(new Event(SHADOW_WRITE_REFUSED_EVENT));
}

/** Fired on `window` when the indexer says the stored session is over. */
export const SHADOW_SESSION_ENDED_EVENT = "karma:shadow-session-ended";

/**
 * Keeps the session, so the tab still never turns into the admin, but marks it
 * as over. Safe to call with any failed response.
 */
export function noteShadowSessionEnded(body: unknown): void {
  const isEnded =
    typeof body === "object" && body !== null && "error" in body
      ? body.error === "ShadowSessionEnded"
      : false;
  const session = isEnded ? readShadowSession() : null;
  if (!session) return;
  writeShadowSession({ ...session, expiresAt: new Date(0).toISOString() });
  window.dispatchEvent(new Event(SHADOW_SESSION_ENDED_EVENT));
}

export function clearShadowSession(): void {
  window.sessionStorage.removeItem(STORAGE_KEY);
}
