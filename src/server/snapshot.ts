import { createHash } from "node:crypto";
import type { Category, Conversation, Db, Listing, ListingDetail, News, Promo, Report, Review, User, Video } from "@/lib/types";
import { db, type Sql } from "./db";

/*
 * Every page needs almost the whole catalogue, so one copy of it stays in memory and each viewer gets the part he may
 * see. The number in the table "revision" (see write() in db.ts) says when the copy is old. Private messages,
 * favourites and likes are never in that copy: they are read for each viewer.
 */
interface Raw {
  rev: number;
  /** when it was read, and when views, likes and saves were read last */
  readAt: number;
  countedAt: number;
  /** versions already worked out; the same object while only the counters change */
  versions: { guest?: string; admin?: string };
  users: User[];
  categories: Category[];
  listings: Listing[];
  reviews: Review[];
  reports: Report[];
  news: News[];
  promos: Promo[];
  videos: Video[];
}
type Content = Omit<Db, "version">;
const shared = globalThis as unknown as { burdanRaw?: Raw; burdanLoading?: Promise<void>; burdanCounting?: Promise<void> };

const at = (column: string) => `to_char(${column}, 'YYYY-MM-DD"T"HH24:MI:SS') as "createdAt"`;
const revision = async (q: Sql) => (await q.query<{ n: number }>("select n::float8 as n from revision"))[0].n;

/** other tables that keep a deleted ad in the copy */
const NEEDED = "l.deleted_at is null or exists (select 1 from reports r where r.listing_id = l.id) or exists (select 1 from conversations c where c.listing_id = l.id)";
const load = async () =>
  (await db()).tx<Raw>(async (q) => {
    // all tables as they were at one moment
    await q.query("set transaction isolation level repeatable read read only");
    return {
      rev: await revision(q),
      readAt: Date.now(),
      countedAt: Date.now(),
      versions: {},
      users: await q.query<User>(`select id, name, email, role, city, phone, bio, to_char(joined_at, 'YYYY-MM-DD"T"HH24:MI:SS') as "joinedAt", enabled, google_sub is not null as google from users order by id`),
      categories: await q.query<Category>(`select id, slug, name_az as "nameAz", name_ru as "nameRu", name_en as "nameEn", icon, sort_order as "sortOrder", active, subs from categories order by sort_order, id`),
      listings: await q.query<Listing>(
        `select l.id, l.title, l.description, l.price::float8 as price, l.negotiable, l.delivery, l.condition, l.city, l.district, coalesce(l.category_id, 0) as "categoryId", l.sub, l.attrs,
           coalesce(p.photos, '[]') as photos, l.seller_id as "sellerId", l.phone, case when l.deleted_at is null then l.status else 'HIDDEN' end as status, l.deleted_at is not null as deleted, l.vip, l.views, coalesce(f.n, 0) as saves, ${at("l.created_at")}
         from listings l
         left join (select listing_id, jsonb_agg(jsonb_build_object('id', id, 'url', url, 'credit', credit, 'creditUrl', credit_url) order by position, id) as photos from listing_photos group by 1) p on p.listing_id = l.id
         left join (select listing_id, count(*)::int as n from favourites group by 1) f on f.listing_id = l.id
         where ${NEEDED}
         order by l.id`,
      ),
      reviews: await q.query<Review>(`select id, seller_id as "sellerId", author_id as "authorId", rating, body, ${at("created_at")} from reviews order by id`),
      reports: await q.query<Report>(`select id, listing_id as "listingId", reporter_id as "reporterId", reason, status, ${at("created_at")} from reports order by id`),
      news: await q.query<News>(
        `select id, topic, title, body, published, views, ${at("created_at")},
           case when photo_url is not null then jsonb_build_object('id', id, 'url', photo_url, 'credit', photo_credit, 'creditUrl', photo_credit_url) end as photo
         from news order by id`,
      ),
      promos: await q.query<Promo>("select id, title, text, link, photo, places, active from promos order by position, id"),
      videos: await q.query<Video>(
        `select v.id, v.kind, v.src, v.poster, v.title, v.text, v.credit, v.user_id as "userId", v.listing_id as "listingId", v.hidden, v.views, coalesce(k.n, 0) as likes, ${at("v.created_at")},
           coalesce(c.comments, '[]') as comments
         from videos v
         left join (select video_id, count(*)::int as n from video_likes group by 1) k on k.video_id = v.id
         left join (select video_id, jsonb_agg(jsonb_build_object('id', id, 'userId', user_id, 'body', body, 'createdAt', to_char(created_at, 'YYYY-MM-DD"T"HH24:MI:SS')) order by id) as comments from video_comments group by 1) c on c.video_id = v.id
         order by v.id`,
      ),
    };
  });

