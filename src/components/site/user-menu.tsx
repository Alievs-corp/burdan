"use client";

import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { logout } from "@/lib/store";
import { usePopover } from "@/lib/use-popover";
import { Icon } from "../icons";
import { useAct, useAuth, useUnread } from "../providers";
import { Avatar } from "../ui";
import { LangRow } from "./lang";

/** Pill button (hamburger + avatar) with a dropdown — shared by the market header and the dashboards. In the side rail: the avatar alone, menu beside it. */
export function UserMenu({ rail = false, avatarOnlyOnPhones = false }: { rail?: boolean; avatarOnlyOnPhones?: boolean }) {
  const t = useTranslations("Nav");
  const { user } = useAuth();
  const router = useRouter();
  const unread = useUnread();
  const act = useAct();
  const { box, id, open, setOpen } = usePopover();

  const item = `flex min-h-11 items-center gap-3 px-4 text-[15px] text-hof hover:bg-faint`;
  const links = user
    ? [
        { href: "/messages", label: t("messages"), icon: "message" },
        { href: "/wishlist", label: t("wishlist"), icon: "heart" },
        { href: "/news", label: t("news"), icon: "news" },
        { href: "/profile", label: t("profile"), icon: "user" },
        { href: "/cabinet", label: t("cabinet"), icon: "grid", divider: true },
        ...(user.role === "ADMIN" ? [{ href: "/admin", label: t("admin"), icon: "shield" }] : []),
      ]
    : [
        { href: "/login", label: t("login"), icon: "user" },
        { href: "/register", label: t("register"), icon: "plus" },
        { href: "/wishlist", label: t("wishlist"), icon: "heart" },
        { href: "/news", label: t("news"), icon: "news" },
        { href: "/cabinet/listings/new", label: t("sell"), icon: "tag", divider: true },
      ];

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        aria-haspopup="menu"
        aria-label={t("menu")}
        title={rail ? t(user ? "profile" : "login") : undefined}
        onClick={() => setOpen(!open)}
        className={`relative flex min-h-11 min-w-11 items-center justify-center gap-2.5 rounded-full border border-[#dddddd] bg-white py-1 text-hof transition-shadow hover:shadow-[0_2px_4px_rgba(0,0,0,0.18)] ${
          rail ? "size-11" : avatarOnlyOnPhones ? "pr-1.5 max-lg:pl-1.5 lg:pl-3.5" : "pl-3.5 pr-1.5"
        }`}
      >
        {!rail && <Icon name="menu" size={18} className={avatarOnlyOnPhones ? "max-lg:hidden" : ""} />}
        {user ? <Avatar name={user.name} size={32} /> : <span className={`flex size-8 items-center justify-center rounded-full bg-[#717171] text-white`}><Icon name="user" size={18} /></span>}
        {!rail && unread > 0 && <span className="num absolute -right-1 -top-1 flex size-5 items-center justify-center rounded-full bg-coral-deep text-[12px] font-medium text-white">{unread}</span>}
      </button>
      {open && (
        <div
          id={id}
          role="menu"
          className={`absolute z-50 w-64 overflow-hidden rounded-xl bg-white py-2 shadow-[0_6px_20px_rgba(0,0,0,0.2)] ${rail ? "bottom-0 left-[calc(100%+12px)]" : "right-0 top-[calc(100%+8px)]"}`}
        >
          {user && (
            <div className={`px-4 pb-2 pt-1 text-[13px] text-foggy`}>
              <div className={`truncate text-[15px] font-medium text-hof`} translate="no">{user.name}</div>
              <div className="truncate" translate="no">{user.email}</div>
            </div>
          )}
          {links.map((l) => (
            <div key={l.href}>
              {l.divider && <div className={`my-1.5 h-px bg-hair`} />}
              <Link role="menuitem" href={l.href} className={item} onClick={() => setOpen(false)}>
                <Icon name={l.icon} size={18} />
                {l.label}
                {l.icon === "message" && unread > 0 && <span className="num ml-auto flex size-5 items-center justify-center rounded-full bg-coral-deep text-[12px] text-white">{unread}</span>}
              </Link>
            </div>
          ))}
          {!rail && (
            <div className="sm:hidden">
              <div className="my-1.5 h-px bg-hair" />
              <LangRow className="pl-4 pr-2" onPick={() => setOpen(false)} />
            </div>
          )}
          {user && (
            <>
              <div className={`my-1.5 h-px bg-hair`} />
              <button
                role="menuitem"
                type="button"
                className={`${item} w-full`}
                onClick={async () => {
                  setOpen(false);
                  // afterwards: account pages send a signed-out visitor to the login form, this has the last word
                  if (await act(logout)) router.replace("/");
                }}
              >
                <Icon name="logout" size={18} />
                {t("logout")}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
