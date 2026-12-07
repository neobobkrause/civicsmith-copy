/* case-checker — reading one part of a case file (requirements: `build/requirements/case-checker.md` R1, R2, R13).
 *
 * A part is a stored (uncompressed) ZIP with fixed timestamps (`public-read` R6). This is the checker's own reader, so
 * the standalone program (R13) needs nothing else: it walks the central directory, takes each entry's stored bytes, and
 * checks each entry's length and CRC-32 against the directory before handing the bytes over. An entry that is
 * compressed, encrypted, truncated or fails its CRC is named, never read around. Pure; never throws. */

import { word, localize } from "../setup-words/index.mjs";

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

/** The CRC-32 of some bytes, as a ZIP entry records it.
 *  @param {Uint8Array} bytes
 *  @returns {number} */
export function crc32(bytes) {
  let c = 0xffffffff;
  /* `i` is below `bytes.length`, and `(…) & 0xff` below 256, the table's length: neither read is past its list, so
     neither `?? 0` is ever taken */
  for (let i = 0; i < bytes.length; i++) c = (CRC_TABLE[(c ^ (bytes[i] ?? 0)) & 0xff] ?? 0) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** Bytes from a `Uint8Array`, an `ArrayBuffer` or another view; null for anything else.
 *  @param {unknown} v
 *  @returns {Uint8Array | null} */
export function asBytes(v) {
  if (v instanceof Uint8Array) return v;
  if (v instanceof ArrayBuffer) return new Uint8Array(v);
  if (ArrayBuffer.isView(v)) return new Uint8Array(v.buffer, v.byteOffset, v.byteLength);
  return null;
}

const utf8 = new TextDecoder("utf-8", { fatal: false });

/**
 * One part's entries, or why its bytes are not a stored ZIP this checker can read.
 * @typedef {{ok: true, entries: Map<string, Uint8Array>, problems: string[]} | {ok: false, problem: string}} StoredZip
 */
/** One part's entries: `{ok: true, entries: Map(name → bytes)}`, or `{ok: false, problem}` naming why the bytes are not
 *  a stored ZIP this checker can read. An entry it cannot read whole is named in `problems` and left out.
 *  @param {unknown} input
 *  @returns {StoredZip} */
export function readStoredZip(input) {
  const b = asBytes(input);
  if (!b) return { ok: false, problem: word("case-checker.problem.part_bytes") };
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let eocd = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 22 - 0xffff); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) return { ok: false, problem: word("case-checker.problem.part_zip_archive") };
  const count = dv.getUint16(eocd + 10, true);
  const cdSize = dv.getUint32(eocd + 12, true);
  const cdStart = dv.getUint32(eocd + 16, true);
  if (cdStart + cdSize > eocd) return { ok: false, problem: word("case-checker.problem.part_central_directory") };
  /** @type {Map<string, Uint8Array>} */
  const entries = new Map([]);
  /** @type {string[]} */
  const problems = [];
  let p = cdStart;
  for (let k = 0; k < count; k++) {
    if (p + 46 > b.length || dv.getUint32(p, true) !== 0x02014b50)
      return { ok: false, problem: word("case-checker.problem.part_central_directory_cut", { k: k + 1, count }) };
    const flags = dv.getUint16(p + 8, true);
    const method = dv.getUint16(p + 10, true);
    const crc = dv.getUint32(p + 16, true);
    const csize = dv.getUint32(p + 20, true);
    const usize = dv.getUint32(p + 24, true);
    const nlen = dv.getUint16(p + 28, true), xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true);
    const local = dv.getUint32(p + 42, true);
    const name = utf8.decode(b.subarray(p + 46, p + 46 + nlen));
    p += 46 + nlen + xlen + clen;
    if (entries.has(name)) { problems.push(word("case-checker.push.part_names_twice", { name })); continue; }
    if (flags & 1) { problems.push(localize("case-checker.zip.encrypted", "{name} is encrypted", { name })); continue; }
    if (method !== 0 || csize !== usize) { problems.push(word("case-checker.push.compressed_case_file", { name })); continue; }
    if (local + 30 > b.length || dv.getUint32(local, true) !== 0x04034b50) { problems.push(word("case-checker.push.local_header", { name })); continue; }
    const start = local + 30 + dv.getUint16(local + 26, true) + dv.getUint16(local + 28, true);
    if (start + usize > b.length) { problems.push(word("case-checker.push.cut_short", { name })); continue; }
    const bytes = b.subarray(start, start + usize);
    if (crc32(bytes) !== crc) { problems.push(localize("case-checker.zip.crc_fails", "{name} fails its CRC-32", { name })); continue; }
    entries.set(name, bytes);
  }
  return { ok: true, entries, problems };
}
