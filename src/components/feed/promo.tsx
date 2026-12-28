"use client";

import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { activePromos, pick } from "@/lib/feed";
import { useDb } from "@/lib/store";
import type { Promo, PromoPlace } from "@/lib/types";
import { Icon } from "../icons";
import { Photo } from "../ui";

function PromoLink({ p, className, children }: { p: Promo; className: string; children: ReactNode }) {
  return p.link.startsWith("/") ? (
    <Link href={p.link} className={className}>
      {children}
    </Link>
  ) : (
    <a href={p.link} target="_blank" rel="sponsored noopener noreferrer" className={className}>
      {children}
    </a>
  );
}

function PromoBadge({ className = "" }: { className?: string }) {
  const t = useTranslations("Feed");
  return <span className={`w-fit rounded-md bg-black/65 px-2 py-1 text-[12px] font-medium leading-none text-white ${className}`}>{t("promo")}</span>;
}

/** Wide advertising band; without a photo it is a low strip with the button on the right. */
export function PromoBanner({ p }: { p: Promo }) {
  const locale = useLocale();
  const t = useTranslations("Feed");
  const more = (
    <span className={`mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-5 text-[14px] font-medium text-ink ${p.photo ? "" : "sm:mt-0"}`}>
      {t("more")} <Icon name="arrowRight" size={16} strokeWidth={2} className="transition-transform group-hover:translate-x-1" />
    </span>
  );
  return (
    <aside aria-label={t("promo")}>
      <PromoLink p={p} className={`group grid overflow-hidden rounded-pillow bg-violet text-white ${p.photo ? "sm:grid-cols-[1fr_1.1fr]" : "sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"}`}>
        <span className={`flex min-w-0 flex-col items-start p-6 sm:p-8 ${p.photo ? "" : "max-sm:pb-0"}`}>
          <PromoBadge />
          <span className="mt-4 block max-w-full break-words text-[26px] font-semibold leading-[1.1] tracking-[-0.045em] sm:text-[32px]">{pick(p.title, locale)}</span>
          {p.text.az && <span className="mt-2 block max-w-xl break-words text-[15px] leading-[1.45]">{pick(p.text, locale)}</span>}
          {p.photo && more}
        </span>
        {!p.photo && <span className="px-6 pb-6 sm:p-8">{more}</span>}
        {p.photo && (
          <span className="relative block aspect-[16/9] sm:aspect-auto sm:min-h-[260px]">
            <Photo src={p.photo} alt="" fill sizes="(min-width: 640px) 50vw, 100vw" className="object-cover" />
          </span>
        )}
      </PromoLink>
    </aside>
  );
}

/** Everything the admin has put in this place, one below the other. */
export function PromoSlot({ place, className = "" }: { place: PromoPlace; className?: string }) {
  const promos = activePromos(useDb(), place);
  if (!promos.length) return null;
  return (
    <div className={`space-y-3 ${className}`}>
      {promos.map((p) => (
        <PromoBanner key={p.id} p={p} />
      ))}
    </div>
  );
}

/** Same footprint as a listing card (`home`: the home page card); the "Reklam" label keeps it apart from real listings. Without a photo the title fills the picture. */
export function PromoTile({ p, home = false }: { p: Promo; home?: boolean }) {
  const locale = useLocale();
  return (
    <PromoLink p={p} className="group block">
      <span className={`relative block overflow-hidden bg-violet text-white ${home ? "aspect-[4/3] rounded-[20px]" : "aspect-square rounded-card"}`}>
        {p.photo ? (
          <Photo src={p.photo} alt="" fill sizes="(min-width: 1280px) 22vw, (min-width: 768px) 30vw, 50vw" className="object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
        ) : (
          <>
            <span className="absolute inset-x-3 top-10 line-clamp-3 break-words text-[18px] font-semibold leading-[1.15] tracking-[-0.03em] sm:inset-x-4 sm:top-12 sm:text-[22px]">{pick(p.title, locale)}</span>
            <Icon name="arrowRight" size={24} strokeWidth={1.8} className="absolute bottom-3 right-3 transition-transform group-hover:translate-x-1 sm:bottom-4 sm:right-4" />
          </>
        )}
        <PromoBadge className="absolute left-2 top-2 sm:left-3 sm:top-3" />
      </span>
      {p.photo && <span className={`line-clamp-2 text-[16px] font-semibold leading-[1.35] ${home ? "mt-2 px-0.5" : "mt-3"}`}>{pick(p.title, locale)}</span>}
      {p.text.az && <span className={`${p.photo ? "mt-0.5" : "mt-2"} ${home ? "px-0.5" : ""} line-clamp-2 text-[14px] leading-[1.35] text-foggy`}>{pick(p.text, locale)}</span>}
    </PromoLink>
  );
}
