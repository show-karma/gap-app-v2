"use client";

import { useEffect, useState } from "react";

interface AnnouncementBannerProps {
  message: string;
  until: string;
}

export function AnnouncementBanner({ message, until }: AnnouncementBannerProps) {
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
      className="border-b border-border bg-primary/10 px-4 py-2 text-center text-sm text-foreground"
    >
      {message}
    </aside>
  );
}
