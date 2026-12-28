"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useRouter } from "@/i18n/navigation";
import { tr } from "@/lib/content";
import { attrRows } from "@/lib/attrs";
import { categoryOf, publicListings, subOf, userOf } from "@/lib/catalog";
import { activePromos, promoGrid } from "@/lib/feed";
import { catName, cityName, fmtDate, money, num } from "@/lib/format";
import { contactSeller, countView, reportListing, showPhone, useDb } from "@/lib/store";
import type { ListingDetail } from "@/lib/types";
import { PromoSlot, PromoTile } from "../feed/promo";
import { Icon } from "../icons";
import { Modal } from "../modal";
import { useAuth, useRun, useToast } from "../providers";
import { Avatar, Loading, Spinner } from "../ui";
import { Gallery } from "./gallery";
import { HeartButton } from "./heart";
import { CardGrid } from "./listing-card";
import { SellerRating, SellerReviews } from "./reviews";

/** `detail`: the full text and all photos, from the server; the shared copy of other people's ads has only a part of them. */
export function ListingView({ id, detail }: { id: number; detail: ListingDetail | null }) {
  const t = useTranslations("Listing");
  const tm = useTranslations("Messages");
  const tc = useTranslations("Common");
  const tn = useTranslations("NotFound");
  const locale = useLocale();
  const router = useRouter();
  const db = useDb();
  const { user, ready } = useAuth();
  const { toast } = useToast();
  const { run, busy } = useRun();
  const [dialog, setDialog] = useState<"message" | "report" | null>(null);
  const [text, setText] = useState("");
  const [phone, setPhone] = useState<string | null>(null);

  const l = db.listings.find((x) => x.id === id);
  const seller = l && userOf(db, l.sellerId);
  const category = l && categoryOf(db, l);
  // a seller's own visits are not views
  const counts = ready && !!l && l.sellerId !== user?.id;
  useEffect(() => {
    if (counts) countView(id);
  }, [counts, id]);
  const staff = !!user && !!l && (user.id === l.sellerId || user.role === "ADMIN");
  if (!l || !seller || !category || (!staff && (l.status === "HIDDEN" || l.status === "PENDING" || !seller.enabled || l.deleted))) {
    if (!ready) return <Loading />;
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <h1 className="text-[24px] font-semibold tracking-[-0.02em]">{t("notFound")}</h1>
        <p className="mt-2 text-foggy">{tn("text")}</p>
        <Link href="/search" className="mt-6 inline-flex min-h-12 items-center rounded-lg bg-hof px-6 font-medium text-white">
          {t("browse")}
        </Link>
      </div>
    );
  }

  const own = user?.id === l.sellerId;
  // the owner and the admin have the whole ad in the shared copy, and there an edit shows at once
  const { description, photos } = staff || !detail ? l : detail;
  const canContact = !own && l.status === "ACTIVE";
  const open = publicListings(db);
  const sellerAds = open.filter((x) => x.sellerId === l.sellerId);
  const similar = open.filter((x) => x.categoryId === l.categoryId && x.id !== l.id);
  const { shown, at } = promoGrid(similar, activePromos(db, "LISTING"), 1);
  const sub = subOf(category, l.sub);
  const title = tr(l.title, locale);
  const place = `${cityName(l.city, locale)}${l.district ? `, ${tr(l.district, locale)}` : ""}`;
  const rows: [string, string][] = [
    [t("category"), catName(category, locale)],
    ...(sub ? ([[t("subcategory"), catName(sub, locale)]] as [string, string][]) : []),
    ...(l.condition ? ([[t("condition"), t(`condition_${l.condition}`)]] as [string, string][]) : []),
    ...attrRows(category.slug, l.attrs, locale),
    [t("delivery"), l.delivery ? t("yes") : t("no")],
    [t("location"), place],
  ];

  const start = (kind: "message" | "report") => {
    if (!user) return router.push(`/login?next=/listing/${l.id}`);
    setText(kind === "message" ? tm("firstText") : "");
    setDialog(kind);
  };
  const close = () => {
    if (!busy()) setDialog(null);
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    if (dialog === "report") {
      if (await run(() => reportListing(l.id, text.trim()), t("reportSent"))) setDialog(null);
      return;
    }
    let chat = 0;
    const ok = await run(async () => {
      chat = await contactSeller(l, text.trim());
    }, tm("sent"));
    if (!ok) return;
    setDialog(null);
    router.push(`/messages/${chat}`);
  };
  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title, url });
      else {
        await navigator.clipboard.writeText(url);
        toast(t("linkCopied"));
      }
    } catch {
      /* the visitor closed the share sheet */
    }
  };

  const phoneButton = (compact: boolean) => {
    const cls = `num flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-coral-deep px-2 font-semibold text-white ${compact ? "text-[14px]" : "text-[16px]"}`;
    return phone ? (
      <a href={`tel:${phone.replace(/\s/g, "")}`} className={cls} translate="no">
        {!compact && <Icon name="phone" size={18} />}
        {phone}
      </a>
    ) : (
      <button type="button" disabled={busy("phone")} onClick={() => void run(async () => setPhone(await showPhone(l.id)), undefined, "phone")} className={`${cls} disabled:opacity-60`}>
        {busy("phone") ? <Spinner /> : <Icon name="phone" size={18} />} {compact ? t("call") : t("showPhone")}
      </button>
    );
  };
  const manage = (
    <Link href={`/cabinet/listings/${l.id}`} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-hof px-4 text-[16px] font-medium text-white">
      {t("manage")}
    </Link>
  );

  return (
    <>
      <div className="mx-auto max-w-[1180px] px-4 pb-10 pt-4 sm:px-6 lg:px-10 lg:pb-16 lg:pt-6">
        <nav aria-label={t("breadcrumb")} className="mb-3 hidden text-[14px] text-foggy sm:block">
          <ol className="flex flex-wrap items-center gap-1.5">
            <li>
              <Link href="/" className="hover:text-hof hover:underline">
                {t("home")}
              </Link>
            </li>
            <li aria-hidden="true">›</li>
            <li>
              <Link href={`/c/${category.slug}`} className="hover:text-hof hover:underline">
                {catName(category, locale)}
              </Link>
            </li>
            {sub && (
              <>
                <li aria-hidden="true">›</li>
                <li>
                  <Link href={`/c/${category.slug}?sub=${sub.slug}`} className="hover:text-hof hover:underline">
                    {catName(sub, locale)}
                  </Link>
                </li>
              </>
            )}
            <li aria-hidden="true">›</li>
            <li aria-current="page" className="max-w-[40ch] truncate text-hof">
              {title}
            </li>
          </ol>
        </nav>

        {l.status !== "ACTIVE" && (
          <p role="status" className="mb-4 rounded-lg bg-[#fff6e5] px-4 py-3 text-[15px] font-medium text-[#5c3b00]">
            {l.status === "SOLD" ? t("soldNote") : t(l.status === "PENDING" ? "pendingNote" : "hiddenNote")}
          </p>
        )}

        <Gallery photos={photos} title={title} />

        <div className="mt-5 grid gap-8 sm:mt-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-16">
          <div className="min-w-0">
            <div className="border-b border-hair pb-5">
              {l.vip && <span className="mb-2 inline-flex rounded-full bg-violet px-3 py-1 text-[12px] font-semibold text-white">{t("vip")}</span>}
              <h1 className="break-words text-[22px] font-semibold leading-tight tracking-[-0.02em] sm:text-[28px]">{title}</h1>
              <div className="mt-3 flex flex-wrap items-baseline gap-x-3 lg:hidden">
                <span className="num text-[26px] font-semibold tracking-[-0.02em]">{money(l.price, locale)}</span>
                {l.negotiable && <span className="text-[14px] text-foggy">{t("negotiable")}</span>}
              </div>
              <p className="num mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[14px] text-foggy">
                <span>{place}</span>
                <time dateTime={l.createdAt}>{fmtDate(l.createdAt, locale, { day: true, month: "long", time: true })}</time>
                <span>{t("views", { count: l.views, n: num(l.views, locale) })}</span>
                <span>№ {l.id}</span>
              </p>
              <div className="-ml-3 mt-2 flex flex-wrap items-center">
                <HeartButton listingId={l.id} variant="inline" />
                <button type="button" onClick={share} className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-[14px] font-medium underline-offset-2 hover:bg-faint hover:underline">
                  <Icon name="shareIcon" size={18} />
                  {t("share")}
                </button>
              </div>
            </div>

            <section aria-labelledby="details" className="border-b border-hair py-7">
              <h2 id="details" className="mb-4 text-[20px] font-medium tracking-[-0.02em]">
                {t("details")}
              </h2>
              <dl className="grid gap-x-12 sm:grid-cols-2">
                {rows.map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4 border-b border-hair/70 py-3 text-[15px]">
                    <dt className="text-foggy">{k}</dt>
                    <dd className="num min-w-0 break-words text-right font-medium">{v}</dd>
                  </div>
                ))}
              </dl>
            </section>

            <section aria-labelledby="about" className="border-b border-hair py-7">
              <h2 id="about" className="mb-4 text-[20px] font-medium tracking-[-0.02em]">
                {t("about")}
              </h2>
              <p className="whitespace-pre-line break-words text-[16px] leading-[1.6]">{tr(description, locale)}</p>
            </section>

            <SellerReviews seller={seller} listingId={l.id} />

            <div className="flex flex-wrap items-start justify-between gap-4 pt-4 text-[13px] text-foggy">
              {photos.some((p) => p.credit) ? (
                <details>
                  <summary className="inline-flex min-h-11 cursor-pointer items-center underline underline-offset-2">{t("credits")}</summary>
                  <ul className="mt-1 space-y-1">
                    {photos.map((p, i) => (
                      <li key={p.id} translate="no">
                        {i + 1}.{" "}
                        <a href={p.creditUrl ?? undefined} className="underline underline-offset-2 hover:text-hof" rel="noopener nofollow" target="_blank">
                          {p.credit}
                        </a>
                      </li>
                    ))}
                  </ul>
                </details>
              ) : (
                <span />
              )}
              {!own && (
                <button type="button" onClick={() => start("report")} className="inline-flex min-h-11 items-center gap-2 underline underline-offset-2 hover:text-hof">
                  <Icon name="flag" size={14} />
                  {t("report")}
                </button>
              )}
            </div>
          </div>

          <aside aria-label={t("contact")}>
            <div className="space-y-4 lg:sticky lg:top-6">
              <div className="rounded-[20px] bg-white p-6 shadow-[0_6px_20px_rgba(0,0,0,0.12)]">
                <div className="mb-5 hidden border-b border-hair pb-5 lg:block">
                  <p className="num text-[30px] font-semibold leading-none tracking-[-0.03em]">{money(l.price, locale)}</p>
                  {l.negotiable && <p className="mt-2 text-[14px] text-foggy">{t("negotiable")}</p>}
                </div>
                <div className="flex items-center gap-4">
                  <Avatar name={seller.name} size={52} />
                  <div className="min-w-0">
                    <p className="truncate text-[17px] font-semibold" translate="no">
                      {seller.name}
                    </p>
                    <p className="text-[13px] text-foggy">{t("memberSince", { date: fmtDate(seller.joinedAt, locale, { month: "long", year: true }) })}</p>
                    <SellerRating sellerId={seller.id} />
                  </div>
                </div>
                {seller.bio && <p className="mt-4 text-[14px] leading-[1.5] text-foggy">{tr(seller.bio, locale)}</p>}
                <p className="num mt-3 text-[14px]">{t("sellerAds", { count: sellerAds.length })}</p>
                {(own || canContact) && (
                  <div className="mt-5 hidden space-y-2.5 lg:block">
                    {own ? (
                      manage
                    ) : (
                      <>
                        {phoneButton(false)}
                        <button type="button" onClick={() => start("message")} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg border border-hof px-4 text-[16px] font-medium hover:bg-faint">
                          <Icon name="message" size={18} /> {t("message")}
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
              <div className="rounded-card bg-faint p-5 text-[14px] leading-[1.5]">
                <p className="mb-2 flex items-center gap-2 font-semibold">
                  <Icon name="shield" size={18} /> {t("safeTitle")}
                </p>
                <ul className="list-disc space-y-1 pl-5 text-foggy">
                  <li>{t("safe1")}</li>
                  <li>{t("safe2")}</li>
                  <li>{t("safe3")}</li>
                </ul>
              </div>
            </div>
          </aside>
        </div>

        {similar.length === 0 && <PromoSlot place="LISTING" className="mt-12" />}

        {similar.length > 0 && (
          <section aria-labelledby="similar" className="mt-12 border-t border-hair pt-8">
            <h2 id="similar" className="mb-6 text-[22px] font-medium tracking-[-0.02em]">
              {t("similar")}
            </h2>
            <CardGrid items={shown} extras={Object.fromEntries(Object.entries(at).map(([n, promos]) => [n, promos.map((p) => <PromoTile key={p.id} p={p} />)]))} />
          </section>
        )}
      </div>

      {(own || canContact) && (
        <div className="sticky bottom-0 z-30 border-t border-hair bg-white/95 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 backdrop-blur lg:hidden">
          <div className="mx-auto grid max-w-xl grid-cols-2 gap-2.5">
            {own ? (
              <div className="col-span-2">{manage}</div>
            ) : (
              <>
                {phoneButton(true)}
                <button type="button" onClick={() => start("message")} className="flex min-h-12 items-center justify-center gap-2 rounded-lg border border-hof bg-white px-3 text-[14px] font-semibold">
                  <Icon name="message" size={18} /> {t("messageShort")}
                </button>
              </>
            )}
          </div>
        </div>
      )}

      <Modal open={!!dialog} onClose={close} title={dialog === "report" ? t("report") : tm("startTitle", { name: seller.name })}>
        <form onSubmit={submit}>
          <label htmlFor="dialog-text" className="mb-2 block text-[14px] font-medium">
            {dialog === "report" ? t("reportReason") : tm("label")}
          </label>
          <textarea id="dialog-text" required minLength={dialog === "report" ? 5 : 1} maxLength={1000} className="market-input" value={text} onChange={(e) => setText(e.target.value)} />
          <button type="submit" disabled={busy()} className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-hof text-[16px] font-medium text-white disabled:opacity-60">
            {busy() && <Spinner />}
            {tc("send")}
          </button>
        </form>
      </Modal>
    </>
  );
}
