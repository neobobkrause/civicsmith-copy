/* court-citations: Free Law Project's reporters-db and courts-db as versioned data (build/requirements/court-citations.md).
 * The data is the generated `court-data.mjs` (build.mjs), one JSON text; this file reads it on first use and adds the
 * variant index and two lookups. Pure: no store, no network, no clock (R8). A reporter recognised is a spelling
 * recognised, never a citation verified (R10). */
import { DATA } from "./court-data.mjs";

/**
 * A value as JSON carries it: what a package's own fields hold where this module passes them on unread.
 * @typedef {string | number | boolean | null | JsonList | JsonRecord} JsonValue
 */
/** @typedef {readonly JsonValue[]} JsonList */
/** @typedef {{ readonly [field: string]: JsonValue }} JsonRecord */
/**
 * One edition of a reporter (R1): its abbreviation, its date range as the package gives it, and its translated patterns.
 * @typedef {Object} Edition
 * @property {string} key the edition's standard abbreviation
 * @property {string | null} start null where the package gives none
 * @property {string | null} end null where the package gives none
 * @property {readonly string[]} patterns JavaScript sources, matched whole with the reporters' `pattern_flags`
 */
/**
 * One reporter entry of reporters-db (R1).
 * @typedef {Object} Reporter
 * @property {string} key the standard abbreviation
 * @property {string} name
 * @property {string} cite_type
 * @property {readonly Edition[]} editions
 * @property {Readonly<Record<string, string>>} variations each variant spelling mapped to the edition key it stands for
 * @property {readonly string[]} examples the package's own examples
 */
/**
 * One date range of a court, as courts-db gives it: `start` and `end`, and whatever else the package records there.
 * @typedef {JsonRecord} CourtDates
 */
/**
 * One court of courts-db (R2).
 * @typedef {Object} Court
 * @property {string} id
 * @property {string} name
 * @property {string | null} citation_string
 * @property {string | null} type
 * @property {string | null} level
 * @property {string | null} system
 * @property {string | null} jurisdiction
 * @property {readonly CourtDates[]} dates
 * @property {readonly string[]} patterns the court's name patterns translated (R4), matched whole with courts-db's `pattern_flags`
 * @property {string | null} name_pattern the court's name as courts-db matches it; null where it was not shipped
 * @property {readonly string[]} examples
 */
/**
 * A source file the build read, with its SHA-256 (R3).
 * @typedef {Object} SourceFile
 * @property {string} name
 * @property {string} sha256
 */
/**
 * The package's wheel, where it was fetched from.
 * @typedef {Object} Wheel
 * @property {string} url
 * @property {string} sha256
 */
/**
 * One pinned package (R3).
 * @typedef {Object} Source
 * @property {string} package `reporters-db` or `courts-db`
 * @property {string} version
 * @property {string} licence
 * @property {string} url
 * @property {string} project
 * @property {Wheel | null} wheel
 * @property {readonly SourceFile[]} files
 * @property {Readonly<Record<string, number>>} counts what the build found, by name
 * @property {string} pattern_flags the JavaScript flags the package's patterns are matched with
 * @property {string | null} copyright
 * @property {string} licence_text the package's licence, whole
 */
/**
 * One thing a spelling stands for (R1).
 * @typedef {Object} Variant
 * @property {string} reporter the reporter's key
 * @property {string} edition the edition's key
 */
/**
 * The generated data, as `court-data.mjs` holds it.
 * @typedef {Object} CourtData
 * @property {Source[]} SOURCES
 * @property {Reporter[]} REPORTERS
 * @property {Court[]} COURTS
 */

/* R11: evaluating this module builds none of the data. Each export is a plain binding to a proxy over an empty target
 * of the right kind; the first operation on any of them parses the JSON text once, fills every target with its data
 * and freezes it, and every operation after is forwarded to the filled target, so each reads exactly as the frozen
 * data would (its entries, length, prototype, frozenness; `Array.isArray` holds of the arrays). */
/** @type {Source[]} */
const SOURCES_TARGET = [];
/** @type {Reporter[]} */
const REPORTERS_TARGET = [];
/** @type {Court[]} */
const COURTS_TARGET = [];
/** @type {Record<string, Variant[]>} */
const VARIANTS_TARGET = Object.create(null);
let loaded = false;
/**
 * Freezes a value read from the data and everything inside it.
 * @template {JsonValue} T
 * @param {T} o
 * @returns {T}
 */
const freeze = (o) => { if (o && typeof o === "object" && !Object.isFrozen(o)) { for (const v of Object.values(o)) freeze(v); Object.freeze(o); } return o; };
/**
 * Fills one target with its data, each entry frozen, then freezes the target.
 * @template {JsonValue} T
 * @param {T[]} target
 * @param {T[]} data
 */
function fill(target, data) { for (const x of data) target.push(freeze(x)); Object.freeze(target); }
function load() {
  if (loaded) return;
  loaded = true;
  /** @type {CourtData} decodes the module's own generated data */
  const d = /** @type {CourtData} */ (JSON.parse(DATA));
  fill(SOURCES_TARGET, d.SOURCES); fill(REPORTERS_TARGET, d.REPORTERS); fill(COURTS_TARGET, d.COURTS);
  variantIndex(REPORTERS_TARGET, VARIANTS_TARGET);
}
/**
 * A proxy over `target` that loads the data before every operation and then forwards it to `target`.
 * @template {object} T
 * @param {T} target
 * @returns {T}
 */
