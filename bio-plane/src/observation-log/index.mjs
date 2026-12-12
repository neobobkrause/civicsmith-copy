/* observation-log — the record of looking (requirements: `build/requirements/observation-log.md`, R1–R37; map:
 * `build/extraction/observation-log.md`). Extracted from the legacy store (the append site `#observe` and
 * `#observationReferent`, the writers `#observeExtraction`, `#observeIndexed`, `#observeReaderRun`,
 * `#observeResolutionAttempt`, `#observeConnectionDerivation` and the receipt's look, the missing-row rule, the
 * latest-per-subject view, verification, the row-whole fence, and the lead with its four ops) and from the check
 * catalogue (C-54.2–C-54.10; C-54.11 and C-54.12 minted here for DEC-88). The vocabulary and the pure judgements
 * every writer uses are `vocabulary.mjs`'s.
 *
 * `observationLogOf(ctx)` answers the one instance per Durable Object storage (K61). It reaches `record-core` and
 * `membership` through their factories, declares its tables with their classes (R23, R35; K23), and registers its
 * writers with `provenance` (the receipt, R5, and the testimony slot, R30) and `extraction` (the reading notice, R6–R8,
 * and the index notice, R7) on the same `ctx` (K31). `listenToCapture` registers the row writer on `capture`'s `observation`
 * event (R31), which the composition root calls once capture exists. `attachMeaning` registers the meaning-level writers with `entities.onResolveAttempt` and `connections`'
 * derivation notice, and this module's derivation statement as connections' provider (its R5, R51), each under this
 * module's own name. Its share of the instance's figures (R32) is exported for `plane` to register; it registers none
 * itself. */

import { recordOf, stampInstant } from "../record-core/index.mjs";
import { membershipOf, viewerPredicate, listenerRefusal, MODULE_ORDER } from "../membership/index.mjs";
import { provenanceOf } from "../provenance/index.mjs";
import { extractionOf, CAPTURE_TEXT_UNIT_CAP, CAPTURE_TEXT_CAPTURE_BOUND, CAPTURE_TEXT_CAPTURE_UNIT_BOUND }
  from "../extraction/index.mjs";
import { tiersEvidenced } from "../textchain.mjs";
import { contentMintState } from "../record-grammar/labels.mjs";
import { isMachineIdentity } from "../record-grammar/actors.mjs";
import { LEAD_CHECKS } from "./checks.mjs";
import { OBSERVATION_LOG_TABLES, migrateObservationLog } from "./schema.mjs";
import {
  checkObservation, CONDITION_KINDS, contentObservationsFor, readerRunObservation, resolutionObservation,
  derivationObservation, derivationStatement, observationCoverage, enteredAfterFirstRow,
  WATERMARK_AFTER, WATERMARK_WITHIN_BAND, WATERMARK_BAND_CAUSE, LEAD_LOOK_OUTCOMES, LEAD_VOCABULARY,
} from "./vocabulary.mjs";
import { word, localize } from "../setup-words/index.mjs";

export * from "./vocabulary.mjs";
export { AI_RUN_CHECKS, LEAD_CHECKS, LEAD_ID_RE, OBSERVATION_CHECKS, OBSERVATION_CHECK_KEYS } from "./checks.mjs";
export { OBSERVATION_LOG_SCHEMA, OBSERVATION_LOG_TABLES, observationLogOwns } from "./schema.mjs";

/** @import { SqlHandle, SqlValue, Row, RecordContext, CountsAnswer, JsonRecord } from "../record-core/index.mjs" */
/** @import { CaptureListener } from "../capture/index.mjs" */
/** @import { ReadingListenerFn, IndexListenerFn } from "../extraction/index.mjs" */
/** @import { Reading, ObservationRow, Refusal, ObservationReferent, ResolutionMatch } from "./vocabulary.mjs" */
/** @import { LeadCheckCode } from "./checks.mjs" */

/** A record-core instance, as `recordOf` answers it. @typedef {ReturnType<typeof recordOf>} RecordInstance */
/** A membership instance, as `membershipOf` answers it. @typedef {ReturnType<typeof membershipOf>} MembershipInstance */
/** The Durable Object storage this module reads its SQL from. Its `exec` answers record-core's row kind, every value a
 *  column can hold (a blob among them), as SQLite hands it over; membership and record-core each read the handle as
 *  `unknown`. @typedef {{ readonly sql: { exec(query: string, ...bindings: unknown[]): Iterable<Row, undefined, undefined> } }} Storage */
/** A viewer/credential stamp the control plane hands in (membership reads it). @typedef {unknown} Viewer */

/** What a provider's registration answers (an ok flag, else a refusal with its fields). @typedef {{ readonly ok?: unknown, readonly [field: string]: unknown } | null | undefined | void} RegResult */

/** The reading-notice `indexed` figures (extraction R24). @typedef {{ readonly written: number, readonly bytes: number, readonly truncated: number, readonly over_bound: number, readonly unaddressable: number, readonly offered: number }} ReadingIndex */

/** provenance's receipt (its R47; R5). @typedef {{ address_norm?: unknown, capture_sha?: unknown, via?: unknown, retrieved?: string | null, observation?: unknown, context?: { observe?: unknown, actorClass?: unknown, actor?: unknown, authorityKind?: unknown, authority?: unknown } | null }} Receipt */
/** provenance's testimony projection (its R52; R30). @typedef {{ bundleId?: unknown, captureSha?: unknown, author?: unknown, earlier?: { content?: { content_id?: unknown } | null } | null }} Testimony */
/** extraction's reading notice (its R24; R6–R8). @typedef {{ reading: Reading, bundleId?: unknown, captureSha?: unknown, indexed?: ReadingIndex | null, author?: unknown }} ReadingNotice */
/** extraction's index notice (its R62; R7). @typedef {{ captureSha?: unknown, container?: unknown, indexed?: ReadingIndex | null, author?: unknown, bundleId?: unknown }} IndexNotice */
/** entities' resolve-attempt payload (its R13; R8). @typedef {{ captureSha?: unknown, bundleId?: unknown, ref?: unknown, matches?: ReadonlyArray<ResolutionMatch> | null, considered?: unknown, resolvedBy?: unknown }} ResolutionPayload */
/** connections' derivation payload (its R3; R8). @typedef {{ entityId?: unknown, count?: number | null, documents?: number | null, truncated?: boolean, entityKnown?: boolean | null, assertedBy?: unknown }} DerivationPayload */
/** the argument connections' provider hands `derivationStatementFor` (its R5). @typedef {{ enteredAt?: string | null, hasArtifact?: boolean }} DerivationStatementArg */

/** provenance's two slots this module registers with (R5, R30). @typedef {{ readonly onReceipt?: (module: string, fn: (e: Receipt) => unknown) => RegResult, readonly onTestimony?: (module: string, fns: { project: (t: Testimony) => unknown }) => RegResult }} ProvenanceDep */
/** extraction's two notices this module listens to (its R24, R62; R6–R8), as extraction states its listeners.
 *  @typedef {{ readonly onReading?: (module: string, fn: ReadingListenerFn) => RegResult, readonly onIndexed?: (module: string, fn: IndexListenerFn) => RegResult }} ExtractionDep */
/** capture's events (its R26, R44; R31): its listener takes any of its events and answers JSON. @typedef {{ readonly on?: (event: string, module: string, fn: CaptureListener) => RegResult }} CaptureDep */
/** @typedef {{ onResolveAttempt?: (module: string, fn: (e: ResolutionPayload) => unknown) => RegResult }} EntitiesDep */
/** @typedef {{ onDerived?: (module: string, fn: (e: DerivationPayload) => unknown) => RegResult, registerDerivationProvider?: (module: string, fn: (id: unknown, o: DerivationStatementArg) => unknown) => RegResult }} ConnectionsDep */

/** The composition root's dependencies for `observationLogOf`. @typedef {{ storage?: Storage, record?: RecordInstance, membership?: MembershipInstance, now?: (() => number) | null, provenance?: ProvenanceDep | null, extraction?: ExtractionDep | null, capture?: CaptureDep | null, entities?: EntitiesDep | null, connections?: ConnectionsDep | null }} Deps */

/** An entry `observe` appends (R2–R4), in the table's spelling or the legacy callers' camelCase spelling of the same
 *  fields; every field is read as it comes and judged by `checkObservation`. @typedef {{ readonly actor_class?: unknown,
 *  readonly actorClass?: unknown, readonly actor?: unknown, readonly authority_kind?: unknown, readonly authorityKind?: unknown,
 *  readonly authority?: unknown, readonly level?: unknown, readonly subject_kind?: unknown, readonly subjectKind?: unknown,
 *  readonly subject?: unknown, readonly state?: unknown, readonly governed?: unknown, readonly condition?: unknown,
 *  readonly bound?: unknown, readonly result_kind?: unknown, readonly resultKind?: unknown, readonly result_ref?: unknown,
 *  readonly resultRef?: unknown, readonly detail?: unknown, readonly bundle?: unknown }} AppendEntry */

/** An op handler body for one of this module's lead ops. @typedef {Record<string, unknown> | null} OpBody */
/** A later module's resolver of a `sweep`/`run`/`step` authority (R13): bundle ids, a decision, or null. @typedef {(authority: string, viewer: Viewer) => readonly string[] | boolean | null} Resolver */
/** A registered later-found listener (R37). @typedef {{ module: string, fn: (arg: { earlier: Row, observation: Row }) => unknown }} AnsweredListener */
/** A lead row as the `leads` table holds it. @typedef {{ lead_id: SqlValue, author: SqlValue, words: SqlValue, locator: SqlValue, at: SqlValue }} LeadRow */

/* WHICH CONTAINERS HAVE AN INDEXING UNIT ARM AT ALL, which is a DIFFERENT
 * question from whether a given capture produced units and must not be folded
 * into it. An HTML page with no `dom` producer is the none-with-a-reason member
 * of the content-axis vocabulary (spelled in `vocabulary.mjs`, never here); a
 * PDF that produced nothing is a PDF whose pages are scans. Both are absences
 * and only one of them is about the container.
 *
 * NAMED BY CONTAINER RATHER THAN DERIVED FROM THE UNITS, deliberately: deriving
 * it would make "this producer emitted nothing today" and "this record has no
 * way to address a passage of this kind of document" one answer, and section
 * 4.1's whole point about workbooks is that they are two. The spellings are
 * `reading.text_container`'s, which is `detectFormat`'s own format key.
 *
 * The arm follows the SHAPE the producer returns, not the file extension: COFF-10's
 * ODF entries return `docx.mjs`'s and `pptx.mjs`'s shapes -- `paragraphs[]` and
 * `slides[]` -- for `odt` and `odp`, and the xlsx, ods and csv entries return
 * `sheets[]`, whose unit extraction writes as a `sheet-range` at the sheet's used
 * range (its R16, N108, K179). So a workbook's `indexed` row reads indexed, not
 * "no unit arm" (N134).
 *
 * A plain `text` capture, read through no format entry, has its paragraphs drawn
 * as `doc-para` units (`reading-pipeline` R32), so its container is armed too
 * (R38). `html` stays unarmed: it has no `dom` producer. */
export const CAPTURE_TEXT_UNIT_CONTAINERS = Object.freeze(new Set(["pdf", "docx", "odt", "pptx", "odp", "xlsx", "ods", "csv", "text"]));

/* R7 (N294, K343): the containers extraction's INDEX NOTICE (its R62) can name with a unit arm. A member's authored
 * observation is indexed as ONE unit at extent `{kind: "document"}` (its R61), so `document` is its arm; any other
 * container the notice names is one this record cannot address a passage of, and reads LOOKED_INDETERMINATE naming it. */
