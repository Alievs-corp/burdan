"use client";

import { createContext, useContext, useEffect, useSyncExternalStore, type ReactNode } from "react";
import type { ActionName, Actions, CategoryInput, Guest, NewsInput, PromoInput, QuietName, VideoInput } from "./actions";
import { AppError, ERROR_CODES, type ErrorCode } from "./errors";
import type { Db, Listing, ListingInput, ListingStatus, ReportStatus, User } from "./types";

export type { NewsInput, PromoInput, VideoInput } from "./actions";
export { AppError } from "./errors";

/*
 * The browser's copy of what the server lets this viewer see. Every change goes to the server first; its answer
 * replaces the copy. Only a guest's hearts and the list of opened ads stay in localStorage.
 */
const KEY = "burdan.guest";
const POLL_MS = 20_000;
type Local = Guest & { seen: number[] };
const EMPTY: Local = { favs: [], videoLikes: [], seen: [] };

let server: Db | null = null;
let local: Local = EMPTY;
let merged: Db | null = null;
/** grows with every change, so that a slow refresh cannot undo a newer answer */
let turn = 0;
const listeners = new Set<() => void>();

function readLocal(): Local {
  try {
    const x = JSON.parse(window.localStorage.getItem(KEY) ?? "null") as Partial<Local> | null;
    const ids = (v: unknown) => (Array.isArray(v) ? v.filter((n): n is number => Number.isInteger(n)) : []);
    return { favs: ids(x?.favs), videoLikes: ids(x?.videoLikes), seen: ids(x?.seen) };
  } catch {
    return EMPTY;
  }
}
function saveLocal(p: Partial<Local>) {
  local = { ...local, ...p };
  try {
    window.localStorage.setItem(KEY, JSON.stringify(local));
  } catch {
    /* blocked storage: remembered in this tab only */
  }
  publish();
}
function merge(d: Db): Db {
  if (d.session !== null) return { ...d, seen: local.seen };
  const liked = new Set(local.videoLikes);
  return { ...d, favs: local.favs, seen: local.seen, videoLikes: local.videoLikes, videos: d.videos.map((v) => (liked.has(v.id) ? { ...v, likes: v.likes + 1 } : v)) };
}
function publish() {
  merged = server && merge(server);
  listeners.forEach((l) => l());
}
function adopt(next: Db) {
  turn++;
  server = next;
  publish();
}

async function read(res: Response) {
  const body = (await res.json().catch(() => null)) as { error?: string } | null;
  if (res.ok && body) return body;
  const code = ERROR_CODES.find((c) => c === body?.error);
  throw new AppError((code ?? (res.status === 413 ? "STORAGE_FULL" : "UNKNOWN")) as ErrorCode);
}
const offline = () => {
  throw new AppError("NETWORK");
};
async function send<N extends ActionName>(name: N, input: Actions[N][0]) {
  const res = await fetch("/api/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, input }) }).catch(offline);
  return (await read(res).catch(async (e) => {
    // the session has ended: stop looking signed in
    if (e instanceof AppError && (e.code === "LOGIN_REQUIRED" || e.code === "BLOCKED") && server?.session != null) await refresh(true);
    throw e;
  })) as unknown as { result: Actions[N][1]; db: Db };
}
async function call<N extends Exclude<ActionName, QuietName>>(name: N, input: Actions[N][0]): Promise<Actions[N][1]> {
  turn++;
  const mine = turn;
  const { result, db } = await send(name, input);
  if (mine === turn) adopt(db);
  // another change overlapped with this one: ask for the state after both
  else await refresh(true);
  return result;
}
/** For the actions that are answered without a Db: `change` corrects the copy here. */
async function quiet<N extends QuietName>(name: N, input: Actions[N][0], change?: (d: Db) => Db): Promise<Actions[N][1]> {
  const { result } = await send(name, input);
  if (change && server) adopt(change(server));
  return result;
}
export async function refresh(force = false): Promise<void> {
  const mine = turn;
  try {
    const res = await fetch(`/api/state${server && !force ? `?v=${encodeURIComponent(server.version)}` : ""}`, { cache: "no-store" });
    if (res.status === 204 || !res.ok) return;
    const db = (await res.json()) as Db;
    if (mine === turn) adopt(db);
    // somebody waits for this answer, and the change that came between may bring no Db of its own
    else if (force) await refresh(true);
  } catch {
    /* offline: keep what is on the screen, the next refresh tries again */
  }
}

const InitialDb = createContext<Db | null>(null);
function start(initial: Db) {
  if (typeof window === "undefined" || server) return;
  server = initial;
  local = readLocal();
  merged = merge(initial);
}
/** `initial` is rendered into the page by the server (app/[locale]/layout.tsx). */
export function StoreProvider({ initial, children }: { initial: Db; children: ReactNode }) {
  start(initial);
  useEffect(() => {
    const visible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key !== KEY && e.key !== null) return;
      local = readLocal();
      publish();
    };
    const timer = setInterval(() => {
      if (server?.session != null) visible();
    }, POLL_MS);
    // hearts collected before "Continue with Google"; the other ways to sign in send them along
    if (server?.session != null && (local.favs.length || local.videoLikes.length)) {
      const sent = guest();
      void call("keepGuest", { guest: sent }).then(() => saveLocal({ favs: [], videoLikes: [] }), () => {});
    }
    document.addEventListener("visibilitychange", visible);
    window.addEventListener("storage", onStorage);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("storage", onStorage);
    };
  }, []);
  return <InitialDb.Provider value={initial}>{children}</InitialDb.Provider>;
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}
export function useDb(): Db {
  const initial = useContext(InitialDb);
  if (!initial) throw new Error("StoreProvider is missing");
  return useSyncExternalStore(subscribe, () => merged ?? initial, () => initial);
}
const noop = () => () => {};
/** false during server render and hydration, true once this browser's own data is in use */
export const useReady = () => useSyncExternalStore(noop, () => true, () => false);

