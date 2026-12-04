/* D-536 — A READING CARRIES ITS OWN PROVENANCE, AND A RE-READ IS COMPARED WITH THE ONE BEFORE IT.
 *
 * BOB #33 RULED 2026-09-24 21:25Z, folded into `BIO_Content_Framework_v0_10.md` Part II §16
 * ("Reading provenance"): a reading carries its TIER, its PRODUCING MEMBER, the PAGES TRANSCRIBED and
 * a SHA-256 OF THE EXACT TEXT IT CLASSIFIED; a re-read is compared with the earlier one and a
 * disagreement is ATTRIBUTED ("tier 2 on pdf-worker returned different text for pages 3-4"); both
 * readings are kept and neither overwrites; a reading from before this landed reads provenance
 * UNDETERMINED, never inferred.
 *
 * THE MEASURED FAILURE IT MOVES (M-143): the same 332 documents escalated to the plane in two walks of
 * one sample and the classes of several moved, because tiers 2 and 3 did not return the same text
 * twice — and nothing in the record could say WHICH tier's text had changed, because a reading stated
 * only a document-level `text_tier` and the store replaced one reading with the next.
 *
 * TWO FUNCTIONS, both pure, so the acquire path, the read path's re-extraction and the store all use
 * ONE rule:
 *
 *   `readingProvenance`  — composed where the text is final, over the SAME flatten the content-type
 *                          reader classifies (`docprofile/readtext.mjs`'s `flattenText`), so the digest
 *                          is of the exact text classified and not of a second spelling of it.
 *   `compareProvenance`  — the attribution, run by the store when a reading of a capture arrives and an
 *                          earlier one is held.
 *
 * WHERE THE PER-PAGE TIER COMES FROM, IN ORDER, AND WHY THE CHAIN IS FIRST. §16 rules that THE CHAIN IS
 * THE AUTHORITY for a per-page question (D-284): each derivation step names the pages it covers. So a
 * page's tier is read off the chain when there is one — an `ai_transcription` step covering the page is tier 4
 * (R29: the AI's reading, naming its model), a `pixels` step covering the page is tier 3 (no tier-3 route is not an
 * engine over pixels), otherwise the covering `layer` step's own `tier`. Only when
 * no chain speaks for the page does the page's own `tier` stamp (the tier-2 merge's) answer, and only
 * after that the document's tier. A page nothing speaks for reads tier NULL, and says so. */

import { flattenText } from "../../../docprofile/readtext.mjs";
import { word, localize } from "../setup-words/index.mjs";

/** @typedef {{readonly [member: string]: unknown}} Fields a caller's value, read member by member */
/** @typedef {{tier: number | null, engine: string | null}} ChainTier what the chain says of one page: its tier and engine */
/**
 * One producer of a reading's text: the tier, the member that produced it (and the plane's version), the engine, and the
 * pages it is credited with, or null for text with no page grain (R18).
 * @typedef {{tier: number | null, member: string | null, version?: string, engine?: string, pages: number[] | null}} Producer
 */
/** @typedef {{tier: number | null, member: string | null}} PageProducer one of a page's several producers (D-635) */
/**
 * One page of a reading's provenance: its tier and member, its characters and digest, and, where two parts made it, both
 * producers (R18).
 * @typedef {{page: number, tier: number | null, member: string | null, chars: number, text_sha256: string | null,
 *            producers?: PageProducer[]}} PageProvenance
 */
/**
 * A reading's provenance (R18): the scheme, the document's tier and container, the digest and length of the text classified,
 * which shape gave it, the producers, the pages or why there are none, why the digest is null where it is, and, for a
 * reading read in ranges, what the digest covers (R40, `text_scope`).
 * @typedef {{scheme: string, text_tier: number | null, container: string | null, text_sha256: string | null, text_chars: number,
 *            text_from: unknown, producers: Producer[], pages: PageProvenance[] | null, pages_why: string | null, why?: string,
 *            text_scope?: {pages: number[]} | {bytes: number[], of: number}}} Provenance
 */
/** @typedef {{tier: number | null, member: string | null, producers?: PageProducer[]}} ChangedSide one side of a changed group */
/** @typedef {{before: ChangedSide | null, now: ChangedSide | null, pages: number[]}} ChangedGroup pages grouped by who read them before and now */
/**
 * What `compareProvenance` answers (R19).
 * @typedef {{state: "undetermined" | "no_text" | "agrees", says: string} | {state: "differs", says: string, changed: ChangedGroup[]}} Comparison
 */

