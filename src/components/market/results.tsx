"use client";

import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useEffect, useId, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { usePathname, useRouter } from "@/i18n/navigation";
import { hasCondition } from "@/lib/attrs";
import { activeCategories, search, subOf } from "@/lib/catalog";
import { catName, CITIES, cityName, toQuery } from "@/lib/format";
import { activePromos, publicNews } from "@/lib/feed";
import { readParams, resultsTitle } from "@/lib/search-params";
import { useDb } from "@/lib/store";
import { CONDITIONS, SORTS, type Category, type Condition, type SearchParams, type Sort } from "@/lib/types";
import { Icon } from "../icons";
import { Pager } from "../ui";
import { NewsCard } from "../feed/news";
import { PromoTile } from "../feed/promo";
import { CategoryBar } from "./category-bar";
import { CardGrid } from "./listing-card";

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
          <select id={`${idPrefix}-cat`} className="market-input" value={draft.category ?? ""} onChange={(e) => set({ category: e.target.value || undefined, sub: undefined })}>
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
  // advertising after every sixth ad, starting with the third; each page begins with the next advertisement and carries the next news item
  const extras = useMemo(() => {
    const promos = activePromos(db, "SEARCH");
    const news = publicNews(db);
    const n = news[res.page % news.length];
    const at: Record<number, ReactNode[]> = {};
    // a short list gets them at the end
    const put = (after: number, x: ReactNode) => (at[Math.min(after, res.rows.length)] ??= []).push(x);
    promos.forEach((_, i) => {
      const p = promos[(res.page + i) % promos.length];
      if (i === 0 || 3 + 6 * i <= res.rows.length) put(3 + 6 * i, <PromoTile p={p} />);
    });
    if (n) put(8, <NewsCard n={n} tile />);
    return at;
  }, [db, res]);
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
  const currentSub = subOf(current, params.sub);
  const active = [params.q, params.city, params.minPrice, params.maxPrice, params.condition, params.delivery, params.vip].filter((x) => x !== undefined).length;
  const title = resultsTitle(params, current && catName(currentSub ?? current, locale), locale, t);
  const filters = (idPrefix: string) => <Filters key={spKey} params={params} categories={categories} fixedCategory={fixedCategory} onApply={apply} idPrefix={idPrefix} />;

  return (
    <div className="mx-auto max-w-[1440px] px-4 pb-16 sm:px-6 lg:px-10">
      <CategoryBar categories={categories} active={params.category} />

      {!!current?.subs.length && (
        <ul aria-label={t("subcategory")} className="-mx-4 flex gap-2 overflow-x-auto px-4 pt-5 scrollbar-none sm:mx-0 sm:flex-wrap sm:px-0">
          {[undefined, ...current.subs].map((s) => {
            const on = currentSub === s;
            return (
              <li key={s?.slug ?? ""} className="shrink-0">
                <button type="button" aria-pressed={on} onClick={() => apply({ ...params, sub: s?.slug, page: 0 })} className={`min-h-11 whitespace-nowrap rounded-full border px-4 text-[14px] font-medium ${on ? "border-hof bg-hof text-white" : "border-[#b0b0b0] bg-white hover:border-hof"}`}>
                  {s ? catName(s, locale) : tc("all")}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 pt-8">
        <div className="min-w-0">
          <h1 className="break-words text-[22px] font-semibold tracking-[-0.02em] sm:text-[28px]">{title}</h1>
          <p className="num mt-1 text-[14px] text-foggy" aria-live="polite">
            {t("count", { count: res.total })}
          </p>
        </div>
        <div className="flex w-full items-center gap-2 sm:w-auto">
          <button type="button" onClick={() => setDrawer(true)} aria-expanded={drawer} aria-controls={drawerId} className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full border border-[#b0b0b0] px-4 text-[14px] font-medium sm:flex-none lg:hidden">
            <Icon name="sliders" size={18} />
            {t("filters")}
            {active > 0 && <span className="num flex size-5 items-center justify-center rounded-full bg-hof text-[12px] text-white">{active}</span>}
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
              <CardGrid items={res.rows} priority={4} extras={extras} />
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
