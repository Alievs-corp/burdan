/** Category-specific fields (like "year" and "mileage" for cars), keyed by category slug. */
export interface AttrDef {
  key: string;
  az: string;
  en: string;
  type: "number" | "text" | "select";
  unit?: string;
  /** [stored az value, English label] */
  options?: [string, string][];
}

const brand: AttrDef = { key: "brand", az: "Marka", en: "Brand", type: "text" };

export const ATTRS: Record<string, AttrDef[]> = {
  neqliyyat: [
    brand,
    { key: "year", az: "Buraxılış ili", en: "Year", type: "number" },
    { key: "mileage", az: "Yürüş", en: "Mileage", type: "number", unit: "km" },
    { key: "engine", az: "Mühərrik", en: "Engine", type: "text" },
    { key: "fuel", az: "Yanacaq", en: "Fuel", type: "select", options: [["Benzin", "Petrol"], ["Dizel", "Diesel"], ["Hibrid", "Hybrid"], ["Elektro", "Electric"], ["Qaz", "LPG"]] },
    { key: "gearbox", az: "Sürətlər qutusu", en: "Gearbox", type: "select", options: [["Avtomat", "Automatic"], ["Mexaniki", "Manual"], ["Variator", "CVT"]] },
  ],
  "dasinmaz-emlak": [
    { key: "rooms", az: "Otaq sayı", en: "Rooms", type: "number" },
    { key: "area", az: "Sahə", en: "Area", type: "number", unit: "m²" },
    { key: "floor", az: "Mərtəbə", en: "Floor", type: "text" },
    { key: "repair", az: "Təmir", en: "Renovated", type: "select", options: [["Var", "Yes"], ["Yoxdur", "No"]] },
  ],
  telefonlar: [brand, { key: "memory", az: "Yaddaş", en: "Storage", type: "text" }, { key: "color", az: "Rəng", en: "Colour", type: "text" }],
  elektronika: [brand],
  "ev-bag": [{ key: "material", az: "Material", en: "Material", type: "text" }],
  "sexsi-esyalar": [brand, { key: "size", az: "Ölçü", en: "Size", type: "text" }],
  "usaq-alemi": [{ key: "age", az: "Yaş", en: "Age", type: "text" }],
  hobbi: [brand],
  heyvanlar: [{ key: "breed", az: "Cins", en: "Breed", type: "text" }, { key: "age", az: "Yaş", en: "Age", type: "text" }],
  "temir-tikinti": [brand],
};

const NO_CONDITION = new Set(["dasinmaz-emlak", "heyvanlar"]);
export const hasCondition = (slug: string | undefined) => !NO_CONDITION.has(slug ?? "");

export function attrRows(slug: string, attrs: Record<string, string>, locale: string): [string, string][] {
  return (ATTRS[slug] ?? [])
    .filter((d) => attrs[d.key])
    .map((d) => {
      const raw = attrs[d.key];
      const grouped = d.unit && /^\d+$/.test(raw) ? raw.replace(/\B(?=(\d{3})+(?!\d))/g, locale === "en" ? "," : ".") : raw;
      const value = locale === "en" ? (d.options?.find(([v]) => v === raw)?.[1] ?? grouped) : grouped;
      return [locale === "en" ? d.en : d.az, d.unit ? `${value} ${d.unit}` : value];
    });
}
