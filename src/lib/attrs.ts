import { tr } from "./content";
import { group } from "./format";

/** Category-specific fields (like "year" and "mileage" for cars), keyed by category slug. */
export interface AttrDef {
  key: string;
  az: string;
  ru: string;
  en: string;
  type: "number" | "text" | "select";
  unit?: string;
  /** [stored az value, Russian label, English label] */
  options?: [string, string, string][];
}

const brand: AttrDef = { key: "brand", az: "Marka", ru: "Марка", en: "Brand", type: "text" };

export const ATTRS: Record<string, AttrDef[]> = {
  neqliyyat: [
    brand,
    { key: "year", az: "Buraxılış ili", ru: "Год выпуска", en: "Year", type: "number" },
    { key: "mileage", az: "Yürüş", ru: "Пробег", en: "Mileage", type: "number", unit: "km" },
    { key: "engine", az: "Mühərrik", ru: "Двигатель", en: "Engine", type: "text" },
    { key: "fuel", az: "Yanacaq", ru: "Топливо", en: "Fuel", type: "select", options: [["Benzin", "Бензин", "Petrol"], ["Dizel", "Дизель", "Diesel"], ["Hibrid", "Гибрид", "Hybrid"], ["Elektro", "Электро", "Electric"], ["Qaz", "Газ", "LPG"]] },
    { key: "gearbox", az: "Sürətlər qutusu", ru: "Коробка передач", en: "Gearbox", type: "select", options: [["Avtomat", "Автомат", "Automatic"], ["Mexaniki", "Механика", "Manual"], ["Variator", "Вариатор", "CVT"]] },
  ],
  "dasinmaz-emlak": [
    { key: "rooms", az: "Otaq sayı", ru: "Комнат", en: "Rooms", type: "number" },
    { key: "area", az: "Sahə", ru: "Площадь", en: "Area", type: "number", unit: "m²" },
    { key: "floor", az: "Mərtəbə", ru: "Этаж", en: "Floor", type: "text" },
    { key: "repair", az: "Təmir", ru: "Ремонт", en: "Renovated", type: "select", options: [["Var", "Есть", "Yes"], ["Yoxdur", "Нет", "No"]] },
  ],
  telefonlar: [brand, { key: "memory", az: "Yaddaş", ru: "Память", en: "Storage", type: "text" }, { key: "color", az: "Rəng", ru: "Цвет", en: "Colour", type: "text" }],
  elektronika: [brand],
  "ev-bag": [{ key: "material", az: "Material", ru: "Материал", en: "Material", type: "text" }],
  "sexsi-esyalar": [brand, { key: "size", az: "Ölçü", ru: "Размер", en: "Size", type: "text" }],
  "usaq-alemi": [{ key: "age", az: "Yaş", ru: "Возраст", en: "Age", type: "text" }],
  hobbi: [brand],
  heyvanlar: [{ key: "breed", az: "Cins", ru: "Порода", en: "Breed", type: "text" }, { key: "age", az: "Yaş", ru: "Возраст", en: "Age", type: "text" }],
  "temir-tikinti": [brand],
  ...Object.fromEntries(
    ["avto-hisseler", "kend-texnikasi", "xususi-texnika", "su-texnikasi", "idman", "istilik-soyutma", "televizorlar", "komputer-hisseleri", "sebeke", "printerler", "kosmetika", "etirler"].map((slug) => [slug, [brand]]),
  ),
  ayaqqabilar: [brand, { key: "size", az: "Ölçü", ru: "Размер", en: "Size", type: "text" }],
};

const NO_CONDITION = new Set(["dasinmaz-emlak", "heyvanlar", "mal-qara", "bitkiler", "erzaq"]);
export const hasCondition = (slug: string | undefined) => !NO_CONDITION.has(slug ?? "");

const UNIT_RU: Record<string, string> = { km: "км", "m²": "м²" };
export const attrLabel = (d: AttrDef, locale: string) => (locale === "en" ? d.en : locale === "ru" ? d.ru : d.az);
export const attrUnit = (d: AttrDef, locale: string) => (d.unit && locale === "ru" ? UNIT_RU[d.unit] : d.unit);
/** Stored value → text in the visitor's language. */
export function attrValue(d: AttrDef, raw: string, locale: string): string {
  const option = d.options?.find(([az]) => az === raw);
  if (option) return option[locale === "en" ? 2 : locale === "ru" ? 1 : 0];
  return d.unit ? `${/^\d+$/.test(raw) ? group(raw, locale) : raw} ${attrUnit(d, locale)}` : tr(raw, locale);
}

export function attrRows(slug: string, attrs: Record<string, string>, locale: string): [string, string][] {
  return (ATTRS[slug] ?? []).filter((d) => attrs[d.key]).map((d) => [attrLabel(d, locale), attrValue(d, attrs[d.key], locale)]);
}
