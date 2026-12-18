import { HttpError } from "@/utilities/api/errors";

/** The indexer words these refusals for the person reading them. */
const SAFE_STATUSES = new Set([400, 409, 429]);

export function toErrorMessage(error: unknown): string {
  if (error instanceof HttpError && SAFE_STATUSES.has(error.status)) {
    const message = (error.body as { message?: unknown } | undefined)?.message;
    if (typeof message === "string" && message) return `${message.replace(/\.$/, "")}.`;
  }
  return "Something went wrong on our side. Try again in a moment.";
}
