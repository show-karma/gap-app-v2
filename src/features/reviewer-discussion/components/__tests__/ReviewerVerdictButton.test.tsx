import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const mockMyVerdict = vi.fn();
vi.mock("../../hooks/use-my-verdict", () => ({
  useMyVerdict: () => mockMyVerdict(),
}));

import { ReviewerVerdictButton } from "../ReviewerVerdictButton";

describe("ReviewerVerdictButton", () => {
  beforeEach(() => vi.clearAllMocks());

  it("asks for a verdict when the reviewer has not given one", async () => {
    mockMyVerdict.mockReturnValue({ verdict: null, option: undefined, isLoading: false });
    const onOpen = vi.fn();
    render(<ReviewerVerdictButton referenceNumber="REF-1" isOpen={false} onOpen={onOpen} />);

    await userEvent.click(screen.getByRole("button", { name: "Verdict" }));

    expect(onOpen).toHaveBeenCalled();
  });

  it("shows the current verdict as one control that opens the form", async () => {
    mockMyVerdict.mockReturnValue({
      verdict: { id: "c1", recommendation: "advance" },
      option: { value: "advance", label: "Advance", tone: "positive" },
      isLoading: false,
    });
    const onOpen = vi.fn();

    render(<ReviewerVerdictButton referenceNumber="REF-1" isOpen={false} onOpen={onOpen} />);

    const control = screen.getByRole("button", { name: "Change your verdict, currently Advance" });
    expect(control).toHaveTextContent("Your verdict:");
    expect(control).toHaveTextContent("Advance");
    expect(screen.getAllByRole("button")).toHaveLength(1);
    await userEvent.click(control);
    expect(onOpen).toHaveBeenCalled();
  });

  it("shows an existing verdict without a control when read-only", () => {
    mockMyVerdict.mockReturnValue({
      verdict: { id: "c1", recommendation: "advance" },
      option: { value: "advance", label: "Advance", tone: "positive" },
      isLoading: false,
    });

    render(<ReviewerVerdictButton referenceNumber="REF-1" readOnly />);

    expect(screen.getByText("Your verdict:")).toBeInTheDocument();
    expect(screen.getByText("Advance")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("renders nothing read-only when the reviewer gave no verdict", () => {
    mockMyVerdict.mockReturnValue({ verdict: null, option: undefined, isLoading: false });

    const { container } = render(<ReviewerVerdictButton referenceNumber="REF-1" readOnly />);

    expect(container).toBeEmptyDOMElement();
  });

  it("is disabled while the form is open", () => {
    mockMyVerdict.mockReturnValue({ verdict: null, option: undefined, isLoading: false });

    render(<ReviewerVerdictButton referenceNumber="REF-1" isOpen onOpen={vi.fn()} />);

    expect(screen.getByRole("button", { name: "Verdict" })).toBeDisabled();
  });

  it("holds a placeholder until the reviewer's verdict has loaded", () => {
    mockMyVerdict.mockReturnValue({ verdict: null, option: undefined, isLoading: true });

    render(<ReviewerVerdictButton referenceNumber="REF-1" isOpen={false} onOpen={vi.fn()} />);

    expect(screen.getByLabelText("Loading your verdict")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("returns focus to the button when the form closes", () => {
    mockMyVerdict.mockReturnValue({ verdict: null, option: undefined, isLoading: false });
    const { rerender } = render(
      <ReviewerVerdictButton referenceNumber="REF-1" isOpen onOpen={vi.fn()} />
    );

    rerender(<ReviewerVerdictButton referenceNumber="REF-1" isOpen={false} onOpen={vi.fn()} />);

    expect(screen.getByRole("button", { name: "Verdict" })).toHaveFocus();
  });
});
