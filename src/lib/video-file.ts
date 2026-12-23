export const MAX_VIDEO_MB = 100;

/** A small still for the video lists. Rejects when the browser cannot play the file. */
export async function videoPoster(file: Blob): Promise<Blob> {
  const url = URL.createObjectURL(file);
  const v = document.createElement("video");
  v.muted = true;
  v.playsInline = true;
  v.preload = "auto";
  try {
    const until = (event: string) =>
      new Promise<void>((ok, fail) => {
        const timer = setTimeout(() => fail(new Error("timeout")), 15_000);
        v.addEventListener(event, () => (clearTimeout(timer), ok()), { once: true });
        v.addEventListener("error", () => (clearTimeout(timer), fail(new Error("video"))), { once: true });
      });
    const loaded = until("loadeddata");
    v.src = url;
    await loaded;
    if (!v.videoWidth) throw new Error("no picture");
    const sought = until("seeked");
    v.currentTime = Math.min(1, (Number.isFinite(v.duration) ? v.duration : 1) / 2);
    await sought;
    const k = Math.min(1, 640 / Math.max(v.videoWidth, v.videoHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(v.videoWidth * k);
    canvas.height = Math.round(v.videoHeight * k);
    canvas.getContext("2d")!.drawImage(v, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error("poster"))), "image/jpeg", 0.7));
  } finally {
    v.removeAttribute("src");
    v.load();
    URL.revokeObjectURL(url);
  }
}
