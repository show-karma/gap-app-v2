import type { MilestoneStatusEntry } from "@/types/whitelabel-entities";
import type { FollowUpTarget } from "./follow-up-target";

// V2 Status Types
export type FundingApplicationStatusV2 =
  | "draft"
  | "pending"
  | "under_review"
  | "revision_requested"
  | "approved"
  | "rejected"
  | "resubmitted";

// Application Comment Types
/** Values come from the indexer's recommendation options endpoint. */
export type ReviewerRecommendation = string;

export type ReviewerRecommendationTone = "positive" | "caution" | "negative" | "neutral";

export interface ReviewerRecommendationOption {
  value: ReviewerRecommendation;
  label: string;
  tone: ReviewerRecommendationTone;
}

export interface ApplicationComment {
  id: string;
  applicationId: string;
  authorAddress: string;
  authorRole: "applicant" | "admin" | "reviewer";
  authorName?: string;
  content: string;
  isDeleted: boolean;
  deletedAt?: string | Date;
  deletedBy?: string;
  editHistory?: Array<{
    content: string;
    editedAt: string | Date;
    editedBy: string;
  }>;
  /** Reviewer Discussion only: the verdict posted with this comment. */
  recommendation?: ReviewerRecommendation | null;
  createdAt: string | Date;
  updatedAt: string | Date;
}

// Milestone Data Structure
export interface IMilestoneData {
  title: string;
  description: string;
  dueDate: string;
  fundingRequested?: string; // Optional - funding amount requested for this milestone
  completionCriteria?: string; // Optional - criteria to consider milestone complete
  milestoneUID?: string; // Populated by the indexer once the slot is anchored on-chain
}

// Metric Data Structure (pure captured text — not tied to the Indicator system)
export interface IMetricData {
  metric: string;
  dataSource: string;
  howItsMeasured: string;
  target: string;
}

// Form Field Types (unchanged)
export interface IFormField {
  id: string; // Added ID field for V2
  type:
    | "text"
    | "textarea"
    | "number"
    | "email"
    | "url"
    | "select"
    | "checkbox"
    | "radio"
    | "date"
    | "milestone"
    | "metric"
    | "karma_profile_link"
    | "section_header";
  label: string;
  placeholder?: string;
  required?: boolean;
  options?: string[];
  validation?: {
    min?: number;
    max?: number; // For number fields
    maxLength?: number; // For text/textarea fields (character limit)
    pattern?: string;
    message?: string;
    maxMilestones?: number;
    minMilestones?: number;
    maxMetrics?: number;
    minMetrics?: number;
  };
  description?: string; // Added for question builder
}

// V2 Form Schema - Can be either simple or full schema
export interface IFormSchema {
  id?: string; // For question builder compatibility
  title?: string;
  description?: string;
  fields: IFormField[];
  settings?: {
    submitButtonText?: string;
    confirmationMessage?: string;
    privateApplications?: boolean; // Whether this program has private applications
    donationRound?: boolean; // Whether this is a donation round
    successPageContent?: string; // Markdown content for "What happens next?" section on success page
    showCommentsOnPublicPage?: boolean; // Whether to show comments on public application pages
    approvalEmailTemplate?: string; // Markdown/HTML template for approval emails with variable placeholders
    approvalEmailSubject?: string; // Custom subject for approval emails with variable placeholders (e.g., {{programName}})
    rejectionEmailTemplate?: string; // Markdown/HTML template for rejection emails with variable placeholders
    rejectionEmailSubject?: string; // Custom subject for rejection emails with variable placeholders (e.g., {{programName}})
    accessCodeEnabled?: boolean; // Whether access code gating is enabled (derived from accessCode, read-only for public)
    accessCode?: string; // The access code required to submit the application (only returned for admins)
    kycFormUrl?: string; // Program-specific KYC form URL (overrides community-level)
    kybFormUrl?: string; // Program-specific KYB form URL (overrides community-level)
  };
}

// V2 Status History Entry
export interface IStatusHistoryEntry {
  status: FundingApplicationStatusV2;
  timestamp: string | Date;
  reason?: string;
}

// Status transitions the caller is authorized to trigger on a given application,
// computed server-side from the caller's role in that row's program. The cross-
// program applications-report uses this to gate inline action buttons without
// duplicating the permission matrix on the frontend.
export type ApplicationReportAction = "review" | "request_revision" | "approve" | "reject";

export interface ISimocracyIntegrationConfig {
  gatheringUri: string;
  enabled: boolean;
  // Hours reviewers are expected to take with a Sim verdict before approving
  // it. Informational: nothing publishes on its own.
  feedbackWindowHours?: number;
  // Non-secret credential summary surfaced by the read API (the encrypted
  // password never leaves the backend).
  credentialConfigured?: boolean;
  credentialIdentifier?: string;
  credentialDid?: string;
  credentialVerifiedAt?: string;
}

