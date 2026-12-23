"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useRouter } from "@/i18n/navigation";
import { publicListings, userOf } from "@/lib/catalog";
import { tr } from "@/lib/content";
import { pick } from "@/lib/feed";
import { money, num } from "@/lib/format";
import { commentVideo, countVideoView, deleteVideo, deleteVideoComment, toggleVideoLike, useDb } from "@/lib/store";
import type { Video } from "@/lib/types";
import { allVideos, publicVideos } from "@/lib/videos";
import { Confirm } from "../dash/kit";
import { Icon } from "../icons";
import { useAct, useAuth, useRun, useToast } from "../providers";
import { Avatar, Loading, Photo, Spinner } from "../ui";
import { useVideoMeta, VideoBar, VideoCard } from "./videos";

function Player({ v, title }: { v: Video; title: string }) {
  return (
    <div className="relative aspect-video overflow-hidden bg-black max-sm:-mx-4 sm:rounded-card">
      {v.kind === "YOUTUBE" ? (
        <iframe src={`https://www.youtube-nocookie.com/embed/${v.src}?autoplay=1&rel=0`} title={title} allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowFullScreen className="absolute inset-0 size-full border-0" />
      ) : (
        <video key={v.src} src={v.src} poster={v.poster ?? undefined} controls autoPlay playsInline aria-label={title} className="absolute inset-0 size-full" />
      )}
    </div>
  );
}

function LikeButton({ v, className }: { v: Video; className: string }) {
  const t = useTranslations("Video");
  const locale = useLocale();
  const act = useAct();
  const stored = useDb().videoLikes.includes(v.id);
  // shows the new state at once; an error turns it back
  const [wanted, setWanted] = useState<boolean | null>(null);
  const liked = wanted ?? stored;
  const likes = v.likes + Number(liked) - Number(stored);
  const onClick = async () => {
    if (wanted !== null) return;
    setWanted(!stored);
    await act(() => toggleVideoLike(v.id));
    setWanted(null);
  };
  return (
    <button type="button" aria-pressed={liked} aria-label={`${t("like")}: ${likes}`} onClick={onClick} className={className}>
      <Icon name="thumb" size={20} fill={liked ? "currentColor" : "none"} />
      <span className="num">{num(likes, locale)}</span>
    </button>
  );
}

