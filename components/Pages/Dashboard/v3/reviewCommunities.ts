import type { DashboardAdminCommunity } from "@/hooks/useDashboardAdmin";
import type { FundingProgram } from "@/services/fundingPlatformService";
import type { Community } from "@/types/v2/community";

export interface ReviewerCommunity {
  /** Slug (preferred) or UID — the identifier RBAC + the inbox endpoint key on. */
  id: string;
  community: Community;
  programs: Array<{ id: string; name: string }>;
  isAdmin: boolean;
}

/** Build the minimal `Community` shape the reviewer inbox reads from a program. */
function toCommunity(program: FundingProgram): Community {
  return {
    uid: (program.communityUID ?? "") as `0x${string}`,
    chainID: program.chainID,
    details: {
      name: program.communityName ?? program.communitySlug ?? "Community",
      slug: program.communitySlug ?? program.communityUID ?? "",
      logoUrl: program.communityImage,
    },
  };
}

/** Build the `Community` shape the reviewer inbox reads from an admin community. */
function adminToCommunity(admin: DashboardAdminCommunity): Community {
  return {
    uid: admin.uid as `0x${string}`,
    chainID: admin.chainID,
    details: { name: admin.name, slug: admin.slug, logoUrl: admin.logoUrl },
  };
}

export function deriveReviewerCommunities(
  programs: FundingProgram[],
  adminCommunities: DashboardAdminCommunity[]
): ReviewerCommunity[] {
  const byAlias = new Map<string, ReviewerCommunity>();
  const result: ReviewerCommunity[] = [];
  const programIds = new Map<ReviewerCommunity, Set<string>>();

  const find = (ids: Array<string | undefined | null>) =>
    ids.reduce<ReviewerCommunity | undefined>(
      (found, id) => found ?? (id ? byAlias.get(id.toLowerCase()) : undefined),
      undefined
    );
  const claim = (community: Community, ids: Array<string | undefined | null>) => {
    const key = ids.find((id): id is string => !!id);
    if (!key) return undefined;
    let entry = find(ids);
    if (!entry) {
      entry = { id: key, community, programs: [], isAdmin: false };
      result.push(entry);
    }
    for (const id of ids) if (id) byAlias.set(id.toLowerCase(), entry);
    return entry;
  };

  for (const program of programs) {
    const entry = claim(toCommunity(program), [program.communitySlug, program.communityUID]);
    if (!entry) continue;
    const seen = programIds.get(entry) ?? new Set<string>();
    programIds.set(entry, seen);
    if (seen.has(program.programId)) continue;
    seen.add(program.programId);
    entry.programs.push({
      id: program.programId,
      name: program.name || program.metadata?.title || `Program ${program.programId}`,
    });
  }
  for (const admin of adminCommunities) {
    const ids = [admin.slug, admin.uid];
    const entry =
      find(ids) ??
      (admin.pendingApplicationsCount > 0 ? claim(adminToCommunity(admin), ids) : undefined);
    if (entry) entry.isAdmin = true;
  }
  return result;
}
