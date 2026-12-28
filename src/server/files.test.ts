import { copyFile, mkdir, readdir, readFile, stat, utimes, writeFile } from "node:fs/promises";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GET, HEAD } from "@/app/api/files/[name]/route";
import { db } from "./db";
import { cleanUploads, MAX_IMAGE, MAX_VIDEO } from "./files";
import { limit, resetLimits } from "./limits";
import { boss, Browser, fresh, head, HOST, jpeg, join, listing, mp4, photo, png, webp } from "./test-kit";

// opening files is slow on a busy Windows machine
vi.setConfig({ testTimeout: 30_000 });
let env: Awaited<ReturnType<typeof fresh>>;
let a: Browser, b: Browser;
beforeAll(async () => {
  env = await fresh();
  [a, b] = [await join("Aida"), await join("Bəhruz")];
}, 240_000);
afterAll(() => env.close());
beforeEach(() => resetLimits());

const dir = () => path.join(env.dir, "uploads");
const get = (url: string, headers: Record<string, string> = {}, method = "GET") => {
  const name = url.split("/").at(-1)!;
  return (method === "HEAD" ? HEAD : GET)(new Request(`http://${HOST}${url}`, { method, headers }), { params: Promise.resolve({ name }) });
};
const there = async (url: string) => (await get(url, {}, "HEAD")).status === 200;

/** A long body in pieces, so that nothing holds it in memory at once. */
function long(first: Uint8Array, total: number) {
  let sent = 0;
  let pulled = 0;
  const body = new ReadableStream<Uint8Array>({
    pull(c) {
      const piece = sent ? new Uint8Array(Math.min(1024 * 1024, total - sent)) : first;
      sent += piece.length;
      pulled = sent;
      c.enqueue(piece);
      if (sent >= total) c.close();
    },
  });
  return { body, pulled: () => pulled };
}