export const INDEX_NOTICE_UNIT_CONTAINERS = Object.freeze(new Set(["document"]));

/* R30's detail for a member's authored observation: the look the testimony path records (exported so a test holds the
   sentence by reference, never by copy). */
export const AUTHORED_EXTRACTION_DETAIL = localize("observation-log.index.first_extraction_authored",
  "first extraction; a member's authored observation: its bytes ARE its text, as written, so the whole document is text and no extraction step stands between them");

/* op=leadread's bound: `op=frontier`'s 200/2000 pair, and for its reason: the population is looks at ONE subject. */
export const LEAD_READ_LIMIT_DEFAULT = 200;
export const LEAD_READ_LIMIT_MAX = 2000;
/* op=leadlist's bound and words (D-681, R20): `op=leadread`'s pair; the population is the leads one member may read. */
export const LEAD_LIST_LIMIT_DEFAULT = 200;
export const LEAD_LIST_LIMIT_MAX = 2000;
/* A share's reason (DEC-88, R16): at most this many characters, counted as Unicode code points, refused over it. */
export const LEAD_SHARE_REASON_MAX = 2000;
export const LEAD_LIST_EMPTY = word("observation-log.lead_list_empty");
export const LEAD_LIST_NOTE = word("observation-log.lead_list_note");

/* R13: the authority kinds whose bundles a later module's resolver answers (N39, K71; `step` T41-11, `steps` R18). */
export const RESOLVED_AUTHORITY_KINDS = Object.freeze(["sweep", "run", "step"]);
/* Which module holds each resolved kind's authority (R13), the name its one registration is held under. */
const AUTHORITY_HOLDERS = Object.freeze({ sweep: "capture-requests", run: "ai-runs", step: "steps" });

/* R37: the states a later `PRESENT` answers, and the one that answers them. */
const UNANSWERED_STATES = Object.freeze(["LOOKED_ABSENT", "LOOKED_INDETERMINATE"]);

/** The name this module registers its listeners under (provenance R47, extraction R24), which is how a caller finds
 *  this module's outcome among a notice's listeners. */
export const OBSERVATION_LOG_MODULE = "observation-log";

/** WHO LOOKED, DERIVED AND NEVER GUESSED (R5–R8). `contentMintState` is the record's existing predicate for reading a
 *  principal as member / machine / the plane and it is CONSUMED rather than copied. A look with no author is the
 *  plane's own, which is what `actor_class = plane` means and why `actor` is then NULL: attributing a look to a member
 *  who did not make it is a false attribution in the one field that says who looked.
 *  @param {unknown} author @returns {{ actorClass: string, actor: string | null }} */
function actorOf(author) {
  const mint = contentMintState(author);
  const actorClass = mint === "member_marked" ? "member" : mint === "machine_marked" ? "machine" : "plane";
  return { actorClass, actor: actorClass === "plane" ? null : String(author) };
}

/** R11 — WHICH OF §5.1's CAUSES EXPLAINS A MISSING ROW, taken IN ORDER and never concluded from the first. Pure.
 *
 *  (1) PRE-LOG, the one cause with POSITIVE evidence: the level's pre-log artifact exists (a reading for a capture, a
 *      resolution for a reference, a connection for an entity, a receipt for an address), so the look is recorded
 *      there. (2) PURGED, an UNDETERMINED and not a finding: the level has no row at all, the subject has no
 *      registration instant, or it entered before the level's first row, so the writer may not have existed yet, a
 *      whole-store purge may have cleared the rows, or nobody looked. (3) NEVER_LOOKED, the only cause that licenses a
 *      positive statement: it entered at or after the first row. Between (2) and (3) lies the watermark band (D-516):
 *      the one clock second before the first row's own, where the whole-second `at` cannot say which side it fell.
 *
 *  The rule was the legacy store's `#missingCauseFrom` and `#missingMeaningCause`, the two spellings D-500 collapsed
 *  onto `enteredAfterFirstRow`; the probes that fetch `hasArtifact` are the caller's, since they read other modules'
 *  tables. A TERNARY HERE WOULD BE SILENTLY WRONG — every one of the three answers is a truthy string — which is why
 *  the three arms are spelled out. */
/** `registeredAt` is the subject's registration instant as its row holds it: any value a column holds, a text instant
 *  the only one read as one. @param {{ hasArtifact?: boolean, registeredAt?: SqlValue | undefined, firstRowAt?: string | null }} [arg] @returns {string} */
export function missingCause({ hasArtifact = false, registeredAt = null, firstRowAt = null } = {}) {
  if (hasArtifact === true) return "pre_log";
  if (!firstRowAt) return "purged";
  const reg = typeof registeredAt === "string" && registeredAt ? registeredAt : null;
  if (!reg) return "purged";
  const order = enteredAfterFirstRow(reg, String(firstRowAt));
  if (order === WATERMARK_AFTER) return "never_looked";
  if (order === WATERMARK_WITHIN_BAND) return WATERMARK_BAND_CAUSE;
  return "purged";
}

/** R31: what `observe` answers, as capture's listener hands it back (its R26: carried unread into its JSON answer): null,
 *  or the refusal's fields, each a text (a refusal this module mints carries only texts beside `ok`).
 *  @param {Refusal | null} refused @returns {JsonRecord | null} */
function answerOf(refused) {
  if (!refused) return null;
  /** @type {JsonRecord} */
  const out = { ok: false };
  for (const [k, v] of Object.entries(refused)) if (typeof v === "string") out[k] = v;
  return out;
}

export class ObservationLog {
  /** @param {{ storage: Storage, record: RecordInstance, membership: MembershipInstance, now?: (() => number) | null }} arg */
  constructor({ storage, record, membership, now = null }) {
    this.storage = storage;
    this.sql = storage.sql;
    this.record = record;
    this.membership = membership;
    this.now = typeof now === "function" ? now : () => Date.now();
    /** @type {Map<string, Resolver>} */
    this.resolvers = new Map();
    /** @type {AnsweredListener[]} */
    this.answeredListeners = [];
    this.listening = false;
    this.indexListening = false;
    this.captureListening = false;
  }

  /** @param {string} q @param {...unknown} a @returns {Row[]} */
  #rows(q, ...a) { return [...this.sql.exec(q, ...a)]; }
  /** @param {string} q @param {...unknown} a @returns {Row | null} */
  #one(q, ...a) { const r = this.#rows(q, ...a); return r.length ? (r[0] ?? null) : null; }

  /** The module's tables (R22, R23). */
  migrate() { migrateObservationLog(this.sql); }

  /* ==================================================================== *
   * REC-93 / IC-92 — THE OBSERVATION LOG: ONE APPEND SITE, ONE TABLE.
   *
   * `OBSERVATION-LOG-DESIGN.md` §3 and §4. Everything that looks at anything
   * writes HERE, and the design's refusals are a fence rather than a promise
   * precisely because there is no second door. C-22.6 (the log may never be
   * filed into a bundle) is only enforceable if one function does the inserting.
   *
   * THE APPEND IS THE ONLY WRITE (R22). There is no UPDATE and no DELETE of
   * `observation_log` anywhere in this module; the whole-store purge is
   * record-core's, over the table this module declares to it.
   * ==================================================================== */

