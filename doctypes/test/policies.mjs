/* The 50 captured policies (fixtures/policies.json) and the member's answers (fixtures/policies-answers.json), which
 * R35's tests read under the held first profile (jurisdictions R67, R69; K1933). `MEASURED_VIEW` is the series and
 * labels as first measured on these 50 documents, before that profile held them (the job record's first measurement,
 * K1924): kept as that record, read by no test. */
import fs from "node:fs";
/** @import { PolicyHeader, HeaderFields, HeaderValue } from "../policy-header.mjs" */
/** @import { Section } from "../sections.mjs" */

/**
 * One page of a captured document's text, as the plane reads it.
 * @typedef {Object} CapturedPage
 * @property {number} page
 * @property {string} text
 */
/**
 * A captured document's text (I2's text shape): the whole text and its pages.
 * @typedef {Object} CapturedText
 * @property {string} document
 * @property {CapturedPage[]} pages
 */
/**
 * One captured policy (`fixtures/policies.json`, `fixtures/policies-fresh.json`), as far as the tests read it.
 * @typedef {Object} PolicyCapture
 * @property {string} id
 * @property {string} family
 * @property {string} name
 * @property {string} source
 * @property {string} fetched
 * @property {number} status
 * @property {string} sha256
 * @property {number} bytes
 * @property {number} pages
 * @property {number} tier
 * @property {CapturedText} text
 */
/**
 * A file of captured policies (`fixtures/policies.json`, `fixtures/policies-fresh.json`).
 * @typedef {Object} PolicyCaptures
 * @property {string} note
 * @property {PolicyCapture[]} documents
 */
/**
 * A member's reading of one policy's header: each field the member reads (one of the header's field names), as
 * printed (the type by its series' key), in the order the member wrote them.
 * @typedef {{[field: string]: string}} PolicyAnswer
 */
/**
 * A member's reading of one top-level section: its number and its heading's opening.
 * @typedef {Object} SectionAnswer
 * @property {string} number
 * @property {string} heading
 */
/**
 * The member's answers for the 50 (`fixtures/policies-answers.json`): each header and each one's top-level sections,
 * by the document's id.
 * @typedef {Object} PolicyAnswersFile
 * @property {string} note
 * @property {{[id: string]: PolicyAnswer}} answers
 * @property {{[id: string]: SectionAnswer[]}} sections
 * @property {string} sections_note
 */
/**
 * The member's answers for the fresh 24 (`fixtures/policies-fresh-answers.json`), by the document's id.
 * @typedef {Object} FreshAnswersFile
 * @property {string} note
 * @property {{[id: string]: PolicyAnswer}} answers
 */
/**
 * The series labels the held profile prints (`fixtures/policy-series.json`).
 * @typedef {Object} SeriesFile
 * @property {string} ai
 */
/**
 * A pattern as a profile writes it.
 * @typedef {Object} ViewPattern
 * @property {string} re
 * @property {string} [flags]
 */
/**
 * A header label as a profile writes it (jurisdictions R69).
 * @typedef {Object} MeasuredLabel
 * @property {string} field
 * @property {ViewPattern} pattern
 * @property {string} basis
 */
/**
 * A policy series as a profile writes it (jurisdictions R63).
 * @typedef {Object} MeasuredSource
 * @property {string} source
 * @property {string} kind
 * @property {string} issuer
 * @property {string} level
 * @property {string} key
 * @property {{key: string, label: string}} series
 * @property {ViewPattern} cite
 * @property {string} basis
 */
/**
 * The series and labels as first measured on the 50 (K1924).
 * @typedef {Object} MeasuredView
 * @property {MeasuredSource[]} standard_sources
 * @property {{policy_headers: MeasuredLabel[]}} vocabulary
 */
/**
 * One field of a header reading against the member's: right or not, what the member reads (null where the member
 * reads none) and what the reader read (null where it read none).
 * @typedef {Object} FieldScore
 * @property {boolean} ok
 * @property {string | null} want
 * @property {string | null | undefined} got
 */
/**
 * A header reading against the member's: wholly right or not, and each field's score by its name.
 * @typedef {Object} HeaderScore
 * @property {boolean} ok
 * @property {{[field: string]: FieldScore}} fields
 */
/**
 * A reading's top-level sections against the member's: right or not, and each side's numbers joined by commas.
 * @typedef {Object} SectionsScore
 * @property {boolean} ok
 * @property {string} want
 * @property {string} got
 */

export const POLICIES = /** @type {PolicyCaptures} */ (JSON.parse(fs.readFileSync(new URL("./fixtures/policies.json", import.meta.url), "utf8")));
const ANSWERS_FILE = /** @type {PolicyAnswersFile} */ (JSON.parse(fs.readFileSync(new URL("./fixtures/policies-answers.json", import.meta.url), "utf8")));
/** @type {{[id: string]: PolicyAnswer}} */
export const ANSWERS = ANSWERS_FILE.answers;
/* R35's out-of-sample set (T36-4): 24 more policies of the same issuers and series, none among the 50, captured by
   `capture-policies.mjs` as the 50 were, and the member's answers, written before the reader was run on them. */
