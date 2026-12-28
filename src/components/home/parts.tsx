"use client";

import { useLocale, useTranslations } from "next-intl";
import { Fragment, useRef, useState, type FormEvent } from "react";
import { Link, useRouter } from "@/i18n/navigation";
import { tr } from "@/lib/content";
import { promoGrid } from "@/lib/feed";
import { catName } from "@/lib/format";
import type { Category, Listing, Promo } from "@/lib/types";
import { PromoBanner, PromoTile } from "../feed/promo";
import { Icon } from "../icons";
import { ListingCard } from "../market/listing-card";
import { Photo } from "../ui";

export function SectionHead({ id, title, href, className = "mb-6" }: { id: string; title: string; href: string; className?: string }) {
  const t = useTranslations("Home");
  return (
    <div className={`flex items-end justify-between gap-4 ${className}`}>
      <h2 id={id} className="min-w-0 text-[20px] font-semibold tracking-tight-20">
        <Link href={href} className="inline-flex min-h-11 items-center gap-1.5 hover:opacity-70">
          {title}
          <Icon name="chevronRight" size={16} strokeWidth={2} />
        </Link>
      </h2>
      <Link href={href} className="inline-flex min-h-11 shrink-0 items-center text-[14px] text-stone hover:text-ink">
        {t("seeAll")}
      </Link>
    </div>
  );
}

/** Two rows of ads with the advertising among them; without any ads the advertising is shown as bands. */
export function TileRow({ id, title, href, items, promos = [] }: { id: string; title: string; href: string; items: Listing[]; promos?: Promo[] }) {
  if (!items.length) return promos.length ? <div className="space-y-3">{promos.map((p) => <PromoBanner key={p.id} p={p} />)}</div> : null;
  const { shown, at } = promoGrid(items, promos, 2);
  return (
    <section aria-labelledby={id}>
      <SectionHead id={id} title={title} href={href} />
      <div className="grid grid-cols-2 gap-x-3 gap-y-6 md:grid-cols-4 md:gap-x-4 md:gap-y-8">
        {shown.map((l, i) => (
          <Fragment key={l.id}>
            <ListingCard l={l} home />
            {at[i + 1]?.map((p) => (
              <PromoTile key={p.id} p={p} home />
            ))}
          </Fragment>
        ))}
      </div>
    </section>
  );
}

export function SearchForm({ className = "" }: { className?: string }) {
  const t = useTranslations("Home");
  const router = useRouter();
  const [q, setQ] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    router.push(q.trim() ? `/search?q=${encodeURIComponent(q.trim())}` : "/search");
  };
  return (
    <form role="search" onSubmit={submit} className={`mx-auto flex max-w-[560px] items-center rounded-full border border-black/10 bg-white py-1 pl-5 pr-1 shadow-[var(--shadow-soft)] ${className}`}>
      <label htmlFor="home-q" className="sr-only">
        {t("searchLabel")}
      </label>
      <Icon name="search" size={18} className="shrink-0 text-stone" />
      <input
        id="home-q"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={t("searchPlaceholder")}
        className="h-12 min-w-0 flex-1 bg-transparent px-3 text-[16px] tracking-tight-16 placeholder:text-stone focus:outline-none"
      />
      <button
        type="submit"
        aria-label={t("searchSubmit")}
        className="flex size-12 shrink-0 items-center justify-center rounded-full bg-violet text-white shadow-[var(--shadow-violet)] transition-transform hover:scale-[1.04] active:scale-95"
      >
        <Icon name="arrowRight" size={20} strokeWidth={2} />
      </button>
    </form>
  );
}

/** A row of categories, each a soft square of four ads. It scrolls sideways; the round buttons do the same for a mouse. */
export function CategoryQuads({ categories, listings }: { categories: Category[]; listings: Listing[] }) {
  const t = useTranslations("Home");
  const tc = useTranslations("Common");
  const locale = useLocale();
  const row = useRef<HTMLUListElement>(null);
  const cards = categories.map((c) => ({ c, items: listings.filter((l) => l.categoryId === c.id && l.photos.length) })).filter((x) => x.items.length);
  if (!cards.length) return null;
  const slide = (dir: 1 | -1) => row.current?.scrollBy({ left: dir * row.current.clientWidth * 0.8, behavior: "smooth" });
  const arrow = "absolute top-[58%] z-10 hidden size-11 -translate-y-1/2 items-center justify-center rounded-full bg-white shadow-[var(--shadow-lift)] transition-transform hover:scale-105 md:flex";
  return (
    <section aria-label={t("categoriesLabel")} className="relative">
      <ul ref={row} className="-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 scrollbar-none sm:mx-0 sm:scroll-px-0 sm:px-0 md:gap-4">
        {cards.map(({ c, items }) => {
          const tiles = items.slice(0, items.length < 4 ? 1 : 4); // a full square, or one large picture
          return (
            <li key={c.id} className="w-[78%] shrink-0 snap-start sm:w-[44%] md:w-[31%] lg:w-[calc((100%-3rem)/4)]">
              <h3 className="text-[17px] font-semibold tracking-[-0.03em]">
                <Link href={`/c/${c.slug}`} className="inline-flex min-h-11 max-w-full items-center gap-1.5 hover:opacity-70">
                  <span className="truncate">{catName(c, locale)}</span>
                  <Icon name="chevronRight" size={14} strokeWidth={2.2} className="shrink-0" />
                </Link>
              </h3>
              <div className={`grid aspect-square gap-0.5 overflow-hidden rounded-pillow ${tiles.length > 1 ? "grid-cols-2 grid-rows-2" : ""}`}>
                {tiles.map((l) => (
                  <Link key={l.id} href={`/listing/${l.id}`} className="group relative block overflow-hidden bg-[#665a54] -outline-offset-4">
                    <Photo src={l.photos[0].url} alt="" fill sizes="(min-width: 1024px) 160px, 40vw" className="object-cover transition-transform duration-500 group-hover:scale-[1.05]" />
                    <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-black/75 to-black/0" />
                    <span className="absolute inset-x-2.5 bottom-2.5 line-clamp-2 text-[13px] font-medium leading-[1.25] text-white">{tr(l.title, locale)}</span>
                  </Link>
                ))}
              </div>
            </li>
          );
        })}
      </ul>
      {cards.length > 4 && (
        <>
          <button type="button" onClick={() => slide(-1)} aria-label={tc("prev")} className={`${arrow} -left-4`}>
            <Icon name="chevronLeft" strokeWidth={2} />
          </button>
          <button type="button" onClick={() => slide(1)} aria-label={tc("next")} className={`${arrow} -right-4`}>
            <Icon name="chevronRight" strokeWidth={2} />
          </button>
        </>
      )}
    </section>
  );
}
