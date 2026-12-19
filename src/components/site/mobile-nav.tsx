"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { Icon } from "../icons";
import { useUnread } from "../providers";

/** Thumb-reach navigation for phones and tablets; "new ad" is the raised middle button. */
export function MobileNav() {
  const t = useTranslations("Nav");
  const pathname = usePathname();
  const unread = useUnread();
  // the ad page has its own call / message bar in this place
  if (pathname.startsWith("/listing/")) return null;
  const items = [
    { href: "/", icon: "home", label: t("home") },
    { href: "/search", icon: "search", label: t("search") },
    { href: "/cabinet/listings/new", icon: "plus", label: t("sellShort"), main: true },
    { href: "/wishlist", icon: "heart", label: t("wishlistShort") },
    { href: "/messages", icon: "message", label: t("messages"), badge: unread },
  ];
  return (
    <nav aria-label={t("menu")} className="sticky bottom-0 z-40 border-t border-hair bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
      <ul className="mx-auto grid max-w-lg grid-cols-5">
        {items.map((it) => {
          const active = it.href === "/" ? pathname === "/" : pathname.startsWith(it.href) || (it.href === "/search" && pathname.startsWith("/c/"));
          return (
            <li key={it.href}>
              <Link href={it.href} aria-current={active ? "page" : undefined} className={`flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium ${active ? "text-ink" : "text-stone"}`}>
                {it.main ? (
                  <span className="flex size-8 items-center justify-center rounded-full bg-violet text-white shadow-[var(--shadow-violet)]">
                    <Icon name="plus" size={18} strokeWidth={2.2} />
                  </span>
                ) : (
                  <span className="relative flex h-6 items-center">
                    <Icon name={it.icon} size={22} strokeWidth={active ? 2 : 1.6} />
                    {!!it.badge && <span className="num absolute -right-2 -top-1 flex size-4 items-center justify-center rounded-full bg-coral-deep text-[10px] text-white">{it.badge}</span>}
                  </span>
                )}
                <span className="max-w-full truncate px-0.5">{it.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