export const FRESH = /** @type {PolicyCaptures} */ (JSON.parse(fs.readFileSync(new URL("./fixtures/policies-fresh.json", import.meta.url), "utf8")));
const FRESH_ANSWERS_FILE = /** @type {FreshAnswersFile} */ (JSON.parse(fs.readFileSync(new URL("./fixtures/policies-fresh-answers.json", import.meta.url), "utf8")));
/** @type {{[id: string]: PolicyAnswer}} */
export const FRESH_ANSWERS = FRESH_ANSWERS_FILE.answers;
/* The series labels the held profile prints, kept as fixture data beside the captures (the words check reads no fixture). */
const SERIES = /** @type {SeriesFile} */ (JSON.parse(fs.readFileSync(new URL("./fixtures/policy-series.json", import.meta.url), "utf8")));

/** @param {string} re @param {string} [flags] @returns {ViewPattern} */
const p = (re, flags) => {
  if (flags) return { re, flags };
  return { re };
};
/** @param {string} field @param {string} re @param {string} [flags] @returns {MeasuredLabel} */
const label = (field, re, flags) => ({ field, pattern: p(re, flags), basis: "MEASURED: doctypes R35, the 50 captured policies, 2026-10-07" });

/** @type {MeasuredView} */
export const MEASURED_VIEW = {
  standard_sources: [
    { source: "Oakland Administrative Instructions", kind: "policy", issuer: "City Administrator", level: "city", key: "oakland",
      series: { key: "ai", label: SERIES.ai },
      cite: p("(?:Administrative\\s+Instruction|A\\.?I\\.?)\\s+(?:No\\.?\\s*)?(?<number>\\d{1,4})", "i"), basis: "MEASURED" },
    { source: "OPD Departmental General Orders", kind: "policy", issuer: "Chief of Police", level: "city", key: "opd",
      series: { key: "dgo", label: "Departmental General Order" },
      cite: p("(?:Departmental\\s+General\\s+Order|DGO)\\s+(?<number>[A-Z]-\\d{1,2}(?:\\.\\d{1,2})?)", "i"), basis: "MEASURED" },
    { source: "OPD Special Orders", kind: "policy", issuer: "Chief of Police", level: "city", key: "opd",
      series: { key: "so", label: "Special Order" },
      cite: p("(?:Special\\s+Order|SO)\\s+(?:No\\.?\\s*)?(?<number>\\d{4})", "i"), basis: "MEASURED" },
  ],
  vocabulary: {
    policy_headers: [
      label("number", "NUMBER"),
      label("title", "SUBJECT(?:/AGENCY)?"), label("title", "Index as"),
      label("effective", "EFFECTIVE DATE"), label("effective", "Effective Date"), label("effective", "EFFECTIVE"),
      label("effective", "DATE"), label("effective", "Rev\\."), label("effective", "New Order"),
      label("supersedes", "SUPERSEDES?"),
      label("reference", "REFERENCE"), label("reference", "Ref"),
      label("coordinator", "Evaluation Coordinator"), label("coordinator", "Coordinator"),
      label("review_due", "Evaluation Due Date"), label("review_due", "Evaluation Date"),
      label("revision_cycle", "Automatic Revision Cycle"),
    ],
  },
};

/** A field's text as compared with a member's: case, white space and a trailing colon do not count.
 *  @param {string | null | undefined} a @param {string | null | undefined} b @returns {boolean} */
export const same = (a, b) => String(a || "").toLowerCase().replace(/\s+/g, "").replace(/[:.]+$/, "")
  === String(b || "").toLowerCase().replace(/\s+/g, "").replace(/[:.]+$/, "");

/** A header field by its name (a field the member or the reader reads), or undefined when not read.
 *  @param {HeaderFields | null | undefined} h @param {string} f @returns {HeaderValue | undefined} */
export function fieldIn(h, f) {
  if (!h) return undefined;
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

/** One header reading against the member's: each field the member reads, right or wrong, and each the reader
 *  read that the member does not.
 *  @param {PolicyHeader | null | undefined} header @param {PolicyAnswer} answer @returns {HeaderScore} */
export function score(header, answer) {
  /** @type {{[field: string]: FieldScore}} */
  const fields = {};
  const h = header;
  for (const [f, want] of Object.entries(answer)) {
    const got = fieldIn(h, f);
    const ok = !got ? false
      : f === "type" ? got.series === want
      : f === "effective" || f === "review_due" ? (got.date || got.text) === want
      : same(got.text, want);
    fields[f] = { ok, want, got: got ? (f === "type" ? got.series : got.date || got.text) : null };
  }
  for (const f of ["number", "title", "effective", "supersedes", "reference", "coordinator", "review_due", "revision_cycle"]) {
    const got = fieldIn(h, f);
    if (got && !(f in answer)) fields[f] = { ok: false, want: null, got: got.date || got.text };
  }
  return { ok: Object.values(fields).every((x) => x.ok), fields };
}

/** @type {{[id: string]: SectionAnswer[]}} */
export const SECTION_ANSWERS = ANSWERS_FILE.sections;
/** @param {string | null | undefined} s @returns {string} */
const head = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "");
/** A reading's top-level sections against a member's: the same parts, in the same order, each heading opening as the
 *  member reads it (where the member's text shows the heading).
 *  @param {ReadonlyArray<Section> | null | undefined} sections @param {ReadonlyArray<SectionAnswer>} answer
 *  @returns {SectionsScore} */
export function scoreSections(sections, answer) {
  const top = (sections || []).filter((s) => s.path.length === 1);
  const ok = top.length === answer.length
    && answer.every((a, i) => {
      const t = top[i];
      return t !== undefined && t.number === a.number && (!a.heading || head(t.heading).startsWith(head(a.heading)));
    });
  return { ok, want: answer.map((a) => a.number).join(","), got: top.map((s) => s.number).join(",") };
}
