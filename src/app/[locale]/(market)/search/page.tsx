import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { ResultsView } from "@/components/market/results";
import { search, subOf } from "@/lib/catalog";
import { catName, cityName } from "@/lib/format";
import { canonicalSearchPath, readParams, resultsTitle } from "@/lib/search-params";
import { alternates, SITE_NAME } from "@/lib/site";
import { getViewerDb } from "@/server/view";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale } = await params;
  const query = new URLSearchParams(Object.entries(await searchParams).flatMap(([k, v]) => (v === undefined ? [] : [[k, Array.isArray(v) ? v[0] : v]])));
  const p = readParams(query);
  const t = await getTranslations({ locale, namespace: "Search" });
  const db = await getViewerDb();
  const category = db.categories.find((c) => c.slug === p.category);
  const title = resultsTitle(p, category && catName(subOf(category, p.sub) ?? category, locale), locale, t);
  const description = p.city ? t("cityDescription", { city: cityName(p.city, locale) }) : (await getTranslations({ locale, namespace: "Meta" }))("description");
  const path = search(db, p).total > 0 ? canonicalSearchPath(p) : "/search";
  return { title, description, alternates: alternates(locale, path), openGraph: { title: `${title} · ${SITE_NAME}`, description } };
}

export default async function SearchPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <Suspense>
      <ResultsView />
    </Suspense>
  );
}
