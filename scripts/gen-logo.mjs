// Cuts the Burdan.az logo out of its black background and builds the square icons.
// Usage: node scripts/gen-logo.mjs <source image>
import sharp from "sharp";

const src = process.argv[2];
const { data, info } = await sharp(src).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H } = info;
const NAVY = [0, 20, 64];

// Black has no blue in it, the navy outline does. Only black reachable from outside is removed, plus the gap under the swoosh.
const val = (i) => Math.max(data[i * 3], data[i * 3 + 1], data[i * 3 + 2]);
const LIMIT = 34;
const bg = new Uint8Array(W * H);
const flood = (starts) => {
  const q = starts.filter((i) => !bg[i] && val(i) < LIMIT);
  q.forEach((i) => (bg[i] = 1));
  while (q.length) {
    const i = q.pop();
    const x = i % W;
    for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W])
      if (j >= 0 && j < W * H && !bg[j] && val(j) < LIMIT) q.push((bg[j] = 1, j));
  }
};
const edge = [];
for (let x = 0; x < W; x++) edge.push(x, (H - 1) * W + x);
for (let y = 0; y < H; y++) edge.push(y * W, y * W + W - 1);
flood(edge);
flood([345 * W + 800]);

const out = Buffer.alloc(W * H * 4);
for (let i = 0; i < W * H; i++) {
  const p = [data[i * 3], data[i * 3 + 1], data[i * 3 + 2]];
  const dark = Math.max(...p) < 70;
  for (let c = 0; c < 3; c++) out[i * 4 + c] = bg[i] || dark ? NAVY[c] : p[c];
  out[i * 4 + 3] = bg[i] ? 0 : 255;
}
// soften the cut edge
const alpha = await sharp(Buffer.from(bg.map((b) => (b ? 0 : 255))), { raw: { width: W, height: H, channels: 1 } }).blur(0.8).extractChannel(0).raw().toBuffer();
for (let i = 0; i < W * H; i++) out[i * 4 + 3] = alpha[i];
const cut = await sharp(out, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer();
const logo = await sharp(cut).trim({ threshold: 1 }).png().toBuffer({ resolveWithObject: true });
console.log("logo", logo.info.width, logo.info.height);
await sharp(logo.data).webp({ quality: 92, alphaQuality: 100 }).toFile("public/brand/logo.webp");
await sharp(logo.data).png({ palette: true, colours: 256 }).toFile("public/brand/logo.png");

// icon: the letter B and the yellow dot, taken from the logo itself
const part = async (sx, sy, want) => {
  const seen = new Uint8Array(W * H);
  const q = [sy * W + sx];
  seen[q[0]] = 1;
  while (q.length) {
    const i = q.pop();
    for (const j of [i - 1, i + 1, i - W, i + W]) if (!seen[j] && want(data[j * 3], data[j * 3 + 1])) q.push((seen[j] = 1, j));
  }
  const a = await sharp(Buffer.from(seen.map((b) => (b ? 255 : 0))), { raw: { width: W, height: H, channels: 1 } }).blur(0.7).extractChannel(0).raw().toBuffer();
  const o = Buffer.alloc(W * H * 4);
  for (let i = 0; i < W * H; i++) {
    for (let c = 0; c < 3; c++) o[i * 4 + c] = data[i * 3 + c];
    o[i * 4 + 3] = a[i];
  }
  const png = await sharp(o, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer();
  return sharp(png).trim({ threshold: 1 }).png().toBuffer();
};
const B = await part(150, 130, (r, g) => r > 130 && g > 130);
const dot = await part(1180, 262, (r, g) => r > 130 && g > 90);
const icon = async (size, radius) => {
  const S = 512;
  const b = await sharp(B).resize({ width: 330 }).toBuffer({ resolveWithObject: true });
  const d = await sharp(dot).resize({ width: 92 }).toBuffer({ resolveWithObject: true });
  const top = Math.round((S - b.info.height) / 2);
  const base = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}"><rect width="${S}" height="${S}" rx="${radius}" fill="rgb(${NAVY})"/></svg>`);
  const full = await sharp(base)
    .composite([
      { input: b.data, left: 38, top },
      { input: d.data, left: 384, top: top + b.info.height - d.info.height },
    ])
    .png()
    .toBuffer();
  return sharp(full).resize(size).png();
};
await (await icon(192, 112)).toFile("src/app/icon.png");
await (await icon(180, 0)).toFile("src/app/apple-icon.png");
await (await icon(512, 112)).toFile("public/brand/icon.png");
