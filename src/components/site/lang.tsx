"use client";

import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Link, usePathname } from "@/i18n/navigation";
import { LOCALE_NAMES, locales } from "@/i18n/routing";
import { usePopover } from "@/lib/use-popover";
import { Icon } from "../icons";

/** Links to this same page (filters included) in every language. */
function Options({ row, onPick }: { row?: boolean; onPick?: () => void }) {
  const locale = useLocale();
  const pathname = usePathname();
  const s = useSearchParams().toString();
  return locales.map((l) => {
    const on = l === locale;
    return (
      <Link
        key={l}
        href={pathname + (s ? `?${s}` : "")}
        locale={l}
        hrefLang={l}
        lang={l}
        translate="no"
        aria-label={LOCALE_NAMES[l]}
        aria-current={on ? "true" : undefined}
        onClick={onPick}
        className={
          row
            ? `flex min-h-11 min-w-11 flex-1 items-center justify-center rounded-full text-[14px] ${on ? "bg-[#f0eefd] font-semibold text-violet" : "text-foggy hover:text-hof"}`
            : `flex min-h-11 items-center justify-between gap-6 px-4 text-[15px] text-hof hover:bg-faint ${on ? "font-semibold" : ""}`
        }
      >
        {row ? l.toUpperCase() : LOCALE_NAMES[l]}
        {!row && on && <Icon name="check" size={16} strokeWidth={2} />}
      </Link>
    );
  });
}

/** AZ · RU · EN side by side, for menus and side bars. */
export function LangRow({ className = "", onPick }: { className?: string; onPick?: () => void }) {
  const t = useTranslations("Common");
  return (
    <div role="group" aria-label={t("langLabel")} className={`flex min-h-11 items-center gap-1 ${className}`}>
      <Icon name="globe" size={18} className="mr-2 shrink-0 text-foggy" />
      <Suspense>
        <Options row onPick={onPick} />
      </Suspense>
    </div>
  );
}

/** Button with the current language; opens the list below it, or beside it in the side rail. */
export function LangMenu({ rail, className = "" }: { rail?: boolean; className?: string }) {
  const t = useTranslations("Common");
  const locale = useLocale();
  const { box, id, open, setOpen } = usePopover();
  return (
    <div ref={box} className={`relative ${className}`}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        aria-label={`${t("langLabel")}: ${locale.toUpperCase()}`}
        title={t("langLabel")}
        onClick={() => setOpen(!open)}
        className={`flex min-h-11 min-w-11 items-center justify-center font-medium text-hof ${
          rail ? "size-12 flex-col gap-0.5 rounded-[20px] text-[11px] leading-none hover:bg-mist/70" : "gap-1.5 rounded-full px-3 text-[14px] hover:bg-black/5"
        }`}
      >
        <Icon name="globe" size={rail ? 20 : 18} />
        <span translate="no">{locale.toUpperCase()}</span>
      </button>
      {open && (
        <div
          id={id}
          className={`absolute z-50 w-48 overflow-hidden rounded-xl bg-white py-2 shadow-[0_6px_20px_rgba(0,0,0,0.2)] ${rail ? "bottom-0 left-[calc(100%+12px)]" : "right-0 top-[calc(100%+8px)]"}`}
        >
          <Suspense>
            <Options onPick={() => setOpen(false)} />
          </Suspense>
        </div>
      )}
    </div>
  );
}
