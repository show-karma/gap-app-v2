import type { FundingProgramMetadata } from "@/src/features/funding-map/types/funding-program";
import type {
  ExportFormat,
  FundingApplicationStatusV2,
  IApplicationStatistics,
  IApplicationStatusUpdateRequest,
  IApplicationSubmitRequest,
  IApplicationUpdateRequest,
  IApplicationVersion,
  IApplicationVersionTimeline,
  IFormSchema,
  IFundingApplication,
  IFundingProgramConfig,
  InboxKindFilter,
  InboxQueueFilter,
  IPaginatedApplicationsResponse,
  ReviewerInboxBucket,
  ReviewerInboxScope,
  ReviewerInboxSort,
} from "@/types/funding-platform";
import { emitApplicationStatusChanged } from "@/utilities/analytics/emitters/application";
import { api } from "@/utilities/api/client";
import { HttpError } from "@/utilities/api/errors";
import { createAuthenticatedApiClient } from "@/utilities/auth/api-client";
import { envVars } from "@/utilities/enviromentVars";
import { INDEXER } from "@/utilities/indexer";
import {
  appendMergedReviewerAddresses,
  buildApplicationQueryParams,
} from "./fundingApplicationParams";

// Base API configuration
const API_BASE = envVars.NEXT_PUBLIC_GAP_INDEXER_URL || "http://localhost:4000";

// Keep apiClient for mutations and special cases (blob downloads)
const apiClient = createAuthenticatedApiClient(API_BASE, 30000);

// Mirrors legacy fetchData's error extraction: HttpError body.message > cause.message > error.message; else Error.message/String(error).
function httpErrorMessage(error: unknown): string {
  if (error instanceof HttpError) {
    const bodyMessage = (error.body as { message?: string } | undefined)?.message;
    const causeMessage = (error.cause as { message?: string } | undefined)?.message;
    return bodyMessage || causeMessage || error.message;
  }
  return error instanceof Error ? error.message : String(error);
}

/**
 * Remove lone UTF-16 surrogate code units that can trigger UTF-8 serialization failures downstream.
 */
const sanitizeUnicodeString = (value: string): string => {
  let sanitized = "";

  for (let i = 0; i < value.length; i++) {
    const codeUnit = value.charCodeAt(i);
    const nextCodeUnit = value.charCodeAt(i + 1);

    if (codeUnit >= 0xd800 && codeUnit <= 0xdbff) {
      if (nextCodeUnit >= 0xdc00 && nextCodeUnit <= 0xdfff) {
        sanitized += value[i] + value[i + 1];
        i++;
      }
      continue;
    }

    if (codeUnit >= 0xdc00 && codeUnit <= 0xdfff) {
      continue;
    }

    sanitized += value[i];
  }

  return sanitized;
};

const sanitizeUnicodePayload = <T>(value: T): T => {
  if (value === null || value === undefined) {
    return value;
  }

  if (typeof value === "string") {
    return sanitizeUnicodeString(value) as T;
  }

  if (value instanceof Date) {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((item) => sanitizeUnicodePayload(item)) as T;
  }

  if (typeof value === "object") {
    const sanitizedObject: Record<string, unknown> = {};
    for (const [key, nestedValue] of Object.entries(value as Record<string, unknown>)) {
      sanitizedObject[key] = sanitizeUnicodePayload(nestedValue);
    }
    return sanitizedObject as T;
  }

  return value;
};

export interface IApplicationFilters {
  status?: FundingApplicationStatusV2 | string; // Allow string for backward compatibility
  search?: string;
  page?: number;
  limit?: number;
  // Backward compatibility
  dateFrom?: string;
  dateTo?: string;
  // Sorting parameters
  sortBy?:
    | "createdAt"
    | "updatedAt"
    | "status"
    | "applicantEmail"
    | "referenceNumber"
    | "projectTitle"
    | "aiEvaluationScore";
  sortOrder?: "asc" | "desc";
  reviewerAddress?: string;
  /** Reviewer inbox: narrow the feed to one of the community's programs. */
  programId?: string;
  /** Reviewer inbox: narrow applications and milestones to this project. */
  projectUid?: string;
  /** Admin inbox: list milestones with at least one incomplete action item. */
  pendingActionItems?: boolean;
  reviewerAddresses?: string[];
  /**
   * Reviewer-inbox only: narrows the ADMIN milestone queue to one stage.
   * Ignored by every other endpoint and inert for non-admin callers.
   */
  attention?: InboxQueueFilter;
  /** Reviewer-inbox only: narrows the admin queue to one source stream. */
  kind?: InboxKindFilter;
  /**
   * Reviewer-inbox only: how the feed is ordered. Omitted for the default
   * (`priority`), so the server owns the default rather than the client.
   */
  inboxSort?: ReviewerInboxSort;
  scope?: ReviewerInboxScope;
  bucket?: ReviewerInboxBucket;
}

