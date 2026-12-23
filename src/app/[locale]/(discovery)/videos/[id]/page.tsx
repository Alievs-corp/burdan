import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { JsonLd } from "@/components/json-ld";
import { Watch } from "@/components/video/watch";
import { pick } from "@/lib/feed";
import { alternates } from "@/lib/site";
import { videoLd } from "@/lib/structured-data";
import { publicVideos, videosOf } from "@/lib/videos";
import { getViewerDb } from "@/server/view";

type Props = { params: Promise<{ locale: string; id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, id } = await params;
  const v = publicVideos(await getViewerDb()).find((x) => String(x.id) === id);
  if (!v) return { title: (await getTranslations({ locale, namespace: "Video" }))("title"), robots: { index: false } };
  const title = pick(v.title, locale);
  const description = pick(v.text, locale);
  return { title, description, alternates: alternates(locale, `/videos/${v.id}`), openGraph: { title, description, images: v.poster ? [{ url: v.poster, alt: title }] : [] } };
}

export default async function Page({ params }: Props) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const db = await getViewerDb();
  const v = publicVideos(db).find((x) => String(x.id) === id);
  // the admin and the owner can open what others cannot see
  if (!v && !videosOf(db).some((x) => String(x.id) === id)) notFound();
  return (
    <>
      {v && <JsonLd data={videoLd(v, locale)} />}
      <Watch key={id} id={Number(id)} />
    </>
  );
}
