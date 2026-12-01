"use client";

import { Send } from "lucide-react";
import { useCallback, useMemo, useRef } from "react";
import InviteGranteeModal from "@/components/FundingPlatform/ApplicationView/InviteGranteeModal";
import InviteReviewerModal from "@/components/FundingPlatform/ApplicationView/InviteReviewerModal";
import MentionAutocomplete from "@/components/FundingPlatform/ApplicationView/MentionAutocomplete";
import { MarkdownEditor } from "@/components/Utilities/MarkdownEditor";
import { Button } from "@/components/ui/button";
import { useAllReviewers } from "@/hooks/useAllReviewers";
import { useGranteeContacts } from "@/hooks/useGranteeContacts";
import { useInviteApplicationGrantee } from "@/hooks/useInviteApplicationGrantee";
import { useMentionEditor } from "@/hooks/useMentionEditor";
import { useMilestoneReviewers } from "@/hooks/useMilestoneReviewers";
import { ReviewerType } from "@/hooks/useReviewerAssignment";
import { useApplicationAccess } from "@/src/features/applications/hooks/use-application-access";
import type { CommentInputProps } from "../types";
import { CommentMarkdownInput } from "./CommentMarkdownInput";

const MENTION_KEYS = new Set(["ArrowDown", "ArrowUp", "Enter", "Escape"]);

