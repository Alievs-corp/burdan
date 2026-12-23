"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { Link } from "@/i18n/navigation";
import { reviewsOf, userOf } from "@/lib/catalog";
import { fmtDate } from "@/lib/format";
import { deleteReview, saveReview, useDb } from "@/lib/store";
import type { Review, User } from "@/lib/types";
import { Confirm } from "../dash/kit";
import { Icon } from "../icons";
import { useAuth, useRun, useToast } from "../providers";
import { Avatar, Spinner } from "../ui";

const STARS = [1, 2, 3, 4, 5];
const SHOWN = 5;
const MIN = 3;

function Stars({ value, size = 16 }: { value: number; size?: number }) {
  const t = useTranslations("Reviews");
  return (
    <span role="img" aria-label={t("stars", { count: value })} className="inline-flex">
      {STARS.map((n) => (
        <Icon key={n} name="star" size={size} className={n <= value ? "text-hof" : "text-[#b0b0b0]"} fill={n <= value ? "currentColor" : "none"} />
      ))}
    </span>
  );
}

/** "★ 4,8 · 12 reviews" beside the seller's name; leads down to the reviews. */
export function SellerRating({ sellerId }: { sellerId: number }) {
  const t = useTranslations("Reviews");
  const locale = useLocale();
  const { reviews, average } = reviewsOf(useDb(), sellerId);
  if (!reviews.length) return null;
  const value = average.toFixed(1);
  return (
    <a href="#reviews" className="num inline-flex min-h-11 items-center gap-1.5 text-[14px] font-medium underline-offset-2 hover:underline">
      <Icon name="star" size={16} fill="currentColor" />
      <span className="sr-only">{t("average")}: </span>
      {locale === "en" ? value : value.replace(".", ",")} · {t("count", { count: reviews.length })}
    </a>
  );
}

function ReviewForm({ sellerId, mine }: { sellerId: number; mine?: Review }) {
  const t = useTranslations("Reviews");
  const { toast } = useToast();
  const { run, busy } = useRun();
  const [rating, setRating] = useState(mine?.rating ?? 0);
  const [body, setBody] = useState(mine?.body ?? "");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const text = body.trim();
    if (!rating || text.length < MIN) return toast(t("incomplete"), "error");
    void run(() => saveReview(sellerId, rating, text), t("saved"));
  };
  return (
    <form onSubmit={submit} className="mt-5 rounded-card bg-faint p-5">
      <fieldset>
        <legend className="text-[14px] font-medium">{mine ? t("yours") : t("rate")}</legend>
        <div className="-ml-2 mt-1 flex">
          {STARS.map((n) => (
            <label key={n} className="relative cursor-pointer">
              <input type="radio" name="rating" required value={n} checked={rating === n} onChange={() => setRating(n)} className="peer sr-only" />
              <span className="flex size-11 items-center justify-center rounded-full peer-focus-visible:ring-2 peer-focus-visible:ring-hof">
                <Icon name="star" size={28} className={n <= rating ? "text-hof" : "text-[#8a8583]"} fill={n <= rating ? "currentColor" : "none"} />
              </span>
              <span className="sr-only">{t("stars", { count: n })}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label htmlFor="review-text" className="mb-1.5 mt-3 block text-[14px] font-medium">
        {t("text")}
      </label>
      <textarea id="review-text" required minLength={MIN} maxLength={1000} rows={3} placeholder={t("placeholder")} className="market-input" value={body} onChange={(e) => setBody(e.target.value)} />
      <button type="submit" disabled={busy()} className="mt-3 inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-hof px-6 text-[15px] font-medium text-white disabled:opacity-60">
        {busy() && <Spinner className="!size-4" />}
        {mine ? t("update") : t("submit")}
      </button>
    </form>
  );
}

/** Reviews are about the seller, so the same ones appear on all ads of that seller. */
export function SellerReviews({ seller, listingId }: { seller: User; listingId: number }) {
  const t = useTranslations("Reviews");
  const tc = useTranslations("Common");
  const locale = useLocale();
  const db = useDb();
  const { user, ready } = useAuth();
  const { run } = useRun();
  const [all, setAll] = useState(false);
  const [toDelete, setToDelete] = useState<Review | null>(null);
  const { reviews: rows } = reviewsOf(db, seller.id);
  const mine = user ? rows.find((r) => r.authorId === user.id) : undefined;
  // the visitor's own comes first, so that its delete button is always in sight
  const reviews = mine ? [mine, ...rows.filter((r) => r !== mine)] : rows;
  return (
    <section id="reviews" aria-labelledby="reviews-title" className="scroll-mt-24 border-b border-hair py-7">
      <h2 id="reviews-title" className="text-[20px] font-medium tracking-[-0.02em]">
        {t("title")}
        {reviews.length > 0 && <span className="num text-foggy"> ({reviews.length})</span>}
      </h2>
      <p className="mt-1 break-words text-[14px] text-foggy">{t("about", { name: seller.name })}</p>

      {ready &&
        (!user ? (
          <Link href={`/login?next=${encodeURIComponent(`/listing/${listingId}#reviews`)}`} className="mt-3 inline-flex min-h-11 items-center text-[15px] font-medium underline underline-offset-4">
            {t("login")}
          </Link>
        ) : (
          user.id !== seller.id && <ReviewForm key={`${user.id}-${mine?.id ?? 0}`} sellerId={seller.id} mine={mine} />
        ))}

      {reviews.length === 0 ? (
        <p className="mt-5 text-[15px] text-foggy">{user?.id === seller.id ? t("emptyOwn") : t("empty")}</p>
      ) : (
        <ul className="mt-6 space-y-6">
          {reviews.slice(0, all ? undefined : SHOWN).map((r) => {
            const name = userOf(db, r.authorId)?.name ?? t("someone");
            return (
              <li key={r.id} className="flex gap-3">
                <Avatar name={name} size={40} />
                <div className="min-w-0 flex-1">
                  <p className="break-words text-[15px] font-semibold" translate="no">
                    {name}
                  </p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[13px] text-foggy">
                    <Stars value={r.rating} size={14} />
                    <time dateTime={r.createdAt}>{fmtDate(r.createdAt, locale)}</time>
                  </p>
                  <p className="mt-1.5 whitespace-pre-line break-words text-[15px] leading-[1.5]">{r.body}</p>
                </div>
                {user && (user.id === r.authorId || user.role === "ADMIN") && (
                  <button type="button" onClick={() => setToDelete(r)} aria-label={`${tc("delete")}: ${r.body.slice(0, 60)}`} className="flex size-11 shrink-0 items-center justify-center rounded-full text-foggy hover:bg-faint">
                    <Icon name="trash" size={16} />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {!all && reviews.length > SHOWN && (
        <button type="button" onClick={() => setAll(true)} className="mt-6 min-h-11 rounded-lg border border-hof px-5 text-[14px] font-medium hover:bg-faint">
          {t("showAll", { count: reviews.length })}
        </button>
      )}
      {toDelete && <Confirm title={t("deleteAsk")} text={toDelete.body} action={tc("delete")} onClose={() => setToDelete(null)} onYes={() => run(() => deleteReview(toDelete.id), t("deleted"))} />}
    </section>
  );
}
