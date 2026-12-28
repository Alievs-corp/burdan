"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/shadcn/button";
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/shadcn/dropdown-menu";
import { Link } from "@/i18n/navigation";
import { categoryOf, fold, userOf } from "@/lib/catalog";
import { allTexts, tr } from "@/lib/content";
import { catName, cityName, fmtDate, money, num } from "@/lib/format";
import { deleteListing, setListingStatus, setVip, useDb } from "@/lib/store";
import type { Listing, ListingStatus } from "@/lib/types";
import { useRun } from "../providers";
import { Ask, DataTable, Filter, PageHeader, RowMenu, SearchInput, Thumb, Tone } from "./shared";

const TONE = { PENDING: "warn", ACTIVE: "good", SOLD: "neutral", HIDDEN: "bad" } as const;

export function AdminListings() {
  const t = useTranslations("Dash");
  const tc = useTranslations("Common");
  const locale = useLocale();
  const db = useDb();
  const { run, busy } = useRun();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"all" | ListingStatus>("all");
  const [toDelete, setToDelete] = useState<Listing | null>(null);
  const found = db.listings.filter((l) => !l.deleted && fold(`${allTexts(l.title).join(" ")} ${l.id} ${l.phone} ${userOf(db, l.sellerId)?.name}`).includes(fold(q.trim()))).sort((a, b) => Number(b.status === "PENDING") - Number(a.status === "PENDING") || b.createdAt.localeCompare(a.createdAt));
  return (
    <>
      <PageHeader title={t("allListings")} sub={t("listingsSub")}>
        <SearchInput value={q} onChange={setQ} />
      </PageHeader>
      <Filter
        value={status}
        onChange={setStatus}
        options={(["all", "PENDING", "ACTIVE", "SOLD", "HIDDEN"] as const).map((v) => ({ value: v, label: v === "all" ? t("filterAll") : t(`status_${v}`), count: v === "all" ? found.length : found.filter((l) => l.status === v).length }))}
      />
      <DataTable
        key={status}
        rows={found.filter((l) => status === "all" || l.status === status)}
        columns={[
          {
            head: t("listing"),
            cell: (l) => {
              const c = categoryOf(db, l);
              return (
                <div className="flex items-center gap-3">
                  <Thumb src={l.photos[0]?.url} />
                  <div className="max-w-64">
                    <Link href={`/listing/${l.id}`} className="block truncate font-medium hover:underline">
                      {tr(l.title, locale)}
                    </Link>
                    <p className="truncate text-xs text-muted-foreground">
                      {c ? catName(c, locale) : "—"} · {cityName(l.city, locale)}
                    </p>
                  </div>
                </div>
              );
            },
          },
          { head: t("seller"), cell: (l) => <span translate="no">{userOf(db, l.sellerId)?.name}</span> },
          { head: t("price"), cell: (l) => money(l.price, locale), className: "num" },
          { head: t("totalViews"), cell: (l) => num(l.views, locale), className: "num" },
          { head: t("date"), cell: (l) => fmtDate(l.createdAt, locale, { day: true, month: "short", year: true }), className: "num text-muted-foreground" },
          {
            head: t("status"),
            cell: (l) => {
              const open = db.reports.filter((r) => r.listingId === l.id && r.status === "OPEN").length;
              return (
                <span className="flex items-center gap-1.5">
                  <Tone tone={TONE[l.status]}>{t(`status_${l.status}`)}</Tone>
                  {l.status === "PENDING" && (
                    <Button size="sm" disabled={busy(String(l.id))} aria-label={`${t("approve")}: ${tr(l.title, locale)}`} onClick={() => void run(() => setListingStatus(l.id, "ACTIVE"), t("approved"), String(l.id))}>
                      {t("approve")}
                    </Button>
                  )}
                  {l.vip && <Tone tone="strong">VIP</Tone>}
                  {open > 0 && (
                    <Tone tone="warn">
                      {t("reports")}: {open}
                    </Tone>
                  )}
                </span>
              );
            },
          },
        ]}
        actions={(l) => {
          const key = String(l.id);
          return (
            <RowMenu name={tr(l.title, locale)} busy={busy(key)}>
              <DropdownMenuItem asChild>
                <Link href={`/listing/${l.id}`}>{t("openOnSite")}</Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href={`/cabinet/listings/${l.id}`}>{tc("edit")}</Link>
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => void run(() => setVip(l.id, !l.vip), t("saved"), key)}>{t(l.vip ? "vipOff" : "vipOn")}</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => void run(() => setListingStatus(l.id, l.status === "HIDDEN" ? "ACTIVE" : "HIDDEN"), t("saved"), key)}>{t(l.status === "HIDDEN" ? "show" : "hide")}</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onSelect={() => setToDelete(l)}>
                {tc("delete")}
              </DropdownMenuItem>
            </RowMenu>
          );
        }}
      />
      {toDelete && <Ask title={t("deleteConfirm")} text={tr(toDelete.title, locale)} action={tc("delete")} onClose={() => setToDelete(null)} onYes={() => run(() => deleteListing(toDelete.id), t("deleted"), "delete")} />}
    </>
  );
}
