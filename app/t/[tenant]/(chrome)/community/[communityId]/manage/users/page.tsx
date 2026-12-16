import { CommunityUsersPage } from "@/src/features/community-users/components/CommunityUsersPage";
import { defaultMetadata } from "@/utilities/meta";

export const metadata = { ...defaultMetadata, title: "Users" };

interface Props {
  params: Promise<{ communityId: string }>;
}

export default async function Page(props: Props) {
  const { communityId } = await props.params;
  return <CommunityUsersPage communityId={communityId} />;
}
