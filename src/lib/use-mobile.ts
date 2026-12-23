import { useSyncExternalStore } from "react";

const QUERY = "(max-width: 767px)";
function subscribe(fn: () => void) {
  const mql = window.matchMedia(QUERY);
  mql.addEventListener("change", fn);
  return () => mql.removeEventListener("change", fn);
}

/** Phone width, below Tailwind's `md`. Used by shadcn's sidebar. */
export const useIsMobile = () => useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => false);
