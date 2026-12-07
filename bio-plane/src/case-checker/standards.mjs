/* case-checker — how a case uses the standards it measures against (requirements: `build/requirements/case-checker.md`
 * R21; N648; K1723, K1739; Capability Ladders §6C.4 STANDARDS L2–L3).
 *
 * `checkStandardsUse({text, criteria, materials, passages})` judges two things K1739 and K1723 rule:
 *
 *   - a copyrighted or paywalled standard (its `access` not `free`) travels only as the passages a finding relies on,
 *     never whole: a material carrying one of its captures `included: true` is `COPYRIGHTED_TEXT_CARRIED`, and a passage
 *     of one of its captures that no finding relies on is `COPYRIGHTED_PASSAGE_UNRELIED`;
 *   - a finding measured only against benchmarks (every criteria row `binds: false`) may say "slower than" or "below",
 *     never "violated" or "nonconforming": `BENCHMARK_CALLED_NONCONFORMING` names the finding, the standard and the word.
 *
 * Which rows are a finding's (K2002): those whose `standard` is the target of one of that member finding's own `standard`
 * legs in the document's signed `grading_facts:` block (`case-grammar` R17), as `publication` R72 counts a member's legs,
 * and whose `body` is the member's `subject_entity` as the document states it (`case-grammar` R22's `memberSubjectOf`:
 * its `case_roles:` row, else its `case_conclusions:` row); when the document states none, every row of that standard.
 * What a finding states: its `case_conclusions:` row's `claim` and `claim_detail`; the case's statement: its `case_scope`
 * and its `completeness:` `statement`. The body is not read: it prints quoted passages, whose own words may say
 * "violation". A row with `stated: "not held"` is not judged and is named in `unjudged`.
 *
 * (T50; R26) Each departure also carries `says: {key, vars}`: the members' words are read by the caller through
 * `setup-words` `word(key, vars)`, the key `refusal.<code>` and `vars` the departure's own fields. No English is answered
 * here, and an `{ok: true}` answer carries no `says`.
 *
 * Pure: it reads only its arguments, the same arguments give the same answer, and it never throws. Its caller with the
 * record refuses at the ceremony (`case-authoring`'s pre-flight, N717); `checkCaseFile` runs it offline over a carried
 * `criteria` file (R22), so it is part of the standalone program (R13). No place is named here (R17). */

import { parseFrontmatter } from "../record-grammar/frontmatter.mjs";
import { canonicalJson } from "../record-grammar/json.mjs";
import { gradingFactsOf, memberSubjectOf } from "../case-grammar/index.mjs";

/** @import { FrontMap } from "../record-grammar/frontmatter.mjs" */

/** A value handed in as an object, read member by member, each member unknown until it is checked.
 *  @typedef {{[key: string]: unknown}} Row */
/** A list handed in, its members not yet read. @typedef {readonly unknown[]} List */
/**
 * R21's arguments: the case document's text, the criteria rows, the materials rows and the passages (each with the
 * finding relying on it); any of them may be absent or malformed, which is answered `MALFORMED`.
 * @typedef {{text?: unknown, criteria?: unknown, materials?: unknown, passages?: unknown}} StandardsUseArgs
 */
/**
 * R21: one way a case departs, before its words: `MALFORMED` naming the field; `COPYRIGHTED_TEXT_CARRIED` the standard
 * and the capture; `COPYRIGHTED_PASSAGE_UNRELIED` the standard and the passage's content id;
 * `BENCHMARK_CALLED_NONCONFORMING` the finding, the standard and the word.
 * Each is without the others' members.
 * @typedef {{code: "MALFORMED", field: string, standard?: undefined, sha?: undefined, content?: undefined, finding?: undefined, word?: undefined}
 *   | {code: "COPYRIGHTED_TEXT_CARRIED", standard: string | null, sha: string | null, field?: undefined, content?: undefined, finding?: undefined, word?: undefined}
 *   | {code: "COPYRIGHTED_PASSAGE_UNRELIED", standard: string | null, content: string, field?: undefined, sha?: undefined, finding?: undefined, word?: undefined}
 *   | {code: "BENCHMARK_CALLED_NONCONFORMING", finding: string, standard: string | null, word: string, field?: undefined, sha?: undefined, content?: undefined}} StandardsDeparture
 */
/** R26: the members' words a departure is read by: `key` is `refusal.<code>`, `vars` the departure's own fields.
 *  @typedef {{key: string, vars: {[field: string]: unknown}}} Says */
/** R21, R26: a departure with the words it is read by. @typedef {StandardsDeparture & {says: Says}} StandardsRefusal */
/**
 * R21, R22: a row not judged: its standard, portion and body as the row gives them, and, offline (R22), the check not
 * judged and why.
 * @typedef {{standard: string | null, portion: unknown, body: unknown, check?: string, detail?: string}} StandardsUnjudged
 */
