import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { JsonLd } from "@/components/json-ld";
import { ListingView } from "@/components/market/listing-view";
import { categoryOf, userOf } from "@/lib/catalog";
import { tr } from "@/lib/content";
import { catName, cityName, money } from "@/lib/format";
import { alternates, SITE_URL } from "@/lib/site";
import { getListingDetail, getViewerDb } from "@/server/view";

type Props = { params: Promise<{ locale: string; id: string }> };
/**
 * Guests and search engines see active and sold ads; the owner and the admin also see hidden ones. Null when anything
 * the page needs is missing, also for an ad that is only known from a conversation.
 */
async function load(id: string) {
  if (!/^\d{1,9}$/.test(id)) return null;
  const db = await getViewerDb();
  const l = db.listings.find((x) => x.id === Number(id));
  const category = l && categoryOf(db, l);
  const seller = l && userOf(db, l.sellerId);
  if (!l || !category || !seller) return null;
  const staff = db.session !== null && (db.session === l.sellerId || userOf(db, db.session)?.role === "ADMIN");
  if (!staff && (l.status === "HIDDEN" || l.status === "PENDING" || l.deleted || !seller.enabled)) return null;
  const detail = await getListingDetail(l.id);
  return { l, category, seller, detail, description: detail?.description ?? l.description, photos: detail?.photos ?? l.photos };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, id } = await params;
  const page = await load(id);
  if (!page || page.l.status !== "ACTIVE") return { title: locale === "en" ? "Ad" : locale === "ru" ? "Объявление" : "Elan", robots: { index: false } };
  const { l, category } = page;
  const title = tr(l.title, locale);
  const description = `${money(l.price, locale)} · ${cityName(l.city, locale)} · ${catName(category, locale)}. ${tr(page.description, locale).slice(0, 120)}…`;
  const images = page.photos.slice(0, 1).map((p) => ({ url: p.url, alt: title }));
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
  const page = await load(id);
  if (!page) notFound();
  const { l, category, seller, detail, description, photos } = page;
  const jsonLd = l.status !== "HIDDEN" && l.status !== "PENDING" && {
    "@context": "https://schema.org",
    "@type": "Product",
    name: tr(l.title, locale),
    description: tr(description, locale),
    image: photos.map((p) => SITE_URL + p.url),
    category: catName(category, locale),
    offers: {
      "@type": "Offer",
      url: `${SITE_URL}/${locale}/listing/${l.id}`,
      priceCurrency: "AZN",
      price: l.price,
      availability: `https://schema.org/${l.status === "SOLD" ? "SoldOut" : "InStock"}`,
      ...(l.condition ? { itemCondition: l.condition === "NEW" ? "https://schema.org/NewCondition" : "https://schema.org/UsedCondition" } : {}),
      seller: { "@type": "Person", name: seller.name },
    },
  };
  return (
    <>
      {jsonLd && <JsonLd data={jsonLd} />}
      <ListingView key={id} id={l.id} detail={detail} />
    </>
  );
}