const COUNTERS_MS = 60_000;
/** Also without a new revision: somebody may have changed the database by hand. */
const MAX_AGE = 10 * 60_000;

/** One reading at a time; everybody who needs it waits for the same one. */
function reload(): Promise<void> {
  return (shared.burdanLoading ??= load()
    .then((raw) => void (shared.burdanRaw = raw))
    .finally(() => (shared.burdanLoading = undefined)));
}
async function current(): Promise<Raw> {
  const rev = await revision(await db());
  for (;;) {
    const raw = shared.burdanRaw;
    // newer than `rev` is fine: another request has read it in the meantime
    if (raw && raw.rev >= rev && Date.now() - raw.readAt < MAX_AGE) {
      if (Date.now() - raw.countedAt >= COUNTERS_MS) refreshCounters().catch((e: Error) => console.error("[snapshot] counters:", e.message));
      return raw;
    }
    // a reading that began before this change may be too old: the loop then asks for one more
    await reload();
  }
}
/** Views, likes and saves change all the time: they are put into the copy now and then, without reading the rest again. */
export function refreshCounters(): Promise<void> {
  return (shared.burdanCounting ??= (async () => {
    const q = await db();
    const [views, saves, watched, likes, read] = await Promise.all([
      q.query<{ id: number; n: number }>("select id, views as n from listings where views > 0"),
      q.query<{ id: number; n: number }>("select listing_id as id, count(*)::int as n from favourites group by 1"),
      q.query<{ id: number; n: number }>("select id, views as n from videos where views > 0"),
      q.query<{ id: number; n: number }>("select video_id as id, count(*)::int as n from video_likes group by 1"),
      q.query<{ id: number; n: number }>("select id, views as n from news where views > 0"),
    ]);
    const raw = shared.burdanRaw;
    if (!raw) return;
    const map = (rows: { id: number; n: number }[]) => new Map(rows.map((r) => [r.id, r.n]));
    const [v, s, w, k, r] = [map(views), map(saves), map(watched), map(likes), map(read)];
    shared.burdanRaw = {
      ...raw,
      countedAt: Date.now(),
      listings: raw.listings.map((l) => ({ ...l, views: v.get(l.id) ?? 0, saves: s.get(l.id) ?? 0 })),
      videos: raw.videos.map((x) => ({ ...x, views: w.get(x.id) ?? 0, likes: k.get(x.id) ?? 0 })),
      news: raw.news.map((x) => ({ ...x, views: r.get(x.id) ?? 0 })),
    };
  })().finally(() => (shared.burdanCounting = undefined)));
}
/** For tests that open another database in the same process. */
export function forgetSnapshot() {
  shared.burdanRaw = undefined;
  shared.burdanLoading = undefined;
  shared.burdanCounting = undefined;
}

const hash = (...parts: string[]) => {
  const h = createHash("sha256");
  for (const p of parts) h.update(p).update("\0");
  return h.digest("base64url").slice(0, 22);
};
/** Views, likes and saves are not worth sending everything again, so the version does not depend on them. */
const steady = (x: unknown) => JSON.stringify(x, (k, v) => (k === "views" || k === "saves" || k === "likes" ? undefined : v));
/** Other people's ads in the lists: the page of an ad asks for the rest, and phones are given out one by one. */
const TEXT = 160;
const brief = (l: Listing): Listing => ({ ...l, phone: "", description: l.description.length > TEXT ? l.description.slice(0, TEXT).toWellFormed() : l.description, photos: l.photos.slice(0, 1) });
/** What strangers may know about an account. */
const stranger = (u: User): User => ({ ...u, email: "", phone: null, google: undefined });

