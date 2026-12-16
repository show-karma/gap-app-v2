import { Skeleton } from "@/components/ui/skeleton";

/** Same frame and row height as the table, so nothing moves when it arrives. */
export function CommunityUsersSkeleton() {
  return (
    <output
      aria-label="Loading users"
      className="block overflow-hidden rounded-xl border border-border bg-card"
    >
      {[0, 1, 2, 3, 4, 5, 6, 7].map((row) => (
        <div
          key={row}
          className="flex items-center gap-6 border-t border-border px-4 py-3.5 first:border-t-0"
        >
          <div className="w-64 max-w-full space-y-1.5">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-4 w-48 max-w-full" />
          </div>
          <Skeleton className="h-5 w-40 max-md:hidden" />
          <Skeleton className="h-4 w-24 max-md:hidden" />
          <Skeleton className="ml-auto h-8 w-24 max-md:hidden" />
        </div>
      ))}
    </output>
  );
}