describe("upload", () => {
  it("needs an account and the same site", async () => {
    expect(await new Browser().upload(jpeg())).toEqual({ status: 401, error: "LOGIN_REQUIRED" });
    expect(await a.upload(jpeg(), { origin: "https://evil.test" })).toEqual({ status: 403, error: "FORBIDDEN" });
  });

  it("goes by the content, not by the declared type", async () => {
    const good: [Uint8Array, string][] = [
      [jpeg(), "jpg"], [jpeg(3000, 5000, 5000, 0xc2), "jpg"], [png(), "png"], [webp("VP8 "), "webp"], [webp("VP8L"), "webp"], [webp("VP8X"), "webp"],
      [mp4(), "mp4"], [mp4(500, "qt  "), "mov"], [head([0x1a, 0x45, 0xdf, 0xa3, 1, 1, 1, "webm"], 500), "webm"],
    ];
    for (const [bytes, ext] of good) {
      const r = await a.upload(bytes, { "content-type": "text/html" });
      expect(r.url).toMatch(new RegExp(`^/api/files/[0-9a-f]{32}\\.${ext}$`));
      expect(new Uint8Array(await (await get(r.url!)).arrayBuffer())).toEqual(bytes);
    }
    const text = (s: string) => new TextEncoder().encode(s.padEnd(300));
    const before = (await readdir(dir())).length;
    for (const x of [text("<svg xmlns='http://www.w3.org/2000/svg'><script>1</script></svg>"), text("<!doctype html><script>1</script>"), text("GIF89a"), mp4(500, "heic"), mp4(500, "avif"), jpeg().slice(0, 10), new Uint8Array(0),
      // more than 25 megapixels, or no believable size at all
      jpeg(3000, 5001, 5000), jpeg(3000, 5001, 5000, 0xc2), jpeg(3000, 0, 600), png(6000, 6000), png(0, 5), webp("VP8 ", 5100, 5100), webp("VP8L", 5100, 5100), webp("VP8X", 30_000, 30_000),
      head([0xff, 0xd8, 0xff, 0xe0], 500), head([0x89, "PNG\r\n", 0x1a, "\n"], 500), head(["RIFF", 1, 1, 0, 0, "WEBPVP8 "], 500)]) {
      expect(await a.upload(x, { "content-type": "image/jpeg" })).toEqual({ status: 400, error: "PHOTO" });
    }
    expect(await a.upload(text("not a video"), { "content-type": "video/mp4" })).toEqual({ status: 400, error: "VIDEO" });
    expect((await readdir(dir())).length).toBe(before);
  });

  it("stops reading a file that is too long and leaves nothing on the disk", async () => {
    const before = await readdir(dir());
    const p = long(jpeg(1000), 60 * 1024 * 1024);
    expect(await a.upload(p.body)).toEqual({ status: 400, error: "PHOTO" });
    expect(p.pulled()).toBeLessThan(MAX_IMAGE + 4 * 1024 * 1024);
    const v = long(mp4(1000), MAX_VIDEO + 1);
    expect(await a.upload(v.body, { "content-type": "video/mp4" })).toEqual({ status: 400, error: "VIDEO" });
    expect(await a.upload(mp4(), { "content-type": "video/mp4", "content-length": String(MAX_VIDEO * 2) })).toEqual({ status: 400, error: "VIDEO" });
    // the visitor closes the page in the middle
    let n = 0;
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    const cut = new ReadableStream<Uint8Array>({ pull: (c) => (n++ ? c.error(new Error("aborted")) : c.enqueue(jpeg())) });
    expect((await a.upload(cut)).status).toBe(500);
    quiet.mockRestore();
    expect(await readdir(dir())).toEqual(before);
  });

  it("has a limit for all files of one account, also for parallel uploads", async () => {
    const c = await join("Dolu Disk");
    process.env.UPLOAD_QUOTA_MB = "1";
    for (const length of [{ "content-length": "600000" }, {}] as Record<string, string>[]) {
      const all = await Promise.all([1, 2].map(() => c.upload(jpeg(600_000), length)));
      expect(all.map((r) => r.error ?? "ok").sort()).toEqual(length["content-length"] ? ["STORAGE_FULL", "ok"] : ["STORAGE_FULL", "STORAGE_FULL"]);
    }
    delete process.env.UPLOAD_QUOTA_MB;
  });

  it("takes two files of one account at the same time, not three", async () => {
    const c = await join("Tələsən");
    const slow = () => {
      let go = () => {};
      const wait = new Promise<void>((ok) => (go = ok));
      let n = 0;
      const body = new ReadableStream<Uint8Array>({ pull: async (x) => (n++ ? (await wait, x.close()) : x.enqueue(jpeg())) });
      return { sent: c.upload(body), go: () => go() };
    };
    const two = [slow(), slow()];
    await vi.waitFor(() => expect((globalThis as unknown as { burdanUploads: Map<number, number[]> }).burdanUploads.get(c.id)).toHaveLength(2), { timeout: 10_000 });
    expect(await c.upload(jpeg())).toEqual({ status: 429, error: "RATE_LIMIT" });
    two.forEach((x) => x.go());
    for (const x of two) expect((await x.sent).status).toBe(200);
    expect((await c.upload(jpeg())).status).toBe(200);
  });

  it("gives a new account less room, and keeps space free on the disk", async () => {
    const c = await join("Yeni Hesab");
    await (await db()).query("insert into uploads (name, user_id, kind, size, created_at) values ($1, $2, 'video', 209715000, now())", [`${"c".repeat(32)}.mp4`, c.id]);
    expect(await c.upload(jpeg())).toEqual({ status: 413, error: "STORAGE_FULL" });
    await (await db()).query("update users set joined_at = joined_at - interval '25 hours' where id = $1", [c.id]);
    expect((await c.upload(jpeg())).status).toBe(200);
    process.env.UPLOAD_MIN_FREE_MB = "999999999";
    expect(await c.upload(jpeg())).toEqual({ status: 413, error: "STORAGE_FULL" });
    process.env.UPLOAD_MIN_FREE_MB = "0";
    await (await db()).query("delete from uploads where user_id = $1 and kind = 'video'", [c.id]);
  });

  it("has a limit per hour", async () => {
    for (let i = 0; i < 199; i++) limit(`upload:user:${b.id}`, 200, 3_600_000);
    expect((await b.upload(jpeg())).status).toBe(200);
    expect(await b.upload(jpeg())).toEqual({ status: 429, error: "RATE_LIMIT" });
  });
});

