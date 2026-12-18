import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getEmailMigration,
  sendEmailMigrationCode,
  startEmailMigration,
  verifyEmailMigrationCode,
} from "../email-migration.service";
import type { EmailMigration } from "../types";

const POLL_MS = 3000;

const queryKey = (userId: string | undefined) => ["email-migration", userId];

export function useEmailMigration(userId: string | undefined) {
  return useQuery({
    queryKey: queryKey(userId),
    queryFn: ({ signal }) => getEmailMigration(signal),
    enabled: Boolean(userId),
    refetchInterval: ({ state }) =>
      state.data?.status === "running" && !state.data.canRetry ? POLL_MS : false,
  });
}

export const useSendEmailMigrationCode = () => useMutation({ mutationFn: sendEmailMigrationCode });

export const useVerifyEmailMigrationCode = () =>
  useMutation({
    mutationFn: ({ email, code }: { email: string; code: string }) =>
      verifyEmailMigrationCode(email, code),
  });

export function useStartEmailMigration(userId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: startEmailMigration,
    onSuccess: (migration) => queryClient.setQueryData<EmailMigration>(queryKey(userId), migration),
  });
}
