import type { FundingProgram } from "@/services/fundingPlatformService";
import { PAGES } from "@/utilities/pages";

export interface ReviewerProgramLink {
  key: string;
  name: string;
  communityName: string;
  communityImage?: string;
  href: string;
}

export function toReviewerProgramLinks(programs: FundingProgram[]): ReviewerProgramLink[] {
  const seen = new Set<string>();
  const links: ReviewerProgramLink[] = [];
  for (const program of programs) {
    const community = program.communitySlug || program.communityUID;
    if (!community || !program.programId) continue;
    const key = `${community}:${program.programId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    links.push({
      key,
      name: program.name || program.metadata?.title || `Program ${program.programId}`,
      communityName: program.communityName || community,
      communityImage: program.communityImage,
      href: PAGES.MANAGE.FUNDING_PLATFORM.APPLICATIONS(community, program.programId),
    });
  }
  return links.sort(
    (a, b) => a.communityName.localeCompare(b.communityName) || a.name.localeCompare(b.name)
  );
}
