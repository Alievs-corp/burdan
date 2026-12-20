/*
 * Video files picked by visitors. localStorage is far too small for them, so they go to IndexedDB, still in this
 * browser only. A real file storage replaces this one file.
 */
export const MAX_VIDEO_MB = 100;

function open(): Promise<IDBDatabase> {
  return new Promise((ok, fail) => {
    const r = indexedDB.open("satis.videos", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("files");
    r.onsuccess = () => ok(r.result);
    r.onerror = () => fail(r.error);
  });
}
async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const idb = await open();
  try {
    return await new Promise<T>((ok, fail) => {
      const tx = idb.transaction("files", mode);
      const r = fn(tx.objectStore("files"));
      tx.oncomplete = () => ok(r.result);
      tx.onerror = tx.onabort = () => fail(tx.error);
    });
  } finally {
    idb.close();
  }
}

export async function keepVideoFile(file: File): Promise<string> {
  const key = crypto.randomUUID();
  await run("readwrite", (s) => s.put(file, key));
  return key;
}
export const readVideoFile = (key: string) => run<Blob | undefined>("readonly", (s) => s.get(key));
export const dropVideoFile = (key: string) => run("readwrite", (s) => s.delete(key)).catch(() => {});
export const clearVideoFiles = () => run("readwrite", (s) => s.clear()).catch(() => {});

/** A small still for the video lists. Rejects when the browser cannot play the file. */
export async function videoPoster(file: Blob): Promise<string> {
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
    return canvas.toDataURL("image/jpeg", 0.7);
  } finally {
    v.removeAttribute("src");
    v.load();
    URL.revokeObjectURL(url);
  }
}
