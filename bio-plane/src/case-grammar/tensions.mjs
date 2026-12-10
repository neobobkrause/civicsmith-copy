/* case-grammar — the tensions a signed case document disclosed (requirements:
 * `build/requirements/case-grammar.md` R1, R6; copied from `publication/tensions.mjs` (K651), whose ids the comments
 * below keep: publication R20 is this module's R1, and R10, R28, R50 are publication's readers of it; N345: DEC-76
 * item 4, DEC-84 items 11–13, DEC-77 item 2, DEC-85). `case-authoring` writes the section (its R14, R31) and this
 * is the one reading of it, beside R20's predicates, so no module parses it a second way.
 *
 * THE SECTION, as a `/5` document's front matter carries it (arrays of flat rows, the grammar `parseFrontmatter` reads):
 *   case_tensions:           one row per disclosed candidate: `candidate`, `finding`, `state` (`open`,
 *                            `explained_not_shown`, `taken_up`, `resolved`), `kind` (`irreconcilable` or null),
 *                            `unseen_other_side`, `depth`, `acknowledged_by`, `acknowledged_at`, `words` (the owner's),
 *                            `explanation`; a seen pair's `a_*` and `b_*` (`kind`, `text`, `source`, `date`, `doctype`,
 *                            `capture`); a highlighted one's `side_*` (the seen side) and `highlight`.
 *   case_tension_sentences:  one row per member sentence: `target`, `candidate`, `template` (`in_tension`, `explained`,
 *                            `irreconcilable`, `unseen`), `sentence`.
 *   tensions_depth_stated:   the sentence that a disclosure reaches one level.
 *   case_tensions_unread:    one row per member with document legs the conflict read could not examine (no content
 *                            row): `target`, `legs` (K499); stated, not refused (case-authoring R26). Empty when none.
 *
 * READ, NEVER LIVE: everything here comes from the signed bytes. A highlighted row answers its seen side, the fixed
 * sentence and nothing else, whatever else the bytes hold, so nothing names the unseen record (DEC-85). */

import { parseFrontmatter } from "../record-grammar/index.mjs";
import { caseDocumentRequiresTensionSection } from "./formats.mjs";
import { SENTENCES } from "./sentences.mjs";
/** @import { FrontMap, FrontValue } from "../record-grammar/frontmatter.mjs" */

/**
 * R10: the words of each state a disclosed contradiction is read as.
 * @typedef {{open: string, explained_not_shown: string, taken_up: string, irreconcilable: string}} TensionStateWords
 */
/**
 * R10: one side of a disclosed contradiction, every value as written.
 * @typedef {{kind: FrontValue, text: FrontValue, source: FrontValue, date: FrontValue, doctype: FrontValue,
 *   capture: FrontValue}} TensionSide
 */
/** R10: the owner's words on a contradiction, and whose they are. @typedef {{text: string, by: string}} OwnerWords */
/**
 * R10: what every disclosed contradiction states.
 * @typedef {Object} TensionCommon
 * @property {FrontValue} candidate
 * @property {FrontValue} finding
 * @property {string | null} state
 * @property {number} depth always 1
 * @property {string} depth_stated
 * @property {OwnerWords | null} owner_words
 * @property {FrontValue} acknowledged_by
 * @property {FrontValue} acknowledged_at
 */
/**
 * R10 (DEC-85): a contradiction with a side the publisher could not see: its seen side and the fixed sentence only.
 * @typedef {TensionCommon & {unseen_other_side: true, highlighted: true, side: TensionSide, sentence: string}} HighlightedTension
 */
/**
 * R10: a contradiction both of whose sides were seen.
 * @typedef {TensionCommon & {unseen_other_side: false, highlighted: false, kind: FrontValue,
 *   sides: {a: TensionSide, b: TensionSide}, explanation: FrontValue}} ShownTension
 */