describe("the place in a video", () => {
  const box = (type: string, ...parts: (Buffer | string)[]) => {
    const body = Buffer.concat(parts.map((p) => (typeof p === "string" ? Buffer.from(p, "latin1") : p)));
    const size = Buffer.alloc(4);
    size.writeUInt32BE(body.length + 8);
    return Buffer.concat([size, Buffer.from(type, "latin1"), body]);
  };
  const n = (x: number) => {
    const b = Buffer.alloc(4);
    b.writeUInt32BE(x);
    return b;
  };
  const place = "+40.4093+049.8671/";
  const key = (s: string) => Buffer.concat([n(s.length + 8), Buffer.from(`mdta${s}`)]);
  const item = (i: number, s: string) => {
    const b = box("xxxx", box("data", n(1), n(0), s));
    b.writeUInt32BE(i, 4);
    return b;
  };
  const apple = (full: string) => box("meta", full, box("hdlr", "\0".repeat(24)), box("keys", n(0), n(2), key("com.apple.quicktime.make"), key("com.apple.quicktime.location.ISO6709")), box("ilst", item(1, "Apple"), item(2, place)));

  it("is overwritten without moving anything", async () => {
    const mdat = box("mdat", Buffer.alloc(3000, 5), place);
    for (const [brand, meta] of [["qt  ", apple("")], ["isom", apple("\0\0\0\0")]] as const) {
      const moov = box("moov", box("mvhd", Buffer.alloc(100, 3)), box("trak", box("udta", box("loci", n(0), place))), box("udta", box("\xa9xyz", "\0\x12\x15\xc7", place), n(0)), meta);
      // phones put moov at the end, prepared videos have it at the start
      for (const file of [Buffer.concat([box("ftyp", brand, n(0)), mdat, moov]), Buffer.concat([box("ftyp", brand, n(0)), moov, mdat])]) {
        const url = (await a.upload(new Uint8Array(file))).url!;
        const saved = Buffer.from(await (await get(url)).arrayBuffer());
        expect(saved.length).toBe(file.length);
        // the only one left is the picture data that happens to look like it
        expect(saved.toString("latin1").split(place)).toHaveLength(2);
        expect(saved.includes(mdat)).toBe(true);
        for (const s of ["Apple", "com.apple.quicktime.make", "mvhd", "keys"]) expect(saved.includes(s)).toBe(true);
        expect(saved.toString("latin1")).not.toContain("\xa9xyz");
      }
    }
  });
  it("does not damage a file with a broken structure", async () => {
    const odd = [box("moov", box("udta", n(500), "\xa9xyz", place)), Buffer.concat([n(9999), Buffer.from("moov"), Buffer.from(place)]), box("moov", box("meta", "ab"), box("trak", "x")), Buffer.concat([n(1), Buffer.from("moov"), Buffer.alloc(8, 255)])];
    for (const x of odd) {
      const file = Buffer.concat([box("ftyp", "isom", n(0)), box("mdat", Buffer.alloc(300, 1)), x]);
      const url = (await a.upload(new Uint8Array(file))).url!;
      expect(Buffer.from(await (await get(url)).arrayBuffer()).equals(file)).toBe(true);
    }
  });
});

