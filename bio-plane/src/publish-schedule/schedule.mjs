/* publish-schedule — publishing a signed case edition at a set time (requirements:
 * `build/requirements/publish-schedule.md` R1–R11; DEC-147, Bob's "S1: B"; K1784, K1785, K1790, K1811, K1816). Copied
 * whole from `publication/schedule.mjs` at publication's third split (K617, K624, K2418, K2438; N823; T41-37), its SQL
 * unchanged; its ids re-labelled (publication R66–R69 → R1–R4, R70's set-time share → R5, R71 → R6, R74 → R7, R33's
 * C-122.5 → R9). The case ceremony (`ratification`, `op=publishat`) signs and, in place of `publication` R22's commit,
 * sets the edition to wait (R1): its signature is held here beside the document, never on it, so until it is published
 * the document answers as an unsigned preparation and nothing of the edition is public (`publication` R29). At its time
 * the one publisher `ratification` registers (R2) runs every signing check again and commits through `publication` R22
 * only when nothing has changed; otherwise the edition stops, once, and publishing it needs a new signing. An owner of
 * the case's project may move or cancel the time until it comes (R3). R4 lists them; R6 tells `scheduler` the next wake
 * after each act, so a waiting edition is taken on an idle instance. R7 answers a case's waiting edition to
 * `case-authoring`, which refuses its acts while one waits (its R58; N681). A stop with no publisher able to check
 * carries its row, C-122.5 (R9; N687). `publication` reads whether a document waits, and when a waiting edition was
 * signed, through `isWaiting` and `signedAtOf` (R5, R8), which this module registers with it.
 *
 * The table is `scheduled_editions` (`./schema.mjs`): one row per setting, its `seq` the order made; at most one row of a
 * case edition is `waiting` at a time (R1's PUBLISH_AT_ALREADY_SET). This module never writes `publication`'s tables: it
 * reads `cases` and `case_documents` under `publication` R40, and `publication.hasCaseStanding` (its R1) for standing.
 * Each function takes the module's instance `p` (its `sql`, `record`, `membership`, `publication` and clock) and is
 * called through its method of the same name. */

import { bounds, isCalendarDate } from "../civil-time/index.mjs";
import { combine as combineProfiles } from "../../../jurisdictions/index.mjs";
import { viewerPredicate } from "../membership/index.mjs";
import { factPath, TEAM_ZONE_PATH } from "../local-facts/paths.mjs";
import { rowOf } from "./checks.mjs";
import { localize } from "../setup-words/index.mjs";

/** @import { PublishSchedule } from "./index.mjs" */
/** @import { JsonValue, Row, SqlValue } from "../record-core/index.mjs" */

/** R1, R4: the date and time as set, with the zone they were read in. @typedef {{date: string, time: string, zone: string}} AtSet */
/** R1: what the caller hands as `at`: `{date, time}`, checked here. @typedef {{date?: unknown, time?: unknown} | null | undefined} AtArg */
/**
 * A refusal this module answers; it writes nothing.
 * @typedef {Object} ScheduleRefusal
 * @property {false} ok
 * @property {string} reason
 * @property {string} detail
 * @property {string} [caseId]
 * @property {number} [edition]
 * @property {ScheduleEntry} [waiting] R1's PUBLISH_AT_ALREADY_SET: the edition that waits
 * @property {string | null} [state] R3's NOT_WAITING: the edition's state
 * @property {AtSet} [at] R1's PUBLISH_AT_PAST
 * @property {string} [publish_at] R1's PUBLISH_AT_PAST
 */
/**
 * R4: one scheduled edition as answered.
 * @typedef {Object} ScheduleEntry
 * @property {string} case
 * @property {number} edition
 * @property {string | null} project
 * @property {string} state one of SCHEDULE_STATES
 * @property {string | null} signer
 * @property {string | null} set_by
 * @property {string} signed_at
 * @property {AtSet} at
 * @property {string} publish_at
 * @property {Move[]} moves each earlier time, with who moved it and when
 * @property {string | null} outcome_at
 * @property {JsonValue | null} reasons R2's stop entries, for a stopped edition
 * @property {JsonValue} [case_file_at_settle] R2 (G54), for a published edition
 */