/** @param {unknown} v @returns {v is Fields} */
const isFields = (v) => !!v && typeof v === "object";
/** `Array.isArray`, narrowing to a list of unknown values rather than of `any`. @param {unknown} v @returns {v is unknown[]} */
const isList = (v) => Array.isArray(v);

/** @type {string} the scheme every reading's provenance names (R18) */
export const PROVENANCE_SCHEME = "reading-provenance/1";

/* WHICH MEMBER PRODUCES EACH TIER, as the plane wires it (§16's three-tier table). A table and not a
   guess: tier 2 is reached only through the `PDF_WORKER` binding and tier 3 only through `OCR_WORKER`,
   and tier 1 runs inside the plane. A tier this table does not name reads member NULL: tier 4 (R29), the AI's
   reading, is reached through no member of the fleet, and is named by its model (`engine`) instead. */
/** @type {{readonly [tier: number]: string}} */
export const TIER_MEMBERS = { 1: "plane", 2: "pdf-worker", 3: "ocr-worker" };
Object.freeze(TIER_MEMBERS);

/* A whole book's text is hashed in slices through an incremental SHA-256, so the hash never holds a second copy of it
   (an encode of 13.6 million characters is 27-40 MB); the digest is the same as `crypto.subtle`'s over the UTF-8 of `s`. */
const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01,
  0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc,
  0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
  0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08,
  0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]);
/* G82 (fix round 7): the object's one thread is given back between the slices of a big digest, so a cheap read waits for a slice, not for
   the book. A real macrotask turn (a timer), not a resolved promise, which gives nothing back. */
/** @returns {Promise<void>} */
export const yieldNow = () => new Promise((r) => setTimeout(() => r(), 0));
/** @returns {{feed: (bytes: Uint8Array) => void, end: () => string}} */
function sha256Core() {
  const h = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
  const w = new Uint32Array(64), block = new Uint8Array(64);
  let fill = 0, total = 0;
  /** @param {number} x @param {number} n @returns {number} */
  const rotr = (x, n) => (x >>> n) | (x << (32 - n));
  /** @param {Uint8Array} b */
  const compress = (b) => {
    /* Every index below is within its array, so `?? 0` never answers: it only says so to the checker. */
    for (let i = 0; i < 16; i++) w[i] = ((b[4 * i] ?? 0) << 24) | ((b[4 * i + 1] ?? 0) << 16) | ((b[4 * i + 2] ?? 0) << 8) | (b[4 * i + 3] ?? 0);
    for (let i = 16; i < 64; i++) {
      const w15 = w[i - 15] ?? 0, w2 = w[i - 2] ?? 0;
      const s0 = rotr(w15, 7) ^ rotr(w15, 18) ^ (w15 >>> 3);
      const s1 = rotr(w2, 17) ^ rotr(w2, 19) ^ (w2 >>> 10);
      w[i] = ((w[i - 16] ?? 0) + s0 + (w[i - 7] ?? 0) + s1) | 0;
    }
    let a = h[0] ?? 0, b2 = h[1] ?? 0, c = h[2] ?? 0, d = h[3] ?? 0, e = h[4] ?? 0, f = h[5] ?? 0, g = h[6] ?? 0, hh = h[7] ?? 0;
    for (let i = 0; i < 64; i++) {
      const t1 = (hh + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + (K[i] ?? 0) + (w[i] ?? 0)) | 0;
      const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b2) ^ (a & c) ^ (b2 & c))) | 0;
      hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b2; b2 = a; a = (t1 + t2) | 0;
    }
    h[0] = (h[0] ?? 0) + a; h[1] = (h[1] ?? 0) + b2; h[2] = (h[2] ?? 0) + c; h[3] = (h[3] ?? 0) + d;
    h[4] = (h[4] ?? 0) + e; h[5] = (h[5] ?? 0) + f; h[6] = (h[6] ?? 0) + g; h[7] = (h[7] ?? 0) + hh;
  };
  /** @param {Uint8Array} bytes */
  const feed = (bytes) => {
    total += bytes.length;
    let i = 0;
    if (fill) {
      while (i < bytes.length && fill < 64) block[fill++] = bytes[i++] ?? 0;
      if (fill === 64) { compress(block); fill = 0; }
    }
    for (; i + 64 <= bytes.length; i += 64) compress(bytes.subarray(i, i + 64));
    while (i < bytes.length) block[fill++] = bytes[i++] ?? 0;
  };
  const end = () => {
    block[fill++] = 0x80;
    if (fill > 56) { block.fill(0, fill); compress(block); fill = 0; }
    block.fill(0, fill);
    const bits = total * 8;
    new DataView(block.buffer).setUint32(56, Math.floor(bits / 2 ** 32));
    new DataView(block.buffer).setUint32(60, bits >>> 0);
    compress(block);
    return [...h].map((x) => (x >>> 0).toString(16).padStart(8, "0")).join("");
  };
  return { feed, end };
}
/** @param {Iterable<Uint8Array, unknown, undefined>} chunks @returns {string} */
function sha256Stream(chunks) {
  const core = sha256Core();
  for (const c of chunks) core.feed(c);
  return core.end();
}
/** @param {Iterable<Uint8Array, unknown, undefined>} chunks @returns {Promise<string>} */
async function sha256StreamYielding(chunks) {
  const core = sha256Core();
  for (const c of chunks) { core.feed(c); await yieldNow(); }
  return core.end();
}
const SLICE = 256 * 1024;
/** @param {string} s @returns {Generator<Uint8Array, void, void>} */
function* utf8Slices(s) {
  const enc = new TextEncoder();
  for (let at = 0; at < s.length;) {
    let end = Math.min(s.length, at + SLICE);
    /* never cut a surrogate pair */
    if (end < s.length && (s.charCodeAt(end - 1) & 0xfc00) === 0xd800) end++;
    yield enc.encode(s.slice(at, end));
    at = end;
  }
}
/**
 * The SHA-256 of the UTF-8 of `s`, in hex; a text over 4 MiB is hashed in slices, given back between them when `yielding`.
 * @param {string} s
 * @param {boolean} [yielding]
 * @returns {Promise<string>}
 */
