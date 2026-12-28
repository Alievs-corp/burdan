import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as start } from "@/app/api/auth/google/route";
import { GET as callback } from "@/app/api/auth/google/callback/route";
import { SITE_URL } from "@/lib/site";
import { db } from "./db";
import { resetLimits } from "./limits";
import { ADMIN, Browser, fresh, join } from "./test-kit";

vi.setConfig({ testTimeout: 30_000 });
let env: Awaited<ReturnType<typeof fresh>>;
beforeAll(async () => {
  env = await fresh({ GOOGLE_CLIENT_ID: "client", GOOGLE_CLIENT_SECRET: "secret" });
  await db(); // the first start takes longer than one test may
}, 240_000);
afterAll(async () => {
  await env.close();
  delete process.env.GOOGLE_CLIENT_ID;
  delete process.env.GOOGLE_CLIENT_SECRET;
});
beforeEach(() => resetLimits());
afterEach(() => vi.unstubAllGlobals());

const begin = (query = "") => {
  const res = start(new Request(`http://x/api/auth/google${query}`));
  return { to: new URL(res.headers.get("location")!), cookie: res.headers.get("set-cookie")!.split(";")[0] };
};
/** The whole way: `claims` is what Google says about the person. */
async function google(claims: Record<string, unknown>, { query = "", state, b = new Browser() }: { query?: string; state?: string; b?: Browser } = {}) {
  const { to, cookie } = begin(query);
  const token = { iss: "https://accounts.google.com", aud: "client", exp: Date.now() / 1000 + 600, nonce: to.searchParams.get("nonce"), email_verified: true, name: "Gül Google", ...claims };
  const ask = vi.fn(async () => Response.json({ id_token: `h.${Buffer.from(JSON.stringify(token)).toString("base64url")}.s` }));
  vi.stubGlobal("fetch", ask);
  const res = await callback(new Request(`http://x/api/auth/google/callback?code=c&state=${state ?? to.searchParams.get("state")}`, { headers: { cookie: `${cookie}${b.cookie ? `; burdan_session=${b.cookie}` : ""}` } }));
  const session = res.headers.getSetCookie().map((c) => /^burdan_session=([\w-]{43});/.exec(c)?.[1]).find(Boolean);
  if (session) b.cookie = session;
  return { to: res.headers.get("location")!.replace(SITE_URL, ""), signedIn: !!session, b, ask };
}

describe("Google", () => {
  it("sends the visitor to Google with a one-time state", () => {
    const { to } = begin("?locale=ru&next=/sell");
    expect(to.origin).toBe("https://accounts.google.com");
    expect(to.searchParams.get("redirect_uri")).toBe(`${SITE_URL}/api/auth/google/callback`);
    expect(to.searchParams.get("state")).not.toBe(begin().to.searchParams.get("state"));
  });

  it("makes an account once and signs in to it again", async () => {
    const a = await google({ sub: "1", email: "Gul@gmail.com" }, { query: "?locale=ru&next=/sell" });
    expect(a.to).toBe("/ru/sell");
    const one = await a.b.db();
    expect(one.users.find((u) => u.id === one.session)).toMatchObject({ name: "Gül Google", email: "gul@gmail.com", role: "USER", google: true, phone: null });
    // the address may change at Google, the number does not
    const again = await google({ sub: "1", email: "other@gmail.com" });
    expect(again.to).toBe("/az");
    expect((await again.b.db()).session).toBe(one.session);
    expect((await new Browser().db()).users.every((u) => u.google === undefined)).toBe(true);
    await again.b.ok("keepGuest", { guest: { favs: [1048], videoLikes: [] } });
    expect((await again.b.db()).favs).toEqual([1048]);
  });

  it("takes over an account made with the same address and ends its password and sessions", async () => {
    const old = await join("Köhnə Hesab", { email: "old@gmail.com" });
    const g = await google({ sub: "2", email: "old@gmail.com" });
    expect((await g.b.db()).session).toBe(old.id);
    expect((await old.db()).session).toBeNull();
    expect((await new Browser().act("login", { email: "old@gmail.com", password: "password-1", guest: {} })).error).toBe("BAD_CREDENTIALS");
  });

  it("leaves alone admins, addresses Google does not run and blocked accounts", async () => {
    await join("Başqa Poçt", { email: "own@mail.test" });
    expect(await google({ sub: "3", email: "own@mail.test" })).toMatchObject({ to: "/az/login?error=EMAIL_TAKEN", signedIn: false });
    expect(await google({ sub: "4", email: ADMIN.email, hd: "burdan.test" })).toMatchObject({ to: "/az/login?error=EMAIL_TAKEN", signedIn: false });
    await (await db()).query("update users set enabled = false where google_sub = '2'");
    expect(await google({ sub: "2", email: "old@gmail.com" })).toMatchObject({ to: "/az/login?error=BLOCKED", signedIn: false });
  });

  it("refuses a foreign state without asking Google, and tokens that are not for this visit", async () => {
    const foreign = await google({ sub: "5", email: "five@gmail.com" }, { state: "x" });
    expect(foreign).toMatchObject({ to: "/az/login?error=UNKNOWN", signedIn: false });
    expect(foreign.ask).not.toHaveBeenCalled();
    for (const bad of [{ aud: "another" }, { nonce: "x" }, { exp: 1 }, { iss: "https://evil.test" }, { email_verified: false }]) {
      expect((await google({ sub: "5", email: "five@gmail.com", ...bad })).signedIn, JSON.stringify(bad)).toBe(false);
    }
  });

  it("never leaves the site afterwards", async () => {
    expect((await google({ sub: "1", email: "gul@gmail.com" }, { query: "?next=//evil.test" })).to).toBe("/az");
  });
});
