/**
 * Pure builders that turn the dashboard's already-fetched data into bento
 * tile summaries. No hooks, no side effects — safe to call in render.
 */

import { FileText, LayoutGrid, Rocket, Users } from "lucide-react";
import pluralize from "pluralize";
import { getProjectTitle } from "@/components/FundingPlatform/helper/getProjectTitle";
import type { DashboardAdminCommunity } from "@/hooks/useDashboardAdmin";
import type { ProjectWithGrantsResponse } from "@/types/v2/project";
import type { Application, ApplicationStatus } from "@/types/whitelabel-entities";
import { PAGES } from "@/utilities/pages";
import { computeProjectPendingActions, projectPendingHref } from "../utils/pending-actions";
import type { BadgeTone, ModuleSummary, TileRow } from "./primitives";
import type { ReviewerProgramLink } from "./reviewerProgramLinks";

export function buildProjectsSummary(projects: ProjectWithGrantsResponse[]): ModuleSummary {
  const rows: TileRow[] = [...projects]
    .map((p) => ({ project: p, actions: computeProjectPendingActions(p) }))
    .sort((a, b) => b.actions.milestonesNeedingSubmission - a.actions.milestonesNeedingSubmission)
    .map(({ project, actions }) => {
      const title = project.details?.title || "Untitled project";
      const slug = project.details?.slug || project.uid;
      // Deep-link to the single grant when the pending work lives in one grant,
      // else the funding tab (all grants), else the project overview.
      const href = projectPendingHref(slug, actions);
      let badge: TileRow["badge"];
      if (actions.milestonesNeedingSubmission > 0) {
        badge = {
          tone: "orange",
          label: `${actions.milestonesNeedingSubmission} ${pluralize("milestone", actions.milestonesNeedingSubmission)} pending`,
        };
      } else if (actions.grantsInProgress > 0) {
        badge = {
          tone: "blue",
          label: `${actions.grantsInProgress} ${pluralize("grant", actions.grantsInProgress)} in progress`,
        };
      } else {
        badge = { tone: "green", label: "All caught up" };
      }
      return { icon: Rocket, imageUrl: project.details?.logoUrl, label: title, badge, href };
    });

  return { big: projects.length, rows };
}

export function buildCommunitiesSummary(communities: DashboardAdminCommunity[]): ModuleSummary {
  const rows: TileRow[] = [...communities]
    .sort((a, b) => b.pendingApplicationsCount - a.pendingApplicationsCount)
    .map((c) => ({
      icon: Users,
      imageUrl: c.logoUrl,
      label: c.name,
      // No badge when there are no pending applications — an empty state
      // shouldn't render a pill (the row just shows the community name).
      badge:
        c.pendingApplicationsCount > 0
          ? {
              tone: "amber" as BadgeTone,
              label: `${c.pendingApplicationsCount} ${pluralize("application", c.pendingApplicationsCount)}`,
            }
          : undefined,
      // The whole community row opens its funding-platform manage page.
      href: `${c.manageUrl}/funding-platform`,
    }));

  return { big: communities.length, rows };
}

// Tones mirror the platform's application status colors (see
// components/FundingPlatform/ApplicationList/applicationStatusBadge.tsx):
// pending/resubmitted → blue, under review/revision → amber, approved → green,
// rejected → red, draft → gray.
const APPLICATION_BADGE: Partial<Record<ApplicationStatus, { tone: BadgeTone; label: string }>> = {
  draft: { tone: "gray", label: "Draft" },
  pending: { tone: "blue", label: "Pending" },
  resubmitted: { tone: "blue", label: "Resubmitted" },
  under_review: { tone: "amber", label: "Under review" },
  revision_requested: { tone: "amber", label: "Revision" },
  approved: { tone: "green", label: "Approved" },
  rejected: { tone: "red", label: "Rejected" },
};

/**
 * Maps an application status to its badge tone + label. Single source of truth
 * shared by the bento tile summary and the application lists, so the two
 * never drift. Unknown statuses fall back to a gray raw-label badge.
 */
export function getApplicationBadge(status: ApplicationStatus): { tone: BadgeTone; label: string } {
  return APPLICATION_BADGE[status] ?? { tone: "gray", label: status };
}

export function buildApplicationsSummary(
  applications: Application[],
  statusCounts: Record<string, number>
): ModuleSummary {
  const total = Object.values(statusCounts).reduce((sum, count) => sum + count, 0);

  const programs = [...new Set(applications.map((a) => a.programTitle))];
  const byProgram = programs.flatMap((program) =>
    applications.filter((a) => a.programTitle === program)
  );

  const rows: TileRow[] = byProgram.map((a) => ({
    icon: FileText,
    label: getProjectTitle(a),
    group: a.programTitle || undefined,
    badge: getApplicationBadge(a.status),
    href: a.communitySlug
      ? PAGES.COMMUNITY.APPLICATION_DETAIL(a.communitySlug, a.referenceNumber)
      : undefined,
  }));

  return { big: total, rows, rowsTotal: total };
}

export function buildReviewerProgramsSummary(links: ReviewerProgramLink[]): ModuleSummary {
  return {
    big: links.length,
    rows: links.map((link) => ({
      icon: LayoutGrid,
      imageUrl: link.communityImage,
      label: link.name,
      href: link.href,
    })),
  };
}
