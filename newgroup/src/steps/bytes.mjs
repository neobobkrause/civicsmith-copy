/* Bytes and bodies: the hashes and comparisons, the random values, and the multipart upload form the other files share
 * (R12, R13, R14). Pure; nothing here reaches the network. */

/**
 * The bytes as lower-case hexadecimal, two digits each.
 * @param {ArrayBufferLike | ArrayLike<number>} buf a buffer (a digest) or the bytes themselves
 * @returns {string}
 */
const hex = (buf) => [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, "0")).join("");
/**
 * Compares two dotted versions by their first three numbers (a missing or unreadable number counts as 0).
 * @param {string} a
 * @param {string} b
 * @returns {number} below 0 when `a` is earlier, 0 when the same, above 0 when later
 */
const vcmp = (a, b) => {
  const A = String(a).split(".").map(Number), B = String(b).split(".").map(Number);
  for (let i = 0; i < 3; i++) { const d = (A[i] || 0) - (B[i] || 0); if (d) return d; }
  return 0;
};

/** @type {{ readonly "user-agent": string }} the headers of a request for a release */
const relHeaders = { "user-agent": "bio-installer" };

/**
 * The bytes in base64url, unpadded.
 * @param {ArrayBufferLike | ArrayLike<number>} buf a buffer (a digest) or the bytes themselves
 * @returns {string}
 */
const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)))
  .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
/**
 * A random value of `n` bytes, in base64url.
 * @param {number} n the count of bytes
 * @returns {string}
 */
const rand = (n) => b64url(crypto.getRandomValues(new Uint8Array(n)));

/** @type {readonly [13, 10]} */
const CRLF = [13, 10];
/** @type {readonly [13, 10, 13, 10]} */
const HEADER_END = [13, 10, 13, 10];
/**
 * The text's characters as bytes, one each, by code unit.
 * @param {string} s
 * @returns {Uint8Array}
 */
const ascii = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0));
/* The first offset at or after `from` where `pat` (bytes) occurs in `hay`, or -1; the native scan finds each candidate. */
/**
 * @param {Uint8Array} hay
 * @param {ArrayLike<number>} pat
 * @param {number} [from]
 * @returns {number}
 */
function find(hay, pat, from = 0) {
  const first = /** @type {number} */ (pat[0]);
  for (let i = hay.indexOf(first, from); i !== -1 && i + pat.length <= hay.length; i = hay.indexOf(first, i + 1)) {
    let k = 1;
    while (k < pat.length && hay[i + k] === pat[k]) k++;
    if (k === pat.length) return i;
  }
  return -1;
}
/* SHA-256 taken incrementally (R38): WebCrypto's digest wants the whole input at once, which holds a second copy of a 29 MB
   module; this takes the bytes as they arrive and holds only a 64-byte block. */
const K256 = Uint32Array.from({ length: 64 }, (_, i) => {
  let n = 2; for (let c = 0; c <= i; n++) { let p = true; for (let d = 2; d * d <= n; d++) if (n % d === 0) { p = false; break; } if (p) c++; }
  return Math.floor((Math.cbrt(n - 1) % 1) * 2 ** 32);
});
/** An incremental SHA-256: `update` with the bytes as they come, then `hex` once for the digest. */
class Sha256 {
  constructor() {
    /** @readonly @type {Uint32Array} the eight words of state */
    this.h = Uint32Array.from([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
    /** @readonly @type {Uint8Array} the block being filled */
    this.block = new Uint8Array(64);
    /** @type {number} the bytes held in `block` */
    this.fill = 0;
    /** @type {number} the bytes taken in all */
    this.length = 0;
    /** @readonly @type {Uint32Array} the message schedule, reused for every block */
    this.w = new Uint32Array(64);
  }
  /**
   * @param {Uint8Array} bytes
   * @returns {this}
   */
  update(bytes) {
    this.length += bytes.length;
    let i = 0;
    if (this.fill) {
      const take = Math.min(64 - this.fill, bytes.length);
      this.block.set(bytes.subarray(0, take), this.fill); this.fill += take; i = take;
      if (this.fill < 64) return this;
      this.#compress(this.block, 0); this.fill = 0;
    }
    for (; i + 64 <= bytes.length; i += 64) this.#compress(bytes, i);
    if (i < bytes.length) { this.block.set(bytes.subarray(i)); this.fill = bytes.length - i; }
    return this;
  }
  /* Every index below is within its array (a block of 64 at `o`, 64 words, 8 of state), so each `?? 0` and default
     never applies; they state that to the checker. */
  /**
   * @param {Uint8Array} b
   * @param {number} o
   * @returns {void}
   */
  #compress(b, o) {
    const w = this.w, h = this.h, rotr = (/** @type {number} */ x, /** @type {number} */ n) => (x >>> n) | (x << (32 - n));
    for (let i = 0; i < 16; i++) w[i] = ((b[o + 4 * i] ?? 0) << 24) | ((b[o + 4 * i + 1] ?? 0) << 16) | ((b[o + 4 * i + 2] ?? 0) << 8) | (b[o + 4 * i + 3] ?? 0);
    for (let i = 16; i < 64; i++) {
      const a = w[i - 15] ?? 0, c = w[i - 2] ?? 0;
      w[i] = ((w[i - 16] ?? 0) + (rotr(a, 7) ^ rotr(a, 18) ^ (a >>> 3)) + (w[i - 7] ?? 0) + (rotr(c, 17) ^ rotr(c, 19) ^ (c >>> 10))) | 0;
    }
    let [a = 0, bb = 0, c = 0, d = 0, e = 0, f = 0, g = 0, hh = 0] = h;
    for (let i = 0; i < 64; i++) {
      const t1 = (hh + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + (K256[i] ?? 0) + (w[i] ?? 0)) | 0;
      const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & bb) ^ (a & c) ^ (bb & c))) | 0;
      hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0;
    }
    h[0] = (h[0] ?? 0) + a; h[1] = (h[1] ?? 0) + bb; h[2] = (h[2] ?? 0) + c; h[3] = (h[3] ?? 0) + d;
    h[4] = (h[4] ?? 0) + e; h[5] = (h[5] ?? 0) + f; h[6] = (h[6] ?? 0) + g; h[7] = (h[7] ?? 0) + hh;
  }
  /**
   * Pads the message and hands back the digest; the hash takes nothing more after.
   * @returns {string} the digest in lower-case hexadecimal
   */
  hex() {
    const bits = this.length * 8, padLen = 1 + ((119 - (this.length % 64)) % 64 + 64) % 64 + 8, pad = new Uint8Array(padLen);
    pad[0] = 0x80;
    const view = new DataView(pad.buffer);
    view.setUint32(padLen - 8, Math.floor(bits / 2 ** 32)); view.setUint32(padLen - 4, bits >>> 0);
    this.update(pad);
    return [...this.h].map((x) => x.toString(16).padStart(8, "0")).join("");
  }
}
/* The hash of a byte stream, taken as the chunks arrive; the whole is never held. */
/**
 * @param {ReadableStream<Uint8Array>} stream
 * @returns {Promise<string>} the SHA-256 in lower-case hexadecimal
 */
