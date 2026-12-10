/* eslint-disable @next/next/no-img-element */

import { Popover } from "@headlessui/react";
import { ChevronDownIcon } from "@heroicons/react/24/outline";
import { zodResolver } from "@hookform/resolvers/zod";
import { Milestone } from "@show-karma/karma-gap-sdk";
import { useRouter } from "next/navigation";
import type { FC } from "react";
import { useState } from "react";
import type { SubmitHandler } from "react-hook-form";
import { Controller, useForm } from "react-hook-form";
import type { Hex } from "viem";
import { useAccount } from "wagmi";
import { z } from "zod";
import { Button } from "@/components/Utilities/Button";
import { DatePicker } from "@/components/Utilities/DatePicker";
import { MarkdownEditor } from "@/components/Utilities/MarkdownEditor";
import { useAttestationToast } from "@/hooks/useAttestationToast";
import { useGap } from "@/hooks/useGap";
import { useSetupChainAndWallet } from "@/hooks/useSetupChainAndWallet";
import { useWallet } from "@/hooks/useWallet";
import { useProjectGrants } from "@/hooks/v2/useProjectGrants";
import { useIsCommunityAdmin } from "@/src/core/rbac/context/permission-context";
import { useOwnerStore, useProjectStore } from "@/store";
import type { Grant } from "@/types/v2/grant";
import { track } from "@/utilities/analytics/client";
import { api } from "@/utilities/api/client";
import {
  MILESTONE_DESCRIPTION_COUNTER_THRESHOLD,
  MILESTONE_DESCRIPTION_MAX_LENGTH,
  MILESTONE_DESCRIPTION_TOO_LONG_MESSAGE,
} from "@/utilities/attestationLimits";
import { formatDate } from "@/utilities/formatDate";
import { INDEXER } from "@/utilities/indexer";
import { MESSAGES } from "@/utilities/messages";
import { PAGES } from "@/utilities/pages";
import { sanitizeObject } from "@/utilities/sanitize";
import { errorManager } from "../Utilities/errorManager";

// Exported as a test seam so the refine's error-path fix (dates.startsAt, not
// dates.dates.startsAt) can be locked with a direct schema test instead of a
// brittle full-form render.
export const milestoneSchema = z.object({
  title: z
    .string()
    .min(3, { message: MESSAGES.MILESTONES.FORM.TITLE.MIN })
    .max(50, { message: MESSAGES.MILESTONES.FORM.TITLE.MAX }),
  priority: z.number().optional(),
  description: z
    .string()
    .max(MILESTONE_DESCRIPTION_MAX_LENGTH, { message: MILESTONE_DESCRIPTION_TOO_LONG_MESSAGE })
    .optional(),
  dates: z
    .object({
      endsAt: z.date({
        error: MESSAGES.MILESTONES.FORM.DATE,
      }),
      startsAt: z.date().optional(),
    })
    .refine(
      (data) => {
        const endsAt = data.endsAt.getTime() / 1000;
        const startsAt = data.startsAt ? data.startsAt.getTime() / 1000 : undefined;

        return startsAt ? startsAt <= endsAt : true;
      },
      {
        message: "Start date must be before the end date",
        // Relative to the `dates` object this refine is attached to; a
        // ["dates", "startsAt"] path would resolve to dates.dates.startsAt
        path: ["startsAt"],
      }
    ),
});

const labelStyle = "text-sm font-bold text-black dark:text-zinc-100";
const inputStyle =
  "mt-1 w-full rounded-lg border border-gray-200 bg-white px-4 py-3 text-gray-900 placeholder:text-gray-300 dark:bg-zinc-800 dark:border-zinc-700 dark:text-zinc-100";

type MilestoneType = z.infer<typeof milestoneSchema>;

interface MilestoneFormProps {
  grant: Grant;
  afterSubmit?: () => void;
}