const lazy = (target) => new Proxy(target, {
  get: (_, p, r) => { load(); return Reflect.get(target, p, r); },
  set: (_, p, v, r) => { load(); return Reflect.set(target, p, v, r); },
  has: (_, p) => { load(); return Reflect.has(target, p); },
  ownKeys: () => { load(); return Reflect.ownKeys(target); },
  getOwnPropertyDescriptor: (_, p) => { load(); return Reflect.getOwnPropertyDescriptor(target, p); },
  defineProperty: (_, p, a) => { load(); return Reflect.defineProperty(target, p, a); },
  deleteProperty: (_, p) => { load(); return Reflect.deleteProperty(target, p); },
  getPrototypeOf: () => { load(); return Reflect.getPrototypeOf(target); },
  setPrototypeOf: (_, v) => { load(); return Reflect.setPrototypeOf(target, v); },
  isExtensible: () => { load(); return Reflect.isExtensible(target); },
  preventExtensions: () => { load(); return Reflect.preventExtensions(target); },
});

/** R3: each pinned package. @type {readonly Source[]} */
export const SOURCES = lazy(SOURCES_TARGET);
/** R1: every reporter entry. @type {readonly Reporter[]} */
export const REPORTERS = lazy(REPORTERS_TARGET);
/** R2: every court. @type {readonly Court[]} */
export const COURTS = lazy(COURTS_TARGET);

/**
 * R1: every variant and every standard abbreviation → each {reporter, edition} it stands for, in REPORTERS order.
 * @param {readonly Reporter[]} reporters
 * @param {Record<string, Variant[]>} v
 * @returns {Readonly<Record<string, readonly Variant[]>>}
 */
function variantIndex(reporters, v) {
  /** @type {(spelling: string, reporter: string, edition: string) => void} */
  const add = (spelling, reporter, edition) => {
    const list = (v[spelling] ??= []);
    if (!list.some((x) => x.reporter === reporter && x.edition === edition)) list.push({ reporter, edition });
  };
  for (const r of reporters) {
    for (const e of r.editions) add(e.key, r.key, e.key);
    for (const [spelling, edition] of Object.entries(r.variations)) add(spelling, r.key, edition);
  }
  for (const list of Object.values(v)) { for (const x of list) Object.freeze(x); Object.freeze(list); }
  return Object.freeze(v);
}
/** R1: each spelling's {reporter, edition} entries. @type {Readonly<Record<string, readonly Variant[]>>} */
export const VARIANTS = lazy(VARIANTS_TARGET);

/* R7: white space and periods folded away, the only differences between many of the package's variants. */
/** @type {(s: string) => string} */
const fold = (s) => s.replace(/[\s.]+/gu, "");
/** @type {Map<string, Variant[]> | null} */
let folded = null;
/** @returns {Map<string, Variant[]>} */
function foldedIndex() {
  if (folded) return folded;
  folded = new Map(/** @type {Array<[string, Variant[]]>} */ ([]));
  for (const [spelling, list] of Object.entries(VARIANTS)) {
    const k = fold(spelling), acc = folded.get(k) ?? [];
    for (const x of list) if (!acc.some((y) => y.reporter === x.reporter && y.edition === x.edition)) acc.push(x);
    folded.set(k, acc);
  }
  return folded;
}

/**
 * R7: VARIANTS' entries for a spelling as written, else after folding, else null. Never throws.
 * @param {unknown} spelling any value; only a string can be answered
 * @returns {readonly Variant[] | null}
 */
export function reporterFor(spelling) {
  if (typeof spelling !== "string") return null;
  const exact = Object.hasOwn(VARIANTS, spelling) ? VARIANTS[spelling] : undefined;
  if (exact) return exact;
  const k = fold(spelling);
  if (k === "") return null;
  const hit = foldedIndex().get(k);
  return hit ? Object.freeze(hit.slice()) : null;
}

/* courts-db's strip_punc, with Python's white-space set: runs of two or more become one space; the ends trimmed. */
const PY_SPACE = "\\t\\n\\v\\f\\r\\x1c-\\x20\\x85\\xa0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000";
const RUNS = new RegExp(`[${PY_SPACE}]{2,}`, "gu"), ENDS = new RegExp(`^[${PY_SPACE}]+|[${PY_SPACE}]+$`, "gu");
/** @returns {string} courts-db's flags, from its own entry in SOURCES */
const flags = () => {
  const s = SOURCES.find((x) => x.package === "courts-db");
  if (!s) throw new TypeError("SOURCES holds no courts-db entry");
  return s.pattern_flags;
};
/** @type {{ id: string, res: RegExp[] }[] | null} */
let compiled = null;
/** @returns {{ id: string, res: RegExp[] }[]} */
function courtMatchers() {
  if (compiled) return compiled;
  const fl = flags();
  compiled = COURTS.map((c) => ({ id: c.id, res: [...c.patterns, ...(c.name_pattern ? [c.name_pattern] : [])].map((p) => new RegExp(`^(?:${p})$`, fl)) }));
  return compiled;
}

/**
 * R7: the ids of every court one of whose patterns (or its name, as courts-db matches it) matches the whole text,
 * case-insensitively, after courts-db's white-space folding; in COURTS order, or []. Never throws.
 * @param {unknown} text any value; only a string can name a court
 * @returns {string[]}
 */
export function courtsNamed(text) {
  if (typeof text !== "string") return [];
  const s = text.replace(RUNS, " ").replace(ENDS, "");
  if (s === "") return [];
  return courtMatchers().filter((c) => c.res.some((r) => r.test(s))).map((c) => c.id);
}
