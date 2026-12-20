"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent, type ReactNode } from "react";
import { allNews, pick, promosOf } from "@/lib/feed";
import { fmtDate } from "@/lib/format";
import { shrinkPhoto } from "@/lib/photo-file";
import { deleteNews, deletePromo, saveNews, savePromo, useDb, type NewsInput, type PromoInput } from "@/lib/store";
import { NEWS_TOPICS, PROMO_PLACES, type News, type NewsTopic, type Promo, type PromoPlace, type Text } from "@/lib/types";
import { Icon } from "../icons";
import { Modal } from "../modal";
import { useAct, useToast } from "../providers";
import { Photo, Spinner } from "../ui";
import { Card, Confirm, DButton, Empty, PageHead, Pill, Table } from "./kit";

const label = "mb-2 block text-[14px] text-panel-mute";
const LANGS = ["az", "ru", "en"] as const;
const emptyText: Text = { az: "", ru: "", en: "" };

/** One field per language; only Azerbaijani is required. */
function TextFields({ id, name, value, onChange, max, long = false, optional = false }: { id: string; name: string; value: Text; onChange: (t: Text) => void; max: number; long?: boolean; optional?: boolean }) {
  return LANGS.map((l) => {
    const props = { id: `${id}-${l}`, lang: l, required: l === "az" && !optional, maxLength: max, className: "dash-input", value: value[l], onChange: (e: { target: { value: string } }) => onChange({ ...value, [l]: e.target.value }) };
    return (
      <div key={l}>
        <label htmlFor={props.id} className={label}>
          {name} ({l})
        </label>
        {long ? <textarea rows={5} {...props} /> : <input {...props} />}
      </div>
    );
  });
}

function PhotoField({ src, onChange, onBusy }: { src: string | null; onChange: (url: string | null) => void; onBusy: (b: boolean) => void }) {
  const t = useTranslations("Dash");
  const te = useTranslations("Errors");
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const add = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    onBusy(true);
    try {
      onChange(await shrinkPhoto(file));
    } catch {
      toast(te("PHOTO"), "error");
    }
    setBusy(false);
    onBusy(false);
  };
  return src ? (
    <div className="relative aspect-[16/9] overflow-hidden rounded-[12px] bg-panel-soft">
      <Photo key={src} src={src} alt="" fill sizes="460px" className="object-cover" />
      <button type="button" onClick={() => onChange(null)} aria-label={t("removePhoto")} className="absolute right-2 top-2 flex size-11 items-center justify-center rounded-full bg-white/90">
        <Icon name="trash" size={18} />
      </button>
    </div>
  ) : (
    <div>
      <input id="feed-photo" type="file" accept="image/*" className="peer sr-only" disabled={busy} onChange={(e) => void add(e.target.files?.[0])} />
      <label htmlFor="feed-photo" className="flex min-h-20 cursor-pointer items-center justify-center gap-2 rounded-[16px] border border-dashed border-panel-ink/60 px-5 text-[15px] hover:bg-panel-soft peer-focus-visible:ring-2 peer-focus-visible:ring-violet">
        {busy ? <Spinner /> : <Icon name="camera" size={22} />} {t("upload")}
      </label>
    </div>
  );
}

function FormEnd({ checked, onCheck, busy, onCancel }: { checked: boolean; onCheck: (b: boolean) => void; busy: boolean; onCancel: () => void }) {
  const t = useTranslations("Dash");
  const tc = useTranslations("Common");
  return (
    <>
      <label className="flex min-h-11 items-center gap-3 text-[15px]">
        <input type="checkbox" checked={checked} onChange={(e) => onCheck(e.target.checked)} className="size-5 accent-[#5433eb]" />
        {t("showOnSite")}
      </label>
      <div className="flex justify-end gap-2">
        <DButton type="button" variant="quiet" onClick={onCancel}>
          {tc("cancel")}
        </DButton>
        <DButton type="submit" variant="primary" disabled={busy}>
          {tc("save")}
        </DButton>
      </div>
    </>
  );
}

function RowTitle({ src, children }: { src?: string | null; children: ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      {src && (
        <span className="relative size-11 shrink-0 overflow-hidden rounded-[8px] bg-panel-soft">
          <Photo src={src} alt="" fill sizes="44px" className="object-cover" />
        </span>
      )}
      <span className="line-clamp-2 max-w-[360px] break-words">{children}</span>
    </div>
  );
}

