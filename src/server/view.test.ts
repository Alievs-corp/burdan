import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { GET as health } from "@/app/api/health/route";
import { GET as llms } from "@/app/llms.txt/route";
import sitemap from "@/app/sitemap";
import { search } from "@/lib/catalog";
import { closeDb, db } from "./db";
import { MIGRATIONS } from "./schema";
import { forgetSnapshot, refreshCounters } from "./snapshot";
import { boss, Browser, fresh, join, listing, photo } from "./test-kit";
import { getListingDetail, getPublicDb, getViewerDb } from "./view";

let cookie: string | null = null;
vi.mock("next/headers", () => ({ cookies: async () => ({ get: (name: string) => (name === "burdan_session" && cookie ? { name, value: cookie } : undefined) }) }));
vi.mock("next/server", () => ({ connection: async () => {} }));

vi.setConfig({ testTimeout: 30_000 });
let env: Awaited<ReturnType<typeof fresh>>;
let a: Browser, b: Browser, admin: Browser;
beforeAll(async () => {
  env = await fresh();
  [a, b, admin] = [await join("Aida Bir"), await join("Bəhruz İki"), await boss()];
}, 240_000);
afterAll(() => env.close());

describe("a new database", () => {
  it("holds the samples, without an admin account from the repository and without conversations", async () => {
    const d = await admin.db();
    expect([d.listings.length, d.categories.length, d.news.length, d.promos.length, d.videos.length]).toEqual([48, 10, 3, 1, 6]);
    expect([d.conversations, d.reports, d.reviews]).toEqual([[], [], []]);
    expect(d.users.filter((u) => u.role === "ADMIN").map((u) => u.email)).toEqual(["boss@burdan.test"]);
    expect(await (await db()).query("select email from users where pass is not null and email like '%.example'")).toEqual([]);
    // the sequences go on after the samples
    expect(a.id).toBeGreaterThan(8);
    expect((await a.ok("saveListing", { listing: listing() })).result).toBe(1049);
  });
});

describe("privacy", () => {
  it("the guest's data has no e-mail, password, private phone, message or report in it", async () => {
    await b.ok("contactSeller", { listingId: 1049, body: "çox gizli söz" });
    await b.ok("reportListing", { listingId: 1049, reason: "gizli şikayət" });
    await b.ok("updateProfile", { name: "Bəhruz İki", city: "Bakı", phone: "0709998877", bio: null });
    await b.ok("commentVideo", { id: 1, body: "açıq şərh" });
    const guest = await (await new Browser().state()).text();
    expect(guest).toContain("açıq şərh");
    for (const s of ["mail.test", "burdan.test", "@burdan.example", "scrypt", "pass", "çox gizli", "gizli şikayət", "+994 70 999 88 77", "tokenHash"]) expect([s, guest.includes(s)]).toEqual([s, false]);
    // somebody who has only an account is on no page
    await join("Görünməz Adam");
    expect(await (await new Browser().state()).text()).not.toContain("Görünməz");
  });

  it("another user sees nothing more than a guest, except his own things", async () => {
    const d = await a.db();
    const guest = await new Browser().db();
    const others = (x: typeof d) => x.listings.filter((l) => l.sellerId !== a.id);
    expect({ ...d, users: [], version: "", session: null, conversations: [], listings: others(d) }).toEqual({ ...guest, users: [], version: "", listings: others(guest) });
    expect(d.users.filter((u) => u.email).map((u) => u.id)).toEqual([a.id]);
    expect(d.users.filter((u) => u.phone).map((u) => u.id)).toEqual([a.id]);
    expect(d.reports).toEqual([]);
  });

  it("an admin sees accounts and reports, but not other people's messages", async () => {
    const d = await admin.db();
    expect(d.users.find((u) => u.id === b.id)).toMatchObject({ email: expect.stringContaining("@mail.test"), phone: "+994 70 999 88 77" });
    expect(d.reports).toHaveLength(1);
    expect(d.conversations).toEqual([]);
    expect(JSON.stringify(d)).not.toContain("scrypt");
  });
});

describe("version", () => {
  it("answers 204 until something changes", async () => {
    const first = await a.db();
    const same = await a.state(first.version);
    expect(same.status).toBe(204);
    expect(same.headers.get("cache-control")).toBe("private, no-store");
    // a message to this user changes only his copy
    const g = await new Browser().db();
    await b.ok("contactSeller", { listingId: 1049, body: "Yenə mən" });
    expect((await new Browser().state(g.version)).status).toBe(204);
    const next = await a.state(first.version);
    expect(next.status).toBe(200);
    expect(((await next.json()) as { version: string }).version).not.toBe(first.version);
    await b.ok("commentVideo", { id: 1, body: "yeni şərh" });
    expect((await new Browser().state(g.version)).status).toBe(200);
  });
});

