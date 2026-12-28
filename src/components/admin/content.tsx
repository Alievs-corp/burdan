"use client";

import { ImagePlusIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/shadcn/button";
import { Checkbox } from "@/components/shadcn/checkbox";
import { DropdownMenuItem } from "@/components/shadcn/dropdown-menu";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/shadcn/select";
import { Switch } from "@/components/shadcn/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/shadcn/tabs";
import { Textarea } from "@/components/shadcn/textarea";
import { Link } from "@/i18n/navigation";
import { userOf } from "@/lib/catalog";
import { allNews, pick } from "@/lib/feed";
import { fmtDate, num } from "@/lib/format";
import { deleteNews, deletePromo, deleteVideo, hideVideo, raisePromo, saveNews, savePromo, useDb, type NewsInput, type PromoInput } from "@/lib/store";
import { NEWS_TOPICS, PROMO_PLACES, type News, type Promo, type Text, type Video } from "@/lib/types";
import { uploadPhoto } from "@/lib/upload";
import { allVideos } from "@/lib/videos";
import { useAct, useRun } from "../providers";
import { Photo, Spinner } from "../ui";
import { Ask, DataTable, Field, FormDialog, PageHeader, RowMenu, Thumb, Tone } from "./shared";

const LANGS = ["az", "ru", "en"] as const;
const NONE: Text = { az: "", ru: "", en: "" };

/** Title and body in three languages, one tab each. Only Azerbaijani is required, so its tab stays mounted for the browser's own check. */
function Texts({ title, body, max, bodyRequired, onTitle, onBody }: { title: Text; body: Text; max: [number, number]; bodyRequired?: boolean; onTitle: (t: Text) => void; onBody: (t: Text) => void }) {
  const t = useTranslations("Dash");
  const [lang, setLang] = useState<string>("az");
  return (
    <Tabs value={lang} onValueChange={setLang} onInvalidCapture={() => setLang("az")}>
      <TabsList>
        {LANGS.map((l) => (
          <TabsTrigger key={l} value={l} className="uppercase">
            {l}
          </TabsTrigger>
        ))}
      </TabsList>
      {LANGS.map((l) => (
        <TabsContent key={l} value={l} forceMount className="grid gap-5 pt-3 data-[state=inactive]:hidden">
          <Field id={`title-${l}`} label={t("fTitle")}>
            <Input id={`title-${l}`} lang={l} required={l === "az"} maxLength={max[0]} value={title[l]} onChange={(e) => onTitle({ ...title, [l]: e.target.value })} />
          </Field>
          <Field id={`body-${l}`} label={t("fBody")}>
            <Textarea id={`body-${l}`} lang={l} required={l === "az" && bodyRequired} maxLength={max[1]} rows={6} value={body[l]} onChange={(e) => onBody({ ...body, [l]: e.target.value })} />
          </Field>
        </TabsContent>
      ))}
    </Tabs>
  );
}

function PhotoField({ src, busy, onBusy, onChange }: { src: string | null; busy: boolean; onBusy: (b: boolean) => void; onChange: (url: string | null) => void }) {
  const t = useTranslations("Dash");
  const act = useAct();
  const add = async (input: HTMLInputElement) => {
    const file = input.files?.[0];
    // so that the same file can be picked again after a failure
    input.value = "";
    if (!file) return;
    onBusy(true);
    await act(async () => onChange(await uploadPhoto(file)));
    onBusy(false);
  };
  if (src)
    return (
      <div className="relative aspect-video overflow-hidden rounded-lg border bg-muted">
        <Photo key={src} src={src} alt="" fill sizes="520px" className="object-cover" />
        <Button type="button" variant="outline" size="icon" className="absolute right-2 top-2" aria-label={t("removePhoto")} onClick={() => onChange(null)}>
          <Trash2Icon />
        </Button>
      </div>
    );
  return (
    <div>
      <input id="photo" type="file" accept="image/*" className="peer sr-only" disabled={busy} onChange={(e) => void add(e.target)} />
      <label htmlFor="photo" className="flex min-h-24 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed text-sm text-muted-foreground hover:bg-accent peer-focus-visible:ring-[3px] peer-focus-visible:ring-ring/50">
        {busy ? <Spinner /> : <ImagePlusIcon className="size-5" />} {t("upload")}
      </label>
    </div>
  );
}

function Pick<T extends string>({ id, value, options, onChange }: { id: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as T)}>
      <SelectTrigger id={id} className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent position="popper">
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function ShowSwitch({ on, onChange }: { on: boolean; onChange: (b: boolean) => void }) {
  const t = useTranslations("Dash");
  return (
    <div className="flex items-center gap-3">
      <Switch id="show" checked={on} onCheckedChange={onChange} />
      <Label htmlFor="show">{t("showOnSite")}</Label>
    </div>
  );
}

function NewsForm({ start, onClose }: { start: NewsInput; onClose: () => void }) {
  const t = useTranslations("Dash");
  const tc = useTranslations("Common");
  const tf = useTranslations("Feed");
  const { run, busy } = useRun();
  const [n, setN] = useState(start);
  const [uploading, setUploading] = useState(false);
  // the picture arrives later: change what the form holds by then
  const set = (p: Partial<NewsInput>) => setN((x) => ({ ...x, ...p }));
  const save = async () => {
    if (await run(() => saveNews(n), t("saved"))) onClose();
  };
  return (
    <FormDialog title={start.id ? tc("edit") : t("addNews")} sub={t("langHint")} busy={busy()} blocked={uploading} onSubmit={() => void save()} onClose={onClose}>
      <Texts title={n.title} body={n.body} max={[140, 10000]} bodyRequired onTitle={(title) => set({ title })} onBody={(body) => set({ body })} />
      <Field id="topic" label={tf("topic")}>
        <Pick id="topic" value={n.topic} onChange={(topic) => set({ topic })} options={NEWS_TOPICS.map((x) => ({ value: x, label: tf(`topic_${x}`) }))} />
      </Field>
      <PhotoField src={n.photo?.url ?? null} busy={uploading} onBusy={setUploading} onChange={(url) => set({ photo: url ? { id: 0, url, credit: null, creditUrl: null } : null })} />
      <ShowSwitch on={n.published} onChange={(published) => set({ published })} />
    </FormDialog>
  );
}

export function AdminNews() {
  const t = useTranslations("Dash");
  const tc = useTranslations("Common");
  const tf = useTranslations("Feed");
  const locale = useLocale();
  const rows = allNews(useDb());
  const { run, busy } = useRun();
  const [edit, setEdit] = useState<NewsInput | null>(null);
  const [toDelete, setToDelete] = useState<News | null>(null);
  return (
    <>
      <PageHeader title={tf("newsTitle")} sub={t("newsAdminSub")}>
        <Button onClick={() => setEdit({ topic: "SOCIETY", title: NONE, body: NONE, photo: null, published: true })}>
          <PlusIcon /> {t("addNews")}
        </Button>
      </PageHeader>
      <DataTable
        rows={rows}
        empty={tf("noNews")}
        columns={[
          {
            head: t("fTitle"),
            cell: (n) => (
              <Link href={`/news/${n.id}`} className="flex items-center gap-3 font-medium hover:underline">
                <Thumb src={n.photo?.url} wide />
                <span className="line-clamp-2 min-w-40 max-w-sm whitespace-normal break-words">{pick(n.title, locale)}</span>
              </Link>
            ),
          },
          { head: tf("topic"), cell: (n) => tf(`topic_${n.topic}`) },
          { head: t("date"), cell: (n) => fmtDate(n.createdAt, locale), className: "num text-muted-foreground" },
          { head: t("status"), cell: (n) => <Tone tone={n.published ? "good" : "neutral"}>{t(n.published ? "status_ACTIVE" : "status_HIDDEN")}</Tone> },
        ]}
        actions={(n) => (
          <RowMenu name={pick(n.title, locale)} busy={busy(String(n.id))}>
            <DropdownMenuItem onSelect={() => setEdit(n)}>{tc("edit")}</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => void run(() => saveNews({ ...n, published: !n.published }), t("saved"), String(n.id))}>{t(n.published ? "hide" : "show")}</DropdownMenuItem>
            <DropdownMenuItem variant="destructive" onSelect={() => setToDelete(n)}>
              {tc("delete")}
            </DropdownMenuItem>
          </RowMenu>
        )}
      />
      {edit && <NewsForm start={edit} onClose={() => setEdit(null)} />}
      {toDelete && <Ask title={t("deleteNews")} text={pick(toDelete.title, locale)} action={tc("delete")} onClose={() => setToDelete(null)} onYes={() => run(() => deleteNews(toDelete.id), t("saved"), "delete")} />}
    </>
  );
}