// ---- accounts ------------------------------------------------------------------------------
const guest = (): Guest => ({ favs: local.favs, videoLikes: local.videoLikes });
async function enter(id: Promise<number>): Promise<User> {
  const mine = await id;
  saveLocal({ favs: [], videoLikes: [] });
  const user = server?.users.find((u) => u.id === mine);
  if (!user) throw new AppError("UNKNOWN");
  return user;
}
export const login = (email: string, password: string) => enter(call("login", { email, password, guest: guest() }));
export const register = (p: { name: string; email: string; password: string; phone: string; city: string }) => enter(call("register", { ...p, guest: guest() }));
export const logout = () => call("logout", null);
export const updateProfile = (p: Pick<User, "name" | "city" | "phone" | "bio">) => call("updateProfile", p);
export const changePassword = (current: string, next: string) => call("changePassword", { current, next });

// ---- favourites and likes work without an account ------------------------------------------
const toggled = (xs: number[], id: number) => (xs.includes(id) ? xs.filter((x) => x !== id) : [id, ...xs]);
export async function toggleFav(listingId: number): Promise<boolean> {
  const on = !merged?.favs.includes(listingId);
  if (server?.session != null) await quiet("setFav", { listingId, on }, (d) => (d.favs.includes(listingId) === on ? d : { ...d, favs: toggled(d.favs, listingId), listings: d.listings.map((l) => (l.id === listingId ? { ...l, saves: Math.max(0, l.saves + (on ? 1 : -1)) } : l)) }));
  else saveLocal({ favs: toggled(local.favs, listingId) });
  return on;
}
export async function toggleVideoLike(id: number) {
  const on = !merged?.videoLikes.includes(id);
  if (server?.session != null) await quiet("setVideoLike", { id, on }, (d) => (d.videoLikes.includes(id) === on ? d : { ...d, videoLikes: toggled(d.videoLikes, id), videos: d.videos.map((v) => (v.id === id ? { ...v, likes: Math.max(0, v.likes + (on ? 1 : -1)) } : v)) }));
  else saveLocal({ videoLikes: toggled(local.videoLikes, id) });
}

// ---- listings ------------------------------------------------------------------------------
export const saveListing = (listing: ListingInput, id?: number) => call("saveListing", { id, listing });
export const setListingStatus = (id: number, status: ListingStatus) => call("setListingStatus", { id, status });
export const deleteListing = (id: number) => call("deleteListing", { id });
export function countView(id: number) {
  if (local.seen.includes(id) || !server?.listings.some((l) => l.id === id)) return;
  saveLocal({ seen: [id, ...local.seen].slice(0, 2000) });
  quiet("countView", { id }).catch(() => {});
}
/** The phone of an ad; the server counts how many a visitor asks for. */
export const showPhone = (listingId: number) => quiet("showPhone", { listingId });
export const reportListing = (listingId: number, reason: string) => call("reportListing", { listingId, reason });
export const saveReview = (sellerId: number, rating: number, body: string) => call("saveReview", { sellerId, rating, body });
export const deleteReview = (id: number) => call("deleteReview", { id });

// ---- videos --------------------------------------------------------------------------------
const watched = new Set<number>();
export const shareVideo = (input: VideoInput) => call("shareVideo", input);
export const deleteVideo = (id: number) => call("deleteVideo", { id });
export const hideVideo = (id: number, hidden: boolean) => call("hideVideo", { id, hidden });
export function countVideoView(id: number) {
  if (watched.has(id)) return;
  watched.add(id);
  quiet("countVideoView", { id }).catch(() => {});
}
const readNews = new Set<number>();
export function countNewsView(id: number) {
  if (readNews.has(id)) return;
  readNews.add(id);
  quiet("countNewsView", { id }).catch(() => {});
}
export const commentVideo = (id: number, body: string) => call("commentVideo", { id, body });
export const deleteVideoComment = (id: number, commentId: number) => call("deleteVideoComment", { id, commentId });

// ---- messages ------------------------------------------------------------------------------
export const contactSeller = (listing: Listing, body: string) => call("contactSeller", { listingId: listing.id, body });
export const sendMessage = (conversationId: number, body: string) => call("sendMessage", { conversationId, body });
export const markRead = (conversationId: number) => call("markRead", { conversationId });

// ---- admin ---------------------------------------------------------------------------------
export const setVip = (id: number, vip: boolean) => call("setVip", { id, vip });
export const patchUser = (id: number, p: { enabled?: boolean; role?: User["role"] }) => call("patchUser", { id, ...p });
/** Returns the new password. It cannot be shown again. */
export const resetPassword = (id: number) => call("resetPassword", { id });
export const saveCategory = (c: CategoryInput) => call("saveCategory", c);
export const deleteCategory = (id: number) => call("deleteCategory", { id });
export const setReport = (id: number, status: ReportStatus) => call("setReport", { id, status });
export const saveNews = (n: NewsInput) => call("saveNews", n);
export const deleteNews = (id: number) => call("deleteNews", { id });
export const savePromo = (p: PromoInput) => call("savePromo", p);
export const deletePromo = (id: number) => call("deletePromo", { id });
export const raisePromo = (id: number) => call("raisePromo", { id });
