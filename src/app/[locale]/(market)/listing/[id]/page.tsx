import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { JsonLd } from "@/components/json-ld";
import { ListingView } from "@/components/market/listing-view";
import { categoryOf, mayBeLocal, seedDb, userOf } from "@/lib/catalog";
import { tr } from "@/lib/content";
import { catName, cityName, money } from "@/lib/format";
import { alternates, SITE_URL } from "@/lib/site";

type Props = { params: Promise<{ locale: string; id: string }> };
const find = (id: string) => seedDb.listings.find((l) => l.id === Number(id) && l.status === "ACTIVE");

export function generateStaticParams() {
  return seedDb.listings.map((l) => ({ id: String(l.id) }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, id } = await params;
  const l = find(id);
  // ads placed by visitors live in their own browser; search engines have nothing to index there
  if (!l) return { title: locale === "en" ? "Ad" : locale === "ru" ? "Объявление" : "Elan", robots: { index: false } };
  const title = tr(l.title, locale);
  const description = `${money(l.price, locale)} · ${cityName(l.city, locale)} · ${catName(categoryOf(seedDb, l)!, locale)}. ${tr(l.description, locale).slice(0, 120)}…`;
  const images = l.photos.slice(0, 1).map((p) => ({ url: p.url, alt: title }));
  return {
    title: `${title} — ${money(l.price, locale)}`,
    description,
    alternates: alternates(locale, `/listing/${l.id}`),
    openGraph: { type: "website", title, description, images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

export default async function ListingPage({ params }: Props) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  if (!/^\d{1,15}$/.test(id)) notFound();
  if (!seedDb.listings.some((x) => x.id === Number(id)) && !mayBeLocal(seedDb.listings, Number(id))) notFound();
  const l = find(id);
  const jsonLd = l && {
    "@context": "https://schema.org",
    "@type": "Product",
    name: tr(l.title, locale),
    description: tr(l.description, locale),
    image: l.photos.map((p) => SITE_URL + p.url),
    category: catName(categoryOf(seedDb, l)!, locale),
    offers: {
      "@type": "Offer",
      url: `${SITE_URL}/${locale}/listing/${l.id}`,
      priceCurrency: "AZN",
      price: l.price,
      availability: "https://schema.org/InStock",
      ...(l.condition ? { itemCondition: l.condition === "NEW" ? "https://schema.org/NewCondition" : "https://schema.org/UsedCondition" } : {}),
      seller: { "@type": "Person", name: userOf(seedDb, l.sellerId)?.name },
    },
  };
  return (
    <>
      {jsonLd && <JsonLd data={jsonLd} />}
      <ListingView key={id} id={Number(id)} />
    </>
  );
}
