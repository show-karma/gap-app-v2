/* eslint-disable @next/next/no-img-element */

import { zodResolver } from "@hookform/resolvers/zod";
import { GrantUpdate } from "@show-karma/karma-gap-sdk";
import { usePathname, useRouter } from "next/navigation";
import type { FC } from "react";
import { useState } from "react";
import type { SubmitHandler } from "react-hook-form";
import { useForm } from "react-hook-form";
import { useAccount } from "wagmi";
import { z } from "zod";
import { Button } from "@/components/Utilities/Button";
import { MarkdownEditor } from "@/components/Utilities/MarkdownEditor";
import { useAttestationToast } from "@/hooks/useAttestationToast";
import { useGap } from "@/hooks/useGap";
import { useSetupChainAndWallet } from "@/hooks/useSetupChainAndWallet";
import { useWallet } from "@/hooks/useWallet";
import { useProjectGrants } from "@/hooks/v2/useProjectGrants";
import { getProjectGrants } from "@/services/project-grants.service";
import { useProjectStore } from "@/store";
import { useGrantStore } from "@/store/grant";
import { useShareDialogStore } from "@/store/modals/shareDialog";
import type { Grant } from "@/types/v2/grant";
import { track } from "@/utilities/analytics/client";
import { api } from "@/utilities/api/client";
import {
  ATTESTATION_TEXT_COUNTER_THRESHOLD,
  ATTESTATION_TEXT_MAX_LENGTH,
} from "@/utilities/attestationLimits";
import { INDEXER } from "@/utilities/indexer";
import { MESSAGES } from "@/utilities/messages";
import { PAGES } from "@/utilities/pages";
import { refreshProjectQueries } from "@/utilities/queries/refreshProjectQueries";
import { queryClient } from "@/utilities/query-client";
import { urlRegex } from "@/utilities/regexs/urlRegex";
import { sanitizeObject } from "@/utilities/sanitize";
import { SHARE_TEXTS } from "@/utilities/share/text";
import { cn } from "@/utilities/tailwind";
import { errorManager } from "../Utilities/errorManager";

const updateSchema = z.object({
  title: z
    .string()
    .min(3, { message: MESSAGES.GRANT.UPDATE.FORM.TITLE.MIN })
    .max(50, { message: MESSAGES.GRANT.UPDATE.FORM.TITLE.MAX }),
  description: z
    .string()
    .min(3, { message: MESSAGES.GRANT.UPDATE.FORM.DESCRIPTION })
    .max(ATTESTATION_TEXT_MAX_LENGTH, { message: MESSAGES.PROJECT_UPDATE_FORM.TEXT.MAX }),
  proofOfWork: z
    .string()
    .refine((value) => urlRegex.test(value), {
      message: "Please enter a valid URL",
    })
    .optional()
    .or(z.literal("")),
  completionPercentage: z.string().refine(
    (value) => {
      // Number("") === 0 and Number(" ") === 0, so an empty or whitespace-only
      // string would slip through as 0%
      if (value.trim() === "") return false;
      const num = Number(value);
      return !Number.isNaN(num) && num >= 0 && num <= 100;
    },
    {
      message: "Please enter a number between 0 and 100",
    }
  ),
});

const labelStyleDefault = "text-sm font-bold text-black dark:text-zinc-100";
const inputStyleDefault =
  "mt-2 w-full rounded-lg border border-gray-200 bg-white px-4 py-3 text-gray-900 placeholder:text-gray-300 dark:bg-zinc-800 dark:border-zinc-700 dark:text-zinc-100 dark:placeholder-zinc-300";

type UpdateType = z.infer<typeof updateSchema>;

interface GrantUpdateFormProps {
  grant: Grant;
  labelStyleProps?: string;
  inputStyleProps?: string;
  afterSubmit?: () => void;
}

