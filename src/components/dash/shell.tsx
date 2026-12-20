"use client";

import { useTranslations } from "next-intl";
import { useEffect, useId, useState, type ReactNode } from "react";
import { Link, usePathname } from "@/i18n/navigation";
import { useRequireAuth } from "@/lib/use-require-auth";
import { Rail } from "../home/rail";
import { Icon } from "../icons";
import { LangRow } from "../site/lang";
import { UserMenu } from "../site/user-menu";
import { Spinner, Wordmark } from "../ui";

type Item = { href: string; label: string; icon: string; exact?: boolean };

function NavList({ items, onNavigate }: { items: Item[]; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <ul className="space-y-1">
      {items.map((it) => {
        const active = it.exact ? pathname === it.href : pathname === it.href || pathname.startsWith(it.href + "/");
        return (
          <li key={it.href}>
            <Link
              href={it.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-11 items-center gap-3 rounded-[40px] px-4 text-[15px] transition-colors ${
                active ? "bg-panel-soft text-panel-ink" : "text-panel-mute hover:bg-panel-soft/60 hover:text-panel-ink"
              }`}
            >
              <Icon name={it.icon} size={18} strokeWidth={1.5} />
              {it.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Light shell for the seller dashboard and the admin panel. Sidebar ≥1024px, drawer below. */
export function DashShell({ kind, children }: { kind: "seller" | "admin"; children: ReactNode }) {
  const t = useTranslations("Dash");
  const { allowed, user, ready } = useRequireAuth(kind === "admin" ? "ADMIN" : undefined);
  const [drawer, setDrawer] = useState(false);
  const drawerId = useId();

  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawer(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [drawer]);

  const items: Item[] =
    kind === "seller"
      ? [
          { href: "/cabinet", label: t("overview"), icon: "chart", exact: true },
          { href: "/cabinet/listings", label: t("listings"), icon: "grid" },
          { href: "/messages", label: t("messages"), icon: "message" },
        ]
      : [
          { href: "/admin", label: t("overview"), icon: "chart", exact: true },
          { href: "/admin/users", label: t("users"), icon: "users" },
          { href: "/admin/listings", label: t("allListings"), icon: "grid" },
          { href: "/admin/categories", label: t("categories"), icon: "tag" },
          { href: "/admin/news", label: t("newsNav"), icon: "news" },
          { href: "/admin/videos", label: t("videosNav"), icon: "video" },
          { href: "/admin/ads", label: t("promos"), icon: "megaphone" },
          { href: "/admin/reports", label: t("reports"), icon: "flag" },
        ];

  const brand = (
    <Link href="/" className="flex min-h-11 items-center gap-3 text-panel-ink">
      <Wordmark zone="dashboard" size={22} />
      <span className="rounded-[40px] border border-panel-line px-2.5 py-0.5 text-[12px] tracking-[0.01em] text-panel-mute">{kind === "seller" ? t("seller") : t("admin")}</span>
    </Link>
  );
  const footer = (
    <div className="space-y-1 border-t border-panel-line pt-4">
      {kind === "seller" && user?.role === "ADMIN" && (
        <Link href="/admin" className="flex min-h-11 items-center gap-3 rounded-[40px] px-4 text-[15px] text-panel-mute hover:text-panel-ink">
          <Icon name="shield" size={18} /> {t("admin")}
        </Link>
      )}
      {kind === "admin" && (
        <Link href="/cabinet" className="flex min-h-11 items-center gap-3 rounded-[40px] px-4 text-[15px] text-panel-mute hover:text-panel-ink">
          <Icon name="chart" size={18} /> {t("seller")}
        </Link>
      )}
      <Link href="/" className="flex min-h-11 items-center gap-3 rounded-[40px] px-4 text-[15px] text-panel-mute hover:text-panel-ink">
        <Icon name="arrowRight" size={18} className="rotate-180" /> {t("backToSite")}
      </Link>
      <LangRow className="pl-4" />
    </div>
  );

  return (
    <div data-zone="dashboard" className="min-h-dvh bg-panel text-panel-ink lg:flex">
      <Rail />
      <div className="min-w-0 flex-1 lg:grid lg:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="sticky top-0 hidden h-dvh flex-col gap-8 border-r border-panel-line/60 bg-white px-4 py-6 lg:flex" aria-label={kind === "seller" ? t("seller") : t("admin")}>
          <div className="px-2">{brand}</div>
          <nav className="flex-1">
            <NavList items={items} />
            {kind === "seller" && (
              <Link href="/cabinet/listings/new" className="mt-6 flex min-h-11 items-center justify-center gap-2 rounded-[32px] bg-violet px-5 text-[15px] text-white">
                <Icon name="plus" size={18} /> {t("newListing")}
              </Link>
            )}
          </nav>
          {footer}
        </aside>

        <div className="min-w-0">
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-panel-line/60 bg-white/90 px-4 backdrop-blur-[20px] sm:px-6 lg:hidden">
            <button
              type="button"
              onClick={() => setDrawer(true)}
              aria-expanded={drawer}
              aria-controls={drawerId}
              aria-label={t("openMenu")}
              className="flex size-11 shrink-0 items-center justify-center rounded-full border border-panel-line"
            >
              <Icon name="menu" size={20} />
            </button>
            {brand}
            <UserMenu avatarOnlyOnPhones />
          </header>

          <main id="main" className="mx-auto max-w-[1200px] animate-dash-in px-4 py-8 2xl:max-w-[1440px] sm:px-6 lg:px-10 lg:py-12">
            {!ready || !user ? (
              <div className="flex justify-center py-24 text-panel-mute">
                <Spinner />
              </div>
            ) : !allowed ? (
              <p role="alert" className="rounded-[12px] border border-panel-line bg-panel-card p-8 text-center text-panel-mute">
                {t("forbidden")}
              </p>
            ) : (
              children
            )}
          </main>
        </div>
      </div>

      {drawer && (
        <div id={drawerId} className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label={kind === "seller" ? t("seller") : t("admin")}>
          <button type="button" tabIndex={-1} aria-hidden="true" className="absolute inset-0 bg-black/40" onClick={() => setDrawer(false)} />
          <div className="absolute inset-y-0 left-0 flex w-[min(300px,86vw)] animate-zone-in flex-col gap-8 overflow-y-auto border-r border-panel-line bg-white px-4 py-5">
            <div className="flex items-center justify-between px-2">
              {brand}
              <button type="button" onClick={() => setDrawer(false)} aria-label={t("closeMenu")} className="flex size-11 items-center justify-center rounded-full hover:bg-panel-soft">
                <Icon name="x" />
              </button>
            </div>
            <nav className="flex-1">
              <NavList items={items} onNavigate={() => setDrawer(false)} />
              {kind === "seller" && (
                <Link href="/cabinet/listings/new" className="mt-6 flex min-h-11 items-center justify-center gap-2 rounded-[32px] bg-violet px-5 text-[15px] text-white">
                  <Icon name="plus" size={18} /> {t("newListing")}
                </Link>
              )}
            </nav>
            {footer}
          </div>
        </div>
      )}
    </div>
  );
}
