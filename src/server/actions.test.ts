import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "./db";
import { limit, resetLimits } from "./limits";
import { refreshCounters } from "./snapshot";
import { ADMIN, boss, Browser, fresh, HOST, join, listing, online, photo, type Answer } from "./test-kit";

vi.setConfig({ testTimeout: 30_000 });
let env: Awaited<ReturnType<typeof fresh>>;
let seller: Browser, buyer: Browser, other: Browser, admin: Browser, guest: Browser;
beforeAll(async () => {
  env = await fresh();
  seller = await join("Sevda Satıcı");
  buyer = await join("Babək Alıcı");
  other = await join("Orxan Kənar");
  admin = await boss();
  guest = new Browser("10.9.9.9");
}, 240_000);
afterAll(() => env.close());
beforeEach(() => resetLimits());

const code = (a: Answer<unknown>) => a.error ?? a.status;
const G = { favs: [], videoLikes: [] };
const newAd = (more = {}, who = seller) => online(who, admin, more);

describe("accounts", () => {
  it("registers, signs out and in again, and sets a safe cookie", async () => {
    const b = new Browser();
    const r = await b.ok("register", { name: "  Yeni Adam ", email: " New@Mail.Test ", password: "12345678", phone: "+994 (50) 123-45-67", city: "Gəncə", guest: { favs: [1048, 1048, 99999, "x"], videoLikes: [2] } });
    expect(b.setCookie).toMatch(/^burdan_session=[\w-]{43}; Path=\/; HttpOnly; SameSite=Lax; Max-Age=2592000$/);
    expect(r.db.session).toBe(r.result);
    expect(r.db.favs).toEqual([1048]);
    expect(r.db.videoLikes).toEqual([2]);
    await refreshCounters();
    expect((await b.db()).listings.find((l) => l.id === 1048)!.saves).toBe(1);
    expect(r.db.users.find((u) => u.id === r.result)).toMatchObject({ name: "Yeni Adam", email: "new@mail.test", phone: "+994 50 123 45 67", city: "Gəncə", role: "USER", enabled: true });
    expect(r.text).not.toContain("scrypt");

    const token = b.cookie;
    expect((await b.ok("logout", null)).db.session).toBeNull();
    expect(b.cookie).toBeNull();
    b.cookie = token;
    expect((await b.db()).session).toBeNull();
    b.cookie = null;

    const again = await b.ok("login", { email: "NEW@mail.test", password: "12345678", guest: { favs: [1047, 1046], videoLikes: [] } });
    expect(again.result).toBe(r.result);
    expect(again.db.favs).toEqual([1047, 1046, 1048]);
    await expect((await db()).query("select * from sessions where token_hash = $1", [b.cookie])).resolves.toEqual([]);
  });

  it("gives the same answer for a wrong password, an unknown address and a sample account", async () => {
    for (const email of [ADMIN.email, "nobody@mail.test", "aysel@burdan.example"]) {
      expect(await guest.act("login", { email, password: "wrong-password", guest: G })).toMatchObject({ status: 401, error: "BAD_CREDENTIALS" });
    }
    expect(guest.cookie).toBeNull();
  });

  it.each([
    [{ email: "person1@mail.test" }, "EMAIL_TAKEN"],
    [{ password: "1234567" }, "INVALID"],
    [{ password: "x".repeat(201) }, "INVALID"],
    [{ email: "no-at-sign" }, "INVALID"],
    [{ phone: "123" }, "INVALID"],
    [{ city: "Paris" }, "INVALID"],
    [{ name: "x" }, "INVALID"],
    [{ name: { $gt: "" } }, "INVALID"],
  ])("refuses to register with %j", async (more, error) => {
    expect(code(await guest.act("register", { name: "Kimsə", email: "ok@mail.test", password: "12345678", phone: "0501234567", city: "Bakı", guest: G, ...more }))).toBe(error);
  });

  it("cannot become an admin through extra fields", async () => {
    const b = await join("Hiyləgər", { role: "ADMIN", id: 1, enabled: true });
    expect((await b.db()).users.find((u) => u.id === b.id)!.role).toBe("USER");
    await b.ok("updateProfile", { name: "Hiyləgər", city: "Bakı", phone: "0501234567", bio: " ", role: "ADMIN" });
    expect((await b.db()).users.find((u) => u.id === b.id)).toMatchObject({ role: "USER", bio: null });
  });

  it("updates the profile", async () => {
    const r = await other.ok("updateProfile", { name: "Orxan K", city: "Quba", phone: "0551112233", bio: "Salam" });
    expect(r.db.users.find((u) => u.id === other.id)).toMatchObject({ name: "Orxan K", city: "Quba", phone: "+994 55 111 22 33", bio: "Salam" });
    expect(code(await other.act("updateProfile", { name: "Orxan K", city: "Quba", phone: "0551112233", bio: "x".repeat(301) }))).toBe("INVALID");
    expect(code(await guest.act("updateProfile", { name: "Orxan K", city: "Quba", phone: "0551112233", bio: null }))).toBe("LOGIN_REQUIRED");
  });

  it("changes the password and signs out the other devices", async () => {
    const a = await join("İki Cihaz", { email: "two@mail.test", password: "first-password" });
    const b = new Browser();
    await b.ok("login", { email: "two@mail.test", password: "first-password", guest: G });
    expect(code(await a.act("changePassword", { current: "nope", next: "second-password" }))).toBe("BAD_CREDENTIALS");
    expect(code(await a.act("changePassword", { current: "first-password", next: "short" }))).toBe("INVALID");
    await a.ok("changePassword", { current: "first-password", next: "second-password" });
    expect((await a.db()).session).toBe(a.id);
    expect((await b.db()).session).toBeNull();
    expect(code(await b.act("login", { email: "two@mail.test", password: "first-password", guest: G }))).toBe("BAD_CREDENTIALS");
    await b.ok("login", { email: "two@mail.test", password: "second-password", guest: G });
  });

  it("renews an old session and ends an expired one", async () => {
    const a = await join("Köhnə Sessiya");
    expect((await a.state()).headers.get("set-cookie")).toBeNull();
    await (await db()).query("update sessions set renewed_at = now() - interval '2 days', expires_at = now() + interval '3 days' where user_id = $1", [a.id]);
    expect((await a.state()).headers.get("set-cookie")).toContain("Max-Age=2592000");
    const [s] = await (await db()).query<{ days: number }>("select extract(epoch from expires_at - now())::float8 / 86400 as days from sessions where user_id = $1", [a.id]);
    expect(s.days).toBeGreaterThan(29);
    await (await db()).query("update sessions set expires_at = now() - interval '1 second' where user_id = $1", [a.id]);
    expect((await a.db()).session).toBeNull();
  });
});

