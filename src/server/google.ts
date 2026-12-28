import { createHash, randomBytes } from "node:crypto";
import { routing, type Locale } from "@/i18n/routing";
import { AppError } from "@/lib/errors";
import { safeNext } from "@/lib/safe-next";
import { SITE_URL } from "@/lib/site";
import { closeSession, openSession, type Session } from "./auth";
import { email, obj, type Obj } from "./check";
import { write } from "./db";
import { bakuNow } from "./time";

/* "Continue with Google": the OpenID Connect code flow with PKCE. The browser only carries a one-time code. */

/** Without both variables the button is not shown. */
export const googleOn = () => !!process.env.GOOGLE_CLIENT_ID && !!process.env.GOOGLE_CLIENT_SECRET;
const CALLBACK = `${SITE_URL}/api/auth/google/callback`;
const random = () => randomBytes(32).toString("base64url");

// ---- the attempt, kept in a cookie of this browser ---------------------------------------------
const COOKIE = "burdan_google";
export interface Attempt {
  state: string;
  verifier: string;
  nonce: string;
  locale: Locale;
  next: string;
}
export function attemptCookie(a: Attempt | null): string {
  const value = a ? Buffer.from(JSON.stringify(a)).toString("base64url") : "";
  return `${COOKIE}=${value}; Path=/api/auth/google; HttpOnly; SameSite=Lax; Max-Age=${a ? 600 : 0}${SITE_URL.startsWith("https:") ? "; Secure" : ""}`;
}
const toLocale = (v: unknown): Locale => routing.locales.find((l) => l === v) ?? routing.defaultLocale;
export function readAttempt(req: Request): Attempt | null {
  const raw = new RegExp(`(?:^|;\\s*)${COOKIE}=([\\w-]+)`).exec(req.headers.get("cookie") ?? "")?.[1];
  if (!raw) return null;
  try {
    const x = obj(JSON.parse(Buffer.from(raw, "base64url").toString("utf8")));
    const [state, verifier, nonce] = [x.state, x.verifier, x.nonce].map((v) => (typeof v === "string" && v.length === 43 ? v : null));
    return state && verifier && nonce ? { state, verifier, nonce, locale: toLocale(x.locale), next: safeNext(typeof x.next === "string" ? x.next : null, "/") } : null;
  } catch {
    return null;
  }
}

export function begin(locale: string | null, next: string | null): { attempt: Attempt; url: string } {
  const path = safeNext(next, "/");
  const attempt: Attempt = { state: random(), verifier: random(), nonce: random(), locale: toLocale(locale), next: path.length > 500 ? "/" : path };
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: CALLBACK,
    response_type: "code",
    scope: "openid email profile",
    state: attempt.state,
    nonce: attempt.nonce,
    code_challenge: createHash("sha256").update(attempt.verifier).digest("base64url"),
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();
  return { attempt, url: url.toString() };
}

// ---- who it is ---------------------------------------------------------------------------------
export interface GoogleUser {
  sub: string;
  email: string;
  name: string;
  /** Google itself runs this mailbox, so the person surely owns the address today */
  owner: boolean;
}
/** The token comes straight from Google over TLS, so its signature needs no check (OpenID Connect Core 3.1.3.7). */
export async function exchange(code: string, a: Attempt): Promise<GoogleUser> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({ code, client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!, redirect_uri: CALLBACK, grant_type: "authorization_code", code_verifier: a.verifier }),
    signal: AbortSignal.timeout(10_000),
  });
  const body = (await res.json().catch(() => ({}))) as { id_token?: string; error?: string };
  if (!res.ok || typeof body.id_token !== "string") throw new Error(`Google token answer: ${res.status} ${String(body.error ?? "").slice(0, 80)}`);
  const t: Obj = obj(JSON.parse(Buffer.from(body.id_token.split(".")[1] ?? "", "base64url").toString("utf8")));
  const good = (t.iss === "https://accounts.google.com" || t.iss === "accounts.google.com") && t.aud === process.env.GOOGLE_CLIENT_ID && t.nonce === a.nonce && typeof t.exp === "number" && t.exp * 1000 > Date.now() - 60_000;
  if (!good || typeof t.sub !== "string" || !t.sub || t.email_verified !== true) throw new AppError("INVALID");
  const mail = email(t.email);
  const name = (typeof t.name === "string" ? t.name : "").replaceAll("\0", "").trim().slice(0, 80).toWellFormed().trim();
  return { sub: t.sub, email: mail, name: name.length >= 2 ? name : mail.split("@")[0].padEnd(2, "_").slice(0, 80), owner: mail.endsWith("@gmail.com") || (typeof t.hd === "string" && !!t.hd) };
}

/** Finds or makes the account and signs in; returns the token for the session cookie. */
export function enterWithGoogle(g: GoogleUser, old: Session | null): Promise<string> {
  return write(async (q) => {
    interface Row {
      id: number;
      role: string;
      enabled: boolean;
    }
    let [u] = await q.query<Row>("select id, role, enabled from users where google_sub = $1", [g.sub]);
    if (!u) {
      [u] = await q.query<Row>("insert into users (name, email, joined_at, google_sub) values ($1, $2, $3, $4) on conflict do nothing returning id, role, enabled", [g.name, g.email, bakuNow(), g.sub]);
    }
    if (!u) {
      // the address has an account with a password. Nobody confirmed that address when it was made, so a stranger may have
      // taken it in advance: its password and open sessions end here. An admin keeps signing in with the password.
      [u] = await q.query<Row>("select id, role, enabled from users where email = $1 and google_sub is null for update", [g.email]);
      if (!u || !g.owner || u.role === "ADMIN") throw new AppError("EMAIL_TAKEN");
      if (!u.enabled) throw new AppError("BLOCKED");
      await q.query("update users set google_sub = $2, pass = null where id = $1", [u.id, g.sub]);
      await q.query("delete from sessions where user_id = $1", [u.id]);
    }
    if (!u.enabled) throw new AppError("BLOCKED");
    if (old) await closeSession(q, old.hash);
    return openSession(q, u.id);
  });
}
