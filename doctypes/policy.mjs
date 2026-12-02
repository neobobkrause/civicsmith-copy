/* A policy: one item of a numbered series a body or organisation issues (an administrative instruction, a general or
 * special order, a training bulletin, a board policy, a company's policy) (R25–R34; T35-12; POLICIES L2, PO13).
 *
 * MEASURED FIRST (R35). The reader was built only after its header reading was measured on 50 captured policies of
 * one city and its police department (`test/fixtures/policies.json`, read as the plane reads them) against a member's
 * reading of each header written before any reader existed: 46 of 50 headers read wholly right (92%; the record of
 * the measurement is the job record `build/jobs/T35/doctypes.md`). The four it misses are layouts no label reading
 * reaches without guessing: a series name misspelt in the document itself, a date printed with no label, a header
 * whose text layer lost a word of the series name, and a scanned two-column header the OCR interleaves.
 *
 * WHAT IS LOCAL AND WHAT IS NOT (R3, R20). Which series exist, how each is labelled and numbered, and the labels a
 * header prints are the active profiles' (`standard_sources` with `series`, jurisdictions R63; `policy_headers`,
 * R69). The outline numbering (I., A., 1., a., 1)), page furniture, calendar date shapes and the English words
 * that state applicability, a table of responsible parties and a period of time are place-free and stay here.
 *
 * READINGS, NEVER FORCE (R32). Nothing here says whether a provision is required, recommended, allowed or
 * discretionary, or who holds a discretion: a member confirms a force in `standards`, on the document's own words.
 * Nothing is recorded as a standard, a duty or a law relation (R15). A timeframe is a reading, never a deadline. */
import { CONFIDENCE, CONTRACT, alsoSatisfies } from "../docprofile/doctypes/index.mjs";
import { event, worstSignificance, isMeaningful, bySeverity } from "../site-profiles/index.mjs";
import { readDefinitions, textDigest } from "./sections.mjs";
import { readHeader, headerAnchored, policySeries, headerLabels, fieldOf, HEADER_FIELDS } from "./policy-header.mjs";
import { lineIndex, counted, spend } from "./windows.mjs";
import { localize } from "../bio-plane/src/setup-words/index.mjs";
/** @import { Doctype, DoctypeCtx, Locate, Source } from "./index.mjs" */
/** @import { IndexedLine } from "./windows.mjs" */
/** @import { PolicyHeader } from "./policy-header.mjs" */
/** @import { Section, Definition } from "./sections.mjs" */
/**
 * An extent of the text, as a table's or a passage's.
 * @typedef {Object} Extent
 * @property {number} start
 * @property {number} end
 */
/**
 * Where a passage was placed (R33): the path of the deepest section holding it, or null with why.
 * @typedef {Object} Placement
 * @property {string[] | null} section
 * @property {string} [why]
 */
/**
 * A passage stating to whom or what the policy applies (R29): an extent, never resolved to an office, unit or person.
 * @typedef {Object} PolicyApplicability
 * @property {number} start
 * @property {number} end
 * @property {Source | null} source
 * @property {string[] | null} section
 * @property {string} [why]
 */
/**
 * A row of a responsible-party and action table (R30): the cells as written and the step number printed.
 * @typedef {Object} PolicyResponsibility
 * @property {string} party
 * @property {string} action
 * @property {string} step
 * @property {number} start
 * @property {number} end
 * @property {Source | null} source
 * @property {string[] | null} section
 * @property {string} [why]
 */
/**
 * A responsible-party table whose columns cannot be told apart (R30): its extent and why it was not read.
 * @typedef {Object} PolicyTableUnread
 * @property {number} start
 * @property {number} end
 * @property {Source | null} source
 * @property {string} why
 * @property {string[] | null} section
 */
/**
 * A passage stating a period or a time limit (R31); `amount` and `units` only where the text states them plainly.
 * @typedef {Object} PolicyTimeframe
 * @property {string} text
 * @property {number} [amount]
 * @property {string} [units]
 * @property {number} start
 * @property {number} end
 * @property {Source | null} source
 * @property {string[] | null} section
 * @property {string} [why]
 */
/**
 * A timeframe as read, before it is placed in a section.
 * @typedef {Object} TimeframeText
 * @property {string} text
 * @property {number} [amount]
 * @property {string} [units]
 * @property {number} start
 * @property {number} end
 * @property {Source | null} source
 */
/**
 * What `readResponsibilities` reads: the rows, the tables left unread, and every table's extent.
 * @typedef {Object} PolicyResponsibilities
 * @property {PolicyResponsibility[]} rows
 * @property {PolicyTableUnread[]} unread
 * @property {Extent[]} extents
 */
/**
 * The stated count of each reading (R33), and of the passages of each placed in no section.
 * @typedef {Object} PolicyCounts
 * @property {number} sections
 * @property {number} definitions
 * @property {number} definitions_unplaced
 * @property {number} applicability
 * @property {number} applicability_unplaced
 * @property {number} responsibilities
 * @property {number} responsibilities_unplaced
 * @property {number} timeframes
 * @property {number} timeframes_unplaced
 * @property {number} responsibilities_unread
 */