describe("request checks", () => {
  const body = JSON.stringify({ name: "logout", input: null });
  it("refuses other sites, a missing origin and other content types", async () => {
    for (const h of [{ origin: "https://evil.test" }, { origin: "null" }, { origin: "" }, { origin: `https://${HOST}.evil.test` }]) {
      expect((await seller.raw(body, h)).status).toBe(403);
    }
    for (const type of ["text/plain", "application/x-www-form-urlencoded", ""]) expect((await seller.raw(body, { "content-type": type })).status).toBe(400);
    expect((await seller.db()).session).toBe(seller.id);
  });
  it("works behind a proxy that changes Host", async () => {
    expect((await guest.raw(body, { host: "app:3000", "x-forwarded-host": HOST })).status).toBe(200);
  });
  it("refuses damaged, huge and unknown input", async () => {
    for (const x of ["{", "[]", "null", JSON.stringify({ name: "constructor", input: {} }), JSON.stringify({ name: "__proto__" }), JSON.stringify({ name: "logout", input: "x".repeat(300_000) })]) {
      const res = await seller.raw(x);
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: "INVALID" });
    }
  });
  it("never shows an unexpected error", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const d = await db();
    const spy = vi.spyOn(d, "tx").mockRejectedValue(new Error("secret table name"));
    const res = await seller.raw(JSON.stringify({ name: "setFav", input: { listingId: 1048, on: true } }));
    spy.mockRestore();
    expect(res.status).toBe(500);
    expect(await res.text()).toBe('{"error":"UNKNOWN"}');
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });
  it("asks for an account where one is needed, and for an admin where one is needed", async () => {
    const forAll = ["updateProfile", "changePassword", "setFav", "saveListing", "setListingStatus", "deleteListing", "reportListing", "saveReview", "deleteReview", "shareVideo", "deleteVideo", "setVideoLike", "commentVideo", "deleteVideoComment", "contactSeller", "sendMessage", "markRead"] as const;
    const forAdmin = ["hideVideo", "setVip", "patchUser", "saveCategory", "deleteCategory", "setReport", "saveNews", "deleteNews", "savePromo", "deletePromo", "raisePromo"] as const;
    for (const n of [...forAll, ...forAdmin]) expect([n, code(await guest.act(n, {}))]).toEqual([n, "LOGIN_REQUIRED"]);
    for (const n of forAdmin) expect([n, code(await seller.act(n, {}))]).toEqual([n, "FORBIDDEN"]);
  });
});

