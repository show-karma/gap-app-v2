import { Skeleton } from "@/components/ui/skeleton";
import { CommunityUsersSkeleton } from "@/src/features/community-users/components/CommunityUsersSkeleton";

export default function Loading() {
  return (
    <div className="w-full space-y-6">
      <Skeleton className="h-8 w-32" />
      <Skeleton className="h-9 w-80 max-w-full" />
      <CommunityUsersSkeleton />
    </div>
  );
}