function RowActions({ name, on, onToggle, onEdit, onDelete }: { name: string; on: boolean; onToggle: () => void; onEdit: () => void; onDelete: () => void }) {
  const t = useTranslations("Dash");
  const tc = useTranslations("Common");
  return (
    <div className="flex justify-end gap-1">
      <DButton variant="quiet" onClick={onToggle} aria-label={`${on ? t("hide") : t("show")}: ${name}`}>
        {on ? t("hide") : t("show")}
      </DButton>
      <DButton variant="quiet" onClick={onEdit} aria-label={`${tc("edit")}: ${name}`}>
        {tc("edit")}
      </DButton>
      <DButton variant="quiet" onClick={onDelete} aria-label={`${tc("delete")}: ${name}`}>
        <Icon name="trash" size={16} />
      </DButton>
    </div>
  );
}

export function AdminNews() {
  const t = useTranslations("Dash");
  const tc = useTranslations("Common");
  const tf = useTranslations("Feed");
  const locale = useLocale();
  const rows = allNews(useDb());
  const act = useAct();
  const [edit, setEdit] = useState<NewsInput | null>(null);
  const [toDelete, setToDelete] = useState<News | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (edit && act(() => saveNews(edit), t("saved"))) setEdit(null);
  };
  return (
    <>
      <PageHead
        title={tf("newsTitle")}
        sub={t("newsAdminSub")}
        action={
          <DButton variant="primary" onClick={() => setEdit({ topic: "SOCIETY", title: emptyText, body: emptyText, photo: null, published: true })}>
            <Icon name="plus" size={18} /> {t("addNews")}
          </DButton>
        }
      />
      {rows.length === 0 ? (
        <Empty>{tf("noNews")}</Empty>
      ) : (
        <Card>
          <Table head={[t("fTitle"), tf("topic"), t("date"), t("status"), ""]} minWidth={860}>
            {rows.map((n) => (
              <tr key={n.id}>
                <td>
                  <RowTitle src={n.photo?.url}>{pick(n.title, locale)}</RowTitle>
                </td>
                <td className="whitespace-nowrap">{tf(`topic_${n.topic}`)}</td>
                <td className="num whitespace-nowrap">{fmtDate(n.createdAt, locale)}</td>
                <td>
                  <Pill tone={n.published ? "good" : "neutral"}>{t(n.published ? "status_ACTIVE" : "status_HIDDEN")}</Pill>
                </td>
                <td>
                  <RowActions name={pick(n.title, locale)} on={n.published} onToggle={() => act(() => saveNews({ ...n, published: !n.published }), t("saved"))} onEdit={() => setEdit(n)} onDelete={() => setToDelete(n)} />
                </td>
              </tr>
            ))}
          </Table>
        </Card>
      )}
      {toDelete && (
        <Confirm
          title={t("deleteNews")}
          text={pick(toDelete.title, locale)}
          action={tc("delete")}
          onClose={() => setToDelete(null)}
          onYes={() => {
            act(() => deleteNews(toDelete.id), t("saved"));
            setToDelete(null);
          }}
        />
      )}
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? tc("edit") : t("addNews")}>
        {edit && (
          <form onSubmit={submit} className="space-y-5">
            <p className="text-[14px] text-panel-mute">{t("langHint")}</p>
            <TextFields id="n-title" name={t("fTitle")} max={140} value={edit.title} onChange={(title) => setEdit({ ...edit, title })} />
            <TextFields id="n-body" name={t("fBody")} max={10000} long value={edit.body} onChange={(body) => setEdit({ ...edit, body })} />
            <div>
              <label htmlFor="n-topic" className={label}>
                {tf("topic")}
              </label>
              <select id="n-topic" className="dash-input" value={edit.topic} onChange={(e) => setEdit({ ...edit, topic: e.target.value as NewsTopic })}>
                {NEWS_TOPICS.map((x) => (
                  <option key={x} value={x}>
                    {tf(`topic_${x}`)}
                  </option>
                ))}
              </select>
            </div>
            {/* the picture is read in the background: update whatever the form holds by then */}
            <PhotoField src={edit.photo?.url ?? null} onBusy={setBusy} onChange={(url) => setEdit((cur) => cur && { ...cur, photo: url ? { id: 0, url, credit: null, creditUrl: null } : null })} />
            <FormEnd checked={edit.published} onCheck={(published) => setEdit({ ...edit, published })} busy={busy} onCancel={() => setEdit(null)} />
          </form>
        )}
      </Modal>
    </>
  );
}

