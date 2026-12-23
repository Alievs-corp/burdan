"use client";

import { useTranslations } from "next-intl";
import { useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { Modal } from "../modal";
import { Spinner } from "../ui";

export function PageHead({ title, sub, action }: { title: string; sub?: string; action?: ReactNode }) {
  return (
    <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[28px] font-[480] leading-[1.2] tracking-[0.015em] sm:text-[32px]">{title}</h1>
        {sub && <p className="mt-2 max-w-xl text-[16px] text-panel-mute">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

export function Card({ title, sub, children, className = "", action }: { title?: string; sub?: string; children: ReactNode; className?: string; action?: ReactNode }) {
  return (
    <section className={`min-w-0 rounded-[12px] border border-panel-line bg-panel-card p-6 sm:p-8 ${className}`} aria-label={title}>
      {(title || action) && (
        <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
          <div>
            {title && <h2 className="text-[18px] font-[480] tracking-[0.01em]">{title}</h2>}
            {sub && <p className="mt-1 text-[14px] text-panel-mute">{sub}</p>}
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
    <div className="min-w-0 rounded-[12px] border border-panel-line bg-panel-card p-4 sm:p-6">
      <p className="text-[14px] tracking-[0.005em] text-panel-mute">{label}</p>
      <p className="num mt-3 text-[24px] font-[480] leading-none tracking-[0.015em] sm:text-[28px]">{value}</p>
      {hint && <p className="mt-2 text-[12px] text-panel-mute">{hint}</p>}
    </div>
  );
}

type Variant = "primary" | "ghost" | "quiet" | "danger";
/** `busy`: its request is running; the button shows that and cannot be pressed again. */
export function DButton({ variant = "ghost", className = "", busy = false, disabled, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; busy?: boolean }) {
  const v = {
    primary: "bg-violet text-white hover:bg-[#4524db]",
    ghost: "border border-panel-ink/80 text-panel-ink hover:bg-panel-soft",
    quiet: "text-panel-mute hover:bg-panel-soft hover:text-panel-ink",
    danger: "border border-[#b3304a]/60 text-[#a3203b] hover:bg-[#fdeef1]",
  }[variant];
  return (
    <button className={`inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-[32px] px-5 text-[15px] transition-colors disabled:opacity-40 ${v} ${className}`} disabled={disabled || busy} aria-busy={busy || undefined} {...rest}>
      {busy && <Spinner className="!size-4" />}
      {children}
    </button>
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
            <span className="num shrink-0 text-panel-mute">{d.value}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-panel-soft" aria-hidden="true">
            <div className="h-full rounded-full bg-violet" style={{ width: `${(d.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-[12px] border border-dashed border-panel-line px-6 py-10 text-center text-panel-mute">{children}</p>;
}

/** Stays open until `onYes` has worked; after a failure the visitor can try again. */
export function Confirm({ title, text, action, onClose, onYes }: { title: string; text: ReactNode; action: string; onClose: () => void; onYes: () => Promise<boolean> }) {
  const tc = useTranslations("Common");
  const [busy, setBusy] = useState(false);
  const close = () => {
    if (!busy) onClose();
  };
  const yes = async () => {
    setBusy(true);
    if (await onYes()) onClose();
    else setBusy(false);
  };
  return (
    <Modal open onClose={close} title={title}>
      <p className="text-panel-mute">{text}</p>
      <div className="mt-6 flex justify-end gap-2">
        <DButton variant="quiet" onClick={close} disabled={busy}>
          {tc("cancel")}
        </DButton>
        <DButton variant="danger" onClick={() => void yes()} busy={busy}>
          {action}
        </DButton>
      </div>
    </Modal>
  );
}
