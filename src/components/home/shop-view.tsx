"use client";

import { useLocale, useTranslations } from "next-intl";
import { Fragment } from "react";
import { Link } from "@/i18n/navigation";
import { activeCategories, publicListings } from "@/lib/catalog";
import { activePromos } from "@/lib/feed";
import { catName, cityName } from "@/lib/format";
import { useDb } from "@/lib/store";
import type { Category, Listing } from "@/lib/types";
import { PromoBanner } from "../feed/promo";
import { Icon } from "../icons";
import { ListingCard } from "../market/listing-card";
import { Photo } from "../ui";
import { Hero } from "./hero";
import { CategoryQuads, SectionHead, TileRow } from "./parts";

const HOME_CITIES = ["Bakı", "Gəncə", "Sumqayıt"];

/** "Category band": a large image (≈60%) with the category name in white display type + one or two rows of ads. */
function CategoryBand({ category, items, flip }: { category: Category; items: Listing[]; flip: boolean }) {
  const t = useTranslations("Home");
  const locale = useLocale();
  const [hero, ...more] = items;
  const rest = more.slice(0, more.length < 4 ? 2 : 4); // full rows only
  const id = `band-${category.slug}`;
  return (
    <section aria-labelledby={id}>
      <SectionHead id={id} title={catName(category, locale)} href={`/c/${category.slug}`} />
      <div className={`grid gap-3 ${flip ? "md:grid-cols-[1fr_1.5fr] md:[&>*:first-child]:order-2" : "md:grid-cols-[1.5fr_1fr]"}`}>
        <Link href={`/c/${category.slug}`} className="group relative block min-h-[280px] overflow-hidden rounded-pillow bg-[#665a54] md:min-h-0">
          <Photo src={hero.photos[0]?.url} alt="" fill sizes="(min-width: 768px) 60vw, 100vw" className="object-cover transition-transform duration-700 group-hover:scale-[1.03]" />
          <span aria-hidden="true" className="absolute inset-x-0 top-0 h-[58%] bg-gradient-to-b from-black/80 via-black/45 to-black/0" />
          <span className="absolute left-4 top-4 max-w-[80%] rounded-[18px] bg-black/55 px-4 py-3 text-white backdrop-blur-md">
            <span className="block text-[26px] font-semibold leading-[1.05] tracking-[-0.045em] sm:text-[32px]">{catName(category, locale)}</span>
            <span className="num mt-2 block text-[14px] opacity-90">{t("count", { count: items.length })}</span>
          </span>
        </Link>
        <div className="grid grid-cols-2 gap-x-3 gap-y-6">
          {rest.map((l) => (
            <ListingCard key={l.id} l={l} home />
          ))}
        </div>
      </div>
    </section>
  );
}

/** The shop tab: search, categories and ads. */
export function ShopView() {
  const t = useTranslations("Home");
  const locale = useLocale();
  const db = useDb();
  const listings = publicListings(db);
  const categories = activeCategories(db);
  const promos = activePromos(db, "SHOP");
  const vip = listings.filter((l) => l.vip);
  const featured = [...vip, ...listings.filter((l) => !l.vip)].filter((l) => l.photos.length);
  const bands = categories
    .map((category) => ({ category, items: listings.filter((l) => l.categoryId === category.id) }))
    .filter((b) => b.items.length >= 3)
    .slice(0, 4);

  return (
    <>
      <Hero featured={featured} categories={categories} />
      <div className="mx-auto max-w-[1200px] space-y-16 px-4 py-12 sm:px-6 lg:space-y-20 lg:px-8 2xl:max-w-[1440px]">
        <CategoryQuads categories={categories} listings={listings} />
        <TileRow id="vip" title={t("vip")} href="/search?vip=1" items={vip.slice(0, 4)} />
        {promos[0] && <PromoBanner p={promos[0]} />}
        <TileRow id="fresh" title={t("fresh")} href="/search?sort=newest" items={listings.filter((l) => !l.vip)} />
        {bands.map((b, i) => (
          <Fragment key={b.category.id}>
            <CategoryBand {...b} flip={i % 2 === 1} />
            {promos[i + 1] && <PromoBanner p={promos[i + 1]} />}
          </Fragment>
        ))}
        {promos.slice(bands.length + 1).map((p) => (
          <PromoBanner key={p.id} p={p} />
        ))}

        <section aria-labelledby="cities">
          <h2 id="cities" className="mb-6 text-[20px] font-semibold tracking-tight-20">
            {t("cityTitle")}
          </h2>
          <ul className="grid gap-3 sm:grid-cols-3">
            {HOME_CITIES.map((city) => (
              <li key={city}>
                <Link href={`/search?city=${encodeURIComponent(city)}`} className="group flex min-h-[132px] flex-col justify-between rounded-pillow bg-slate-ink p-6 text-white transition-transform hover:-translate-y-0.5">
                  <span className="flex items-center justify-between text-[14px] text-[#d6d1ce]">
                    <span className="num">{t("count", { count: listings.filter((l) => l.city === city).length })}</span>
                    <Icon name="arrowRight" size={18} className="transition-transform group-hover:translate-x-1" />
                  </span>
                  <span className="text-[32px] font-semibold leading-none tracking-[-0.045em] sm:text-[26px] lg:text-[32px]">{cityName(city, locale)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section id="how" aria-labelledby="how-title" className="scroll-mt-8">
          <h2 id="how-title" className="mb-6 text-[20px] font-semibold tracking-tight-20">
            {t("howTitle")}
          </h2>
          <ol className="grid gap-3 md:grid-cols-3">
            {([1, 2, 3] as const).map((n) => (
              <li key={n} className="rounded-pillow bg-white p-6 shadow-[var(--shadow-float)]">
                <span className="num text-[12px] font-medium text-stone">0{n}</span>
                <h3 className="mt-6 text-[20px] font-semibold tracking-tight-20">{t(`how${n}t`)}</h3>
                <p className="mt-2 text-[15px] leading-[1.45] text-stone">{t(`how${n}`)}</p>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </>
  );
}
