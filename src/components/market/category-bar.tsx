"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Link } from "@/i18n/navigation";
import { catName } from "@/lib/format";
import type { Category } from "@/lib/types";
import { Icon } from "../icons";

/** Category tabs: icon above label, active = 2px black underline. When they do not all fit, the row slides and shows ‹ ›. */
export function CategoryBar({ categories, active }: { categories: Category[]; active?: string }) {
  const t = useTranslations("Search");
  const tc = useTranslations("Common");
  const locale = useLocale();
  const row = useRef<HTMLUListElement>(null);
  const [more, setMore] = useState({ left: false, right: false });
  const count = categories.length;

  useEffect(() => {
    const el = row.current;
    if (!el) return;
    const measure = () => {
      const left = el.scrollLeft > 4;
      const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
      setMore((m) => (m.left === left && m.right === right ? m : { left, right }));
    };
    // the chosen category must never be hidden behind the edge
    const on = el.querySelector<HTMLElement>("[aria-current]")?.parentElement;
    if (on) el.scrollLeft = on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2;
    const size = new ResizeObserver(measure);
    size.observe(el);
    el.addEventListener("scroll", measure, { passive: true });
    return () => {
      size.disconnect();
      el.removeEventListener("scroll", measure);
    };
  }, [count, active, locale]);

  const arrow = (dir: -1 | 1) => (
    <div className={`pointer-events-none absolute inset-y-0 flex w-20 items-center from-white via-white/90 to-white/0 ${dir < 0 ? "left-0 justify-start bg-gradient-to-r pl-2" : "right-0 justify-end bg-gradient-to-l pr-2"}`}>
      <button
        type="button"
        onClick={() => row.current?.scrollBy({ left: dir * row.current.clientWidth * 0.7, behavior: "smooth" })}
        aria-label={tc(dir < 0 ? "prev" : "next")}
        className="pointer-events-auto flex size-11 items-center justify-center rounded-full border border-hair bg-white text-hof shadow-[var(--shadow-float)]"
      >
        <Icon name={dir < 0 ? "chevronLeft" : "chevronRight"} size={18} strokeWidth={2.2} />
      </button>
    </div>
  );
  return (
    <nav aria-label={t("category")} className="relative -mx-4 border-b border-hair bg-white sm:-mx-6 lg:sticky lg:top-0 lg:z-30 lg:-mx-10">
      <ul ref={row} className="relative flex gap-7 overflow-x-auto overscroll-x-contain px-4 pt-4 scrollbar-none sm:px-6 lg:px-10">
        {categories.map((c) => {
          const on = active === c.slug;
          return (
            <li key={c.slug} className="shrink-0">
              <Link
                href={`/c/${c.slug}`}
                aria-current={on ? "page" : undefined}
                className={`flex min-h-11 min-w-11 flex-col items-center gap-1.5 whitespace-nowrap border-b-2 pb-3 text-[12px] font-medium -outline-offset-2 transition-colors ${on ? "border-hof text-hof" : "border-transparent text-foggy hover:border-deco hover:text-hof"}`}
              >
                <Icon name={c.icon} size={24} strokeWidth={1.5} />
                {catName(c, locale)}
              </Link>
            </li>
          );
        })}
      </ul>
      {more.left && arrow(-1)}
      {more.right && arrow(1)}
    </nav>
  );
}
