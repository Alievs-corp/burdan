import { SITE_URL } from "@/lib/site";
import { attemptCookie, begin, googleOn } from "@/server/google";

export const dynamic = "force-dynamic";

/** The button "Continue with Google" leads here: ?locale=az&next=/sell */
export function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  if (!googleOn()) return new Response(null, { status: 302, headers: { Location: `${SITE_URL}/az/login` } });
  const { attempt, url } = begin(q.get("locale"), q.get("next"));
  return new Response(null, { status: 302, headers: { Location: url, "Set-Cookie": attemptCookie(attempt), "Cache-Control": "no-store" } });
}
