import type { MetadataRoute } from "next";
import { publicListings, seedDb } from "@/lib/catalog";
import { SITE_URL } from "@/lib/site";

function entry(path: string, priority: number, lastModified?: string): MetadataRoute.Sitemap {
  const languages = { az: `${SITE_URL}/az${path}`, en: `${SITE_URL}/en${path}`, "x-default": `${SITE_URL}/az${path}` };
  return (["az", "en"] as const).map((l) => ({
    url: `${SITE_URL}/${l}${path}`,
    lastModified: lastModified ? new Date(lastModified) : new Date(),
    changeFrequency: "daily" as const,
    priority: l === "az" ? priority : priority - 0.1,
    alternates: { languages },
  }));
}

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    ...entry("", 1),
    ...entry("/search", 0.8),
    ...seedDb.categories.flatMap((c) => entry(`/c/${c.slug}`, 0.8)),
    ...publicListings(seedDb).flatMap((l) => entry(`/listing/${l.id}`, 0.6, l.createdAt)),
  ];
}