/** R3: an earlier time, kept when it was moved. @typedef {{at: AtSet, publish_at: string, moved_by: string | null, moved_at: string}} Move */
/** R2: the entry handed to the publisher: R4's, with what R1 recorded. @typedef {ScheduleEntry & {doc_sha: string, signature: string, delivered_by: string | null, checked: JsonValue}} PublishEntry */
/** R2: what a publisher answers, read here with care: `{published: true, published_at, after?: {containers}}` or `{stopped: [{code, translation}]}`. @typedef {unknown} PublisherAnswer */
/** R2: one stop entry as recorded. @typedef {{code: string, translation: string, check?: string, cause?: unknown}} StopEntry */
/** R2 (G54): one case file the publisher assembled, as stored. @typedef {{case: string, edition: number, built: boolean, code?: string}} CaseFileEntry */
/** R2: what one taken edition settled to. @typedef {{case: string, edition: number, state: string | null, published_at?: string | null, case_file_at_settle?: CaseFileEntry[] | "unknown" | null, reasons?: StopEntry[]}} Taken */
/** R2: `publishDue`'s answer. @typedef {{ok: true, taken: Taken[]}} DueAnswer */
/** R1: the answer to `scheduleEdition`. @typedef {{ok: true, existed?: true, case: string, edition: number, state: "waiting", at: AtSet, publish_at: string} | ScheduleRefusal} ScheduleAnswer */
/** R3: the answer to a move or a cancel: R4's entry. @typedef {({ok: true} & ScheduleEntry) | ScheduleRefusal} MoveAnswer */
/** R4: the answer to `scheduledEditions`. @typedef {{ok: true, editions: ScheduleEntry[], limit: number, cursor: string | null} | ScheduleRefusal} EditionsAnswer */
/** R7: a case's waiting edition. @typedef {{case: string, edition: number, doc_sha: string, at: AtSet, publish_at: string}} WaitingEdition */
/** R8 (K2529): a waiting edition's signer and deliverer. @typedef {{signer: string | null, delivered_by: string | null}} SignerOf */
/**
 * R1: what the case ceremony hands `scheduleEdition`; each part is checked here.
 * @typedef {Object} ScheduleArgs
 * @property {unknown} [case]
 * @property {unknown} [caseId]
 * @property {unknown} [edition]
 * @property {unknown} [docSha]
 * @property {unknown} [signature]
 * @property {string | null} [signer]
 * @property {string | null} [deliveredBy]
 * @property {AtArg} [at]
 * @property {unknown} [checked] what the ceremony checked at signing, held as JSON
 * @property {string | null} [by]
 */
/** R3: a move. @typedef {{case?: unknown, caseId?: unknown, edition?: unknown, at?: AtArg | unknown, by?: string | null}} MoveArgs */
/** R3: a cancel. @typedef {{case?: unknown, caseId?: unknown, edition?: unknown, by?: string | null}} CancelArgs */
/** R4: the read. @typedef {{case?: unknown, caseId?: unknown, state?: unknown, after?: unknown, limit?: unknown, viewer?: string | null}} ScheduledEditionsArgs */
/**
 * A row of `scheduled_editions`, decoded from this module's own table (R2).
 * @typedef {Object} ScheduledRow
 * @property {number} seq
 * @property {string} case_id
 * @property {number} edition
 * @property {string} doc_sha
 * @property {string} sig_armored
 * @property {string | null} signer
 * @property {string | null} delivered_by
 * @property {string} signed_at
 * @property {string} at_date
 * @property {string} at_time
 * @property {string} zone
 * @property {string} publish_at
 * @property {string | null} set_by
 * @property {string} state
 * @property {string | null} checked
 * @property {string} moves
 * @property {string | null} outcome_at
 * @property {string | null} reasons
 * @property {string | null} case_file
 */

/** R4: the page of `scheduledEditions`, its default and its ceiling. */
export const SCHEDULED_EDITIONS_MAX = 500;
/** R2, R4: the states a scheduled edition passes through; only `waiting` changes, and only once. */
export const SCHEDULE_STATES = Object.freeze(["waiting", "published", "stopped", "cancelled"]);
/** R2, R9: the reason a waiting edition is stopped when no publisher could check it, never published unchecked: its
 *  code, its row (C-122.5; N687) and the row's translation. */
export const SCHEDULED_CHECK_UNAVAILABLE = Object.freeze(rowOf("SCHEDULED_CHECK_UNAVAILABLE"));

/** R2 (G54): the most entries of a settled row's case file, and the longest code. */
export const CASE_FILE_MAX = 50, CASE_FILE_CODE_MAX = 64;

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
/** @param {unknown} v @returns {string} */
const str = (v) => (typeof v === "string" && v.trim() ? v.trim() : "");
/** A JSON column of this module's own table, read back and decoded (R2); `d` when absent or unreadable.
 *  @template {JsonValue} D @param {SqlValue | undefined} s @param {D} d @returns {JsonValue} */
