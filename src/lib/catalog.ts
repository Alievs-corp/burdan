import { attrRows } from "./attrs";
import { allTexts } from "./content";
import { cityName } from "./format";
import seed from "./seed.json";
import type { Category, Db, Listing, SearchParams } from "./types";

/** The starting catalogue (scripts/gen-seed.mjs). Used for server rendering and as the first state in the browser. */
export const seedDb = seed as unknown as Db;
export const PAGE_SIZE = 12;

const MAP: Record<string, string> = { ə: "e", ş: "s", ç: "c", ğ: "g", ı: "i", ö: "o", ü: "u", ё: "е" };
/** "Maşın", "MASIN" and "masin" all match each other. */
export const fold = (s: string) => s.toLocaleLowerCase("az").replace(/[əşçğıöüё]/g, (c) => MAP[c]).replace(/i̇/g, "i");

export const activeCategories = (db: Db): Category[] => db.categories.filter((c) => c.active).sort((a, b) => a.sortOrder - b.sortOrder);
export const categoryOf = (db: Db, l: Listing) => db.categories.find((c) => c.id === l.categoryId);
export const mayBeLocal = (seeded: { id: number }[], id: number) => {
  const last = Math.max(0, ...seeded.map((x) => x.id));
  return id > last && id <= last + 1000;
};
export const userOf = (db: Db, id: number) => db.users.find((u) => u.id === id);

/** What visitors can see: active ads of enabled sellers in active categories, newest first. */
export function publicListings(db: Db): Listing[] {
  const cats = new Set(db.categories.filter((c) => c.active).map((c) => c.id));
  const sellers = new Set(db.users.filter((u) => u.enabled).map((u) => u.id));
  return db.listings
    .filter((l) => l.status === "ACTIVE" && cats.has(l.categoryId) && sellers.has(l.sellerId))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id);
}

export function search(db: Db, p: SearchParams) {
  const words = p.q ? fold(p.q).split(/\s+/).filter(Boolean) : [];
  const rows = publicListings(db).filter((l) => {
    const c = categoryOf(db, l)!;
    if (p.category && c.slug !== p.category) return false;
    if (p.city && l.city !== p.city) return false;
    if (p.minPrice != null && l.price < p.minPrice) return false;
    if (p.maxPrice != null && l.price > p.maxPrice) return false;
    if (p.condition && l.condition !== p.condition) return false;
    if (p.delivery && !l.delivery) return false;
    if (p.vip && !l.vip) return false;
    if (!words.length) return true;
    const text = fold(
      [
        ...[l.title, l.description, l.district ?? ""].flatMap(allTexts),
        c.nameAz,
        c.nameRu,
        c.nameEn,
        ...["az", "ru", "en"].flatMap((loc) => [cityName(l.city, loc), ...attrRows(c.slug, l.attrs, loc).map((r) => r[1])]),
      ].join(" "),
    );
    return words.every((w) => text.includes(w));
  });
  if (p.sort === "price_asc") rows.sort((a, b) => a.price - b.price);
  else if (p.sort === "price_desc") rows.sort((a, b) => b.price - a.price);
  else if (p.sort === "popular") rows.sort((a, b) => b.views - a.views);
  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const page = Math.min(Math.max(0, p.page ?? 0), totalPages - 1);
  return { rows: rows.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE), total: rows.length, page, totalPages };
}
