import { describe, expect, it } from "vitest";
import az from "../../messages/az.json";
import en from "../../messages/en.json";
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
  it("clamps a page number that is too high", () => {
    const r = search(seedDb, { page: 99 });
    expect(r.page).toBe(r.totalPages - 1);
    expect(r.rows.length).toBeGreaterThan(0);
  });
  it("formats money and phone numbers", () => {
    expect(money(28500)).toBe("28.500 ₼");
    expect(normalizePhone("050 000 00 12")).toBe("+994 50 000 00 12");
    expect(normalizePhone("+994500000012")).toBe("+994 50 000 00 12");
    expect(normalizePhone("123")).toBeNull();
  });
  it("has the same texts in both languages and no rental words", () => {
    expect(keys(az)).toEqual(keys(en));
    expect(JSON.stringify([az, seedDb])).not.toMatch(/kirayə|kirayla|depozit|ev sahibi/i);
    expect(JSON.stringify(en)).not.toMatch(/\brent|deposit|\bhost\b/i);
  });
});
