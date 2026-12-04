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
/** @import { Doc, Env, Fields, Marker, I2Text, ReadAnswer, ReadOptions, TextProducer } from "../../../src/reading-pipeline/index.mjs" */
/** @import { Detection, EntrySlot } from "../../../src/formats.mjs" */
/** @import { View } from "../../../../jurisdictions/types.mjs" */

/** `Array.isArray`, narrowing to a list of unknown values rather than of `any`. @param {unknown} v @returns {v is unknown[]} */
const isList = (v) => Array.isArray(v);
/** @typedef {{offset: number, length: number}} ByteRange a range of an object's bytes */
/** @typedef {[op: "head" | "get" | "put", key: string, range?: ByteRange]} BucketCall one call the bucket recorded: its kind, its key and a `get`'s range */
/**
 * An object the bucket answers: its key, the whole object's size, the range given (a ranged `get`) and its bytes.
 * @typedef {{key: string, size: number, range?: ByteRange, arrayBuffer: () => Promise<ArrayBuffer>}} BucketObject
 */
/**
 * The evidence bucket stand-in: the calls it recorded, the bytes it holds by key, the bytes every `get` handed out, and the
 * R2 binding's head, get and put.
 * @typedef {{calls: BucketCall[], held: Map<string, Uint8Array>, served: number,
 *            head: (k: string) => Promise<{key: string, size: number} | null>,
 *            get: (k: string, options?: {range?: ByteRange | null} | null) => Promise<BucketObject | null>,
 *            put: (k: string, bytes: ArrayLike<number> | ArrayBufferLike) => Promise<{key: string}>}} Bucket
 */
/**
 * record-core's `evidenceStore()` over a bucket: the head, get and put of a digest.
 * @typedef {{head: (d: string) => Promise<{key: string, size: number} | null>,
 *            get: (d: string, options?: {range?: ByteRange | null} | null) => Promise<BucketObject | null>,
 *            put: (d: string, bytes: ArrayLike<number> | ArrayBufferLike) => Promise<{key: string}>}} EvidenceStore
 */
/** @typedef {{engine: string, version: string}} CalibrationAsk what `liveCalibration` is asked */
/** @typedef {{[member: string]: unknown, engine: string, version: string}} CalibrationRow a live calibration: its engine, version and its other members */
/**
 * calibration's R10 over a list: the live rows, every question asked, and the call.
 * @typedef {{live: CalibrationRow[], asked: CalibrationAsk[], liveCalibration: (q: CalibrationAsk) => CalibrationRow | null}} Calibration
 */
/**
 * A caller's world: the evidence (a bucket, or none), the bindings, the calibration, the profiles the view is combined from,
 * the view, and `read` with all of them.
 * @template {Bucket | null} [E=Bucket]
 * @typedef {{evidence: E, env: Env, cal: Calibration | null, profiles: readonly string[] | null, view: () => View | undefined,
 *            read: (document: Doc | null, opts?: {storeName?: string, env?: Env | null, cursor?: unknown, unitsBudget?: number, maxUnits?: unknown}) => Promise<ReadAnswer>}} World
 */
/** @typedef {{format: {format: string, confidence: string, signals: string[]} | null, profiled_from_text: boolean, jurisdiction_view: null, source_content_type?: string | null}} CaptureProfile a capture document's profile */
/**
 * A capture document in the shape capture's acquire answer carries it: its file, locator, retrieval, profile, provenance chain,
 * capture and parts, as the caller's document (`Doc`) states them.
 * @typedef {Doc & {file: string, locator: string, retrieved: string, profile: CaptureProfile, provenance_chain: readonly Fields[],
 *                  capture: {sha256: string, bytes: number, content_type: string, file_name?: string,
 *                            transport: {http_headers: readonly (readonly [string, string])[]}},
 *                  parts?: readonly Fields[]}} CaptureDoc
 */
/**
 * What `doc` is handed beside the digest: the size and type, the format, whether it was profiled from text, the locator, when
 * it was retrieved, its parts, its provenance chain and its response headers.
 * @typedef {{bytes?: number | undefined, ct?: string | undefined, format?: string | undefined, fromText?: boolean | undefined,
 *            locator?: string | undefined, retrieved?: string | undefined, parts?: readonly Fields[] | null | undefined,
 *            chain?: readonly Fields[] | null | undefined, headers?: readonly (readonly [string, string])[] | undefined}} DocExtra
 */
