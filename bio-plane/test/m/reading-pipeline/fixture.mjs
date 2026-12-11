/* reading-pipeline's test fixture: an evidence bucket (the R2 binding's shape) handed to `read` as record-core's
   `evidenceStore()` hands it (the digest under the evidence prefix), scripted fleet members (PDF_WORKER, OCR_WORKER),
   a live-calibration callback behaving as calibration's R10 states it, the jurisdiction view a caller composes
   (`extraction` R18: `jurisdictions.combine` of the instance's profiles, the empty view when it names none), format
   entries swapped in for a test, and helpers that build capture documents in the shape capture's acquire answer
   carries. `fresh().read(document, {env, storeName})` calls this module's `read` directly with all of them (R24). */
import { createHash } from "node:crypto";
import { read } from "../../../src/reading-pipeline/index.mjs";
import { registerFormat, unregisterFormat, getFormat } from "../../../src/formats.mjs";
import { combine } from "../../../../jurisdictions/index.mjs";
/** @import { ReadDocument, ReadStore, ReadAnswer, ReadEnv, MemberCall, I2Text, I2Marker } from '../../../src/reading-pipeline/index.mjs' */
/** @import { Detection, EntrySlot } from '../../../src/formats.mjs' */
/** @import { View } from '../../../../jurisdictions/types.mjs' */

/** @typedef {{offset: number, length: number}} ByteRange a range of an object's bytes, as the R2 binding takes and states it */
/** @typedef {{range?: ByteRange | null | undefined}} BucketGetOptions what the bucket's `get` is asked with */
/**
 * @typedef {object} BucketObject an object the bucket hands out: its key, its whole size, the bytes given when a range was asked, and its bytes
 * @property {string} key
 * @property {number} size
 * @property {ByteRange} [range]
 * @property {() => Promise<ArrayBuffer>} arrayBuffer
 */
/** @typedef {[op: string, key: string, range?: ByteRange]} BucketCall one call the bucket recorded: `["head", key]`, `["get", key]`, `["get", key, range]` or `["put", key]` */
/**
 * @typedef {object} Bucket the evidence bucket stand-in (the R2 binding's shape), recording every call
 * @property {BucketCall[]} calls
 * @property {Map<string, Uint8Array>} held
 * @property {number} served the bytes every `get` handed out (G68)
 * @property {(k: string) => Promise<{key: string, size: number} | null>} head
 * @property {(k: string, options?: BucketGetOptions | null) => Promise<BucketObject | null>} get
 * @property {(k: string, bytes: ArrayLike<number> | ArrayBuffer) => Promise<{key: string}>} put
 */
/**
 * @typedef {ReadStore & {head: (digest: unknown) => Promise<{key: string, size: number} | null>,
 *   put: (digest: unknown, bytes: Uint8Array) => Promise<unknown>}} EvidenceStandIn the store `read` is handed in
 *   these tests: the members `read` calls, its `head` always there (the bucket's), and the `put` record-core's store also has
 */
/**
 * @typedef {object} LiveRow a live calibration the stand-in holds (calibration's R10 answer, as the tests write it)
 * @property {string} engine
 * @property {string} version
 * @property {string} [calibration_id]
 * @property {string} [at]
 * @property {string} [cap]
 * @property {string} [measured_by]
 */
/** @typedef {{engine: string, version: string}} CalibrationAsked what `liveCalibration` is asked */
/**
 * @typedef {object} CalibrationStandIn calibration's R10 (`liveCalibration`) over an in-memory list, every question recorded
 * @property {LiveRow[]} live
 * @property {CalibrationAsked[]} asked
 * @property {(asked: CalibrationAsked) => LiveRow | null} liveCalibration
 */
/** @typedef {ReadEnv & {readonly VERSION?: string}} WorldEnv the bindings a test world reads with, and the plane's version when it names one */
/**
 * @typedef {object} WorldReadOptions what a world's `read` is handed beside the document
 * @property {string} [storeName]
 * @property {WorldEnv | null} [env]
 * @property {string | null} [cursor] R40: a read in pieces (null: the first piece), handed to `read` as it is
 * @property {number} [unitsBudget] R37, R40: the bytes a piece's units may spend
 * @property {number} [maxUnits] R40: the most units a piece holds
 */
/**
 * @typedef {object} World a caller's world: the evidence, the bindings, the calibration and the profiles the view is combined from
 * @property {Bucket | null} evidence
 * @property {WorldEnv} env
 * @property {CalibrationStandIn | null} cal
 * @property {string[] | null} profiles
 * @property {() => View | undefined} view
 * @property {(document: ReadDocument | null, options?: WorldReadOptions) => Promise<ReadAnswer>} read
 */
