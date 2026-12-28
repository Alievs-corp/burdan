"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Link } from "@/i18n/navigation";
import { pick, publicNews } from "@/lib/feed";
import { daysAgo, fmtDate, num, shortDay } from "@/lib/format";
import { countNewsView, useDb, useReady } from "@/lib/store";
import { NEWS_TOPICS, type News, type NewsTopic } from "@/lib/types";
import { Icon } from "../icons";
import { useAuth } from "../providers";
import { Photo } from "../ui";
import { PromoSlot } from "./promo";

const FRESH_DAYS = 3;

/** " · 128 views" */
function Views({ n }: { n: News }) {
  const t = useTranslations("Feed");
  const locale = useLocale();
  return <span className="num"> · {t("views", { count: n.views, shown: num(n.views, locale) })}</span>;
}

/** The invitation at the end of the news pages. */
function PostAd({ className = "" }: { className?: string }) {
  const t = useTranslations("Feed");
  return (
    <Link href="/cabinet/listings/new" className={`group flex min-h-16 items-center justify-between gap-4 rounded-[20px] bg-violet px-6 py-5 text-[18px] font-semibold leading-[1.25] tracking-[-0.02em] text-white sm:text-[22px] ${className}`}>
      <span className="min-w-0">{t("postAd")}</span>
      <Icon name="arrowRight" size={24} strokeWidth={2} className="shrink-0 transition-transform group-hover:translate-x-1" />
    </Link>
  );
}

/** `tile`: square photo like the listing cards around it in the search results. */
export function NewsCard({ n, tile = false }: { n: News; tile?: boolean }) {
  const t = useTranslations("Feed");
  const locale = useLocale();
  // the visitor's own clock decides what is new, so the server leaves the label out
  const fresh = useReady() && daysAgo(n.createdAt) < FRESH_DAYS;
  return (
    <article className="group relative">
      <div className={`relative overflow-hidden bg-deco ${tile ? "aspect-square rounded-card" : "aspect-[16/10] rounded-[20px]"}`}>
        <Photo src={n.photo?.url} alt="" fill sizes="(min-width: 768px) 33vw, 100vw" className="object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
        <span className={`absolute flex flex-wrap gap-1.5 ${tile ? "left-2 top-2 sm:left-3 sm:top-3" : "left-2.5 top-2.5"}`}>
          <span className="rounded-md bg-white px-2 py-1 text-[12px] font-semibold leading-none text-ink">{t("news")}</span>
          {fresh && <span className="rounded-md bg-violet px-2 py-1 text-[12px] font-semibold leading-none text-white">{t("new")}</span>}
        </span>
      </div>
      <h3 className={`mt-3 line-clamp-2 break-words font-semibold leading-[1.35] ${tile ? "text-[16px]" : "px-0.5 text-[18px] tracking-[-0.02em]"}`}>
        <Link href={`/news/${n.id}`} className="after:absolute after:inset-0 after:content-['']">
          {pick(n.title, locale)}
        </Link>
      </h3>
      <p className={`mt-1 truncate text-[13px] text-foggy ${tile ? "" : "px-0.5"}`}>
        {t(`topic_${n.topic}`)} · <time dateTime={n.createdAt}>{fmtDate(n.createdAt, locale, shortDay)}</time><Views n={n} />
      </p>
    </article>
  );
}

export function NewsGrid({ items }: { items: News[] }) {
  return (
    <ul className="grid gap-x-4 gap-y-8 sm:grid-cols-2 md:grid-cols-3">
      {items.map((n) => (
        <li key={n.id} className="min-w-0">
          <NewsCard n={n} />
        </li>
      ))}
    </ul>
  );
}