  /** R2–R4: APPEND ONE OBSERVATION. `entry` is in the table's shape (`actor_class`, `authority_kind`, …); the legacy
   *  callers' camelCase spelling of the same fields (`actorClass`, `authorityKind`, …) is read too, so a writer moving
   *  here is not re-spelled. Returns the refusal on refusal and null on success, so callers can collect refusals per
   *  entry and still write the rest — §14b.7's partial results survive, applied to the log itself.
   *
   *  EVERY REFUSAL IS READ OUT OF THE MAP AND NONE IS TYPED HERE. `checkObservation` is pure and holds the whole
   *  judgement; this method's only job is to put a judged row in. The entry is handed to it in the SHAPE THE TABLE
   *  STORES, so what was judged and what is written are the same object. */
  /** @param {AppendEntry | null | undefined} entry @param {string | null} [at] @param {unknown} [terminal] @returns {Refusal | null} */
  observe(entry, at = null, terminal = 0) {
    /** @type {AppendEntry} */
    const e = entry && typeof entry === "object" ? entry : {};
    /** The table's spelling, else the camelCase one, else the default. @param {unknown} snake @param {unknown} camel @param {unknown} [dflt] @returns {unknown} */
    const pick = (snake, camel, dflt = null) =>
      (snake !== undefined ? snake : camel !== undefined ? camel : dflt);
    const row = {
      actor_class: pick(e.actor_class, e.actorClass, "plane"), actor: pick(e.actor, e.actor),
      authority_kind: pick(e.authority_kind, e.authorityKind), authority: pick(e.authority, e.authority),
      level: pick(e.level, e.level, "document"), subject_kind: pick(e.subject_kind, e.subjectKind, "unstated"),
      subject: pick(e.subject, e.subject),
      state: pick(e.state, e.state), governed: pick(e.governed, e.governed, false) === true,
      condition: pick(e.condition, e.condition), bound: pick(e.bound, e.bound),
      result_kind: pick(e.result_kind, e.resultKind), result_ref: pick(e.result_ref, e.resultRef),
      detail: pick(e.detail, e.detail), bundle: pick(e.bundle, e.bundle), terminal: !!terminal,
    };
    const bad = checkObservation(row, CONDITION_KINDS, this.#observationReferent(row));
    if (bad) return bad;
    const when = at || stampInstant("second", this.now());
    /* R37: with a listener registered, a `PRESENT` at a subject is appended and its earlier unanswered looks told in
       ONE transaction: a listener's throw rolls back the row and its own writes and reaches the writer. With none, or
       any other state, the append is the bare insert it always was. */
    if (row.state === "PRESENT" && this.answeredListeners.length && row.subject != null)
      return this.record.transact(() => { this.#insert(row, when, terminal); this.#tellAnswered(row); return null; });
    this.#insert(row, when, terminal);
    return null;
  }

  /** @param {Record<string, unknown>} row @param {string} when @param {unknown} terminal @returns {void} */
  #insert(row, when, terminal) {
    /* `seq` is assigned by SQLite as the rowid, which is store-wide and monotonic (R4). It is not reused, because
       nothing deletes a row: the only DELETE is the whole-store purge, after which the table is empty. */
    this.sql.exec(
      `INSERT INTO observation_log
         (at, actor_class, actor, authority_kind, authority, level, subject_kind, subject,
          state, governed, condition, bound, terminal, result_kind, result_ref, detail)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      when,
      String(row.actor_class),
      row.actor == null ? null : String(row.actor),
      String(row.authority_kind),
      row.authority == null ? null : String(row.authority),
      String(row.level || "document"),
      String(row.subject_kind || "unstated"),
      row.subject == null ? null : String(row.subject),
      String(row.state),
      row.governed === true ? 1 : 0,
      row.condition == null || row.condition === "" ? null : String(row.condition),
      row.bound == null || row.bound === "" ? null : String(row.bound),
      terminal ? 1 : 0,
      row.result_kind == null || row.result_kind === "" ? null : String(row.result_kind),
      row.result_ref == null || row.result_ref === "" ? null : String(row.result_ref),
      row.detail == null ? null : String(row.detail));
  }

  /** R37 (H39): the row just appended is `PRESENT`; each earlier row at the same level and subject (`subject_kind`,
   *  `subject`, as R9 and R10 key one) that stands `LOOKED_ABSENT` or `LOOKED_INDETERMINATE`, meaning no `PRESENT`
   *  has answered it since, is handed to every registered listener as `{earlier, observation}`, oldest first. Nothing
   *  here changes either row (R22). One index walk on `observation_log_frontier`. */
  /** @param {Record<string, unknown>} row @returns {void} */
  #tellAnswered(row) {
    const cols = `seq, at, actor_class, actor, authority_kind, authority, level, subject_kind, subject, state, governed,
                  condition, bound, terminal, result_kind, result_ref, detail`;
    const key = [String(row.level || "document"), String(row.subject_kind || "unstated"), String(row.subject)];
    const observation = this.#one(
      `SELECT ${cols} FROM observation_log WHERE level = ? AND subject_kind = ? AND subject = ? ORDER BY seq DESC LIMIT 1`,
      ...key);
    /* The row was just inserted in this transaction, so it is always found; the guard narrows the type and never fires. */
    if (!observation) return;
    const answered = this.#one(
      `SELECT MAX(seq) AS s FROM observation_log WHERE level = ? AND subject_kind = ? AND subject = ? AND seq < ?
          AND state = 'PRESENT'`, ...key, observation.seq);
    const earlier = this.#rows(
      `SELECT ${cols} FROM observation_log WHERE level = ? AND subject_kind = ? AND subject = ? AND seq > ? AND seq < ?
          AND state IN (${UNANSWERED_STATES.map(() => "?").join(", ")}) ORDER BY seq`,
      ...key, answered && answered.s != null ? Number(answered.s) : 0, observation.seq, ...UNANSWERED_STATES);
    for (const e of earlier)
      for (const l of this.answeredListeners) l.fn({ earlier: { ...e }, observation: { ...observation } });
  }

  /** R37 (H39): `onLookAnswered(module, fn)` registers `fn` once per module, through membership's `listenerRefusal`
   *  (its R81); listeners run in `MODULE_ORDER` (its R83), then by name. Answers `{ok: true, module}` or the refusal. */
  /** @param {string} module @param {(arg: { earlier: Row, observation: Row }) => unknown} fn */
  onLookAnswered(module, fn) {
    const refused = listenerRefusal(this.answeredListeners.map((l) => ({ module: l.module })), module, fn);
    if (refused) return refused;
    this.answeredListeners.push({ module, fn });
    /** @param {string} m @returns {number} */
    const rank = (m) => { const i = MODULE_ORDER.indexOf(m); return i < 0 ? MODULE_ORDER.length : i; };
    this.answeredListeners.sort((a, b) => rank(a.module) - rank(b.module) || (a.module < b.module ? -1 : a.module > b.module ? 1 : 0));
    return { ok: true, module };
  }

  /** REC-100 / IC-130 — RESOLVE AN `observation` REFERENT FOR THE CHECKER, and decide nothing. The checker holds the
   *  judgement (`observationReferentFault`); this reads the one row the referent names plus the `seq` the new row
   *  will take. Any other `result_kind` resolves nothing and costs no read. A referent that is not a positive integer
   *  is answered `found: false` WITHOUT a query — it cannot name a row. */
  /** @param {Record<string, unknown>} entry @returns {ObservationReferent} */
  #observationReferent(entry) {
    if (!entry || entry.result_kind !== "observation") return null;
    const ref = entry.result_ref == null ? "" : String(entry.result_ref);
    const top = this.#one(`SELECT MAX(seq) m FROM observation_log`);
    const next_seq = (top && top.m != null ? Number(top.m) : 0) + 1;
    if (!/^[1-9][0-9]*$/.test(ref)) return { found: false, seq: null, next_seq };
    const row = this.#one(
      `SELECT seq, authority_kind, authority, state FROM observation_log WHERE seq = ?`, Number(ref));
    return row ? { found: true, seq: String(row.seq), next_seq, authority_kind: row.authority_kind,
                   authority: row.authority, state: row.state }
               : { found: false, seq: null, next_seq };
  }

  /* ==================================================================== *
   * THE WRITERS (R5–R8), each registered on an earlier module's event or called by a later module.
   * ==================================================================== */

  /** R5 — REC-93 (§4.1): the document-level look a receipt is, `subject_kind = address`, `via` in `detail`, so an
   *  archive capture and a direct capture of one address are two observations of one subject. §7's EDGE-TRIGGERED
   *  RULE: `unchanged` writes NO ROW (the receipt's counter is the record of it); `new` and `changed` each write one.
   *  The archive fallback and a direct acquire are DIFFERENT AUTHORITIES for the same subject; a caller that named its
   *  own authority (the sweep does) keeps it, and one that writes its own look (`observe: false`) gets none here.
   *  Registered with `provenance.onReceipt` (its R47). Answers `{written}`, or the refusal that stopped the append. */
  /** @param {Receipt} [arg] */
  receiptLook({ address_norm, capture_sha, via, retrieved, observation, context } = {}) {
    /** @type {{ observe?: unknown, actorClass?: unknown, actor?: unknown, authorityKind?: unknown, authority?: unknown }} */
    const c = context || {};
    if (observation === "unchanged" || c.observe === false) return { written: false };
    const refused = this.observe({
      actorClass: c.actorClass || "plane", actor: c.actor ?? null,
      authorityKind: c.authorityKind || (via === "direct" ? "acquire" : "link"), authority: c.authority ?? null,
      level: "document", subjectKind: "address", subject: address_norm,
      state: "PRESENT", resultKind: "capture", resultRef: capture_sha,
      detail: `${observation} (via ${via})`,
    }, retrieved);
    return refused ? { ...refused, ok: false } : { written: true };
  }

  /** R30 — THE TESTIMONY PATH'S LOOK (MK-1, D-184): a member's authored observation is its own text, so its promotion
   *  records the extraction no step performed, as the content-level `extract` row `op=contentaxis` reads. Without it the
   *  capture has no `extract` row and reads NOBODY LOOKED, which is false: the words ARE the text. Registered as this
   *  module's projection in provenance's testimony slot (its R52), which runs it after content's, so `earlier.content`
   *  names the row content's projection minted; that row is the referent. A refused row THROWS, so the whole promotion
   *  rolls back rather than keep an authored bundle with no look behind it, and an accepted one answers nothing into the
   *  promotion's answer. */
  /** @param {Testimony} [arg] */
  testimonyLook({ bundleId = null, captureSha = null, author = null, earlier = null } = {}) {
    const minted = earlier && earlier.content && typeof earlier.content === "object" ? earlier.content.content_id : null;
    const refused = this.observe({
      actorClass: "member", actor: author ?? null, authorityKind: "extract",
      authority: bundleId == null ? null : String(bundleId),
      level: "content", subjectKind: "capture", subject: captureSha, state: "PRESENT", condition: null,
      resultKind: "content", resultRef: minted ?? null,
      detail: AUTHORED_EXTRACTION_DETAIL,
    });
    if (refused) {
      /** @type {Error & { refusal?: unknown }} */
      const err = new Error(`observation-log: the authored observation's extraction row was refused ${refused.check} `
                          + `(${refused.code}): ${refused.detail}`);
      err.refusal = refused;
      throw err;
    }
    return null;
  }

  /** R31 — capture's `observation` event (its R26: the document-level row each reuse verdict maps to), registered once
   *  as this module's listener: each row it hands over is appended through `observe(row, at)`, and what `observe`
   *  answers (null, or the refusal capture reports among its `observation_refusals`) is the listener's answer. The
   *  composition root calls it once capture exists; a second call is a no-op. Answers whether it is listening. */
  /** @param {CaptureDep | null | undefined} capture @returns {boolean} */
  listenToCapture(capture) {
    if (this.captureListening || !capture || typeof capture.on !== "function") return this.captureListening;
    /** @type {CaptureListener} */
    const listener = (e) => answerOf(this.observe(e && "row" in e ? e.row : undefined, (e && "at" in e && e.at) || null));
    const r = capture.on("observation", OBSERVATION_LOG_MODULE, listener);
    this.captureListening = !(r && r.ok === false);
    return this.captureListening;
  }

  /** Registers `onReadingNotice` with extraction's reading notice (its R24) and `onIndexNotice` with its index notice
   *  (its R62), each once; the factory does it when it is given extraction, and a host that creates this module before
   *  extraction calls it after. Answers whether it is listening to both. */
  /** @param {ExtractionDep | null | undefined} extraction @returns {boolean} */
  listenTo(extraction) {
    if (!extraction) return this.listening && this.indexListening;
    if (!this.listening && typeof extraction.onReading === "function") {
      const r = extraction.onReading(OBSERVATION_LOG_MODULE, (e) => this.onReadingNotice(e));
      this.listening = !(r && r.ok === false);
    }
    if (!this.indexListening && typeof extraction.onIndexed === "function") {
      const r = extraction.onIndexed(OBSERVATION_LOG_MODULE, (e) => this.onIndexNotice(e));
      this.indexListening = !(r && r.ok === false);
    }
    return this.listening && this.indexListening;
  }

  /** R6–R8 — extraction's reading notice (its R24), registered as this module's listener: the index row (R7), the
   *  content rows (R6) and the reader run (R8), in that order, inside the reading's transaction. */
  /** @param {ReadingNotice} e */
  onReadingNotice(e) {
    const container = typeof e.reading.text_container === "string" ? e.reading.text_container : null;
    const armed = container != null && CAPTURE_TEXT_UNIT_CONTAINERS.has(container);
    this.observeIndexed(e.bundleId, e.captureSha, e.indexed, { author: e.author, hadText: e.reading.read_from_text === true,
      unitArm: armed, armReason: armed ? null : container
        ? localize("observation-log.index.a_container_has_no_arm", "a {container} has no indexing unit arm in this build (CONTENT-SEARCH-DESIGN.md section 4.1: a passage is a page, a paragraph, a slide or a sheet's used range, and HTML has no `dom` producer)", { container: String(container) })
        : word("observation-log.arm_reason.record_hold_container") });
    const ex = this.observeExtraction(e.bundleId, e.captureSha, e.reading, { author: e.author });
    this.observeReaderRun(e.bundleId, e.captureSha, e.reading, { author: e.author });
    return { observed: { written: ex.written ?? 0, states: ex.states || [], reextraction: !!ex.reextraction,
                         refused: Array.isArray(ex.refused) ? ex.refused.length : 0, unclassified: ex.unclassified ?? null } };
  }

  /** R7 (N294, K343) — extraction's INDEX NOTICE (its R62), registered as this module's listener: a member's authored
   *  observation indexed with no reading (its R61), whose text is the words. ONE `derive` row per capture, by the same
   *  rule as the reading's (`observeIndexed`), the referent the capture. No reader ran, so NOTHING ELSE is written here:
   *  no content row (R6) and no reader run (R8), which would record acts nobody performed.
   *
   *  "There was no text" is READ OFF THE INDEX'S OWN ANSWER: `offered` counts the units holding a glyph (extraction
   *  R22), so words holding none offered nothing. THIS LISTENER THROWS WHEN THE ROW IS REFUSED, which fails the whole
   *  index write (extraction R62: an index with no index observation would read NOBODY LOOKED). A notice naming no
   *  capture has no subject to write under and writes nothing. */
  /** @param {IndexNotice | null | undefined} e */
  onIndexNotice(e) {
    /** @type {IndexNotice} */
    const x = e && typeof e === "object" ? e : {};
    if (typeof x.captureSha !== "string" || !x.captureSha)
      return { observed: { written: 0, state: null, why: word("observation-log.why.index_notice_named") } };
    const container = typeof x.container === "string" && x.container ? x.container : null;
    const armed = container != null && INDEX_NOTICE_UNIT_CONTAINERS.has(container);
    const ix = x.indexed && typeof x.indexed === "object" ? x.indexed : null;
    const refused = this.observeIndexed(x.bundleId, x.captureSha, ix, {
      author: x.author ?? null, hadText: !!ix && Number(ix.offered) > 0, unitArm: armed,
      armReason: armed ? null : container
        ? localize("observation-log.index.an_authored_observation_indexed_at", "an authored observation indexed at a {container} extent has no indexing unit arm: its one unit is the whole document (extraction R61)", { container: String(container) })
        : word("observation-log.arm_reason.index_notice_did"),
      noTextDetail: word("observation-log.no_text_detail") });
    if (refused) {
      /** @type {Error & { refusal?: unknown }} */
      const err = new Error(`observation-log: the index observation of ${x.captureSha} was refused ${refused.check} `
                          + `(${refused.code}): ${refused.detail}`);
      err.refusal = refused;
      throw err;
    }
    const row = this.#one(
      `SELECT state FROM observation_log WHERE level = 'content' AND subject_kind = 'capture' AND subject = ?
          AND authority_kind = 'derive' ORDER BY seq DESC LIMIT 1`, x.captureSha);
    return { observed: { written: 1, state: row ? row.state : null } };
  }

