import { renderHook } from "@testing-library/react";

const mockComments = vi.fn();
const mockAuth = vi.fn();
vi.mock("../use-reviewer-comments", () => ({
  useReviewerComments: () => ({ comments: mockComments(), isLoading: false }),
}));
vi.mock("../use-recommendation-options", () => ({
  useRecommendationOptions: () => ({
    options: [{ value: "advance", label: "Advance", tone: "positive" }],
  }),
}));
vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => mockAuth(),
}));
vi.mock("@/utilities/auth/compare-all-wallets", () => ({
  compareAllWallets: (_user: unknown, address: string) => address.toLowerCase() === "0xme",
}));

import { useMyVerdict } from "../use-my-verdict";

const comment = (overrides: Record<string, unknown>) => ({
  id: "c",
  applicationId: "app-1",
  authorAddress: "0xme",
  authorRole: "reviewer",
  content: "take",
  isDeleted: false,
  recommendation: null,
  createdAt: "2026-12-01T10:00:00Z",
  updatedAt: "2026-12-01T10:00:00Z",
  ...overrides,
});

describe("useMyVerdict", () => {
  beforeEach(() => {
    mockAuth.mockReturnValue({ user: { wallet: { address: "0xme" } }, address: undefined });
  });

  it("returns the signed-in reviewer's latest verdict with its option", () => {
    mockComments.mockReturnValue([
      comment({ id: "1", recommendation: "reject" }),
      comment({ id: "2", recommendation: "advance", createdAt: "2026-12-02T10:00:00Z" }),
      comment({ id: "3", authorAddress: "0xother", recommendation: "discuss" }),
    ]);

    const { result } = renderHook(() => useMyVerdict("REF-1"));

    expect(result.current.verdict?.id).toBe("2");
    expect(result.current.option?.label).toBe("Advance");
  });

  it("returns nothing when only other reviewers gave a verdict", () => {
    mockComments.mockReturnValue([
      comment({ authorAddress: "0xother", recommendation: "advance" }),
    ]);

    const { result } = renderHook(() => useMyVerdict("REF-1"));

    expect(result.current.verdict).toBeNull();
  });

  it("matches the active wallet when the account has no linked wallets loaded", () => {
    mockAuth.mockReturnValue({ user: null, address: "0xACTIVE" });
    mockComments.mockReturnValue([
      comment({ id: "9", authorAddress: "0xactive", recommendation: "advance" }),
    ]);

    const { result } = renderHook(() => useMyVerdict("REF-1"));

    expect(result.current.verdict?.id).toBe("9");
  });

  it("picks the newest verdict across all wallets linked to the signed-in account", () => {
    mockAuth.mockReturnValue({ user: { wallet: { address: "0xme" } }, address: "0xembedded" });
    mockComments.mockReturnValue([
      comment({ id: "old", authorAddress: "0xme", recommendation: "reject" }),
      comment({
        id: "new",
        authorAddress: "0xembedded",
        recommendation: "advance",
        createdAt: "2026-12-02T10:00:00Z",
      }),
    ]);

    const { result } = renderHook(() => useMyVerdict("REF-1"));

    expect(result.current.verdict?.id).toBe("new");
  });

  it("keeps each reviewer's verdict separate when several reviewers weigh in", () => {
    mockComments.mockReturnValue([
      comment({ id: "mine", authorAddress: "0xme", recommendation: "discuss" }),
      comment({
        id: "theirs",
        authorAddress: "0xother",
        recommendation: "reject",
        createdAt: "2026-12-02T10:00:00Z",
      }),
    ]);

    const { result } = renderHook(() => useMyVerdict("REF-1"));

    expect(result.current.verdict?.id).toBe("mine");
  });
});
