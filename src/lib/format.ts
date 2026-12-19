import type { Category } from "./types";

export const CITIES = ["Bakı", "Sumqayıt", "Gəncə", "Xırdalan", "Mingəçevir", "Şirvan", "Lənkəran", "Şəki", "Quba", "Qəbələ", "Şamaxı", "Naxçıvan"] as const;
const CITY_EN: Record<string, string> = { Bakı: "Baku", Sumqayıt: "Sumgait", Gəncə: "Ganja", Xırdalan: "Khirdalan", Mingəçevir: "Mingachevir", Şirvan: "Shirvan", Lənkəran: "Lankaran", Şəki: "Shaki", Quba: "Guba", Qəbələ: "Gabala", Şamaxı: "Shamakhi", Naxçıvan: "Nakhchivan" };
const CITY_RU: Record<string, string> = { Bakı: "Баку", Sumqayıt: "Сумгаит", Gəncə: "Гянджа", Xırdalan: "Хырдалан", Mingəçevir: "Мингячевир", Şirvan: "Ширван", Lənkəran: "Лянкяран", Şəki: "Шеки", Quba: "Губа", Qəbələ: "Габала", Şamaxı: "Шамахы", Naxçıvan: "Нахчыван" };
export const cityName = (c: string, locale: string) => (locale === "en" ? CITY_EN[c] : locale === "ru" ? CITY_RU[c] : c) ?? c;

// Formatting is done by hand, not with Intl: Node and browsers ship different CLDR data for "az",
// which would make server and client HTML disagree.
/** thousands and decimal separators */
const SEP: Record<string, [string, string]> = { az: [".", ","], ru: ["\u00a0", ","], en: [",", "."] };
export const group = (digits: string, locale: string) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, (SEP[locale] ?? SEP.az)[0]);
export function money(value: number, locale = "az"): string {
  const fixed = value % 1 === 0 ? String(Math.round(value)) : value.toFixed(2);
  const [int, frac] = fixed.split(".");
  return `${group(int, locale)}${frac ? (SEP[locale] ?? SEP.az)[1] + frac : ""} ₼`;
}

/** Whole numbers with the same separators as prices: 1.024 (az), 1 024 (ru), 1,024 (en). */
export const num = (value: number, locale: string) => money(value, locale).replace(/\s₼$/, "");

export function catName(c: Pick<Category, "nameAz" | "nameRu" | "nameEn">, locale: string) {
  return locale === "en" ? c.nameEn : locale === "ru" ? c.nameRu : c.nameAz;
}

const MONTHS: Record<string, { long: string[]; short: string[] }> = {
  az: {
    long: ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avqust", "sentyabr", "oktyabr", "noyabr", "dekabr"],
    short: ["yan", "fev", "mar", "apr", "may", "iyn", "iyl", "avq", "sen", "okt", "noy", "dek"],
  },
  ru: {
    long: ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"],
    short: ["янв", "фев", "мар", "апр", "мая", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"],
  },
  en: {
    long: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
    short: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  },
};
type DateStyle = { day?: boolean; month: "short" | "long"; year?: boolean; time?: boolean };

/** Local wall-clock timestamps without a zone ("2026-12-18T17:17:18") are printed as written. */
export function fmtDate(iso: string, locale: string, o: DateStyle = { day: true, month: "long", year: true }) {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(iso);
  if (!m) return iso;
  const names = (MONTHS[locale] ?? MONTHS.az)[o.month];
  const date = [o.day && String(Number(m[3])), names[Number(m[2]) - 1], o.year && m[1]].filter(Boolean).join(" ");
  return o.time && m[4] ? `${date}, ${m[4]}:${m[5]}` : date;
}
export const shortDay: DateStyle = { day: true, month: "short" };

export function nowLocal(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

/** 0 for today, 1 for yesterday, … in the visitor's own calendar */
export function daysAgo(iso: string): number {
  const day = (s: string) => Date.parse(`${s.slice(0, 10)}T00:00:00Z`) / 86_400_000;
  return day(nowLocal()) - day(iso);
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toLocaleUpperCase("az"))
    .join("");
}

export function toQuery(params: Record<string, string | number | boolean | undefined | null>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === "" || v === false) continue;
    sp.set(k, v === true ? "1" : String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}

/** "0500000012", "+994 50 000 00 12" → "+994 50 000 00 12"; null when it is not an Azerbaijani number. */
export function normalizePhone(raw: string): string | null {
  const d = raw.replace(/\D/g, "").replace(/^994/, "").replace(/^0/, "");
  return /^[1-9]\d{8}$/.test(d) ? `+994 ${d.slice(0, 2)} ${d.slice(2, 5)} ${d.slice(5, 7)} ${d.slice(7)}` : null;
}
