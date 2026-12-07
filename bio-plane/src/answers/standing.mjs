/* Standing questions (R15–R21, R26, R27; L5; K1481, K1500, K1502, K1503, K1755; DEC-139 (7)). A member keeps a
 * question with the saved query shown when it was set (the one the assistant wrote, or the one the member made in the
 * search's own form), a cadence and an end date. None of it asks for an account: a member no account serves sets,
 * runs, sees and ends one as any member does, and its new finds reach them once as a list, read by no model (R26).
 * The scheduler's tick re-runs each due question's saved query under its author's sight at that moment, with no model
 * call (R17); a run finds something new only when its result holds an id the previous run's did not, or an occurrence
 * it reads changed state (R18). Only then may the AI half answer, and only when every condition of R19 holds; it is
 * built switched off (plan Rules (7)). A question, its runs
 * and its finds are seen by its author alone (R16), and it reads nothing outside the asking scope (R21). Its author may
 * move its end date while it runs, never revive it once ended (R34). Setting, ending or moving the end of one tells each
 * module listening (R27), so the scheduler re-arms its wake.
 *
 * A standing find (R28; DEC-164 (6), K1865) keeps a find in place of a saved query: "Keep finding this as documents
 * arrive", over a scope as `retrieval.findIn` takes it. Each run calls `findIn` under its author's sight, page by page,
 * and keeps the matches' keys (kind, capture, extent and the words as read); a match is new when its key was not in the
 * previous run's. No model is ever called for it and it needs no account; its new matches reach the author once, as one
 * entry, marked "Found by search", never "machine work". It records nothing else (DEC-164 (4)).
 *
 * These are the `Answers` instance's methods' bodies (`self`); `index.mjs` binds them. */

import { localDay } from "../civil-time/index.mjs";
import { isMachineIdentity, sha256HexSync, canonicalJson } from "../record-grammar/index.mjs";
import { refusal } from "./checks.mjs";
import { checkAnswer } from "./check.mjs";
import { ReadLog } from "./readlog.mjs";
import { KEPT_AWAY_UNREADABLE } from "../ai-accounts/index.mjs";
import { word } from "../setup-words/index.mjs";
import { thrownText } from "./sentences.mjs";

/** @import { Answers } from "./index.mjs" */
/** @import { SqlHandle } from "../record-core/index.mjs" */
/** @import { AnswersRefusal } from "./checks.mjs" */
/** @import { OwnerAnswer } from "./rules.mjs" */
/** @import { Withheld, ShownAnswer } from "./check.mjs" */
/** @import { SavedQueryForm } from "../query.mjs" */

/** A record read member by member, each member unknown until it is checked. @typedef {{[key: string]: unknown}} Plain */
/** A find's answer or a selection's, as retrieval answers it, each member read loosely. @typedef {{readonly [member: string]: unknown}} RetrievalAnswer */
/** One page of a find (R28), as `retrieval.findIn` answers it, each member read loosely.
 *  @typedef {{readonly ok: true, readonly kinds?: readonly {readonly items?: readonly unknown[] | null, readonly truncated?: unknown}[] | null,
 *    readonly captures_read?: number | null, readonly next?: unknown, readonly [member: string]: unknown}} FindFound */
/** A find refused, as `retrieval.findIn` answers it. @typedef {{readonly ok: false, readonly [member: string]: unknown}} FindRefused */
/** @typedef {FindFound | FindRefused} FindPage */
/** A saved query's run (R17), as `retrieval.runSaved` answers it, each member read loosely.
 *  @typedef {{readonly ids?: readonly unknown[] | null, readonly digest?: unknown, readonly [member: string]: unknown}} SavedRun */
/**
 * The retrieval services a standing question reads (R15, R17, R28): the governing zone and relations a saved query
 * compiles with, a saved query's run, a find and a selection's read.
 * @typedef {Object} RetrievalPort
 * @property {() => unknown} [zone]
 * @property {() => unknown} [relations]
 * @property {(args: {form?: SavedQueryForm | null, owner?: unknown, viewer?: unknown, limit?: unknown}) => SavedRun | null} runSaved
 * @property {(args: {scope: unknown, kinds: unknown, term: unknown, limit: number, cursor?: unknown, viewer: string, owner: string}) => FindPage | null} [findIn]
 * @property {(args: {handle: unknown, viewer: string, owner: string}) => RetrievalAnswer | null} [selectionRead]
 */
/** A saved query's form as query-language answers it (its R30), or its refusal. @typedef {{readonly ok?: unknown, readonly form?: unknown, readonly [member: string]: unknown}} SavedForm */
/** query-language's saved-query form (its R30). @typedef {{savedForm?: (query: Plain, relation: unknown) => SavedForm | null}} QueryPort */
/** The ai-accounts services a standing question and an ask read (R19, R26, R30).
 *  @typedef {{accountFor?: (args: {member: unknown, act: Plain}) => Promise<OwnerAnswer | null> | OwnerAnswer | null,
 *    aiKeptAway?: (args: {use: string}) => OwnerAnswer | null, projectsKeptAway?: (args: {use: string}) => unknown}} AccountsPort */
/** The credentials service a standing question reads (R19): the grant minted for it (its R32).
 *  @typedef {{aiGrantMintStanding: (args: {member: string, question: string}) => Promise<OwnerAnswer | null> | OwnerAnswer | null}} CredentialsPort */
/** `ai-use.useCheck` (its R3): null, or the refusal of the paying account's limits.
 *  @typedef {(args: {owner: string, member: unknown, use: string, at: string}) => OwnerAnswer | null | Promise<OwnerAnswer | null>} UseCheck */
/** What a standing question's AI half is asked (R19). @typedef {{id: string, question: string, query: unknown, finds: unknown,
 *  author: string, grant: string | null, mode: "ask"}} StandingAsk */
/** R19: the module that answers a standing question's new finds. @typedef {(asked: StandingAsk) => unknown} Answerer */
/** R27: a listener told when a standing question is set or ended. @typedef {(told: {question: string, due: string | null}) => unknown} StandingListener */
/** R15, R28: a standing question's arguments, as the act hands them.
 *  @typedef {{author?: unknown, owner?: unknown, question?: unknown, query?: unknown, find?: unknown, cadence?: unknown, ends?: unknown}} StandingSetArgs */
