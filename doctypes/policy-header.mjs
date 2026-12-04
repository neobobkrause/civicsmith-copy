/* The header block of a policy (R26): what the document claims about itself — its series and
 * number, title, effective date, what it supersedes, its references, its coordinator, when its
 * review is due and its revision cycle — each read by the labels the active profiles give for
 * it (`vocabulary.policy_headers`, jurisdictions R69), never by labels held here, and its series
 * by the view's `standard_sources` entries with `series` (jurisdictions R63).
 *
 * MEASURED FIRST (R35) on 50 captured policies of one city and its police department
 * (`test/fixtures/policies.json`), against a member's reading of each header written before this
 * reader existed (`test/fixtures/policies-answers.json`). What is place-free and stays here: the
 * outline numbering (I., A., 1.), page furniture ("Page 1 of 28", a bare page number, a table of
 * contents), calendar date shapes, and that a label is followed by its value.
 *
 * HOW A HEADER IS FOUND. The header is anchored where a line opens with a series' label and the
 * series' number follows it (a series whose number is printed under its own label, as an
 * administrative instruction prints "NUMBER 71", is anchored by its label alone). A label a
 * printed layout scatters across lines ("DEPARTMENTAL / GENERAL / ORDER") is matched word by word
 * at the opening of successive lines. The block runs from the start of the anchor's page (a
 * boxed layout prints some labels above the series name) to the first line of page furniture,
 * outline heading or body text after the anchor; a revision memorandum in front of an order is
 * on an earlier page, so its own TO/DATE/SUBJECT are never the order's.
 *
 * WHAT IS NEVER DONE (R26). A date that is not a whole calendar date (a placeholder such as
 * "XX XX 21") is kept as written with `date: null` and why, never completed. A field not read is
 * absent and named in `missing`. Whether this copy is in force is not this reader's question. */
import { readerView, vocabulary, vocabRegex } from "../docprofile/doctypes/index.mjs";
import { localize } from "../bio-plane/src/setup-words/index.mjs";
/** @import { DoctypeCtx, Locate, Source } from "./index.mjs" */
/** @import { IndexedLine } from "./windows.mjs" */
/** @import { VocabularyEntry } from "../jurisdictions/types.mjs" */
/**
 * One header field as the document states it (R26): `text` as written, its extent and where it was read. A date field
 * (`effective`, `review_due`) also carries `date` (`YYYY-MM-DD`, or null with `why` for a placeholder); `type` carries
 * the series' `key` and `series`; `number` its `normal` form; a field read below R35's target carries `measured`.
 * @typedef {Object} HeaderValue
 * @property {string} text
 * @property {number} start
 * @property {number} end
 * @property {Source | null} source
 * @property {string | null} [date]
 * @property {string} [why]
 * @property {string} [key]
 * @property {string} [series]
 * @property {string} [normal]
 * @property {boolean} [inline]
 * @property {"below_target"} [measured]
 */
/**
 * The fields of a header block read so far, each absent until read (R26).
 * @typedef {Object} HeaderFields
 * @property {HeaderValue} [type]
 * @property {HeaderValue} [number]
 * @property {HeaderValue} [title]
 * @property {HeaderValue} [effective]
 * @property {HeaderValue} [supersedes]
 * @property {HeaderValue} [reference]
 * @property {HeaderValue} [coordinator]
 * @property {HeaderValue} [review_due]
 * @property {HeaderValue} [revision_cycle]
 * @property {true} [block_cut] set only on the finished block (`PolicyHeader`)
 */
/**
 * The header block of a policy (R26): each field read (absent when not read), the fields not read in `missing` with why
 * in `missing_why`, the block's extent, and `block_cut` when the block was cut at its bound (R40).
 * @typedef {Object} PolicyHeader
 * @property {HeaderValue} [type]
 * @property {HeaderValue} [number]
 * @property {HeaderValue} [title]
 * @property {HeaderValue} [effective]
 * @property {HeaderValue} [supersedes]
 * @property {HeaderValue} [reference]
 * @property {HeaderValue} [coordinator]
 * @property {HeaderValue} [review_due]
 * @property {HeaderValue} [revision_cycle]
 * @property {string[]} missing
 * @property {{[field: string]: string}} missing_why
 * @property {number} start
 * @property {number} end
 * @property {true} [block_cut]
 */
/**
 * What `readHeader` answers: the header block, or null with why.
 * @typedef {Object} HeaderReading
 * @property {PolicyHeader | null} header
 * @property {string | null} why
 */
/**
 * One part of a series' `normal` form (jurisdictions R3): a literal string, or a group of the number's match.
 * @typedef {string | NormalGroup | null} NormalPart
 */
