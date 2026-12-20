"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { Icon } from "../icons";
import { useUnread } from "../providers";
import { Wordmark } from "../ui";
import { LangMenu } from "../site/lang";
import { UserMenu } from "../site/user-menu";

/** Name of an icon, shown beside it on hover and keyboard focus (the link itself carries the name for screen readers). */
function Tip({ children }: { children: string }) {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute left-[calc(100%+10px)] top-1/2 -translate-x-1 -translate-y-1/2 whitespace-nowrap rounded-lg bg-black px-3 py-1.5 text-[13px] font-medium text-white opacity-0 transition duration-150 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100">
      {children}
    </span>
  );
}

/** 64px white navigation rail on every page (desktop). `banner`: the page has the 3rem banner above the rail. */
export function Rail({ banner = false }: { banner?: boolean }) {
  const t = useTranslations("Nav");
  const pathname = usePathname();
  const unread = useUnread();
  const items = [
    { href: "/", icon: "home", label: t("home") },
    { href: "/videos", icon: "video", label: t("videos") },
    { href: "/shop", icon: "cart", label: t("shop") },
    { href: "/news", icon: "news", label: t("news") },
    { href: "/wishlist", icon: "heart", label: t("wishlist") },
    { href: "/messages", icon: "message", label: t("messages") },
  ];

  return (
    <aside className="relative z-[45] hidden w-16 shrink-0 border-r border-hair bg-white lg:block" aria-label={t("menu")}>
      {/* minus the banner: otherwise the account button would start below the screen edge */}
      <div className={`sticky top-0 flex flex-col items-center py-4 short:py-2 ${banner ? "h-[calc(100dvh-3rem)]" : "h-dvh"}`}>
        <Link href="/" aria-label={`Satış — ${t("home")}`} className="mb-5 flex size-12 shrink-0 items-center short:mb-1 short:size-10 justify-center">
          <span aria-hidden="true" className="relative flex size-9 items-center justify-center rounded-[12px] bg-black text-[17px] font-semibold text-white" translate="no">
            s<span className="absolute bottom-1.5 right-1.5 size-1.5 rounded-full bg-violet" />
          </span>
        </Link>
        <nav className="flex flex-col items-center gap-1">
          {items.map((it) => {
            const active = it.href === "/" ? pathname === "/" : pathname.startsWith(it.href) || (it.href === "/shop" && /^\/(c|search|listing)(\/|$)/.test(pathname));
            return (
              <Link
                key={it.href}
                href={it.href}
                aria-label={it.label}
                aria-current={active ? "page" : undefined}
                className={`group relative flex size-12 items-center justify-center rounded-[20px] transition-colors short:size-10 ${active ? "bg-mist text-ink" : "text-stone hover:bg-mist/70 hover:text-ink"}`}
              >
                <Icon name={it.icon} size={24} strokeWidth={active ? 2 : 1.6} />
                {it.icon === "message" && unread > 0 && <span className="num absolute right-1 top-1 flex size-4 items-center justify-center rounded-full bg-coral-deep text-[10px] text-white">{unread}</span>}
                <Tip>{it.label}</Tip>
              </Link>
            );
          })}
          <Link href="/cabinet/listings/new" aria-label={t("sell")} className="group relative mt-3 flex size-12 short:mt-1 short:size-10 items-center justify-center rounded-full bg-violet text-white shadow-[var(--shadow-violet)]">
            <Icon name="plus" size={22} strokeWidth={2} />
            <Tip>{t("sell")}</Tip>
          </Link>
        </nav>
        <div className="mt-auto flex flex-col items-center gap-2 pt-4 short:gap-0 short:pt-1">
          <LangMenu rail />
          <UserMenu rail />
        </div>
      </div>
    </aside>
  );
}

/** Slim top bar of the tab pages on phones. */
export function PhoneBar() {
  return (
    <div className="flex h-16 items-center justify-between px-4 lg:hidden">
      <Link href="/" className="flex min-h-11 items-center" aria-label="Satış">
        <Wordmark size={22} />
      </Link>
      <div className="flex items-center gap-1">
        <LangMenu />
        <UserMenu />
      </div>
    </div>
  );
}