function Comments({ v }: { v: Video }) {
  const t = useTranslations("Video");
  const tc = useTranslations("Common");
  const db = useDb();
  const { user } = useAuth();
  const { run, busy } = useRun();
  const { when } = useVideoMeta();
  const [text, setText] = useState("");
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    // what was typed while the comment was on its way stays
    if (text.trim() && (await run(() => commentVideo(v.id, text.trim())))) setText((cur) => (cur === text ? "" : cur));
  };
  return (
    <section aria-labelledby="comments" className="mt-8">
      <h2 id="comments" className="text-[18px] font-semibold">
        {t("comments", { count: v.comments.length })}
      </h2>
      {user ? (
        <form onSubmit={submit} className="mt-4 flex gap-3">
          <Avatar name={user.name} size={40} />
          <div className="min-w-0 flex-1">
            <label htmlFor="comment" className="sr-only">
              {t("addComment")}
            </label>
            <textarea id="comment" rows={1} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} placeholder={t("addComment")} className="block min-h-11 w-full border-b border-deco bg-transparent py-2 text-[16px] [field-sizing:content] placeholder:text-foggy focus:border-hof focus:outline-none" />
            {text.trim() && (
              <div className="mt-2 flex justify-end">
                <button type="submit" disabled={busy()} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-violet px-5 text-[14px] font-medium text-white hover:bg-violet-deep disabled:opacity-60">
                  {busy() && <Spinner className="!size-4" />}
                  {tc("send")}
                </button>
              </div>
            )}
          </div>
        </form>
      ) : (
        <Link href={`/login?next=/videos/${v.id}`} className="mt-3 inline-flex min-h-11 items-center text-[15px] font-medium text-violet underline underline-offset-4">
          {t("loginToComment")}
        </Link>
      )}
      <ul className="mt-5 space-y-5">
        {[...v.comments].reverse().map((c) => {
          const name = userOf(db, c.userId)?.name ?? "";
          return (
            <li key={c.id} className="flex gap-3">
              <Avatar name={name} size={40} />
              <div className="min-w-0 flex-1">
                <p className="text-[13px]">
                  <span className="font-semibold" translate="no">
                    {name}
                  </span>{" "}
                  <span className="text-foggy">{when(c.createdAt)}</span>
                </p>
                <p className="mt-0.5 whitespace-pre-line break-words text-[15px]">{c.body}</p>
              </div>
              {user && (user.id === c.userId || user.role === "ADMIN") && (
                <button type="button" disabled={busy(`${c.id}`)} onClick={() => run(() => deleteVideoComment(v.id, c.id), undefined, `${c.id}`)} aria-label={`${tc("delete")}: ${c.body.slice(0, 60)}`} className="flex size-11 shrink-0 items-center justify-center rounded-full text-foggy hover:bg-faint">
                  {busy(`${c.id}`) ? <Spinner className="!size-4" /> : <Icon name="trash" size={16} />}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function Watch({ id }: { id: number }) {
  const t = useTranslations("Video");
  const tc = useTranslations("Common");
  const tl = useTranslations("Listing");
  const locale = useLocale();
  const router = useRouter();
  const db = useDb();
  const { user, ready } = useAuth();
  const { toast } = useToast();
  const act = useAct();
  const { when, views } = useVideoMeta();
  const [asking, setAsking] = useState(false);
  const [deleted, setDeleted] = useState(false);

  const open = publicVideos(db);
  const staff = user?.role === "ADMIN";
  const v = (staff ? allVideos(db) : open).find((x) => x.id === id);
  const others = open.filter((x) => x.id !== id).slice(0, 12);
  const counts = ready && !!v && v.userId !== user?.id;
  useEffect(() => {
    if (counts) countVideoView(id);
  }, [counts, id]);
  if ((!v && !ready) || deleted) return <Loading />;

  const title = v ? pick(v.title, locale) : "";
  const author = (v && userOf(db, v.userId)?.name) ?? "";
  const ad = v?.listingId ? publicListings(db).find((l) => l.id === v.listingId) : undefined;
  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title, url });
      else {
        await navigator.clipboard.writeText(url);
        toast(tl("linkCopied"));
      }
    } catch {
      /* the visitor closed the share sheet */
    }
  };
  const pill = "inline-flex min-h-11 items-center gap-2 rounded-full bg-mist px-4 text-[14px] font-medium hover:bg-hair";

  return (
    <div className="min-h-[70dvh] bg-white text-hof">
      <div className="mx-auto max-w-[1600px] px-4 pb-14 sm:px-6">
        <VideoBar />
        <div className="grid grid-cols-[minmax(0,1fr)] gap-x-6 gap-y-10 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_400px]">
          {v ? (
            <div className="min-w-0">
              <Player v={v} title={title} />
              <h1 className="mt-4 break-words text-[20px] font-semibold leading-[1.3] tracking-[-0.02em]">{title}</h1>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <p className="flex min-w-0 items-center gap-3 font-semibold" translate="no">
                  <Avatar name={author} size={40} />
                  <span className="truncate">{author}</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  <LikeButton key={v.id} v={v} className={pill} />
                  <button type="button" onClick={() => void share()} className={pill}>
                    <Icon name="shareIcon" size={18} /> {tl("share")}
                  </button>
                  {user && (user.id === v.userId || staff) && (
                    <button type="button" onClick={() => setAsking(true)} aria-label={tc("delete")} className={pill}>
                      <Icon name="trash" size={18} />
                    </button>
                  )}
                </div>
              </div>
              <div className="mt-4 rounded-card bg-mist p-4 text-[15px]">
                <p className="font-semibold">
                  {views(v)} · {when(v.createdAt)}
                </p>
                {pick(v.text, locale) && <p className="mt-1.5 whitespace-pre-line break-words leading-[1.5]">{pick(v.text, locale)}</p>}
                {v.credit && (
                  <p className="mt-2 text-[12px] text-foggy">
                    {tc("photoCredit")}: {v.credit}
                  </p>
                )}
              </div>
              {ad && (
                <Link href={`/listing/${ad.id}`} className="mt-3 flex items-center gap-3 rounded-card border border-hair p-2.5 hover:border-hof">
                  <span className="relative size-14 shrink-0 overflow-hidden rounded-lg bg-deco">
                    <Photo src={ad.photos[0]?.url} alt="" fill sizes="56px" className="object-cover" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-medium">{tr(ad.title, locale)}</span>
                    <span className="num block text-[14px] text-foggy">{money(ad.price, locale)}</span>
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 pr-2 text-[14px] font-medium">
                    {t("openAd")} <Icon name="chevronRight" size={14} strokeWidth={2} />
                  </span>
                </Link>
              )}
              <Comments v={v} />
            </div>
          ) : (
            <p className="rounded-card bg-faint px-6 py-16 text-center text-foggy">{t("notFound")}</p>
          )}
          {others.length > 0 && (
            <aside aria-labelledby="next-videos">
              <h2 id="next-videos" className="mb-4 text-[16px] font-semibold">
                {t("others")}
              </h2>
              <ul className="space-y-3">
                {others.map((x) => (
                  <li key={x.id}>
                    <VideoCard v={x} row />
                  </li>
                ))}
              </ul>
            </aside>
          )}
        </div>
      </div>
      {asking && v && (
        <Confirm
          title={t("deleteAsk")}
          text={title}
          action={tc("delete")}
          onClose={() => setAsking(false)}
          onYes={async () => {
            const ok = await act(() => deleteVideo(id), t("deleted"));
            if (ok) {
              setDeleted(true); // not "video not found" while the list opens
              router.replace("/videos");
            }
            return ok;
          }}
        />
      )}
    </div>
  );
}