/**
 * A group of the number's match in a `normal` form: `group` an index or a name, upper-cased or unpadded as asked, and
 * `default` where the group took no part in the match.
 * @typedef {Object} NormalGroup
 * @property {number | string} [group]
 * @property {boolean} [upper]
 * @property {boolean} [unpad]
 * @property {string} [default]
 */
/**
 * A policy series the view names (jurisdictions R63), compiled: its label as printed at the head of a document, its
 * number's form after the label and alone, its citation pattern and its `normal` form.
 * @typedef {Object} PolicySeries
 * @property {string} key
 * @property {string} series
 * @property {string} issuer
 * @property {RegExp} label
 * @property {string} labelText
 * @property {RegExp | null} numberOnly
 * @property {RegExp | null} number
 * @property {RegExp | null} cite
 * @property {NormalPart[] | null} normal
 */
/**
 * A header label the view gives (jurisdictions R69): the field it labels and its pattern.
 * @typedef {Object} HeaderLabel
 * @property {string} field
 * @property {RegExp} re
 */
/**
 * An entry of the view's `standard_sources`, as far as this reader reads it.
 * @typedef {Object} ViewSource
 * @property {string} [kind]
 * @property {string} [key]
 * @property {{key?: string, label?: string} | null} [series]
 * @property {{re?: string, flags?: string} | null} [cite]
 * @property {NormalPart[]} [normal]
 */
/**
 * An entry of the view's `policy_headers` vocabulary.
 * @typedef {Object} HeaderVocab
 * @property {string} field
 * @property {unknown} pattern
 */
/**
 * Where a header may be anchored: a line opening with a series' label, with its number where printed beside it.
 * @typedef {Object} Anchor
 * @property {PolicySeries} series
 * @property {number} start
 * @property {number} end
 * @property {{start: number, end: number, text: string} | null} number
 */
/**
 * A whole calendar date read off a text: `YYYY-MM-DD`, where it stands and as written.
 * @typedef {Object} DateRead
 * @property {string} date
 * @property {number} index
 * @property {string} text
 */

/** @type {ReadonlyArray<string>} */
export const HEADER_FIELDS = Object.freeze(["type", "number", "title", "effective", "supersedes", "reference",
                                            "coordinator", "review_due", "revision_cycle"]);
const DATE_FIELDS = new Set(["effective", "review_due"]);
/* The fields R35's out-of-sample measure (2026-10-07, 24 fresh policies) read correctly for fewer than 90% of the
   policies printing them: each carries `measured: "below_target"`, so a member checks it before relying on it, until a
   later out-of-sample measure reads it at 90% or more (R26; K2079). */
/** @type {ReadonlyArray<string>} */
export const BELOW_TARGET = Object.freeze(["coordinator", "review_due", "revision_cycle"]);
const ONE_LINE = new Set(["number", "revision_cycle"]);

/* ------------------------------------------------------------------ the view's series */

/** The source of a regular expression's named group `number`, so the number can be found
 *  after the series' label as well as inside a citation.
 *  @param {string} src @param {string} name @returns {string | null} */
function groupSource(src, name) {
  const at = src.indexOf(`(?<${name}>`);
  if (at < 0) return null;
  let depth = 0;
  for (let i = at; i < src.length; i++) {
    const c = src[i];
    if (c === "\\") { i++; continue; }
    if (c === "[") { const j = src.indexOf("]", i + 1); if (j < 0) return null; i = j; continue; }
    if (c === "(") depth++;
    else if (c === ")" && --depth === 0) return src.slice(at + name.length + 4, i);
  }
  return null;
}
/** @param {string} s @returns {string} */
const escapeRe = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** @param {string} src @param {string} flags @returns {RegExp | null} */
const compile = (src, flags) => { try { return new RegExp(src, flags); } catch { return null; } };

/** The policy series the view names (jurisdictions R63; `kind: "policy"` only): each with its label as printed at the
 *  head of a document (words at the opening of one line or of successive lines), its number's
 *  form, and its citation pattern.
 *  @param {DoctypeCtx} ctx @returns {PolicySeries[]} */
