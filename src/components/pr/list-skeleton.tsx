import { Skeleton } from "@/components/ui/skeleton";

// The shape of a PR list while its page loads: the search pill, the chip row, then rows.
export function PrListSkeleton({ label }: { label: string }) {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-label={label}>
      <Skeleton className="h-14 rounded-full" />
      <Skeleton className="h-10 w-2/3 rounded-full" />
      <div className="flex flex-col gap-2">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-14 rounded-xl" />
        ))}
      </div>
    </div>
  );
}