const safeJson = (s, d) => { try { return s == null ? d : /** @type {JsonValue} */ (JSON.parse(String(s))); } catch { return d; } };
/** @param {PublishSchedule} p @param {string} q @param {...SqlValue} a @returns {Row[]} */
const rows = (p, q, ...a) => [...p.sql.exec(q, ...a)];
/** @param {PublishSchedule} p @param {string} q @param {...SqlValue} a @returns {Row | null} */
const one = (p, q, ...a) => { for (const r of p.sql.exec(q, ...a)) return r; return null; };
/** @param {unknown} t @returns {number} */
const ms = (t) => { const n = Date.parse(String(t ?? "")); return Number.isFinite(n) ? n : NaN; };
/** @param {PublishSchedule} p @returns {string} */
const clock = (p) => { const w = p.now(); return typeof w === "string" && w ? w : new Date().toISOString(); };
/** A text column as SQLite hands it over, or null. @param {SqlValue | undefined} v @returns {string | null} */
const textOrNull = (v) => (v == null ? null : typeof v === "string" ? v : String(v));
/** A NOT NULL text column. @param {SqlValue | undefined} v @returns {string} */
const text = (v) => (typeof v === "string" ? v : String(v));
/** A `case_documents` row as `publication.hasCaseStanding` (its R1) reads it. @param {Row} r @returns {{readonly text: string, readonly case_id: string}} */
const standingDoc = (r) => ({ text: text(r.text), case_id: text(r.case_id) });
/** A row of `scheduled_editions`, decoded from this module's own table (R2). @param {Row} r @returns {ScheduledRow} */
const scheduledRow = (r) => ({
  seq: Number(r.seq), case_id: text(r.case_id), edition: Number(r.edition), doc_sha: text(r.doc_sha),
  sig_armored: text(r.sig_armored), signer: textOrNull(r.signer), delivered_by: textOrNull(r.delivered_by),
  signed_at: text(r.signed_at), at_date: text(r.at_date), at_time: text(r.at_time), zone: text(r.zone),
  publish_at: text(r.publish_at), set_by: textOrNull(r.set_by), state: text(r.state), checked: textOrNull(r.checked),
  moves: text(r.moves), outcome_at: textOrNull(r.outcome_at), reasons: textOrNull(r.reasons),
  case_file: textOrNull(r.case_file),
});
/** @param {Row | null} r @returns {ScheduledRow | null} */
const scheduledOrNull = (r) => (r ? scheduledRow(r) : null);
/** @param {unknown} v @returns {v is unknown[]} */
const isList = (v) => Array.isArray(v);
/** @param {unknown} v @returns {v is {readonly [k: string]: unknown}} */
const isObj = (v) => !!v && (typeof v === "object" || typeof v === "function");

/** R1: the group's time zone, read as `retrieval` R69 reads it: the zone that governs here for each active profile's
 *  `time_zone` (`local-facts` R2, a member's correction first), when every profile that governs one agrees; else the
 *  active profiles' own `time_zone` (`jurisdictions` R41, through `jurisdictions.combine` over record-core's
 *  `jurisdiction_profiles` setting); else null, never UTC. Two profiles governing different zones govern none.
 *  @param {PublishSchedule} p @returns {string | null} */
export function groupZone(p) {
  /* local-facts R21 (D-B1; K5257, K5258): the team's own zone, stated with or without a place profile, governs; its
     governing value already folds in the profiles' agreed zone when nothing is stated. */
  try {
    const lf = p.localFacts();
    const r = lf && typeof lf.factStatus === "function" ? lf.factStatus({ path: TEAM_ZONE_PATH }) : null;
    const z = r && r.ok !== false && r.governs ? str(r.governs.value) : "";
    if (z) return z;
  } catch { /* the profiles answer */ }
  const list = profilesSetting(p);
  if (!Array.isArray(list) || !list.length) return null;
  try {
    const lf = p.localFacts();
    if (lf && typeof lf.factStatus === "function") {
      const zones = new Set(/** @type {string[]} */ ([]));
      for (const id of list) {
        const path = typeof id === "string" ? factPath({ profile: id, fact: "time_zone" }) : null;
        const r = path ? lf.factStatus({ path }) : null;
        const z = r && r.ok !== false && r.governs ? str(r.governs.value) : "";
        if (z) zones.add(z);
      }
      if (zones.size === 1) return [...zones][0] ?? null;
      if (zones.size > 1) return null;
    }
  } catch { /* the profiles answer */ }
  try {
    const r = combineProfiles(list);
    const z = r && r.ok && r.view && r.view.time_zone ? r.view.time_zone.value : null;
    return str(z) || null;
  } catch { return null; }
}

/* R1: record-core's `jurisdiction_profiles` setting, or null when it cannot be read. */
/** @param {PublishSchedule} p */
function profilesSetting(p) {
  try { return typeof p.record.getSetting === "function" ? p.record.getSetting("jurisdiction_profiles") : null; }
  catch { return null; }
}

/* R1's refusals of `at`, in order, each a refusal or `{at, publish_at}`: the date and time as set with the zone, and
   the instant the minute begins in it (`civil-time.bounds`, its `earliest`). */
