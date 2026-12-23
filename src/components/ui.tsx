"use client";

import Image, { type ImageProps } from "next/image";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { initials } from "@/lib/format";
import { Icon } from "./icons";

/** next/image for photos of this site; other addresses (YouTube stills, previews of a picked file) bypass the optimiser. */
export function Photo({ src, alt, ...rest }: Omit<ImageProps, "src"> & { src: string | null | undefined }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) {
    return (
      <span role="img" aria-label={alt} className={`flex items-center justify-center bg-[#e7e5e4] text-[#8a8583] ${rest.fill ? "absolute inset-0" : ""} ${rest.className ?? ""}`}>
        <Icon name="camera" size={28} />
      </span>
    );
  }
  return <Image src={src} alt={alt} unoptimized={!src.startsWith("/")} onError={() => setBroken(true)} {...rest} />;
}

/** The Burdan.az logo; its size is set by height, the width follows (1551 × 430 source). */
export function Wordmark({ height, className = "" }: { height: number; className?: string }) {
  const width = Math.round((height * 1551) / 430);
  return <Image src="/brand/logo.webp" alt="Burdan.az" width={width} height={height} loading="eager" className={`max-w-none shrink-0 ${className}`} />;
}

export function Avatar({ name, size = 40, className = "" }: { name: string; size?: number; className?: string }) {
  return (
    <span aria-hidden="true" className={`inline-flex shrink-0 items-center justify-center rounded-full bg-[#222] font-medium text-white ${className}`} style={{ width: size, height: size, fontSize: size * 0.38 }}>
      {initials(name)}
    </span>
  );
}

export function Spinner({ className = "" }: { className?: string }) {
  return <span aria-hidden="true" className={`inline-block size-5 animate-spin rounded-full border-2 border-current border-r-transparent ${className}`} />;
}
export const Loading = () => (
  <div className="flex justify-center py-24">
    <Spinner />
  </div>
);

export function Pager({ page, totalPages, onPage }: { page: number; totalPages: number; onPage: (p: number) => void }) {
  const t = useTranslations("Common");
  if (totalPages <= 1) return null;
  const btn = "inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-[#b0b0b0] text-hof disabled:opacity-35";
  return (
    <nav aria-label={t("page", { page: page + 1, total: totalPages })} className="mt-10 flex items-center justify-center gap-3">
      <button type="button" className={btn} disabled={page === 0} onClick={() => onPage(page - 1)} aria-label={t("prev")}>
        <Icon name="chevronLeft" />
      </button>
      <span className="num text-[14px] text-foggy">{t("page", { page: page + 1, total: totalPages })}</span>
      <button type="button" className={btn} disabled={page >= totalPages - 1} onClick={() => onPage(page + 1)} aria-label={t("next")}>
        <Icon name="chevronRight" />
      </button>
    </nav>
  );
}
