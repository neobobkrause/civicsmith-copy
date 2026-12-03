/* image-cover's tests: reading an answer back, independently of the module.
 *
 * A JPEG answer is decoded by image-codecs' `decodeBaselineJpeg`, bit-exact with libjpeg-turbo (its R1, checked by
 * its own R6), and a PNG answer by node's zlib and the PNG standard's unfiltering, here; each is turned as its own
 * EXIF orientation says, as the reference (`ImageOps.exif_transpose`) turned the original. The structure walks read
 * every segment or chunk the answer holds, so the R2 tests can say exactly what is there. */
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { decodeBaselineJpeg } from "../../../../pdf-worker/src/dctdecode.mjs";

const DIR = new URL("./fixtures/", import.meta.url);
/** @param {string} name a file in fixtures/ @returns {Uint8Array} */
export const fixture = (name) => new Uint8Array(readFileSync(new URL(name, DIR)));

/** @typedef {readonly [number, number, number, number]} Rect a rectangle `[x0, y0, x1, y1]` */
/**
 * One cover fixture as `fixtures/make-fixtures.py` wrote it into cases.json.
 * @typedef {Object} Case
 * @property {string} file
 * @property {Rect[]} areas the areas asked to be covered
 * @property {"jpeg" | "png"} format
 * @property {number} width as displayed
 * @property {number} height as displayed
 * @property {number} covered the blocks or pixels the reference computed
 * @property {Rect[]} cover_rects the rectangles the cover replaces, snapped outward
 * @property {number} bleed the chroma bleed around each rectangle
 * @property {string} mode
 * @property {number[]} cover the cover colour, one sample per component
 * @property {string} outside_sha256 the reference's hash of the decode outside the cover
 */
/** @typedef {{ file: string, code: string, areas: unknown }} CoverRefusalCase a fixture refused, its areas as asked */
/** @typedef {{ cases: Case[], refusals: CoverRefusalCase[] }} Cases */

/** @param {unknown} v @returns {v is readonly unknown[]} */
export const isList = (v) => Array.isArray(v);
/** @param {unknown} v @param {string} what @returns {readonly unknown[]} */
export function list(v, what) {
  if (!isList(v)) throw new TypeError(`${what}: not a list`);
  return v;
}
/** @param {unknown} v @param {string} what @returns {number} */
export function num(v, what) {
  if (typeof v !== "number") throw new TypeError(`${what}: not a number`);
  return v;
}
/** @param {unknown} v @param {string} what @returns {string} */
export function str(v, what) {
  if (typeof v !== "string") throw new TypeError(`${what}: not a string`);
  return v;
}
/** @param {unknown} v @returns {Rect} */
function rect(v) {
  const r = list(v, "a rectangle");
  if (r.length !== 4) throw new TypeError("a rectangle: not four numbers");
  return [num(r[0], "x0"), num(r[1], "y0"), num(r[2], "x1"), num(r[3], "y1")];
}
/** @param {unknown} v @returns {Case} */
function toCase(v) {
  if (typeof v !== "object" || v === null || !("file" in v) || !("areas" in v) || !("format" in v) || !("width" in v) || !("height" in v)
    || !("covered" in v) || !("cover_rects" in v) || !("bleed" in v) || !("mode" in v) || !("cover" in v) || !("outside_sha256" in v))
    throw new TypeError("cases.json: a case lacks a field");
  const format = v.format;
  if (format !== "jpeg" && format !== "png") throw new TypeError("cases.json: a case's format");
  return {
    file: str(v.file, "file"), areas: list(v.areas, "areas").map(rect), format, width: num(v.width, "width"), height: num(v.height, "height"),
    covered: num(v.covered, "covered"), cover_rects: list(v.cover_rects, "cover_rects").map(rect), bleed: num(v.bleed, "bleed"),
    mode: str(v.mode, "mode"), cover: list(v.cover, "cover").map((x) => num(x, "cover")), outside_sha256: str(v.outside_sha256, "outside_sha256"),
  };
}
/** @param {unknown} v @returns {CoverRefusalCase} */
function toRefusal(v) {
  if (typeof v !== "object" || v === null || !("file" in v) || !("code" in v) || !("areas" in v)) throw new TypeError("cases.json: a refusal lacks a field");
  return { file: str(v.file, "file"), code: str(v.code, "code"), areas: v.areas };
}
/** The fixture's own cases.json, read once into its shape (or a throw naming what is not as make-fixtures.py writes it).
 *  @param {unknown} v @returns {Cases} */
function toCases(v) {
  if (typeof v !== "object" || v === null || !("cases" in v) || !("refusals" in v)) throw new TypeError("cases.json: no cases or refusals");
  return { cases: list(v.cases, "cases").map(toCase), refusals: list(v.refusals, "refusals").map(toRefusal) };
}
/** @type {Cases} */
export const CASES = toCases(JSON.parse(readFileSync(new URL("cases.json", DIR), "utf8")));

