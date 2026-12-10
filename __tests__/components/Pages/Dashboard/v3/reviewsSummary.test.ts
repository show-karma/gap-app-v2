import { describe, expect, it } from "vitest";
import type { ModuleSummary } from "@/components/Pages/Dashboard/v3/primitives";
import { deriveReviewerCommunities } from "@/components/Pages/Dashboard/v3/reviewCommunities";
import { buildReviewsSummary } from "@/components/Pages/Dashboard/v3/summaries";
import type { DashboardAdminCommunity } from "@/hooks/useDashboardAdmin";
import type { FundingProgram } from "@/services/fundingPlatformService";

const program = (overrides: Partial<FundingProgram> = {}): FundingProgram =>
  ({
    programId: "101",
    chainID: 10,
    name: "Program A",
    metadata: {} as FundingProgram["metadata"],
    applicationConfig: {} as FundingProgram["applicationConfig"],
    communitySlug: "filecoin",
    communityName: "Filecoin",
    communityUID: "0xfil",
    ...overrides,
  }) as FundingProgram;

const admin = (overrides: Partial<DashboardAdminCommunity> = {}): DashboardAdminCommunity =>
  ({
    uid: "0xop",
    name: "Optimism",
    slug: "optimism",
    chainID: 10,
    pendingApplicationsCount: 3,
    ...overrides,
  }) as DashboardAdminCommunity;

const summarize = (
  programs: FundingProgram[],
  admins: DashboardAdminCommunity[],
  actions: Record<string, number | "error">
) => {
  const communities = deriveReviewerCommunities(programs, admins);
  return buildReviewsSummary(
    communities,
    communities.map((c) => {
      const action = actions[c.id] ?? 0;
      return action === "error" ? { action: 0, isError: true } : { action, isError: false };
    })
  );
};

const AI = "/community/filecoin/manage/action-items";
const entries = (row: ModuleSummary["rows"][number]) =>
  row.subItems?.items.map((item) => [item.label, item.href]);

describe("buildReviewsSummary", () => {
  it("lists each reviewed program under its community, linked to the filtered action items", () => {
    const summary = summarize(
      [program(), program({ programId: "202_42161", name: "Program B" }), program()],
      [],
      { filecoin: 4 }
    );

    expect(summary.big).toBe(4);
    expect(summary.rows).toHaveLength(1);
    expect(summary.rows[0]).toMatchObject({
      label: "Filecoin",
      badge: { tone: "amber", label: "4 to review" },
      href: "/community/filecoin/manage/funding-platform",
      badgeHref: AI,
      subItems: { defaultExpanded: true },
    });
    expect(entries(summary.rows[0])).toEqual([
      ["Program A", `${AI}?programId=101`],
      ["Program B", `${AI}?programId=202`],
    ]);
  });

  it("keeps a reviewer community with nothing pending as all caught up", () => {
    const summary = summarize([program()], [], { filecoin: 0 });

    expect(summary.big).toBe(0);
    expect(summary.rows[0]).toMatchObject({
      label: "Filecoin",
      badge: { tone: "green", label: "All caught up" },
    });
    expect(entries(summary.rows[0])).toEqual([["Program A", `${AI}?programId=101`]]);
  });

  it("shows admin-only communities only when they have pending work, with the all-programs entry", () => {
    const summary = summarize([], [admin(), admin({ uid: "0xcelo", name: "Celo", slug: "celo" })], {
      optimism: 2,
      celo: 0,
    });

    expect(summary.rows).toHaveLength(1);
    expect(summary.rows[0]).toMatchObject({
      label: "Optimism",
      badge: { tone: "amber", label: "2 to review" },
    });
    expect(entries(summary.rows[0])).toEqual([
      ["All programs · Community Admin", "/community/optimism/manage/action-items"],
    ]);
    expect(summary.rows[0].subItems?.defaultExpanded).toBe(false);
  });

  it("adds the all-programs entry after the reviewed programs when the reviewer also admins the community", () => {
    const summary = summarize(
      [
        program(),
        program({
          communitySlug: "optimism",
          communityName: "Optimism",
          communityUID: "0xop",
          programId: "303",
          name: "Program C",
        }),
      ],
      [admin({ slug: "filecoin", uid: "0xfil", name: "Filecoin", pendingApplicationsCount: 0 })],
      { filecoin: 0, optimism: 1 }
    );

    expect(summary.big).toBe(1);
    expect(summary.rows.map((r) => r.subItems?.defaultExpanded)).toEqual([true, true]);
    expect(summary.rows.map((r) => [r.label, r.badge?.label, entries(r)])).toEqual([
      [
        "Optimism",
        "1 to review",
        [["Program C", "/community/optimism/manage/action-items?programId=303"]],
      ],
      [
        "Filecoin",
        "All caught up",
        [
          ["Program A", `${AI}?programId=101`],
          ["All programs · Community Admin", AI],
        ],
      ],
    ]);
  });

  it("drops the badge for a community whose inbox count failed to load", () => {
    const summary = summarize(
      [
        program(),
        program({ communitySlug: "celo", communityName: "Celo", communityUID: "0xcelo" }),
      ],
      [],
      { filecoin: "error", celo: 2 }
    );

    expect(summary.big).toBe(2);
    expect(summary.rows.map((r) => [r.label, r.badge?.label])).toEqual([
      ["Celo", "2 to review"],
      ["Filecoin", undefined],
    ]);
  });
});