export type FundingProgram = {
  programId: string;
  chainID: number;
  name: string;
  metadata: FundingProgramMetadata;
  applicationConfig: IFundingProgramConfig;
  communitySlug?: string;
  communityName?: string;
  communityImage?: string;
  communityUID?: string;
  metrics?: {
    totalApplications: number;
    draftApplications?: number;
    pendingApplications: number;
    approvedApplications: number;
    rejectedApplications: number;
    revisionRequestedApplications?: number;
    underReviewApplications?: number;
    resubmittedApplications?: number;
  };
  isProgramReviewer?: boolean;
  isMilestoneReviewer?: boolean;
};

// Funding Programs API (V2)
export const fundingProgramsAPI = {
  // Get all grant programs for a community
  async getProgramsByCommunity(communityId: string): Promise<FundingProgram[]> {
    let configs: FundingProgram[];
    try {
      // TODO(#1775): add zod schema
      const url = INDEXER.V2.FUNDING_PROGRAMS.BY_COMMUNITY(communityId);
      configs = await api.get<FundingProgram[]>(url);
    } catch (error) {
      const message = httpErrorMessage(error);
      console.error("API Error:", message);
      throw new Error(message || "Failed to fetch programs");
    }
    if (!configs) {
      console.error("API Error:", undefined);
      throw new Error("Failed to fetch programs");
    }
    // Transform to FundingProgram format for backward compatibility (stats already on backend response)
    const programs = await Promise.all(
      configs.map(async (config) => (config.metrics ? config : { ...config }))
    );
    return programs;
  },

  // Get funding details for a program
  async getFundingDetails(
    programId: string,
    chainId: number
  ): Promise<{
    currency?: string;
    data?: { currency?: string };
    fundingDetails?: { currency?: string };
    details?: { currency?: string };
  }> {
    try {
      // TODO(#1775): add zod schema
      return await api.get(INDEXER.V2.FUNDING_DETAILS(programId, chainId));
    } catch (error) {
      throw new Error(httpErrorMessage(error));
    }
  },

  // Get program configuration including form schema. Uses apiClient for authenticated
  // requests (admins get full config with accessCode).
  async getProgramConfiguration(programId: string): Promise<FundingProgram | null> {
    try {
      const response = await apiClient.get<FundingProgram>(
        INDEXER.V2.FUNDING_PROGRAMS.GET(programId)
      );
      return response.data || null;
    } catch (error: any) {
      if (error.response?.status === 404) {
        return null;
      }
      throw new Error(
        error.response?.data?.message || error.message || "Failed to fetch program configuration"
      );
    }
  },

  // Get all program configurations with optional community filter
  async getAllProgramConfigs(community?: string): Promise<IFundingProgramConfig[]> {
    let data: IFundingProgramConfig[];
    try {
      // TODO(#1775): add zod schema
      data = await api.get<IFundingProgramConfig[]>(INDEXER.V2.FUNDING_PROGRAMS.LIST(community));
    } catch (error) {
      throw new Error(httpErrorMessage(error) || "Failed to fetch program configs");
    }
    if (!data) throw new Error("Failed to fetch program configs");
    return data;
  },

  // Get only enabled programs
  async getEnabledPrograms(): Promise<IFundingProgramConfig[]> {
    let data: IFundingProgramConfig[];
    try {
      // TODO(#1775): add zod schema
      data = await api.get<IFundingProgramConfig[]>(INDEXER.V2.FUNDING_PROGRAMS.ENABLED());
    } catch (error) {
      throw new Error(httpErrorMessage(error) || "Failed to fetch enabled programs");
    }
    if (!data) throw new Error("Failed to fetch enabled programs");
    return data;
  },

  // Get only enabled programs (server-side version with Next.js caching)
  async getEnabledProgramsServer(): Promise<FundingProgram[]> {
    const response = await fetch(`${API_BASE}${INDEXER.V2.FUNDING_PROGRAMS.ENABLED()}`, {
      next: { revalidate: 300 },
      headers: { "Content-Type": "application/json" },
    });

    if (!response.ok) {
      return [];
    }

    const result = await response.json();
    const programs = result.data ?? result;
    return Array.isArray(programs) ? programs : [];
  },

  // Update program configuration (uses POST for new configs, PUT for updates)
  async createProgramConfiguration(
    programId: string,
    config: Partial<IFundingProgramConfig | null>
  ): Promise<IFundingProgramConfig> {
    // If config exists, use POST to update
    const sanitizedConfig = sanitizeUnicodePayload(config);
    const response = await apiClient.post(
      `/v2/funding-program-configs/${programId}`,
      sanitizedConfig
    );
    return response.data;
  },

  // Update program configuration (uses POST for new configs, PUT for updates)
  async updateProgramConfiguration(
    programId: string,
    config: Partial<IFundingProgramConfig | null>
  ): Promise<IFundingProgramConfig> {
    // If config exists, use PUT to update
    const sanitizedConfig = sanitizeUnicodePayload(config);
    const response = await apiClient.put(
      `/v2/funding-program-configs/${programId}`,
      sanitizedConfig
    );
    return response.data;
  },

  // Update form schema for a program
  async updateFormSchema(
    programId: string,
    formSchema: IFormSchema
  ): Promise<IFundingProgramConfig> {
    // getProgramConfiguration returns null for 404, throws for other errors
    const existingConfig = await this.getProgramConfiguration(programId);

    if (existingConfig) {
      // Config exists, update it with new formSchema
      const updatedConfig = {
        ...existingConfig,
        formSchema: formSchema,
      };
      return this.updateProgramConfiguration(programId, updatedConfig);
    } else {
      // Config doesn't exist (404), create new one with just formSchema
      return this.updateProgramConfiguration(programId, {
        formSchema,
      });
    }
  },

  // Toggle program status (enabled/disabled)
  async toggleProgramStatus(programId: string, enabled: boolean): Promise<IFundingProgramConfig> {
    // getProgramConfiguration returns null for 404, throws for other errors
    const existingConfig = await this.getProgramConfiguration(programId);

    if (existingConfig) {
      // Config exists, update it with new enabled status
      return this.updateProgramConfiguration(programId, {
        ...existingConfig,
        isEnabled: enabled,
      });
    } else {
      // Config doesn't exist (404), create new one with just enabled status
      return this.updateProgramConfiguration(programId, {
        isEnabled: enabled,
      });
    }
  },

  // Get program statistics (backward compatibility)
  async getProgramStats(programId: string): Promise<IApplicationStatistics> {
    try {
      const stats = await fundingApplicationsAPI.getApplicationStatistics(programId);
      return stats;
    } catch (error) {
      console.warn(`Failed to fetch stats for program ${programId}:`, error);
      return {
        totalApplications: 0,
        pendingApplications: 0,
        approvedApplications: 0,
        rejectedApplications: 0,
        revisionRequestedApplications: 0,
        underReviewApplications: 0,
      };
    }
  },
};

