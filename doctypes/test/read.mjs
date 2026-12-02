/* Test helpers: a content-type registry holding a given set of types, and a reading
 * made the way docprofile's `readText` makes one (flatten, locate, recognise, also,
 * parse), so a test can read through THIS module's types, or through any other set,
 * with the same mechanics. Nothing here is the module under test. */
import { makeRegistry, identify } from "../../site-profiles/index.mjs";
import { flattenText, makeLocator } from "../../docprofile/readtext.mjs";
/** @import { DoctypeCtx, Locate, Source } from "../index.mjs" */
/** @import { Supplied } from "./golden-cases.mjs" */
/** @import { CodifierText } from "./codifier.mjs" */

/**
 * The context a registry's types are handed here: docprofile's reading context, with the site handler `identify`
 * named and its classification.
 * @typedef {DoctypeCtx & {handler?: unknown, kind?: unknown}} ReadCtx
 */
/**
 * What a type's `detect` answers, as these helpers read it.
 * @typedef {Object} ReadDetection
 * @property {boolean} match
 * @property {string} confidence
 */
/**
 * An entity of a reading, as the tests read any type's: its key, its facts, and where it was read.
 * @typedef {Object} ReadEntity
 * @property {string} key
 * @property {object} facts
 * @property {Source} [source]
 * @property {Array<Source | null>} [occurrences]
 */
/**
 * A reading of any type, as the tests read it: its entities, where it has any.
 * @typedef {Object} ReadReading
 * @property {ReadEntity[]} [entities]
 */
/**
 * An event an assessment emits, as the tests read it.
 * @typedef {Object} ReadEvent
 * @property {string} type
 * @property {string} significance
 * @property {string} [key]
 */
/**
 * What any type's `assess` answers, as the tests read it.
 * @typedef {Object} ReadAssessment
 * @property {boolean | null} meaningful
 * @property {ReadEvent[]} events
 * @property {string} why
 */
/**
 * A content type as a registry holds it, read through its interface the same way whatever the type.
 * @typedef {{key: string, fallback?: boolean, detect(ctx: ReadCtx): ReadDetection, parse(ctx: ReadCtx): ReadReading, assess(before: ReadReading, after: ReadReading, ctx?: DoctypeCtx): ReadAssessment}} ReadType
 */
/**
 * What a registry's `recognise` answers: the member it chose, how sure, and why.
 * @typedef {Object} Recognition
 * @property {ReadType} member
 * @property {string} confidence
 * @property {string[]} signals
 */
/**
 * A content-type registry (site-profiles' `makeRegistry`), as these helpers use it.
 * @typedef {Object} Registry
 * @property {(type: object) => void} register
 * @property {(ctx: ReadCtx) => Recognition} recognise
 * @property {() => ReadType[]} all
 */
/**
 * Another type the text satisfies: its key and confidence, or the error its detect threw.
 * @typedef {Object} Also
 * @property {string} key
 * @property {string} [confidence]
 * @property {string} [error]
 */
/**
 * `typeFor`'s answer: the chosen type, how sure, why, and every other type the text satisfies.
 * @typedef {Object} TypeVerdict
 * @property {ReadType} type
 * @property {string} confidence
 * @property {string[]} signals
 * @property {Also[]} also
 */
/**
 * A reading made as `readText` makes one: the flattened text, the type verdict, the parse and the locator.
 * @typedef {Object} Reading
 * @property {string} text
 * @property {TypeVerdict} doctype
 * @property {ReadReading} parsed
 * @property {Locate} locate
 */

/** @param {ReadonlyArray<object>} types
 *  @returns {Registry} */
export function registryOf(types) {
  const r = makeRegistry();
  for (const t of types) r.register(t);
  return r;
}

/** What `String(e.message || e)` gives for a thrown value; reading a null or undefined one's message throws, as it did.
 *  @param {unknown} e
 *  @returns {string} */
function messageOf(e) {
  if (e === null || e === undefined) throw new TypeError(`Cannot read properties of ${e} (reading 'message')`);
  const m = (typeof e === "object" || typeof e === "function") && "message" in e ? e.message : undefined;
  return String(m || e);
}

/** `doctypeFor` over a registry: the first CERTAIN, else the best, else the fallback,
 *  and `also` from every other non-fallback type's own detect.
 *  @param {Registry} reg
 *  @param {ReadCtx} ctx
 *  @returns {TypeVerdict} */
export function typeFor(reg, ctx) {
  const r = reg.recognise(ctx);
  /** @type {Also[]} */
  const also = [];
  for (const m of reg.all()) {
    if (m.key === r.member.key || m.fallback === true) continue;
    /** @type {ReadDetection | {match: false}} */
    let d;
    try { d = m.detect(ctx) || { match: false }; } catch (e) { also.push({ key: m.key, error: messageOf(e) }); continue; }
    if (d.match) also.push({ key: m.key, confidence: d.confidence });
  }
  return { type: r.member, confidence: r.confidence, signals: r.signals, also };
}

/** A reading of `supplied` (a string or I2's text shape) through `reg`'s types.
 *  @param {Registry} reg
 *  @param {Supplied | CodifierText} supplied
 *  @param {DoctypeCtx} [ctx]
 *  @returns {Reading} */
export function readWith(reg, supplied, ctx = {}) {
  const flat = flattenText(supplied);
  const dctx = { ...ctx, text: flat.text };
  const stack = identify(dctx);
  const dt = typeFor(reg, { ...dctx, handler: stack.handler, kind: "kind" in stack ? stack.kind : undefined });
  const locate = makeLocator(flat.segments);
  const alsoSatisfies = () => dt.also.map((x) => x.key);
  const parsed = dt.type.parse({ ...dctx, handler: stack.handler, at: ctx.at || null, locate, alsoSatisfies }) || {};
  return { text: flat.text, doctype: dt, parsed, locate };
}
