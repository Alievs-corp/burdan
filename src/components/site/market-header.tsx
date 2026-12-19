"use client";

import { useTranslations } from "next-intl";
import { useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { flushSync } from "react-dom";
import { Link, useRouter } from "@/i18n/navigation";
import { Icon } from "../icons";
import { Wordmark } from "../ui";
import { LangMenu } from "./lang";
import { UserMenu } from "./user-menu";

/** White 80px gallery header: wordmark (coral dot) · compact search capsule · "post an ad", language, account.
 *  Phones show only the red search button; tapping it opens the field across the whole header. */
export function MarketHeader({ initialQuery = "" }: { initialQuery?: string }) {
  const t = useTranslations("Nav");
  const th = useTranslations("Home");
  const tc = useTranslations("Common");
  const router = useRouter();
  const [q, setQ] = useState(initialQuery);

  const [open, setOpen] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const opener = useRef<HTMLButtonElement>(null);

  // flushSync: phones show the keyboard only when focus happens inside the tap itself
  const toggle = (next: boolean) => {
    flushSync(() => setOpen(next));
    (next ? field : opener).current?.focus();
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setOpen(false);
    router.push(q.trim() ? `/search?q=${encodeURIComponent(q.trim())}` : "/search");
  };

  return (
    <header className="sticky top-0 z-40 border-b border-hair bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
      <div className="mx-auto flex h-[72px] max-w-[1440px] items-center gap-3 px-4 sm:h-20 sm:gap-6 sm:px-6 lg:px-10">
        <Link href="/" className={`flex min-h-11 shrink-0 items-center text-hof ${open ? "max-sm:hidden" : ""}`} aria-label="Satış">
          <Wordmark zone="market" size={24} />
        </Link>

        <form
          role="search"
          onSubmit={submit}
          onKeyDown={(e: KeyboardEvent) => e.key === "Escape" && open && toggle(false)}
          className={`mx-auto flex min-w-0 max-w-[480px] flex-1 items-center rounded-full bg-white shadow-[var(--shadow-capsule)] ${open ? "" : "max-sm:hidden"}`}
        >
          <label htmlFor="market-q" className="sr-only">
            {th("searchLabel")}
          </label>
          <input
            id="market-q"
            ref={field}
            enterKeyHint="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={th("searchPlaceholder")}
            className="h-12 min-w-0 flex-1 rounded-full bg-transparent pl-5 text-[14px] font-medium text-hof max-sm:text-[16px] placeholder:font-normal placeholder:text-foggy focus:outline-none"
          />
          <button type="submit" aria-label={th("searchSubmit")} className="m-0.5 flex size-11 shrink-0 items-center justify-center rounded-full bg-coral-deep text-white">
            <Icon name="search" size={16} strokeWidth={2.4} />
          </button>
        </form>

        {open && (
          <button type="button" onClick={() => toggle(false)} aria-label={tc("close")} className="flex size-11 shrink-0 items-center justify-center rounded-full text-hof hover:bg-faint sm:hidden">
            <Icon name="x" size={20} />
          </button>
        )}

        <nav className={`flex shrink-0 items-center gap-1 max-sm:ml-auto max-sm:gap-3 ${open ? "max-sm:hidden" : ""}`} aria-label={t("menu")}>
          <button ref={opener} type="button" onClick={() => toggle(true)} aria-label={t("search")} className="flex size-11 items-center justify-center rounded-full bg-coral-deep text-white sm:hidden">
            <Icon name="search" size={18} strokeWidth={2.4} />
          </button>
          <Link href="/cabinet/listings/new" className="hidden min-h-11 items-center rounded-full bg-violet px-5 text-[14px] font-medium text-white hover:bg-violet-deep lg:inline-flex">
            {t("sell")}
          </Link>
          <LangMenu className="max-sm:hidden" />
          <UserMenu />
        </nav>
      </div>
    </header>
  );
}
