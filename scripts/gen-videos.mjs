// Short sample videos made from the photos of sample ads (needs ffmpeg): node scripts/gen-videos.mjs
import { execFile } from "node:child_process";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const run = promisify(execFile);
const dir = fileURLToPath(new URL("../public/", import.meta.url));
const seed = JSON.parse(fs.readFileSync(new URL("../src/lib/seed.json", import.meta.url), "utf8"));
const VIDEOS = { living: 1047, ps5: 1037, national: 1030, guitar: 1028, mtb: 1020, drone: 1004 };
const SEC = 3.2;
const FADE = 0.5;

fs.mkdirSync(`${dir}videos`, { recursive: true });
await Promise.all(
  Object.entries(VIDEOS).map(async ([name, id]) => {
    const photos = seed.listings.find((l) => l.id === id).photos.slice(0, 3);
    const frames = Math.round(SEC * 25);
    const shots = photos.map(
      (_, i) =>
        `[${i}:v]split[a${i}][b${i}];[a${i}]scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720,gblur=sigma=30,eq=brightness=-0.12[bg${i}];` +
        `[b${i}]scale=1280:720:force_original_aspect_ratio=decrease[fg${i}];[bg${i}][fg${i}]overlay=(W-w)/2:(H-h)/2,scale=3840:2160,` +
        `zoompan=z='${i % 2 ? `1.08-0.08*on/${frames}` : `1+0.08*on/${frames}`}':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=${frames}:s=1280x720:fps=25,setsar=1,format=yuv420p[s${i}]`,
    );
    const step = SEC - FADE;
    const joins = [`[s0][s1]xfade=transition=fade:duration=${FADE}:offset=${step}[j]`, `[j][s2]xfade=transition=fade:duration=${FADE}:offset=${2 * step}[v]`];
    const out = `${dir}videos/${name}`;
    await run("ffmpeg", ["-y", "-v", "error", "-threads", "2", ...photos.flatMap((p) => ["-i", dir + p.url.slice(1)]), "-filter_complex", [...shots, ...joins].join(";"), "-map", "[v]", "-c:v", "libx264", "-crf", "27", "-preset", "medium", "-threads", "2", "-movflags", "+faststart", `${out}.mp4`]);
    await run("ffmpeg", ["-y", "-v", "error", "-ss", "0.5", "-i", `${out}.mp4`, "-frames:v", "1", "-c:v", "libwebp", "-quality", "80", `${out}.webp`]);
  }),
);