/** R10: one disclosed contradiction. @typedef {HighlightedTension | ShownTension} Tension */
/**
 * R10: one sentence attributed to a member.
 * @typedef {{candidate: FrontValue, template: FrontValue, sentence: FrontValue, highlighted: boolean}} TensionSentence
 */
/** R10 (K499): a member's document legs the conflict read could not examine. @typedef {{member: string, legs: FrontValue}} TensionUnread */
/**
 * R10: the tensions one case document disclosed.
 * @typedef {Object} CaseTensions
 * @property {Tension[] | null} tensions
 * @property {number | null} highlighted
 * @property {string | null} depth
 * @property {{[member: string]: TensionSentence[]}} members
 * @property {TensionUnread[] | null} unread
 * @property {string | null} detail
 */

/** R10: the four states a disclosed contradiction is read as, by the row's `state` (and `kind`).
 *  @type {Readonly<TensionStateWords>} */
export const TENSION_STATE_WORDS = Object.freeze({
  open: "open",
  explained_not_shown: "explained, not yet shown",
  taken_up: "taken up as a question",
  irreconcilable: "held irreconcilable, to be reopened by new evidence",
});
/** R10 (DEC-85): `case-authoring` R31's fixed sentence for a disclosed contradiction with a side the publisher could not
 *  see.
 *  @type {string} */
export const TENSION_HIGHLIGHT_SENTENCE = "This finding rests on a side in conflict with a record not shown here. The "
  + "record and who holds it are not named.";
/** R10 (DEC-84 item 12): what a disclosure reaches, when the document does not state it in its own words.
 *  @type {string} */
export const TENSION_DEPTH_SENTENCE = "a disclosure reaches one level: the contradictions on what each finding rests on "
  + "directly; deeper findings disclose their own when published";
/** R10, R28: why a document older than `/5` answers `tensions: null`.
 *  @type {string} */
export const TENSIONS_PREDATE_SENTENCE = "this case document's format predates the disclosure of contradictions, so it "
  + "states none; that is not a statement that none existed";
/** R10, R28: a `/5` document that carries no readable section: what it disclosed is undetermined, never filled.
 *  @type {string} */
export const TENSIONS_UNREADABLE_SENTENCE = "this case document declares a format that discloses contradictions, but "
  + "carries no readable tension section, so what it disclosed is undetermined";

/** @param {FrontValue | undefined} v @returns {FrontValue} */
const val = (v) => (v === undefined || v === null || v === "null" ? null : typeof v === "string" ? v : v);
/* A side's six fields, `<prefix>_kind` to `<prefix>_capture`, in that order. */
/** @param {FrontMap} row @param {string} prefix @returns {TensionSide} */
const sideOf = (row, prefix) => ({ kind: val(row[`${prefix}_kind`]), text: val(row[`${prefix}_text`]),
  source: val(row[`${prefix}_source`]), date: val(row[`${prefix}_date`]), doctype: val(row[`${prefix}_doctype`]),
  capture: val(row[`${prefix}_capture`]) });
/* The state words by state, an own key of `TENSION_STATE_WORDS` (a state is read as a key is: as its text). */
/** @type {Map<string, string>} */
const STATE_WORDS = new Map(Object.entries(TENSION_STATE_WORDS));
/** @param {FrontMap} row @returns {string | null} */
const stateWords = (row) => (row.state === "resolved" && row.kind === "irreconcilable" ? TENSION_STATE_WORDS.irreconcilable
  : STATE_WORDS.get(String(row.state)) ?? (row.state == null ? null : String(row.state)));
/* A block's object rows, in order, each read as a map: a map as it is, and a list, which has no named field, as a map
   with none (every field read of it is absent, as it always was); none when the block is not a list. */
/** @param {FrontValue | undefined} block @returns {FrontMap[]} */
const blockRows = (block) => (Array.isArray(block) ? block : [])
  .flatMap((r) => (r !== null && typeof r === "object" ? [Array.isArray(r) ? {} : r] : []));