/**
 * @typedef {object} FreshOptions what a world is made with
 * @property {Bucket | null} [evidence]
 * @property {WorldEnv} [env]
 * @property {CalibrationStandIn | null} [cal]
 * @property {string[] | null} [profiles]
 */
/**
 * @typedef {object} DocOptions what a capture document is made of
 * @property {string} [digest]
 * @property {number} [bytes]
 * @property {string} [ct]
 * @property {string} [format]
 * @property {boolean} [fromText]
 * @property {string} [locator]
 * @property {string} [retrieved]
 * @property {unknown} [parts] the capture's parts, as a test writes them (read by `read` member by member)
 * @property {unknown} [chain] the provenance chain, as a test writes it
 * @property {ReadonlyArray<readonly string[]> | null} [headers]
 */
/**
 * @typedef {object} MemberAsk what this module's reading sends a fleet member (R2: this module's own message): the capture, the store,
 *   the pages asked of the OCR member, and the range asked of the PDF member
 * @property {string} [capture_sha]
 * @property {string} [store]
 * @property {number[]} [pages]
 * @property {number} [from]
 * @property {number} [count]
 */
/** @typedef {{readonly body?: unknown, readonly status?: number, readonly [member: string]: unknown}} MemberReply a scripted answer: its body (or itself) and its status */
/** @typedef {(body: MemberAsk, n: number) => MemberReply | Error | Promise<MemberReply | Error>} MemberScript how a scripted member answers its `n`th call */
/**
 * @typedef {object} ScriptedMember a scripted fleet member, every call recorded
 * @property {{url: string, body: MemberAsk}[]} calls
 * @property {(url: string, init: MemberCall) => Promise<Response>} fetch
 */
/**
 * @typedef {{
 *   readonly format: string,
 *   readonly detect?: (bytes: unknown, contentType: unknown) => Detection | null,
 *   readonly parts?: EntrySlot | null | undefined,
 *   readonly structure?: EntrySlot | null | undefined,
 *   readonly text?: EntrySlot | null | undefined,
 *   readonly [member: string]: unknown
 * }} EntryOverride a format entry swapped in for a test: its format, the slots it fills (the rest null), and members of its own
 *   beside them (a `dialect`, a `cellsIn`), which the registry holds unread
 */
/**
 * @typedef {object} I2PageIn a page `i2` is handed
 * @property {number} page
 * @property {string} [text]
 * @property {I2Marker[]} [undetermined]
 */
/**
 * @typedef {{readonly page: number, readonly reason: string, readonly font: null, readonly codes: null, readonly count: number,
 *   readonly [member: string]: unknown}} PageMarker a marker of a page's undetermined text (`noText`, `folio`): an `I2Marker`
 */
/**
 * @typedef {{readonly page: number, readonly reason: string, readonly font: null, readonly codes: string, readonly count: number,
 *   readonly rect: number[], readonly area_share: number, readonly [member: string]: unknown}} ImageMarker an `image_unread`
 *   marker of a page (`unreadImage`): an `I2Marker`
 */
/**
 * @typedef {object} OcrRegion one region of a scripted OCR answer
 * @property {string} text
 * @property {{kind: string, ref: string, page: number, rect: number[]}} source
 * @property {string} confidence
 */
/**
 * @typedef {{readonly ok: true, readonly engine: string, readonly version: string, readonly cap: string, readonly measured_by: string,
 *   readonly confidence_floor: number | null, readonly pages: {page: number, regions: OcrRegion[]}[],
 *   readonly body?: unknown, readonly status?: number, readonly [member: string]: unknown}} OcrAnswer an OCR member answer for
 *   some pages, one region each (`ocrAnswer`): a `MemberReply` that is its own body, with no status of its own
 */
/**
 * @typedef {object} OcrAnswerOptions how `ocrAnswer` is made
 * @property {string} [engine]
 * @property {string} [version]
 * @property {string} [cap]
 * @property {string} [measured_by]
 * @property {number | null} [floor]
 * @property {(page: number) => string} [text]
 */

/** @type {(b: string | Uint8Array) => string} the SHA-256 of text or bytes, in hex */
export const sha = (b) => createHash("sha256").update(typeof b === "string" ? Buffer.from(b) : Buffer.from(b)).digest("hex");
/** @type {string} */
export const EVIDENCE_PREFIX = "bio/captures/";

/* An evidence bucket stand-in (the R2 binding's shape), recording every call. A `get` with a `range` answers those bytes alone,
   as the R2 binding does (the object's `size` is still the whole object's, its `range` the bytes given), and `served` counts the
   bytes every `get` handed out (G68: what a tick transfers). */