/** Small photo + headline rows: the home page and the "latest" column. */
export function NewsRows({ items }: { items: News[] }) {
  const t = useTranslations("Feed");
  const locale = useLocale();
  return (
    <ul className="divide-y divide-hair">
      {items.map((n) => (
        <li key={n.id} className="group relative flex items-center gap-3 rounded-[18px] p-2.5 hover:bg-faint">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12px] text-foggy">
              <span className="font-semibold text-violet">{t(`topic_${n.topic}`)}</span> · <time dateTime={n.createdAt}>{fmtDate(n.createdAt, locale, shortDay)}</time><Views n={n} />
            </p>
            <h3 className="mt-1 line-clamp-3 break-words text-[16px] font-semibold leading-[1.3] tracking-[-0.015em]">
              <Link href={`/news/${n.id}`} className="after:absolute after:inset-0 after:content-['']">
                {pick(n.title, locale)}
              </Link>
            </h3>
          </div>
          {n.photo && (
            <span className="relative block h-[72px] w-24 shrink-0 overflow-hidden rounded-[12px] bg-deco">
              <Photo src={n.photo.url} alt="" fill sizes="96px" className="object-cover" />
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Home page: the newest story with the next ones as rows below it; `wide` (no videos beside it): the rows stand on the right, so the photo is not cut to a strip. */
export function NewsColumn({ items: [first, ...rest], wide = false }: { items: News[]; wide?: boolean }) {
  const t = useTranslations("Feed");
  const locale = useLocale();
  if (!first) return <p className="px-4 py-12 text-center text-stone">{t("noNews")}</p>;
  return (
    <div className={wide && rest.length ? "grid gap-1.5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:gap-4" : "flex h-full flex-col gap-1.5"}>
      <article className={`group relative aspect-[16/10] overflow-hidden rounded-pillow-inner bg-slate-ink ${wide ? "self-start" : "lg:aspect-auto lg:min-h-[190px] lg:flex-1"}`}>
        {first.photo && <Photo src={first.photo.url} alt="" fill sizes={wide ? "(min-width: 1024px) 860px, 100vw" : "(min-width: 1024px) 460px, 100vw"} className="object-cover transition-transform duration-500 group-hover:scale-[1.03]" />}
        <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/85 via-black/45 to-black/0" />
        <div className="absolute inset-0 flex flex-col justify-end p-4 text-white">
          <p className="text-[12px] font-medium">
            {t(`topic_${first.topic}`)} · <time dateTime={first.createdAt}>{fmtDate(first.createdAt, locale, shortDay)}</time><Views n={first} />
          </p>
          <h3 className="mt-1 line-clamp-3 break-words text-[20px] font-semibold leading-[1.2] tracking-[-0.03em]">
            <Link href={`/news/${first.id}`} className="after:absolute after:inset-0 after:content-['']">
              {pick(first.title, locale)}
            </Link>
          </h3>
        </div>
      </article>
      {rest.length > 0 && <NewsRows items={rest} />}
    </div>
  );
}

function Lead({ n }: { n: News }) {
  const t = useTranslations("Feed");
  const locale = useLocale();
  const fresh = useReady() && daysAgo(n.createdAt) < FRESH_DAYS;
  return (
    <article className="group relative">
      <div className="relative aspect-[16/9] overflow-hidden rounded-[20px] bg-deco">
        <Photo src={n.photo?.url} alt="" fill priority sizes="(min-width: 1024px) 60vw, 100vw" className="object-cover transition-transform duration-500 group-hover:scale-[1.02]" />
      </div>
      <p className="mt-4 flex flex-wrap items-center gap-x-2 text-[13px] text-foggy">
        {fresh && <span className="rounded-md bg-violet px-2 py-1 text-[12px] font-semibold leading-none text-white">{t("new")}</span>}
        <span className="font-semibold text-violet">{t(`topic_${n.topic}`)}</span> <span><time dateTime={n.createdAt}>{fmtDate(n.createdAt, locale)}</time><Views n={n} /></span>
      </p>
      <h2 className="mt-2 break-words text-[26px] font-semibold leading-[1.12] tracking-[-0.035em] sm:text-[36px]">
        <Link href={`/news/${n.id}`} className="after:absolute after:inset-0 after:content-['']">
          {pick(n.title, locale)}
        </Link>
      </h2>
      <p className="mt-3 line-clamp-3 text-[16px] leading-[1.5] text-foggy">{pick(n.body, locale)}</p>
    </article>
  );
}

/** Front page of a news site: topics on top, the main story with the latest beside it, then one block per topic. */
export function NewsList() {
  const t = useTranslations("Feed");
  const news = publicNews(useDb());
  const [topic, setTopic] = useState<NewsTopic | null>(null);
  const topics = NEWS_TOPICS.filter((x) => news.some((n) => n.topic === x));
  const shown = topic && topics.includes(topic) ? topic : null;
  const [lead, ...rest] = news.filter((n) => !shown || n.topic === shown);
  const side = rest.slice(0, 4);
  const more = rest.slice(4);
  return (
    <div className="min-h-[70dvh] bg-white text-hof">
      <div className="mx-auto max-w-[1280px] px-4 pb-16 sm:px-6 lg:px-8">
        <header className="pt-8">
          <h1 className="text-[40px] font-semibold leading-none tracking-[-0.055em] sm:text-[56px]">{t("newsTitle")}</h1>
          <p className="mt-3 text-foggy">{t("newsSub")}</p>
        </header>
        <div role="group" aria-label={t("topic")} className="sticky top-0 z-20 -mx-4 mt-6 flex gap-6 overflow-x-auto border-b border-t border-b-hair border-t-hof bg-white px-4 scrollbar-none sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">
          {[null, ...topics].map((x) => (
            <button key={x ?? "all"} type="button" aria-pressed={shown === x} onClick={() => setTopic(x)} className={`-mb-px min-h-12 shrink-0 border-b-2 text-[15px] font-medium ${shown === x ? "border-violet text-hof" : "border-transparent text-foggy hover:text-hof"}`}>
              {x ? t(`topic_${x}`) : t("front")}
            </button>
          ))}
        </div>
        {lead ? (
          <>
            <div className={`mt-8 grid grid-cols-[minmax(0,1fr)] gap-x-10 gap-y-10 ${side.length ? "lg:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)]" : "lg:max-w-[860px]"}`}>
              <Lead n={lead} />
              {side.length > 0 && (
                <section aria-labelledby="latest">
                  <h2 id="latest" className="mb-2 border-b-2 border-hof pb-2 text-[15px] font-semibold">
                    {t("latest")}
                  </h2>
                  <NewsRows items={side} />
                </section>
              )}
            </div>
            <PromoSlot place="NEWS" className="mt-12" />
            {(shown ? [shown] : topics).map((x) => {
              const items = more.filter((n) => n.topic === x);
              return (
                items.length > 0 && (
                  <section key={x} aria-labelledby={`topic-${x}`} className="mt-14">
                    <div className="mb-5 flex items-center justify-between gap-4 border-b-2 border-hof">
                      <h2 id={`topic-${x}`} className="text-[20px] font-semibold tracking-[-0.03em]">
                        {shown ? t("otherNews") : t(`topic_${x}`)}
                      </h2>
                      {!shown && items.length > 3 && (
                        <button type="button" onClick={() => { setTopic(x); window.scrollTo({ top: 0 }); }} className="min-h-11 text-[14px] text-foggy hover:text-hof">
                          {t("allOf")}
                        </button>
                      )}
                    </div>
                    <NewsGrid items={shown ? items : items.slice(0, 3)} />
                  </section>
                )
              );
            })}
          </>
        ) : (
          <p className="mt-8 rounded-card bg-faint px-6 py-16 text-center text-foggy">{t("noNews")}</p>
        )}
        <PostAd className="mt-14" />
      </div>
    </div>
  );
}

export function NewsArticle({ id }: { id: number }) {
  const t = useTranslations("Feed");
  const tc = useTranslations("Common");
  const locale = useLocale();
  const news = publicNews(useDb());
  const n = news.find((x) => x.id === id);
  const others = news.filter((x) => x.id !== id).slice(0, 3);
  const { user, ready } = useAuth();
  const counts = ready && !!n && user?.role !== "ADMIN";
  useEffect(() => {
    if (counts) countNewsView(id);
  }, [counts, id]);
  return (
    <div className="min-h-[70dvh] bg-white px-4 py-6 text-hof sm:px-6 lg:px-10">
      <div className="mx-auto max-w-[760px]">
        <Link href="/news" className="inline-flex min-h-11 items-center gap-2 text-[14px] text-foggy hover:text-hof">
          <Icon name="chevronLeft" size={16} /> {t("newsTitle")}
        </Link>
        {n ? (
          <article className="mt-2">
            <p className="text-[14px] text-foggy">
              {t(`topic_${n.topic}`)} · <time dateTime={n.createdAt}>{fmtDate(n.createdAt, locale)}</time><Views n={n} />
            </p>
            <h1 className="mt-2 break-words text-[28px] font-semibold leading-[1.15] tracking-[-0.03em] sm:text-[36px]">{pick(n.title, locale)}</h1>
            {n.photo && (
              <figure className="mt-6">
                <div className="relative aspect-[16/10] overflow-hidden rounded-[20px] bg-deco">
                  <Photo src={n.photo.url} alt="" fill priority sizes="(min-width: 800px) 760px, 100vw" className="object-cover" />
                </div>
                {n.photo.credit && (
                  <figcaption className="mt-2 text-[12px] text-foggy">
                    {tc("photoCredit")}:{" "}
                    <a href={n.photo.creditUrl ?? undefined} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                      {n.photo.credit}
                    </a>
                  </figcaption>
                )}
              </figure>
            )}
            <p className="mt-6 whitespace-pre-line break-words text-[17px] leading-[1.6]">{pick(n.body, locale)}</p>
            <PostAd className="mt-10" />
          </article>
        ) : (
          <p className="mt-4 rounded-card bg-faint px-6 py-16 text-center text-foggy">{t("notFound")}</p>
        )}
      </div>
      {n && <PromoSlot place="NEWS" className="mx-auto mt-12 max-w-[760px]" />}
      {others.length > 0 && (
        <section aria-labelledby="more-news" className="mx-auto mt-14 max-w-[1120px] border-t border-hair pt-10">
          <h2 id="more-news" className="mb-6 text-[20px] font-semibold tracking-[-0.02em]">
            {t("otherNews")}
          </h2>
          <NewsGrid items={others} />
        </section>
      )}
    </div>
  );
}
