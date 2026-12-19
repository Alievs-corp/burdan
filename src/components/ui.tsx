"use client";

import Image, { type ImageProps } from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Link, usePathname } from "@/i18n/navigation";
import { initials } from "@/lib/format";
import { Icon } from "./icons";

/** next/image for catalogue photos; photos picked by visitors are data URLs and bypass the optimiser. */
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

export function Wordmark({ zone = "discovery", className = "", size }: { zone?: "discovery" | "market" | "dashboard"; className?: string; size?: number }) {
  const dot = zone === "discovery" ? "bg-violet" : zone === "market" ? "bg-coral" : "bg-cobalt";
  return (
    <span className={`inline-flex items-baseline font-semibold ${className}`} style={{ fontSize: size, letterSpacing: "-0.055em" }} translate="no">
      satış
      <span aria-hidden="true" className={`ml-[0.08em] inline-block size-[0.24em] rounded-full ${dot}`} />
    </span>
  );
}

export function Avatar({ name, size = 40, className = "" }: { name: string; size?: number; className?: string }) {
  return (
    <span aria-hidden="true" className={`inline-flex shrink-0 items-center justify-center rounded-full bg-[#222] font-medium text-white ${className}`} style={{ width: size, height: size, fontSize: size * 0.38 }}>
      {initials(name)}
    </span>
  );
}

function LangLink({ className = "", query = "" }: { className?: string; query?: string }) {
  const locale = useLocale();
  const pathname = usePathname();
  const t = useTranslations("Common");
  const other = locale === "az" ? "en" : "az";
  return (
    <Link href={pathname + query} locale={other} hrefLang={other} aria-label={t("langLabel")} className={`inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-[14px] font-medium ${className}`}>
      <Icon name="globe" size={18} />
      <span lang={other}>{other.toUpperCase()}</span>
    </Link>
  );
}
function LangWithQuery({ className }: { className?: string }) {
  const s = useSearchParams().toString();
  return <LangLink className={className} query={s ? `?${s}` : ""} />;
}
/** Language switch that keeps the current filters. */
export function LangSwitch({ className }: { className?: string }) {
  return (
    <Suspense fallback={<LangLink className={className} />}>
      <LangWithQuery className={className} />
    </Suspense>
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