/**
 * The policy readings of a text (R26–R31, R33).
 * @typedef {Object} PolicyReading
 * @property {PolicyHeader | null} header
 * @property {string | null} header_why
 * @property {Section[]} sections
 * @property {string | null} sections_why
 * @property {{[path: string]: string}} section_digests
 * @property {Definition[]} definitions
 * @property {PolicyApplicability[]} applicability
 * @property {PolicyResponsibility[]} responsibilities
 * @property {PolicyTableUnread[]} responsibilities_unread
 * @property {PolicyTimeframe[]} timeframes
 * @property {PolicyCounts} counts
 */
/**
 * What `policy.parse` answers: the readings, no entities, the other types the document also satisfies, and when.
 * @typedef {PolicyReading & {entities: never[], also_satisfies: string[], at: string | null}} PolicyParse
 */
/**
 * What `policy.detect` answers (R25): CERTAIN with its signals, or no match with why.
 * @typedef {Object} PolicyDetection
 * @property {boolean} match
 * @property {string} confidence
 * @property {string} [why]
 * @property {string[]} [signals]
 */
/**
 * An `instrument_changed` event (site-profiles' catalogue) naming a header field or a section (R34).
 * @typedef {Object} PolicyEvent
 * @property {string} type
 * @property {string} significance
 * @property {string} key
 * @property {string[]} [section]
 * @property {string[]} [moved]
 * @property {string | null} was
 * @property {string | null} now
 * @property {string} why
 */
/**
 * What `policy.assess` answers (R34, R23): the changes between two readings, or, where neither side's header nor
 * sections could be compared, nothing claimed and why.
 * @typedef {Object} PolicyAssessment
 * @property {boolean | null} meaningful
 * @property {string | null} significance
 * @property {PolicyEvent[]} events
 * @property {null} confirmed
 * @property {boolean} [header_compared]
 * @property {string | null} header_why
 * @property {boolean} [sections_compared]
 * @property {string | null} sections_why
 * @property {string} why
 */
/**
 * A marker kind of the outline that runs in a sequence: its first value and the value after a given one.
 * @typedef {Object} SequenceKind
 * @property {"roman" | "upper" | "numeral" | "lower" | "paren"} kind
 * @property {RegExp} re
 * @property {string} first
 * @property {(v: string) => string | null} next
 */
/**
 * "A - 1.": an item numbered under its lettered part, which runs in no sequence of its own.
 * @typedef {Object} DashedKind
 * @property {"dashed"} kind
 * @property {RegExp} re
 * @property {null} first
 * @property {null} next
 */
/**
 * An open level of the outline while it is read.
 * @typedef {Object} OpenLevel
 * @property {string} kind
 * @property {number} rank
 * @property {string} value
 * @property {Section} entry
 */

/* ------------------------------------------------------------------------ lines */

/* R38: the lines of a text are held as offsets (./windows.mjs `lineIndex`) and a line is cut from the text when it is
   read, so a large text is never split into a list of its lines. */
/** @param {IndexedLine} l @returns {number} */
const indentOf = (l) => l.text.length - l.text.trimStart().length;
/* Page furniture, which no section is: a page counter, a bare page number. */
const FURNITURE = /^\s*(?:Page\s+\d+\s+of\s+\d+|\d{1,3})\s*$/i;
/* A line set in capitals. */
/** @param {string} t @returns {boolean} */
const caps = (t) => { const letters = t.replace(/[^A-Za-z]/g, ""); return letters.length >= 4 && t.replace(/[^A-Z]/g, "").length / letters.length >= 0.85; };
/* A line opening with an outline marker. */
const OUTLINE_LINE = /^\s*(?:[IVX]{1,5}|[A-Z]|\d{1,2}|[a-z])[.)]\s+\S/;
/* A table of contents' line: dot leaders, or a heading ending in its page number. */
const DOT_LEADERS = /\.{4,}/;
const PAGE_NUMBER_END = /\s\d{1,3}\s*$/;
/** Is this line a contents entry: dot leaders, or a heading with no lower-case letter that ends in its page number? Read
 *  in work linear in the line (R40): the heading is what stands before the page number, which is found from the line's end.
 *  @param {string} t @returns {boolean} */
function isTocLine(t) {
  if (DOT_LEADERS.test(t)) return true;
  const m = PAGE_NUMBER_END.exec(t);
  if (!m) return false;
  const head = t.slice(0, m.index);
  return !/[a-z]/.test(head) && /[A-Z]/.test(head);
}

/* ------------------------------------------------------------- the outline sections */

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV", "XV", "XVI",
               "XVII", "XVIII", "XIX", "XX"];
/** @param {string} v @returns {string | null} */
const nextLetter = (v) => (/^[A-Ya-y]$/.test(v) ? String.fromCharCode(v.charCodeAt(0) + 1) : null);
/** The outline marker kinds, in the order an outline nests them (I., A., 1., a., 1)), each with how a line opens
 *  with it, its first value and the value after a given one.
 *  @type {ReadonlyArray<SequenceKind | DashedKind>} */
