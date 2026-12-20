"use client";

import { useSyncExternalStore } from "react";
import { seedDb } from "./catalog";
import { isPromoLink, newsOf, promosOf } from "./feed";
import { nowLocal } from "./format";
import type { Category, Db, Listing, ListingInput, ListingStatus, News, Promo, ReportStatus, User, Video } from "./types";
import { clearVideoFiles, dropVideoFile } from "./video-file";
import { videosOf } from "./videos";

/*
 * The demo has no server: everything a visitor does (ads, messages, favourites, admin changes) is kept in this
 * browser's localStorage. All writes go through the functions below, so a real API can replace this one file.
 */
const KEY = "satis.db";
export const DEMO_PASSWORD = "demo1234";

export type ErrorCode = "BAD_CREDENTIALS" | "EMAIL_TAKEN" | "BLOCKED" | "FORBIDDEN" | "STORAGE_FULL" | "CATEGORY_IN_USE" | "SLUG_TAKEN" | "LINK";
export class AppError extends Error {
  constructor(public code: ErrorCode) {
    super(code);
  }
}

let db: Db | null = null;
const listeners = new Set<() => void>();

function read(): Db {
  try {
    const saved = JSON.parse(window.localStorage.getItem(KEY) ?? "null") as Db | null;
    if (saved?.version === seedDb.version) return saved;
  } catch {
    /* blocked or damaged storage: start from the seed */
  }
  return seedDb;
}
export function getDb(): Db {
  return (db ??= read());
}
function commit(next: Db) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch (e) {
    // full storage must not look like a successful save; blocked storage just means "this tab only"
    if (e instanceof DOMException && e.name === "QuotaExceededError") throw new AppError("STORAGE_FULL");
  }
  db = next;
  listeners.forEach((l) => l());
}
function subscribe(fn: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY && e.key !== null) return;
    db = read();
    fn();
  };
  listeners.add(fn);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", onStorage);
  };
}

export const useDb = () => useSyncExternalStore(subscribe, getDb, () => seedDb);
const noop = () => () => {};
/** false during server render and hydration, true once the browser's own data is in use */
export const useReady = () => useSyncExternalStore(noop, () => true, () => false);

const nextId = (xs: { id: number }[]) => xs.reduce((m, x) => Math.max(m, x.id), 0) + 1;
const me = () => {
  const d = getDb();
  const u = d.users.find((x) => x.id === d.session);
  if (!u) throw new AppError("FORBIDDEN");
  return u;
};
const admin = () => {
  if (me().role !== "ADMIN") throw new AppError("FORBIDDEN");
};
const patch = <T extends { id: number }>(xs: T[], id: number, p: Partial<NoInfer<T>>) => xs.map((x) => (x.id === id ? { ...x, ...p } : x));

// ---- accounts ------------------------------------------------------------------------------
const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
async function hashPassword(password: string, salt: string) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  return hex(new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode(salt), iterations: 100_000 }, key, 256)));
}

/** Signs in and moves the hearts and video likes collected as a guest to the account. */
function open(d: Db, user: User): User {
  if (!user.enabled) throw new AppError("BLOCKED");
  const merge = ({ "0": guest = [], ...rest }: Record<string, number[]>) => ({ ...rest, [user.id]: [...new Set([...(rest[user.id] ?? []), ...guest])] });
  commit({ ...d, session: user.id, favs: merge(d.favs), videoLikes: merge(d.videoLikes ?? {}) });
  return user;
}
export async function login(email: string, password: string): Promise<User> {
  const u = getDb().users.find((x) => x.email === email.trim().toLowerCase());
  const ok = u && (u.demo ? password === DEMO_PASSWORD : u.pass && u.pass.hash === (await hashPassword(password, u.pass.salt)));
  if (!u || !ok) throw new AppError("BAD_CREDENTIALS");
  return open(getDb(), u);
}
export async function register(input: { name: string; email: string; password: string; phone: string; city: string }): Promise<User> {
  const email = input.email.trim().toLowerCase();
  if (getDb().users.some((u) => u.email === email)) throw new AppError("EMAIL_TAKEN");
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  const hash = await hashPassword(input.password, salt);
  const d = getDb();
  const user: User = { id: nextId(d.users), name: input.name.trim(), email, role: "USER", city: input.city, phone: input.phone, bio: null, joinedAt: nowLocal(), enabled: true, pass: { hash, salt } };
  return open({ ...d, users: [...d.users, user] }, user);
}
export const logout = () => commit({ ...getDb(), session: null });
export function updateProfile(p: Pick<User, "name" | "city" | "phone" | "bio">) {
  const u = me();
  commit({ ...getDb(), users: patch(getDb().users, u.id, p) });
}