describe("listings", () => {
  it("one user's ad is seen by another and by a guest", async () => {
    const url = await seller.photo();
    const adId = await newAd({ title: " Yeni elan ", photos: [photo(url), photo(url)] });
    for (const b of [buyer, guest]) {
      const d = await b.db();
      const l = d.listings.find((x) => x.id === adId)!;
      expect(l).toMatchObject({ title: "Yeni elan", price: 100.5, sellerId: seller.id, status: "ACTIVE", vip: false, views: 0, saves: 0, phone: "", deleted: false, attrs: { brand: "Apple" } });
      expect(l.createdAt).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$/);
      expect(Math.abs(Date.parse(`${l.createdAt}+04:00`) - Date.now())).toBeLessThan(60_000);
      // the credit cannot be written by the visitor
      expect(l.photos).toEqual([{ id: expect.any(Number), url, credit: null, creditUrl: null }]);
      expect(d.users.find((u) => u.id === seller.id)).toMatchObject({ name: "Sevda Satıcı", email: "", phone: null });
    }
  });

  it.each([
    [{ title: "abc" }], [{ title: "x".repeat(101) }], [{ description: "short" }], [{ price: 0 }], [{ price: "5" }], [{ price: 10_000_001 }], [{ price: null }], [{ negotiable: "yes" }],
    [{ condition: "BROKEN" }], [{ condition: null }], [{ city: "Paris" }], [{ categoryId: 999 }], [{ categoryId: 1.5 }], [{ phone: "12" }], [{ attrs: { hack: "1" } }], [{ attrs: { brand: 5 } }],
    [{ attrs: { brand: "x".repeat(41) } }], [{ categoryId: 1, attrs: { fuel: "Su" } }], [{ categoryId: 1, attrs: { year: "<b>" } }], [{ attrs: [] }], [{ district: "x".repeat(61) }],
  ])("refuses %j", async (more) => {
    expect(code(await seller.act("saveListing", { listing: listing(more) }))).toBe("INVALID");
  });

  it("takes only the user's own uploads as photos", async () => {
    const theirs = await buyer.photo();
    for (const url of ["https://evil.test/x.jpg", "javascript:alert(1)", "/photos/hyundai-0.webp", "/api/files/../../etc/passwd", `/api/files/${"0".repeat(32)}.jpg`, theirs, 5]) {
      expect([url, code(await seller.act("saveListing", { listing: listing({ photos: [{ url }] }) }))]).toEqual([url, "PHOTO"]);
    }
    expect(code(await seller.act("saveListing", { listing: listing({ photos: Array(9).fill(photo(await seller.photo())) }) }))).toBe("PHOTO");
  });

  it("is edited by its owner and by an admin only", async () => {
    const adId = await newAd();
    expect(code(await buyer.act("saveListing", { id: adId, listing: listing() }))).toBe("FORBIDDEN");
    expect(code(await seller.act("saveListing", { id: 99999, listing: listing() }))).toBe("NOT_FOUND");
    const r = await admin.ok("saveListing", { id: adId, listing: listing({ title: "Düzəliş", categoryId: 9, condition: "NEW", attrs: { breed: "Pişik" } }) });
    // animals have no condition, and the ad still belongs to the seller
    expect(r.db.listings.find((l) => l.id === adId)).toMatchObject({ title: "Düzəliş", sellerId: seller.id, condition: null, attrs: { breed: "Pişik" } });
  });

  it("keeps the credit of a photo that stays", async () => {
    const before = (await admin.db()).listings.find((l) => l.id === 1048)!;
    const url = await admin.photo();
    const { title, description, price, negotiable, delivery, condition, city, district, categoryId, sub, attrs, phone } = before;
    const r = await admin.ok("saveListing", { id: 1048, listing: { title, description, price, negotiable, delivery, condition, city, district, categoryId, sub, attrs, phone, photos: [photo(url), ...before.photos] } });
    const after = r.db.listings.find((l) => l.id === 1048)!;
    expect(after.photos).toEqual([{ id: expect.any(Number), url, credit: null, creditUrl: null }, ...before.photos]);
    expect(after).toEqual({ ...before, photos: after.photos });
  });

  it("only an admin hides an ad and brings it back", async () => {
    const adId = await newAd();
    expect(code(await buyer.act("setListingStatus", { id: adId, status: "SOLD" }))).toBe("FORBIDDEN");
    expect(code(await seller.act("setListingStatus", { id: adId, status: "HIDDEN" }))).toBe("FORBIDDEN");
    expect(code(await seller.act("setListingStatus", { id: adId, status: "GONE" }))).toBe("INVALID");
    await seller.ok("setListingStatus", { id: adId, status: "SOLD" });
    expect((await guest.db()).listings.find((l) => l.id === adId)!.status).toBe("SOLD");
    await admin.ok("setListingStatus", { id: adId, status: "HIDDEN" });
    expect(code(await seller.act("setListingStatus", { id: adId, status: "ACTIVE" }))).toBe("FORBIDDEN");
    expect((await guest.db()).listings.some((l) => l.id === adId)).toBe(false);
    expect((await seller.db()).listings.find((l) => l.id === adId)!.status).toBe("HIDDEN");
    for (const [n, x] of [["setFav", { listingId: adId, on: true }], ["reportListing", { listingId: adId, reason: "pis elan" }], ["contactSeller", { listingId: adId, body: "Salam" }], ["countView", { id: adId }]] as const) {
      expect([n, code(await buyer.act(n, x))]).toEqual([n, "NOT_FOUND"]);
    }
    await admin.ok("setListingStatus", { id: adId, status: "ACTIVE" });
    expect((await guest.db()).listings.some((l) => l.id === adId)).toBe(true);
  });

  it("a new ad is seen by nobody else until an admin approves it", async () => {
    const adId = (await seller.ok("saveListing", { listing: listing() })).result;
    const status = async (b: Browser) => (await b.db()).listings.find((l) => l.id === adId)?.status;
    expect([await status(seller), await status(admin), await status(buyer), await status(guest)]).toEqual(["PENDING", "PENDING", undefined, undefined]);
    for (const s of ["ACTIVE", "SOLD"]) expect(code(await seller.act("setListingStatus", { id: adId, status: s }))).toBe("FORBIDDEN");
    expect(code(await seller.act("setListingStatus", { id: adId, status: "PENDING" }))).toBe("INVALID");
    for (const [n, x] of [["showPhone", { listingId: adId }], ["contactSeller", { listingId: adId, body: "Salam" }], ["setFav", { listingId: adId, on: true }]] as const) {
      expect([n, code(await buyer.act(n, x))]).toEqual([n, "NOT_FOUND"]);
    }
    // an edit does not publish it
    await seller.ok("saveListing", { id: adId, listing: listing({ title: "Düzəldilmiş" }) });
    expect(await status(guest)).toBeUndefined();
    await admin.ok("setListingStatus", { id: adId, status: "ACTIVE" });
    expect(await status(guest)).toBe("ACTIVE");
    const own = (await admin.ok("saveListing", { listing: listing() })).result;
    expect((await guest.db()).listings.some((l) => l.id === own)).toBe(true);
    for (const id of [adId, own]) await admin.ok("deleteListing", { id });
  });

  it("a deleted ad stays only in its conversations and for the admin in reports", async () => {
    const url = await seller.photo();
    const adId = await newAd({ photos: [photo(url), photo(await seller.photo())] });
    await buyer.ok("setFav", { listingId: adId, on: true });
    const chat = (await buyer.ok("contactSeller", { listingId: adId, body: "Salam" })).result;
    await buyer.ok("reportListing", { listingId: adId, reason: "Yalan məlumat" });
    const video = (await seller.ok("shareVideo", { kind: "YOUTUBE", src: "dQw4w9WgXcQ", poster: null, title: { az: "Elanım" }, text: { az: "" }, listingId: adId })).result;
    expect((await admin.db()).reports.some((r) => r.listingId === adId)).toBe(true);
    expect(code(await buyer.act("deleteListing", { id: adId }))).toBe("FORBIDDEN");
    await seller.ok("deleteListing", { id: adId });
    const [b, a] = [await buyer.db(), await admin.db()];
    expect(b.favs).not.toContain(adId);
    for (const d of [b, await seller.db()]) {
      expect(d.conversations.some((c) => c.id === chat)).toBe(true);
      // sellerId 0: it is in nobody's list of ads
      expect(d.listings.find((l) => l.id === adId)).toMatchObject({ deleted: true, status: "HIDDEN", title: "Test telefon", sellerId: 0, phone: "", description: "", photos: [{ url }] });
    }
    await seller.ok("sendMessage", { conversationId: chat, body: "Satıldı" });
    for (const d of [await other.db(), await guest.db()]) expect(d.listings.some((l) => l.id === adId)).toBe(false);
    expect(a.reports.some((r) => r.listingId === adId)).toBe(true);
    expect(a.listings.find((l) => l.id === adId)).toMatchObject({ deleted: true, sellerId: seller.id, status: "HIDDEN" });
    expect(a.listings.find((l) => l.id === adId)!.photos).toHaveLength(2);
    for (const [n, x] of [["showPhone", { listingId: adId }], ["contactSeller", { listingId: adId, body: "Salam" }], ["saveListing", { id: adId, listing: listing() }], ["setListingStatus", { id: adId, status: "ACTIVE" }]] as const) {
      expect([n, code(await seller.act(n, x))]).toEqual([n, "NOT_FOUND"]);
    }
    expect(a.videos.find((v) => v.id === video)!.listingId).toBeNull();
    expect(code(await seller.act("deleteListing", { id: adId }))).toBe("NOT_FOUND");
  });

  it("counts a news view once per visitor and never for an admin", async () => {
    const views = async () => (await refreshCounters(), await guest.db()).news.find((n) => n.id === 3)!.views;
    const before = await views();
    await admin.ok("countNewsView", { id: 3 });
    expect(await views()).toBe(before);
    await guest.ok("countNewsView", { id: 3 });
    await guest.ok("countNewsView", { id: 3 });
    expect(await views()).toBe(before + 1);
    // still there after everything is read again
    await admin.ok("saveNews", (await admin.db()).news.find((n) => n.id === 3)!);
    expect((await guest.db()).news.find((n) => n.id === 3)!.views).toBe(before + 1);
    expect(code(await guest.act("countNewsView", { id: 9999 }))).toBe("NOT_FOUND");
  });

  it("counts a view once per visitor and never for the owner", async () => {
    const adId = await newAd();
    const views = async () => (await refreshCounters(), await guest.db()).listings.find((l) => l.id === adId)!.views;
    await seller.ok("countView", { id: adId });
    expect(await views()).toBe(0);
    expect((await guest.ok("countView", { id: adId })).text).toBe('{"result":null}');
    expect(await views()).toBe(1);
    await guest.ok("countView", { id: adId });
    expect(await views()).toBe(1);
    await buyer.ok("countView", { id: adId });
    expect(await views()).toBe(2);
    // the same number after everything is read again
    await buyer.ok("setFav", { listingId: adId, on: true });
    expect(await views()).toBe(2);
  });

  it("favourites and reports", async () => {
    const adId = await newAd();
    expect((await buyer.ok("setFav", { listingId: adId, on: true })).text).toBe('{"result":null}');
    await buyer.ok("setFav", { listingId: adId, on: true });
    expect((await buyer.db()).favs[0]).toBe(adId);
    await refreshCounters();
    expect((await seller.db()).listings.find((l) => l.id === adId)!.saves).toBe(1);
    await buyer.ok("setFav", { listingId: adId, on: false });
    expect((await buyer.db()).favs).not.toContain(adId);
    expect((await buyer.ok("reportListing", { listingId: adId, reason: "Qiymət yalandır" })).db.reports).toEqual([]);
    const report = (await admin.db()).reports.find((r) => r.listingId === adId)!;
    expect(report).toMatchObject({ reporterId: buyer.id, reason: "Qiymət yalandır", status: "OPEN" });
    expect((await admin.ok("setReport", { id: report.id, status: "RESOLVED" })).db.reports.find((r) => r.id === report.id)!.status).toBe("RESOLVED");
    expect(code(await buyer.act("reportListing", { listingId: adId, reason: "abc" }))).toBe("INVALID");
  });
});