/** The refusal's code and detail, the message of an assertion that an answer is ok (shown only when it is not).
 *  @param {{ ok: true } | { ok: false, code: string, detail: string }} a @returns {string} */
export const why = (a) => (a.ok ? "" : `${a.code} ${a.detail}`);

/** @typedef {{ marker: number, body: Uint8Array }} Segment */
/** @typedef {{ type: number, count: number, value: number }} TiffTag */

/** Every segment of a JPEG answer, in order: `{marker, body}`, then the scan's data with its RSTn markers, then
 *  what follows EOI (which must be nothing).
 *  @param {Uint8Array} d @returns {{ segs: Segment[], rst: number[], after: Uint8Array }} */
export function jpegSegments(d) {
  if (d[0] !== 0xff || d[1] !== 0xd8) throw new Error("no SOI");
  /** @type {Segment[]} */
  const segs = [];
  let p = 2;
  for (;;) {
    if (d[p] !== 0xff) throw new Error(`no marker at ${p}`);
    const m = d[p + 1] ?? 0, len = ((d[p + 2] ?? 0) << 8) | (d[p + 3] ?? 0);
    segs.push({ marker: m, body: d.subarray(p + 4, p + 2 + len) });
    p += 2 + len;
    if (m === 0xda) break;
  }
  /** @type {number[]} */
  const rst = [];
  for (; p < d.length - 1; p++) {
    if (d[p] !== 0xff) continue;
    const n = d[p + 1] ?? 0;   // p + 1 < d.length
    if (n === 0) { p++; continue; }
    if (n >= 0xd0 && n <= 0xd7) { rst.push(n - 0xd0); p++; continue; }
    if (n === 0xd9) return { segs, rst, after: d.subarray(p + 2) };
    throw new Error(`marker 0x${n.toString(16)} inside the scan`);
  }
  throw new Error("no EOI");
}

/** Every chunk of a PNG answer, then what follows IEND.
 *  @param {Uint8Array} d @returns {{ chunks: { type: string, body: Uint8Array }[], after: Uint8Array }} */
export function pngChunks(d) {
  /** @type {{ type: string, body: Uint8Array }[]} */
  const chunks = [];
  let p = 8;
  for (;;) {
    const len = new DataView(d.buffer, d.byteOffset + p).getUint32(0);
    const type = String.fromCharCode(...d.subarray(p + 4, p + 8));
    chunks.push({ type, body: d.subarray(p + 8, p + 8 + len) });
    p += 12 + len;
    if (type === "IEND") return { chunks, after: d.subarray(p) };
  }
}

/** The orientation an EXIF TIFF block holds, and every tag of its IFD0, and its next-IFD offset.
 *  @param {Uint8Array} t @returns {{ tags: { [tag: number]: TiffTag }, next: number, magic: number }} */
export function tiffIfd0(t) {
  const le = t[0] === 0x49;
  const dv = new DataView(t.buffer, t.byteOffset, t.length);
  /** @param {number} p @returns {number} */
  const u16 = (p) => dv.getUint16(p, le);
  /** @param {number} p @returns {number} */
  const u32 = (p) => dv.getUint32(p, le);
  /** @type {{ [tag: number]: TiffTag }} */
  const tags = {};
  const at = u32(4), n = u16(at);
  for (let i = 0; i < n; i++) { const e = at + 2 + 12 * i; tags[u16(e)] = { type: u16(e + 2), count: u32(e + 4), value: u16(e + 8) }; }
  return { tags, next: u32(at + 2 + 12 * n), magic: u16(2) };
}

/** Stored samples to displayed, as EXIF orientation `o` says: displayed (dx, dy) takes stored toStored(dx, dy).
 *  @param {Uint8Array} samples @param {number} W @param {number} H @param {number} n components @param {number} o
 *  @returns {{ samples: Uint8Array, width: number, height: number }} */
function orient(samples, W, H, n, o) {
  if (o === 1) return { samples, width: W, height: H };
  const [DW, DH] = o >= 5 ? [H, W] : [W, H];
  const out = new Uint8Array(samples.length);
  for (let dy = 0; dy < DH; dy++) for (let dx = 0; dx < DW; dx++) {
    /** @type {{ [o: number]: readonly [number, number] }} */
    const toStored = { 2: [W - 1 - dx, dy], 3: [W - 1 - dx, H - 1 - dy], 4: [dx, H - 1 - dy], 5: [dy, dx],
      6: [dy, H - 1 - dx], 7: [W - 1 - dy, H - 1 - dx], 8: [W - 1 - dy, dx] };
    const at = toStored[o];
    if (!at) throw new TypeError(`orientation ${o} is not iterable`);
    const [sx, sy] = at;
    for (let k = 0; k < n; k++) out[(dy * DW + dx) * n + k] = samples[(sy * W + sx) * n + k] ?? 0;   // undefined is stored as 0
  }
  return { samples: out, width: DW, height: DH };
}

