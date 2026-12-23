import { createTranslator } from "next-intl";
import { describe, expect, it, vi } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { locales } from "@/i18n/routing";
import az from "../../messages/az.json";
import { seedDb } from "./seed-db";
import { publicNews } from "./feed";
import { canonicalSearchPath, readParams, resultsTitle } from "./search-params";
import { SITE_URL } from "./site";
import { articleLd, videoLd } from "./structured-data";
import { publicVideos } from "./videos";

vi.mock("@/server/view", () => ({ getPublicDb: async () => seedDb }));

const t = createTranslator({ locale: "az", messages: az, namespace: "Search" });
const title = (query: string, category?: string) => resultsTitle(readParams(new URLSearchParams(query)), category, "az", t);
const canonical = (query: string) => canonicalSearchPath(readParams(new URLSearchParams(query)));

describe("search page titles", () => {
  it("names the city, the category and the filter", () => {
    expect(title("")).toBe("Bütün elanlar");
    expect(title("city=Bakı")).toBe("Bakı elanları");
    expect(title("vip=1")).toBe("VIP elanlar");
    expect(title("vip=1&city=Bakı")).toBe("VIP elanlar · Bakı");
    expect(title("category=neqliyyat&city=Bakı", "Nəqliyyat")).toBe("Nəqliyyat · Bakı");
    expect(title("q=iphone")).toBe("“iphone” üzrə nəticələr");
  });
  it("gives only city and VIP pages their own address", () => {
    expect(canonical("")).toBe("/search");
    expect(canonical("vip=1")).toBe("/search?vip=1");
    expect(canonical("city=Bakı")).toBe("/search?city=Bak%C4%B1");
    for (const q of ["q=iphone", "sort=newest", "city=Bakı&sort=popular", "city=Paris"]) expect(canonical(q), q).toBe("/search");
  });
});

describe("structured data", () => {
  it("describes every news item and video with absolute addresses and a dated time zone", () => {
    for (const n of publicNews(seedDb)) {
      const ld = articleLd(n, "ru");
      expect(ld).toMatchObject({ "@type": "Article", headline: n.title.ru, inLanguage: "ru", url: `${SITE_URL}/ru/news/${n.id}` });
      expect(ld.datePublished).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\+04:00$/);
    }
    for (const v of publicVideos(seedDb)) {
      const ld = videoLd(v, "en");
      expect(ld).toMatchObject({ "@type": "VideoObject", name: v.title.en, contentUrl: SITE_URL + v.src, thumbnailUrl: [SITE_URL + v.poster] });
      expect(ld.uploadDate).toMatch(/\+04:00$/);
    }
  });
});

describe("crawling", () => {
  it("closes the private areas in every language", () => {
    const [rule] = [robots().rules].flat();
    for (const l of locales) for (const area of ["cabinet", "admin", "messages"]) expect(rule.disallow).toContain(`/${l}/${area}`);
  });
  it("lists the cities that have ads", async () => {
    const urls = (await sitemap()).map((x) => x.url);
    expect(urls).toContain(`${SITE_URL}/az/search?city=Bak%C4%B1`);
    expect(new Set(urls).size).toBe(urls.length);
  });
});
