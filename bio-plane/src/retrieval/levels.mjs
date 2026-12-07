/* retrieval — the four-level statement of a meaning-grain answer (R13, R14), pure: the numbers and the vocabulary in,
 * the statement out, so every branch is testable without a corpus. Every sentence it answers is read by key from
 * setup-words (plan rule 6), the numbers filling the placeholders. */
import { say } from "./words.mjs";
import { localize } from "../setup-words/index.mjs";
/** @import { PartialRead } from "./units.mjs" */

/** R14 (K102): the captures with no extraction row, split by the missing-row cause. @typedef {{never_looked: number, undetermined: number}} NotRead */
/** observation-log's content-axis vocabulary as a statement reads it: the states' words by state, and the fifth answer.
 *  @typedef {{readonly states: typeof import("../observation-log/index.mjs").CONTENT_AXIS_STATES, readonly undetermined: string}} AxisVocabulary */
/** A member of a content-axis tally: a count (one per state, keyed by the state), a flag, the captures not read, the partial readings, the states' words, or
 *  the fifth answer. @typedef {number | boolean | NotRead | PartialRead[] | {readonly [state: string]: string} | string} AxisMember */
/** REC-92 (R14, R97): the content-axis tally of a passage read: the captures counted (at most `bound`, `truncated` when there were more), one count per
 *  content-axis state and the undetermined answer, each under its own key, the captures not read, the partial readings, and the vocabulary that travels with
 *  it.
 *  @typedef {{captures_counted: number, truncated: boolean, bound: number, not_read: NotRead, partial: number, partial_reads: PartialRead[], partial_truncated: boolean, vocabulary: typeof import("../observation-log/index.mjs").CONTENT_AXIS_STATES, undetermined_value: string, [key: string]: AxisMember}} AxisTally */
/** R89: a project the viewer's sight of is existence only, as `meaningRows` adds them to the statement's scope.
 *  @typedef {{project: string, name: string | null}} ExistenceOnly */
/** One level of the four-level statement: its state (`COUNTED` or `UNDETERMINED`), why, and the counts it rests on.
 *  @typedef {{state: string, why: string, documents?: number, documents_with_rows?: number, rows_matched?: number, matched?: boolean}} LevelSaid */
/** REC-90 (R13, R14): the four-level statement of a meaning-grain answer.
 *  @typedef {{level: string, scope: LevelsScope, content_axis?: {vocabulary: typeof import("../observation-log/index.mjs").CONTENT_AXIS_STATES, undetermined_value: string}, levels: Levels, says: string}} MeaningLevels */
/** The statement's scope: the documents in it, with and without rows, and the passage arm's tally members. @typedef {{documents: number, documents_with_rows: number, documents_without_rows: number, [key: string]: AxisMember | ExistenceOnly[]}} LevelsScope */
/** The four levels, each said. @typedef {{internet: LevelSaid, document: LevelSaid, content: LevelSaid, meaning: LevelSaid}} Levels */

/** REC-90 — WHICH LEVEL WAS EMPTY, SAID RATHER THAN LEFT TO BE INFERRED.
 *
 *  CLAUDE.md, and it is the rule this whole arm exists to serve: *sparse is the normal condition at every level.
 *  Absence at one level is not evidence of absence at the next: no meaning derived may mean nothing was extracted;
 *  nothing extracted may mean the document was never read; no document may mean nobody looked. Saying which of those is
 *  true is a first-class obligation, not a diagnostic detail.*
 *
 *  WHY IT GOES ON THE ANSWER AND NOT IN A GUIDE. A zero from `content:` over a corpus of five hundred captured agenda
 *  packets that nobody has cited is BYTE-IDENTICAL to a zero over a corpus where the passages exist and say nothing
 *  about the subject — and the first is the ordinary state of every new instance. Without this block a member reads
 *  the second. Part II §14.3 says those are different facts with different next moves, so the difference has to travel
 *  with the answer.
 *
 *  EVERY LEVEL IS NAMED, INCLUDING THE ONES THIS OP CANNOT SEE. A level omitted reads as a level with nothing in it;
 *  UNDETERMINED is first-class and must be STATED, so the two levels this read does not reach say so and NAME WHAT DOES
 *  reach them.
 *
 *  REC-92 — `level` alone no longer identifies the question: `content:` and `passage:` BOTH answer at the content level
 *  and their zeros mean opposite things. A `content:` zero is a fact about CITATION; a `passage:` zero is a fact about
 *  TEXT — these documents do not say this, OR nobody has read them yet, and only the axis tally can tell those apart.
 *  So the arm and the tally travel with the level.
 *
 *  `vocab` is observation-log's content-axis vocabulary: `{states, undetermined}` (`CONTENT_AXIS_STATES`, whose four
 *  keys are indexed full, partial, none and not extracted in that order, and `CONTENT_AXIS_UNDETERMINED`).
 *  @param {string} level the arm's level, `meaning` or `content`
 *  @param {number} documents the documents in scope
 *  @param {number} withRows the documents in scope holding a row
 *  @param {number} total the rows matched
 *  @param {{arm?: string | null, matched?: boolean, axis?: AxisTally | null, vocab?: AxisVocabulary | null}} [more]
 *  @returns {MeaningLevels} */
