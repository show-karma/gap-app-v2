import { Skeleton } from "@/components/ui/skeleton";

export function CommunityUsersSkeleton() {
  return (
    <output aria-label="Loading users" className="block space-y-px overflow-hidden rounded-xl">
      {[0, 1, 2, 3, 4, 5].map((row) => (
        <Skeleton key={row} className="h-16 w-full rounded-none" />
      ))}
    </output>
  );
}
