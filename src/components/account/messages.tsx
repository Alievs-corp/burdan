"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { tr } from "@/lib/content";
import { userOf } from "@/lib/catalog";
import { fmtDate, money, shortDay } from "@/lib/format";
import { markRead, sendMessage, useDb } from "@/lib/store";
import { useRequireAuth } from "@/lib/use-require-auth";
import { Icon } from "../icons";
import { useRun } from "../providers";
import { Avatar, Loading, Photo, Spinner } from "../ui";

function ListingLink({ id, children }: { id: number | null; children: ReactNode }) {
  const look = "flex min-w-0 items-center gap-3";
  if (id === null) return <div className={look}>{children}</div>;
  return (
    <Link href={`/listing/${id}`} className={look}>
      {children}
    </Link>
  );
}

/** Buyer ↔ seller threads: list on the left, conversation on the right (one at a time on phones). */
export function Messages({ activeId }: { activeId?: number }) {
  const t = useTranslations("Messages");
  const tc = useTranslations("Common");
  const locale = useLocale();
  const db = useDb();
  const { allowed, user } = useRequireAuth();
  const { run, busy } = useRun();
  const [text, setText] = useState("");
  const thread = useRef<HTMLDivElement>(null);

  const convos = !user
    ? []
    : db.conversations
        .filter((c) => c.buyerId === user.id || c.sellerId === user.id)
        .flatMap((c) => {
          const listing = db.listings.find((l) => l.id === c.listingId);
          const other = userOf(db, c.buyerId === user.id ? c.sellerId : c.buyerId);
          const last = c.messages.at(-1);
          return listing && other && last ? [{ ...c, listing, other, last, unread: last.id > (c.readBy[user.id] ?? 0) }] : [];
        })
        .sort((a, b) => b.last.createdAt.localeCompare(a.last.createdAt));
  const active = convos.find((c) => c.id === activeId);
  const lastId = active?.last.id;

  const unread = !!active?.unread;

  useEffect(() => {
    // in the background: without a connection the thread simply stays unread until the next message or visit
    if (activeId && lastId && unread) markRead(activeId).catch(() => {});
  }, [activeId, lastId, unread]);
  useEffect(() => {
    // scroll only the thread, never the page
    if (lastId) thread.current?.scrollTo({ top: thread.current.scrollHeight });
  }, [activeId, lastId]);

  if (!allowed || !user) return <Loading />;

  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim() || !activeId) return;
    // what was typed while the message was on its way stays
    if (await run(() => sendMessage(activeId, text.trim()))) setText((cur) => (cur === text ? "" : cur));
  };

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-4 sm:px-6 md:py-8 lg:px-10">
      <h1 className={`text-[28px] font-semibold tracking-[-0.02em] ${active ? "hidden md:block" : ""}`}>{t("title")}</h1>
      <div className={`grid grid-cols-[minmax(0,1fr)] overflow-hidden rounded-card border border-hair md:mt-6 md:h-[68vh] md:grid-cols-[320px_minmax(0,1fr)] ${active ? "h-[calc(100dvh-11rem)]" : "mt-6"}`}>
        <nav aria-label={t("title")} className={`overflow-y-auto border-hair md:border-r ${active ? "hidden md:block" : ""}`}>
          {convos.length === 0 ? (
            <p className="p-6 text-foggy">{t("empty")}</p>
          ) : (
            <ul>
              {convos.map((c) => (
                <li key={c.id}>
                  <Link href={`/messages/${c.id}`} aria-current={c.id === activeId ? "page" : undefined} className={`flex gap-3 border-b border-hair p-4 transition-colors ${c.id === activeId ? "bg-faint" : "hover:bg-faint/60"}`}>
                    <Avatar name={c.other.name} size={44} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className={`truncate ${c.unread ? "font-semibold" : "font-medium"}`} translate="no">
                          {c.other.name}
                        </span>
                        <span className="num shrink-0 text-[12px] text-foggy">{fmtDate(c.last.createdAt, locale, shortDay)}</span>
                      </span>
                      <span className="block truncate text-[13px] text-foggy">{tr(c.listing.title, locale)}</span>
                      <span className={`block truncate text-[14px] ${c.unread ? "font-medium text-hof" : "text-foggy"}`}>{tr(c.last.body, locale)}</span>
                    </span>
                    {c.unread && <span role="img" aria-label={t("unread")} className="mt-2 size-2.5 shrink-0 rounded-full bg-coral-deep" />}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </nav>

        <section aria-label={active ? active.other.name : t("select")} className={`min-h-0 min-w-0 flex-col ${active ? "flex" : "hidden md:flex"}`}>
          {!active ? (
            <div className="flex flex-1 items-center justify-center p-8 text-foggy">
              <Icon name="message" size={28} className="mr-3" /> {t("select")}
            </div>
          ) : (
            <>
              <header className="flex items-center gap-3 border-b border-hair p-3 sm:p-4">
                <Link href="/messages" className="-ml-1 flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-faint md:hidden" aria-label={tc("back")}>
                  <Icon name="chevronLeft" />
                </Link>
                {/* a deleted ad has no page any more */}
                <ListingLink id={active.listing.deleted ? null : active.listing.id}>
                  <span className="relative size-11 shrink-0 overflow-hidden rounded-lg bg-deco">
                    <Photo src={active.listing.photos[0]?.url} alt="" fill sizes="44px" className="object-cover" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-medium" translate="no">
                      {active.other.name}
                    </span>
                    <span className="num block truncate text-[13px] text-foggy">
                      {money(active.listing.price, locale)} · {tr(active.listing.title, locale)}
                      {active.listing.deleted && ` · ${t("listingDeleted")}`}
                    </span>
                  </span>
                </ListingLink>
              </header>
              <div ref={thread} className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
                {active.messages.map((m) => {
                  const mine = m.senderId === user.id;
                  return (
                    <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                      <div className={`max-w-[80%] rounded-[18px] px-4 py-2.5 ${mine ? "rounded-br-md bg-hof text-white" : "rounded-bl-md bg-faint text-hof"}`}>
                        <span className="sr-only">{mine ? t("you") : active.other.name}: </span>
                        <p className="whitespace-pre-line break-words text-[15px] leading-snug">{tr(m.body, locale)}</p>
                        <p className={`num mt-1 text-right text-[12px] ${mine ? "text-white/70" : "text-foggy"}`}>{fmtDate(m.createdAt, locale, { ...shortDay, time: true })}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
              <form onSubmit={send} className="flex items-end gap-2 border-t border-hair p-3">
                <textarea
                  aria-label={t("label")}
                  rows={1}
                  value={text}
                  maxLength={1000}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      e.currentTarget.form?.requestSubmit();
                    }
                  }}
                  placeholder={t("placeholder")}
                  className="market-input !min-h-12 min-w-0 flex-1 resize-none !rounded-[24px] !py-3"
                />
                <button type="submit" disabled={!text.trim() || busy()} aria-label={tc("send")} className="flex size-12 shrink-0 items-center justify-center rounded-full bg-hof text-white disabled:opacity-40">
                  {busy() ? <Spinner /> : <Icon name="arrowUp" size={20} strokeWidth={2} />}
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
