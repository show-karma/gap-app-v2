import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { KarmaAppHost } from "@/src/features/karma-apps/components/karma-app-host";
import { getCommunityDetails } from "@/utilities/queries/v2/getCommunityData";

type Params = Promise<{ communityId: string; slug: string }>;

// Apps open per viewer, with that viewer's access: nothing here to index.
export const metadata: Metadata = {
  title: "App",
  robots: { index: false, follow: false },
};

export default async function CommunityAppPage({ params }: { params: Params }) {
  const { communityId, slug } = await params;
  const community = await getCommunityDetails(communityId);
  if (!community || !community.details?.name) notFound();

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-6">
      <KarmaAppHost communityId={communityId} communityName={community.details.name} slug={slug} />
    </main>
  );
}
