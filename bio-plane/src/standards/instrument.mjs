/* standards — the instrument key (requirements: `build/requirements/standards.md`, R18, R21; K1446). Pure: nothing here
 * reads a store, the network or a clock. A key is shaped like ELI's work identifier, `/eli/<jurisdiction>/<issuer>/<number>`,
 * and is composed ONLY from profile data (`jurisdictions` R50): the view's `instrument_key.jurisdiction` segment, the
 * matched `standard_sources` entry's `key` segment and the instrument's own number or section path as the cite states
 * it. A source with no `key`, a view with no `instrument_key`, or no active profile answers the key undetermined with
 * why: no place is named in code (R13, `layers.md` rule 1). */

import { word } from "../setup-words/index.mjs";
/** @import { StandardSource, VocabularyEntry } from '../../../jurisdictions/types.mjs' */

/** An object, read member by member. @typedef {{readonly [member: string]: unknown}} Obj */
/**
 * What this module, and R3 and R18-R21 in `index.mjs`, read of the combined view of the active jurisdiction profiles
 * (`jurisdictions.combine`'s `View`, or the view a provider handed in its place gives): its `standard_sources`, its
 * `vocabulary.codes`, its `instrument_key` and its `time_zone`, each read only where it is present.
 * @typedef {{readonly standard_sources?: StandardSource[], readonly vocabulary?: {readonly codes?: VocabularyEntry[]},
 *            readonly instrument_key?: {readonly jurisdiction?: unknown, readonly basis?: unknown},
 *            readonly time_zone?: {readonly value?: unknown}}} ViewRead
 */
/** What a citation pattern matched (R3): the entry, the text matched, where, and its named groups. @typedef {{entry: StandardSource, matched: string, index: number, groups: {[group: string]: string} | null}} SourceMatch */
/**
 * R18: an instrument key, composed from its three segments, or undetermined with why.
 * @typedef {{state: "composed", key: string, source: string, basis: string} | {state: "undetermined", key: null, why: string}} InstrumentKeyAnswer
 */

/** @param {unknown} v @returns {v is Obj} */
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const SEGMENT = /^[a-z0-9][a-z0-9-]*$/;
/* The number at the end of what a citation pattern matched: digits first, then letters, digits, `.` or `-` (a section
   path such as 12-3 or 2024-7), any parenthesised subsection markers after it dropped (they name a portion, R18). */
const TRAILING_NUMBER = /(\d[\w.\-]*)\s*(?:\([^()]{1,12}\)\s*)*$/u;

/** The first `standard_sources` entry whose `cite` pattern matches `cite`, with what it matched; null for none.
 *  @param {ViewRead | null | undefined} view @param {unknown} cite @returns {SourceMatch | null} */
export function matchSource(view, cite) {
  const entries = isObj(view) && Array.isArray(view.standard_sources) ? view.standard_sources : [];
  const text = String(cite ?? "");
  for (const e of entries) {
    /** @type {RegExpExecArray | null} */
    let m = null;
    try { m = e && e.cite ? new RegExp(e.cite.re, e.cite.flags || "").exec(text) : null; } catch { m = null; }
    if (m) return { entry: e, matched: m[0], index: m.index, groups: m.groups ?? null };
  }
  return null;
}

/** The `vocabulary.codes` entry a source names, or null.
 *  @param {ViewRead | null | undefined} view @param {StandardSource | null | undefined} source @returns {VocabularyEntry | null} */
export function codeOf(view, source) {
  const codes = isObj(view) && isObj(view.vocabulary) && Array.isArray(view.vocabulary.codes) ? view.vocabulary.codes : [];
  return source && typeof source.code === "string" ? codes.find((c) => c && c.key === source.code) || null : null;
}

/* The instrument's own number or section path as `text` states it: a code's section-number pattern when the source
   names a code that states one, else the number ending what the source's pattern matched. Lower-cased, white space
   removed; null when the text states none. */
/** @param {ViewRead | null | undefined} view @param {StandardSource | null | undefined} source @param {string} text
 *  @param {unknown} matched @param {{[group: string]: string} | null} [groups] @returns {string | null} */
