"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import type { ApplicationStatus } from "@/components/FundingPlatform/ApplicationView/HeaderActions";
import {
  ACTIVITY_TIMELINE_ANCHOR_ID,
  APPLICATION_DETAILS_ANCHOR_ID,
  type ScrollAnchorId,
} from "@/components/FundingPlatform/ApplicationView/usePendingScroll";
import { isAllowedStatusTransition } from "@/components/FundingPlatform/statusTransitions";
import { useApplicationIntegrations } from "@/hooks/useApplicationIntegrations";
import { useAuth } from "@/hooks/useAuth";
import { useBackNavigation } from "@/hooks/useBackNavigation";
import {
  useApplication,
  useApplicationComments,
  useApplicationStatus,
  useApplicationVersions,
  useDeleteApplication,
  useProgramConfig,
} from "@/hooks/useFundingPlatform";
import { useKycConfig, useKycStatus } from "@/hooks/useKycStatus";
import { hasEnabledIntegration } from "@/services/fundingApplicationIntegrations.service";
import {
  Permission,
  useIsFundingPlatformAdmin,
  useIsFundingPlatformReviewer,
} from "@/src/core/rbac";
import { usePermissionContext } from "@/src/core/rbac/context/permission-context";
import { Role } from "@/src/core/rbac/types";
import { useCanAccessApplicationNotes } from "@/src/features/application-notes/hooks/use-application-note";
import { useMilestonesAdminRefetch } from "@/src/features/applications/hooks/use-milestones-admin-refetch";
import { useProgramPrompts } from "@/src/features/prompt-management";
import { useApplicationVersionsStore } from "@/store/applicationVersions";
import type { IFundingApplication } from "@/types/funding-platform";
import {
  isStatusConflictError,
  STATUS_CONFLICT_MESSAGE,
  STATUS_CONFLICT_TOAST_ID,
} from "@/utilities/application-status";
import { PAGES } from "@/utilities/pages";
import { getAIColumnVisibility } from "../helper/getAIColumnVisibility";

// Whitelist used when seeding activeTabId from the `?tab=` query
// param. Keeps unknown values from drifting the polling-gate state
// away from the actually-rendered tab.
const KNOWN_TAB_IDS = [
  "application",
  "milestones",
  "ai-analysis",
  "integrations",
  "comments",
  "reviewer-discussion",
  "notes",
] as const;
type KnownTabId = (typeof KNOWN_TAB_IDS)[number];

function syncTabParam(tabId: KnownTabId) {
  if (typeof window === "undefined") return;
  const params = new URLSearchParams(window.location.search);
  if (tabId === "application") {
    params.delete("tab");
  } else {
    params.set("tab", tabId);
  }
  const query = params.toString();
  window.history.replaceState(
    window.history.state,
    "",
    query ? `${window.location.pathname}?${query}` : window.location.pathname
  );
}

export function isKnownTabId(value: string | null): value is KnownTabId {
  return value !== null && (KNOWN_TAB_IDS as readonly string[]).includes(value);
}

interface UseApplicationDetailViewParams {
  applicationId: string;
  programId: string;
  combinedProgramId: string;
  communityId: string;
}

// Mirrors the backend rule: applicants cannot edit approved applications,
// community admins can.
const isEditableStatus = (app: IFundingApplication) =>
  !["approved"].includes(app.status.toLowerCase());

/**
 * Container hook for `ApplicationDetailView`. Owns all data fetching, status /
 * comment / edit / delete handlers, and derived permission flags so the view
 * component stays purely presentational.
 */
