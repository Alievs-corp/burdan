import { randomInt } from "node:crypto";
import type { ActionName, Actions } from "@/lib/actions";
import { ATTRS, hasCondition } from "@/lib/attrs";
import { AppError, type ErrorCode } from "@/lib/errors";
import { isPromoLink } from "@/lib/feed";
import { CITIES, normalizePhone } from "@/lib/format";
import { CONDITIONS, NEWS_TOPICS, PROMO_PLACES, type Condition, type ListingStatus, type Photo, type ReportStatus, type Subcategory } from "@/lib/types";
import { checkPassword, closeSession, hashPassword, openSession, type Session } from "./auth";
import { bool, email, id, ids, int, obj, oneOf, optional, optionalId, password, str, text, type Obj } from "./check";
import { db, write, type Sql } from "./db";
import { nameOf, type FileKind } from "./files";
import { firstTime, forgive, limit, limitIp } from "./limits";
import { isPublicUser } from "./snapshot";
import { bakuNow } from "./time";

export interface Ctx {
  session: Session | null;
  ip: string;
  /** without a proxy everybody has the same address, so limits by address are wider */
  local: boolean;
  /** after signing in (a token) or out (null) */
  cookie?: string | null;
  /** who the answer is for */
  viewer: number | null;
  /** files that may be unused now */
  dropped: (string | null)[];
}
type Handler<N extends ActionName> = (c: Ctx, input: unknown) => Promise<Actions[N][1]>;

const MIN = 60_000;
const HOUR = 60 * MIN;
const no = (code: ErrorCode): never => {
  throw new AppError(code);
};
const me = (c: Ctx) => c.session ?? no("LOGIN_REQUIRED");
const admin = (c: Ctx) => (me(c).role === "ADMIN" ? me(c) : no("FORBIDDEN"));
const byIp = (c: Ctx, what: string, max: number, ms: number) => limitIp(c, what, max, ms);
const byUser = (c: Ctx, what: string, max: number, ms: number) => limit(`${what}:user:${me(c).userId}`, max, ms);
const json = JSON.stringify;
const phone = (v: unknown) => normalizePhone(str(v, 1, 40)) ?? no("INVALID");
const one = async <R>(q: Sql, sql: string, params: unknown[], code: ErrorCode = "NOT_FOUND"): Promise<R> => (await q.query<R>(sql, params))[0] ?? no(code);

// ---- accounts ------------------------------------------------------------------------------
/** Adds what a guest liked; the newest first in the list gets the highest number. */
async function mergeGuest(q: Sql, userId: number, v: unknown) {
  const guest = typeof v === "object" && v !== null ? (v as Obj) : {};
  for (const [table, column, from, list] of [
    ["favourites", "listing_id", "listings", ids(guest.favs)],
    ["video_likes", "video_id", "videos", ids(guest.videoLikes)],
  ] as const) {
    if (!list.length) continue;
    await q.query(
      `insert into ${table} (user_id, ${column}) select $1, x.id from unnest($2::int[]) with ordinality as x (id, n) join ${from} t on t.id = x.id order by x.n desc on conflict do nothing`,
      [userId, list],
    );
  }
}
async function enter(q: Sql, c: Ctx, userId: number, guest: unknown) {
  if (c.session) await closeSession(q, c.session.hash);
  await mergeGuest(q, userId, guest);
  c.cookie = await openSession(q, userId);
  c.viewer = userId;
  return userId;
}

const register: Handler<"register"> = async (c, input) => {
  const x = obj(input);
  const [name, mail, pass, tel, city] = [str(x.name, 2, 80), email(x.email), password(x.password), phone(x.phone), oneOf(x.city, CITIES)];
  byIp(c, "register", 30, HOUR);
  const hash = await hashPassword(pass);
  return write(async (q) => {
    const u = await one<{ id: number }>(
      q,
      "insert into users (name, email, phone, city, joined_at, pass) values ($1, $2, $3, $4, $5, $6) on conflict (email) do nothing returning id",
      [name, mail, tel, city, bakuNow(), hash],
      "EMAIL_TAKEN",
    );
    return enter(q, c, u.id, x.guest);
  });
};

