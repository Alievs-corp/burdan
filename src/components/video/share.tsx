"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "@/i18n/navigation";
import { publicListings } from "@/lib/catalog";
import { tr } from "@/lib/content";
import { shareVideo, useDb } from "@/lib/store";
import { upload } from "@/lib/upload";
import { MAX_VIDEO_MB, videoPoster } from "@/lib/video-file";
import { youtubeId } from "@/lib/videos";
import { Icon } from "../icons";
import { Modal } from "../modal";
import { useAuth, useRun, useToast } from "../providers";
import { Photo, Spinner } from "../ui";

const label = "mb-1.5 block text-[14px] font-medium";
/** `preview`: object URL of the poster. `sent`: addresses of what the server already has, so that a second try does not upload it again. */
type Picked = { file: File; poster: Blob; preview: string; sent: { src?: string; poster?: string } };
const inOne = (az: string) => ({ az, ru: "", en: "" });

export function ShareVideo({ onClose }: { onClose: () => void }) {
  const t = useTranslations("Video");
  const tc = useTranslations("Common");
  const te = useTranslations("Errors");
  const locale = useLocale();
  const router = useRouter();
  const { user } = useAuth();
  const { toast } = useToast();
  const { run, busy: publishing } = useRun();
  const ads = publicListings(useDb()).filter((l) => l.sellerId === user?.id);
  const [from, setFrom] = useState<"file" | "link">("file");
  const [picked, setPicked] = useState<Picked | null>(null);
  const [link, setLink] = useState("");
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [ad, setAd] = useState("");
  const [reading, setReading] = useState(false);
  const busy = publishing();
  const gone = useRef(false);
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
    };
  }, []);
  const preview = picked?.preview;
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  const choose = async (file?: File) => {
    if (!file) return;
    if (file.size > MAX_VIDEO_MB * 1024 * 1024) return toast(te("VIDEO_SIZE", { max: MAX_VIDEO_MB }), "error");
    setReading(true);
    try {
      const poster = await videoPoster(file);
      if (!gone.current) setPicked({ file, poster, preview: URL.createObjectURL(poster), sent: {} });
    } catch {
      toast(te("VIDEO"), "error");
    }
    setReading(false);
  };
  const publish = (source: () => Promise<Pick<Parameters<typeof shareVideo>[0], "kind" | "src" | "poster">>) =>
    run(async () => {
      try {
        const src = await source();
        if (gone.current) return;
        const id = await shareVideo({ ...src, title: inOne(title.trim()), text: inOne(text.trim()), listingId: ad ? Number(ad) : null });
        toast(t("shared"));
        onClose();
        router.push(`/videos/${id}`);
      } catch (e) {
        // the visitor cancelled during the upload: its error is of no interest any more
        if (!gone.current) throw e;
      }
    });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (from === "link") {
      const yt = youtubeId(link);
      if (!yt) return toast(te("YOUTUBE"), "error");
      return void publish(async () => ({ kind: "YOUTUBE", src: yt, poster: `https://i.ytimg.com/vi/${yt}/hqdefault.jpg` }));
    }
    if (!picked) return toast(t("chooseFirst"), "error");
    const { file, poster, sent } = picked;
    void publish(async () => {
      sent.poster ??= await upload(poster);
      sent.src ??= await upload(file);
      return { kind: "FILE", src: sent.src, poster: sent.poster };
    });
  };

  return (
    // a stray click beside the dialog must not stop a long upload; the cancel button does
    <Modal open onClose={() => !busy && onClose()} title={t("share")}>
      <form onSubmit={submit} className="space-y-5">
        <fieldset disabled={busy} className="min-w-0 space-y-5">
          <div role="group" aria-label={t("source")} className="grid grid-cols-2 gap-1 rounded-full bg-mist p-1">
            {(["file", "link"] as const).map((x) => (
              <button key={x} type="button" aria-pressed={from === x} onClick={() => setFrom(x)} className={`min-h-11 rounded-full text-[14px] font-medium ${from === x ? "bg-white shadow-[var(--shadow-soft)]" : "text-foggy"}`}>
                {t(`from_${x}`)}
              </button>
            ))}
          </div>
          {from === "file" ? (
            <div>
              <input
                id="video-file"
                type="file"
                accept="video/*"
                disabled={reading}
                className="peer sr-only"
                onChange={(e) => {
                  void choose(e.target.files?.[0]);
                  e.target.value = ""; // the same file can be picked again after an error
                }}
              />
              <label htmlFor="video-file" className="relative flex aspect-video cursor-pointer items-center justify-center overflow-hidden rounded-card border border-dashed border-hof/50 text-[15px] hover:bg-faint peer-focus-visible:ring-2 peer-focus-visible:ring-violet">
                {picked && !reading && <Photo key={picked.preview} src={picked.preview} alt="" fill sizes="460px" className="object-cover" />}
                <span className={`relative flex items-center gap-2 rounded-full px-4 py-2 ${picked && !reading ? "bg-black/65 text-white" : ""}`}>
                  {reading ? <Spinner /> : <Icon name="upload" size={20} />} {t(picked ? "changeFile" : "chooseFile")}
                </span>
              </label>
              <p className="mt-2 text-[13px] text-foggy">
              {t("fileHint", { max: MAX_VIDEO_MB })} {t("placeHint")}
            </p>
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
        </fieldset>
        <p role="status" className={busy && from === "file" ? "flex items-center gap-3 rounded-card bg-mist px-4 py-3 text-[14px]" : "sr-only"}>
          {busy && from === "file" && picked && (
            <>
              <Spinner className="shrink-0" /> {t("uploading", { size: Math.max(1, Math.round(picked.file.size / 1024 / 1024)) })}
            </>
          )}
        </p>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="min-h-12 rounded-full px-5 text-[15px] hover:bg-faint">
            {tc("cancel")}
          </button>
          <button type="submit" disabled={busy || reading} className="inline-flex min-h-12 items-center gap-2 rounded-full bg-violet px-6 text-[15px] font-medium text-white hover:bg-violet-deep disabled:opacity-50">
            {busy && <Spinner className="!size-4" />}
            {t("publish")}
          </button>
        </div>
      </form>
    </Modal>
  );
}
