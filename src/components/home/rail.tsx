"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { Icon } from "../icons";
import { useUnread } from "../providers";
import { Wordmark } from "../ui";
import { LangMenu } from "../site/lang";
import { UserMenu } from "../site/user-menu";

/** 64px white navigation rail (desktop) / slim top bar (mobile) for the discovery zone. */
export function DiscoveryRail() {
  const t = useTranslations("Nav");
  const th = useTranslations("Home");
  const pathname = usePathname();
  const unread = useUnread();
  const items = [
    { href: "/search", icon: "search", label: th("searchSubmit") },
    { href: "/wishlist", icon: "heart", label: t("wishlist") },
    { href: "/messages", icon: "message", label: t("messages") },
    { href: "/cabinet", icon: "grid", label: t("cabinet") },
  ];

  return (
    <>
      <aside className="relative z-30 hidden w-16 shrink-0 border-r border-hair bg-white lg:block" aria-label={t("menu")}>
        {/* 3rem = the banner above the rail: without it the account button would start below the screen edge */}
        <div className="sticky top-0 flex h-[calc(100dvh-3rem)] min-h-[440px] flex-col items-center py-4">
        <Link href="/" aria-label="Satış" className="mb-6 flex size-12 items-center justify-center">
          <span aria-hidden="true" className="relative flex size-9 items-center justify-center rounded-[12px] bg-black text-[17px] font-semibold text-white" translate="no">
            s<span className="absolute bottom-1.5 right-1.5 size-1.5 rounded-full bg-violet" />
          </span>
        </Link>
        <nav className="flex flex-col items-center gap-1">
          {items.map((it) => {
            const active = pathname.startsWith(it.href);
            return (
              <Link
                key={it.href}
                href={it.href}
                aria-label={it.label}
                title={it.label}
                aria-current={active ? "page" : undefined}
                className={`relative flex size-12 items-center justify-center rounded-[20px] text-ink transition-colors ${active ? "bg-mist" : "hover:bg-mist/70"}`}
              >
                <Icon name={it.icon} size={24} strokeWidth={1.5} />
                {it.icon === "message" && unread > 0 && <span className="num absolute right-1 top-1 flex size-4 items-center justify-center rounded-full bg-coral-deep text-[10px] text-white">{unread}</span>}
              </Link>
            );
          })}
          <Link href="/cabinet/listings/new" aria-label={t("sell")} title={t("sell")} className="mt-3 flex size-12 items-center justify-center rounded-full bg-violet text-white shadow-[var(--shadow-violet)]">
            <Icon name="plus" size={22} strokeWidth={2} />
          </Link>
        </nav>
          <div className="mt-auto flex flex-col items-center gap-2 pt-4">
            <LangMenu rail />
            <UserMenu rail />
          </div>
        </div>
      </aside>

      <div className="flex h-16 items-center justify-between px-4 lg:hidden">
        <Link href="/" className="flex min-h-11 items-center" aria-label="Satış">
          <Wordmark size={22} />
        </Link>
        <div className="flex items-center gap-1">
          <LangMenu />
          <UserMenu />
        </div>
      </div>
    </>
  );
}
