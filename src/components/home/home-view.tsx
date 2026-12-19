"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { activeCategories, publicListings } from "@/lib/catalog";
import { catName, cityName, money } from "@/lib/format";
import { useDb } from "@/lib/store";
import type { Category, Listing } from "@/lib/types";
import { Icon } from "../icons";
import { Photo } from "../ui";
import { Hero } from "./hero";

const HOME_CITIES = ["Bakı", "Gəncə", "Sumqayıt"];

function SectionHead({ id, title, href }: { id: string; title: string; href: string }) {
  const t = useTranslations("Home");
  return (
    <div className="mb-6 flex items-end justify-between gap-4">
      <h2 id={id} className="text-[20px] font-semibold tracking-tight-20">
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

function Tile({ l, sizes, shape = "square" }: { l: Listing; sizes: string; shape?: "square" | "wide" | "fill" }) {
  const locale = useLocale();
  const box = shape === "wide" ? "col-span-2 aspect-[2/1]" : shape === "fill" ? "col-span-2 aspect-square md:aspect-auto md:h-full" : "aspect-square";
  return (
    <Link href={`/listing/${l.id}`} className={`group relative block overflow-hidden rounded-pillow bg-[#665a54] ${box}`}>
      <Photo src={l.photos[0]?.url} alt="" fill sizes={sizes} className="object-cover transition-transform duration-700 group-hover:scale-[1.04]" />
      {l.vip && <span className="absolute left-3 top-3 rounded-full bg-violet px-2.5 py-1 text-[11px] font-semibold text-white">VIP</span>}
      <span className="absolute inset-x-2 bottom-2 flex flex-col rounded-[18px] bg-white/90 px-3 py-2 backdrop-blur-sm sm:inset-x-3 sm:bottom-3">
        <span className="num text-[15px] font-semibold tracking-[-0.014em]">{money(l.price, locale)}</span>
        <span className="truncate text-[13px]">{l.title}</span>
        <span className="truncate text-[12px] text-[#4b4846]">{cityName(l.city, locale)}</span>
      </span>
    </Link>
  );
}

/** "Category band": a large image (≈60%) with the category name in white display type + a 2×2 tile grid. */
function CategoryBand({ category, items, flip }: { category: Category; items: Listing[]; flip: boolean }) {
  const t = useTranslations("Home");
  const locale = useLocale();
  const [hero, ...more] = items;
  const rest = more.slice(0, 4);
  const shapeOf = (i: number) => (rest.length === 1 ? "fill" : rest.length === 2 || (rest.length === 3 && i === 0) ? "wide" : "square");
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
        <div className="grid grid-cols-2 gap-3">
          {rest.map((l, i) => (
            <Tile key={l.id} l={l} shape={shapeOf(i)} sizes={shapeOf(i) === "square" ? "(min-width: 768px) 20vw, 50vw" : "(min-width: 768px) 40vw, 100vw"} />
          ))}
        </div>
      </div>
    </section>
  );
}

function TileRow({ id, title, href, items }: { id: string; title: string; href: string; items: Listing[] }) {
  if (!items.length) return null;
  return (
    <section aria-labelledby={id}>
      <SectionHead id={id} title={title} href={href} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {items.slice(0, 8).map((l) => (
          <Tile key={l.id} l={l} sizes="(min-width: 768px) 25vw, 50vw" />
        ))}
      </div>
    </section>
  );
}

export function HomeView() {
  const t = useTranslations("Home");
  const locale = useLocale();
  const db = useDb();
  const listings = publicListings(db);
  const categories = activeCategories(db);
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
        <TileRow id="vip" title={t("vip")} href="/search?vip=1" items={vip.slice(0, 4)} />
        <TileRow id="fresh" title={t("fresh")} href="/search?sort=newest" items={listings.filter((l) => !l.vip)} />
        {bands.map((b, i) => (
          <CategoryBand key={b.category.id} {...b} flip={i % 2 === 1} />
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

        <section aria-labelledby="sell-cta" className="grid items-center gap-6 rounded-pillow bg-white p-6 shadow-[var(--shadow-float)] md:grid-cols-[1fr_auto] md:p-10">
          <div>
            <h2 id="sell-cta" className="text-[28px] font-semibold leading-[1.1] tracking-[-0.045em] sm:text-[34px]">
              {t("sellTitle")}
            </h2>
            <p className="mt-3 max-w-xl text-[16px] leading-[1.45] text-stone">{t("sellText")}</p>
          </div>
          <Link href="/cabinet/listings/new" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-violet px-7 text-[16px] font-medium text-white shadow-[var(--shadow-violet)]">
            {t("sellCta")} <Icon name="arrowRight" size={18} />
          </Link>
        </section>
      </div>
    </>
  );
}
