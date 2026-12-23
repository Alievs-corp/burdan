import { AppError } from "@/lib/errors";
import { cookieToken, readSession } from "@/server/auth";
import { cleanSometimes, saveUpload } from "@/server/files";
import { failure, reply, requireSameOrigin } from "@/server/http";
import { limit } from "@/server/limits";

export const dynamic = "force-dynamic";

/** The body is the file itself. Answers with its address for a listing, video, news item or promo. */
export async function POST(req: Request) {
  try {
    requireSameOrigin(req);
    const session = await readSession(cookieToken(req));
    if (!session) throw new AppError("LOGIN_REQUIRED");
    limit(`upload:user:${session.userId}`, 200, 3_600_000);
    // the declared type only chooses between two error texts
    const video = /^video\//i.test(req.headers.get("content-type") ?? "");
    const url = await saveUpload(session.userId, req.body, Number(req.headers.get("content-length") ?? 0) || 0, video);
    cleanSometimes();
    return reply({ url });
  } catch (e) {
    return failure(e, "upload");
  }
}