/** R16, R20: what held the AI half back, or why a run found nothing. @typedef {{[key: string]: unknown, condition: string}} HeldBack */
/**
 * R15–R18, R28, R34: a standing question as this module reads `standing_questions`.
 * @typedef {{stq_id: string, author: string, question: string, form_json: string, cadence: string, ends: string,
 *   created_at: string, ended_at: string | null, ended_by: string | null, next_due: string | null, last_run_at: string | null,
 *   last_ids_json: string | null, last_occ_json: string | null, last_digest: string | null, find_json: string | null,
 *   ends_changes_json: string | null}} StandingRow
 * @storedrows standing_questions
 */
/**
 * R20: a run that found something new, as this module reads `standing_runs` with its question's words and find.
 * @typedef {{seq: number, stq_id: string, author: string, at: string, new_found: number, finds_json: string | null,
 *   answer_json: string | null, withheld_json: string | null, held_back_json: string | null, question: string,
 *   find_json: string | null}} RunRow
 * @storedrows standing_runs
 */
/** R16, R34: a standing question as its author reads it.
 *  @typedef {{id: string, question: string | null, query: unknown, find?: unknown, cadence: string, ends: string,
 *    ends_changes: unknown, created_at: string, ended: {at: string, by: string | null} | null, last_run_at: string | null,
 *    next_due: string | null}} QuestionRead */
/** R17, R28: one run of one question. @typedef {{id: string, ran: true, new_found: boolean, held_back?: HeldBack | null}} RunDone */
/** R20: one run that found something new, told once. @typedef {{question: {id: string, question: string | null}, run: number,
 *  at: string, finds: unknown, answer: unknown, withheld: unknown, held_back: unknown, label: string, origin?: string}} StandingEntry */
/** A refusal answered without a catalogue row. @typedef {{ok: false, reason: string, detail: string, code?: string, [key: string]: unknown}} PlainRefusal */

/**
 * Rows of this module's own tables (R15–R20), read by SQL: `tables` names each table the statement reads (its keys),
 * and the store runs the statement with its bindings.
 * @carriestable keys
 * @param {{[table: string]: true}} tables
 * @param {SqlHandle} store
 * @param {string} query
 * @param {...unknown} bindings
 * @returns {unknown[]}
 */
function rowsOf(tables, store, query, ...bindings) { return [...store.exec(query, ...bindings)]; }
/** @param {Answers} self @param {string} q @param {...unknown} a @returns {StandingRow[]} */
const questionRows = (self, q, ...a) => /** @type {StandingRow[]} its own table */ (rowsOf({ standing_questions: true }, self.sql, q, ...a));

/** R15: the cadences. */
/** @type {readonly string[]} */
export const CADENCES = Object.freeze(["daily", "weekly", "monthly"]);
/** R17: the most questions one tick runs. */
export const STANDING_TICK_MAX = 50;
/** R20: the most entries one read answers. */
export const STANDING_ANSWERS_MAX = 200;
/** R20 (DEC-94): the label a standing answer carries. */
export const STANDING_LABEL = word("answers.machine_work_standing");
/** The copy's switch for the AI half (R19; off until the 150-question bar is met, plan Rules (7)). */
export const STANDING_AI_SETTING = "answers_standing_ai";
/** R30: the use a standing question's AI half is, for `accountFor`, `useCheck`, keep-away and its reads. */
export const STANDING_USE = "standing";
/** R17: the most ids a run reads of its saved query's answer. */
export const STANDING_IDS_MAX = 10000;
/** R28 (K1881, K1941): the most new matches one entry carries; the rest are counted. */
export const STANDING_FIND_MAX = 500;
/** R28: the most match keys a standing find keeps from one run, and the most captures one run reads (the job's bound,
 *  as R17's ids). A match past the kept keys is neither kept nor told, so it is never told twice. */
export const STANDING_FIND_KEYS_MAX = 10000;
export const STANDING_FIND_CAPTURES_MAX = 10000;
/** R28 (DEC-164 (4)): a find's matches carry `origin: "search"` ("Found by search"), and so does its entry. */
export const FIND_ORIGIN = "search";
/** R20, R28: the label a standing find's entry carries in place of "machine work". */
export const STANDING_FIND_LABEL = word("answers.found_search_standing");
/* retrieval's bounds (its R73; K1881): the most items a kind answers per call, and the most ids an enumerated scope
   holds (a selection is frozen into at most that many, K1982). */
const FIND_ITEMS = 500;
const FIND_IDS = 200;

const DAY = /^\d{4}-\d{2}-\d{2}$/;
/** @param {unknown} v @returns {string | null} */
const json = (v) => (v === undefined ? null : JSON.stringify(v));
/** A value this module wrote to its own column, read back (R2: its own channel). @param {string | null | undefined} s @returns {unknown} */
const parse = (s) => { try { return s == null ? null : JSON.parse(s); } catch { return null; } };
/** A list this module wrote to its own column, read back. @param {string | null | undefined} s @returns {unknown[] | null} */
const parseList = (s) => /** @type {unknown[] | null} its own column */ (parse(s));
/** A record this module wrote to its own column, read back. @param {string | null | undefined} s @returns {Plain | null} */
const parseRecord = (s) => /** @type {Plain | null} its own column */ (parse(s));
/** @param {unknown} v @returns {v is Plain} */
const plain = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
/** Whether a closed list holds a value. @param {readonly unknown[]} list @param {unknown} v @returns {boolean} */
const among = (list, v) => list.includes(v);

/** The member a stamp names: `member:<id>` → `<id>`, bare `admin` → `admin`; anything else → null. */
/** @param {unknown} stamp @returns {string | null} */
export function memberOf(stamp) {
  if (stamp === "admin") return "admin";
  const m = /^member:([A-Za-z0-9._:-]{1,128})$/.exec(typeof stamp === "string" ? stamp : "");
  return m ? m[1] ?? null : null;
}
/** @param {string | null} member @returns {string} */
const stampOf = (member) => `member:${member}`;

