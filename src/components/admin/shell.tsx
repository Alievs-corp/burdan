"use client";

import { ArrowLeftIcon, FlagIcon, FolderIcon, LayoutDashboardIcon, MegaphoneIcon, NewspaperIcon, PackageIcon, StarIcon, StoreIcon, UsersIcon, VideoIcon, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/shadcn/sidebar";
import { Separator } from "@/components/shadcn/separator";
import { TooltipProvider } from "@/components/shadcn/tooltip";
import { Link, usePathname } from "@/i18n/navigation";
import { useDb } from "@/lib/store";
import { useRequireAuth } from "@/lib/use-require-auth";
import { LangMenu } from "../site/lang";
import { UserMenu } from "../site/user-menu";
import { Spinner, Wordmark } from "../ui";

type Item = { href: string; label: string; icon: LucideIcon; badge?: number };

function NavItem({ href, label, icon: Glyph, badge }: Item) {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();
  const active = pathname === href || (href !== "/admin" && href !== "/" && pathname.startsWith(`${href}/`));
  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild isActive={active} tooltip={label} className="max-md:h-11">
        <Link href={href} aria-current={active ? "page" : undefined} onClick={() => setOpenMobile(false)}>
          <Glyph />
          <span>{label}</span>
        </Link>
      </SidebarMenuButton>
      {!!badge && <SidebarMenuBadge className="num">{badge}</SidebarMenuBadge>}
    </SidebarMenuItem>
  );
}

function Group({ label, items }: { label?: string; items: Item[] }) {
  return (
    <SidebarGroup>
      {label && <SidebarGroupLabel>{label}</SidebarGroupLabel>}
      <SidebarGroupContent>
        <SidebarMenu>
          {items.map((x) => (
            <NavItem key={x.href} {...x} />
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}

/** Frame of the admin panel, after the shadcn/ui dashboard: side bar that folds to icons, sheet on phones. */
export function AdminShell({ children }: { children: ReactNode }) {
  const t = useTranslations("Dash");
  const { allowed, user, ready } = useRequireAuth("ADMIN");
  const pathname = usePathname();
  const db = useDb();
  const open = db.reports.filter((r) => r.status === "OPEN").length;
  const pending = db.listings.filter((l) => l.status === "PENDING").length;

  const main: Item[] = [
    { href: "/admin", label: t("overview"), icon: LayoutDashboardIcon },
    { href: "/admin/listings", label: t("allListings"), icon: PackageIcon, badge: pending },
    { href: "/admin/users", label: t("users"), icon: UsersIcon },
    { href: "/admin/categories", label: t("categories"), icon: FolderIcon },
  ];
  const content: Item[] = [
    { href: "/admin/news", label: t("newsNav"), icon: NewspaperIcon },
    { href: "/admin/videos", label: t("videosNav"), icon: VideoIcon },
    { href: "/admin/ads", label: t("promos"), icon: MegaphoneIcon },
  ];
  const moderation: Item[] = [
    { href: "/admin/reports", label: t("reports"), icon: FlagIcon, badge: open },
    { href: "/admin/reviews", label: t("reviews"), icon: StarIcon },
  ];
  const here = [...main, ...content, ...moderation].find((x) => x.href === pathname);

  return (
    <TooltipProvider>
      <SidebarProvider data-zone="admin" className="text-foreground">
        <Sidebar variant="inset" collapsible="icon">
          <SidebarHeader>
            <Link href="/admin" className="flex h-10 items-center gap-2 overflow-hidden px-2 group-data-[collapsible=icon]:hidden">
              <Wordmark height={26} />
              <span className="rounded-md border px-1.5 py-0.5 text-xs text-muted-foreground">{t("admin")}</span>
            </Link>
          </SidebarHeader>
          <SidebarContent>
            <Group items={main} />
            <Group label={t("content")} items={content} />
            <Group label={t("moderation")} items={moderation} />
          </SidebarContent>
          <SidebarFooter>
            <SidebarMenu>
              <NavItem href="/cabinet" label={t("seller")} icon={StoreIcon} />
              <NavItem href="/" label={t("backToSite")} icon={ArrowLeftIcon} />
            </SidebarMenu>
          </SidebarFooter>
        </Sidebar>
        <SidebarInset id="main" className="min-w-0">
          <header className="flex h-16 shrink-0 items-center gap-2 border-b px-4 lg:px-6">
            <SidebarTrigger aria-label={t("toggleMenu")} className="-ml-1 max-md:size-11" />
            <Separator orientation="vertical" className="mr-2 !h-4" />
            <span className="truncate font-medium">{here?.label ?? t("admin")}</span>
            <div className="ml-auto flex items-center gap-1">
              <LangMenu />
              <UserMenu avatarOnlyOnPhones />
            </div>
          </header>
          <div className="flex flex-1 flex-col gap-6 p-4 lg:p-6">
            {!ready || !user ? (
              <div className="flex justify-center py-24 text-muted-foreground">
                <Spinner />
              </div>
            ) : !allowed ? (
              <p role="alert" className="rounded-xl border p-8 text-center text-muted-foreground">
                {t("forbidden")}
              </p>
            ) : (
              children
            )}
          </div>
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  );
}
