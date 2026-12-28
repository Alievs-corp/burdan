import { AppError, type ErrorCode } from "@/lib/errors";

const STATUS: Record<ErrorCode, number> = {
  BAD_CREDENTIALS: 401, LOGIN_REQUIRED: 401, BLOCKED: 403, FORBIDDEN: 403, NOT_FOUND: 404, EMAIL_TAKEN: 409, SLUG_TAKEN: 409, CATEGORY_IN_USE: 409, LIMIT: 409,
  INVALID: 400, LINK: 400, PLACE: 400, PHOTO: 400, VIDEO: 400, STORAGE_FULL: 413, RATE_LIMIT: 429, NETWORK: 500, UNKNOWN: 500,
};
const NO_STORE = { "Cache-Control": "private, no-store" };

export function reply(body: unknown, cookie?: string | null) {
  const headers = new Headers(NO_STORE);
  if (cookie) headers.set("Set-Cookie", cookie);
  return body === null ? new Response(null, { status: 204, headers }) : Response.json(body, { headers });
}
/** Known errors go out as a code; everything else only to the log (without the values Postgres puts into "detail"). */
export function failure(e: unknown, where: string) {
  const code = e instanceof AppError ? e.code : "UNKNOWN";
  if (code === "UNKNOWN") console.error(`[${where}]`, e instanceof Error ? (e.stack ?? e.message) : "unknown error");
  return Response.json({ error: code }, { status: STATUS[code], headers: NO_STORE });
}

const bare = (host: string) => host.trim().toLowerCase().replace(/:(80|443)$/, "");
/** Browsers send Origin with every POST and scripts cannot change it: another site's page is turned away here. */
export function requireSameOrigin(req: Request) {
  const origin = req.headers.get("origin") ?? "";
  const from = URL.canParse(origin) ? bare(new URL(origin).host) : "";
  const hosts = [req.headers.get("host"), req.headers.get("x-forwarded-host")?.split(",")[0]].flatMap((h) => (h ? [bare(h)] : []));
  if (!from || !hosts.includes(from)) throw new AppError("FORBIDDEN");
}

/** The body as JSON; stops reading as soon as it is too long. */
export async function readJson(req: Request, max: number): Promise<unknown> {
  if (!/^application\/json\s*(;|$)/i.test(req.headers.get("content-type") ?? "")) throw new AppError("INVALID");
  const parts: Uint8Array[] = [];
  let size = 0;
  if (Number(req.headers.get("content-length") ?? 0) > max) throw new AppError("INVALID");
  const reader = req.body?.getReader();
  for (let r = await reader?.read(); r && !r.done; r = await reader!.read()) {
    if ((size += r.value.length) > max) {
      await reader!.cancel().catch(() => {});
      throw new AppError("INVALID");
    }
    parts.push(r.value);
  }
  try {
    return JSON.parse(Buffer.concat(parts).toString("utf8"));
  } catch {
    throw new AppError("INVALID");
  }
}
