import { seedDb } from "@/lib/seed-db";
import { hashPassword } from "./auth";
import type { Sql } from "./db";
import { bakuNow } from "./time";

async function insert(q: Sql, table: string, rows: Record<string, unknown>[]) {
  if (!rows.length) return;
  const cols = Object.keys(rows[0]);
  const params: unknown[] = [];
  const values = rows.map((r) => `(${cols.map((c) => `$${params.push(r[c])}`).join(", ")})`);
  await q.query(`insert into ${table} (${cols.join(", ")}) values ${values.join(", ")}`, params);
  await q.query(`select setval(pg_get_serial_sequence('${table}', 'id'), (select max(id) from ${table}))`);
}
const json = JSON.stringify;

/** Fills a new database. The mark in "meta" keeps deleted samples from coming back. */
export async function seedOnce(q: Sql) {
  const [first] = await q.query("insert into meta (key, value) values ('seeded', $1) on conflict do nothing returning key", [bakuNow()]);
  if (!first) return;
  // invented sellers and ads never appear by accident: only for trying the site locally and for tests
  const samples = process.env.SEED_SAMPLES === "true";
  const d = seedDb;
  await insert(q, "categories", d.categories.map((c) => ({ id: c.id, slug: c.slug, name_az: c.nameAz, name_ru: c.nameRu, name_en: c.nameEn, icon: c.icon, sort_order: c.sortOrder, active: c.active, subs: json(c.subs) })));
  await insert(
    q,
    "news",
    d.news.map((n) => ({ id: n.id, topic: n.topic, title: json(n.title), body: json(n.body), photo_url: n.photo?.url ?? null, photo_credit: n.photo?.credit ?? null, photo_credit_url: n.photo?.creditUrl ?? null, published: n.published, created_at: n.createdAt })),
  );
  await insert(q, "promos", d.promos.map((p, i) => ({ id: p.id, title: json(p.title), text: json(p.text), link: p.link, photo: p.photo, places: p.places, position: i + 1, active: p.active })));
  if (!samples) return;
  // no password: nobody can sign in as a sample seller; the real admin comes from ADMIN_EMAIL
  const users = d.users.filter((u) => u.role !== "ADMIN");
  await insert(q, "users", users.map((u) => ({ id: u.id, name: u.name, email: u.email, city: u.city, phone: u.phone, bio: u.bio, joined_at: u.joinedAt })));
  await insert(
    q,
    "listings",
    d.listings.map((l) => ({
      id: l.id, title: l.title, description: l.description, price: l.price, negotiable: l.negotiable, delivery: l.delivery, condition: l.condition, city: l.city, district: l.district,
      category_id: l.categoryId, sub: l.sub, attrs: json(l.attrs), seller_id: l.sellerId, phone: l.phone, status: l.status, vip: l.vip, views: l.views, created_at: l.createdAt,
    })),
  );
  await insert(q, "listing_photos", d.listings.flatMap((l) => l.photos.map((p, position) => ({ id: p.id, listing_id: l.id, position, url: p.url, credit: p.credit, credit_url: p.creditUrl }))));
  await insert(
    q,
    "videos",
    d.videos.map((v) => ({ id: v.id, kind: v.kind, src: v.src, poster: v.poster, title: json(v.title), text: json(v.text), credit: v.credit, user_id: v.userId, listing_id: v.listingId, created_at: v.createdAt })),
  );
}

/** The first admin, from the environment. An account that already exists is left as it is. */
export async function bootstrapAdmin(q: Sql) {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) return;
  if (password.length < 10 || password.length > 200) return console.warn("[db] ADMIN_PASSWORD must have 10 to 200 characters: no admin was created");
  const [known] = await q.query<{ role: string }>("select role from users where email = $1", [email]);
  if (known) return known.role === "ADMIN" ? undefined : console.warn("[db] ADMIN_EMAIL belongs to an ordinary account: it was not changed");
  await q.query("insert into users (name, email, role, joined_at, pass) values ('Admin', $1, 'ADMIN', $2, $3)", [email, bakuNow(), await hashPassword(password)]);
}
