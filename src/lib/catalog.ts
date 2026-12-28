import { attrRows } from "./attrs";
import { allTexts } from "./content";
import { cityName } from "./format";
import type { Category, Db, Listing, Review, SearchParams, Subcategory } from "./types";

export const PAGE_SIZE = 12;

const MAP: Record<string, string> = { ə: "e", ş: "s", ç: "c", ğ: "g", ı: "i", ö: "o", ü: "u", ё: "е" };
/** "Maşın", "MASIN" and "masin" all match each other. */
export const fold = (s: string) => s.toLocaleLowerCase("az").replace(/[əşçğıöüё]/g, (c) => MAP[c]).replace(/i̇/g, "i");

export const activeCategories = (db: Db): Category[] => db.categories.filter((c) => c.active).sort((a, b) => a.sortOrder - b.sortOrder);
export const categoryOf = (db: Db, l: Listing) => db.categories.find((c) => c.id === l.categoryId);
export const subOf = (c: Category | undefined, slug: string | null | undefined) => c?.subs.find((s) => s.slug === slug);
/** A saved subcategory keeps its slug; a new one gets a free slug from its name: "Minik avtomobilləri" → "minik-avtomobilleri". */
export function withSlugs(all: Subcategory[]): Subcategory[] {
  const taken = new Set(all.map((s) => s.slug));
  return all.map((s) => {
    if (s.slug) return s;
    const base = fold(s.nameAz).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "sub";
    let slug = base;
    for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
    taken.add(slug);
    return { ...s, slug };
  });
}
export const userOf = (db: Db, id: number) => db.users.find((u) => u.id === id);

/** Reviews about a seller, newest first, with the average rating (0 without reviews). */
export function reviewsOf(db: Db, sellerId: number): { reviews: Review[]; average: number } {
  const reviews = db.reviews.filter((r) => r.sellerId === sellerId).sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id);
  return { reviews, average: reviews.length ? reviews.reduce((n, r) => n + r.rating, 0) / reviews.length : 0 };
}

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
    if (p.category && p.sub && l.sub !== p.sub) return false;
    if (p.city && l.city !== p.city) return false;
    if (p.minPrice != null && l.price < p.minPrice) return false;
    if (p.maxPrice != null && l.price > p.maxPrice) return false;
    if (p.condition && l.condition !== p.condition) return false;
    if (p.delivery && !l.delivery) return false;
    if (p.vip && !l.vip) return false;
    if (!words.length) return true;
    const sub = subOf(c, l.sub);
    const text = fold(
      [
        ...[l.title, l.description, l.district ?? ""].flatMap(allTexts),
        c.nameAz,
        c.nameRu,
        c.nameEn,
        ...(sub ? [sub.nameAz, sub.nameRu, sub.nameEn] : []),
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