describe("phones", () => {
  it("are given one by one, also to guests, for active ads", async () => {
    const adId = await newAd({ phone: "0557654321" });
    for (const b of [guest, buyer]) expect(JSON.parse((await b.ok("showPhone", { listingId: adId })).text)).toEqual({ result: "+994 55 765 43 21" });
    expect(JSON.stringify(await buyer.db())).not.toContain("765 43 21");
    expect((await seller.db()).listings.find((l) => l.id === adId)!.phone).toBe("+994 55 765 43 21");
    await admin.ok("setListingStatus", { id: adId, status: "HIDDEN" });
    expect(code(await guest.act("showPhone", { listingId: adId }))).toBe("NOT_FOUND");
    expect(code(await guest.act("showPhone", { listingId: 99999 }))).toBe("NOT_FOUND");
    for (let i = 0; i < 59; i++) await buyer.ok("showPhone", { listingId: 1048 });
    expect(code(await buyer.act("showPhone", { listingId: 1048 }))).toBe("RATE_LIMIT");
  });
});

describe("limits for one account", () => {
  it("the number of ads has none", async () => {
    const s = await join("Çox Elan");
    await (await db()).query(
      "insert into listings (title, description, price, negotiable, delivery, city, category_id, seller_id, phone, created_at) select 'Elan', 'Uzun təsvir', 1, false, false, 'Bakı', 3, $1, '1', now() from generate_series(1, 60)",
      [s.id],
    );
    await newAd({}, s);
    await (await db()).query("delete from listings where seller_id = $1", [s.id]);
    await admin.ok("setVip", { id: 1045, vip: false });
  });
  it("20 comments on one video", async () => {
    for (let i = 0; i < 20; i++) await other.ok("commentVideo", { id: 2, body: `${i}` });
    expect(code(await other.act("commentVideo", { id: 2, body: "21" }))).toBe("LIMIT");
    await other.ok("commentVideo", { id: 3, body: "Başqa video" });
  });
});