export interface IProgramIntegrationsConfig {
  simocracy?: ISimocracyIntegrationConfig;
}

// V2 Funding Program Configuration
export interface IFundingProgramConfig {
  id: string;
  programId: string;
  chainID: number; // Changed from chainId to chainID to match V2
  formSchema: IFormSchema;
  postApprovalFormSchema?: IFormSchema; // Optional post-approval form schema
  systemPrompt?: string;
  detailedPrompt?: string;
  aiModel?: string;
  enableRealTimeEvaluation?: boolean;
  evaluationConfig?: Record<string, any>;
  // Admin-authored guidance surfaced to the Karma AI agent for any response
  // about this program (e.g. a data-quality caveat). null clears it.
  aiInsights?: string | null;
  integrations?: IProgramIntegrationsConfig | null;
  isEnabled: boolean;
  createdAt: string | Date;
  updatedAt: string | Date;
}

export interface IAIConfig {
  systemPrompt?: string;
  detailedPrompt?: string;
  aiModel?: string;
  enableRealTimeEvaluation?: boolean;
  internalLangfusePromptId?: string;
}

// V2 Funding Application
export interface IFundingApplication {
  id: string;
  programId: string;
  chainID: number; // Changed from chainId to chainID to match V2
  applicantEmail: string; // Changed from applicantAddress to applicantEmail
  ownerAddress: string; // Wallet address of the person who submitted the application
  applicationData: Record<string, any>;
  postApprovalData?: Record<string, any>; // Optional post-approval data
  status: FundingApplicationStatusV2;
  statusHistory: IStatusHistoryEntry[];
  referenceNumber: string; // Format: APP-XXXXX-XXXXX
  submissionIP: string; // Auto-captured from request
  projectUID?: string; // Optional project UID when application is approved
  aiEvaluation?: {
    evaluation?: string;
    promptId?: string;
  };
  internalAIEvaluation?: {
    evaluation?: string;
    promptId?: string;
    evaluatedAt?: string | Date;
  };
  appReviewers?: string[]; // Array of program reviewer addresses assigned to this application
  milestoneReviewers?: string[]; // Array of milestone reviewer addresses assigned to this application
  allMilestonesReviewed?: boolean; // Set by the indexer on approved applications without milestone reviewers: every grant milestone is verified or cancelled
  postApprovalCompleted?: boolean; // Indicates if post-approval form has been completed
  // Server-resolved display name for the project/proposal. Prefers a title
  // from submitted form data; falls back to the linked Karma project's title
  // when the application has a projectUID. Omitted when neither yields a value.
  resolvedProjectName?: string;
  // Server-merged milestone list (application-source slots + project-source
  // grant milestones, pre-deduped by UID and pre-sorted by status/dueDate).
  // Populated by the indexer's attachMilestoneStatuses walker. Empty when
  // projectUID is unset or the linked grant has no milestones yet.
  milestoneStatuses?: MilestoneStatusEntry[];
  // Populated only by the community applications-report endpoint. Undefined
  // elsewhere — callers gating actions outside that page should still use the
  // RBAC <Can> component.
  availableActions?: ApplicationReportAction[];
  createdAt: string | Date;
  updatedAt: string | Date;
}

// V2 Application Statistics
export interface IApplicationStatistics {
  totalApplications: number;
  draftApplications?: number;
  pendingApplications: number;
  approvedApplications: number;
  rejectedApplications: number;
  revisionRequestedApplications?: number;
  underReviewApplications?: number;
  resubmittedApplications?: number;
}

// V2 API Error Response
export interface IFundingPlatformError {
  error: string;
  message: string;
  details?: Array<{
    field: string;
    message: string;
  }>;
}

// Component Props
export interface IFormBuilderProps {
  schema?: IFormSchema;
  onSchemaChange: (schema: IFormSchema) => void;
  disabled?: boolean;
}

export interface IApplicationViewProps {
  application: IFundingApplication;
  onStatusChange?: (
    applicationId: string,
    status: FundingApplicationStatusV2,
    reason?: string
  ) => void;
  isAdmin?: boolean;
}

export interface IApplicationListProps {
  programId: string;
  chainID?: number; // Optional - V2 endpoints use programId only
  onApplicationSelect?: (application: IFundingApplication) => void;
  onApplicationHover?: (applicationId: string) => void;
  statusFilter?: FundingApplicationStatusV2;
}

// V2 Request/Response Types
export interface IApplicationSubmitRequest {
  programId: string;
  applicantEmail: string;
  applicationData: Record<string, any>;
}

export interface IApplicationUpdateRequest {
  applicationData: Record<string, any>;
  saveAsDraft?: boolean;
}

