"use client";

import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Link, useRouter } from "@/i18n/navigation";
import { ERROR_CODES } from "@/lib/errors";
import { CITIES, cityName, normalizePhone } from "@/lib/format";
import { safeNext } from "@/lib/safe-next";
import { login, register } from "@/lib/store";
import type { User } from "@/lib/types";
import { useErrorText, useToast } from "../providers";
import { Spinner } from "../ui";
import { PasswordField } from "./password-field";

/** Google's own mark, in its own colours. */
function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" width={20} height={20} aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

/** `google`: the server has the keys for signing in with Google. */
export function AuthForm({ mode, google }: { mode: "login" | "register"; google: boolean }) {
  const t = useTranslations("Auth");
  const te = useTranslations("Errors");
  const locale = useLocale();
  const { toast } = useToast();
  const errorText = useErrorText();
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next");
  // why signing in with Google did not work
  const back = ERROR_CODES.find((c) => c === params.get("error"));
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "", city: "Bakı" });
  const [error, setError] = useState<string | null>(back ? te(back) : null);
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<typeof form>) => setForm((f) => ({ ...f, ...p }));

  const run = async (action: () => Promise<User>) => {
    setBusy(true);
    setError(null);
    try {
      const u = await action();
      toast(t("welcome", { name: u.name.split(" ")[0] }));
      // the admin panel is of no use to the other accounts
      router.replace(next?.startsWith("/admin") && u.role !== "ADMIN" ? "/" : safeNext(next, "/"));
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (mode === "login") return void run(() => login(form.email, form.password));
    const phone = normalizePhone(form.phone);
    if (!phone) return setError(te("PHONE"));
    void run(() => register({ ...form, phone }));
  };

  const label = "mb-1.5 block text-[14px] font-medium";
  const carry = next ? `?next=${encodeURIComponent(next)}` : "";

  return (
    <div className="mx-auto max-w-[488px] px-4 py-10 sm:px-6 md:py-16">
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
        <PasswordField id="f-password" label={t("password")} fresh={mode === "register"} hint={mode === "register" ? t("passwordHint") : undefined} value={form.password} onChange={(password) => set({ password })} />
        {error && (
          <p role="alert" className="rounded-lg bg-[#fff0f2] px-4 py-3 text-[14px] text-[#9b0a2f]">
            {error}
          </p>
        )}
        <button type="submit" disabled={busy} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-coral-deep text-[16px] font-semibold text-white disabled:opacity-60">
          {busy && <Spinner />}
          {mode === "login" ? t("submitLogin") : t("submitRegister")}
        </button>
      </form>
      <p className="mt-6 text-[14px] text-foggy">
        {mode === "login" ? t("noAccount") : t("haveAccount")}{" "}
        <Link href={(mode === "login" ? "/register" : "/login") + carry} className="inline-flex min-h-11 items-center font-medium text-hof underline underline-offset-2">
          {mode === "login" ? t("submitRegister") : t("submitLogin")}
        </Link>
      </p>
      {google && (
        <>
          <div className="my-5 flex items-center gap-4 text-[14px] text-foggy before:h-px before:flex-1 before:bg-hair after:h-px after:flex-1 after:bg-hair">{t("or")}</div>
          {/* a plain link: the answer is a redirect to another site */}
          <a href={`/api/auth/google?${new URLSearchParams({ locale, ...(next ? { next } : {}) })}`} className="flex min-h-12 w-full items-center justify-center gap-3 rounded-full border border-[#b0b0b0] bg-white px-5 text-[16px] font-medium hover:border-hof hover:bg-faint">
            <GoogleMark />
            {t("google")}
          </a>
        </>
      )}
    </div>
  );
}