export function policySeries(ctx) {
  /** @type {PolicySeries[]} */
  const out = [];
  const sources = readerView(ctx).standard_sources;
  /** @type {Array<ViewSource | null>} */
  const list = Array.isArray(sources) ? sources : [];
  for (const s of list) {
    /* A policy series only: a standard's designation (`kind: "standard"`) is cited inside a policy's header, never
       the series the header names (K1933). */
    if (!s || s.kind !== "policy" || !s.series || typeof s.series !== "object" || typeof s.series.label !== "string" || !s.series.label.trim()) continue;
    if (typeof s.key !== "string" || typeof s.series.key !== "string") continue;
    const citeRe = s.cite && typeof s.cite.re === "string" ? s.cite.re : null;
    const cite = citeRe !== null ? s.cite : null;
    const flags = String((cite && cite.flags) || "").replace(/[^iu]/g, "");
    const numSrc = citeRe !== null ? groupSource(citeRe, "number") : null;
    const words = s.series.label.trim().split(/\s+/).map(escapeRe);
    /* One line, or the label's words each opening a line, with what a column layout prints
       beside them on the same line in between. */
    const label = compile(`^[ \\t]*(?:${words.join("[ \\t]+")}|${words.join("(?:[ \\t]+[^\\n]*)?\\n[ \\t]*")})(?![A-Za-z])`, "gim");
    const number = numSrc ? compile(`^[ \\t:.,#–—-]*(?:No\\.?|Number)?[ \\t:#]*\\n?[ \\t]*(${numSrc})(?![A-Za-z0-9])`, "i" + flags.replace("i", "")) : null;
    if (!label) continue;
    out.push({ key: `${s.key}.${s.series.key}`, series: s.series.key, issuer: s.key, label, labelText: s.series.label,
               numberOnly: numSrc ? compile(`^(?<number>${numSrc})$`, flags) : null,
               number, cite: citeRe !== null ? compile(citeRe, flags + "g") : null, normal: Array.isArray(s.normal) ? s.normal : null });
  }
  return out;
}

/** A number's normal form from the series' `normal` parts over the match's groups (jurisdictions R3's parts: a
 *  literal string, or `{group, upper?, unpad?, default?}`, `group` an index or a name); absent, the number as matched.
 *  @param {NormalPart[] | null} parts @param {RegExpExecArray} m @returns {string} */
function normalOf(parts, m) {
  /* The series' number pattern always holds the group `number`, and it always takes part in the match. */
  const number = (m.groups && m.groups.number) ?? "";
  if (!Array.isArray(parts) || !parts.length) return number;
  let out = "";
  for (const part of parts) {
    if (typeof part === "string") { out += part; continue; }
    if (!part || (typeof part.group !== "number" && typeof part.group !== "string")) continue;
    let g = typeof part.group === "number" ? m[part.group] : (m.groups ? m.groups[part.group] : undefined);
    if (g == null) g = typeof part.default === "string" ? part.default : "";
    if (part.unpad) g = g.replace(/^0+(?=.)/, "");
    if (part.upper) g = g.toUpperCase();
    out += g;
  }
  return out || number;
}

/** The header labels the view gives, by field (jurisdictions R69).
 *  @param {DoctypeCtx} ctx @returns {HeaderLabel[]} */
export function headerLabels(ctx) {
  /** @type {HeaderLabel[]} */
  const out = [];
  /** @type {VocabularyEntry[]} */
  const entries = vocabulary(ctx, "policy_headers");
  for (const e of entries) {
    if (e.field == null || !HEADER_FIELDS.includes(e.field)) continue;
    /** @type {RegExp | null} */
    const re = vocabRegex(e.pattern, /** @param {string} src */ (src) => `(?<![A-Za-z0-9(])(?:${src})(?![A-Za-z0-9])[ \\t]*:?`, "gm");
    if (re) out.push({ field: e.field, re });
  }
  return out;
}

/* ------------------------------------------------------------------------ the lines */

/** @param {string} raw @returns {IndexedLine[]} */
function linesOf(raw) {
  /** @type {IndexedLine[]} */
  const out = [];
  let at = 0;
  for (const text of raw.split("\n")) { out.push({ start: at, end: at + text.length, text }); at += text.length + 1; }
  return out;
}
/* Page furniture, the same in any document: a page counter, a bare page number or roman
   numeral, a table of contents' marker. */
const FURNITURE = /^\s*(?:Page\s+\d+\s+of\s+\d+|\d{1,3}|[ivxlc]{1,6}|.*\bTOC\b.*|TABLE OF CONTENTS?)\s*$/i;
/* An outline heading opening a line: I., IV., A., 1., a., 1) — place-free. */
const OUTLINE = /^\s*(?:[IVXL]{1,6}|[A-Z]|\d{1,2}|[a-z])[.)][ \t]+\S/;
/* Body text: a line of prose, eight words or more and mostly lower case, as no header value is
   printed (a header prints labels, names, numbers and dates). */
/** @param {string} t @returns {boolean} */
const isBody = (t) => {
  const words = t.trim().split(/\s+/);
  const letters = t.replace(/[^A-Za-z]/g, "");
  return words.length >= 8 && letters.length >= 30 && t.replace(/[^a-z]/g, "").length / letters.length >= 0.7;
};

/* A line set in capitals, as a title is. */
/** @param {string} t @returns {boolean} */
const caps = (t) => { const letters = t.replace(/[^A-Za-z]/g, ""); return letters.length >= 4 && t.replace(/[^A-Z]/g, "").length / letters.length >= 0.85; };