  /** R6 — REC-94 / IC-95, THE CONTENT-LEVEL WRITER (§4.2). ONE ROW PER EXTRACTION ATTEMPT PER CAPTURE PER TIER,
   *  judged by `contentObservationsFor` (pure). THE AUTHORITY IS THE BUNDLE, AND THE SUBJECT IS THE CAPTURE: two
   *  different facts, and the design's indexes make each a read.
   *
   *  `reextraction` is DERIVED from the log — has this capture been EXTRACTED before, `authority_kind = 'extract'`
   *  (REC-91: the index's own `derive` row is written in the same transaction, and an unqualified read made every
   *  first extraction report itself a re-extraction) — never passed in by a caller. A STEP KIND NOBODY CLASSIFIED IS
   *  NAMED (`unclassified`), NEVER SCORED ZERO. */
  /** @param {unknown} bundleId @param {unknown} captureSha @param {Reading | null | undefined} reading @param {{ author?: unknown }} [opts] */
  observeExtraction(bundleId, captureSha, reading, { author = null } = {}) {
    const { actorClass, actor } = actorOf(author);
    const before = this.#one(
      `SELECT seq FROM observation_log
        WHERE level = 'content' AND subject_kind = 'capture' AND subject = ?
          AND authority_kind = 'extract'
        ORDER BY seq DESC LIMIT 1`, captureSha);
    const { rows, unclassified } = contentObservationsFor(reading, captureSha, tiersEvidenced);
    const written = [], refused = [];
    for (const r of rows) {
      const bad = this.observe({
        actorClass, actor, authorityKind: "extract", authority: bundleId == null ? null : String(bundleId),
        level: "content", subjectKind: "capture", subject: captureSha,
        state: r.state, condition: r.condition, resultKind: r.resultKind, resultRef: r.resultRef,
        detail: (before ? "re-extraction; " : "first extraction; ") + r.detail,
      });
      if (bad) refused.push(bad); else written.push(r.state);
    }
    return { written: written.length, states: written, refused, reextraction: !!before, unclassified };
  }

  /** R7 — REC-91 / §4.3, THE PER-CAPTURE `indexed` STATE, WRITTEN AS A CONTENT-AXIS OBSERVATION under
   *  `authority_kind = derive` (indexing is a DERIVATION over what extraction produced; keeping the two apart BY
   *  AUTHORITY is what lets a reader read *what extraction established* and *what the index holds* as two facts).
   *
   *  THE FOUR STATES, each the honest one: every unit indexed whole → `PRESENT`; indexed to the bound, or a unit stored
   *  cut to the per-unit cap → `partial`, `bound` naming the figure; text but no unit arm → `LOOKED_INDETERMINATE` with the container's reason (NOT
   *  `LOOKED_ABSENT`: the text exists and the record cannot address a passage of it); no text → `LOOKED_ABSENT`. An arm
   *  that produced no unit carrying text is `LOOKED_ABSENT` too, never `PRESENT` over zero units. The referent is the
   *  READING (`result_kind: "reading"`, the capture), never a content row: indexing mints nothing (§4.5). REC-111: the
   *  bound names the unit bound or the byte bound, whichever the unit count shows bit. */
  /** @param {unknown} bundleId @param {unknown} captureSha @param {ReadingIndex | null | undefined} result
   *  @param {{ author?: unknown, hadText?: boolean, unitArm?: boolean, armReason?: string | null, noTextDetail?: string | null }} [opts] */
  observeIndexed(bundleId, captureSha, result, { author = null, hadText = false, unitArm = true, armReason = null,
                                                 noTextDetail = null } = {}) {
    const { actorClass, actor } = actorOf(author);
    const r = result || { written: 0, bytes: 0, truncated: 0, over_bound: 0, unaddressable: 0, offered: 0 };
    let state, bound = null, detail;
    if (!hadText) {
      state = "LOOKED_ABSENT";
      /* The caller that knows why there is no text says so (the index notice, R7); the reading's says where to look. */
      detail = noTextDetail || (word("observation-log.text.text_extracted_capture"));
    } else if (!unitArm) {
      state = "LOOKED_INDETERMINATE";
      bound = armReason || word("observation-log.text.container_indexing_unit");
      detail = word("observation-log.detail.text_extracted_record", { bound: String(bound) });
    } else if (r.over_bound > 0) {
      state = "partial";
      const byUnits = r.written >= CAPTURE_TEXT_CAPTURE_UNIT_BOUND;
      bound = localize("observation-log.index.v1_or_the_acquire_answers", "{v1} or the acquire answer's own budget, whichever bit first -- the last is the smaller in bytes and is what the promote path's inline-file limit forces", { v1: String(byUnits
                ? localize("observation-log.index.per_capture_unit_bound", "the per-capture UNIT bound, {units} units (CONTENT-SEARCH-DESIGN.md section 4.3, set from the MEASUREMENTS ledger M-20's largest-promote-that-fits and M-35's two route ceilings) -- the index costs ROWS, not only bytes, and this capture offered more pieces than a promote may spend its CPU window on", { units: String(CAPTURE_TEXT_CAPTURE_UNIT_BOUND) })
                : localize("observation-log.index.per_capture_text_bound", "the per-capture text bound, {bytes} B (CONTENT-SEARCH-DESIGN.md section 4.3, set from the MEASUREMENTS ledger M-20)", { bytes: String(CAPTURE_TEXT_CAPTURE_BOUND) })) });
      detail = word("observation-log.detail.unit_indexed_reading", { written: String(r.written), offered: String(r.offered), bytes: String(r.bytes), over_bound: String(r.over_bound) });
    } else if (r.truncated > 0 && r.written > 0) {
      /* A unit stored cut to the per-unit cap holds only part of its text: the axis is partial, as an over-bound one is
         (G15, K4571). The cut itself is said below. */
      state = "partial";
      bound = localize("observation-log.index.per_unit_cut_bound", "the per-unit text cap: {truncated} unit(s) were stored cut, so the record holds only the start of their text", { truncated: String(r.truncated) });
      detail = localize("observation-log.index.written_unit_s_indexed_bytes", "{written} unit(s) indexed, {bytes} B", { written: String(r.written), bytes: String(r.bytes) });
    } else if (r.written > 0) {
      state = "PRESENT";
      detail = localize("observation-log.index.written_unit_s_indexed_bytes", "{written} unit(s) indexed, {bytes} B", { written: String(r.written), bytes: String(r.bytes) });
    } else {
      state = "LOOKED_ABSENT";
      detail = localize("observation-log.index.unit_arm_no_unit_text", "this container has an indexing unit arm and produced no unit carrying text (M-20 measured 26.3 % of PDF pages recovering nothing at all), so the record holds no addressable passage of it");
    }
    if (r.truncated > 0)
      detail += word("observation-log.detail.unit_stored_per", { truncated: String(r.truncated) });
    if (r.unaddressable > 0)
      detail += word("observation-log.detail.unit_offered_address", { unaddressable: String(r.unaddressable) });
    return this.observe({
      actorClass, actor, authorityKind: "derive", authority: bundleId == null ? null : String(bundleId),
      level: "content", subjectKind: "capture", subject: captureSha, state, bound,
      resultKind: state === "PRESENT" || state === "partial" ? "reading" : null,
      resultRef: state === "PRESENT" || state === "partial" ? captureSha : null,
      detail,
    });
  }

  /** R8 — REC-95, THE READER RUN (§4.3's first act), beside the content-level writer and not the same row: that one
   *  says whether we got this document's TEXT, this whether anything READ that text for who it mentions.
   *  `readerRegistered: null` IS A FACT ABOUT THIS BUILD, PASSED AS A VALUE: whether the doctype was the registry's
   *  fallback does not reach this module (the fallback emits what a reader that found nobody emits), so the third
   *  outcome is reachable only when a caller states it. */
  /** @param {unknown} bundleId @param {unknown} captureSha @param {Reading | null | undefined} reading
   *  @param {{ author?: unknown, readerRegistered?: unknown }} [opts] */
  observeReaderRun(bundleId, captureSha, reading, { author = null, readerRegistered = null } = {}) {
    const { actorClass, actor } = actorOf(author);
    const { row } = readerRunObservation(reading, captureSha, { readerRegistered });
    if (!row) return { written: 0, refused: [], state: null };
    const bad = this.observe({
      actorClass, actor, authorityKind: "derive", authority: bundleId == null ? null : String(bundleId),
      level: "meaning", subjectKind: "capture", subject: captureSha,
      state: row.state, condition: row.condition, resultKind: row.resultKind, resultRef: row.resultRef, detail: row.detail,
    });
    return { written: bad ? 0 : 1, refused: bad ? [bad] : [], state: bad ? null : row.state };
  }

  /** R8 — REC-95, THE RESOLUTION ATTEMPT (§4.3's second act), one row per reference the recogniser tried; the
   *  unresolved one is the point. THE SUBJECT IS THE REFERENCE AND THE AUTHORITY IS THE CAPTURE. Registered on
   *  `entities.onResolveAttempt` (its R13), whose payload is `{captureSha, bundleId, ref, matches, considered,
   *  resolvedBy}`, through `attachMeaning`. */
  /** @param {ResolutionPayload} [arg] */
  observeResolutionAttempt({ captureSha = null, bundleId = null, ref = null, matches = null, considered = null,
                             resolvedBy = null } = {}) {
    const { actorClass, actor } = actorOf(resolvedBy);
    const refText = ref && typeof ref === "object" ? (/** @type {{ ref?: unknown }} */ (ref)).ref : ref;
    const { row } = resolutionObservation({ ref: refText, matches,
      tier: considered == null ? null : typeof considered === "object" ? considered : { considered } });
    if (!row) return { written: 0, refused: [], state: null };
    const bad = this.observe({
      actorClass, actor, authorityKind: "derive", authority: captureSha == null ? null : String(captureSha),
      level: "meaning", subjectKind: "reference", subject: refText ? String(refText) : null,
      state: row.state, condition: row.condition, resultKind: row.resultKind, resultRef: row.resultRef, detail: row.detail,
    });
    return { written: bad ? 0 : 1, refused: bad ? [bad] : [], state: bad ? null : row.state };
  }

  /** R8 — REC-95, THE CONNECTION DERIVATION (§4.3's third act), one row per derivation over one entity, with its count,
   *  documents and whether it was truncated. `system` IS THE RECORD'S OWN WORD FOR AN UNATTRIBUTED DERIVATION and maps
   *  to the plane with no actor; running it through `contentMintState` would file the scheduler as a member called
   *  "system". Registered on `connections`' derivation notice (its R3), whose payload is `{entityId, count, documents,
   *  truncated, entityKnown, assertedBy}`, through `attachMeaning`. */
  /** @param {DerivationPayload} [arg] */
  observeConnectionDerivation({ entityId = null, count = null, documents = null, truncated = false,
                                entityKnown = null, assertedBy = null } = {}) {
    const asserted = String(assertedBy || "system");
    const { actorClass, actor } = asserted === "system" ? { actorClass: "plane", actor: null } : actorOf(asserted);
    const { row } = derivationObservation({ entityId, count, documents, truncated, entityKnown });
    if (!row) return { written: 0, refused: [], state: null };
    const bad = this.observe({
      actorClass, actor, authorityKind: "derive", authority: entityId == null ? null : String(entityId),
      level: "meaning", subjectKind: "entity", subject: entityId == null ? null : String(entityId),
      state: row.state, condition: row.condition, resultKind: row.resultKind, resultRef: row.resultRef, detail: row.detail,
    });
    return { written: bad ? 0 : 1, refused: bad ? [bad] : [], state: bad ? null : row.state };
  }

  /** Registers the meaning-level writers with `entities` (its R13) and `connections` (its R3) (R8), and this module's
   *  derivation statement as connections' provider (its R5, R51), each under this module's own name: each takes
   *  `(module, fn)` and refuses a second registration, whose refusal is answered. Answers which were registered. */
  /** @param {{ entities?: EntitiesDep | null, connections?: ConnectionsDep | null }} [arg] */
  attachMeaning({ entities = null, connections = null } = {}) {
    const out = {};
    if (entities && typeof entities.onResolveAttempt === "function")
      out.entities = entities.onResolveAttempt(OBSERVATION_LOG_MODULE, (e) => this.observeResolutionAttempt(e));
    if (connections && typeof connections.onDerived === "function")
      out.connections = connections.onDerived(OBSERVATION_LOG_MODULE, (e) => this.observeConnectionDerivation(e));
    if (connections && typeof connections.registerDerivationProvider === "function")
      out.derivationProvider = connections.registerDerivationProvider(OBSERVATION_LOG_MODULE,
        (id, o) => this.derivationStatementFor(id, o));
    return out;
  }

  /* ==================================================================== *
   * READS OVER THE LOG (R9–R12).
   * ==================================================================== */

  /** R9 — THE FRONTIER VIEW, §5: the latest row per (level, subject kind, subject), newest first, at most `limit`. A
   *  VIEW AND NEVER A TABLE (a second table holding "the current state" is a second place to state a fact), an index
   *  walk on `observation_log_frontier`. `NEVER_LOOKED` is not in here: it is a subject with NO ROW. */
  /** @param {unknown} level @param {{ limit?: number, subjectKind?: unknown }} [arg] @returns {Row[]} */
  latest(level, { limit = 200, subjectKind = null } = {}) {
    const args = [level];
    let where = `o.level = ?`;
    if (subjectKind) { where += ` AND o.subject_kind = ?`; args.push(subjectKind); }
    const n = Math.max(0, Math.floor(Number(limit)) || 0);
    return this.#rows(
      `SELECT o.level, o.subject_kind, o.subject, o.state, o.governed, o.condition,
              o.authority_kind, o.authority, o.actor_class, o.result_kind, o.result_ref,
              o.detail, o.at, o.seq
         FROM observation_log o
         WHERE ${where}
           AND o.seq = (SELECT MAX(i.seq) FROM observation_log i
                         WHERE i.level = o.level AND i.subject_kind = o.subject_kind
                           AND i.subject IS o.subject)
         ORDER BY o.seq DESC
         LIMIT ?`, ...args, n);
  }

  /** R9 — one authority's rows in `seq` order, at most `limit` (the run read-through, a lead's looks). */
  /** @param {unknown} kind @param {unknown} authority @param {{ limit?: number }} [arg] @returns {Row[]} */
  byAuthority(kind, authority, { limit = 200 } = {}) {
    const n = Math.max(0, Math.floor(Number(limit)) || 0);
    return this.#rows(
      `SELECT seq, at, actor_class, actor, authority_kind, authority, level, subject_kind, subject, state, governed,
              condition, bound, terminal, result_kind, result_ref, detail
         FROM observation_log WHERE authority_kind = ? AND authority IS ? ORDER BY seq LIMIT ?`,
      String(kind), authority == null ? null : String(authority), n);
  }

  /** R9 — the earliest `at` at a level (the watermark §5.1's causes are read against), or null when the level has no
   *  row. An index walk on `observation_log_tally`. */
  /** @param {unknown} level @returns {string | null} */
  firstRowAt(level) {
    const r = this.#one(`SELECT MIN(at) AS at FROM observation_log WHERE level = ?`, String(level));
    return r && r.at ? String(r.at) : null;
  }

  /** R10 — §5: `last_verified` is the latest `PRESENT` row's `at`; unreachable since is the earliest
   *  `LOOKED_INDETERMINATE` after it. DERIVED, rather than a column anybody could set. */
  /** @param {unknown} level @param {unknown} subjectKind @param {unknown} subject */
  verification(level, subjectKind, subject) {
    const present = this.#one(
      `SELECT at, seq FROM observation_log
        WHERE level = ? AND subject_kind = ? AND subject IS ? AND state = 'PRESENT'
        ORDER BY seq DESC LIMIT 1`, level, subjectKind, subject);
    const since = present ? this.#one(
      `SELECT at FROM observation_log
        WHERE level = ? AND subject_kind = ? AND subject IS ? AND state = 'LOOKED_INDETERMINATE'
          AND seq > ? ORDER BY seq ASC LIMIT 1`, level, subjectKind, subject, present.seq) : null;
    return { last_verified: present ? present.at : null, unreachable_since: since ? since.at : null };
  }

  /** R11 — the missing-row rule at one level, its watermark read here: `missingCause` with this log's first row. */
  /** @param {unknown} level @param {{ hasArtifact?: boolean, registeredAt?: SqlValue | undefined }} [arg] @returns {string} */
  missingCauseAt(level, { hasArtifact = false, registeredAt = null } = {}) {
    return missingCause({ hasArtifact, registeredAt, firstRowAt: this.firstRowAt(level) });
  }

  /** R12 — the latest `extract` and `derive` rows of one capture at the content level, the two axes apart. */
  /** @param {unknown} captureSha */
  contentRows(captureSha) {
    /** @param {string} kind @returns {Row | null} */
    const q = (kind) => this.#one(
      `SELECT state, condition, bound, detail, authority_kind, authority, actor_class, actor, at, seq
         FROM observation_log
        WHERE level = 'content' AND subject_kind = 'capture' AND subject = ? AND authority_kind = ?
        ORDER BY seq DESC LIMIT 1`, captureSha, kind);
    return { extraction: q("extract"), index: q("derive") };
  }

  /** R32 (K861, plane R10): this module's share of the instance's figures, exported for `plane`, which registers it
   *  under this module's name through record-core R63 (`src/plane/stats.mjs`: `["observation-log",
   *  ObservationLog.COUNT_KEYS, (ctx, hid) => observationLogOf(ctx).counts(hid)]`); the module registers nothing
   *  itself. Both are purge's proof only:
   *  record-core keeps them off `op=stats`' answer (its R64), and the wire's log count, `observationsNonLead`, is
   *  plane's, not this module's (K861 (2)). */
  static COUNT_KEYS = Object.freeze(["observations", "leads"]);
  /** @type {Readonly<Record<string, string>>} */
  static #COUNTED = Object.freeze({ observations: "observation_log", leads: "leads" });

  /** R32, D-113 (purge PROVES what it took, and §5: *the purge proof's own count stays whole*): R63's `counts(hid)` for
   *  this module's share, which plane registers under this module's name. `observations` is every row of the log,
   *  lead looks and run rows included; `leads` every lead. NEITHER TABLE HAS A COLUMN NAMING A BUNDLE (R23), so there is
   *  nothing for `hid` to subtract and every `hid`, null included, counts whole: `hid` is taken to fit R63's shape and
   *  never read. A figure whose table cannot be read is left out, and R63 answers it null, never zero. Synchronous;
   *  writes nothing; never throws. */
  /** @param {unknown} [hid] @returns {CountsAnswer} */
  counts(hid = null) {
    /** @type {{ [figure: string]: number | null | undefined }} */
    const out = {};
    for (const key of ObservationLog.COUNT_KEYS) {
      try { const r = this.#one(`SELECT count(*) AS c FROM ${ObservationLog.#COUNTED[key]}`); if (r && r.c != null) out[key] = Number(r.c); }
      catch { /* unread: R63 answers it null, never zero */ }
    }
    return out;
  }

  /** connections' R5 provider: the derivation statement of one entity (D-241), from its latest meaning-level row, or
   *  §5.1's cause when there is none (`derivationStatement` says what each means). `hasArtifact` is whether a
   *  connection through the entity is held (the pre-log evidence, the caller's table); `enteredAt` its registration. */
  /** @param {unknown} entityId @param {DerivationStatementArg} [arg] */
  derivationStatementFor(entityId, { enteredAt = null, hasArtifact = false } = {}) {
    const row = entityId == null ? null : this.#one(
      `SELECT at, state, detail FROM observation_log
        WHERE level = 'meaning' AND subject_kind = 'entity' AND subject = ?
        ORDER BY seq DESC LIMIT 1`, String(entityId));
    if (row) return derivationStatement(row);
    return derivationStatement(null, this.missingCauseAt("meaning", { hasArtifact, registeredAt: enteredAt }));
  }

  /* ==================================================================== *
   * THE ROW-WHOLE FENCE (R13), §6: *"a subject discloses a project's interest, so withholding applies row-whole
   * across the fence"*; a subject with its authority nulled still names what was looked for.
   * ==================================================================== */

  /** R13 (N39, K71): a later module answers which bundles a `sweep` or `run` authority names. `resolve(authority,
   *  viewer)` answers an array of bundle ids (the row is visible only when every one is), `true` or `false` (the
   *  module's own decision for this viewer), or null (it holds no such authority: the row falls back to a bundle of
   *  that id). Any other kind is fixed by this module and is refused `AUTHORITY_NOT_RESOLVABLE`. Each kind takes one
   *  resolver, held under the module that holds that authority; a second registration, or one with no function, is
   *  refused by membership's `listenerRefusal` (its R81, N202), the one site that mints those codes, with `{kind}`. */
  /** @param {unknown} kind @param {Resolver} resolve */
  registerAuthority(kind, resolve) {
    if (kind !== "sweep" && kind !== "run" && kind !== "step")
      return { ok: false, reason: "AUTHORITY_NOT_RESOLVABLE", code: "AUTHORITY_NOT_RESOLVABLE", kind: kind ?? null,
               detail: localize("observation-log.index.a_resolver_is_registered_for", "a resolver is registered for one of {RESOLVED_AUTHORITY_KINDS}; the records every other authority kind names are fixed by the observation log", { RESOLVED_AUTHORITY_KINDS: String(RESOLVED_AUTHORITY_KINDS.join(", ")) }) };
    const holder = AUTHORITY_HOLDERS[kind];
    const refused = listenerRefusal(this.resolvers.has(kind) ? { module: holder } : null, holder, resolve, { kind });
    if (refused) return refused;
    this.resolvers.set(kind, resolve);
    return { ok: true, kind };
  }

  /** @param {unknown} id @returns {boolean} */
  #bundleHeld(id) { return !!this.#one(`SELECT 1 AS x FROM bundles WHERE bundle_id = ? LIMIT 1`, id); }
  /** @param {unknown} sha */
  #captureHome(sha) {
    const r = this.#one(`SELECT bundle_id FROM register WHERE capture_sha = ? LIMIT 1`, sha);
    return r && typeof r.bundle_id === "string" ? r.bundle_id : null;
  }

  /** WHICH BUNDLES A ROW NAMES (REC-103), INVERTED RATHER THAN LISTED: an authority kind with no arm here is
   *  UNRESOLVED and withheld, so a tenth kind is refused by default rather than waved through by omission. A NULL
   *  referent names no bundle and discloses nothing, so it passes. `answer` is a resolver's own decision, when one
   *  gave it. */
  /** @param {Row} row @param {Viewer} viewer @returns {{ bundles: string[], unresolved: boolean, answer: boolean | null }} */
  #rowBundles(row, viewer) {
    /** @type {string[]} */
    const out = [];
    let unresolved = false;
    /** @type {boolean | null} */
    let answer = null;
    if (row.result_kind === "capture" && row.result_ref) {
      const b = this.#captureHome(row.result_ref);
      if (b) out.push(b); else unresolved = true;
    }
    if (row.authority != null && row.authority !== "") {
      const a = String(row.authority);
      switch (row.authority_kind) {
        /* `sweep`, `run` and `step`: the module that holds the authority answers (N39): capture-requests names a
           request's target and lead inquiry; ai-runs whether the viewer may read the run; steps whether the viewer
           sees the step (its R18). A step id is never a bundle's, so a `step` row with no resolver is withheld. With none registered, or none that
           holds it, a bundle of that id (`op=monitor`'s look names the bundle it runs under), else unresolved. */
        case "sweep": case "run": case "step": {
          const resolve = this.resolvers.get(row.authority_kind);
          const r = resolve ? resolve(a, viewer) : null;
          if (Array.isArray(r)) { for (const id of r) if (id) out.push(id); break; }
          if (r === true || r === false) { answer = answer === false ? false : r; break; }
          if (this.#bundleHeld(a)) out.push(a); else unresolved = true;
          break;
        }
        /* `authority` AT THESE KINDS IS EITHER A BUNDLE OR A CAPTURE (ratify passes `bundleId || source_capture`),
           and both are bundle-scoped; the bundle is read first. */
        case "ratify": case "link": case "acquire": case "extract": case "derive": {
          const b = this.#bundleHeld(a) ? a : this.#captureHome(a);
          if (b) out.push(b); else unresolved = true;
          break;
        }
        /* A LEAD NAMES NO BUNDLE and its visibility is its AUTHOR's; an OBJECTIVE has no writer. Both withheld. */
        case "lead": case "objective": unresolved = true; break;
        default: unresolved = true; break;
      }
    }
    return { bundles: out, unresolved, answer };
  }

  /** R13 — may `viewer` see this row? A credential with no person behind it sees every row; an absent or unrecognised
   *  viewer sees none; otherwise every bundle the row names must be visible (membership's one predicate), a resolver's
   *  `false` withholds, and an unresolved referent or authority withholds. Whole, never a column blanked. */
  /** @param {Row | null | undefined} row @param {Viewer} viewer @returns {boolean} */
  rowVisible(row, viewer) {
    const gate = viewerPredicate(viewer);
    if (gate.scope === "member") return true;
    if (gate.scope === "DENY" || !row || typeof row !== "object") return false;
    const { bundles, unresolved, answer } = this.#rowBundles(row, viewer);
    if (unresolved || answer === false) return false;
    return bundles.every((id) => this.membership.inSight(id, viewer));
  }

  /** R13's predicate for one viewer, compiled once (the frontier's arms filter many rows). */
  /** @param {Viewer} viewer @returns {(row: Row | null | undefined) => boolean} */
  rowGate(viewer) {
    const gate = viewerPredicate(viewer);
    if (gate.scope === "member") return () => true;
    if (gate.scope === "DENY") return () => false;
    /** @type {Map<string, boolean>} */
    const memo = new Map();
    /** @param {string} id @returns {boolean} */
    const sees = (id) => { if (!memo.has(id)) memo.set(id, this.membership.inSight(id, viewer)); return memo.get(id) ?? false; };
    /** @param {Row | null | undefined} row @returns {boolean} */
    return (row) => {
      if (!row || typeof row !== "object") return false;
      const { bundles, unresolved, answer } = this.#rowBundles(row, viewer);
      if (unresolved || answer === false) return false;
      return bundles.every(sees);
    };
  }

  /* ==================================================================== *
   * MK-4 / IC-135 / IC-136 — THE LEAD (D-194, `MEMBER-KNOWLEDGE-DESIGN.md` §5), R14–R21.
   *
   *   lead      a member AUTHORS a lead — a row in `leads`, and NOTHING in `observation_log`: nobody has looked yet,
   *             and NEVER_LOOKED is never stored.
   *   leadLook  FOLLOWING it: one row of `observation_log` with `authority_kind = 'lead'`, `authority = <lead_id>`,
   *             level `internet`, subject kind `description` and the member's words as the subject — §4.5's row,
   *             through the ONE append site, so every C-22 refusal applies to the look as it is.
   *   leadRead  the lead and every look recorded against it; leadList every lead this viewer may read (D-681).
   *
   * A LEAD IS NEVER EVIDENCE (R25): the id shape (`LEAD-…`) is not a bundle id or a content id, and C-54.1 refuses one
   * BY NAME at every leg grammar. Nothing here mints a bundle or a content row.
   *
   * VISIBILITY IS BOB #14's RULING (2026-09-18): the author; a project's joined (or leaving) participants once the
   * author SHARES it there; a machine credential only within a member's minted scope (stamped as its member); nobody
   * else, and everybody else answered exactly as for a lead that does not exist.
   * ==================================================================== */

  /** @param {LeadCheckCode} code @param {string} detail @param {Record<string, unknown>} [extra] @returns {Refusal} */
  static leadRefusal(code, detail, extra) {
    const row = LEAD_CHECKS[code];
    return { ok: false, reason: code, code, check: row.check, translation: row.translation, detail, ...(extra || {}) };
  }

  /** R19 — BOB #14's LEAD-VISIBILITY RULING AS ONE SQL PREDICATE over a `leads` row aliased `l`, or `null` when this
   *  viewer reaches NO lead at all. It asks WHO the caller is (the positional identity, membership R76), never what
   *  it may see: an administrator reaches no lead by being one. */
  /** @param {Viewer} viewer @param {unknown} [identity] @returns {{ sql: string, args: string[] } | null} */
  leadReach(viewer, identity = null) {
    const who = this.membership.positionalMember(viewer, identity);
    if (who == null) return null;
    return {
      sql: `(l.author = ? OR EXISTS (SELECT 1 AS x FROM lead_shares s JOIN project_participants pp
              ON pp.project_id = s.bundle_id
             WHERE s.lead_id = l.lead_id AND pp.member_id = ? AND pp.state IN ('joined', 'leaving')))`,
      args: [who, who],
    };
  }

  /** WHICH LEAD, and may this viewer read it (R15). The one visibility decision for every act, so the act, the look
   *  and the read cannot disagree. */
  /** @param {unknown} id @param {Viewer} viewer @param {unknown} [identity] */
  #leadFor(id, viewer, identity = null) {
    const lid = typeof id === "string" ? id.trim() : "";
    const reach = this.leadReach(viewer, identity);
    const row = lid && reach ? this.#one(
      `SELECT l.lead_id, l.author, l.words, l.locator, l.at FROM leads l WHERE l.lead_id = ? AND ${reach.sql}`,
      lid, ...reach.args) : null;
    /* DEC-49 REGION is-lead-source */
    if (!row)
      return ObservationLog.leadRefusal("LEAD_NOT_FOUND",
        lid ? localize("observation-log.index.no_lead_is_addressed_by", "no lead is addressed by {lid} in this record", { lid: String(lid.slice(0, 60)) })
            : localize("observation-log.index.pass_lead_hint", "pass lead=<LEAD-…>: the id op=lead returned"), { lead: lid || null });
    /* END DEC-49 REGION is-lead-source */
    return { ok: true, row };
  }

  /** R14 — op=lead, THE ACT. `author` is the control plane's stamp and never the caller's. */
  /** @param {{ words?: unknown, locator?: unknown, author?: unknown }} [arg] */
  lead({ words = null, locator = null, author = null } = {}) {
    const refusal = ObservationLog.leadRefusal;
    const who = typeof author === "string" ? author.trim() : "";
    const typed = typeof words === "string" ? words : "";
    const where = typeof locator === "string" && locator.trim() ? locator : null;
    /** @param {string} s @returns {number} */
    const bytes = (s) => new TextEncoder().encode(s).length;
    /* DEC-49 REGION is-lead-act */
    if (!who || isMachineIdentity(who))
      return refusal("LEAD_NOT_A_MEMBER",
        who ? localize("observation-log.index.who_is_a_machine_credential", "'{who}' is a machine credential. A lead is what a PERSON was told or has reason to believe, in their own name", { who: String(who.slice(0, 60)) })
            : localize("observation-log.index.lead_call_carries_nobody", "this call carries nobody. The plane stamps the author from the credential that asked"));
    if (!typed.trim())
      return refusal("LEAD_NO_WORDS",
        localize("observation-log.index.lead_empty", "the lead is empty. Its words are what the member was told or suspects, as they write it"));
    if (bytes(typed) > CAPTURE_TEXT_UNIT_CAP || (where && bytes(where) > CAPTURE_TEXT_UNIT_CAP))
      return refusal("LEAD_TOO_LONG",
        localize("observation-log.index.bytes_b_of_words_v1", "{bytes} B of words{v1}, over the {CAPTURE_TEXT_UNIT_CAP} B one passage is stored to (CAPTURE_TEXT_UNIT_CAP). Refused rather than cut", { bytes: String(bytes(typed)), v1: String(where ? localize("observation-log.index.and_b_of_locator", " and {bytes} B of locator", { bytes: String(bytes(where)) }) : ""), CAPTURE_TEXT_UNIT_CAP: String(CAPTURE_TEXT_UNIT_CAP) }), { limit: CAPTURE_TEXT_UNIT_CAP });
    /* END DEC-49 REGION is-lead-act */
    const at = stampInstant("second", this.now());
    /* `LEAD-YYYY-MMDD-hex`: the bundle-id SHAPE with a prefix no bundle grammar admits. */
    const tail = [...crypto.getRandomValues(new Uint8Array(6))].map((b) => b.toString(16).padStart(2, "0")).join("");
    const leadId = `LEAD-${at.slice(0, 4)}-${at.slice(5, 7)}${at.slice(8, 10)}-${tail}`;
    this.sql.exec(`INSERT INTO leads (lead_id, author, words, locator, at) VALUES (?, ?, ?, ?, ?)`,
                  leadId, who, typed, where, at);
    return { ok: true, lead_id: leadId, author: who, words: typed, locator: where, at,
             evidence: false, looks: 0, state: "NEVER_LOOKED",
             says: localize("observation-log.index.who_s_lead_is_recorded", "{who}'s lead is recorded. It is somewhere to look and never evidence: no leg can rest on it. Following it is recorded with op=leadlook, and a look that finds nothing is itself a finding with this lead behind it", { who: String(who) }) };
  }

  /** R16 — op=leadshare: THE AUTHOR SHARES ONE LEAD TO ONE PROJECT, authored, dated, never rewritten, and with the
   *  sharer's reason (DEC-88), kept as written. */
  /** @param {{ lead?: unknown, project?: unknown, reason?: unknown, sharer?: unknown, viewer?: Viewer, identity?: unknown }} [arg] */
  leadShare({ lead = null, project = null, reason, sharer = null, viewer = null, identity = null } = {}) {
    const refusal = ObservationLog.leadRefusal;
    const who = typeof sharer === "string" ? sharer.trim() : "";
    const pid = typeof project === "string" ? project.trim() : "";
    const src = this.#leadFor(lead, viewer, identity);
    if (!src.ok) return src;
    const L = src.row;
    const joined = who && pid ? this.#one(
      `SELECT 1 AS x FROM project_participants pp JOIN bundles b ON b.bundle_id = pp.project_id
        WHERE pp.project_id = ? AND pp.member_id = ? AND pp.state IN ('joined', 'leaving')
          AND b.object_type = 'project' LIMIT 1`, pid, who) : null;
    /* DEC-49 REGION is-lead-share */
    if (who !== L.author)
      return refusal("LEAD_SHARE_NOT_AUTHOR",
        localize("observation-log.index.lead_id_was_written_by", "{lead_id} was written by another member; only its author shares it. A machine credential is never the author (the author is a member id, stamped when the lead was written)", { lead_id: String(L.lead_id) }),
        { lead: L.lead_id });
    /* ONE ANSWER for a project that does not exist, one the author cannot see, and one they have not joined. */
    if (!joined)
      return refusal("LEAD_SHARE_NOT_A_PARTICIPANT",
        pid ? localize("observation-log.index.you_are_not_a_joined", "you are not a joined participant of a project addressed by {pid}", { pid: String(pid.slice(0, 60)) })
            : localize("observation-log.index.pass_project_hint", "pass project=<PROJ-…>: the project to share this lead to"),
        { lead: L.lead_id, project: pid || null });
    /* DEC-88 (C-54.12): the sharer's words on why this lead is disclosed to that project. Asked of every share, a
       repeat included: the act is the same act, and its words are refused or accepted the same way. */
    const why = typeof reason === "string" ? reason : null;
    const chars = why == null ? 0 : [...why].length;
    if (why == null || !why.trim() || chars > LEAD_SHARE_REASON_MAX)
      return refusal("LEAD_SHARE_NO_REASON",
        why == null
          ? (reason === undefined || reason === null
              ? localize("observation-log.index.pass_reason_hint", "pass reason=<your words>: why this lead is disclosed to {pid}", { pid: String(pid.slice(0, 60)) })
              : localize("observation-log.index.the_reason_must_be_your", "the reason must be your words, as text; a {v1} was sent", { v1: String(typeof reason) }))
          : !why.trim() ? localize("observation-log.index.the_reason_is_blank_say", "the reason is blank. Say why this lead is disclosed to {pid}", { pid: String(pid.slice(0, 60)) })
          : localize("observation-log.index.the_reason_is_chars_characters", "the reason is {chars} characters, over the {LEAD_SHARE_REASON_MAX} a share's reason is kept to. Refused rather than cut", { chars: String(chars), LEAD_SHARE_REASON_MAX: String(LEAD_SHARE_REASON_MAX) }),
        { lead: L.lead_id, project: pid, limit: LEAD_SHARE_REASON_MAX });
    /* END DEC-49 REGION is-lead-share */
    /* Recorded once (R16): a repeat, in the same second or later, answers `already` with the first sharer, instant
       and reason, and writes nothing. The legacy store compared the instants, which read a same-second repeat as a
       new share. A share recorded before DEC-88 keeps its NULL reason: nothing rewrites it. */
    const prior = this.#one(`SELECT sharer, at, reason FROM lead_shares WHERE lead_id = ? AND bundle_id = ?`, L.lead_id, pid);
    if (!prior)
      this.sql.exec(`INSERT INTO lead_shares (lead_id, bundle_id, sharer, at, reason) VALUES (?, ?, ?, ?, ?)`,
                    L.lead_id, pid, who, stampInstant("second", this.now()), why);
    const r = prior
      || this.#one(`SELECT sharer, at, reason FROM lead_shares WHERE lead_id = ? AND bundle_id = ?`, L.lead_id, pid);
    return { ok: true, lead_id: L.lead_id, project: pid, shared_by: r?.sharer ?? null, at: r?.at ?? null, reason: r?.reason ?? null,
             already: !!prior, evidence: false,
             says: word("observation-log.says.shared_joined_participants", { lead_id: String(L.lead_id), pid: String(pid) }) };
  }

  /** R17, R18: does a look's referent name something this viewer can read? One read per kind (provenance's register read
   *  contract, content's R45), gated through membership's one predicate. */
  /** @param {unknown} kind @param {unknown} ref @param {Viewer} viewer @returns {boolean} */
  referentVisible(kind, ref, viewer) {
    const r = kind === "capture"
      ? this.#one(`SELECT bundle_id FROM register WHERE capture_sha = ? LIMIT 1`, ref)
      : kind === "content" ? this.#one(`SELECT bundle_id FROM content WHERE content_id = ? LIMIT 1`, ref) : null;
    return !!r && this.membership.inSight(r.bundle_id, viewer);
  }

  /** R17 — op=leadlook: FOLLOWING A LEAD, recorded as §4.5's row. */
  /** @param {{ lead?: unknown, state?: unknown, resultKind?: unknown, resultRef?: unknown, condition?: unknown, detail?: unknown, looker?: unknown, viewer?: Viewer, identity?: unknown }} [arg] */
  leadLook({ lead = null, state = null, resultKind = null, resultRef = null, condition = null,
             detail = null, looker = null, viewer = null, identity = null } = {}) {
    const refusal = ObservationLog.leadRefusal;
    const who = typeof looker === "string" ? looker.trim() : "";
    const st = typeof state === "string" ? state.trim() : "";
    const rk = typeof resultKind === "string" && resultKind.trim() ? resultKind.trim() : null;
    const rr = typeof resultRef === "string" && resultRef.trim() ? resultRef.trim() : null;
    const note = typeof detail === "string" && detail.trim() ? detail : null;   // C-54.11 refuses a null one
    /* DEC-49 REGION is-lead-look */
    if (!who || isMachineIdentity(who))
      return refusal("LEAD_LOOK_NOT_A_MEMBER",
        who ? localize("observation-log.index.who_is_a_machine_credential_2", "'{who}' is a machine credential; a machine's search is recorded under its own run (authority_kind run), never under a member's lead", { who: String(who.slice(0, 60)) })
            : localize("observation-log.index.look_call_carries_nobody", "this call carries nobody. The plane stamps who looked from the credential that asked"));
    const src = this.#leadFor(lead, viewer, identity);
    if (!src.ok) return src;
    const L = src.row;
    if (!LEAD_LOOK_OUTCOMES.includes(st))
      return refusal("LEAD_LOOK_STATE",
        st === "NEVER_LOOKED"
          ? localize("observation-log.index.never_looked_is_never_stored", "NEVER_LOOKED is never stored: it is what the record says of a lead with no look at all (OBSERVATION-LOG-DESIGN.md §3). A look that happened found one of {LEAD_LOOK_OUTCOMES}", { LEAD_LOOK_OUTCOMES: String(LEAD_LOOK_OUTCOMES.join(", ")) })
          : localize("observation-log.index.v1_is_not_one_of", "'{v1}' is not one of {LEAD_LOOK_OUTCOMES}", { v1: String(st.slice(0, 40) || "(absent)"), LEAD_LOOK_OUTCOMES: String(LEAD_LOOK_OUTCOMES.join(", ")) }),
        { lead: L.lead_id });
    if ((rk || rr) && !(rk && rr))
      return refusal("LEAD_LOOK_REFERENT",
        localize("observation-log.index.referent_kind_and_id", "a referent is a KIND and an id together (resultKind capture|content, resultRef); one without the other names nothing"), { lead: L.lead_id });
    if (rk && st !== "PRESENT" && st !== "partial")
      return refusal("LEAD_LOOK_REFERENT",
        localize("observation-log.index.a_look_recorded_as_st", "a look recorded as {st} found nothing, so it cannot point at something it found", { st: String(st) }), { lead: L.lead_id });
    if (rk && rk !== "capture" && rk !== "content")
      return refusal("LEAD_LOOK_REFERENT",
        localize("observation-log.index.rk_is_not_something_a", "'{rk}' is not something a look can find: capture or content. An observation referent is a rollup's (REC-100), and a member's look is never a rollup", { rk: String(rk.slice(0, 40)) }), { lead: L.lead_id });
    if (rk && !this.referentVisible(rk, rr, viewer))
      return refusal("LEAD_LOOK_REFERENT",
        localize("observation-log.index.no_rk_rr_is_held", "no {rk} {rr} is held in this record where you can read it. Capture what the look found first, then record the look against it", { rk: String(rk), rr: String((rr ?? "").slice(0, 64)) }), { lead: L.lead_id });
    /* DEC-88 (C-54.11): the looker's words on where they looked and what they found. A look with none is refused,
       never kept with a null detail. */
    if (note == null)
      return refusal("LEAD_LOOK_NO_DETAIL",
        detail === undefined || detail === null
          ? localize("observation-log.index.pass_detail_hint", "pass detail=<your words>: where you looked and what you found")
          : typeof detail !== "string" ? localize("observation-log.index.the_detail_must_be_your", "the detail must be your words, as text; a {v1} was sent", { v1: String(typeof detail) })
          : localize("observation-log.index.look_detail_blank", "the detail is blank. Say where you looked and what you found"),
        { lead: L.lead_id });
    /* END DEC-49 REGION is-lead-look */
    /* C-54.4 (`is-lead-act`): the same rule — refused, never cut — applied to the look's own words. */
    if (new TextEncoder().encode(note).length > CAPTURE_TEXT_UNIT_CAP)
      return refusal("LEAD_TOO_LONG",
        localize("observation-log.index.the_looks_detail_is_over", "the look's detail is over the {CAPTURE_TEXT_UNIT_CAP} B one passage is stored to", { CAPTURE_TEXT_UNIT_CAP: String(CAPTURE_TEXT_UNIT_CAP) }),
        { lead: L.lead_id, limit: CAPTURE_TEXT_UNIT_CAP });
    const bad = this.observe({
      actorClass: "member", actor: who, authorityKind: "lead", authority: L.lead_id,
      level: "internet", subjectKind: "description", subject: L.words,
      state: st, condition, resultKind: rk, resultRef: rr, detail: note,
    });
    if (bad) return { ...bad, lead: L.lead_id };
    const row = this.#one(
      `SELECT seq, at FROM observation_log WHERE authority_kind = 'lead' AND authority = ?
        ORDER BY seq DESC LIMIT 1`, L.lead_id);
    return { ok: true, lead_id: L.lead_id, seq: row ? row.seq : null, at: row ? row.at : null,
             level: "internet", state: st, looked_by: who, result_kind: rk, result_ref: rr,
             evidence: false,
             says: st === "LOOKED_ABSENT"
               ? word("observation-log.says.recorded_followed_lead", { who: String(who) })
               : word("observation-log.says.recorded_followed_lead_lead", { who: String(who), st: String(st), rk: String(rk ? localize("observation-log.index.the_look_found_citable", "the {rk} the look found is what a leg can cite", { rk: String(rk) }) : localize("observation-log.index.nothing_found_citable", "nothing it found is citable through it")) }) };
  }

  /** R18, R21 — op=leadread: the lead and its looks, bounded, the bound published, with the vocabulary (D-682). */
  /** @param {{ id?: unknown, limit?: unknown, viewer?: Viewer, identity?: unknown }} [arg] */
  leadRead({ id = null, limit = null, viewer = null, identity = null } = {}) {
    const src = this.#leadFor(id, viewer, identity);
    if (!src.ok) return src;
    const L = src.row;
    const cap = Math.max(1, Math.min(Math.floor(Number(limit) || LEAD_READ_LIMIT_DEFAULT), LEAD_READ_LIMIT_MAX));
    const rows = this.#rows(
      `SELECT seq, at, actor, authority_kind, authority, level, subject_kind, state, condition,
              result_kind, result_ref, detail
         FROM observation_log WHERE authority_kind = 'lead' AND authority = ?
        ORDER BY seq LIMIT ?`, L.lead_id, cap + 1);
    const page = rows.slice(0, cap);
    const looks = page.map((r) => {
      /* A referent this viewer can no longer read is NOT published; the row is. */
      const visible = !r.result_kind || this.referentVisible(r.result_kind, r.result_ref, viewer);
      return { seq: r.seq, at: r.at, looked_by: r.actor, authority_kind: r.authority_kind,
               authority: r.authority, level: r.level, subject_kind: r.subject_kind, state: r.state,
               condition: r.condition, detail: r.detail,
               result_kind: visible ? r.result_kind : null, result_ref: visible ? r.result_ref : null,
               coverage: observationCoverage({ state: r.state, resultRef: r.result_ref }) };
    });
    /* WHERE IT IS SHARED, as far as this viewer may know: the author sees every share; a participant only the
       projects they have joined. Bounded by the read's own `limit`, the cut published. */
    const me = this.membership.positionalMember(viewer, identity);
    const sharesRaw = this.#rows(
      `SELECT s.bundle_id AS project, s.sharer AS shared_by, s.at, s.reason FROM lead_shares s
        WHERE s.lead_id = ? AND (? = 1 OR EXISTS (SELECT 1 FROM project_participants pp
          WHERE pp.project_id = s.bundle_id AND pp.member_id = ? AND pp.state IN ('joined', 'leaving')))
        ORDER BY s.at, s.bundle_id LIMIT ?`, L.lead_id, me === L.author ? 1 : 0, me ?? "", cap + 1);
    const last = this.#one(
      `SELECT state FROM observation_log WHERE authority_kind = 'lead' AND authority = ?
        ORDER BY seq DESC LIMIT 1`, L.lead_id);
    const latest = last ? last.state : null;
    return {
      ok: true, lead_id: L.lead_id, author: L.author, words: L.words, locator: L.locator, at: L.at,
      evidence: false, shared_to: sharesRaw.slice(0, cap), shared_to_truncated: sharesRaw.length > cap,
      limit: cap, truncated: rows.length > cap, looks,
      /* §5.1 AT THIS SUBJECT: a lead and its looks are written after the log existed and cleared only together, by
         the whole-store purge, so a lead with no look has had nobody look. */
      state: latest || "NEVER_LOOKED",
      vocabulary: LEAD_VOCABULARY,
      says: !looks.length
        ? word("observation-log.says.nobody_followed_lead")
        : word("observation-log.says.look_recorded_against", { looks: String(looks.length), cap: String(rows.length > cap ? "+" : ""), latest: String(latest) }),
    };
  }

  /** R20 — D-681, op=leadlist: THE LEADS THIS VIEWER MAY READ, EACH ONCE, WITH ITS OWN LATEST STATE. The frontier's
   *  `looked` keeps the latest look per SUBJECT (a lead's words), so a lead whose words repeated another readable lead
   *  looked at later vanished from a member's list; this read is keyed on the lead. Fenced by `leadReach` INSIDE the
   *  statement; a viewer who reaches none gets the empty answer, never a refusal that says leads exist. `state` is
   *  `leadRead`'s own for the same lead. Newest first, and within one second in the order the record received them. */
  /** @param {{ limit?: unknown, viewer?: Viewer, identity?: unknown }} [arg] */
  leadList({ limit = null, viewer = null, identity = null } = {}) {
    const cap = Math.max(1, Math.min(Math.floor(Number(limit) || LEAD_LIST_LIMIT_DEFAULT), LEAD_LIST_LIMIT_MAX));
    const reach = this.leadReach(viewer, identity);
    if (!reach)
      return { ok: true, limit: cap, truncated: false, leads: [],
               empty: { cause: "no_leads_visible", says: LEAD_LIST_EMPTY }, note: LEAD_LIST_NOTE,
               vocabulary: LEAD_VOCABULARY };
    const rows = this.#rows(
      `SELECT l.lead_id, l.author, l.words, l.locator, l.at,
              (SELECT o.state FROM observation_log o WHERE o.authority_kind = 'lead' AND o.authority = l.lead_id
                ORDER BY o.seq DESC LIMIT 1) AS latest_state,
              (SELECT o.at FROM observation_log o WHERE o.authority_kind = 'lead' AND o.authority = l.lead_id
                ORDER BY o.seq DESC LIMIT 1) AS latest_at,
              (SELECT COUNT(*) FROM observation_log o WHERE o.authority_kind = 'lead'
                  AND o.authority = l.lead_id) AS looks
         FROM leads l
        WHERE ${reach.sql}
        ORDER BY l.at DESC, l.rowid DESC
        LIMIT ?`, ...reach.args, cap + 1);
    const leads = rows.slice(0, cap).map((r) => ({
      lead_id: r.lead_id, author: r.author, words: r.words, locator: r.locator, at: r.at,
      state: r.latest_state || "NEVER_LOOKED", looked_at: r.latest_at ?? null, looks: r.looks, evidence: false,
    }));
    return { ok: true, limit: cap, truncated: rows.length > cap, leads,
             empty: leads.length ? null : { cause: "no_leads_visible", says: LEAD_LIST_EMPTY },
             note: LEAD_LIST_NOTE, vocabulary: LEAD_VOCABULARY };
  }
}

