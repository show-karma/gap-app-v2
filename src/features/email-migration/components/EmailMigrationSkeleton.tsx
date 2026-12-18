import { Skeleton } from "@/components/ui/skeleton";

export function EmailMigrationSkeleton() {
  return (
    <output aria-label="Loading" className="block">
      <Skeleton className="h-8 w-56" />
      <Skeleton className="mt-4 h-4 w-full" />
      <Skeleton className="mt-2 h-4 w-4/5" />
      <Skeleton className="mt-8 h-11 w-full" />
      <Skeleton className="mt-4 h-11 w-32" />
    </output>
  );
}
