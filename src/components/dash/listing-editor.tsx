"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRef, useState, type FormEvent } from "react";
import { Link, useRouter } from "@/i18n/navigation";
import { ATTRS, attrLabel, attrUnit, attrValue, hasCondition } from "@/lib/attrs";
import { tr } from "@/lib/content";
import { activeCategories } from "@/lib/catalog";
import { catName, CITIES, cityName, normalizePhone } from "@/lib/format";
import { AppError, saveListing, useDb } from "@/lib/store";
import { CONDITIONS, type Condition, type Listing, type Photo as PhotoT, type User } from "@/lib/types";
import { uploadPhoto } from "@/lib/upload";
import { Icon } from "../icons";
import { useAuth, useErrorText, useRun, useToast } from "../providers";
import { Photo, Spinner } from "../ui";
import { Card, DButton, Empty, PageHead } from "./kit";

const MAX_PHOTOS = 8;

export function ListingEditor({ id }: { id?: number }) {
  const t = useTranslations("Dash");
  const db = useDb();
  const { user } = useAuth();
  if (!user) return null;
  const listing = id ? db.listings.find((l) => l.id === id && (l.sellerId === user.id || user.role === "ADMIN")) : undefined;
  if (id && !listing) return <Empty>{t("notYours")}</Empty>;
  return <EditorForm key={id ?? "new"} listing={listing} user={user} />;
}

