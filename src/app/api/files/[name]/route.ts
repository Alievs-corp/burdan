import { serveFile } from "@/server/files";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ name: string }> }) {
  return serveFile(req, (await params).name);
}
export const HEAD = GET;
