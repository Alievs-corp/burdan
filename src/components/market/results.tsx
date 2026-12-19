"use client";

import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useEffect, useId, useMemo, useState, type FormEvent } from "react";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { hasCondition } from "@/lib/attrs";
import { activeCategories, search } from "@/lib/catalog";
import { catName, CITIES, cityName, toQuery } from "@/lib/format";
import { useDb } from "@/lib/store";
import { CONDITIONS, SORTS, type Category, type Condition, type SearchParams, type Sort } from "@/lib/types";
import { Icon } from "../icons";
import { Pager } from "../ui";
import { CardGrid } from "./listing-card";

function readParams(sp: URLSearchParams, fixedCategory?: string): SearchParams {
  const num = (k: string) => {
    const n = sp.get(k) ? Number(sp.get(k)) : NaN;
    return Number.isFinite(n) && n >= 0 ? n : undefined;
  };
  const oneOf = <T extends string>(k: string, xs: readonly T[]) => xs.find((x) => x === sp.get(k));
  return {
    q: sp.get("q") || undefined,
    category: fixedCategory ?? (sp.get("category") || undefined),
    city: oneOf("city", CITIES),
    minPrice: num("minPrice"),
    maxPrice: num("maxPrice"),
    condition: oneOf("condition", CONDITIONS),
    delivery: sp.get("delivery") === "1" || undefined,
    vip: sp.get("vip") === "1" || undefined,
    sort: oneOf("sort", SORTS),
    page: num("page"),
  };
}

function Filters({ params, categories, fixedCategory, onApply, idPrefix }: { params: SearchParams; categories: Category[]; fixedCategory?: string; onApply: (p: SearchParams) => void; idPrefix: string }) {
  const t = useTranslations("Search");
  const tc = useTranslations("Common");
  const tl = useTranslations("Listing");
  const locale = useLocale();
  // remounted (key = query string) whenever the applied params change, so the draft always starts from them
  const [draft, setDraft] = useState(params);
  const set = (p: Partial<SearchParams>) => setDraft((d) => ({ ...d, ...p }));
  const price = (v: string) => (v === "" ? undefined : Math.max(0, Number(v)));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const { minPrice: a, maxPrice: b } = draft;
    // "from 500 to 100" is a slip, not an empty result
    onApply({ ...draft, ...(a != null && b != null && a > b ? { minPrice: b, maxPrice: a } : {}), page: 0 });
  };
  const label = "mb-1.5 block text-[14px] font-medium";
  const check = "flex min-h-11 cursor-pointer items-center gap-3 text-[15px]";
  return (
    <form onSubmit={submit} className="space-y-5">
      <div>
        <label htmlFor={`${idPrefix}-q`} className={label}>
          {t("q")}
        </label>
        <input id={`${idPrefix}-q`} className="market-input" value={draft.q ?? ""} onChange={(e) => set({ q: e.target.value || undefined })} />
      </div>
      {!fixedCategory && (
        <div>
          <label htmlFor={`${idPrefix}-cat`} className={label}>
            {t("category")}
          </label>
          <select id={`${idPrefix}-cat`} className="market-input" value={draft.category ?? ""} onChange={(e) => set({ category: e.target.value || undefined })}>
            <option value="">{tc("all")}</option>
            {categories.map((c) => (
              <option key={c.slug} value={c.slug}>
                {catName(c, locale)}
              </option>
            ))}
          </select>
        </div>
      )}
      <div>
        <label htmlFor={`${idPrefix}-city`} className={label}>
          {tc("city")}
        </label>
        <select id={`${idPrefix}-city`} className="market-input" value={draft.city ?? ""} onChange={(e) => set({ city: e.target.value || undefined })}>
          <option value="">{tc("anyCity")}</option>
          {CITIES.map((c) => (
            <option key={c} value={c}>
              {cityName(c, locale)}
            </option>
          ))}
        </select>
      </div>
      <fieldset>
        <legend className={label}>{t("price")}</legend>
        <div className="grid grid-cols-2 gap-3">
          <input type="number" inputMode="numeric" min={0} aria-label={t("min")} placeholder={t("min")} className="market-input num" value={draft.minPrice ?? ""} onChange={(e) => set({ minPrice: price(e.target.value) })} />
          <input type="number" inputMode="numeric" min={0} aria-label={t("max")} placeholder={t("max")} className="market-input num" value={draft.maxPrice ?? ""} onChange={(e) => set({ maxPrice: price(e.target.value) })} />
        </div>
      </fieldset>
      {hasCondition(draft.category) && (
        <div>
          <label htmlFor={`${idPrefix}-cond`} className={label}>
            {tl("condition")}
          </label>
          <select id={`${idPrefix}-cond`} className="market-input" value={draft.condition ?? ""} onChange={(e) => set({ condition: (e.target.value || undefined) as Condition | undefined })}>
            <option value="">{tc("all")}</option>
            {CONDITIONS.map((c) => (
              <option key={c} value={c}>
                {tl(`condition_${c}`)}
              </option>
            ))}
          </select>
        </div>
      )}
      <div>
        <label className={check}>
          <input type="checkbox" className="size-5 accent-[#222]" checked={!!draft.delivery} onChange={(e) => set({ delivery: e.target.checked || undefined })} />
          {t("withDelivery")}
        </label>
        <label className={check}>
          <input type="checkbox" className="size-5 accent-[#222]" checked={!!draft.vip} onChange={(e) => set({ vip: e.target.checked || undefined })} />
          {t("onlyVip")}
        </label>
      </div>
      <div className="flex items-center justify-between gap-3 border-t border-hair pt-5">
        <button type="button" className="min-h-11 shrink-0 rounded-lg px-1 text-[15px] font-medium underline underline-offset-2" onClick={() => onApply({ category: fixedCategory, sort: params.sort })}>
          {t("clear")}
        </button>
        <button type="submit" className="min-h-12 min-w-0 flex-1 truncate rounded-lg bg-hof px-3 text-[15px] font-medium text-white">
          {t("showResults")}
        </button>
      </div>
    </form>
  );
}

