"use client";

import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import ApplicationDetailView from "@/components/FundingPlatform/ApplicationView/ApplicationDetailView";
import { Spinner } from "@/components/Utilities/Spinner";
import { FundingPlatformGuard } from "@/src/core/rbac";
import { PermissionProvider } from "@/src/core/rbac/context/permission-context";
import { getApplicationDetailUrl } from "@/utilities/fundingPlatformUrls";
import { useWhitelabel } from "@/utilities/whitelabel-context";

function ApplicationDetailPageContent() {
  const {
    communityId,
    programId: combinedProgramId,
    applicationId,
  } = useParams() as {
    communityId: string;
    programId: string;
    applicationId: string;
  };
  const searchParams = useSearchParams();
  const tab = searchParams.get("tab") ?? undefined;

  const { isWhitelabel } = useWhitelabel();
  const [clientOrigin] = useState(() =>
    typeof window !== "undefined" ? window.location.origin : undefined
  );
  const whitelabelOrigin = isWhitelabel ? clientOrigin : undefined;

  // Extract normalized programId (remove chainId suffix if present)
  const programId = combinedProgramId.includes("_")
    ? combinedProgramId.split("_")[0]
    : combinedProgramId;

  // An applicant (or logged-out visitor) handed this reviewer URL is
  // sent to the canonical public application page for the same reference. The
  // applicationId param IS the (globally unique) reference number, so the
  // redirect targets the same entity regardless of whether it is the viewer's own.
  const applicantRedirect = getApplicationDetailUrl(communityId, applicationId, whitelabelOrigin, {
    tab,
  });

  return (
    // A program reviewer or admin keeps this page on their own application: the
    // guard reads program-level roles while the view below keeps the layout's
    // application-level ones, where the backend gives them only the applicant role.
    <PermissionProvider resourceContext={{ communityId, programId: combinedProgramId }}>
      <FundingPlatformGuard onDeniedRedirectTo={applicantRedirect}>
        <PermissionProvider
          resourceContext={{ communityId, programId: combinedProgramId, applicationId }}
        >
          <ApplicationDetailView
            applicationId={applicationId}
            programId={programId}
            combinedProgramId={combinedProgramId}
            communityId={communityId}
            variant="page"
          />
        </PermissionProvider>
      </FundingPlatformGuard>
    </PermissionProvider>
  );
}

export default function ApplicationDetailPage() {
  // useSearchParams must sit under a Suspense boundary so it doesn't force the
  // whole route into client-side rendering (react-doctor: nextjs-no-use-search-params-without-suspense).
  return (
    <Suspense
      fallback={
        <div className="flex w-full items-center justify-center min-h-[400px]">
          <Spinner />
        </div>
      }
    >
      <ApplicationDetailPageContent />
    </Suspense>
  );
}
