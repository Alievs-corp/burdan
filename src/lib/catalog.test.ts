import { describe, expect, it } from "vitest";
import az from "../../messages/az.json";
import en from "../../messages/en.json";
import ru from "../../messages/ru.json";
import { ADS, tr } from "./content";
import { fold, publicListings, reviewsOf, search, withSlugs } from "./catalog";
import { money, normalizePhone } from "./format";
import { seedDb } from "./seed-db";

const keys = (o: object, p = ""): string[] => Object.entries(o).flatMap(([k, v]) => (typeof v === "object" ? keys(v, `${p}${k}.`) : [p + k]));

describe("catalogue", () => {
  it("finds Azerbaijani words typed without special letters", () => {
    expect(fold("MAŞIN İŞIQ")).toBe("masin isiq");
    expect(search(seedDb, { q: "pisik" }).total).toBeGreaterThan(0);
    expect(search(seedDb, { q: "neqliyyat" }).total).toBe(search(seedDb, { category: "neqliyyat" }).total);
  });
  it("has 50 categories with three subcategories each", () => {
    expect(seedDb.categories).toHaveLength(50);
    expect(new Set(seedDb.categories.map((c) => c.slug)).size).toBe(50);
    for (const c of seedDb.categories) {
      expect(new Set(c.subs.map((s) => s.slug)).size, c.slug).toBe(3);
      for (const s of [c, ...c.subs]) {
        expect(s.slug).toMatch(/^[a-z0-9-]{2,60}$/);
        expect(s.nameAz && s.nameRu && s.nameEn, s.slug).toBeTruthy();
      }
    }
  });
  it("filters by subcategory and still lists ads without one", () => {
    const all = search(seedDb, { category: "heyvanlar" }).total;
    const parts = ["pisikler", "itler", "quslar"].map((sub) => search(seedDb, { category: "heyvanlar", sub }).total);
    expect(parts).toEqual([1, 2, 1]);
    expect(all).toBe(4);
    expect(seedDb.listings.some((l) => l.sub === null)).toBe(true);
  });
  it("gives new subcategories free slugs and keeps the old ones", () => {
    const s = (slug: string, nameAz: string) => ({ slug, nameAz, nameRu: "x", nameEn: "x" });
    expect(withSlugs([s("itler", "Köhnə ad"), s("", "İtlər"), s("", "İtlər"), s("", "!!")]).map((x) => x.slug)).toEqual(["itler", "itler-2", "itler-3", "sub"]);
  });
  it("filters and sorts by price", () => {
    const r = search(seedDb, { minPrice: 100, maxPrice: 1000, sort: "price_asc" }).rows.map((l) => l.price);
    expect(r).toEqual([...r].sort((a, b) => a - b));
    expect(r[0]).toBeGreaterThanOrEqual(100);
  });
  it("hides ads of blocked sellers, sold and hidden ads", () => {
    const [a, b] = seedDb.listings;
    const db = { ...seedDb, users: seedDb.users.map((u) => (u.id === 7 ? { ...u, enabled: false } : u)), listings: seedDb.listings.map((l) => (l.id === a.id ? { ...l, status: "SOLD" as const } : l)) };
    const ids = publicListings(db).map((l) => l.id);
    expect(ids).not.toContain(a.id);
    expect(b.sellerId).toBe(7);
    expect(ids).not.toContain(b.id);
  });
  it("translates every sample ad and finds it in any language", () => {
    for (const l of seedDb.listings) {
      expect(ADS[l.id], l.title).toHaveLength(4);
      expect(tr(l.description, "ru")).toMatch(/[а-я]{4}/);
      for (const text of [l.district ?? "Mərkəz", ...Object.values(l.attrs)]) expect(tr(text, "ru"), text).not.toMatch(/[əğış]/i);
    }
    expect(tr("Mənim elanım", "ru")).toBe("Mənim elanım");
    expect(search(seedDb, { q: "котёнок" }).total).toBe(1);
    expect(search(seedDb, { q: "котенок" }).total).toBe(1);
    expect(search(seedDb, { q: "Гянджа" }).total).toBe(search(seedDb, { city: "Gəncə" }).total);
  });
  it("clamps a page number that is too high", () => {
    const r = search(seedDb, { page: 99 });
    expect(r.page).toBe(r.totalPages - 1);
    expect(r.rows.length).toBeGreaterThan(0);
  });
  it("formats money and phone numbers", () => {
    expect(money(28500)).toBe("28.500 ₼");
    expect(money(28500, "ru")).toBe("28\u00a0500 ₼");
    expect(normalizePhone("050 000 00 12")).toBe("+994 50 000 00 12");
    expect(normalizePhone("+994500000012")).toBe("+994 50 000 00 12");
    expect(normalizePhone("123")).toBeNull();
  });
  it("has the same texts in every language and no rental words", () => {
    expect(keys(az)).toEqual(keys(en));
    expect(keys(ru)).toEqual(keys(en));
    expect(JSON.stringify([az, seedDb])).not.toMatch(/kirayə|kirayla|depozit|ev sahibi/i);
    expect(JSON.stringify(en)).not.toMatch(/\brent|deposit|\bhost\b/i);
    expect(JSON.stringify([ru, ADS])).not.toMatch(/аренд|залог|прокат/i);
  });
});

describe("accounts", () => {
  it("ships no admin and no password", () => {
    expect(seedDb.users.every((u) => u.role === "USER")).toBe(true);
    expect(JSON.stringify(seedDb)).not.toMatch(/"(pass|hash|salt)"/);
  });
  it("averages the reviews of one seller, newest first", () => {
    const r = (id: number, sellerId: number, rating: number) => ({ id, sellerId, authorId: 2, rating, body: "Yaxşı", createdAt: `2026-12-2${id}T10:00:00` });
    const db = { ...seedDb, reviews: [r(1, 3, 5), r(2, 3, 4), r(3, 4, 1)] };
    expect(reviewsOf(db, 3)).toMatchObject({ average: 4.5, reviews: [{ id: 2 }, { id: 1 }] });
    expect(reviewsOf(db, 5)).toEqual({ average: 0, reviews: [] });
  });
  it("keeps the author of every sample ad", () => {
    const ids = new Set(seedDb.users.map((u) => u.id));
    expect(seedDb.listings.every((l) => ids.has(l.sellerId))).toBe(true);
  });
});