/* ------------------------------------------------------------------------- the dates */

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MON = "(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)";
const DATE = new RegExp(`(?<![A-Za-z0-9])(?:(?<d1>\\d{1,2})[ \\t]+(?<m1>${MON})\\.?[ \\t]+(?<y1>\\d{4}|\\d{2})|(?<m2>${MON})\\.?[ \\t]+(?<d2>\\d{1,2}),?[ \\t]+(?<y2>\\d{4})|(?<m3>\\d{1,2})/(?<d3>\\d{1,2})/(?<y3>\\d{4}|\\d{2}))(?![A-Za-z0-9])`, "gi");
/* A date with blanks left in it ("XX XX 21", "XX MMM 20", "XX March 26", "DD MMM YY"): a placeholder, kept as
   written. */
const PLACEHOLDER = /(?<![A-Za-z0-9])(?:XX|DD|\d{1,2})[ \t]+(?:XX|MMM?|[A-Za-z]{3,9})\.?[ \t]+(?:XX|YY(?:YY)?|\d{2,4})(?![A-Za-z0-9])/;
/** @param {string} t @returns {boolean} */
const isPlaceholder = (t) => PLACEHOLDER.test(t) && /\b(?:XX|MMM?|DD|YY(?:YY)?)\b/.test(t);

/** A whole calendar date read off `text`, or null. A two-digit year is read 00–49 as the
 *  2000s and 50–99 as the 1900s, which the 50 measured headers bear out (1981 to 2024).
 *  @param {string | null | undefined} text @returns {DateRead | null} */
export function readDate(text) {
  DATE.lastIndex = 0;
  const m = DATE.exec(String(text || ""));
  /* A match of DATE always has its groups, and one of its three years. */
  if (!m || !m.groups) return null;
  const g = m.groups;
  const y = g.y1 || g.y2 || g.y3;
  if (y === undefined) return null;
  const monthName = g.m1 || g.m2;
  const month = monthName ? MONTHS.indexOf(monthName.slice(0, 3).toLowerCase()) + 1 : Number(g.m3);
  const day = Number(g.d1 || g.d2 || g.d3);
  const year = y.length === 4 ? Number(y) : Number(y) + (Number(y) < 50 ? 2000 : 1900);
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (!(month >= 1 && month <= 12) || probe.getUTCDate() !== day || probe.getUTCMonth() !== month - 1) return null;
  return { date: `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`, index: m.index, text: m[0] };
}

/* ------------------------------------------------------------------------ the header */

/** @param {string} s @returns {string} */
const tidy = (s) => String(s || "").replace(/[ \t]*\n[ \t]*/g, " ").replace(/\s+/g, " ").replace(/^[\s:–—-]+|[\s:;,]+$/g, "");

/** A span of the raw text as a field: `{text, start, end, source}`, the text as written
 *  (lines joined by a space), its extent trimmed of space and the label's colon.
 *  @param {string} raw @param {number} start @param {number} end @param {Locate} locate @returns {HeaderValue | null} */
function field(raw, start, end, locate) {
  while (start < end && /[\s:]/.test(raw.charAt(start))) start++;
  while (end > start && /[\s:;,]/.test(raw.charAt(end - 1))) end--;
  if (end <= start) return null;
  return { text: tidy(raw.slice(start, end)), start, end, source: locate(start) || null };
}

/** Where a header may be anchored: each line opening with a series' label, with its number where the series prints
 *  it beside the label, first the earliest (with a number where two begin together).
 *  @param {string} raw @param {PolicySeries[]} series @param {HeaderLabel[]} labels @returns {Anchor[]} */
function anchors(raw, series, labels) {
  /** @type {Anchor[]} */
  const out = [];
  for (const s of series) {
    s.label.lastIndex = 0;
    for (const m of raw.matchAll(s.label)) {
      /* A label opening a line of prose ("Administrative Instruction is to provide …") is the
         body naming its own kind, not the header. */
      const lineEnd = raw.indexOf("\n", m.index + m[0].length);
      if (isBody(raw.slice(m.index, lineEnd < 0 ? raw.length : lineEnd))) continue;
      const after = raw.slice(m.index + m[0].length, m.index + m[0].length + 80);
      const n = s.number ? s.number.exec(after) : null;
      /** @type {{start: number, end: number, text: string} | null} */
      let number = null;
      if (n) {
        /* Group 1 always takes part in a match of the series' number. */
        const text = n[1] ?? "";
        const start = m.index + m[0].length + n.index + n[0].indexOf(text);
        number = { start, text, end: start + text.length };
      }
      /** @type {Anchor} */
      const hit = { series: s, start: m.index + (m[0].length - m[0].trimStart().length), end: m.index + m[0].length, number };
      /* A header prints its labels around its series' name: one within the next few lines,
         else this is a citation set on a line of its own. */
      const from = hit.number ? hit.number.end : hit.end;
      let stop = from;
      for (let k = 0; k < 6 && stop >= 0; k++) stop = raw.indexOf("\n", stop + 1);
      const near = raw.slice(m.index, stop < 0 ? raw.length : stop);
      if (!labels.some((l) => { l.re.lastIndex = 0; return l.re.test(near); })) continue;
      out.push(hit);
    }
  }
  return out.sort((x, y) => x.start - y.start || (y.number ? 1 : 0) - (x.number ? 1 : 0));
}

