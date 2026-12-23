"use client";

import { useEffect, useRef, type FocusEvent, type ReactNode } from "react";

/**
 * Stacking sections: the current one stays in place while the next rises over it like a sheet of paper.
 * A section taller than the window is first scrolled to its end, so nothing in it is ever covered unread.
 * With "reduce motion" the page scrolls as usual.
 */
export function Sheet({ children, first = false, last = false, className = "" }: { children: ReactNode; first?: boolean; last?: boolean; className?: string }) {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = box.current;
    if (!el || last) return;
    const place = () => {
      // phones: the menu at the bottom covers a part of the window
      const nav = document.querySelector<HTMLElement>("[data-mobile-nav]")?.offsetHeight ?? 0;
      el.style.top = `${Math.min(0, window.innerHeight - nav - el.offsetHeight)}px`;
    };
    place();
    const seen = new ResizeObserver(place);
    seen.observe(el);
    window.addEventListener("resize", place);
    return () => {
      seen.disconnect();
      window.removeEventListener("resize", place);
    };
  }, [last]);

  // Tab can move the focus back into a section that is covered: bring its sheet into view again
  const uncover = (e: FocusEvent) => {
    const next = box.current?.nextElementSibling;
    if (!next || !e.target.matches(":focus-visible")) return;
    const hidden = e.target.getBoundingClientRect().bottom - next.getBoundingClientRect().top;
    if (hidden > 0) window.scrollBy({ top: -hidden - 24 });
  };

  return (
    <div
      ref={box}
      onFocus={uncover}
      className={`relative -mx-4 bg-mist px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8 ${last ? "" : "motion-safe:sticky"} ${first ? "" : "rounded-t-pillow motion-safe:shadow-[0_-10px_24px_-12px_rgba(0,0,0,0.18)]"} ${className}`}
    >
      {children}
    </div>
  );
}
