import { describe, expect, it } from "vitest";
import az from "../../messages/az.json";
import en from "../../messages/en.json";
import ru from "../../messages/ru.json";
import { ADS, tr } from "./content";
import { fold, publicListings, search, seedDb } from "./catalog";
import { money, normalizePhone } from "./format";

const keys = (o: object, p = ""): string[] => Object.entries(o).flatMap(([k, v]) => (typeof v === "object" ? keys(v, `${p}${k}.`) : [p + k]));

describe("catalogue", () => {
  it("finds Azerbaijani words typed without special letters", () => {
    expect(fold("MAŞIN İŞIQ")).toBe("masin isiq");
    expect(search(seedDb, { q: "pisik" }).total).toBeGreaterThan(0);
    expect(search(seedDb, { q: "neqliyyat" }).total).toBe(search(seedDb, { category: "neqliyyat" }).total);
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
  it("ships one admin, with a hashed password, and no other account that can sign in", () => {
    expect(seedDb.session).toBeNull();
    const open = seedDb.users.filter((u) => u.role === "ADMIN" || u.pass);
    expect(open.map((u) => [u.email, u.role])).toEqual([["admin@burdan.az", "ADMIN"]]);
    expect(open[0].pass?.hash).toMatch(/^[0-9a-f]{64}$/);
  });
  it("keeps the author of every sample ad", () => {
    const ids = new Set(seedDb.users.map((u) => u.id));
    expect(seedDb.listings.every((l) => ids.has(l.sellerId))).toBe(true);
  });
});