describe("the shared copy", () => {
  it("does not change its version or read everything again for views, likes and hearts", async () => {
    const [g, mine, all] = [await new Browser().db(), await b.db(), await admin.db()];
    const spy = vi.spyOn(await db(), "tx");
    await b.ok("countView", { id: 1049 });
    await b.ok("countVideoView", { id: 1 });
    await b.ok("setFav", { listingId: 1049, on: true });
    await b.ok("setVideoLike", { id: 1, on: true });
    spy.mockClear();
    expect((await new Browser().state(g.version)).status).toBe(204);
    expect((await b.state(mine.version)).status).toBe(204);
    expect((await admin.state(all.version)).status).toBe(204);
    // a full reading is the only thing that needs a transaction here
    expect(spy).not.toHaveBeenCalled();
    await refreshCounters();
    const after = await new Browser().db();
    expect(after.version).toBe(g.version);
    expect(after.listings.find((l) => l.id === 1049)).toMatchObject({ views: 1, saves: 1 });
    expect(after.videos.find((v) => v.id === 1)).toMatchObject({ views: 1, likes: 1 });
    expect(await b.db()).toMatchObject({ favs: [1049], videoLikes: [1] });
    spy.mockRestore();
  });

  it("brings the counters up to date by itself after a minute", async () => {
    await a.ok("setVideoLike", { id: 1, on: true });
    const likes = async () => (await new Browser().db()).videos.find((v) => v.id === 1)!.likes;
    expect(await likes()).toBe(1);
    (globalThis as unknown as { burdanRaw: { countedAt: number } }).burdanRaw.countedAt -= 61_000;
    await likes(); // starts the refresh and does not wait for it
    await vi.waitFor(async () => expect(await likes()).toBe(2), { timeout: 10_000 });
  });

  it("is read once for many requests at the same time", async () => {
    await b.ok("commentVideo", { id: 1, body: "bir daha" });
    forgetSnapshot();
    const spy = vi.spyOn(await db(), "tx");
    const all = await Promise.all(Array.from({ length: 10 }, () => new Browser().db()));
    expect(spy).toHaveBeenCalledTimes(1);
    expect(new Set(all.map((d) => d.version)).size).toBe(1);
    spy.mockRestore();
  });
});

describe("other people's ads", () => {
  it("are short in the lists and whole on their own page", async () => {
    const description = "Çox uzun təsvir. ".repeat(30).trim();
    const photos = [photo(await a.photo()), photo(await a.photo())];
    const adId = (await a.ok("saveListing", { listing: listing({ description, photos }) })).result;
    const seen = async (x: Browser) => (await x.db()).listings.find((l) => l.id === adId)!;
    for (const x of [b, new Browser()]) {
      const l = await seen(x);
      expect([l.phone, l.description, l.photos.map((p) => p.url)]).toEqual(["", description.slice(0, 160), [photos[0].url]]);
    }
    for (const x of [a, admin]) {
      const l = await seen(x);
      expect([l.phone, l.description, l.photos.length]).toEqual(["+994 50 123 45 67", description, 2]);
    }
    const as = async (x: Browser | null) => {
      cookie = x?.cookie ?? null;
      const d = await getListingDetail(adId);
      return d && [d.description, d.photos.length];
    };
    for (const x of [null, a, b, admin]) expect(await as(x)).toEqual([description, 2]);
    await b.ok("contactSeller", { listingId: adId, body: "Salam" });
    await admin.ok("setListingStatus", { id: adId, status: "HIDDEN" });
    expect([await as(null), await as(b)]).toEqual([null, null]);
    for (const x of [a, admin]) expect(await as(x)).toEqual([description, 2]);
    await a.ok("deleteListing", { id: adId });
    expect([await as(null), await as(a), await as(b)]).toEqual([null, null, null]);
    cookie = null;
    expect(await getListingDetail(99999)).toBeNull();
  });
});

describe("pages", () => {
  it("get the same as the api", async () => {
    cookie = a.cookie;
    expect(await getViewerDb()).toEqual(await a.db());
    expect((await getPublicDb()).session).toBeNull();
    cookie = "x".repeat(43);
    expect((await getViewerDb()).session).toBeNull();
    cookie = null;
    expect(await getViewerDb()).toEqual(await getPublicDb());
  });
});

