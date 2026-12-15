import toast from "react-hot-toast";
import { errorManager } from "@/components/Utilities/errorManager";
import { getStatusUpdateErrorMessage, isStatusConflictError } from "@/utilities/application-status";

/** Shared onError for every application-status mutation: one toast, one report. */
export function notifyStatusUpdateError(error: unknown): void {
  toast.error(getStatusUpdateErrorMessage(error));
  // A transition conflict is an expected stale-UI event, not telemetry.
  if (!isStatusConflictError(error)) {
    errorManager("Failed to update application status", error);
  }
}
