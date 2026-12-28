"use client";

import { useLocale, useTranslations } from "next-intl";
import { Fragment, type ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { tr } from "@/lib/content";
import { cityName, daysAgo, fmtDate, money, shortDay } from "@/lib/format";
import { useDb, useReady } from "@/lib/store";
import type { Listing } from "@/lib/types";
import { Icon } from "../icons";
import { Photo } from "../ui";
import { HeartButton } from "./heart";

/** "Bu gün, 20:26" / "Dünən, 20:26" / "18 dek, 20:26". The server prints the date; the visitor's own clock decides about "today". */
function When({ iso }: { iso: string }) {
  const locale = useLocale();
  const t = useTranslations("Common");
  const ready = useReady();
  const ago = ready ? daysAgo(iso) : -1;
  const day = ago === 0 ? t("today") : ago === 1 ? t("yesterday") : fmtDate(iso, locale, shortDay);
  return (
    <time dateTime={iso}>
      {day}, {iso.slice(11, 16)}
    </time>
  );
}

/**
 * Flat, borderless gallery card: photo with 12px radius, heart top-right, price first, then title, city and date.
 * `home`: a landscape photo with rounder corners, a one-line title and the time, so more ads fit on the home page.
 */
export function ListingCard({ l, priority = false, home = false }: { l: Listing; priority?: boolean; home?: boolean }) {
  const locale = useLocale();
  const t = useTranslations("Listing");
  const seen = !!useDb().seen?.includes(l.id);
  return (
    <article className="group relative">
      <div className={`relative overflow-hidden bg-deco ${home ? "aspect-[4/3] rounded-[20px]" : "aspect-square rounded-card"}`}>
        <Photo src={l.photos[0]?.url} alt="" fill priority={priority} sizes="(min-width: 1280px) 22vw, (min-width: 768px) 30vw, 50vw" className={`object-cover transition-transform duration-500 group-hover:scale-[1.03] ${seen ? "opacity-60" : ""}`} />
        {l.vip && home && <span className="absolute bottom-2.5 left-2.5 rounded-md bg-violet px-2.5 py-1 text-[12px] font-semibold leading-none text-white">VIP</span>}
        <span className={`absolute flex flex-col items-start gap-1.5 ${home ? "left-2.5 top-2.5" : "left-2 top-2 sm:left-3 sm:top-3"}`}>
          {l.vip && !home && <span className="rounded-full bg-white px-2.5 py-1 text-[12px] font-semibold text-hof shadow-[0_2px_4px_rgba(0,0,0,0.18)]">VIP</span>}
          {seen && <span className="rounded-md bg-black/65 px-2 py-1 text-[12px] font-medium leading-none text-white">{t("seen")}</span>}
        </span>
        {l.status === "SOLD" && <span className="absolute inset-x-0 bottom-0 bg-hof/85 py-2 text-center text-[13px] font-semibold text-white">{t("sold")}</span>}
        <HeartButton listingId={l.id} />
      </div>
      <div className={`text-[14px] leading-[1.35] ${home ? "mt-2 px-0.5" : "mt-3"} ${seen ? "text-foggy" : ""}`}>
        <p className="flex items-center justify-between gap-2">
          <span className={`num truncate font-semibold ${home ? "text-[18px]" : "text-[16px]"}`}>{money(l.price, locale)}</span>
          {l.delivery && <Icon name="truck" size={18} className="shrink-0 text-foggy" role="img" aria-hidden={false} aria-label={t("delivery")} />}
        </p>
        <h3 className={`mt-0.5 ${home ? "truncate text-[15px]" : "line-clamp-2"}`}>
          <Link href={`/listing/${l.id}`} className="after:absolute after:inset-0 after:content-['']">
            {tr(l.title, locale)}
          </Link>
        </h3>
        <p className="mt-1 truncate text-[13px] text-foggy">
          {cityName(l.city, locale)}, {home ? <When iso={l.createdAt} /> : <time dateTime={l.createdAt}>{fmtDate(l.createdAt, locale, shortDay)}</time>}
        </p>
      </div>
    </article>
  );
}

/** `extras`: position → advertising or news placed after that many ads. */
export function CardGrid({ items, priority = 0, extras = {} }: { items: Listing[]; priority?: number; extras?: Record<number, ReactNode[]> }) {
  return (
    <ul className="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-6 sm:gap-y-10 md:grid-cols-3 xl:grid-cols-4">
      {items.map((l, i) => (
        <Fragment key={l.id}>
          <li className="min-w-0">
            <ListingCard l={l} priority={i < priority} />
          </li>
          {extras[i + 1]?.map((x, j) => (
            <li key={j} className="min-w-0">
              {x}
            </li>
          ))}
        </Fragment>
      ))}
    </ul>
  );
}