describe("health", () => {
  it("is 503 without a database", async () => {
    const ok = await health();
    expect([ok.status, await ok.json()]).toEqual([200, { status: "ok" }]);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const spy = vi.spyOn(await db(), "query").mockRejectedValue(new Error("connection refused"));
    const bad = await health();
    spy.mockRestore();
    log.mockRestore();
    expect([bad.status, await bad.json()]).toEqual([503, { status: "error" }]);
  });
  it("production needs DATABASE_URL", async () => {
    // a second start in the same process must not replace the open test database
    const shared = globalThis as { burdanDb?: unknown };
    const open = shared.burdanDb;
    shared.burdanDb = undefined;
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("NODE_ENV", "production");
    await expect(db()).rejects.toThrow("DATABASE_URL is not set");
    vi.unstubAllEnvs();
    shared.burdanDb = open;
  });
});

describe("restart", () => {
  // on a real disk: PGlite writes a thousand small files, which takes long on a busy Windows machine
  it("keeps everything, and deleted samples do not come back", async () => {
    await env.close();
    env = await fresh();
    process.env.PGLITE_DIR = `${env.dir}/db`;
    const user = await join("Qalan Adam", { email: "stays@mail.test" });
    const adId = (await user.ok("saveListing", { listing: listing({ title: "Qalan elan" }) })).result;
    const boss1 = await boss();
    for (const n of [1, 2, 3]) await boss1.ok("deleteNews", { id: n });
    await boss1.ok("deleteListing", { id: 1048 });
    await boss1.ok("changePassword", { current: "correct-horse-battery", next: "my-own-password" });

    await closeDb();
    forgetSnapshot();
    const d = await user.db();
    expect(d.session).toBe(user.id);
    expect(d.listings.find((l) => l.id === adId)!.title).toBe("Qalan elan");
    expect(d.listings.some((l) => l.id === 1048)).toBe(false);
    expect(d.news).toEqual([]);
    // ADMIN_PASSWORD is still in the environment and must not undo the new password
    await expect(boss()).rejects.toThrow("BAD_CREDENTIALS");
    expect(await (await db()).query("select count(*)::int as n from migrations")).toEqual([{ n: MIGRATIONS.length }]);
  }, 240_000);

  it.each([undefined, "", "false", "1"])("SEED_SAMPLES=%s gives no invented people, ads or videos", async (value) => {
    await env.close();
    env = await fresh({ SEED_SAMPLES: value, ADMIN_PASSWORD: "short" });
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const d = await new Browser().db();
    expect([d.categories.length, d.news.length, d.promos.length]).toEqual([10, 3, 1]);
    expect([d.listings, d.users, d.videos, d.reviews, d.conversations]).toEqual([[], [], [], [], []]);
    expect(await (await db()).query("select 1 from users")).toEqual([]);
    // a password that is too short makes no admin, and is not written to the log
    expect(warn.mock.calls.flat().join(" ")).toContain("no admin was created");
    warn.mockRestore();
  }, 240_000);
});

describe("an empty catalogue", () => {
  it("works everywhere, and the first person can start", async () => {
    await env.close();
    env = await fresh({ SEED_SAMPLES: undefined });
    cookie = null;
    const guest = new Browser();
    const d = await guest.db();
    expect((await guest.state(d.version)).status).toBe(204);
    expect(await getViewerDb()).toEqual(d);
    expect(await getListingDetail(1)).toBeNull();
    expect(search(d, { q: "telefon", city: "Bakı", category: "telefonlar", sort: "popular", page: 3 })).toEqual({ rows: [], total: 0, page: 0, totalPages: 1 });
    const urls = (await sitemap()).map((x) => x.url);
    expect(urls.some((u) => u.endsWith("/az/search"))).toBe(true);
    expect(urls.some((u) => /\/(listing|videos)\/|city=/.test(u))).toBe(false);
    expect(await (await llms()).text()).toContain("/c/telefonlar");
    // hearts of a guest who saw the old samples
    const first = await join("İlk Adam", { guest: { favs: [1048], videoLikes: [1] } });
    expect(await first.db()).toMatchObject({ favs: [], videoLikes: [], conversations: [] });
    expect((await (await boss()).db()).listings).toEqual([]);
    for (const n of ["countView", "countVideoView"] as const) expect((await guest.act(n, { id: 1 })).error).toBe("NOT_FOUND");
    const adId = (await first.ok("saveListing", { listing: listing() })).result;
    expect((await guest.db()).listings.map((l) => l.id)).toEqual([adId]);
  }, 240_000);
});