/** @type {WeakMap<object, ObservationLog>} */
const instances = new WeakMap();

/** The one observation-log instance for `host` (the Durable Object's `ctx`, with its `storage`); `deps` are read on
 *  the first call only. At creation it declares its tables with their classes (R23, R35) and registers its writers
 *  with provenance's receipt (R5) and testimony slot (R30), extraction's reading notice (R6–R8) and index notice (R7),
 *  and, when `deps.capture` is given, capture's `observation` event (R31). A refused table declaration or testimony
 *  registration is a defect of the wiring and throws. */
/** @param {{ storage: Storage }} host @param {Deps} [deps] @returns {ObservationLog} */
export function observationLogOf(host, deps) {
  let o = instances.get(host);
  if (!o) {
    const d = deps || {};
    const record = d.record || recordOf(host);
    const membership = d.membership || membershipOf(host, { record });
    /* R35: declared explicitly with their classes; a refused declaration is a defect of the wiring and throws before
       an instance is held, so no later call is answered by one whose tables were never declared. */
    const declared = record.declareTable(OBSERVATION_LOG_MODULE, OBSERVATION_LOG_TABLES.map((t) => ({ ...t })));
    if (declared && declared.ok === false)
      throw new Error(`observation-log: record-core refused its table declaration: ${declared.reason} (${declared.table})`);
    const self = new ObservationLog({ storage: d.storage || host.storage, record, membership, now: d.now || null });
    o = self;
    instances.set(host, self);
    /** @type {ProvenanceDep | null} */
    const provenance = d.provenance === undefined ? provenanceOf(host) : d.provenance;
    if (provenance && typeof provenance.onReceipt === "function")
      provenance.onReceipt(OBSERVATION_LOG_MODULE, (e) => self.receiptLook(e));
    if (provenance && typeof provenance.onTestimony === "function") {
      const r = provenance.onTestimony(OBSERVATION_LOG_MODULE, { project: (t) => self.testimonyLook(t) });
      if (r && r.ok === false)
        throw new Error(`observation-log: provenance refused its testimony registration: ${r.code || r.reason}`);
    }
    if (d.capture) self.listenToCapture(d.capture);
    self.listenTo(d.extraction === undefined ? extractionOf(host) : d.extraction);
    self.attachMeaning({ entities: d.entities || null, connections: d.connections || null });
  }
  return o;
}