/** @returns {Bucket} */
export function bucket() {
  /** @type {Map<string, Uint8Array>} */
  const held = new Map(/** @type {[string, Uint8Array][]} */ ([]));
  /** @type {BucketCall[]} */
  const calls = [];
  /** @type {(k: string, b: Uint8Array, range: ByteRange | null) => BucketObject} */
  const obj = (k, b, range) => {
    const at = range ? Math.min(range.offset, b.length) : 0, end = range ? Math.min(b.length, range.offset + range.length) : b.length;
    self.served += end - at;
    return { key: k, size: b.length, ...(range ? { range: { offset: at, length: end - at } } : undefined),
      arrayBuffer: async () => b.buffer.slice(b.byteOffset + at, b.byteOffset + end) };
  };
  /** @type {Bucket} */
  const self = { calls, held, served: 0,
    async head(k) { calls.push(["head", k]); const b = held.get(k); return b !== undefined ? { key: k, size: b.length } : null; },
    async get(k, options) {
      const range = options && options.range ? options.range : null;
      calls.push(range ? ["get", k, range] : ["get", k]);
      const b = held.get(k);
      return b !== undefined ? obj(k, b, range) : null;
    },
    async put(k, bytes) { calls.push(["put", k]); held.set(k, new Uint8Array(bytes)); return { key: k }; },
  };
  return self;
}
/* The store `read` is handed: record-core's `evidenceStore()` over the bucket, keyed by digest under the prefix. */
/** @type {(b?: Bucket | null) => EvidenceStandIn | null} */
export const evidenceStore = (b) => (b ? { head: (d) => b.head(`${EVIDENCE_PREFIX}${d}`),
                                          get: (d, options) => b.get(`${EVIDENCE_PREFIX}${d}`, /** @type {BucketGetOptions | null | undefined} the range this module's own reading asks its store (R2: its own channel) */ (options)),
                                          put: (d, bytes) => b.put(`${EVIDENCE_PREFIX}${d}`, bytes) } : null);

/* calibration's R10 (`liveCalibration`) over an in-memory list, every question recorded. */
/**
 * @param {{live?: LiveRow[], throws?: boolean}} [options]
 * @returns {CalibrationStandIn}
 */
export function calibration({ live = [], throws = false } = {}) {
  return {
    live, asked: [],
    liveCalibration({ engine, version }) {
      this.asked.push({ engine, version });
      if (throws) throw new Error("calibration store unreadable");
      return live.find((c) => c.engine === engine && c.version === version) || null;
    },
  };
}

/* A caller's world: the evidence, the bindings, the calibration and the profiles the view is combined from. */
/**
 * @param {FreshOptions} [options]
 * @returns {World}
 */
export function fresh({ evidence = bucket(), env = {}, cal = calibration(), profiles = null } = {}) {
  /** @type {World} */
  const w = { evidence, env, cal, profiles,
    view: () => {
      const c = Array.isArray(w.profiles) ? combine(w.profiles) : null;
      return c && c.ok ? c.view : combine([]).view;
    },
    read: (document, { storeName = "bio", env: e = null, cursor, unitsBudget, maxUnits } = {}) => {
      /** @type {WorldEnv} */
      const en = e || w.env || {};
      const wc = w.cal;
      return read(document, { evidence: evidenceStore(w.evidence), env: en, storeName, view: w.view(),
                              planeVersion: en.VERSION || null,
                              liveCalibration: wc ? (q) => wc.liveCalibration(q) : null,
                              /* a read in pieces only where the test asks for one (R40): a whole read hands none of the three */
                              ...(cursor !== undefined ? { cursor } : undefined),
                              ...(unitsBudget !== undefined ? { unitsBudget } : undefined),
                              ...(maxUnits !== undefined ? { maxUnits } : undefined) });
    },
  };
  return w;
}

/* Holds bytes in the bucket under the digest key record-core fixes, and answers the digest. */
/**
 * @param {Bucket} b
 * @param {string | Uint8Array} bytes
 * @returns {Promise<string>}
 */
export async function hold(b, bytes) {
  const u8 = typeof bytes === "string" ? new TextEncoder().encode(bytes) : bytes;
  const d = sha(u8);
  await b.put(`${EVIDENCE_PREFIX}${d}`, u8);
  return d;
}

/* A capture document in the shape capture's acquire answer carries it. */
/**
 * @param {DocOptions} [options]
 * @returns {ReadDocument}
 */