/** @param {PublishSchedule} p @param {unknown} at @returns {{ok: true, at: AtSet, publish_at: string} | ScheduleRefusal} */
function resolveAt(p, at) {
  const date = isObj(at) && typeof at === "object" ? at.date : null, time = isObj(at) && typeof at === "object" ? at.time : null;
  if (typeof date !== "string" || !isCalendarDate(date) || typeof time !== "string" || !HHMM.test(time))
    return { ok: false, reason: "PUBLISH_AT_MALFORMED",
             detail: localize("publish-schedule.schedule.a_publishing_time_is_a", "a publishing time is a date (YYYY-MM-DD, a real day) and a 24-hour time (HH:MM, 00:00 to 23:59)") };
  const zone = groupZone(p);
  if (!zone)
    return { ok: false, reason: "PUBLISH_AT_NO_ZONE",
             detail: localize("publish-schedule.schedule.the_team_holds_no_time", "the team holds no time zone, so a local time cannot be read; it is never read as UTC") };
  /** @type {ReturnType<typeof bounds> | null} */
  let b = null;
  try { b = bounds({ value: `${date}T${time}`, precision: "minute", zone }); } catch { b = null; }
  if (!b || !("earliest" in b) || !b.earliest)
    return { ok: false, reason: "PUBLISH_AT_NO_ZONE", detail: localize("publish-schedule.schedule.the_teams_time_zone_zone", "the team's time zone ({zone}) cannot be read", { zone: String(zone) }) };
  if (!(ms(b.earliest) > ms(clock(p))))
    return { ok: false, reason: "PUBLISH_AT_PAST", at: { date, time, zone }, publish_at: b.earliest,
             detail: localize("publish-schedule.schedule.that_time_is_not_after", "that time is not after now; publishing now is the ceremony's own commit") };
  return { ok: true, at: { date, time, zone }, publish_at: b.earliest };
}

/* R2 (G54): what a publisher said of the case files it assembled, `answer.after.containers`, reduced to the list stored
   at settle: `[{case, edition, built, code?}]`, each failed one kept before any built one when the list is cut, or
   `"unknown"` when the publisher gave no list (it threw after its commit, or answered none, or none of it is valid), never
   null. A publisher's own detail, step or error text never reaches the row. */
/** @param {PublisherAnswer} answer @returns {CaseFileEntry[] | "unknown"} */
function caseFileOf(answer) {
  const after = isObj(answer) ? answer.after : null;
  /** @type {unknown[] | null} */
  const list = isObj(after) && isList(after.containers) ? after.containers : null;
  if (!list) return "unknown";
  /** @type {CaseFileEntry[]} */
  const valid = [];
  for (const c of list) {
    if (!isObj(c) || typeof c !== "object" || !str(c.case) || typeof c.edition !== "number" || !Number.isInteger(c.edition) || typeof c.built !== "boolean") continue;
    const code = str(c.code).slice(0, CASE_FILE_CODE_MAX);
    /** @type {CaseFileEntry} */
    const entry = { case: str(c.case), edition: c.edition, built: c.built };
    if (code) entry.code = code;
    valid.push(entry);
  }
  if (list.length && !valid.length) return "unknown";
  return [...valid.filter((c) => !c.built), ...valid.filter((c) => c.built)].slice(0, CASE_FILE_MAX);
}

/* R2 (G54): a published row's stored case file as the entries state it: the list or "unknown" as settled, or
   "not_recorded" on a row settled before the column held one. */
/** @param {ScheduledRow} r @returns {JsonValue} */
const caseFileAtSettle = (r) => (r.case_file == null ? "not_recorded" : safeJson(r.case_file, "unknown"));

/* R4's entry for one row. */
/** @param {PublishSchedule} p @param {ScheduledRow} r @returns {ScheduleEntry} */
function entryOf(p, r) {
  const project = projectOf(p, r.case_id, r.edition);
  /** @type {ScheduleEntry} */
  const entry = { case: r.case_id, edition: Number(r.edition), project, state: r.state, signer: r.signer ?? null,
           set_by: r.set_by ?? null, signed_at: r.signed_at, at: { date: r.at_date, time: r.at_time, zone: r.zone },
           publish_at: r.publish_at, moves: /** @type {Move[]} the list R3 writes in this module's own table */ (safeJson(r.moves, [])), outcome_at: r.outcome_at ?? null,
           reasons: r.state === "stopped" ? safeJson(r.reasons, []) : null };
  if (r.state === "published") entry.case_file_at_settle = caseFileAtSettle(r);
  return entry;
}

/* The case's owning project: the `cases` row, else the document's own `case_project`. */
/** @param {PublishSchedule} p @param {string} caseId @param {unknown} edition @returns {string | null} */
function projectOf(p, caseId, edition) {
  /* `cases` and `case_documents` are read under `publication` R40, their columns as that contract names them. */
  const k = one(p, `SELECT project_id FROM cases WHERE case_id=?`, caseId);
  if (k && k.project_id) return text(k.project_id);
  const d = one(p, `SELECT text FROM case_documents WHERE case_id=? AND edition=?`, caseId, Number(edition));
  const m = d ? /^case_project:\s*(.+)$/m.exec(text(d.text)) : null;
  const v = m && m[1] !== undefined ? m[1].trim().replace(/^"(.*)"$/, "$1") : "";
  return v && v !== "null" ? v : null;
}

/* The one row of a case edition that waits, or null. */
/** @param {PublishSchedule} p @param {string} caseId @param {unknown} edition @returns {ScheduledRow | null} */
const waitingRow = (p, caseId, edition) => scheduledOrNull(one(p,
  `SELECT * FROM scheduled_editions WHERE case_id=? AND edition=? AND state='waiting' ORDER BY seq DESC LIMIT 1`,
  caseId, Number(edition)));

/** R8 (`publication` R21's waiting clause): whether a case edition's document waits (R1), and so counts as signed for
 *  `publication` R21's writes. Synchronous; reads only this module's table; writes nothing and never throws.
 *  @param {PublishSchedule} p @param {unknown} caseId @param {unknown} edition @returns {boolean} */