/** The op handlers the control plane routes to (K3): `lead`, `leadlook`, `leadshare`, `leadread`, `leadlist`. The
 *  author, looker, sharer, viewer and identity come from the QUERY STRING, where the control plane stamped them, and
 *  never from the body — a body field a caller can fill is a name a machine can post (§7). */
/** @param {ObservationLog} o @param {URL} url @param {OpBody} body
 *  @returns {{ lead: () => unknown, leadlook: () => unknown, leadshare: () => unknown, leadread: () => unknown, leadlist: () => unknown }} */
export function observationLogOps(o, url, body) {
  /** @param {string} k @returns {string | null} */
  const q = (k) => url.searchParams.get(k);
  return {
    lead: () => o.lead({ words: body ? body.words : null, locator: body ? body.locator : null, author: q("author") }),
    leadlook: () => o.leadLook({
      lead: (body && body.lead) || q("lead"), state: body ? body.state : null,
      resultKind: body ? body.resultKind : null, resultRef: body ? body.resultRef : null,
      condition: body ? body.condition : null, detail: body ? body.detail : null,
      looker: q("looker"), viewer: q("viewer"), identity: q("identity") }),
    leadshare: () => o.leadShare({
      lead: (body && body.lead) || q("lead"), project: (body && body.project) || q("project"),
      reason: body && body.reason !== undefined && body.reason !== null ? body.reason : q("reason"),
      sharer: q("sharer"), viewer: q("viewer"), identity: q("identity") }),
    leadread: () => o.leadRead({ id: q("id"), limit: q("limit"), viewer: q("viewer"), identity: q("identity") }),
    leadlist: () => o.leadList({ limit: q("limit"), viewer: q("viewer"), identity: q("identity") }),
  };
}

