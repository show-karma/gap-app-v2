import { CheckIcon, ChevronDownIcon } from "@heroicons/react/24/solid";
import { zodResolver } from "@hookform/resolvers/zod";
import * as Popover from "@radix-ui/react-popover";
import * as Tooltip from "@radix-ui/react-tooltip";
import { type IProjectUpdate, ProjectUpdate } from "@show-karma/karma-gap-sdk";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { type FC, useEffect, useMemo, useRef, useState } from "react";
import type { SubmitHandler } from "react-hook-form";
import { Controller, useForm } from "react-hook-form";
import { useAccount } from "wagmi";
import { type UpdateType, updateSchema } from "@/components/Forms/ProjectUpdate.schema";
import { Button } from "@/components/Utilities/Button";
import { DatePicker } from "@/components/Utilities/DatePicker";
import { InfoTooltip } from "@/components/Utilities/InfoTooltip";
import { MarkdownEditor } from "@/components/Utilities/MarkdownEditor";
import { useAttestationToast } from "@/hooks/useAttestationToast";
import { useAutosyncedIndicators } from "@/hooks/useAutosyncedIndicators";
import { useGap } from "@/hooks/useGap";
import { useImpactAnswers } from "@/hooks/useImpactAnswers";
import { useSetupChainAndWallet } from "@/hooks/useSetupChainAndWallet";
import { useUnlinkedIndicators } from "@/hooks/useUnlinkedIndicators";
import { useWallet } from "@/hooks/useWallet";
import { useProjectGrants } from "@/hooks/v2/useProjectGrants";
import { useProjectUpdates } from "@/hooks/v2/useProjectUpdates";
import { useProjectStore } from "@/store";
import { useShareDialogStore } from "@/store/modals/shareDialog";
import type { ImpactIndicatorWithData } from "@/types/impactMeasurement";
import type { Project as ProjectResponse } from "@/types/v2/project";
import * as projectEvents from "@/utilities/analytics/emitters/project";
import { api } from "@/utilities/api/client";
import {
  ATTESTATION_TEXT_COUNTER_THRESHOLD,
  ATTESTATION_TEXT_MAX_LENGTH,
  deliverablesTooLongMessage,
  isAttestationTooLong,
} from "@/utilities/attestationLimits";
import { attestWithRetry } from "@/utilities/attestWithRetry";
import { formatDate } from "@/utilities/formatDate";
import { sendImpactAnswers } from "@/utilities/impact";
import { INDEXER } from "@/utilities/indexer";
import { MESSAGES } from "@/utilities/messages";
import { PAGES } from "@/utilities/pages";
import { getIndicatorsByCommunity } from "@/utilities/queries/getIndicatorsByCommunity";
import { refreshProjectQueries } from "@/utilities/queries/refreshProjectQueries";
import { SHARE_TEXTS } from "@/utilities/share/text";
import { cn } from "@/utilities/tailwind";
import { toWalletGuidanceError } from "@/utilities/wallet/accountAuthorization";
import {
  describeProviderConflict,
  detectInjectedProviderConflict,
  isProviderConflictError,
  startInjectedProviderDiscovery,
} from "@/utilities/wallet/providerConflict";
import { ExternalLink } from "../Utilities/ExternalLink";
import { errorManager } from "../Utilities/errorManager";
import { OutputsSection } from "./Outputs/OutputsSection";
import type { CategorizedIndicator } from "./Outputs/types";

interface GrantOption {
  title: string;
  value: string;
  chain: number;
  communityUID: string;
}

interface OutputData {
  value: string;
  proof: string;
}

interface CommunityIndicator {
  id: string;
  name: string;
  description: string;
  unitOfMeasure: string;
  communityId: string;
  communityName?: string;
}

const labelStyle = "text-sm font-bold text-black dark:text-zinc-100";
const inputStyle =
  "mt-2 w-full rounded-lg border border-gray-200 bg-white px-4 py-3 text-gray-900 placeholder:text-gray-300 dark:bg-zinc-800 dark:border-zinc-700 dark:text-zinc-100 dark:placeholder-zinc-300";

interface ProjectUpdateFormProps {
  afterSubmit?: () => void;
  editId?: string;
}

