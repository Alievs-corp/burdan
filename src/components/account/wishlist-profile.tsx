"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { Link } from "@/i18n/navigation";
import { CITIES, cityName, fmtDate, normalizePhone } from "@/lib/format";
import { updateProfile, useDb } from "@/lib/store";
import type { User } from "@/lib/types";
import { useRequireAuth } from "@/lib/use-require-auth";
import { Icon } from "../icons";
import { CardGrid } from "../market/listing-card";
import { useAct, useAuth, useFavs, useToast } from "../providers";
import { Avatar, Loading } from "../ui";

/** Favourites are open to guests too; sold ads stay here with a "sold" ribbon. */
export function Wishlist() {
  const t = useTranslations("Wishlist");
  const db = useDb();
  const ids = useFavs();
  const { ready } = useAuth();
  if (!ready) return <Loading />;
  const items = [...ids].flatMap((id) => db.listings.find((l) => l.id === id && l.status !== "HIDDEN") ?? []);
  return (
    <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-10">
      <h1 className="mb-8 text-[28px] font-semibold tracking-[-0.02em] sm:text-[32px]">{t("title")}</h1>
      {items.length === 0 ? (
        <div className="max-w-xl">
          <p className="text-foggy">{t("empty")}</p>
          <Link href="/search" className="mt-6 inline-flex min-h-12 items-center rounded-lg bg-hof px-6 font-medium text-white">
            {t("explore")}
          </Link>
        </div>
      ) : (
        <CardGrid items={items} />
      )}
    </div>
  );
}

export function Profile() {
  const { allowed, user } = useRequireAuth();
  if (!allowed || !user) return <Loading />;
  return <ProfileForm key={user.id} user={user} />;
}

function ProfileForm({ user }: { user: User }) {
  const t = useTranslations("Profile");
  const tn = useTranslations("Nav");
  const tc = useTranslations("Common");
  const te = useTranslations("Errors");
  const locale = useLocale();
  const act = useAct();
  const { toast } = useToast();
  const [form, setForm] = useState({ name: user.name, city: user.city ?? "Bakı", phone: user.phone ?? "", bio: user.bio ?? "" });
  const set = (p: Partial<typeof form>) => setForm((f) => ({ ...f, ...p }));

  const save = (e: FormEvent) => {
    e.preventDefault();
    const phone = normalizePhone(form.phone);
    if (!phone) return toast(te("PHONE"), "error");
    if (act(() => updateProfile({ name: form.name.trim(), city: form.city, phone, bio: form.bio.trim() || null }), t("saved"))) set({ phone });
  };

  const quick = [
    { href: "/cabinet", label: tn("cabinet"), icon: "grid" },
    { href: "/wishlist", label: tn("wishlist"), icon: "heart" },
    { href: "/messages", label: tn("messages"), icon: "message" },
    ...(user.role === "ADMIN" ? [{ href: "/admin", label: tn("admin"), icon: "shield" }] : []),
  ];
  const label = "mb-1.5 block text-[14px] font-medium";

  return (
    <div className="mx-auto grid max-w-[1040px] gap-12 px-4 py-10 sm:px-6 md:grid-cols-[300px_minmax(0,1fr)]">
      <aside>
        <div className="flex flex-col items-center rounded-[20px] p-8 text-center shadow-[0_6px_20px_rgba(0,0,0,0.12)]">
          <Avatar name={user.name} size={104} />
          <p className="mt-4 text-[24px] font-semibold leading-tight" translate="no">
            {user.name}
          </p>
          <p className="mt-2 text-[14px] text-foggy">{t("member", { date: fmtDate(user.joinedAt, locale, { month: "long", year: true }) })}</p>
        </div>
        <ul className="mt-6">
          {quick.map((q) => (
            <li key={q.href}>
              <Link href={q.href} className="flex min-h-12 items-center gap-3 border-b border-hair text-[15px] hover:underline">
                <Icon name={q.icon} size={20} />
                {q.label}
                <Icon name="chevronRight" size={16} className="ml-auto text-foggy" />
              </Link>
            </li>
          ))}
        </ul>
      </aside>
      <form onSubmit={save} className="max-w-xl space-y-5">
        <h1 className="text-[28px] font-semibold tracking-[-0.02em]">{t("title")}</h1>
        <div>
          <label htmlFor="p-name" className={label}>
            {t("name")}
          </label>
          <input id="p-name" required minLength={2} maxLength={80} className="market-input" value={form.name} onChange={(e) => set({ name: e.target.value })} />
        </div>
        <div>
          <label htmlFor="p-email" className={label}>
            {t("email")}
          </label>
          <input id="p-email" className="market-input bg-faint text-foggy" value={user.email} readOnly />
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="p-phone" className={label}>
              {t("phone")}
            </label>
            <input id="p-phone" type="tel" required className="market-input num" value={form.phone} onChange={(e) => set({ phone: e.target.value })} />
          </div>
          <div>
            <label htmlFor="p-city" className={label}>
              {t("city")}
            </label>
            <select id="p-city" className="market-input" value={form.city} onChange={(e) => set({ city: e.target.value })}>
              {CITIES.map((c) => (
                <option key={c} value={c}>
                  {cityName(c, locale)}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label htmlFor="p-bio" className={label}>
            {t("bio")}
          </label>
          <textarea id="p-bio" maxLength={300} className="market-input" value={form.bio} onChange={(e) => set({ bio: e.target.value })} />
        </div>
        <button type="submit" className="min-h-12 rounded-lg bg-hof px-8 font-medium text-white">
          {tc("save")}
        </button>
      </form>
    </div>
  );
}
