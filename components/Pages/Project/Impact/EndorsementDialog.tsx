"use client";
import { Dialog, Transition } from "@headlessui/react";
import { ProjectEndorsement } from "@show-karma/karma-gap-sdk";
import type { IProjectEndorsement } from "@show-karma/karma-gap-sdk/core/class/karma-indexer/api/types";
import { usePathname, useRouter } from "next/navigation";
import { type FC, Fragment, useState } from "react";
import { useAccount } from "wagmi";
/* eslint-disable @next/next/no-img-element */
import { Button } from "@/components/Utilities/Button";
import { errorManager } from "@/components/Utilities/errorManager";
import { MarkdownEditor } from "@/components/Utilities/MarkdownEditor";
import { useAttestationToast } from "@/hooks/useAttestationToast";
import { useContactInfo } from "@/hooks/useContactInfo";
import { useGap } from "@/hooks/useGap";
import { useSetupChainAndWallet } from "@/hooks/useSetupChainAndWallet";
import { useWallet } from "@/hooks/useWallet";
import { getProject } from "@/services/project.service";
import { useProjectStore } from "@/store";
import { useEndorsementStore } from "@/store/modals/endorsement";
import { useShareDialogStore } from "@/store/modals/shareDialog";
import { track } from "@/utilities/analytics/client";
import { api } from "@/utilities/api/client";
import {
  ATTESTATION_TEXT_COUNTER_THRESHOLD,
  ATTESTATION_TEXT_MAX_LENGTH,
  ATTESTATION_TOO_LONG_MESSAGE,
  isAttestationTooLong,
} from "@/utilities/attestationLimits";
import { INDEXER } from "@/utilities/indexer";
import { PAGES } from "@/utilities/pages";
import { sanitizeObject } from "@/utilities/sanitize";
import { SHARE_TEXTS } from "@/utilities/share/text";
import { shortAddress } from "@/utilities/shortAddress";

type EndorsementDialogProps = {};

