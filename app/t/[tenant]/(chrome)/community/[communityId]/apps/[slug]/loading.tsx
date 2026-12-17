import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-6">
      <Skeleton className="h-6 w-48" />
      <Skeleton className="h-96 w-full" />
    </main>
  );
}