async function hashStream(stream) {
  const sha = new Sha256(), reader = stream.getReader();
  for (let r = await reader.read(); !r.done; r = await reader.read()) sha.update(r.value);
  return sha.hex();
}
/* The hash of the `index.mjs` part of a multipart body arriving as a stream, or null when there is none: the delimiters are
   found in a window of the last few bytes, and the part's bytes go to the hash as they come (R38). A part the body ends
   inside is hashed as far as it goes. */
/**
 * @param {ReadableStream<Uint8Array>} stream
 * @param {string} boundary
 * @returns {Promise<string | null>} the SHA-256 in lower-case hexadecimal, or null
 */
async function hashPart(stream, boundary) {
  const delim = ascii("--" + boundary), next = new Uint8Array([...CRLF, ...delim]), reader = stream.getReader();
  let buf = new Uint8Array(0), state = "preamble";
  /** @type {Sha256 | null} */
  let sha = null;
  let done = false;
  const feed = (/** @type {number} */ n) => { if (sha) sha.update(buf.subarray(0, n)); };
  while (!done) {
    const r = await reader.read();
    if (r.done) break;
    const joined = new Uint8Array(buf.length + r.value.length);
    joined.set(buf); joined.set(r.value, buf.length); buf = joined;
    for (let again = true; again; ) {
      again = false;
      if (state === "preamble") {
        const at = find(buf, delim);
        if (at === -1) { buf = buf.subarray(Math.max(0, buf.length - delim.length + 1)); }
        else { buf = buf.subarray(at + delim.length); state = "head"; again = true; }
      } else if (state === "head") {
        if (buf.length >= 2 && buf[0] === 45 && buf[1] === 45) return null;
        const head = find(buf, HEADER_END);
        if (head === -1) { if (buf.length > 65536) return null; }
        else {
          const index = /name="index\.mjs"/.test(new TextDecoder().decode(buf.subarray(0, head)));
          buf = buf.subarray(head + HEADER_END.length); state = "body"; sha = index ? new Sha256() : null; again = true;
        }
      } else {
        const end = find(buf, next);
        if (end === -1) { const keep = next.length - 1; if (buf.length > keep) { feed(buf.length - keep); buf = buf.subarray(buf.length - keep); } }
        else if (sha) { feed(end); done = true; }
        else { buf = buf.subarray(end + CRLF.length); state = "preamble"; again = true; }
      }
    }
  }
  if (!done) { if (state !== "body") return null; feed(buf.length); }
  reader.cancel().catch(() => {});             /* not awaited: a cancel on a teed stream settles only when its twin is cancelled too */
  return sha ? sha.hex() : null;
}

/* `source` is the module as text, or already a Blob (a repository release, R33: made once, shared by every upload). */
/**
 * The form of a Worker module upload: the metadata as JSON, then the module.
 * @param {object} meta the upload's metadata, a plain object of JSON values
 * @param {string | Blob} source
 * @returns {FormData}
 */
function uploadForm(meta, source) {
  const fd = new FormData();
  fd.append("metadata", new Blob([JSON.stringify(meta)], { type: "application/json" }));
  fd.append("index.mjs", source instanceof Blob ? source : new Blob([source], { type: "application/javascript+module" }), "index.mjs");
  return fd;
}
export { hex, vcmp, relHeaders, b64url, rand, CRLF, HEADER_END, ascii, find, Sha256, hashStream, hashPart, uploadForm };