const login: Handler<"login"> = async (c, input) => {
  const x = obj(input);
  const [mail, pass] = [str(x.email, 1, 254).toLowerCase(), password(x.password, 1)];
  byIp(c, "login", 60, 15 * MIN);
  // strict for one address, so that a stranger who guesses cannot lock the owner out; the second one is for many addresses
  const pair = `login:email:${mail}:${c.ip}`;
  limit(pair, 12, 15 * MIN);
  limit(`login:email:${mail}`, 300, 15 * MIN);
  const [u] = await (await db()).query<{ id: number; pass: string | null; enabled: boolean }>("select id, pass, enabled from users where email = $1", [mail]);
  if (!(await checkPassword(pass, u?.pass))) no("BAD_CREDENTIALS");
  // told only to somebody who knows the password
  if (!u.enabled) no("BLOCKED");
  forgive(pair);
  return write(async (q) => {
    // blocked or given a new password while this one was being checked
    await one(q, "select 1 from users where id = $1 and enabled and pass = $2 for share", [u.id, u.pass], "BAD_CREDENTIALS");
    return enter(q, c, u.id, x.guest);
  });
};

const keepGuest: Handler<"keepGuest"> = async (c, input) => {
  const u = me(c);
  byUser(c, "guest", 60, HOUR);
  await write((q) => mergeGuest(q, u.userId, obj(input).guest));
  return null;
};

const logout: Handler<"logout"> = async (c) => {
  if (c.session) await closeSession(await db(), c.session.hash);
  c.cookie = null;
  c.viewer = null;
  return null;
};

const updateProfile: Handler<"updateProfile"> = async (c, input) => {
  const u = me(c);
  const x = obj(input);
  // the first admin has neither city nor phone
  const values = [str(x.name, 2, 80), x.city === null ? null : oneOf(x.city, CITIES), x.phone === null ? null : phone(x.phone), optional(x.bio, 300)];
  byUser(c, "profile", 60, HOUR);
  await write((q) => q.query("update users set name = $2, city = $3, phone = $4, bio = $5 where id = $1", [u.userId, ...values]));
  return null;
};

const changePassword: Handler<"changePassword"> = async (c, input) => {
  const u = me(c);
  const x = obj(input);
  const [current, next] = [password(x.current, 1), password(x.next)];
  byUser(c, "password", 15, 15 * MIN);
  const d = await db();
  const row = await one<{ pass: string | null }>(d, "select pass from users where id = $1", [u.userId]);
  if (!(await checkPassword(current, row.pass))) no("BAD_CREDENTIALS");
  const hash = await hashPassword(next);
  await d.tx(async (q) => {
    await one(q, "update users set pass = $2 where id = $1 and pass = $3 returning id", [u.userId, hash, row.pass], "BAD_CREDENTIALS");
    await q.query("delete from sessions where user_id = $1 and token_hash <> $2", [u.userId, u.hash]);
  });
  return null;
};

// ---- what the viewer may touch ---------------------------------------------------------------
interface Ad {
  id: number;
  sellerId: number;
  status: ListingStatus;
  categoryId: number;
  shown: boolean;
}
const AD = `select l.id, l.seller_id as "sellerId", l.status, l.category_id as "categoryId", (l.status not in ('HIDDEN', 'PENDING') and u.enabled and c.active) as shown
  from listings l join users u on u.id = l.seller_id join categories c on c.id = l.category_id where l.id = $1 and l.deleted_at is null`;
/** One user's changes one after another, so that parallel requests cannot pass a limit together. */
const lockUser = (q: Sql, userId: number) => q.query("select 1 from users where id = $1 for update", [userId]);
/** An ad that the viewer can open. */
async function visibleAd(q: Sql, c: Ctx, adId: number): Promise<Ad> {
  const l = await one<Ad>(q, AD, [adId]);
  return l.shown || c.session?.role === "ADMIN" || c.session?.userId === l.sellerId ? l : no("NOT_FOUND");
}
/** An ad that the viewer can change: his own, or any for an admin. */
async function ownAd(q: Sql, c: Ctx, adId: number): Promise<Ad> {
  const u = me(c);
  const l = await one<Ad>(q, `${AD} for update of l`, [adId]);
  return l.sellerId === u.userId || u.role === "ADMIN" ? l : no("FORBIDDEN");
}
async function visibleVideo(q: Sql, c: Ctx, videoId: number) {
  const v = await one<{ userId: number; shown: boolean }>(q, `select v.user_id as "userId", (not v.hidden and u.enabled) as shown from videos v join users u on u.id = v.user_id where v.id = $1`, [videoId]);
  return v.shown || c.session?.role === "ADMIN" || c.session?.userId === v.userId ? v : no("NOT_FOUND");
}

/**
 * Checks addresses of pictures and videos: each must already be on this record or be this user's own upload. The rows
 * stay locked until the end of the transaction, so the cleaning cannot remove a file that is being used here.
 */