export function doc({ digest, bytes = 0, ct = "text/html", format = "html", fromText = false, locator = "https://a.example/x",
                      retrieved = "2026-09-27T00:00:00Z", parts = null, chain = null, headers = [["content-type", ct]] } = {}) {
  return /** @type {ReadDocument} capture's document: the members `read` reads, beside the file and the jurisdiction view it does not */ ({
    file: "snapshots/x", locator, retrieved,
    profile: { profiled_from_text: fromText, format: { format, confidence: "certain", signals: [] }, jurisdiction_view: null },
    provenance_chain: chain || [{ who: "instance t", asserts: "served", via: "direct", bound: false }],
    capture: { sha256: digest, bytes, content_type: ct, transport: { http_headers: headers } },
    ...(parts ? /** @type {ReadDocument} the capture's parts */ ({ parts }) : undefined),
  });
}

/* The pdf-worker member's `POST /structure` answer as the member writes it (pdf-worker R6, R7, R9, R42), which its reader
   `readStructureAnswer` reads: the range read (`pages` the document's total, `from` its first page, `count` its pages), the
   member's notes, the tier and the text. A marker in the text is `{page, reason, font, codes, count}`, all the member writes. */
/**
 * @param {{readonly pages: readonly unknown[]}} text the text the member read
 * @param {{tier?: 1 | 2, pages?: number, from?: number, count?: number, notes?: string[]}} [range] absent: tier 2, the text's pages from 0
 * @returns {{ok: true, tier: 1 | 2, text: {readonly pages: readonly unknown[]}, notes: string[], pages: number, from: number, count: number}}
 */
export function structureAnswer(text, { tier = 2, pages, from = 0, count, notes = [] } = {}) {
  const n = text.pages.length;
  return { ok: true, pages: pages ?? from + n, from, count: count ?? n, notes, text, tier };
}

/* A scripted fleet member: `answer(body, n)` answers each call; every call is recorded. */
/**
 * @param {MemberScript} answer
 * @returns {ScriptedMember}
 */
export function member(answer) {
  /** @type {{url: string, body: MemberAsk}[]} */
  const calls = [];
  return { calls, async fetch(url, init) {
    const body = /** @type {MemberAsk} the request this module's own reading sends (R2: its own message) */ (JSON.parse(init.body));
    calls.push({ url, body });
    const a = await answer(body, calls.length);
    if (a instanceof Error) throw a;
    return new Response(JSON.stringify(a.body ?? a), { status: a.status ?? 200, headers: { "content-type": "application/json" } });
  } };
}

/* Replaces a format entry for the length of `fn` (the registry is process-wide), restoring the original after. */
/**
 * @template T
 * @param {EntryOverride} entry
 * @param {() => T | Promise<T>} fn
 * @returns {Promise<T>}
 */
export async function withEntry(entry, fn) {
  const had = getFormat(entry.format);
  if (had) unregisterFormat(entry.format);
  registerFormat({ detect: () => null, parts: null, structure: null, text: null, ...entry });
  try { return await fn(); }
  finally { unregisterFormat(entry.format); if (had) registerFormat(had); }
}

/* I2 text with per-page grain: `pages` is `[{page, text, undetermined?}]`. */
/**
 * @param {readonly I2PageIn[]} pages
 * @param {I2Text} [extra] members of its own beside the pages (a `producer`, ...)
 * @returns {I2Text}
 */
export function i2(pages, extra = {}) {
  const undetermined = pages.flatMap((p) => p.undetermined || []);
  const document = pages.map((p) => p.text).filter((t) => t && t.length).join("\n");
  return /** @type {I2Text} the I2 text of these pages */ ({ document, pages: pages.map((p) => ({ page: p.page, text: p.text, undetermined: p.undetermined || [] })),
           undetermined, counts: { chars: document.length, undetermined: undetermined.length }, ...extra });
}
/** @type {(page: number) => PageMarker} */
export const noText = (page) => ({ page, reason: "no_text_layer", font: null, codes: null, count: 1 });
/** @type {(page: number) => PageMarker} */
export const folio = (page) => ({ page, reason: "image_content_unread", font: null, codes: null, count: 0 });
/** @type {(page: number, rect?: number[]) => ImageMarker} */
export const unreadImage = (page, rect = [0, 0, 100, 100]) => ({ page, reason: "image_unread", font: null, codes: "", count: 0, rect, area_share: 0.5 });

/* An OCR member answer for `pages`, one region each. */
/**
 * @param {readonly number[]} pages
 * @param {OcrAnswerOptions} [options]
 * @returns {OcrAnswer}
 */
export function ocrAnswer(pages, { engine = "tess", version = "5.3", cap = "C", measured_by = "M-1", floor = null, text = (p) => `ocr text of page ${p}` } = {}) {
  return { ok: true, engine, version, cap, measured_by, confidence_floor: floor,
           pages: pages.map((p) => ({ page: p, regions: [{ text: text(p), source: { kind: "pdf-page", ref: `p${p}`, page: p, rect: [0, 0, 10, 10] },
                                                          confidence: "none" }] })) };
}