export const EndorsementDialog: FC<EndorsementDialogProps> = () => {
  const [isLoading, setIsLoading] = useState(false);

  const { isEndorsementOpen: isOpen, setIsEndorsementOpen: setIsOpen } = useEndorsementStore();
  const [comment, setComment] = useState<string>("");
  const isTooLong = isAttestationTooLong(comment);
  const project = useProjectStore((state) => state.project);
  const { switchChainAsync } = useWallet();
  const { setupChainAndWallet, smartWalletAddress } = useSetupChainAndWallet();
  const { gap } = useGap();
  const { chain } = useAccount();
  const { address } = useAccount();
  const refreshProject = useProjectStore((state) => state.refreshProject);
  const router = useRouter();
  const pathname = usePathname();
  // No hardcoded `true`: the admin-gated contacts GET must only fire for
  // resolved project admins. Non-admin endorsers previously triggered a
  // guaranteed 403 here (which nulled `contactsInfo` anyway), so dropping the
  // override removes the console/Sentry noise without changing behavior.
  const { data: contactsInfo } = useContactInfo(project?.uid);

  // An endorsement from the project's own team is a different signal from an
  // outsider's, and the attestation itself does not record which it was.
  const endorserAddress = (smartWalletAddress || address)?.toLowerCase();
  const isEndorserOnTheTeam = Boolean(
    endorserAddress &&
      (project?.owner?.toLowerCase() === endorserAddress ||
        project?.members?.some((member) => member.address?.toLowerCase() === endorserAddress))
  );

  function closeModal() {
    setIsOpen(false);
  }

  const { startAttestation, changeStepperStep, showSuccess, showError, dismiss } =
    useAttestationToast();

  const { openShareDialog } = useShareDialogStore();

  const notifyProjectOwner = async (endorsement: ProjectEndorsement) => {
    try {
      if (!contactsInfo?.length || !project) {
        return;
      }

      for (const contact of contactsInfo) {
        if (!contact.email) {
          continue;
        }

        try {
          await api.post(
            INDEXER.PROJECT.ENDORSEMENT.NOTIFY(project.details?.slug || (project.uid as string)),
            {
              email: contact.email,
              name: contact.name,
              endorsementId: endorsement.uid,
              endorserAddress: address,
              projectTitle: project.details?.title || project.uid,
              comment: comment || undefined,
            }
          );
        } catch (notifyError) {
          console.error("Failed to send notification to", contact.email, ":", notifyError);
        }
      }
    } catch (error) {
      console.error("Failed to send endorsement notification:", error);
    }
  };

  const handleFunction = async () => {
    setIsLoading(true);
    try {
      if (!project) return;
      const setup = await setupChainAndWallet({
        targetChainId: project.chainID,
        currentChainId: chain?.id,
        switchChainAsync,
      });

      if (!setup) {
        setIsLoading(false);
        return;
      }

      const { walletSigner, gapClient } = setup;
      const endorsement = new ProjectEndorsement({
        data: sanitizeObject({
          comment,
        }),
        schema: gapClient!.findSchema("ProjectEndorsement"),
        refUID: project?.uid,
        recipient: (smartWalletAddress || address) as `0x${string}`,
      });
      startAttestation("Creating endorsement...");
      await endorsement.attest(walletSigner, changeStepperStep).then(async (res) => {
        const txHash = res?.tx[0]?.hash;
        if (txHash) {
          await api.post(INDEXER.ATTESTATION_LISTENER(txHash, endorsement.chainID), {});
        }
        let retries = 1000;
        refreshProject();
        changeStepperStep("indexing");
        while (retries > 0) {
          const polledProject = await getProject(project.uid);
          if (
            polledProject?.endorsements?.find(
              (end: IProjectEndorsement) => end.uid === endorsement.uid
            )
          ) {
            retries = 0;

            await notifyProjectOwner(endorsement);

            // A member endorsing their own project is a different signal from
            // an outsider doing it, so the two are distinguished here rather
            // than being read back out of the attestation later.
            track("project_endorsed", {
              project_id: project.uid,
              endorser_is_member: isEndorserOnTheTeam,
            });
            showSuccess("Endorsement added!");
            setTimeout(() => {
              const targetPath = PAGES.PROJECT.OVERVIEW(
                (project.details?.slug || project?.uid) as string
              );

              dismiss();
              openShareDialog({
                modalShareText: `Well played! Project ${project?.details?.title} now has your epic endorsement 🎯🐉!`,
                shareText: SHARE_TEXTS.PROJECT_ENDORSEMENT(
                  project?.details?.title as string,
                  (project?.details?.slug || project?.uid) as string
                ),
                modalShareSecondText: ` `,
              });

              // Let the share dialog render before any route transition.
              if (pathname !== targetPath) {
                setTimeout(() => {
                  router.push(targetPath);
                }, 250);
              }
            }, 1500);
          }
          retries -= 1;
          // eslint-disable-next-line no-await-in-loop, no-promise-executor-return
          await new Promise((resolve) => setTimeout(resolve, 1500));
        }
      });
      closeModal();
    } catch (error: unknown) {
      showError("Failed to create endorsement. Please try again.");
      errorManager(`Error of user ${address} endorsing project ${project?.uid}`, error, {
        projectUID: project?.uid,
        address,
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Transition appear show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-10" onClose={closeModal}>
        <Transition.Child
          as={Fragment}
          enter="ease-out duration-300"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-200"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-black/25" />
        </Transition.Child>

        <div className="fixed inset-0 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-4 text-center">
            <Transition.Child
              as={Fragment}
              enter="ease-out duration-300"
              enterFrom="opacity-0 scale-95"
              enterTo="opacity-100 scale-100"
              leave="ease-in duration-200"
              leaveFrom="opacity-100 scale-100"
              leaveTo="opacity-0 scale-95"
            >
              <Dialog.Panel className="w-full max-w-xl transform overflow-hidden rounded-2xl dark:bg-zinc-800 bg-white p-6 text-left align-middle  transition-all">
                <Dialog.Title
                  as="h3"
                  className="text-xl font-normal leading-6 text-gray-900 dark:text-zinc-100"
                >
                  You are endorsing{" "}
                  <b>
                    {project?.details?.title ||
                      (project?.uid ? shortAddress(project?.uid as string) : "this project")}
                  </b>
                </Dialog.Title>
                <div className="mt-8 flex flex-col gap-2">
                  <p className="text-sm">{`Leave a comment of why you are endorsing this project (optional)`}</p>
                  <MarkdownEditor
                    placeholderText="I'm endorsing this project because..."
                    value={comment}
                    error={isTooLong ? ATTESTATION_TOO_LONG_MESSAGE : undefined}
                    characterLimit={ATTESTATION_TEXT_MAX_LENGTH}
                    showCharacterCount
                    characterCountThreshold={ATTESTATION_TEXT_COUNTER_THRESHOLD}
                    onChange={(newValue: string) => {
                      setComment(newValue || "");
                    }}
                  />
                </div>
                <div className="flex flex-row gap-4 mt-10 justify-end">
                  <Button
                    className="text-zinc-900 text-lg bg-transparent border-black border dark:text-zinc-100 dark:border-zinc-100 hover:bg-zinc-900 hover:text-white disabled:hover:bg-transparent disabled:hover:text-zinc-900"
                    onClick={closeModal}
                    disabled={isLoading}
                  >
                    Cancel
                  </Button>
                  <Button
                    className="text-white text-lg bg-brand-blue border-brand-blue  hover:bg-brand-blue hover:text-white"
                    onClick={handleFunction}
                    disabled={isLoading || isTooLong}
                    isLoading={isLoading}
                  >
                    Endorse
                  </Button>
                </div>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition>
  );
};