/** @typedef {DocExtra & {digest: string}} DocAsk what `doc` is handed: the digest, and the rest */
/** @typedef {{capture_sha: string, store: string, pages: number[], from?: number, count?: number}} MemberAsk the body `read` sends a fleet member: the digest and store, the OCR member's pages (the PDF member's ask names none) and a range */
/** @typedef {{[member: string]: unknown, status?: number, body?: unknown}} MemberReply a scripted member's answer: its status and body, or the answer itself as the body */
/** @typedef {{url: string, body: MemberAsk}} MemberCall one call a scripted member recorded */
/**
 * A scripted fleet member: the calls it recorded, and its fetch (a fleet binding's).
 * @typedef {{calls: MemberCall[], fetch: (url: string, init: {method: string, headers: {[name: string]: string}, body: string}) => Promise<Response>}} Member
 */
/**
 * A format entry swapped in for a test: its key, and the slots and members it carries (the rest stay null).
 * @typedef {{format: string, detect?: (bytes: unknown, contentType: unknown) => Detection | null, parts?: EntrySlot | null | undefined,
 *            structure?: EntrySlot | null | undefined, text?: EntrySlot | null | undefined, dialect?: EntrySlot | null | undefined,
 *            cellsIn?: ((bytes: Uint8Array, ask: Fields) => unknown) | null | undefined}} TestEntry
 */
/** @typedef {{page: number, text: string, undetermined?: Marker[]}} PageAsk one page `i2` is handed */
/** @typedef {{page: number, text: string, undetermined: Marker[]}} FixturePage one page of I2 text `i2` builds */
/**
 * I2 text with per-page grain, as `i2` builds it: the document, its pages, its markers and counts, and the members handed beside.
 * @typedef {I2Text & {document: string, pages: FixturePage[], undetermined: Marker[], counts: {chars: number, undetermined: number}}} FixtureI2
 */
/** @typedef {Marker & {page: number, reason: string, font: null, codes: string | null, count: number, rect?: number[], area_share?: number}} FixtureMarker an undetermined marker in pdf-reader's shape */
/** @typedef {{text: string, source: {kind: string, ref: string, page: number, rect: number[]}, confidence: string}} OcrRegion an OCR region */
/**
 * An OCR member answer: the engine and its calibration, and its pages' regions.
 * @typedef {MemberReply & {ok: true, engine: string, version: string, cap: string, measured_by: string, confidence_floor: number | null,
 *                         pages: {page: number, regions: OcrRegion[]}[]}} OcrReply
 */

/** @param {string | Uint8Array} b @returns {string} */
export const sha = (b) => createHash("sha256").update(typeof b === "string" ? Buffer.from(b) : Buffer.from(b)).digest("hex");
export const EVIDENCE_PREFIX = "bio/captures/";

/* An evidence bucket stand-in (the R2 binding's shape), recording every call. A `get` with a `range` answers those bytes alone,
   as the R2 binding does (the object's `size` is still the whole object's, its `range` the bytes given), and `served` counts the
   bytes every `get` handed out (G68: what a tick transfers). */
