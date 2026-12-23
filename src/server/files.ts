import { randomBytes } from "node:crypto";
import { mkdir, open, readdir, readFile, rename, stat, statfs, unlink, utimes, writeFile, type FileHandle } from "node:fs/promises";
import path from "node:path";
import { AppError } from "@/lib/errors";
import { db, type Database, type Sql } from "./db";
import { firstTime } from "./limits";
import { pixels, removePlace } from "./media";
import { bakuNow } from "./time";

const MB = 1024 * 1024;
export const MAX_IMAGE = 8 * MB;
export const MAX_VIDEO = 100 * MB;
/** more pixels than this cost too much memory when the picture is made smaller for the pages */
export const MAX_PIXELS = 25_000_000;
/** all files of one account */
const quota = () => Number(process.env.UPLOAD_QUOTA_MB || 1024) * MB;
/** the same for an account that is less than a day old */
const NEW_QUOTA = 200 * MB;
/** what always stays free on the disk: the database may be on the same one */
const minFree = () => Number(process.env.UPLOAD_MIN_FREE_MB || 2048) * MB;

const TYPES = {
  jpg: { mime: "image/jpeg", kind: "image" },
  png: { mime: "image/png", kind: "image" },
  webp: { mime: "image/webp", kind: "image" },
  mp4: { mime: "video/mp4", kind: "video" },
  mov: { mime: "video/quicktime", kind: "video" },
  webm: { mime: "video/webm", kind: "video" },
} as const;
type Ext = keyof typeof TYPES;
export type FileKind = (typeof TYPES)[Ext]["kind"];

const NAME = /^[0-9a-f]{32}\.(jpg|png|webp|mp4|mov|webm)$/;
const PREFIX = "/api/files/";
/** "/api/files/<name>" → name; null for every other address */
export function nameOf(url: string | null | undefined): string | null {
  const name = url?.startsWith(PREFIX) ? url.slice(PREFIX.length) : "";
  return NAME.test(name) ? name : null;
}
const folder = () => process.env.UPLOAD_DIR || path.join(/* turbopackIgnore: true */ process.cwd(), ".data", "uploads");
const place = (name: string) => path.join(/* turbopackIgnore: true */ folder(), name);

/** The type by the first bytes. What the browser says about the file is not used, and svg or html is never accepted. */
const HEAD = 64;
export function sniff(b: Buffer): Ext | null {
  const ascii = (from: number, to: number) => b.toString("latin1", from, to);
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (ascii(0, 8) === "\x89PNG\r\n\x1a\n") return "png";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "webp";
  if (ascii(4, 8) === "ftyp") {
    const brand = ascii(8, 12);
    if (brand === "qt  ") return "mov";
    // heic and avif pictures have the same box, so only known video brands pass
    return /^(iso[m2-9]|mp4[12]|avc1|M4V[ HP]|MSNV|mmp4|3g[p2][\da-z]|dash|f4v )$/i.test(brand) ? "mp4" : null;
  }
  if (b.readUInt32BE(0) === 0x1a45dfa3 && ascii(4, HEAD).includes("webm")) return "webm";
  return null;
}

/** Uploads that are being written now, by account. On globalThis because of the separate route bundles. */
const shared = globalThis as unknown as { burdanUploads?: Map<number, number[]> };
const running = (shared.burdanUploads ??= new Map());
const total = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

async function quotaOf(q: Sql, userId: number) {
  const [u] = await q.query<{ fresh: boolean }>("select joined_at > $2::timestamp as fresh from users where id = $1", [userId, bakuNow(Date.now() - 86_400_000)]);
  return u?.fresh ? Math.min(quota(), NEW_QUOTA) : quota();
}
const usedBytes = async (q: Sql, userId: number) => (await q.query<{ n: number }>("select coalesce(sum(size), 0)::float8 as n from uploads where user_id = $1", [userId]))[0].n;

