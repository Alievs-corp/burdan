import { CITIES, cityName, toQuery } from "./format";
import { CONDITIONS, SORTS, type SearchParams } from "./types";

export function readParams(sp: URLSearchParams, fixedCategory?: string): SearchParams {
  const num = (k: string) => {
    const n = sp.get(k) ? Number(sp.get(k)) : NaN;
    return Number.isFinite(n) && n >= 0 ? n : undefined;
  };
  const oneOf = <T extends string>(k: string, xs: readonly T[]) => xs.find((x) => x === sp.get(k));
  const category = fixedCategory ?? (sp.get("category") || undefined);
  return {
    q: sp.get("q") || undefined,
    category,
    sub: (category && sp.get("sub")) || undefined,
    city: oneOf("city", CITIES),
    minPrice: num("minPrice"),
    maxPrice: num("maxPrice"),
    condition: oneOf("condition", CONDITIONS),
    delivery: sp.get("delivery") === "1" || undefined,
    vip: sp.get("vip") === "1" || undefined,
    sort: oneOf("sort", SORTS),
    page: Math.floor(num("page") ?? 0) || undefined,
  };
}

type Translate = (key: "resultsFor" | "allItems" | "vipTitle" | "cityTitle", values?: Record<string, string>) => string;

export function resultsTitle(p: SearchParams, category: string | undefined, locale: string, t: Translate): string {
  const city = p.city && cityName(p.city, locale);
  const base = p.q ? t("resultsFor", { q: p.q }) : (category ?? (p.vip ? t("vipTitle") : undefined));
  if (base) return city ? `${base} · ${city}` : base;
  return city ? t("cityTitle", { city }) : t("allItems");
}

export function canonicalSearchPath(p: SearchParams): string {
  const used = Object.entries(p).filter(([, v]) => v !== undefined);
  const [key] = used[0] ?? [];
  return `/search${used.length === 1 && (key === "city" || key === "vip") ? toQuery({ [key]: p[key] }) : ""}`;
}
