import { describe, expect, it } from "vitest";
import { shouldShowConnectAgent } from "@/components/Pages/Dashboard/v3/connectAgent";

const settled = {
  rolesReady: true,
  isReviewerProgramsLoading: false,
  hasReviewerPrograms: false,
  isAdminLoading: false,
  adminCommunityCount: 0,
};

describe("shouldShowConnectAgent", () => {
  it("shows for a reviewer", () => {
    expect(shouldShowConnectAgent({ ...settled, hasReviewerPrograms: true })).toBe(true);
  });

  it("hides for someone who is neither", () => {
    expect(shouldShowConnectAgent(settled)).toBe(false);
  });

  it("stays hidden while roles load", () => {
    expect(
      shouldShowConnectAgent({ ...settled, rolesReady: false, hasReviewerPrograms: true })
    ).toBe(false);
    expect(
      shouldShowConnectAgent({
        ...settled,
        isReviewerProgramsLoading: true,
        adminCommunityCount: 1,
      })
    ).toBe(false);
    expect(
      shouldShowConnectAgent({ ...settled, isAdminLoading: true, hasReviewerPrograms: true })
    ).toBe(false);
  });
});