const KINDS = [
  { kind: "roman", re: /^([IVX]{1,5})\.[ \t]+(\S.*)?$/, first: "I", next: (v) => { const i = ROMAN.indexOf(v); return i >= 0 && i + 1 < ROMAN.length ? nth(ROMAN, i + 1) : null; } },
  { kind: "upper", re: /^([A-Z])\.[ \t]+(\S.*)?$/, first: "A", next: nextLetter },
  /* "A - 1." numbers an item under its lettered part (a newer layout of the same outline). */
  { kind: "dashed", re: /^([A-Z])[ \t]*[-–][ \t]*(\d{1,2})\.[ \t]+(\S.*)?$/, first: null, next: null },
  { kind: "numeral", re: /^(\d{1,2})\.[ \t]+(\S.*)?$/, first: "1", next: (v) => String(Number(v) + 1) },
  { kind: "lower", re: /^([a-z])\.[ \t]+(\S.*)?$/, first: "a", next: nextLetter },
  { kind: "paren", re: /^\(?(\d{1,2})\)[ \t]+(\S.*)?$/, first: "1", next: (v) => String(Number(v) + 1) },
];

/** Whether `b` comes after `a` in a kind's sequence.
 *  @param {SequenceKind} k @param {string} a @param {string} b @returns {boolean} */
function order(k, a, b) {
  for (let v = k.next(a), i = 0; v !== null && i < 40; v = k.next(v), i++) if (v === b) return true;
  return false;
}

/** The sections of a policy's text after its header (R27): outline headings in document order, each `{path, number,
 *  heading, start, end, source}`; a marker is read only where it continues its level's sequence (B after A) or opens
 *  a new level at its first value, so a line of prose that happens to open with "3." is not a section.
 *  @param {string} raw @param {number} from @param {ReadonlyArray<Extent>} skip @param {Locate} locate
 *  @returns {Section[]} */
export function readOutline(raw, from, skip, locate) {
  const lines = lineIndex(raw);
  /** @type {Section[]} */
  const out = [];
  /** @type {OpenLevel[]} */
  const open = [];            // [{kind, value, entry}]
  /** @param {number} depth @param {number} at @returns {void} */
  const close = (depth, at) => { while (open.length > depth) { const o = open.pop(); if (o) o.entry.end = at; } };
  for (let li = 0; li < lines.length; li++) {
    const l = lines.at(li);
    if (l.start < from || FURNITURE.test(l.text) || skip.some((s) => l.start >= s.start && l.start < s.end)) continue;
    const t = l.text.trim();
    if (isTocLine(t)) continue;
    /* A contents entry wrapped onto a second line, which carries its page number. */
    if (li + 1 < lines.length && isTocLine(lines.at(li + 1).text.trim()) && caps(t)) continue;
    /** @type {Array<{rank: number, k: SequenceKind | DashedKind, m: RegExpExecArray}>} */
    const hits = [];
    for (const [rank, k] of KINDS.entries()) { const m = k.re.exec(t); if (m) hits.push({ rank, k, m }); }
    /** @type {{depth: number, kind: string, rank: number, value: string, rest: string | undefined} | null} */
    let placed = null;
    /* "A - 1." under the open lettered part it names. */
    for (const { rank, k, m } of hits) {
      if (k.kind !== "dashed") continue;
      const d = open.findIndex((o) => o.kind === "upper" && o.value === m[1]);
      if (d >= 0) placed = { depth: d + 1, kind: k.kind, rank, value: always(m, 2), rest: m[3] };
    }
    /* A sibling continuing an open level's sequence, deepest first, of any kind the line could be ("I." after "H."
       is a letter). */
    for (let d = open.length - 1; d >= 0 && !placed; d--) {
      const o = nth(open, d);
      for (const { rank, k, m } of hits)
        if (!placed && k.kind !== "dashed" && o.kind === k.kind && k.next(o.value) === m[1])
          placed = { depth: d, kind: k.kind, rank, value: always(m, 1), rest: m[2] };
    }
    /* Else a new level at its first value, nested under the open levels an outline ranks above it (a numbered list
       before "I." does not hold "I."). A heading set in capitals may open a level, or follow its open sibling, at
       another value: a part printed alone ("III. PERFORMANCE REVIEW" in an order that replaces only Part III). */
    for (const { rank, k, m } of hits) {
      if (placed || k.kind === "dashed") break;
      let d = open.findIndex((o) => o.rank >= rank);
      if (d < 0) d = open.length;
      const heading = m[2] ? m[2].trim() : "";
      const capsHeading = heading.length >= 4 && heading.replace(/[^A-Z]/g, "").length / Math.max(1, heading.replace(/[^A-Za-z]/g, "").length) >= 0.85;
      const od = open[d];
      const sameOpen = od && od.kind === k.kind ? od : null;
      const value = always(m, 1);
      if (value === k.first && (!sameOpen || capsHeading)) placed = { depth: d, kind: k.kind, rank, value, rest: m[2] };
      else if (capsHeading && (!sameOpen || order(k, sameOpen.value, value))) placed = { depth: d, kind: k.kind, rank, value, rest: m[2] };
    }
    if (!placed) continue;
    const at = l.start + indentOf(l);
    close(placed.depth, at);
    const parent = placed.depth ? nth(open, placed.depth - 1).entry : null;
    const path = parent ? [...parent.path, placed.value] : [placed.value];
    /** @type {Section} */
    const entry = { path, number: path.join("."), heading: placed.rest ? placed.rest.trim().slice(0, 300) : null,
                    start: at, end: raw.length, source: locate(at) || null };
    out.push(entry);
    open.push({ kind: placed.kind, rank: placed.rank, value: placed.value, entry });
  }
  close(0, raw.length);
  return out;
}

/** A group of a marker's match that always takes part in it (a marker's value).
 *  @param {RegExpExecArray} m @param {number} i @returns {string} */
