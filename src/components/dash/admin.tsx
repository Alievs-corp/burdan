"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent, type ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { allTexts, tr } from "@/lib/content";
import { categoryOf, fold, userOf } from "@/lib/catalog";
import { catName, cityName, fmtDate, money } from "@/lib/format";
import { deleteCategory, patchUser, resetDemo, saveCategory, setListingStatus, setReport, setVip, useDb } from "@/lib/store";
import type { Category, ListingStatus, ReportStatus } from "@/lib/types";
import { Icon } from "../icons";
import { Modal } from "../modal";
import { useAct, useAuth } from "../providers";
import { Avatar, Photo } from "../ui";
import { Bars, Card, DButton, Empty, PageHead, Pill, Stat, Table } from "./kit";

function SearchBox({ value, onChange }: { value: string; onChange: (q: string) => void }) {
  const t = useTranslations("Dash");
  return <input type="search" aria-label={t("search")} className="dash-input sm:!w-80" placeholder={t("search")} value={value} onChange={(e) => onChange(e.target.value)} />;
}

function Chips<T extends string>({ options, value, onChange }: { options: { v: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  const t = useTranslations("Dash");
  return (
    <div role="group" aria-label={t("status")} className="-mx-4 mb-6 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-none sm:mx-0 sm:px-0">
      {options.map((o) => (
        <button key={o.v} type="button" aria-pressed={value === o.v} onClick={() => onChange(o.v)} className={`min-h-11 shrink-0 rounded-[40px] border px-4 text-[14px] transition-colors ${value === o.v ? "border-panel-ink bg-panel-ink text-white" : "border-panel-line text-panel-mute hover:text-panel-ink"}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Confirm({ title, text, action, onClose, onYes }: { title: string; text: ReactNode; action: string; onClose: () => void; onYes: () => void }) {
  const tc = useTranslations("Common");
  return (
    <Modal open onClose={onClose} title={title}>
      <p className="text-panel-mute">{text}</p>
      <div className="mt-6 flex justify-end gap-2">
        <DButton variant="quiet" onClick={onClose}>
          {tc("cancel")}
        </DButton>
        <DButton variant="danger" onClick={onYes}>
          {action}
        </DButton>
      </div>
    </Modal>
  );
}

export function AdminOverview() {
  const t = useTranslations("Dash");
  const locale = useLocale();
  const db = useDb();
  const act = useAct();
  const [reset, setReset] = useState(false);
  const count = (s: ListingStatus) => db.listings.filter((l) => l.status === s).length;
  const byCity = [...new Set(db.listings.map((l) => l.city))].map((city) => ({ label: cityName(city, locale), value: db.listings.filter((l) => l.city === city).length }));
  return (
    <>
      <PageHead title={t("admin")} sub={t("adminSub")} />
      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <Stat label={t("activeListings")} value={String(count("ACTIVE"))} hint={`${t("status_SOLD")}: ${count("SOLD")} · ${t("status_HIDDEN")}: ${count("HIDDEN")}`} />
          <Stat label={t("users")} value={String(db.users.length)} />
          <Stat label={t("totalViews")} value={String(db.listings.reduce((a, l) => a + l.views, 0))} />
          <Stat label={t("openReports")} value={String(db.reports.filter((r) => r.status === "OPEN").length)} />
        </div>
        <div className="grid gap-6 xl:grid-cols-2">
          <Card title={t("byCategory")}>
            <Bars data={db.categories.map((c) => ({ label: catName(c, locale), value: db.listings.filter((l) => l.categoryId === c.id).length }))} />
          </Card>
          <Card title={t("byCity")}>
            <Bars data={byCity.sort((a, b) => b.value - a.value)} />
          </Card>
        </div>
        <Card title={t("resetTitle")} sub={t("resetText")}>
          <DButton variant="danger" onClick={() => setReset(true)}>
            {t("resetCta")}
          </DButton>
        </Card>
      </div>
      {reset && <Confirm title={t("resetTitle")} text={t("resetText")} action={t("resetCta")} onClose={() => setReset(false)} onYes={() => act(resetDemo, t("saved")) && setReset(false)} />}
    </>
  );
}

export function AdminUsers() {
  const t = useTranslations("Dash");
  const locale = useLocale();
  const db = useDb();
  const { user: me } = useAuth();
  const act = useAct();
  const [q, setQ] = useState("");
  const rows = db.users.filter((u) => fold(`${u.name} ${u.email}`).includes(fold(q.trim())));
  return (
    <>
      <PageHead title={t("users")} action={<SearchBox value={q} onChange={setQ} />} />
      <Card>
        {rows.length === 0 ? (
          <Empty>—</Empty>
        ) : (
          <Table head={[t("name"), t("role"), t("allListings"), t("joined"), t("status"), ""]} minWidth={860}>
            {rows.map((u) => (
              <tr key={u.id}>
                <td>
                  <div className="flex items-center gap-3">
                    <Avatar name={u.name} size={36} />
                    <div className="min-w-0" translate="no">
                      <p className="truncate">{u.name}</p>
                      <p className="truncate text-[12px] text-panel-mute">{u.email}</p>
                    </div>
                  </div>
                </td>
                <td>
                  <Pill tone={u.role === "ADMIN" ? "info" : "neutral"}>{t(`role_${u.role}`)}</Pill>
                </td>
                <td className="num">{db.listings.filter((l) => l.sellerId === u.id).length}</td>
                <td className="num whitespace-nowrap text-panel-mute">{fmtDate(u.joinedAt, locale, { day: true, month: "short", year: true })}</td>
                <td>
                  <Pill tone={u.enabled ? "good" : "bad"}>{u.enabled ? t("enabled") : t("disabled")}</Pill>
                </td>
                <td>
                  {u.id !== me?.id && (
                    <div className="flex justify-end gap-2">
                      <DButton variant="quiet" onClick={() => act(() => patchUser(u.id, { enabled: !u.enabled }), t("saved"))}>
                        {u.enabled ? t("block") : t("unblock")}
                      </DButton>
                      <DButton variant="quiet" onClick={() => act(() => patchUser(u.id, { role: u.role === "ADMIN" ? "USER" : "ADMIN" }), t("saved"))}>
                        {u.role === "ADMIN" ? t("makeUser") : t("makeAdmin")}
                      </DButton>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </>
  );
}

export function AdminListings() {
  const t = useTranslations("Dash");
  const locale = useLocale();
  const db = useDb();
  const act = useAct();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"" | ListingStatus>("");
  const rows = db.listings.filter((l) => (!status || l.status === status) && fold(`${allTexts(l.title).join(' ')} ${l.id} ${userOf(db, l.sellerId)?.name}`).includes(fold(q.trim()))).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return (
    <>
      <PageHead title={t("allListings")} action={<SearchBox value={q} onChange={setQ} />} />
      <Chips value={status} onChange={setStatus} options={(["", "ACTIVE", "SOLD", "HIDDEN"] as const).map((v) => ({ v, label: v ? t(`status_${v}`) : t("filterAll") }))} />
      <Card>
        {rows.length === 0 ? (
          <Empty>—</Empty>
        ) : (
          <Table head={[t("listing"), t("seller"), t("price"), t("reports"), t("status"), ""]} minWidth={980}>
            {rows.map((l) => {
              const c = categoryOf(db, l);
              const reports = db.reports.filter((r) => r.listingId === l.id && r.status === "OPEN").length;
              return (
                <tr key={l.id}>
                  <td>
                    <div className="flex items-center gap-3">
                      <span className="relative size-10 shrink-0 overflow-hidden rounded-[8px] bg-panel-soft">
                        <Photo src={l.photos[0]?.url} alt="" fill sizes="40px" className="object-cover" />
                      </span>
                      <div className="min-w-0 max-w-[220px]">
                        <Link href={`/listing/${l.id}`} className="block truncate hover:underline">
                          {tr(l.title, locale)}
                        </Link>
                        <p className="truncate text-[12px] text-panel-mute">
                          {c ? catName(c, locale) : "—"} · {cityName(l.city, locale)}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="whitespace-nowrap">{userOf(db, l.sellerId)?.name}</td>
                  <td className="num whitespace-nowrap">{money(l.price, locale)}</td>
                  <td>{reports ? <Pill tone="warn">{reports}</Pill> : <span className="text-panel-mute">—</span>}</td>
                  <td>
                    <span className="flex gap-1.5">
                      <Pill tone={l.status === "ACTIVE" ? "good" : l.status === "HIDDEN" ? "bad" : "neutral"}>{t(`status_${l.status}`)}</Pill>
                      {l.vip && <Pill tone="info">VIP</Pill>}
                    </span>
                  </td>
                  <td>
                    <div className="flex justify-end gap-1">
                      <DButton variant="quiet" className="!px-3 !text-[14px]" onClick={() => act(() => setVip(l.id, !l.vip), t("saved"))}>
                        {l.vip ? t("vipOff") : t("vipOn")}
                      </DButton>
                      <DButton variant="quiet" className="!px-3 !text-[14px]" onClick={() => act(() => setListingStatus(l.id, l.status === "HIDDEN" ? "ACTIVE" : "HIDDEN"), t("saved"))}>
                        <Icon name={l.status === "HIDDEN" ? "eye" : "eyeOff"} size={16} />
                        {l.status === "HIDDEN" ? t("show") : t("hide")}
                      </DButton>
                    </div>
                  </td>
                </tr>
              );
            })}
          </Table>
        )}
      </Card>
    </>
  );
}

const ICONS = ["car", "building", "phoneDevice", "laptop", "sofa", "shirt", "baby", "gamepad", "paw", "drill", "camera", "music", "bike", "tag", "sparkle"];

export function AdminCategories() {
  const t = useTranslations("Dash");
  const tc = useTranslations("Common");
  const locale = useLocale();
  const db = useDb();
  const act = useAct();
  const [edit, setEdit] = useState<(Omit<Category, "id"> & { id?: number }) | null>(null);
  const [toDelete, setToDelete] = useState<Category | null>(null);
  const rows = [...db.categories].sort((a, b) => a.sortOrder - b.sortOrder);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (edit && act(() => saveCategory(edit), t("saved"))) setEdit(null);
  };
  const label = "mb-2 block text-[14px] text-panel-mute";
  return (
    <>
      <PageHead
        title={t("categories")}
        action={
          <DButton variant="primary" onClick={() => setEdit({ slug: "", nameAz: "", nameRu: "", nameEn: "", icon: "tag", sortOrder: rows.length + 1, active: true })}>
            <Icon name="plus" size={18} /> {t("addCategory")}
          </DButton>
        }
      />
      <Card>
        <Table head={[t("categories"), t("slug"), t("allListings"), t("order"), t("status"), ""]} minWidth={820}>
          {rows.map((c) => (
            <tr key={c.id}>
              <td>
                <span className="flex items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-panel-soft">
                    <Icon name={c.icon} size={18} />
                  </span>
                  {catName(c, locale)}
                </span>
              </td>
              <td className="font-mono text-[13px] text-panel-mute">{c.slug}</td>
              <td className="num">{db.listings.filter((l) => l.categoryId === c.id).length}</td>
              <td className="num">{c.sortOrder}</td>
              <td>
                <Pill tone={c.active ? "good" : "neutral"}>{c.active ? t("status_ACTIVE") : t("status_HIDDEN")}</Pill>
              </td>
              <td>
                <div className="flex justify-end gap-1">
                  <DButton variant="quiet" onClick={() => setEdit({ ...c })} aria-label={`${tc("edit")}: ${catName(c, locale)}`}>
                    {tc("edit")}
                  </DButton>
                  <DButton variant="quiet" onClick={() => setToDelete(c)} aria-label={`${tc("delete")}: ${catName(c, locale)}`}>
                    <Icon name="trash" size={16} />
                  </DButton>
                </div>
              </td>
            </tr>
          ))}
        </Table>
      </Card>
      {toDelete && (
        <Confirm
          title={t("deleteCategory")}
          text={catName(toDelete, locale)}
          action={tc("delete")}
          onClose={() => setToDelete(null)}
          onYes={() => {
            act(() => deleteCategory(toDelete.id), t("saved"));
            setToDelete(null);
          }}
        />
      )}
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? tc("edit") : t("addCategory")}>
        {edit && (
          <form onSubmit={submit} className="space-y-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="c-az" className={label}>
                  {t("nameAz")}
                </label>
                <input id="c-az" required maxLength={60} className="dash-input" value={edit.nameAz} onChange={(e) => setEdit({ ...edit, nameAz: e.target.value })} />
              </div>
              <div>
                <label htmlFor="c-ru" className={label}>
                  {t("nameRu")}
                </label>
                <input id="c-ru" required maxLength={60} className="dash-input" value={edit.nameRu} onChange={(e) => setEdit({ ...edit, nameRu: e.target.value })} />
              </div>
              <div>
                <label htmlFor="c-en" className={label}>
                  {t("nameEn")}
                </label>
                <input id="c-en" required maxLength={60} className="dash-input" value={edit.nameEn} onChange={(e) => setEdit({ ...edit, nameEn: e.target.value })} />
              </div>
              <div>
                <label htmlFor="c-slug" className={label}>
                  {t("slug")}
                </label>
                <input id="c-slug" required pattern="[a-z0-9\-]{2,60}" title="a-z, 0-9, -" className="dash-input font-mono" value={edit.slug} onChange={(e) => setEdit({ ...edit, slug: e.target.value.toLowerCase() })} />
              </div>
              <div>
                <label htmlFor="c-order" className={label}>
                  {t("order")}
                </label>
                <input id="c-order" type="number" min={0} className="dash-input num" value={edit.sortOrder} onChange={(e) => setEdit({ ...edit, sortOrder: Number(e.target.value) })} />
              </div>
            </div>
            <fieldset>
              <legend className={label}>{t("icon")}</legend>
              <div className="flex flex-wrap gap-2">
                {ICONS.map((i) => (
                  <label key={i} className="relative cursor-pointer">
                    <input type="radio" name="icon" value={i} checked={edit.icon === i} onChange={() => setEdit({ ...edit, icon: i })} className="peer sr-only" />
                    <span className="flex size-11 items-center justify-center rounded-full border border-panel-line peer-checked:border-panel-ink peer-checked:bg-panel-soft peer-focus-visible:ring-2 peer-focus-visible:ring-violet">
                      <Icon name={i} size={18} />
                    </span>
                    <span className="sr-only">{i}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="flex min-h-11 items-center gap-3 text-[15px]">
              <input type="checkbox" checked={edit.active} onChange={(e) => setEdit({ ...edit, active: e.target.checked })} className="size-5 accent-[#5433eb]" />
              {t("status_ACTIVE")}
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <DButton type="button" variant="quiet" onClick={() => setEdit(null)}>
                {tc("cancel")}
              </DButton>
              <DButton type="submit" variant="primary">
                {tc("save")}
              </DButton>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}

export function AdminReports() {
  const t = useTranslations("Dash");
  const locale = useLocale();
  const db = useDb();
  const act = useAct();
  const [status, setStatus] = useState<"" | ReportStatus>("OPEN");
  const rows = db.reports.filter((r) => !status || r.status === status).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return (
    <>
      <PageHead title={t("reports")} />
      <Chips value={status} onChange={setStatus} options={(["OPEN", "RESOLVED", "DISMISSED", ""] as const).map((v) => ({ v, label: v ? t(`report_${v}`) : t("filterAll") }))} />
      {rows.length === 0 ? (
        <Empty>{t("noReports")}</Empty>
      ) : (
        <ul className="space-y-3">
          {rows.map((r) => {
            const l = db.listings.find((x) => x.id === r.listingId);
            if (!l) return null;
            return (
              <li key={r.id} className="flex flex-wrap items-start justify-between gap-4 rounded-[12px] border border-panel-line bg-panel-card p-6">
                <div className="min-w-0 max-w-full">
                  <div className="flex flex-wrap items-center gap-2">
                    <Pill tone={r.status === "OPEN" ? "warn" : r.status === "RESOLVED" ? "good" : "neutral"}>{t(`report_${r.status}`)}</Pill>
                    <span className="num text-[12px] text-panel-mute">{fmtDate(r.createdAt, locale)}</span>
                  </div>
                  <Link href={`/listing/${l.id}`} className="block truncate py-2.5 text-[16px] font-[480] hover:underline">
                    {tr(l.title, locale)}
                  </Link>
                  <p className="break-words text-[15px]">“{tr(r.reason, locale)}”</p>
                  <p className="mt-2 text-[13px] text-panel-mute">
                    {t("reporter")}: {userOf(db, r.reporterId)?.name} · {t("status")}: {t(`status_${l.status}`)}
                  </p>
                </div>
                {r.status === "OPEN" && (
                  <div className="flex flex-wrap gap-2">
                    {l.status !== "HIDDEN" && (
                      <DButton variant="danger" onClick={() => act(() => setListingStatus(l.id, "HIDDEN"), t("saved"))}>
                        <Icon name="eyeOff" size={16} /> {t("hide")}
                      </DButton>
                    )}
                    <DButton variant="ghost" onClick={() => act(() => setReport(r.id, "RESOLVED"), t("saved"))}>
                      <Icon name="check" size={16} /> {t("resolve")}
                    </DButton>
                    <DButton variant="quiet" onClick={() => act(() => setReport(r.id, "DISMISSED"), t("saved"))}>
                      {t("dismiss")}
                    </DButton>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
