import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StatusChangeInline } from "@/components/FundingPlatform/ApplicationView/StatusChangeInline";

vi.mock("@/components/Utilities/MarkdownEditor", () => ({
  MarkdownEditor: ({ id, value, onChange }: any) => (
    <textarea id={id} value={value} onChange={(e) => onChange(e.target.value)} />
  ),
}));

const renderForm = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);

describe("StatusChangeInline reason field", () => {
  it("does not ask for a reason when starting a review", async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    renderForm(
      <StatusChangeInline status="under_review" onConfirm={onConfirm} onCancel={vi.fn()} />
    );

    expect(screen.queryByLabelText(/reason/i)).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Confirm" }));
    expect(onConfirm).toHaveBeenCalledWith(undefined, undefined, undefined);
  });

  it("still sends the reason when rejecting", async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    renderForm(<StatusChangeInline status="rejected" onConfirm={onConfirm} onCancel={vi.fn()} />);

    await userEvent.type(screen.getByLabelText(/reason/i), "Out of scope");
    await userEvent.click(screen.getByRole("button", { name: "Confirm" }));

    expect(onConfirm).toHaveBeenCalledWith("Out of scope", undefined, undefined);
  });
});