/** @returns {Bucket} */
export function bucket() {
  const held = new Map(/** @type {[string, Uint8Array][]} */ ([]));   /* none held yet */
  /** @type {BucketCall[]} */
  const calls = [];
  /** @param {string} k @param {ByteRange | null} range @param {Uint8Array} b @returns {BucketObject} */
  const obj = (k, range, b) => {
    const at = range ? Math.min(range.offset, b.length) : 0, end = range ? Math.min(b.length, range.offset + range.length) : b.length;
    bkt.served += end - at;
    /* a Uint8Array the bucket made, over an ArrayBuffer */
    const arrayBuffer = async () => /** @type {ArrayBuffer} */ (b.buffer.slice(b.byteOffset + at, b.byteOffset + end));
    if (range) return { key: k, size: b.length, range: { offset: at, length: end - at }, arrayBuffer };
    return { key: k, size: b.length, arrayBuffer };
  };
  /** @type {Bucket} */
  const bkt = {
    calls, held, served: 0,
    async head(k) { calls.push(["head", k]); const b = held.get(k); return b ? { key: k, size: b.length } : null; },
    async get(k, options) {
      const range = options && options.range ? options.range : null;
      calls.push(range ? ["get", k, range] : ["get", k]);
      const b = held.get(k);
      return b ? obj(k, range, b) : null;
    },
    async put(k, bytes) { calls.push(["put", k]); held.set(k, new Uint8Array(bytes)); return { key: k }; },
  };
  return bkt;
}
/* The store `read` is handed: record-core's `evidenceStore()` over the bucket, keyed by digest under the prefix. */
/** @template {Bucket | null} B @param {B} b @returns {EvidenceStore | (B & null)} */
export const evidenceStore = (b) => (b ? { head: (d) => b.head(`${EVIDENCE_PREFIX}${d}`), get: (d, options) => b.get(`${EVIDENCE_PREFIX}${d}`, options),
                                          put: (d, bytes) => b.put(`${EVIDENCE_PREFIX}${d}`, bytes) } : /** @type {B & null} */ (null));   /* only a null `b` is falsy, so B holds null here */

/* calibration's R10 (`liveCalibration`) over an in-memory list, every question recorded. */
/** @param {{live?: CalibrationRow[] | undefined, throws?: boolean | undefined}} [opts] @returns {Calibration} */
export function calibration({ live = /** @type {CalibrationRow[]} */ ([]), throws = false } = {}) {   /* none live */
  /** @type {CalibrationAsk[]} */
  const asked = [];
  return {
    live, asked,
    liveCalibration({ engine, version }) {
      this.asked.push({ engine, version });
      if (throws) throw new Error("calibration store unreadable");
      return live.find((c) => c.engine === engine && c.version === version) || null;
    },
  };
}

/* A caller's world: the evidence, the bindings, the calibration and the profiles the view is combined from. */
/**
 * @template {Bucket | null} [E=Bucket]
 * @param {{evidence?: E | undefined, env?: Env | undefined, cal?: Calibration | null | undefined, profiles?: readonly string[] | null | undefined}} [opts]
 * @returns {World<E>}
 */
export function fresh({ evidence = /** @type {E} */ (bucket()), env = {}, cal = calibration(), profiles = null } = {}) {   /* E is a bucket when none is handed (its default) */
  /** @type {World<E>} */
  const w = { evidence, env, cal, profiles,
    view: () => {
      const c = isList(w.profiles) ? combine(w.profiles) : null;
      return c && c.ok ? c.view : combine([]).view;
    },
    read: (document, { storeName = "bio", env: e = null, cursor, unitsBudget, maxUnits } = {}) => {
      /** @type {Env} */
      const en = e || w.env || {};
      const view = w.view();
      /* none, where the combination gives none: `read` reads a null view as none, as it reads an absent one */
      /** @type {ReadOptions} */
      const opts = { evidence: evidenceStore(w.evidence), env: en, storeName, view: view ?? null,
                     planeVersion: en.VERSION || null,
                     liveCalibration: w.cal ? (q) => (w.cal ? w.cal.liveCalibration(q) : null) : null };
      /* a piece's cursor and budgets (R40) go to `read` only where the caller hands them */
      if (cursor !== undefined) opts.cursor = cursor;
      if (unitsBudget !== undefined) opts.unitsBudget = unitsBudget;
      if (maxUnits !== undefined) opts.maxUnits = maxUnits;
      return read(document, opts);
    } };
  return w;
}

/* Holds bytes in the bucket under the digest key record-core fixes, and answers the digest. */
/** @param {Bucket} b @param {string | Uint8Array} bytes @returns {Promise<string>} */
export async function hold(b, bytes) {
  const u8 = typeof bytes === "string" ? new TextEncoder().encode(bytes) : bytes;
  const d = sha(u8);
  await b.put(`${EVIDENCE_PREFIX}${d}`, u8);
  return d;
}