/* Calendar arithmetic on local days (`YYYY-MM-DD`), the zone already applied. */
/** @param {string} d @returns {number} */
const dayNum = (d) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 86400000;
/** @param {number} n @returns {string} */
const dayStr = (n) => new Date(n * 86400000).toISOString().slice(0, 10);
/** @param {unknown} d @returns {d is string} */
const isDay = (d) => typeof d === "string" && DAY.test(d) && dayStr(dayNum(d)) === d;
/** R17: the local day a question is next due, from the local day of its last run. A month with no such day takes its
 *  last day (the question is not skipped). */
/** @param {string} lastDay @param {string} cadence @returns {string} */
export function nextDueDay(lastDay, cadence) {
  if (cadence === "daily") return dayStr(dayNum(lastDay) + 1);
  if (cadence === "weekly") return dayStr(dayNum(lastDay) + 7);
  const y = +lastDay.slice(0, 4), m = +lastDay.slice(5, 7), d = +lastDay.slice(8, 10);
  const ny = m === 12 ? y + 1 : y, nm = m === 12 ? 1 : m + 1;
  const last = new Date(Date.UTC(ny, nm, 0)).getUTCDate();
  return `${ny}-${String(nm).padStart(2, "0")}-${String(Math.min(d, last)).padStart(2, "0")}`;
}

/** @param {Answers} self @param {string} now @returns {string} */
function today(self, now) {
  const z = self.zone() || "UTC";
  const d = localDay(String(now).replace(/\.\d+Z$/, "Z"), z);
  return typeof d === "string" ? d : now.slice(0, 10);
}

/** @param {StandingRow} r @returns {QuestionRead} */
function questionAnswer(r) {
  const find = parse(r.find_json);
  return { id: r.stq_id, question: find && r.question === "" ? null : r.question, query: find ? null : parse(r.form_json),
           ...(find ? { find } : {}), cadence: r.cadence, ends: r.ends, ends_changes: parse(r.ends_changes_json) || [],
           created_at: r.created_at, ended: r.ended_at ? { at: r.ended_at, by: r.ended_by } : null,
           last_run_at: r.last_run_at, next_due: r.ended_at ? null : r.next_due };
}

/* R28: a find as the member set it, `{scope, kinds, term}` in the form `retrieval.findIn` takes them; null for anything
   that is not an object (findIn then answers its own refusal). */
/** @param {unknown} find @returns {{scope: unknown, kinds: string[] | null, term: string | null}} */
function findOf(find) {
  if (!plain(find)) return { scope: find ?? null, kinds: null, term: null };
  const kinds = Array.isArray(find.kinds) ? find.kinds : typeof find.kinds === "string" ? find.kinds.split(",") : [];
  return { scope: find.scope ?? null, kinds: [...new Set(kinds.map((/** @type {unknown} */ k) => String(k).trim()).filter(Boolean))],
           term: typeof find.term === "string" && find.term.trim() ? find.term.trim() : null };
}
/** @param {unknown} v @returns {boolean} */
const given = (v) => v !== null && v !== undefined;

/** R15, R28: a member's standing question, by that member's own act: a saved query, or a find. */
/** @param {Answers} self @param {StandingSetArgs} [args]
 *  @returns {AnswersRefusal | PlainRefusal | SavedForm | RetrievalAnswer | FindRefused | null | {ok: true, id: string, question: string | null, query?: unknown, find?: unknown, cadence: string, ends: string, created_at: string}} */
export function standingQuestionSet(self, { author = null, owner = null, question = null, query = null, find = null,
                                            cadence = null, ends = null } = {}) {
  if (!memberOf(author) || isMachineIdentity(author))
    return refusal("MACHINE_CANNOT_AUTHOR", "a standing question is set only by a member's own act");
  if (given(query) === given(find))
    return refusal("STANDING_NEEDS_SEARCH", given(query) ? "a standing question keeps a saved query or a find, not both"
      : "a standing question keeps a saved query or a find, and neither was given");
  if (given(find)) return setFind(self, { author, owner, question, find, cadence, ends });
  const ql = self.depOf("query");
  /** @type {Plain} */
  const asked = typeof query === "string" ? { q: query } : plain(query) || Array.isArray(query) ? /** @type {Plain} the member's own query */ (query) : {};
  const saved = ql && typeof ql.savedForm === "function"
    ? ql.savedForm({ ...asked, zone: self.zone() }, self.relations()) : { ok: false, reason: "SAVED_QUERY_EMPTY", detail: "no query compiler is reachable" };
  if (!saved || saved.ok !== true) return /** @type {SavedForm} */ (saved);
  if (!among(CADENCES, cadence)) return refusal("BAD_CADENCE", `the cadence is one of ${CADENCES.join(", ")}`);
  const now = self.now();
  if (!isDay(ends) || ends <= today(self, now)) return refusal("STANDING_NEEDS_END", "the end date is a date after today");
  const kept = /** @type {string} admitted above */ (cadence);
  const r = self.record.transact(() => {
    const a = self.record.allocId("STQ", now.slice(0, 4));
    if (!a || !("id" in a) || typeof a.id !== "string" || !a.id) return { ok: false, reason: "MINT_EXHAUSTED", detail: "no standing-question id could be allocated" };
    self.sql.exec(`INSERT INTO standing_questions (stq_id, author, question, form_json, cadence, ends, created_at, next_due)
                   VALUES (?,?,?,?,?,?,?,NULL)`, a.id, stampOf(memberOf(author)), String(question ?? ""), json(saved.form),
                  kept, ends, now);
    return { ok: true, id: a.id, question: String(question ?? ""), query: saved.form, cadence: kept, ends, created_at: now };
  });
  /* R27: a new question is due at once, on today's local day */
  if (r && r.ok && r.id) self.tellStanding(r.id, today(self, now));
  return r;
}

