"use client";

import { ArrowDownTrayIcon } from "@heroicons/react/20/solid";
import type { FC } from "react";
import { Button } from "@/components/ui/button";
import { downloadCommunityReport } from "@/utilities/downloadReports";
import { normalizeProgramId } from "@/utilities/normalizeProgramId";
import { cn } from "@/utilities/tailwind";

const EXPORT_PAGE_LIMIT = 5000;

interface InboxExportCsvButtonProps {
  communityId: string;
  programId: string | null;
  reviewerProgramIds?: string[];
  className?: string;
}

export const InboxExportCsvButton: FC<InboxExportCsvButtonProps> = ({
  communityId,
  programId,
  reviewerProgramIds,
  className,
}) => {
  const selectedProgramIds = programId
    ? [normalizeProgramId(programId)]
    : (reviewerProgramIds ?? []);
  const disabled = !programId && reviewerProgramIds?.length === 0;

  return (
    <Button
      type="button"
      variant="outline"
      size="chip"
      className={cn("font-medium", className)}
      disabled={disabled}
      onClick={() =>
        downloadCommunityReport({ communityId, selectedProgramIds, pageLimit: EXPORT_PAGE_LIMIT })
      }
    >
      <ArrowDownTrayIcon className="h-4 w-4" aria-hidden="true" />
      Export CSV
    </Button>
  );
};