describe("files", () => {
  it("are sent with safe headers", async () => {
    const url = await a.photo();
    const r = await get(url);
    expect(r.status).toBe(200);
    expect(Object.fromEntries(r.headers)).toMatchObject({ "content-type": "image/jpeg", "x-content-type-options": "nosniff", "content-length": "2000", "accept-ranges": "bytes", "cache-control": "public, max-age=31536000, immutable" });
    const h = await get(url, {}, "HEAD");
    expect([h.status, h.headers.get("content-length"), await h.text()]).toEqual([200, "2000", ""]);
    expect((await get(url, { "if-none-match": r.headers.get("etag")! })).status).toBe(304);
    await r.body!.cancel();
  });

  it("are sent in parts for Safari", async () => {
    const bytes = mp4(700_000).map((x, i) => (i < 12 ? x : i % 251));
    const url = (await a.upload(bytes)).url!;
    const cases: [string, number, number][] = [["bytes=0-1", 0, 1], ["bytes=100-", 100, 699_999], ["bytes=-500", 699_500, 699_999], ["bytes=5-9999999", 5, 699_999], ["bytes=-9999999", 0, 699_999]];
    for (const [range, from, to] of cases) {
      const r = await get(url, { range });
      expect([range, r.status, r.headers.get("content-range"), r.headers.get("content-length")]).toEqual([range, 206, `bytes ${from}-${to}/700000`, String(to - from + 1)]);
      expect(Buffer.from(await r.arrayBuffer()).equals(Buffer.from(bytes.subarray(from, to + 1)))).toBe(true);
    }
    for (const range of ["bytes=700000-", "bytes=9-5", "bytes=-0"]) {
      const r = await get(url, { range });
      expect([range, r.status, r.headers.get("content-range")]).toEqual([range, 416, "bytes */700000"]);
    }
    const whole: Record<string, string>[] = [{ range: "bytes=-" }, { range: "lines=1-2" }, { range: "bytes=0-1,5-6" }, { range: "bytes=0-1", "if-range": '"old"' }];
    for (const h of whole) expect((await get(url, h)).status).toBe(200);
  });

  it("outside the folder are not reachable", async () => {
    await writeFile(path.join(env.dir, "secret.jpg"), "secret");
    await writeFile(path.join(dir(), "note.jpg"), "secret");
    for (const name of ["../secret.jpg", "..%2fsecret.jpg", "..\\secret.jpg", "note.jpg", ".", "", `${"0".repeat(32)}.jpg`, `${"0".repeat(32)}.svg`, `${"0".repeat(32)}.jpg\0`]) {
      const r = await GET(new Request(`http://${HOST}/api/files/x`), { params: Promise.resolve({ name }) });
      expect([name, r.status]).toEqual([name, 404]);
    }
  });
});

