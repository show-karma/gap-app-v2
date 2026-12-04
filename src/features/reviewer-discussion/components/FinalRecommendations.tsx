import pluralize from "pluralize";
import { type MouseEvent, memo } from "react";
import EthereumAddressToProfileName from "@/components/EthereumAddressToProfileName";
import { commentAnchorId } from "@/components/FundingPlatform/ApplicationView/CommentItem";
import type { ApplicationComment, ReviewerRecommendationOption } from "@/types/funding-platform";
import { renderRelativeTime } from "@/utilities/formatRelativeTime";
import { revealComment, toCommentExcerpt } from "../lib/recommendations";
import { RecommendationChip } from "./RecommendationChip";

interface FinalRecommendationsProps {
  finalRecommendations: ApplicationComment[];
  optionsByValue: Map<string, ReviewerRecommendationOption>;
}

const FinalRecommendationRow = memo(function FinalRecommendationRow({
  comment,
  option,
}: {
  comment: ApplicationComment;
  option?: ReviewerRecommendationOption;
}) {
  const anchorId = commentAnchorId(comment.id);
  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    revealComment(anchorId);
  };

  return (
    <li>
      <a
        href={`#${anchorId}`}
        onClick={handleClick}
        className="-mx-2 block rounded-md px-2 py-2.5 transition-colors hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:hover:bg-zinc-800/60"
      >
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="min-w-0 basis-full truncate text-sm font-medium text-gray-900 sm:basis-auto sm:flex-1 dark:text-gray-100">
            {comment.authorName || <EthereumAddressToProfileName address={comment.authorAddress} />}
          </span>
          <RecommendationChip value={comment.recommendation ?? ""} option={option} />
          <span className="text-xs tabular-nums text-gray-500 dark:text-gray-400">
            {renderRelativeTime(comment.createdAt)}
          </span>
        </span>
        <span className="mt-1 line-clamp-2 block text-sm text-gray-600 dark:text-gray-300">
          {toCommentExcerpt(comment.content)}
        </span>
      </a>
    </li>
  );
});

export function FinalRecommendations({
  finalRecommendations,
  optionsByValue,
}: FinalRecommendationsProps) {
  return (
    <section
      aria-labelledby="reviewer-verdicts-heading"
      className="rounded-lg border border-gray-200 px-4 py-3 dark:border-zinc-700"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h3
          id="reviewer-verdicts-heading"
          className="text-sm font-semibold text-gray-900 dark:text-gray-100"
        >
          Reviewer verdicts
        </h3>
        <span className="text-xs text-gray-500 dark:text-gray-400">
          {finalRecommendations.length} {pluralize("reviewer", finalRecommendations.length)}
        </span>
      </div>
      <ul className="mt-1 divide-y divide-gray-100 dark:divide-zinc-800">
        {finalRecommendations.map((comment) => (
          <FinalRecommendationRow
            key={comment.id}
            comment={comment}
            option={optionsByValue.get(comment.recommendation ?? "")}
          />
        ))}
      </ul>
    </section>
  );
}