function always(m, i) {
  return m[i] ?? "";
}
/** The entry at `i` of a list, which every caller asks within the list (past it, the TypeError reading it always was).
 *  @template T @param {ReadonlyArray<T>} list @param {number} i @returns {T} */
function nth(list, i) {
  const v = list[i];
  if (v === undefined) throw new TypeError(`no entry ${i}`);
  return v;
}

/** The deepest section holding `offset`, or null.
 *  @param {ReadonlyArray<Section>} sections @param {number} offset @returns {Section | null} */
function holder(sections, offset) {
  /** @type {Section | null} */
  let best = null;
  for (const s of sections) if (offset >= s.start && offset < s.end && (!best || s.path.length > best.path.length)) best = s;
  return best;
}
/** @param {ReadonlyArray<Section>} sections @returns {string} */
const UNPLACED = (sections) => (sections.length
  ? localize("doctypes.policy.unplaced", "no section read from this policy holds this passage (it stands before the first outline heading)")
  : localize("doctypes.policy.not_divided", "this policy's text was not divided into sections, so no section can be named for this passage"));
/** `item` with the path of the section holding it, or null and why (R33).
 *  @template {{start: number}} T @param {ReadonlyArray<Section>} sections @param {T} item
 *  @returns {T & Placement} */
function placed(sections, item) {
  const s = holder(sections, item.start);
  return s ? { ...item, section: s.path } : { ...item, section: null, why: UNPLACED(sections) };
}

/* --------------------------------------------------------- definitions (R28) */

const DEFINITIONS_HEADING = /^definitions?\b/i;
/** The definitions of a policy: the definitional voice (R13's), and each entry of a section headed as definitions,
 *  its term the entry's heading up to the dash or colon that opens its meaning. A term given twice gives two.
 *  @param {string} raw @param {Section[]} sections @param {Locate} locate @returns {Definition[]} */
export function readPolicyDefinitions(raw, sections, locate) {
  /** @type {Definition[]} */
  const out = readDefinitions(raw, sections, locate).map((d) => {
    /** @type {Definition} */
    const o = { term: d.term, start: d.start, end: d.end, source: d.source, section: d.section };
    if (d.why) o.why = d.why;
    return o;
  });
  for (const s of sections) {
    if (!s.heading || !DEFINITIONS_HEADING.test(s.heading)) continue;
    for (const c of sections) {
      if (c.path.length !== s.path.length + 1 || c.path.slice(0, -1).join("/") !== s.path.join("/") || !c.heading) continue;
      /* A split always gives a first piece. */
      const term = (c.heading.split(/\s+[-–—]\s+|:\s|\s*[-–—]\s*(?=[A-Z])/)[0] ?? "").replace(/[.:]+$/, "").trim();
      if (!term || term.length > 100) continue;
      if (out.some((d) => d.start >= c.start && d.start < c.end && d.term.toLowerCase() === term.toLowerCase())) continue;
      out.push({ term, start: c.start, end: c.end, source: c.source, section: c.path });
    }
  }
  return out.sort((a, b) => a.start - b.start);
}

/* --------------------------------------------------------- applicability (R29) */

const APPLIES_HEADING = /^(?:applicability|scope|eligibility)\b/i;
const APPLIES = /\b(?:this\s+(?:order|policy|instruction|directive|special\s+order|general\s+order|procedure|bulletin|regulation|administrative\s+instruction)\s+(?:shall\s+)?appl(?:y|ies)\s+to|appl(?:y|ies)\s+to\s+all|(?:is|are)\s+applicable\s+to|shall\s+apply\s+to)\b/gi;

/** @param {string} raw @param {number} at @param {number} endAt @returns {Extent} */
function sentenceAround(raw, at, endAt) {
  let start = at;
  while (start > 0 && !/[.;:]\s/.test(raw.slice(start - 2, start)) && raw[start - 1] !== "\n" ) start--;
  /* Back over a line break inside a sentence: the previous line did not end it, and is not a heading. */
  /** @param {number} at @returns {string} */
  const prevLine = (at) => raw.slice(raw.lastIndexOf("\n", at - 2) + 1, at - 1);
  while (start > 0 && raw[start - 1] === "\n" && !/[.;:]\s*$/.test(prevLine(start))
         && !OUTLINE_LINE.test(prevLine(start)) && !caps(prevLine(start))) {
    start = raw.lastIndexOf("\n", start - 2) + 1;
    const stop = raw.slice(start, at).search(/[.;:]\s(?=\S)/);
    if (stop >= 0) { start += stop + 2; break; }
  }
  while (start < at && /\s/.test(raw.charAt(start))) start++;
  const m = /[.;](?=\s|$)/.exec(raw.slice(endAt));
  const end = m ? endAt + m.index + 1 : raw.length;
  return { start, end };
}

/** Each passage stating to whom or what the policy applies (R29): a section headed so, and each sentence in the
 *  applying voice; an extent, never resolved to an office, unit or person.
 *  @param {string} raw @param {Section[]} sections @param {number} from @param {Locate} locate
 *  @returns {PolicyApplicability[]} */