export function ResultsView({ fixedCategory }: { fixedCategory?: string }) {
  const t = useTranslations("Search");
  const tc = useTranslations("Common");
  const locale = useLocale();
  const sp = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const db = useDb();
  const spKey = sp.toString();
  const params = useMemo(() => readParams(new URLSearchParams(spKey), fixedCategory), [spKey, fixedCategory]);
  const res = useMemo(() => search(db, params), [db, params]);
  const [drawer, setDrawer] = useState(false);
  const drawerId = useId();

  const apply = (p: SearchParams) => {
    const { category, page, ...rest } = p;
    setDrawer(false);
    const paging = (page ?? 0) !== (params.page ?? 0);
    router.replace(`${pathname}${toQuery({ ...rest, ...(fixedCategory ? {} : { category }), page: page || undefined })}`, { scroll: paging });
  };

  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawer(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [drawer]);

  const categories = activeCategories(db);
  const current = categories.find((c) => c.slug === params.category);
  const active = [params.q, params.city, params.minPrice, params.maxPrice, params.condition, params.delivery, params.vip].filter((x) => x !== undefined).length;
  const title = params.q ? t("resultsFor", { q: params.q }) : current ? catName(current, locale) : params.vip ? t("vipTitle") : t("allItems");
  const filters = (idPrefix: string) => <Filters key={spKey} params={params} categories={categories} fixedCategory={fixedCategory} onApply={apply} idPrefix={idPrefix} />;

  return (
    <div className="mx-auto max-w-[1440px] px-4 pb-16 sm:px-6 lg:px-10">
      {/* category tabs: icon above label, active = 2px black underline */}
      <nav aria-label={t("category")} className="-mx-4 overflow-x-auto border-b border-hair px-4 scrollbar-none sm:-mx-6 sm:px-6 lg:-mx-10 lg:px-10">
        <ul className="flex w-max gap-7 pt-4">
          {categories.map((c) => {
            const on = params.category === c.slug;
            return (
              <li key={c.slug}>
                <Link
                  href={`/c/${c.slug}`}
                  aria-current={on ? "page" : undefined}
                  className={`flex min-h-11 min-w-11 flex-col items-center gap-1.5 border-b-2 pb-3 text-[12px] font-medium transition-colors ${on ? "border-hof text-hof" : "border-transparent text-foggy hover:border-deco hover:text-hof"}`}
                >
                  <Icon name={c.icon} size={24} strokeWidth={1.5} />
                  {catName(c, locale)}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 pt-8">
        <div className="min-w-0">
          <h1 className="break-words text-[22px] font-semibold tracking-[-0.02em] sm:text-[28px]">{title}</h1>
          <p className="num mt-1 text-[14px] text-foggy" aria-live="polite">
            {t("count", { count: res.total })}
            {params.city ? ` · ${cityName(params.city, locale)}` : ""}
          </p>
        </div>
        <div className="flex w-full items-center gap-2 sm:w-auto">
          <button type="button" onClick={() => setDrawer(true)} aria-expanded={drawer} aria-controls={drawerId} className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full border border-[#b0b0b0] px-4 text-[14px] font-medium sm:flex-none lg:hidden">
            <Icon name="sliders" size={18} />
            {t("filters")}
            {active > 0 && <span className="num flex size-5 items-center justify-center rounded-full bg-hof text-[11px] text-white">{active}</span>}
          </button>
          <select aria-label={t("sort")} value={params.sort ?? "newest"} onChange={(e) => apply({ ...params, sort: e.target.value as Sort, page: 0 })} className="min-h-11 min-w-0 flex-1 rounded-full border border-[#b0b0b0] bg-white px-4 text-[14px] font-medium sm:flex-none">
            {SORTS.map((s) => (
              <option key={s} value={s}>
                {t(`sort_${s}`)}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid gap-10 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="hidden lg:block" aria-label={t("filters")}>
          <div className="sticky top-24 max-h-[calc(100dvh-7rem)] overflow-y-auto rounded-card border border-hair p-5">
            <h2 className="mb-5 text-[16px] font-semibold">{t("filters")}</h2>
            {filters("side")}
          </div>
        </aside>
        <section aria-label={title} className="min-w-0">
          {res.rows.length === 0 ? (
            <div className="rounded-card bg-faint px-6 py-16 text-center">
              <Icon name="search" size={32} className="mx-auto text-foggy" />
              <h2 className="mt-4 text-[20px] font-semibold">{t("emptyTitle")}</h2>
              <p className="mt-2 text-foggy">{t("emptyText")}</p>
              <button type="button" onClick={() => apply({ category: fixedCategory })} className="mt-6 min-h-11 rounded-lg border border-hof px-5 text-[14px] font-medium hover:bg-white">
                {t("clear")}
              </button>
            </div>
          ) : (
            <>
              <CardGrid items={res.rows} priority={4} />
              <Pager page={res.page} totalPages={res.totalPages} onPage={(page) => apply({ ...params, page })} />
            </>
          )}
        </section>
      </div>

      {drawer && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-labelledby={`${drawerId}-t`} id={drawerId}>
          <button type="button" aria-label={tc("close")} className="absolute inset-0 bg-black/40" onClick={() => setDrawer(false)} />
          <div className="absolute inset-x-0 bottom-0 max-h-[88dvh] animate-zone-in overflow-y-auto rounded-t-[20px] bg-white p-5 pb-8 shadow-[var(--shadow-overlay)]">
            <div className="mb-5 flex items-center justify-between">
              <h2 id={`${drawerId}-t`} className="text-[18px] font-semibold">
                {t("filters")}
              </h2>
              <button type="button" autoFocus onClick={() => setDrawer(false)} aria-label={tc("close")} className="flex size-11 items-center justify-center rounded-full hover:bg-faint">
                <Icon name="x" />
              </button>
            </div>
            {filters("drawer")}
          </div>
        </div>
      )}
    </div>
  );
}
