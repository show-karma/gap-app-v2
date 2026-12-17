import { z } from "zod";
import { api } from "@/utilities/api/client";
import { INDEXER } from "@/utilities/indexer";

/**
 * Karma Apps: apps a community's admins build and install into its pages.
 *
 * These calls use the signed-in user's session. The token an app runs with
 * comes back from `openAppSession` and is only ever used by the app bridge,
 * never by this client.
 */

const InstalledAppSchema = z.object({
  installId: z.string(),
  appId: z.string(),
  slug: z.string(),
  name: z.string(),
  slot: z.string(),
});
export type InstalledApp = z.infer<typeof InstalledAppSchema>;

const InstalledAppsResponseSchema = z.object({ installs: z.array(InstalledAppSchema) });

const SHA256_BASE64 = /^[A-Za-z0-9+/]{43}=$/;

const AppSessionSchema = z.object({
  token: z.string().startsWith("kapp_"),
  expiresAt: z.string(),
  scopes: z.array(z.string()),
  app: z.object({ id: z.string(), slug: z.string(), name: z.string() }),
  bundle: z.object({
    versionId: z.string(),
    script: z.string(),
    scriptSha256: z.string().regex(SHA256_BASE64),
    style: z.string().nullable(),
    styleSha256: z.string().regex(SHA256_BASE64).nullable(),
  }),
  context: z.object({
    communityId: z.string(),
    appId: z.string(),
    versionId: z.string(),
    viewer: z.object({ address: z.string() }),
  }),
});
export type AppSession = z.infer<typeof AppSessionSchema>;

/** Enabled apps of the community that the signed-in user may open. */
export async function listInstalledApps(communityIdOrSlug: string): Promise<InstalledApp[]> {
  const response = await api.get(INDEXER.KARMA_APPS.INSTALLS(communityIdOrSlug), {
    schema: InstalledAppsResponseSchema,
  });
  return response.installs;
}

/** A short-lived token for one app, narrowed to the scopes its version declares. */
export async function openAppSession(installId: string): Promise<AppSession> {
  return api.post(INDEXER.KARMA_APPS.OPEN_SESSION(installId), undefined, {
    schema: AppSessionSchema,
  });
}