describe("messages", () => {
  it("only the newest 100 conversations and 100 messages are sent", async () => {
    const [s, b] = [await join("Məşğul Satıcı"), await join("Danışqan")];
    const adId = await newAd({}, s);
    const chat = (await b.ok("contactSeller", { listingId: adId, body: "ilk" })).result;
    const d = await db();
    await d.query("insert into messages (conversation_id, sender_id, body, created_at) select $1, $2, 'm' || n, now() from generate_series(1, 120) n", [chat, b.id]);
    const c = (await s.db()).conversations.find((x) => x.id === chat)!;
    expect([c.messages.length, c.messages[0].body, c.messages[99].body]).toEqual([100, "m21", "m120"]);
    // 110 newer conversations push the first one out
    await d.query("insert into users (name, email, joined_at) select 'Alıcı', 'many' || n || '@mail.test', now() from generate_series(1, 110) n");
    await d.query("insert into conversations (listing_id, buyer_id, seller_id) select $1, id, $2 from users where email like 'many%'", [adId, s.id]);
    await d.query("insert into messages (conversation_id, sender_id, body, created_at) select id, buyer_id, 'salam', now() from conversations where listing_id = $1 and buyer_id <> $2", [adId, b.id]);
    const all = (await s.db()).conversations;
    expect([all.length, all.some((x) => x.id === chat)]).toEqual([100, false]);
    expect((await b.db()).conversations.map((x) => x.id)).toEqual([chat]);
    await d.query("delete from users where email like 'many%'");
  });

  it("reach the other person and nobody else", async () => {
    const adId = await newAd();
    const chat = (await buyer.ok("contactSeller", { listingId: adId, body: " Salam, satılıb? " })).result;
    expect((await buyer.ok("contactSeller", { listingId: adId, body: "Alo?" })).result).toBe(chat);
    const c = (await seller.db()).conversations.find((x) => x.id === chat)!;
    expect(c).toMatchObject({ listingId: adId, buyerId: buyer.id, sellerId: seller.id });
    expect(c.messages.map((m) => [m.senderId, m.body])).toEqual([[buyer.id, "Salam, satılıb?"], [buyer.id, "Alo?"]]);
    expect(c.readBy).toEqual({ [buyer.id]: c.messages[1].id });
    expect((await seller.db()).users.find((u) => u.id === buyer.id)).toMatchObject({ name: "Babək Alıcı", email: "", phone: null });

    const read = await seller.ok("markRead", { conversationId: chat });
    expect(read.db.conversations.find((x) => x.id === chat)!.readBy[seller.id]).toBe(c.messages[1].id);
    await seller.ok("sendMessage", { conversationId: chat, body: "Yox, buyurun" });
    expect((await buyer.db()).conversations.find((x) => x.id === chat)!.messages.at(-1)!.body).toBe("Yox, buyurun");

    for (const b of [other, admin]) {
      expect(code(await b.act("sendMessage", { conversationId: chat, body: "mən də" }))).toBe("FORBIDDEN");
      expect(code(await b.act("markRead", { conversationId: chat }))).toBe("FORBIDDEN");
      expect(JSON.stringify(await b.db())).not.toContain("buyurun");
    }
    expect(code(await seller.act("contactSeller", { listingId: adId, body: "özümə" }))).toBe("FORBIDDEN");
    expect(code(await buyer.act("sendMessage", { conversationId: chat, body: "   " }))).toBe("INVALID");
    expect(code(await buyer.act("sendMessage", { conversationId: chat, body: "x".repeat(1001) }))).toBe("INVALID");
    await seller.ok("setListingStatus", { id: adId, status: "SOLD" });
    expect(code(await other.act("showPhone", { listingId: adId }))).toBe("NOT_FOUND");
    expect(code(await other.act("contactSeller", { listingId: adId, body: "Salam" }))).toBe("NOT_FOUND");
    await buyer.ok("sendMessage", { conversationId: chat, body: "Təşəkkür" });
  });

  it("still show the ad when it is hidden, without its text and phone", async () => {
    const adId = await newAd({ description: "gizli mətn burada" });
    const chat = (await buyer.ok("contactSeller", { listingId: adId, body: "Salam" })).result;
    await admin.ok("setListingStatus", { id: adId, status: "HIDDEN" });
    const d = await buyer.db();
    expect(d.conversations.some((c) => c.id === chat)).toBe(true);
    expect(d.listings.find((l) => l.id === adId)).toMatchObject({ title: "Test telefon", status: "HIDDEN", description: "", phone: "", attrs: {} });
    expect(d.users.some((u) => u.id === seller.id)).toBe(true);
    expect(JSON.stringify(await other.db())).not.toContain("gizli mətn");
  });
});

describe("reviews", () => {
  it("one per author, by anybody but the seller", async () => {
    await newAd();
    const first = await buyer.ok("saveReview", { sellerId: seller.id, rating: 5, body: " Əla satıcı " });
    const second = await buyer.ok("saveReview", { sellerId: seller.id, rating: 2, body: "Fikrimi dəyişdim" });
    expect(second.result).toBe(first.result);
    expect((await guest.db()).reviews.filter((r) => r.sellerId === seller.id)).toEqual([{ id: first.result, sellerId: seller.id, authorId: buyer.id, rating: 2, body: "Fikrimi dəyişdim", createdAt: expect.any(String) }]);
    expect((await guest.db()).users.some((u) => u.id === buyer.id)).toBe(true);
    expect(code(await seller.act("saveReview", { sellerId: seller.id, rating: 5, body: "Mən əlayam" }))).toBe("FORBIDDEN");
    expect(code(await buyer.act("saveReview", { sellerId: 99999, rating: 5, body: "Kimdir?" }))).toBe("NOT_FOUND");
    for (const x of [{ rating: 0 }, { rating: 6 }, { rating: 4.5 }, { rating: "5" }, { body: " a " }, { body: "x".repeat(1001) }]) {
      expect(code(await buyer.act("saveReview", { sellerId: seller.id, rating: 5, body: "Yaxşı", ...x }))).toBe("INVALID");
    }
    expect(code(await other.act("deleteReview", { id: first.result }))).toBe("FORBIDDEN");
    expect(code(await seller.act("deleteReview", { id: first.result }))).toBe("FORBIDDEN");
    await buyer.ok("deleteReview", { id: first.result });
    const again = (await other.ok("saveReview", { sellerId: seller.id, rating: 1, body: "Söyüş" })).result;
    expect((await admin.ok("deleteReview", { id: again })).db.reviews.some((r) => r.id === again)).toBe(false);
  });
});