/* R28: a standing find. `findIn` is asked once, under the author's sight, to check the find (its refusal answered as
   given); it writes nothing. Then R15's cadence and end. A selection expires and a standing find outlives it, so a
   selection is frozen here into the bundle ids it now holds under the author's sight, read through retrieval's
   read-only `selectionRead` (its R77; N729, K1991), never `selectionResolve`, under the selection's owner (the control
   plane's stamp): setting a find extends no selection's life, and each refusal (`NO_SUCH_SELECTION`, `NOT_YOURS`, and
   `SCOPE_TOO_LARGE` over 200, K1982) writes nothing. Then the row. */
/** @param {Answers} self @param {StandingSetArgs} args
 *  @returns {AnswersRefusal | PlainRefusal | RetrievalAnswer | FindRefused | null | {ok: true, id: string, question: string | null, find: unknown, cadence: string, ends: string, created_at: string}} */
function setFind(self, { author, owner, question, find, cadence, ends }) {
  /** @type {{scope: unknown, kinds: string[] | null, term: string | null}} */
  const want = findOf(find);
  const retrieval = self.depOf("retrieval");
  const stamp = stampOf(memberOf(author));
  const maker = typeof owner === "string" && owner ? owner : stamp;
  /** @param {unknown} e @returns {FindRefused} */
  const failed = (e) => ({ ok: false, reason: "NO_SCOPE", code: "NO_SCOPE", detail: thrownText(e).slice(0, 200) });
  /** @type {FindPage | null} */
  let checked;
  try {
    checked = retrieval && typeof retrieval.findIn === "function"
      ? retrieval.findIn({ ...want, limit: 1, viewer: stamp, owner: maker }) : failed("no find is reachable");
  } catch (e) { checked = failed(e); }
  if (!checked || checked.ok !== true) return checked;
  if (!among(CADENCES, cadence)) return refusal("BAD_CADENCE", `the cadence is one of ${CADENCES.join(", ")}`);
  const now = self.now();
  if (!isDay(ends) || ends <= today(self, now)) return refusal("STANDING_NEEDS_END", "the end date is a date after today");
  const kept = /** @type {string} admitted above */ (cadence);
  const scope = want.scope;
  const handle = scope && typeof scope === "object" && Object.keys(scope).length === 1
    ? /** @type {{selection?: unknown}} */ (scope).selection : undefined;
  if (handle !== undefined) {
    /** @type {RetrievalAnswer | null} */
    let sel;
    try {
      sel = retrieval && typeof retrieval.selectionRead === "function" ? retrieval.selectionRead({ handle, viewer: stamp, owner: maker })
        : failed("no selection read is reachable");
    } catch (e) { sel = failed(e); }
    if (!sel || sel.ok !== true) return sel;
    const ids = Array.isArray(sel.members) ? sel.members : [];
    if (ids.length > FIND_IDS)
      return { ok: false, reason: "SCOPE_TOO_LARGE", code: "SCOPE_TOO_LARGE", limit: FIND_IDS, got: ids.length,
               detail: `a standing find keeps a selection as the ids it holds, at most ${FIND_IDS}, and this one holds ${ids.length}` };
    want.scope = { ids };
  }
  const words = typeof question === "string" && question.trim() ? question : null;
  const r = self.record.transact(() => {
    const a = self.record.allocId("STQ", now.slice(0, 4));
    if (!a || !("id" in a) || typeof a.id !== "string" || !a.id) return { ok: false, reason: "MINT_EXHAUSTED", detail: "no standing-question id could be allocated" };
    self.sql.exec(`INSERT INTO standing_questions (stq_id, author, question, form_json, find_json, cadence, ends, created_at, next_due)
                   VALUES (?,?,?,?,?,?,?,?,NULL)`, a.id, stamp, words ?? "", json(null), json(want), kept, ends, now);
    return { ok: true, id: a.id, question: words, find: want, cadence: kept, ends, created_at: now };
  });
  if (r && r.ok && r.id) self.tellStanding(r.id, today(self, now));   /* R27 */
  return r;
}

/* R16: the author's own row, or null for any other viewer, an administrator included. */
/** @param {Answers} self @param {unknown} id @param {unknown} viewer @returns {StandingRow | null} */
function own(self, id, viewer) {
  const m = memberOf(viewer);
  if (!m || typeof id !== "string") return null;
  const r = questionRows(self, `SELECT * FROM standing_questions WHERE stq_id=?`, id)[0] ?? null;
  return r && memberOf(r.author) === m ? r : null;
}

/** @param {unknown} id @returns {AnswersRefusal & {id: unknown}} */
const noSuch = (id) => refusal("NO_SUCH_STANDING_QUESTION", "no standing question of yours answers to that", { id: id ?? null });

/** R16: one of the viewer's own questions; any other viewer is answered as for none. */
/** @param {Answers} self @param {{id?: unknown, viewer?: unknown}} [asked]
 *  @returns {(AnswersRefusal & {id: unknown}) | {ok: true, question: QuestionRead}} */
export function standingQuestionRead(self, { id = null, viewer = null } = {}) {
  const r = own(self, id, viewer);
  if (!r) return noSuch(id);
  passEnd(self, r, self.now());
  const again = own(self, id, viewer);
  if (!again) throw new TypeError("a standing question read a moment ago is not held");
  return { ok: true, question: questionAnswer(again) };
}

/** R16: the viewer's own questions. */
/** @param {Answers} self @param {{viewer?: unknown}} [asked] @returns {{ok: true, questions: QuestionRead[]}} */
export function standingQuestionsOf(self, { viewer = null } = {}) {
  const m = memberOf(viewer);
  if (!m) return { ok: true, questions: [] };
  const rows = questionRows(self, `SELECT * FROM standing_questions WHERE author=? ORDER BY stq_id`, stampOf(m));
  return { ok: true, questions: rows.map(questionAnswer) };
}

/** R16: the author ends their own question, at any time. */
/** @param {Answers} self @param {{id?: unknown, author?: unknown}} [act]
 *  @returns {(AnswersRefusal & {id: unknown}) | {ok: true, id: string, already?: true, ended: {at: string | null, by: string | null}}} */