export function useApplicationDetailView({
  applicationId,
  programId,
  combinedProgramId,
  communityId,
}: UseApplicationDetailViewParams) {
  const router = useRouter();

  const isAdmin = useIsFundingPlatformAdmin();
  const isReviewer = useIsFundingPlatformReviewer();
  // Both hooks are `!isLoading && …`, so these are FALSE while permissions
  // resolve — the internal tabs fail closed and never flash for an applicant.
  const canViewReviewerDiscussion = isAdmin || isReviewer;
  const { isLoading: isLoadingPermissions, can, roles } = usePermissionContext();
  // The backend leaves a reviewer without admin access only the applicant role
  // on an application they applied to, so the page shows them what an
  // applicant sees. Admins keep their higher role and the full view.
  const isOwnApplication = roles.primaryRole === Role.APPLICANT;

  const searchParams = useSearchParams();
  const shouldOpenEdit = searchParams.get("edit") === "true";
  // ?tab=comments from TG notification deep-link
  const tabParam = searchParams.get("tab");

  const { address: currentUserAddress } = useAuth();

  // Details/Changes toggle owned by the Application tab
  const [applicationViewMode, setApplicationViewMode] = useState<"details" | "changes">("details");

  // Active-tab id — used to gate the milestones admin refetch hook (don't poll
  // when admin is looking at AI Analysis or Comments). Seeded from `?tab=` so
  // deep-links land on the right active id without waiting for an onChange
  // event, validated against KNOWN_TAB_IDS.
  const [activeTabId, setActiveTabIdState] = useState<KnownTabId>(() =>
    isKnownTabId(tabParam) ? tabParam : "application"
  );
  // Mirrors the tab into `?tab=` with history.replaceState, not router.replace:
  // a router navigation would race in-flight link clicks.
  const setActiveTabId = useCallback((tabId: KnownTabId) => {
    setActiveTabIdState(tabId);
    syncTabParam(tabId);
  }, []);

  // Tab the user was on when they opened a version diff, and the anchor waiting
  // to be scrolled into view once its owning tab mounts.
  const [versionViewSourceTab, setVersionViewSourceTab] = useState<KnownTabId | null>(null);
  const [pendingScrollAnchorId, setPendingScrollAnchorId] = useState<ScrollAnchorId | null>(null);

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isEditPostApprovalModalOpen, setIsEditPostApprovalModalOpen] = useState(false);

  // Status change inline form state
  const [selectedStatus, setSelectedStatus] = useState<ApplicationStatus | null>(null);
  const [isVerdictOpen, setIsVerdictOpen] = useState(false);
  // Pre-flight freshness read that runs before the inline form opens. The ref
  // rejects the second of two clicks landing in the same tick; the state drives
  // the buttons' busy/disabled look so the first click never appears dead.
  const [isCheckingStatus, setIsCheckingStatus] = useState(false);
  const isCheckingStatusRef = useRef(false);
  const isSubmittingStatusRef = useRef(false);

  const {
    application,
    isLoading: isLoadingApplication,
    refetch: refetchApplication,
  } = useApplication(applicationId);
  const canViewNotes = useCanAccessApplicationNotes({
    referenceNumber: application?.referenceNumber ?? "",
    enabled: canViewReviewerDiscussion,
  });

  // Keep the milestones tab fresh on long-lived admin sessions. Active only
  // when viewing the Milestones tab AND the application is approved (the only
  // state in which milestones can exist on this surface).
  const isApprovedApplication = application?.status?.toLowerCase() === "approved";
  useMilestonesAdminRefetch({
    isActive: activeTabId === "milestones" && isApprovedApplication,
    refetch: refetchApplication,
  });

  // Reconcile activeTabId once the application loads: if the seed came from
  // `?tab=milestones` but this application doesn't expose a Milestones tab
  // (non-approved), correct to "application" so the state doesn't lie about
  // what's rendered.
  useEffect(() => {
    if (!application) return;
    if (activeTabId === "milestones" && !isApprovedApplication) {
      setActiveTabId("application");
    }
    // No reconcile needed for a stale ?tab=notes on a non-reviewer: the notes
    // tab simply isn't in `tabs`, so the render's Math.max(0, findIndex(-1))
    // falls back to the Application tab. (No side effect is keyed on "notes".)
  }, [application, activeTabId, isApprovedApplication]);

  // Integrations tab renders only when the program has at least one ENABLED
  // integration. Fails closed like the Notes tab: no entry exists while the
  // index loads or when every integration is disabled.
  const { data: integrations } = useApplicationIntegrations(application?.referenceNumber ?? "");
  const showIntegrationsTab = hasEnabledIntegration(integrations);

  const { data: program, config } = useProgramConfig(programId);
  // chainId from program config, needed for V1 components
  const chainId = program?.chainID;

  const { data: promptsData } = useProgramPrompts(programId);
  const { showAIScoreColumn: hasExternalPrompt, showInternalAIScoreColumn: hasInternalPrompt } =
    getAIColumnVisibility(config?.formSchema, promptsData);

  // KYC status keyed by referenceNumber (the consistent identifier across apps)
  const { status: kycStatus } = useKycStatus(application?.referenceNumber, communityId);
  const { isEnabled: isKycEnabled } = useKycConfig(communityId);

  // The mutation's pending flag drives the inline form's busy state.
  const { updateStatusAsync, isUpdating: isUpdatingStatus } = useApplicationStatus(programId);

  const {
    comments,
    isLoading: isLoadingComments,
    createCommentAsync,
    editCommentAsync,
    deleteCommentAsync,
    refetch: refetchComments,
  } = useApplicationComments(applicationId, true);

  const { deleteApplicationAsync, isDeleting } = useDeleteApplication();

  const handleBackClick = useBackNavigation({
    fallbackRoute: PAGES.MANAGE.FUNDING_PLATFORM.APPLICATIONS(communityId, combinedProgramId),
  });

  const applicationIdentifier = application?.referenceNumber || application?.id || applicationId;
  const { versions, refetch: refetchVersions } = useApplicationVersions(applicationIdentifier);
  const { selectVersion } = useApplicationVersionsStore();

  const handleStatusChange = async (
    status: string,
    note?: string,
    approvedAmount?: string,
    approvedCurrency?: string
  ) => {
    if (!application) return;
    await updateStatusAsync({
      applicationId: application.referenceNumber,
      status,
      note,
      approvedAmount,
      approvedCurrency,
    });
  };

  // Show inline form (toggle if the same status is clicked again). Re-reads the
  // application first: a tab left open can still render actions for a status
  // another reviewer already moved past, and the PUT would only 409.
  const handleStatusChangeClick = async (status: ApplicationStatus) => {
    if (isCheckingStatusRef.current) return;
    setIsVerdictOpen(false);
    if (selectedStatus === status) {
      setSelectedStatus(null);
      return;
    }
    isCheckingStatusRef.current = true;
    setIsCheckingStatus(true);
    try {
      const refreshed = await refetchApplication();
      const currentStatus = refreshed?.data?.status ?? application?.status;
      if (!isAllowedStatusTransition(currentStatus, status)) {
        toast.error(STATUS_CONFLICT_MESSAGE, { id: STATUS_CONFLICT_TOAST_ID });
        setSelectedStatus(null);
        return;
      }
      setSelectedStatus(status);
    } finally {
      isCheckingStatusRef.current = false;
      setIsCheckingStatus(false);
    }
  };

  const handleStatusChangeConfirm = async (
    reason?: string,
    approvedAmount?: string,
    approvedCurrency?: string
  ) => {
    if (!selectedStatus || isUpdatingStatus || isSubmittingStatusRef.current) return;
    isSubmittingStatusRef.current = true;
    try {
      await handleStatusChange(selectedStatus, reason, approvedAmount, approvedCurrency);
      setSelectedStatus(null);
      if (selectedStatus === "approved") {
        toast.success("Application approved successfully!");
      } else {
        toast.success(`Application status updated to ${selectedStatus}`);
      }
    } catch (error) {
      // SUPPRESSED: the status mutation's onError owns the failure toast. Only a
      // transition conflict can never succeed, so close the form then; a
      // correctable failure (currency, amount, reason) keeps it open for a fix.
      if (isStatusConflictError(error)) {
        setSelectedStatus(null);
      }
    } finally {
      isSubmittingStatusRef.current = false;
    }
  };

  const handleStatusChangeCancel = () => {
    if (!isUpdatingStatus) {
      setSelectedStatus(null);
    }
  };

  const handleCommentAdd = async (content: string) => {
    if (!applicationId) return;
    await createCommentAsync({ content });
  };

  const handleCommentEdit = async (commentId: string, content: string) => {
    await editCommentAsync({ commentId, content });
  };

  const handleCommentDelete = async (commentId: string) => {
    await deleteCommentAsync(commentId);
  };

  const handleDeleteClick = () => setIsDeleteModalOpen(true);

  const handleDeleteConfirm = async () => {
    if (!application) return;
    try {
      await deleteApplicationAsync(application.referenceNumber);
      // Only close modal and navigate on success
      setIsDeleteModalOpen(false);
      router.push(PAGES.MANAGE.FUNDING_PLATFORM.APPLICATIONS(communityId, combinedProgramId));
    } catch {
      // Error is handled by the hook (toast + Sentry). Keep the modal open so
      // the user can retry or cancel.
    }
  };

  const handleDeleteCancel = () => setIsDeleteModalOpen(false);

  const canEditApplication = !!application && (isAdmin || isEditableStatus(application));

  // Auto-open edit modal when ?edit=true is present in URL
  useEffect(() => {
    if (shouldOpenEdit && application && isAdmin && canEditApplication) {
      setIsEditModalOpen(true);
    }
  }, [shouldOpenEdit, application, isAdmin, canEditApplication]);

  const handleEditClick = () => {
    setIsEditModalOpen(true);
    const url = new URL(window.location.href);
    url.searchParams.set("edit", "true");
    window.history.replaceState({}, "", url.toString());
  };

  const handleEditClose = () => {
    setIsEditModalOpen(false);
    const url = new URL(window.location.href);
    url.searchParams.delete("edit");
    window.history.replaceState({}, "", url.toString());
  };

  const handleEditSuccess = async () => {
    // Refetch all data in parallel for better performance
    await Promise.all([refetchApplication(), refetchVersions(), refetchComments()]);
  };

  const handleEditPostApprovalClick = () => setIsEditPostApprovalModalOpen(true);
  const handleEditPostApprovalClose = () => setIsEditPostApprovalModalOpen(false);
  const handleEditPostApprovalSuccess = async () => {
    await refetchApplication();
  };

  // The version diff lives in the Application tab, so a click from the Comments
  // tab has to cross tabs. `versionViewSourceTab` remembers where the user came
  // from so the Changes view can offer a way back.
  const handleVersionClick = (versionId: string) => {
    selectVersion(versionId, versions);
    setApplicationViewMode("changes");
    setVersionViewSourceTab(activeTabId);
    setActiveTabId("application");
    setPendingScrollAnchorId(APPLICATION_DETAILS_ANCHOR_ID);
  };

  const handleBackToVersionSource = () => {
    const target = versionViewSourceTab ?? "comments";
    setVersionViewSourceTab(null);
    setActiveTabId(target);
    setPendingScrollAnchorId(ACTIVITY_TIMELINE_ANCHOR_ID);
  };

  // User-initiated tab changes only. `handleVersionClick` deliberately bypasses
  // this so its own provenance flag survives the programmatic switch.
  const handleUserTabChange = (tabId: KnownTabId) => {
    setVersionViewSourceTab(null);
    setPendingScrollAnchorId(null);
    setActiveTabId(tabId);
  };

  const handlePendingScrollHandled = useCallback(() => setPendingScrollAnchorId(null), []);

  // Milestone review URL — only when approved and a projectUID exists
  const milestoneReviewUrl = useMemo(() => {
    if (
      !isOwnApplication &&
      application?.status?.toLowerCase() === "approved" &&
      application?.projectUID
    ) {
      return `${PAGES.MANAGE.FUNDING_PLATFORM.MILESTONES(communityId, combinedProgramId, application.projectUID)}?from=application`;
    }
    return null;
  }, [
    isOwnApplication,
    application?.status,
    application?.projectUID,
    communityId,
    combinedProgramId,
  ]);

  const canJudge = !!application && canViewReviewerDiscussion;
  const isUnderReview = application?.status.toLowerCase() === "under_review";
  const canGiveVerdict = canJudge && isUnderReview;
  const showVerdictReadOnly = canJudge && !isUnderReview;

  const openVerdict = useCallback(() => {
    setSelectedStatus(null);
    setIsVerdictOpen(true);
  }, []);

  const closeVerdict = useCallback(() => setIsVerdictOpen(false), []);

  const handleVerdictPosted = useCallback(() => {
    setIsVerdictOpen(false);
    setActiveTabId("reviewer-discussion");
    toast.success("Verdict posted to Reviewer Discussion");
  }, [setActiveTabId]);

  const applicationStatus = application?.status.toLowerCase();
  const canChangeAnyStatus =
    can(Permission.APPLICATION_CHANGE_STATUS) ||
    can(Permission.APPLICATION_APPROVE) ||
    can(Permission.APPLICATION_REJECT) ||
    can(Permission.APPLICATION_REVIEW);
  const showStatusActions =
    applicationStatus === "rejected"
      ? can(Permission.APPLICATION_REJECT)
      : !!application && applicationStatus !== "approved" && canChangeAnyStatus;

  // Post-approval edit (admin only): approved AND (program has a post-approval
  // form schema OR data already exists).
  const hasPostApprovalSchema = !!config?.postApprovalFormSchema?.fields?.length;
  const hasPostApprovalData =
    !!application?.postApprovalData && Object.keys(application.postApprovalData).length > 0;
  const canEditPostApproval =
    isAdmin &&
    application?.status?.toLowerCase() === "approved" &&
    (hasPostApprovalSchema || hasPostApprovalData);

  return {
    // Data
    application,
    program,
    config,
    chainId,
    comments,
    versions,
    kycStatus,
    isKycEnabled,
    currentUserAddress,
    // Loading
    isLoading: isLoadingPermissions || isLoadingApplication,
    isLoadingComments,
    // Permissions / derived flags
    isAdmin,
    isReviewer,
    isOwnApplication,
    canViewNotes,
    canViewReviewerDiscussion,
    showIntegrationsTab,
    hasExternalPrompt,
    hasInternalPrompt,
    canEditApplication,
    canEditPostApproval,
    showStatusActions,
    isApprovedApplication,
    milestoneReviewUrl,
    // Tab + view state
    applicationViewMode,
    setApplicationViewMode,
    activeTabId,
    setActiveTabId,
    handleUserTabChange,
    versionViewSourceTab,
    handleBackToVersionSource,
    pendingScrollAnchorId,
    handlePendingScrollHandled,
    // Status form. The pre-flight read is folded into the busy flag so the
    // action buttons disable for its round-trip instead of looking dead.
    selectedStatus,
    isUpdatingStatus: isUpdatingStatus || isCheckingStatus,
    handleStatusChangeClick,
    handleStatusChangeConfirm,
    handleStatusChangeCancel,
    // Reviewer verdict
    canGiveVerdict,
    showVerdictReadOnly,
    isVerdictOpen,
    openVerdict,
    closeVerdict,
    handleVerdictPosted,
    // Comments
    handleCommentAdd,
    handleCommentEdit,
    handleCommentDelete,
    handleVersionClick,
    // Modals
    isDeleteModalOpen,
    isEditModalOpen,
    isEditPostApprovalModalOpen,
    isDeleting,
    handleDeleteClick,
    handleDeleteConfirm,
    handleDeleteCancel,
    handleEditClick,
    handleEditClose,
    handleEditSuccess,
    handleEditPostApprovalClick,
    handleEditPostApprovalClose,
    handleEditPostApprovalSuccess,
    // Navigation
    handleBackClick,
    refetchApplication,
  };
}