const GrantSearchDropdown: FC<{
  grants: GrantOption[];
  onSelect: (grantId: string) => void;
  selected: string[];
  className?: string;
  project?: ProjectResponse;
}> = ({ grants, onSelect, selected, className, project }) => {
  const [open, setOpen] = useState(false);

  // Create a map to track duplicate titles
  const _titleCount = grants.reduce(
    (acc, grant) => {
      acc[grant.title] = (acc[grant.title] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>
  );

  const renderSelected = () => {
    if (selected.length === 0) {
      return "Select grants...";
    }
    if (selected.length === 1) {
      const grant = grants.find((g) => g.value === selected[0]);
      if (!grant) return "Select grants...";
      return grant.title;
    }
    return `${selected.length} grants selected`;
  };

  return (
    <div className="space-y-3">
      {/* Multiselect dropdown */}
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger
          className={cn(
            "w-full justify-between flex flex-row cursor-default rounded-lg border border-gray-200 bg-white dark:bg-zinc-800 dark:border-zinc-700 px-4 py-3 text-left text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600",
            className
          )}
        >
          <div className="flex flex-row gap-4 w-full items-center justify-between">
            <p className="block w-max truncate">{renderSelected()}</p>
            <ChevronDownIcon className="h-4 w-5 text-gray-400 dark:text-gray-300" />
          </div>
        </Popover.Trigger>

        <Popover.Portal>
          <Popover.Content
            className="z-[9999] bg-white border border-gray-200 dark:border-zinc-700 rounded-lg dark:text-white dark:bg-zinc-800 max-h-60 overflow-y-auto shadow-lg"
            sideOffset={5}
            align="start"
            side="bottom"
            avoidCollisions={true}
            style={{ width: "var(--radix-popover-trigger-width)" }}
          >
            <div className="py-1">
              <div className="flex w-full h-full px-2 my-2">
                <ExternalLink
                  href={PAGES.PROJECT.SCREENS.NEW_GRANT(
                    project?.details?.slug || project?.uid || ""
                  )}
                  className="text-sm h-full w-full px-2 py-2 rounded bg-zinc-700 text-white text-center hover:bg-zinc-600 transition-colors"
                >
                  Add Grant
                </ExternalLink>
              </div>
              {grants.map((grant) => (
                <button
                  type="button"
                  key={grant.value}
                  onClick={() => onSelect(grant.value)}
                  className="w-full cursor-pointer flex flex-row items-center justify-between py-3 px-4 hover:bg-gray-100 dark:hover:bg-zinc-700 bg-transparent border-none text-left"
                >
                  <div className="flex flex-col flex-1">
                    <p className="text-base font-medium text-gray-900 dark:text-white">
                      {grant.title}
                    </p>
                  </div>
                  {selected.includes(grant.value) && (
                    <CheckIcon className="h-4 w-4 text-blue-600 dark:text-blue-400 flex-shrink-0 ml-2" />
                  )}
                </button>
              ))}
            </div>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
};

const getFormErrorMessage = (errors: any, formValues: any) => {
  const errorMessages = [];

  if (errors.title?.message) {
    errorMessages.push(errors.title.message);
  } else if (!formValues.title) {
    errorMessages.push("Title is required");
  }

  if (errors.text?.message) {
    errorMessages.push(errors.text.message);
  } else if (!formValues.text) {
    errorMessages.push("Description is required");
  }

  if (errors.outputs?.message) {
    errorMessages.push("Please check your metrics values");
  } else if (formValues.outputs?.length > 0) {
    const hasEmptyOutputs = formValues.outputs.some(
      (output: any) => !output.outputId || output.value === "" || output.value === 0
    );
    if (hasEmptyOutputs) {
      errorMessages.push("Please fill in all metric values");
    }
  }

  if (errors.deliverables) {
    const hasDeliverableErrors = errors.deliverables.some((d: any) => d?.name || d?.proof);
    if (hasDeliverableErrors) {
      errorMessages.push("Please fill in all required deliverable fields");
    }
  } else if (formValues.deliverables?.length > 0) {
    const hasEmptyDeliverables = formValues.deliverables.some(
      (deliverable: any) => !deliverable.name || !deliverable.proof
    );
    if (hasEmptyDeliverables) {
      errorMessages.push("Name and proof are required for all deliverables");
    }
  }

  return errorMessages;
};

export const ProjectUpdateForm: FC<ProjectUpdateFormProps> = ({
  afterSubmit,
  editId: propEditId,
}) => {
  const { address } = useAccount();
  const { chain } = useAccount();
  const { switchChainAsync } = useWallet();
  const { setupChainAndWallet, hasEmbeddedWallet, smartWalletAddress } = useSetupChainAndWallet();
  const project = useProjectStore((state) => state.project);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const editId = propEditId || searchParams.get("editId");
  const [isEditMode, setIsEditMode] = useState(false);
  const queryClient = useQueryClient();

  const { rawData: projectUpdatesData, refetch: refetchUpdates } = useProjectUpdates(
    project?.uid || ""
  );
  const projectUpdates = projectUpdatesData?.projectUpdates || [];

  const { grants: projectGrants } = useProjectGrants(project?.uid || "");

  const { register, handleSubmit, watch, control, setValue, formState, reset, setError } =
    useForm<UpdateType>({
      resolver: zodResolver(updateSchema),
      reValidateMode: "onChange",
      mode: "onChange",
      criteriaMode: "all",
      defaultValues: {
        deliverables: [],
        outputs: [],
        grants: [],
      },
    });
  const { errors, isSubmitting, isValid } = formState;
  const isTooLong = isAttestationTooLong(watch("text"), watch("deliverables"));
  const [isLoading, setIsLoading] = useState(false);
  const [grants, setGrants] = useState<GrantOption[]>([]);
  const [_outputs, setOutputs] = useState<ImpactIndicatorWithData[]>([]);
  const [selectedToCreate, setSelectedToCreate] = useState<number | undefined>(undefined);

  const { data: indicatorsData } = useImpactAnswers({
    projectIdentifier: project?.uid,
  });

  const { data: autosyncedIndicators = [] } = useAutosyncedIndicators();

  const watchedGrantIds = watch("grants") || [];
  const selectedCommunities = useMemo(() => {
    const communities = new Map<string, { uid: string; name: string }>();

    watchedGrantIds.forEach((grantId) => {
      const grant = grants.find((g) => g.value === grantId);
      if (grant?.communityUID) {
        // Get community name from project grants
        const projectGrant = projectGrants.find((g) => g.uid === grantId);
        const communityName = projectGrant?.community?.details?.name || "Unknown Community";
        communities.set(grant.communityUID, {
          uid: grant.communityUID,
          name: communityName,
        });
      }
    });
    return Array.from(communities.values());
  }, [watchedGrantIds, grants, projectGrants]);

  const _communityIndicatorQueries = selectedCommunities.map((community) => ({
    queryKey: ["communityIndicators", community.uid],
    queryFn: () => getIndicatorsByCommunity(community.uid),
    enabled: !!community.uid,
  }));

  const { data: communityIndicatorsData = [] } = useQuery({
    queryKey: ["allCommunityIndicators", selectedCommunities.map((c) => c.uid).sort()],
    queryFn: async () => {
      if (selectedCommunities.length === 0) return [];
      const results = await Promise.all(
        selectedCommunities.map(async (community) => {
          try {
            const indicators = await getIndicatorsByCommunity(community.uid);
            return indicators.map((indicator) => ({
              ...indicator,
              communityId: community.uid,
              communityName: community.name,
            }));
          } catch (error) {
            console.error(`Failed to fetch indicators for community ${community.uid}:`, error);
            return [];
          }
        })
      );
      return results.flat();
    },
    enabled: selectedCommunities.length > 0,
  });

  const { data: unlinkedIndicatorsData = [] } = useUnlinkedIndicators();

  const categorizedIndicators = useMemo((): CategorizedIndicator[] => {
    const projectIndicators: CategorizedIndicator[] = (indicatorsData || []).map((indicator) => ({
      ...indicator,
      source: "project" as const,
    }));

    const communityIndicators: CategorizedIndicator[] = (communityIndicatorsData || []).map(
      (indicator) => ({
        id: indicator.id,
        name: indicator.name,
        description: indicator.description,
        unitOfMeasure: indicator.unitOfMeasure,
        datapoints: [],
        programs: [], // Community indicators don't have specific programs associated
        hasData: false, // Community indicators start without data
        isAssociatedWithPrograms: false, // Community indicators are not associated with specific programs
        source: "community" as const,
        communityName: indicator.communityName,
        communityId: indicator.communityId,
      })
    );

    const unlinkedIndicators: CategorizedIndicator[] = (unlinkedIndicatorsData || []).map(
      (indicator) => ({
        id: indicator.id,
        name: indicator.name,
        description: indicator.description,
        unitOfMeasure: indicator.unitOfMeasure,
        datapoints: [],
        programs: [], // Unlinked indicators don't have specific programs associated
        hasData: false, // Unlinked indicators start without data
        isAssociatedWithPrograms: false, // Unlinked indicators are not associated with specific programs
        source: "unlinked" as const,
      })
    );

    return [...projectIndicators, ...communityIndicators, ...unlinkedIndicators];
  }, [indicatorsData, communityIndicatorsData, unlinkedIndicatorsData]);

  // Fetch both grants and indicators data in a single effect
  useEffect(() => {
    const fetchProjectData = async () => {
      if (!project) return;

      try {
        // Handle grants data from dedicated hook
        const grantOptions = projectGrants
          .filter((grant) => grant && typeof grant === "object")
          .map((grant) => ({
            title: grant.details?.title || grant.uid || "Untitled Grant",
            value: grant.uid || "",
            chain: grant.chainID || project.chainID,
            communityUID: grant.community?.uid || "",
          }));

        setGrants((prev) => {
          if (JSON.stringify(prev) === JSON.stringify(grantOptions)) return prev;
          return grantOptions;
        });

        // Handle indicators data - project indicators are handled by categorizedIndicators
        if (project.uid || project.details?.slug) {
          const indicators = indicatorsData;
          setOutputs((prev) => {
            if (!indicators) return prev;
            if (JSON.stringify(prev) === JSON.stringify(indicators)) return prev;
            return indicators;
          });
        }
      } catch (error) {
        errorManager(`Error fetching project data for project ${project?.uid}`, error, {
          projectUID: project?.uid,
          address,
        });
        console.error("Failed to fetch project data:", error);
      }
    };

    fetchProjectData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project?.uid, projectGrants, indicatorsData, address, project?.chainID, project]);

  const updateToEdit = projectUpdates.find((update) => update.uid === editId);

  // Track if we've initialized the edit form to prevent infinite loops
  const editInitializedRef = useRef<string | null>(null);
  const outputsInitializedRef = useRef<string | null>(null);

  // Effect to load edit data (basic fields)
  useEffect(() => {
    if (!editId || !project || !updateToEdit) return;

    // Skip if we've already initialized for this editId
    if (editInitializedRef.current === editId) return;
    editInitializedRef.current = editId;

    setIsEditMode(true);

    // Set form values from the update (using new API response structure)
    setValue("title", updateToEdit.title || "");
    setValue("text", updateToEdit.description || "");

    if (updateToEdit.startDate) {
      setValue("startDate", new Date(updateToEdit.startDate));
    }

    if (updateToEdit.endDate) {
      setValue("endDate", new Date(updateToEdit.endDate));
    }

    // Set grants from funding associations if they exist
    const fundingAssociations = updateToEdit.associations?.funding || [];
    if (fundingAssociations.length > 0) {
      setValue("grants", fundingAssociations.map((f) => f.uid || "").filter(Boolean));
    }

    // Set deliverables if they exist
    const deliverables = updateToEdit.associations?.deliverables || [];
    if (deliverables.length > 0) {
      setValue(
        "deliverables",
        deliverables.map((deliverable) => ({
          name: deliverable.name || "",
          proof: deliverable.proof || "",
          description: deliverable.description || "",
        }))
      );
    }
  }, [editId, project, setValue, updateToEdit]);

  // Separate effect for outputs to handle async indicator data loading
  useEffect(() => {
    if (!editId || !updateToEdit || !indicatorsData) return;

    // Skip if we've already initialized outputs for this editId
    if (outputsInitializedRef.current === editId) return;

    // Only proceed if we have indicators to set and indicator data is loaded
    const indicators = updateToEdit.associations?.indicators || [];
    if (indicators.length === 0 || indicatorsData.length === 0) {
      return;
    }

    outputsInitializedRef.current = editId;

    const outputsToSet = indicators
      .filter((indicator) => indicator.id) // Filter out indicators without id
      .map((indicator) => {
        const matchingOutput = indicatorsData.find((out: any) => out.id === indicator.id);
        const orderedDatapoints = matchingOutput?.datapoints.sort(
          (a: any, b: any) => new Date(a.endDate).getTime() - new Date(b.endDate).getTime()
        );
        const firstDatapoint = orderedDatapoints?.[0];
        return {
          outputId: indicator.id as string, // id is guaranteed by filter
          value: firstDatapoint?.value || 0,
          proof: firstDatapoint?.proof || "",
          startDate: firstDatapoint?.startDate
            ? new Date(firstDatapoint.startDate).toISOString()
            : undefined,
          endDate: firstDatapoint?.endDate
            ? new Date(firstDatapoint.endDate).toISOString()
            : undefined,
        };
      });

    setValue("outputs", outputsToSet);
  }, [editId, updateToEdit, indicatorsData, setValue]);

  const {
    startAttestation,
    showSuccess,
    showError,
    dismiss,
    updateStep,
    changeStepperStep,
    setIsStepper,
  } = useAttestationToast();

  const { openShareDialog } = useShareDialogStore();

  const { gap } = useGap();

  const indicatorsList = categorizedIndicators.map((output) => ({
    indicatorId: output.id,
    name: output.name,
  }));

  // Collect EIP-6963 wallet announcements while the form is open so that, if a
  // send later dies to duelling extensions, the recovery message can name them
  // instead of saying "a conflict". Idempotent and never throws.
  useEffect(() => {
    startInjectedProviderDiscovery();
  }, []);

  const createProjectUpdate = async (data: UpdateType) => {
    if (!project) return;

    startAttestation(isEditMode ? "Updating activity..." : "Posting activity...");
    try {
      if (!project?.chainID || !project.owner || !project.uid) {
        throw new Error("Required project data is missing");
      }

      const chainId = project.chainID;
      const recipient = project.owner;
      const projectUid = project.uid;
      const projectSlug = project.details?.slug;

      const setup = await setupChainAndWallet({
        targetChainId: chainId,
        currentChainId: chain?.id,
        switchChainAsync,
      });

      if (!setup) {
        setIsLoading(false);
        return;
      }

      const { walletSigner, gapClient } = setup;
      const schema = gapClient.findSchema("ProjectUpdate");

      if (!schema) {
        throw new Error("ProjectUpdate schema not found");
      }

      // Filter out autosynced indicators and prepare impact data for submission
      const outputsData = data.outputs
        .filter(
          (output) =>
            !autosyncedIndicators.find(
              (indicator) =>
                indicator.name ===
                indicatorsList.find((i) => i.indicatorId === output.outputId)?.name
            )
        )
        .map((output) => ({
          value: output.value,
          proof: output.proof,
          startDate: output.startDate || data.startDate?.toISOString(),
          endDate: output.endDate || data.endDate?.toISOString(),
          id: output.outputId,
        }));

      // Update impact data through the API
      if (outputsData.length > 0) {
        await Promise.all(
          outputsData.map((indicator) => {
            const restOfDatapoints =
              indicatorsData?.find((i) => i.id === indicator.id)?.datapoints || [];

            const filteredDatapoints = restOfDatapoints.filter(
              (dp) => dp.startDate !== indicator.startDate && dp.endDate !== indicator.endDate
            );
            return sendImpactAnswers(
              projectUid,
              indicator.id,
              [
                ...filteredDatapoints,
                {
                  value: indicator.value,
                  proof: indicator.proof || "",
                  startDate: indicator.startDate || new Date().toISOString(),
                  endDate: indicator.endDate || new Date().toISOString(),
                },
              ],
              () => {}
            );
          })
        );
      }

      // Create the base project update object
      const projectUpdateData = {
        data: {
          title: data.title,
          text: data.text,
          startDate: data.startDate ? data.startDate : undefined,
          endDate: data.endDate ? data.endDate : undefined,
          grants: data.grants || [],
          indicators: data.outputs.map((indicator) => ({
            indicatorId: indicator.outputId,
            name: categorizedIndicators.find((o) => o.id === indicator.outputId)?.name || "",
          })),
          deliverables: data.deliverables.map((deliverable) => ({
            name: deliverable.name,
            proof: deliverable.proof,
            description: deliverable.description || "",
          })),
          type: "project-update",
        },
        recipient,
        refUID: projectUid,
        schema,
      };

      const projectUpdate = new ProjectUpdate(projectUpdateData as any);

      // Snapshot the activities that already existed BEFORE the first send.
      // Unlike project creation there is no deterministic identifier to poll
      // for (the on-chain UID only exists once the tx mines), so "did a
      // timed-out attempt actually land?" is answered by looking for an
      // activity that is both new to this session and carries this title.
      const knownUpdateUids = new Set(
        (projectUpdatesData?.projectUpdates ?? []).map((update) => update.uid)
      );
      const hasAlreadyLanded = async () => {
        const { data: latest } = await refetchUpdates();
        return !!latest?.projectUpdates?.some(
          (update) => !knownUpdateUids.has(update.uid) && update.title === data.title
        );
      };

      // Retry the send on a transient wallet/bundler timeout, exactly as
      // project creation does (GAP-FRONTEND-1Y2). Until now this flow had no
      // retry AND no idempotency guard, so a single blip abandoned the whole
      // activity — GAP-FRONTEND-23J lost a user's monthly impact report that
      // way. `attestWithRetry` polls the guard before every resend so a
      // slow-but-landed attempt is never duplicated on-chain.
      //
      // A wallet-provider conflict is deliberately NOT retried:
      // `isRetryableChainError` classifies it out, so `attestWithRetry`
      // rethrows it on the first attempt instead of burning three.
      const { result: res, recoveredByIdempotencyGuard } = await attestWithRetry({
        send: () => projectUpdate.attest(walletSigner as any, changeStepperStep),
        hasAlreadyLanded,
      });

      await (async () => {
        let retries = 1000;
        const txHash = recoveredByIdempotencyGuard ? undefined : res?.tx[0]?.hash;
        if (txHash) {
          try {
            await api.post(INDEXER.ATTESTATION_LISTENER(txHash, projectUpdate.chainID), {});
          } catch (listenerError) {
            // SUPPRESSED: best-effort notify; indexing poll below retries regardless (matches legacy fetchData, which never surfaced errors here).
            errorManager("Failed to notify attestation listener", listenerError, {
              projectUID: projectUpdate.uid,
              txHash,
            });
          }
        }
        updateStep("indexing");
        while (retries > 0) {
          try {
            const attestUID = projectUpdate.uid;
            const { data: updatesData } = await refetchUpdates();
            // When the idempotency guard recovered a timed-out attempt there is
            // no fresh UID on `projectUpdate` to match — the activity that
            // landed came from the abandoned send. Fall back to the same
            // new-uid-plus-title identity the guard used.
            const alreadyExists = recoveredByIdempotencyGuard
              ? updatesData?.projectUpdates.find(
                  (u) => !knownUpdateUids.has(u.uid) && u.title === data.title
                )
              : updatesData?.projectUpdates.find((u) => u.uid === attestUID);

            if (alreadyExists) {
              retries = 0;
              // The page's feed is observed statically; write it before "success".
              await refreshProjectQueries(queryClient, {
                identifiers: [projectUid, projectSlug],
                updates: updatesData,
                families: ["project-updates"],
              });
              projectEvents.emitProjectUpdatePosted(projectUid, data.deliverables, data.text);
              showSuccess(
                isEditMode ? "Activity updated successfully!" : MESSAGES.PROJECT_UPDATE_FORM.SUCCESS
              );
              afterSubmit?.();
              setTimeout(() => {
                const updatesPath = PAGES.PROJECT.OVERVIEW(projectSlug || projectUid);
                dismiss();

                // Only show share dialog for new activities, not edits
                if (!isEditMode) {
                  openShareDialog({
                    modalShareText: `🎉 You just dropped an update for ${project?.details?.title}!`,
                    modalShareSecondText: `That's how progress gets done! Your update is now live onchain—one step closer to greatness. Keep the vibes high and the milestones rolling! 🚀🔥`,
                    shareText: SHARE_TEXTS.PROJECT_ACTIVITY(
                      project?.details?.title as string,
                      (project?.details?.slug || project?.uid) as string
                    ),
                  });
                }

                // Only redirect new activities. Edits stay on the current page (e.g. funding page) to show in-place refresh.
                if (!isEditMode && pathname !== updatesPath) {
                  setTimeout(() => {
                    router.push(updatesPath);
                  }, 250);
                }
              }, 1500);
            } else {
              retries -= 1;
              await new Promise((resolve) => setTimeout(resolve, 1500));
            }
          } catch {
            retries -= 1;
            await new Promise((resolve) => setTimeout(resolve, 1500));
          }
        }
      })();
    } catch (error) {
      projectEvents.emitProjectUpdateFailed(project?.uid, error);
      // The wallet is locked, or the signing account isn't connected to this
      // site (EIP-1193 4100). Expected user state: say what to do in the
      // wallet, and keep it out of Sentry (errorManager breadcrumbs it).
      const walletGuidance = toWalletGuidanceError(error, smartWalletAddress);
      if (walletGuidance) {
        showError(walletGuidance.message);
        errorManager(
          `Wallet not ready to sign project activity for project ${project?.uid}`,
          walletGuidance,
          { projectUID: project?.uid, reason: walletGuidance.reason }
        );
        return;
      }
      // A wallet-provider conflict is not "try again shortly" — the browser is
      // broken, not the network, and retrying is what this user already did
      // twice before giving up. Name the conflicting extensions and point at a
      // route that never touches the poisoned `window.ethereum`.
      const conflict = isProviderConflictError(error)
        ? describeProviderConflict(detectInjectedProviderConflict())
        : null;
      showError(conflict ?? MESSAGES.PROJECT_UPDATE_FORM.ERROR);
      errorManager(
        `Error of user ${address} creating project activity for project ${project?.uid}`,
        error,
        {
          attestation: {
            entity: "ProjectUpdate",
            chainId: project?.chainID,
            signingMode: hasEmbeddedWallet ? "embedded" : "external",
          },
          projectUID: project?.uid,
          address: address,
          data: {
            title: data.title,
            text: data.text,
            startDate: data.startDate,
            endDate: data.endDate,
            grants: data.grants,
            indicators: indicatorsList.map((indicator) => ({
              indicatorId: indicator.indicatorId,
              name: indicator.name,
            })),
            deliverables: data.deliverables,
          } as IProjectUpdate,
        },
        {
          error: conflict ?? MESSAGES.PROJECT_UPDATE_FORM.ERROR,
        }
      );
    } finally {
      setIsLoading(false);
      setIsStepper(false);
    }
  };

  const onSubmit: SubmitHandler<UpdateType> = async (data, event) => {
    event?.preventDefault();
    event?.stopPropagation();

    setIsLoading(true);
    await createProjectUpdate(data);
  };

  const currentGrantIds = watch("grants") || [];
  const selectedPrograms = currentGrantIds
    .map((grantId) => {
      const grant = grants.find((g) => g.value === grantId);
      if (!grant) return null;
      return {
        programId: grant.value,
        title: grant.title,
        chainID: grant.chain,
      };
    })
    .filter(
      (program): program is { programId: string; title: string; chainID: number } =>
        program !== null && program.programId !== ""
    );

  const activityWithSameTitle =
    Boolean(projectUpdates.find((u) => u.title === watch("title"))) && !isEditMode;

  const formValues = watch();

  const handleOutputSuccess = (newIndicator: ImpactIndicatorWithData) => {
    // Update the project indicators list
    setOutputs((prev) => [...prev, newIndicator]);

    // Invalidate and refetch unlinked indicators to show the new indicator
    queryClient.invalidateQueries({ queryKey: ["unlinkedIndicators"] });

    const currentOutputs = watch("outputs") || [];
    if (selectedToCreate !== undefined) {
      // Update the existing output at the selected index
      const newOutputs = [...currentOutputs];
      newOutputs[selectedToCreate] = {
        ...newOutputs[selectedToCreate],
        outputId: newIndicator.id,
        value: newOutputs[selectedToCreate]?.value || 0,
        proof: newOutputs[selectedToCreate]?.proof || "",
      };
      setValue("outputs", newOutputs, {
        shouldValidate: true,
      });
    } else {
      // Add a new output if no index was selected
      setValue(
        "outputs",
        [
          ...currentOutputs,
          {
            outputId: newIndicator.id,
            value: 0,
            proof: "",
          },
        ],
        {
          shouldValidate: true,
        }
      );
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex w-full flex-col gap-4">
      {!isEditMode ? (
        <div className="flex w-full flex-col">
          <div className="flex items-center gap-2">
            <label htmlFor="update-title" className={labelStyle}>
              Activity Name *
            </label>
            <InfoTooltip content="Provide a name or title for the activity" />
          </div>
          <input
            id="update-title"
            className={cn(inputStyle, isEditMode ? "bg-gray-100 dark:bg-zinc-700" : "")}
            placeholder="Ex: Launched a feature to onboard users"
            {...register("title")}
            disabled={isEditMode}
            onChange={(e) => {
              if (projectUpdates.find((u) => u.title === e.target.value)) {
                setError("title", {
                  message: "You already have an activity with this title.",
                  type: "required",
                });
              } else {
                setValue("title", e.target.value, {
                  shouldValidate: true,
                  shouldDirty: true,
                  shouldTouch: true,
                });
              }
            }}
          />
          <p className="text-base text-red-400">{errors.title?.message}</p>
        </div>
      ) : null}

      <div className="flex w-full gap-2 flex-col">
        <div className="flex items-center gap-2">
          <label htmlFor="update-description" className={labelStyle}>
            Description *
          </label>
          <InfoTooltip
            content="Describe what you did in more detail, the specific processes
                  or sub-activities"
          />
        </div>
        <div className="w-full bg-transparent" data-color-mode="light">
          <MarkdownEditor
            className="bg-white"
            value={watch("text")}
            onChange={(newValue: string) =>
              setValue("text", newValue, {
                shouldValidate: true,
                shouldDirty: true,
                shouldTouch: true,
              })
            }
            error={isTooLong ? deliverablesTooLongMessage() : undefined}
            characterLimit={ATTESTATION_TEXT_MAX_LENGTH}
            showCharacterCount
            characterCountThreshold={ATTESTATION_TEXT_COUNTER_THRESHOLD}
            placeholderText="Conducted user research and published a report, worked with our developers, added new features, etc."
          />
        </div>
      </div>

      <div className="flex w-full flex-row items-center justify-between gap-4">
        <div className="flex w-full flex-row justify-between gap-4">
          <Controller
            name="startDate"
            control={control}
            render={({ field, formState }) => (
              <div className="flex w-full flex-col gap-2">
                <div className={labelStyle}>Activity Start date (Optional)</div>
                <DatePicker
                  selected={field.value}
                  onSelect={(date) => {
                    if (formatDate(date) === formatDate(watch("startDate") || "")) {
                      setValue("startDate", undefined, {
                        shouldValidate: true,
                      });
                      field.onChange(undefined);
                    } else {
                      setValue("startDate", date, {
                        shouldValidate: true,
                      });
                      field.onChange(date);
                    }
                  }}
                  placeholder="Pick a date"
                  clearButtonFn={() => {
                    setValue("startDate", undefined, {
                      shouldValidate: true,
                    });
                    field.onChange(undefined);
                  }}
                />
                <p className="text-base text-red-400">{formState.errors.startDate?.message}</p>
              </div>
            )}
          />

          <Controller
            name="endDate"
            control={control}
            render={({ field, formState }) => (
              <div className="flex w-full flex-col gap-2">
                <div className={labelStyle}>Activity End date (Optional)</div>
                <DatePicker
                  selected={field.value}
                  onSelect={(date) => {
                    if (formatDate(date) === formatDate(watch("endDate") || "")) {
                      setValue("endDate", undefined, {
                        shouldValidate: true,
                      });
                      field.onChange(undefined);
                    } else {
                      setValue("endDate", date, {
                        shouldValidate: true,
                      });
                      field.onChange(date);
                    }
                  }}
                  minDate={watch("startDate")}
                  placeholder="Pick a date"
                  clearButtonFn={() => {
                    setValue("endDate", undefined, {
                      shouldValidate: true,
                    });
                    field.onChange(undefined);
                  }}
                />
                <p className="text-base text-red-400">{formState.errors.endDate?.message}</p>
              </div>
            )}
          />
        </div>
      </div>

      {grants.length === 0 ? null : (
        <div className="flex w-full flex-col gap-4">
          <div className="flex flex-row items-center gap-2">
            <label htmlFor="grants" className={labelStyle}>
              Tell us which grants helped you accomplish this activity? (Optional)
            </label>
            <InfoTooltip content="Select grants that helped you accomplish this activity." />
          </div>
          <GrantSearchDropdown
            grants={grants}
            onSelect={(grantId) => {
              const currentGrants = watch("grants") || [];
              if (currentGrants.includes(grantId)) {
                setValue(
                  "grants",
                  currentGrants.filter((g) => g !== grantId),
                  { shouldValidate: true }
                );
              } else {
                setValue("grants", [...currentGrants, grantId], {
                  shouldValidate: true,
                });
              }
            }}
            selected={watch("grants") || []}
            className="w-full"
            project={project}
          />
        </div>
      )}

      <OutputsSection
        register={register}
        control={control}
        setValue={setValue}
        watch={watch}
        errors={errors}
        projectUID={project?.uid}
        selectedCommunities={selectedCommunities}
        selectedPrograms={selectedPrograms}
        onCreateNewIndicator={(index) => {
          setSelectedToCreate(index);
        }}
        onIndicatorCreated={handleOutputSuccess}
        labelStyle={labelStyle}
      />

      <div className="flex w-full flex-row-reverse">
        <Tooltip.Provider>
          <Tooltip.Root delayDuration={0}>
            <Tooltip.Trigger asChild>
              <div>
                <Button
                  type="submit"
                  className="flex w-max flex-row bg-slate-600 text-slate-200 hover:bg-slate-800 hover:text-slate-200"
                  disabled={isSubmitting || !isValid || activityWithSameTitle || isTooLong}
                  isLoading={isSubmitting || isLoading}
                >
                  {isEditMode ? "Update activity" : "Post activity"}
                </Button>
              </div>
            </Tooltip.Trigger>
            {(isSubmitting || !isValid || activityWithSameTitle || isTooLong) && (
              <Tooltip.Portal>
                <Tooltip.Content
                  className="TooltipContent bg-brand-darkblue rounded-lg text-white p-3 max-w-[360px] z-[1000]"
                  sideOffset={5}
                  side="top"
                >
                  {activityWithSameTitle ? (
                    <p>An activity with this title already exists</p>
                  ) : isTooLong ? (
                    <p>{deliverablesTooLongMessage()}</p>
                  ) : !isValid ? (
                    <div className="flex flex-col gap-2">
                      {getFormErrorMessage(errors, formValues).map((message, index) => (
                        <p key={index}>{message}</p>
                      ))}
                    </div>
                  ) : (
                    <p>Submitting activity...</p>
                  )}
                </Tooltip.Content>
              </Tooltip.Portal>
            )}
          </Tooltip.Root>
        </Tooltip.Provider>
      </div>
    </form>
  );
};