export function standingQuestionEnd(self, { id = null, author = null } = {}) {
  const r = own(self, id, author);
  if (!r) return noSuch(id);
  const qid = r.stq_id;
  if (r.ended_at) return { ok: true, id: qid, already: true, ended: { at: r.ended_at, by: r.ended_by } };
  const at = self.now();
  self.record.transact(() => {
    self.sql.exec(`UPDATE standing_questions SET ended_at=?, ended_by=? WHERE stq_id=?`, at, r.author, qid);
    return { ok: true };
  });
  self.tellStanding(qid, null);   /* R27 */
  return { ok: true, id: qid, ended: { at, by: r.author } };
}

/** R34 (T45; N855; Actions D6d; v0.2 rule 17): the author changes their own question's end date, by their own act or
 *  inside it by `following` (its R25's `keep`). Refusals in order, each writing nothing: a machine or empty author; a
 *  question not the author's, answered as for none (R16); an ended one, by its author or by its date, never revived
 *  (`STANDING_ENDED`); an end not a calendar day after today's local day (R15's rule). The same end answers
 *  `unchanged` and writes nothing. Otherwise the new end is recorded, each earlier one kept on the question with who
 *  changed it and when (seen by its author alone, R16), and R27's listeners are told once after the act commits. No
 *  model, no account (R26). */
/** @param {Answers} self @param {{id?: unknown, ends?: unknown, author?: unknown}} [act]
 *  @returns {AnswersRefusal | {ok: true, id: string, ends: string, unchanged: true} | {ok: true, id: string, ends: string, was: string}} */
export function standingQuestionEndSet(self, { id = null, ends = null, author = null } = {}) {
  if (!memberOf(author) || isMachineIdentity(author))
    return refusal("MACHINE_CANNOT_AUTHOR", "a standing question's end date is changed only by its author's own act");
  const r = own(self, id, author);
  if (!r) return noSuch(id);
  const now = self.now();
  const day = today(self, now);
  /* R16: ended by its author, or past its end date (it ends itself; that write is the tick's or a read's, not this
     refusal's) */
  const qid = r.stq_id;
  if (r.ended_at || day > r.ends)
    return refusal("STANDING_ENDED", "this standing question has ended and is never revived; set a new one", { id: qid });
  if (!isDay(ends) || ends <= day) return refusal("STANDING_NEEDS_END", "the end date is a date after today");
  if (ends === r.ends) return { ok: true, id: qid, ends, unchanged: true };
  const changes = [...(parseList(r.ends_changes_json) || []), { ends, was: r.ends, at: now, by: r.author }];
  const done = self.record.transact(() => {
    self.sql.exec(`UPDATE standing_questions SET ends=?, ends_changes_json=? WHERE stq_id=? AND ended_at IS NULL`,
                  ends, json(changes), qid);
    return { ok: true };
  });
  /* R27: the next due day the scheduler re-arms on: the one held, or today for a question not yet run; none when it
     falls after the new end */
  const due = r.next_due ?? day;
  self.tellStanding(qid, due <= ends ? due : null);
  return { ok: true, id: qid, ends, was: r.ends };
}

/* R16: a question past its end date ends itself. */
/** @param {Answers} self @param {StandingRow} r @param {string} now @returns {boolean} */
function passEnd(self, r, now) {
  if (r.ended_at) return true;
  if (today(self, now) > r.ends) {
    self.sql.exec(`UPDATE standing_questions SET ended_at=?, ended_by='ends' WHERE stq_id=? AND ended_at IS NULL`, now, r.stq_id);
    return true;
  }
  return false;
}

/** @param {Answers} self @param {string} now @returns {StandingRow[]} */
function dueRows(self, now) {
  const d = today(self, now);
  return questionRows(self, `SELECT * FROM standing_questions WHERE ended_at IS NULL AND (next_due IS NULL OR next_due <= ?)
                    ORDER BY COALESCE(next_due, substr(created_at, 1, 10)), created_at, stq_id`, d)
    .filter((r) => d <= r.ends);
}

/** R17: how many questions are due at `now`. */
/** @param {Answers} self @param {string} now @returns {number} */
export function standingDue(self, now) { return dueRows(self, now).length; }

/** R17: when the next question falls due: `now` when one is due, else the first instant of the earliest next due day,
 *  or null when no question will run again. */
/** @param {Answers} self @param {string} now @returns {string | null} */
export function standingWake(self, now) {
  if (standingDue(self, now) > 0) return now;
  const d = today(self, now);
  const r = /** @type {{d: string | null}[]} its own table */ (rowsOf({ standing_questions: true }, self.sql,
    `SELECT MIN(next_due) AS d FROM standing_questions WHERE ended_at IS NULL AND next_due > ? AND next_due <= ends`, d))[0] ?? null;
  if (!r || !r.d) return null;
  const z = self.zone() || "UTC";
  const range = self.dayStart(r.d, z);
  return range || `${r.d}T00:00:00Z`;
}

/* R18: the occurrences a run reads: those of each duty its result names. */
/** @param {Answers} self @param {readonly unknown[]} ids @param {string} author @param {string} now
 *  @returns {Promise<{[occurrence: string]: unknown}>} */
async function occurrenceStates(self, ids, author, now) {
  const duties = self.depOf("duties");
  /** @type {{[occurrence: string]: unknown}} */
  const out = {};
  if (!duties || typeof duties.occurrencesOf !== "function") return out;
  for (const id of ids) {
    if (typeof id !== "string" || !/^DUT-\d{4}-/.test(id)) continue;
    /** @type {import("./rules.mjs").OccurrencesRead | null} */
    let r;
    try { r = await duties.occurrencesOf({ dutyId: id, asOf: now.replace(/\.\d+Z$/, "Z"), viewer: author }); } catch { r = null; }
    for (const o of (r && r.occurrences) || []) if (o && o.key) out[`${id}/${o.key}`] = o.state ?? null;
  }
  return out;
}

