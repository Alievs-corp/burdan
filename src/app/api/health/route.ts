import { db } from "@/server/db";

export const dynamic = "force-dynamic";

/** 503 when the database does not answer: the container is then not given visitors. The first call also starts the database. */
export async function GET() {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const late = new Promise<never>((_, fail) => (timer = setTimeout(() => fail(new Error("no answer in 4 s")), 4000)));
    await Promise.race([db().then((d) => d.query("select 1")), late]);
    return Response.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[health] database:", e instanceof Error ? e.message : "unknown error");
    return Response.json({ status: "error" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  } finally {
    clearTimeout(timer);
  }
}