async function ownFiles(q: Sql, c: Ctx, urls: string[], kind: FileKind, kept: (string | null)[] = []) {
  const code = kind === "image" ? "PHOTO" : "VIDEO";
  const fresh = urls.filter((u) => !kept.includes(u)).map((u) => nameOf(u) ?? no(code));
  if (!fresh.length) return;
  const rows = await q.query("select name from uploads where name = any($1::text[]) and user_id = $2 and kind = $3 for share", [fresh, me(c).userId, kind]);
  if (rows.length !== new Set(fresh).size) no(code);
}
const url = (v: unknown, code: ErrorCode = "PHOTO") => (typeof v === "string" && v.length <= 500 ? v : no(code));

// ---- favourites ------------------------------------------------------------------------------
const setFav: Handler<"setFav"> = async (c, input) => {
  const u = me(c);
  const x = obj(input);
  const [adId, on] = [id(x.listingId), bool(x.on)];
  byUser(c, "like", 300, 10 * MIN);
  await (await db()).tx(async (q) => {
    if (!on) return q.query("delete from favourites where user_id = $1 and listing_id = $2", [u.userId, adId]);
    await visibleAd(q, c, adId);
    return q.query("insert into favourites (user_id, listing_id) values ($1, $2) on conflict do nothing", [u.userId, adId]);
  });
  return null;
};

// ---- listings --------------------------------------------------------------------------------
/** Only the fields of the category; choices only from their lists. */
function attrsOf(slug: string, v: unknown): Record<string, string> {
  const given = obj(v);
  const defs = ATTRS[slug] ?? [];
  if (Object.keys(given).some((k) => !defs.some((d) => d.key === k))) no("INVALID");
  const out: Record<string, string> = {};
  for (const d of defs) {
    const s = given[d.key] === undefined ? "" : str(given[d.key], 0, 40);
    if (!s) continue;
    if (d.options && !d.options.some(([az]) => az === s)) no("INVALID");
    if (d.type === "number" && !/^\d+([.,]\d+)?$/.test(s)) no("INVALID");
    out[d.key] = s;
  }
  return out;
}

const saveListing: Handler<"saveListing"> = async (c, input) => {
  const u = me(c);
  const outer = obj(input);
  const adId = optionalId(outer.id);
  const x = obj(outer.listing);
  const price = typeof x.price === "number" && x.price >= 1 && x.price <= 10_000_000 ? Math.round(x.price * 100) / 100 : no("INVALID");
  const [title, description, negotiable, delivery, city, district, tel, categoryId] = [
    str(x.title, 4, 100), str(x.description, 10, 3000), bool(x.negotiable), bool(x.delivery), oneOf(x.city, CITIES), optional(x.district, 60), phone(x.phone), id(x.categoryId),
  ];
  if (!Array.isArray(x.photos) || x.photos.length > 8) no("PHOTO");
  const urls = [...new Set((x.photos as unknown[]).map((p) => url(obj(p).url)))];
  byUser(c, adId ? "edit" : "listing", adId ? 120 : 40, HOUR);

  return write(async (q) => {
    const old = adId ? await ownAd(q, c, adId) : null;
    const cat = await one<{ slug: string; active: boolean; subs: Subcategory[] }>(q, "select slug, active, subs from categories where id = $1 for share", [categoryId], "INVALID");
    // an ad may stay in a category that was switched off later
    if (!cat.active && old?.categoryId !== categoryId) no("INVALID");
    const condition: Condition | null = hasCondition(cat.slug) ? oneOf(x.condition, CONDITIONS) : null;
    const attrs = attrsOf(cat.slug, x.attrs);
    const sub = optional(x.sub, 60);
    if (sub && !cat.subs.some((s) => s.slug === sub)) no("INVALID");
    const before = old ? await q.query<Photo>(`select id, url, credit, credit_url as "creditUrl" from listing_photos where listing_id = $1`, [old.id]) : [];
    await ownFiles(q, c, urls, "image", before.map((p) => p.url));

    const values = [title, description, price, negotiable, delivery, condition, city, district, categoryId, json(attrs), tel, sub];
    let saved: number;
    if (old) {
      saved = old.id;
      await q.query(
        `update listings set title = $2, description = $3, price = $4, negotiable = $5, delivery = $6, condition = $7, city = $8, district = $9, category_id = $10, attrs = $11, phone = $12, sub = $13 where id = $1`,
        [saved, ...values],
      );
      await q.query("delete from listing_photos where listing_id = $1", [saved]);
      c.dropped.push(...before.map((p) => p.url).filter((p) => !urls.includes(p)));
    } else {
      const [row] = await q.query<{ id: number }>(
        `insert into listings (title, description, price, negotiable, delivery, condition, city, district, category_id, attrs, phone, sub, seller_id, created_at, status)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15) returning id`,
        [...values, u.userId, bakuNow(), u.role === "ADMIN" ? "ACTIVE" : "PENDING"],
      );
      saved = row.id;
      await q.query("update users set phone = $2 where id = $1 and phone is null", [u.userId, tel]);
    }
    // the author of a picture is never taken from the request, only from what is already stored
    for (const [position, address] of urls.entries()) {
      const p = before.find((b) => b.url === address);
      await q.query(
        `insert into listing_photos (${p ? "id, " : ""}listing_id, position, url, credit, credit_url) values (${p ? "$6, " : ""}$1, $2, $3, $4, $5)`,
        [saved, position, address, p?.credit ?? null, p?.creditUrl ?? null, ...(p ? [p.id] : [])],
      );
    }
    return saved;
  });
};

