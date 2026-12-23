"use client";

import {
  CheckCircleIcon,
  ClockIcon,
  ExclamationTriangleIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";
import { type FC, type ReactNode, useEffect } from "react";
import { KycStatusBadgeWithActions } from "@/components/KycStatusBadgeWithActions";
import { useUserProfiles } from "@/store/userProfiles";
import type { IFundingApplication, ProgramWithFormSchema } from "@/types/funding-platform";
import type { KycStatusResponse } from "@/types/kyc";
import { formatApplicationStatus } from "@/utilities/application-status";
import { formatDate } from "@/utilities/formatDate";
import { cn } from "@/utilities/tailwind";
import { getProjectTitle } from "../helper/getProjectTitle";

const statusColors: Record<string, string> = {
  draft: "bg-muted text-muted-foreground border-border",
  pending:
    "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800",
  under_review:
    "bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-900/30 dark:text-purple-300 dark:border-purple-800",
  revision_requested:
    "bg-yellow-100 text-yellow-800 border-yellow-200 dark:bg-yellow-900/30 dark:text-yellow-300 dark:border-yellow-800",
  approved:
    "bg-green-100 text-green-800 border-green-200 dark:bg-green-900/30 dark:text-green-300 dark:border-green-800",
  rejected:
    "bg-red-100 text-red-800 border-red-200 dark:bg-red-900/30 dark:text-red-300 dark:border-red-800",
  resubmitted:
    "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800",
};

const statusIcons: Record<string, typeof ClockIcon> = {
  draft: ClockIcon,
  pending: ClockIcon,
  under_review: ClockIcon,
  revision_requested: ExclamationTriangleIcon,
  approved: CheckCircleIcon,
  rejected: XMarkIcon,
  resubmitted: ClockIcon,
};

/**
 * The email of the account that submitted the application. The form's email
 * can belong to someone else, so it is only used when that account has none.
 * Nothing is returned until the account has been looked up.
 */
function useSubmitterEmail({
  ownerAddress,
  applicantEmail,
}: Pick<IFundingApplication, "ownerAddress" | "applicantEmail">): string | undefined {
  const owner = ownerAddress?.toLowerCase();
  const account = useUserProfiles((state) => (owner ? state.profiles[owner] : undefined));
  const populateProfiles = useUserProfiles((state) => state.populateProfiles);

  useEffect(() => {
    if (owner) populateProfiles([owner]);
  }, [owner, populateProfiles]);

  if (!owner) return applicantEmail || undefined;
  if (!account?.isTried) return undefined;
  return account.email || applicantEmail || undefined;
}

export interface ApplicationHeaderProps {
  application: IFundingApplication;
  program?: ProgramWithFormSchema;
  /** Status action buttons (Approve, Reject, etc.) */
  statusActions?: ReactNode;
  /** More actions dropdown */
  moreActions?: ReactNode;
  /** When true, removes bottom border and rounding to connect with tabs below */
  connectedToTabs?: boolean;
  /** KYC verification status for the application's project */
  kycStatus?: KycStatusResponse | null;
  /** Whether KYC is enabled for the community */
  isKycEnabled?: boolean;
  coApplicants?: ReactNode;
}

export const ApplicationHeader: FC<ApplicationHeaderProps> = ({
  application,
  program: _program,
  statusActions,
  moreActions,
  connectedToTabs = false,
  kycStatus,
  isKycEnabled = false,
  coApplicants,
}) => {
  const StatusIcon = statusIcons[application.status] || ClockIcon;
  const projectTitle = getProjectTitle(application);
  const submittedBy = useSubmitterEmail(application);

  return (
    <div
      className={cn(
        "bg-white dark:bg-zinc-800 border border-gray-200 dark:border-gray-700",
        connectedToTabs ? "rounded-t-lg border-b-0" : "rounded-lg"
      )}
    >
      <div className="p-6">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="flex flex-col gap-1 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white break-words min-w-0">
                {projectTitle}
              </h1>
              <output
                className={cn(
                  "flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-medium whitespace-nowrap",
                  statusColors[application.status] || "bg-gray-100 text-gray-800 border-gray-200"
                )}
                aria-label={`Application status: ${formatApplicationStatus(application.status)}`}
              >
                <StatusIcon className="w-4 h-4" aria-hidden="true" />
                <span>{formatApplicationStatus(application.status)}</span>
              </output>
            </div>
            <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 font-mono break-all">
              {application.referenceNumber}
            </p>
          </div>

          {(statusActions || moreActions) && (
            <div className="flex flex-wrap items-center gap-2 sm:justify-end flex-shrink-0">
              {statusActions}
              {moreActions && <div className="flex-shrink-0">{moreActions}</div>}
            </div>
          )}
        </div>

        {/* Metadata row */}
        <dl className="mt-5 flex flex-wrap gap-x-10 gap-y-4 text-sm">
          {submittedBy && (
            <div className="min-w-0">
              <dt className="text-xs text-gray-500 dark:text-gray-400">Submitted by</dt>
              <dd className="mt-1 break-all text-gray-900 dark:text-gray-200">{submittedBy}</dd>
            </div>
          )}
          <div>
            <dt className="text-xs text-gray-500 dark:text-gray-400">Submitted</dt>
            <dd className="mt-1 text-gray-900 dark:text-gray-200">
              {formatDate(application.createdAt)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-gray-500 dark:text-gray-400">Last updated</dt>
            <dd className="mt-1 text-gray-900 dark:text-gray-200">
              {formatDate(application.updatedAt)}
            </dd>
          </div>
          {isKycEnabled && (
            <div>
              <dt className="text-xs text-gray-500 dark:text-gray-400">KYC/KYB</dt>
              <dd className="mt-1">
                <KycStatusBadgeWithActions
                  status={kycStatus ?? null}
                  applicationReference={application.referenceNumber}
                  showValidityInLabel={false}
                />
              </dd>
            </div>
          )}
          {coApplicants}
        </dl>
      </div>
    </div>
  );
};

export default ApplicationHeader;
