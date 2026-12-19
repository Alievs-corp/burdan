"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Link } from "@/i18n/navigation";
import { tr } from "@/lib/content";
import { cityName, fmtDate, money, num, shortDay } from "@/lib/format";
import { deleteListing, setListingStatus, useDb } from "@/lib/store";
import type { Listing } from "@/lib/types";
import { Icon } from "../icons";
import { Modal } from "../modal";
import { useAct, useAuth, useUnread } from "../providers";
import { Photo } from "../ui";
import { Bars, Card, DButton, Empty, PageHead, Stat } from "./kit";

function useMyListings() {
  const db = useDb();
  const { user } = useAuth();
  return db.listings.filter((l) => l.sellerId === user?.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function SellerOverview() {
  const t = useTranslations("Dash");
  const locale = useLocale();
  const db = useDb();
  const { user } = useAuth();
  const mine = useMyListings();
  const unread = useUnread();
  const ids = new Set(mine.map((l) => l.id));
  const saves = Object.values(db.favs).flat().filter((id) => ids.has(id)).length;
  const top = [...mine].sort((a, b) => b.views - a.views).slice(0, 6);
  return (
    <>
      <PageHead title={t("greeting", { name: user?.name.split(" ")[0] ?? "" })} sub={t("sellerSub")} />
      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <Stat label={t("activeListings")} value={String(mine.filter((l) => l.status === "ACTIVE").length)} hint={`${t("status_SOLD")}: ${mine.filter((l) => l.status === "SOLD").length}`} />
          <Stat label={t("totalViews")} value={String(mine.reduce((a, l) => a + l.views, 0))} />
          <Stat label={t("saves")} value={String(saves)} />
          <Stat label={t("unread")} value={String(unread)} />
        </div>
        <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
          <Card title={t("viewsByListing")}>
            {top.length ? <Bars data={top.map((l) => ({ label: tr(l.title, locale), value: l.views, href: `/listing/${l.id}` }))} /> : <Empty>{t("noListings")}</Empty>}
          </Card>
          <Card title={t("quick")}>
            <ul className="space-y-1">
              {[
                ["/cabinet/listings/new", t("newListing"), "plus"],
                ["/cabinet/listings", t("listings"), "grid"],
                ["/messages", t("messages"), "message"],
                ["/profile", t("profile"), "user"],
              ].map(([href, label, icon]) => (
                <li key={href}>
                  <Link href={href} className="-mx-3 flex min-h-12 items-center gap-3 rounded-[40px] px-3 text-[15px] hover:bg-panel-soft">
                    <Icon name={icon} size={18} /> {label}
                    <Icon name="arrowRight" size={16} className="ml-auto text-panel-mute" />
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </>
  );
}

export function SellerListings() {
  const t = useTranslations("Dash");
  const tc = useTranslations("Common");
  const tl = useTranslations("Listing");
  const locale = useLocale();
  const act = useAct();
  const mine = useMyListings();
  const [toDelete, setToDelete] = useState<Listing | null>(null);
  return (
    <>
      <PageHead
        title={t("listings")}
        action={
          <Link href="/cabinet/listings/new" className="inline-flex min-h-11 items-center gap-2 rounded-[32px] bg-violet px-5 text-[15px] text-white lg:hidden">
            <Icon name="plus" size={18} /> {t("newListing")}
          </Link>
        }
      />
      {mine.length === 0 ? (
        <Empty>{t("noListings")}</Empty>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {mine.map((l) => (
            <li key={l.id} className="flex min-w-0 flex-col overflow-hidden rounded-[12px] border border-panel-line bg-panel-card">
              <Link href={`/listing/${l.id}`} aria-label={tr(l.title, locale)} className="relative block aspect-[16/10] bg-panel-soft">
                <Photo src={l.photos[0]?.url} alt="" fill sizes="(min-width: 1280px) 30vw, (min-width: 768px) 45vw, 100vw" className="object-cover opacity-90" />
                <span className="absolute left-3 top-3 flex gap-1.5">
                  {l.status !== "ACTIVE" && <span className="rounded-[40px] bg-white/90 px-2.5 py-1 text-[12px]">{t(`status_${l.status}`)}</span>}
                  {l.vip && <span className="rounded-[40px] bg-violet px-2.5 py-1 text-[12px] font-medium text-white">VIP</span>}
                </span>
              </Link>
              <div className="flex flex-1 flex-col p-5">
                <h2 className="truncate text-[16px] font-[480]">{tr(l.title, locale)}</h2>
                <p className="num mt-1 text-[14px] text-panel-mute">
                  <span className="text-panel-ink">{money(l.price, locale)}</span> · {cityName(l.city, locale)}
                </p>
                <p className="num mt-1 text-[12px] text-panel-mute">
                  {fmtDate(l.createdAt, locale, shortDay)} · {tl("views", { count: l.views, n: num(l.views, locale) })}
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link href={`/cabinet/listings/${l.id}`} className="inline-flex min-h-11 items-center rounded-[32px] border border-panel-ink/80 px-4 text-[14px] hover:bg-panel-soft">
                    {tc("edit")}
                  </Link>
                  {l.status !== "HIDDEN" && (
                    <DButton variant="quiet" className="!px-4 !text-[14px]" onClick={() => act(() => setListingStatus(l.id, l.status === "SOLD" ? "ACTIVE" : "SOLD"), l.status === "SOLD" ? t("reactivated") : t("markedSold"))}>
                      {l.status === "SOLD" ? t("reactivate") : t("markSold")}
                    </DButton>
                  )}
                  <button type="button" onClick={() => setToDelete(l)} aria-label={`${tc("delete")}: ${tr(l.title, locale)}`} className="ml-auto flex size-11 items-center justify-center rounded-full text-panel-mute hover:bg-panel-soft hover:text-panel-ink">
                    <Icon name="trash" size={18} />
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Modal open={!!toDelete} onClose={() => setToDelete(null)} title={t("deleteConfirm")}>
        <p className="text-panel-mute">{toDelete && tr(toDelete.title, locale)}</p>
        <div className="mt-6 flex justify-end gap-2">
          <DButton variant="quiet" onClick={() => setToDelete(null)}>
            {tc("cancel")}
          </DButton>
          <DButton variant="danger" onClick={() => toDelete && act(() => deleteListing(toDelete.id), t("deleted")) && setToDelete(null)}>
            {tc("delete")}
          </DButton>
        </div>
      </Modal>
    </>
  );
}
