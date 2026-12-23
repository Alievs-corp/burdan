"use client";

import { useTranslations } from "next-intl";
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { AppError, useDb, useReady } from "@/lib/store";

type Toast = { id: number; text: string; tone: "ok" | "error" };
const ToastCtx = createContext<{ toast: (text: string, tone?: Toast["tone"]) => void }>({ toast: () => {} });
export const useToast = () => useContext(ToastCtx);

export function Providers({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const seq = useRef(0);
  const toast = useCallback((text: string, tone: Toast["tone"] = "ok") => {
    const id = ++seq.current;
    setItems((xs) => [...xs.slice(-2), { id, text, tone }]);
    setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== id)), 4200);
  }, []);
  const value = useMemo(() => ({ toast }), [toast]);
  return (
    <ToastCtx.Provider value={value}>
      {children}
      <div aria-live="polite" role="status" className="pointer-events-none fixed inset-x-0 bottom-24 z-[100] flex flex-col items-center gap-2 px-4 lg:bottom-6">
        {items.map((t) => (
          <div key={t.id} className={`pointer-events-auto max-w-md animate-zone-in rounded-2xl px-5 py-3 text-[15px] text-white shadow-[var(--shadow-overlay)] ${t.tone === "error" ? "bg-[#3b1219]" : "bg-[#222]"}`}>
            {t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

/** Text for any error thrown by the store. */
export function useErrorText() {
  const t = useTranslations("Errors");
  return useCallback((e: unknown) => t(e instanceof AppError ? e.code : "UNKNOWN"), [t]);
}

/** Runs a store action; shows the success text or a friendly error. Returns whether it worked. */
export function useAct() {
  const { toast } = useToast();
  const text = useErrorText();
  return useCallback(
    async (fn: () => unknown, ok?: string): Promise<boolean> => {
      try {
        await fn();
        if (ok) toast(ok);
        return true;
      } catch (e) {
        toast(text(e), "error");
        return false;
      }
    },
    [toast, text],
  );
}

/** useAct for buttons: a second click is ignored while the first request runs. `key` tells several buttons of a screen apart. */
export function useRun() {
  const act = useAct();
  const live = useRef(new Set<string>());
  const [keys, setKeys] = useState<string[]>([]);
  const run = useCallback(
    async (fn: () => unknown, ok?: string, key = ""): Promise<boolean> => {
      if (live.current.has(key)) return false;
      live.current.add(key);
      setKeys([...live.current]);
      const done = await act(fn, ok);
      live.current.delete(key);
      setKeys([...live.current]);
      return done;
    },
    [act],
  );
  return { run, busy: (key = "") => keys.includes(key) };
}

export function useAuth() {
  const db = useDb();
  const ready = useReady();
  const user = ready ? (db.users.find((u) => u.id === db.session && u.enabled) ?? null) : null;
  return { user, ready };
}

export function useFavs(): Set<number> {
  const db = useDb();
  return useMemo(() => new Set(db.favs), [db.favs]);
}

/** Conversations of the signed-in user that have a message they have not seen. Only those the message page can show. */
export function useUnread(): number {
  const db = useDb();
  const { user } = useAuth();
  if (!user) return 0;
  return db.conversations.filter((c) => {
    if (c.buyerId !== user.id && c.sellerId !== user.id) return false;
    const other = c.buyerId === user.id ? c.sellerId : c.buyerId;
    return (c.messages.at(-1)?.id ?? 0) > (c.readBy[user.id] ?? 0) && db.listings.some((l) => l.id === c.listingId) && db.users.some((u) => u.id === other);
  }).length;
}
