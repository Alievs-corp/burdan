import { activeCategories } from "@/lib/catalog";
import { SITE_URL } from "@/lib/site";
import { getPublicDb } from "@/server/view";

export const dynamic = "force-dynamic";

/** Plain-language site summary for LLM crawlers (llmstxt.org). */
export async function GET() {
  const cats = activeCategories(await getPublicDb()).map((c) => `- [${c.nameEn} / ${c.nameAz}](${SITE_URL}/en/c/${c.slug})`).join("\n");
  const body = `# Burdan.az

> Burdan.az is a classifieds site for Azerbaijan. People post free ads to sell cars, property, phones, electronics, furniture, clothes, pets and more; buyers call or message the seller directly. Prices are in Azerbaijani manat (AZN).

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
