import { AppError, type ErrorCode } from "@/lib/errors";
import type { Text } from "@/lib/types";

/* Runtime checks of what came from outside. Each returns the clean value or throws. */
export type Obj = Record<string, unknown>;
const bad = (code: ErrorCode = "INVALID"): never => {
  throw new AppError(code);
};

export function obj(v: unknown): Obj {
  return typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Obj) : bad();
}
/** Trimmed text; lengths are counted like maxLength in the browser. */
export function str(v: unknown, min: number, max: number): string {
  if (typeof v !== "string") return bad();
  // Postgres cannot store NUL or half a surrogate pair
  const s = v.replaceAll("\0", "").toWellFormed().trim();
  return s.length >= min && s.length <= max ? s : bad();
}
/** null for empty */
export const optional = (v: unknown, max: number) => (v === null || v === undefined ? null : str(v, 0, max) || null);
export const bool = (v: unknown): boolean => (typeof v === "boolean" ? v : bad());
export const int = (v: unknown, min: number, max: number): number => (typeof v === "number" && Number.isInteger(v) && v >= min && v <= max ? v : bad());
const MAX_ID = 2 ** 31 - 1;
export const id = (v: unknown) => int(v, 1, MAX_ID);
export const optionalId = (v: unknown) => (v === null || v === undefined ? null : id(v));
export function oneOf<T extends string>(v: unknown, all: readonly T[]): T {
  return all.find((x) => x === v) ?? bad();
}
/** Guests' lists come from their localStorage: whatever is not an id is left out. */
export const ids = (v: unknown): number[] => (Array.isArray(v) ? [...new Set(v.slice(0, 2000).filter((x): x is number => Number.isInteger(x) && x > 0 && x <= MAX_ID))] : []);
export function text(v: unknown, min: number, max: number): Text {
  const t = obj(v);
  return { az: str(t.az, min, max), ru: str(t.ru ?? "", 0, max), en: str(t.en ?? "", 0, max) };
}
export function email(v: unknown): string {
  const s = str(v, 3, 254).toLowerCase();
  return /^[^\s@<>"(),;:\\]+@[^\s@<>"(),;:\\]+\.[^\s@<>"(),;:\\.]{2,}$/.test(s) ? s : bad();
}
/** Not trimmed: spaces are part of a password. */
export const password = (v: unknown, min = 8): string => (typeof v === "string" && v.length >= min && v.length <= 200 ? v : bad());
