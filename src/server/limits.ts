import { AppError } from "@/lib/errors";

/*
 * Counters in memory: the site runs as one process, and a restart forgiving everybody is fine.
 * On globalThis because each route bundle has its own copy of this file.
 */
interface Count {
  n: number;
  until: number;
}
const shared = globalThis as unknown as { burdanCounts?: Map<string, Count> };
const counts = (shared.burdanCounts ??= new Map());
const MAX_KEYS = 100_000;

function bucket(key: string, ms: number): Count {
  const now = Date.now();
  let c = counts.get(key);
  if (!c || c.until <= now) {
    if (counts.size >= MAX_KEYS) {
      for (const [k, x] of counts) if (x.until <= now) counts.delete(k);
      // still full: forget the oldest
      for (const k of counts.keys()) {
        if (counts.size < MAX_KEYS) break;
        counts.delete(k);
      }
    }
    counts.delete(key);
    counts.set(key, (c = { n: 0, until: now + ms }));
  }
  return c;
}
/** Counts one attempt; throws RATE_LIMIT after `max` of them within `ms`. */
export function limit(key: string, max: number, ms: number) {
  const c = bucket(key, ms);
  if (c.n >= max) throw new AppError("RATE_LIMIT");
  c.n++;
}
/** `max` for one address; without a proxy everybody has the same one, so the limit is then wider. */
export function limitIp(from: Request | { ip: string; local: boolean }, what: string, max: number, ms: number) {
  const { ip, local } = from instanceof Request ? clientIp(from) : from;
  limit(`${what}:ip:${ip}`, local ? max * 20 : max, ms);
}
export const forgive = (key: string) => void counts.delete(key);
/** true only the first time within `ms` */
export function firstTime(key: string, ms: number): boolean {
  return bucket(key, ms).n++ === 0;
}
export const resetLimits = () => counts.clear();

/** An IPv6 customer owns a whole /64 network, so only that part counts. */
function network(ip: string): string {
  const v4 = /(\d+\.\d+\.\d+\.\d+)(?::\d+)?$/.exec(ip);
  if (v4) return v4[1];
  const [head, tail] = ip.replace(/^\[|\].*$/g, "").toLowerCase().split("::");
  const left = head.split(":").filter(Boolean);
  const right = tail?.split(":").filter(Boolean) ?? [];
  const all = tail === undefined ? left : [...left, ...Array<string>(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right];
  return all.slice(0, 4).map((x) => x.replace(/^0+(?=.)/, "")).join(":");
}
/** The last X-Forwarded-For entry is the one our own proxy wrote; the earlier ones can be invented by the visitor. */
export function clientIp(req: Request): { ip: string; local: boolean } {
  const raw = req.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() ?? "";
  const local = !raw || raw === "::1" || /(^|:)127\./.test(raw);
  return { ip: local ? "local" : network(raw), local };
}
