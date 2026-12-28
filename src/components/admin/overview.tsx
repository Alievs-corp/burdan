"use client";

import { EyeIcon, FlagIcon, PackageIcon, UsersIcon, type LucideIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/shadcn/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/shadcn/chart";
import { Tabs, TabsList, TabsTrigger } from "@/components/shadcn/tabs";
import { Link } from "@/i18n/navigation";
import { catName, cityName, fmtDate, nowLocal, num, shortDay } from "@/lib/format";
import { useDb } from "@/lib/store";
import type { Listing, ListingStatus } from "@/lib/types";
import { PageHeader } from "./shared";

function Stat({ label, value, hint, icon: Glyph, href }: { label: string; value: string; hint?: string; icon: LucideIcon; href: string }) {
  return (
    <Card className="relative gap-4 bg-linear-to-t from-primary/5 to-card shadow-xs">
      <CardHeader>
        <CardDescription>
          <Link href={href} className="after:absolute after:inset-0">
            {label}
          </Link>
        </CardDescription>
        <CardTitle className="num text-3xl font-semibold">{value}</CardTitle>
        <CardAction>
          <Glyph aria-hidden="true" className="size-5 text-muted-foreground" />
        </CardAction>
      </CardHeader>
      {hint && <CardFooter className="text-sm text-muted-foreground">{hint}</CardFooter>}
    </Card>
  );
}

/** One point per calendar day up to today, days without ads included. */
function perDay(listings: Listing[], days: number) {
  const count = new Map<string, number>();
  for (const l of listings) count.set(l.createdAt.slice(0, 10), (count.get(l.createdAt.slice(0, 10)) ?? 0) + 1);
  const today = Date.parse(`${nowLocal().slice(0, 10)}T00:00:00Z`);
  return Array.from({ length: days }, (_, i) => {
    const date = new Date(today - (days - 1 - i) * 86_400_000).toISOString().slice(0, 10);
    return { date, value: count.get(date) ?? 0 };
  });
}

function Growth() {
  const t = useTranslations("Dash");
  const locale = useLocale();
  const { listings: all } = useDb();
  const listings = useMemo(() => all.filter((l) => !l.deleted), [all]);
  const [days, setDays] = useState(30);
  const data = useMemo(() => perDay(listings, days), [listings, days]);
  return (
    <Card className="shadow-xs">
      <CardHeader>
        <CardTitle>{t("newListings")}</CardTitle>
        <CardDescription>
          {t("newListingsSub", { days })}: <span className="num font-medium text-foreground">{data.reduce((n, d) => n + d.value, 0)}</span>
        </CardDescription>
        <CardAction>
          <Tabs value={String(days)} onValueChange={(v) => setDays(Number(v))}>
            <TabsList>
              {[7, 30, 90].map((d) => (
                <TabsTrigger key={d} value={String(d)}>
                  {t("days", { days: d })}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </CardAction>
      </CardHeader>
      <CardContent className="px-2 sm:px-6">
        <ChartContainer config={{ value: { label: t("newListings"), color: "var(--chart-1)" } }} className="aspect-auto h-60 w-full">
          <AreaChart data={data} margin={{ left: 0, right: 12, top: 8 }} accessibilityLayer>
            <defs>
              <linearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--color-value)" stopOpacity={0.35} />
                <stop offset="95%" stopColor="var(--color-value)" stopOpacity={0.03} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="date" tickLine={false} axisLine={false} tickMargin={8} minTickGap={32} tickFormatter={(d: string) => fmtDate(d, locale, shortDay)} />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={32} />
            <ChartTooltip cursor={false} content={<ChartTooltipContent labelFormatter={(_, p) => fmtDate(String(p?.[0]?.payload?.date ?? ""), locale)} />} />
            <Area dataKey="value" type="monotone" fill="url(#fill)" stroke="var(--color-value)" strokeWidth={2} />
          </AreaChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}

function Shares({ title, data }: { title: string; data: { label: string; value: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <Card className="shadow-xs">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="space-y-3.5">
          {data.map((d) => (
            <li key={d.label} className="text-sm">
              <div className="mb-1.5 flex justify-between gap-4">
                <span className="truncate">{d.label}</span>
                <span className="num text-muted-foreground">{d.value}</span>
              </div>
              <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-primary" style={{ width: `${(d.value / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

export function AdminOverview() {
  const t = useTranslations("Dash");
  const locale = useLocale();
  const db = useDb();
  const listings = db.listings.filter((l) => !l.deleted);
  const count = (s: ListingStatus) => listings.filter((l) => l.status === s).length;
  const most = (xs: { label: string; value: number }[]) => xs.sort((a, b) => b.value - a.value);
  return (
    <>
      <PageHeader title={t("overview")} sub={t("adminSub")} />
      <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
        <Stat href="/admin/listings" icon={PackageIcon} label={t("activeListings")} value={num(count("ACTIVE"), locale)} hint={`${t("status_PENDING")}: ${count("PENDING")} · ${t("status_SOLD")}: ${count("SOLD")} · ${t("status_HIDDEN")}: ${count("HIDDEN")}`} />
        <Stat href="/admin/users" icon={UsersIcon} label={t("users")} value={num(db.users.length, locale)} hint={`${t("disabled")}: ${db.users.filter((u) => !u.enabled).length}`} />
        <Stat href="/admin/listings" icon={EyeIcon} label={t("totalViews")} value={num(listings.reduce((n, l) => n + l.views, 0), locale)} />
        <Stat href="/admin/reports" icon={FlagIcon} label={t("openReports")} value={num(db.reports.filter((r) => r.status === "OPEN").length, locale)} />
      </div>
      <Growth />
      <div className="grid gap-4 xl:grid-cols-2">
        <Shares title={t("byCategory")} data={most(db.categories.map((c) => ({ label: catName(c, locale), value: listings.filter((l) => l.categoryId === c.id).length })).filter((x) => x.value))} />
        <Shares title={t("byCity")} data={most([...new Set(listings.map((l) => l.city))].map((c) => ({ label: cityName(c, locale), value: listings.filter((l) => l.city === c).length })))} />
      </div>
    </>
  );
}