/* R39 (T51; K4168; op-declarations R80, op-grades R49): the ops this module serves that the screens send, declared by their owner beside
   the ops map: each row's class, weight and description are the op's existing rows', its fields are what the arm reads. */
export const DECLARED_OPS = Object.freeze({
  lead: { classes: ["admin","member"], mutating: true, weight: "reasoned", description: localize("observation-log.declared.lead", "member-directed: a member writes a lead in their own words, keyed by nothing the record holds; writes a `leads` row and no edge, and is never evidence"),
    fields: { accepts: ["words","locator"], requires: ["words"] } },
  leadlook: { classes: ["admin","member"], mutating: true, weight: "reasoned", description: localize("observation-log.declared.leadlook", "lead-directed: a member records following a lead, keyed by lead id; with the looker's words on where they looked and what they found, now required (observation-log R17, C-54.11; DEC-88: `reasoned`); writes one observation_log row under authority_kind lead"),
    fields: { accepts: ["lead","state","resultKind","resultRef","condition","detail"], requires: ["lead","state","detail"] } },
  leadshare: { classes: ["admin","member"], mutating: true, weight: "reasoned", description: localize("observation-log.declared.leadshare", "lead-directed: the lead's author shares it to one project they have joined, keyed by (lead id, project), with the sharer's reason for telling that project, now required (observation-log R16, C-54.12; DEC-88: `reasoned`); writes a `lead_shares` row and no edge"),
    fields: { accepts: ["lead","project","reason"], requires: ["lead","project","reason"] } },
  leadread: { classes: ["admin","member","probe"], mutating: false, weight: "read", description: localize("observation-log.declared.leadread", "read: one lead by id — its words, its author, and every look recorded against it; readable by its author, by the joined participants of a project it was shared to, and by a machine credential only within a member's minted scope"),
    fields: { accepts: ["id","limit"], requires: ["id"] } },
  leadlist: { classes: ["admin","member","probe"], mutating: false, weight: "read", description: localize("observation-log.declared.leadlist", "read: the leads this viewer may read, each once — `leadread`'s fence over a list; writes nothing"),
    fields: { accepts: ["limit"], requires: [] } },
});

