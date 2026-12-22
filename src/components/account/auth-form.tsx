"use client";

import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Link, useRouter } from "@/i18n/navigation";
import { CITIES, cityName, normalizePhone } from "@/lib/format";
import { safeNext } from "@/lib/safe-next";
import { DEMO_PASSWORD, login, register } from "@/lib/store";
import type { User } from "@/lib/types";
import { Icon } from "../icons";
import { useErrorText, useToast } from "../providers";
import { Spinner } from "../ui";

const DEMO_ACCOUNTS = [
  { key: "demoBuyer", email: "aysel@burdan.example", icon: "user", home: "/" },
  { key: "demoSeller", email: "rashad@burdan.example", icon: "tag", home: "/cabinet" },
  { key: "demoAdmin", email: "admin@burdan.example", icon: "shield", home: "/admin" },
] as const;

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const t = useTranslations("Auth");
  const te = useTranslations("Errors");
  const locale = useLocale();
  const { toast } = useToast();
  const errorText = useErrorText();
  const router = useRouter();
  const next = useSearchParams().get("next");
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "", city: "Bakı" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [show, setShow] = useState(false);
  const set = (p: Partial<typeof form>) => setForm((f) => ({ ...f, ...p }));

  const run = async (key: string, action: () => Promise<User>, home: string) => {
    setBusy(key);
    setError(null);
    try {
      const u = await action();
      toast(t("welcome", { name: u.name.split(" ")[0] }));
      // the admin panel is of no use to the other accounts
      router.replace(next?.startsWith("/admin") && u.role !== "ADMIN" ? home : safeNext(next, home));
    } catch (e) {
      setError(errorText(e));
      setBusy(null);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (mode === "login") return void run("form", () => login(form.email, form.password), "/");
    const phone = normalizePhone(form.phone);
    if (!phone) return setError(te("PHONE"));
    void run("form", () => register({ ...form, phone }), "/");
  };

  const label = "mb-1.5 block text-[14px] font-medium";
  const carry = next ? `?next=${encodeURIComponent(next)}` : "";

  return (
    <div className="mx-auto grid max-w-[1000px] gap-10 px-4 py-10 sm:px-6 md:grid-cols-[minmax(0,1fr)_340px] md:py-16">
      <div className="max-w-[440px]">
        <h1 className="text-[28px] font-semibold tracking-[-0.02em]">{mode === "login" ? t("loginTitle") : t("registerTitle")}</h1>
        <p className="mt-2 text-foggy">{mode === "login" ? t("loginSub") : t("registerSub")}</p>
        <form onSubmit={submit} className="mt-8 space-y-5">
          {mode === "register" && (
            <div>
              <label htmlFor="f-name" className={label}>
                {t("name")}
              </label>
              <input id="f-name" required minLength={2} maxLength={80} autoComplete="name" className="market-input" value={form.name} onChange={(e) => set({ name: e.target.value })} />
            </div>
          )}
          <div>
            <label htmlFor="f-email" className={label}>
              {t("email")}
            </label>
            <input id="f-email" type="email" required autoComplete="email" className="market-input" value={form.email} onChange={(e) => set({ email: e.target.value })} />
          </div>
          {mode === "register" && (
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="f-phone" className={label}>
                  {t("phone")}
                </label>
                <input id="f-phone" type="tel" required autoComplete="tel" placeholder="050 000 00 00" className="market-input num" value={form.phone} onChange={(e) => set({ phone: e.target.value })} />
              </div>
              <div>
                <label htmlFor="f-city" className={label}>
                  {t("city")}
                </label>
                <select id="f-city" className="market-input" value={form.city} onChange={(e) => set({ city: e.target.value })}>
                  {CITIES.map((c) => (
                    <option key={c} value={c}>
                      {cityName(c, locale)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
          <div>
            <label htmlFor="f-password" className={label}>
              {t("password")}
            </label>
            <div className="relative">
              <input
                id="f-password"
                type={show ? "text" : "password"}
                required
                minLength={mode === "register" ? 8 : undefined}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                value={form.password}
                onChange={(e) => set({ password: e.target.value })}
                aria-describedby={mode === "register" ? "pw-hint" : undefined}
                className="market-input pr-12"
              />
              <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? t("hidePassword") : t("showPassword")} className="absolute right-1 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center text-foggy">
                <Icon name={show ? "eyeOff" : "eye"} size={18} />
              </button>
            </div>
            {mode === "register" && (
              <p id="pw-hint" className="mt-1 text-[13px] text-foggy">
                {t("passwordHint")}
              </p>
            )}
          </div>
          {error && (
            <p role="alert" className="rounded-lg bg-[#fff0f2] px-4 py-3 text-[14px] text-[#9b0a2f]">
              {error}
            </p>
          )}
          <button type="submit" disabled={!!busy} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-coral-deep text-[16px] font-semibold text-white disabled:opacity-60">
            {busy === "form" && <Spinner />}
            {mode === "login" ? t("submitLogin") : t("submitRegister")}
          </button>
        </form>
        <p className="mt-6 text-[14px] text-foggy">
          {mode === "login" ? t("noAccount") : t("haveAccount")}{" "}
          <Link href={(mode === "login" ? "/register" : "/login") + carry} className="inline-flex min-h-11 items-center font-medium text-hof underline underline-offset-2">
            {mode === "login" ? t("submitRegister") : t("submitLogin")}
          </Link>
        </p>
      </div>

      <aside aria-labelledby="demo-title" className="h-fit rounded-card bg-faint p-6">
        <h2 id="demo-title" className="text-[16px] font-semibold">
          {t("demoTitle")}
        </h2>
        <p className="mt-1 text-[14px] text-foggy">{t("demoText")}</p>
        <ul className="mt-5 space-y-2">
          {DEMO_ACCOUNTS.map((d) => (
            <li key={d.key}>
              <button
                type="button"
                disabled={!!busy}
                onClick={() => run(d.key, () => login(d.email, DEMO_PASSWORD), d.home)}
                className="flex min-h-14 w-full items-center gap-3 rounded-lg border border-deco bg-white px-4 text-left text-[14px] font-medium transition-colors hover:border-hof disabled:opacity-60"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-faint">{busy === d.key ? <Spinner className="size-4" /> : <Icon name={d.icon} size={18} />}</span>
                {t(d.key)}
              </button>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