/* A capture document in the shape capture's acquire answer carries it. */
/** @param {DocAsk} ask @returns {CaptureDoc} */
export function doc({ digest, bytes = 0, ct = "text/html", format = "html", fromText = false, locator = "https://a.example/x",
                      retrieved = "2026-09-27T00:00:00Z", parts = null, chain = null, headers = [["content-type", ct]] }) {
  return {
    file: "snapshots/x", locator, retrieved,
    profile: { profiled_from_text: fromText, format: { format, confidence: "certain", signals: [] }, jurisdiction_view: null },
    provenance_chain: chain || [{ who: "instance t", asserts: "served", via: "direct", bound: false }],
    capture: { sha256: digest, bytes, content_type: ct, transport: { http_headers: headers } },
    ...(parts ? { parts } : {}),
  };
}

/* A scripted fleet member: `answer(body, n)` answers each call; every call is recorded. */
/** @param {(body: MemberAsk, n: number) => MemberReply | Error | Promise<MemberReply | Error>} answer @returns {Member} */
export function member(answer) {
  /** @type {MemberCall[]} */
  const calls = [];
  return { calls, async fetch(url, init) {
    const body = /** @type {MemberAsk} */ (JSON.parse(init.body));   /* the ask `read` itself wrote (R16) */
    calls.push({ url, body });
    const a = await answer(body, calls.length);
    if (a instanceof Error) throw a;
    return new Response(JSON.stringify(a.body ?? a), { status: a.status ?? 200, headers: { "content-type": "application/json" } });
  } };
}

/* Replaces a format entry for the length of `fn` (the registry is process-wide), restoring the original after. */
/** @template T @param {TestEntry} entry @param {() => T | Promise<T>} fn @returns {Promise<T>} */
export async function withEntry(entry, fn) {
  const had = getFormat(entry.format);
  if (had) unregisterFormat(entry.format);
  registerFormat({ detect: () => null, parts: null, structure: null, text: null, ...entry });
  try { return await fn(); }
  finally { unregisterFormat(entry.format); if (had) registerFormat(had); }
}

/* I2 text with per-page grain: `pages` is `[{page, text, undetermined?}]`. */
/** @param {readonly PageAsk[]} pages @param {{producer?: TextProducer, container?: string}} [extra] the members handed beside @returns {FixtureI2} */
export function i2(pages, extra = {}) {
  const undetermined = pages.flatMap((p) => p.undetermined || []);
  const document = pages.map((p) => p.text).filter((t) => t && t.length).join("\n");
  return { document, pages: pages.map((p) => ({ page: p.page, text: p.text, undetermined: p.undetermined || [] })),
           undetermined, counts: { chars: document.length, undetermined: undetermined.length }, ...extra };
}
/** @param {number} page @returns {FixtureMarker} */
export const noText = (page) => ({ page, reason: "no_text_layer", font: null, codes: null, count: 1 });
/** @param {number} page @returns {FixtureMarker} */
export const folio = (page) => ({ page, reason: "image_content_unread", font: null, codes: null, count: 0 });
/** @param {number} page @param {number[]} [rect] @returns {FixtureMarker} */
export const unreadImage = (page, rect = [0, 0, 100, 100]) => ({ page, reason: "image_unread", font: null, codes: "", count: 0, rect, area_share: 0.5 });

/* An OCR member answer for `pages`, one region each. */
/**
 * @param {readonly number[]} pages
 * @param {{engine?: string | undefined, version?: string | undefined, cap?: string | undefined, measured_by?: string | undefined,
 *          floor?: number | null | undefined, text?: ((p: number) => string) | undefined}} [opts]
 * @returns {OcrReply}
 */
export function ocrAnswer(pages, { engine = "tess", version = "5.3", cap = "C", measured_by = "M-1", floor = null, text = (p) => `ocr text of page ${p}` } = {}) {
  return { ok: true, engine, version, cap, measured_by, confidence_floor: floor,
           pages: pages.map((p) => ({ page: p, regions: [{ text: text(p), source: { kind: "pdf-page", ref: `p${p}`, page: p, rect: [0, 0, 10, 10] },
                                                          confidence: "none" }] })) };
}
