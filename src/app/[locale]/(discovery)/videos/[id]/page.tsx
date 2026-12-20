import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Watch } from "@/components/video/watch";
import { seedDb } from "@/lib/catalog";
import { pick } from "@/lib/feed";
import { alternates } from "@/lib/site";
import { publicVideos } from "@/lib/videos";

type Props = { params: Promise<{ locale: string; id: string }> };

export function generateStaticParams() {
  return publicVideos(seedDb).map((v) => ({ id: String(v.id) }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, id } = await params;
  const v = publicVideos(seedDb).find((x) => String(x.id) === id);
  // videos shared by visitors live in their browser only; search engines have nothing to index there
  if (!v) return { title: (await getTranslations({ locale, namespace: "Video" }))("title"), robots: { index: false } };
  const title = pick(v.title, locale);
  const description = pick(v.text, locale);
  return { title, description, alternates: alternates(locale, `/videos/${v.id}`), openGraph: { title, description, images: v.poster ? [{ url: v.poster, alt: title }] : [] } };
}

export default async function Page({ params }: Props) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  if (!/^\d{1,15}$/.test(id)) notFound();
  return <Watch key={id} id={Number(id)} />;
}