/* R19 (T37; N765, K231, K2200): keep-away as ai-accounts' one site answers it (its R7, `aiKeptAway`, asked for the
 * `standing` use, its R22): null while the group does not keep its material away from standing questions; otherwise
 * its `AI_KEPT_AWAY` refusal, which is also its answer when the setting cannot be read (fail closed, K2093). Only the
 * refusal's code and translation are carried. An ai-accounts that cannot be reached, whose read throws, or that
 * answers neither null nor a refusal, is not a reading of null: kept away, fail closed, carrying
 * `KEPT_AWAY_UNREADABLE`'s row as given (ai-accounts R34), never a code minted here (K231). */
/** @param {AccountsPort | null} accounts @returns {HeldBack | null} */
function keptAway(accounts) {
  /** @type {OwnerAnswer | null | undefined} */
  let away;
  try { away = accounts && typeof accounts.aiKeptAway === "function" ? accounts.aiKeptAway({ use: STANDING_USE }) : undefined; }
  catch { away = undefined; }
  if (away === null) return null;
  const r = away && typeof away === "object" && away.ok === false && (away.code || away.reason) ? away : KEPT_AWAY_UNREADABLE;
  return { condition: "kept_away", code: r.code || r.reason, translation: r.translation ?? null };
}

/* R19, R30: an account's refusal read as the condition that held the AI half back. Keep-away is never reported as
 * `no_account`, nor an account's refusal as `kept_away`; an account whose `standing` use is off (ai-accounts R11's
 * `AI_USE_SWITCHED_OFF`, naming whose, or R32's `STANDING_SWITCH_OFF`) is `switch_off` naming that account. */
/** @type {{readonly [whose: string]: string | undefined}} */
const SWITCH_OF = { own: "member", group: "group", project: "project" };
/** @param {OwnerAnswer | null} r @param {string | null} level @returns {HeldBack} */
function accountHeld(r, level) {
  const code = r ? r.code || r.reason || null : null;
  const translation = r ? r.translation ?? null : null;
  if (code === "AI_KEPT_AWAY" || code === "PROJECT_AI_KEPT_AWAY") return { condition: "kept_away", code, translation };
  if (code === "AI_USE_SWITCHED_OFF") return { condition: "switch_off", switch: (r && SWITCH_OF[String(r.whose)]) || level || "member" };
  if (code === "STANDING_SWITCH_OFF") return { condition: "switch_off", switch: level || "member" };
  if (code === "NO_ACCOUNT" || code === null) return { condition: "no_account" };
  return { condition: "no_account", code, translation };
}

/** R19, R30: the paying owner of an account `ai-accounts.accountFor` answered, spelled as `ai-use` R1's. */
/** @param {OwnerAnswer | null | undefined} account @param {unknown} member @returns {string} */
export function ownerOf(account, member) {
  if (account && account.level === "project" && account.project) return `project:${account.project}`;
  if (account && account.level === "group") return "group";
  return `member:${memberOf(member) ?? member}`;
}

/* R19, R26, R30: what holds the AI half back, or null with the grant it reads under when every condition holds. In
 * order: the copy's switch (K1481; Rule 7), the answerer's deployment, keep-away (ai-accounts R7's `aiKeptAway`, read
 * before any account: while it holds no account is read and no grant minted, DEC-172), the account serving the
 * author's act of kind `standing` (ai-accounts R7, R11, no `project`, K2348: their own reference, else their own Claude
 * sign-in, else the group's key while held and on; none is R26's `no_account`; the one chosen with its `standing` use
 * off is `switch_off` naming it, never the next account), the paying account's limits (`ai-use.useCheck`, its R3, in
 * place of the ceiling: `AI_LIMIT_REACHED` is `limit`), and last the grant credentials mints for the author (its R32).
 * A sign-in is the author's own act, level `member`: with its `standing` use on it is granted and runs as the author's
 * reference does (N796, Bob K2425); off, it is `{switch_off, member}`. The grant is minted only when it would be used. */
/** @param {Answers} self @param {StandingRow} r @param {string} at
 *  @returns {Promise<{held: HeldBack} | {held: null, grant: string, owner: string}>} */
async function heldBack(self, r, at) {
  const author = r.author;
  if (self.record.getSetting(STANDING_AI_SETTING) !== true) return { held: { condition: "switch_off", switch: "copy" } };
  if (!self.answerer) return { held: { condition: "not_deployed" } };
  const accounts = self.depOf("accounts");
  const away = keptAway(accounts);
  if (away) return { held: away };
  const act = { kind: STANDING_USE, member: author };
  /** @type {OwnerAnswer | null} */
  let acct = null;
  try { acct = accounts && typeof accounts.accountFor === "function" ? await accounts.accountFor({ member: author, act }) : null; }
  catch { acct = null; }
  if (!acct || acct.ok !== true) return { held: accountHeld(acct, null) };
  const level = acct.level === "group" ? "group" : acct.level === "project" ? "project" : "member";
  const owner = ownerOf(acct, author);
  acct = null;   /* the account's key is used by no caller here (ai-accounts R3, R7; agent-model R8) */
  const check = self.depOf("useCheck");
  /** @type {OwnerAnswer | null | undefined} */
  let limit;
  try { limit = typeof check === "function" ? await check({ owner, member: memberOf(author), use: STANDING_USE, at }) : undefined; }
  catch { limit = undefined; }
  /* a limit that cannot be judged holds it back, fail closed (ai-use R3) */
  if (limit === undefined) return { held: { condition: "limit", code: null, translation: null } };
  if (limit && limit.ok === false)
    return { held: { condition: "limit", code: limit.code || limit.reason, translation: limit.translation ?? null } };
  /* the grant stays credentials' (its R32), the only read of credentials here */
  const creds = self.depOf("credentials");
  /** @type {OwnerAnswer | null} */
  let g = null;
  try { g = await /** @type {CredentialsPort} reached; a missing one throws and holds the AI half back */ (creds).aiGrantMintStanding({ member: author, question: r.question }); } catch { g = null; }
  if (!g || g.ok !== true || typeof g.token !== "string") {
    const code = g ? g.code || g.reason || null : null;
    if (code === "NO_QUESTION" || (code && !among(["AI_KEPT_AWAY", "PROJECT_AI_KEPT_AWAY", "AI_USE_SWITCHED_OFF",
        "STANDING_SWITCH_OFF", "NO_ACCOUNT", "ACCOUNT_MEMBER_NOT_ACTIVE"], code)))
      return { held: { condition: "grant_refused", code, translation: g ? g.translation ?? null : null } };
    return { held: accountHeld(g, level) };
  }
  return { held: null, grant: g.token, owner };
}