function numberIn(view, source, text, matched, groups = null) {
  /* a series' own `number` group (jurisdictions R63) names the instrument's number; anything after it (a paragraph)
     names a portion. A path separator inside it is written as a hyphen, so the key keeps its three segments. */
  if (source && isObj(source.series) && groups && typeof groups.number === "string" && groups.number.trim())
    return groups.number.replace(/\s+/g, "").replace(/\//g, "-").toLowerCase();
  const code = codeOf(view, source);
  const pattern = code && isObj(code.sections) && isObj(code.sections.number) ? code.sections.number : null;
  if (pattern) {
    try {
      const m = new RegExp(pattern.re, (pattern.flags || "").replace(/g/g, "")).exec(text);
      if (m) return m[0].replace(/\s+/g, "").toLowerCase();
    } catch { /* an unreadable pattern states nothing */ }
  }
  const m = TRAILING_NUMBER.exec(String(matched ?? "").trim());
  return m ? String(m[1]).replace(/[.\-]+$/, "").toLowerCase() || null : null;
}

/* A key from its three segments; undetermined with why when the view or the source states one not. */
/** @param {ViewRead | null | undefined} view @param {StandardSource | null | undefined} source @param {string | null} number
 *  @returns {InstrumentKeyAnswer} */
function compose(view, source, number) {
  const ik = isObj(view) && isObj(view.instrument_key) ? view.instrument_key : null;
  if (!ik || typeof ik.jurisdiction !== "string" || !SEGMENT.test(ik.jurisdiction))
    return { state: "undetermined", key: null,
             why: word("standards.why.active_jurisdiction_profiles_state") };
  if (!source || typeof source.key !== "string" || !SEGMENT.test(source.key))
    return { state: "undetermined", key: null,
             why: word("standards.why.source_states_key", { source: String(source ? `'${source.source}' ` : "") }) };
  if (!number) return { state: "undetermined", key: null, why: word("standards.why.citation_states_number") };
  return { state: "composed", key: `/eli/${ik.jurisdiction}/${source.key}/${number}`, source: source.source,
           basis: [ik.basis, source.basis].filter(Boolean).join("; ") };
}

/** R18: `instrumentKey({cite, view})` → `{state: "composed", key, source, basis}` or `{state: "undetermined", key:
 *  null, why}`. The source is R3's first match; no view, no match, a source with no `key` or a cite with no number is
 *  undetermined. Never throws.
 *  @param {{cite?: unknown, view?: ViewRead | null}} [args] @returns {InstrumentKeyAnswer} */
export function instrumentKey({ cite = null, view = null } = {}) {
  try {
    if (!isObj(view)) return { state: "undetermined", key: null, why: word("standards.why.active_jurisdiction_profile") };
    const m = matchSource(view, cite);
    if (!m) return { state: "undetermined", key: null,
                     why: word("standards.why.citation_matches_citation") };
    return compose(view, m.entry, numberIn(view, m.entry, String(cite), m.matched, m.groups));
  } catch {
    return { state: "undetermined", key: null, why: word("standards.why.citation_read_instrument") };
  }
}

/** R21: the instrument key a reading's reference names, with how it was read, or null. A `code_section` reference
 *  (`<code>:<section>`, `doctypes`' reading) names the source whose `code` is that code; any other reference is read
 *  as a citation through R3's patterns, over its label, then its key, then the reference itself. Never throws.
 *  @param {ViewRead | null | undefined} view @param {unknown} ref
 *  @returns {{key: string, how: "code_section" | "instrument_key"} | null} */
export function referenceKey(view, ref) {
  try {
    if (!isObj(view) || !isObj(ref)) return null;
    if (ref.ref_kind === "code_section" && typeof ref.ref_key === "string") {
      const i = ref.ref_key.indexOf(":");
      const code = i > 0 ? ref.ref_key.slice(0, i) : null, section = i > 0 ? ref.ref_key.slice(i + 1).trim() : "";
      const source = (Array.isArray(view.standard_sources) ? view.standard_sources : []).find((s) => s && s.code === code);
      const k = source && section ? compose(view, source, section.replace(/\s+/g, "").toLowerCase()) : null;
      if (k && k.state === "composed") return { key: k.key, how: "code_section" };
    }
    for (const text of [ref.label, ref.ref_key, ref.ref]) {
      if (typeof text !== "string" || !text.trim()) continue;
      const k = instrumentKey({ cite: text, view });
      if (k.state === "composed") return { key: k.key, how: "instrument_key" };
    }
    return null;
  } catch { return null; }
}

/** R19: the copy status a source's code states (`jurisdictions` R6), or `undetermined` when it states none.
 *  @param {ViewRead | null | undefined} view @param {StandardSource | null | undefined} source @returns {string} */
export function sourceCopy(view, source) {
  const code = codeOf(view, source);
  return code && typeof code.copy === "string" && ["official", "codifier", "undetermined"].includes(code.copy) ? code.copy : "undetermined";
}

/** R31: a portion path as R18 admits it: a string, non-blank once trimmed, of at most 200 characters. Pure, never
 *  throws; the one statement of the form, which R18's check and later modules (`inquiry-grammar` R13) read. */
export const PORTION_PATH_MAX = 200;
/** @param {unknown} value @returns {boolean} */
export function isPortionPath(value) {
  return typeof value === "string" && value.trim() !== "" && [...value].length <= PORTION_PATH_MAX;
}

/** The fold two citations are compared on: trimmed, white space collapsed, lower-cased. @param {unknown} s @returns {string} */
export const foldCite = (s) => String(s ?? "").trim().replace(/\s+/g, " ").toLowerCase();
