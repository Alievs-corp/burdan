import type { MetadataRoute } from "next";
import { locales } from "@/i18n/routing";
import { activeCategories, publicListings } from "@/lib/catalog";
import { publicNews } from "@/lib/feed";
import { CITIES, toQuery } from "@/lib/format";
import { SITE_URL } from "@/lib/site";
import { zoned } from "@/lib/structured-data";
import { publicVideos } from "@/lib/videos";
import { getPublicDb } from "@/server/view";

export const dynamic = "force-dynamic";

function entry(path: string, priority: number, lastModified?: string): MetadataRoute.Sitemap {
  const languages = { ...Object.fromEntries(locales.map((l) => [l, `${SITE_URL}/${l}${path}`])), "x-default": `${SITE_URL}/az${path}` };
  return locales.map((l) => ({
    url: `${SITE_URL}/${l}${path}`,
    lastModified: lastModified ? new Date(zoned(lastModified)) : new Date(),
    changeFrequency: "daily" as const,
    priority: l === "az" ? priority : priority - 0.1,
    alternates: { languages },
  }));
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const db = await getPublicDb();
  const listings = publicListings(db);
  const cities = CITIES.filter((city) => listings.some((l) => l.city === city));
  return [
    ...entry("", 1),
    ...entry("/shop", 0.9),
    ...entry("/search", 0.8),
    ...cities.flatMap((city) => entry(`/search${toQuery({ city })}`, 0.7)),
    ...entry("/videos", 0.7),
    ...publicVideos(db).flatMap((v) => entry(`/videos/${v.id}`, 0.6, v.createdAt)),
    ...entry("/news", 0.7),
    ...entry("/privacy", 0.3),
    ...publicNews(db).flatMap((n) => entry(`/news/${n.id}`, 0.6, n.createdAt)),
    ...activeCategories(db).flatMap((c) => entry(`/c/${c.slug}`, 0.8)),
    ...listings.flatMap((l) => entry(`/listing/${l.id}`, 0.6, l.createdAt)),
  ];
}
