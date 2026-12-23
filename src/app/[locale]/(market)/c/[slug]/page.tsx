import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { ResultsView } from "@/components/market/results";
import { catName } from "@/lib/format";
import { alternates, SITE_NAME } from "@/lib/site";
import { getViewerDb } from "@/server/view";

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }): Promise<Metadata> {
  const { locale, slug } = await params;
  const c = (await getViewerDb()).categories.find((x) => x.slug === slug);
  if (!c) return { robots: { index: false } };
  const name = catName(c, locale);
  const description =
    locale === "ru"
      ? `${name} — объявления о продаже в Баку, Гяндже, Сумгаите и по всему Азербайджану. Новое и б/у, напрямую от продавца.`
      : locale === "en" ? `${name} for sale in Baku, Ganja, Sumgait and all of Azerbaijan. New and used, directly from the seller.` : `${name} — Bakı, Gəncə, Sumqayıt və bütün Azərbaycan üzrə satış elanları. Yeni və işlənmiş, birbaşa satıcıdan.`;
  return { title: name, description, alternates: alternates(locale, `/c/${slug}`), openGraph: { title: `${name} · ${SITE_NAME}`, description } };
}

export default async function CategoryPage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  if (!(await getViewerDb()).categories.some((c) => c.slug === slug && c.active)) notFound();
  return (
    <Suspense>
      <ResultsView fixedCategory={slug} />
    </Suspense>
  );
}