const setListingStatus: Handler<"setListingStatus"> = async (c, input) => {
  const u = me(c);
  const x = obj(input);
  const [adId, status] = [id(x.id), oneOf<ListingStatus>(x.status, ["ACTIVE", "SOLD", "HIDDEN"])];
  await write(async (q) => {
    const l = await ownAd(q, c, adId);
    // a seller cannot publish an ad that waits for approval or that a moderator has hidden
    if ((l.status === "HIDDEN" || l.status === "PENDING" || status === "HIDDEN") && u.role !== "ADMIN") no("FORBIDDEN");
    await q.query("update listings set status = $2 where id = $1", [adId, status]);
  });
  return null;
};

const deleteListing: Handler<"deleteListing"> = async (c, input) => {
  me(c);
  const adId = id(obj(input).id);
  await write(async (q) => {
    await ownAd(q, c, adId);
    // the row stays for its conversations and reports; cleanUploads() removes most of its photos later
    await q.query("update listings set deleted_at = $2 where id = $1", [adId, new Date()]);
    await q.query("delete from favourites where listing_id = $1", [adId]);
    await q.query("update videos set listing_id = null where listing_id = $1", [adId]);
  });
  return null;
};

const showPhone: Handler<"showPhone"> = async (c, input) => {
  const adId = id(obj(input).listingId);
  // enough for a buyer and for many people behind one mobile address, too few to copy the whole site
  byIp(c, "phone", 300, HOUR);
  if (c.session) byUser(c, "phone", 60, HOUR);
  const d = await db();
  if ((await visibleAd(d, c, adId)).status !== "ACTIVE") no("NOT_FOUND");
  return (await one<{ phone: string }>(d, "select phone from listings where id = $1", [adId])).phone;
};

/** Once per visitor in some hours, and never for the owner. The numbers reach the pages within a minute (snapshot.ts). */
async function count(c: Ctx, table: "listings" | "videos", input: unknown) {
  const x = id(obj(input).id);
  byIp(c, "view", 1000, 10 * MIN);
  const d = await db();
  const owner = table === "listings" ? (await visibleAd(d, c, x)).sellerId : (await visibleVideo(d, c, x)).userId;
  if (owner !== c.session?.userId && firstTime(`view:${table}:${x}:${c.ip}`, 6 * HOUR)) {
    await d.query(`update ${table} set views = views + 1 where id = $1`, [x]);
  }
  return null;
}
const countView: Handler<"countView"> = (c, input) => count(c, "listings", input);

const reportListing: Handler<"reportListing"> = async (c, input) => {
  const u = me(c);
  const x = obj(input);
  const [adId, reason] = [id(x.listingId), str(x.reason, 5, 1000)];
  byUser(c, "report", 20, HOUR);
  await write(async (q) => {
    await visibleAd(q, c, adId);
    await q.query("insert into reports (listing_id, reporter_id, reason, created_at) values ($1, $2, $3, $4)", [adId, u.userId, reason, bakuNow()]);
  });
  return null;
};

// ---- reviews ---------------------------------------------------------------------------------
const saveReview: Handler<"saveReview"> = async (c, input) => {
  const u = me(c);
  const x = obj(input);
  const [sellerId, rating, body] = [id(x.sellerId), int(x.rating, 1, 5), str(x.body, 3, 1000)];
  if (sellerId === u.userId) no("FORBIDDEN");
  byUser(c, "review", 30, HOUR);
  // also turns away blocked accounts and people who have nothing on the site
  if (!(await isPublicUser(sellerId))) no("NOT_FOUND");
  return write(async (q) => {
    const [r] = await q.query<{ id: number }>(
      `insert into reviews (seller_id, author_id, rating, body, created_at) values ($1, $2, $3, $4, $5)
       on conflict (seller_id, author_id) do update set rating = excluded.rating, body = excluded.body, created_at = excluded.created_at returning id`,
      [sellerId, u.userId, rating, body, bakuNow()],
    );
    return r.id;
  });
};
const deleteReview: Handler<"deleteReview"> = async (c, input) => {
  const u = me(c);
  const reviewId = id(obj(input).id);
  await write(async (q) => {
    const r = await one<{ author: number }>(q, "select author_id as author from reviews where id = $1", [reviewId]);
    if (r.author !== u.userId) admin(c);
    await q.query("delete from reviews where id = $1", [reviewId]);
  });
  return null;
};

