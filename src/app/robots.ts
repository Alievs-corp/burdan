import type { MetadataRoute } from "next";
import { locales } from "@/i18n/routing";
import { SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    // AI crawlers are welcome (GEO); private areas stay out of the index
    rules: [{ userAgent: "*", allow: "/", disallow: locales.flatMap((l) => ["cabinet", "admin", "messages"].map((area) => `/${l}/${area}`)) }],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