function PromoForm({ start, onClose }: { start: PromoInput; onClose: () => void }) {
  const t = useTranslations("Dash");
  const tc = useTranslations("Common");
  const { run, busy } = useRun();
  const [p, setP] = useState(start);
  const [uploading, setUploading] = useState(false);
  const set = (x: Partial<PromoInput>) => setP((cur) => ({ ...cur, ...x }));
  const save = async () => {
    if (await run(() => savePromo(p), t("saved"))) onClose();
  };
  return (
    <FormDialog title={start.id ? tc("edit") : t("addPromo")} sub={t("langHint")} busy={busy()} blocked={uploading} onSubmit={() => void save()} onClose={onClose}>
      <Texts title={p.title} body={p.text} max={[80, 200]} onTitle={(title) => set({ title })} onBody={(text) => set({ text })} />
      <Field id="link" label={t("link")} hint={t("linkHint")}>
        <Input id="link" required maxLength={500} placeholder="https://" value={p.link} onChange={(e) => set({ link: e.target.value })} />
      </Field>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">{t("placeHint")}</legend>
        <div className="grid gap-x-4 sm:grid-cols-2">
          {PROMO_PLACES.map((x) => (
            <div key={x} className="flex min-h-10 items-center gap-3">
              <Checkbox id={`place-${x}`} checked={p.places.includes(x)} onCheckedChange={(on) => set({ places: PROMO_PLACES.filter((y) => (y === x ? on === true : p.places.includes(y))) })} />
              <Label htmlFor={`place-${x}`} className="font-normal">
                {t(`place_${x}`)}
              </Label>
            </div>
          ))}
        </div>
      </fieldset>
      <PhotoField src={p.photo} busy={uploading} onBusy={setUploading} onChange={(photo) => set({ photo })} />
      <ShowSwitch on={p.active} onChange={(active) => set({ active })} />
    </FormDialog>
  );
}

