import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { InboxItem } from "@/components/Inbox/types";

const getApplicationByReference = vi.fn();
vi.mock("@/services/fundingPlatformService", () => ({
  fundingPlatformService: {
    applications: {
      getApplicationByReference: (...args: unknown[]) => getApplicationByReference(...args),
    },
  },
}));

import { useRestoredInboxItem } from "@/components/Inbox/useRestoredInboxItem";

const listed: InboxItem = {
  id: "APP-1",
  kind: "application",
  bucket: "action",
  status: "pending",
  title: "Listed",
  programId: "101125",
  activitySort: 0,
};

let queryClient: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);

describe("useRestoredInboxItem", () => {
  beforeEach(() => {
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    getApplicationByReference.mockReset();
  });

  afterEach(() => {
    queryClient.clear();
  });

  it("does not fetch an application that is already in the list", () => {
    const { result } = renderHook(
      () => useRestoredInboxItem({ kind: "application", id: "APP-1" }, [listed], true),
      { wrapper }
    );

    expect(result.current.item).toBeUndefined();
    expect(getApplicationByReference).not.toHaveBeenCalled();
  });

  it("fetches an application that is not on the loaded page", async () => {
    getApplicationByReference.mockResolvedValue({
      referenceNumber: "APP-9",
      programId: "101125",
      chainID: 314,
      status: "approved",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-02T00:00:00.000Z",
    });

    const { result } = renderHook(
      () => useRestoredInboxItem({ kind: "application", id: "APP-9" }, [listed], true),
      { wrapper }
    );

    await waitFor(() => expect(result.current.item?.id).toBe("APP-9"));
    expect(getApplicationByReference).toHaveBeenCalledWith("APP-9");
    expect(result.current.item).toMatchObject({ kind: "application", programId: "101125" });
  });

  it("reports a failed fetch so the pane can say so", async () => {
    getApplicationByReference.mockRejectedValue(new Error("not found"));

    const { result } = renderHook(
      () => useRestoredInboxItem({ kind: "application", id: "APP-9" }, [listed], true),
      { wrapper }
    );

    await waitFor(() => expect(result.current.failed).toBe(true));
  });

  it("waits for the feed before fetching", () => {
    renderHook(() => useRestoredInboxItem({ kind: "application", id: "APP-9" }, [], false), {
      wrapper,
    });

    expect(getApplicationByReference).not.toHaveBeenCalled();
  });

  it("builds a milestone from its URL ids without a fetch", () => {
    const { result } = renderHook(
      () =>
        useRestoredInboxItem(
          { kind: "milestone", id: "0xm", projectUid: "0xp", programId: "101105" },
          [listed],
          true
        ),
      { wrapper }
    );

    expect(result.current.item).toMatchObject({
      id: "0xm",
      projectUid: "0xp",
      programId: "101105",
    });
    expect(getApplicationByReference).not.toHaveBeenCalled();
  });

  it("returns nothing for an id it cannot place", () => {
    const { result } = renderHook(
      () => useRestoredInboxItem({ kind: "unknown", id: "0xm" }, [listed], true),
      { wrapper }
    );

    expect(result.current.item).toBeUndefined();
  });
});