describe("videos", () => {
  const yt = (more = {}) => ({ kind: "YOUTUBE", src: "dQw4w9WgXcQ", poster: "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg", title: { az: "Video", ru: "", en: "" }, text: { az: "", ru: "", en: "" }, listingId: null, ...more });
  it("are shared, liked, commented on, hidden and deleted", async () => {
    const video = (await seller.ok("shareVideo", yt({ credit: "BBC", views: 1000 }))).result;
    const find = async (b: Browser) => (await refreshCounters(), await b.db()).videos.find((v) => v.id === video);
    expect(await find(guest)).toMatchObject({ credit: null, views: 0, likes: 0, userId: seller.id, comments: [], hidden: false });

    expect((await buyer.ok("setVideoLike", { id: video, on: true })).text).toBe('{"result":null}');
    await buyer.ok("setVideoLike", { id: video, on: true });
    expect((await buyer.db()).videoLikes).toEqual([video]);
    expect((await find(guest))!.likes).toBe(1);
    await buyer.ok("setVideoLike", { id: video, on: false });
    expect((await find(guest))!.likes).toBe(0);

    await buyer.ok("countVideoView", { id: video });
    await seller.ok("countVideoView", { id: video });
    expect((await find(guest))!.views).toBe(1);

    await buyer.ok("commentVideo", { id: video, body: "Gözəl" });
    const comment = (await find(guest))!.comments[0];
    expect(comment).toMatchObject({ userId: buyer.id, body: "Gözəl" });
    expect(code(await other.act("deleteVideoComment", { id: video, commentId: comment.id }))).toBe("FORBIDDEN");
    expect(code(await buyer.act("deleteVideoComment", { id: 1, commentId: comment.id }))).toBe("NOT_FOUND");
    await buyer.ok("deleteVideoComment", { id: video, commentId: comment.id });
    await buyer.ok("commentVideo", { id: video, body: "Reklam" });
    await admin.ok("deleteVideoComment", { id: video, commentId: (await find(guest))!.comments[0].id });
    expect((await find(guest))!.comments).toEqual([]);

    await admin.ok("hideVideo", { id: video, hidden: true });
    expect(await find(guest)).toBeUndefined();
    expect(await find(buyer)).toBeUndefined();
    expect((await find(seller))!.hidden).toBe(true);
    expect(code(await buyer.act("commentVideo", { id: video, body: "?" }))).toBe("NOT_FOUND");
    expect(code(await buyer.act("deleteVideo", { id: video }))).toBe("FORBIDDEN");
    await seller.ok("deleteVideo", { id: video });
    expect(await find(admin)).toBeUndefined();
  });

  it("refuse foreign sources", async () => {
    const mine = await newAd();
    const cases: [Record<string, unknown>, string][] = [
      [{ kind: "SITE", src: "/videos/x.mp4" }, "INVALID"],
      [{ src: "https://youtu.be/dQw4w9WgXcQ" }, "VIDEO"],
      [{ src: '"><script>a' }, "VIDEO"],
      [{ kind: "FILE", src: "https://evil.test/a.mp4", poster: null }, "VIDEO"],
      [{ kind: "FILE", src: await seller.photo(), poster: null }, "VIDEO"],
      [{ poster: "https://evil.test/a.jpg" }, "PHOTO"],
      [{ poster: "https://i.ytimg.com/vi/dQw4w9WgXcQ/../../evil.jpg" }, "PHOTO"],
      [{ poster: "https://i.ytimg.com/vi/aaaaaaaaaaa/hqdefault.jpg" }, "PHOTO"],
      [{ title: { az: " " } }, "INVALID"],
      [{ title: "Video" }, "INVALID"],
      [{ listingId: 1048 }, "FORBIDDEN"],
      [{ listingId: 99999 }, "NOT_FOUND"],
    ];
    for (const [more, error] of cases) expect([more, code(await seller.act("shareVideo", yt(more)))]).toEqual([more, error]);
    await seller.ok("shareVideo", yt({ listingId: mine }));
  });
});