/** Where the header block begins: the anchor's line, and the lines above it a boxed layout prints there (labels,
 *  numbers, short values), back to the first line that ends a sentence or reads as prose. A revision memorandum in
 *  front of an order ends in its signature, after prose, so its own TO, DATE and SUBJECT are never the order's.
 *  @param {IndexedLine[]} lines @param {number} offset @returns {number} */
function blockStart(lines, offset) {
  let i = lines.findIndex((l) => offset >= l.start && offset <= l.end);
  if (i < 0) return 0;
  let k = 0;
  while (i > 0 && k < 12) {
    const t = lineAt(lines, i - 1).text.trim();
    if (t && (isBody(t) || /\.\s*$/.test(t) && !/\b(?:Rev|No|Nos)\.$/.test(t) || t.split(/\s+/).length > 12)) break;
    i--; k++;
  }
  return lineAt(lines, i).start;
}
/** The line at `i`, which every caller asks within the list (a line past it is the TypeError reading it always was).
 *  @param {IndexedLine[]} lines @param {number} i @returns {IndexedLine} */
function lineAt(lines, i) {
  const l = lines[i];
  if (l === undefined) throw new TypeError(`no line ${i}`);
  return l;
}

/** The header block of a policy (R26), or `{header: null, why}`. The block is the first anchor's; where the same
 *  series and number anchor again further on and that block reads more fields, it is that one: a revision
 *  memorandum's running header ("DEPARTMENTAL GENERAL ORDER D-4 Effective Date:") prints the order's name and one
 *  field above the order's own header.
 *  @param {DoctypeCtx} ctx @param {string | null | undefined} raw @param {Locate} [locate] @returns {HeaderReading} */
export function readHeader(ctx, raw, locate = () => null) {
  raw = String(raw || "");
  const series = policySeries(ctx);
  const labels = headerLabels(ctx);
  if (!series.length && !labels.length)
    return { header: null, why: localize("doctypes.policy-header.no_series_or_labels", "the active jurisdiction profiles give no policy series and no policy header labels, so no header is read") };
  const all = anchors(raw, series, labels);
  const first = all[0] || null;
  let best = readAt(raw, labels, first, locate);
  /** @param {HeaderReading} r @returns {number} */
  const fields = (r) => (r.header ? HEADER_FIELDS.length - r.header.missing.length : -1);
  for (const a of all.slice(1)) {
    if (!first || a.series !== first.series || !a.number || !first.number || a.number.text !== first.number.text) continue;
    const r = readAt(raw, labels, a, locate);
    if (fields(r) > fields(best)) best = r;
  }
  return best;
}

/** The lines of `raw` from `lo` (a line's start) to the end of the line holding `hi`, offsets absolute (`full` when
 *  the text ends there).
 *  @param {string} raw @param {number} lo @param {number} hi @returns {{lines: IndexedLine[], full: boolean}} */
function linesBetween(raw, lo, hi) {
  const nl = hi >= raw.length ? -1 : raw.indexOf("\n", hi);
  const stop = nl < 0 ? raw.length : nl;
  /** @type {IndexedLine[]} */
  const out = [];
  let at = lo;
  for (const text of raw.slice(lo, stop).split("\n")) { out.push({ start: at, end: at + text.length, text }); at += text.length + 1; }
  return { lines: out, full: nl < 0 };
}
const REGION = 1 << 16;
/* How far into a text a header's first label is looked for when no series anchors one, and how far past its anchor a
   header block runs (R40; protective, K4868): a header stands on the first page. */
const HEADER_SCAN = 1 << 14;
const HEADER_BLOCK = 1 << 16;

/** The header block read from one anchor (or, with none, from the first label). R37: a header is read from the lines
 *  around its anchor (14 above it, and as far below as the block and its title run), widened until the reading stays
 *  inside them, so a large text is never cut into a list of all its lines; the answer is the whole text's.
 *  @param {string} raw @param {HeaderLabel[]} labels @param {Anchor | null} a @param {Locate} locate
 *  @returns {HeaderReading} */
