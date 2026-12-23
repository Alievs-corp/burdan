"use client";

import { StarIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { DropdownMenuItem, DropdownMenuSeparator } from "@/components/shadcn/dropdown-menu";
import { Link } from "@/i18n/navigation";
import { fold, userOf } from "@/lib/catalog";
import { tr } from "@/lib/content";
import { fmtDate } from "@/lib/format";
import { deleteReview, setListingStatus, setReport, useDb } from "@/lib/store";
import type { ReportStatus, Review } from "@/lib/types";
import { useRun } from "../providers";
import { Ask, DataTable, Filter, PageHeader, RowMenu, SearchInput, Thumb, Tone } from "./shared";

const TONE = { OPEN: "warn", RESOLVED: "good", DISMISSED: "neutral" } as const;

export function AdminReports() {
  const t = useTranslations("Dash");
  const locale = useLocale();
  const db = useDb();
  const { run, busy } = useRun();
  const [status, setStatus] = useState<"all" | ReportStatus>("OPEN");
  const all = db.reports
    .flatMap((r) => {
      const listing = db.listings.find((l) => l.id === r.listingId);
      return listing ? [{ ...r, listing }] : [];
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return (
    <>
      <PageHeader title={t("reports")} />
      <Filter
        value={status}
        onChange={setStatus}
        options={(["OPEN", "RESOLVED", "DISMISSED", "all"] as const).map((v) => ({ value: v, label: v === "all" ? t("filterAll") : t(`report_${v}`), count: v === "all" ? all.length : all.filter((r) => r.status === v).length }))}
      />
      <DataTable
        key={status}
        rows={all.filter((r) => status === "all" || r.status === status)}
        empty={t("noReports")}
        columns={[
          {
            head: t("listing"),
            cell: (r) => (
              <div className="flex items-center gap-3">
                <Thumb src={r.listing.photos[0]?.url} />
                <div className="max-w-56">
                  <Link href={`/listing/${r.listing.id}`} className="block truncate font-medium hover:underline">
                    {tr(r.listing.title, locale)}
                  </Link>
                  <p className="text-xs text-muted-foreground">
                    <span translate="no">{userOf(db, r.listing.sellerId)?.name}</span> · {r.listing.deleted ? t("deletedBySeller") : t(`status_${r.listing.status}`)}
                  </p>
                </div>
              </div>
            ),
          },
          { head: t("fBody"), cell: (r) => <p className="min-w-56 max-w-md whitespace-pre-line break-words">{tr(r.reason, locale)}</p> },
          { head: t("reporter"), cell: (r) => <span translate="no">{userOf(db, r.reporterId)?.name}</span> },
          { head: t("date"), cell: (r) => fmtDate(r.createdAt, locale), className: "num text-muted-foreground" },
          { head: t("status"), cell: (r) => <Tone tone={TONE[r.status]}>{t(`report_${r.status}`)}</Tone> },
        ]}
        actions={(r) => {
          const key = String(r.id);
          const set = (next: ReportStatus) => void run(() => setReport(r.id, next), t("saved"), key);
          return (
            <RowMenu name={tr(r.listing.title, locale)} busy={busy(key)}>
              {r.listing.status !== "HIDDEN" && !r.listing.deleted && (
                <>
                  <DropdownMenuItem variant="destructive" onSelect={() => void run(() => setListingStatus(r.listing.id, "HIDDEN"), t("saved"), key)}>
                    {t("listing")}: {t("hide")}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                </>
              )}
              {r.status !== "RESOLVED" && <DropdownMenuItem onSelect={() => set("RESOLVED")}>{t("resolve")}</DropdownMenuItem>}
              {r.status !== "DISMISSED" && <DropdownMenuItem onSelect={() => set("DISMISSED")}>{t("dismiss")}</DropdownMenuItem>}
            </RowMenu>
          );
        }}
      />
    </>
  );
}

export function AdminReviews() {
  const t = useTranslations("Dash");
  const tc = useTranslations("Common");
  const locale = useLocale();
  const db = useDb();
  const { run } = useRun();
  const [q, setQ] = useState("");
  const [toDelete, setToDelete] = useState<Review | null>(null);
  const name = (id: number) => userOf(db, id)?.name ?? "—";
  const rows = db.reviews.filter((r) => fold(`${name(r.authorId)} ${name(r.sellerId)} ${r.body}`).includes(fold(q.trim()))).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return (
    <>
      <PageHeader title={t("reviews")} sub={t("reviewsSub")}>
        <SearchInput value={q} onChange={setQ} />
      </PageHeader>
      <DataTable
        rows={rows}
        empty={db.reviews.length ? undefined : t("noReviews")}
        columns={[
          { head: t("author"), cell: (r) => <span translate="no">{name(r.authorId)}</span>, className: "font-medium" },
          { head: t("seller"), cell: (r) => <span translate="no">{name(r.sellerId)}</span> },
          {
            head: t("rating"),
            cell: (r) => (
              <span className="num inline-flex items-center gap-1">
                {r.rating} <StarIcon aria-hidden="true" className="size-3.5 fill-current" />
              </span>
            ),
          },
          { head: t("fBody"), cell: (r) => <p className="min-w-56 max-w-md whitespace-pre-line break-words">{r.body}</p> },
          { head: t("date"), cell: (r) => fmtDate(r.createdAt, locale), className: "num text-muted-foreground" },
        ]}
        actions={(r) => (
          <RowMenu name={name(r.authorId)}>
            <DropdownMenuItem variant="destructive" onSelect={() => setToDelete(r)}>
              {tc("delete")}
            </DropdownMenuItem>
          </RowMenu>
        )}
      />
      {toDelete && <Ask title={t("deleteReview")} text={toDelete.body} action={tc("delete")} onClose={() => setToDelete(null)} onYes={() => run(() => deleteReview(toDelete.id), t("saved"))} />}
    </>
  );
}
