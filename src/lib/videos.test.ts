import { describe, expect, it } from "vitest";
import { seedDb } from "./catalog";
import { likesOf, publicVideos, videosOf, youtubeId } from "./videos";

describe("videos", () => {
  it("has files, texts, a seller and a matching ad for every sample", () => {
    for (const v of videosOf(seedDb)) {
      expect([v.src, v.poster]).toEqual([expect.stringMatching(/^\/videos\/[a-z0-9]+\.mp4$/), expect.stringMatching(/^\/videos\/[a-z0-9]+\.webp$/)]);
      expect([v.title, v.text].every((t) => t.az && t.ru && t.en)).toBe(true);
      expect(seedDb.listings.find((l) => l.id === v.listingId)?.sellerId).toBe(v.userId);
    }
  });
  it("hides hidden videos and those of blocked accounts", () => {
    const videos = videosOf(seedDb).map((v) => (v.id === 6 ? { ...v, hidden: true } : v));
    const users = seedDb.users.map((u) => (u.id === 8 ? { ...u, enabled: false } : u));
    expect(publicVideos({ ...seedDb, videos, users }).map((v) => v.id)).toEqual([4, 2]);
  });
  it("counts one like per person", () => {
    expect(likesOf({ ...seedDb, videoLikes: { "0": [1, 2], "3": [1] } }, 1)).toBe(2);
    expect(likesOf(seedDb, 1)).toBe(0);
  });
  it("reads YouTube addresses and nothing else", () => {
    const id = "aB3-_xyz123";
    for (const ok of [`https://www.youtube.com/watch?v=${id}&t=5`, `https://youtu.be/${id}?si=x`, `youtube.com/shorts/${id}`, `https://m.youtube.com/live/${id}`]) expect(youtubeId(ok), ok).toBe(id);
    for (const bad of ["", "salam", `https://evil.example/watch?v=${id}`, `https://youtube.com.evil.example/watch?v=${id}`, "https://youtu.be/short", "https://youtube.com/@kanal", "javascript:alert(1)"]) expect(youtubeId(bad), bad).toBe(null);
  });
});
