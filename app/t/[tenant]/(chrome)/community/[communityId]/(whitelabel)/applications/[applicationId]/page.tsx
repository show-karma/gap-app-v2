import { cache } from "react";
import { PermissionProvider } from "@/src/core/rbac/context/permission-context";
import type { Application, FundingProgram } from "@/types/whitelabel-entities";
import { api } from "@/utilities/api/client";
import { ApplicationPageClient } from "./ApplicationPageClient";
import { ApplicationUnavailable } from "./ApplicationUnavailable";

// Deduplicated across generateMetadata and page render (React.cache — 1 network call total)
const fetchAppWithProgram = cache(async (applicationId: string) => {
  // TODO(#1775): add zod schema
  let app: Application | null;
  try {
    app = await api.get<Application>(`/v2/funding-applications/${applicationId}`);
  } catch {
    // SUPPRESSED: SSR degrade-to-null is intentional — a missing/private/
    // failed application fetch renders the "Not Available" fallback below
    // instead of crashing the server (matches legacy fetchData behavior).
    app = null;
  }
  if (!app) return null;

  // TODO(#1775): add zod schema
  let program: FundingProgram | null;
  try {
    program = await api.get<FundingProgram>(`/v2/funding-program-configs/${app.programId}`);
  } catch {
    // SUPPRESSED: best-effort program-config fetch; the page still renders
    // with the application data alone when this fails.
    program = null;
  }
  return { application: app, program };
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ communityId: string; applicationId: string }>;
}) {
  const { applicationId } = await params;
  const data = await fetchAppWithProgram(applicationId);
  const refNumber = data?.application?.referenceNumber ?? applicationId;
  const programName = data?.program?.name ?? data?.program?.metadata?.title ?? "Program";
  return {
    title: data ? `Application ${refNumber} — ${programName}` : "Application Not Available",
    robots: { index: false },
  };
}

export default async function ApplicationDetailPage({
  params,
}: {
  params: Promise<{ communityId: string; applicationId: string }>;
}) {
  const { communityId, applicationId } = await params;
  const data = await fetchAppWithProgram(applicationId);

  return (
    <PermissionProvider
      resourceContext={{
        programId: data?.program?.programId,
        applicationId,
      }}
    >
      <ApplicationPageClient
        communityId={communityId}
        applicationId={applicationId}
        application={data?.application ?? null}
        unavailable={<ApplicationUnavailable communityId={communityId} />}
        program={data?.program ?? null}
      />
    </PermissionProvider>
  );
}
