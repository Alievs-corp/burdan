"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/shadcn/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/shadcn/dialog";
import { DropdownMenuItem } from "@/components/shadcn/dropdown-menu";
import { Input } from "@/components/shadcn/input";
import { fold } from "@/lib/catalog";
import { fmtDate } from "@/lib/format";
import { patchUser, resetPassword, useDb } from "@/lib/store";
import type { User } from "@/lib/types";
import { useAct, useAuth, useRun } from "../providers";
import { Avatar } from "../ui";
import { Ask, DataTable, PageHeader, RowMenu, SearchInput, Tone } from "./shared";

const ACTION = { block: "block", admin: "makeAdmin", reset: "resetPassword" } as const;

/** The one-time password is shown here and nowhere else. */
function NewPassword({ user, password, onClose }: { user: User; password: string; onClose: () => void }) {
  const t = useTranslations("Dash");
  const tc = useTranslations("Common");
  const act = useAct();
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      {/* a click outside must not lose the password */}
      <DialogContent showCloseButton={false} className="sm:max-w-md" onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>{t("newPassword")}</DialogTitle>
          <DialogDescription>{t("newPasswordText", { name: user.name })}</DialogDescription>
        </DialogHeader>
        <Input readOnly aria-label={t("newPassword")} className="font-mono" value={password} onFocus={(e) => e.target.select()} />
        <DialogFooter>
          <Button variant="outline" onClick={() => void act(() => navigator.clipboard.writeText(password), t("copied"))}>
            {t("copy")}
          </Button>
          <Button onClick={onClose}>{tc("close")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function AdminUsers() {
  const t = useTranslations("Dash");
  const locale = useLocale();
  const db = useDb();
  const { user: me } = useAuth();
  const { run, busy } = useRun();
  const [q, setQ] = useState("");
  const [ask, setAsk] = useState<{ user: User; kind: "block" | "admin" | "reset" } | null>(null);
  const [fresh, setFresh] = useState<{ user: User; password: string } | null>(null);
  const rows = db.users.filter((u) => fold(`${u.name} ${u.email} ${u.phone ?? ""}`).includes(fold(q.trim()))).sort((a, b) => b.joinedAt.localeCompare(a.joinedAt));
  const set = (u: User, p: Parameters<typeof patchUser>[1]) => run(() => patchUser(u.id, p), t("saved"), String(u.id));
  return (
    <>
      <PageHeader title={t("users")}>
        <SearchInput value={q} onChange={setQ} />
      </PageHeader>
      <DataTable
        rows={rows}
        columns={[
          {
            head: t("name"),
            cell: (u) => (
              <div className="flex items-center gap-3" translate="no">
                <Avatar name={u.name} size={36} />
                <div>
                  <p className="font-medium">{u.name}</p>
                  <p className="text-xs text-muted-foreground">{u.email}</p>
                </div>
              </div>
            ),
          },
          { head: t("fPhone"), cell: (u) => u.phone ?? "—", className: "num" },
          { head: t("role"), cell: (u) => <Tone tone={u.role === "ADMIN" ? "strong" : "neutral"}>{t(`role_${u.role}`)}</Tone> },
          { head: t("allListings"), cell: (u) => db.listings.filter((l) => l.sellerId === u.id && !l.deleted).length, className: "num" },
          { head: t("joined"), cell: (u) => fmtDate(u.joinedAt, locale, { day: true, month: "short", year: true }), className: "num text-muted-foreground" },
          { head: t("status"), cell: (u) => <Tone tone={u.enabled ? "good" : "bad"}>{t(u.enabled ? "enabled" : "disabled")}</Tone> },
        ]}
        // the server refuses it too: an admin cannot lock themself out
        actions={(u) =>
          u.id !== me?.id && (
            <RowMenu name={u.name} busy={busy(String(u.id))}>
              <DropdownMenuItem onSelect={() => (u.role === "ADMIN" ? void set(u, { role: "USER" }) : setAsk({ user: u, kind: "admin" }))}>{t(u.role === "ADMIN" ? "makeUser" : "makeAdmin")}</DropdownMenuItem>
              {u.role !== "ADMIN" && <DropdownMenuItem onSelect={() => setAsk({ user: u, kind: "reset" })}>{t("resetPassword")}</DropdownMenuItem>}
              <DropdownMenuItem variant={u.enabled ? "destructive" : "default"} onSelect={() => (u.enabled ? setAsk({ user: u, kind: "block" }) : void set(u, { enabled: true }))}>
                {t(u.enabled ? "block" : "unblock")}
              </DropdownMenuItem>
            </RowMenu>
          )
        }
      />
      {fresh && <NewPassword {...fresh} onClose={() => setFresh(null)} />}
      {ask && (
        <Ask
          title={t(`${ask.kind}Ask`)}
          text={t(`${ask.kind}Text`, { name: ask.user.name })}
          action={t(ACTION[ask.kind])}
          danger={ask.kind === "block"}
          onClose={() => setAsk(null)}
          onYes={() => {
            if (ask.kind === "reset") return run(async () => setFresh({ user: ask.user, password: await resetPassword(ask.user.id) }), undefined, String(ask.user.id));
            return set(ask.user, ask.kind === "block" ? { enabled: false } : { role: "ADMIN" });
          }}
        />
      )}
    </>
  );
}