export function AdminPromos() {
  const t = useTranslations("Dash");
  const tc = useTranslations("Common");
  const locale = useLocale();
  const { promos } = useDb();
  const { run, busy } = useRun();
  const [edit, setEdit] = useState<PromoInput | null>(null);
  const [toDelete, setToDelete] = useState<Promo | null>(null);
  return (
    <>
      <PageHeader title={t("promos")} sub={t("promosSub")}>
        <Button onClick={() => setEdit({ title: NONE, text: NONE, link: "", photo: null, places: ["HOME_TOP"], active: true })}>
          <PlusIcon /> {t("addPromo")}
        </Button>
      </PageHeader>
      <DataTable
        rows={promos}
        empty={t("noPromos")}
        columns={[
          { head: t("order"), cell: (p) => promos.indexOf(p) + 1, className: "num" },
          {
            head: t("fTitle"),
            cell: (p) => (
              <span className="flex items-center gap-3 font-medium">
                <Thumb src={p.photo} wide />
                <span className="line-clamp-2 min-w-40 max-w-sm whitespace-normal break-words">{pick(p.title, locale)}</span>
              </span>
            ),
          },
          { head: t("place"), cell: (p) => <span className="block min-w-48 max-w-72 whitespace-normal">{p.places.map((x) => t(`place_${x}`)).join(" · ")}</span> },
          { head: t("link"), cell: (p) => <span className="block max-w-52 truncate" translate="no">{p.link}</span>, className: "text-muted-foreground" },
          { head: t("status"), cell: (p) => <Tone tone={p.active ? "good" : "neutral"}>{t(p.active ? "status_ACTIVE" : "status_HIDDEN")}</Tone> },
        ]}
        actions={(p) => (
          <RowMenu name={pick(p.title, locale)} busy={busy(String(p.id))}>
            <DropdownMenuItem onSelect={() => setEdit(p)}>{tc("edit")}</DropdownMenuItem>
            {promos[0] !== p && <DropdownMenuItem onSelect={() => void run(() => raisePromo(p.id), t("saved"), String(p.id))}>{t("moveUp")}</DropdownMenuItem>}
            <DropdownMenuItem onSelect={() => void run(() => savePromo({ ...p, active: !p.active }), t("saved"), String(p.id))}>{t(p.active ? "hide" : "show")}</DropdownMenuItem>
            <DropdownMenuItem variant="destructive" onSelect={() => setToDelete(p)}>
              {tc("delete")}
            </DropdownMenuItem>
          </RowMenu>
        )}
      />
      {edit && <PromoForm start={edit} onClose={() => setEdit(null)} />}
      {toDelete && <Ask title={t("deletePromo")} text={pick(toDelete.title, locale)} action={tc("delete")} onClose={() => setToDelete(null)} onYes={() => run(() => deletePromo(toDelete.id), t("saved"), "delete")} />}
    </>
  );
}

