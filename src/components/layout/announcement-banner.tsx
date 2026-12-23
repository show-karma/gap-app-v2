"use client";

import { type CSSProperties, useEffect, useState } from "react";

interface AnnouncementBannerProps {
  message: string;
  until: string;
  /** HSL token overriding `--primary` for the banner alone. */
  primary?: string | null;
}

export function AnnouncementBanner({ message, until, primary }: AnnouncementBannerProps) {
  const [expired, setExpired] = useState(false);

  // The end date is checked after mount: reading the clock during render is an
  // unstable value under cacheComponents and would stop the chrome prerendering.
  useEffect(() => {
    setExpired(Date.now() >= Date.parse(until));
  }, [until]);

  if (expired) return null;

  return (
    <aside
      data-app-chrome
      aria-label="Announcement"
      style={primary ? ({ "--primary": primary } as CSSProperties) : undefined}
      className="border-b border-border bg-primary/10 px-4 py-2 text-center text-sm text-foreground"
    >
      {message}
    </aside>
  );
}
