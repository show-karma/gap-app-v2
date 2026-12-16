"use client";

import { useEffect, useState } from "react";
import toast, { type Toast, ToastBar, Toaster, type ToasterProps } from "react-hot-toast";
import {
  SHADOW_READ_ONLY_MESSAGE,
  SHADOW_WRITE_REFUSED_EVENT,
} from "@/utilities/auth/shadow-session";

const NOTICE_ID = "shadow-read-only";
const SAME_ACTION_MS = 2_000;

/**
 * The app's toaster. When a shadow tab has a write refused it says why, and
 * leaves out the error the screen raised for the same action.
 *
 * The filter lives here because react-hot-toast supports one store subscriber:
 * when a second `useToasterStore` unmounts, it disconnects the toaster.
 */
export function ReadOnlyToaster(props: ToasterProps) {
  const [refusedAt, setRefusedAt] = useState<number | null>(null);

  useEffect(() => {
    const notify = () => {
      setRefusedAt(Date.now());
      toast.error(SHADOW_READ_ONLY_MESSAGE, { id: NOTICE_ID });
    };
    window.addEventListener(SHADOW_WRITE_REFUSED_EVENT, notify);
    return () => window.removeEventListener(SHADOW_WRITE_REFUSED_EVENT, notify);
  }, []);

  const isSameAction = ({ id, type, createdAt }: Toast) =>
    refusedAt !== null &&
    type === "error" &&
    id !== NOTICE_ID &&
    createdAt >= refusedAt &&
    createdAt - refusedAt < SAME_ACTION_MS;

  return (
    <Toaster {...props}>
      {(item) =>
        isSameAction(item) ? (
          <></>
        ) : (
          <ToastBar toast={item} position={item.position ?? props.position} />
        )
      }
    </Toaster>
  );
}