export function AdminVideos() {
  const t = useTranslations("Dash");
  const tc = useTranslations("Common");
  const tv = useTranslations("Video");
  const locale = useLocale();
  const db = useDb();
  const { run, busy } = useRun();
  const [toDelete, setToDelete] = useState<Video | null>(null);
  return (
    <>
      <PageHeader title={t("videosNav")} sub={t("videosSub")} />
      <DataTable
        rows={allVideos(db)}
        empty={tv("none")}
        columns={[
          {
            head: t("fTitle"),
            cell: (v) => (
              <Link href={`/videos/${v.id}`} className="flex items-center gap-3 font-medium hover:underline">
                <Thumb src={v.poster} wide />
                <span className="line-clamp-2 min-w-40 max-w-sm whitespace-normal break-words">{pick(v.title, locale)}</span>
              </Link>
            ),
          },
          { head: t("videoBy"), cell: (v) => <span translate="no">{userOf(db, v.userId)?.name}</span> },
          { head: t("date"), cell: (v) => fmtDate(v.createdAt, locale), className: "num text-muted-foreground" },
          { head: t("videoStats"), cell: (v) => `${num(v.views, locale)} / ${num(v.likes, locale)} / ${num(v.comments.length, locale)}`, className: "num" },
          { head: t("status"), cell: (v) => <Tone tone={v.hidden ? "neutral" : "good"}>{t(v.hidden ? "status_HIDDEN" : "status_ACTIVE")}</Tone> },
        ]}
        actions={(v) => (
          <RowMenu name={pick(v.title, locale)} busy={busy(String(v.id))}>
            <DropdownMenuItem onSelect={() => void run(() => hideVideo(v.id, !v.hidden), t("saved"), String(v.id))}>{t(v.hidden ? "show" : "hide")}</DropdownMenuItem>
            <DropdownMenuItem variant="destructive" onSelect={() => setToDelete(v)}>
              {tc("delete")}
            </DropdownMenuItem>
          </RowMenu>
        )}
      />
      {toDelete && <Ask title={tv("deleteAsk")} text={pick(toDelete.title, locale)} action={tc("delete")} onClose={() => setToDelete(null)} onYes={() => run(() => deleteVideo(toDelete.id), tv("deleted"), "delete")} />}
    </>
  );
}
