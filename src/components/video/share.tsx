"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { useRouter } from "@/i18n/navigation";
import { publicListings } from "@/lib/catalog";
import { tr } from "@/lib/content";
import { shareVideo, useDb } from "@/lib/store";
import { dropVideoFile, keepVideoFile, MAX_VIDEO_MB, videoPoster } from "@/lib/video-file";
import { youtubeId } from "@/lib/videos";
import { Icon } from "../icons";
import { Modal } from "../modal";
import { useAct, useAuth, useToast } from "../providers";
import { Photo, Spinner } from "../ui";

const label = "mb-1.5 block text-[14px] font-medium";
const inOne = (az: string) => ({ az, ru: "", en: "" });

export function ShareVideo({ onClose }: { onClose: () => void }) {
  const t = useTranslations("Video");
  const tc = useTranslations("Common");
  const te = useTranslations("Errors");
  const locale = useLocale();
  const router = useRouter();
  const { user } = useAuth();
  const { toast } = useToast();
  const act = useAct();
  const ads = publicListings(useDb()).filter((l) => l.sellerId === user?.id);
  const [from, setFrom] = useState<"file" | "link">("file");
  const [picked, setPicked] = useState<{ file: File; poster: string } | null>(null);
  const [link, setLink] = useState("");
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [ad, setAd] = useState("");
  const [busy, setBusy] = useState(false);

  const choose = async (file?: File) => {
    if (!file) return;
    if (file.size > MAX_VIDEO_MB * 1024 * 1024) return toast(te("VIDEO_SIZE", { max: MAX_VIDEO_MB }), "error");
    setBusy(true);
    try {
      setPicked({ file, poster: await videoPoster(file) });
    } catch {
      toast(te("VIDEO"), "error");
    }
    setBusy(false);
  };
  const publish = (src: Pick<Parameters<typeof shareVideo>[0], "kind" | "src" | "poster">) => {
    let id = 0;
    const ok = act(() => void (id = shareVideo({ ...src, title: inOne(title.trim()), text: inOne(text.trim()), listingId: ad ? Number(ad) : null })), t("shared"));
    if (ok) {
      onClose();
      router.push(`/videos/${id}`);
    }
    return ok;
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (from === "link") {
      const yt = youtubeId(link);
      if (!yt) return toast(te("YOUTUBE"), "error");
      publish({ kind: "YOUTUBE", src: yt, poster: `https://i.ytimg.com/vi/${yt}/hqdefault.jpg` });
      return;
    }
    if (!picked) return toast(t("chooseFirst"), "error");
    setBusy(true);
    try {
      const key = await keepVideoFile(picked.file);
      if (!publish({ kind: "FILE", src: key, poster: picked.poster })) void dropVideoFile(key);
    } catch {
      toast(te("STORAGE_FULL"), "error");
    }
    setBusy(false);
  };

  return (
    <Modal open onClose={onClose} title={t("share")}>
      <form onSubmit={submit} className="space-y-5">
        <div role="group" aria-label={t("source")} className="grid grid-cols-2 gap-1 rounded-full bg-mist p-1">
          {(["file", "link"] as const).map((x) => (
            <button key={x} type="button" aria-pressed={from === x} onClick={() => setFrom(x)} className={`min-h-11 rounded-full text-[14px] font-medium ${from === x ? "bg-white shadow-[var(--shadow-soft)]" : "text-foggy"}`}>
              {t(`from_${x}`)}
            </button>
          ))}
        </div>
        {from === "file" ? (
          <div>
            <input id="video-file" type="file" accept="video/*" disabled={busy} className="peer sr-only" onChange={(e) => void choose(e.target.files?.[0])} />
            <label htmlFor="video-file" className="relative flex aspect-video cursor-pointer items-center justify-center overflow-hidden rounded-card border border-dashed border-hof/50 text-[15px] hover:bg-faint peer-focus-visible:ring-2 peer-focus-visible:ring-violet">
              {picked && !busy && <Photo key={picked.poster} src={picked.poster} alt="" fill sizes="460px" className="object-cover" />}
              <span className={`relative flex items-center gap-2 rounded-full px-4 py-2 ${picked && !busy ? "bg-black/65 text-white" : ""}`}>
                {busy ? <Spinner /> : <Icon name="upload" size={20} />} {t(picked ? "changeFile" : "chooseFile")}
              </span>
            </label>
            <p className="mt-2 text-[13px] text-foggy">{t("fileHint", { max: MAX_VIDEO_MB })}</p>
          </div>
        ) : (
          <div>
            <label htmlFor="video-link" className={label}>
              {t("link")}
            </label>
            <input id="video-link" required inputMode="url" maxLength={300} placeholder="https://youtu.be/…" className="market-input" value={link} onChange={(e) => setLink(e.target.value)} />
          </div>
        )}
        <div>
          <label htmlFor="video-title" className={label}>
            {t("fTitle")}
          </label>
          <input id="video-title" required pattern=".*\S.*" maxLength={100} className="market-input" value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div>
          <label htmlFor="video-text" className={label}>
            {t("fText")}
          </label>
          <textarea id="video-text" rows={3} maxLength={2000} className="market-input" value={text} onChange={(e) => setText(e.target.value)} />
        </div>
        {ads.length > 0 && (
          <div>
            <label htmlFor="video-ad" className={label}>
              {t("fAd")}
            </label>
            <select id="video-ad" className="market-input" value={ad} onChange={(e) => setAd(e.target.value)}>
              <option value="">{t("noAd")}</option>
              {ads.map((l) => (
                <option key={l.id} value={l.id}>
                  {tr(l.title, locale)}
                </option>
              ))}
            </select>
          </div>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="min-h-12 rounded-full px-5 text-[15px] hover:bg-faint">
            {tc("cancel")}
          </button>
          <button type="submit" disabled={busy} className="min-h-12 rounded-full bg-violet px-6 text-[15px] font-medium text-white hover:bg-violet-deep disabled:opacity-50">
            {t("publish")}
          </button>
        </div>
      </form>
    </Modal>
  );
}
