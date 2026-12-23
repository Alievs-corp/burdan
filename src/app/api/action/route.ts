import { QUIET } from "@/lib/actions";
import { AppError } from "@/lib/errors";
import { ACTIONS, type Ctx } from "@/server/actions";
import { cookieToken, readSession, renewSession, sessionCookie } from "@/server/auth";
import { obj } from "@/server/check";
import { dropFiles } from "@/server/files";
import { failure, readJson, reply, requireSameOrigin } from "@/server/http";
import { clientIp } from "@/server/limits";
import { viewerDb } from "@/server/snapshot";

export const dynamic = "force-dynamic";

/** The longest input is a news article in three languages. */
const MAX_BODY = 256 * 1024;

const quiet = new Set<string>(QUIET);

/** { name, input } → { result, db }; see lib/actions.ts */
export async function POST(req: Request) {
  let name = "";
  try {
    requireSameOrigin(req);
    const body = obj(await readJson(req, MAX_BODY));
    const known = typeof body.name === "string" && Object.hasOwn(ACTIONS, body.name) ? (body.name as keyof typeof ACTIONS) : null;
    if (!known) throw new AppError("INVALID");
    name = known;
    const token = cookieToken(req);
    const session = await readSession(token);
    const c: Ctx = { session, ...clientIp(req), viewer: session?.userId ?? null, dropped: [] };
    const result = await ACTIONS[known](c, body.input);
    // the change is saved by now: a file that cannot be removed is left for the daily cleaning
    await dropFiles(c.dropped).catch((e: Error) => console.error("[files] removing:", e.message));
    let cookie = c.cookie === undefined ? null : sessionCookie(c.cookie);
    if (!cookie && session?.stale) {
      await renewSession(session);
      cookie = sessionCookie(token);
    }
    return reply(quiet.has(known) ? { result } : { result, db: await viewerDb(c.viewer) }, cookie);
  } catch (e) {
    return failure(e, `action ${name}`);
  }
}
