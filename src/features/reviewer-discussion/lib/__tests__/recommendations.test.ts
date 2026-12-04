import type { ApplicationComment } from "@/types/funding-platform";
import { getFinalRecommendations, revealComment, toCommentExcerpt } from "../recommendations";

const comment = (overrides: Partial<ApplicationComment>): ApplicationComment => ({
  id: "c",
  applicationId: "app-1",
  authorAddress: "0xaaa",
  authorRole: "reviewer",
  content: "take",
  isDeleted: false,
  recommendation: null,
  createdAt: "2026-12-01T10:00:00Z",
  updatedAt: "2026-12-01T10:00:00Z",
  ...overrides,
});

describe("getFinalRecommendations", () => {
  it("keeps only each reviewer's newest recommendation", () => {
    const result = getFinalRecommendations([
      comment({ id: "1", recommendation: "discuss", createdAt: "2026-12-01T10:00:00Z" }),
      comment({ id: "2", recommendation: "advance", createdAt: "2026-12-02T10:00:00Z" }),
    ]);

    expect(result.map((c) => c.id)).toEqual(["2"]);
  });

  it("ignores comments without a recommendation", () => {
    const result = getFinalRecommendations([
      comment({ id: "1", recommendation: "reject", createdAt: "2026-12-01T10:00:00Z" }),
      comment({ id: "2", recommendation: null, createdAt: "2026-12-02T10:00:00Z" }),
    ]);

    expect(result.map((c) => c.id)).toEqual(["1"]);
  });

  it("falls back to the previous recommendation when the newest one is deleted", () => {
    const result = getFinalRecommendations([
      comment({ id: "1", recommendation: "reject", createdAt: "2026-12-01T10:00:00Z" }),
      comment({
        id: "2",
        recommendation: "advance",
        isDeleted: true,
        createdAt: "2026-12-02T10:00:00Z",
      }),
    ]);

    expect(result.map((c) => c.id)).toEqual(["1"]);
  });

  it("treats wallet addresses case-insensitively", () => {
    const result = getFinalRecommendations([
      comment({ id: "1", authorAddress: "0xAAA", recommendation: "reject" }),
      comment({
        id: "2",
        authorAddress: "0xaaa",
        recommendation: "advance",
        createdAt: "2026-12-03T10:00:00Z",
      }),
    ]);

    expect(result.map((c) => c.id)).toEqual(["2"]);
  });

  it("lists one entry per reviewer, newest first", () => {
    const result = getFinalRecommendations([
      comment({ id: "1", authorAddress: "0xaaa", recommendation: "reject" }),
      comment({
        id: "2",
        authorAddress: "0xbbb",
        recommendation: "advance",
        createdAt: "2026-12-03T10:00:00Z",
      }),
    ]);

    expect(result.map((c) => c.id)).toEqual(["2", "1"]);
  });

  it("returns nothing when no one has recommended yet", () => {
    expect(getFinalRecommendations([comment({ id: "1" })])).toEqual([]);
  });
});

describe("toCommentExcerpt", () => {
  it("turns mentions into @names", () => {
    expect(toCommentExcerpt("cc @[Eva Lee](email:eva@x.io) on this")).toBe("cc @Eva Lee on this");
  });

  it("drops markdown syntax and keeps link text", () => {
    expect(toCommentExcerpt("## Verdict\n- **Fund** at [75k](https://x.io) `now`")).toBe(
      "Verdict Fund at 75k now"
    );
  });

  it("collapses line breaks into one line", () => {
    expect(toCommentExcerpt("first line\n\nsecond line")).toBe("first line second line");
  });
});

describe("revealComment", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    window.matchMedia = vi
      .fn()
      .mockReturnValue({ matches: false }) as unknown as typeof window.matchMedia;
  });

  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = "";
  });

  it("scrolls to the comment, focuses it and clears the outline afterwards", () => {
    const target = document.createElement("div");
    target.id = "comment-1";
    target.scrollIntoView = vi.fn();
    document.body.appendChild(target);

    revealComment("comment-1");

    expect(target.scrollIntoView).toHaveBeenCalledWith({ behavior: "smooth", block: "center" });
    expect(document.activeElement).toBe(target);
    expect(target).toHaveClass("outline");
    vi.runAllTimers();
    expect(target).not.toHaveClass("outline");
  });

  it("jumps without animation when the user prefers reduced motion", () => {
    window.matchMedia = vi
      .fn()
      .mockReturnValue({ matches: true }) as unknown as typeof window.matchMedia;
    const target = document.createElement("div");
    target.id = "comment-2";
    target.scrollIntoView = vi.fn();
    document.body.appendChild(target);

    revealComment("comment-2");

    expect(target.scrollIntoView).toHaveBeenCalledWith({ behavior: "auto", block: "center" });
  });

  it("does nothing when the comment is not on the page", () => {
    expect(() => revealComment("comment-missing")).not.toThrow();
  });
});
