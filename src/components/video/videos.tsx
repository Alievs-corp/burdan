"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Link, useRouter } from "@/i18n/navigation";
import { fold, userOf } from "@/lib/catalog";
import { pick } from "@/lib/feed";
import { daysAgo, fmtDate, num } from "@/lib/format";
import { useDb, useReady } from "@/lib/store";
import type { Video } from "@/lib/types";
import { publicVideos } from "@/lib/videos";
import { PromoSlot } from "../feed/promo";
import { Icon } from "../icons";
import { useAuth } from "../providers";
import { Avatar, Photo } from "../ui";
import { ShareVideo } from "./share";

/** "128 views" and "3 days ago" */
export function useVideoMeta() {
  const t = useTranslations("Video");
  const tc = useTranslations("Common");
  const locale = useLocale();
  const ready = useReady(); // the server does not know what day it is for the visitor
  const when = (iso: string) => {
    const days = ready ? daysAgo(iso) : 99;
    return <time dateTime={iso}>{days <= 0 ? tc("today") : days === 1 ? tc("yesterday") : days < 30 ? t("daysAgo", { count: days }) : fmtDate(iso, locale)}</time>;
  };
  return { when, views: (v: Video) => t("views", { count: v.views, shown: num(v.views, locale) }) };
}

/** Top bar of the video tab: search (or a way back) and the "share a video" button with its dialog. */
export function VideoBar({ q, onQ }: { q?: string; onQ?: (q: string) => void }) {
  const t = useTranslations("Video");
  const router = useRouter();
  const { user, ready } = useAuth();
  const [open, setOpen] = useState(false);
  return (
    <div className="sticky top-0 z-20 -mx-4 flex items-center gap-3 bg-white/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
      {onQ ? (
        <div className="mx-auto flex min-w-0 max-w-[560px] flex-1 items-center rounded-full border border-deco bg-white pl-4 focus-within:border-violet">
          <Icon name="search" size={18} className="shrink-0 text-stone" />
          <label htmlFor="video-q" className="sr-only">
            {t("search")}
          </label>
          <input id="video-q" type="search" value={q} onChange={(e) => onQ(e.target.value)} placeholder={t("search")} className="h-11 min-w-0 flex-1 rounded-full bg-transparent px-3 text-[16px] placeholder:text-stone focus:outline-none" />
        </div>
      ) : (
        <Link href="/videos" className="mr-auto inline-flex min-h-11 items-center gap-2 text-[15px] font-medium hover:opacity-70">
          <Icon name="chevronLeft" size={18} /> {t("title")}
        </Link>
      )}
      <button type="button" disabled={!ready} onClick={() => (user ? setOpen(true) : router.push("/login?next=/videos"))} className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-violet px-4 text-[14px] font-medium text-white hover:bg-violet-deep">
        <Icon name="videoPlus" size={20} /> {t("share")}
      </button>
      {open && user && <ShareVideo onClose={() => setOpen(false)} />}
    </div>
  );
}

/** `row`: the narrow list beside the player. */
export function VideoCard({ v, row = false }: { v: Video; row?: boolean }) {
  const locale = useLocale();
  const db = useDb();
  const { when, views } = useVideoMeta();
  const name = userOf(db, v.userId)?.name ?? "";
  return (
    <article className={`group relative ${row ? "flex gap-3" : ""}`}>
      <div className={`relative aspect-video shrink-0 overflow-hidden bg-black ${row ? "w-[168px] self-start rounded-[10px] max-sm:w-[42%]" : "rounded-card"}`}>
        <Photo src={v.poster} alt="" fill sizes={row ? "168px" : "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"} className="object-cover" />
        <span className="absolute inset-0 flex items-center justify-center text-white opacity-0 transition-opacity group-hover:bg-black/25 group-hover:opacity-100">
          <Icon name="play" size={row ? 24 : 40} fill="currentColor" />
        </span>
      </div>
      <div className={`flex min-w-0 gap-3 ${row ? "" : "mt-3"}`}>
        {!row && <Avatar name={name} size={36} />}
        <div className="min-w-0">
          <h3 className={`line-clamp-2 break-words font-semibold leading-[1.35] ${row ? "text-[14px]" : "text-[16px]"}`}>
            <Link href={`/videos/${v.id}`} className="after:absolute after:inset-0 after:content-['']">
              {pick(v.title, locale)}
            </Link>
          </h3>
          <p className="mt-1 truncate text-[13px] text-foggy" translate="no">
            {name}
          </p>
          <p className="text-[13px] text-foggy">
            {views(v)} · {when(v.createdAt)}
          </p>
        </div>
      </div>
    </article>
  );
}

const TABS = ["new", "popular", "liked"] as const;

export function VideoList() {
  const t = useTranslations("Video");
  const db = useDb();
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<(typeof TABS)[number]>("new");
  const words = fold(q).split(/\s+/).filter(Boolean);
  const items = publicVideos(db).filter((v) => {
    const text = fold([...Object.values(v.title), ...Object.values(v.text), userOf(db, v.userId)?.name ?? ""].join(" "));
    return words.every((w) => text.includes(w)) && (tab !== "liked" || db.videoLikes.includes(v.id));
  });
  if (tab === "popular") items.sort((a, b) => b.views - a.views || b.likes - a.likes);
  return (
    <div className="min-h-[70dvh] bg-white text-hof">
      <div className="mx-auto max-w-[1600px] px-4 pb-14 sm:px-6">
        <h1 className="sr-only">{t("title")}</h1>
        <VideoBar q={q} onQ={setQ} />
        <div role="group" aria-label={t("show")} className="-mx-4 flex gap-2 overflow-x-auto px-4 py-2 scrollbar-none sm:mx-0 sm:px-0">
          {TABS.map((x) => (
            <button key={x} type="button" aria-pressed={tab === x} onClick={() => setTab(x)} className={`min-h-11 shrink-0 rounded-lg px-4 text-[14px] font-medium ${tab === x ? "bg-hof text-white" : "bg-mist hover:bg-hair"}`}>
              {t(`tab_${x}`)}
            </button>
          ))}
        </div>
        <PromoSlot place="VIDEOS" className="mt-3" />
        {items.length ? (
          <ul className="mt-5 grid gap-x-4 gap-y-9 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {items.map((v) => (
              <li key={v.id} className="min-w-0">
                <VideoCard v={v} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-6 rounded-card bg-faint px-6 py-16 text-center text-foggy">{t(tab === "liked" && !words.length ? "noLiked" : "none")}</p>
        )}
      </div>
    </div>
  );
}