export async function sha256Hex(s, yielding = false) {
  if (s.length > 4 * 1024 * 1024) return yielding ? sha256StreamYielding(utf8Slices(s)) : sha256Stream(utf8Slices(s));
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
/** @param {string} s @returns {string} the SHA-256 of the UTF-8 of `s`, in hex, hashed in slices */
export const sha256HexStreamed = (s) => sha256Stream(utf8Slices(s));

/* A step's pages, or "all" for an unscoped step (mergedChain's own shape: a derivation step of a MIXED
   document carries `extent: {kind:"pages", pages}`; one of an unmixed document carries none). */
/** @param {Fields} s @returns {Set<number> | "all"} */
function stepPages(s) {
  const e = s.extent;
  if (isFields(e) && e.kind === "pages" && isList(e.pages))
    return new Set(e.pages.flatMap((x) => (typeof x === "number" && Number.isInteger(x) ? [x] : [])));
  return "all";
}
/** @param {Set<number> | "all"} pages @param {number} p @returns {boolean} */
const covers = (pages, p) => pages === "all" || pages.has(p);

/* D-635: the part a step belongs to. `mergedChain` stamps `extent.part` when two parts share a page;
   otherwise the parts partition the pages and a part is named by its page list. */
/** @param {Fields} s @returns {string} */
function partOf(s) {
  const e = s.extent;
  if (isFields(e) && Number.isInteger(e.part)) return `#${e.part}`;
  return isFields(e) && isList(e.pages) ? e.pages.join(",") : "all";
}

/* The chain's answers for one page, one per PART that covers it, in chain order: `[{tier, engine}]`, empty
   when no step speaks for it. Within a part the steps are a sequence, so a `pixels` step outranks the
   `layer` step before it. D-635 (BOB #35, 06:25Z): a page whose folio decoded is listed in the layer part
   AND the engine's part, because its text is the folio followed by the transcription. It then has TWO
   producers, and both are named. Before D-635 the parts partitioned the pages, and this answered one. */
/** @param {unknown} chain @param {number} page @returns {ChainTier[]} */
function chainTiersOf(chain, page) {
  if (!isList(chain)) return [];
  /** @type {Map<string, {layer: ChainTier | null, pixels: ChainTier | null, ai: ChainTier | null}>} */
  const byPart = new Map([]);
  for (let i = 0; i < chain.length; i++) {
    const s = chain[i];
    if (!isFields(s)) continue;
    const pages = stepPages(s);
    if (!covers(pages, page)) continue;
    const key = partOf(s);
    const had = byPart.get(key) || { layer: null, pixels: null, ai: null };
    if (s.step === "ai_transcription") {
      /* R29 (T41; text-chain R104): the AI read these pixels. Its kind is tier 4 (`STEP_KINDS`), above the OCR
         engine's rung, and its engine is the model the step names. It outranks the `pixels` step before it, which
         would otherwise read as tier 3's. */
      had.ai = { tier: 4, engine: typeof s.engine === "string" && s.engine
        ? `${s.engine}${s.version ? ` ${s.version}` : ""}` : null };
    } else if (s.step === "pixels") {
      /* The engine is the `ocr` step that READ these pixels — the next step in the same part. */
      const next = chain[i + 1];
      had.pixels = { tier: 3, engine: isFields(next) && next.step === "ocr" && typeof next.engine === "string"
        ? `${next.engine}${next.version ? ` ${next.version}` : ""}` : null };
    } else if (s.step === "layer") {
      had.layer = { tier: typeof s.tier === "number" && Number.isInteger(s.tier) ? s.tier : null, engine: null };
    }
    byPart.set(key, had);
  }
  return [...byPart.values()].flatMap((h) => { const t = h.ai || h.pixels || h.layer; return t ? [t] : []; });
}
/* The chain's answer for one page: `{tier, engine}` or null when no step speaks for it. A page with two
   producers (D-635) answers the LAST, the tier its text was last extended by; `chainTiersOf` names both. */
/** @param {unknown} chain @param {number} page @returns {ChainTier | null} */
function chainTierOf(chain, page) {
  const all = chainTiersOf(chain, page);
  return all[all.length - 1] ?? null;
}

/**
 * The provenance of ONE reading.
 *
 * @param {object} [a]
 * @param {unknown} [a.text]   the I2 text the content-type reader was handed (or null: none)
 * @param {unknown} [a.chain]  the reading's `text_source` chain
 * @param {unknown} [a.tier]   the reading's document-level `text_tier`
 * @param {unknown} [a.container]  the format key
 * @param {unknown} [a.planeVersion]  the plane's VERSION binding, which names tier 1's producer
 * @param {unknown} [a.member]  the producer to name when the text is on NO tier of the ladder —
 *                              an HTML page's text, read at intake in the plane
 * @param {unknown} [a.textFrom]  the shape to name when the text was handed without its joined `document`
 * @param {boolean} [a.yielding]  a big text's digest gives the turn back between its slices (G82: a read in pieces); false keeps
 *                                it one stretch and the caller's memory as R36 holds it
 * @returns {Promise<Provenance>}
 */
export async function readingProvenance({ text = null, chain = null, tier = null, container = null,
                                          planeVersion = null, member: offLadder = null, textFrom = null, yielding = false } = {}) {
  /** @type {Provenance} */
  const out = { scheme: PROVENANCE_SCHEME, text_tier: typeof tier === "number" && Number.isInteger(tier) ? tier : null,
                container: typeof container === "string" ? container : null,
                text_sha256: null, text_chars: 0, text_from: null,
                producers: [], pages: null, pages_why: null };
  if (text == null) {
    out.why = word("reading-pipeline.why.text_surface_answered");
    out.pages_why = out.why;
    return out;
  }
  const flat = flattenText(text);
  /* `textFrom`: the text was handed without its joined `document` (the reading's memory), which is the pages' own join. */
  out.text_from = textFrom && flat.source === "pages" ? textFrom : flat.source;
  out.text_chars = flat.text.length;
  /* AN EMPTY TEXT IS NOT DIGESTED. Two empty strings agree on nothing (`CLAUDE.md` §5), so a digest of
     one would let two readings that read NOTHING compare as agreeing. */
  out.text_sha256 = flat.text.length ? await sha256Hex(flat.text, yielding) : null;
  /* R18: null for empty text says why, as it does for absent text. */
  if (!flat.text.length) out.why = word("reading-pipeline.why.text_document_yielded");
  /** @type {Map<string, Producer>} */
  const byKey = new Map([]);
  /** @param {number | null} t @param {string | null} engine @param {number | null} page @param {string | null} [fallback] */
  const credit = (t, engine, page, fallback = null) => {
    const member = t == null ? fallback : (TIER_MEMBERS[t] ?? null);
    const key = `${t}|${member}|${engine || ""}`;
    let held = byKey.get(key);
    if (!held) {
      /* the members in the order they always had: tier, member, version (the plane's, where it has one), engine, pages */
      const version = member === "plane" && planeVersion ? String(planeVersion) : null;
      if (version !== null && engine) held = { tier: t, member, version, engine, pages: page == null ? null : [] };
      else if (version !== null) held = { tier: t, member, version, pages: page == null ? null : [] };
      else if (engine) held = { tier: t, member, engine, pages: page == null ? null : [] };
      else held = { tier: t, member, pages: page == null ? null : [] };
      byKey.set(key, held);
    }
    if (page != null && held.pages) held.pages.push(page);
  };
  /** @type {unknown[] | null} */
  const pages = (isFields(text) && isList(text.pages)) ? text.pages : null;
  /** @param {unknown} p @returns {p is Fields & {page: number}} */
  const numbered = (p) => isFields(p) && typeof p.page === "number" && Number.isInteger(p.page);
  if (pages && pages.some(numbered)) {
    out.pages = [];
    for (const p of pages) {
      if (!numbered(p)) continue;
      const fromChain = chainTierOf(chain, p.page);
      const t = fromChain && fromChain.tier != null ? fromChain.tier
        : typeof p.tier === "number" && Number.isInteger(p.tier) ? p.tier
        : out.text_tier;
      const pt = typeof p.text === "string" ? p.text : "";
      /* D-635: every producer of a page listed in two parts, in chain order. `tier` and `member` stay the
         last one's, so a page with one producer reads exactly as before; `producers` is added only when
         there are two or more. */
      const several = chainTiersOf(chain, p.page).flatMap((c) => (c.tier != null ? [{ tier: c.tier, engine: c.engine }] : []));
      /** @type {PageProvenance} */
      const entry = { page: p.page, tier: t, member: t == null ? null : (TIER_MEMBERS[t] ?? null),
                      chars: pt.length, text_sha256: pt.length ? await sha256Hex(pt, yielding) : null };
      if (several.length > 1)
        entry.producers = several.map((c) => ({ tier: c.tier, member: TIER_MEMBERS[c.tier] ?? null }));
      out.pages.push(entry);
      /* THE PAGES TRANSCRIBED are the pages that carry text; a page read to nothing is listed on
         `pages` with its tier and no digest, and is not credited to a producer as transcribed. */
      if (pt.length) {
        if (several.length > 1) for (const c of several) credit(c.tier, c.engine, p.page);
        else credit(t, fromChain ? fromChain.engine : null, p.page);
      }
    }
  } else {
    /* NO PAGE GRAIN — an office container, a bare string. The whole text is one producer's, and which
       part of it changed on a re-read is not said, rather than guessed. */
    out.pages_why = word("reading-pipeline.text_carries_per");
    const c = chainTierOf(chain, -1);
    if (flat.text.length) credit(c && c.tier != null ? c.tier : out.text_tier, c ? c.engine : null, null,
           typeof offLadder === "string" && offLadder ? offLadder : null);
  }
  out.producers = [...byKey.values()];
  return out;
}

/* "page 3", "pages 3-4", "pages 1, 3-4" — 1-based, as a reader counts, from I2's 0-based indices. */
/** @param {readonly unknown[]} list 0-based page indices; anything not an integer is skipped @returns {string} */
export function describePages(list) {
  const ps = [...new Set(list.flatMap((v) => (typeof v === "number" && Number.isInteger(v) ? [v] : [])))].sort((a, b) => a - b).map((p) => p + 1);
  if (!ps.length) return "no page";
  /** @type {[number, number][]} */
  const runs = [];
  for (const p of ps) {
    const r = runs[runs.length - 1];
    if (r && p === r[1] + 1) r[1] = p; else runs.push([p, p]);
  }
  return `${ps.length === 1 ? "page" : "pages"} ${runs.map(([a, b]) => (a === b ? `${a}` : `${a}-${b}`)).join(", ")}`;
}

/** @param {number | null} t @param {string | null} m @returns {string} */
const who = (t, m) => (t == null ? word("reading-pipeline.undetermined_tier") : `tier ${t} on ${m || "an unnamed member"}`);
/* D-635: a page with two producers is named by both, so a changed page is never attributed to one of them. */
/** @param {ChangedSide} p @returns {string} */
const whoOf = (p) => (Array.isArray(p.producers) && p.producers.length > 1
  ? p.producers.map((q) => who(q.tier, q.member)).join(" and ") : who(p.tier, p.member));
/** @param {unknown} p @returns {p is Provenance} */
const isProv = (p) => isFields(p) && p.scheme === PROVENANCE_SCHEME;

/**
 * Compare a re-read with the reading before it and ATTRIBUTE any difference.
 *
 * Returns `{state, says, changed?}` where `state` is one of
 *   `agrees`        — the same text was classified (by digest);
 *   `differs`       — it was not, and `changed[]` says which pages, by which producer before and now;
 *   `undetermined`  — one side carries no provenance (a reading from before D-536), so which tier's text
 *                     changed CANNOT be said, and is not inferred from `text_tier` or from the chain;
 *   `no_text`       — neither reading classified any text, so there is nothing to compare.
 * @param {unknown} prior the earlier reading's provenance
 * @param {unknown} next this reading's provenance
 * @returns {Comparison}
 */
export function compareProvenance(prior, next) {
  if (!isProv(prior) || !isProv(next)) {
    const which = !isProv(prior) && !isProv(next) ? word("reading-pipeline.reading_carries") :
      !isProv(prior) ? word("reading-pipeline.earlier_reading_carries") : word("reading-pipeline.this_reading_carries");
    return { state: "undetermined",
             says: localize("reading-pipeline.readingprov.which_no_reading_provenance_it", "{which} no reading provenance (it was written before D-536, or by a caller that did not carry it), so whether the text changed, and which tier's, is UNDETERMINED — it is not inferred from the document-level tier or from the chain", { which: String(which) }) };
  }
  if (prior.text_sha256 == null && next.text_sha256 == null)
    return { state: "no_text", says: word("reading-pipeline.says.reading_classified_text") };
  if (prior.text_sha256 === next.text_sha256)
    return { state: "agrees", says: word("reading-pipeline.says.read_classified_text") };
  if (!Array.isArray(prior.pages) || !Array.isArray(next.pages)) {
    const pp = (prior.producers || []).map((p) => who(p.tier, p.member)).join(" and ") || who(prior.text_tier, null);
    const np = (next.producers || []).map((p) => who(p.tier, p.member)).join(" and ") || who(next.text_tier, null);
    return { state: "differs", changed: [],
             says: word("reading-pipeline.says.read_classified_different", { pp: String(pp), np: String(np) }) };
  }
  const before = new Map(prior.pages.map(/** @returns {[number, PageProvenance]} */ (p) => [p.page, p]));
  const after = new Map(next.pages.map(/** @returns {[number, PageProvenance]} */ (p) => [p.page, p]));
  const all = [...new Set([...before.keys(), ...after.keys()])].sort((a, b) => a - b);
  /** @type {Map<string, ChangedGroup>} */
  const groups = new Map([]);
  for (const pg of all) {
    const a = before.get(pg) || null, b = after.get(pg) || null;
    if (a && b && a.text_sha256 === b.text_sha256) continue;
    const key = `${a ? whoOf(a) : "-"}|${b ? whoOf(b) : "-"}`;
    /** @param {PageProvenance} x @returns {ChangedSide} */
    const side = (x) => {
      if (Array.isArray(x.producers) && x.producers.length > 1) return { tier: x.tier, member: x.member, producers: x.producers };
      return { tier: x.tier, member: x.member };
    };
    let g = groups.get(key);
    if (!g) { g = { before: a ? side(a) : null, now: b ? side(b) : null, pages: [] }; groups.set(key, g); }
    g.pages.push(pg);
  }
  const changed = [...groups.values()];
  if (!changed.length)
    return { state: "differs", changed,
             says: word("reading-pipeline.says.read_classified_different_text") };
  const says = changed.map((g) => {
    const pgs = describePages(g.pages);
    /* A group has a page read before, or now, or both: it is made only for a page one side holds. */
    const { before, now } = g;
    if (!before) return now ? word("reading-pipeline.returned_earlier_reading", { now: String(whoOf(now)), pgs: String(pgs) }) : "";
    if (!now) return word("reading-pipeline.earlier_reading_reading", { pgs: String(pgs), before: String(whoOf(before)) });
    if (whoOf(before) === whoOf(now))
      return word("reading-pipeline.returned_different_text", { now: String(whoOf(now)), pgs: String(pgs) });
    return word("reading-pipeline.read_text_differs", { pgs: String(pgs), pages: String(g.pages.length === 1 ? "was" : "were"), before: String(whoOf(before)), now: String(whoOf(now)) });
  }).join("; ");
  return { state: "differs", changed, says };
}