/**
 * R21: the answer: `{ok: true}`, or `{ok: false, refusals}`; `unjudged` beside either when a row was not judged.
 * @typedef {{ok: true, refusals?: undefined, unjudged?: StandardsUnjudged[], file?: undefined, sha256?: undefined, detail?: undefined}
 *   | {ok: false, refusals: StandardsRefusal[], unjudged?: StandardsUnjudged[], file?: undefined, sha256?: undefined, detail?: undefined}} StandardsUse
 */

/** R21: the refusal codes, in the order the arms run. */
export const STANDARDS_USE_CODES = Object.freeze(["MALFORMED", "COPYRIGHTED_TEXT_CARRIED", "COPYRIGHTED_PASSAGE_UNRELIED",
  "BENCHMARK_CALLED_NONCONFORMING"]);

/** R21 (K1723): the words a finding resting only on benchmarks never uses, matched as whole words in any letter case.
 *  The list is BOB's and may grow without a change of meaning. */
export const NONCONFORMING_WORDS = Object.freeze(["violated", "violates", "violation", "nonconforming", "non-conforming",
  "nonconformity", "nonconformance"]);

/** R26: the key of the members' words for each code (`refusal.<code>`, `setup-words`), in the codes' order. */
export const STANDARDS_USE_KEYS = Object.freeze(STANDARDS_USE_CODES.map((c) => `refusal.${c}`));

/** R26: a departure with the words it is read by: `says.key` is `refusal.<code>`, `says.vars` the departure's own fields.
 *  @type {(r: StandardsDeparture) => StandardsRefusal} */
const withSays = (r) => { const { code, ...vars } = r; return { ...r, says: { key: `refusal.${code}`, vars } }; };

/** @type {(v: unknown) => v is Row} */
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
/** @type {(v: unknown) => v is List} */
const isList = (v) => Array.isArray(v);
/** The objects of a list, in order; none when it is not a list (what `Array.isArray(v) ? v.filter(isObj) : []` answers).
 *  @type {(v: unknown) => Row[]} */
const rowsOf = (v) => (isList(v) ? v.filter(isObj) : []);
/** An object as it is; anything else is an object with no members.
 *  @type {(v: unknown) => Row} */
const rowOrNone = (v) => (isObj(v) ? v : {});
/** @type {(v: unknown) => string | null} */
const str = (v) => (typeof v === "string" && v !== "" ? v : null);
/** @type {(v: unknown) => string | null} */
const shaKey = (v) => (typeof v === "string" ? v.trim().toLowerCase() : null);
/** @type {(w: string) => string} */
const escape = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** @type {Array<[string, RegExp]>} */
const WORD_RES = NONCONFORMING_WORDS.map((w) => [w, new RegExp(`(?<![\\p{L}\\p{N}_])${escape(w)}(?![\\p{L}\\p{N}_])`, "iu")]);

/** The listed words a text uses, in the list's order.
 *  @type {(texts: List) => string[]} */
const wordsIn = (texts) => {
  const joined = texts.filter((t) => typeof t === "string").join("\n");
  return WORD_RES.filter(([, re]) => re.test(joined)).map(([w]) => w);
};

/** R21. Never throws; any input answers.
 *  @param {unknown} args a `StandardsUseArgs`; anything else is `MALFORMED`
 *  @returns {StandardsUse} */
export function checkStandardsUse(args) {
  try { return judge(args); }
  catch { return { ok: false, refusals: [withSays({ code: "MALFORMED", field: "arguments" })] }; }
}

