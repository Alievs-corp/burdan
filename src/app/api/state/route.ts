import { cookieToken, readSession, renewSession, sessionCookie } from "@/server/auth";
import { failure, reply } from "@/server/http";
import { limitIp } from "@/server/limits";
import { viewerDb } from "@/server/snapshot";

export const dynamic = "force-dynamic";

/** What this viewer may see now; 204 when the version he has (?v=) is still the newest. */
export async function GET(req: Request) {
  try {
    // an open page asks three times a minute, and a whole district can share one mobile address
    limitIp(req, "state", 1200, 60_000);
    const token = cookieToken(req);
    const session = await readSession(token);
    let cookie: string | null = null;
    if (session?.stale) {
      await renewSession(session);
      cookie = sessionCookie(token);
    }
    const db = await viewerDb(session?.userId ?? null);
    return reply(new URL(req.url).searchParams.get("v") === db.version ? null : db, cookie);
  } catch (e) {
    return failure(e, "state");
  }
}