// ---- videos ----------------------------------------------------------------------------------
const shareVideo: Handler<"shareVideo"> = async (c, input) => {
  const u = me(c);
  const x = obj(input);
  // SITE videos come only with the sample catalogue
  const kind = oneOf(x.kind, ["YOUTUBE", "FILE"] as const);
  const [title, about, adId] = [text(x.title, 1, 100), text(x.text, 0, 2000), optionalId(x.listingId)];
  const src = url(x.src, "VIDEO");
  const poster = x.poster === null ? null : url(x.poster);
  if (kind === "YOUTUBE" && !/^[\w-]{11}$/.test(src)) no("VIDEO");
  const still = kind === "YOUTUBE" && !!poster && poster.startsWith(`https://i.ytimg.com/vi/${src}/`) && /\/[a-z\d]+\.jpg$/.test(poster.slice(`https://i.ytimg.com/vi/${src}`.length)) && poster.split("/").length === 6;
  byUser(c, "video", 20, HOUR);
  return write(async (q) => {
    if (kind === "FILE") await ownFiles(q, c, [src], "video");
    if (poster && !still) await ownFiles(q, c, [poster], "image");
    if (adId) {
      const l = await one<Ad>(q, AD, [adId]);
      if (l.sellerId !== u.userId) no("FORBIDDEN");
      if (l.status !== "ACTIVE") no("INVALID");
    }
    const [v] = await q.query<{ id: number }>(
      "insert into videos (kind, src, poster, title, text, user_id, listing_id, created_at) values ($1, $2, $3, $4, $5, $6, $7, $8) returning id",
      [kind, src, poster, json(title), json(about), u.userId, adId, bakuNow()],
    );
    return v.id;
  });
};
const deleteVideo: Handler<"deleteVideo"> = async (c, input) => {
  const u = me(c);
  const videoId = id(obj(input).id);
  await write(async (q) => {
    const v = await one<{ userId: number; src: string; poster: string | null }>(q, `select user_id as "userId", src, poster from videos where id = $1 for update`, [videoId]);
    if (v.userId !== u.userId) admin(c);
    c.dropped.push(v.src, v.poster);
    await q.query("delete from videos where id = $1", [videoId]);
  });
  return null;
};
const hideVideo: Handler<"hideVideo"> = async (c, input) => {
  admin(c);
  const x = obj(input);
  const [videoId, hidden] = [id(x.id), bool(x.hidden)];
  await write((q) => one(q, "update videos set hidden = $2 where id = $1 returning id", [videoId, hidden]));
  return null;
};
const setVideoLike: Handler<"setVideoLike"> = async (c, input) => {
  const u = me(c);
  const x = obj(input);
  const [videoId, on] = [id(x.id), bool(x.on)];
  byUser(c, "like", 300, 10 * MIN);
  await (await db()).tx(async (q) => {
    if (!on) return q.query("delete from video_likes where user_id = $1 and video_id = $2", [u.userId, videoId]);
    await visibleVideo(q, c, videoId);
    return q.query("insert into video_likes (user_id, video_id) values ($1, $2) on conflict do nothing", [u.userId, videoId]);
  });
  return null;
};
const countVideoView: Handler<"countVideoView"> = (c, input) => count(c, "videos", input);
/** Like the others, but news has no owner: the admins who write it are not counted. */
const countNewsView: Handler<"countNewsView"> = async (c, input) => {
  const x = id(obj(input).id);
  byIp(c, "view", 1000, 10 * MIN);
  const d = await db();
  await one(d, "select 1 from news where id = $1 and published", [x]);
  if (c.session?.role !== "ADMIN" && firstTime(`view:news:${x}:${c.ip}`, 6 * HOUR)) await d.query("update news set views = views + 1 where id = $1", [x]);
  return null;
};
const commentVideo: Handler<"commentVideo"> = async (c, input) => {
  const u = me(c);
  const x = obj(input);
  const [videoId, body] = [id(x.id), str(x.body, 1, 1000)];
  byUser(c, "comment", 30, 10 * MIN);
  await write(async (q) => {
    await visibleVideo(q, c, videoId);
    await lockUser(q, u.userId);
    const { n } = await one<{ n: number }>(q, "select count(*)::int as n from video_comments where video_id = $1 and user_id = $2", [videoId, u.userId]);
    if (n >= 20) no("LIMIT");
    await q.query("insert into video_comments (video_id, user_id, body, created_at) values ($1, $2, $3, $4)", [videoId, u.userId, body, bakuNow()]);
  });
  return null;
};
const deleteVideoComment: Handler<"deleteVideoComment"> = async (c, input) => {
  const u = me(c);
  const x = obj(input);
  const [videoId, commentId] = [id(x.id), id(x.commentId)];
  await write(async (q) => {
    const m = await one<{ userId: number }>(q, `select user_id as "userId" from video_comments where id = $1 and video_id = $2`, [commentId, videoId]);
    if (m.userId !== u.userId) admin(c);
    await q.query("delete from video_comments where id = $1", [commentId]);
  });
  return null;
};