function EditorForm({ listing, user }: { listing?: Listing; user: User }) {
  const t = useTranslations("Dash");
  const tl = useTranslations("Listing");
  const tc = useTranslations("Common");
  const te = useTranslations("Errors");
  const locale = useLocale();
  const router = useRouter();
  const { toast } = useToast();
  const errorText = useErrorText();
  const { run, busy: saving } = useRun();
  const db = useDb();
  const open = activeCategories(db);
  // an ad may stay in a category that was switched off later
  const cats = [...open, ...db.categories.filter((c) => c.id === listing?.categoryId && !open.includes(c))];
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [saved, setSaved] = useState(false);
  const [photos, setPhotos] = useState<PhotoT[]>(listing?.photos ?? []);
  const [attrs, setAttrs] = useState<Record<string, string>>(listing?.attrs ?? {});
  const [form, setForm] = useState({
    title: listing?.title ?? "",
    description: listing?.description ?? "",
    price: listing ? String(listing.price) : "",
    negotiable: listing?.negotiable ?? false,
    delivery: listing?.delivery ?? false,
    condition: listing?.condition ?? ("GOOD" as Condition),
    city: listing?.city ?? user.city ?? "Bakı",
    district: listing?.district ?? "",
    categoryId: listing?.categoryId ?? 0,
    sub: listing?.sub ?? "",
    phone: listing?.phone ?? user.phone ?? "",
  });
  const set = (p: Partial<typeof form>) => setForm((f) => ({ ...f, ...p }));
  const category = cats.find((c) => c.id === form.categoryId);
  const slug = category?.slug ?? "";
  const defs = ATTRS[slug] ?? [];

  const addPhotos = async (files: FileList | null) => {
    const picked = [...(files ?? [])].slice(0, MAX_PHOTOS - photos.length);
    if (!picked.length) return;
    setUploading(true);
    for (const f of picked) {
      try {
        const url = await uploadPhoto(f);
        setPhotos((p) => [...p, { id: Math.max(0, ...p.map((x) => x.id)) + 1, url, credit: null, creditUrl: null }]);
      } catch (e) {
        toast(errorText(e), "error");
        // one bad picture does not stop the others; no connection or no space does
        if (!(e instanceof AppError && e.code === "PHOTO")) break;
      }
    }
    setUploading(false);
    if (fileInput.current) fileInput.current.value = "";
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    const phone = normalizePhone(form.phone);
    if (!phone) return toast(te("PHONE"), "error");
    let id = 0;
    const ok = await run(
      async () => {
        id = await saveListing(
          {
            ...form,
            sub: form.sub || null,
            phone,
            photos,
            title: form.title.trim(),
            description: form.description.trim(),
            price: Number(form.price),
            district: form.district.trim() || null,
            condition: hasCondition(slug) ? form.condition : null,
            // only the fields of the chosen category
            attrs: Object.fromEntries(defs.map((d) => [d.key, (attrs[d.key] ?? "").trim()]).filter(([, v]) => v)),
          },
          listing?.id,
        );
      },
      listing ? t("updated") : t(user.role === "ADMIN" ? "created" : "createdPending"),
    );
    if (!ok) return;
    setSaved(true); // the button stays off until the ad has opened
    router.push(`/listing/${id}`);
  };

  const label = "mb-2 block text-[14px] text-panel-mute";
  const check = "flex min-h-11 cursor-pointer items-center gap-3 text-[15px]";
  return (
    <>
      <div className="mb-4">
        <Link href="/cabinet/listings" className="inline-flex min-h-11 items-center gap-2 text-[14px] text-panel-mute hover:text-panel-ink">
          <Icon name="chevronLeft" size={16} /> {t("listings")}
        </Link>
      </div>
      <PageHead title={listing ? t("formTitleEdit") : t("formTitleNew")} sub={listing && tr(listing.title, locale)} />

      <form onSubmit={save} className="grid gap-6 xl:grid-cols-[1fr_1.25fr]">
        <Card title={t("photosTitle")} sub={t("photosHint")} className="h-fit">
          {photos.length > 0 && (
            <ul className="mb-4 grid grid-cols-3 gap-2 sm:grid-cols-4 xl:grid-cols-3">
              {photos.map((p, i) => (
                <li key={p.id} className="relative aspect-square overflow-hidden rounded-[8px] bg-panel-soft">
                  <Photo src={p.url} alt={`${i + 1}`} fill sizes="160px" className="object-cover" />
                  {i === 0 ? (
                    <span className="absolute bottom-1 left-1 rounded-full bg-white/90 px-2 py-0.5 text-[12px]">{t("cover")}</span>
                  ) : (
                    <button type="button" onClick={() => setPhotos((all) => [p, ...all.filter((x) => x.id !== p.id)])} className="absolute inset-x-1 bottom-1 min-h-8 truncate rounded-full bg-white/90 px-1 text-[12px]">
                      {t("makeCover")}
                    </button>
                  )}
                  <button type="button" onClick={() => setPhotos((all) => all.filter((x) => x.id !== p.id))} aria-label={`${t("removePhoto")} ${i + 1}`} className="absolute right-0.5 top-0.5 flex size-10 items-center justify-center rounded-full bg-white/90">
                    <Icon name="trash" size={16} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <input ref={fileInput} id="photo-input" type="file" accept="image/*" multiple className="peer sr-only" onChange={(e) => addPhotos(e.target.files)} disabled={uploading || photos.length >= MAX_PHOTOS} />
          <label htmlFor="photo-input" aria-busy={uploading || undefined} className={`flex min-h-24 cursor-pointer flex-col items-center justify-center gap-2 rounded-[16px] border border-dashed border-panel-ink/60 px-5 text-[15px] hover:bg-panel-soft peer-focus-visible:ring-2 peer-focus-visible:ring-violet ${photos.length >= MAX_PHOTOS ? "pointer-events-none opacity-40" : ""}`}>
            {uploading ? <Spinner /> : <Icon name="camera" size={24} />}
            {t("upload")} ({photos.length}/{MAX_PHOTOS})
          </label>
        </Card>

        <Card>
          <div className="space-y-6">
            <div>
              <label htmlFor="l-cat" className={label}>
                {t("fCategory")} <span aria-hidden="true">*</span>
              </label>
              <select id="l-cat" required className="dash-input" value={form.categoryId || ""} onChange={(e) => set({ categoryId: Number(e.target.value), sub: "" })}>
                <option value="" disabled>
                  {t("choose")}
                </option>
                {cats.map((c) => (
                  <option key={c.id} value={c.id}>
                    {catName(c, locale)}
                  </option>
                ))}
              </select>
            </div>
            {!!category?.subs.length && (
              <div>
                <label htmlFor="l-sub" className={label}>
                  {t("fSub")}
                </label>
                <select id="l-sub" className="dash-input" value={form.sub} onChange={(e) => set({ sub: e.target.value })}>
                  <option value="">{t("noSub")}</option>
                  {category.subs.map((s) => (
                    <option key={s.slug} value={s.slug}>
                      {catName(s, locale)}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label htmlFor="l-title" className={label}>
                {t("fTitle")}
              </label>
              <input id="l-title" required minLength={4} maxLength={100} className="dash-input" placeholder={t("fTitleHint")} value={form.title} onChange={(e) => set({ title: e.target.value })} />
            </div>
            <div className="grid gap-6 sm:grid-cols-2">
              <div>
                <label htmlFor="l-price" className={label}>
                  {t("fPrice")}
                </label>
                <input id="l-price" type="number" required min={1} max={10000000} step="0.01" inputMode="decimal" className="dash-input num" value={form.price} onChange={(e) => set({ price: e.target.value })} />
              </div>
              {hasCondition(slug) && (
                <div>
                  <label htmlFor="l-cond" className={label}>
                    {tl("condition")}
                  </label>
                  <select id="l-cond" className="dash-input" value={form.condition} onChange={(e) => set({ condition: e.target.value as Condition })}>
                    {CONDITIONS.map((c) => (
                      <option key={c} value={c}>
                        {tl(`condition_${c}`)}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              {defs.map((d) => (
                <div key={d.key}>
                  <label htmlFor={`a-${d.key}`} className={label}>
                    {attrLabel(d, locale)}
                    {d.unit ? ` (${attrUnit(d, locale)})` : ""}
                  </label>
                  {d.options ? (
                    <select id={`a-${d.key}`} className="dash-input" value={attrs[d.key] ?? ""} onChange={(e) => setAttrs({ ...attrs, [d.key]: e.target.value })}>
                      <option value="">—</option>
                      {d.options.map(([az]) => (
                        <option key={az} value={az}>
                          {attrValue(d, az, locale)}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input id={`a-${d.key}`} type={d.type} min={d.type === "number" ? 0 : undefined} maxLength={40} className="dash-input num" value={attrs[d.key] ?? ""} onChange={(e) => setAttrs({ ...attrs, [d.key]: e.target.value })} />
                  )}
                </div>
              ))}
            </div>
            <div>
              <label htmlFor="l-desc" className={label}>
                {t("fDescription")}
              </label>
              <textarea id="l-desc" required minLength={10} maxLength={3000} rows={6} className="dash-input" placeholder={t("fDescriptionHint")} value={form.description} onChange={(e) => set({ description: e.target.value })} />
            </div>
            <div className="grid gap-6 sm:grid-cols-2">
              <div>
                <label htmlFor="l-city" className={label}>
                  {tc("city")}
                </label>
                <select id="l-city" className="dash-input" value={form.city} onChange={(e) => set({ city: e.target.value })}>
                  {CITIES.map((c) => (
                    <option key={c} value={c}>
                      {cityName(c, locale)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="l-district" className={label}>
                  {t("fDistrict")}
                </label>
                <input id="l-district" maxLength={60} className="dash-input" value={form.district} onChange={(e) => set({ district: e.target.value })} />
              </div>
              <div>
                <label htmlFor="l-phone" className={label}>
                  {t("fPhone")}
                </label>
                <input id="l-phone" type="tel" required placeholder="050 000 00 00" className="dash-input num" value={form.phone} onChange={(e) => set({ phone: e.target.value })} />
              </div>
              <div>
                <label className={check}>
                  <input type="checkbox" className="size-5 accent-[#5433eb]" checked={form.negotiable} onChange={(e) => set({ negotiable: e.target.checked })} />
                  {tl("negotiable")}
                </label>
                <label className={check}>
                  <input type="checkbox" className="size-5 accent-[#5433eb]" checked={form.delivery} onChange={(e) => set({ delivery: e.target.checked })} />
                  {t("fDelivery")}
                </label>
              </div>
            </div>
            <div className="flex justify-end border-t border-panel-line pt-6">
              <DButton type="submit" variant="primary" disabled={uploading} busy={saving() || saved} className="w-full sm:w-auto">
                {listing ? tc("save") : t("publish")}
              </DButton>
            </div>
          </div>
        </Card>
      </form>
    </>
  );
}
