import type { FileHandle } from "node:fs/promises";

/* Reads and corrects uploaded files on the disk. Everything here expects that the file may be made to do harm. */

async function read(file: FileHandle, at: number, length: number): Promise<Buffer> {
  const { buffer, bytesRead } = await file.read(Buffer.alloc(length), 0, length, at);
  return buffer.subarray(0, bytesRead);
}

// ---- pictures ------------------------------------------------------------------------------
/** Width × height by the header, without decoding the picture; null when the header makes no sense. */
export async function pixels(file: FileHandle, type: "jpg" | "png" | "webp"): Promise<number | null> {
  const size = type === "jpg" ? await jpegSize(file) : type === "png" ? pngSize(await read(file, 0, 24)) : webpSize(await read(file, 0, 30));
  return size && size[0] > 0 && size[1] > 0 ? size[0] * size[1] : null;
}
type Size = [number, number] | null;

async function jpegSize(file: FileHandle): Promise<Size> {
  let at = 2;
  // the parts before the size (Exif, colour profile, tables) are skipped by their length
  for (let i = 0; i < 2000; i++) {
    const b = await read(file, at, 9);
    if (b.length < 9 || b[0] !== 0xff) return null;
    const marker = b[1];
    if (marker === 0xff) {
      at++; // padding
      continue;
    }
    // SOF0–SOF15: baseline, progressive and the rare kinds; C4, C8 and CC are something else
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) return [b.readUInt16BE(7), b.readUInt16BE(5)];
    // the picture starts or ends before any size was given
    if (marker === 0xda || marker === 0xd9 || marker < 0xc0) return null;
    const length = b.readUInt16BE(2);
    if (length < 2) return null;
    at += 2 + length;
  }
  return null;
}
const pngSize = (b: Buffer): Size => (b.length === 24 && b.toString("latin1", 12, 16) === "IHDR" ? [b.readUInt32BE(16), b.readUInt32BE(20)] : null);
function webpSize(b: Buffer): Size {
  if (b.length < 30) return null;
  const kind = b.toString("latin1", 12, 16);
  if (kind === "VP8X") return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
  if (kind === "VP8 " && b.readUIntBE(23, 3) === 0x9d012a) return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  if (kind === "VP8L" && b[20] === 0x2f) {
    const bits = b.readUInt32LE(21);
    return [(bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1];
  }
  return null;
}

// ---- where a video was filmed --------------------------------------------------------------
interface Box {
  type: string;
  /** the whole box in the buffer */
  start: number;
  /** its content */
  body: number;
  end: number;
}
/** The boxes between two places; null unless they fill the space exactly, so nothing is written on a wrong guess. */
function boxes(b: Buffer, start: number, end: number): Box[] | null {
  const out: Box[] = [];
  for (let at = start; at < end; ) {
    // QuickTime may end a list with four zero bytes
    if (end - at === 4 && b.readUInt32BE(at) === 0) break;
    if (end - at < 8) return null;
    let size = b.readUInt32BE(at);
    let body = at + 8;
    if (size === 1) {
      if (end - at < 16) return null;
      size = Number(b.readBigUInt64BE(at + 8));
      body += 8;
    } else if (size === 0) size = end - at;
    if (size < body - at || size > end - at) return null;
    out.push({ type: b.toString("latin1", at + 4, at + 8), start: at, body, end: at + size });
    at += size;
  }
  return out;
}
/** Keeps the size and makes the box an empty one that every player skips. */
function blank(b: Buffer, x: Box) {
  b.write("free", x.start + 4, "latin1");
  b.fill(0, x.body, x.end);
}
const PLACE = /^com\.apple\.quicktime\.location/i;

/** Blanks the places in one list of boxes and everything below it. Returns how many it found. */
function cleanBoxes(b: Buffer, start: number, end: number, depth = 0): number {
  const list = depth < 6 ? boxes(b, start, end) : null;
  let found = 0;
  for (const x of list ?? []) {
    if (x.type === "\xa9xyz" || x.type === "loci") {
      blank(b, x);
      found++;
    } else if (["trak", "udta", "ilst", "mdia"].includes(x.type)) found += cleanBoxes(b, x.body, x.end, depth + 1);
    else if (x.type === "meta") {
      // ISO files have four bytes (version and flags) before the boxes, QuickTime files have not
      const from = [x.body, x.body + 4].find((at) => at <= x.end && boxes(b, at, x.end)?.some((y) => y.type === "hdlr"));
      if (from !== undefined) found += cleanKeys(b, boxes(b, from, x.end)!) + cleanBoxes(b, from, x.end, depth + 1);
    }
  }
  return found;
}
/** Apple writes names ("keys") and values ("ilst") apart: value box number n belongs to name number n. */
function cleanKeys(b: Buffer, list: Box[]): number {
  const keys = list.find((x) => x.type === "keys");
  const values = list.find((x) => x.type === "ilst");
  if (!keys || !values || keys.end - keys.body < 8) return 0;
  const places = new Set<number>();
  let at = keys.body + 8;
  for (let n = 1; at + 8 <= keys.end; n++) {
    const size = b.readUInt32BE(at);
    if (size < 8 || at + size > keys.end) break;
    if (PLACE.test(b.toString("latin1", at + 8, at + size))) places.add(n);
    at += size;
  }
  let found = 0;
  for (const item of boxes(b, values.body, values.end) ?? []) {
    if (!places.has(b.readUInt32BE(item.start + 4))) continue;
    for (const data of boxes(b, item.body, item.end) ?? []) {
      // the name and the box stay, only the text itself becomes empty
      if (data.type !== "data" || data.end - data.body < 8) continue;
      b.fill(0, data.body + 8, data.end);
      found++;
    }
  }
  return found;
}

const MAX_MOOV = 32 * 1024 * 1024;
/**
 * Phones write the coordinates of the place into mp4 and mov files. They are overwritten where they stand: no box moves
 * or changes its size, so the video plays as before. A file with an unusual structure is left as it is.
 */
export async function removePlace(file: FileHandle, size: number): Promise<number> {
  let found = 0;
  for (let at = 0, n = 0; at + 8 <= size && n < 10_000; n++) {
    const head = await read(file, at, 16);
    if (head.length < 8) break;
    const type = head.toString("latin1", 4, 8);
    let length = head.readUInt32BE(0);
    let body = 8;
    if (length === 1 && head.length === 16) [length, body] = [Number(head.readBigUInt64BE(8)), 16];
    else if (length === 0) length = size - at;
    if (length < body || at + length > size) break;
    if (type === "moov" && length <= MAX_MOOV) {
      const moov = await read(file, at + body, length - body);
      const here = cleanBoxes(moov, 0, moov.length);
      for (let off = 0; here && off < moov.length; ) off += (await file.write(moov, off, moov.length - off, at + body + off)).bytesWritten;
      found += here;
    }
    at += length;
  }
  return found;
}