// Funding Applications API (V2)
// `data` is a parsed JSON document or a CSV Blob depending on `format`.
type ApplicationExportResult = { data: any; filename?: string };

// Shared implementation for the public/admin application export endpoints: builds the same
// filter query and parses the download filename from Content-Disposition; only the path differs.
async function requestApplicationsExport(
  path: string,
  format: ExportFormat,
  filters: IApplicationFilters
): Promise<ApplicationExportResult> {
  const params = buildApplicationQueryParams(filters);
  params.append("format", format);
  appendMergedReviewerAddresses(params, filters);

  const response = await apiClient.get(`${path}?${params}`, {
    responseType: format === "csv" ? "blob" : "json",
  });

  const contentDisposition = response.headers["content-disposition"];
  let filename: string | undefined;
  if (contentDisposition) {
    const filenameMatch = contentDisposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
    if (filenameMatch?.[1]) {
      filename = filenameMatch[1].replace(/['"]/g, "");
    }
  }

  return { data: response.data, filename };
}

const INTERNAL_EVALUATION_POLL_INTERVAL_MS = 5_000;
const INTERNAL_EVALUATION_MAX_POLLS = 60;

async function waitForInternalEvaluation(referenceNumber: string): Promise<void> {
  for (let poll = 0; poll < INTERNAL_EVALUATION_MAX_POLLS; poll++) {
    await new Promise((resolve) => setTimeout(resolve, INTERNAL_EVALUATION_POLL_INTERVAL_MS));
    const application = await fundingApplicationsAPI
      .getApplicationByReference(referenceNumber)
      .catch(() => null);
    const status = application?.internalAIEvaluation?.status;
    if (status === "completed") return;
    if (status === "failed") throw new Error("Internal AI evaluation failed. Please try again.");
  }
  throw new Error("The evaluation is taking longer than expected. Refresh the page in a moment.");
}

export const fundingApplicationsAPI = {
  /**
   * Submit a new funding application
   */
  async submitApplication(request: IApplicationSubmitRequest): Promise<IFundingApplication> {
    const response = await apiClient.post(`/v2/funding-applications/${request.programId}`, request);
    return response.data;
  },

  // Update an existing application (for applicants and admins)
  async updateApplication(
    applicationId: string,
    request: IApplicationUpdateRequest
  ): Promise<IFundingApplication> {
    const response = await apiClient.put(`/v2/funding-applications/${applicationId}`, request);
    return response.data;
  },

  // Update application status (for admins)
  async updateApplicationStatus(
    applicationId: string,
    request: IApplicationStatusUpdateRequest
  ): Promise<IFundingApplication> {
    const response = await apiClient.put(
      `/v2/funding-applications/${applicationId}/status`,
      request
    );
    emitApplicationStatusChanged(applicationId, request.status);
    return response.data;
  },

  // Update post-approval data (for owners on first submit, admins/staff anytime); admins can
  // edit existing post-approval data with audit trail tracking
  async updatePostApprovalData(
    applicationId: string,
    postApprovalData: Record<string, any>
  ): Promise<IFundingApplication> {
    const response = await apiClient.put(
      `/v2/funding-applications/${applicationId}/post-approval`,
      { postApprovalData }
    );
    return response.data;
  },

  // Get applications for a program with filtering and pagination
  async getApplicationsByProgram(
    programId: string,
    filters: IApplicationFilters = {}
  ): Promise<IPaginatedApplicationsResponse> {
    const params = buildApplicationQueryParams(filters);
    if (filters.page) params.append("page", filters.page.toString());
    if (filters.limit) params.append("limit", filters.limit.toString());
    // The list endpoint accepts the single and multi reviewer params separately
    // (the multi-select picker vs. the "My Applications" self-scope).
    if (filters.reviewerAddress) params.append("reviewerAddress", filters.reviewerAddress);
    if (filters.reviewerAddresses?.length)
      params.append("reviewerAddresses", filters.reviewerAddresses.join(","));

    let data: IPaginatedApplicationsResponse;
    try {
      // TODO(#1775): add zod schema
      data = await api.get<IPaginatedApplicationsResponse>(
        `${INDEXER.V2.FUNDING_APPLICATIONS.BY_PROGRAM(programId)}?${params}`
      );
    } catch (error) {
      throw new Error(httpErrorMessage(error) || "Failed to fetch applications");
    }
    if (!data) throw new Error("Failed to fetch applications");

    if (!data.applications) {
      data.applications = [];
      data.pagination = {
        page: filters.page || 1,
        limit: filters.limit || 25,
        total: 0,
        totalPages: 0,
      };
    }

    return data;
  },

  // Get a specific application by ID
  async getApplication(applicationId: string): Promise<IFundingApplication> {
    let data: IFundingApplication;
    try {
      // TODO(#1775): add zod schema
      const url = INDEXER.V2.FUNDING_APPLICATIONS.GET(applicationId);
      data = await api.get<IFundingApplication>(url);
    } catch (error) {
      throw new Error(httpErrorMessage(error) || "Failed to fetch application");
    }
    if (!data) throw new Error("Failed to fetch application");
    return data;
  },

  // Get application by reference number
  async getApplicationByReference(referenceNumber: string): Promise<IFundingApplication> {
    let data: IFundingApplication;
    try {
      // TODO(#1775): add zod schema
      const url = INDEXER.V2.FUNDING_APPLICATIONS.GET(referenceNumber);
      data = await api.get<IFundingApplication>(url);
    } catch (error) {
      throw new Error(httpErrorMessage(error) || "Failed to fetch application");
    }
    if (!data) throw new Error("Failed to fetch application");
    return data;
  },

  // Get application by email and program
  async getApplicationByEmail(
    programId: string,
    email: string
  ): Promise<IFundingApplication | null> {
    try {
      // TODO(#1775): add zod schema
      const data = await api.get<IFundingApplication>(
        INDEXER.V2.FUNDING_APPLICATIONS.BY_EMAIL(programId, email)
      );
      return data || null;
    } catch (error) {
      // Return null for 404 (no application found)
      if (error instanceof HttpError && error.status === 404) {
        return null;
      }
      throw new Error(httpErrorMessage(error));
    }
  },

  // Get application statistics for a program
  async getApplicationStatistics(
    programId: string,
    filters: Pick<IApplicationFilters, "reviewerAddress" | "reviewerAddresses"> = {}
  ): Promise<IApplicationStatistics> {
    const params = new URLSearchParams();
    appendMergedReviewerAddresses(params, filters);

    const query = params.toString();
    const statisticsUrl = INDEXER.V2.FUNDING_APPLICATIONS.STATISTICS(programId);

    try {
      // TODO(#1775): add zod schema
      const data = await api.get<IApplicationStatistics>(
        query ? `${statisticsUrl}?${query}` : statisticsUrl
      );
      if (!data) throw new Error("Empty statistics response");
      return data;
    } catch (error) {
      // Return default stats instead of throwing - stats are optional
      console.warn(`Failed to fetch statistics for program ${programId}:`, httpErrorMessage(error));
      return {
        totalApplications: 0,
        pendingApplications: 0,
        approvedApplications: 0,
        rejectedApplications: 0,
        revisionRequestedApplications: 0,
        underReviewApplications: 0,
      };
    }
  },

  // Export applications data
  async exportApplications(
    programId: string,
    format: ExportFormat = "json",
    filters: IApplicationFilters = {}
  ): Promise<ApplicationExportResult> {
    return requestApplicationsExport(
      `/v2/funding-applications/program/${programId}/export`,
      format,
      filters
    );
  },

  // Export applications data for admins (full data including private fields)
  async exportApplicationsAdmin(
    programId: string,
    format: ExportFormat = "json",
    filters: IApplicationFilters = {}
  ): Promise<ApplicationExportResult> {
    return requestApplicationsExport(
      `/v2/funding-applications/admin/${programId}/export`,
      format,
      filters
    );
  },

  // Get application versions timeline (uses the reference number to get the version history)
  async getApplicationVersionsTimeline(referenceNumber: string): Promise<IApplicationVersion[]> {
    let data: IApplicationVersionTimeline;
    try {
      // TODO(#1775): add zod schema
      const url = INDEXER.V2.FUNDING_APPLICATIONS.VERSIONS_TIMELINE(referenceNumber);
      data = await api.get<IApplicationVersionTimeline>(url);
    } catch (error) {
      throw new Error(httpErrorMessage(error) || "Failed to fetch version timeline");
    }
    if (!data) throw new Error("Failed to fetch version timeline");
    return data.timeline;
  },

  // Get application versions by application ID (converts to reference number); maintains
  // backward compatibility with existing code
  async getApplicationVersions(applicationIdOrReference: string): Promise<IApplicationVersion[]> {
    // If it looks like a reference number (APP-XXXXX-XXXXX), use it directly
    if (applicationIdOrReference.startsWith("APP-")) {
      return this.getApplicationVersionsTimeline(applicationIdOrReference);
    }

    // Otherwise, fetch the application to get its reference number
    try {
      const application = await this.getApplication(applicationIdOrReference);
      return this.getApplicationVersionsTimeline(application.referenceNumber);
    } catch (error) {
      console.error("Failed to fetch application versions:", error);
      throw error;
    }
  },

  // Run AI evaluation on an existing application by reference number (Admin only). Visible to
  // applicants and helps them improve their application.
  async runAIEvaluation(referenceNumber: string): Promise<{
    success: boolean;
    referenceNumber: string;
    evaluation: string;
    promptId: string;
    updatedAt: string;
  }> {
    const response = await apiClient.post(`/v2/funding-applications/${referenceNumber}/evaluate`);
    return response.data;
  },

  // Run internal AI evaluation on an application (Admin/Reviewer only). Hidden from applicants.
  // Requires internalLangfusePromptId on the program's AI config.
  async runInternalAIEvaluation(referenceNumber: string): Promise<{
    success: boolean;
    referenceNumber: string;
    status?: "pending" | "completed" | "failed";
    evaluation: string;
    promptId: string;
    updatedAt: string;
    context?: string;
  }> {
    const response = await apiClient.post(
      `/v2/funding-applications/${referenceNumber}/evaluate-internal`,
      {},
      { timeout: 90000 }
    );
    if (response.data.status === "pending") {
      await waitForInternalEvaluation(referenceNumber);
    }
    return response.data;
  },

  // Delete a milestone from a funding application (Milestone reviewers only)
  async deleteMilestone(
    referenceNumber: string,
    milestoneFieldLabel: string,
    milestoneTitle: string
  ): Promise<{
    milestoneRemoved: boolean;
    completionDeleted: boolean;
    onChainRevoked: boolean;
    onChainTxHash?: string;
  }> {
    const response = await apiClient.delete(
      `/v2/funding-applications/${referenceNumber}/milestones`,
      {
        data: {
          milestoneFieldLabel,
          milestoneTitle,
        },
      }
    );
    return response.data;
  },
};

// Combined service for easy import
export const fundingPlatformService = {
  programs: fundingProgramsAPI,
  applications: fundingApplicationsAPI,
};

export default fundingPlatformService;
