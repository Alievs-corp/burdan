import type { Db, Text, Video } from "./types";

/* Sample videos, made from the photos of sample ads (scripts/gen-videos.mjs). Visitors share the rest on /videos. */
const about: Text = {
  az: "Elanın fotolarından hazırlanmış qısa video.",
  ru: "Короткое видео из фотографий объявления.",
  en: "A short video made from the photos of the ad.",
};
const sample = (id: number, name: string, listingId: number, userId: number, createdAt: string, title: Text, credit: string): Video => ({
  id,
  kind: "SITE",
  src: `/videos/${name}.mp4`,
  poster: `/videos/${name}.webp`,
  title,
  text: about,
  credit: `${credit} · Wikimedia Commons`,
  userId,
  listingId,
  hidden: false,
  views: 0,
  comments: [],
  createdAt,
});
const SEED_VIDEOS: Video[] = [
  sample(6, "living", 1047, 7, "2026-12-19T10:00:00", { az: "3 otaqlı yeni tikili: otaqlara baxış", ru: "Трёхкомнатная новостройка: осмотр комнат", en: "3-room new-build flat: a look inside" }, "Shixart1985 (CC BY 2.0)"),
  sample(5, "ps5", 1037, 8, "2026-12-18T19:30:00", { az: "PlayStation 5 yaxından", ru: "PlayStation 5 вблизи", en: "PlayStation 5 up close" }, "Howardcorn33 (CC0), InclusiveGameLab, JDC808 (CC BY-SA 4.0)"),
  sample(4, "national", 1030, 4, "2026-12-18T12:00:00", { az: "Azərbaycan milli geyimi", ru: "Азербайджанский национальный костюм", en: "Azerbaijani national dress" }, "Interfase (Public domain)"),
  sample(3, "mtb", 1020, 8, "2026-12-17T16:20:00", { az: "Dağ velosipedi Cube", ru: "Горный велосипед Cube", en: "Cube mountain bike" }, "Matti Blume, Stickansol (CC BY-SA 4.0)"),
  sample(2, "drone", 1004, 3, "2026-12-16T11:00:00", { az: "DJI Mavic Air 2 dron", ru: "Дрон DJI Mavic Air 2", en: "DJI Mavic Air 2 drone" }, "C.Stadler/Bwag, Cullen Steber (CC BY-SA 4.0)"),
  sample(1, "guitar", 1028, 8, "2026-12-15T15:00:00", { az: "Akustik gitara Walden", ru: "Акустическая гитара Walden", en: "Walden acoustic guitar" }, "Elmschrat (CC BY-SA 4.0), CC0"),
];

export const videosOf = (db: Db): Video[] => db.videos ?? SEED_VIDEOS;
/** Newest first, hidden ones included. */
export const allVideos = (db: Db) => [...videosOf(db)].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id);
/** What visitors can see: nothing hidden, nothing from blocked accounts. */
export function publicVideos(db: Db) {
  const on = new Set(db.users.filter((u) => u.enabled).map((u) => u.id));
  return allVideos(db).filter((v) => !v.hidden && on.has(v.userId));
}
export const likesOf = (db: Db, id: number) => Object.values(db.videoLikes ?? {}).filter((ids) => ids.includes(id)).length;

/** The id in any usual YouTube address (watch, youtu.be, shorts, live, embed); null for everything else. */
export function youtubeId(link: string): string | null {
  let u: URL;
  try {
    u = new URL(/^https?:\/\//i.test(link.trim()) ? link.trim() : `https://${link.trim()}`);
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^(www|m|music)\./, "");
  const [, first, second] = u.pathname.split("/");
  let id: string | null | undefined;
  if (host === "youtu.be") id = first;
  else if (host === "youtube.com" || host === "youtube-nocookie.com") id = first === "watch" ? u.searchParams.get("v") : ["shorts", "live", "embed"].includes(first) ? second : null;
  return id && /^[\w-]{11}$/.test(id) ? id : null;
}