function readAt(raw, labels, a, locate) {
  if (!a) return readAtLines(raw, labels, null, locate, null, true).result;
  let lo = a.start > 0 ? raw.lastIndexOf("\n", a.start - 1) + 1 : 0;
  for (let k = 0; k < 14 && lo > 0; k++) lo = lo - 1 > 0 ? raw.lastIndexOf("\n", lo - 2) + 1 : 0;
  for (let hi = a.start + REGION; ; hi *= 2) {
    const { lines, full } = linesBetween(raw, lo, hi);
    const r = readAtLines(raw, labels, a, locate, lines, full);
    if (full || !r.exhausted) return r.result;
  }
}

/** `readAt` over the given lines; `exhausted` says the reading ran to the last of them without `full` text behind it.
 *  @param {string} raw @param {HeaderLabel[]} labels @param {Anchor | null} a @param {Locate} locate
 *  @param {IndexedLine[] | null} given @param {boolean} full @returns {{result: HeaderReading, exhausted?: boolean}} */
function readAtLines(raw, labels, a, locate, given, full) {
  let lines = given;
  let exhausted = false;
  /* With an anchor the lines are always given. */
  const from = a && lines ? blockStart(lines, a.start) : 0;
  /* The block's end: the first line after the anchor (or, with none, after the first label)
     that is page furniture, an outline heading or body text. */
  /* R40: with no anchor the first label is looked for in the first HEADER_SCAN characters and no further, so a text of
     blank lines is not tried for a label from each of them (the labels' patterns may begin with `^\s*`, which reads on
     through every blank line it meets). */
  const firstLabel = a ? null : (() => {
    /** @type {number | null} */
    let best = null;
    const head = raw.length > HEADER_SCAN ? raw.slice(0, HEADER_SCAN) : raw;
    for (const l of labels) { l.re.lastIndex = from; const m = l.re.exec(head); if (m && (!best || m.index < best)) best = m.index; }
    return best;
  })();
  const after = a ? (a.number ? a.number.end : a.end) : firstLabel;
  if (after === null || after === undefined)
    return { result: { header: null, why: raw.length > HEADER_SCAN
      ? localize("doctypes.policy-header.no_block_window", "no line of this text opens with a policy series the active profiles name, and no header label they give is printed in its first {chars} characters, where a header stands", { chars: String(HEADER_SCAN) })
      : localize("doctypes.policy-header.no_block", "no line of this text opens with a policy series the active profiles name, and no header label they give is printed in it") } };
  if (!lines) lines = linesOf(raw);
  let end = raw.length, endLine = lines.length;
  let stopped = false, blockCut = false;
  for (let i = 0; i < lines.length; i++) {
    const l = lineAt(lines, i);
    if (l.start <= after) continue;
    /* R40: a header block runs no further than HEADER_BLOCK characters past its anchor (a page holds a header, not a
       hundred thousand lines of blanks), and the answer says when the block was cut there. */
    if (l.start - after > HEADER_BLOCK) { end = l.start; endLine = i; stopped = true; blockCut = true; break; }
    if (FURNITURE.test(l.text) || OUTLINE.test(l.text) || (isBody(l.text) && !labels.some((x) => { x.re.lastIndex = 0; const m = x.re.exec(l.text); return m && m.index <= l.text.length - l.text.trimStart().length; }))) {
      end = l.start; endLine = i; stopped = true; break;
    }
  }
  if (!full && !stopped) exhausted = true;

  /* Every label printed in the block, longest first where two begin together, never two
     overlapping; the anchor and its number are boundaries too. */
  /** @type {Array<{field: string, start: number, end: number}>} */
  const hits = [];
  for (const l of labels) {
    l.re.lastIndex = 0;
    for (const m of raw.slice(from, end).matchAll(l.re)) hits.push({ field: l.field, start: from + m.index, end: from + m.index + m[0].length });
  }
  hits.sort((x, y) => x.start - y.start || (y.end - y.start) - (x.end - x.start));
  /** @type {Array<{field: string, start: number, end: number}>} */
  const taken = [];
  for (const h of hits) if (!taken.some((t) => h.start < t.end && t.start < h.end)) taken.push(h);
  const bounds = [...taken.map((t) => t.start)];
  if (a) { bounds.push(a.start); if (a.number) bounds.push(a.number.start); }
  bounds.sort((x, y) => x - y);
  /** @param {number} at @returns {number} */
  const nextBound = (at) => { for (const b of bounds) if (b >= at) return b; return end; };

  /** @type {HeaderFields} */
  const header = {};
  /** @type {{[field: string]: string}} */
  const why = {};
  /** @type {Set<number>} */
  const usedDates = new Set();
  /* The raw extent of each label's value: from the label to the next label or boundary. */
  const spans = taken.map((t) => ({ ...t, vEnd: Math.min(nextBound(t.end), end) }));
  for (const s of spans) {
    /* A label of the type bounds the fields beside it; the type itself is the series the anchor names (R26). */
    if (s.field === "type" || fieldOf(header, s.field)) continue;
    let vEnd = s.vEnd;
    if (ONE_LINE.has(s.field)) { const nl = raw.indexOf("\n", raw.slice(s.end, vEnd).trim() ? s.end + (raw.slice(s.end).length - raw.slice(s.end).trimStart().length) : s.end); if (nl >= 0 && nl < vEnd) vEnd = nl; }
    if (DATE_FIELDS.has(s.field)) {
      const beside = field(raw, s.end, vEnd, locate);
      if (beside && !readDate(beside.text) && isPlaceholder(beside.text)) {
        setFieldOf(header, s.field, { ...beside, date: null,
          why: localize("doctypes.policy-header.placeholder_date", "this date is not a whole calendar date as printed (a placeholder), so it is kept as written and not completed") });
        continue;
      }
      /* Beside its label; else, as a boxed layout prints it, below labels that are not dates, up to the next date
         label: the first whole date there. */
      let d = readDate(raw.slice(s.end, vEnd)), base = s.end;
      if (!d) {
        const nextDateLabel = spans.find((o) => o !== s && o.start >= s.end && DATE_FIELDS.has(o.field));
        const dd = readDate(raw.slice(s.end, nextDateLabel ? nextDateLabel.start : end));
        if (dd) d = dd;
      }
      if (d && !usedDates.has(base + d.index)) {
        const start = base + d.index;
        usedDates.add(start);
        setFieldOf(header, s.field, { text: d.text, date: d.date, start, end: start + d.text.length, source: locate(start) || null });
        continue;
      }
      why[s.field] = beside ? localize("doctypes.policy-header.no_date_beside", "its label is printed with no calendar date beside it or below it in the header")
        : localize("doctypes.policy-header.nothing_beside", "its label is printed with nothing beside it");
      continue;
    }
    /* A value printed beside its label ends at its line where the next line is set in capitals and the value is not:
       that line is the order's own name under the block, not the value's continuation. The title is excepted: an
       old layout prints index terms under its label, then the name, which the title reading below takes. */
    if (s.field !== "title") {
      const nl = raw.indexOf("\n", s.end);
      const own = nl < 0 ? "" : raw.slice(s.end, nl);
      if (nl >= 0 && nl < vEnd && own.trim() && !caps(own)) {
        const next = raw.slice(nl + 1, raw.indexOf("\n", nl + 1) < 0 ? raw.length : raw.indexOf("\n", nl + 1));
        if (caps(next)) vEnd = nl;
      }
    }
    const f = field(raw, s.end, vEnd, locate);
    if (f) setFieldOf(header, s.field, f); else why[s.field] = localize("doctypes.policy-header.nothing_beside", "its label is printed with nothing beside it");
  }

  /* The series and number: the anchor's, or a number label's value in the series' form. */
  if (a) {
    header.type = { text: tidy(raw.slice(a.start, a.end)), key: a.series.key, series: a.series.series, start: a.start, end: a.end,
                    source: locate(a.start) || null };
    if (a.number) header.number = { text: a.number.text, start: a.number.start, end: a.number.end, source: locate(a.number.start) || null };
  }
  /* The number, in the series' form, and its normal form (jurisdictions R63, R3): a number read under a number label
     is the series' only where the series reads it. */
  if (header.number && a) {
    const m = a.series.numberOnly ? a.series.numberOnly.exec(header.number.text.trim()) : null;
    if (!m) {
      why.number = localize("doctypes.policy-header.number_form", "\"{number}\" is printed as the number, and {series} does not read a number in that form", { number: String(header.number.text), series: String(a.series.labelText) });
      delete header.number;
    } else header.number.normal = normalOf(a.series.normal, m);
  }

  /* The title: printed beside the number ("K-03: USE OF FORCE"), else the order's own name
     printed in capitals under the block, else the title label's value. */
  if (a && a.number) {
    const lineEnd = raw.indexOf("\n", a.number.end);
    const rest = raw.slice(a.number.end, lineEnd < 0 ? raw.length : lineEnd);
    const m = /^[ \t]*:[ \t]*(\S.*)$/.exec(rest);
    if (m) {
      /* Group 1 always takes part in the match. */
      const named = m[1] ?? "";
      let start = a.number.end + rest.indexOf(named), stop = lineEnd < 0 ? raw.length : lineEnd;
      /* Its continuation lines, up to the first label. */
      for (const l of lines) {
        if (l.start <= stop) continue;
        if (l.start >= end || taken.some((t) => t.start >= l.start && t.start <= l.start + (l.text.length - l.text.trimStart().length))) break;
        stop = l.end;
      }
      const f = field(raw, start, stop, locate);
      if (f) header.title = { ...f, inline: true };
    }
  }
  if (!(header.title && header.title.inline)) {
    let i = endLine;
    while (i < lines.length && (FURNITURE.test(lineAt(lines, i).text) || !lineAt(lines, i).text.trim())) i++;
    if (!full && i >= lines.length - 1) exhausted = true;
    if (i < lines.length && !OUTLINE.test(lineAt(lines, i).text) && caps(lineAt(lines, i).text)) {
      let j = i;
      while (j + 1 < lines.length && caps(lineAt(lines, j + 1).text) && !OUTLINE.test(lineAt(lines, j + 1).text) && !FURNITURE.test(lineAt(lines, j + 1).text)) j++;
      if (!full && j + 1 >= lines.length - 1) exhausted = true;
      const f = field(raw, lineAt(lines, i).start, lineAt(lines, j).end, locate);
      if (f) header.title = f;
    }
  }
  /* A title label's value ending in the order's own name in capitals (an old layout prints its
     index terms under the label, then the title): the title is that name. */
  if (header.title && !header.title.inline) {
    const title = header.title;
    const inTitle = lines.filter((l) => l.start >= title.start && l.end <= title.end && l.text.trim());
    let k = inTitle.length;
    while (k > 0 && caps(lineAt(inTitle, k - 1).text)) k--;
    if (k > 0 && k < inTitle.length) {
      const f = field(raw, lineAt(inTitle, k).start, lineAt(inTitle, inTitle.length - 1).end, locate);
      if (f) header.title = f;
    }
  }
  /* A footnote's mark printed against a title's last word ("the Use of Force1"). */
  if (header.title && /[a-z]\d{1,2}$/.test(header.title.text)) {
    const mark = /\d{1,2}$/.exec(header.title.text);
    /* The test just above found the mark, so this match always succeeds. */
    const cut = mark ? mark[0].length : 0;
    header.title = { ...header.title, text: header.title.text.slice(0, -cut), end: header.title.end - cut };
  }
  /* A title label's value with the dates a boxed layout prints beside it taken out. */
  if (header.title && header.title.text) {
    const d = readDate(header.title.text);
    if (d && d.index > 0 && d.index + d.text.length >= header.title.text.length - 1) header.title.text = tidy(header.title.text.slice(0, d.index));
  }

  if (header.title) delete header.title.inline;
  for (const f of BELOW_TARGET) { const v = fieldOf(header, f); if (v) v.measured = "below_target"; }
  const missing = HEADER_FIELDS.filter((f) => !fieldOf(header, f));
  for (const f of missing) if (!why[f]) why[f] = f === "type"
    ? localize("doctypes.policy-header.no_series_type", "no line of this text opens with a policy series the active jurisdiction profiles name")
    : localize("doctypes.policy-header.no_label", "no label the active jurisdiction profiles give for this field is printed in the header block");
  /** @type {PolicyHeader} */
  const block = { ...header, missing, missing_why: why, start: from, end };
  if (blockCut) block.block_cut = true;
  return { exhausted, result: { header: block, why: null } };
}