export function CommentInput({
  value,
  onChange,
  onSubmit,
  placeholder = "Add a comment... (Ctrl+Enter to send)",
  disabled = false,
  isLoading = false,
  programId,
  isAdmin = false,
  referenceNumber,
  fullEditor = false,
}: CommentInputProps) {
  const enableMentions = !!programId;
  const editorContainerRef = useRef<HTMLDivElement>(null);

  const mentionEditor = useMentionEditor({
    enabled: enableMentions,
    editorRef: editorContainerRef,
  });

  const { data: reviewers } = useAllReviewers(programId ?? "");
  const { addReviewer, isAdding } = useMilestoneReviewers(programId ?? "");
  const { data: granteeContacts } = useGranteeContacts(referenceNumber);
  const { isOwner, canReview } = useApplicationAccess(programId ?? "", referenceNumber);
  const { inviteGrantee, isInviting: isInvitingGrantee } =
    useInviteApplicationGrantee(referenceNumber);
  const canInviteGrantee = isOwner || canReview;

  const filteredReviewers = useMemo(() => {
    if (!reviewers) return [];
    if (!mentionEditor.filterText) return reviewers;
    const lower = mentionEditor.filterText.toLowerCase();
    return reviewers.filter(
      (r) => r.name.toLowerCase().includes(lower) || r.email.toLowerCase().includes(lower)
    );
  }, [reviewers, mentionEditor.filterText]);

  const filteredGrantees = useMemo(() => {
    if (!granteeContacts) return [];
    if (!mentionEditor.filterText) return granteeContacts;
    const lower = mentionEditor.filterText.toLowerCase();
    return granteeContacts.filter(
      (g) =>
        g.name.toLowerCase().includes(lower) ||
        g.role.toLowerCase().includes(lower) ||
        g.email.toLowerCase().includes(lower)
    );
  }, [granteeContacts, mentionEditor.filterText]);

  // Combined selectable items for keyboard navigation (reviewers first, then grantees with emails)
  const mentionItems = useMemo(
    () => [
      ...filteredReviewers.map((r) => ({ name: r.name, email: r.email })),
      ...filteredGrantees.filter((g) => !!g.email).map((g) => ({ name: g.name, email: g.email })),
    ],
    [filteredReviewers, filteredGrantees]
  );

  const handleContentChange = useCallback(
    (newValue: string) => {
      if (enableMentions) {
        mentionEditor.handleContentChange(newValue, onChange);
      } else {
        onChange(newValue);
      }
    },
    [enableMentions, mentionEditor, onChange]
  );

  const handleMentionSelect = useCallback(
    (reviewer: { name: string; email: string }) => {
      mentionEditor.handleSelectReviewer(reviewer, value, onChange);
    },
    [mentionEditor, value, onChange]
  );

  const handleInvited = useCallback(
    (reviewer: { name: string; email: string }) => {
      mentionEditor.handleInvitedReviewer(reviewer, value, onChange);
    },
    [mentionEditor, value, onChange]
  );

  const handleKeyDownCapture = useCallback(
    (e: React.KeyboardEvent) => {
      if (!mentionEditor.isAutocompleteOpen || !MENTION_KEYS.has(e.key)) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      mentionEditor.handleKeyDown(
        e.key,
        mentionItems,
        filteredReviewers.length,
        granteeContacts !== undefined,
        value,
        onChange,
        canInviteGrantee
      );
    },
    [
      mentionEditor,
      mentionItems,
      filteredReviewers.length,
      granteeContacts,
      value,
      onChange,
      canInviteGrantee,
    ]
  );

  const handleSubmit = useCallback(async () => {
    if (!value.trim() || disabled || isLoading) return;
    await onSubmit();
  }, [value, disabled, isLoading, onSubmit]);

  // Capture phase so the editor never applies its own Mod-Enter newline, which
  // desyncs its document from the cleared value after submit.
  const handleEditorKeyDownCapture = useCallback(
    (e: React.KeyboardEvent) => {
      if (
        fullEditor &&
        e.key === "Enter" &&
        (e.ctrlKey || e.metaKey) &&
        !mentionEditor.isAutocompleteOpen
      ) {
        e.preventDefault();
        e.stopPropagation();
        void handleSubmit();
        return;
      }
      if (enableMentions) handleKeyDownCapture(e);
    },
    [
      fullEditor,
      mentionEditor.isAutocompleteOpen,
      handleSubmit,
      enableMentions,
      handleKeyDownCapture,
    ]
  );

  const effectivePlaceholder = enableMentions
    ? `${placeholder} Use @ to mention reviewers.`
    : placeholder;

  return (
    <div className={fullEditor ? "flex flex-col gap-3" : "flex gap-2"}>
      <div
        ref={editorContainerRef}
        className="relative flex-1"
        onKeyDownCapture={fullEditor || enableMentions ? handleEditorKeyDownCapture : undefined}
      >
        {fullEditor ? (
          <MarkdownEditor
            value={value}
            onChange={handleContentChange}
            placeholder={effectivePlaceholder}
            isDisabled={disabled || isLoading}
          />
        ) : (
          <CommentMarkdownInput
            value={value}
            onChange={handleContentChange}
            onSubmit={handleSubmit}
            placeholder={effectivePlaceholder}
            disabled={disabled || isLoading}
            minHeight={100}
          />
        )}
        {enableMentions && programId && (
          <MentionAutocomplete
            programId={programId}
            isOpen={mentionEditor.isAutocompleteOpen}
            filterText={mentionEditor.filterText}
            isAdmin={isAdmin}
            selectedIndex={mentionEditor.selectedIndex}
            caretPosition={mentionEditor.caretPosition}
            onSelect={handleMentionSelect}
            onInviteNew={mentionEditor.handleOpenInviteModal}
            onInviteGrantee={
              canInviteGrantee ? mentionEditor.handleOpenInviteGranteeModal : undefined
            }
            onClose={mentionEditor.handleCloseAutocomplete}
            granteeContacts={granteeContacts}
          />
        )}
      </div>
      <div className={fullEditor ? "flex justify-end" : "flex flex-col justify-end gap-2"}>
        <Button
          size={fullEditor ? "sm" : undefined}
          onClick={handleSubmit}
          disabled={!value.trim() || disabled}
          isLoading={isLoading}
          aria-label="Send"
        >
          <Send className="w-4 h-4" />
          Send
        </Button>
      </div>
      {enableMentions && programId && (
        <InviteReviewerModal
          programId={programId}
          isOpen={mentionEditor.isInviteModalOpen}
          onClose={mentionEditor.handleCloseInviteModal}
          reviewerType={ReviewerType.MILESTONE}
          onInviteReviewer={addReviewer}
          isInviting={isAdding}
          onInvited={handleInvited}
        />
      )}
      {enableMentions && canInviteGrantee && (
        <InviteGranteeModal
          isOpen={mentionEditor.isInviteGranteeModalOpen}
          onClose={mentionEditor.handleCloseInviteGranteeModal}
          onInviteGrantee={inviteGrantee}
          isInviting={isInvitingGrantee}
          onInvited={handleInvited}
        />
      )}
    </div>
  );
}