// ---- guests --------------------------------------------------------------------------------
interface Public {
  db: Db;
  users: Set<number>;
  listings: Set<number>;
  categories: Set<number>;
  videos: Set<number>;
}
const publics = new WeakMap<Raw, Public>();

/** Reviews by or about a blocked account are shown to nobody. */
function shownReviews(raw: Raw, on: Set<number>) {
  return raw.reviews.filter((r) => on.has(r.sellerId) && on.has(r.authorId));
}
function publicOf(raw: Raw): Public {
  const known = publics.get(raw);
  if (known) return known;
  const on = new Set(raw.users.filter((u) => u.enabled).map((u) => u.id));
  const categories = raw.categories.filter((c) => c.active);
  const cats = new Set(categories.map((c) => c.id));
  const listings = raw.listings.filter((l) => l.status !== "HIDDEN" && l.status !== "PENDING" && on.has(l.sellerId) && cats.has(l.categoryId)).map(brief);
  const videos = raw.videos.filter((v) => !v.hidden && on.has(v.userId)).map((v) => ({ ...v, comments: v.comments.filter((c) => on.has(c.userId)) }));
  const reviews = shownReviews(raw, on);
  // only people who are to be seen somewhere on the site, not a list of all accounts
  const seen = new Set([...listings.map((l) => l.sellerId), ...videos.flatMap((v) => [v.userId, ...v.comments.map((c) => c.userId)]), ...reviews.flatMap((r) => [r.sellerId, r.authorId])]);
  const content: Content = {
    session: null,
    users: raw.users.filter((u) => seen.has(u.id)).map(stranger),
    categories,
    listings,
    favs: [],
    seen: [],
    conversations: [],
    reports: [],
    reviews,
    news: raw.news.filter((n) => n.published),
    promos: raw.promos.filter((p) => p.active),
    videos,
    videoLikes: [],
  };
  const made: Public = {
    db: { version: (raw.versions.guest ??= hash(steady(content))), ...content },
    users: seen,
    listings: new Set(listings.map((l) => l.id)),
    categories: cats,
    videos: new Set(videos.map((v) => v.id)),
  };
  publics.set(raw, made);
  return made;
}
export const guestDb = async (): Promise<Db> => ({ ...publicOf(await current()).db });
/** Is this account shown anywhere on the site? */
export const isPublicUser = async (id: number) => publicOf(await current()).users.has(id);

// ---- signed in -----------------------------------------------------------------------------
interface Private {
  favs: number[];
  videoLikes: number[];
  conversations: Conversation[];
}
async function privateOf(userId: number): Promise<Private> {
  const q = await db();
  // the newest 100 conversations and the last 100 messages of each: the page must stay light for a busy seller
  const mine = `(select x.*, (select max(m.id) from messages m where m.conversation_id = x.id) as last from conversations x where x.buyer_id = $1 or x.seller_id = $1 order by last desc nulls last limit 100)`;
  const [favs, likes, conversations, messages, reads] = await Promise.all([
    q.query<{ id: number }>("select listing_id as id from favourites where user_id = $1 order by n desc", [userId]),
    q.query<{ id: number }>("select video_id as id from video_likes where user_id = $1 order by n desc", [userId]),
    q.query<Omit<Conversation, "messages" | "readBy">>(`select id, listing_id as "listingId", buyer_id as "buyerId", seller_id as "sellerId" from ${mine} c order by id`, [userId]),
    q.query<Conversation["messages"][number] & { chat: number }>(
      `select c.id as chat, m.id, m.sender_id as "senderId", m.body, ${at("m.created_at")} from ${mine} c cross join lateral (select * from messages where conversation_id = c.id order by id desc limit 100) m order by m.id`,
      [userId],
    ),
    q.query<{ chat: number; userId: number; last: number }>(`select conversation_id as chat, user_id as "userId", message_id as last from conversation_reads where conversation_id in (select id from ${mine} c) order by 1, 2`, [userId]),
  ]);
  const chats = new Map(conversations.map((c): [number, Conversation] => [c.id, { ...c, messages: [], readBy: {} }]));
  for (const { chat, ...m } of messages) chats.get(chat)?.messages.push(m);
  for (const r of reads) {
    const c = chats.get(r.chat);
    if (c) c.readBy[r.userId] = r.last;
  }
  return { favs: favs.map((x) => x.id), videoLikes: likes.map((x) => x.id), conversations: [...chats.values()] };
}