/** Writes the body to disk piece by piece and returns the new address. Nothing is left behind when it fails. */
export async function saveUpload(userId: number, body: ReadableStream<Uint8Array> | null, declared: number, looksLikeVideo: boolean): Promise<string> {
  const d = await db();
  const unknown = () => new AppError(looksLikeVideo ? "VIDEO" : "PHOTO");
  if (!body) throw unknown();
  if (declared > MAX_VIDEO) throw unknown();
  await mkdir(folder(), { recursive: true });
  await isOurFolder();
  const [max, used, disk] = await Promise.all([quotaOf(d, userId), usedBytes(d, userId), statfs(folder())]);

  // no "await" from here to the reservation: parallel uploads are looked at one after another
  const mine = running.get(userId) ?? [];
  if (mine.length >= 2) throw new AppError("RATE_LIMIT");
  const room = Math.min(max - used - total(mine), disk.bavail * disk.bsize - minFree() - total([...running.values()].flat()));
  const left = declared || Math.min(room, MAX_VIDEO);
  if (room <= 0 || left > room) throw new AppError("STORAGE_FULL");
  running.set(userId, [...mine, left]);
  try {
    return await receive(d, userId, body, left, unknown);
  } finally {
    const rest = [...running.get(userId)!];
    rest.splice(rest.indexOf(left), 1);
    if (rest.length) running.set(userId, rest);
    else running.delete(userId);
  }
}
/** `left`: the bytes reserved for this file */
async function receive(d: Database, userId: number, body: ReadableStream<Uint8Array>, left: number, unknown: () => AppError): Promise<string> {
  const base = randomBytes(16).toString("hex");
  const part = place(`${base}.part`);
  const reader = body.getReader();
  let file: FileHandle | undefined;
  let done = "";
  try {
    file = await open(part, "wx+", 0o640);
    let head = Buffer.alloc(0);
    let ext: Ext | null = null;
    let size = 0;
    const put = async (chunk: Uint8Array) => {
      size += chunk.length;
      if (size > (TYPES[ext!].kind === "image" ? MAX_IMAGE : MAX_VIDEO)) throw new AppError(TYPES[ext!].kind === "image" ? "PHOTO" : "VIDEO");
      if (size > left) throw new AppError("STORAGE_FULL");
      for (let off = 0; off < chunk.length; ) off += (await file!.write(chunk, off, chunk.length - off, size - chunk.length + off)).bytesWritten;
    };
    for (let r = await reader.read(); !r.done; r = await reader.read()) {
      if (ext) {
        await put(r.value);
        continue;
      }
      // a first piece can be shorter than what the type needs
      head = Buffer.concat([head, r.value]);
      if (head.length < HEAD) continue;
      if (!(ext = sniff(head))) throw unknown();
      await put(head);
    }
    // no real picture or video is this short
    if (!ext) throw unknown();
    if (ext === "jpg" || ext === "png" || ext === "webp") {
      const n = await pixels(file, ext);
      if (!n || n > MAX_PIXELS) throw new AppError("PHOTO");
    } else if (ext !== "webm") await removePlace(file, size);
    await file.close();
    file = undefined;
    const name = `${base}.${ext}`;
    await rename(part, place(name));
    done = name;
    await d.tx(async (q) => {
      // one at a time per account, or parallel uploads would each see the same free space
      await q.query("select 1 from users where id = $1 for update", [userId]);
      if ((await usedBytes(q, userId)) + size > (await quotaOf(q, userId))) throw new AppError("STORAGE_FULL");
      await q.query("insert into uploads (name, user_id, kind, size, created_at) values ($1, $2, $3, $4, $5)", [name, userId, TYPES[ext].kind, size, new Date()]);
    });
    return PREFIX + name;
  } catch (e) {
    await reader.cancel().catch(() => {});
    await file?.close().catch(() => {});
    await unlink(done ? place(done) : part).catch(() => {});
    throw (e as NodeJS.ErrnoException).code === "ENOSPC" ? new AppError("STORAGE_FULL") : e;
  }
}

// ---- reading -------------------------------------------------------------------------------
/** Read when the browser asks for more, so a paused video holds neither memory nor, before the first byte, a file. */
function stream(file: string, start: number, length: number): ReadableStream<Uint8Array> {
  let fh: FileHandle | undefined;
  let pos = start;
  const end = start + length;
  return new ReadableStream<Uint8Array>(
    {
      async pull(c) {
        try {
          fh ??= await open(file, "r");
          const buf = new Uint8Array(Math.min(256 * 1024, end - pos));
          const { bytesRead } = await fh.read(buf, 0, buf.length, pos);
          if (!bytesRead) throw new Error("the file is shorter than expected");
          pos += bytesRead;
          c.enqueue(buf.subarray(0, bytesRead));
          if (pos < end) return;
          await fh.close();
          c.close();
        } catch (e) {
          await fh?.close().catch(() => {});
          c.error(e);
        }
      },
      cancel: () => fh?.close(),
    },
    { highWaterMark: 0 },
  );
}

