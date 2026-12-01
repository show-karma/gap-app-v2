import { fireEvent, render, screen } from "@testing-library/react";
import { useEffect, useRef } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CommentInput } from "../CommentInput";

const editorKeyDown = vi.fn();

vi.mock("@/components/Utilities/MarkdownEditor", () => ({
  MarkdownEditor: ({ value }: { value: string }) => {
    const ref = useRef<HTMLTextAreaElement>(null);
    useEffect(() => {
      const el = ref.current;
      el?.addEventListener("keydown", editorKeyDown);
      return () => el?.removeEventListener("keydown", editorKeyDown);
    }, []);
    return <textarea ref={ref} data-testid="editor" value={value} readOnly />;
  },
}));

vi.mock("../CommentMarkdownInput", () => ({ CommentMarkdownInput: () => null }));
vi.mock("@/hooks/useAllReviewers", () => ({ useAllReviewers: () => ({ data: [] }) }));
vi.mock("@/hooks/useMilestoneReviewers", () => ({
  useMilestoneReviewers: () => ({ addReviewer: vi.fn(), isAdding: false }),
}));
vi.mock("@/hooks/useGranteeContacts", () => ({ useGranteeContacts: () => ({ data: [] }) }));
vi.mock("@/hooks/useInviteApplicationGrantee", () => ({
  useInviteApplicationGrantee: () => ({ inviteGrantee: vi.fn(), isInviting: false }),
}));
vi.mock("@/src/features/applications/hooks/use-application-access", () => ({
  useApplicationAccess: () => ({ isOwner: false, canReview: false }),
}));

describe("CommentInput full editor", () => {
  beforeEach(() => editorKeyDown.mockClear());

  it("submits on Ctrl+Enter without letting the editor handle the key", () => {
    const onSubmit = vi.fn();
    render(<CommentInput value="hello" onChange={vi.fn()} onSubmit={onSubmit} fullEditor />);

    fireEvent.keyDown(screen.getByTestId("editor"), { key: "Enter", ctrlKey: true });

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(editorKeyDown).not.toHaveBeenCalled();
  });

  it("leaves plain Enter to the editor", () => {
    const onSubmit = vi.fn();
    render(<CommentInput value="hello" onChange={vi.fn()} onSubmit={onSubmit} fullEditor />);

    fireEvent.keyDown(screen.getByTestId("editor"), { key: "Enter" });

    expect(onSubmit).not.toHaveBeenCalled();
    expect(editorKeyDown).toHaveBeenCalledTimes(1);
  });
});