describe("admin", () => {
  it("blocks an account: its sessions end and its things disappear", async () => {
    const bad = await join("Pis Adam", { email: "bad@mail.test", password: "bad-password" });
    const adId = await newAd({ title: "Pis elan" }, bad);
    const good = await newAd();
    await bad.ok("commentVideo", { id: 1, body: "pis şərh" });
    await bad.ok("saveReview", { sellerId: seller.id, rating: 1, body: "pis rəy" });
    await buyer.ok("saveReview", { sellerId: bad.id, rating: 1, body: "fırıldaqçı" });
    const chat = (await buyer.ok("contactSeller", { listingId: adId, body: "Pul göndərdim" })).result;
    await admin.ok("patchUser", { id: bad.id, enabled: false });

    expect((await bad.db()).session).toBeNull();
    expect(code(await bad.act("saveListing", { listing: listing() }))).toBe("LOGIN_REQUIRED");
    expect(code(await bad.act("login", { email: "bad@mail.test", password: "bad-password", guest: G }))).toBe("BLOCKED");
    expect(code(await bad.act("login", { email: "bad@mail.test", password: "guess-password", guest: G }))).toBe("BAD_CREDENTIALS");
    const text = JSON.stringify(await guest.db());
    for (const s of ["Pis Adam", "Pis elan", "pis şərh", "pis rəy", "fırıldaqçı"]) expect([s, text.includes(s)]).toEqual([s, false]);
    // the buyer keeps the conversation
    const b = await buyer.db();
    expect(b.conversations.some((c) => c.id === chat)).toBe(true);
    expect(b.users.find((u) => u.id === bad.id)).toMatchObject({ name: "Pis Adam", enabled: false, email: "", phone: null });
    expect(b.listings.find((l) => l.id === adId)).toMatchObject({ title: "Pis elan", phone: "" });
    expect((await admin.db()).listings.some((l) => l.id === adId)).toBe(true);

    await admin.ok("patchUser", { id: bad.id, enabled: true });
    await bad.ok("login", { email: "bad@mail.test", password: "bad-password", guest: G });
    expect((await guest.db()).listings.some((l) => l.id === adId)).toBe(true);
    await seller.ok("deleteListing", { id: good });
  });

  it("cannot lock the admins out", async () => {
    expect(code(await admin.act("patchUser", { id: admin.id, enabled: false }))).toBe("FORBIDDEN");
    expect(code(await admin.act("patchUser", { id: admin.id, role: "USER" }))).toBe("FORBIDDEN");
    expect(code(await admin.act("patchUser", { id: 99999, enabled: false }))).toBe("NOT_FOUND");
    expect(code(await admin.act("patchUser", { id: other.id, role: "GOD" }))).toBe("INVALID");
    await admin.ok("patchUser", { id: other.id, role: "ADMIN" });
    // both at the same moment: exactly one admin must be left
    const [a, b] = await Promise.all([admin.act("patchUser", { id: other.id, role: "USER" }), other.act("patchUser", { id: admin.id, role: "USER" })]);
    expect([code(a), code(b)].sort()).toEqual([200, "FORBIDDEN"].sort());
    await (await db()).query("update users set role = case when id = $1 then 'ADMIN' else 'USER' end", [admin.id]);
    await other.ok("setFav", { listingId: 1048, on: false });
  });

  it("gives a new password, once, and signs the user out", async () => {
    const u = await join("Unudan Adam", { email: "forgot@mail.test", password: "old-password" });
    const log = [vi.spyOn(console, "log"), vi.spyOn(console, "warn"), vi.spyOn(console, "error")];
    const r = await admin.ok("resetPassword", { id: u.id });
    expect(r.result).toMatch(/^[a-z2-9]{4}(-[a-z2-9]{4}){3}$/);
    expect(JSON.stringify(r.db)).not.toContain(r.result);
    expect(log.flatMap((x) => x.mock.calls)).toEqual([]);
    log.forEach((x) => x.mockRestore());
    expect((await u.db()).session).toBeNull();
    expect(code(await u.act("login", { email: "forgot@mail.test", password: "old-password", guest: G }))).toBe("BAD_CREDENTIALS");
    await u.ok("login", { email: "forgot@mail.test", password: r.result, guest: G });
    expect((await admin.ok("resetPassword", { id: u.id })).result).not.toBe(r.result);
    await admin.ok("patchUser", { id: u.id, role: "ADMIN" });
    // another admin, oneself, a sample account
    for (const id of [u.id, admin.id, 3]) expect([id, code(await admin.act("resetPassword", { id }))]).toEqual([id, "FORBIDDEN"]);
    expect(code(await admin.act("resetPassword", { id: 99999 }))).toBe("NOT_FOUND");
    expect(code(await buyer.act("resetPassword", { id: seller.id }))).toBe("FORBIDDEN");
    expect(code(await guest.act("resetPassword", { id: seller.id }))).toBe("LOGIN_REQUIRED");
    await admin.ok("patchUser", { id: u.id, role: "USER" });
  });

  it("marks VIP ads", async () => {
    expect((await admin.ok("setVip", { id: 1045, vip: true })).db.listings.find((l) => l.id === 1045)!.vip).toBe(true);
    expect(code(await admin.act("setVip", { id: 99999, vip: true }))).toBe("NOT_FOUND");
  });

  it("categories", async () => {
    const c = { slug: "nadir-kitablar", nameAz: "Nadir kitablar", nameRu: "Редкие книги", nameEn: "Rare books", icon: "tag", sortOrder: 51, active: true, subs: [{ slug: "xeriteler", nameAz: "Xəritələr", nameRu: "Карты", nameEn: "Maps" }] };
    const made = (await admin.ok("saveCategory", c)).db.categories.find((x) => x.slug === "nadir-kitablar")!;
    expect(made).toEqual({ ...c, id: 51 });
    expect(code(await admin.act("saveCategory", c))).toBe("SLUG_TAKEN");
    expect(code(await admin.act("saveCategory", { ...made, slug: "hobbi" }))).toBe("SLUG_TAKEN");
    expect(code(await admin.act("saveCategory", { ...made, slug: "Böyük" }))).toBe("INVALID");
    for (const subs of [undefined, [{ ...c.subs[0], slug: "" }], [{ ...c.subs[0], nameRu: "" }], [c.subs[0], c.subs[0]]]) expect(code(await admin.act("saveCategory", { ...made, subs }))).toBe("INVALID");
    const adId = await newAd({ categoryId: made.id, attrs: {} });
    await admin.ok("saveCategory", { ...made, active: false });
    const g = await guest.db();
    expect([g.categories.some((x) => x.id === made.id), g.listings.some((l) => l.id === adId)]).toEqual([false, false]);
    const chatter = await join("Söhbətçi");
    await admin.ok("saveCategory", { ...made, active: true });
    await chatter.ok("contactSeller", { listingId: adId, body: "Salam" });
    await admin.ok("saveCategory", { ...made, active: false });
    const cd = await chatter.db();
    expect([cd.listings.some((l) => l.id === adId), cd.categories.some((x) => x.id === made.id)]).toEqual([true, true]);
    // the owner still sees his ad with its category, and may correct it
    const s = await seller.db();
    expect(s.categories.find((x) => x.id === made.id)!.active).toBe(false);
    await seller.ok("saveListing", { id: adId, listing: listing({ categoryId: made.id, attrs: {} }) });
    expect(code(await seller.act("saveListing", { listing: listing({ categoryId: made.id, attrs: {} }) }))).toBe("INVALID");
    expect(code(await admin.act("deleteCategory", { id: made.id }))).toBe("CATEGORY_IN_USE");
    await seller.ok("deleteListing", { id: adId });
    // only the deleted ad is left in it
    expect((await admin.ok("deleteCategory", { id: made.id })).db.categories.some((x) => x.id === made.id)).toBe(false);
    expect((await chatter.db()).listings.find((l) => l.id === adId)).toMatchObject({ deleted: true, categoryId: 0 });
  });

  it("a subcategory is optional and must be one of its category", async () => {
    const sub = async (id: number) => (await guest.db()).listings.find((l) => l.id === id)!.sub;
    const adId = await newAd({ sub: "smartfonlar" });
    expect(await sub(adId)).toBe("smartfonlar");
    expect(code(await seller.act("saveListing", { listing: listing({ sub: "itler" }) }))).toBe("INVALID");
    const phones = (await admin.db()).categories.find((x) => x.id === 3)!;
    await admin.ok("saveCategory", { ...phones, subs: phones.subs.slice(1) });
    expect(await sub(adId)).toBeNull();
    await admin.ok("saveCategory", phones);
    await seller.ok("saveListing", { id: adId, listing: listing({ sub: "smartfonlar" }) });
    await seller.ok("saveListing", { id: adId, listing: listing() });
    expect(await sub(adId)).toBeNull();
    await seller.ok("deleteListing", { id: adId });
  });

  it("news", async () => {
    const url = await admin.photo();
    const n = { topic: "TECH", title: { az: "Yenilik", ru: "", en: "" }, body: { az: "Mətn", ru: "", en: "" }, photo: photo(url), published: false };
    const made = (await admin.ok("saveNews", n)).db.news.find((x) => x.title.az === "Yenilik")!;
    expect(made).toMatchObject({ topic: "TECH", published: false, photo: { url, credit: null, creditUrl: null } });
    expect((await guest.db()).news.some((x) => x.id === made.id)).toBe(false);
    await admin.ok("saveNews", { ...made, published: true });
    expect((await guest.db()).news.find((x) => x.id === made.id)).toEqual({ ...made, published: true });
    // an old item keeps the credit of its picture
    const old = (await admin.db()).news.find((x) => x.id === 3)!;
    expect(old.photo!.credit).toContain("P2u111");
    expect((await admin.ok("saveNews", { ...old, photo: { ...old.photo, credit: "x" } })).db.news.find((x) => x.id === 3)).toEqual(old);
    expect(code(await admin.act("saveNews", { ...n, title: { az: "" } }))).toBe("INVALID");
    expect(code(await admin.act("saveNews", { ...n, photo: { url: "https://evil.test/a.png" } }))).toBe("PHOTO");
    expect(code(await admin.act("saveNews", { ...made, id: 99999 }))).toBe("NOT_FOUND");
    expect((await admin.ok("deleteNews", { id: made.id })).db.news.some((x) => x.id === made.id)).toBe(false);
  });

  it("promos", async () => {
    const p = { title: { az: "Reklam", ru: "", en: "" }, text: { az: "", ru: "", en: "" }, link: " https://example.com/a ", photo: null, places: ["HOME", "VIDEOS"], active: false };
    const made = (await admin.ok("savePromo", p)).db.promos.find((x) => x.title.az === "Reklam")!;
    expect(made).toEqual({ ...p, id: 2, link: "https://example.com/a" });
    expect((await guest.db()).promos.some((x) => x.id === 2)).toBe(false);
    await admin.ok("savePromo", { ...made, active: true });
    expect((await guest.db()).promos.some((x) => x.id === 2)).toBe(true);
    for (const link of ["javascript:alert(1)", "//evil.test", "http://x.az", ""]) expect(code(await admin.act("savePromo", { ...p, link }))).toBe("LINK");
    expect(code(await admin.act("savePromo", { ...p, places: [] }))).toBe("PLACE");
    for (const places of [["ALL"], "HOME", undefined]) expect(code(await admin.act("savePromo", { ...p, places }))).toBe("INVALID");
    expect((await admin.db()).promos.map((x) => x.id)).toEqual([1, 2]);
    for (let i = 0; i < 2; i++) expect((await admin.ok("raisePromo", { id: 2 })).db.promos.map((x) => x.id)).toEqual([2, 1]);
    expect(code(await admin.act("raisePromo", { id: 99999 }))).toBe("NOT_FOUND");
    expect((await admin.ok("deletePromo", { id: 2 })).db.promos.some((x) => x.id === 2)).toBe(false);
  });
});