/* R28: a match's key: its kind, capture and extent, and the words as read (two amounts in one paragraph share an
   extent), with the entity a name corresponds to and a table's column; the words stand in where no extent is read. */
/** @param {unknown} found @returns {string} */
function matchKey(found) {
  /* a match as findIn answers it, each member read loosely */
  const m = /** @type {{readonly [member: string]: unknown}} */ (found);
  const t = /** @type {{readonly [member: string]: unknown} | null} */ (m && m.table ? m.table : null);
  return sha256HexSync(canonicalJson({
    kind: m.kind ?? null, capture: m.capture_sha ?? (t && t.capture_sha) ?? null, extent: m.extent ?? (t && t.extent) ?? null,
    as_read: m.as_read ?? null, entity: plain(m.entity) && m.entity.entity_id ? m.entity.entity_id : null,
    column: t ? t.column ?? null : null, words: (m.extent ?? (t && t.extent)) == null ? m.words ?? null : null,
  })).slice(0, 32);
}

/* R28: one run of a standing find: `findIn` over the whole scope, page by page, under the author's sight now. */
/** @param {Answers} self @param {StandingRow} r @param {string} now @returns {Promise<RunDone>} */
async function runFind(self, r, now) {
  const retrieval = self.depOf("retrieval");
  const want = parseRecord(r.find_json) || {};
  const day = today(self, now);
  const next = nextDueDay(day, r.cadence);
  /** @type {unknown[]} */
  const matches = [];
  /** @type {unknown} */
  let cursor = null;
  let read = 0, partial = false;
  /** @type {unknown} */
  let refused = null;
  do {
    /** @type {FindPage | null} */
    let res = null;
    try {
      res = retrieval && typeof retrieval.findIn === "function"
        ? retrieval.findIn({ scope: want.scope, kinds: want.kinds, term: want.term, limit: FIND_ITEMS, cursor,
                             viewer: r.author, owner: r.author })
        : null;
    } catch { res = null; }
    if (!res || res.ok !== true) { refused = res ? res.reason ?? res.code ?? null : "no retrieval"; break; }
    for (const k of res.kinds || []) {
      for (const m of k.items || []) matches.push(m);
      if (k.truncated) partial = true;
    }
    read += res.captures_read || 0;
    cursor = res.next ?? null;
    if (cursor !== null && read >= STANDING_FIND_CAPTURES_MAX) { partial = true; break; }
  } while (cursor !== null);
  if (refused !== null) {
    /* the run could not read its scope: it ran, found nothing, and says why */
    self.record.transact(() => {
      self.sql.exec(`UPDATE standing_questions SET last_run_at=?, next_due=? WHERE stq_id=?`, now, next, r.stq_id);
      self.sql.exec(`INSERT INTO standing_runs (stq_id, author, at, new_found, held_back_json) VALUES (?,?,?,0,?)`,
                    r.stq_id, r.author, now, json({ condition: "query_refused", reason: refused }));
      return { ok: true };
    });
    return { id: r.stq_id, ran: true, new_found: false };
  }
  /** @type {[string, unknown][]} */
  const keyed = [];
  /** @type {Set<string>} */
  const keys = new Set();
  for (const m of matches) {
    const k = matchKey(m);
    if (keys.has(k)) continue;
    if (keys.size >= STANDING_FIND_KEYS_MAX) { partial = true; break; }
    keys.add(k);
    keyed.push([k, m]);
  }
  const first = r.last_run_at === null;
  const prev = new Set(parseList(r.last_ids_json) || []);
  const fresh = first ? [] : keyed.filter(([k]) => !prev.has(k)).map(([, m]) => m);
  const found = fresh.length > 0;
  const finds = found ? { matches: fresh.slice(0, STANDING_FIND_MAX), truncated: fresh.length > STANDING_FIND_MAX,
                          more: Math.max(0, fresh.length - STANDING_FIND_MAX), origin: FIND_ORIGIN,
                          ...(partial ? { partial: true } : {}) } : null;
  self.record.transact(() => {
    self.sql.exec(`UPDATE standing_questions SET last_run_at=?, next_due=?, last_ids_json=?, last_occ_json=NULL, last_digest=NULL
                   WHERE stq_id=?`, now, next, json([...keys]), r.stq_id);
    if (found) self.sql.exec(`INSERT INTO standing_runs (stq_id, author, at, new_found, finds_json) VALUES (?,?,?,1,?)`,
                             r.stq_id, r.author, now, json(finds));
    else self.sql.exec(`INSERT INTO standing_runs (stq_id, author, at, new_found) VALUES (?,?,?,0)`, r.stq_id, r.author, now);
    return { ok: true };
  });
  return { id: r.stq_id, ran: true, new_found: found, ...(found ? { held_back: null } : {}) };
}