// ---- messages --------------------------------------------------------------------------------
async function say(q: Sql, chat: number, userId: number, body: string) {
  const [m] = await q.query<{ id: number }>("insert into messages (conversation_id, sender_id, body, created_at) values ($1, $2, $3, $4) returning id", [chat, userId, body, bakuNow()]);
  await seenUpTo(q, chat, userId, m.id);
}
const seenUpTo = (q: Sql, chat: number, userId: number, last: number) =>
  q.query(
    `insert into conversation_reads (conversation_id, user_id, message_id) values ($1, $2, $3)
     on conflict (conversation_id, user_id) do update set message_id = greatest(conversation_reads.message_id, excluded.message_id)`,
    [chat, userId, last],
  );
/** A conversation the viewer takes part in; not even an admin reads or writes in others. */
async function ownChat(q: Sql, c: Ctx, chat: number) {
  const u = me(c);
  const [row] = await q.query("select 1 from conversations where id = $1 and (buyer_id = $2 or seller_id = $2)", [chat, u.userId]);
  if (!row) no("FORBIDDEN");
}
const messageLimits = (c: Ctx) => {
  byUser(c, "message", 40, MIN);
  byUser(c, "message-day", 1000, 24 * HOUR);
};

/** Opens (or continues) the buyer's thread about an ad and sends the first message. */
const contactSeller: Handler<"contactSeller"> = async (c, input) => {
  const u = me(c);
  const x = obj(input);
  const [adId, body] = [id(x.listingId), str(x.body, 1, 1000)];
  messageLimits(c);
  return (await db()).tx(async (q) => {
    const l = await visibleAd(q, c, adId);
    if (l.sellerId === u.userId) no("FORBIDDEN");
    if (l.status !== "ACTIVE" || !l.shown) no("NOT_FOUND");
    // the empty update makes the row come back when the thread is already there
    const [chat] = await q.query<{ id: number }>(
      `insert into conversations (listing_id, buyer_id, seller_id) values ($1, $2, $3)
       on conflict (listing_id, buyer_id) do update set seller_id = conversations.seller_id returning id`,
      [adId, u.userId, l.sellerId],
    );
    await say(q, chat.id, u.userId, body);
    return chat.id;
  });
};
const sendMessage: Handler<"sendMessage"> = async (c, input) => {
  const u = me(c);
  const x = obj(input);
  const [chat, body] = [id(x.conversationId), str(x.body, 1, 1000)];
  messageLimits(c);
  await (await db()).tx(async (q) => {
    await ownChat(q, c, chat);
    await say(q, chat, u.userId, body);
  });
  return null;
};
const markRead: Handler<"markRead"> = async (c, input) => {
  const u = me(c);
  const chat = id(obj(input).conversationId);
  await (await db()).tx(async (q) => {
    await ownChat(q, c, chat);
    const [{ last }] = await q.query<{ last: number | null }>("select max(id) as last from messages where conversation_id = $1", [chat]);
    if (last) await seenUpTo(q, chat, u.userId, last);
  });
  return null;
};