// ---- favourites (work without an account) --------------------------------------------------
export function toggleFav(listingId: number): boolean {
  const d = getDb();
  const k = String(d.session ?? 0);
  const cur = d.favs[k] ?? [];
  const add = !cur.includes(listingId);
  commit({ ...d, favs: { ...d.favs, [k]: add ? [listingId, ...cur] : cur.filter((x) => x !== listingId) } });
  return add;
}

// ---- listings ------------------------------------------------------------------------------
function own(id: number): Listing {
  const u = me();
  const l = getDb().listings.find((x) => x.id === id);
  if (!l || (l.sellerId !== u.id && u.role !== "ADMIN")) throw new AppError("FORBIDDEN");
  return l;
}
export function saveListing(input: ListingInput, id?: number): number {
  const d = getDb();
  if (id) {
    own(id);
    commit({ ...d, listings: patch(d.listings, id, input) });
    return id;
  }
  const u = me();
  const l: Listing = { ...input, id: nextId(d.listings), sellerId: u.id, status: "ACTIVE", vip: false, views: 0, createdAt: nowLocal() };
  commit({ ...d, listings: [...d.listings, l], users: u.phone ? d.users : patch(d.users, u.id, { phone: input.phone }) });
  return l.id;
}
export function setListingStatus(id: number, status: ListingStatus) {
  const l = own(id);
  // a seller cannot bring back an ad that a moderator has hidden
  if (l.status === "HIDDEN" || status === "HIDDEN") admin();
  commit({ ...getDb(), listings: patch(getDb().listings, id, { status }) });
}
export function deleteListing(id: number) {
  own(id);
  const d = getDb();
  commit({
    ...d,
    listings: d.listings.filter((l) => l.id !== id),
    conversations: d.conversations.filter((c) => c.listingId !== id),
    reports: d.reports.filter((r) => r.listingId !== id),
    seen: d.seen?.filter((x) => x !== id),
    videos: d.videos?.map((v) => (v.listingId === id ? { ...v, listingId: null } : v)),
    favs: Object.fromEntries(Object.entries(d.favs).map(([k, v]) => [k, v.filter((x) => x !== id)])),
  });
}
export function countView(id: number) {
  const d = getDb();
  const l = d.listings.find((x) => x.id === id);
  if (!l || l.sellerId === d.session) return;
  try {
    commit({ ...d, listings: patch(d.listings, id, { views: l.views + 1 }), seen: [...new Set([...(d.seen ?? []), id])] });
  } catch {
    /* a full storage must not break reading an ad */
  }
}
export function reportListing(listingId: number, reason: string) {
  const u = me();
  const d = getDb();
  commit({ ...d, reports: [...d.reports, { id: nextId(d.reports), listingId, reporterId: u.id, reason, status: "OPEN", createdAt: nowLocal() }] });
}

// ---- videos --------------------------------------------------------------------------------
export type VideoInput = Pick<Video, "kind" | "src" | "poster" | "title" | "text" | "listingId">;
export function shareVideo(input: VideoInput): number {
  const u = me();
  const videos = videosOf(getDb());
  const id = nextId(videos);
  commit({ ...getDb(), videos: [...videos, { ...input, id, credit: null, userId: u.id, hidden: false, views: 0, comments: [], createdAt: nowLocal() }] });
  return id;
}
export function deleteVideo(id: number) {
  const d = getDb();
  const v = videosOf(d).find((x) => x.id === id);
  if (!v) return;
  if (v.userId !== me().id) admin();
  commit({
    ...d,
    videos: videosOf(d).filter((x) => x.id !== id),
    videoLikes: Object.fromEntries(Object.entries(d.videoLikes ?? {}).map(([k, ids]) => [k, ids.filter((x) => x !== id)])),
  });
  if (v.kind === "FILE") void dropVideoFile(v.src);
}
export function hideVideo(id: number, hidden: boolean) {
  admin();
  commit({ ...getDb(), videos: patch(videosOf(getDb()), id, { hidden }) });
}
/** Works without an account, like the hearts on ads. */
export function toggleVideoLike(id: number) {
  const d = getDb();
  const k = String(d.session ?? 0);
  const cur = d.videoLikes?.[k] ?? [];
  commit({ ...d, videoLikes: { ...d.videoLikes, [k]: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] } });
}
export function countVideoView(id: number) {
  const d = getDb();
  const v = videosOf(d).find((x) => x.id === id);
  if (!v || v.userId === d.session) return;
  try {
    commit({ ...d, videos: patch(videosOf(d), id, { views: v.views + 1 }) });
  } catch {
    /* a full storage must not break watching */
  }
}
export function commentVideo(id: number, body: string) {
  const u = me();
  const v = videosOf(getDb()).find((x) => x.id === id);
  if (!v) return;
  commit({ ...getDb(), videos: patch(videosOf(getDb()), id, { comments: [...v.comments, { id: nextId(v.comments), userId: u.id, body, createdAt: nowLocal() }] }) });
}
export function deleteVideoComment(id: number, commentId: number) {
  const v = videosOf(getDb()).find((x) => x.id === id);
  const c = v?.comments.find((x) => x.id === commentId);
  if (!v || !c) return;
  if (c.userId !== me().id) admin();
  commit({ ...getDb(), videos: patch(videosOf(getDb()), id, { comments: v.comments.filter((x) => x.id !== commentId) }) });
}

