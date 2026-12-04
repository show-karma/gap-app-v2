"use client";

import { AlertCircle, RefreshCw } from "lucide-react";
import { useCallback, useMemo } from "react";
import CommentsTimeline from "@/components/FundingPlatform/ApplicationView/CommentsTimeline";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { ApplicationComment } from "@/types/funding-platform";
import { useRecommendationOptions } from "../hooks/use-recommendation-options";
import { useReviewerComments } from "../hooks/use-reviewer-comments";
import { getFinalRecommendations } from "../lib/recommendations";
import { FinalRecommendations } from "./FinalRecommendations";
import { RecommendationChip } from "./RecommendationChip";

interface ReviewerDiscussionTabProps {
  referenceNumber: string;
  programId?: string;
  /** Resolved reviewer/admin flag. Fails closed: false renders nothing and fetches nothing. */
  canView: boolean;
  /** Admins can remove anyone's message; reviewers only their own. */
  isAdmin: boolean;
  currentUserAddress?: string;
}

export function ReviewerDiscussionTab({ canView, ...props }: ReviewerDiscussionTabProps) {
  if (!canView) {
    return null;
  }

  return <ReviewerDiscussionContent {...props} />;
}

function ReviewerDiscussionContent({
  referenceNumber,
  programId,
  isAdmin,
  currentUserAddress,
}: Omit<ReviewerDiscussionTabProps, "canView">) {
  const { comments, isLoading, error, refetch, addComment, editComment, deleteComment } =
    useReviewerComments(referenceNumber);
  const recommendationOptions = useRecommendationOptions();

  const optionsByValue = useMemo(
    () => new Map(recommendationOptions.options.map((option) => [option.value, option])),
    [recommendationOptions.options]
  );
  const finalRecommendations = useMemo(() => getFinalRecommendations(comments), [comments]);
  const finalIds = useMemo(
    () => new Set(finalRecommendations.map((comment) => comment.id)),
    [finalRecommendations]
  );

  const renderCommentBadge = useCallback(
    (comment: ApplicationComment) =>
      comment.recommendation ? (
        <RecommendationChip
          value={comment.recommendation}
          option={optionsByValue.get(comment.recommendation)}
          superseded={!finalIds.has(comment.id)}
        />
      ) : null,
    [optionsByValue, finalIds]
  );

  if (error) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-destructive">
              <AlertCircle className="h-5 w-5" />
              <span>Failed to load the reviewer discussion.</span>
            </div>
            <Button variant="ghost" size="sm" onClick={() => refetch()}>
              <RefreshCw className="h-4 w-4" />
              Retry
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {finalRecommendations.length > 0 && (
        <FinalRecommendations
          finalRecommendations={finalRecommendations}
          optionsByValue={optionsByValue}
        />
      )}
      <CommentsTimeline
        applicationId={referenceNumber}
        comments={comments}
        statusHistory={[]}
        isAdmin={isAdmin}
        currentUserAddress={currentUserAddress}
        isLoading={isLoading}
        onCommentAdd={addComment}
        onCommentEdit={editComment}
        onCommentDelete={deleteComment}
        programId={programId}
        enableMentions={!!programId}
        title={null}
        fullEditor
        placeholder="Discuss this application with other reviewers..."
        emptyTitle="No reviewer discussion yet"
        emptyDescription="Only reviewers and admins can see this thread. Applicants never do."
        draftKey={`reviewer-discussion:${referenceNumber}`}
        renderCommentBadge={renderCommentBadge}
      />
    </div>
  );
}
