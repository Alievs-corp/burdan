import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { NewsArticle } from "@/components/feed/news";
import { JsonLd } from "@/components/json-ld";
import { newsOf, pick, publicNews } from "@/lib/feed";
import { alternates } from "@/lib/site";
import { articleLd, zoned } from "@/lib/structured-data";
import { getViewerDb } from "@/server/view";

type Props = { params: Promise<{ locale: string; id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, id } = await params;
  const n = publicNews(await getViewerDb()).find((x) => String(x.id) === id);
  if (!n) return { title: (await getTranslations({ locale, namespace: "Feed" }))("news"), robots: { index: false } };
  const title = pick(n.title, locale);
  const description = pick(n.body, locale).split("\n")[0].slice(0, 160);
  const images = n.photo ? [{ url: n.photo.url, alt: title }] : [];
  return { title, description, alternates: alternates(locale, `/news/${n.id}`), openGraph: { type: "article", title, description, images, publishedTime: zoned(n.createdAt) } };
}

export default async function Page({ params }: Props) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const db = await getViewerDb();
  const n = publicNews(db).find((x) => String(x.id) === id);
  // the admin and the owner can open what others cannot see
  if (!n && !newsOf(db).some((x) => String(x.id) === id)) notFound();
  return (
    <>
      {n && <JsonLd data={articleLd(n, locale)} />}
      <NewsArticle id={Number(id)} />
    </>
  );
}
