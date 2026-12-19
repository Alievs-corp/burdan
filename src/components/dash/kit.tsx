"use client";

import { useTranslations } from "next-intl";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Link } from "@/i18n/navigation";

export function PageHead({ title, sub, action }: { title: string; sub?: string; action?: ReactNode }) {
  return (
    <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[28px] font-[480] leading-[1.2] tracking-[0.015em] sm:text-[32px]">{title}</h1>
        {sub && <p className="mt-2 max-w-xl text-[16px] text-ash">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

export function Card({ title, sub, children, className = "", action }: { title?: string; sub?: string; children: ReactNode; className?: string; action?: ReactNode }) {
  return (
    <section className={`min-w-0 rounded-[12px] bg-graphite p-6 sm:p-8 ${className}`} aria-label={title}>
      {(title || action) && (
        <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
          <div>
            {title && <h2 className="text-[18px] font-[480] tracking-[0.01em]">{title}</h2>}
            {sub && <p className="mt-1 text-[14px] text-ash">{sub}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="min-w-0 rounded-[12px] bg-graphite p-4 sm:p-6">
      <p className="text-[14px] tracking-[0.005em] text-ash">{label}</p>
      <p className="num mt-3 text-[24px] font-[480] leading-none tracking-[0.015em] sm:text-[28px]">{value}</p>
      {hint && <p className="mt-2 text-[12px] text-ash">{hint}</p>}
    </div>
  );
}

type Variant = "primary" | "ghost" | "quiet" | "danger";
export function DButton({ variant = "ghost", className = "", ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  const v = {
    primary: "bg-cobalt text-white hover:bg-[#4458dd]",
    ghost: "border border-ivory/80 text-ivory hover:bg-obsidian",
    quiet: "text-ash hover:bg-obsidian hover:text-ivory",
    danger: "border border-[#e7a3ad]/60 text-[#f3c3ca] hover:bg-[#3a1d25]",
  }[variant];
  return <button className={`inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-[32px] px-5 text-[15px] transition-colors disabled:opacity-40 ${v} ${className}`} {...rest} />;
}

export function Pill({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "good" | "warn" | "bad" | "info" }) {
  const c = {
    neutral: "border-slate-line text-ash",
    good: "border-[#4f8f6b] text-[#a8dcbc]",
    warn: "border-[#9a7a3c] text-[#ecd29a]",
    bad: "border-[#8f4f5a] text-[#f0b5bf]",
    info: "border-[#5b67b8] text-[#c2c9ff]",
  }[tone];
  return <span className={`inline-flex whitespace-nowrap rounded-[40px] border px-2.5 py-0.5 text-[12px] tracking-[0.01em] ${c}`}>{children}</span>;
}

/** Wide admin tables scroll inside their card, never the page. */
export function Table({ head, children, minWidth = 720 }: { head: string[]; children: ReactNode; minWidth?: number }) {
  const t = useTranslations("Dash");
  return (
    <div className="dash-scroll -mx-6 sm:-mx-8" role="region" aria-label={t("tableScroll")} tabIndex={0}>
      <table className="w-full border-collapse text-left text-[14px]" style={{ minWidth }}>
        <thead>
          <tr className="border-b border-slate-line text-[12px] tracking-[0.01em] text-ash">
            {head.map((h, i) => (
              <th key={i} scope="col" className="whitespace-nowrap px-6 pb-3 font-normal first:pl-6 sm:first:pl-8 last:pr-6 sm:last:pr-8">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="[&>tr]:border-b [&>tr]:border-slate-line/60 [&>tr:last-child]:border-0 [&_td]:px-6 [&_td]:py-3.5 [&_td:first-child]:pl-6 sm:[&_td:first-child]:pl-8 [&_td:last-child]:pr-6 sm:[&_td:last-child]:pr-8">
          {children}
        </tbody>
      </table>
    </div>
  );
}

/** Horizontal bars with the number next to the label; readable as plain text. */
export function Bars({ data }: { data: { label: string; value: number; href?: string }[] }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <ul className="space-y-4">
      {data.map((d, i) => (
        <li key={i}>
          <div className="mb-1.5 flex justify-between gap-4 text-[14px]">
            {d.href ? (
              <Link href={d.href} className="truncate hover:underline">
                {d.label}
              </Link>
            ) : (
              <span className="truncate">{d.label}</span>
            )}
            <span className="num shrink-0 text-ash">{d.value}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-obsidian" aria-hidden="true">
            <div className="h-full rounded-full bg-ivory/80" style={{ width: `${(d.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-[12px] border border-dashed border-slate-line px-6 py-10 text-center text-ash">{children}</p>;
}