export function isWaiting(p, caseId, edition) {
  try { return !!waitingRow(p, str(caseId), edition); } catch { return false; }
}

/** R7 (N681; K1833): the case's one edition R1 holds waiting, `{case, edition, doc_sha, at, publish_at}`, or null when
 *  none waits (none set, or each published, stopped or cancelled), for `case-authoring` before its acts (its R58).
 *  Viewer-free; writes nothing; never throws (a malformed `caseId` answers null).
 *  @param {PublishSchedule} p @param {unknown} caseId @returns {WaitingEdition | null} */
export function waitingEditionOf(p, caseId) {
  try {
    const id = str(caseId);
    if (!id) return null;
    const r = one(p, `SELECT case_id, edition, doc_sha, at_date, at_time, zone, publish_at FROM scheduled_editions
                       WHERE case_id=? AND state='waiting' ORDER BY edition, seq LIMIT 1`, id);
    return r ? { case: text(r.case_id), edition: Number(r.edition), doc_sha: text(r.doc_sha),
                 at: { date: text(r.at_date), time: text(r.at_time), zone: text(r.zone) }, publish_at: text(r.publish_at) } : null;
  } catch { return null; }
}

/** R1: set a signed case edition to wait for its time, inside the caller's transaction.
 *  @param {PublishSchedule} p @param {ScheduleArgs} [args] @returns {ScheduleAnswer} */
export function scheduleEdition(p, { case: caseArg = null, caseId = null, edition = null, docSha = null, signature = null,
                                     signer = null, deliveredBy = null, at = null, checked = null, by = null } = {}) {
  const id = str(caseArg ?? caseId), ed = Number(edition);
  if (!id || !Number.isInteger(ed) || ed < 1 || !str(docSha) || !str(signature))
    return { ok: false, reason: "MALFORMED",
             detail: localize("publish-schedule.schedule.a_waiting_edition_names_its", "a waiting edition names its case, a positive edition, the document's sha and the signature") };
  const when = resolveAt(p, at);
  if (!when.ok) return when;
  const doc = one(p, `SELECT doc_sha, sig_armored FROM case_documents WHERE case_id=? AND edition=?`, id, ed);
  if (!doc || (!doc.sig_armored && text(doc.doc_sha) !== str(docSha)))
    return { ok: false, reason: "NO_CASE_DOCUMENT", caseId: id, edition: ed,
             detail: localize("publish-schedule.schedule.no_unsigned_case_document_of", "no unsigned case document of {id} edition {ed} is held at that sha", { id: String(id), ed: String(ed) }) };
  if (doc.sig_armored)
    return { ok: false, reason: "CASE_EDITION_ALREADY_RATIFIED", caseId: id, edition: ed,
             detail: localize("publish-schedule.schedule.case_id_edition_ed_is", "case {id} edition {ed} is already signed and published, and a signed edition answers forever", { id: String(id), ed: String(ed) }) };
  const held = waitingRow(p, id, ed);
  if (held) {
    if (held.doc_sha === str(docSha) && held.sig_armored === str(signature) && held.at_date === when.at.date
        && held.at_time === when.at.time)
      return { ok: true, existed: true, case: id, edition: ed, state: "waiting", at: entryOf(p, held).at,
               publish_at: held.publish_at };
    return { ok: false, reason: "PUBLISH_AT_ALREADY_SET", caseId: id, edition: ed, waiting: entryOf(p, held),
             detail: localize("publish-schedule.schedule.case_id_edition_ed_already", "case {id} edition {ed} already waits to be published; move or cancel that time", { id: String(id), ed: String(ed) }) };
  }
  const now = clock(p);
  p.sql.exec(
    `INSERT INTO scheduled_editions (case_id,edition,doc_sha,sig_armored,signer,delivered_by,signed_at,at_date,at_time,
       zone,publish_at,set_by,state,checked,moves) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,'waiting',?,'[]')`,
    id, ed, str(docSha), str(signature), signer ?? null, deliveredBy ?? null, now, when.at.date, when.at.time,
    when.at.zone, when.publish_at, by ?? null, checked === undefined ? null : stringify(checked));
  /* R6: the caller's transaction is still open here, so the notice follows it, reading the wake as it then stands. */
  queueMicrotask(() => tell(p));
  return { ok: true, case: id, edition: ed, state: "waiting", at: when.at, publish_at: when.publish_at };
}

/** R2: the earliest `publish_at` of a waiting edition, or null. @param {PublishSchedule} p @returns {string | null} */
export function publishWake(p) {
  const r = one(p, `SELECT publish_at FROM scheduled_editions WHERE state='waiting' ORDER BY publish_at, seq LIMIT 1`);
  return r ? text(r.publish_at) : null;
}

/* R2: the editions a `publishDue` is taking now, per instance, so an alarm overlapping an earlier one awaiting its
   publisher never takes the same edition twice. */
/** @type {WeakMap<PublishSchedule, Set<number>>} */
const TAKING = new WeakMap();