/** @param {unknown} args @returns {StandardsUse} */
function judge(args) {
  if (!isObj(args)) return { ok: false, refusals: [withSays({ code: "MALFORMED", field: "arguments" })] };
  const { text, criteria, materials, passages } = args;
  /** @type {string[]} */
  const malformed = [];
  if (typeof text !== "string") malformed.push("text");
  for (const [field, v] of /** @type {Array<[string, unknown]>} */ ([["criteria", criteria], ["materials", materials], ["passages", passages]])) {
    if (!isList(v)) { malformed.push(field); continue; }
    v.forEach((x, i) => { if (!isObj(x)) malformed.push(`${field}[${i}]`); });
  }
  if (isList(criteria)) criteria.forEach((r, i) => {
    if (!isObj(r)) return;
    if (!str(r.standard)) malformed.push(`criteria[${i}].standard`);
    if (r.captures !== undefined && r.captures !== null && !Array.isArray(r.captures)) malformed.push(`criteria[${i}].captures`);
    if (r.passages !== undefined && r.passages !== null && !Array.isArray(r.passages)) malformed.push(`criteria[${i}].passages`);
  });
  /** @type {FrontMap | null} */
  let fm = null;
  if (typeof text === "string") {
    const p = parseFrontmatter(text);
    fm = isObj(p.data) ? p.data : null;
    if (!fm) malformed.push("text");
  }
  /* Whenever `fm` is null or a list is not one, a field is named malformed above, so the further tests here change no
     answer: they let the reader see what the arms below may read. */
  if (malformed.length || fm === null || !isList(criteria) || !isList(materials) || !isList(passages))
    return { ok: false, refusals: [...new Set(malformed)].map((field) => withSays({ code: "MALFORMED", field })) };
  /* every member of each list is an object: any other is named malformed above (this module's own arguments, ARCH's
     unknown-values decision, case 4) */
  const criteriaRows = /** @type {Row[]} */ (criteria), materialRows = /** @type {Row[]} */ (materials), passageRows = /** @type {Row[]} */ (passages);

  /** @type {StandardsRefusal[]} */
  const refusals = [];
  /** @type {Set<string | undefined>} */
  const seen = new Set();
  /** @type {(r: StandardsDeparture) => void} */
  const refuse = (r) => { const k = canonicalJson(r); if (!seen.has(k)) { seen.add(k); refusals.push(withSays(r)); } };

  /* every row's `standard` is a non-empty string (any other is named malformed above), so `str` answers it as it is */
  /** @type {StandardsUnjudged[]} */
  const unjudged = [];
  /** @type {Row[]} */
  const judged = [];
  for (const r of criteriaRows) {
    if (r.stated === "not held") unjudged.push({ standard: str(r.standard), portion: r.portion ?? null, body: r.body ?? null });
    else judged.push(r);
  }
  const copyrighted = judged.filter((r) => r.access !== "free");

  /* COPYRIGHTED_TEXT_CARRIED: a material travelling whole whose bytes are a capture of a copyrighted standard. */
  /* a row's `captures` and `passages` are each a list, null or absent (any other is named malformed above) */
  for (const r of copyrighted) {
    const caps = new Set((isList(r.captures) ? r.captures : []).map(shaKey).filter(Boolean));
    for (const m of materialRows) if (m.included === true && caps.has(shaKey(m.sha))) refuse({ code: "COPYRIGHTED_TEXT_CARRIED", standard: str(r.standard), sha: shaKey(m.sha) });
  }

  /* COPYRIGHTED_PASSAGE_UNRELIED: a passage of such a standard quoted with no finding relying on it (K1739). */
  const reliedOn = new Set(passageRows.filter((p) => str(p.finding) && str(p.content_id)).map((p) => p.content_id));
  for (const r of copyrighted) {
    const caps = new Set((isList(r.captures) ? r.captures : []).map(shaKey).filter(Boolean));
    /* `str` answers a non-empty string as it is, so each content pushed is the value tested */
    /** @type {string[]} */
    const quoted = [];
    for (const q of isList(r.passages) ? r.passages : []) { const c = isObj(q) ? str(q.content) : null; if (c) quoted.push(c); }
    for (const p of passageRows) { const c = str(p.content_id); if (c && caps.has(shaKey(p.capture_sha))) quoted.push(c); }
    for (const content of quoted) if (!reliedOn.has(content)) refuse({ code: "COPYRIGHTED_PASSAGE_UNRELIED", standard: str(r.standard), content });
  }

  /* BENCHMARK_CALLED_NONCONFORMING: a member finding resting only on benchmarks, named in the words K1723 forbids. */
  const members = Array.isArray(fm.case_findings) ? fm.case_findings.map(String) : [];
  /** @type {{[finding: string]: List | undefined}} */
  const legs = gradingFactsOf(fm) || {};
  const conclusions = rowsOf(fm.case_conclusions);
  const completeness = rowOrNone(fm.completeness);
  /** @type {(list: Row[], finding: string) => Row} */
  const rowOf = (list, finding) => list.find((x) => String(x.target ?? "") === finding) || {};
  const caseWords = wordsIn([fm.case_scope, completeness.statement]);
  for (const finding of members) {
    const targets = new Set((legs[finding] || []).filter(isObj).filter((l) => l.kind === "standard" && str(l.target)).map((l) => l.target));
    const subject = memberSubjectOf(fm, finding);
    const rows = judged.filter((r) => targets.has(r.standard) && (subject === null || r.body === subject));
    if (!rows.length || rows.some((r) => r.binds !== false)) continue;
    const c = rowOf(conclusions, finding);
    const found = [...new Set([...wordsIn([c.claim, c.claim_detail]), ...caseWords])];
    const words = NONCONFORMING_WORDS.filter((w) => found.includes(w));
    for (const standard of [...new Set(rows.map((r) => str(r.standard)))]) for (const word of words)
      refuse({ code: "BENCHMARK_CALLED_NONCONFORMING", finding, standard, word });
  }

  /** @type {StandardsUse} */
  const out = refusals.length ? { ok: false, refusals } : { ok: true };
  if (unjudged.length) out.unjudged = unjudged;
  return out;
}
