import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { NewsArticle } from "@/components/feed/news";
import { JsonLd } from "@/components/json-ld";
import { mayBeLocal, seedDb } from "@/lib/catalog";
import { newsOf, pick, publicNews } from "@/lib/feed";
import { alternates } from "@/lib/site";
import { articleLd, zoned } from "@/lib/structured-data";

type Props = { params: Promise<{ locale: string; id: string }> };

export function generateStaticParams() {
  return publicNews(seedDb).map((n) => ({ id: String(n.id) }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, id } = await params;
  const n = publicNews(seedDb).find((x) => String(x.id) === id);
  // news added in the admin panel lives in that browser only; search engines have nothing to index there
  if (!n) return { title: (await getTranslations({ locale, namespace: "Feed" }))("news"), robots: { index: false } };
  const title = pick(n.title, locale);
  const description = pick(n.body, locale).split("\n")[0].slice(0, 160);
  const images = n.photo ? [{ url: n.photo.url, alt: title }] : [];
  return { title, description, alternates: alternates(locale, `/news/${n.id}`), openGraph: { type: "article", title, description, images, publishedTime: zoned(n.createdAt) } };
}

export default async function Page({ params }: Props) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  if (!/^\d{1,15}$/.test(id)) notFound();
  const seeded = newsOf(seedDb);
  if (!seeded.some((x) => x.id === Number(id)) && !mayBeLocal(seeded, Number(id))) notFound();
  const n = publicNews(seedDb).find((x) => x.id === Number(id));
  return (
    <>
      {n && <JsonLd data={articleLd(n, locale)} />}
      <NewsArticle id={Number(id)} />
    </>
  );
}
