"use client";

import { useMutation } from "@tanstack/react-query";
import { Eye } from "lucide-react";
import pluralize from "pluralize";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  readShadowSession,
  SHADOW_SESSION_ENDED_EVENT,
  type ShadowSession,
} from "@/utilities/auth/shadow-session";
import { stopShadowSession } from "@/utilities/auth/stop-shadow-session";

const TICK_MS = 15_000;
const ROOM_FOR_BANNER = ["pb-24", "sm:pb-14"];

function minutesLeft(session: ShadowSession, now: number): number {
  return Math.max(0, Math.ceil((new Date(session.expiresAt).getTime() - now) / 60_000));
}

export function ShadowSessionBanner() {
  const [session, setSession] = useState(readShadowSession);
  const [now, setNow] = useState(() => Date.now());
  const stop = useMutation({ mutationFn: stopShadowSession });

  useEffect(() => {
    if (!session) return;
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(timer);
  }, [session]);

  useEffect(() => {
    const refresh = () => setSession(readShadowSession());
    window.addEventListener(SHADOW_SESSION_ENDED_EVENT, refresh);
    return () => window.removeEventListener(SHADOW_SESSION_ENDED_EVENT, refresh);
  }, []);

  // The bar is fixed, so the page needs room to scroll its last line above it.
  useEffect(() => {
    if (!session) return;
    document.body.classList.add(...ROOM_FOR_BANNER);
    return () => document.body.classList.remove(...ROOM_FOR_BANNER);
  }, [session]);

  if (!session) return null;

  const { name, email, address } = session.target;
  const minutes = minutesLeft(session, now);
  const hasEnded = minutes === 0;

  return (
    <section
      aria-label="Shadow session"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-amber-300 bg-amber-100 text-amber-950 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-50"
    >
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5 text-sm">
          <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
          <output className="min-w-0 break-words">
            {hasEnded ? "Stopped viewing as " : "Viewing as "}
            <strong className="font-semibold">{name ?? email ?? address}</strong>
            {name && email ? <span className="max-sm:hidden"> ({email})</span> : null}
          </output>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span>
            {hasEnded
              ? "This session has ended"
              : `Read-only, ${pluralize("minute", minutes, true)} left`}
          </span>
          <Button
            variant="outline"
            size="sm"
            className="border-amber-400 bg-transparent px-3 max-md:h-11 text-amber-950 hover:bg-amber-200 hover:text-amber-950 dark:border-amber-600 dark:text-amber-50 dark:hover:bg-amber-900 dark:hover:text-amber-50"
            onClick={() => stop.mutate()}
            isLoading={stop.isPending}
          >
            {hasEnded ? "Close" : "Stop viewing"}
          </Button>
        </div>
      </div>
    </section>
  );
}
