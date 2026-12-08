import { describe, expect, it } from "vitest";
import {
  applicationToInboxItem,
  bucketFromView,
  itemToParams,
  milestoneRefToInboxItem,
  parseItemParams,
  parsePanelTab,
  scopeFromParam,
  scopeToParam,
  searchToParam,
  sortFromParam,
  sortToParam,
  viewFromBucket,
} from "@/components/Inbox/reviewerUrlState";
import type { InboxItem } from "@/components/Inbox/types";
import type { IFundingApplication } from "@/types/funding-platform";

const noItem = { item: null, itemProject: null, itemProgram: null };

describe("reviewer URL state › stage", () => {
  it.each([
    [null, "action"],
    ["all", null],
    ["waiting", "waiting"],
    ["done", "done"],
    ["action", "action"],
    ["actions", "action"],
    ["bogus", "action"],
  ] as const)("reads view=%s as the %s stage", (view, bucket) => {
    expect(bucketFromView(view)).toBe(bucket);
  });

  it.each([
    ["action", null],
    [null, "all"],
    ["waiting", "waiting"],
    ["done", "done"],
  ] as const)("writes the %s stage as view=%s", (bucket, view) => {
    expect(viewFromBucket(bucket)).toBe(view);
  });

  it("round-trips every stage", () => {
    for (const bucket of ["action", "waiting", "done", null] as const) {
      expect(bucketFromView(viewFromBucket(bucket))).toBe(bucket);
    }
  });
});

describe("reviewer URL state › scope, sort and search", () => {
  it("keeps the default scope and sort out of the URL", () => {
    expect([scopeToParam("mine"), sortToParam("priority")]).toEqual([null, null]);
  });

  it("round-trips the program scope and the recent sort", () => {
    expect(scopeFromParam(scopeToParam("program"))).toBe("program");
    expect(sortFromParam(sortToParam("recent"))).toBe("recent");
  });

  it("falls back to the defaults for unknown values", () => {
    expect([scopeFromParam("everything"), sortFromParam("oldest")]).toEqual(["mine", "priority"]);
  });

  it("trims the search and drops it when blank", () => {
    expect([searchToParam("  garden "), searchToParam("   ")]).toEqual(["garden", null]);
  });
});

describe("reviewer URL state › open item", () => {
  const milestoneItem: InboxItem = {
    id: "0xabc",
    kind: "milestone",
    bucket: "action",
    status: "completed",
    title: "Milestone 1",
    programId: "101105",
    projectUid: "0xproject",
    milestoneUid: "0xabc",
    activitySort: 0,
  };
  const applicationItem: InboxItem = {
    id: "APP-1",
    kind: "application",
    bucket: "action",
    status: "pending",
    title: "Garden",
    programId: "101125",
    activitySort: 0,
    referenceNumber: "APP-1",
  };

  it("writes an application as its reference only", () => {
    expect(itemToParams(applicationItem)).toEqual({ ...noItem, item: "APP-1" });
  });

  it("writes a milestone with its project and program", () => {
    expect(itemToParams(milestoneItem)).toEqual({
      item: "0xabc",
      itemProject: "0xproject",
      itemProgram: "101105",
    });
  });

  it("clears every item param when nothing is open", () => {
    expect(itemToParams(null)).toEqual(noItem);
  });

  it("round-trips an application and a milestone", () => {
    expect(parseItemParams(itemToParams(applicationItem))).toEqual({
      kind: "application",
      id: "APP-1",
    });
    expect(parseItemParams(itemToParams(milestoneItem))).toEqual({
      kind: "milestone",
      id: "0xabc",
      projectUid: "0xproject",
      programId: "101105",
    });
  });

  it("treats a bare hex id as an item to find in the list", () => {
    expect(parseItemParams({ ...noItem, item: "0xabc" })).toEqual({ kind: "unknown", id: "0xabc" });
  });

  it("reads the legacy review hash when no item param is set", () => {
    expect(parseItemParams(noItem, "#review-APP-9")).toEqual({ kind: "unknown", id: "APP-9" });
  });

  it("prefers the item param over the legacy hash", () => {
    expect(parseItemParams({ ...noItem, item: "APP-1" }, "#review-APP-9")).toEqual({
      kind: "application",
      id: "APP-1",
    });
  });

  it("returns null when nothing is open", () => {
    expect(parseItemParams(noItem, "#reviews")).toBeNull();
  });

  it("builds a milestone placeholder the detail pane can open", () => {
    expect(
      milestoneRefToInboxItem({
        kind: "milestone",
        id: "0xabc",
        projectUid: "0xproject",
        programId: "101105",
      })
    ).toMatchObject({
      id: "0xabc",
      kind: "milestone",
      milestoneUid: "0xabc",
      projectUid: "0xproject",
      programId: "101105",
    });
  });

  it("leaves the stage of a restored application to the server", () => {
    const draft = {
      referenceNumber: "APP-8",
      programId: "101125",
      status: "draft",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-02T00:00:00.000Z",
    } as unknown as IFundingApplication;
    const approved = { ...draft, status: "approved" } as IFundingApplication;

    expect(applicationToInboxItem(draft).bucket).toBe(applicationToInboxItem(approved).bucket);
  });

  it("builds an application item from the fetched application", () => {
    const application = {
      referenceNumber: "APP-7",
      programId: "101125",
      chainID: 314,
      status: "under_review",
      applicantEmail: "a@b.co",
      projectUID: "0xp",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-02T00:00:00.000Z",
    } as unknown as IFundingApplication;

    expect(applicationToInboxItem(application)).toMatchObject({
      id: "APP-7",
      kind: "application",
      bucket: "action",
      programId: "101125",
      chainID: 314,
      referenceNumber: "APP-7",
    });
  });
});

describe("reviewer URL state › detail tabs", () => {
  const tabs = ["followup", "application"] as const;

  it("reads a known tab", () => {
    expect(parsePanelTab("application", tabs, "followup")).toBe("application");
  });

  it("falls back to the default for a missing or unknown tab", () => {
    expect([parsePanelTab(null, tabs, "followup"), parsePanelTab("ai", tabs, "followup")]).toEqual([
      "followup",
      "followup",
    ]);
  });
});