export const GrantUpdateForm: FC<GrantUpdateFormProps> = ({
  grant,
  labelStyleProps = labelStyleDefault,
  inputStyleProps = inputStyleDefault,
  afterSubmit,
}) => {
  const labelStyle = cn(labelStyleDefault, labelStyleProps);
  const inputStyle = cn(inputStyleDefault, inputStyleProps);
  const setGrant = useGrantStore((state) => state.setGrant);

  const { address } = useAccount();
  const { chain } = useAccount();
  const { switchChainAsync } = useWallet();
  const { setupChainAndWallet } = useSetupChainAndWallet();
  const project = useProjectStore((state) => state.project);
  const projectIdOrSlug = project?.details?.slug || project?.uid || "";
  const { refetch: refetchGrants } = useProjectGrants(projectIdOrSlug);
  const [noProofCheckbox, setNoProofCheckbox] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting, isValid },
  } = useForm<UpdateType>({
    resolver: zodResolver(updateSchema),
    reValidateMode: "onChange",
    mode: "onChange",
  });
  const [isLoading, setIsLoading] = useState(false);

  const onSubmit: SubmitHandler<UpdateType> = async (data, event) => {
    event?.preventDefault();
    event?.stopPropagation();
    setIsLoading(true);
    await createGrantUpdate(grant, data).finally(() => {
      setIsLoading(false);
    });
  };

  const {
    startAttestation,
    showSuccess,
    showError,
    dismiss,
    updateStep,
    changeStepperStep,
    setIsStepper,
  } = useAttestationToast();

  const { gap } = useGap();

  const { openShareDialog } = useShareDialogStore();

  const router = useRouter();
  const pathname = usePathname();

  const createGrantUpdate = async (grantToUpdate: Grant, data: UpdateType) => {
    if (!project) return;
    startAttestation("Posting update...");
    try {
      const setup = await setupChainAndWallet({
        targetChainId: grantToUpdate.chainID,
        currentChainId: chain?.id,
        switchChainAsync,
      });

      if (!setup) {
        setIsLoading(false);
        return;
      }

      const { walletSigner, gapClient } = setup;

      const sanitizedGrantUpdate = sanitizeObject({
        text: data.description,
        title: data.title,
        proofOfWork: data.proofOfWork,
        completionPercentage: data.completionPercentage,
        type: "grant-update",
      });
      const grantUpdate = new GrantUpdate({
        data: sanitizedGrantUpdate,
        recipient: (grantToUpdate.recipient || address) as `0x${string}`,
        refUID: grantToUpdate.uid as `0x${string}`,
        schema: gapClient.findSchema("GrantDetails"),
      });

      await grantUpdate.attest(walletSigner as any, changeStepperStep).then(async (res) => {
        let retries = 1000;
        const txHash = res?.tx[0]?.hash;
        if (txHash) {
          await api.post(INDEXER.ATTESTATION_LISTENER(txHash, grantToUpdate.chainID), {});
        }
        updateStep("indexing");
        const attestUID = grantUpdate.uid;
        while (retries > 0) {
          try {
            const fetchedGrants = await getProjectGrants(projectIdOrSlug);
            const updatedGrant = fetchedGrants.find((g) => g.uid === grantToUpdate.uid);

            const alreadyExists = updatedGrant?.updates?.find((u) => u.uid === attestUID);
            if (alreadyExists) {
              retries = 0;
              track("grant_update_posted", {
                grant_id: grantToUpdate.uid,
                community_id: grantToUpdate.data?.communityUID ?? null,
              });
              showSuccess(MESSAGES.GRANT.GRANT_UPDATE.SUCCESS);
              afterSubmit?.();
              // The poll read the service directly; the cached grants and the
              // profile feed (observed statically) still hold the old data.
              void refreshProjectQueries(queryClient, {
                identifiers: [project.uid, project.details?.slug],
                families: ["project-updates", "project-grants"],
              });
              setTimeout(() => {
                const targetPath = PAGES.PROJECT.SCREENS.SELECTED_SCREEN(
                  project.details?.slug || project.uid,
                  grantToUpdate.uid,
                  "milestones-and-updates"
                );

                openShareDialog({
                  modalShareText: `Update posted for your ${grant.details?.title}!`,
                  modalShareSecondText: `Your progress is now onchain. Every update builds your reputation and brings your vision closer to reality. Keep building!`,
                  shareText: SHARE_TEXTS.GRANT_UPDATE(
                    grant.details?.title as string,
                    (project.details?.slug || project.uid) as string,
                    grantToUpdate.uid
                  ),
                });

                // Let the share dialog render before any route transition.
                if (pathname !== targetPath) {
                  setTimeout(() => {
                    router.push(targetPath);
                  }, 250);
                }
              }, 1500);
            }
          } catch {
            // Ignore polling errors, continue retrying
          }
          retries -= 1;
          // eslint-disable-next-line no-await-in-loop, no-promise-executor-return
          await new Promise((resolve) => setTimeout(resolve, 1500));
        }
      });
    } catch (error) {
      showError(MESSAGES.GRANT.GRANT_UPDATE.ERROR);
      errorManager(
        `Error creating grant update for grant ${grantToUpdate.uid} from project ${project.uid}`,
        error,
        {
          grantUID: grantToUpdate.uid,
          projectUID: project.uid,
          address: address,
          data: {
            text: data.description,
            title: data.title,
            proofOfWork: data.proofOfWork,
            type: "grant-update",
          },
        }
      );
    } finally {
      setIsStepper(false);
    }
  };

  return (
    <div className="flex flex-1">
      <form onSubmit={handleSubmit(onSubmit)} className="flex w-full flex-col gap-4">
        <div className="flex w-full flex-col">
          <label htmlFor="update-title" className={labelStyle}>
            Title *
          </label>
          <input
            id="update-title"
            className={inputStyle}
            placeholder="Ex: Backend dev work complete"
            {...register("title")}
          />
          <p className="text-base text-red-400">{errors.title?.message}</p>
        </div>

        <div className="flex w-full gap-2 flex-col">
          <label htmlFor="update-description" className={labelStyle}>
            Description *
          </label>
          <div className="w-full bg-transparent" data-color-mode="light">
            <MarkdownEditor
              className="bg-transparent"
              value={watch("description") || ""}
              error={
                errors.description?.type === "too_big" ? errors.description.message : undefined
              }
              characterLimit={ATTESTATION_TEXT_MAX_LENGTH}
              showCharacterCount
              characterCountThreshold={ATTESTATION_TEXT_COUNTER_THRESHOLD}
              onChange={(newValue: string) => {
                setValue("description", newValue || "", {
                  shouldValidate: true,
                });
              }}
              placeholderText="Conducted user research and published a report, worked with our developers, added new features, etc."
            />
          </div>
        </div>
        <div className="flex w-full flex-col">
          <label htmlFor="update-proof-of-work" className={labelStyle}>
            Output of your work *
          </label>
          <p className="text-sm text-gray-500">
            Provide a link that demonstrates your work. This could be a link to a tweet
            announcement, a dashboard, a Google Doc, a blog post, a video, or any other resource
            that highlights the progress or result of your work
          </p>
          <div className="flex flex-row gap-2 items-center py-2">
            <input
              type="checkbox"
              className="rounded-sm w-5 h-5 bg-white fill-black"
              checked={noProofCheckbox}
              onChange={() => {
                setNoProofCheckbox((oldValue) => !oldValue);
                setValue("proofOfWork", "", {
                  shouldValidate: true,
                });
              }}
            />
            <p className="text-base text-zinc-900 dark:text-zinc-100">{`I don't have any output to show for this milestone`}</p>
          </div>
          <input
            id="update-proof-of-work"
            className={cn(inputStyle, "disabled:opacity-50")}
            disabled={!!noProofCheckbox}
            placeholder="Add links to charts, videos, dashboards etc. that evaluators can verify your work"
            {...register("proofOfWork")}
          />
          <p className="text-base text-red-400">{errors.proofOfWork?.message}</p>
        </div>
        <div className="flex w-full flex-row items-center gap-4 py-2">
          <label htmlFor="completion-percentage" className={labelStyle}>
            What % of your grant is complete? *
          </label>
          <div className="flex flex-col">
            <input
              id="completion-percentage"
              type="number"
              min="0"
              max="100"
              placeholder="0-100"
              className={cn(inputStyle, "w-24 mt-0")}
              {...register("completionPercentage")}
            />
            <p className="text-xs text-red-400 mt-1">{errors.completionPercentage?.message}</p>
          </div>
        </div>
        <div className="flex w-full flex-row-reverse">
          <Button
            type="submit"
            className="flex w-max flex-row bg-slate-600 text-slate-200 hover:bg-slate-800 hover:text-slate-200"
            disabled={isSubmitting || !isValid || (!noProofCheckbox && !watch("proofOfWork"))}
            isLoading={isSubmitting || isLoading}
          >
            Post update
          </Button>
        </div>
      </form>
    </div>
  );
};