export function readApplicability(raw, sections, from, locate) {
  /** @type {PolicyApplicability[]} */
  const out = [];
  for (const s of sections)
    if (s.heading && APPLIES_HEADING.test(s.heading)) out.push(placed(sections, { start: s.start, end: s.end, source: s.source }));
  APPLIES.lastIndex = 0;
  for (const m of raw.matchAll(APPLIES)) {
    if (m.index < from) continue;
    const { start, end } = sentenceAround(raw, m.index, m.index + m[0].length);
    if (out.some((x) => start >= x.start && start < x.end)) continue;
    out.push(placed(sections, { start, end, source: locate(start) || null }));
  }
  return out.sort((a, b) => a.start - b.start);
}

/* ---------------------------------------------------- responsibilities (R30) */

const TABLE_HEAD = /^\s*Responsible\s+Part(?:y|ies)\s*(?:\/|\s)\s*Actions?\s*$/i;
const STEP = /^(.*?)(?:^|\s)(\d{1,2})\.[ \t]+(\S.*)$/;

/** The rows of each two-column responsible-party and action table (R30), `{party, action, step, start, end, source,
 *  section}` in row order. A party is the text before its first numbered action, on that action's line or on the lines
 *  above it after the last action ended; where an action does not end before the next party's numbering starts again,
 *  the columns cannot be told apart and the table is listed unread, never split by guess.
 *  @param {string} raw @param {Section[]} sections @param {number} from @param {Locate} locate
 *  @returns {PolicyResponsibilities} */
export function readResponsibilities(raw, sections, from, locate) {
  const lines = lineIndex(raw);
  /** @type {PolicyResponsibility[]} */
  const rows = [];
  /** @type {PolicyTableUnread[]} */
  const unread = [];
  /** @type {Extent[]} */
  const extents = [];
  /* The tables first: each one's head and the line its section (or the next roman heading) ends it at. */
  /** @type {Array<{i: number, head: IndexedLine, stop: number}>} */
  const tables = [];
  for (let i = 0; i < lines.length; i++) {
    const head = lines.at(i);
    if (head.start < from || !TABLE_HEAD.test(head.text)) continue;
    const sec = holder(sections, head.start);
    /* The table runs to the end of the section holding it, or to the next outline heading of a roman level. */
    let stop = sec ? sec.end : raw.length;
    for (let j = i + 1; j < lines.length && lines.start(j) < stop; j++)
      if (/^\s*[IVX]{1,5}\.\s+\S/.test(lines.at(j).text)) { stop = lines.start(j); break; }
    tables.push({ i, head, stop });
  }
  /* A running header or footer (a line printed three times or more that ends no sentence) is page furniture, never a
     party. Only the lines a table holds can be taken for one, so only those are counted, in one pass over the text. */
  const recurs = new Map(/** @type {Array<[string, number]>} */ ([]));
  if (tables.length) {
    for (const { i, stop } of tables)
      for (let j = i + 1; j < lines.length && lines.start(j) < stop; j++) {
        const l = lines.at(j), t = l.text.trim();
        if (t && !FURNITURE.test(l.text)) recurs.set(t, 0);
      }
    for (let j = 0; j < lines.length; j++) {
      const t = lines.at(j).text.trim();
      const c = recurs.get(t);
      if (c !== undefined) recurs.set(t, c + 1);
    }
  }
  for (const { i, head, stop } of tables) {
    /** @type {Array<{party: string, step: string, start: number, aStart: number, end: number}>} */
    const table = [];
    /** @type {{text: string, start: number} | null} */
    let party = null;
    /** @type {IndexedLine[]} */
    let pending = [];
    /** @type {{party: string, step: string, start: number, aStart: number, lastEnd: number} | null} */
    let cur = null;
    let ok = true;
    /** @type {string | null} */
    let why = null;
    let expect = 1;
    /* A finished row ends where its action's last line did. */
    const finish = () => { if (cur) { table.push({ party: cur.party, step: cur.step, start: cur.start, aStart: cur.aStart, end: cur.lastEnd }); cur = null; } };
    for (let j = i + 1; j < lines.length && lines.start(j) < stop; j++) {
      const l = lines.at(j);
      if (!l.text.trim() || FURNITURE.test(l.text) || ((recurs.get(l.text.trim()) || 0) >= 3 && !/[.;:]\s*$/.test(l.text))) continue;
      const sm = STEP.exec(l.text.trim());
      /* Every group of STEP takes part in its match. */
      /** @type {[string, string, string, string] | null} */
      let m = sm ? [sm[0], always(sm, 1), always(sm, 2), always(sm, 3)] : null;
      /* Only a first action is printed beside its party; any other number opens its line. */
      if (m && m[1].trim() && Number(m[2]) !== 1) m = null;
      /* Beside a first action, the party is what follows the last sentence the line ends: the text before it
         continues the previous action. */
      let carried = 0;
      if (m && m[1].trim()) {
        const cut = m[1].search(/[.;:]\s+(?=\S)(?!.*[.;:]\s+\S)/);
        if (cut >= 0) { carried = cut + 1; m = [m[0], m[1].slice(cut + 1), m[2], m[3]]; }
        if (m[1].trim().split(/\s+/).length > 8) m = null;
      }
      const n = m ? Number(m[2]) : NaN;
      /* A step a little past the one expected is still the table's next (a page's footer printed into a line can
         hide a step's number, whose text then stays with the step before). */
      if (m && ((n >= expect && n <= expect + 2 && n > 1 && cur) || (n === 1 && (m[1].trim() || pending.length || cur)))) {
        if (n === 1) {
          const inline = m[1].trim();
          /* The party's name: the short lines just above, after the last that ends a sentence; the lines before
             them continue the previous action. */
          let k = pending.length;
          if (!inline) while (k > 0 && !/[.;:]\s*$/.test(nth(pending, k - 1).text) && nth(pending, k - 1).text.trim().split(/\s+/).length <= 8) k--;
          if (cur && k > 0) cur.lastEnd = nth(pending, k - 1).end;
          if (cur && carried) cur.lastEnd = l.start + indentOf(l) + carried;
          pending = inline ? [] : pending.slice(k);
          if (!inline && !pending.length) { ok = false; why = localize("doctypes.policy.no_party_numbering", "a numbering that starts again at 1 has no party beside it or above it that can be told from the action before"); break; }
          if (cur && !inline && !/[.;:]\s*$/.test(raw.slice(cur.start, cur.lastEnd))) {
            ok = false; why = localize("doctypes.policy.action_unbounded", "an action does not end before the next party's numbering starts, so where it stops and the next party begins cannot be told"); break;
          }
          finish();
          const pStart = pending.length ? nth(pending, 0).start + indentOf(nth(pending, 0)) : l.start + indentOf(l);
          const pEnd = inline ? l.start + indentOf(l) + l.text.trim().indexOf(m[1]) + m[1].trimEnd().length : nth(pending, pending.length - 1).end;
          party = { text: raw.slice(pStart, pEnd).replace(/\s+/g, " ").trim(), start: pStart };
          pending = [];
          expect = 1;
        } else {
          /* Lines between two numbered actions continue the first. */
          if (cur && pending.length) cur.lastEnd = nth(pending, pending.length - 1).end;
          pending = [];
          finish();
        }
        const aStart = l.start + indentOf(l) + l.text.trim().indexOf(`${m[2]}.`, m[1].length ? m[1].length : 0);
        /* A party is read before its first action, and every later action follows one. */
        if (party === null) throw new TypeError("no party");
        cur = { party: party.text, step: m[2], start: m[1].trim() && n === 1 ? party.start : aStart, aStart, lastEnd: l.end };
        expect = n + 1;
        continue;
      }
      if (cur && !/[.;:]\s*$/.test(raw.slice(cur.start, cur.lastEnd))) { cur.lastEnd = l.end; continue; }
      if (!cur && !party) { pending.push(l); continue; }
      /* After an action that ended: either its continuation's next sentence or the next party's name. */
      pending.push(l);
    }
    if (ok && cur && pending.length) { cur.lastEnd = nth(pending, pending.length - 1).end; pending = []; }
    finish();
    const start = head.start + indentOf(head);
    extents.push({ start, end: stop });
    if (!ok || !table.length) {
      unread.push(placed(sections, { start, end: stop, source: locate(start) || null,
        why: why || localize("doctypes.policy.table_no_action", "the table's header is printed but no numbered action under a party is read below it") }));
      continue;
    }
    for (const r of table) {
      const action = raw.slice(r.aStart, r.end).replace(/^\d{1,2}\.\s*/, "").replace(/\s+/g, " ").trim();
      rows.push(placed(sections, { party: r.party, action, step: r.step, start: r.start, end: r.end, source: locate(r.start) || null }));
    }
  }
  return { rows, unread, extents };
}

