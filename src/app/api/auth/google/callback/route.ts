import { AppError } from "@/lib/errors";
import { SITE_URL } from "@/lib/site";
import { cookieToken, readSession, sessionCookie } from "@/server/auth";
import { attemptCookie, enterWithGoogle, exchange, googleOn, readAttempt } from "@/server/google";
import { limitIp } from "@/server/limits";

export const dynamic = "force-dynamic";

/** Google sends the visitor back here with ?code&state, or with ?error when they changed their mind. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const a = readAttempt(req);
  const headers = new Headers({ "Cache-Control": "no-store", "Set-Cookie": attemptCookie(null) });
  const go = (path: string) => {
    headers.set("Location", `${SITE_URL}/${a?.locale ?? "az"}${path}`);
    return new Response(null, { status: 302, headers });
  };
  const login = (error?: string) => {
    const back = new URLSearchParams({ ...(a && a.next !== "/" ? { next: a.next } : {}), ...(error ? { error } : {}) }).toString();
    return go(`/login${back && `?${back}`}`);
  };
  try {
    if (!googleOn()) return login();
    limitIp(req, "google", 60, 15 * 60_000);
    const code = q.get("code");
    // the state ties the answer to this browser: a link made by somebody else signs nobody in
    if (!a || q.get("state") !== a.state) return login("UNKNOWN");
    if (!code) return login(q.get("error") === "access_denied" ? undefined : "UNKNOWN");
    const token = await enterWithGoogle(await exchange(code, a), await readSession(cookieToken(req)));
    headers.append("Set-Cookie", sessionCookie(token));
    return go(a.next === "/" ? "" : a.next);
  } catch (e) {
    if (e instanceof AppError) return login(e.code);
    console.error("[google]", e instanceof Error ? e.message : "unknown error");
    return login("UNKNOWN");
  }
}