/** R2 (K1832): take each waiting edition whose time has come, in `publish_at` order, and hand it to the registered
 *  publisher, awaiting each answer (it may be a Promise) before taking the next. Answers a Promise of `{ok, taken}`.
 *  @param {PublishSchedule} p @param {unknown} now @returns {Promise<DueAnswer>} */
export async function publishDue(p, now) {
  const at = str(now) || clock(p);
  const busy = TAKING.get(p) ?? new Set(/** @type {number[]} */ ([]));
  if (!TAKING.has(p)) TAKING.set(p, busy);
  const due = rows(p, `SELECT * FROM scheduled_editions WHERE state='waiting' ORDER BY publish_at, seq`).map(scheduledRow)
    .filter((r) => ms(r.publish_at) <= ms(at) && !busy.has(r.seq));
  /** @type {Taken[]} */
  const taken = [];
  for (const r of due) {
    /* settled by another take meanwhile, or being taken: never handed twice */
    if (busy.has(r.seq) || !one(p, `SELECT 1 AS w FROM scheduled_editions WHERE seq=? AND state='waiting'`, r.seq)) continue;
    busy.add(r.seq);
    try { taken.push(await takeOne(p, r, at)); } finally { busy.delete(r.seq); }
  }
  return { ok: true, taken };
}

/* R2: one due edition, handed with the entry R1 recorded (its held signature included) and settled once. */
/** @param {PublishSchedule} p @param {ScheduledRow} r @param {string} at @returns {Promise<Taken>} */
async function takeOne(p, r, at) {
  /** @type {PublishEntry} */
  const entry = { ...entryOf(p, r), doc_sha: r.doc_sha, signature: r.sig_armored, delivered_by: r.delivered_by ?? null,
                  checked: safeJson(r.checked, null) };
  /** @type {PublisherAnswer} */
  let answer = null;
  const pub = p.scheduledPublisher();
  if (pub) { try { answer = await pub.publishScheduled(entry, at); } catch { answer = null; } }
  /* Settled once: a row no longer waiting (a cancel cannot reach a due one; this is defence) is answered as it is. */
  const now = one(p, `SELECT state FROM scheduled_editions WHERE seq=?`, r.seq);
  if (!now || now.state !== "waiting") return { case: r.case_id, edition: Number(r.edition), state: now ? textOrNull(now.state) : null };
  /* What the store holds decides: published only when the document is signed at the waiting bytes (`publication` R22's commit). */
  const signed = one(p, `SELECT ratified_at FROM case_documents WHERE case_id=? AND edition=? AND doc_sha=?
                          AND sig_armored IS NOT NULL`, r.case_id, Number(r.edition), r.doc_sha);
  const stopped = isObj(answer) ? answer.stopped : null;
  /** @type {StopEntry[]} */
  const stops = isList(stopped) && stopped.length
    ? stopped.map((s) => {
        /** @type {StopEntry} */
        const stop = { code: String(isObj(s) && s.code || ""), translation: String(isObj(s) && s.translation || "") };
        if (isObj(s) && s.check) stop.check = String(s.check);
        if (isObj(s) && s.cause) stop.cause = s.cause;
        return stop;
      })
    : unchecked();
  const state = signed ? "published" : "stopped";
  /* G54: a signed edition states what its publisher said of the case files at this settle ("unknown" when it said none,
     or threw after committing); a stopped one committed nothing and has none. The row settles published either way. */
  const caseFile = signed ? caseFileOf(answer) : null;
  p.record.transact(() => p.sql.exec(
    `UPDATE scheduled_editions SET state=?, outcome_at=?, reasons=?, case_file=? WHERE seq=? AND state='waiting'`,
    state, signed ? signed.ratified_at ?? null : at, signed ? null : stringify(stops),
    caseFile === null ? null : stringify(caseFile), r.seq));
  tell(p);
  /** @type {Taken} */
  const settled = { case: r.case_id, edition: Number(r.edition), state };
  if (signed) { settled.published_at = textOrNull(signed.ratified_at); settled.case_file_at_settle = caseFile; }
  else settled.reasons = stops;
  return settled;
}

/* R2, R9 (C-122.5): the stop of an edition no publisher could check. */
/** @returns {StopEntry[]} */
function unchecked() {
  /* DEC-49 REGION is-scheduled-check-available */
  return [{ code: SCHEDULED_CHECK_UNAVAILABLE.code, check: SCHEDULED_CHECK_UNAVAILABLE.check,
            translation: SCHEDULED_CHECK_UNAVAILABLE.translation }];
  /* END DEC-49 REGION is-scheduled-check-available */
}

/* R3: the common fence of a move and a cancel, in R3's order; the waiting row, or a refusal. */
/** @param {PublishSchedule} p @param {string} caseId @param {number} edition @param {string | null} by
 *  @returns {{ok: true, row: ScheduledRow, member: string | null} | ScheduleRefusal} */