/* One run of one question (R17–R19; a standing find's, R28). */
/** @param {Answers} self @param {StandingRow} r @param {string} now @returns {Promise<RunDone>} */
async function runOne(self, r, now) {
  if (r.find_json) return runFind(self, r, now);
  const retrieval = self.depOf("retrieval");
  const form = /** @type {SavedQueryForm | null} its own column, as the saved-query form wrote it */ (parse(r.form_json));
  /** @type {SavedRun | null} */
  let res = null;
  try { res = retrieval ? retrieval.runSaved({ form, owner: r.author, viewer: r.author, limit: STANDING_IDS_MAX }) : null; }
  catch { res = null; }
  const day = today(self, now);
  const next = nextDueDay(day, r.cadence);
  if (!res || res.ok !== true) {
    /* the run could not read its query: it ran, found nothing, and says why */
    self.record.transact(() => {
      self.sql.exec(`UPDATE standing_questions SET last_run_at=?, next_due=? WHERE stq_id=?`, now, next, r.stq_id);
      self.sql.exec(`INSERT INTO standing_runs (stq_id, author, at, new_found, held_back_json) VALUES (?,?,?,0,?)`,
                    r.stq_id, r.author, now, json({ condition: "query_refused", reason: res ? res.reason ?? null : "no retrieval" }));
      return { ok: true };
    });
    return { id: r.stq_id, ran: true, new_found: false };
  }
  const ids = res.ids || [];
  const occ = await occurrenceStates(self, ids, r.author, now);
  const first = r.last_run_at === null;
  const prevIds = new Set(parseList(r.last_ids_json) || []);
  const prevOcc = parseRecord(r.last_occ_json) || {};
  const newIds = first ? [] : ids.filter((x) => !prevIds.has(x));
  const changed = first ? [] : Object.entries(occ).filter(([k, s]) => k in prevOcc && prevOcc[k] !== s)
    .map(([k, s]) => ({ occurrence: k, from: prevOcc[k], to: s }));
  const found = newIds.length > 0 || changed.length > 0;
  const finds = found ? { ids: newIds, occurrences: changed } : null;
  /** @type {ShownAnswer | null} */
  let answer = null;
  /** @type {Withheld[] | null} */
  let withheld = null;
  /** @type {HeldBack | null} */
  let held = null;
  if (found) {
    const hb = await heldBack(self, r, now);
    held = hb.held;
    if (!hb.held) {
      /* R19: the answerer reads under the grant credentials minted (its R32), each read logged here (R1, R2) */
      const log = new ReadLog({ grant: hb.grant, viewer: r.author, at: now, use: STANDING_USE });
      self.holdLog(log);
      try {
        const answerer = /** @type {{fn: Answerer}} held: heldBack found it deployed */ (self.answerer);
        const given = await answerer.fn({ id: r.stq_id, question: r.question, query: form, finds, author: r.author,
                                               grant: log.grant, mode: "ask" });
        const checked = checkAnswer(given, { readLog: log, viewer: r.author });
        if (checked.ok) { answer = checked.answer; withheld = checked.withheld; }
        else { held = { condition: "answer_refused", code: checked.code }; }
        self.countAsk({ outcome: checked.ok ? "answered" : "refused",
                        codes: checked.ok ? checked.withheld.map((w) => w.code) : [checked.code], mode: "standing", at: now });
      } catch (e) {
        held = { condition: "answerer_failed", reason: thrownText(e).slice(0, 200) };
      } finally { self.dropLog(log.grant); }
    }
  }
  self.record.transact(() => {
    self.sql.exec(`UPDATE standing_questions SET last_run_at=?, next_due=?, last_ids_json=?, last_occ_json=?, last_digest=?
                   WHERE stq_id=?`, now, next, json(ids), json(occ), res.digest ?? null, r.stq_id);
    if (found) self.sql.exec(`INSERT INTO standing_runs (stq_id, author, at, new_found, finds_json, answer_json, withheld_json, held_back_json)
                              VALUES (?,?,?,1,?,?,?,?)`, r.stq_id, r.author, now, json(finds), json(answer), json(withheld), json(held));
    else self.sql.exec(`INSERT INTO standing_runs (stq_id, author, at, new_found) VALUES (?,?,?,0)`, r.stq_id, r.author, now);
    return { ok: true };
  });
  return { id: r.stq_id, ran: true, new_found: found, ...(found ? { held_back: held } : {}) };
}

/** R17: runs each due question's saved query, at most 50, oldest due first. */
/** @param {Answers} self @param {unknown} now @returns {Promise<{at: string, ran: RunDone[], remaining: number}>} */
export async function standingTick(self, now) {
  const at = typeof now === "string" ? now : self.now();
  const all = questionRows(self, `SELECT * FROM standing_questions WHERE ended_at IS NULL`);
  for (const r of all) passEnd(self, r, at);
  const due = dueRows(self, at);
  /** @type {RunDone[]} */
  const ran = [];
  for (const r of due.slice(0, STANDING_TICK_MAX)) ran.push(await runOne(self, r, at));
  return { at, ran, remaining: Math.max(0, due.length - STANDING_TICK_MAX) };
}

/** R20: the runs of a member's own questions that found something new, each told once, in run order after `after`. */
/** @param {Answers} self @param {{member?: unknown, after?: unknown, limit?: unknown}} [asked]
 *  @returns {{ok: true, entries: StandingEntry[], cursor: number | null}} */
export function standingAnswersFor(self, { member = null, after = null, limit = null } = {}) {
  const m = memberOf(member) ?? (typeof member === "string" && /^[A-Za-z0-9._:-]{1,128}$/.test(member) ? member : null);
  if (!m) return { ok: true, entries: [], cursor: null };
  const n = Number(limit);
  const cap = Number.isInteger(n) && n > 0 ? Math.min(n, STANDING_ANSWERS_MAX) : STANDING_ANSWERS_MAX;
  const from = Number.isInteger(Number(after)) ? Number(after) : 0;
  const rows = /** @type {RunRow[]} its own tables */ (rowsOf({ standing_runs: true, standing_questions: true }, self.sql,
    `SELECT r.*, q.question, q.find_json FROM standing_runs r JOIN standing_questions q ON q.stq_id = r.stq_id
                          WHERE r.author=? AND r.new_found=1 AND r.seq > ? ORDER BY r.seq LIMIT ?`, stampOf(m), from, cap + 1));
  const page = rows.slice(0, cap);
  return { ok: true,
           entries: page.map((x) => ({ question: { id: x.stq_id, question: x.find_json && x.question === "" ? null : x.question },
                                       run: x.seq, at: x.at, finds: parse(x.finds_json), answer: parse(x.answer_json),
                                       withheld: parse(x.withheld_json) || [], held_back: parse(x.held_back_json),
                                       label: x.find_json ? STANDING_FIND_LABEL : STANDING_LABEL,
                                       ...(x.find_json ? { origin: FIND_ORIGIN } : {}) })),
           cursor: rows.length > cap ? page[page.length - 1]?.seq ?? null : null };
}