/** GET and HEAD of /api/files/<name>. Safari plays a video only when Range works. */
export async function serveFile(req: Request, name: string): Promise<Response> {
  const missing = () => new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" } });
  if (!NAME.test(name)) return missing();
  const info = await stat(place(name)).catch(() => null);
  if (!info?.isFile()) return missing();
  const size = info.size;
  const etag = `"${name}"`;
  const headers: Record<string, string> = {
    "Content-Type": TYPES[name.split(".")[1] as Ext].mime,
    "X-Content-Type-Options": "nosniff",
    // a name is never used twice
    "Cache-Control": "public, max-age=31536000, immutable",
    "Accept-Ranges": "bytes",
    "Content-Disposition": "inline",
    ETag: etag,
  };
  if (req.headers.get("if-none-match")?.includes(etag)) return new Response(null, { status: 304, headers });

  let [start, end] = [0, size - 1];
  const same = !req.headers.has("if-range") || req.headers.get("if-range") === etag;
  const m = same ? /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range")?.trim() ?? "") : null;
  const partial = !!m && (m[1] !== "" || m[2] !== "");
  if (partial) {
    if (m[1] === "") start = Math.max(0, size - Number(m[2]));
    else {
      start = Number(m[1]);
      if (m[2] !== "") end = Math.min(end, Number(m[2]));
    }
    if (start > end) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}`, "Cache-Control": "no-store" } });
    headers["Content-Range"] = `bytes ${start}-${end}/${size}`;
  }
  const length = Math.max(0, end - start + 1);
  headers["Content-Length"] = String(length);
  return new Response(req.method === "HEAD" || !length ? null : stream(place(name), start, length), { status: partial ? 206 : 200, headers });
}

// ---- cleaning ------------------------------------------------------------------------------
const UNUSED = `not exists (select 1 from listing_photos where url = '${PREFIX}' || u.name)
  and not exists (select 1 from news where photo_url = '${PREFIX}' || u.name)
  and not exists (select 1 from promos where photo = '${PREFIX}' || u.name)
  and not exists (select 1 from videos where src = '${PREFIX}' || u.name or poster = '${PREFIX}' || u.name)`;

/** Forgets the rows first and removes the files after the commit. A row that is just being used is locked and skipped. */
async function remove(which: string, param: unknown): Promise<number> {
  const names = await (await db()).tx(async (q) => {
    const rows = await q.query<{ name: string }>(`select u.name from uploads u where ${which} for update skip locked`, [param]);
    // asked again in a new statement: an ad may have taken the file while the lock was being taken
    return q.query<{ name: string }>(`delete from uploads u where u.name = any($1::text[]) and ${UNUSED} returning u.name`, [rows.map((r) => r.name)]);
  });
  for (const { name } of names) await unlink(place(name)).catch(() => {});
  return names.length;
}
/** After an edit or a delete: removes those of these files that nothing uses any more. */
export async function dropFiles(urls: (string | null)[]) {
  const names = urls.flatMap((u) => nameOf(u) ?? []);
  if (names.length) await remove("u.name = any($1::text[])", names);
}

const DAY = 86_400_000;
const MARK = ".install";
const TRASH = ".trash";
const isOurs = (f: string) => NAME.test(f) || /^[0-9a-f]{32}\.part$/.test(f);

/**
 * The database and the folder carry the same random mark. When the site is started with another or a new database, the
 * files of the old one have no rows there and must not be taken for rubbish. A folder without a mark is ours when it is
 * empty or when the database knows some file in it.
 */
async function isOurFolder(): Promise<boolean> {
  const mark = path.join(/* turbopackIgnore: true */ folder(), MARK);
  const [{ value: id }] = await (await db()).query<{ value: string }>("select value from meta where key = 'install'");
  const found = await readFile(mark, "utf8").catch(() => null);
  if (found !== null) return found.trim() === id;
  const files = (await readdir(folder()).catch(() => [])).filter((f) => NAME.test(f));
  if (files.length && !(await (await db()).query("select 1 from uploads where name = any($1::text[]) limit 1", [files])).length) return false;
  await writeFile(mark, id, { flag: "wx" }).catch(() => {});
  return true;
}

/**
 * Uploads that ended up nowhere within a day, most photos of ads deleted 90 days ago, and files that no row knows (a
 * crash in the middle of an upload). The last ones only move to .trash, for the case that the database is the wrong one.
 */
export async function cleanUploads(now = Date.now()): Promise<number> {
  const d = await db();
  if (!(await isOurFolder())) {
    console.warn(`[files] ${folder()} belongs to another database: nothing was cleaned. Connect the database these files belong to, or use an empty UPLOAD_DIR.`);
    return 0;
  }
  // the first photo stays for the conversations
  await d.query(
    `delete from listing_photos p using listings l where l.id = p.listing_id and l.deleted_at < $1
     and exists (select 1 from listing_photos x where x.listing_id = p.listing_id and (x.position, x.id) < (p.position, p.id))`,
    [new Date(now - 90 * DAY)],
  );
  let gone = await remove(`u.created_at < $1 and ${UNUSED}`, new Date(now - DAY));

  const known = new Set((await d.query<{ name: string }>("select name from uploads")).map((r) => r.name));
  const trash = path.join(/* turbopackIgnore: true */ folder(), TRASH);
  for (const f of (await readdir(folder()).catch(() => [])).filter(isOurs)) {
    if (known.has(f)) continue;
    const info = await stat(place(f)).catch(() => null);
    if (!info || info.mtimeMs > now - DAY) continue;
    await mkdir(trash, { recursive: true });
    // the time of the file says from now on when it came here
    await utimes(place(f), new Date(now), new Date(now));
    await rename(place(f), path.join(trash, f));
    gone++;
  }
  for (const f of (await readdir(trash).catch(() => [])).filter(isOurs)) {
    const file = path.join(trash, f);
    if ((await stat(file)).mtimeMs < now - 30 * DAY) await unlink(file);
  }
  return gone;
}
/** Now and then, after an upload; nobody waits for it. */
export function cleanSometimes() {
  if (firstTime("clean", 6 * 3_600_000)) cleanUploads().catch((e: Error) => console.error("[files] cleaning:", e.message));
}
