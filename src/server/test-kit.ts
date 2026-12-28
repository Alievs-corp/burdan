import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { Client } from "pg";
import { POST as action } from "@/app/api/action/route";
import { GET as state } from "@/app/api/state/route";
import { POST as upload } from "@/app/api/upload/route";
import type { ActionName, Actions } from "@/lib/actions";
import type { Db, ListingInput } from "@/lib/types";
import { closeDb } from "./db";
import { resetLimits } from "./limits";
import { forgetSnapshot } from "./snapshot";

/* Helpers for the tests: they talk to the real route handlers, like a browser does. */
export const HOST = "burdan.test";
export const ADMIN = { email: "boss@burdan.test", password: "correct-horse-battery" };

export interface Answer<R> {
  status: number;
  error?: string;
  result: R;
  db: Db;
  text: string;
}
export class Browser {
  cookie: string | null = null;
  setCookie: string | null = null;
  id = 0;
  constructor(public ip = "10.1.1.1") {}
  headers(more: Record<string, string> = {}) {
    return { host: HOST, origin: `https://${HOST}`, "x-forwarded-for": `6.6.6.6, ${this.ip}`, ...(this.cookie ? { cookie: `other=1; burdan_session=${this.cookie}` } : {}), ...more };
  }
  private keep(res: Response) {
    this.setCookie = res.headers.get("set-cookie");
    const m = /^burdan_session=([^;]*)/.exec(this.setCookie ?? "");
    if (m) this.cookie = m[1] || null;
  }
  async raw(body: string, headers: Record<string, string> = {}) {
    return action(new Request(`http://${HOST}/api/action`, { method: "POST", headers: this.headers({ "content-type": "application/json", ...headers }), body }));
  }
  /** `input` is loose on purpose: half of the tests send nonsense. */
  async act<N extends ActionName>(name: N, input: unknown): Promise<Answer<Actions[N][1]>> {
    const res = await this.raw(JSON.stringify({ name, input }));
    this.keep(res);
    const text = await res.text();
    return { status: res.status, text, ...JSON.parse(text) };
  }
  async ok<N extends ActionName>(name: N, input: unknown) {
    const a = await this.act(name, input);
    if (a.status !== 200) throw new Error(`${name}: ${a.status} ${a.error}`);
    return a;
  }
  async state(v?: string) {
    const res = await state(new Request(`http://${HOST}/api/state${v ? `?v=${v}` : ""}`, { headers: this.headers() }));
    this.keep(res);
    return res;
  }
  db = async () => (await (await this.state()).json()) as Db;
  async upload(body: Uint8Array | ReadableStream, headers: Record<string, string> = {}) {
    const res = await upload(new Request(`http://${HOST}/api/upload`, { method: "POST", headers: this.headers(headers), body: body as BodyInit, duplex: "half" } as RequestInit));
    return { status: res.status, ...((await res.json()) as { url?: string; error?: string }) };
  }
  async photo() {
    return (await this.upload(jpeg())).url!;
  }
}

let people = 0;
export async function join(name = "Test User", more: Record<string, unknown> = {}) {
  const n = ++people;
  const b = new Browser(`10.2.${n >> 8}.${n & 255}`);
  b.id = (await b.ok("register", { name, email: `person${n}@mail.test`, password: `password-${n}`, phone: "050 123 45 67", city: "Bakı", guest: { favs: [], videoLikes: [] }, ...more })).result;
  return b;
}
export async function boss() {
  const b = new Browser("10.3.0.1");
  b.id = (await b.ok("login", { ...ADMIN, guest: { favs: [], videoLikes: [] } })).result;
  return b;
}

/** An ad that an admin has approved; returns its id. */
export async function online(seller: Browser, admin: Browser, more = {}) {
  const id = (await seller.ok("saveListing", { listing: listing(more) })).result;
  await admin.ok("setListingStatus", { id, status: "ACTIVE" });
  return id;
}

export const listing = (more: Partial<Record<keyof ListingInput, unknown>> = {}) => ({
  title: "Test telefon", description: "Yaxşı vəziyyətdədir, qutusu var.", price: 100.5, negotiable: true, delivery: false, condition: "GOOD", city: "Bakı", district: "Nəsimi",
  categoryId: 3, attrs: { brand: "Apple" }, photos: [], phone: "0501234567", ...more,
});
export const photo = (url: string) => ({ id: 1, url, credit: "me", creditUrl: "https://evil.test" });

const filled = (head: (number | string)[], size: number) => {
  const b = Buffer.alloc(size, 7);
  let at = 0;
  for (const x of head) at += typeof x === "string" ? b.write(x, at, "latin1") : b.writeUInt8(x, at) - at;
  return new Uint8Array(b);
};
/** The header of a real picture (Exif part, then the size) and nonsense after it. */
export const jpeg = (size = 2000, width = 800, height = 600, sof = 0xc0) =>
  filled([0xff, 0xd8, 0xff, 0xe1, 0, 20, "Exif".padEnd(18, "\0"), 0xff, sof, 0, 17, 8, height >> 8, height & 255, width >> 8, width & 255, 3], size);
const le = (n: number, bytes: number) => Array.from({ length: bytes }, (_, i) => (n >> (8 * i)) & 255);
export const png = (width = 800, height = 600) => filled([0x89, "PNG\r\n", 0x1a, "\n", 0, 0, 0, 13, "IHDR", ...le(width, 4).reverse(), ...le(height, 4).reverse()], 500);
export const webp = (kind: "VP8 " | "VP8L" | "VP8X" = "VP8 ", width = 800, height = 600) =>
  filled(
    ["RIFF", 1, 1, 0, 0, "WEBP", kind, 1, 1, 0, 0, ...(kind === "VP8X" ? [0, 0, 0, 0, ...le(width - 1, 3), ...le(height - 1, 3)] : kind === "VP8L" ? [0x2f, ...le((width - 1) | ((height - 1) << 14), 4)] : [0, 0, 0, 0x9d, 1, 0x2a, ...le(width, 2), ...le(height, 2)])],
    500,
  );
export const mp4 = (size = 5000, brand = "isom") => filled([0, 0, 0, 24, "ftyp", brand], size);
export const head = filled;

/**
 * An empty database and upload folder; returns the cleaner. With TEST_DATABASE_URL the same tests run on a real
 * Postgres (its public schema is emptied!): npx vitest run src/server --no-file-parallelism
 */
export async function fresh(env: Record<string, string | undefined> = {}) {
  const real = process.env.TEST_DATABASE_URL;
  if (real) {
    const c = new Client(real);
    await c.connect();
    await c.query("drop schema public cascade; create schema public");
    await c.end();
  }
  const dir = await mkdtemp(path.join(os.tmpdir(), "burdan-test-"));
  const all: Record<string, string | undefined> = { DATABASE_URL: real, PGLITE_DIR: undefined, UPLOAD_DIR: path.join(dir, "uploads"), ADMIN_EMAIL: ADMIN.email, ADMIN_PASSWORD: ADMIN.password, SEED_SAMPLES: "true", UPLOAD_MIN_FREE_MB: "0", ...env };
  for (const [k, v] of Object.entries(all)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  forgetSnapshot();
  resetLimits();
  return {
    dir,
    close: async () => {
      await closeDb();
      forgetSnapshot();
      await rm(dir, { recursive: true, force: true, maxRetries: 5 });
    },
  };
}
