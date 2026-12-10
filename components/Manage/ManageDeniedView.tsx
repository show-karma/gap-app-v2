"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Spinner } from "@/components/Utilities/Spinner";
import { useAuth } from "@/hooks/useAuth";
import { AccessDenied } from "@/src/components/ui/AccessDenied";
import { manageLayoutDenial } from "@/src/components/ui/access-denied-presets";
import { usePermissionContext } from "@/src/core/rbac/context/permission-context";
import { useGranteeApplicationAccess } from "@/src/core/rbac/hooks/use-grantee-application-access";
import { useGranteeMilestoneRedirect } from "@/src/core/rbac/hooks/use-grantee-milestone-redirect";
import { Role } from "@/src/core/rbac/types/role";
import { getApplicationDetailUrl } from "@/utilities/fundingPlatformUrls";
import { PAGES } from "@/utilities/pages";
import { useWhitelabel } from "@/utilities/whitelabel-context";

interface ManageDeniedViewProps {
  communityId: string;
  communityName?: string;
}

/**
 * Shown when a user lacks manage access to a community. A signed-in applicant is
 * redirected to the page of theirs that matches the manage link; everyone else
 * gets the "needs a role" denial. Signed-out visitors keep the sign-in prompt,
 * since they may be a reviewer who has not signed in yet.
 */
export function ManageDeniedView({ communityId, communityName }: ManageDeniedViewProps) {
  const {
    programId: combinedProgramId,
    applicationId,
    projectId,
  } = useParams() as { programId?: string; applicationId?: string; projectId?: string };
  const programId = combinedProgramId?.split("_")[0];
  const { replace } = useRouter();
  const { authenticated } = useAuth();
  const { isWhitelabel } = useWhitelabel();
  const [{ origin, tab }] = useState(() =>
    typeof window === "undefined"
      ? { origin: undefined, tab: undefined }
      : {
          origin: window.location.origin,
          tab: new URLSearchParams(window.location.search).get("tab") ?? undefined,
        }
  );
  const whitelabelOrigin = isWhitelabel ? origin : undefined;

  // A failed permission lookup also lands here (roles default to guest), so it is
  // undetermined rather than denied. Reviewers are excluded because the application
  // page sends them back to /manage.
  const { isGuestDueToError, isReviewer, hasRoleOrHigher } = usePermissionContext();
  const canRedirect =
    authenticated && !isGuestDueToError && !isReviewer && !hasRoleOrHigher(Role.MILESTONE_REVIEWER);

  const milestone = useGranteeMilestoneRedirect({
    enabled: canRedirect,
    communityId,
    programId,
    projectUid: projectId,
    whitelabelOrigin,
  });
  const grantee = useGranteeApplicationAccess({
    enabled: canRedirect && !applicationId,
    communityId,
    programId,
    whitelabelOrigin,
  });

  const isResolving = !applicationId && (milestone.isResolving || grantee.isResolving);

  let redirectUrl: string | null = null;
  if (canRedirect && !isResolving) {
    if (applicationId) {
      redirectUrl = getApplicationDetailUrl(communityId, applicationId, whitelabelOrigin, { tab });
    } else if (milestone.redirectUrl) {
      redirectUrl = milestone.redirectUrl;
    } else if (grantee.isGrantee && !grantee.isError) {
      redirectUrl = grantee.redirect.url;
    }
  }

  useEffect(() => {
    if (redirectUrl) replace(redirectUrl);
  }, [redirectUrl, replace]);

  if (isResolving || redirectUrl) {
    return (
      <div className="flex w-full items-center justify-center min-h-[400px]">
        <Spinner />
      </div>
    );
  }

  return (
    <AccessDenied
      {...manageLayoutDenial(communityName)}
      communitySlug={communityId}
      communityName={communityName}
      cta={{ label: "Go to Community", href: PAGES.COMMUNITY.ALL_GRANTS(communityId) }}
    />
  );
}
