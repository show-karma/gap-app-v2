"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";
import { useAuth } from "@/hooks/useAuth";
import { HttpError } from "@/utilities/api/errors";
import { getNote, saveNote as saveNoteRequest } from "../api/notes-service";
import type { ApplicationNote } from "../types";

interface UseApplicationNoteOptions {
  referenceNumber: string;
  /**
   * Resolved access flag. The query is DISABLED unless this is true. Must be
   * the resolved (fail-closed) value.
   */
  canViewNotes: boolean;
}

const QUERY_KEY_PREFIX = "application-note";
const MAX_RETRIES = 2;

const noteQueryKey = (referenceNumber: string) => [QUERY_KEY_PREFIX, referenceNumber];

const isForbidden = (error: unknown) => error instanceof HttpError && error.status === 403;

const retryUnlessForbidden = (failureCount: number, error: unknown) =>
  !isForbidden(error) && failureCount < MAX_RETRIES;

/**
 * The notes endpoint is the single source of truth for who may read notes
 * (staff, community admins, the program's Admin Emails). The tab shows only
 * once that request succeeds; a 403 hides it. Shares the cache with
 * `useApplicationNote`, so the tab content does not refetch.
 */
export function useCanAccessApplicationNotes({
  referenceNumber,
  enabled,
}: {
  referenceNumber: string;
  enabled: boolean;
}): boolean {
  const { authenticated } = useAuth();
  const { isSuccess } = useQuery({
    queryKey: noteQueryKey(referenceNumber),
    queryFn: () => getNote(referenceNumber),
    enabled: !!referenceNumber && authenticated && enabled,
    retry: retryUnlessForbidden,
    staleTime: 1000 * 60 * 2,
    gcTime: 1000 * 60 * 5,
  });
  return enabled && isSuccess;
}

export function useApplicationNote({ referenceNumber, canViewNotes }: UseApplicationNoteOptions) {
  const { authenticated } = useAuth();
  const queryClient = useQueryClient();

  const queryKey = useMemo(() => noteQueryKey(referenceNumber), [referenceNumber]);

  const {
    data: note = null,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey,
    queryFn: () => getNote(referenceNumber),
    enabled: !!referenceNumber && authenticated && canViewNotes,
    retry: retryUnlessForbidden,
    staleTime: 1000 * 60 * 2,
    gcTime: 1000 * 60 * 5,
  });

  const saveNoteMutation = useMutation({
    mutationFn: (content: string) => saveNoteRequest(referenceNumber, content),
    onSuccess: (saved) => {
      queryClient.setQueryData<ApplicationNote>(queryKey, saved);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });

  const saveNote = useCallback(
    async (content: string) => {
      await saveNoteMutation.mutateAsync(content);
    },
    [saveNoteMutation.mutateAsync]
  );

  return {
    note,
    isLoading,
    error: error as Error | null,
    saveNote,
    isSaving: saveNoteMutation.isPending,
    refetch,
  };
}
