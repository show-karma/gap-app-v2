import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const getApplicationMock = vi.fn();
const postMock = vi.fn();

vi.mock("@/utilities/api/client", () => ({
  api: { get: (...args: unknown[]) => getApplicationMock(...args) },
}));

vi.mock("@/utilities/auth/api-client", () => ({
  createAuthenticatedApiClient: () => ({ post: (...args: unknown[]) => postMock(...args) }),
}));

import { fundingApplicationsAPI } from "@/services/fundingPlatformService";

const withStatus = (status: string) => ({ internalAIEvaluation: { status } });

describe("runInternalAIEvaluation", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    getApplicationMock.mockReset();
    postMock.mockReset();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("should_not_poll_when_the_evaluation_finished_in_the_request", async () => {
    postMock.mockResolvedValue({ data: { status: "completed" } });

    await fundingApplicationsAPI.runInternalAIEvaluation("APP-1");

    expect(getApplicationMock).not.toHaveBeenCalled();
  });

  it("should_wait_until_a_pending_evaluation_completes_even_if_a_read_fails", async () => {
    postMock.mockResolvedValue({ data: { status: "pending" } });
    getApplicationMock
      .mockResolvedValueOnce(withStatus("pending"))
      .mockRejectedValueOnce(new Error("network"))
      .mockResolvedValueOnce(withStatus("completed"));

    const run = fundingApplicationsAPI.runInternalAIEvaluation("APP-1");
    await vi.advanceTimersByTimeAsync(15_000);

    await expect(run).resolves.toMatchObject({ status: "pending" });
    expect(getApplicationMock).toHaveBeenCalledTimes(3);
  });

  it("should_reject_when_a_pending_evaluation_fails", async () => {
    postMock.mockResolvedValue({ data: { status: "pending" } });
    getApplicationMock.mockResolvedValue(withStatus("failed"));

    const run = fundingApplicationsAPI.runInternalAIEvaluation("APP-1");
    const expectation = expect(run).rejects.toThrow("Internal AI evaluation failed");
    await vi.advanceTimersByTimeAsync(5_000);
    await expectation;
  });

  it("should_stop_waiting_after_five_minutes", async () => {
    postMock.mockResolvedValue({ data: { status: "pending" } });
    getApplicationMock.mockResolvedValue(withStatus("pending"));

    const run = fundingApplicationsAPI.runInternalAIEvaluation("APP-1");
    const expectation = expect(run).rejects.toThrow("taking longer than expected");
    await vi.advanceTimersByTimeAsync(300_000);
    await expectation;
  });
});
