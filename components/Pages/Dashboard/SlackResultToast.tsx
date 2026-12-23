"use client";

import { useSlackInstallResultToast } from "@/hooks/useSlackInstallResultToast";

export function SlackResultToast() {
  useSlackInstallResultToast(undefined);
  return null;
}