// ---- messages ------------------------------------------------------------------------------
export function sendMessage(conversationId: number, body: string) {
  const u = me();
  const d = getDb();
  const c = d.conversations.find((x) => x.id === conversationId);
  if (!c || (c.buyerId !== u.id && c.sellerId !== u.id)) throw new AppError("FORBIDDEN");
  const id = nextId(c.messages);
  commit({ ...d, conversations: patch(d.conversations, c.id, { messages: [...c.messages, { id, senderId: u.id, body, createdAt: nowLocal() }], readBy: { ...c.readBy, [u.id]: id } }) });
}
/** Opens (or continues) the buyer's thread about an ad and sends the first message. */
export function contactSeller(listing: Listing, body: string): number {
  const u = me();
  const d = getDb();
  let c = d.conversations.find((x) => x.listingId === listing.id && x.buyerId === u.id);
  if (!c) {
    c = { id: nextId(d.conversations), listingId: listing.id, buyerId: u.id, sellerId: listing.sellerId, messages: [], readBy: {} };
    commit({ ...d, conversations: [...d.conversations, c] });
  }
  sendMessage(c.id, body);
  return c.id;
}
export function markRead(conversationId: number) {
  const d = getDb();
  const c = d.conversations.find((x) => x.id === conversationId);
  const last = c?.messages.at(-1)?.id ?? 0;
  if (!c || d.session === null || (c.readBy[d.session] ?? 0) >= last) return;
  commit({ ...d, conversations: patch(d.conversations, c.id, { readBy: { ...c.readBy, [d.session]: last } }) });
}

// ---- admin ---------------------------------------------------------------------------------
export function setVip(id: number, vip: boolean) {
  admin();
  commit({ ...getDb(), listings: patch(getDb().listings, id, { vip }) });
}
export function patchUser(id: number, p: Partial<Pick<User, "enabled" | "role">>) {
  admin();
  commit({ ...getDb(), users: patch(getDb().users, id, p) });
}
export function saveCategory(c: Omit<Category, "id"> & { id?: number }) {
  admin();
  const d = getDb();
  if (d.categories.some((x) => x.slug === c.slug && x.id !== c.id)) throw new AppError("SLUG_TAKEN");
  const { id, ...rest } = c;
  commit({ ...d, categories: id ? patch(d.categories, id, rest) : [...d.categories, { ...rest, id: nextId(d.categories) }] });
}
export function deleteCategory(id: number) {
  admin();
  const d = getDb();
  if (d.listings.some((l) => l.categoryId === id)) throw new AppError("CATEGORY_IN_USE");
  commit({ ...d, categories: d.categories.filter((c) => c.id !== id) });
}
export function setReport(id: number, status: ReportStatus) {
  admin();
  commit({ ...getDb(), reports: patch(getDb().reports, id, { status }) });
}
export type NewsInput = Omit<News, "id" | "createdAt"> & { id?: number };
export function saveNews({ id, ...n }: NewsInput) {
  admin();
  const news = newsOf(getDb());
  commit({ ...getDb(), news: id ? patch(news, id, n) : [...news, { ...n, id: nextId(news), createdAt: nowLocal() }] });
}
export function deleteNews(id: number) {
  admin();
  commit({ ...getDb(), news: newsOf(getDb()).filter((n) => n.id !== id) });
}
export type PromoInput = Omit<Promo, "id"> & { id?: number };
export function savePromo({ id, ...input }: PromoInput) {
  admin();
  const p = { ...input, link: input.link.trim() };
  if (!isPromoLink(p.link)) throw new AppError("LINK");
  const promos = promosOf(getDb());
  commit({ ...getDb(), promos: id ? patch(promos, id, p) : [...promos, { ...p, id: nextId(promos) }] });
}
export function deletePromo(id: number) {
  admin();
  commit({ ...getDb(), promos: promosOf(getDb()).filter((p) => p.id !== id) });
}
/** Back to the starting data, still signed in as the same demo admin. */
export function resetDemo() {
  admin();
  const session = getDb().session;
  void clearVideoFiles();
  commit({ ...seedDb, session: seedDb.users.some((u) => u.id === session) ? session : null });
}