/** A header field by its name (one of HEADER_FIELDS), or undefined when not read.
 *  @param {HeaderFields} h @param {string} f @returns {HeaderValue | undefined} */
export function fieldOf(h, f) {
  switch (f) {
    case "type": return h.type;
    case "number": return h.number;
    case "title": return h.title;
    case "effective": return h.effective;
    case "supersedes": return h.supersedes;
    case "reference": return h.reference;
    case "coordinator": return h.coordinator;
    case "review_due": return h.review_due;
    case "revision_cycle": return h.revision_cycle;
    default: return undefined;
  }
}
/** Sets a header field by its name (one of HEADER_FIELDS, as every label's field is).
 *  @param {HeaderFields} h @param {string} f @param {HeaderValue} v @returns {void} */
function setFieldOf(h, f, v) {
  switch (f) {
    case "type": h.type = v; break;
    case "number": h.number = v; break;
    case "title": h.title = v; break;
    case "effective": h.effective = v; break;
    case "supersedes": h.supersedes = v; break;
    case "reference": h.reference = v; break;
    case "coordinator": h.coordinator = v; break;
    case "review_due": h.review_due = v; break;
    case "revision_cycle": h.revision_cycle = v; break;
    default: break;
  }
}

/** Does any line of `raw` open with a policy series' label of the view's, with the header labels near it (R26)? The
 *  header's `type` is read only from such an anchor, so with none a text is no policy's.
 *  @param {DoctypeCtx} ctx @param {string | null | undefined} raw @returns {boolean} */
export function headerAnchored(ctx, raw) {
  return anchors(String(raw || ""), policySeries(ctx), headerLabels(ctx)).length > 0;
}
