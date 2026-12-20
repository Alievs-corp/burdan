"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Link } from "@/i18n/navigation";
import { pick } from "@/lib/feed";
import type { Video } from "@/lib/types";
import { Icon } from "../icons";
import { Photo } from "../ui";

const EVERY = 6000;

/** Turns by itself; arrows, dots, a swipe or the pause button take over. A click opens the video in the video tab. */
export function VideoCarousel({ items }: { items: Video[] }) {
  const t = useTranslations("Video");
  const tc = useTranslations("Common");
  const locale = useLocale();
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [held, setHeld] = useState(false);
  const touch = useRef(0);
  const n = items.length;
  const i = Math.min(at, n - 1);

  // starts in the browser, and only for visitors who accept motion
  useEffect(() => {
    const id = requestAnimationFrame(() => setPlaying(!window.matchMedia("(prefers-reduced-motion: reduce)").matches));
    return () => cancelAnimationFrame(id);
  }, []);
  useEffect(() => {
    if (!playing || held || n < 2) return;
    const id = setTimeout(() => setAt((i + 1) % n), EVERY);
    return () => clearTimeout(id);
  }, [playing, held, i, n]);

  const go = (k: number) => setAt((k + n) % n);
  const round = "flex size-11 shrink-0 items-center justify-center rounded-full text-white !outline-white hover:bg-white/20";
  return (
    <div
      role="group"
      aria-roledescription="carousel"
      aria-label={t("title")}
      className="relative aspect-[4/3] touch-pan-y overflow-hidden rounded-pillow bg-black sm:aspect-video"
      onFocus={(e) => e.target.matches(":focus-visible") && setHeld(true)}
      onBlur={() => setHeld(false)}
      onTouchStart={(e) => {
        touch.current = e.touches[0].clientX;
      }}
      onTouchEnd={(e) => {
        const dx = e.changedTouches[0].clientX - touch.current;
        if (Math.abs(dx) > 40) go(i + (dx < 0 ? 1 : -1));
      }}
    >
      <div className="flex h-full transition-transform duration-700 ease-[cubic-bezier(0.2,0.7,0.2,1)]" style={{ transform: `translateX(-${i * 100}%)` }}>
        {items.map((v, k) => (
          <Link key={v.id} href={`/videos/${v.id}`} inert={k !== i} className="group relative block h-full w-full shrink-0 -outline-offset-4">
            <Photo src={v.poster} alt="" fill priority={k === 0} sizes="(min-width: 1024px) 60vw, 100vw" className="object-cover" />
            {k === i && playing && v.kind === "SITE" && <video src={v.src} muted autoPlay loop playsInline aria-hidden="true" className="absolute inset-0 size-full object-cover" />}
            <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-black/85 via-black/40 to-black/0" />
            <span className="absolute left-1/2 top-[42%] flex size-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur transition-transform group-hover:scale-110">
              <Icon name="play" size={28} fill="currentColor" className="ml-1" />
            </span>
            <span className="absolute inset-x-5 bottom-16 line-clamp-2 text-[20px] font-semibold leading-[1.2] tracking-[-0.03em] text-white sm:text-[26px]">{pick(v.title, locale)}</span>
          </Link>
        ))}
      </div>
      {n > 1 && (
        <div className="absolute inset-x-0 bottom-2 flex items-center justify-center">
          <button type="button" onClick={() => go(i - 1)} aria-label={tc("prev")} className={round}>
            <Icon name="chevronLeft" strokeWidth={2.2} />
          </button>
          {items.map((v, k) => (
            <button key={v.id} type="button" onClick={() => go(k)} aria-label={pick(v.title, locale)} aria-current={k === i || undefined} className="group flex h-11 w-6 items-center justify-center !outline-white">
              <span className={`h-2 rounded-full transition-all ${k === i ? "w-5 bg-white" : "w-2 bg-white/55 group-hover:bg-white/80"}`} />
            </button>
          ))}
          <button type="button" onClick={() => go(i + 1)} aria-label={tc("next")} className={round}>
            <Icon name="chevronRight" strokeWidth={2.2} />
          </button>
          <button type="button" onClick={() => setPlaying(!playing)} aria-label={t(playing ? "pause" : "play")} className={`${round} absolute right-2`}>
            <Icon name={playing ? "pause" : "play"} size={18} fill={playing ? "none" : "currentColor"} strokeWidth={2.2} />
          </button>
        </div>
      )}
    </div>
  );
}
