"use client";

import { PlusIcon, Trash2Icon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/shadcn/button";
import { DropdownMenuItem } from "@/components/shadcn/dropdown-menu";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import { Switch } from "@/components/shadcn/switch";
import type { CategoryInput } from "@/lib/actions";
import { withSlugs } from "@/lib/catalog";
import { catName } from "@/lib/format";
import { deleteCategory, saveCategory, useDb } from "@/lib/store";
import type { Category } from "@/lib/types";
import { Icon } from "../icons";
import { useRun } from "../providers";
import { Ask, DataTable, Field, FormDialog, PageHeader, RowMenu, Tone } from "./shared";

const ICONS = ["car", "building", "phoneDevice", "laptop", "sofa", "shirt", "baby", "gamepad", "paw", "drill", "camera", "music", "bike", "tag", "sparkle", "truck", "shield", "star", "heart", "wrench", "boat", "dumbbell", "chair", "pot", "lamp", "rug", "bed", "snowflake", "drop", "door", "bricks", "plug", "tv", "chip", "wifi", "printer", "shoe", "gem", "bottle", "gift", "book", "pencil", "puzzle", "coin", "palette", "scissors", "fish", "leaf", "basket", "store"];
const NAMES = ["nameAz", "nameRu", "nameEn"] as const;

function CategoryForm({ start, onClose }: { start: CategoryInput; onClose: () => void }) {
  const t = useTranslations("Dash");
  const tc = useTranslations("Common");
  const { run, busy } = useRun();
  const [c, setC] = useState(start);
  const set = (p: Partial<CategoryInput>) => setC((x) => ({ ...x, ...p }));
  const save = async () => {
    if (await run(() => saveCategory({ ...c, subs: withSlugs(c.subs) }), t("saved"))) onClose();
  };
  return (
    <FormDialog title={start.id ? tc("edit") : t("addCategory")} busy={busy()} onSubmit={() => void save()} onClose={onClose}>
      <div className="grid gap-5 sm:grid-cols-2">
        {NAMES.map((k) => (
          <Field key={k} id={`c-${k}`} label={t(k)}>
            <Input id={`c-${k}`} required maxLength={60} value={c[k]} onChange={(e) => set({ [k]: e.target.value })} />
          </Field>
        ))}
        <Field id="c-slug" label={t("slug")} hint="a-z, 0-9, -">
          <Input id="c-slug" required pattern="[a-z0-9\-]{2,60}" title="a-z, 0-9, -" value={c.slug} onChange={(e) => set({ slug: e.target.value.toLowerCase() })} />
        </Field>
        <Field id="c-order" label={t("order")}>
          <Input id="c-order" type="number" required min={0} max={9999} value={c.sortOrder} onChange={(e) => set({ sortOrder: Number(e.target.value) })} />
        </Field>
      </div>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">{t("subs")}</legend>
        <ul className="space-y-3">
          {c.subs.map((s, i) => (
            <li key={i} className="flex items-start gap-2">
              <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-3">
                {NAMES.map((k) => (
                  <Input key={k} required maxLength={60} aria-label={`${t("subs")} ${i + 1}: ${t(k)}`} placeholder={t(k)} value={s[k]} onChange={(e) => set({ subs: c.subs.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)) })} />
                ))}
              </div>
              <Button type="button" variant="ghost" size="icon" aria-label={`${tc("delete")}: ${s.nameAz || i + 1}`} onClick={() => set({ subs: c.subs.filter((_, j) => j !== i) })}>
                <Trash2Icon />
              </Button>
            </li>
          ))}
        </ul>
        {c.subs.length < 30 && (
          <Button type="button" variant="outline" size="sm" className="mt-3" onClick={() => set({ subs: [...c.subs, { slug: "", nameAz: "", nameRu: "", nameEn: "" }] })}>
            <PlusIcon /> {t("addSub")}
          </Button>
        )}
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">{t("icon")}</legend>
        <div className="flex flex-wrap gap-2">
          {ICONS.map((i) => (
            <label key={i} className="relative cursor-pointer">
              <input type="radio" name="icon" value={i} checked={c.icon === i} onChange={() => set({ icon: i })} className="peer sr-only" />
              <span className="flex size-10 items-center justify-center rounded-md border peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:ring-[3px] peer-focus-visible:ring-ring/50">
                <Icon name={i} size={18} />
              </span>
              <span className="sr-only">{i}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex items-center gap-3">
        <Switch id="c-active" checked={c.active} onCheckedChange={(active) => set({ active })} />
        <Label htmlFor="c-active">{t("showOnSite")}</Label>
      </div>
    </FormDialog>
  );
}

export function AdminCategories() {
  const t = useTranslations("Dash");
  const tc = useTranslations("Common");
  const locale = useLocale();
  const db = useDb();
  const { run, busy } = useRun();
  const [edit, setEdit] = useState<CategoryInput | null>(null);
  const [toDelete, setToDelete] = useState<Category | null>(null);
  const rows = [...db.categories].sort((a, b) => a.sortOrder - b.sortOrder);
  return (
    <>
      <PageHeader title={t("categories")}>
        <Button onClick={() => setEdit({ slug: "", nameAz: "", nameRu: "", nameEn: "", icon: "tag", sortOrder: (rows.at(-1)?.sortOrder ?? 0) + 1, active: true, subs: [] })}>
          <PlusIcon /> {t("addCategory")}
        </Button>
      </PageHeader>
      <DataTable
        rows={rows}
        columns={[
          {
            head: t("name"),
            cell: (c) => (
              <span className="flex items-center gap-3 font-medium">
                <span className="flex size-9 items-center justify-center rounded-md bg-muted">
                  <Icon name={c.icon} size={18} />
                </span>
                <span>
                  {catName(c, locale)}
                  <span className="block max-w-md whitespace-normal text-xs font-normal text-muted-foreground">{c.subs.map((s) => catName(s, locale)).join(" · ")}</span>
                </span>
              </span>
            ),
          },
          { head: t("slug"), cell: (c) => c.slug, className: "font-mono text-xs text-muted-foreground" },
          { head: t("allListings"), cell: (c) => db.listings.filter((l) => l.categoryId === c.id && !l.deleted).length, className: "num" },
          { head: t("order"), cell: (c) => c.sortOrder, className: "num" },
          { head: t("status"), cell: (c) => <Tone tone={c.active ? "good" : "neutral"}>{t(c.active ? "status_ACTIVE" : "status_HIDDEN")}</Tone> },
        ]}
        actions={(c) => (
          <RowMenu name={catName(c, locale)} busy={busy(String(c.id))}>
            <DropdownMenuItem onSelect={() => setEdit(c)}>{tc("edit")}</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => void run(() => saveCategory({ ...c, active: !c.active }), t("saved"), String(c.id))}>{t(c.active ? "hide" : "show")}</DropdownMenuItem>
            <DropdownMenuItem variant="destructive" onSelect={() => setToDelete(c)}>
              {tc("delete")}
            </DropdownMenuItem>
          </RowMenu>
        )}
      />
      {edit && <CategoryForm start={edit} onClose={() => setEdit(null)} />}
      {toDelete && <Ask title={t("deleteCategory")} text={catName(toDelete, locale)} action={tc("delete")} onClose={() => setToDelete(null)} onYes={() => run(() => deleteCategory(toDelete.id), t("saved"), "delete")} />}
    </>
  );
}