/* ---------------------------------------------------------- timeframes (R31) */

/** @type {{readonly [word: string]: number}} */
const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11,
                twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, "forty-five": 45, sixty: 60, ninety: 90 };
const AMOUNT = `(?:\\d{1,4}|${Object.keys(WORDS).join("|")})(?:[ \\t]*\\(\\d{1,4}\\))?`;
const UNIT = "(?:minutes?|hours?|(?:calendar|business|working)[ \\t]+days?|days?|weeks?|months?|years?)";
const TIMEFRAME = new RegExp(`\\b(?:(?:within|no[ \\t]+later[ \\t]+than|not[ \\t]+later[ \\t]+than|no[ \\t]+more[ \\t]+than|not[ \\t]+to[ \\t]+exceed|at[ \\t]+least|every|prior[ \\t]+to|in[ \\t]+excess[ \\t]+of)[ \\t]+)?(?:the[ \\t]+)?(?<amount>${AMOUNT})[ \\t-]*(?<unit>${UNIT})\\b|\\b(?<every>annually|semi-annually|biannually|quarterly|monthly|weekly|daily|biennially)\\b`, "gi");
/** @param {string} u @returns {string | null} */
const UNITS = (u) => {
  const s = u.toLowerCase().replace(/\s+/g, " ");
  if (/business|working/.test(s)) return "business_days";
  for (const k of ["minute", "hour", "day", "week", "month", "year"]) if (s.includes(k)) return `${k}s`;
  return null;
};

/** Each passage stating a period or a time limit (R31), `{text, amount?, units?, start, end, source, section}`;
 *  `amount` and `units` only where the text states them plainly. A reading, never a deadline.
 *  @param {string} raw @param {Section[]} sections @param {number} from @param {Locate} locate
 *  @returns {PolicyTimeframe[]} */