function ownersRow(p, caseId, edition, by) {
  /* A machine credential, or no stamp at all; the founder is no machine, and owns no project (NOT_A_CASE_OWNER). */
  const g = viewerPredicate(by);
  if (g.scope === "DENY" || (g.scope === "member" && g.member === null && by !== "admin"))
    return { ok: false, reason: "MACHINE_CANNOT_SCHEDULE_PUBLISH",
             detail: localize("publish-schedule.schedule.a_publishing_time_is_moved", "a publishing time is moved or cancelled by a member who owns the case's project, never a machine") };
  /** @type {ScheduleRefusal} */
  const notWaiting = { ok: false, reason: "NOT_WAITING", detail: localize("publish-schedule.schedule.no_edition_of_that_case", "no edition of that case waits to be published") };
  const doc = one(p, `SELECT case_id, edition, text FROM case_documents WHERE case_id=? AND edition=?`, caseId, Number(edition));
  if (!doc || !p.publication.hasCaseStanding(standingDoc(doc), by)) return notWaiting;
  const last = scheduledOrNull(one(p, `SELECT * FROM scheduled_editions WHERE case_id=? AND edition=? ORDER BY seq DESC LIMIT 1`,
                   caseId, Number(edition)));
  if (!last) return notWaiting;
  if (last.state !== "waiting")
    return { ...notWaiting, state: last.state, detail: localize("publish-schedule.schedule.that_edition_no_longer_waits", "that edition no longer waits: it is {state}", { state: String(last.state) }) };
  if (ms(last.publish_at) <= ms(clock(p)))
    return { ...notWaiting, state: "waiting", detail: localize("publish-schedule.schedule.that_editions_time_has_come", "that edition's time has come, so it is being published or stopped") };
  const project = projectOf(p, caseId, edition);
  if (!project || g.scope !== "participant" || !p.membership.isProjectOwner(project, g.member))
    return { ok: false, reason: "NOT_A_CASE_OWNER", detail: localize("publish-schedule.schedule.only_an_owner_of_the", "only an owner of the case's project moves or cancels its time") };
  return { ok: true, row: last, member: g.member };
}

/** R3: move a waiting edition's time, keeping each earlier time with who moved it and when.
 *  @param {PublishSchedule} p @param {MoveArgs} [args] @returns {MoveAnswer} */
export function publishAtMove(p, { case: caseArg = null, caseId = null, edition = null, at = null, by = null } = {}) {
  const id = str(caseArg ?? caseId), ed = Number(edition);
  const out = p.record.transact(/** @returns {MoveAnswer} */ () => {
    const f = ownersRow(p, id, ed, by);
    if (!f.ok) return f;
    const when = resolveAt(p, at);
    if (!when.ok) return when;
    const held = safeJson(f.row.moves, []);
    const moves = [...listOf(held), { at: { date: f.row.at_date, time: f.row.at_time, zone: f.row.zone },
                                                    publish_at: f.row.publish_at, moved_by: by, moved_at: clock(p) }];
    p.sql.exec(`UPDATE scheduled_editions SET at_date=?, at_time=?, zone=?, publish_at=?, moves=? WHERE seq=? AND state='waiting'`,
               when.at.date, when.at.time, when.at.zone, when.publish_at, stringify(moves), f.row.seq);
    return moved(entryOf(p, rowAt(p, f.row.seq)));
  });
  if (out.ok) tell(p);
  return out;
}

/** R3: cancel a waiting edition: it is `cancelled`, its signature never committed, and its document again an unsigned
 *  preparation (`publication` R21).
 *  @param {PublishSchedule} p @param {CancelArgs} [args] @returns {MoveAnswer} */
export function publishAtCancel(p, { case: caseArg = null, caseId = null, edition = null, by = null } = {}) {
  const id = str(caseArg ?? caseId), ed = Number(edition);
  const out = p.record.transact(/** @returns {MoveAnswer} */ () => {
    const f = ownersRow(p, id, ed, by);
    if (!f.ok) return f;
    p.sql.exec(`UPDATE scheduled_editions SET state='cancelled', cancelled_by=?, outcome_at=? WHERE seq=? AND state='waiting'`,
               by, clock(p), f.row.seq);
    return moved(entryOf(p, rowAt(p, f.row.seq)));
  });
  if (out.ok) tell(p);
  return out;
}

/** R4: the scheduled editions in `publish_at` order after `after` (a cursor this read answered), at most `limit`. A
 *  viewer without `publication` R1's standing sees none of a case; with no `viewer` (read as the plane) every edition answers.
 *  @param {PublishSchedule} p @param {ScheduledEditionsArgs} [args] @returns {EditionsAnswer} */
