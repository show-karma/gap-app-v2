import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const mockUseReviewerComments = vi.fn();
vi.mock("../../hooks/use-reviewer-comments", () => ({
  useReviewerComments: (...args: unknown[]) => mockUseReviewerComments(...args),
}));

const mockUseRecommendationOptions = vi.fn();
vi.mock("../../hooks/use-recommendation-options", () => ({
  useRecommendationOptions: () => mockUseRecommendationOptions(),
}));

vi.mock("@/components/EthereumAddressToProfileName", () => ({
  default: ({ address }: { address: string }) => <span>{address}</span>,
}));

const OPTIONS = [
  { value: "advance", label: "Advance", tone: "positive" },
  { value: "rebudget_scope", label: "Re-budget/scope", tone: "caution" },
  { value: "reject", label: "Reject", tone: "negative" },
  { value: "discuss", label: "Discuss", tone: "neutral" },
];

const reviewerComment = (overrides = {}) => ({
  id: "c1",
  applicationId: "app-1",
  authorAddress: "0xaaa",
  authorRole: "reviewer",
  authorName: "Molly",
  content: "take",
  isDeleted: false,
  recommendation: null,
  createdAt: "2026-12-01T10:00:00Z",
  updatedAt: "2026-12-01T10:00:00Z",
  ...overrides,
});

const mockTimeline = vi.fn();
vi.mock("@/components/FundingPlatform/ApplicationView/CommentsTimeline", () => ({
  default: (props: Record<string, unknown>) => {
    mockTimeline(props);
    return <div data-testid="timeline">{String(props.title)}</div>;
  },
}));

import { ReviewerDiscussionTab } from "../ReviewerDiscussionTab";

const hookState = (overrides = {}) => ({
  comments: [],
  isLoading: false,
  error: null,
  refetch: vi.fn(),
  addComment: vi.fn(),
  editComment: vi.fn(),
  deleteComment: vi.fn(),
  ...overrides,
});

describe("ReviewerDiscussionTab", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseReviewerComments.mockReturnValue(hookState());
    mockUseRecommendationOptions.mockReturnValue({
      options: OPTIONS,
      isLoading: false,
      error: null,
    });
  });

  it("renders nothing and fetches nothing for applicants and the public", () => {
    const { container } = render(
      <ReviewerDiscussionTab referenceNumber="REF-1" canView={false} isAdmin={false} />
    );

    expect(container).toBeEmptyDOMElement();
    expect(mockUseReviewerComments).not.toHaveBeenCalled();
  });

  it("renders the thread without grantee mentions or a separate draft", () => {
    render(<ReviewerDiscussionTab referenceNumber="REF-1" programId="959" canView isAdmin />);

    expect(screen.getByTestId("timeline")).toBeInTheDocument();
    const props = mockTimeline.mock.calls[0][0];
    expect(props.title).toBeNull();
    expect(props.referenceNumber).toBeUndefined();
    expect(props.statusHistory).toEqual([]);
    expect(props.draftKey).toBe("reviewer-discussion:REF-1");
    expect(props.isAdmin).toBe(true);
    expect(props.programId).toBe("959");
  });

  it("shows an error with a retry", async () => {
    const refetch = vi.fn();
    mockUseReviewerComments.mockReturnValue(hookState({ error: new Error("403"), refetch }));

    render(<ReviewerDiscussionTab referenceNumber="REF-1" canView isAdmin={false} />);

    expect(screen.getByText("Failed to load the reviewer discussion.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /retry/i }));
    expect(refetch).toHaveBeenCalled();
  });

  it("summarises each reviewer's final verdict", () => {
    mockUseReviewerComments.mockReturnValue(
      hookState({
        comments: [
          reviewerComment({ id: "1", recommendation: "discuss" }),
          reviewerComment({
            id: "2",
            recommendation: "advance",
            createdAt: "2026-12-02T10:00:00Z",
          }),
        ],
      })
    );

    render(<ReviewerDiscussionTab referenceNumber="REF-1" canView isAdmin={false} />);

    const summary = screen.getByRole("region", { name: "Reviewer verdicts" });
    expect(summary).toHaveTextContent("1 reviewer");
    expect(summary).toHaveTextContent("take");
    expect(screen.getByRole("link", { name: /molly/i })).toHaveAttribute("href", "#comment-2");
    expect(summary).toHaveTextContent("Molly");
    expect(summary).toHaveTextContent("Advance");
    expect(summary).not.toHaveTextContent("Discuss");
  });

  it("hides the summary until someone gives a verdict", () => {
    mockUseReviewerComments.mockReturnValue(hookState({ comments: [reviewerComment()] }));

    render(<ReviewerDiscussionTab referenceNumber="REF-1" canView isAdmin={false} />);

    expect(screen.queryByRole("region", { name: "Reviewer verdicts" })).not.toBeInTheDocument();
  });

  it("marks earlier verdicts on the thread as superseded", () => {
    const earlier = reviewerComment({ id: "1", recommendation: "discuss" });
    const latest = reviewerComment({
      id: "2",
      recommendation: "advance",
      createdAt: "2026-12-02T10:00:00Z",
    });
    mockUseReviewerComments.mockReturnValue(hookState({ comments: [earlier, latest] }));
    render(<ReviewerDiscussionTab referenceNumber="REF-1" canView isAdmin={false} />);

    const { renderCommentBadge } = mockTimeline.mock.calls.at(-1)[0];
    const earlierBadge = render(<>{renderCommentBadge(earlier)}</>).container;
    const latestBadge = render(<>{renderCommentBadge(latest)}</>).container;

    expect(earlierBadge).toHaveTextContent("(earlier verdict)");
    expect(latestBadge).toHaveTextContent("Advance(verdict)");
  });
});
