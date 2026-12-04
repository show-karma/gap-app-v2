import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const mockAddComment = vi.fn();
vi.mock("../../hooks/use-reviewer-comments", () => ({
  useReviewerComments: () => ({ addComment: mockAddComment }),
}));

const mockOptions = vi.fn();
vi.mock("../../hooks/use-recommendation-options", () => ({
  useRecommendationOptions: () => mockOptions(),
}));

const mockMyVerdict = vi.fn();
vi.mock("../../hooks/use-my-verdict", () => ({
  useMyVerdict: () => mockMyVerdict(),
}));

vi.mock("@/components/Utilities/MarkdownEditor", () => ({
  MarkdownEditor: ({
    id,
    value,
    onChange,
  }: {
    id: string;
    value: string;
    onChange: (value: string) => void;
  }) => <textarea id={id} value={value} onChange={(e) => onChange(e.target.value)} />,
}));

import { ReviewerVerdictForm } from "../ReviewerVerdictForm";

const OPTIONS = [
  { value: "advance", label: "Advance", tone: "positive" },
  { value: "rebudget_scope", label: "Re-budget/scope", tone: "caution" },
  { value: "reject", label: "Reject", tone: "negative" },
  { value: "discuss", label: "Discuss", tone: "neutral" },
];

const renderForm = (overrides = {}) => {
  const props = { referenceNumber: "REF-1", onCancel: vi.fn(), onPosted: vi.fn(), ...overrides };
  render(<ReviewerVerdictForm {...props} />);
  return props;
};

describe("ReviewerVerdictForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAddComment.mockResolvedValue(undefined);
    mockOptions.mockReturnValue({ options: OPTIONS, isLoading: false, error: null });
    mockMyVerdict.mockReturnValue({ verdict: null });
  });

  it("posts the verdict with its reason to the reviewer discussion", async () => {
    const { onPosted } = renderForm();

    await userEvent.click(screen.getByRole("button", { name: "Verdict: Re-budget/scope" }));
    await userEvent.type(screen.getByLabelText(/reason/i), "Fund M2 and M3 only");
    await userEvent.click(screen.getByRole("button", { name: "Post verdict" }));

    expect(mockAddComment).toHaveBeenCalledWith("Fund M2 and M3 only", "rebudget_scope");
    expect(onPosted).toHaveBeenCalled();
  });

  it("keeps Post verdict disabled until a verdict and a reason are given", async () => {
    renderForm();
    const submit = screen.getByRole("button", { name: "Post verdict" });

    expect(submit).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Verdict: Advance" }));
    expect(submit).toBeDisabled();
    await userEvent.type(screen.getByLabelText(/reason/i), "Usage keeps growing");
    expect(submit).toBeEnabled();
  });

  it("stays open with the input intact when posting fails", async () => {
    mockAddComment.mockRejectedValue(new Error("500"));
    const { onPosted } = renderForm();

    await userEvent.click(screen.getByRole("button", { name: "Verdict: Reject" }));
    await userEvent.type(screen.getByLabelText(/reason/i), "Minimal usage");
    await userEvent.click(screen.getByRole("button", { name: "Post verdict" }));

    expect(onPosted).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/reason/i)).toHaveValue("Minimal usage");
    expect(screen.getByRole("button", { name: "Post verdict" })).toBeEnabled();
  });

  it("cancels without posting", async () => {
    const { onCancel } = renderForm();

    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onCancel).toHaveBeenCalled();
    expect(mockAddComment).not.toHaveBeenCalled();
  });

  it("titles the form as a change when the reviewer already gave a verdict", () => {
    mockMyVerdict.mockReturnValue({ verdict: { id: "c1", recommendation: "advance" } });

    renderForm();

    expect(screen.getByRole("heading", { name: "Change your verdict" })).toBeInTheDocument();
  });

  it("explains when the verdict options fail to load", () => {
    mockOptions.mockReturnValue({ options: [], isLoading: false, error: new Error("500") });

    renderForm();

    expect(screen.getByRole("alert")).toHaveTextContent(/verdict options couldn't load/i);
    expect(screen.getByRole("button", { name: "Post verdict" })).toBeDisabled();
  });

  it("moves focus into the form when it opens", () => {
    renderForm();

    expect(screen.getByRole("heading", { name: "Your verdict" })).toHaveFocus();
  });
});