export function readTimeframes(raw, sections, from, locate) {
  /** @type {PolicyTimeframe[]} */
  const out = [];
  TIMEFRAME.lastIndex = 0;
  for (const m of raw.matchAll(TIMEFRAME)) {
    if (m.index < from) continue;
    /* TIMEFRAME's named groups are always there. */
    const g = m.groups;
    if (!g) continue;
    /** @type {TimeframeText} */
    const t = { text: m[0].replace(/\s+/g, " "), start: m.index, end: m.index + m[0].length, source: locate(m.index) || null };
    if (g.amount) {
      const a = g.amount.toLowerCase();
      const digits = /\((\d{1,4})\)/.exec(a) || /^(\d{1,4})/.exec(a);
      const amount = digits ? Number(digits[1]) : WORDS[a.trim()];
      if (amount !== undefined && Number.isFinite(amount)) t.amount = amount;
      /* The unit takes part in every match an amount does. */
      const units = UNITS(g.unit ?? "");
      if (units && t.amount !== undefined) t.units = units;
    }
    out.push(placed(sections, t));
  }
  return out;
}

/* ------------------------------------------------------------------ the type */

/** The policy readings of a text (R26–R31, R33).
 *  @param {DoctypeCtx} ctx @param {string} raw @param {Locate} [locate] @returns {PolicyReading} */
export function readPolicy(ctx, raw, locate = () => null) {
  const h = readHeader(ctx, raw, locate);
  const from = h.header ? h.header.end : 0;
  const resp = readResponsibilities(raw, [], from, locate);
  const sections = readOutline(raw, from, resp.extents, locate);
  const responsibilities = readResponsibilities(raw, sections, from, locate);
  const definitions = readPolicyDefinitions(raw, sections, locate).filter((d) => d.start >= from);
  const applicability = readApplicability(raw, sections, from, locate);
  const timeframes = readTimeframes(raw, sections, from, locate);
  /** @type {{[path: string]: string}} */
  const digests = {};
  for (const s of sections) digests[s.path.join("/")] = textDigest(raw, s.start, s.end);
  /* Each reading's count, and of the passages of each placed in no section, in the order sections, definitions,
     applicability, responsibilities, timeframes. */
  /** @param {ReadonlyArray<Placement>} list @returns {number} */
  const unplaced = (list) => list.filter((x) => x.section === null).length;
  /** @type {PolicyCounts} */
  const counts = {
    sections: sections.length,
    definitions: definitions.length, definitions_unplaced: unplaced(definitions),
    applicability: applicability.length, applicability_unplaced: unplaced(applicability),
    responsibilities: responsibilities.rows.length, responsibilities_unplaced: unplaced(responsibilities.rows),
    timeframes: timeframes.length, timeframes_unplaced: unplaced(timeframes),
    responsibilities_unread: responsibilities.unread.length,
  };
  return {
    header: h.header, header_why: h.why,
    sections, sections_why: sections.length ? null
      : localize("doctypes.policy.no_outline", "no outline heading (I., A., 1.) opens a line of this policy after its header, so its text is not divided into sections"),
    section_digests: digests,
    definitions, applicability, responsibilities: responsibilities.rows, responsibilities_unread: responsibilities.unread,
    timeframes, counts,
  };
}

