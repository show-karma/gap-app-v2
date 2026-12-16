import { ShadowLauncher } from "@/src/features/community-users/components/ShadowLauncher";
import { defaultMetadata } from "@/utilities/meta";

export const metadata = { ...defaultMetadata, title: "Shadow" };

interface Props {
  params: Promise<{ communityId: string; address: string }>;
}

export default async function Page(props: Props) {
  const { communityId, address } = await props.params;
  return <ShadowLauncher communityId={communityId} address={address} />;
}