export function scheduledEditions(p, { case: caseArg = null, caseId = null, state = null, after = null, limit = null,
                                       viewer = undefined } = {}) {
  const cap = Math.max(1, Math.min(Math.floor(Number(limit)) || SCHEDULED_EDITIONS_MAX, SCHEDULED_EDITIONS_MAX));
  const id = str(caseArg ?? caseId), st = str(state);
  if (st && !SCHEDULE_STATES.includes(st))
    return { ok: false, reason: "MALFORMED", detail: localize("publish-schedule.schedule.a_state_is_one_of", "a state is one of {SCHEDULE_STATES}", { SCHEDULE_STATES: String(SCHEDULE_STATES.join(", ")) }) };
  const [aAt, aSeq] = typeof after === "string" && after.includes("#")
    ? [after.slice(0, after.lastIndexOf("#")), Number(after.slice(after.lastIndexOf("#") + 1)) || 0] : ["", 0];
  /** @type {SqlValue[]} */
  const args = [aAt, aAt, aSeq];
  const where = [`(publish_at > ? OR (publish_at = ? AND seq > ?))`];
  if (id) { where.push(`case_id=?`); args.push(id); }
  if (st) { where.push(`state=?`); args.push(st); }
  const plane = viewer === undefined || viewer === null;
  /** @type {Map<string, boolean>} */
  const seen = new Map(/** @type {[string, boolean][]} */ ([]));
  /** @param {ScheduledRow} r @returns {boolean} */
  const sees = (r) => {
    if (plane) return true;
    const k = `${r.case_id}\u0000${r.edition}`;
    if (!seen.has(k)) {
      const doc = one(p, `SELECT case_id, edition, text FROM case_documents WHERE case_id=? AND edition=?`, r.case_id, r.edition);
      seen.set(k, !!doc && p.publication.hasCaseStanding(standingDoc(doc), viewer));
    }
    return seen.get(k) === true;
  };
  /** @type {ScheduledRow[]} */
  const out = [];
  let more = false;
  for (const r of rows(p, `SELECT * FROM scheduled_editions WHERE ${where.join(" AND ")} ORDER BY publish_at, seq`, ...args).map(scheduledRow)) {
    if (!sees(r)) continue;
    if (out.length === cap) { more = true; break; }
    out.push(r);
  }
  const last = out[out.length - 1];
  return { ok: true, editions: out.map((r) => entryOf(p, r)), limit: cap,
           cursor: more && last ? `${last.publish_at}#${last.seq}` : null };
}

/** R5, R8 (`publication` R70's set-time share): the instant a waiting case edition was signed at the ceremony, while it
 *  waits, so `publication` R22's commit holds it as the edition's `signed_at`; null for a case edition that does not
 *  wait (the commit's own instant then stands for both). Synchronous; reads only this module's table; writes nothing and
 *  never throws.
 *  @param {PublishSchedule} p @param {unknown} caseId @param {unknown} edition @returns {string | null} */
export function signedAtOf(p, caseId, edition) {
  try {
    const r = one(p, `SELECT signed_at FROM scheduled_editions WHERE case_id=? AND edition=? AND state='waiting'
                       ORDER BY seq DESC LIMIT 1`, str(caseId), Number(edition));
    return r ? textOrNull(r.signed_at) : null;
  } catch { return null; }
}

/** R8 (K2529; `publication` R76): a waiting case edition's signer and deliverer, `{signer, delivered_by}`, while it waits;
 *  null for a case edition that does not wait. Synchronous; reads only this module's table; writes nothing and never
 *  throws.
 *  @param {PublishSchedule} p @param {unknown} caseId @param {unknown} edition @returns {SignerOf | null} */
export function signerOf(p, caseId, edition) {
  try {
    const r = one(p, `SELECT signer, delivered_by FROM scheduled_editions WHERE case_id=? AND edition=? AND state='waiting'
                       ORDER BY seq DESC LIMIT 1`, str(caseId), Number(edition));
    return r ? { signer: textOrNull(r.signer), delivered_by: textOrNull(r.delivered_by) } : null;
  } catch { return null; }
}

/* R6: each registered listener once, with the wake as it stands; one that throws never undoes the act. It never throws
   itself: when the wake cannot be read (its table gone), nobody is told rather than told a wrong wake, and the act stands
   (it may run in a microtask after the caller's transaction, where a throw would escape every caller). */
/** @param {PublishSchedule} p @returns {void} */
function tell(p) {
  /** @type {string | null} */
  let wake;
  try { wake = publishWake(p); } catch { return; }
  for (const l of p.publishListeners()) { try { l.fn({ publishAt: wake }); } catch { /* the act stands (R6) */ } }
}

/* A row of `scheduled_editions` by its seq, which the caller has just written and so is held. */
/** @param {PublishSchedule} p @param {number} seq @returns {ScheduledRow} */
function rowAt(p, seq) {
  const r = one(p, `SELECT * FROM scheduled_editions WHERE seq=?`, seq);
  if (!r) throw new TypeError(`publish-schedule: scheduled edition ${seq} is not held`);
  return scheduledRow(r);
}

/** A JSON list held in this module's own table, or the empty list. @param {JsonValue} v @returns {JsonValue[]} */
const listOf = (v) => (Array.isArray(v) ? v : []);

/** JSON text for this module's own table. @param {unknown} v @returns {string} */
const stringify = (v) => /** @type {string} */ (JSON.stringify(v));

/** R3: a move's or a cancel's answer, R4's entry. @param {ScheduleEntry} entry @returns {{ok: true} & ScheduleEntry} */
const moved = (entry) => ({ ok: true, ...entry });
