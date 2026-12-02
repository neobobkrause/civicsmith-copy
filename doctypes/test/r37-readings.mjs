/* R37's reference: what each type answers on the module's fixtures, as digests, so a test can say the answers of the
 * bounded types are the answers they gave before (`fixtures/r37-answers.json`, written by `make-r37-answers.mjs` from
 * the types as they stood on the tranche tip before R37). Nothing here is the module under test. */
import { createHash } from "node:crypto";
import { DOCTYPES } from "../index.mjs";
import { flattenText } from "../../docprofile/readtext.mjs";
import { CASES } from "./golden-cases.mjs";
import { HELD } from "./fixtures.mjs";
import { POLICIES, FRESH } from "./policies.mjs";
import { servedDocuments, textOf } from "./codifier.mjs";
import { registryOf, readWith } from "./read.mjs";
/** @import { DoctypeCtx } from "../index.mjs" */
/** @import { CapturedText } from "./policies.mjs" */
/** @import { CodifierText } from "./codifier.mjs" */

/**
 * The text a fixture reading supplies: a bare string, or I2's text shape (a captured policy's pages, the codifier's
 * served documents' paragraphs).
 * @typedef {string | CapturedText | CodifierText} Supplied
 */
/**
 * One fixture reading: its id, the text it supplies, and the context it is read under.
 * @typedef {Object} FixtureReading
 * @property {string} id
 * @property {Supplied} supplied
 * @property {DoctypeCtx} ctx
 */
/**
 * The answers on one reading, as digests (`fixtures/r37-answers.json`'s `readings`): each type's own detect by its key,
 * and the registry's verdict with the winner's parse.
 * @typedef {Object} ReadingAnswer
 * @property {{[typeKey: string]: string}} detects
 * @property {string} type
 * @property {string} confidence
 * @property {string[]} also
 * @property {string} signals
 * @property {string} parsed
 */
/**
 * What docprofile's `readText` answered on a reading, as far as `textAnswerOf` reads it.
 * @typedef {{readonly determined: boolean, readonly chars: number, readonly doctype?: TextVerdict | null, readonly parsed?: unknown, readonly parse_error?: string | null}} TextReading
 */
/**
 * The verdict of a determined reading, as far as `textAnswerOf` reads it.
 * @typedef {{readonly type: {readonly key: string}, readonly confidence: string, readonly also?: ReadonlyArray<{readonly key: string}> | null, readonly signals?: unknown}} TextVerdict
 */
/**
 * The answer `docprofile.readText` gave on a PDF's reading, as `textAnswerOf` gives it.
 * @typedef {Object} TextAnswer
 * @property {boolean} determined
 * @property {number} chars
 * @property {string | null | undefined} type
 * @property {string | null | undefined} confidence
 * @property {string[]} also
 * @property {string} signals
 * @property {string} parsed
 * @property {string | null} parse_error
 */

/** The SHA-256 of a value's JSON (undefined as null).
 *  @param {unknown} v
 *  @returns {string} */
export const sha = (v) => createHash("sha256").update(JSON.stringify(v === undefined ? null : v)).digest("hex");

/** What `String(e && e.message)` gives for a thrown value.
 *  @param {unknown} e
 *  @returns {string} */
export function messageOf(e) {
  if (!e) return String(e);
  if ((typeof e === "object" || typeof e === "function") && "message" in e) return String(e.message);
  return String(undefined);
}

/** Every fixture reading: `{id, supplied, ctx}`.
 *  @returns {FixtureReading[]} */
export function fixtureReadings() {
  /** @type {FixtureReading[]} */
  const out = CASES.map((c) => ({ id: c.id, supplied: c.supplied, ctx: c.ctx }));
  for (const d of POLICIES.documents) out.push({ id: `policy:${d.id}`, supplied: d.text, ctx: { view: HELD } });
  for (const d of FRESH.documents) out.push({ id: `policy-fresh:${d.id}`, supplied: d.text, ctx: { view: HELD } });
  servedDocuments().forEach((s, i) => out.push({ id: `codifier:${i}`, supplied: textOf(s.doc), ctx: { view: HELD } }));
  return out;
}

const REG = registryOf(DOCTYPES);

/** The answers on one reading: each type's own `detect`, and the registry's verdict with the parse of the winner.
 *  @param {FixtureReading} reading
 *  @returns {ReadingAnswer} */
export function answerOf(reading) {
  /** @type {string} */
  const text = flattenText(reading.supplied).text;
  /** @type {{[typeKey: string]: string}} */
  const detects = {};
  for (const t of DOCTYPES) {
    /** @type {unknown} */
    let r;
    try { r = t.detect({ ...reading.ctx, text }); } catch (e) { r = { threw: messageOf(e) }; }
    detects[t.key] = sha(r);
  }
  const r = readWith(REG, reading.supplied, reading.ctx);
  return { detects, type: r.doctype.type.key, confidence: r.doctype.confidence, also: r.doctype.also.map((x) => x.key),
           signals: sha(r.doctype.signals), parsed: sha(r.parsed) };
}

/** The answer `docprofile.readText` gave on a PDF's reading (a determined or an undetermined one).
 *  @param {TextReading} r
 *  @returns {TextAnswer} */
export function textAnswerOf(r) {
  return { determined: r.determined, chars: r.chars, type: r.doctype && r.doctype.type.key,
           confidence: r.doctype && r.doctype.confidence, also: ((r.doctype && r.doctype.also) || []).map((x) => x.key),
           signals: sha(r.doctype && r.doctype.signals), parsed: sha(r.parsed), parse_error: r.parse_error || null };
}
