"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import toast from "react-hot-toast";
import { useAuth } from "@/hooks/useAuth";
import { track } from "@/utilities/analytics/client";
import { QUERY_KEYS } from "@/utilities/queryKeys";
import { GrantCommentsService } from "../api/grant-comments-service";
import type { GrantComment } from "../types";

interface UseGrantCommentsOptions {
  projectUID: string;
  programId: string;
}

export function useGrantComments({ projectUID, programId }: UseGrantCommentsOptions) {
  const { authenticated } = useAuth();
  const queryClient = useQueryClient();

  const queryKey = QUERY_KEYS.GRANTS.COMMENTS(projectUID, programId);

  const {
    data: comments = [],
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey,
    queryFn: () => GrantCommentsService.getComments(projectUID, programId),
    enabled: !!projectUID && !!programId && authenticated,
    staleTime: 1000 * 60 * 2,
    gcTime: 1000 * 60 * 5,
  });

  const addCommentMutation = useMutation({
    mutationFn: (content: string) =>
      GrantCommentsService.createComment(projectUID, programId, content),
    onMutate: async (content) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<GrantComment[]>(queryKey);
      queryClient.setQueryData<GrantComment[]>(queryKey, (old) => [
        ...(old ?? []),
        {
          id: `optimistic-${Date.now()}`,
          projectUID,
          programId,
          authorAddress: "",
          authorRole: "admin",
          content,
          isDeleted: false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ]);
      return { previous };
    },
    onSuccess: () => {
      track("comment_posted", { target_type: "grant", is_public: false, is_reply: false });
    },
    onError: (_err, _content, context) => {
      if (context?.previous) {
        queryClient.setQueryData<GrantComment[]>(queryKey, context.previous);
      }
      toast.error("Failed to post comment. Please try again.");
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });

  const editCommentMutation = useMutation({
    mutationFn: ({ commentId, content }: { commentId: string; content: string }) =>
      GrantCommentsService.editComment(commentId, content),
    onMutate: async ({ commentId, content }) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<GrantComment[]>(queryKey);
      queryClient.setQueryData<GrantComment[]>(
        queryKey,
        (old) =>
          old?.map((c) =>
            c.id === commentId ? { ...c, content, updatedAt: new Date().toISOString() } : c
          ) ?? []
      );
      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData<GrantComment[]>(queryKey, context.previous);
      }
      toast.error("Failed to edit comment. Please try again.");
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });

  const deleteCommentMutation = useMutation({
    mutationFn: (commentId: string) => GrantCommentsService.deleteComment(commentId),
    onMutate: async (commentId) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<GrantComment[]>(queryKey);
      queryClient.setQueryData<GrantComment[]>(
        queryKey,
        (old) => old?.filter((c) => c.id !== commentId) ?? []
      );
      return { previous };
    },
    onError: (_err, _commentId, context) => {
      if (context?.previous) {
        queryClient.setQueryData<GrantComment[]>(queryKey, context.previous);
      }
      toast.error("Failed to delete comment. Please try again.");
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });

  const createCommentAsync = useCallback(
    async ({ content }: { content: string }) => {
      if (!content.trim()) return;
      await addCommentMutation.mutateAsync(content);
    },
    [addCommentMutation.mutateAsync]
  );

  const editCommentAsync = useCallback(
    async ({ commentId, content }: { commentId: string; content: string }) => {
      if (!content.trim()) return;
      await editCommentMutation.mutateAsync({ commentId, content });
    },
    [editCommentMutation.mutateAsync]
  );

  const deleteCommentAsync = useCallback(
    async (commentId: string) => {
      await deleteCommentMutation.mutateAsync(commentId);
    },
    [deleteCommentMutation.mutateAsync]
  );

  return {
    comments,
    isLoading,
    error: error as Error | null,
    createCommentAsync,
    editCommentAsync,
    deleteCommentAsync,
    refetch,
  };
}