/** @param {Uint8Array} d @returns {number} */
const exifOrientationJpeg = (d) => {
  const app1 = jpegSegments(d).segs.find((s) => s.marker === 0xe1);
  return app1 ? tiffIfd0(app1.body.subarray(6)).tags[0x0112]?.value ?? 1 : 1;
};

/** @typedef {{ samples: Uint8Array, width: number, height: number, comps: number }} Decoded */
/** A JPEG answer decoded and turned upright: `{samples, width, height, comps}` (L or RGB).
 *  @param {Uint8Array} d @returns {Decoded} */
export function decodeJpegAnswer(d) {
  const o = decodeBaselineJpeg(d);
  return { ...orient(o.samples, o.width, o.height, o.comps, exifOrientationJpeg(d)), comps: o.comps };
}

/** A PNG answer decoded to RGBA and turned upright (8-bit, non-interlaced: the only kind the module writes).
 *  @param {Uint8Array} d @returns {Decoded} */
export function decodePngAnswer(d) {
  const { chunks } = pngChunks(d);
  const first = chunks[0];
  if (!first) throw new Error("no chunk");
  const ih = first.body, dv = new DataView(ih.buffer, ih.byteOffset);
  const W = dv.getUint32(0), H = dv.getUint32(4), ct = ih[9];
  /** @type {{ [ct: number]: number }} */
  const BPP = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
  const bpp = ct === undefined ? undefined : BPP[ct];
  if (bpp === undefined) throw new TypeError(`PNG colour type ${ct}`);
  const stride = W * bpp;
  const raw = inflateSync(Buffer.concat(chunks.filter((c) => c.type === "IDAT").map((c) => c.body)));
  const plte = chunks.find((c) => c.type === "PLTE")?.body, trns = chunks.find((c) => c.type === "tRNS")?.body;
  const exif = chunks.find((c) => c.type === "eXIf");
  const rgba = new Uint8Array(W * H * 4);
  let prev = new Uint8Array(stride);
  for (let y = 0; y < H; y++) {
    const t = raw[y * (stride + 1)], row = Uint8Array.from(raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)));
    /* a row cut short: a write past its end is dropped, so a missing sample read as 0 changes nothing kept */
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? row[i - bpp] ?? 0 : 0, b = prev[i] ?? 0, c = i >= bpp ? prev[i - bpp] ?? 0 : 0;
      const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
      row[i] = ((row[i] ?? 0) + ([0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][t ?? -1] ?? NaN)) & 255;
    }
    /** @param {number} k @returns {number} a sample; past a short row's end, 0, as `set` stores undefined */
    const at = (k) => row[k] ?? 0;
    for (let x = 0; x < W; x++) {
      const o = (y * W + x) * 4, s = x * bpp;
      /** @type {number[]} */
      let px;
      if (ct === 6) px = [at(s), at(s + 1), at(s + 2), at(s + 3)];
      else if (ct === 4) px = [at(s), at(s), at(s), at(s + 1)];
      else if (ct === 2) px = [at(s), at(s + 1), at(s + 2), 255];
      else if (ct === 0) px = [at(s), at(s), at(s), 255];
      else {
        if (!plte) throw new TypeError("a palette image with no PLTE");
        const i = row[s] ?? NaN;
        px = [plte[3 * i] ?? 0, plte[3 * i + 1] ?? 0, plte[3 * i + 2] ?? 0, trns && i < trns.length ? trns[i] ?? 0 : 255];
      }
      rgba.set(px, o);
    }
    prev = row;
  }
  return { ...orient(rgba, W, H, 4, exif ? tiffIfd0(exif.body).tags[0x0112]?.value ?? 1 : 1), comps: 4 };
}

/** The reference's comparison: the decode with every pixel the cover may change (each cover rectangle, grown by
 *  the chroma bleed) set to zero, hashed; and whether each pixel inside every rectangle (shrunk by it) is the cover.
 *  @param {Decoded} img @param {Case} c
 *  @returns {{ width: number, height: number, outside_sha256: string, inside: number, wrong: number }} */
export function judge(img, c) {
  const { samples, width, height, comps } = img;
  const g = c.bleed, a = Uint8Array.from(samples);
  let inside = 0, wrong = 0;
  for (const [x0, y0, x1, y1] of c.cover_rects) {
    for (let y = Math.max(0, y0 - g); y < Math.min(height, y1 + g); y++)
      for (let x = Math.max(0, x0 - g); x < Math.min(width, x1 + g); x++) {
        const o = (y * width + x) * comps;
        if (y >= y0 + g && y < y1 - g && x >= x0 + g && x < x1 - g) {
          inside++;
          for (let k = 0; k < comps; k++) if (samples[o + k] !== c.cover[k]) { wrong++; break; }
        }
        a.fill(0, o, o + comps);
      }
  }
  return { width, height, outside_sha256: createHash("sha256").update(a).digest("hex"), inside, wrong };
}
