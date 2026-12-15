"use client";

import React, { type FC, useMemo } from "react";
import type { IApplicationFilters } from "@/services/fundingPlatformService";
import type { MilestoneReviewer } from "@/services/milestone-reviewers.service";
import type { ProgramReviewer } from "@/services/program-reviewers.service";
import type { IApplicationListProps, IFundingApplication } from "@/types/funding-platform";
import type { KycStatusResponse } from "@/types/kyc";
import { ApplicationTable } from "./ApplicationTable";

const EMPTY_KYC_MAP = new Map<string, KycStatusResponse | null>();

interface IApplicationListComponentProps extends IApplicationListProps {
  communityUID?: string;
  communityId?: string;
  applications: IFundingApplication[];
  isLoading?: boolean;
  sortBy?: IApplicationFilters["sortBy"];
  sortOrder?: IApplicationFilters["sortOrder"];
  onSortChange?: (sortBy: string) => void;
  showAIScoreColumn?: boolean;
  showInternalAIScoreColumn?: boolean;
  programReviewers?: ProgramReviewer[];
  milestoneReviewers?: MilestoneReviewer[];
  addProgramReviewer: (data: { name: string; email: string; telegram?: string }) => Promise<{
    name: string;
    email: string;
    publicAddress?: string;
  }>;
  isAddingProgramReviewer?: boolean;
  addMilestoneReviewer: (data: {
    name: string;
    email: string;
    telegram?: string;
  }) => Promise<{ name: string; email: string; publicAddress?: string }>;
  isAddingMilestoneReviewer?: boolean;
  isLoadingProgramReviewers?: boolean;
  isProgramReviewersError?: boolean;
  isLoadingMilestoneReviewers?: boolean;
  isMilestoneReviewersError?: boolean;
  onReviewerAssignmentChange?: () => void;
  isKycEnabled?: boolean;
  kycStatuses?: Map<string, KycStatusResponse | null>;
  isLoadingKycStatuses?: boolean;
}

const ApplicationListComponent: FC<IApplicationListComponentProps> = ({
  programId,
  communityUID,
  communityId,
  applications,
  isLoading = false,
  onApplicationSelect,
  onApplicationHover,
  sortBy,
  sortOrder,
  onSortChange,
  showAIScoreColumn = false,
  showInternalAIScoreColumn = false,
  programReviewers = [],
  milestoneReviewers = [],
  addProgramReviewer,
  isAddingProgramReviewer = false,
  addMilestoneReviewer,
  isAddingMilestoneReviewer = false,
  isLoadingProgramReviewers = false,
  isProgramReviewersError = false,
  isLoadingMilestoneReviewers = false,
  isMilestoneReviewersError = false,
  onReviewerAssignmentChange,
  isKycEnabled = false,
  kycStatuses = EMPTY_KYC_MAP,
  isLoadingKycStatuses = false,
}) => {
  // Show all applications (no internal pagination for infinite scroll)
  const paginatedApplications = useMemo(() => applications, [applications]);

  // Determine if reviewer columns should be shown
  const showAppReviewersColumn = useMemo(() => !!programId, [programId]);
  const showMilestoneReviewersColumn = useMemo(() => !!programId, [programId]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="text-gray-500">Loading applications...</div>
      </div>
    );
  }

  return (
    <div className="flex flex-col w-full bg-white dark:bg-zinc-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
      {/* Table Container with horizontal scroll on mobile */}
      <div className="overflow-x-auto">
        {paginatedApplications.length === 0 ? (
          <div className="text-center py-12">
            <div className="text-gray-500 dark:text-gray-400">
              {applications.length === 0
                ? "No applications found."
                : "No applications match your filters."}
            </div>
          </div>
        ) : (
          <ApplicationTable
            programId={programId}
            communityUID={communityUID}
            communityId={communityId}
            applications={paginatedApplications}
            sortBy={sortBy}
            sortOrder={sortOrder}
            onSortChange={onSortChange}
            showAIScoreColumn={showAIScoreColumn}
            showInternalAIScoreColumn={showInternalAIScoreColumn}
            showAppReviewersColumn={showAppReviewersColumn}
            showMilestoneReviewersColumn={showMilestoneReviewersColumn}
            programReviewers={programReviewers}
            milestoneReviewers={milestoneReviewers}
            onAddProgramReviewer={addProgramReviewer}
            isAddingProgramReviewer={isAddingProgramReviewer}
            onAddMilestoneReviewer={addMilestoneReviewer}
            isAddingMilestoneReviewer={isAddingMilestoneReviewer}
            isLoadingProgramReviewers={isLoadingProgramReviewers}
            isProgramReviewersError={isProgramReviewersError}
            isLoadingMilestoneReviewers={isLoadingMilestoneReviewers}
            isMilestoneReviewersError={isMilestoneReviewersError}
            onApplicationSelect={onApplicationSelect}
            onApplicationHover={onApplicationHover}
            onReviewerAssignmentChange={onReviewerAssignmentChange}
            isKycEnabled={isKycEnabled}
            kycStatuses={kycStatuses}
            isLoadingKycStatuses={isLoadingKycStatuses}
          />
        )}
      </div>

      {/* Pagination removed - handled by infinite scroll in parent component */}
    </div>
  );
};

export const ApplicationList = React.memo(ApplicationListComponent);
ApplicationList.displayName = "ApplicationList";