export async function viewerDb(userId: number | null): Promise<Db> {
  if (userId === null) return guestDb();
  // the catalogue is read second, so an ad that a conversation is about is already in it
  const own = await privateOf(userId);
  const raw = await current();
  const pub = publicOf(raw);
  const me = raw.users.find((u) => u.id === userId);
  if (!me?.enabled) return { ...pub.db };
  const chatAds = new Set(own.conversations.map((c) => c.listingId));
  if (me.role === "ADMIN") {
    // deleted ads only where the admin needs them: in reports, and like everybody else in conversations
    const reported = new Set(raw.reports.map((r) => r.listingId));
    const listings = raw.listings.flatMap((l) => (!l.deleted || reported.has(l.id) ? [l] : chatAds.has(l.id) ? [past(l)] : []));
    const on = new Set(raw.users.filter((u) => u.enabled).map((u) => u.id));
    const content: Content = { session: null, users: raw.users, categories: raw.categories, listings, reports: raw.reports, reviews: shownReviews(raw, on), news: raw.news, promos: raw.promos, videos: raw.videos, seen: [], favs: [], videoLikes: [], conversations: [] };
    // the same for every admin, except for what is his own
    const all = (raw.versions.admin ??= hash(steady({ ...content, listings: raw.listings })));
    return { ...content, version: hash(all, steady({ me, chats: own.conversations })), session: me.id, ...own };
  }

  const isMine = (l: Listing) => l.sellerId === me.id && !l.deleted;
  const ads = raw.listings.filter(isMine);
  const old = raw.listings.filter((l) => chatAds.has(l.id) && !isMine(l) && !pub.listings.has(l.id)).map(past);
  // whoever gets an ad gets its category too, also one that is switched off
  const needed = new Set([...ads, ...old].map((l) => l.categoryId));
  const cats = raw.categories.filter((c) => !c.active && needed.has(c.id));
  const on = new Set(raw.users.filter((u) => u.enabled).map((u) => u.id));
  const videos = raw.videos.filter((v) => v.userId === me.id && !pub.videos.has(v.id)).map((v) => ({ ...v, comments: v.comments.filter((c) => on.has(c.userId)) }));
  const people = new Set([...own.conversations.flatMap((c) => [c.buyerId, c.sellerId]), ...videos.flatMap((v) => v.comments.map((c) => c.userId))]);
  const others = raw.users.filter((u) => u.id !== me.id && people.has(u.id) && !pub.users.has(u.id)).map((u) => (u.enabled ? stranger(u) : { ...stranger(u), bio: null, city: null }));

  return {
    ...pub.db,
    version: hash(pub.db.version, steady({ me, ads, old, cats, videos, others, chats: own.conversations })),
    session: me.id,
    users: [...pub.db.users.filter((u) => u.id !== me.id), ...others, me],
    categories: [...pub.db.categories, ...cats],
    listings: [...pub.db.listings.filter((l) => l.sellerId !== me.id), ...ads, ...old],
    videos: [...pub.db.videos, ...videos],
    ...own,
  };
}

/**
 * An ad that is no longer public, inside a conversation about it: title, price and first photo. A deleted one has no
 * seller either, so it is in nobody's list of ads.
 */
const past = (l: Listing): Listing => ({ ...brief(l), description: "", attrs: {}, district: null, ...(l.deleted ? { sellerId: 0 } : {}) });

/** The parts of an ad that the lists leave out, by the same rules as viewerDb. */
export async function listingDetail(userId: number | null, id: number): Promise<ListingDetail | null> {
  const raw = await current();
  const l = raw.listings.find((x) => x.id === id);
  const me = raw.users.find((u) => u.id === userId && u.enabled);
  const open = !!l && (publicOf(raw).listings.has(id) || me?.role === "ADMIN" || (!l.deleted && me?.id === l.sellerId));
  return open ? { description: l.description, photos: l.photos } : null;
}