export function meaningLevels(level, documents, withRows, total,
                              { arm = null, matched = false, axis = null, vocab = null } = {}) {
  const without = Math.max(0, documents - withRows);
  const K = axis && vocab ? Object.keys(vocab.states) : [];
  const U = axis && vocab ? vocab.undetermined : null;
  /* A state's count in the tally, as `axis[k] || 0` reads it: each state's member is a count. */
  /** @param {AxisTally} a @param {string | null | undefined} k @returns {number} */
  const countOf = (a, k) => {
    const v = k === undefined || k === null ? undefined : a[k];
    return typeof v === "number" ? v || 0 : 0;
  };
  /* §4.4's tally, folded into `scope` rather than replacing it: §4.4 says the envelope carries
     `scope: { captures, <one key per content-axis state>, … }`, and REC-90 had already published
     `scope: { documents, documents_with_rows, documents_without_rows }` on every arm, so they are UNIONED — every
     field §4.4 names appears where §4.4 says it does, and nothing REC-90 published moves. */
  /** @type {LevelsScope} */
  const scope = { documents, documents_with_rows: withRows, documents_without_rows: without };
  if (axis) {
    scope.captures_counted = axis.captures_counted; scope.captures_truncated = axis.truncated; scope.captures_bound = axis.bound;
    for (const [k, v] of Object.entries(axis))
      if (!["captures_counted", "truncated", "bound", "vocabulary", "undetermined_value"].includes(k)) scope[k] = v;
  }
  /* The observation log holds WHETHER ANYBODY EVER LOOKED, and this read does not reach it. Named, with the read that
     does. */
  /** @type {LevelSaid} */ const NOBODY_LOOKED = {
    state: "UNDETERMINED",
    why: say("retrieval.why.anybody_looked_all"),
  };
  /* R14 (K102): the passage arm's coverage, from the tally. `never` is ONLY the captures the missing-row rule says
     nobody has read (observation-log R11's `never_looked`); `unreadUndet` the captures with no extraction row whose
     cause the record cannot narrow (read before the log carried the content level, or purged); `indexUndet` the
     captures read whose index state is undetermined. Only `never` licenses "nobody has read". */
  const cov = axis ? ((a) => {
    const notRead = a.not_read || { never_looked: 0, undetermined: 0 };
    const full = countOf(a, K[0]), part = countOf(a, K[1]), none = countOf(a, K[2]);
    const never = notRead.never_looked || 0;
    const unreadUndet = notRead.undetermined || 0;
    const indexUndet = Math.max(0, countOf(a, U) - unreadUndet);
    return { full, part, none, never, unreadUndet, indexUndet, searchable: full + part,
             gap: never + unreadUndet + indexUndet };
  })(axis) : null;
  const over = axis && axis.truncated ? ` ${say("retrieval.text.tally_covers_first", { bound: axis.bound })}` : "";
  const coverage = cov && axis
    ? say("retrieval.text.capture_counted_scope", { captures_counted: axis.captures_counted, searchable: cov.searchable,
        full: cov.full, part: cov.part, none: cov.none, never: cov.never, unread_undet: cov.unreadUndet,
        index_undet: cov.indexUndet, over })
    : null;
  /** @param {string} lvl */
  const at = (lvl) => level === lvl;
  /** @type {Levels} */
  const levels = {
    internet: NOBODY_LOOKED,
    document: { state: "COUNTED", documents,
                why: documents === 0
                  ? say("retrieval.why.document_scope_all")
                  : say("retrieval.why.document_scope_counted", { documents }) },
    content: at("content")
      ? (axis
        /* REC-92 — THE TEXT-INDEX READING OF THE CONTENT LEVEL: the sentence names WHICH absence is true out of the
           tally rather than letting one zero stand for four different facts. */
        ? /** @type {LevelSaid} */ ({ state: "COUNTED", documents_with_rows: withRows, rows_matched: total,
            matched,
            why: !matched
              ? say("retrieval.why.answer_lists_indexed", { coverage })
              : say("retrieval.why.matching_unit_over", { total, with_rows: withRows, documents, coverage }) })
        : /** @type {LevelSaid} */ ({ state: "COUNTED", documents_with_rows: withRows, rows_matched: total,
            why: withRows === 0 && documents > 0
              ? say("retrieval.why.document_scope_holds", { count: documents })
              : say("retrieval.why.document_scope_hold", { with_rows: withRows, documents, without }) }))
      : /** @type {LevelSaid} */ ({ state: "UNDETERMINED",
          /* REC-92: TWO reads answer the content level, and they answer different halves of it. Naming only one
             would send a member asking "what do these documents say" to the arm that answers "what has anybody
             cited". */
          why: say("retrieval.why.arm_answers_meaning") }),
    meaning: at("meaning")
      ? /** @type {LevelSaid} */ ({ state: "COUNTED", documents_with_rows: withRows, rows_matched: total,
          why: say("retrieval.why.document_scope_hold_rows", { with_rows: withRows, documents, without }) })
      : /** @type {LevelSaid} */ ({ state: "UNDETERMINED", why: localize("retrieval.levels.finding_rests_plain", "nobody has yet said whether a finding rests on what was found here; the Cited column beside each result says it for that result") }),
  };
  /* ONE SENTENCE a surface can render without composing it itself. The passage arm's own sentence LEADS WITH THE
     COVERAGE (R14): `withRows === 0` on a text index does NOT mean "these documents hold no passages"; it means not one
     document in scope has been read at passage grain, which is a statement about this record's coverage and never
     about the documents. */
  /* R97 (G135f, DEC-418): a capture in scope whose reading is not whole is searched only so far. The sentence states how far
     (the position and the extent of the read, summed over the partial readings when they all state one) and that nothing
     found is "not found so far", never "not in the document". A whole reading says nothing of the kind. */
  /** @param {AxisTally} a */
  const soFar = (a) => {
    const n = Number.isInteger(a.partial) ? a.partial : 0;
    if (n <= 0) return null;
    const listed = Array.isArray(a.partial_reads) ? a.partial_reads : [];
    /* The readings whose position and extent are both finite numbers, as `Number.isFinite` reads them. */
    const measured = listed.flatMap((r) => (typeof r.through === "number" && typeof r.total === "number"
      && Number.isFinite(r.through) && Number.isFinite(r.total) ? [{ through: r.through, total: r.total }] : []));
    const known = listed.length === n && measured.length === listed.length;
    return known
      ? localize("retrieval.levels.searched_so_far", "Searched so far: {count} capture(s) in scope are read to {through} of {total}. Nothing found here is \"not found so far\", never \"not in the document\".",
          { count: n, through: measured.reduce((t, r) => t + r.through, 0), total: measured.reduce((t, r) => t + r.total, 0) })
      : localize("retrieval.levels.searched_so_far_unmeasured", "Searched so far: {count} capture(s) in scope are only partly read. Nothing found here is \"not found so far\", never \"not in the document\".", { count: n });
  };
  /** @param {AxisTally} a @param {{searchable: number, gap: number}} cov */
  const axisSays = (a, cov) => {
    if (documents === 0) return say("retrieval.text.matched_document_scope");
    const lead = `${say("retrieval.lead", { coverage })} `;
    const so = soFar(a);
    if (total > 0)
      return lead + say("retrieval.text.passage_matched_over", { passages: total, documents,
        rest: `, ${cov.gap > 0 ? say("retrieval.text.capture_scope_read", { gap: cov.gap }) : say("retrieval.text.over_scope_capture")}` })
        + (so ? ` ${so}` : "");
    if (so) return lead + so;
    if (cov.searchable === 0) return lead + say("retrieval.text.matched_scope_searchable");
    return lead + say("retrieval.text.matched_over_searchable", { count: cov.searchable,
      rest: `, ${cov.gap > 0 ? say("retrieval.text.further_capture_scope", { gap: cov.gap }) : say("retrieval.text.capture_scope_searched")}` });
  };
  const says = axis && cov ? axisSays(axis, cov)
    : total > 0
    ? say("retrieval.text.row_over_document", { total, documents })
    : documents === 0
      ? say("retrieval.text.matched_document_scope")
      : withRows === 0
        ? say("retrieval.text.matched_over_document", { documents })
        : say("retrieval.text.matched_over_document_scope", { documents, with_rows: withRows });
  if (axis) return { level, scope, content_axis: { vocabulary: axis.vocabulary, undetermined_value: axis.undetermined_value }, levels, says };
  return { level, scope, levels, says };
}