/** @type {Doctype<PolicyDetection, PolicyParse, PolicyAssessment>} */
const TYPE = {
  key: "policy",
  label: localize("doctypes.policy.label", "a policy of a numbered series"),
  version: 1,
  /* A policy says what it says: its substance is the unit (R25, R4). */
  contract: CONTRACT.SUBSTANCE,

  /** Is this a policy? CERTAIN only when its header names a series the view gives, with a number that series reads
   *  (R25); never otherwise.
   *  @param {DoctypeCtx} ctx @returns {PolicyDetection} */
  detect(ctx) {
    const series = policySeries(ctx);
    if (!series.length || !headerLabels(ctx).length)
      return { match: false, confidence: CONFIDENCE.NONE,
               why: localize("doctypes.policy.no_series_supplied", "the active jurisdiction profiles supply no policy series or no policy header labels, so no document is read as a policy") };
    /* R37: a header's type is read only from an anchor, so a text with none is refused without being cut into lines. */
    const text = String(ctx.text || "");
    spend(text.length * series.length);   // the search for an anchor reads the text once for each series
    const hd = headerAnchored(ctx, text) ? readHeader(ctx, text).header : null;
    if (!hd || !hd.type)
      return { match: false, confidence: CONFIDENCE.NONE,
               why: localize("doctypes.policy.no_series_line", "no line of this text opens with a policy series the active profiles name, beside the header labels they give") };
    if (!hd.number)
      return { match: false, confidence: CONFIDENCE.NONE,
               why: localize("doctypes.policy.no_series_number", "the header names {type} but carries no number that series reads, so it is not read as one of its items", { type: String(hd.type.text) }) };
    return { match: true, confidence: CONFIDENCE.CERTAIN,
             signals: [localize("doctypes.policy.header_names", "a header naming {type} {number}", { type: String(hd.type.text), number: String(hd.number.text) }),
                       `${HEADER_FIELDS.length - hd.missing.length} header field(s) read`] };
  },

  /** @param {DoctypeCtx} ctx @returns {PolicyParse} */
  parse(ctx) {
    const raw = String(ctx.text || "");
    const locate = typeof ctx.locate === "function" ? ctx.locate : () => null;
    return { entities: [], ...readPolicy(ctx, raw, locate), also_satisfies: alsoSatisfies(ctx, "policy"), at: ctx.at || null };
  },

  /** What moved between two readings of a policy (R34): a header field, or a section's heading, text, definitions,
   *  applicability, responsibilities or timeframes, each an `instrument_changed` naming the field or the section's
   *  path; a section read on one side only names which. A reading neither side read is said, never claimed.
   *  @param {PolicyParse} a @param {PolicyParse} b @returns {PolicyAssessment} */
  assess(a, b) {
    /** @type {PolicyEvent[]} */
    const events = [];
    const ha = a.header || null, hb = b.header || null;
    /** @type {string | null} */
    let headerWhy = null;
    if (ha && hb) {
      for (const f of HEADER_FIELDS) {
        const fa = fieldOf(ha, f), fb = fieldOf(hb, f);
        const was = fa ? (fa.date || fa.text) : null, now = fb ? (fb.date || fb.text) : null;
        if (String(was || "") !== String(now || ""))
          events.push(event("instrument_changed", { key: `header.${f}`, was, now,
            why: localize("doctypes.policy.header_changed", "this policy's {field} as its header states it is not what it was at this address", { field: f.replace("_", " ") }) }));
      }
    } else headerWhy = ha || hb
      ? localize("doctypes.policy.header_one_side", "only one of the readings gave a header, so nothing is said about the header")
      : localize("doctypes.policy.header_neither", "neither reading gave a header, so nothing is said about the header");
    const sa = Array.isArray(a.sections) ? a.sections : [], sb = Array.isArray(b.sections) ? b.sections : [];
    /** @type {string | null} */
    let sectionsWhy = null;
    if (sa.length && sb.length) {
      /** @param {Section} s @returns {string} */
      const key = (s) => s.path.join("/");
      /** @param {Section} s @returns {[string, Section]} */
      const keyed = (s) => [key(s), s];
      const ma = new Map(sa.map(keyed)), mb = new Map(sb.map(keyed));
      /* What a reading holds in one section, so two readings can be compared section by section. */
      /** @template {{section?: string[] | null}} T
       *  @param {T[] | undefined} items @param {string} k @param {(y: T) => string | number} show @returns {string} */
      const held = (items, k, show) => (Array.isArray(items) ? items : []).filter((y) => y.section && y.section.join("/") === k).map(show).join("\u0000");
      /** @param {PolicyParse} x @param {string} list @param {string} k @returns {string} */
      const inSec = (x, list, k) => {
        switch (list) {
          case "definitions": return held(x.definitions, k, (d) => d.term);
          case "applicability": return held(x.applicability, k, (p) => p.end - p.start);
          case "responsibilities": return held(x.responsibilities, k, (r) => `${r.party}\u0001${r.step}\u0001${r.action}`);
          default: return held(x.timeframes, k, (t) => t.text);
        }
      };
      /* The lists compared within a section, in the order a change names them. */
      const shows = ["definitions", "applicability", "responsibilities", "timeframes"];
      /** @param {PolicyParse} x @param {string} k @returns {string | null} */
      const digestOf = (x, k) => (x.section_digests ? x.section_digests[k] : undefined) || null;
      for (const [k, was] of ma) {
        const now = mb.get(k);
        if (!now) { events.push(event("instrument_changed", { key: "section", section: was.path, was: was.number, now: null,
          why: localize("doctypes.policy.section_gone", "section {number} was read before and is not read now", { number: String(was.number) }) })); continue; }
        /** @type {string[]} */
        const moved = [];
        if (String(was.heading || "") !== String(now.heading || "")) moved.push("heading");
        if (digestOf(a, k) !== digestOf(b, k)) moved.push("text");
        for (const list of shows) if (inSec(a, list, k) !== inSec(b, list, k)) moved.push(list);
        if (moved.length) events.push(event("instrument_changed", { key: "section", section: now.path, moved,
          was: was.heading || was.number, now: now.heading || now.number,
          why: localize("doctypes.policy.section_changed", "section {number}'s {moved} is not what it was at this address", { number: String(now.number), moved: moved.join(", ") }) }));
      }
      for (const [k, now] of mb) if (!ma.has(k)) events.push(event("instrument_changed", { key: "section", section: now.path,
        was: null, now: now.number, why: localize("doctypes.policy.section_added", "section {number} is read now and was not read before", { number: String(now.number) }) }));
    } else {
      const why = b.sections_why || a.sections_why || "neither reading carries sections";
      sectionsWhy = sa.length || sb.length
        ? localize("doctypes.policy.sections_one_side", "only one of the readings gave sections, so nothing is said about sections: {why}", { why: String(why) })
        : localize("doctypes.policy.sections_neither", "neither reading gave sections, so nothing is said about sections: {why}", { why: String(why) });
    }
    if (headerWhy && sectionsWhy)
      return { meaningful: null, significance: null, events: [], confirmed: null, header_why: headerWhy, sections_why: sectionsWhy,
               why: localize("doctypes.policy.unread", "nothing could be read from this policy on one side or the other, so nothing is claimed about it either way") };
    bySeverity(events);
    return {
      meaningful: isMeaningful(events), significance: worstSignificance(events), events, confirmed: null,
      header_compared: !headerWhy, header_why: headerWhy, sections_compared: !sectionsWhy, sections_why: sectionsWhy,
      why: events.length ? localize("doctypes.policy.changes", "{count} change(s) between two readings of a policy at the same address", { count: String(events.length) })
        : localize("doctypes.policy.unchanged", "this policy reads as it read: the same header and the same sections"),
    };
  },
};
export default counted(TYPE);
