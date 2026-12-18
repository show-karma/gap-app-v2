import type { Hex } from "viem";

export const INDEXER = {
  ATTESTATION_LISTENER: (hash: Hex | string, chainId: number) =>
    `/attestations/index-by-transaction/${hash}/${chainId}`,
  ATTESTATIONS: {
    GET: (uid: string, chainId?: number) =>
      `/attestations/${uid}${chainId ? `?chainId=${chainId}` : ""}`,
  },
  PROFILE: {
    GET: (address: string) => `/user/${address}`,
  },
  REGISTRY: {
    GET_ALL: "/registry",
    FIND_BY_ID: (id: string, chainId: number) => `/registry/find/${id}/${chainId}`,
    GET_ALL_PENDING: "/registry/pending",
    APPROVE: "/registry/approve",
    UPDATE: (id: string, chainId: number) => `/registry/${id}/${chainId}/updateMetadata`,
    CREATE: "/registry/offchain/create",
    MANAGERS: (profileId: string, chainId: number) =>
      `/registry/profile/${profileId}/${chainId}/members`,
    V2: {
      CREATE: "/v2/program-registry",
      UPDATE: (programId: string) => `/v2/program-registry/${programId}`,
      APPROVE: "/v2/program-registry/approve",
      GET_BY_ID: (programId: string) => `/v2/program-registry/${programId}`,
      SEARCH: "/v2/program-registry/search",
      FILTERS: "/v2/program-registry/filters",
      GET_ALL: (params?: {
        page?: number;
        limit?: number;
        isValid?: "true" | "false" | "null" | "accepted" | "rejected" | "pending" | "all";
        offChain?: boolean;
        chainID?: number;
        name?: string;
        networks?: string;
        ecosystems?: string;
        grantTypes?: string;
        sortField?: "createdAt" | "updatedAt" | "name" | "programId";
        sortOrder?: "asc" | "desc";
        owners?: string;
      }) => {
        const queryParams = new URLSearchParams();
        if (params?.page) queryParams.set("page", params.page.toString());
        if (params?.limit) queryParams.set("limit", params.limit.toString());
        if (params?.isValid) queryParams.set("isValid", params.isValid);
        if (params?.offChain !== undefined) queryParams.set("offChain", params.offChain.toString());
        if (params?.chainID) queryParams.set("chainID", params.chainID.toString());
        if (params?.name) queryParams.set("name", params.name);
        if (params?.networks) queryParams.set("networks", params.networks);
        if (params?.ecosystems) queryParams.set("ecosystems", params.ecosystems);
        if (params?.grantTypes) queryParams.set("grantTypes", params.grantTypes);
        if (params?.sortField) queryParams.set("sortField", params.sortField);
        if (params?.sortOrder) queryParams.set("sortOrder", params.sortOrder);
        if (params?.owners) queryParams.set("owners", params.owners);
        const query = queryParams.toString();
        return `/v2/program-registry${query ? `?${query}` : ""}`;
      },
      GET_PENDING: (limit?: number, offset?: number) => {
        const params = new URLSearchParams();
        if (limit) params.set("limit", limit.toString());
        if (offset) params.set("offset", offset.toString());
        return `/v2/program-registry/pending${params.toString() ? `?${params.toString()}` : ""}`;
      },
    },
  },
  PROJECTS: {
    GET_ALL: (offset: number, limit: number, sortField: string, sortOrder: "asc" | "desc") =>
      `/projects/list?offset=${offset}&limit=${limit}${
        sortField ? `&sortField=${sortField}` : ""
      }${sortOrder ? `&sortOrder=${sortOrder}` : ""}`,
    TRACKS: (projectId: string) => `/tracks/projects/${projectId}/tracks`,
  },
  V2: {
    PROJECTS: {
      GET: (projectIdOrSlug: string) => `/v2/projects/${projectIdOrSlug}`,
      SLUG_CHECK: (slug: string) => `/v2/projects/slug/check/${slug}`,
      LIST: (limit?: number) => `/v2/projects${limit ? `?limit=${limit}` : ""}`,
      SEARCH: (query: string, limit?: number) =>
        `/v2/projects?q=${encodeURIComponent(query)}${limit ? `&limit=${limit}` : ""}`,
      /**
       * Paginated list/search with sorting support
       * Returns { payload: Project[], pagination: { ... } } when page is provided
       * When includeStats is true, includes stats for each project (grantsCount, grantMilestonesCount, roadmapItemsCount)
       * When excludeTestProjects is true, excludes projects with "test" in title
       */
      LIST_PAGINATED: (params?: {
        q?: string;
        page?: number;
        limit?: number;
        sortBy?: string;
        sortOrder?: "asc" | "desc";
        includeStats?: boolean;
        excludeTestProjects?: boolean;
        hasPayoutAddress?: boolean;
      }) => {
        const queryParams = new URLSearchParams();
        if (params?.q) queryParams.set("q", params.q);
        if (params?.page !== undefined) queryParams.set("page", params.page.toString());
        if (params?.limit !== undefined) queryParams.set("limit", params.limit.toString());
        if (params?.sortBy) queryParams.set("sortBy", params.sortBy);
        if (params?.sortOrder) queryParams.set("sortOrder", params.sortOrder);
        if (params?.includeStats) queryParams.set("includeStats", "true");
        if (params?.excludeTestProjects) queryParams.set("excludeTestProjects", "true");
        if (params?.hasPayoutAddress) queryParams.set("hasPayoutAddress", "true");
        const query = queryParams.toString();
        return `/v2/projects${query ? `?${query}` : ""}`;
      },
      GRANTS: (projectIdOrSlug: string) => `/v2/projects/${projectIdOrSlug}/grants`,
      GRANT_MILESTONES: (projectUid: string, programId: string) =>
        `/v2/projects/${projectUid}/grants/${programId}/milestones`,
      UPDATES: (projectIdOrSlug: string) => `/v2/projects/${projectIdOrSlug}/updates`,
      MILESTONES: (projectIdOrSlug: string) => `/v2/projects/${projectIdOrSlug}/milestones`,
    },
    APPLICATIONS: {
      BY_PROJECT_UID: (projectUID: string, programId?: string) =>
        `/v2/funding-applications/project/${projectUID}${
          programId ? `?programId=${encodeURIComponent(programId)}` : ""
        }`,
      COMMENTS: (applicationId: string) => `/v2/applications/${applicationId}/comments`,
      REVIEWER_COMMENTS: (referenceNumber: string) =>
        `/v2/applications/${referenceNumber}/reviewer-comments`,
      REVIEWER_COMMENT: (referenceNumber: string, commentId: string) =>
        `/v2/applications/${referenceNumber}/reviewer-comments/${commentId}`,
      REVIEWER_RECOMMENDATIONS: "/v2/reviewer-recommendations",
      DELETE: (referenceNumber: string) => `/v2/funding-applications/${referenceNumber}`,
    },
    SEARCH: (query: string, limit: number = 10) =>
      `/v2/search?q=${encodeURIComponent(query)}&limit=${limit}`,
    FUNDING_DETAILS: (programId: string, chainId: number) =>
      `/v2/program/funding-details?programId=${programId}&chainId=${chainId}`,
    COMMUNITY_PROGRAM_METRICS: (communityIdOrSlug: string) =>
      `/v2/communities/${communityIdOrSlug}/metrics`,
    FUNDING_PROGRAMS: {
      BY_COMMUNITY: (communityId: string) => `/v2/funding-program-configs/community/${communityId}`,
      BY_COMMUNITY_ACTIVE: (communityId: string, limit = 100) =>
        `/v2/funding-program-configs/community/${communityId}?status=active&limit=${limit}`,
      GET: (programId: string) => `/v2/funding-program-configs/${programId}`,
      LIST: (community?: string) =>
        `/v2/funding-program-configs${community ? `?community=${community}` : ""}`,
      ENABLED: () => `/v2/funding-program-configs/enabled`,
      REVIEWERS: (programId: string) => `/v2/funding-program-configs/${programId}/reviewers`,
      CHECK_PERMISSION: (programId: string, action?: string) => {
        const params = new URLSearchParams();
        if (action) params.append("action", action);
        return `/v2/funding-program-configs/${programId}/check-permission?${params.toString()}`;
      },
      MY_REVIEWER_PROGRAMS: () => `/v2/funding-program-configs/my-reviewer-programs`,
      PROMPTS: {
        GET: (programId: string) => `/v2/funding-program-configs/${programId}/prompts`,
        SAVE: (programId: string, promptType: "external" | "internal") =>
          `/v2/funding-program-configs/${programId}/prompts/${promptType}`,
        TEST: (programId: string, promptType: "external" | "internal") =>
          `/v2/funding-program-configs/${programId}/prompts/${promptType}/test`,
        BULK_EVALUATE: (programId: string) =>
          `/v2/funding-program-configs/${programId}/evaluate-all`,
        JOB_STATUS: (programId: string, jobId: string) =>
          `/v2/funding-program-configs/${programId}/evaluate-all/${jobId}`,
      },
    },
    FUNDING_APPLICATIONS: {
      GET: (applicationId: string) => `/v2/funding-applications/${applicationId}`,
      BY_PROGRAM: (programId: string) => `/v2/funding-applications/program/${programId}`,
      BY_EMAIL: (programId: string, email: string) =>
        `/v2/funding-applications/program/${programId}/by-email?email=${encodeURIComponent(email)}`,
      STATISTICS: (programId: string) => `/v2/funding-applications/program/${programId}/statistics`,
      EXPORT: (programId: string) => `/v2/funding-applications/program/${programId}/export`,
      ADMIN_EXPORT: (programId: string) => `/v2/funding-applications/admin/${programId}/export`,
      VERSIONS_TIMELINE: (referenceNumber: string) =>
        `/v2/funding-applications/${referenceNumber}/versions/timeline`,
      REVIEWERS: (applicationId: string) => `/v2/funding-applications/${applicationId}/reviewers`,
      ACCESS: (referenceNumber: string) => `/v2/funding-applications/${referenceNumber}/access`,
      TRACK_RECORD: (referenceNumber: string) =>
        `/v2/funding-applications/${referenceNumber}/track-record`,
      MY_APPLICATIONS: (params: {
        communitySlug: string;
        programId?: string;
        page?: number;
        limit?: number;
      }) => {
        const qs = new URLSearchParams();
        qs.set("communitySlug", params.communitySlug);
        if (params.programId) qs.set("programId", params.programId);
        if (params.page !== undefined) qs.set("page", String(params.page));
        if (params.limit !== undefined) qs.set("limit", String(params.limit));
        return `/v2/funding-applications/user/my-applications?${qs.toString()}`;
      },
      INVOICE_CONFIG: (referenceNumber: string) =>
        `/v2/funding-applications/${referenceNumber}/invoice-config`,
      MILESTONE_EVALUATION: (referenceNumber: string, milestoneTitle: string) =>
        `/v2/funding-applications/${referenceNumber}/milestones/${encodeURIComponent(milestoneTitle)}/evaluation`,
      GRANTEE_CONTACTS: (referenceNumber: string) =>
        `/v2/funding-applications/${referenceNumber}/grantee-contacts`,
      REVIEWER_INBOX: (communityId: string, qs?: string) =>
        `/v2/funding-applications/community/${communityId}/reviewer-inbox${qs ? `?${qs}` : ""}`,
    },
    // Admin milestone queue detail: lifecycle timeline + follow-up action items.
    MILESTONE_ACTION_ITEMS: {
      PROJECT_OPTIONS: (communityId: string, qs?: string) =>
        `/v2/milestone-action-items/${communityId}/projects${qs ? `?${qs}` : ""}`,
      COMMUNITY_LIST: (communityId: string, qs?: string) =>
        `/v2/milestone-action-items/${communityId}/items${qs ? `?${qs}` : ""}`,
      TIMELINE: (communityId: string, milestoneUid: string) =>
        `/v2/milestone-action-items/${communityId}/milestones/${milestoneUid}/timeline`,
      LIST: (communityId: string, milestoneUid: string) =>
        `/v2/milestone-action-items/${communityId}/milestones/${milestoneUid}/items`,
      CREATE: (communityId: string, milestoneUid: string) =>
        `/v2/milestone-action-items/${communityId}/milestones/${milestoneUid}/items`,
      APPLICATION_LIST: (communityId: string, referenceNumber: string) =>
        `/v2/milestone-action-items/${communityId}/applications/${referenceNumber}/items`,
      APPLICATION_CREATE: (communityId: string, referenceNumber: string) =>
        `/v2/milestone-action-items/${communityId}/applications/${referenceNumber}/items`,
      MILESTONE_SUMMARY: (communityId: string, milestoneUid: string, qs?: string) =>
        `/v2/milestone-action-items/${communityId}/milestones/${milestoneUid}/summary${qs ? `?${qs}` : ""}`,
      APPLICATION_SUMMARY: (communityId: string, referenceNumber: string, qs?: string) =>
        `/v2/milestone-action-items/${communityId}/applications/${referenceNumber}/summary${qs ? `?${qs}` : ""}`,
      UPDATE: (communityId: string, id: string) =>
        `/v2/milestone-action-items/${communityId}/items/${id}`,
      DELETE: (communityId: string, id: string) =>
        `/v2/milestone-action-items/${communityId}/items/${id}`,
      FOLLOW_UP_SUGGEST: (communityId: string, id: string) =>
        `/v2/milestone-action-items/${communityId}/items/${id}/follow-up/suggest`,
      FOLLOW_UP_TARGETS: (communityId: string, id: string) =>
        `/v2/milestone-action-items/${communityId}/items/${id}/follow-up/targets`,
      FOLLOW_UP_WORKSPACES: (communityId: string, id: string) =>
        `/v2/milestone-action-items/${communityId}/items/${id}/follow-up/workspaces`,
      FOLLOW_UP_CHANNELS: (communityId: string, id: string, qs: string) =>
        `/v2/milestone-action-items/${communityId}/items/${id}/follow-up/channels?${qs}`,
      FOLLOW_UP_MEMBERS: (communityId: string, id: string, qs: string) =>
        `/v2/milestone-action-items/${communityId}/items/${id}/follow-up/members?${qs}`,
      DRAFT_FOLLOW_UP_SUGGEST: (communityId: string) =>
        `/v2/milestone-action-items/${communityId}/follow-up/suggest`,
      DRAFT_FOLLOW_UP_WORKSPACES: (communityId: string) =>
        `/v2/milestone-action-items/${communityId}/follow-up/workspaces`,
      DRAFT_FOLLOW_UP_CHANNELS: (communityId: string, qs: string) =>
        `/v2/milestone-action-items/${communityId}/follow-up/channels?${qs}`,
      DRAFT_FOLLOW_UP_MEMBERS: (communityId: string, qs: string) =>
        `/v2/milestone-action-items/${communityId}/follow-up/members?${qs}`,
    },
    EMAIL_MIGRATION: {
      GET: "/v2/user/email-migration",
      SEND_CODE: "/v2/user/email-migration/code",
      VERIFY: "/v2/user/email-migration/verify",
      START: "/v2/user/email-migration/start",
    },
    COMMUNITY_USERS: {
      LIST: (communityId: string) => `/v2/communities/${communityId}/users`,
      START_SHADOW: (communityId: string, address: string) =>
        `/v2/communities/${communityId}/users/${address}/shadow-sessions`,
      END_SHADOW: () => `/v2/shadow-sessions/current`,
    },
    AUTH: {
      PERMISSIONS: (params?: {
        communityId?: string;
        programId?: string;
        applicationId?: string;
        milestoneId?: string;
        projectId?: string;
        chainId?: number;
      }) => {
        const queryParams = new URLSearchParams();
        for (const [key, value] of Object.entries(params ?? {})) {
          if (value !== undefined && value !== "") queryParams.set(key, String(value));
        }
        return `/v2/auth/permissions${queryParams.toString() ? `?${queryParams}` : ""}`;
      },
    },
    USER: {
      PERMISSIONS: (resource?: string) => {
        const params = new URLSearchParams();
        if (resource) params.append("resource", resource);
        return `/v2/user/permissions?${params.toString()}`;
      },
      ADMIN_COMMUNITIES: () => `/v2/user/communities/admin`,
      PROJECTS: (page?: number, limit?: number) => {
        const params = new URLSearchParams();
        if (page !== undefined) params.set("page", page.toString());
        if (limit !== undefined) params.set("limit", limit.toString());
        return `/v2/user/projects${params.toString() ? `?${params.toString()}` : ""}`;
      },
    },
    MILESTONE_REVIEWERS: {
      LIST: (programId: string) => `/v2/programs/${programId}/milestone-reviewers`,
    },
    COMMUNITIES: {
      REVIEWERS: (communityUID: string) => `/v2/communities/${communityUID}/reviewers`,
      REVIEWER_PROGRAMS: (communityUID: string) =>
        `/v2/communities/${communityUID}/reviewer-programs`,
      PROGRAMS: (uidOrSlug: string) => `/v2/communities/${uidOrSlug}/programs`,
    },
    REGISTRY: {
      GET_ALL: "/v2/program-registry/search",
      GET_BY_ID: (programId: string) => `/v2/program-registry/${programId}`,
      GET_FILTERS: "/v2/program-registry/filters",
      GET_TYPES: "/v2/program-registry/types",
    },
    TRACKS: {
      LIST: (communityUID: string, includeArchived?: boolean) => {
        const params = new URLSearchParams({ communityUID });
        if (includeArchived) params.set("includeArchived", "true");
        return `/v2/tracks?${params.toString()}`;
      },
      BY_ID: (id: string) => `/v2/tracks/${id}`,
      CREATE: () => `/v2/tracks`,
      UPDATE: (id: string) => `/v2/tracks/${id}`,
      ARCHIVE: (id: string) => `/v2/tracks/${id}`,
      PROGRAM_TRACKS: (programId: string) => `/v2/programs/${programId}/tracks`,
      ASSIGN_TO_PROGRAM: (programId: string) => `/v2/programs/${programId}/tracks`,
      UNASSIGN_FROM_PROGRAM: (programId: string, trackId: string) =>
        `/v2/programs/${programId}/tracks/${trackId}`,
      PROJECT_TRACKS: (projectId: string, programId: string) =>
        `/v2/projects/${projectId}/programs/${programId}/tracks`,
      ASSIGN_TO_PROJECT: (projectId: string) => `/v2/projects/${projectId}/tracks`,
      UNASSIGN_FROM_PROJECT: (programId: string, projectId: string) =>
        `/v2/programs/${programId}/projects/${projectId}/tracks`,
      PROJECTS_BY_TRACK: (communityId: string, programId: string, trackId?: string) => {
        const base = `/v2/communities/${communityId}/programs/${programId}/projects`;
        return trackId ? `${base}?trackId=${trackId}` : base;
      },
    },
    PAYOUTS: {
      CREATE: "/v2/payouts/disburse",
      RECORD_PAYMENT: "/v2/payouts/record-payment",
      RECORD_SAFE_TX: (disbursementId: string) => `/v2/payouts/${disbursementId}/record-safe-tx`,
      GRANT_HISTORY: (grantUID: string, page?: number, limit?: number) => {
        const params = new URLSearchParams();
        if (page) params.set("page", page.toString());
        if (limit) params.set("limit", limit.toString());
        const query = params.toString();
        return `/v2/payouts/grant/${grantUID}/history${query ? `?${query}` : ""}`;
      },
      GRANT_TOTAL_DISBURSED: (grantUID: string) => `/v2/payouts/grant/${grantUID}/total-disbursed`,
      COMMUNITY_PENDING: (communityUID: string, page?: number, limit?: number) => {
        const params = new URLSearchParams();
        if (page) params.set("page", page.toString());
        if (limit) params.set("limit", limit.toString());
        const query = params.toString();
        return `/v2/payouts/community/${communityUID}/pending${query ? `?${query}` : ""}`;
      },
      DELETE_BY_MILESTONE: (grantUID: string) => `/v2/payouts/grant/${grantUID}/milestone`,
      UPDATE_STATUS: (disbursementId: string) => `/v2/payouts/${disbursementId}/status`,
      SAFE_AWAITING: (safeAddress: string, page?: number, limit?: number) => {
        const params = new URLSearchParams();
        if (page) params.set("page", page.toString());
        if (limit) params.set("limit", limit.toString());
        const query = params.toString();
        return `/v2/payouts/safe/${safeAddress}/awaiting${query ? `?${query}` : ""}`;
      },
      COMMUNITY_RECENT: (communityUID: string, page?: number, limit?: number, status?: string) => {
        const params = new URLSearchParams();
        if (page) params.set("page", page.toString());
        if (limit) params.set("limit", limit.toString());
        if (status) params.set("status", status);
        const query = params.toString();
        return `/v2/payouts/community/${communityUID}/recent${query ? `?${query}` : ""}`;
      },
      COMMUNITY_PAYOUTS: (
        communityUID: string,
        options?: {
          page?: number;
          limit?: number;
          programId?: string;
          status?: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";
          agreementStatus?: "signed" | "not_signed";
          invoiceStatus?: "all_received" | "needs_invoices" | "has_invoices";
          search?: string;
          sortBy?:
            | "project_title"
            | "grant_title"
            | "payout_amount"
            | "disbursed_amount"
            | "status";
          sortOrder?: "asc" | "desc";
        }
      ) => {
        const params = new URLSearchParams();
        if (options?.page) params.set("page", options.page.toString());
        if (options?.limit) params.set("limit", options.limit.toString());
        if (options?.programId) params.set("programId", options.programId);
        if (options?.status) params.set("status", options.status);
        if (options?.agreementStatus) params.set("agreementStatus", options.agreementStatus);
        if (options?.invoiceStatus) params.set("invoiceStatus", options.invoiceStatus);
        if (options?.search) params.set("search", options.search);
        if (options?.sortBy) params.set("sortBy", options.sortBy);
        if (options?.sortOrder) params.set("sortOrder", options.sortOrder);
        const query = params.toString();
        return `/v2/communities/${communityUID}/payouts${query ? `?${query}` : ""}`;
      },
      COMMUNITY_PAYOUTS_PUBLIC: (
        communityUID: string,
        options?: {
          page?: number;
          limit?: number;
          programId?: string;
          status?: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";
          agreementStatus?: "signed" | "not_signed";
          invoiceStatus?: "all_received" | "needs_invoices" | "has_invoices";
          search?: string;
          sortBy?:
            | "project_title"
            | "grant_title"
            | "payout_amount"
            | "disbursed_amount"
            | "status";
          sortOrder?: "asc" | "desc";
        }
      ) => {
        const params = new URLSearchParams();
        if (options?.page) params.set("page", options.page.toString());
        if (options?.limit) params.set("limit", options.limit.toString());
        if (options?.programId) params.set("programId", options.programId);
        if (options?.status) params.set("status", options.status);
        if (options?.agreementStatus) params.set("agreementStatus", options.agreementStatus);
        if (options?.invoiceStatus) params.set("invoiceStatus", options.invoiceStatus);
        if (options?.search) params.set("search", options.search);
        if (options?.sortBy) params.set("sortBy", options.sortBy);
        if (options?.sortOrder) params.set("sortOrder", options.sortOrder);
        const query = params.toString();
        return `/v2/communities/${communityUID}/payouts/public${query ? `?${query}` : ""}`;
      },
    },
    PAYOUT_CONFIG: {
      SAVE: "/v2/payout-config",
      VALIDATE_BULK_IMPORT: "/v2/payout-config/bulk-import/validate",
      BY_COMMUNITY: (communityUID: string) => `/v2/payout-config/community/${communityUID}`,
      BY_COMMUNITY_PUBLIC: (communityUID: string) =>
        `/v2/payout-config/community/${communityUID}/public`,
      BY_GRANT: (grantUID: string) => `/v2/payout-config/grant/${grantUID}`,
      BY_GRANT_PUBLIC: (grantUID: string) => `/v2/payout-config/grant/${grantUID}/public`,
      DELETE: (grantUID: string) => `/v2/payout-config/grant/${grantUID}`,
      UPDATE_LINE_ITEM: (grantUID: string, allocationId: string) =>
        `/v2/payout-config/grant/${grantUID}/line-items/${allocationId}`,
      DELETE_LINE_ITEM: (grantUID: string, allocationId: string) =>
        `/v2/payout-config/grant/${grantUID}/line-items/${allocationId}`,
    },
    GRANT_AGREEMENTS: {
      TOGGLE: (grantUID: string) => `/v2/grant-agreements/${grantUID}`,
      BY_GRANT: (grantUID: string) => `/v2/grant-agreements/${grantUID}`,
    },
    MILESTONE_INVOICES: {
      BATCH_SAVE: (grantUID: string) => `/v2/milestone-invoices/${grantUID}`,
      BY_GRANT: (grantUID: string) => `/v2/milestone-invoices/grant/${grantUID}`,
      PRESIGNED_URL: () => `/v2/milestone-invoices/presigned`,
      DOWNLOAD: (grantUID: string, key: string) =>
        `/v2/milestone-invoices/download?grantUID=${encodeURIComponent(grantUID)}&key=${encodeURIComponent(key)}`,
      GRANTEE_PRESIGNED: () => `/v2/milestone-invoices/grantee/presigned`,
      UPDATE_PAYMENT_STATUS: (grantUID: string) =>
        `/v2/milestone-invoices/${grantUID}/payment-status`,
    },
    GRANTS: {
      INVOICE_REQUIREMENT: (grantUID: string) => `/v2/grants/${grantUID}/invoice-requirement`,
      INVOICE_SUBMIT: (grantUID: string) => `/v2/grants/${grantUID}/invoice`,
      INVOICE_DOWNLOAD: (grantUID: string, key: string) =>
        `/v2/grants/${grantUID}/invoice/download?key=${encodeURIComponent(key)}`,
    },
  },
  PROGRAMS: {
    FINANCIALS: (programId: string, page?: number, limit?: number) => {
      const params = new URLSearchParams();
      if (page) params.set("page", page.toString());
      if (limit) params.set("limit", limit.toString());
      const query = params.toString();
      return `/v2/programs/${programId}/financials${query ? `?${query}` : ""}`;
    },
  },
  PROJECT: {
    EXTERNAL: {
      UPDATE: (projectUID: string) => `/projects/${projectUID}/external/update`,
    },
    CONTRACTS: {
      CHECK_ADDRESS: () => `/v2/projects/contracts/address-availability`,
    },
    SUBSCRIBE: (projectId: Hex) => `/projects/${projectId}/subscribe`,
    FEED: (projectIdOrSlug: string) => `/projects/${projectIdOrSlug}/feed`,
    IMPACTS: (projectIdOrSlug: string) => `/projects/${projectIdOrSlug}/impacts`, // TEMP: V1 bridge pending gap-indexer#2178; move back to V2.PROJECTS.IMPACTS (/v2/projects/:id/impacts) once shipped
    FUNDEDBY: (address: string) => `/projects/fundedby/${address}`,
    GRANTS_GENIE: (projectId: string) => `/projects/${projectId}/grants-genie`,
    REQUEST_INTRO: (projectIdOrSlug: string) => `/projects/requestintro/${projectIdOrSlug}`,
    ENDORSEMENT: {
      NOTIFY: (projectIdOrSlug: string) => `/projects/${projectIdOrSlug}/endorsements/notify`,
    },
    ALL_REPORT: (offset: number, limit: number) =>
      `/projects/report?offset=${offset}&limit=${limit}`,
    REVOKE_ATTESTATION: (attestationUID: string | `0x${string}`, chainId: number) =>
      `/attestations/revoke/${attestationUID}/${chainId}`,
    INVITATION: {
      NEW_CODE: (projectIdOrSlug: string) => `/projects/${projectIdOrSlug}/add-invite-link`,
      REVOKE_CODE: (projectIdOrSlug: string, code: string) =>
        `/projects/${projectIdOrSlug}/revoke-invite-link/${code}`,
      ACCEPT_LINK: (projectIdOrSlug: string) => `/projects/${projectIdOrSlug}/accept-invite-link`,
      GET_LINKS: (projectIdOrSlug: string) => `/projects/${projectIdOrSlug}/get-invite-link`,
      CHECK_CODE: (projectIdOrSlug: string, hash: string) =>
        `/projects/${projectIdOrSlug}/validate-invite-link/${hash}`,
    },
    CATEGORIES: {
      UPDATE: (projectUID: string) => `/projects/${projectUID}/update/categories`,
    },
    REGIONS: {
      UPDATE: (projectUID: string) => `/v2/projects/${projectUID}/regions`,
      GET: (projectUID: string) => `/projects/${projectUID}/regions`,
    },
    IMPACT_INDICATORS: {
      SEND: (projectUID: string) => `/projects/${projectUID}/indicators/data`,
    },
    CHAIN_PAYOUT_ADDRESS: {
      UPDATE: (projectId: string) => `/v2/projects/${projectId}/chain-payout-address`,
    },
    LOGOS: {
      PRESIGNED_URL: () => `/v2/projects/logos/presigned`,
      PROMOTE_TO_PERMANENT: () => `/v2/projects/logos/promote-to-permanent`,
    },
  },
  MILESTONE: {
    IMPACT_INDICATORS: {
      SEND: (milestoneUID: string) => `/grants/milestones/${milestoneUID}/indicators/data`,
    },
    EVALUATION: (milestoneUID: string) => `/v2/milestones/${milestoneUID}/evaluation`,
    ON_CHAIN_EDIT: (milestoneUID: string) => `/v2/milestones/${milestoneUID}/on-chain-edit`,
    ON_CHAIN_DELETE: (milestoneUID: string) => `/v2/milestones/${milestoneUID}/on-chain-delete`,
  },
  CATEGORIES: {
    CREATE: (idOrSlug: string) => `/categories/create/${idOrSlug}`,
    IMPACT_SEGMENTS: {
      CREATE_OR_UPDATE: (categoryId: string) => `/categories/${categoryId}/impact-segments`,
      DELETE: (categoryId: string) => `/categories/${categoryId}/impact-segments`,
    },
  },
  REGIONS: {
    CREATE: (communityId: string) => `/v2/communities/${communityId}/regions`,
    UPDATE: (communityId: string, regionId: string) =>
      `/v2/communities/${communityId}/regions/${regionId}`,
    DELETE: (communityId: string, regionId: string) =>
      `/v2/communities/${communityId}/regions/${regionId}`,
    GET_BY_ID: (regionId: string) => `/v2/regions/${regionId}`,
  },
  INDICATORS: {
    UNLINKED: (search?: string) => {
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      const query = params.toString();
      return `/v2/indicators/unlinked${query ? `?${query}` : ""}`;
    },
    V2: {
      CREATE_OR_UPDATE: () => `/v2/indicators`,
      DELETE: (indicatorId: string) => `/v2/indicators/${indicatorId}`,
      LIST: (params?: {
        communityUID?: string;
        programId?: number;
        chainId?: number;
        syncType?: "auto" | "manual";
        page?: number;
        limit?: number;
      }) => {
        const queryParams = new URLSearchParams();
        if (params?.communityUID) queryParams.set("communityUID", params.communityUID);
        if (params?.programId) queryParams.set("programId", params.programId.toString());
        if (params?.chainId !== undefined) queryParams.set("chainId", params.chainId.toString());
        if (params?.syncType) queryParams.set("syncType", params.syncType);
        if (params?.page) queryParams.set("page", params.page.toString());
        if (params?.limit) queryParams.set("limit", params.limit.toString());
        const query = queryParams.toString();
        return `/v2/indicators${query ? `?${query}` : ""}`;
      },
      GET_BY_ID: (indicatorId: string) => `/v2/indicators/${indicatorId}`,
      DATAPOINTS: (
        indicatorId: string,
        params?: {
          projectUID?: string;
          startDate?: string;
          endDate?: string;
          period?: string;
          source?: string;
          page?: number;
          limit?: number;
        }
      ) => {
        const queryParams = new URLSearchParams();
        if (params?.projectUID) queryParams.set("projectUID", params.projectUID);
        if (params?.startDate) queryParams.set("startDate", params.startDate);
        if (params?.endDate) queryParams.set("endDate", params.endDate);
        if (params?.period) queryParams.set("period", params.period);
        if (params?.source) queryParams.set("source", params.source);
        if (params?.page) queryParams.set("page", params.page.toString());
        if (params?.limit) queryParams.set("limit", params.limit.toString());
        const query = queryParams.toString();
        return `/v2/indicators/${indicatorId}/datapoints${query ? `?${query}` : ""}`;
      },
      PROJECT_INDICATORS: (
        projectUID: string,
        params?: {
          indicatorIds?: string;
          startDate?: string;
          endDate?: string;
          period?: string;
        }
      ) => {
        const queryParams = new URLSearchParams();
        if (params?.indicatorIds) queryParams.set("indicatorIds", params.indicatorIds);
        if (params?.startDate) queryParams.set("startDate", params.startDate);
        if (params?.endDate) queryParams.set("endDate", params.endDate);
        if (params?.period) queryParams.set("period", params.period);
        const query = queryParams.toString();
        return `/v2/indicators/projects/${projectUID}${query ? `?${query}` : ""}`;
      },
      DASHBOARD_METRICS: (
        projectUID: string,
        params?: { period?: "30d" | "90d" | "180d" | "1y" }
      ) => {
        const queryParams = new URLSearchParams();
        if (params?.period) queryParams.set("period", params.period);
        const query = queryParams.toString();
        return `/v2/indicators/projects/${projectUID}/dashboard-metrics${query ? `?${query}` : ""}`;
      },
      MILESTONE_INDICATORS: (milestoneUID: string) => `/v2/indicators/milestones/${milestoneUID}`,
      COMMUNITY_AGGREGATE: (
        communityUID: string,
        params?: {
          indicatorIds?: string;
          programId?: number;
          projectUID?: string;
          startDate?: string;
          endDate?: string;
          granularity?: "weekly" | "monthly";
        }
      ) => {
        const queryParams = new URLSearchParams();
        if (params?.indicatorIds) queryParams.set("indicatorIds", params.indicatorIds);
        if (params?.programId) queryParams.set("programId", params.programId.toString());
        if (params?.projectUID) queryParams.set("projectUID", params.projectUID);
        if (params?.startDate) queryParams.set("startDate", params.startDate);
        if (params?.endDate) queryParams.set("endDate", params.endDate);
        if (params?.granularity) queryParams.set("granularity", params.granularity);
        const query = queryParams.toString();
        return `/v2/indicators/communities/${communityUID}/aggregate${query ? `?${query}` : ""}`;
      },
    },
  },
  COMMUNITY: {
    LIST: ({ page, limit, includeStats }: { page: number; limit: number; includeStats: boolean }) =>
      `/v2/communities/?page=${page}&limit=${limit}&includeStats=${includeStats}`,
    CATEGORIES: (idOrSlug: string) => `/communities/${idOrSlug}/categories`,
    REGIONS: (idOrSlug: string) => `/v2/communities/${idOrSlug}/regions`,
    V2: {
      GET: (slug: string) => `/v2/communities/${slug}`,
      SLUG_CHECK: (slug: string) => `/v2/communities/slug/check/${slug}`,
      GRANTS: (slug: string) => `/v2/communities/${slug}/grants`,
      STATS: (slug: string) => `/v2/communities/${slug}/stats`,
      IMPACT: (slug: string, params?: { programId?: string; projectId?: string }) => {
        const queryParams = new URLSearchParams();
        if (params?.programId) queryParams.set("programId", params.programId);
        if (params?.projectId) queryParams.set("projectId", params.projectId);
        const query = queryParams.toString();
        return `/v2/communities/${slug}/impact${query ? `?${query}` : ""}`;
      },
      IMPACT_SEGMENTS: (communityUID: string) => `/v2/impact-segments/${communityUID}`,
      INDICATORS: {
        AGGREGATED: (
          indicatorIds: string,
          communityUID: string,
          programId?: string,
          projectUID?: string,
          startDate?: string,
          endDate?: string
        ) => {
          const params = new URLSearchParams({
            indicatorIds,
            communityUID,
          });

          if (programId) params.append("programId", programId);
          if (projectUID) params.append("projectUID", projectUID);
          if (startDate) params.append("startDate", startDate);
          if (endDate) params.append("endDate", endDate);

          return `/v2/indicators/aggregate?${params.toString()}`;
        },
      },
      COMMUNITY_METRICS: (
        communityIdOrSlug: string,
        params?: { startDate?: string; endDate?: string; metricNames?: string }
      ) => {
        const urlParams = new URLSearchParams();
        if (params?.startDate) urlParams.append("startDate", params.startDate);
        if (params?.endDate) urlParams.append("endDate", params.endDate);
        if (params?.metricNames) urlParams.append("metricNames", params.metricNames);
        const queryString = urlParams.toString();
        return `/v2/communities/${communityIdOrSlug}/community-metrics${queryString ? `?${queryString}` : ""}`;
      },
      PROJECTS: (
        slug: string,
        {
          page,
          limit,
          sortBy,
          categories,
          status,
          selectedProgramId,
          selectedTrackIds,
        }: {
          page?: number;
          limit?: number;
          sortBy?: string;
          categories?: string;
          status?: string;
          selectedProgramId?: string;
          selectedTrackIds?: string[];
        } = {}
      ) => {
        const params = new URLSearchParams();
        if (page !== undefined) params.set("page", page.toString());
        if (limit !== undefined) params.set("limit", limit.toString());
        if (sortBy) params.set("sortBy", sortBy);
        if (categories) params.set("categories", categories);
        if (status) params.set("status", status);
        if (selectedProgramId) params.set("programIds", selectedProgramId);
        if (selectedTrackIds?.length) params.set("trackIds", selectedTrackIds.join(","));
        const queryString = params.toString();
        return `/v2/communities/${slug}/projects${queryString ? `?${queryString}` : ""}`;
      },
    },
    SUBSCRIBE: {
      BULK: `/bulk-subscription/subscribe`,
    },
    REPORT: {
      GET: (communityIdOrSlug: string) => `/v2/communities/${communityIdOrSlug}/milestones/report`,
      PENDING_VERIFICATION: (communityIdOrSlug: string) =>
        `/v2/communities/${communityIdOrSlug}/milestones/pending-verification`,
    },
    ALL_PROGRAMS_IMPACT_AGGREGATE: (communityIdOrSlug: string) =>
      `/communities/${communityIdOrSlug}/programs/impact-aggregate`,
    PROJECT_DISCOVERY: (communityIdOrSlug: string) =>
      `/communities/${communityIdOrSlug}/impact-discovery`,
    GRANTS: (
      communityIdOrSlug: string,
      {
        page,
        pageLimit,
        status,
        sort,
        categories,
        selectedProgramId,
        download,
        selectedTrackIds,
      }: {
        page?: number;
        pageLimit?: number;
        status?: string;
        sort?: string;
        categories?: string;
        selectedProgramId?: string;
        download?: boolean;
        selectedTrackIds?: string[];
      }
    ) =>
      `/v2/communities/${communityIdOrSlug}/grants?${
        page || page === 0 ? `&page=${page}` : ""
      }${pageLimit ? `&pageLimit=${pageLimit}` : ""}${
        status ? `&status=${status}` : ""
      }${sort ? `&sort=${sort}` : ""}${
        categories ? `&categories=${categories}` : ""
      }${selectedProgramId ? `&selectedProgramIds=${selectedProgramId}` : ""}${
        download ? `&download=${download}` : ""
      }${selectedTrackIds ? `&selectedTrackIds=${selectedTrackIds}` : ""}`,
    STATS: (communityIdOrSlug: string) => `/communities/${communityIdOrSlug}/stats`,
    PAGE_HEADER_STATS: (communityIdOrSlug: string) =>
      `/communities/${communityIdOrSlug}/page-header-stats`,
    GLOBAL_STATS: () => `/v2/communities/stats`,
    ADMINS_BATCH: () => `/communities/admins/batch`,
    ADMINS: (communityIdOrSlug: string) => `/communities/${communityIdOrSlug}/admins`,
    ENLIST_ADMIN: (communityIdOrSlug: string) => `/v2/communities/${communityIdOrSlug}/admins`,
    BATCH_UPDATE: (idOrSlug: string) => `/communities/${idOrSlug}/batch-update`,
    PROJECT_UPDATES: (communityIdOrSlug: string) =>
      `/v2/communities/${communityIdOrSlug}/project-updates`,
    CONFIG: {
      GET: (slug: string) => `/v2/community-configs/${slug}`,
      UPDATE: (slug: string) => `/v2/community-configs/${slug}`,
      TELEGRAM_PAIR_START: (slug: string) => `/v2/community-configs/${slug}/telegram-pair/start`,
      TELEGRAM_PAIR_VERIFY: (slug: string) => `/v2/community-configs/${slug}/telegram-pair/verify`,
    },
  },
  GRANTS: {
    EXTERNAL_ADDRESS: {
      UPDATE: (grantUID: string) => `/grants/${grantUID}/external/update`,
    },
  },
  GAP: {
    STATS: `/attestations/stats`,
    WEEKLY_ACTIVE_USERS: `/attestations/wau`,
    GLOBAL_COUNT: `/attestations/global-count`,
  },
  SUBSCRIPTION: {
    GET: (projectIdOrSlug: string) => `/projects/${projectIdOrSlug}/contacts`,
    CREATE: (idOrSlug: string) => `/projects/${idOrSlug}/add/contact`,
    UPDATE: (idOrSlug: string, contactId: string) =>
      `/projects/${idOrSlug}/update/contact/${contactId}`,
    DELETE: (idOrSlug: string) => `/projects/${idOrSlug}/delete/contact`,
  },
  API_KEYS: {
    GET: "/v2/user/api-keys",
    CREATE: "/v2/user/api-keys",
    REVOKE: "/v2/user/api-keys",
  },
  KYC: {
    GET_STATUS: (projectUID: string, communityUID: string) =>
      `/v2/projects/${projectUID}/communities/${communityUID}/kyc-status`,
    GET_STATUS_BY_APP_REF: (referenceNumber: string) =>
      `/v2/funding-applications/${referenceNumber}/kyc-status`,
    GET_CONFIG: (communityIdOrSlug: string) => `/v2/communities/${communityIdOrSlug}/kyc-config`,
    GET_BATCH_STATUSES: (communityIdOrSlug: string) =>
      `/v2/communities/${communityIdOrSlug}/kyc/batch-status/by-project-uid`,
    GET_BATCH_STATUSES_PUBLIC: (communityIdOrSlug: string) =>
      `/v2/communities/${communityIdOrSlug}/kyc/batch-status/by-project-uid/public`,
    GET_BATCH_STATUSES_BY_APP_REF: (communityIdOrSlug: string) =>
      `/v2/communities/${communityIdOrSlug}/kyc/batch-status/by-application-reference`,
    GET_FORM_URL: (communityIdOrSlug: string) =>
      `/v2/communities/${communityIdOrSlug}/kyc-form-url`,
    SET_APPLICABILITY: "/v2/admin/kyc/applicability",
  },
  NOTIFICATION_CONFIG: {
    TEST_CONFIG: (communityIdOrSlug: string) =>
      `/v2/communities/${communityIdOrSlug}/notification-config/test`,
  },
  SLACK_OAUTH: {
    // Workspace
    WORKSPACE: (communityIdOrSlug: string) =>
      `/v2/communities/${communityIdOrSlug}/slack-oauth/workspace`,
    WORKSPACE_BY_UID: (communityIdOrSlug: string, uid: string) =>
      `/v2/communities/${communityIdOrSlug}/slack-oauth/workspace/${uid}`,
    WORKSPACE_TEST: (communityIdOrSlug: string, uid: string) =>
      `/v2/communities/${communityIdOrSlug}/slack-oauth/workspace/${uid}/test`,
    // Backend query param is named `communityId` but accepts a slug
    // OR a UID — kept for wire compatibility.
    AUTHORIZE_URL: (communityIdOrSlug: string) =>
      `/v2/slack-oauth/authorize-url?communityId=${encodeURIComponent(communityIdOrSlug)}`,
  },
  SLACK_USER_OAUTH: {
    AUTHORIZE_URL: (communityIdOrSlug: string) =>
      `/v2/slack-user-oauth/authorize-url?communityId=${encodeURIComponent(communityIdOrSlug)}`,
    CONNECTIONS: "/v2/slack-user-oauth/connections",
    CONNECTION: (teamId: string) =>
      `/v2/slack-user-oauth/connections/${encodeURIComponent(teamId)}`,
  },
  KNOWLEDGE_BASE: {
    LIST_SOURCES: (communityIdOrSlug: string) =>
      `/v2/communities/${communityIdOrSlug}/knowledge-base/sources`,
    CREATE_SOURCE: (communityIdOrSlug: string) =>
      `/v2/communities/${communityIdOrSlug}/knowledge-base/sources`,
    UPDATE_SOURCE: (communityIdOrSlug: string, sourceId: string) =>
      `/v2/communities/${communityIdOrSlug}/knowledge-base/sources/${sourceId}`,
    DELETE_SOURCE: (communityIdOrSlug: string, sourceId: string) =>
      `/v2/communities/${communityIdOrSlug}/knowledge-base/sources/${sourceId}`,
    RESYNC_SOURCE: (communityIdOrSlug: string, sourceId: string) =>
      `/v2/communities/${communityIdOrSlug}/knowledge-base/sources/${sourceId}/resync`,
  },
  USERS: {
    RESOLVE_EMAIL: `/v2/user/resolve-email`,
    PROFILES: (addresses: string) => `/v2/user/profiles?addresses=${addresses}`,
    PUBLIC_PROFILES: (addresses: string[]) =>
      `/v2/user/profiles/public?addresses=${addresses.join(",")}`,
  },
  SITEMAP: {
    COUNTS: "/v2/sitemap/counts",
    URLS: (
      kind: "projects" | "impacts" | "grants" | "milestones" | "funding-programs",
      page: number,
      pageSize: number
    ) => `/v2/sitemap?kind=${kind}&page=${page}&pageSize=${pageSize}`,
  },
  NONPROFITS: {
    // Public endpoint that accepts a website URL plus contact info from the
    // /nonprofits page form. The indexer persists the submission and emails
    // the team for follow-up.
    SUBMIT: "/v2/nonprofit-submissions/submit",
  },
  DONOR_RESEARCH: {
    ME: "/v2/donor-research/me",
    ME_COUNTERS: "/v2/donor-research/me/counters",
    HANDLES: "/v2/donor-research/handles",
    HANDLE_BY_ID: (handleId: string) => `/v2/donor-research/handles/${handleId}`,
    PERSONA: (handleId: string) => `/v2/donor-research/handles/${handleId}/persona`,
    PERSONA_REFINE: (handleId: string) => `/v2/donor-research/handles/${handleId}/persona/refine`,
    REPORTS: "/v2/donor-research/reports",
    REPORT_BY_ID: (reportId: string) => `/v2/donor-research/reports/${reportId}`,
    REPORT_CONFIG: (reportId: string) => `/v2/donor-research/reports/${reportId}/config`,
    REPORT_REORDER: (reportId: string) => `/v2/donor-research/reports/${reportId}/reorder`,
    REPORT_STREAM: (reportId: string) => `/v2/donor-research/reports/${reportId}/stream`,
    SHARE_TOKEN: (reportId: string) => `/v2/donor-research/reports/${reportId}/share-token`,
    SHARED: (token: string) => `/v2/donor-research/shared/${token}`,
    // Staff-only admin overview. Report reads use REPORT_BY_ID — the
    // endpoint grants staff an unscoped read.
    ADMIN_ADVISORS: "/v2/admin/donor-research/advisors",
  },
};
