"use client";

import { ChevronLeftIcon, ChevronRightIcon, MoreHorizontalIcon, SearchIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type ComponentProps, type FormEvent, type ReactNode } from "react";
import { Badge } from "@/components/shadcn/badge";
import { Button } from "@/components/shadcn/button";
import { Card } from "@/components/shadcn/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/shadcn/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/shadcn/dropdown-menu";
import { Input } from "@/components/shadcn/input";
import { Label } from "@/components/shadcn/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/shadcn/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/shadcn/tabs";
import { Photo, Spinner } from "../ui";

export function PageHeader({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {sub && <p className="mt-1 text-sm text-muted-foreground">{sub}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2 max-sm:w-full">{children}</div>}
    </div>
  );
}

export function SearchInput({ value, onChange }: { value: string; onChange: (q: string) => void }) {
  const t = useTranslations("Dash");
  return (
    <div className="relative w-full sm:w-72">
      <SearchIcon aria-hidden="true" className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
      <Input type="search" aria-label={t("search")} placeholder={t("search")} className="bg-background pl-8" value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

/** Filter above a table. "all" stands for no filter. */
export function Filter<T extends string>({ options, value, onChange }: { options: { value: T; label: string; count: number }[]; value: T; onChange: (v: T) => void }) {
  const t = useTranslations("Dash");
  return (
    <div className="scrollbar-none max-w-full overflow-x-auto">
      <Tabs value={value} onValueChange={(v) => onChange(v as T)}>
        <TabsList aria-label={t("status")}>
          {options.map((o) => (
            <TabsTrigger key={o.value} value={o.value}>
              {o.label}
              <span className="num text-muted-foreground">{o.count}</span>
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
    </div>
  );
}

const TONES = {
  good: "border-transparent bg-emerald-100 text-emerald-800",
  warn: "border-transparent bg-amber-100 text-amber-900",
  bad: "border-transparent bg-red-100 text-red-800",
  strong: "border-transparent bg-primary text-primary-foreground",
  neutral: "text-muted-foreground",
};
export const Tone = ({ tone = "neutral", children }: { tone?: keyof typeof TONES; children: ReactNode }) => (
  <Badge variant="outline" className={TONES[tone]}>
    {children}
  </Badge>
);

export type Column<T> = { head: string; cell: (row: T) => ReactNode; className?: string };
const PER_PAGE = 20;

/** Table in a card with pages. Wide tables scroll inside the card. */
export function DataTable<T extends { id: number }>({ rows, columns, actions, empty }: { rows: T[]; columns: Column<T>[]; actions?: (row: T) => ReactNode; empty?: string }) {
  const t = useTranslations("Dash");
  const tc = useTranslations("Common");
  const [wanted, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(rows.length / PER_PAGE));
  // a filter or a deletion can leave fewer pages than before
  const page = Math.min(wanted, pages - 1);
  return (
    <Card className="gap-0 overflow-hidden py-0 shadow-xs">
      <Table>
        <TableHeader className="bg-muted/60">
          <TableRow>
            {columns.map((c) => (
              <TableHead key={c.head} className="px-4">
                {c.head}
              </TableHead>
            ))}
            {actions && (
              <TableHead className="w-12">
                <span className="sr-only">{t("actions")}</span>
              </TableHead>
            )}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.slice(page * PER_PAGE, (page + 1) * PER_PAGE).map((row) => (
            <TableRow key={row.id}>
              {columns.map((c) => (
                <TableCell key={c.head} className={`px-4 py-3 ${c.className ?? ""}`}>
                  {c.cell(row)}
                </TableCell>
              ))}
              {actions && <TableCell className="pr-3 text-right">{actions(row)}</TableCell>}
            </TableRow>
          ))}
          {rows.length === 0 && (
            <TableRow>
              <TableCell colSpan={columns.length + 1} className="h-28 text-center text-muted-foreground">
                {empty ?? t("noResults")}
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
      {rows.length > 0 && (
        <div className="flex items-center justify-between gap-4 border-t px-4 py-3 text-sm text-muted-foreground">
          <span className="num">{t("results", { count: rows.length })}</span>
          {pages > 1 && (
            <div className="flex items-center gap-2">
              <span className="num max-sm:sr-only">{tc("page", { page: page + 1, total: pages })}</span>
              <Button variant="outline" size="icon" aria-label={tc("prev")} disabled={page === 0} onClick={() => setPage(page - 1)}>
                <ChevronLeftIcon />
              </Button>
              <Button variant="outline" size="icon" aria-label={tc("next")} disabled={page === pages - 1} onClick={() => setPage(page + 1)}>
                <ChevronRightIcon />
              </Button>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

/** "…" menu at the end of a table row; `name` says for screen readers whose menu it is. */
export function RowMenu({ name, busy, children }: { name: string; busy?: boolean; children: ReactNode }) {
  const t = useTranslations("Dash");
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" disabled={busy} aria-label={`${t("actions")}: ${name}`}>
          {busy ? <Spinner className="!size-4" /> : <MoreHorizontalIcon />}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-44">
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function Thumb({ src, wide }: { src?: string | null; wide?: boolean }) {
  return (
    <span className={`relative h-10 shrink-0 overflow-hidden rounded-md bg-muted ${wide ? "w-16" : "w-10"}`}>
      <Photo key={src} src={src} alt="" fill sizes="64px" className="object-cover" />
    </span>
  );
}

export function Field({ id, label, hint, className, children }: { id?: string; label: string; hint?: string; className?: string; children: ReactNode }) {
  return (
    <div className={`grid content-start gap-2 ${className ?? ""}`}>
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function SaveButton({ busy, children, ...rest }: ComponentProps<typeof Button> & { busy?: boolean }) {
  return (
    <Button disabled={busy} aria-busy={busy || undefined} {...rest}>
      {busy && <Spinner className="!size-4" />}
      {children}
    </Button>
  );
}

/** Dialog with a form. It cannot be closed while the request runs. */
export function FormDialog({ title, sub, busy, blocked, onSubmit, onClose, children }: { title: string; sub?: string; busy: boolean; blocked?: boolean; onSubmit: () => void; onClose: () => void; children: ReactNode }) {
  const tc = useTranslations("Common");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit();
  };
  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent showCloseButton={false} className="max-h-[92dvh] overflow-y-auto sm:max-w-xl" {...(sub ? {} : { "aria-describedby": undefined })}>
        <form onSubmit={submit} className="grid gap-6">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {sub && <DialogDescription>{sub}</DialogDescription>}
          </DialogHeader>
          <div className="grid gap-5">{children}</div>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={onClose}>
              {tc("cancel")}
            </Button>
            <SaveButton type="submit" busy={busy} disabled={busy || blocked}>
              {tc("save")}
            </SaveButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Asks before something that is hard to take back. Stays open until `onYes` has worked. */
export function Ask({ title, text, action, danger = true, onYes, onClose }: { title: string; text: string; action: string; danger?: boolean; onYes: () => Promise<boolean>; onClose: () => void }) {
  const tc = useTranslations("Common");
  const [busy, setBusy] = useState(false);
  const yes = async () => {
    setBusy(true);
    if (await onYes()) onClose();
    else setBusy(false);
  };
  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent showCloseButton={false} role="alertdialog" className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="break-words">{text}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" disabled={busy} onClick={onClose}>
            {tc("cancel")}
          </Button>
          <SaveButton variant={danger ? "destructive" : "default"} busy={busy} onClick={() => void yes()}>
            {action}
          </SaveButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