describe("rate limits", () => {
  it("stop a stranger who guesses, without locking the owner out", async () => {
    const stranger = new Browser("10.7.0.1");
    const codes = [];
    for (let i = 0; i < 14; i++) codes.push(code(await stranger.act("login", { email: ADMIN.email, password: "guess-guess", guest: G })));
    expect(codes).toEqual([...Array(12).fill("BAD_CREDENTIALS"), "RATE_LIMIT", "RATE_LIMIT"]);
    await boss();
  });
  it("stop guessing from very many addresses", async () => {
    for (let i = 0; i < 299; i++) limit("login:email:victim@mail.test", 300, 900_000);
    const from = (ip: string) => new Browser(ip).act("login", { email: "victim@mail.test", password: "guess-guess", guest: G });
    expect([code(await from("10.7.1.1")), code(await from("10.7.1.2"))]).toEqual(["BAD_CREDENTIALS", "RATE_LIMIT"]);
  });
  it("cover the state and view counting, generously", async () => {
    for (let i = 0; i < 1199; i++) limit(`state:ip:${guest.ip}`, 1200, 60_000);
    expect([(await guest.state()).status, (await guest.state()).status]).toEqual([200, 429]);
    for (let i = 0; i < 1000; i++) limit(`view:ip:${guest.ip}`, 1000, 600_000);
    expect(code(await guest.act("countView", { id: 1048 }))).toBe("RATE_LIMIT");
  });
  it("stop one computer that makes many accounts, whatever it writes into X-Forwarded-For", async () => {
    const x = (i: number) => JSON.stringify({ name: "register", input: { name: "Bot", email: "person1@mail.test", password: "12345678", phone: "0501234567", city: "Bakı", guest: G, i } });
    const status = [];
    for (let i = 0; i < 31; i++) status.push((await guest.raw(x(i), { "x-forwarded-for": `1.2.3.${i}, 10.8.8.8` })).status);
    expect(status[29]).toBe(409);
    expect(status[30]).toBe(429);
  });
  it("stop a flood of messages", async () => {
    const chat = (await buyer.ok("contactSeller", { listingId: await newAd(), body: "Salam" })).result;
    const codes = [];
    for (let i = 0; i < 40; i++) codes.push(code(await buyer.act("sendMessage", { conversationId: chat, body: `${i}` })));
    expect(codes.slice(0, 39).every((c) => c === 200)).toBe(true);
    expect(codes[39]).toBe("RATE_LIMIT");
    await seller.ok("sendMessage", { conversationId: chat, body: "Bəsdir" });
  });
});
