import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { db, type Sql } from "./db";

// ---- passwords -----------------------------------------------------------------------------
/** About 32 MB and a few tenths of a second for one guess. The numbers are kept in the hash; tests use cheap ones. */
const COST = { N: process.env.NODE_ENV === "test" ? 2 ** 10 : 2 ** 15, r: 8, p: 3 };
const derive = (password: string, salt: Buffer, { N, r, p }: typeof COST) =>
  new Promise<Buffer>((ok, fail) => scrypt(password.normalize("NFKC"), salt, 32, { N, r, p, maxmem: 256 * N * r }, (e, key) => (e ? fail(e) : ok(key))));

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt, COST);
  return ["scrypt", COST.N, COST.r, COST.p, salt.toString("base64url"), key.toString("base64url")].join("$");
}
/** Without a stored hash (unknown e-mail, sample account) it works just as long and says no. */
export async function checkPassword(password: string, stored: string | null | undefined): Promise<boolean> {
  const [, N, r, p, salt, hash] = (stored ?? "").split("$");
  if (!hash) {
    await derive(password, randomBytes(16), COST);
    return false;
  }
  const want = Buffer.from(hash, "base64url");
  const got = await derive(password, Buffer.from(salt, "base64url"), { N: Number(N), r: Number(r), p: Number(p) });
  return want.length === got.length && timingSafeEqual(want, got);
}

// ---- sessions ------------------------------------------------------------------------------
export const SESSION_COOKIE = "burdan_session";
const DAY = 86_400_000;
export const SESSION_DAYS = 30;
/** The table holds only this, so a leaked copy of it opens no account. */
const digest = (token: string) => createHash("sha256").update(token).digest("hex");

export interface Session {
  userId: number;
  role: "USER" | "ADMIN";
  /** key in the table */
  hash: string;
  /** more than a day since the last renewal */
  stale: boolean;
}
export async function readSession(token: string | null | undefined): Promise<Session | null> {
  if (!token || !/^[\w-]{43}$/.test(token)) return null;
  const hash = digest(token);
  const [s] = await (await db()).query<{ userId: number; role: Session["role"]; renewedAt: Date }>(
    `select s.user_id as "userId", u.role, s.renewed_at as "renewedAt" from sessions s join users u on u.id = s.user_id
     where s.token_hash = $1 and s.expires_at > $2 and u.enabled`,
    [hash, new Date()],
  );
  return s ? { userId: s.userId, role: s.role, hash, stale: Date.now() - s.renewedAt.getTime() > DAY } : null;
}
export async function openSession(q: Sql, userId: number): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  const now = Date.now();
  await q.query("delete from sessions where expires_at < $1", [new Date(now)]);
  await q.query("insert into sessions (token_hash, user_id, renewed_at, expires_at) values ($1, $2, $3, $4)", [digest(token), userId, new Date(now), new Date(now + SESSION_DAYS * DAY)]);
  return token;
}
export async function renewSession(s: Session) {
  const now = Date.now();
  await (await db()).query("update sessions set renewed_at = $2, expires_at = $3 where token_hash = $1", [s.hash, new Date(now), new Date(now + SESSION_DAYS * DAY)]);
}
export const closeSession = (q: Sql, hash: string) => q.query("delete from sessions where token_hash = $1", [hash]);

// ---- the cookie ----------------------------------------------------------------------------
export const cookieToken = (req: Request) => new RegExp(`(?:^|;\\s*)${SESSION_COOKIE}=([^;]*)`).exec(req.headers.get("cookie") ?? "")?.[1] ?? null;
/** null signs out. COOKIE_INSECURE=1 is for trying a production build on http://localhost. */
export function sessionCookie(token: string | null): string {
  const secure = process.env.NODE_ENV === "production" && process.env.COOKIE_INSECURE !== "1";
  return `${SESSION_COOKIE}=${token ?? ""}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${token ? SESSION_DAYS * 86_400 : 0}${secure ? "; Secure" : ""}`;
}
