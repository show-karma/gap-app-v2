import { fireEvent, render, screen } from "@testing-library/react";
import { InboxViewTabs } from "@/components/Inbox/InboxViewTabs";
import type { IReviewerInboxStats } from "@/types/funding-platform";

const stats = (overrides: Partial<IReviewerInboxStats> = {}): IReviewerInboxStats => ({
  action: 0,
  waiting: 0,
  done: 0,
  overdue: 0,
  applications: 25,
  milestones: 15,
  followUpDue: 8,
  pastDue: 5,
  awaitingReview: 3,
  invoiceUnpaid: 2,
  awaitingInvoice: 4,
  kybPending: 20,
  agreementPending: 7,
  ...overrides,
});

describe("InboxViewTabs", () => {
  it("should_offer_the_working_views_with_full_feed_counts", () => {
    render(<InboxViewTabs stats={stats()} value={null} onChange={vi.fn()} />);

    expect(screen.getByRole("tab", { name: /Scheduled check-in\s*8/ })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Milestone overdue\s*5/ })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Milestone awaiting review\s*3/ })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Pending payment\s*2/ })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Awaiting invoice\s*4/ })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /KYB pending\s*20/ })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Agreement pending\s*7/ })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /All\s*40/ })).toBeInTheDocument();
  });

  it("should_offer_only_milestone_views_when_narrowed_to_milestones", () => {
    render(<InboxViewTabs stats={stats()} value={null} onChange={vi.fn()} kind="milestone" />);

    expect(screen.getByRole("tab", { name: /All\s*15/ })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Awaiting invoice/ })).toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: /KYB pending/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: /Agreement pending/ })).not.toBeInTheDocument();
  });

  it("should_offer_only_application_views_when_narrowed_to_applications", () => {
    render(<InboxViewTabs stats={stats()} value={null} onChange={vi.fn()} kind="application" />);

    expect(screen.getByRole("tab", { name: /All\s*25/ })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /KYB pending/ })).toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: /Milestone overdue/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: /Pending payment/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: /Awaiting invoice/ })).not.toBeInTheDocument();
  });

  it("should_hide_a_view_with_nothing_behind_it", () => {
    render(<InboxViewTabs stats={stats({ invoiceUnpaid: 0 })} value={null} onChange={vi.fn()} />);

    expect(screen.queryByRole("tab", { name: /Pending payment/ })).not.toBeInTheDocument();
  });

  it("should_render_nothing_when_only_all_would_remain", () => {
    const { container } = render(
      <InboxViewTabs
        stats={stats({
          followUpDue: 0,
          pastDue: 0,
          awaitingReview: 0,
          invoiceUnpaid: 0,
          awaitingInvoice: 0,
          kybPending: 0,
          agreementPending: 0,
        })}
        value={null}
        onChange={vi.fn()}
      />
    );

    expect(container).toBeEmptyDOMElement();
  });

  it("should_emit_the_view_and_mark_it_current", () => {
    const onChange = vi.fn();
    render(<InboxViewTabs stats={stats()} value="past_due" onChange={onChange} />);

    expect(screen.getByRole("tab", { name: /Milestone overdue/ })).toHaveAttribute(
      "aria-selected",
      "true"
    );
    fireEvent.click(screen.getByRole("tab", { name: /Scheduled check-in/ }));
    expect(onChange).toHaveBeenCalledWith("followup_due");
    fireEvent.click(screen.getByRole("tab", { name: /All/ }));
    expect(onChange).toHaveBeenCalledWith(null);
  });
});

describe("InboxViewTabs with a stage picked outside the tabs", () => {
  it("shows the picked stage as the selected tab with its count", () => {
    render(
      <InboxViewTabs
        stats={stats({ pendingReview: 22 })}
        value="pending_review"
        onChange={vi.fn()}
        kind="application"
      />
    );

    expect(screen.getByRole("tab", { name: /Pending review\s*22/ })).toHaveAttribute(
      "aria-selected",
      "true"
    );
    expect(screen.getByRole("tab", { name: /^All/ })).toHaveAttribute("aria-selected", "false");
  });
});
