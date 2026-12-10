"use client";
import { Dialog, Transition } from "@headlessui/react";
import { ContributorProfile } from "@show-karma/karma-gap-sdk";
import { X } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { type FC, Fragment, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { useAccount } from "wagmi";
import { z } from "zod";
import { Button } from "@/components/Utilities/Button";
import { errorManager } from "@/components/Utilities/errorManager";
import { PROJECT_NAME } from "@/constants/brand";
import { useAttestationToast } from "@/hooks/useAttestationToast";
import { useAuth } from "@/hooks/useAuth";
import { useContributorProfile } from "@/hooks/useContributorProfile";
import { useGap } from "@/hooks/useGap";
import { useSetupChainAndWallet } from "@/hooks/useSetupChainAndWallet";
import { useTeamProfiles } from "@/hooks/useTeamProfiles";
import { useWallet } from "@/hooks/useWallet";
import { useProjectStore } from "@/store";
import { useContributorProfileModalStore } from "@/store/modals/contributorProfile";
import { api } from "@/utilities/api/client";
/* eslint-disable @next/next/no-img-element */
import {
  ATTESTATION_TEXT_MAX_LENGTH,
  ATTESTATION_TOO_LONG_MESSAGE,
} from "@/utilities/attestationLimits";
import { compareAllWallets } from "@/utilities/auth/compare-all-wallets";
import { INDEXER } from "@/utilities/indexer";
import { gapSupportedNetworks, getChainIdByName } from "@/utilities/network";
import { urlRegex } from "@/utilities/regexs/urlRegex";
import { cn } from "@/utilities/tailwind";
import { safeZodResolver } from "@/utilities/validation/safe-zod-resolver";
import { requiredString } from "@/utilities/validation/zod-primitives";

const profileSchema = z.object({
  name: requiredString("Name", { min: 3, messages: { min: "This name is too short" } }),
  aboutMe: z
    .string()
    .max(ATTESTATION_TEXT_MAX_LENGTH, { message: ATTESTATION_TOO_LONG_MESSAGE })
    .optional(),
  github: z
    .string()
    .refine((value) => urlRegex.test(value), {
      message: "Please enter a valid URL",
    })
    .optional()
    .or(z.literal("")),
  twitter: z
    .string()
    .refine((value) => urlRegex.test(value), {
      message: "Please enter a valid URL",
    })
    .optional()
    .or(z.literal("")),
  linkedin: z
    .string()
    .refine((value) => urlRegex.test(value), {
      message: "Please enter a valid URL",
    })
    .optional()
    .or(z.literal("")),
  farcaster: z
    .string()
    .refine((value) => urlRegex.test(value), {
      message: "Please enter a valid URL",
    })
    .optional()
    .or(z.literal("")),
});

const labelStyle = "text-sm font-bold text-black dark:text-zinc-100";
const inputStyle =
  "mt-2 w-full rounded-lg border border-gray-200 bg-white px-4 py-3 text-gray-900 placeholder:text-gray-400 dark:bg-zinc-800 dark:border-zinc-700 dark:text-zinc-100 dark:placeholder-zinc-400";

type SchemaType = z.infer<typeof profileSchema>;

export const ContributorProfileDialog: FC = () => {
  const project = useProjectStore((state) => state.project);
  const { chain } = useAccount();
  const { address, isConnected, authenticated: isAuth, user, login } = useAuth();
  const { closeModal, isModalOpen: isOpen, isGlobal } = useContributorProfileModalStore();

  // Fetch contributor profile using React Query
  const { profile, refetch: refetchProfile } = useContributorProfile(address);

  // Fetch team profiles using React Query
  const { refetch: refetchTeamProfiles } = useTeamProfiles(project);

  // Match against ALL the user's linked wallets so membership/ownership resolves
  // regardless of which linked wallet is currently active. The owner check is
  // separate from members.some() — an owner not listed in members (or an empty
  // members array) must still resolve as a member here.
  const isOwnerByLinkedWallet = !!(
    user &&
    project?.owner &&
    compareAllWallets(user, project.owner)
  );
  const isMemberByLinkedWallet = !!(
    user &&
    project?.members?.some((item: { address: string; role: string; joinedAt: string }) =>
      compareAllWallets(user, item.address)
    )
  );
  const isProjectMember = isOwnerByLinkedWallet || isMemberByLinkedWallet;
  const isEditing = isProjectMember || isGlobal;
  const searchParams = useSearchParams();
  const inviteCodeParam = searchParams?.get("invite-code");
  const { gap } = useGap();
  const { switchChainAsync } = useWallet();
  const { smartWalletAddress, setupChainAndWallet } = useSetupChainAndWallet();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isValid },
  } = useForm<SchemaType>({
    resolver: safeZodResolver(profileSchema),
    reValidateMode: "onChange",
    mode: "onChange",
    defaultValues: {
      name: "",
      aboutMe: "",
      github: "",
      twitter: "",
      linkedin: "",
      farcaster: "",
    },
  });
  const [isLoading, setIsLoading] = useState(false);
  const { startAttestation, showLoading, showSuccess, showError, dismiss, changeStepperStep } =
    useAttestationToast();
  const refreshProject = useProjectStore((state) => state.refreshProject);

  const isAllowed = isConnected && isAuth;

  const onSubmit = async (data: SchemaType) => {
    if (!isGlobal && !project) return;
    try {
      setIsLoading(true);
      startAttestation("Saving profile...");
      let targetChainId = 0;

      if (isGlobal) {
        // Check if current chain is supported for GAP attestations
        const isChainSupported = chain?.id && gapSupportedNetworks.some((c) => c.id === chain.id);

        if (isChainSupported) {
          targetChainId = chain.id;
        } else if (gap?.network) {
          targetChainId = getChainIdByName(gap.network);
        } else {
          // Default to first supported GAP network if current chain is unsupported
          targetChainId = gapSupportedNetworks[0].id;
        }
      } else if (project?.chainID) {
        targetChainId = project.chainID;
      }

      if (!targetChainId) {
        showError("Chain not found");
        setIsLoading(false);
        return;
      }

      const setup = await setupChainAndWallet({
        targetChainId,
        currentChainId: chain?.id,
        switchChainAsync,
      });

      if (!setup) {
        setIsLoading(false);
        return;
      }

      const { gapClient, walletSigner } = setup;
      const contributorProfile = new ContributorProfile({
        data: {
          aboutMe: data.aboutMe,
          github: data.github,
          linkedin: data.linkedin,
          name: data.name,
          twitter: data.twitter,
          farcaster: data.farcaster,
        },
        recipient: (smartWalletAddress || address) as `0x${string}`,
        schema: gapClient.findSchema("ContributorProfile"),
      });
      const res = await contributorProfile.attest(walletSigner as any, changeStepperStep);
      showLoading("Indexing profile...");

      if (!isProjectMember && !isGlobal && inviteCodeParam) {
        // TODO(#1775): add zod schema
        await api.post(INDEXER.PROJECT.INVITATION.ACCEPT_LINK(project?.uid as string), {
          hash: inviteCodeParam,
        });
      }

      const txHash = res?.tx[0]?.hash;
      if (txHash) {
        await api.post(INDEXER.ATTESTATION_LISTENER(txHash, targetChainId), {});
      } else {
        await api.post(INDEXER.ATTESTATION_LISTENER(contributorProfile.uid, targetChainId), {});
      }

      for (let attempt = 0; attempt < 20; attempt++) {
        if (!isProjectMember && !isGlobal) {
          const refreshedProject = await refreshProject();
          const hasMember = refreshedProject?.members.find(
            (item: { address: string; role: string; joinedAt: string }) =>
              item.address && user && compareAllWallets(user, item.address)
          );
          if (hasMember) {
            showSuccess("Congrats! You have joined the team successfully");
            refetchTeamProfiles();
            setTimeout(() => {
              dismiss();
              closeModal();
            }, 1500);
            return;
          }
        } else {
          const { data: updatedProfile } = await refetchProfile();
          if (updatedProfile?.data) {
            const profileFetched = {
              aboutMe: updatedProfile.data.aboutMe,
              github: updatedProfile.data.github,
              linkedin: updatedProfile.data.linkedin,
              name: updatedProfile.data.name,
              twitter: updatedProfile.data.twitter,
              farcaster: updatedProfile.data.farcaster,
            } as SchemaType;

            const isUpdated = Object.keys(profileFetched).every(
              (key: string) =>
                profileFetched[key as keyof SchemaType] === data[key as keyof SchemaType]
            );
            if (isUpdated) {
              showSuccess("Profile updated successfully");
              refetchTeamProfiles();
              setTimeout(() => {
                dismiss();
                closeModal();
              }, 1500);
              return;
            }
          }
        }
        // eslint-disable-next-line no-await-in-loop, no-promise-executor-return
        await new Promise((resolve) => setTimeout(resolve, 1500));
      }

      // Retries exhausted — profile was submitted but indexer hasn't confirmed yet
      showLoading("Profile submitted. It may take a moment to appear.");
      refetchTeamProfiles();
      setTimeout(() => {
        dismiss();
        closeModal();
      }, 2000);
      return;
    } catch (e) {
      showError("Failed to save profile");
      errorManager("Failed to accept invite", e, {
        projectId: project?.uid,
        inviteCode: inviteCodeParam,
        address,
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Populate form values when profile data loads. Use reset() to set everything
  // in a single batch WITHOUT validating a partially-filled state. The previous
  // per-field setValue(..., { shouldValidate: true }) calls validated the whole
  // form while `name` was still empty, surfacing a "name: expected string,
  // received undefined" error (Sentry GAP-FRONTEND-222/225).
  useEffect(() => {
    if (profile?.data) {
      reset({
        name: profile.data.name || "",
        aboutMe: profile.data.aboutMe || "",
        github: profile.data.github || "",
        twitter: profile.data.twitter || "",
        linkedin: profile.data.linkedin || "",
        farcaster: profile.data.farcaster || "",
      });
    } else {
      reset();
    }
  }, [profile, reset]);

  return (
    <Transition appear show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-[100]" onClose={isLoading ? () => {} : closeModal}>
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
                <div className="flex items-start justify-between">
                  <Dialog.Title
                    as="h3"
                    className="text-xl font-medium leading-6 text-gray-900 dark:text-zinc-100"
                  >
                    {isEditing
                      ? "Edit your profile"
                      : `Accept invite to join ${project?.details?.title || "this project"}`}
                  </Dialog.Title>
                  <button
                    type="button"
                    onClick={closeModal}
                    disabled={isLoading}
                    className={cn(
                      "rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-500 dark:hover:bg-zinc-700 dark:hover:text-zinc-300 transition-colors",
                      isLoading && "opacity-50 cursor-not-allowed"
                    )}
                    aria-label="Close dialog"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
                {isAllowed ? (
                  <form onSubmit={handleSubmit(onSubmit)}>
                    <div className="flex flex-col gap-2 mt-8">
                      <div className="w-full flex flex-col gap-1">
                        <label htmlFor="ethAddress" className={labelStyle}>
                          Your ETH address
                        </label>
                        <p className={cn(inputStyle, "opacity-70 cursor-not-allowed")}>{address}</p>
                      </div>
                      <div className="w-full flex flex-col gap-1">
                        <label htmlFor="name" className={labelStyle}>
                          Name
                        </label>
                        <input
                          id="name"
                          className={inputStyle}
                          placeholder="Ex: John Doe"
                          {...register("name")}
                        />
                        <p className="text-base text-red-400">{errors.name?.message}</p>
                      </div>
                      <div className="w-full flex flex-col gap-1">
                        <label htmlFor="aboutMe" className={labelStyle}>
                          About me (optional)
                        </label>
                        <textarea
                          id="aboutMe"
                          className={cn(inputStyle, "min-h-32")}
                          placeholder="Ex: I'm a software developer with 8 years of experience. I have been building in blockchain space for 3 years. I am proficient in NodeJS, Typescript and React."
                          {...register("aboutMe")}
                        />
                        <p className="text-base text-red-400">{errors.aboutMe?.message}</p>
                      </div>
                      <div className="w-full flex flex-col gap-1">
                        <label htmlFor="github" className={labelStyle}>
                          Github (optional)
                        </label>
                        <input
                          id="github"
                          className={inputStyle}
                          placeholder="Ex: https://github.com/johndoe"
                          {...register("github")}
                        />
                        <p className="text-base text-red-400">{errors.github?.message}</p>
                      </div>
                      <div className="w-full flex flex-col gap-1">
                        <label htmlFor="twitter" className={labelStyle}>
                          Twitter (optional)
                        </label>
                        <input
                          id="twitter"
                          className={inputStyle}
                          placeholder="Ex: https://x.com/johndoe"
                          {...register("twitter")}
                        />
                        <p className="text-base text-red-400">{errors.twitter?.message}</p>
                      </div>
                      <div className="w-full flex flex-col gap-1">
                        <label htmlFor="linkedin" className={labelStyle}>
                          Linkedin (optional)
                        </label>
                        <input
                          id="linkedin"
                          className={inputStyle}
                          placeholder="Ex: https://linkedin.com/in/johndoe"
                          {...register("linkedin")}
                        />
                        <p className="text-base text-red-400">{errors.linkedin?.message}</p>
                      </div>
                      <div className="w-full flex flex-col gap-1">
                        <label htmlFor="farcaster" className={labelStyle}>
                          Farcaster (optional)
                        </label>
                        <input
                          id="farcaster"
                          className={inputStyle}
                          placeholder="Ex: https://warpcast.com/johndoe"
                          {...register("farcaster")}
                        />
                        <p className="text-base text-red-400">{errors.farcaster?.message}</p>
                      </div>
                      <Button
                        className="justify-center items-center flex text-center text-base w-full bg-zinc-950 dark:bg-zinc-900 hover:bg-zinc-950 hover:dark:bg-zinc-800 text-white dark:text-zinc-100"
                        type="submit"
                        disabled={isLoading || !isValid}
                        isLoading={isLoading}
                      >
                        {isEditing ? "Update profile" : "Create profile"}
                      </Button>
                    </div>
                  </form>
                ) : (
                  <div className="flex flex-col gap-2 justify-center items-start mt-8">
                    <p className="text-base text-zinc-900 dark:text-zinc-100 text-left w-full">
                      {isEditing
                        ? "Login with your wallet to edit your profile."
                        : `The owner of the project ${project?.details?.title} has requested you to join their team on ${PROJECT_NAME}.  Login with your wallet to complete your profile and join the team.`}
                    </p>
                    <Button type="button" className="rounded-md text-lg" onClick={login}>
                      Login
                    </Button>
                  </div>
                )}
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition>
  );
};
