/* action-holds — the group's litigation holds and the pressure it receives (requirements:
 * `build/requirements/action-holds.md`; `BIO_Action_v0_2.md` §4 rules 1, 10, 12; Actions D10). A member marks pressure
 * on a received entry or records pressure that arrived outside any action; any member who can see an action, an entry
 * of one or a project places a hold there with a reason, and releases it; a hold stops a purge of what it covers (R9),
 * a scheduled publication (R10, through `ratification`) and a doorbell clearance (R4); a member records that she sent
 * the hold notice (R11). A machine does none of it (R13), and nothing here records whether any member received, read or
 * complied with a notice (rule 10).
 *
 * Split from `actions` (T45; K2781 (1), K617, K624: copy, then `actions` deletes its copy in T45-27): `actionPressure`,
 * the hold acts and reads and the two registrations are `actions`' R48, R52, R54–R60 and R69, copied with their
 * comments and renumbered (R48 → R1, R52 → R2, R54 → R3, R55 → R4, R56 → R5, R57 → R6, R58 → R7, R59 → R8, R60 → R9,
 * R69 → R10); places, `from`, the docket and pressure-record arms of `holdsDue`, the hold notice (R11) and pressure
 * records (R12) are new.
 *
 * REACHED as `actionHoldsOf(host, deps)` (K61): one instance per host, created on the first call. At creation it creates
 * its tables and declares them to record-core's purge (R13), and registers its litigation-hold reader with doorbell (R4;
 * doorbell R3) and its reader of the holds over a project with ratification (R10; ratification R45), each once; since
 * `actions`' job (T45-27) deleted its own (reconciliation R19; B5), these are the only ones (the plane composes this
 * module at start, T45-47).
 * `deps` (each reached through its factory on the same host unless given; a test passes its own):
 *   record, membership   `transact`, `stampInstant`, `bundleInfo`, `readFile`, `declarePurge`; `viewerPredicate`,
 *                        `sight`, `visibilityOf`, `existenceAct`, `noSuchProject` (R2, R6–R8, R12).
 *   docket               `docketPressureOf`, `docketPressureMarks` (its R27; R2, R3).
 *   roster               project-roster's `projectScope` (its R23; R2's counsel matter).
 *   localFacts           local-facts' `governingView` (its R12): the `threat_letter` legal facts `pressureFor` states (R18).
 *   doorbell             `registerReader` (its R3): the litigation-hold reader (R4); `null` registers none.
 *   ratification         `registerHoldReader` (its R45): the reader of holds over a project (R10); `null` registers none.
 *   now, env             the instance clock (milliseconds; default `env.BIO_NOW_MS`, else the wall clock).
 *
 * READ CONTRACTS it joins in its own SQL: record-core's `bundles` (`bundle_id`, `object_type`) and `files`, its R37;
 * provenance's `register` (`capture_sha`), its R48; publication's `cases` (`case_id`, `project_id`), its R40. */

import { recordOf, stampInstant } from "../record-core/index.mjs";
import { actionsOf } from "../actions/index.mjs";
import { membershipOf, viewerPredicate, noSuchProject } from "../membership/index.mjs";
import { docketOf } from "../docket/index.mjs";
import { projectRosterOf } from "../project-roster/index.mjs";
import { doorbellOf } from "../doorbell/index.mjs";
import { ratificationOf } from "../ratification/index.mjs";
import { actionRecordsOf, correspondEntryRefusal } from "../action-records/index.mjs";
import { parseFrontmatter, normalizeType, isMachineIdentity, BUNDLE_ID_RE } from "../record-grammar/index.mjs";
import { ACTION_ACT_CHECKS, ACTION_CATALOGUE_CHECKS } from "../action-grammar/index.mjs";
import { ACTION_HOLDS_CHECKS } from "./checks.mjs";
import { ACTION_HOLDS_TABLES, migrateActionHolds } from "./schema.mjs";
import { localFactsOf } from "../local-facts/index.mjs";
import { localize, word } from "../setup-words/index.mjs";

export { ACTION_HOLDS_SCHEMA, ACTION_HOLDS_TABLES } from "./schema.mjs";
export { ACTION_HOLDS_CHECKS, ACTION_HOLDS_WORDS } from "./checks.mjs";
/** @import { RecordCore } from '../record-core/index.mjs' */
/** @import { Membership, NoSuchProjectRefusal, ExistenceRefusal } from '../membership/index.mjs' */
/** @import { ProjectRoster } from '../project-roster/index.mjs' */
/** @import { LocalFacts, ViewAnswer } from '../local-facts/index.mjs' */
/** @import { HoldsSql, HoldsSqlRow, HoldsSqlValue } from './schema.mjs' */

/* ---- the storage, and the parts of the providers this module reaches ---- */
/**
 * A Durable Object's storage, the part this module and the providers it reaches on the same host read: its SQL, and
 * its own transaction.
 * - `storage`: a storage is not a Durable Object's state
 * @typedef {{sql: HoldsSql, readonly transactionSync: <T>(fn: () => T) => T, readonly storage?: undefined}} ActionHoldsStorage
 */
/**
 * The host this module is reached on (K61): a Durable Object's state, whose storage it and its providers read, with
 * whatever else the state holds.
 * @typedef {{readonly storage: ActionHoldsStorage, readonly [part: string]: unknown}} ActionHoldsHost
 */
/**
 * The instance's environment, the part this module reads: `BIO_NOW_MS`, the instance clock when no clock is given.
 * @typedef {{readonly BIO_NOW_MS?: unknown}} ActionHoldsEnv
 */
/**
 * What doorbell's `registerReader` answers, as this module reads it (doorbell R3): a refusal is `ok: false`, naming its
 * reason and the module that holds the slot.
 * @typedef {{readonly ok?: unknown, readonly reason?: unknown, readonly module?: unknown} | null | undefined} ReaderAnswer
 */
/**
 * doorbell's instance for the host, the part this module calls (R4; doorbell R3).
 * @typedef {{readonly registerReader: (slot: string, module: string, fn: () => boolean) => ReaderAnswer}} HoldsDoorbell
 */
/**
 * What `actionHoldsOf` takes besides the host, read on the first call for a host only: a test's own parts.
 * - `storage`: none: the host's
 * - `record`: none: `recordOf(host)`
 * - `membership`: none: `membershipOf(host, {record})`
 * - `actions`, `docket`, `roster`, `localFacts`: none: reached on the host when first needed
 * - `doorbell`: none: `doorbellOf(host)`; `null` registers no reader
 * - `ratification`: `null` registers no reader
 * - `actions`, `docket` and `ratification` are left unstated until each states its own code
 * - `now`: the instance clock in milliseconds
 * - `env`: `BIO_NOW_MS`, read when no clock is given
 * @typedef {{
 *   readonly storage?: ActionHoldsStorage,
 *   readonly record?: RecordCore,
 *   readonly membership?: Membership,
 *   readonly actions?: *,
 *   readonly docket?: *,
 *   readonly roster?: ProjectRoster | null,
 *   readonly localFacts?: LocalFacts | null,
 *   readonly doorbell?: HoldsDoorbell | null,
 *   readonly ratification?: *,
 *   readonly now?: (() => unknown) | null,
 *   readonly env?: ActionHoldsEnv | null
 * }} ActionHoldsDeps
 */
/**
 * What the constructor takes: the storage, record-core's and membership's instances, the host the other providers are
 * reached on, and the deps `actionHoldsOf` was given.
 * @typedef {{
 *   readonly storage: ActionHoldsStorage,
 *   readonly record: RecordCore,
 *   readonly membership: Membership,
 *   readonly host: ActionHoldsHost | null,
 *   readonly actions?: *,
 *   readonly docket?: *,
 *   readonly roster?: ProjectRoster | null,
 *   readonly localFacts?: LocalFacts | null,
 *   readonly doorbell?: HoldsDoorbell | null,
 *   readonly ratification?: *,
 *   readonly now?: (() => unknown) | null,
 *   readonly env?: ActionHoldsEnv | null
 * }} ActionHoldsParts
 */

