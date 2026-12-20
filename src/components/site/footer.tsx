"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { activeCategories } from "@/lib/catalog";
import { catName } from "@/lib/format";
import { useDb } from "@/lib/store";
import { Wordmark } from "../ui";

/** The home page closes on a dark slate band; market pages on the quiet off-white footer. */
export function Footer({ tone }: { tone: "discovery" | "market" }) {
  const t = useTranslations("Footer");
  const tn = useTranslations("Nav");
  const locale = useLocale();
  const cats = activeCategories(useDb()).slice(0, 10);
  const dark = tone === "discovery";
  const wrap = dark ? "max-w-[1200px] lg:px-8 2xl:max-w-[1440px]" : "max-w-[1440px] lg:px-10";
  const head = `mb-2 text-[14px] font-semibold ${dark ? "text-white" : "text-hof"}`;
  const link = `inline-flex min-h-11 min-w-11 items-center text-[14px] transition-colors ${dark ? "text-[#d6d1ce] hover:text-white" : "text-foggy hover:text-hof"}`;
  return (
    <footer className={dark ? "bg-slate-ink text-[#d6d1ce]" : "border-t border-hair bg-faint text-foggy"}>
      <div className={`mx-auto grid gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.3fr_1.6fr_1fr] ${wrap}`}>
        <div className="max-w-sm">
          <Wordmark zone={dark ? "discovery" : "market"} size={26} className={dark ? "text-white" : "text-hof"} />
          <p className="mt-4 text-[14px] leading-relaxed">{t("about")}</p>
        </div>
        <div>
          <h2 className={head}>{t("categories")}</h2>
          <ul className="grid grid-cols-2 gap-x-6">
            {cats.map((c) => (
              <li key={c.id}>
                <Link href={`/c/${c.slug}`} className={link}>
                  {catName(c, locale)}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className={head}>{t("sellers")}</h2>
          <ul>
            {[
              ["/cabinet/listings/new", tn("sell")],
              ["/cabinet", tn("cabinet")],
              ["/shop#how", t("how")],
              ["/videos", tn("videos")],
              ["/news", tn("news")],
            ].map(([href, label]) => (
              <li key={href}>
                <Link href={href} className={link}>
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className={`border-t ${dark ? "border-white/10" : "border-hair"}`}>
        <div className={`mx-auto flex flex-col gap-2 px-4 py-6 text-[13px] sm:px-6 md:flex-row md:justify-between md:gap-10 ${wrap}`}>
          <p className="shrink-0">© 2026 {t("rights")}</p>
          <p className="max-w-xl md:text-right">{t("credits")}</p>
        </div>
      </div>
    </footer>
  );
}
