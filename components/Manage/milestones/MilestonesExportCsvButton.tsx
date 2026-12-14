"use client";

import { ArrowDownTrayIcon } from "@heroicons/react/20/solid";
import type { FC } from "react";
import { Button } from "@/components/ui/button";
import { downloadCommunityReport } from "@/utilities/downloadReports";
import { normalizeProgramId } from "@/utilities/normalizeProgramId";

const EXPORT_PAGE_LIMIT = 5000;

interface MilestonesExportCsvButtonProps {
  communityId: string;
  programId: string | null;
}

export const MilestonesExportCsvButton: FC<MilestonesExportCsvButtonProps> = ({
  communityId,
  programId,
}) => (
  <Button
    type="button"
    variant="outline"
    size="chip"
    className="font-medium"
    onClick={() =>
      downloadCommunityReport({
        communityId,
        selectedProgramIds: programId ? [normalizeProgramId(programId)] : [],
        pageLimit: EXPORT_PAGE_LIMIT,
      })
    }
  >
    <ArrowDownTrayIcon className="h-4 w-4" aria-hidden="true" />
    Export CSV
  </Button>
);