/** R1, R2, R11, R12: the longest note, reason, account or medium (`actions`' `NOTE_MAX`). @type {number} */
export const NOTE_MAX = 500;
/** R1 (K597 (1)): the kinds of pressure a received entry, or a pressure record, may be marked with. @type {ReadonlyArray<string>} */
export const PRESSURE_KINDS = Object.freeze(["legal", "retaliation", "discrediting", "other"]);
/** R2 (K899 (7), DEC-61): what a litigation hold is stated as. @type {ReadonlyArray<string>} */
export const HOLD_STATES = Object.freeze(["in_place", "released"]);
/** R2 (T45): what may prompt a hold (its `from`). @type {ReadonlyArray<string>} */
export const HOLD_FROM_KINDS = Object.freeze(["mark", "pressure", "docket_entry", "counsel_matter"]);
/** R3: the most items one `holdsDue` page lists. @type {number} */
export const HOLDS_DUE_MAX = 500;
/** R8: the most statements one `holdsReleased` page lists. @type {number} */
export const HOLDS_RELEASED_MAX = 500;
/** R12: the most items one `pressureFor` page lists. @type {number} */
export const PRESSURE_PAGE_MAX = 500;
/** R2, R7 (DEC-113): the most distinct projects one hold statement names, and one `projectHolds` read asks. @type {number} */
export const HOLD_PROJECTS_MAX = 50;
/* R2: a project's id, a bundle id of the project prefix. */
/** @type {{test: (x: string) => boolean}} */
const PROJECT_ID_RE = { test: (x) => BUNDLE_ID_RE.test(x) && x.startsWith("PROJ-") };
/* R2, R12: a pressure record's name, `<project>#pressure/<seq>`. */
const PRESSURE_REF_RE = /^(PROJ-[^#\s]+)#pressure\/([1-9]\d*)$/;
/* R2: the position stored for a whole action or a project (no entry). */
const WHOLE = -1;

/* R2, R5, R6 (DEC-113): which hold act `actionHold`'s body runs (`hold`, `release` or `preview`). A Symbol, so no
   request can carry one: the release and the preview reach that body only through their own methods. */
const HOLD_MODE = Symbol("dec113-hold-mode");

/* The catalogue-backed refusals: each carries its code, check and translation. This module's own rows (C-149) win over
   `action-grammar`'s for a code both hold (the moved C-117 rows, until `action-grammar` retires them). */
/** A catalogue row, as `withRow` reads it: its check, and its translation where it has one. @typedef {{readonly check: string, readonly translation: string | undefined}} CodeRow */
/** @type {{readonly [code: string]: CodeRow}} */
const ROWS = Object.assign({}, ACTION_ACT_CHECKS, ACTION_CATALOGUE_CHECKS, ACTION_HOLDS_CHECKS);
/**
 * An answer, as `withRow` reads it for its code: a refusal is `ok: false`, naming its reason.
 * @typedef {{readonly ok?: unknown, readonly reason?: unknown, readonly code?: unknown, readonly check?: unknown,
 *   readonly translation?: unknown}} Coded
 */
/**
 * An answer with its catalogue row: a refusal whose reason has a row carries its code, check and translation (DEC-49);
 * any other answer is handed back as given.
 * @template {Coded | null | undefined} T
 * @param {T} r
 * @returns {T}
 */
export function withRow(r) {
  if (!r || typeof r !== "object" || r.ok !== false || typeof r.reason !== "string") return r;
  const row = ROWS[r.reason];
  if (!row) return r;
  return { ...r, code: r.code ?? r.reason, check: r.check ?? row.check, translation: r.translation ?? row.translation };
}
/**
 * A refusal this module answers, by its code; its catalogue row (check, translation, DEC-49), its detail and the fields
 * that name what was refused are answered beside it.
 * @typedef {Refused | EntryRefused | TargetRefused | NotAnActionRefused | NoSuchProjectRefusal<string | null>
 *   | ExistenceRefusal<string>} HoldsRefusal
 */
/**
 * R1: a pressure mark as given, its kind and note trimmed, and the note as given (`raw`).
 * @typedef {{kind: string, note: string, raw: string}} PressureMark
 */
/**
 * R1: `actionPressure`'s arguments, each read as given; `viewer` and `author` are the control plane's stamps.
 * @typedef {{readonly target?: unknown, readonly ord?: unknown, readonly pressure?: unknown, readonly viewer?: unknown,
 *   readonly author?: unknown}} PressureArgs
 */
/**
 * R1: a pressure mark written; `target` as given.
 * @typedef {{ok: true, target: unknown, ord: number, pressure: {kind: string, note: string}, by: string, at: string,
 *   weight: "single"}} PressureMarked
 */
/**
 * R2: a place as a call names it, each name read as given.
 * @typedef {{readonly target: unknown, readonly ord: unknown, readonly project: unknown, readonly caseId: unknown,
 *   readonly docketEntry: unknown, readonly pressureRef: unknown, readonly viewer: unknown,
 *   readonly shapeOnly: boolean}} PlaceAsked
 */
/**
 * R2: a place: an action or an entry of one (`target`), or a project; `bundle` and `ord` as stored.
 * @typedef {{kind: "action" | "entry", bundle: string, ord: number, target: string}
 *   | {kind: "project", bundle: string, ord: number, project: string, case?: string, docket_entry?: string,
 *      pressure?: string}} Place
 */
/**
 * R2: the place a call names, none where only its shape was asked, or the refusal.
 * @typedef {{place: Place | null} | {refusal: HoldsRefusal}} PlaceFound
 */
/**
 * R2: a place as answers state it.
 * @typedef {{project: string, case?: string, docket_entry?: string, pressure?: string}
 *   | {target: string, ord: number | null}} PlaceKeys
 */
/** R2: what prompted a hold, as stored. @typedef {{kind: string, ref: string}} From */
/** R2: what prompted a hold, none, or the refusal. @typedef {{from: From | null} | {refusal: HoldsRefusal}} FromFound */
/**
 * R2: a statement's stored `from`: both columns null, or both set.
 * @typedef {{readonly from_kind: null, readonly from_ref: null} | {readonly from_kind: string, readonly from_ref: string}} StoredFrom
 */
/**
 * R2: a `from` as answers state it: `{mark: {target, ord}}`, or the kind naming its reference.
 * @typedef {{readonly [kind: string]: string | {target: string, ord: number}}} FromAnswer
 */
/**
 * R2, R5, R6: `actionHold`'s arguments, each read as given; `viewer` and `author` are the control plane's stamps; the
 * mode, which no request can carry, says which act runs.
 * @typedef {{readonly target?: unknown, readonly ord?: unknown, readonly project?: unknown, readonly case?: unknown,
 *   readonly from?: unknown, readonly hold?: unknown, readonly reason?: unknown, readonly projects?: unknown,
 *   readonly viewer?: unknown, readonly author?: unknown, readonly [HOLD_MODE]?: "hold" | "release" | "preview"}} HoldArgs
 */
/**
 * R5: `actionHoldRelease`'s arguments, each read as given.
 * @typedef {{readonly target?: unknown, readonly ord?: unknown, readonly project?: unknown, readonly case?: unknown,
 *   readonly from?: unknown, readonly reason?: unknown, readonly viewer?: unknown, readonly author?: unknown}} HoldReleaseArgs
 */
/**
 * R6: `holdReleasePreview`'s arguments, each read as given.
 * @typedef {{readonly target?: unknown, readonly ord?: unknown, readonly project?: unknown, readonly case?: unknown,
 *   readonly from?: unknown, readonly viewer?: unknown}} HoldPreviewArgs
 */
/**
 * R2: a hold statement written; `from` where one prompted it, `projects` those it covers the author may name.
 * @typedef {PlaceKeys & {ok: true, hold: string, reason: string, by: string, at: string, from?: FromAnswer | null,
 *   projects: string[]}} HoldStated
 */
/**
 * R5: a release written; `restarted` the projects it restarted the author may name.
 * @typedef {PlaceKeys & {ok: true, hold: "released", reason: string, by: string, at: string, from?: FromAnswer | null,
 *   restarted: string[]}} HoldReleased
 */
/**
 * R6: what a release would restart that the viewer may name, and whether any is out of view.
 * @typedef {PlaceKeys & {ok: true, hold: string | null, restarts: string[], out_of_view: boolean}} HoldPreview
 */
/** R2, R5, R6: a hold act's answer. @typedef {HoldStated | HoldReleased | HoldPreview | HoldsRefusal} HoldAnswer */
/**
 * R2: one hold statement as answers state it: an `in_place` statement's `projects`, a release's `restarted`.
 * @typedef {{seq: number, hold: string, reason: string, by: string, at: string, from?: FromAnswer, projects?: string[],
 *   restarted?: string[]}} HoldStatement
 */
/** R11, R12: how a notice or record is held: the capture's digest, or her account. @typedef {{artifact_sha: string} | {account: string | null}} HeldBy */
/**
 * R11: a hold notice as answers state it: when, how and how held; never a recipient.
 * @typedef {{seq: number, at: string, medium: string | null, held_as: "capture" | "testimony", by: string,
 *   recorded_at: string} & HeldBy} HoldNotice
 */
/**
 * R2: `holdsOf`'s arguments, each read as given.
 * @typedef {{readonly target?: unknown, readonly ord?: unknown, readonly project?: unknown, readonly case?: unknown,
 *   readonly docket_entry?: unknown, readonly pressure?: unknown, readonly viewer?: unknown}} HoldsOfArgs
 */
/**
 * R2: a place's hold statements, its current hold, and its hold notices.
 * @typedef {PlaceKeys & {ok: true, holds: HoldStatement[], hold: string | null, notices: HoldNotice[]}} HoldsOfAnswer
 */
/**
 * R3, R8, R22: a page's arguments, each read as given.
 * @typedef {{readonly after?: unknown, readonly limit?: unknown, readonly viewer?: unknown}} PageArgs
 */
/**
 * R22: one place a hold was stated at, with its latest statement.
 * @typedef {{place: {project: string} | {target: string, ord: number | null}, hold: string, by: string, at: string,
 *   reason: string, from: FromAnswer[], projects: string[]}} PlacedItem
 */
/** R22: a page of places. @typedef {{ok: true, items: PlacedItem[], limit: number, truncated: boolean, cursor: string | null}} HoldsPlacedAnswer */
/**
 * R7: `projectHolds`' arguments, each read as given.
 * @typedef {{readonly projects?: unknown, readonly viewer?: unknown}} ProjectHoldsArgs
 */
/** R7, R10: whether a hold in place covers a project. @typedef {{held: true, since: string, recorded_by: string} | {held: false}} ProjectHeld */
/**
 * R7: for each project asked, whether a hold in place covers it; `held: null` for one the viewer may not name.
 * @typedef {{ok: true, projects: ProjectHoldState[]}} ProjectHoldsAnswer
 */
/**
 * R7: whether a hold in place covers one project asked; `held: null` for one the viewer may not name.
 * @typedef {{project: string, held: null} | {project: string, held: true, since: string, recorded_by: string}
 *   | {project: string, held: false}} ProjectHoldState
 */
/**
 * R8: one released statement that ended a hold in place.
 * @typedef {({project: string} | {action: string, ord: number | null}) & {seq: number, released_by: string,
 *   released_at: string, reason: string, placers: string[], restarted: string[]}} ReleasedItem
 */
/** R8: a page of releases. @typedef {{ok: true, items: ReleasedItem[], limit: number, truncated: boolean, cursor: string | null}} HoldsReleasedAnswer */
/**
 * R1: which marks `#marks` reads.
 * @typedef {{readonly action?: string | null, readonly project?: string | null, readonly kind?: string | null,
 *   readonly after?: string | null, readonly viewer?: unknown}} MarksAsked
 */
/**
 * R1: a pressure mark on an action the viewer may see: one `actionPressure` wrote, or one stated with its entry, read
 * through `actions`; `project` as record-core stores it.
 * @typedef {{bundle_id: string, ord: number, kind: string, note: string, marked_by: string | null, at: string | null,
 *   project: HoldsSqlValue}} Mark
 */
/**
 * R3: one item that still wants a hold: an action's mark, a docket mark, or a pressure record.
 * @typedef {{arrived: {action: string, ord: number} | {docket_entry: string, case: string | null} | {pressure: string},
 *   note: string | null, marked_by: string | null, marked_at: string | null, project: string | null, action?: string,
 *   ord?: number}} DueItem
 */
/** R3: a page of what still wants a hold. @typedef {{ok: true, items: DueItem[], limit: number, truncated: boolean, cursor: string | null}} DuePage */
/** R3: `holdsDue`'s answer. @typedef {DuePage | HoldsRefusal} HoldsDueAnswer */
/**
 * R11, R12: the capture-or-account pair as held, or the refusal (action-records' own where it judges the capture).
 * @typedef {{sha: string | null, account: string | null} | {refusal: HoldsRefusal}} HeldAs
 */
/**
 * R11: `holdNoticeSent`'s arguments, each read as given; `at`, `artifactSha` and `account` are handed to action-records'
 * `correspondEntryRefusal`, and are left unstated until it states its own code.
 * @typedef {{readonly place?: unknown, readonly at?: *, readonly medium?: unknown, readonly artifactSha?: *,
 *   readonly account?: *, readonly viewer?: unknown, readonly author?: unknown}} HoldNoticeArgs
 */
/**
 * R11: a hold notice recorded.
 * @typedef {PlaceKeys & HeldBy & {ok: true, seq: number, at: string, medium: string | null, held_as: "capture" | "testimony",
 *   by: string, recorded_at: string, weight: "single"}} HoldNoticeRecorded
 */
/** R11: `holdNoticeSent`'s answer. @typedef {HoldNoticeRecorded | HoldNotInPlace | HoldsRefusal} HoldNoticeAnswer */
/**
 * R12: `pressureRecord`'s arguments, each read as given; `at`, `artifactSha` and `account` as `holdNoticeSent`'s.
 * @typedef {{readonly project?: unknown, readonly pressure?: unknown, readonly artifactSha?: *, readonly account?: *,
 *   readonly at?: *, readonly viewer?: unknown, readonly author?: unknown}} PressureRecordArgs
 */
/**
 * R12: a pressure record written, named `<project>#pressure/<n>`.
 * @typedef {{ok: true, pressure: string, project: string, kind: string, note: string, at: string,
 *   held_as: "capture" | "testimony", by: string, recorded_at: string, weight: "single"} & HeldBy} PressureRecorded
 */
/** R12: `pressureRecord`'s answer. @typedef {PressureRecorded | NoSuchProjectRefusal<string | null> | HoldsRefusal} PressureRecordAnswer */
/**
 * R12, R16: `pressureFor`'s arguments, each read as given.
 * @typedef {{readonly project?: unknown, readonly action?: unknown, readonly after?: unknown, readonly limit?: unknown,
 *   readonly viewer?: unknown}} PressureForArgs
 */
/**
 * R12: one pressure mark or record; an action's `legal` mark carries its entry's holds.
 * @typedef {{arrived: {action: string, ord: number} | {pressure: string}, project: HoldsSqlValue, kind: string,
 *   note: string, by: string | null, at: string | null, arrived_on?: string, held_as?: "capture" | "testimony",
 *   artifact_sha?: string, account?: string | null, holds?: HoldStatement[], hold: string | null}} PressureItem
 */
/**
 * R18: a legal fact of the governing view, as answered.
 * @typedef {{key: string | null, statement: string | null, citation: string | null, status: string | null,
 *   basis: string | null, profile: string | null}} LegalFactShown
 */
/**
 * R18: the legal facts on a threat letter, `null` with why when they cannot be read.
 * @typedef {{facts: LegalFactShown[]} | {facts: LegalFactShown[], label: string}
 *   | {facts: null, facts_why: {reason: string, detail: string}}} FactsOn
 */
/**
 * R12: a page of pressure marks and records, with the legal facts when one action was asked.
 * @typedef {PressureList | (PressureList & FactsOn)} PressurePage
 */
/**
 * R12: a page of pressure marks and records.
 * @typedef {{ok: true, items: PressureItem[], limit: number, truncated: boolean, cursor: string | null}} PressureList
 */
/** R12: `pressureFor`'s answer. @typedef {PressurePage | NoSuchProjectRefusal<string> | HoldsRefusal} PressureForAnswer */

/* ---- this module's own tables, as read back ---- */
/** R2: a place's latest statement. @typedef {{seq: number, hold: string}} LatestRow @storedrows action_holds */
/** R2: a statement's hold. @typedef {{hold: string}} HoldRow @storedrows action_holds */
/** R2: the next statement's place at a place. @typedef {{n: number}} NextSeqRow @storedrows action_holds */
/** R11: the next notice's place at a place. @typedef {{n: number}} NextNoticeRow @storedrows hold_notices */
/** R12: the next record's place in a project. @typedef {{n: number}} NextRecordRow @storedrows pressure_records */
/**
 * R2: an `in_place` statement of a hold still in place, one per project it records (`project` null for none).
 * @typedef {{bundle_id: string, ord: number, seq: number, stated_by: string, at: string, project: string | null}} StandingRow
 * @storedrows action_holds
 */
/**
 * R2: a hold statement, with its stored `from`.
 * @typedef {StoredFrom & {seq: number, hold: string, reason: string, stated_by: string, at: string}} HoldStatementRow
 * @storedrows action_holds
 */
/** R2, R5: a project a statement records. @typedef {{project: string}} ProjectRow @storedrows action_hold_projects */
/** R8: a hold's placer. @typedef {{stated_by: string}} PlacerRow @storedrows action_holds */
/** R3: a place at which a statement stands, as `<id>#<position>`. @typedef {{k: string}} PlaceKeyRow @storedrows action_holds */
/** R3: what prompted a statement. @typedef {{from_ref: string}} FromRefRow @storedrows action_holds */
/**
 * R22: a place a hold was stated at, with its bundle's type as record-core stores it.
 * @typedef {{bundle_id: string, ord: number, t: HoldsSqlValue}} PlacedRow
 * @storedrows action_holds
 */
/**
 * R8: a released statement, with its bundle's type as record-core stores it.
 * @typedef {{bundle_id: string, ord: number, seq: number, reason: string, stated_by: string, at: string, t: HoldsSqlValue}} ReleasedRow
 * @storedrows action_holds
 */
/**
 * R11: a hold notice as stored: the bytes sent or her account, never both.
 * @typedef {{seq: number, sent_on: string, medium: string | null, artifact_sha: string | null, account: string | null,
 *   recorded_by: string, recorded_at: string}} NoticeRow
 * @storedrows hold_notices
 */
/**
 * R1: a pressure mark `actionPressure` wrote, with its action's project as record-core stores it.
 * @typedef {{bundle_id: string, ord: number, kind: string, note: string, marked_by: string, at: string,
 *   project: HoldsSqlValue}} PressureMarkRow
 * @storedrows action_pressure
 */
/**
 * R3: a legal pressure record no hold was placed from.
 * @typedef {{bundle_id: string, seq: number, note: string, recorded_by: string, recorded_at: string}} DueRecordRow
 * @storedrows pressure_records
 */
/**
 * R12: a pressure record as stored.
 * @typedef {{bundle_id: string, seq: number, kind: string, note: string, arrived_on: string, artifact_sha: string | null,
 *   account: string | null, recorded_by: string, recorded_at: string}} PressureRecordRow
 * @storedrows pressure_records
 */

/**
 * The rows one statement reads back from `table`, one of this module's own, as stored: its reader decodes them (R2).
 * @carriestable
 * @param {string} table
 * @param {HoldsSql} sql
 * @param {string} query
 * @param {...unknown} bindings
 * @returns {unknown[]}
 */
function storedRows(table, sql, query, ...bindings) { return [...sql.exec(query, ...bindings)]; }
/**
 * The first row one statement reads back from `table`, one of this module's own, as stored, or null.
 * @carriestable
 * @param {string} table
 * @param {HoldsSql} sql
 * @param {string} query
 * @param {...unknown} bindings
 * @returns {unknown}
 */
function storedRow(table, sql, query, ...bindings) { for (const r of sql.exec(query, ...bindings)) return r; return null; }

/* A capture group of a match that always takes part in it. */
/** @type {(m: RegExpExecArray, i: number) => string} */
const group = (m, i) => m[i] ?? "";
/** A refusal with its detail. @typedef {{ok: false, reason: string, detail: string}} Refused */
/** A refusal of an entry of an action, the target as given. @typedef {{ok: false, reason: string, detail: string, target: unknown, ord: number}} EntryRefused */
/** A refusal naming the target as given. @typedef {{ok: false, reason: string, target: unknown}} TargetRefused */
/** A bundle that is not an action, its type as record-core stores it. @typedef {{ok: false, reason: string, target: unknown, object_type: HoldsSqlValue}} NotAnActionRefused */
/** @type {(code: string, detail: string, extra?: object) => Refused} */
const refuse = (code, detail, extra) => withRow({ ok: false, reason: code, detail, ...(extra || {}) });

/* R11 (K231, K2848). THE ONE ANSWER TO ONE CONDITION: the hold at a place is not in place (none placed, or released), so
   no hold notice is recorded for it. This module's `holdNoticeSent` answers it through here, and so does `filings` R47
   (the notice's text), so `HOLD_NOT_IN_PLACE` is minted at one site with its one row (C-149.11). `place` is R2's
   (`{target, ord?}`, `{project}` or `{case}`); its keys are answered beside the row as given, each a string or a whole
   number, and nothing else of it. The detail is one fixed sentence. Writes nothing and never throws. */
/**
 * R2's place as a caller hands it to `holdNotInPlace`, each key read as given.
 * @typedef {{readonly target?: unknown, readonly ord?: unknown, readonly project?: unknown, readonly case?: unknown}} GivenPlace
 */
/**
 * R11: the keys of a place answered beside `HOLD_NOT_IN_PLACE`, each a string or a whole number (`ord` null for a whole
 * action).
 * @typedef {{target?: string | number | null, ord?: string | number | null, project?: string | number | null,
 *   case?: string | number | null}} PlaceKeysGiven
 */
/**
 * R11 (C-149.11): the hold at a place is not in place.
 * @typedef {{ok: false, reason: "HOLD_NOT_IN_PLACE", code: "HOLD_NOT_IN_PLACE", check: string, translation: string,
 *   detail: string, target?: string | number | null, ord?: string | number | null, project?: string | number | null,
 *   case?: string | number | null}} HoldNotInPlace
 */
/** @param {unknown} [place] R2's place, or anything else (nothing of which is answered) @returns {HoldNotInPlace} */
export function holdNotInPlace(place = null) {
  /** @type {PlaceKeysGiven} */
  let keys = {};
  try {
    const p = /** @type {GivenPlace} a place handed to this module's own item, each key read as given */ (place && typeof place === "object" && !Array.isArray(place) ? place : {});
    for (const k of /** @type {const} */ (["target", "ord", "project", "case"])) {
      const v = p[k];
      if (typeof v === "string" || (typeof v === "number" && Number.isInteger(v) && v >= 0) || (k === "ord" && v === null && "target" in p)) keys[k] = v;
    }
  } catch { keys = {}; }
  /* DEC-49 REGION is-hold-not-in-place */
  const row = ACTION_HOLDS_CHECKS.HOLD_NOT_IN_PLACE;
  return { ok: false, reason: "HOLD_NOT_IN_PLACE", code: "HOLD_NOT_IN_PLACE", check: row.check, translation: row.translation,
           ...keys, detail: localize("action-holds.index.a_hold_notice_is_recorded", "a hold notice is recorded for a hold in place, and the hold at this place is not in place: none has been placed there, or it was released. Nothing was written.") };
  /* END DEC-49 REGION is-hold-not-in-place */
}

/** @type {(v: unknown, dflt: number, max: number) => number} */
const clampLimit = (v, dflt, max) => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n > 0 ? Math.min(n, max) : dflt; };
/** @type {(v: unknown) => string} */
const str = (v) => (typeof v === "string" ? v.trim() : "");
/**
 * A value a caller gives as an object or its JSON, each member read as given.
 * @typedef {{readonly [member: string]: unknown}} GivenObject
 */
/* A value given as an object or its JSON, or null. */
/** @type {(v: unknown) => GivenObject | null} */
const objectOf = (v) => {
  /** @type {unknown} */
  let x = v;
  if (typeof x === "string") { try { x = JSON.parse(x); } catch { return null; } }
  return x && typeof x === "object" && !Array.isArray(x) ? /** @type {GivenObject} a caller's own value, each member read as given */ (x) : null;
};
/* The host handed on to docket, ratification and actions, left unstated: they take bias's (docket, ratification) and
   duties' (actions) storage, whose rows leave out the
   `Uint8Array` node:sqlite hands back (and workerd's `ArrayBuffer`) that this module's rows state, so the host this module
   is reached on cannot be stated as theirs until bias and duties state their own code (ARCH: a converted user follows what its
   providers now state; a conversion leaves unstated what a provider cannot yet take). No change at run time. */
/** @param v */
const unstatedHost = (v) => v;
/* An entry's position as given (a whole number, or its digits), or NaN. */
/** @type {(ord: unknown) => number} */
const positionOf = (ord) => (typeof ord === "number" ? ord : /^\d+$/.test(String(ord ?? "").trim()) ? Number(String(ord).trim()) : NaN);
/** @type {(v: unknown) => boolean} */
const given = (v) => v !== undefined && v !== null && !(typeof v === "string" && !v.trim());

export class ActionHolds {
  /** @type {ActionHoldsHost | null} */ #host;
  /** @type {*} actions' instance, left unstated until `actions` states its own code */ #actions;
  /** @type {*} docket's instance, left unstated until `docket` states its own code */ #docket;
  /** @type {ProjectRoster | null | false | undefined} */ #roster;
  /** @type {LocalFacts | null | false | undefined} */ #localFacts;

  /** @param {ActionHoldsParts} [parts] */
  constructor({ storage, record, membership, host = null, actions = undefined, docket = undefined, roster = undefined,
                localFacts = undefined, now = null, env = null } = /** @type {ActionHoldsParts} */ ({})) {
    /** @type {HoldsSql} */
    this.sql = storage.sql;
    /** @type {RecordCore} */
    this.record = record;
    /** @type {Membership} */
    this.membership = membership;
    this.#host = host; this.#actions = actions; this.#docket = docket; this.#roster = roster; this.#localFacts = localFacts;
    /** @type {ActionHoldsEnv} */
    this.env = env && typeof env === "object" ? env : {};
    /** @type {(() => unknown) | null} */
    this.now = typeof now === "function" ? now : null;
  }

  /* R2, R3: docket's marks (its R27) and project-roster's scope (its R23), reached on the same host unless a test passes
     its own; a host on which one cannot be created answers null, and what it would have answered is a refusal. */
  /** @returns {ActionHoldsHost} @throws {TypeError} when the instance was made with no host */
  #hostOf() {
    if (!this.#host) throw new TypeError("action-holds: no host");
    return this.#host;
  }
  /** @returns {*} */
  get docket() {
    if (this.#docket === undefined || this.#docket === null) {
      try { this.#docket = docketOf(unstatedHost(this.#hostOf())); } catch { this.#docket = false; }
    }
    return this.#docket || null;
  }
  /* R1: `actions`' `actionRead`, which answers a pressure mark stated with an entry at `actionCorrespond` (on the entry's
     own bytes, `pressure_kind` and `pressure_note`; K2849). Reached on the same host unless a test passes its own. */
  /** @returns {*} */
  get actions() {
    if (this.#actions === undefined || this.#actions === null) {
      try { this.#actions = actionsOf(unstatedHost(this.#hostOf())); } catch { this.#actions = false; }
    }
    return this.#actions || null;
  }
  /** @returns {ProjectRoster | null} */
  get roster() {
    if (this.#roster === undefined || this.#roster === null) {
      try { this.#roster = projectRosterOf(this.#hostOf(), { record: this.record, membership: this.membership }); } catch { this.#roster = false; }
    }
    return this.#roster || null;
  }
  /* R18: the group's governing view (local-facts R12), reached on the same host unless a test passes its own. */
  /** @returns {LocalFacts | null} */
  get localFacts() {
    if (this.#localFacts === undefined || this.#localFacts === null) {
      try { this.#localFacts = localFactsOf(this.#hostOf(), { record: this.record, membership: this.membership }); } catch { this.#localFacts = false; }
    }
    return this.#localFacts || null;
  }

  /** @returns {void} @throws {Error} what the storage throws for a statement it cannot run */
  migrate() { migrateActionHolds(this.sql); }

  /** @param {string} q @param {...unknown} a @returns {HoldsSqlRow[]} */
  #rows(q, ...a) { return [...this.sql.exec(q, ...a)]; }
  /** @param {string} q @param {...unknown} a @returns {HoldsSqlRow | null} */
  #one(q, ...a) { for (const r of this.sql.exec(q, ...a)) return r; return null; }

  /* The instance clock: the injected clock, then `env.BIO_NOW_MS`, then the wall. */
  /** @returns {number} */
  #nowMs() {
    if (this.now) { const n = Number(this.now()); if (Number.isFinite(n) && n >= 0) return n; }
    const v = Number(this.env && this.env.BIO_NOW_MS);
    if (Number.isFinite(v) && v >= 0) return v;
    return Date.now();
  }
  /* An action's front matter, or null. `id` is left unstated: a caller's target is read here as given, which record-core's
     `readFile` states as a string. */
  #heldFm(id) {
    const f = this.record.readFile(id, "bundle.md");
    if (!f || !("text" in f) || typeof f.text !== "string") return null;
    const fm = parseFrontmatter(f.text).data;
    return fm && typeof fm === "object" ? fm : null;
  }
  /** @param {unknown} id @param {unknown} viewer @returns {HoldsSqlRow | null} record-core's `bundles` row, read as stored */
  #visibleAction(id, viewer) {
    const gate = viewerPredicate(viewer);
    return this.#one(`SELECT b.bundle_id, b.object_type, b.current_state FROM bundles b WHERE b.bundle_id=? AND (${gate.sql})`,
                     id, ...gate.args);
  }
  /* R2: the project of a bundle (record-core R34), or null for none or one that cannot be read. */
  /** @param {string} id @returns {string | null} */
  #projectOfBundle(id) {
    try { return this.record.bundleInfo(id)?.project ?? null; } catch { return null; }
  }

  /* ================================================================ R1: pressure marked on a received entry */

  /** R1: a pressure mark as given (`{kind, note}`, or its JSON), trimmed, or null when it is not one.
   *  @param {unknown} p @returns {PressureMark | null} */
  static #pressureOf(p) {
    const v = objectOf(p);
    if (!v) return null;
    return { kind: typeof v.kind === "string" ? v.kind.trim() : "", note: typeof v.note === "string" ? v.note.trim() : "",
             raw: typeof v.note === "string" ? v.note : "" };
  }

  /* R1 (K597 (1)), R12: the conditions on a pressure mark, at `actionPressure` and `pressureRecord` alike. Its codes are
     `action-grammar`'s rows (C-117.14–.16), which `actions`' `actionCorrespond` mints too. */
  /** @param {{who: string, mark?: PressureMark | null, direction?: unknown}} asked @returns {Refused | null} */
  #pressureRefusal({ who, mark, direction }) {
    /* DEC-49 REGION is-pressure */
    if (!who || isMachineIdentity(who))
      return refuse("MACHINE_CANNOT_MARK_PRESSURE", localize("action-holds.index.marking_pressure_directed_at_the", "marking pressure directed at the team is a member's judgement; a machine credential may not mark it. Nothing was written."));
    if (!mark || !PRESSURE_KINDS.includes(mark.kind) || !mark.note || mark.note.length > NOTE_MAX || /["\\\r\n]/.test(mark.raw))
      return refuse("PRESSURE_REFUSED", localize("action-holds.index.a_pressure_mark_is_kind_note", "a pressure mark is {kind, note}: kind one of {kinds}, the note 1 to {max} characters with no quote, backslash or line break. Nothing was written.", { kinds: PRESSURE_KINDS.join(", "), max: NOTE_MAX }),
        { legal: PRESSURE_KINDS, max: NOTE_MAX });
    if (direction !== "received")
      return refuse("PRESSURE_NOT_RECEIVED", localize("action-holds.index.pressure_is_marked_on_a", "pressure is marked on a received entry; this one is {v1}. Nothing was written.", { v1: String(direction || localize("action-holds.index.not_one", "not one")) }));
    /* END DEC-49 REGION is-pressure */
    return null;
  }

  /** R1: `actionPressure` marks pressure on a received entry already recorded, in this module's own table; the entry
   *  is never rewritten (`actions` R34).
   *  @param {PressureArgs} [args] @returns {PressureMarked | HoldsRefusal} */
  actionPressure({ target, ord = null, pressure = null, viewer = null, author = null } = {}) {
    const who = String(author ?? "").trim();
    const mark = ActionHolds.#pressureOf(pressure);
    if (!who || isMachineIdentity(who)) { const machine = this.#pressureRefusal({ who }); if (machine) return machine; }
    if (!target) return { ok: false, reason: "NO_TARGET", detail: localize("action-holds.index.one_action_at_a_time_pass", "one action at a time: pass target=<action id>") };
    const shape = this.#pressureRefusal({ who, mark, direction: "received" });
    if (shape) return { ...shape, target };
    /* a mark that is none is refused just above (`PRESSURE_REFUSED`), so this never throws */
    if (!mark) throw new TypeError("action-holds: no pressure mark");
    const b = this.#visibleAction(target, viewer);
    if (!b) return { ok: false, reason: "NO_SUCH_BUNDLE", target };
    if (normalizeType(b.object_type) !== "action")
      return { ok: false, reason: "NOT_AN_ACTION", target, object_type: b.object_type };
    const fm = this.#heldFm(target) || {};
    const ledger = Array.isArray(fm.correspondence) ? fm.correspondence : [];
    const n = positionOf(ord);
    const entry = Number.isInteger(n) ? ledger[n] : undefined;
    /* DEC-49 REGION is-pressure-entry */
    /* R21 (T51; K4206; P8): an absent `ord` is refused naming it; a position no entry stands at is the same code without it. */
    if (!entry || typeof entry !== "object")
      return refuse("PRESSURE_NO_ENTRY", localize("action-holds.index.no_correspondence_entry_stands_at", "no correspondence entry stands at that position. Nothing was written."),
        { target, ord: ord ?? null, entries: ledger.length, ...(given(ord) ? {} : { field: "ord" }) });
    /* END DEC-49 REGION is-pressure-entry */
    const fields = Array.isArray(entry) ? null : entry;
    const notReceived = this.#pressureRefusal({ who, mark, direction: fields ? fields.direction : undefined });
    if (notReceived) return { ...notReceived, target, ord: n };
    /* DEC-49 REGION is-pressure-marked */
    if (this.#one(`SELECT ord FROM action_pressure WHERE bundle_id=? AND ord=?`, target, n) || (fields ? fields.pressure_kind : undefined) !== undefined)
      return refuse("PRESSURE_MARKED", localize("action-holds.index.that_entry_is_already_marked", "that entry is already marked as pressure, and a mark is never rewritten. Nothing was written."), { target, ord: n });
    /* END DEC-49 REGION is-pressure-marked */
    const at = stampInstant("second", this.#nowMs());
    this.sql.exec(`INSERT INTO action_pressure (bundle_id, ord, kind, note, marked_by, at) VALUES (?,?,?,?,?,?)`,
      target, n, mark.kind, mark.note, who, at);
    return { ok: true, target, ord: n, pressure: { kind: mark.kind, note: mark.note }, by: who, at, weight: "single" };
  }

  /* ================================================================ R2: places and what prompted a hold */

  /* R2 (T45; Actions D10): the place a call names: an action (`{target}`), an entry of one (`{target, ord}`), or a project
     (`{project}`, or `{case}`, naming its owning project). Answers `{place}` (`kind` `entry`, `action` or `project`;
     `bundle` and `ord` as stored) or the refusal: `NO_TARGET` when nothing names one, `HOLD_PLACE_REFUSED` when more than
     one does or a position that is no whole number is given (`shapeOnly` stops there: R2 asks the rest later); then
     each place's own sight: `NO_SUCH_BUNDLE`, `NOT_AN_ACTION` and `HOLD_PLACE_REFUSED` for a position at which no entry
     stands, or for a project the answer to one the author may not name (R2's named projects'). */
  /** @param {PlaceAsked} asked @returns {PlaceFound} */
  #placeOf({ target = null, ord = null, project = null, caseId = null, docketEntry = null, pressureRef = null, viewer = null, shapeOnly = false }) {
    const names = [given(target), given(project), given(caseId), given(docketEntry), given(pressureRef)].filter(Boolean).length;
    if (!names) return { refusal: { ok: false, reason: "NO_TARGET", detail: localize("action-holds.index.a_hold_is_placed_at_one", "a hold is placed at one place: pass target=<action id> (and ord=<entry position> for one entry), or project=<project id>") } };
    const hasOrd = given(ord);
    const n = hasOrd ? positionOf(ord) : null;
    /* DEC-49 REGION is-hold-place */
    if (names > 1 || (hasOrd && (!given(target) || !Number.isInteger(n))))
      return { refusal: refuse("HOLD_PLACE_REFUSED", localize("action-holds.index.a_hold_is_placed_at_exactly", "a hold is placed at exactly one place: an action, an entry of one by its position (a whole number from zero), or a project. Nothing was written.")) };
    /* END DEC-49 REGION is-hold-place */
    if (shapeOnly) return { place: null };
    if (given(target)) {
      const id = str(String(target));
      const b = this.#visibleAction(id, viewer);
      if (!b) return { refusal: { ok: false, reason: "NO_SUCH_BUNDLE", target: id } };
      if (normalizeType(b.object_type) !== "action")
        return { refusal: { ok: false, reason: "NOT_AN_ACTION", target: id, object_type: b.object_type } };
      /* `n` is null exactly when no position is given */
      if (n === null) return { place: { kind: "action", bundle: id, ord: WHOLE, target: id } };
      const ledger = (this.#heldFm(id) || {}).correspondence;
      /* DEC-49 REGION is-hold-place */
      if (!Array.isArray(ledger) || !ledger[n] || typeof ledger[n] !== "object")
        return { refusal: refuse("HOLD_PLACE_REFUSED", localize("action-holds.index.no_correspondence_entry_of_that", "no correspondence entry of that action stands at that position, so no hold can be placed on it. Nothing was written."), { target: id, ord: n }) };
      /* END DEC-49 REGION is-hold-place */
      return { place: { kind: "entry", bundle: id, ord: n, target: id } };
    }
    if (given(docketEntry)) {
      /* R19: a docket `legal` mark's place is its case's project, read through `docket.docketPressureOf` (its R27), which
         answers an entry the viewer may not see as an absent one. */
      const e = str(String(docketEntry));
      const d = this.docket;
      let r = null;
      try { r = d ? d.docketPressureOf({ entry: e, viewer }) : null; } catch { r = null; }
      if (!r) return { refusal: { ok: false, reason: "DOCKET_UNREADABLE", detail: localize("action-holds.index.the_dockets_marks_could_not", "the docket's marks could not be read, so whether that entry is marked cannot be said. Nothing was written.") } };
      if (r.ok === false) return { refusal: r };
      if (r.kind !== "legal" || typeof r.project !== "string" || !this.#mayName(r.project, viewer))
        return { refusal: refuse("HOLD_PLACE_REFUSED", localize("action-holds.index.that_docket_entry_carries_no", "that docket entry carries no legal-pressure mark you can see, so it is no place for a hold. Nothing was written."), { docket_entry: e }) };
      return { place: { kind: "project", bundle: r.project, ord: WHOLE, project: r.project, docket_entry: e } };
    }
    if (given(pressureRef)) {
      /* R2 (T51; SCREENS-ACTION J36): a pressure record's place is its project; an absent record, a malformed name and a
         project the viewer does not see at FULL are answered alike. */
      const ref = str(String(pressureRef)), m = PRESSURE_REF_RE.exec(ref);
      const known = m && this.#seesFull(group(m, 1), viewer) && this.#one(`SELECT seq FROM pressure_records WHERE bundle_id=? AND seq=?`, group(m, 1), Number(m[2]));
      /* `known` holds only where `m` does */
      if (!known || !m) return { refusal: noSuchProject(m ? m[1] : ref) };
      return { place: { kind: "project", bundle: group(m, 1), ord: WHOLE, project: group(m, 1), pressure: ref } };
    }
    if (given(caseId)) {
      const c = str(String(caseId));
      /** @type {HoldsSqlRow | null} publication's `cases` row, as stored */
      let row = null;
      try { row = this.#one(`SELECT project_id FROM cases WHERE case_id=?`, c); } catch { row = null; }
      const p = row && typeof row.project_id === "string" ? row.project_id : null;
      if (!p || !this.#mayName(p, viewer)) return { refusal: noSuchProject(c) };
      return { place: { kind: "project", bundle: p, ord: WHOLE, project: p, case: c } };
    }
    const p = str(String(project));
    if (!PROJECT_ID_RE.test(p)) return { refusal: noSuchProject(p) };
    const seen = this.#projectSeen(p, viewer);
    if (seen) return { refusal: seen };
    return { place: { kind: "project", bundle: p, ord: WHOLE, project: p } };
  }

  /* R2: null when the viewer may name `project`, else the answer membership gives (its R77, R78): `existenceAct`, then
     `noSuchProject`. */
  /** @param {string} project @param {unknown} viewer @returns {HoldsRefusal | null} */
  #projectSeen(project, viewer) {
    if (this.#mayName(project, viewer)) return null;
    /** @type {ExistenceRefusal<string> | null} */
    let existence = null;
    try { existence = this.membership.existenceAct(project, viewer); } catch { existence = null; }
    return existence || noSuchProject(project);
  }

  /* R2: a place as answers state it. */
  /** @param {Place} place @returns {PlaceKeys} */
  static #placeKeys(place) {
    if (place.kind === "project")
      return { project: place.project, ...(place.case ? { case: place.case } : {}), ...(place.docket_entry ? { docket_entry: place.docket_entry } : {}), ...(place.pressure ? { pressure: place.pressure } : {}) };
    return { target: place.target, ord: place.kind === "entry" ? place.ord : null };
  }

  /* R2 (T45): what prompted a hold, `from`, read against the place: `{mark: {target, ord}}` (a pressure mark on that
     entry, or on an entry of that action), `{pressure: "<project>#pressure/<n>"}` (a pressure record of that project),
     `{docket_entry}` (a docket mark of kind `legal` on an entry of a case of that project, read through
     `docket.docketPressureOf` as the author), `{counsel_matter: <project>}` (that project, whose scope is
     `counsel_matter`). Answers `{from: {kind, ref}}` (null when none is given) or the refusal `HOLD_FROM_REFUSED`; a
     docket that cannot be read answers its own refusal. */
  /** @param {unknown} from @param {Place} place @param {unknown} viewer @returns {FromFound} */
  #fromOf(from, place, viewer) {
    if (!given(from)) return { from: null };
    const f = objectOf(from);
    const keys = f ? Object.keys(f) : [];
    const k0 = keys[0];
    /* Object.keys names no undefined key, and `kind` is named only where `f` is an object */
    const kind = keys.length === 1 && k0 !== undefined && HOLD_FROM_KINDS.includes(k0) ? k0 : null;
    const v = f && kind ? f[kind] : null;
    /** @type {() => {refusal: HoldsRefusal}} */
    const no = () => ({ refusal: refuse("HOLD_FROM_REFUSED", localize("action-holds.index.what_prompted_a_hold_is", "what prompted a hold is a pressure mark, a pressure record, a docket entry marked as legal pressure, or a counsel matter, standing at the place the hold is placed; this names none you can see there. Nothing was written."), { from: kind ? { [kind]: v } : null }) });
    /* DEC-49 REGION is-hold-from */
    if (kind === "mark") {
      const m = objectOf(v);
      const t = m ? str(String(m.target ?? "")) : "", n = m ? positionOf(m.ord) : NaN;
      if (!t || !Number.isInteger(n) || place.kind === "project" || t !== place.bundle || (place.kind === "entry" && n !== place.ord)
          || !this.#marks({ action: t, viewer }).some((m) => m.ord === n)) return no();
      return { from: { kind, ref: `${t}#${n}` } };
    }
    if (kind === "pressure") {
      const ref = str(String(v ?? "")), m = PRESSURE_REF_RE.exec(ref);
      if (!m || place.kind !== "project" || m[1] !== place.project
          || !this.#one(`SELECT seq FROM pressure_records WHERE bundle_id=? AND seq=?`, m[1], Number(m[2]))) return no();
      return { from: { kind, ref } };
    }
    if (kind === "docket_entry") {
      const e = str(String(v ?? ""));
      if (!e || place.kind !== "project") return no();
      const d = this.docket;
      let r = null;
      try { r = d ? d.docketPressureOf({ entry: e, viewer }) : null; } catch { r = null; }
      if (!r) return { refusal: { ok: false, reason: "DOCKET_UNREADABLE", detail: localize("action-holds.index.the_dockets_marks_could_not", "the docket's marks could not be read, so whether that entry is marked cannot be said. Nothing was written.") } };
      if (r.ok === false && r.reason === "DOCKET_UNREADABLE") return { refusal: r };
      if (r.ok === false || r.kind !== "legal" || r.project !== place.project) return no();
      return { from: { kind, ref: e } };
    }
    if (kind === "counsel_matter") {
      const p = str(String(v ?? ""));
      /** @type {string | null} */
      let scope = null;
      try { scope = this.roster ? this.roster.projectScope(p).scope : null; } catch { scope = null; }
      if (!p || place.kind !== "project" || p !== place.project || scope !== "counsel_matter") return no();
      return { from: { kind, ref: p } };
    }
    /* END DEC-49 REGION is-hold-from */
    return no();
  }

  /* R2: a stored `from` as answers state it. */
  /** @param {StoredFrom} stored @returns {FromAnswer | null} */
  static #fromAnswer(stored) {
    if (!stored.from_kind) return null;
    const kind = stored.from_kind, ref = stored.from_ref;
    if (kind === "mark") { const i = ref.lastIndexOf("#"); return { mark: { target: ref.slice(0, i), ord: Number(ref.slice(i + 1)) } }; }
    return { [kind]: ref };
  }

  /* ================================================================ R2, R5, R6: the hold acts */

  /** R2 (K899 (7), DEC-61, DEC-113; N-A19; T45, Actions D10): a member states a litigation hold `in_place` at a place (an
   *  action, an entry of one, or a project), with a reason, what prompted it (`from`) and the projects it records (the
   *  place's own, filled in here, and those named). Each statement is appended to this module's own tables and never
   *  rewritten; the latest at a place is its hold. While it stands, no material of a project it covers, nor the action,
   *  is purged (R9). The same body runs `actionHoldRelease` (R5) and `holdReleasePreview` (R6) under `HOLD_MODE`, so each
   *  hold refusal is minted at the one region its row names (C-149).
   *  @param {HoldArgs} [args] @returns {HoldAnswer} */
  actionHold({ target = null, ord = null, project = null, case: caseId = null, from = null, hold = null, reason = null,
               projects = null, viewer = null, author = null, [HOLD_MODE]: mode = "hold" } = {}) {
    const who = String(author ?? "").trim();
    const preview = mode === "preview", release = mode === "release";
    const h = release ? "released" : typeof hold === "string" ? hold.trim() : "";
    const why = typeof reason === "string" ? reason.trim() : "";
    /* DEC-49 REGION is-hold */
    const machine = !preview && (!who || isMachineIdentity(who))
      ? refuse("MACHINE_CANNOT_SET_HOLD", localize("action-holds.index.saying_whether_a_litigation_hold", "saying whether a litigation hold is in place is a member's judgement; a machine credential may not state it. Nothing was written.")) : null;
    const shape = !preview && (!HOLD_STATES.includes(h) || !why || why.length > NOTE_MAX || /["\\\r\n]/.test(why))
      ? refuse("HOLD_REFUSED", localize("action-holds.index.a_litigation_hold_is_one", "a litigation hold is one of {states}, with a reason of 1 to {max} characters and no quote, backslash or line break. Nothing was written.", { states: HOLD_STATES.join(", "), max: NOTE_MAX }), { legal: HOLD_STATES, max: NOTE_MAX })
      : null;
    /* END DEC-49 REGION is-hold */
    if (machine) return machine;
    const names = { target, ord, project, caseId, docketEntry: null, pressureRef: null, viewer, shapeOnly: false };
    const shaped = this.#placeOf({ ...names, shapeOnly: true });
    if ("refusal" in shaped) return shaped.refusal;
    /* DEC-49 REGION is-hold-release-own-act */
    if (mode === "hold" && h === "released")
      return refuse("HOLD_RELEASE_IS_ITS_OWN_ACT", localize("action-holds.index.a_hold_is_released_by", "a hold is released by its own act, op=actionholdrelease, which states what the release restarts. Nothing was written."), { target });
    /* END DEC-49 REGION is-hold-release-own-act */
    if (shape) return { ...shape, ...(target ? { target } : {}) };
    /** @type {string[]} */
    let named = [];
    if (mode === "hold") {
      const p = this.#holdProjects(projects, false);
      if (!p.ok) return { ...p, ...(target ? { target } : {}) };
      named = p.projects;
    }
    const at0 = this.#placeOf(names);
    if ("refusal" in at0) return at0.refusal;
    const place = at0.place;
    /* only a shape-only ask answers no place, so this never throws */
    if (!place) throw new TypeError("action-holds: no place");
    const where = ActionHolds.#placeKeys(place);
    const latest = /** @type {LatestRow | null} this module's own row */ (storedRow("action_holds", this.sql, `SELECT seq, hold FROM action_holds WHERE bundle_id=? AND ord=? ORDER BY seq DESC LIMIT 1`,
      place.bundle, place.ord));
    if (preview) {
      /* R6 (T51): the placing act's `from` locates the place; one naming none the viewer sees there is refused. */
      const located = this.#fromOf(from, place, viewer);
      if ("refusal" in located) return located.refusal;
      const all = this.#restarts(place.bundle, place.ord);
      const seen = all.filter((p) => this.#mayName(p, viewer));
      return { ok: true, ...where, hold: latest ? latest.hold : null, restarts: seen, out_of_view: seen.length < all.length };
    }
    /* DEC-49 REGION is-hold-already-released */
    if (release && latest && latest.hold === "released")
      return refuse("HOLD_ALREADY_RELEASED", localize("action-holds.index.this_places_hold_is_already", "this place's hold is already released; a release ends a hold in place. Nothing was written."), where);
    /* END DEC-49 REGION is-hold-already-released */
    /* R2: the first named project the author may not name answers as membership answers it (its R77, R78). */
    for (const p of named) {
      const seen = this.#projectSeen(p, viewer);
      if (seen) return seen;
    }
    /* R5 (T51): a release takes `from` as the placing act names it; it locates the place and is kept with the statement. */
    const prompted = this.#fromOf(from, place, viewer);
    if ("refusal" in prompted) return prompted.refusal;
    const at = stampInstant("second", this.#nowMs());
    /* R5: `restarted` is what R6 would answer at this instant, whatever the author sees, read and written in one
       transaction with the statement, so no hold lands between the read and the write. */
    const written = this.record.transact(() => {
      const seq = /** @type {NextSeqRow} the one row an aggregate answers */ (storedRow("action_holds", this.sql, `SELECT COALESCE(MAX(seq), 0) + 1 AS n FROM action_holds WHERE bundle_id=? AND ord=?`,
        place.bundle, place.ord)).n;
      /** @type {string[]} */
      let list;
      if (release) list = this.#restarts(place.bundle, place.ord);
      else {
        const own = place.kind === "project" ? place.project : this.#projectOfBundle(place.bundle);
        list = [...new Set([...(own ? [own] : []), ...named])];
      }
      this.sql.exec(`INSERT INTO action_holds (bundle_id, ord, seq, hold, reason, stated_by, at, from_kind, from_ref)
        VALUES (?,?,?,?,?,?,?,?,?)`, place.bundle, place.ord, seq, h, why, who, at,
        prompted.from ? prompted.from.kind : null, prompted.from ? prompted.from.ref : null);
      for (const p of list)
        this.sql.exec(`INSERT INTO action_hold_projects (bundle_id, ord, seq, project) VALUES (?,?,?,?)`,
          place.bundle, place.ord, seq, p);
      return { ok: true, list };
    });
    if (release)
      return { ok: true, ...where, hold: "released", reason: why, by: who, at,
               ...(prompted.from ? { from: ActionHolds.#fromAnswer({ from_kind: prompted.from.kind, from_ref: prompted.from.ref }) } : {}),
               restarted: written.list.filter((p) => this.#mayName(p, viewer)) };
    return { ok: true, ...where, hold: h, reason: why, by: who, at,
             ...(prompted.from ? { from: ActionHolds.#fromAnswer({ from_kind: prompted.from.kind, from_ref: prompted.from.ref }) } : {}),
             projects: [...this.#covered(place.bundle, place.ord)].sort().filter((p) => this.#mayName(p, viewer)) };
  }

  /** R5 (DEC-113; K1134 (3)): a member states `released` at a place, recording what it restarted.
   *  @param {HoldReleaseArgs} [args] @returns {HoldAnswer} */
  actionHoldRelease({ target = null, ord = null, project = null, case: caseId = null, from = null, reason = null, viewer = null,
                      author = null } = {}) {
    return this.actionHold({ target, ord, project, case: caseId, from, reason, viewer, author, [HOLD_MODE]: "release" });
  }

  /** R6 (DEC-113): what releasing a place's hold would restart, before any member releases it. Writes nothing.
   *  @param {HoldPreviewArgs} [args] @returns {HoldAnswer} */
  holdReleasePreview({ target = null, ord = null, project = null, case: caseId = null, from = null, viewer = null } = {}) {
    return this.actionHold({ target, ord, project, case: caseId, from, viewer, [HOLD_MODE]: "preview" });
  }

  /* R2, R7 (C-149.4): a list of project ids, given as a list, its JSON, or ids separated by commas. At R2 (`exact`
     false) absent is none, repeats are one, and at most 50 distinct; at R7 (`exact` true) 1 to 50, each once. */
  /** @param {unknown} value @param {boolean} exact @returns {{ok: true, projects: string[]} | HoldsRefusal} */
  #holdProjects(value, exact) {
    /** @type {unknown} */
    let list = value;
    if (typeof list === "string") {
      const t = list.trim();
      if (t.startsWith("[")) { try { list = JSON.parse(t); } catch { list = null; } }
      else list = t ? t.split(",").map((x) => x.trim()) : [];
    }
    const absent = value === null || value === undefined || (typeof value === "string" && !value.trim());
    /** @type {unknown[] | null} */
    const ids = Array.isArray(list) ? list : null;
    /* read only where `ids` is a list */
    const distinct = new Set(ids ?? []);
    /* DEC-49 REGION is-hold-projects */
    if ((!absent || exact) && (!ids || ids.some((x) => typeof x !== "string" || !PROJECT_ID_RE.test(x))
        || distinct.size > HOLD_PROJECTS_MAX || (exact && (!ids.length || distinct.size !== ids.length))))
      return refuse("HOLD_PROJECTS_REFUSED", exact
        ? localize("action-holds.index.projects_is_a_list_of_1", "projects is a list of 1 to {max} distinct project ids (PROJ-…), each named once. Nothing was read.", { max: HOLD_PROJECTS_MAX })
        : localize("action-holds.index.projects_is_a_list_of_at", "projects is a list of at most {max} distinct project ids (PROJ-…). Nothing was written.", { max: HOLD_PROJECTS_MAX }),
        { max: HOLD_PROJECTS_MAX });
    /* END DEC-49 REGION is-hold-projects */
    /* every member is a project id here (checked above) */
    return { ok: true, projects: absent ? [] : [...distinct].filter((x) => typeof x === "string") };
  }

  /* R2 (D54; K2484): whether the viewer may name a project here: she sees it at FULL, or, as an administrator neither
     invited nor joined, a HIDDEN project at EXISTENCE (membership R44, R85's `visibilityOf`), which reaches its id and
     hold state and never its contents. A discoverable project's EXISTENCE names nothing. Anything else, a failure
     included, is not. */
  /** @param {unknown} project @param {unknown} viewer @returns {boolean} */
  #mayName(project, viewer) {
    try {
      const sight = this.membership.sight(project, viewer);
      if (sight === "full") return true;
      return sight === "existence" && this.membership.visibilityOf(project) === "hidden";
    } catch { return false; }
  }
  /* R3, R12: whether the viewer sees a project at FULL (a project's pressure is its contents). */
  /** @param {unknown} project @param {unknown} viewer @returns {boolean} */
  #seesFull(project, viewer) {
    try { return this.membership.sight(project, viewer) === "full"; } catch { return false; }
  }

  /* R2: every `in_place` statement of a hold still in place (no `released` statement after it at its place), one row per
     project it records (`project` null for a statement recording none). Throws when the tables cannot be read. */
  /** @returns {StandingRow[]} */
  #standing() {
    return /** @type {StandingRow[]} this module's own rows */ (storedRows("action_holds", this.sql, `SELECT h.bundle_id, h.ord, h.seq, h.stated_by, h.at, p.project FROM action_holds h
      LEFT JOIN action_hold_projects p ON p.bundle_id = h.bundle_id AND p.ord = h.ord AND p.seq = h.seq
      WHERE h.hold = 'in_place' AND NOT EXISTS (SELECT 1 FROM action_holds r WHERE r.bundle_id = h.bundle_id
        AND r.ord = h.ord AND r.seq > h.seq AND r.hold = 'released')
      ORDER BY h.at, h.bundle_id, h.ord, h.seq, p.project`));
  }

  /* R2: the projects a place's hold covers now (none unless it is in place). */
  /** @param {string} id @param {number} ord @returns {Set<string>} */
  #covered(id, ord) {
    /** @type {Set<string>} */
    const covered = new Set();
    for (const r of this.#standing()) if (r.bundle_id === id && r.ord === ord && r.project) covered.add(r.project);
    return covered;
  }

  /* R5, R6: the projects a place's hold covers that no other hold in place covers, sorted, whatever the viewer. */
  /** @param {string} id @param {number} ord @returns {string[]} */
  #restarts(id, ord) {
    const rows = this.#standing();
    const mine = new Set(/** @type {string[]} */ ([])), others = new Set(/** @type {string[]} */ ([]));
    for (const r of rows) if (r.project) (r.bundle_id === id && r.ord === ord ? mine : others).add(r.project);
    return [...mine].filter((p) => !others.has(p)).sort();
  }

  /* ================================================================ R2: the holds at a place, and R7, R10 */

  /* R2: a place's hold statements, oldest first, each with those of its projects the viewer may name (an `in_place`
     statement's `projects`, a release's `restarted`) and its `from`, and its current hold (the latest; null while none). */
  /** @param {string} id @param {number} ord @param {unknown} viewer @returns {{holds: HoldStatement[], hold: string | null}} */
  #holdsAt(id, ord, viewer) {
    const holds = /** @type {HoldStatementRow[]} this module's own rows */ (storedRows("action_holds", this.sql, `SELECT seq, hold, reason, stated_by, at, from_kind, from_ref FROM action_holds
      WHERE bundle_id=? AND ord=? ORDER BY seq`, id, ord)).map((h) => {
      const projects = /** @type {ProjectRow[]} this module's own rows */ (storedRows("action_hold_projects", this.sql, `SELECT project FROM action_hold_projects WHERE bundle_id=? AND ord=? AND seq=?
        ORDER BY project`, id, ord, h.seq)).map((p) => p.project).filter((p) => this.#mayName(p, viewer));
      const from = ActionHolds.#fromAnswer(h);
      return { seq: h.seq, hold: h.hold, reason: h.reason, by: h.stated_by, at: h.at, ...(from ? { from } : {}),
               ...(h.hold === "released" ? { restarted: projects } : { projects }) };
    });
    const last = holds[holds.length - 1];
    return { holds, hold: last ? last.hold : null };
  }

  /** R2 (T45): a place's hold statements, oldest first (as `actions` R25's read showed a legal mark's), its current
   *  `hold`, and the hold notices recorded for it (R11: when, how and how held; never a recipient). The place's own
   *  refusals answer an absent or invisible one. Writes nothing.
   *  @param {HoldsOfArgs} [args] @returns {HoldsOfAnswer | HoldsRefusal} */
  holdsOf({ target = null, ord = null, project = null, case: caseId = null, docket_entry: docketEntry = null, pressure = null, viewer = null } = {}) {
    const at = this.#placeOf({ target, ord, project, caseId, docketEntry, pressureRef: pressure, viewer, shapeOnly: false });
    if ("refusal" in at) return withRow(at.refusal);
    const { place } = at;
    /* only a shape-only ask answers no place, so this never throws */
    if (!place) throw new TypeError("action-holds: no place");
    const notices = /** @type {NoticeRow[]} this module's own rows */ (storedRows("hold_notices", this.sql, `SELECT seq, sent_on, medium, artifact_sha, account, recorded_by, recorded_at FROM hold_notices
      WHERE bundle_id=? AND ord=? ORDER BY seq`, place.bundle, place.ord)).map(/** @returns {HoldNotice} */ (n) => ({
      seq: n.seq, at: n.sent_on, medium: n.medium ?? null, held_as: n.artifact_sha ? "capture" : "testimony",
      ...(n.artifact_sha ? { artifact_sha: n.artifact_sha } : { account: n.account }), by: n.recorded_by, recorded_at: n.recorded_at }));
    return { ok: true, ...ActionHolds.#placeKeys(place), ...this.#holdsAt(place.bundle, place.ord, viewer), notices };
  }

  /** R22 (T51; SCREENS-ACTION J36): every place at which a hold has been stated that the viewer may see (an action she sees,
   *  a project she may name), in (place id, position) order, each with its latest `hold`, who stated it, when and why,
   *  `from` (what prompted the statements there, oldest first) and the `projects` the hold covers now that she may name.
   *  At most 500 per page; `cursor` is `<id>#<position>` (-1 for a whole action or a project) when `truncated`. A place she
   *  may not see is absent (R13). Writes nothing.
   *  @param {PageArgs} [args] @returns {HoldsPlacedAnswer} */
  holdsPlaced({ after = null, limit = null, viewer = null } = {}) {
    const max = clampLimit(limit, HOLDS_DUE_MAX, HOLDS_DUE_MAX);
    const cur = after === null || after === undefined || after === "" ? null : /^(.+)#(-?\d+)$/.exec(String(after));
    /** @type {[string, number] | null} */
    const seek = cur ? [group(cur, 1), Number(cur[2])] : after ? [String(after), Number.MAX_SAFE_INTEGER] : null;
    const places = /** @type {PlacedRow[]} this module's own rows, with record-core's `object_type` as stored */ (storedRows("action_holds", this.sql, `SELECT h.bundle_id, h.ord, b.object_type AS t FROM action_holds h JOIN bundles b ON b.bundle_id = h.bundle_id
      GROUP BY h.bundle_id, h.ord ORDER BY h.bundle_id, h.ord`));
    /** @type {(PlacedItem & {_key: string})[]} */
    const items = [];
    let truncated = false;
    for (const p of places) {
      if (seek && !(p.bundle_id > seek[0] || (p.bundle_id === seek[0] && p.ord > seek[1]))) continue;
      const seen = p.t === "project" ? this.#mayName(p.bundle_id, viewer) : !!this.#visibleAction(p.bundle_id, viewer);
      if (!seen) continue;
      if (items.length === max) { truncated = true; break; }
      const { holds } = this.#holdsAt(p.bundle_id, p.ord, viewer);
      const last = holds[holds.length - 1];
      /* a place is listed only where a statement stands, so this never continues */
      if (!last) continue;
      items.push({ place: p.t === "project" ? { project: p.bundle_id } : { target: p.bundle_id, ord: p.ord === WHOLE ? null : p.ord },
        hold: last.hold, by: last.by, at: last.at, reason: last.reason, from: holds.flatMap((x) => (x.from ? [x.from] : [])),
        projects: [...this.#covered(p.bundle_id, p.ord)].sort().filter((x) => this.#mayName(x, viewer)),
        _key: `${p.bundle_id}#${p.ord}` });
    }
    const tail = truncated ? items[items.length - 1] : null;
    return { ok: true, items: items.map(({ _key, ...x }) => x), limit: max, truncated, cursor: tail ? tail._key : null };
  }

  /** R7 (DEC-113): for each of 1 to 50 projects, whether a hold in place covers it: `held: true` with the `at` and `by`
   *  of the earliest such statement, `false`, or `null` for a project absent or one the viewer may not name (R2). A read
   *  it cannot complete is a refusal, never `false`. Names no action, entry or reason. Writes nothing.
   *  @param {ProjectHoldsArgs} [args] @returns {ProjectHoldsAnswer | HoldsRefusal} */
  projectHolds({ projects = null, viewer = null } = {}) {
    const asked = this.#holdProjects(projects, true);
    if (!asked.ok) return asked;
    /** @type {StandingRow[]} */
    let rows;
    try { rows = this.#standing(); } catch {
      return { ok: false, reason: "HOLDS_UNREADABLE", detail: localize("action-holds.index.the_litigation_holds_could_not", "the litigation holds could not be read, so whether these projects are held cannot be said. Ask again.") };
    }
    const earliest = new Map(/** @type {Array<[string, StandingRow]>} */ ([]));
    for (const r of rows) if (r.project && !earliest.has(r.project)) earliest.set(r.project, r);
    return { ok: true, projects: asked.projects.map(/** @returns {ProjectHoldState} */ (p) => {
      if (!this.#mayName(p, viewer)) return { project: p, held: null };
      const e = earliest.get(p);
      return e ? { project: p, held: true, since: e.at, recorded_by: e.stated_by } : { project: p, held: false };
    }) };
  }

  /** R10 (K1830; ratification R45): R7's answer for one project, read as the plane (whatever the viewer): `{held:
   *  true, since, recorded_by}` (the earliest `in_place` statement, among holds still in place, recording it) or
   *  `{held: false}` after reading every hold; `null` when the read cannot complete (no project named, or the holds
   *  unreadable). Names no action, entry or reason. Writes nothing; never throws.
   *  @param {{readonly project?: unknown} | null} [args] @returns {ProjectHeld | null} */
  holdsOn(args = {}) {
    try {
      const p = args && typeof args.project === "string" ? args.project.trim() : "";
      if (!p) return null;
      const e = this.#standing().find((r) => r.project === p);
      return e ? { held: true, since: e.at, recorded_by: e.stated_by } : { held: false };
    } catch { return null; }
  }

  /** R8 (DEC-113; for `queue-producers` R29): every `released` statement that ended a hold in place, at a place the
   *  viewer may see (an action she sees, or a project she may name, R2), with the hold's placers and the projects it
   *  restarted that the viewer may name; at most 500 per page in (place, position, sequence) order. `cursor` is the last
   *  answered, `<action or project>#<position>#<sequence>` (position -1 for a whole action or a project), when
   *  `truncated`, else null; `after` is a cursor or a place's id, read as after all that place's statements.
   *  @param {PageArgs} [args] @returns {HoldsReleasedAnswer} */
  holdsReleased({ after = null, limit = null, viewer = null } = {}) {
    const max = clampLimit(limit, HOLDS_RELEASED_MAX, HOLDS_RELEASED_MAX);
    const gate = viewerPredicate(viewer);
    const from = after === null || after === undefined || after === "" ? null : String(after);
    const at = from ? /^(.+)#(-?\d+)#(\d+)$/.exec(from) : null;
    /** @type {[string, number, number] | null} */
    let seek = at ? [group(at, 1), Number(at[2]), Number(at[3])] : from ? [from, Number.MAX_SAFE_INTEGER, 0] : null;
    /** @type {(ReleasedItem & {_key: string})[]} */
    const items = [];
    let truncated = false;
    for (;;) {
      const s = seek ? { sql: "AND (r.bundle_id > ? OR (r.bundle_id = ? AND (r.ord > ? OR (r.ord = ? AND r.seq > ?))))",
                         args: [seek[0], seek[0], seek[1], seek[1], seek[2]] } : { sql: "", args: [] };
      const rows = /** @type {ReleasedRow[]} this module's own rows, with record-core's `object_type` as stored */ (storedRows("action_holds", this.sql, `SELECT r.bundle_id, r.ord, r.seq, r.reason, r.stated_by, r.at, b.object_type AS t FROM action_holds r
        JOIN bundles b ON b.bundle_id = r.bundle_id
        WHERE r.hold = 'released' AND ((b.object_type = 'action' AND (${gate.sql})) OR b.object_type = 'project') ${s.sql}
          AND (SELECT p.hold FROM action_holds p WHERE p.bundle_id = r.bundle_id AND p.ord = r.ord AND p.seq < r.seq
               ORDER BY p.seq DESC LIMIT 1) = 'in_place'
        ORDER BY r.bundle_id, r.ord, r.seq LIMIT ?`, ...gate.args, ...s.args, max + 1));
      for (const r of rows) {
        seek = [r.bundle_id, r.ord, r.seq];
        if (r.t === "project" && !this.#mayName(r.bundle_id, viewer)) continue;
        if (items.length === max) { truncated = true; break; }
        items.push({
          ...(r.t === "project" ? { project: r.bundle_id } : { action: r.bundle_id, ord: r.ord === WHOLE ? null : r.ord }),
          seq: r.seq, released_by: r.stated_by, released_at: r.at, reason: r.reason,
          placers: /** @type {PlacerRow[]} this module's own rows */ (storedRows("action_holds", this.sql, `SELECT stated_by FROM action_holds WHERE bundle_id = ? AND ord = ? AND seq < ? AND hold = 'in_place'
            AND seq > COALESCE((SELECT MAX(s.seq) FROM action_holds s WHERE s.bundle_id = ? AND s.ord = ? AND s.seq < ?
                                AND s.hold = 'released'), 0)
            GROUP BY stated_by ORDER BY MIN(seq)`, r.bundle_id, r.ord, r.seq, r.bundle_id, r.ord, r.seq)).map((x) => x.stated_by),
          restarted: /** @type {ProjectRow[]} this module's own rows */ (storedRows("action_hold_projects", this.sql, `SELECT project FROM action_hold_projects WHERE bundle_id = ? AND ord = ? AND seq = ?
            ORDER BY project`, r.bundle_id, r.ord, r.seq)).map((x) => x.project).filter((p) => this.#mayName(p, viewer)),
          _key: `${r.bundle_id}#${r.ord}#${r.seq}`,
        });
      }
      if (truncated || rows.length <= max) break;
    }
    const tail = items[items.length - 1];
    return { ok: true, items: items.map(({ _key, ...x }) => x), limit: max, truncated,
             cursor: truncated && tail ? tail._key : null };
  }

  /** R9 (DEC-113; K1252, K1253; asked by `store-door` R4): whether a purge of the record would reach held material,
   *  whatever the viewer. No `bundleId`: whether any hold is in place. A `bundleId`: whether a hold is in place and the
   *  bundle is a held project, belongs to one, is an action carrying a hold in place, or has no project that can be
   *  determined. Synchronous, so it is asked in the purge's own turn; writes nothing, never throws, and answers `true`
   *  when the holds cannot be read. It reads every hold and every bundle's project whatever any viewer may see, never
   *  through a viewer's sight (D54: the founder's viewer no longer sees a hidden project, membership R43).
   *  @param {{readonly bundleId?: unknown}} [args] @returns {boolean} */
  purgeHeld({ bundleId = null } = {}) {
    try {
      const id = bundleId === null || bundleId === undefined ? "" : String(bundleId).trim();
      /* the whole-store purge: R4's reader itself, so the two answers cannot drift apart (R9) */
      if (!id) return this.holdInPlace();
      const rows = this.#standing();
      if (!rows.length) return false;
      /** @type {Set<string>} */
      const held = new Set();
      for (const r of rows) if (r.project) held.add(r.project);
      if (held.has(id) || rows.some((r) => r.bundle_id === id)) return true;
      const info = this.record.bundleInfo(id);
      if (!info) return true;
      return !!(info.project && held.has(info.project));
    } catch { return true; }
  }

  /** R4 (DEC-108; doorbell R3): whether any litigation hold is in place in the group: whether any place the instance
   *  holds has `in_place` as its latest statement (R2), whatever the viewer. Synchronous; writes nothing and never
   *  throws: a read that fails answers `true`, so doorbell clears nothing it cannot rule a hold out for.
   *  @returns {boolean} */
  holdInPlace() {
    try {
      const r = this.#one(`SELECT 1 AS held FROM action_holds h WHERE h.hold='in_place'
        AND h.seq = (SELECT MAX(s.seq) FROM action_holds s WHERE s.bundle_id = h.bundle_id AND s.ord = h.ord) LIMIT 1`);
      return r !== null;
    } catch { return true; }
  }

  /* ================================================================ R1: the marks, wherever they were stated */

  /* R1 (T45; K2849): every pressure mark on an action the viewer may see, `{bundle_id, ord, kind, note, marked_by, at,
     project}`, in (action id, position) order: those `actionPressure` wrote in this module's table, and those stated with
     the entry at `actions`' `actionCorrespond`, which stay on the entry and are read through `actions.actionRead` (its
     `entries[].pressure`; who and when are the entry's `author` and `recorded_at`). `action` or `project` keeps one
     action's or one project's actions; `kind` one kind; `after` is a cursor (`<action>#<position>`) or an action id.
     Throws when the actions cannot be read, so no caller answers a short list. */
  /** @param {MarksAsked} [asked] @returns {Mark[]} @throws {Error} when the actions cannot be read */
  #marks({ action = null, project = null, kind = null, after = null, viewer = null } = {}) {
    const gate = viewerPredicate(viewer);
    const only = action ? { sql: "AND b.bundle_id = ?", args: [action] } : project ? { sql: "AND b.project = ?", args: [project] }
      : { sql: "", args: [] };
    const out = new Map(/** @type {Array<[string, Mark]>} */ ([]));
    for (const r of /** @type {PressureMarkRow[]} this module's own rows, with record-core's `project` as stored */ (storedRows("action_pressure", this.sql, `SELECT m.bundle_id, m.ord, m.kind, m.note, m.marked_by, m.at, b.project FROM action_pressure m
      JOIN bundles b ON b.bundle_id = m.bundle_id WHERE b.object_type='action' AND (${gate.sql}) ${only.sql}`, ...gate.args, ...only.args)))
      out.set(`${r.bundle_id}#${r.ord}`, { ...r, project: r.project ?? null });
    const stated = /** @type {{bundle_id: string, project: HoldsSqlValue}[]} record-core's rows, as its R37 states them */ (this.#rows(`SELECT b.bundle_id, b.project FROM bundles b JOIN files f ON f.bundle_id = b.bundle_id AND f.path = 'bundle.md'
      WHERE b.object_type='action' AND (${gate.sql}) ${only.sql} AND f.content LIKE '%pressure_kind:%' ORDER BY b.bundle_id`,
      ...gate.args, ...only.args));
    if (stated.length && !this.actions) throw new Error("action-holds: the actions cannot be read");
    for (const c of stated) {
      const r = this.actions.actionRead({ id: c.bundle_id, viewer });
      if (!r || r.ok === false) continue;
      const ledger = new Map((Array.isArray(r.correspondence) ? r.correspondence : []).map((e) => [e.ord, e]));
      for (const e of Array.isArray(r.entries) ? r.entries : []) {
        const p = e && e.pressure && typeof e.pressure === "object" ? e.pressure : null;
        const key = `${c.bundle_id}#${e.ord}`;
        if (!p || typeof p.kind !== "string" || out.has(key)) continue;
        const l = ledger.get(e.ord) || {};
        out.set(key, { bundle_id: c.bundle_id, ord: e.ord, kind: p.kind, note: typeof p.note === "string" ? p.note : "",
                       marked_by: l.author ?? null, at: l.recorded_at ?? null, project: c.project ?? null });
      }
    }
    const at = after ? /^(.+)#(\d+)$/.exec(String(after)) : null;
    /** @type {(m: Mark) => boolean} */
    const past = (m) => !after ? true : at ? (m.bundle_id > group(at, 1) || (m.bundle_id === group(at, 1) && m.ord > Number(at[2])))
      : m.bundle_id > String(after);
    return [...out.values()].filter((m) => (!kind || m.kind === kind) && past(m))
      .sort((x, y) => (x.bundle_id < y.bundle_id ? -1 : x.bundle_id > y.bundle_id ? 1 : x.ord - y.ord));
  }

  /* ================================================================ R3: what still wants a hold */

  /** R3 (K899 (7); reconciliation R14; for `action-producers` R5): every `legal` pressure the viewer may see on which no
   *  hold is placed, whatever an action's state (a legal matter outlives the action): (1) each `legal` mark on a visible
   *  action with no hold stated at its entry and none placed `from` it, in (action id, position) order; (2) each docket
   *  `legal` mark (`docket.docketPressureMarks`, read as the plane) on an entry of a project the viewer sees at FULL, with
   *  no hold placed `from` it, in the order made; (3) each `legal` pressure record of a project she sees at FULL with no
   *  hold placed `from` it, in (project, sequence) order. At most 500 per page; `cursor` is the last item answered
   *  (`<action>#<position>`, `DOCKET#<mark>` or `<project>#pressure/<n>`) when `truncated`, else null; `after` is a
   *  cursor, or an action id read as after all that action's marks. A docket read that fails answers its refusal, never
   *  a short list. Writes nothing.
   *  @param {PageArgs} [args] @returns {HoldsDueAnswer} */
  holdsDue({ after = null, limit = null, viewer = null } = {}) {
    const max = clampLimit(limit, HOLDS_DUE_MAX, HOLDS_DUE_MAX);
    const from = after === null || after === undefined || after === "" ? null : String(after);
    const docketAt = from ? /^DOCKET#(\d+)$/.exec(from) : null;
    const recordAt = from ? PRESSURE_REF_RE.exec(from) : null;
    /** @type {(DueItem & {_key: string})[]} */
    const items = [];
    const full = new Map(/** @type {Array<[unknown, boolean]>} */ ([]));
    /** @type {(p: unknown) => boolean | undefined} */
    const sees = (p) => { if (!full.has(p)) full.set(p, this.#seesFull(p, viewer)); return full.get(p); };
    /* (1) the action marks */
    if (!docketAt && !recordAt) {
      /** @type {Mark[]} */
      let marks;
      try { marks = this.#marks({ kind: "legal", after: from, viewer }); } catch {
        return { ok: false, reason: "ACTIONS_UNREADABLE", detail: localize("action-holds.index.the_actions_marks_could_not", "the actions' marks could not be read; this is not an empty list") };
      }
      const placed = new Set(/** @type {PlaceKeyRow[]} this module's own rows */ (storedRows("action_holds", this.sql, `SELECT DISTINCT bundle_id || '#' || ord AS k FROM action_holds`)).map((r) => r.k));
      const prompted = new Set(/** @type {FromRefRow[]} this module's own rows */ (storedRows("action_holds", this.sql, `SELECT from_ref FROM action_holds WHERE from_kind = 'mark'`)).map((r) => r.from_ref));
      const rows = marks.filter((m) => !placed.has(`${m.bundle_id}#${m.ord}`) && !prompted.has(`${m.bundle_id}#${m.ord}`)).slice(0, max + 1);
      const projects = new Map(/** @type {Array<[string, string | null]>} */ ([]));
      for (const r of rows) {
        if (!projects.has(r.bundle_id)) {
          const p = this.#projectOfBundle(r.bundle_id);
          projects.set(r.bundle_id, p && this.#mayName(p, viewer) ? p : null);
        }
        items.push({ action: r.bundle_id, ord: r.ord, note: r.note, marked_by: r.marked_by, marked_at: r.at,
                     project: projects.get(r.bundle_id) ?? null, arrived: { action: r.bundle_id, ord: r.ord }, _key: `${r.bundle_id}#${r.ord}` });
      }
    }
    /* (2) the docket's legal marks, read as the plane and kept where the viewer sees the project at FULL */
    if (items.length <= max && !recordAt) {
      const d = this.docket;
      let cursor = docketAt ? Number(docketAt[1]) : 0;
      const resolved = new Set(/** @type {FromRefRow[]} this module's own rows */ (storedRows("action_holds", this.sql, `SELECT from_ref FROM action_holds WHERE from_kind = 'docket_entry'`)).map((r) => r.from_ref));
      for (;;) {
        let r = null;
        try { r = d ? d.docketPressureMarks({ kind: "legal", after: cursor, limit: 1000 }) : null; } catch { r = null; }
        if (!r || r.ok === false)
          return r && r.reason === "DOCKET_UNREADABLE" ? r
            : { ok: false, reason: "DOCKET_UNREADABLE", detail: localize("action-holds.index.the_dockets_marks_could_not_list", "the docket's marks could not be read; this is not an empty list") };
        for (const m of r.marks || []) {
          cursor = m.mark;
          if (!m.project || !sees(m.project) || resolved.has(m.entry)) continue;
          items.push({ arrived: { docket_entry: m.entry, case: m.case ?? null }, note: m.note ?? null, marked_by: null,
                       marked_at: m.at, project: m.project, _key: `DOCKET#${m.mark}` });
          if (items.length > max) break;
        }
        if (items.length > max || r.cursor === null || r.cursor === undefined) break;
        cursor = r.cursor;
      }
    }
    /* (3) the legal pressure records */
    if (items.length <= max) {
      /** @type {{sql: string, args: ReadonlyArray<unknown>}} */
      const seek = recordAt ? { sql: "AND (r.bundle_id > ? OR (r.bundle_id = ? AND r.seq > ?))",
                                args: [recordAt[1], recordAt[1], Number(recordAt[2])] } : { sql: "", args: [] };
      let more = seek;
      for (;;) {
        const rows = /** @type {DueRecordRow[]} this module's own rows */ (storedRows("pressure_records", this.sql, `SELECT r.bundle_id, r.seq, r.note, r.recorded_by, r.recorded_at FROM pressure_records r
          WHERE r.kind = 'legal' ${more.sql} AND NOT EXISTS (SELECT 1 FROM action_holds h WHERE h.from_kind = 'pressure'
            AND h.from_ref = r.bundle_id || '#pressure/' || r.seq)
          ORDER BY r.bundle_id, r.seq LIMIT ?`, ...more.args, max + 1));
        for (const r of rows) {
          if (!sees(r.bundle_id)) continue;
          const ref = `${r.bundle_id}#pressure/${r.seq}`;
          items.push({ arrived: { pressure: ref }, note: r.note, marked_by: r.recorded_by, marked_at: r.recorded_at,
                       project: r.bundle_id, _key: ref });
          if (items.length > max) break;
        }
        if (items.length > max || rows.length <= max) break;
        const last = rows[rows.length - 1];
        /* the page held more than `max` rows, so it has a last one */
        if (!last) break;
        more = { sql: "AND (r.bundle_id > ? OR (r.bundle_id = ? AND r.seq > ?))", args: [last.bundle_id, last.bundle_id, last.seq] };
      }
    }
    const truncated = items.length > max;
    const page = items.slice(0, max);
    const tail = page[page.length - 1];
    return { ok: true, items: page.map(({ _key, ...x }) => x), limit: max, truncated,
             cursor: truncated && tail ? tail._key : null };
  }

  /* ================================================================ R11: the hold notice */

  /* R11, R12: the capture-or-account pair and the text it carries (`actions` R15's rule): the refusal, or null. */
  /** @param {{artifactSha: *, account: *, medium: unknown}} given @returns {HeldAs} */
  #heldAs({ artifactSha, account, medium }) {
    const sha = String(artifactSha ?? "").trim().replace(/^sha256:/, "").toLowerCase();
    const acct = String(account ?? "").trim();
    if (sha && !/^[0-9a-f]{64}$/.test(sha))
      return { refusal: { ok: false, reason: "BAD_SHA", detail: localize("action-holds.index.artifact_sha_is_a_sha256", "artifact_sha is a sha256 hash (64 hex characters)") } };
    /** @type {Array<[string, string]>} */
    const fields = [["account", acct], ["medium", String(medium ?? "").trim()]];
    for (const [name, v] of fields)
      if (v.length > NOTE_MAX || /["\\\r\n]/.test(v))
        return { refusal: { ok: false, reason: `BAD_${name.toUpperCase()}`, detail: localize("action-holds.index.a_field_is_at_most", "{name} is at most {max} characters and cannot contain a quote, a backslash, or a newline", { name, max: NOTE_MAX }) } };
    /* R17 (T48; N1024): the register judgment is `action-records` R16's one site. */
    if (sha) {
      const records = actionRecordsOf(this.#hostOf(), { storage: { sql: this.sql }, record: this.record, membership: this.membership });
      const unregistered = records.unregisteredArtifact(sha);
      if (unregistered) return { refusal: unregistered };
    }
    return { sha: sha || null, account: acct || null };
  }

  /** R11 (T45; N858 D10; v0.2 rules 10, 12): a member records that she sent the hold notice for the hold at `place`
   *  (R2's place: `{target, ord?}`, `{project}` or `{case}`, or its JSON), on `at`, held as the bytes sent or her
   *  account. It records no recipient, read, acknowledgement or compliance of any member, and no read here answers
   *  one (rule 10). The notice's text is `filings`' (its R47).
   *  @param {HoldNoticeArgs} [args] @returns {HoldNoticeAnswer} */
  holdNoticeSent({ place = null, at = null, medium = null, artifactSha = null, account = null, viewer = null, author = null } = {}) {
    const who = String(author ?? "").trim();
    /* DEC-49 REGION is-machine-send */
    if (!who || isMachineIdentity(who))
      return refuse("MACHINE_CANNOT_SEND", localize("action-holds.index.recording_that_the_hold_notice", "recording that the hold notice was sent is a member's statement of what she did; a machine credential may not make it. Nothing was written."));
    /* END DEC-49 REGION is-machine-send */
    const p = objectOf(place) || {};
    const found = this.#placeOf({ target: p.target ?? null, ord: p.ord ?? null, project: p.project ?? null,
                                  caseId: p.case ?? null, docketEntry: null, pressureRef: null, viewer, shapeOnly: false });
    if ("refusal" in found) return withRow(found.refusal);
    const { place: pl } = found;
    /* only a shape-only ask answers no place, so this never throws */
    if (!pl) throw new TypeError("action-holds: no place");
    const where = ActionHolds.#placeKeys(pl);
    const latest = /** @type {HoldRow | null} this module's own row */ (storedRow("action_holds", this.sql, `SELECT hold FROM action_holds WHERE bundle_id=? AND ord=? ORDER BY seq DESC LIMIT 1`, pl.bundle, pl.ord));
    if (!latest || latest.hold !== "in_place") return holdNotInPlace(where);
    const day = String(at ?? "").trim();
    /* R17: BAD_DATE, CAPTURE_AND_TESTIMONY and NEITHER_CAPTURE_NOR_TESTIMONY, in that order, through `action-records` R16. */
    const entry = correspondEntryRefusal({ at: day, artifactSha, account }, where);
    if (entry) return entry;
    const held = this.#heldAs({ artifactSha, account, medium });
    if ("refusal" in held) { /** @type {HoldsRefusal} */ const refused = { ...held.refusal, ...where }; return withRow(refused); }
    const med = String(medium ?? "").trim() || null;
    const recorded = stampInstant("second", this.#nowMs());
    const seq = this.record.transact(() => {
      const n = /** @type {NextNoticeRow} the one row an aggregate answers */ (storedRow("hold_notices", this.sql, `SELECT COALESCE(MAX(seq), 0) + 1 AS n FROM hold_notices WHERE bundle_id=? AND ord=?`, pl.bundle, pl.ord)).n;
      this.sql.exec(`INSERT INTO hold_notices (bundle_id, ord, seq, sent_on, medium, artifact_sha, account, recorded_by, recorded_at)
        VALUES (?,?,?,?,?,?,?,?,?)`, pl.bundle, pl.ord, n, day, med, held.sha, held.account, who, recorded);
      return n;
    });
    return { ok: true, ...where, seq, at: day, medium: med, held_as: held.sha ? "capture" : "testimony",
             ...(held.sha ? { artifact_sha: held.sha } : { account: held.account }), by: who, recorded_at: recorded,
             weight: "single" };
  }

  /* ================================================================ R12: pressure that arrived outside any action */

  /** R12 (T45; S1 §C 16; v0.2 rule 12): a member records pressure that arrived outside any action (a letter, a post, a
   *  call), with R1's `pressure` shape, on the day it arrived, held as a capture or her account, in a project she sees
   *  at FULL. It creates no action to the sender. Answers the record's name, `<project>#pressure/<n>`, which a hold's
   *  `from` and `holdsDue` name it by.
   *  @param {PressureRecordArgs} [args] @returns {PressureRecordAnswer} */
  pressureRecord({ project = null, pressure = null, artifactSha = null, account = null, at = null, viewer = null,
                   author = null } = {}) {
    const who = String(author ?? "").trim();
    if (!who || isMachineIdentity(who)) { const machine = this.#pressureRefusal({ who }); if (machine) return machine; }
    const mark = ActionHolds.#pressureOf(pressure);
    const shape = this.#pressureRefusal({ who, mark, direction: "received" });
    if (shape) return shape;
    /* a mark that is none is refused just above (`PRESSURE_REFUSED`), so this never throws */
    if (!mark) throw new TypeError("action-holds: no pressure mark");
    const p = str(String(project ?? ""));
    if (!PROJECT_ID_RE.test(p) || !this.#seesFull(p, viewer)) return noSuchProject(p || null);
    const day = String(at ?? "").trim();
    const entry = correspondEntryRefusal({ at: day, artifactSha, account }, { project: p });
    if (entry) return entry;
    const held = this.#heldAs({ artifactSha, account, medium: null });
    if ("refusal" in held) return withRow({ ...held.refusal, project: p });
    const recorded = stampInstant("second", this.#nowMs());
    const seq = this.record.transact(() => {
      const n = /** @type {NextRecordRow} the one row an aggregate answers */ (storedRow("pressure_records", this.sql, `SELECT COALESCE(MAX(seq), 0) + 1 AS n FROM pressure_records WHERE bundle_id=?`, p)).n;
      this.sql.exec(`INSERT INTO pressure_records (bundle_id, seq, kind, note, arrived_on, artifact_sha, account, recorded_by,
        recorded_at) VALUES (?,?,?,?,?,?,?,?,?)`, p, n, mark.kind, mark.note, day, held.sha, held.account, who, recorded);
      return n;
    });
    return { ok: true, pressure: `${p}#pressure/${seq}`, project: p, kind: mark.kind, note: mark.note, at: day,
             held_as: held.sha ? "capture" : "testimony", ...(held.sha ? { artifact_sha: held.sha } : { account: held.account }),
             by: who, recorded_at: recorded, weight: "single" };
  }

  /** R12, R1 (T45): pressure marks and pressure records together, each with where it arrived (`{action, ord}` or
   *  `{pressure}`), its project, kind, note, who marked or recorded it and when, and for an action's `legal` mark its
   *  entry's holds (R2, as `actions` R25's read showed them). With `action`, that action's marks (`NO_SUCH_BUNDLE` for one
   *  the viewer may not see); with `project`, the marks on actions of that project and its records (a project she does
   *  not see at FULL answered as absent); with neither, every visible mark and every record of a project she sees at
   *  FULL. At most 500 per page in place order (marks by action and position, then records by project and sequence),
   *  `cursor` the last item answered when `truncated`. Writes nothing.
   *  @param {PressureForArgs} [args] @returns {PressureForAnswer} */
  pressureFor({ project = null, action = null, after = null, limit = null, viewer = null } = {}) {
    const max = clampLimit(limit, PRESSURE_PAGE_MAX, PRESSURE_PAGE_MAX);
    const a = str(String(action ?? "")), p = str(String(project ?? ""));
    if (a) {
      const b = this.#visibleAction(a, viewer);
      if (!b) return { ok: false, reason: "NO_SUCH_BUNDLE", target: a };
      if (normalizeType(b.object_type) !== "action") return { ok: false, reason: "NOT_AN_ACTION", target: a, object_type: b.object_type };
    }
    if (p && (!PROJECT_ID_RE.test(p) || !this.#seesFull(p, viewer))) return noSuchProject(p);
    const from = after === null || after === undefined || after === "" ? null : String(after);
    const recordAt = from ? PRESSURE_REF_RE.exec(from) : null;
    /** @type {(PressureItem & {_key: string})[]} */
    const items = [];
    if (!recordAt) {
      /** @type {Mark[]} */
      let rows;
      try { rows = this.#marks({ action: a || null, project: a ? null : p || null, after: from, viewer }).slice(0, max + 1); } catch {
        return { ok: false, reason: "ACTIONS_UNREADABLE", detail: localize("action-holds.index.the_actions_marks_could_not", "the actions' marks could not be read; this is not an empty list") };
      }
      for (const r of rows)
        items.push({ arrived: { action: r.bundle_id, ord: r.ord },
                     project: r.project && this.#mayName(r.project, viewer) ? r.project : null,
                     kind: r.kind, note: r.note, by: r.marked_by, at: r.at,
                     ...(r.kind === "legal" ? this.#holdsAt(r.bundle_id, r.ord, viewer) : {}),
                     hold: this.#holdOf(r.bundle_id, r.ord, "mark", `${r.bundle_id}#${r.ord}`), _key: `${r.bundle_id}#${r.ord}` });
    }
    if (!a && items.length <= max) {
      /** @type {[string, number] | null} */
      let seek = recordAt ? [group(recordAt, 1), Number(recordAt[2])] : null;
      for (;;) {
        const s = seek ? { sql: "AND (bundle_id > ? OR (bundle_id = ? AND seq > ?))", args: [seek[0], seek[0], seek[1]] }
          : { sql: "", args: [] };
        const only = p ? { sql: "AND bundle_id = ?", args: [p] } : { sql: "", args: [] };
        const rows = /** @type {PressureRecordRow[]} this module's own rows */ (storedRows("pressure_records", this.sql, `SELECT bundle_id, seq, kind, note, arrived_on, artifact_sha, account, recorded_by, recorded_at
          FROM pressure_records WHERE 1=1 ${only.sql} ${s.sql} ORDER BY bundle_id, seq LIMIT ?`, ...only.args, ...s.args, max + 1));
        for (const r of rows) {
          seek = [r.bundle_id, r.seq];
          if (!this.#seesFull(r.bundle_id, viewer)) continue;
          const ref = `${r.bundle_id}#pressure/${r.seq}`;
          items.push({ arrived: { pressure: ref }, project: r.bundle_id, kind: r.kind, note: r.note, by: r.recorded_by,
                       at: r.recorded_at, arrived_on: r.arrived_on, held_as: r.artifact_sha ? "capture" : "testimony",
                       ...(r.artifact_sha ? { artifact_sha: r.artifact_sha } : { account: r.account }),
                       hold: this.#holdOf(null, WHOLE, "pressure", ref), _key: ref });
          if (items.length > max) break;
        }
        if (items.length > max || rows.length <= max) break;
      }
    }
    const truncated = items.length > max;
    const page = items.slice(0, max);
    const tail = page[page.length - 1];
    return { ok: true, items: page.map(({ _key, ...x }) => x), limit: max, truncated,
             cursor: truncated && tail ? tail._key : null, ...(a ? this.#factsOn(a, viewer) : {}) };
  }

  /* R18: the latest statement (`in_place`, `released`) at a mark's own place (its entry) or placed `from` it, or at a
     record: the statements placed `from` the record (a project place is every record's, so it is no record's own); null
     while none. Newest by its instant, then its sequence. */
  /** @param {string | null} bundle @param {number} ord @param {string} fromKind @param {string} fromRef @returns {string | null} */
  #holdOf(bundle, ord, fromKind, fromRef) {
    const r = /** @type {HoldRow | null} this module's own row */ (storedRow("action_holds", this.sql, `SELECT hold FROM action_holds WHERE (bundle_id = ? AND ord = ?) OR (from_kind = ? AND from_ref = ?)
      ORDER BY at DESC, seq DESC, rowid DESC LIMIT 1`, bundle, ord, fromKind, fromRef));
    return r ? r.hold : null;
  }

  /* R18 (T51; DEC-340, U366; `local-facts` R12): the governing view's `legal_facts` of trigger `threat_letter` whose
     `applies_to` names the action's kind or is absent, each once, only when the action holds a `legal` mark; with the
     label that they are information. `facts: []` for none; `facts: null` with why when the view or the marks cannot be
     read, never `[]`. The fact is the profile's: nothing says whether it protects the group. */
  /** @param {string} action @param {unknown} viewer @returns {FactsOn} */
  #factsOn(action, viewer) {
    /** @type {(reason: string, detail: string) => FactsOn} */
    const why = (reason, detail) => ({ facts: null, facts_why: { reason, detail } });
    /** @type {Mark[]} */
    let legal;
    try { legal = this.#marks({ action, kind: "legal", viewer }); } catch {
      return why("ACTIONS_UNREADABLE", localize("action-holds.index.the_actions_marks_could_not", "the actions' marks could not be read; this is not an empty list"));
    }
    if (!legal.length) return { facts: [] };
    /** @type {ViewAnswer | null} */
    let v = null;
    try { v = this.localFacts && typeof this.localFacts.governingView === "function" ? this.localFacts.governingView() : null; } catch { v = null; }
    if (!v || v.ok !== true || !v.view || typeof v.view !== "object")
      return why("GOVERNING_VIEW_UNREADABLE", localize("action-holds.index.the_governing_view_could_not", "the governing view could not be read, so the legal facts on a threat letter cannot be said; this is not an empty list"));
    const kind = (this.#heldFm(action) || {}).action_kind ?? null;
    /** @type {Set<string>} */
    const seen = new Set();
    /** @type {LegalFactShown[]} */
    const facts = [];
    for (const f of Array.isArray(v.view.legal_facts) ? v.view.legal_facts : []) {
      if (!f || typeof f !== "object" || f.trigger !== "threat_letter" || seen.has(f.key)) continue;
      const to = f.applies_to;
      /* a list of kinds, read as a list of any value so the action's own kind is asked as it stands */
      if (to !== undefined && to !== null && !(Array.isArray(to) ? /** @type {ReadonlyArray<unknown>} */ (to).includes(kind) : to === kind)) continue;
      seen.add(f.key);
      facts.push({ key: f.key ?? null, statement: f.statement ?? null, citation: f.citation ?? null, status: f.status ?? null,
                   basis: f.basis ?? null, profile: f.profile ?? null });
    }
    return facts.length ? { facts, label: word("guide.procedure.legalinfo") } : { facts };
  }
}

/* The acts answer their catalogue-backed refusals with code, check and translation. */
/**
 * An act that answers its catalogue-backed refusals through `withRow`.
 * @template A
 * @template {Coded | null | undefined} R
 * @param {(this: ActionHolds, args: A) => R} fn
 * @returns {(this: ActionHolds, args: A) => R}
 */
const rowed = (fn) => function (args) { return withRow(fn.call(this, args)); };
ActionHolds.prototype.actionPressure = rowed(ActionHolds.prototype.actionPressure);
ActionHolds.prototype.actionHold = rowed(ActionHolds.prototype.actionHold);
ActionHolds.prototype.actionHoldRelease = rowed(ActionHolds.prototype.actionHoldRelease);
ActionHolds.prototype.holdReleasePreview = rowed(ActionHolds.prototype.holdReleasePreview);
ActionHolds.prototype.projectHolds = rowed(ActionHolds.prototype.projectHolds);
ActionHolds.prototype.holdsOf = rowed(ActionHolds.prototype.holdsOf);
ActionHolds.prototype.holdNoticeSent = rowed(ActionHolds.prototype.holdNoticeSent);
ActionHolds.prototype.pressureRecord = rowed(ActionHolds.prototype.pressureRecord);
ActionHolds.prototype.pressureFor = rowed(ActionHolds.prototype.pressureFor);
ActionHolds.prototype.holdsDue = rowed(ActionHolds.prototype.holdsDue);
ActionHolds.prototype.holdsPlaced = rowed(ActionHolds.prototype.holdsPlaced);

/** @type {WeakMap<ActionHoldsHost, ActionHolds>} */
const instances = new WeakMap();

/** K61: the one instance per host; at creation it declares its tables (R13) and registers its litigation-hold reader
 *  (R4; doorbell R3) and its reader of holds over a project (R10; ratification R45).
 *  @param {ActionHoldsHost} host @param {ActionHoldsDeps} [deps] read on the first call for a host only
 *  @returns {ActionHolds}
 *  @throws {Error} when record-core refuses the purge declaration, or doorbell the litigation-hold reader, for another
 *  module's reason */
export function actionHoldsOf(host, deps) {
  let h = instances.get(host);
  if (!h) {
    const d = deps || {};
    const storage = d.storage || host.storage;
    const record = d.record || recordOf(host);
    const membership = d.membership || membershipOf(host, { record });
    const made = new ActionHolds({ ...d, host, storage, record, membership });
    h = made;
    instances.set(host, made);
    made.migrate();
    /* R13: declared once (a declaration this module already holds, from another host over the same storage, stands). */
    const declared = record.declarePurge("action-holds", [...ACTION_HOLDS_TABLES]);
    if (declared && declared.ok === false && !(declared.reason === "TABLE_DECLARED" && declared.declaredBy === "action-holds"))
      throw new Error(`action-holds: record-core refused the purge declaration: ${declared.reason}`);
    /* R4 (T42; N826): once per host, with doorbell (its R3). One already held by this module (another host over the same
       storage) stands; one held by any other module is a defect of the wiring. */
    /** @type {HoldsDoorbell | null} */
    const doorbell = d.doorbell === null ? null : (d.doorbell || doorbellOf(host));
    if (doorbell) {
      const r = doorbell.registerReader("litigation-hold", "action-holds", () => made.holdInPlace());
      if (r && r.ok === false && r.module !== "action-holds")
        throw new Error(`action-holds: doorbell refused the litigation-hold reader: ${r.reason}${r.module ? ` (held by ${r.module})` : ""}`);
    }
    /* R10 (K1830; ratification R45): once per host, the reader of holds over a project that publishing at a set time
       records and checks again. Ratification is reached on the host when the composition root starts this module with
       its environment, or given; a reader already held (`HOLD_READER_DECLARED`) stands. */
    /** @type {*} ratification's instance, left unstated until `ratification` states its own code */
    let ratification = null;
    if (d.ratification !== null && (d.ratification || d.env)) {
      try { ratification = d.ratification || ratificationOf(unstatedHost(host)); } catch { ratification = null; }
    }
    if (ratification && typeof ratification.registerHoldReader === "function")
      ratification.registerHoldReader({ holdsOn: /** @param {{readonly project?: unknown} | null} [args] */ (args) => made.holdsOn(args) });
  }
  return h;
}

/** Which purge declaration names one of this module's tables (record-core R21): a table's name, or a declaration's
 *  entry naming it (`{name}`); anything else names none.
 *  @param {unknown} t @returns {boolean} */
export function actionHoldsOwns(t) {
  /* a value other than an object or a function holds no name */
  const name = typeof t === "string" ? t : !t ? t
    : (typeof t === "object" || typeof t === "function") && "name" in t ? t.name : undefined;
  return /** @type {ReadonlyArray<unknown>} */ (ACTION_HOLDS_TABLES).includes(name);
}

/** The module's ops (K3), as entries of the plane's one route map (`plane` composes them, T45-47; `op-declarations`
 *  declares them). `viewer` and `author` are the control plane's stamps, read from the query, so a caller's own copy
 *  never wins. */
/**
 * The body of a request to one of this module's ops, each field read as given (its own door, R2's own channel).
 * @typedef {{readonly target?: unknown, readonly ord?: unknown, readonly project?: unknown, readonly case?: unknown,
 *   readonly from?: unknown, readonly hold?: unknown, readonly reason?: unknown, readonly projects?: unknown,
 *   readonly pressure?: unknown, readonly place?: unknown, readonly at?: unknown, readonly medium?: unknown,
 *   readonly artifact_sha?: unknown, readonly account?: unknown}} OpsBody
 */
/**
 * The module's ops, each answering its act's or read's answer.
 * @typedef {{
 *   actionpressure: () => PressureMarked | HoldsRefusal,
 *   actionhold: () => HoldAnswer,
 *   actionholdrelease: () => HoldAnswer,
 *   actionholdpreview: () => HoldAnswer,
 *   projectholds: () => ProjectHoldsAnswer | HoldsRefusal,
 *   holdnoticesent: () => HoldNoticeAnswer,
 *   pressurerecord: () => PressureRecordAnswer,
 *   holdsdue: () => HoldsDueAnswer,
 *   holdsplaced: () => HoldsPlacedAnswer,
 *   pressurefor: () => PressureForAnswer
 * }} ActionHoldsOps
 */
/** @param {ActionHolds} h @param {URL} url @param {unknown} body @returns {ActionHoldsOps} */
export function actionHoldsOps(h, url, body) {
  /** @type {(k: string) => string | null} */
  const q = (k) => url.searchParams.get(k);
  const b = /** @type {OpsBody} the op's own request body, each field read as given */ (body && typeof body === "object" ? body : {});
  /** @type {(k: "project" | "case" | "at" | "medium" | "artifact_sha" | "account") => unknown} */
  const pick = (k) => (b[k] !== undefined && b[k] !== null ? b[k] : q(k));
  const pressure = () => b.pressure ?? (q("pressure_kind") !== null || q("pressure_note") !== null
    ? { kind: q("pressure_kind") ?? "", note: q("pressure_note") ?? "" } : null);
  return {
    /* R1: a pressure mark on a recorded received entry. */
    actionpressure: () => h.actionPressure({ target: q("target") || b.target, ord: q("ord") ?? b.ord ?? null, pressure: pressure(),
      viewer: q("viewer"), author: q("author") }),
    /* R2: a litigation hold at a place (declared to the door by op-declarations, K902). */
    actionhold: () => h.actionHold({ target: q("target") || b.target || null, ord: q("ord") ?? b.ord ?? null,
      project: pick("project"), case: pick("case"), from: b.from ?? q("from"), hold: q("hold") ?? b.hold ?? null,
      reason: q("reason") ?? b.reason ?? null, projects: b.projects ?? q("projects"), viewer: q("viewer"), author: q("author") }),
    /* R5, R6, R7 (DEC-113): the hold's release, what it would restart, and whether projects are held. */
    actionholdrelease: () => h.actionHoldRelease({ target: q("target") || b.target || null, ord: q("ord") ?? b.ord ?? null,
      project: pick("project"), case: pick("case"), from: b.from ?? q("from"), reason: q("reason") ?? b.reason ?? null, viewer: q("viewer"), author: q("author") }),
    actionholdpreview: () => h.holdReleasePreview({ target: q("target") || b.target || null, ord: q("ord") ?? b.ord ?? null,
      project: pick("project"), case: pick("case"), from: b.from ?? q("from"), viewer: q("viewer") }),
    projectholds: () => h.projectHolds({ projects: b.projects ?? q("projects"), viewer: q("viewer") }),
    /* R11: the hold notice a member sent. */
    holdnoticesent: () => h.holdNoticeSent({ place: b.place ?? q("place"), at: pick("at"), medium: pick("medium"),
      artifactSha: pick("artifact_sha"), account: pick("account"), viewer: q("viewer"), author: q("author") }),
    /* R12: pressure that arrived outside any action. */
    pressurerecord: () => h.pressureRecord({ project: pick("project"), pressure: pressure(), artifactSha: pick("artifact_sha"),
      account: pick("account"), at: pick("at"), viewer: q("viewer"), author: q("author") }),
    /* R19 (T51; DEC-340): what still wants a hold, read as an op; exactly R3's read, `viewer` the plane's stamp. */
    holdsdue: () => h.holdsDue({ after: q("after") || null, limit: q("limit") || null, viewer: q("viewer") }),
    /* R22 (T51): every place a hold was stated, with its latest hold; exactly `holdsPlaced`, `viewer` the plane's stamp. */
    holdsplaced: () => h.holdsPlaced({ after: q("after") || null, limit: q("limit") || null, viewer: q("viewer") }),
    /* R16 (T48; N1035; K3145): the pressure marks and records, read as an op; exactly R12's read, `viewer` the plane's stamp. */
    pressurefor: () => h.pressureFor({ project: q("project") || null, action: q("action") || null, after: q("after") || null,
      limit: q("limit") || null, viewer: q("viewer") }),
  };
}

/* R20 (T51; K4168; op-declarations R80, op-grades R49): the ops this module serves that the screens send, declared by their owner beside
   the ops map: each row's class, weight and description are the op's existing rows', its fields are what the arm reads. */
/**
 * One op's declaration: who may send it, whether it writes, its weight and description, and the fields its arm reads
 * (`requires` lists a field, or a list of which one is required).
 * @typedef {{classes: string[], machineClasses?: string[], mutating: boolean, weight: string, description: string,
 *   fields: {accepts: string[], requires: (string | string[])[]}}} DeclaredOp
 */
/**
 * @typedef {Readonly<{actionhold: DeclaredOp, actionholdrelease: DeclaredOp, actionholdpreview: DeclaredOp,
 *   holdsplaced: DeclaredOp, holdnoticesent: DeclaredOp, actionpressure: DeclaredOp, pressurerecord: DeclaredOp}>} DeclaredOps
 */
/** @type {DeclaredOps} */
export const DECLARED_OPS = Object.freeze({
  actionhold: { classes: ["admin","member","probe"], mutating: true, weight: "reasoned", description: "act.actionhold.does",
    fields: { accepts: ["target","ord","project","case","from","hold","reason","projects"], requires: ["hold","reason",["target","project","case"]] } },
  actionholdrelease: { classes: ["admin","member","probe"], mutating: true, weight: "terminal", description: "act.actionholdrelease.does",
    fields: { accepts: ["target","ord","project","case","from","reason"], requires: ["reason",["target","project","case"]] } },
  actionholdpreview: { classes: ["admin","member","probe"], mutating: false, weight: "read", description: localize("action-holds.declared.actionholdpreview", "read: what releasing one entry's hold would restart — the projects it alone covers that the viewer may see, and whether any is out of view — keyed by (action, entry ordinal); writes nothing"),
    fields: { accepts: ["target","ord","project","case","from"], requires: [["target","project","case"]] } },
  holdsplaced: { classes: ["admin","member","probe"], machineClasses: [], mutating: false, weight: "read", description: localize("action-holds.declared.holdsplaced", "read: every place a hold was stated that the member may see, with its latest hold and what prompted it; writes nothing (action-holds R22)"),
    fields: { accepts: ["after","limit"], requires: [] } },
  holdnoticesent: { classes: ["admin","member"], machineClasses: [], mutating: true, weight: "undetermined", description: localize("action-holds.declared.holdnoticesent", "a member records that she sent the hold notice for a hold in place, held as the bytes sent or her account; it records no recipient and no one's compliance (action-holds R11)"),
    fields: { accepts: ["place","at","medium","artifact_sha","account"], requires: ["place","at",["account","artifact_sha"]] } },
  actionpressure: { classes: ["admin","member","probe"], mutating: true, weight: "undetermined", description: "act.actionpressure.does",
    fields: { accepts: ["target","ord","pressure","pressure_kind","pressure_note"], requires: ["target","ord",["pressure","pressure_kind"]] } },
  pressurerecord: { classes: ["admin","member"], machineClasses: [], mutating: true, weight: "undetermined", description: "act.pressurerecord.does",
    fields: { accepts: ["project","pressure","pressure_kind","pressure_note","artifact_sha","account","at"], requires: ["project","at",["account","artifact_sha"],["pressure","pressure_kind"]] } },
});