describe("unused files", () => {
  it("go away after an edit; those of a deleted ad 90 days later, except the first photo", async () => {
    const [one, two, three] = [await a.photo(), await a.photo(), await a.photo()];
    const first = (await a.ok("saveListing", { listing: listing({ photos: [photo(one), photo(two), photo(three)] }) })).result;
    const second = (await a.ok("saveListing", { listing: listing({ photos: [photo(two)] }) })).result;
    await a.ok("saveListing", { id: first, listing: listing({ photos: [photo(one), photo(two)] }) });
    expect([await there(one), await there(two), await there(three)]).toEqual([true, true, false]);
    await a.ok("deleteListing", { id: first });
    const age = (days: number) => d.query("update listings set deleted_at = now() - make_interval(days => $2) where id = $1", [first, days]);
    const d = await db();
    await d.query("update uploads set created_at = now() - interval '100 days' where name = any($1::text[])", [[one, two].map((u) => u.split("/").at(-1))]);
    await age(89);
    await cleanUploads();
    expect([await there(one), await there(two)]).toEqual([true, true]);
    await age(91);
    await cleanUploads();
    // the other ad still has the second photo
    expect([await there(one), await there(two)]).toEqual([true, true]);
    expect(await d.query("select url from listing_photos where listing_id = $1", [first])).toEqual([{ url: one }]);
    await a.ok("saveListing", { id: second, listing: listing() });
    expect([await there(one), await there(two)]).toEqual([true, false]);
  });

  it("go away with a video, news item and promo", async () => {
    const [src, poster] = [(await a.upload(mp4())).url!, await a.photo()];
    const text = { az: "Mətn", ru: "", en: "" };
    const video = (await a.ok("shareVideo", { kind: "FILE", src, poster, title: text, text, listingId: null })).result;
    expect((await b.db()).videos.find((v) => v.id === video)).toMatchObject({ kind: "FILE", src, poster });
    await a.ok("deleteVideo", { id: video });
    expect([await there(src), await there(poster)]).toEqual([false, false]);

    const admin = await boss();
    const [n1, n2, p1] = [await admin.photo(), await admin.photo(), await admin.photo()];
    const news = (await admin.ok("saveNews", { topic: "SITE", title: text, body: text, photo: photo(n1), published: true })).db.news.at(-1)!;
    await admin.ok("saveNews", { ...news, photo: photo(n2) });
    expect([await there(n1), await there(n2)]).toEqual([false, true]);
    await admin.ok("deleteNews", { id: news.id });
    const promo = (await admin.ok("savePromo", { title: text, text, link: "/search", photo: p1, places: ["HOME"], active: true })).db.promos.at(-1)!;
    expect(await there(p1)).toBe(true);
    await admin.ok("deletePromo", { id: promo.id });
    expect([await there(n2), await there(p1)]).toEqual([false, false]);
  });

  it("are cleaned a day later", async () => {
    const [used, forgotten, recent] = [await a.photo(), await a.photo(), await a.photo()];
    await a.ok("saveListing", { listing: listing({ photos: [photo(used)] }) });
    const name = (u: string) => u.split("/").at(-1)!;
    await (await db()).query("update uploads set created_at = now() - interval '25 hours' where name = any($1::text[])", [[name(used), name(forgotten)]]);
    // what a crash leaves behind
    const crumbs = [`${"a".repeat(32)}.part`, `${"b".repeat(32)}.jpg`].map((f) => path.join(dir(), f));
    const old = new Date(Date.now() - 2 * 86_400_000);
    for (const f of crumbs) {
      await writeFile(f, "x");
      await utimes(f, old, old);
    }
    expect(await cleanUploads()).toBe(3);
    expect([await there(used), await there(forgotten), await there(recent)]).toEqual([true, false, true]);
    for (const f of crumbs) await expect(stat(f)).rejects.toThrow();
    // files without a row are only put aside
    const trash = path.join(dir(), ".trash");
    expect((await readdir(trash)).sort()).toEqual(crumbs.map((f) => path.basename(f)).sort());
    await cleanUploads(Date.now() + 29 * 86_400_000);
    expect(await readdir(trash)).toEqual(expect.arrayContaining(crumbs.map((f) => path.basename(f))));
    await cleanUploads(Date.now() + 31 * 86_400_000);
    for (const f of crumbs) await expect(stat(path.join(trash, path.basename(f)))).rejects.toThrow();
  });

  it("are left alone when the folder belongs to another database", async () => {
    const kept = await a.photo();
    const name = kept.split("/").at(-1)!;
    const mark = path.join(dir(), ".install");
    const own = await readFile(mark, "utf8");
    expect(own).toMatch(/^[0-9a-f-]{36}$/);
    const old = new Date(Date.now() - 9 * 86_400_000);
    await utimes(path.join(dir(), name), old, old);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    await writeFile(mark, "another-database");
    expect(await cleanUploads(Date.now() + 5 * 86_400_000)).toBe(0);
    expect(warn.mock.calls.flat().join(" ")).toContain("another database");
    // no mark, and files that this database has never seen
    const foreign = path.join(env.dir, "foreign");
    await mkdir(foreign);
    await copyFile(path.join(dir(), name), path.join(foreign, `${"d".repeat(32)}.jpg`));
    process.env.UPLOAD_DIR = foreign;
    expect(await cleanUploads(Date.now() + 5 * 86_400_000)).toBe(0);
    expect(await readdir(foreign)).toEqual([`${"d".repeat(32)}.jpg`]);
    process.env.UPLOAD_DIR = dir();
    expect(await there(kept)).toBe(true);
    await writeFile(mark, own);
    warn.mockRestore();
  });
});
