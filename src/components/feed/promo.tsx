"use client";

import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { pick } from "@/lib/feed";
import type { Promo } from "@/lib/types";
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

/** Wide advertising band between the rows of the home page. */
export function PromoBanner({ p }: { p: Promo }) {
  const locale = useLocale();
  const t = useTranslations("Feed");
  return (
    <aside aria-label={t("promo")}>
      <PromoLink p={p} className={`group grid overflow-hidden rounded-pillow bg-violet text-white ${p.photo ? "sm:grid-cols-[1fr_1.1fr]" : ""}`}>
        <span className="flex min-w-0 flex-col items-start p-6 sm:p-8">
          <PromoBadge />
          <span className="mt-6 block max-w-full break-words text-[26px] font-semibold leading-[1.1] tracking-[-0.045em] sm:text-[32px]">{pick(p.title, locale)}</span>
          {p.text.az && <span className="mt-2 block max-w-xl break-words text-[15px] leading-[1.45]">{pick(p.text, locale)}</span>}
          <span className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-5 text-[14px] font-medium text-ink">
            {t("more")} <Icon name="arrowRight" size={16} strokeWidth={2} className="transition-transform group-hover:translate-x-1" />
          </span>
        </span>
        {p.photo && (
          <span className="relative block aspect-[16/9] sm:aspect-auto sm:min-h-[260px]">
            <Photo src={p.photo} alt="" fill sizes="(min-width: 640px) 50vw, 100vw" className="object-cover" />
          </span>
        )}
      </PromoLink>
    </aside>
  );
}

/** Same footprint as a listing card, for the search results; the "Reklam" label keeps it apart from real listings. */
export function PromoTile({ p }: { p: Promo }) {
  const locale = useLocale();
  return (
    <PromoLink p={p} className="group block">
      <span className="relative block aspect-square overflow-hidden rounded-card bg-violet text-white">
        {p.photo ? (
          <Photo src={p.photo} alt="" fill sizes="(min-width: 1280px) 22vw, (min-width: 768px) 30vw, 50vw" className="object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
        ) : (
          <Icon name="arrowRight" size={40} strokeWidth={1.4} className="absolute bottom-4 right-4 transition-transform group-hover:translate-x-1" />
        )}
        <PromoBadge className="absolute left-2 top-2 sm:left-3 sm:top-3" />
      </span>
      <span className="mt-3 line-clamp-2 text-[16px] font-semibold leading-[1.35]">{pick(p.title, locale)}</span>
      {p.text.az && <span className="mt-0.5 line-clamp-2 text-[14px] leading-[1.35] text-foggy">{pick(p.text, locale)}</span>}
    </PromoLink>
  );
}