// ---- admin -----------------------------------------------------------------------------------
const setVip: Handler<"setVip"> = async (c, input) => {
  admin(c);
  const x = obj(input);
  const [adId, vip] = [id(x.id), bool(x.vip)];
  await write((q) => one(q, "update listings set vip = $2 where id = $1 returning id", [adId, vip]));
  return null;
};
const patchUser: Handler<"patchUser"> = async (c, input) => {
  const u = admin(c);
  const x = obj(input);
  const userId = id(x.id);
  const enabled = x.enabled === undefined ? null : bool(x.enabled);
  const role = x.role === undefined ? null : oneOf(x.role, ["USER", "ADMIN"] as const);
  // nobody locks himself out, so one working admin always remains
  if (userId === u.userId && (enabled === false || role === "USER")) no("FORBIDDEN");
  await write(async (q) => {
    // two admins removing each other at the same moment: the second one waits here and is no admin any more
    const admins = await q.query<{ id: number }>("select id from users where role = 'ADMIN' and enabled order by id for update", []);
    if (!admins.some((a) => a.id === u.userId)) no("FORBIDDEN");
    await one(q, "update users set enabled = coalesce($2, enabled), role = coalesce($3, role) where id = $1 returning id", [userId, enabled, role]);
    if (enabled === false) await q.query("delete from sessions where user_id = $1", [userId]);
  });
  return null;
};
/** Without letters and digits that look alike; it is read out on the phone or copied. */
const LETTERS = "abcdefghjkmnpqrstuvwxyz23456789";
const newPassword = () => Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join("")).join("-");
const resetPassword: Handler<"resetPassword"> = async (c, input) => {
  const u = admin(c);
  const userId = id(obj(input).id);
  byUser(c, "reset", 30, HOUR);
  const fresh = newPassword();
  const hash = await hashPassword(fresh);
  await (await db()).tx(async (q) => {
    const x = await one<{ role: string; pass: string | null }>(q, "select role, pass from users where id = $1 for update", [userId]);
    // an admin's own way is changePassword; sample accounts have no password and must stay closed
    if (userId === u.userId || x.role === "ADMIN" || !x.pass) no("FORBIDDEN");
    await q.query("update users set pass = $2 where id = $1", [userId, hash]);
    await q.query("delete from sessions where user_id = $1", [userId]);
  });
  return fresh;
};
const saveCategory: Handler<"saveCategory"> = async (c, input) => {
  admin(c);
  const x = obj(input);
  const categoryId = optionalId(x.id);
  const slug = str(x.slug, 2, 60);
  if (!/^[a-z0-9-]+$/.test(slug)) no("INVALID");
  const icon = str(x.icon, 1, 30);
  if (!/^[a-zA-Z]+$/.test(icon)) no("INVALID");
  if (!Array.isArray(x.subs) || x.subs.length > 30) no("INVALID");
  const subs: Subcategory[] = (x.subs as unknown[]).map(obj).map((s) => ({ slug: str(s.slug, 2, 60), nameAz: str(s.nameAz, 1, 60), nameRu: str(s.nameRu, 1, 60), nameEn: str(s.nameEn, 1, 60) }));
  const slugs = subs.map((s) => s.slug);
  if (new Set(slugs).size !== slugs.length || slugs.some((s) => !/^[a-z0-9-]+$/.test(s))) no("INVALID");
  const values = [slug, str(x.nameAz, 1, 60), str(x.nameRu, 1, 60), str(x.nameEn, 1, 60), icon, int(x.sortOrder, 0, 100_000), bool(x.active), json(subs)];
  await write(async (q) => {
    const [taken] = await q.query("select 1 from categories where slug = $1 and id is distinct from $2::int", [slug, categoryId]);
    if (taken) no("SLUG_TAKEN");
    if (categoryId) {
      await one(q, "update categories set slug = $2, name_az = $3, name_ru = $4, name_en = $5, icon = $6, sort_order = $7, active = $8, subs = $9 where id = $1 returning id", [categoryId, ...values]);
      // ads of a subcategory that was removed stay in the category
      await q.query("update listings set sub = null where category_id = $1 and sub is not null and not (sub = any($2::text[]))", [categoryId, slugs]);
    } else await q.query("insert into categories (slug, name_az, name_ru, name_en, icon, sort_order, active, subs) values ($1, $2, $3, $4, $5, $6, $7, $8)", values);
  });
  return null;
};
const deleteCategory: Handler<"deleteCategory"> = async (c, input) => {
  admin(c);
  const categoryId = id(obj(input).id);
  await write(async (q) => {
    await one(q, "select id from categories where id = $1 for update", [categoryId]);
    const [used] = await q.query("select 1 from listings where category_id = $1 and deleted_at is null limit 1", [categoryId]);
    if (used) no("CATEGORY_IN_USE");
    await q.query("update listings set category_id = null, sub = null where category_id = $1", [categoryId]);
    await q.query("delete from categories where id = $1", [categoryId]);
  });
  return null;
};
const setReport: Handler<"setReport"> = async (c, input) => {
  admin(c);
  const x = obj(input);
  const [reportId, status] = [id(x.id), oneOf<ReportStatus>(x.status, ["OPEN", "RESOLVED", "DISMISSED"])];
  await write((q) => one(q, "update reports set status = $2 where id = $1 returning id", [reportId, status]));
  return null;
};
const saveNews: Handler<"saveNews"> = async (c, input) => {
  admin(c);
  const x = obj(input);
  const [newsId, topic, title, body, published] = [optionalId(x.id), oneOf(x.topic, NEWS_TOPICS), text(x.title, 1, 140), text(x.body, 1, 10_000), bool(x.published)];
  const photo = x.photo === null ? null : url(obj(x.photo).url);
  await write(async (q) => {
    const old = newsId ? await one<{ url: string | null; credit: string | null; creditUrl: string | null }>(q, `select photo_url as url, photo_credit as credit, photo_credit_url as "creditUrl" from news where id = $1 for update`, [newsId]) : null;
    if (photo) await ownFiles(q, c, [photo], "image", [old?.url ?? null]);
    if (old && old.url !== photo) c.dropped.push(old.url);
    const same = !!old && old.url === photo;
    const values = [topic, json(title), json(body), photo, same ? old.credit : null, same ? old.creditUrl : null, published];
    if (newsId) await q.query("update news set topic = $2, title = $3, body = $4, photo_url = $5, photo_credit = $6, photo_credit_url = $7, published = $8 where id = $1", [newsId, ...values]);
    else await q.query("insert into news (topic, title, body, photo_url, photo_credit, photo_credit_url, published, created_at) values ($1, $2, $3, $4, $5, $6, $7, $8)", [...values, bakuNow()]);
  });
  return null;
};
const deleteNews: Handler<"deleteNews"> = async (c, input) => {
  admin(c);
  const newsId = id(obj(input).id);
  await write(async (q) => c.dropped.push((await one<{ url: string | null }>(q, "delete from news where id = $1 returning photo_url as url", [newsId])).url));
  return null;
};
const savePromo: Handler<"savePromo"> = async (c, input) => {
  admin(c);
  const x = obj(input);
  const [promoId, title, about, active] = [optionalId(x.id), text(x.title, 1, 80), text(x.text, 0, 200), bool(x.active)];
  const places = Array.isArray(x.places) ? [...new Set(x.places.map((p) => oneOf(p, PROMO_PLACES)))] : no("INVALID");
  if (!places.length) no("PLACE");
  const link = str(x.link, 0, 500);
  if (!isPromoLink(link)) no("LINK");
  const photo = x.photo === null ? null : url(x.photo);
  await write(async (q) => {
    const old = promoId ? await one<{ photo: string | null }>(q, "select photo from promos where id = $1 for update", [promoId]) : null;
    if (photo) await ownFiles(q, c, [photo], "image", [old?.photo ?? null]);
    if (old && old.photo !== photo) c.dropped.push(old.photo);
    const values = [json(title), json(about), link, photo, places, active];
    if (promoId) await q.query("update promos set title = $2, text = $3, link = $4, photo = $5, places = $6, active = $7 where id = $1", [promoId, ...values]);
    else await q.query("insert into promos (title, text, link, photo, places, active, position) values ($1, $2, $3, $4, $5, $6, (select coalesce(max(position), 0) + 1 from promos))", values);
  });
  return null;
};
const raisePromo: Handler<"raisePromo"> = async (c, input) => {
  admin(c);
  const promoId = id(obj(input).id);
  await write(async (q) => {
    const order = (await q.query<{ id: number }>("select id from promos order by position, id for update")).map((p) => p.id);
    const i = order.indexOf(promoId);
    if (i < 0) no("NOT_FOUND");
    if (i > 0) [order[i - 1], order[i]] = [order[i], order[i - 1]];
    await q.query("update promos p set position = x.n from unnest($1::int[]) with ordinality as x (id, n) where x.id = p.id", [order]);
  });
  return null;
};
const deletePromo: Handler<"deletePromo"> = async (c, input) => {
  admin(c);
  const promoId = id(obj(input).id);
  await write(async (q) => c.dropped.push((await one<{ photo: string | null }>(q, "delete from promos where id = $1 returning photo", [promoId])).photo));
  return null;
};

export const ACTIONS: { [N in ActionName]: Handler<N> } = {
  register, login, keepGuest, logout, updateProfile, changePassword, setFav, saveListing, setListingStatus, deleteListing, showPhone, countView, reportListing, saveReview, deleteReview, shareVideo, deleteVideo,
  hideVideo, setVideoLike, countVideoView, countNewsView, commentVideo, deleteVideoComment, contactSeller, sendMessage, markRead, setVip, patchUser, resetPassword, saveCategory, deleteCategory, setReport, saveNews, deleteNews,
  savePromo, deletePromo, raisePromo,
};