export interface IApplicationStatusUpdateRequest {
  status: FundingApplicationStatusV2;
  reason: string;
  approvedAmount?: string; // Required when status is "approved"
  approvedCurrency?: string; // Required when status is "approved"
}

export interface IPaginatedApplicationsResponse {
  applications: IFundingApplication[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

/**
 * Unified reviewer-inbox feed item, as returned by
 * GET /v2/funding-applications/community/:communityId/reviewer-inbox.
 * The indexer merges, buckets and sorts both review streams server-side.
 */
/**
 * Why a milestone sits in the community admin queue. Mirrors the indexer's
 * MilestoneAttentionReasonEnum.
 */
export type MilestoneAttentionReason =
  | "past_due"
  | "awaiting_review"
  | "awaiting_invoice"
  | "invoice_unpaid";

/** Queue filter values: the four reasons plus the follow-up pseudo-filter. */
export type MilestoneQueueFilter = MilestoneAttentionReason | "followup_due";

/**
 * Why a funding application sits in the community admin queue. Mirrors the
 * indexer's ApplicationAttentionReasonEnum: three review stages plus the two
 * post-approval gates (KYB, grant agreement).
 */
export type ApplicationAttentionReason =
  | "pending_review"
  | "under_review"
  | "revision_requested"
  | "kyb_pending"
  | "agreement_pending";

export type InboxAttentionReason = MilestoneAttentionReason | ApplicationAttentionReason;

/** Every stage the admin queue can be narrowed to, across both kinds. */
export type InboxQueueFilter =
  | MilestoneQueueFilter
  | ApplicationAttentionReason
  | "paperwork_pending";

/** Narrows the admin queue to one source stream; absent means both. */
export type InboxKindFilter = "application" | "milestone";

/**
 * Ordering modes for the reviewer inbox feed. Mirrors `ReviewerInboxSortEnum`
 * in the indexer; the wire values are the enum's, not these key names.
 *
 * `priority` leads with the attention reasons that need a decision;
 * `follow_up_date` leads with the earliest open follow-up, so overdue chases
 * come first and milestones with no logged action item sort last.
 */
export type ReviewerInboxSort = "priority" | "follow_up_date";

export type ReviewerInboxScope = "assigned" | "program";

export type ReviewerInboxBucket = "action" | "waiting" | "done";

export interface IReviewerInboxItem {
  id: string;
  kind: "application" | "milestone";
  bucket: "action" | "waiting" | "done";
  status: string;
  title: string;
  subtitle?: string;
  who?: string;
  project?: string;
  programId: string;
  chainID?: number | null;
  aiScore?: number;
  dueLabel?: string;
  overdue?: boolean;
  activitySort: number;
  referenceNumber?: string;
  projectUid?: string;
  grantUid?: string;
  projectSlug?: string;
  milestoneUid?: string;

  /**
   * Admin queue fields. Present only on milestone items in a community-admin
   * scoped feed — a reviewer's payload omits them entirely.
   */
  attentionReason?: InboxAttentionReason;
  /** Applications only: every open post-approval gate when more than one is. */
  pendingGates?: ApplicationAttentionReason[];
  /** Whole days spent in the current attention stage. */
  stageAgeDays?: number;
  openActionItems?: number;
  /** ISO earliest follow-up date among open action items. */
  nextFollowUpAt?: string;
  followUpOverdue?: boolean;
}

export interface IReviewerInboxStats {
  action: number;
  waiting: number;
  done: number;
  overdue: number;
  applications: number;
  milestones: number;
  drafts?: number;

  /** Admin queue counters, over the full feed. Absent for reviewer scope. */
  pastDue?: number;
  awaitingReview?: number;
  awaitingInvoice?: number;
  invoiceUnpaid?: number;
  followUpDue?: number;
  /** Application-stage counters, same emission rule. */
  pendingReview?: number;
  underReview?: number;
  revisionRequested?: number;
  kybPending?: number;
  agreementPending?: number;
  /** Approved applications with KYB or the agreement outstanding, counted once each. */
  paperworkPending?: number;
}

/**
 * One action item logged by an admin against a queue item. Exactly one target
 * is set: a milestone (with its grant) or a funding application.
 */
export interface IMilestoneActionItem {
  id: string;
  milestoneUID: string | null;
  grantUID: string | null;
  applicationReference: string | null;
  communityUID: string;
  programId: string | null;
  content: string;
  followUpAt: string | null;
  /** Opted in to the Slack follow-up nudge sent as the author. */
  autoFollowUp: boolean;
  /** Where the nudge goes; empty until suggested or chosen. */
  followUpTargets: FollowUpTarget[];
  /** Stamped server-side when the item is marked done. */
  completedAt: string | null;
  completedByAddress: string | null;
  createdByAddress: string;
  createdByName: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ICommunityActionItem extends IMilestoneActionItem {
  projectUid: string | null;
  projectTitle: string | null;
  milestoneTitle: string | null;
  /** Application items only: the resolved application/project name. */
  applicationTitle: string | null;
}

/** The suggested follow-up that comes with the AI brief. */
export interface IQueueFollowUpSuggestion {
  to: string;
  message: string;
  note: string;
  /** Calendar day, YYYY-MM-DD. */
  followUpAt: string;
}

export interface IQueueItemSummary {
  summary: string;
  followUp: IQueueFollowUpSuggestion | null;
  generatedAt: string;
  cached: boolean;
}

export interface ICommunityActionItemPage {
  items: ICommunityActionItem[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

export type MilestoneTimelineEventType =
  | "created"
  | "due"
  | "completed"
  | "verified"
  | "rejected"
  | "cancelled"
  | "invoice_sent"
  | "invoice_received"
  | "payment_disbursed";

export interface IMilestoneTimelineEvent {
  type: MilestoneTimelineEventType;
  at: string;
  actor?: string;
  reason?: string;
}

export interface IMilestoneStageDurations {
  toDeliveryDays: number | null;
  inReviewDays: number | null;
  toInvoiceDays: number | null;
  toPaymentDays: number | null;
}

export interface IMilestoneInvoiceSnapshot {
  status: string | null;
  sentAt: string | null;
  receivedAt: string | null;
  receivedBy: string | null;
  fileUrl: string | null;
  paymentStatusOverride: string | null;
  paymentStatusOverrideDate: string | null;
  paymentStatusOverrideBy: string | null;
}

export interface IMilestoneTimeline {
  milestoneUid: string;
  milestoneTitle: string;
  grantUid: string;
  grantTitle: string;
  projectUid: string;
  projectTitle: string;
  projectSlug: string;
  programId: string | null;
  currentStatus: string | null;
  dueDate: string | null;
  attentionReason: MilestoneAttentionReason | null;
  stageAgeDays: number | null;
  events: IMilestoneTimelineEvent[];
  stageDurations: IMilestoneStageDurations;
  invoice: IMilestoneInvoiceSnapshot | null;
}

export interface IReviewerInboxResponse {
  items: IReviewerInboxItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  stats: IReviewerInboxStats;
}

// Export Format Types
export type ExportFormat = "csv" | "json";

// Application Version Types
export interface IFieldChange {
  fieldLabel: string;
  changeType: string; // 'added' | 'modified' | 'removed'
  oldValue: string;
  newValue: string;
}

export interface IVersionDiff {
  computedAt: string;
  changedFields: IFieldChange[];
}

export interface IApplicationVersion {
  id: string;
  versionNumber: number;
  submittedBy: string; // Address of the user who submitted this version
  currentStatus: FundingApplicationStatusV2;
  createdAt: string;
  hasChanges: boolean;
  changeCount: number;
  diffFromPrevious?: IVersionDiff;
}

export interface IApplicationVersionTimeline {
  timeline: IApplicationVersion[];
}

// Legacy version interface for backward compatibility during migration
export interface IApplicationVersionLegacy {
  id: string;
  applicationId: string;
  versionNumber: number;
  applicationData: Record<string, any>;
  status: FundingApplicationStatusV2;
  statusHistory: IStatusHistoryEntry[];
  editorAddress?: string;
  editorName?: string;
  editorRole?: "applicant" | "admin" | "reviewer";
  changesSummary?: string;
  createdAt: string | Date;
}

// Internal Component Props (for gradual migration)
export interface IApplicationListComponentProps {
  programId: string;
  chainID: number;
  applications: IFundingApplication[];
  isLoading: boolean;
  onApplicationSelect?: (application: IFundingApplication) => void;
  onStatusChange?: (
    applicationId: string,
    status: string,
    note?: string,
    approvedAmount?: string,
    approvedCurrency?: string
  ) => void;
  showStatusActions?: boolean;
}

// Type conversion helpers
export function isFormSchema(schema: any): boolean {
  return (
    schema &&
    typeof schema === "object" &&
    Array.isArray(schema.fields) &&
    (schema.id === undefined || typeof schema.id === "string") &&
    (schema.title === undefined || typeof schema.title === "string") &&
    (schema.settings === undefined || typeof schema.settings === "object")
  );
}

/**
 * Type for program prop that supports both IFundingProgramConfig and FormSchema structures.
 * Used in components that need to handle programs from different sources (API vs config).
 */
export type ProgramWithFormSchema =
  | (Partial<IFundingProgramConfig> & {
      formSchema?:
        | IFormSchema
        | {
            fields?: Array<{ id?: string; label?: string }>;
            aiConfig?: {
              internalLangfusePromptId?: string;
              langfusePromptId?: string;
            };
          };
      name?: string;
    })
  | null;
