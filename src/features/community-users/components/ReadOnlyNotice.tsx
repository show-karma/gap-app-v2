import { useEffect, useLayoutEffect, useRef } from "react";
import toast, { useToasterStore } from "react-hot-toast";
import {
  SHADOW_READ_ONLY_MESSAGE,
  SHADOW_WRITE_REFUSED_EVENT,
} from "@/utilities/auth/shadow-session";

const NOTICE_ID = "shadow-read-only";
const SAME_ACTION_MS = 2_000;

/**
 * Says why a write did nothing in a shadow tab. Each screen reports its own
 * failure, usually with "try again" and sometimes not at all, so this shows the
 * one true reason and drops the error the same action raised.
 */
export function ReadOnlyNotice() {
  const refusedAt = useRef<number | null>(null);
  const { toasts } = useToasterStore();

  useEffect(() => {
    const notify = () => {
      refusedAt.current = Date.now();
      toast.error(SHADOW_READ_ONLY_MESSAGE, { id: NOTICE_ID });
    };
    window.addEventListener(SHADOW_WRITE_REFUSED_EVENT, notify);
    return () => window.removeEventListener(SHADOW_WRITE_REFUSED_EVENT, notify);
  }, []);

  useLayoutEffect(() => {
    const since = refusedAt.current;
    if (since === null) return;
    for (const { id, type, createdAt } of toasts) {
      const isSameAction = createdAt >= since && createdAt - since < SAME_ACTION_MS;
      if (type === "error" && id !== NOTICE_ID && isSameAction) toast.remove(id);
    }
  }, [toasts]);

  return null;
}
