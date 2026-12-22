import { seedDb } from "@/lib/catalog";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-static";

/** Plain-language site summary for LLM crawlers (llmstxt.org). */
export function GET() {
  const cats = seedDb.categories.map((c) => `- [${c.nameEn} / ${c.nameAz}](${SITE_URL}/en/c/${c.slug})`).join("\n");
  const body = `# Burdan.az

> Burdan.az is a classifieds site for Azerbaijan. People post free ads to sell cars, property, phones, electronics, furniture, clothes, pets and more; buyers call or message the seller directly. Prices are in Azerbaijani manat (AZN). This is a demo version with sample ads.

## Categories
${cats}

## Pages
- [Home (Azerbaijani)](${SITE_URL}/az)
- [Home (Russian)](${SITE_URL}/ru)
- [Home (English)](${SITE_URL}/en)
- [All ads](${SITE_URL}/en/search)
- [Sitemap](${SITE_URL}/sitemap.xml)
`;
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
