"use client";

import { blo } from "blo";
import Image from "next/image";
import type React from "react";
import { useEffect, useMemo } from "react";
import { usePrivyBridge } from "@/contexts/privy-bridge-context";
import { useContributorProfile } from "@/hooks/useContributorProfile";
import { useENS } from "@/store/ens";
import { useUserProfiles } from "@/store/userProfiles";
import { isProblematicEnsAvatar } from "@/utilities/isProblematicEnsAvatar";
import { cn } from "@/utilities/tailwind";

interface Props {
  address: string | undefined;
  shouldTruncate?: boolean;
  showProfilePicture?: boolean;
  className?: string;
  pictureClassName?: string;
}

/** Local-part of an email ("alice@example.com" → "alice"). The full address is never rendered. */
function emailLocalPart(email: string | undefined): string | undefined {
  if (!email) return undefined;
  return email.split("@")[0] || undefined;
}

/**
 * Displays a human-readable name for an Ethereum address.
 *
 * Fallback chain (highest priority first):
 * 1. Privy name (from public user profiles endpoint)
 * 2. ContributorProfile name (on-chain attestation)
 * 3. ENS name
 * 4. Self identity — ONLY when the address is the logged-in user's own wallet:
 *    a provider display name (Google name, Farcaster/Twitter/Discord handle) or,
 *    as a last resort, the local-part of their email. Never a full email, and
 *    never any of this for other people (PII). Spares a self user their own
 *    meaningless embedded-wallet address.
 * 5. Truncated address (0xabcd...1234)
 *
 * When showProfilePicture is true, renders a 24×24 avatar to the left.
 * Avatar fallback: Privy picture → ENS avatar → Blockie
 */
const EthereumAddressToProfileName: React.FC<Props> = ({
  address,
  shouldTruncate = true,
  showProfilePicture = false,
  className,
  pictureClassName,
}) => {
  const ensData = useENS((state) => state.ensData);
  const populateEns = useENS((state) => state.populateEns);
  const profiles = useUserProfiles((state) => state.profiles);
  const populateProfiles = useUserProfiles((state) => state.populateProfiles);
  const { user, wallets } = usePrivyBridge();

  const lowerCasedAddress = address?.toLowerCase();

  const { profile: contributorProfile } = useContributorProfile(lowerCasedAddress);

  useEffect(() => {
    if (!lowerCasedAddress) return;

    if (!ensData[lowerCasedAddress as `0x${string}`]) {
      populateEns([lowerCasedAddress]);
    }

    const profileEntry = profiles[lowerCasedAddress];
    if (!profileEntry || (!profileEntry.isTried && !profileEntry.isFetching)) {
      populateProfiles([lowerCasedAddress]);
    }
  }, [lowerCasedAddress, ensData, populateEns, profiles, populateProfiles]);

  // If address is not a valid 0x string, render raw input as-is
  const isValidAddress = !!lowerCasedAddress?.startsWith("0x");

  const truncatedAddress = lowerCasedAddress
    ? `${lowerCasedAddress.slice(0, 6)}...${lowerCasedAddress.slice(-6)}`
    : "";

  const addressToDisplay = shouldTruncate ? truncatedAddress : (lowerCasedAddress ?? "");

  const privyProfile = lowerCasedAddress ? profiles[lowerCasedAddress] : undefined;
  const ensEntry = lowerCasedAddress ? ensData[lowerCasedAddress as `0x${string}`] : undefined;

  // Only surface a personal identity when the address is the viewer's own
  // wallet. These fields are PII and must never become a public label for
  // other people; this only spares a self user their meaningless 0x address.
  const isSelf = useMemo(() => {
    if (!lowerCasedAddress) return false;
    return wallets.some((wallet) => wallet.address?.toLowerCase() === lowerCasedAddress);
  }, [wallets, lowerCasedAddress]);

  // Prefer a real name/handle across whichever provider Privy authenticated the
  // self user with; only fall back to the email's local-part. Never render the
  // full email (PII), and never any of this for other people.
  const selfIdentity =
    isSelf && user
      ? user.google?.name ||
        user.farcaster?.displayName ||
        user.farcaster?.username ||
        user.twitter?.name ||
        user.twitter?.username ||
        user.discord?.username ||
        emailLocalPart(user.email?.address || user.google?.email || user.apple?.email) ||
        undefined
      : undefined;

  // Compute display name: privy.name → contributor → ens.name → (self) identity → truncated address
  const displayName = useMemo(() => {
    if (!isValidAddress) return address ?? "";

    if (privyProfile?.isTried && privyProfile.name) return privyProfile.name;

    if (contributorProfile?.data?.name) return contributorProfile.data.name;

    if (ensEntry?.name) return ensEntry.name;

    if (selfIdentity) return selfIdentity;

    return addressToDisplay;
  }, [
    isValidAddress,
    address,
    contributorProfile,
    privyProfile,
    ensEntry,
    selfIdentity,
    addressToDisplay,
  ]);

  // Compute avatar when showProfilePicture is true
  const avatarSrc = useMemo(() => {
    if (!showProfilePicture || !lowerCasedAddress) return null;

    if (privyProfile?.picture && !isProblematicEnsAvatar(privyProfile.picture)) {
      return privyProfile.picture;
    }

    const ensAvatar = ensEntry?.avatar;
    if (ensAvatar && !isProblematicEnsAvatar(ensAvatar)) {
      return ensAvatar;
    }

    // Fall back to blockie only when address starts with 0x
    if (isValidAddress) {
      return blo(lowerCasedAddress as `0x${string}`);
    }

    return null;
  }, [showProfilePicture, lowerCasedAddress, privyProfile, ensEntry, isValidAddress]);

  const nameSpan = <span className={cn("font-body", className)}>{displayName}</span>;

  if (!showProfilePicture || !avatarSrc) {
    return nameSpan;
  }

  return (
    <span className="inline-flex items-center gap-2">
      <Image
        src={avatarSrc}
        alt={`${displayName} avatar`}
        width={24}
        height={24}
        className={cn(
          "h-6 w-6 min-h-6 min-w-6 rounded-full border border-gray-100 dark:border-zinc-900",
          pictureClassName
        )}
      />
      {nameSpan}
    </span>
  );
};

export default EthereumAddressToProfileName;