/** R10: the tensions one case document's bytes disclosed: `{tensions, highlighted, depth, members, unread, detail}`.
 *  `tensions` is null (with `detail`) for a document before `/5` or one without a readable section; `members` maps each
 *  member to its attributed sentences; `unread` is the stated unread legs (`[{member, legs}]`, K499), null where the
 *  document states none. Pure; never throws.
 *  @param {unknown} text a case document's bytes, as text
 *  @returns {CaseTensions} */
export function caseTensionsOf(text) {
  try {
    /** @type {FrontMap} */
    const fm = parseFrontmatter(String(text ?? "")).data || {};
    if (!caseDocumentRequiresTensionSection(fm))
      return { tensions: null, highlighted: null, depth: null, members: {}, unread: null, detail: TENSIONS_PREDATE_SENTENCE };
    if (!Array.isArray(fm.case_tensions))
      return { tensions: null, highlighted: null, depth: null, members: {}, unread: null, detail: TENSIONS_UNREADABLE_SENTENCE };
    const depth = typeof fm.tensions_depth_stated === "string" && fm.tensions_depth_stated.trim()
      ? fm.tensions_depth_stated.trim() : TENSION_DEPTH_SENTENCE;
    /** @type {Tension[]} */
    const tensions = blockRows(fm.case_tensions).map((r) => {
      const unseen = r.unseen_other_side === true || r.unseen_other_side === "true";
      const common = { candidate: val(r.candidate), finding: val(r.finding), state: stateWords(r), depth: 1,
                       depth_stated: depth,
                       owner_words: val(r.words) === null ? null : { text: String(r.words), by: SENTENCES.caseOwner },
                       acknowledged_by: val(r.acknowledged_by), acknowledged_at: val(r.acknowledged_at) };
      /* DEC-85: the seen side and the fixed sentence only; no kind, explanation or other side, since either may
         quote or name the record not shown. */
      /** @type {Tension} */
      const tension = unseen ? { ...common, unseen_other_side: true, highlighted: true, side: sideOf(r, "side"),
                           sentence: TENSION_HIGHLIGHT_SENTENCE }
        : { ...common, unseen_other_side: false, highlighted: false, kind: val(r.kind),
            sides: { a: sideOf(r, "a"), b: sideOf(r, "b") }, explanation: val(r.explanation) };
      return tension;
    });
    const unseenIds = new Set(tensions.filter((t) => t.unseen_other_side).map((t) => t.candidate));
    /** @type {{[member: string]: TensionSentence[]}} */
    const members = {};
    for (const s of blockRows(fm.case_tension_sentences)) {
      if (typeof s.target !== "string") continue;
      const highlighted = s.template === "unseen" || unseenIds.has(val(s.candidate));
      (members[s.target] ||= []).push({ candidate: val(s.candidate), template: val(s.template),
                                        sentence: val(s.sentence), highlighted });
    }
    /* K499: each member's document legs the conflict read could not examine, as the document states them. */
    const unread = Array.isArray(fm.case_tensions_unread)
      ? blockRows(fm.case_tensions_unread)
          .flatMap((r) => (typeof r.target === "string" ? [{ member: r.target, legs: val(r.legs) }] : []))
      : null;
    return { tensions, highlighted: tensions.filter((t) => t.highlighted).length, depth, members, unread, detail: null };
  } catch {
    return { tensions: null, highlighted: null, depth: null, members: {}, unread: null, detail: TENSIONS_UNREADABLE_SENTENCE };
  }
}

/** R50: the candidate ids a signed case document disclosed; empty for a document before `/5`.
 *  @param {unknown} text a case document's bytes, as text
 *  @returns {Set<string>} */
export function disclosedCandidates(text) {
  const t = caseTensionsOf(text);
  return new Set((t.tensions || []).flatMap((x) => (typeof x.candidate === "string" && x.candidate ? [x.candidate] : [])));
}
