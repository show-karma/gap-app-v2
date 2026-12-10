import { PlusIcon } from "@heroicons/react/24/outline";
import { Grant, GrantDetails, Milestone as MilestoneSDK, nullRef } from "@show-karma/karma-gap-sdk";
import { useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import type { Hex } from "viem";
import { useAccount } from "wagmi";
import { errorManager } from "@/components/Utilities/errorManager";
import { Button } from "@/components/ui/button";
import { useAttestationToast } from "@/hooks/useAttestationToast";
import { useAuth } from "@/hooks/useAuth";
import { useGap } from "@/hooks/useGap";
import { useSetupChainAndWallet } from "@/hooks/useSetupChainAndWallet";
import { useWallet } from "@/hooks/useWallet";
import { useProjectGrants } from "@/hooks/v2/useProjectGrants";
import { getProjectGrants } from "@/services/project-grants.service";
import { useProjectStore } from "@/store";
import { track } from "@/utilities/analytics/client";
import { toErrorCode } from "@/utilities/analytics/error-code";
import { api } from "@/utilities/api/client";
import { attestationTextBudget, attestationTextLength } from "@/utilities/attestationLimits";
import { INDEXER } from "@/utilities/indexer";
import { MESSAGES } from "@/utilities/messages";
import { PAGES } from "@/utilities/pages";
import { refreshProjectQueries } from "@/utilities/queries/refreshProjectQueries";
import { QUERY_KEYS } from "@/utilities/queryKeys";
import { sanitizeObject } from "@/utilities/sanitize";
import { Milestone } from "../Milestone";
import { StepBlock } from "../StepBlock";
import { useGrantFormStore } from "../store";
import { CancelButton } from "./buttons/CancelButton";
import { NextButton } from "./buttons/NextButton";

export const MilestonesScreen: React.FC = () => {
  const [isCreating, setIsCreating] = useState(false);
  const {
    setCurrentStep,
    flowType,
    formData,
    milestonesForms,
    createMilestone,
    saveMilestone,
    clearMilestonesForms,
    setFormPriorities,
    updateFormData,
    resetFormData,
    setFlowType,
    communityNetworkId,
  } = useGrantFormStore();
  const { switchChainAsync } = useWallet();
  const selectedProject = useProjectStore((state) => state.project);
  const { refetch: refetchGrants } = useProjectGrants(selectedProject?.uid || "");
  const router = useRouter();
  const { connector, chain } = useAccount();
  const { authenticated: isAuth, address, isConnected } = useAuth();
  const { gap } = useGap();
  const { smartWalletAddress, setupChainAndWallet } = useSetupChainAndWallet();
  const {
    startAttestation,
    changeStepperStep,
    setIsStepper,
    showLoading,
    showSuccess,
    showError,
    dismiss,
  } = useAttestationToast();
  const queryClient = useQueryClient();

  const pathname = usePathname();
  const isEditing = pathname.includes("edit");

  const handleBack = () => {
    if (flowType === "program") {
      setCurrentStep(2);
    } else {
      setCurrentStep(3);
    }
  };

  const handleCancel = () => {
    if (!selectedProject) return;
    router.push(PAGES.PROJECT.GRANTS(selectedProject.details?.slug || selectedProject?.uid));
  };

  // Check if all milestones are valid
  const allMilestonesValidated = milestonesForms.every((milestone) => milestone.isValid === true);

  // Milestones are sent twice in the transaction: inside the grant details and on their own.
  const milestonesText = milestonesForms.map((milestone) => milestone.data);
  const grantAttestations = 2 + milestonesForms.length;
  const isTooLong =
    attestationTextLength([
      formData.description,
      formData.questions,
      milestonesText,
      milestonesText,
    ]) > attestationTextBudget(grantAttestations);

  const saveAllMilestones = () => {
    milestonesForms.forEach((milestone, index) => {
      const { data, isValid } = milestone;
      if (isValid) {
        saveMilestone(data, index);
      }
    });
  };

  const createNewGrant = async () => {
    if (!selectedProject || !gap || isCreating) return;

    setIsCreating(true);
    try {
      if (!isConnected || !isAuth) {
        setIsCreating(false);
        return;
      }
      startAttestation(
        flowType === "grant" ? "Creating grant..." : "Applying to funding program..."
      );

      const setup = await setupChainAndWallet({
        targetChainId: communityNetworkId,
        currentChainId: chain?.id,
        switchChainAsync,
      });

      if (!setup) {
        setIsCreating(false);
        return;
      }

      const { walletSigner, gapClient } = setup;

      // Save all milestones
      saveAllMilestones();

      // Get milestone data
      const milestonesData = milestonesForms.map((item) => item.data);

      // Create grant data
      const newGrantData = {
        title: formData.title || "",
        description: formData.description || "",
        linkToProposal: formData.linkToProposal || "",
        amount: formData.amount || "",
        milestones: milestonesData,
        community: formData.community || "",
        recipient: formData.recipient || smartWalletAddress || address,
        startDate: formData.startDate ? formData.startDate.getTime() / 1000 : undefined,
        receivedDate: formData.receivedDate ? formData.receivedDate.getTime() / 1000 : undefined,
        programId: formData.programId,
        questions: formData.questions || [],
        selectedTrackIds: formData.selectedTrackIds || [],
      };

      // Create grant instance
      const grant = new Grant({
        data: {
          communityUID: newGrantData.community,
        },
        refUID: selectedProject.uid,
        schema: gapClient.findSchema("Grant"),
        recipient: (newGrantData.recipient as Hex) || smartWalletAddress || address,
        uid: nullRef,
      });

      // Normalize programId (remove chainId suffix if present)
      const normalizedProgramId = newGrantData.programId?.includes("_")
        ? newGrantData.programId.split("_")[0]
        : newGrantData.programId;

      // Create grant details
      const sanitizedDetails = sanitizeObject({
        ...newGrantData,
        programId: normalizedProgramId, // Use normalized programId (no chainId)
        amount: newGrantData.amount || "",
        proposalURL: newGrantData.linkToProposal,
        payoutAddress: smartWalletAddress || address,
        questions: newGrantData.questions,
        description:
          newGrantData.description ||
          (flowType === "program"
            ? `I am applying to participate in the ${newGrantData.title}`
            : ""),
      });

      grant.details = new GrantDetails({
        data: sanitizedDetails,
        refUID: grant.uid,
        schema: gapClient.findSchema("GrantDetails"),
        recipient: grant.recipient,
        uid: nullRef,
      });

      // Create milestones
      grant.milestones =
        newGrantData.milestones.length > 0
          ? newGrantData.milestones.map((milestone) => {
              const sanitizedMilestone = sanitizeObject({
                title: milestone.title,
                description: milestone.description,
                endsAt: milestone.endsAt,
                startsAt: milestone.startsAt,
                priority: milestone.priority,
              });

              return new MilestoneSDK({
                data: sanitizedMilestone,
                refUID: grant.uid,
                schema: gapClient.findSchema("Milestone"),
                recipient: grant.recipient,
                uid: nullRef,
              });
            })
          : [];

      // Attest grant
      await grant
        .attest(walletSigner as any, selectedProject.chainID, changeStepperStep)
        .then(async (res) => {
          let retries = 1000;
          const txHash = res?.tx[0]?.hash;

          if (txHash) {
            await api.post(INDEXER.ATTESTATION_LISTENER(txHash, grant.chainID), {});
          }
          changeStepperStep("indexing");

          while (retries > 0) {
            const polledGrants = await getProjectGrants(selectedProject.uid);

            // Check that grant exists AND has non-empty details (GrantDetails attestation processed)
            const foundGrant = polledGrants?.find((oldGrant) => oldGrant.uid === grant.uid);
            if (foundGrant?.details?.title) {
              clearMilestonesForms();
              retries = 0;
              changeStepperStep("indexed");
              track("grant_added_completed", {
                project_id: selectedProject.uid,
                grant_id: grant.uid,
                community_id: newGrantData.community || null,
                program_id: newGrantData.programId || null,
                milestones_count: milestonesData.length,
              });
              showSuccess(
                flowType === "grant"
                  ? MESSAGES.GRANT.CREATE.SUCCESS
                  : "Successfully applied to funding program!"
              );

              // Invalidate duplicate grant check query to refresh data
              if (!isEditing) {
                await queryClient.invalidateQueries({
                  queryKey: QUERY_KEYS.GRANTS.DUPLICATE_CHECK_BASE,
                });
              }

              // Reset form data and go back to step 1 for a new grant
              resetFormData();
              clearMilestonesForms();
              setFormPriorities([]);
              setCurrentStep(1);
              setFlowType("grant"); // Reset to default flow type

              // Redirect to grants page instead of specific grant
              if (
                flowType === "program" &&
                newGrantData.selectedTrackIds &&
                newGrantData.selectedTrackIds.length > 0 &&
                newGrantData.programId
              ) {
                try {
                  const programIdParts = newGrantData.programId.split("_");
                  const programId = programIdParts[0];
                  const _chainID = parseInt(programIdParts[1] || communityNetworkId.toString(), 10);

                  await api.post(INDEXER.PROJECTS.TRACKS(selectedProject.uid), {
                    communityUID: newGrantData.community,
                    trackIds: newGrantData.selectedTrackIds,
                    programId,
                  });
                } catch (trackError) {
                  console.error("Error assigning tracks to project:", trackError);
                }
              }

              await refetchGrants();
              // Grants were refetched above; the profile feed is observed
              // statically, so it needs an explicit refresh.
              void refreshProjectQueries(queryClient, {
                identifiers: [selectedProject.uid, selectedProject.details?.slug],
                families: ["project-updates"],
              });
              setTimeout(() => {
                setIsStepper(false);
                router.push(
                  PAGES.PROJECT.GRANT(
                    selectedProject?.details?.slug || selectedProject.uid,
                    grant.uid
                  )
                );
              }, 1500);
            }

            retries -= 1;
            // eslint-disable-next-line no-await-in-loop, no-promise-executor-return
            await new Promise((resolve) => setTimeout(resolve, 1500));
          }
        });
    } catch (error: any) {
      track("grant_added_failed", {
        project_id: selectedProject.uid,
        community_id: formData.community || null,
        error_code: toErrorCode(error),
      });
      showError(
        flowType === "grant"
          ? MESSAGES.GRANT.CREATE.ERROR(formData.title)
          : "Error applying to funding program"
      );
      errorManager(
        MESSAGES.GRANT.CREATE.ERROR(formData.title),
        error,
        {
          flowType: flowType,
          projectUID: selectedProject.uid,
          address,
        },
        {
          error:
            flowType === "grant"
              ? MESSAGES.GRANT.CREATE.ERROR(formData.title)
              : "Error applying to funding program",
        }
      );
      setIsStepper(false);
      setIsCreating(false);
    }
  };

  return (
    <StepBlock currentStep={4}>
      <div className="flex flex-col w-full mx-auto">
        <div className="flex justify-between items-center mb-6 max-md:flex-col max-md:gap-2">
          <h3 className="text-xl font-semibold">
            {flowType === "grant"
              ? "Create milestones for your grant"
              : "Create milestones for your funding program"}
          </h3>

          <Button
            onClick={createMilestone}
            size="xl"
            className="bg-brand-blue text-white hover:bg-brand-blue/90"
          >
            Add Milestones
            <PlusIcon className="h-4 w-4" />
          </Button>
        </div>

        <div className="w-full mb-10">
          {milestonesForms.length === 0 ? (
            <div className="text-center py-8 border border-dashed border-gray-300 dark:border-gray-700 rounded-lg">
              <p className="text-gray-500 dark:text-gray-400 text-center">
                Set your goals by adding milestones you plan to accomplish. There&apos;s no
                limit—add as many as you need to track your progress effectively!
              </p>
            </div>
          ) : (
            <div className="flex w-full flex-col items-center justify-center gap-8">
              {milestonesForms.map((milestone, index) => (
                <Milestone currentMilestone={milestone.data} key={index} index={index} />
              ))}
            </div>
          )}
        </div>

        {isTooLong && (
          <p role="alert" className="mb-4 text-sm text-red-500">
            The grant description and its milestones are too long combined. Please shorten them, or
            add some milestones after creating the grant.
          </p>
        )}

        <div className="flex justify-between w-full max-md:flex-col max-md:gap-2">
          <CancelButton
            onClick={handleCancel}
            text="Cancel"
            className="max-md:px-5 max-md:items-center max-md:justify-center max-md:flex-col max-md:w-full"
          />

          <div className="flex gap-4 max-md:flex-col max-md:gap-2">
            <CancelButton
              onClick={handleBack}
              text="Back"
              className="max-md:px-5 max-md:items-center max-md:justify-center max-md:flex-col max-md:w-full"
            />
            <NextButton
              onClick={createNewGrant}
              disabled={!allMilestonesValidated || isCreating || isTooLong}
              isLoading={isCreating}
              text={flowType === "grant" ? (isEditing ? "Update grant" : "Create grant") : "Apply"}
              className="max-md:px-5 max-md:items-center max-md:justify-center max-md:flex-col max-md:w-full"
            />
          </div>
        </div>
      </div>
    </StepBlock>
  );
};