export const MilestoneForm: FC<MilestoneFormProps> = ({
  grant: { uid, chainID, milestones },
  afterSubmit,
}) => {
  const isOwner = useOwnerStore((state) => state.isOwner);
  const [recipient, setRecipient] = useState("");

  const { address } = useAccount();
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    control,
    formState: { errors, isSubmitting, isValid },
  } = useForm<MilestoneType>({
    resolver: zodResolver(milestoneSchema),
    reValidateMode: "onChange",
    mode: "onChange",
  });
  const [isLoading, setIsLoading] = useState(false);
  const { gap } = useGap();
  const { chain } = useAccount();
  const { switchChainAsync } = useWallet();
  const { setupChainAndWallet, smartWalletAddress } = useSetupChainAndWallet();
  const refreshProject = useProjectStore((state) => state.refreshProject);
  const isCommunityAdmin = useIsCommunityAdmin();
  const project = useProjectStore((state) => state.project);
  const projectUID = project?.uid;
  const { refetch: refetchGrants } = useProjectGrants(projectUID || "");

  const {
    startAttestation,
    showLoading,
    showSuccess,
    showError,
    dismiss,
    updateStep,
    changeStepperStep,
    setIsStepper,
  } = useAttestationToast();

  const router = useRouter();

  const onSubmit: SubmitHandler<MilestoneType> = async (data, event) => {
    event?.preventDefault();
    event?.stopPropagation();
    if (!gap) throw new Error("Please, connect a wallet");
    setIsLoading(true);
    startAttestation("Creating milestone...");
    const milestone = sanitizeObject({
      title: data.title,
      description: data.description || "",
      endsAt: data.dates.endsAt.getTime() / 1000,
      startsAt: data.dates.startsAt ? data.dates.startsAt.getTime() / 1000 : undefined,
      priority: data.priority,
    });

    try {
      const setup = await setupChainAndWallet({
        targetChainId: chainID,
        currentChainId: chain?.id,
        switchChainAsync,
      });

      if (!setup) {
        setIsLoading(false);
        return;
      }

      const { walletSigner, gapClient } = setup;

      const milestoneToAttest = new Milestone({
        refUID: uid as `0x${string}`,
        schema: gapClient.findSchema("Milestone"),
        recipient: (recipient as Hex) || smartWalletAddress || address,
        data: milestone,
      });
      await milestoneToAttest.attest(walletSigner as any, changeStepperStep).then(async (res) => {
        let retries = 1000;
        const txHash = res?.tx[0]?.hash;
        if (txHash) {
          try {
            await api.post(INDEXER.ATTESTATION_LISTENER(txHash, milestoneToAttest.chainID), {});
          } catch (error) {
            // Best-effort notification: the indexer's own blockchain listener
            // will eventually catch up, so a failed HTTP nudge here must not
            // block the success/indexing flow below (matches legacy
            // fetchData behavior — see utilities/indexer-notification.ts).
            errorManager("Failed to notify indexer of new attestation", error, {
              txHash,
              chainId: milestoneToAttest.chainID,
            });
          }
        }
        updateStep("indexing");
        while (retries > 0) {
          try {
            const { data: fetchedGrants } = await refetchGrants();
            const fetchedGrant = (fetchedGrants || []).find((g) => g.uid === uid);
            const milestoneExists = fetchedGrant?.milestones?.find(
              (m) => m.uid === milestoneToAttest.uid
            );
            if (milestoneExists) {
              retries = 0;
              track("milestone_created", {
                grant_id: uid,
                project_id: project?.uid ?? "",
                has_due_date: Boolean(data.dates.endsAt),
              });
              showSuccess(MESSAGES.MILESTONES.CREATE.SUCCESS);
              router.push(
                PAGES.PROJECT.SCREENS.SELECTED_SCREEN(
                  (project?.details?.slug || project?.uid) as string,
                  fetchedGrant?.uid as string,
                  "milestones-and-updates"
                )
              );
              setTimeout(() => {
                router.refresh();
                afterSubmit?.();
              }, 1500);
            }
            retries -= 1;
            // eslint-disable-next-line no-await-in-loop, no-promise-executor-return
            await new Promise((resolve) => setTimeout(resolve, 1500));
          } catch {
            retries -= 1;
            // eslint-disable-next-line no-await-in-loop, no-promise-executor-return
            await new Promise((resolve) => setTimeout(resolve, 1500));
          }
        }
      });
    } catch (error) {
      console.error(error);
      showError(MESSAGES.MILESTONES.CREATE.ERROR(data.title));
      errorManager(MESSAGES.MILESTONES.CREATE.ERROR(data.title), error, {
        grantUID: uid,
        projectUID: projectUID,
        address: address,
        data: milestone,
      });
    } finally {
      setIsLoading(false);
      setIsStepper(false);
    }
  };

  const priorities = Array.from({ length: 5 }, (_, index) => index + 1);

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex w-full flex-col gap-4">
      <div className="flex w-full flex-col">
        <label htmlFor="milestone-title" className={labelStyle}>
          Milestone title *
        </label>
        <input
          id="milestone-title"
          className={inputStyle}
          placeholder="Ex: Finalize requirements"
          {...register("title")}
        />
        <p className="text-base text-red-400">{errors.title?.message}</p>
      </div>
      <div className="flex w-full flex-row items-center justify-between gap-4">
        <div className="flex w-full flex-row justify-between gap-4">
          <Controller
            name="priority"
            control={control}
            render={({ field, formState, fieldState }) => (
              <div className="flex w-full flex-col gap-2">
                <div className={labelStyle}>Milestone priority (optional)</div>
                <div>
                  <Popover className="relative">
                    <Popover.Button className="max-lg:w-full w-max text-sm flex-row flex gap-2 items-center text-black dark:text-white border border-gray-200 bg-white dark:bg-zinc-800 px-4 py-2 rounded-md">
                      {field.value ? `Priority ${field.value}` : `Select priority`}
                      <ChevronDownIcon className="ml-auto h-4 w-4 opacity-50 text-black dark:text-white" />
                    </Popover.Button>
                    <Popover.Panel className="absolute z-10 bg-white dark:bg-zinc-800 mt-4 rounded-md w-[160px] scroll-smooth overflow-y-auto overflow-x-hidden py-2">
                      {({ close }) => (
                        <>
                          <button
                            key={"none"}
                            className="cursor-pointer hover:opacity-75 text-sm flex flex-row items-center justify-start py-2 px-4 hover:bg-zinc-200 dark:hover:bg-zinc-900 w-full disabled:opacity-30 disabled:cursor-not-allowed disabled:bg-zinc-200 dark:disabled:bg-zinc-900"
                            onClick={(event) => {
                              event?.preventDefault();
                              event?.stopPropagation();
                              field.onChange(undefined);
                              setValue("priority", undefined, {
                                shouldValidate: true,
                              });

                              close();
                            }}
                          >
                            None
                          </button>
                          {priorities.map((priority) => (
                            <button
                              key={priority}
                              className="cursor-pointer hover:opacity-75 text-sm flex flex-row items-center justify-start py-2 px-4 hover:bg-zinc-200 dark:hover:bg-zinc-900 w-full disabled:opacity-30 disabled:cursor-not-allowed disabled:bg-zinc-200 dark:disabled:bg-zinc-900"
                              disabled={milestones?.some((m) => m.priority === priority)}
                              onClick={(event) => {
                                event?.preventDefault();
                                event?.stopPropagation();
                                if (watch("priority") === priority) {
                                  field.onChange(undefined);
                                  setValue("priority", undefined, {
                                    shouldValidate: true,
                                  });
                                } else {
                                  field.onChange(priority);
                                  setValue("priority", priority, {
                                    shouldValidate: true,
                                  });
                                }
                                close();
                              }}
                            >
                              Priority {priority}
                            </button>
                          ))}
                        </>
                      )}
                    </Popover.Panel>
                  </Popover>
                </div>
                <p className="text-base text-red-400">{formState.errors.priority?.message}</p>
              </div>
            )}
          />
        </div>
      </div>
      <div className="flex w-full flex-row items-center justify-between gap-4">
        <div className="flex w-full flex-row justify-between gap-4">
          <Controller
            name="dates.startsAt"
            control={control}
            render={({ field, formState }) => (
              <div className="flex w-full flex-col gap-2">
                <div className={labelStyle}>Start date (optional)</div>
                <DatePicker
                  selected={field.value}
                  onSelect={(date) => {
                    if (formatDate(date) === formatDate(watch("dates.startsAt") || "")) {
                      setValue("dates.startsAt", undefined, {
                        shouldValidate: true,
                      });
                      field.onChange(undefined);
                    } else {
                      setValue("dates.startsAt", date, {
                        shouldValidate: true,
                      });
                      field.onChange(date);
                    }
                  }}
                  placeholder="Pick a date"
                  clearButtonFn={() => {
                    setValue("dates.startsAt", undefined, {
                      shouldValidate: true,
                    });
                    field.onChange(undefined);
                  }}
                />
                <p className="text-base text-red-400">
                  {formState.errors.dates?.startsAt?.message}
                </p>
              </div>
            )}
          />
        </div>
        <div className="flex w-full flex-row justify-between gap-4">
          <Controller
            name="dates.endsAt"
            control={control}
            render={({ field, formState }) => (
              <div className="flex w-full flex-col gap-2">
                <div className={labelStyle}>End date *</div>
                <DatePicker
                  selected={field.value}
                  onSelect={(date) => {
                    setValue("dates.endsAt", date, {
                      shouldValidate: true,
                    });
                    field.onChange(date);
                  }}
                  minDate={watch("dates.startsAt")}
                  placeholder="Pick a date"
                />
                <p className="text-base text-red-400">{formState.errors.dates?.endsAt?.message}</p>
              </div>
            )}
          />
        </div>
      </div>
      {(isOwner || isCommunityAdmin) && (
        <div className="flex w-full flex-col gap-2">
          <label htmlFor="tags-input" className={labelStyle}>
            Recipient address
          </label>
          <input
            id="tags-input"
            type="text"
            className={inputStyle}
            placeholder="0xab...0xbf2"
            onChange={(e) => setRecipient(e.target.value)}
          />
        </div>
      )}
      <div className="flex w-full flex-col">
        <label htmlFor="milestone-description" className={labelStyle}>
          Milestone description (optional)
        </label>
        <div className="mt-2 w-full bg-transparent" data-color-mode="light">
          <MarkdownEditor
            value={watch("description") || ""}
            error={errors.description?.message}
            characterLimit={MILESTONE_DESCRIPTION_MAX_LENGTH}
            showCharacterCount
            characterCountThreshold={MILESTONE_DESCRIPTION_COUNTER_THRESHOLD}
            onChange={(newValue: string) => {
              setValue("description", newValue || "", {
                shouldValidate: true,
              });
            }}
            placeholderText="Please provide a concise description of your objectives for this milestone"
          />
        </div>
      </div>

      <div className="flex w-full flex-row-reverse">
        <Button
          type="submit"
          className="flex w-max flex-row bg-slate-600 text-slate-200"
          disabled={isSubmitting || !isValid}
          isLoading={isSubmitting || isLoading}
        >
          Create milestone
        </Button>
      </div>
    </form>
  );
};
