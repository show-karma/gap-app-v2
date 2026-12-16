import { useEffect } from "react";

function sameOriginUrl(href: string | URL | undefined): string | null {
  if (!href) return null;
  const url = new URL(href, window.location.href);
  return url.origin === window.location.origin ? url.href : null;
}

/**
 * A new tab starts without the shadow session, so it would open the same page as
 * the admin, with no banner and able to write. Links and `window.open` calls to
 * this site therefore stay in the shadow tab.
 */
export function useKeepShadowTab(isShadow: boolean): void {
  useEffect(() => {
    if (!isShadow) return;

    const keepLinkHere = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(link instanceof HTMLAnchorElement) || link.hasAttribute("download")) return;
      const opensNewTab =
        link.target === "_blank" ||
        event.button === 1 ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey;
      const url = opensNewTab ? sameOriginUrl(link.href) : null;
      if (!url) return;
      event.preventDefault();
      event.stopPropagation();
      window.location.assign(url);
    };

    const originalOpen = window.open;
    window.open = (href, ...rest) => {
      const url = sameOriginUrl(href);
      if (!url) return originalOpen.call(window, href, ...rest);
      window.location.assign(url);
      return null;
    };
    document.addEventListener("click", keepLinkHere, true);
    document.addEventListener("auxclick", keepLinkHere, true);

    return () => {
      window.open = originalOpen;
      document.removeEventListener("click", keepLinkHere, true);
      document.removeEventListener("auxclick", keepLinkHere, true);
    };
  }, [isShadow]);
}
