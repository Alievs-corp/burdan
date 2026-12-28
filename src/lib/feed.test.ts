import { describe, expect, it } from "vitest";
import { seedDb } from "./seed-db";
import type { Db } from "./types";
import { activePromos, isPromoLink, newsOf, pick, promoGrid, promosOf, publicNews } from "./feed";

describe("news and advertising", () => {
  it("has every starting text in three languages", () => {
    const texts = [...newsOf(seedDb).flatMap((n) => [n.title, n.body]), ...promosOf(seedDb).flatMap((p) => [p.title, p.text])];
    for (const t of texts) expect([t.az, t.ru, t.en].every(Boolean), t.az).toBe(true);
  });
  it("falls back to Azerbaijani when a translation is missing", () => {
    expect(pick({ az: "Salam", ru: " ", en: "Hi" }, "ru")).toBe("Salam");
    expect(pick({ az: "Salam", ru: "", en: "Hi" }, "en")).toBe("Hi");
  });
  it("hides drafts, sorts newest first and keeps an emptied list empty", () => {
    const news = newsOf(seedDb)
      .map((n) => (n.id === 2 ? { ...n, published: false } : n))
      .reverse();
    expect(publicNews({ ...seedDb, news }).map((n) => n.id)).toEqual([3, 1]);
    expect(publicNews({ ...seedDb, news: [] })).toEqual([]);
  });
  it("shows an ad only in its place and only while active", () => {
    const [p] = promosOf(seedDb);
    const db: Db = { ...seedDb, promos: [{ ...p, id: 1, places: ["HOME", "NEWS"] }, { ...p, id: 2, places: ["SEARCH", "NEWS"] }, { ...p, id: 3, active: false, places: ["HOME"] }] };
    expect(activePromos(db, "HOME").map((x) => x.id)).toEqual([1]);
    expect(activePromos(db, "SEARCH").map((x) => x.id)).toEqual([2]);
    expect(activePromos(db, "NEWS").map((x) => x.id)).toEqual([1, 2]);
    expect(activePromos(db, "LISTING")).toEqual([]);
  });
  it("accepts only site pages and https links", () => {
    for (const ok of ["/", "/search?vip=1", "https://example.com/a"]) expect(isPromoLink(ok), ok).toBe(true);
    for (const bad of ["", "//evil.example", "/\\evil.example", "http://example.com", "javascript:alert(1)", "https://"]) expect(isPromoLink(bad), bad).toBe(false);
  });
  it("puts one advertisement in each row of ads and keeps the rows full", () => {
    const [p] = promosOf(seedDb);
    const ads = (n: number) => Array.from({ length: n }, (_, i) => ({ ...p, id: i + 1 }));
    const cells = (items: number, promos: number, rows: number) => {
      const { shown, at } = promoGrid(Array.from({ length: items }, () => "x"), ads(promos), rows);
      return shown.map((x, i) => x + (at[i + 1] ?? []).map((a) => a.id).join("")).join("");
    };
    expect(cells(20, 0, 2)).toBe("xxxxxxxx");
    expect(cells(20, 2, 2)).toBe("xx1xx2xx");
    expect(cells(20, 3, 1)).toBe("xx1xx2xxxx3x");
    expect(cells(1, 2, 2)).toBe("x12"); // a short list still shows them all
  });
});