export function AdminPromos() {
  const t = useTranslations("Dash");
  const tc = useTranslations("Common");
  const locale = useLocale();
  const rows = promosOf(useDb());
  const act = useAct();
  const [edit, setEdit] = useState<PromoInput | null>(null);
  const [toDelete, setToDelete] = useState<Promo | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (edit && act(() => savePromo(edit), t("saved"))) setEdit(null);
  };
  return (
    <>
      <PageHead
        title={t("promos")}
        sub={t("promosSub")}
        action={
          <DButton variant="primary" onClick={() => setEdit({ title: emptyText, text: emptyText, link: "", photo: null, place: "ALL", active: true })}>
            <Icon name="plus" size={18} /> {t("addPromo")}
          </DButton>
        }
      />
      {rows.length === 0 ? (
        <Empty>{t("noPromos")}</Empty>
      ) : (
        <Card>
          <Table head={[t("fTitle"), t("place"), t("link"), t("status"), ""]} minWidth={860}>
            {rows.map((p) => (
              <tr key={p.id}>
                <td>
                  <RowTitle src={p.photo}>{pick(p.title, locale)}</RowTitle>
                </td>
                <td className="whitespace-nowrap">{t(`place_${p.place}`)}</td>
                <td>
                  <span className="block max-w-[200px] truncate" translate="no">
                    {p.link}
                  </span>
                </td>
                <td>
                  <Pill tone={p.active ? "good" : "neutral"}>{t(p.active ? "status_ACTIVE" : "status_HIDDEN")}</Pill>
                </td>
                <td>
                  <RowActions name={pick(p.title, locale)} on={p.active} onToggle={() => act(() => savePromo({ ...p, active: !p.active }), t("saved"))} onEdit={() => setEdit(p)} onDelete={() => setToDelete(p)} />
                </td>
              </tr>
            ))}
          </Table>
        </Card>
      )}
      {toDelete && (
        <Confirm
          title={t("deletePromo")}
          text={pick(toDelete.title, locale)}
          action={tc("delete")}
          onClose={() => setToDelete(null)}
          onYes={() => {
            act(() => deletePromo(toDelete.id), t("saved"));
            setToDelete(null);
          }}
        />
      )}
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? tc("edit") : t("addPromo")}>
        {edit && (
          <form onSubmit={submit} className="space-y-5">
            <p className="text-[14px] text-panel-mute">{t("langHint")}</p>
            <TextFields id="p-title" name={t("fTitle")} max={80} value={edit.title} onChange={(title) => setEdit({ ...edit, title })} />
            <TextFields id="p-text" name={t("fBody")} max={200} optional value={edit.text} onChange={(text) => setEdit({ ...edit, text })} />
            <div>
              <label htmlFor="p-link" className={label}>
                {t("link")}
              </label>
              <input id="p-link" required maxLength={500} placeholder="https://" aria-describedby="p-link-hint" className="dash-input" value={edit.link} onChange={(e) => setEdit({ ...edit, link: e.target.value })} />
              <p id="p-link-hint" className="mt-1 text-[13px] text-panel-mute">
                {t("linkHint")}
              </p>
            </div>
            <div>
              <label htmlFor="p-place" className={label}>
                {t("place")}
              </label>
              <select id="p-place" className="dash-input" value={edit.place} onChange={(e) => setEdit({ ...edit, place: e.target.value as PromoPlace })}>
                {PROMO_PLACES.map((x) => (
                  <option key={x} value={x}>
                    {t(`place_${x}`)}
                  </option>
                ))}
              </select>
            </div>
            <PhotoField src={edit.photo} onBusy={setBusy} onChange={(photo) => setEdit((cur) => cur && { ...cur, photo })} />
            <FormEnd checked={edit.active} onCheck={(active) => setEdit({ ...edit, active })} busy={busy} onCancel={() => setEdit(null)} />
          </form>
        )}
      </Modal>
    </>
  );
}
