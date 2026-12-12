/* publish-schedule — publishing a signed case edition at a set time (requirements:
 * `build/requirements/publish-schedule.md` R1–R11; DEC-147). Built by copy (K624) at publication's third split for size
 * (K617, K2418, K2438; N823; T41-37), no requirement changing meaning: `./schedule.mjs` is `publication/schedule.mjs`
 * whole, and this file holds what `publication/index.mjs` held of it (the publisher's and the listeners' registrations,
 * the delegates and the three ops), with the table (`./schema.mjs`) and row C-122.5 (`./checks.mjs`).
 *
 * The case ceremony (`ratification`, `op=publishat`) sets a signed edition to wait (R1); the one publisher `ratification`
 * registers (R2) checks it again at its time and commits through `publication` R22; an owner moves or cancels it until
 * then (R3, `op=publishatmove`, `op=publishatcancel`); R4 lists them (`op=publishschedule`) for the case and the queue;
 * R2's wake and R6's notice serve `scheduler`; R7 answers the waiting edition to `case-authoring`. This module never
 * calls `publication` R22 itself, and never writes `publication`'s tables: it reads `cases` and `case_documents` under
 * `publication` R40 and `publication.hasCaseStanding` (its R1) for standing.
 *
 * THE SEAM (R8; K31's pattern, as `publication` R61): at creation this module registers with `publication` R77
 * (`registerWaitingEditions`) the source `publication` reads a waiting edition through: `isWaiting(caseId, edition)`
 * (`publication` R21's waiting clause), `signedAtOf(caseId, edition)` (R5, for `publication` R70's `signed_at`) and
 * `signerOf(caseId, edition)` (K2529, for `publication` R76's signer and deliverer).
 * Until `publication` offers R77 (T41-36, K2483) nothing is registered, and `publication` reads its own copy, as today.
 *
 * REACHED as `publishScheduleOf(host, deps)` (K61): one instance per host, created on the first call with `deps`. At
 * creation it creates `scheduled_editions` (the same DDL `publication` created, so a running store's rows are kept),
 * declares it to record-core (R10; the answer kept as `purgeDeclaration`, so a refused one, TABLE_DECLARED while
 * `publication` still declares the table, is seen and never thrown), and registers R8. `deps` (each reached through its
 * factory on the same host unless given; a test passes its own):
 *   storage       the host's `storage.sql` (the same storage as `publication`'s, so both read one table).
 *   record        `transact`, `getSetting("jurisdiction_profiles")` (R1), `declareTable` (R10).
 *   localFacts    the governing zone (R1): `local-facts`' instance, by default made on the host on first read; a test may
 *                 pass its own, or null for none.
 *   membership    `isProjectOwner` (R3); `viewerPredicate` and `listenerRefusal` are its exported rules.
 *   publication   `hasCaseStanding` (its R1; R3, R4), `registerWaitingEditions` (its R77; R8).
 *   now           the clock for the instants it writes, an ISO string (default: the wall clock). */

import { recordOf } from "../record-core/index.mjs";
import { membershipOf, listenerRefusal } from "../membership/index.mjs";
import { publicationOf } from "../publication/index.mjs";
import { localFactsOf } from "../local-facts/index.mjs";
import { PUBLISH_SCHEDULE_DECLARATIONS, migratePublishSchedule } from "./schema.mjs";
import * as schedule from "./schedule.mjs";
import { localize } from "../setup-words/index.mjs";

/** @import { RecordCore, SqlHandle, Refusal as RecordRefusal } from "../record-core/index.mjs" */
/** @import { Membership } from "../membership/index.mjs" */
/** @import { LocalFacts } from "../local-facts/index.mjs" */
/** @import { PublicationHost } from "../publication/index.mjs" */
/** @import { ScheduleEntry, PublishEntry, PublisherAnswer, MoveArgs, CancelArgs, ScheduleArgs, ScheduledEditionsArgs, ScheduleAnswer, MoveAnswer, EditionsAnswer, DueAnswer, SignerOf, ScheduleRefusal } from "./schedule.mjs" */
/** R7: a case's waiting edition, as `waitingEditionOf` answers it (null when none waits). @typedef {import("./schedule.mjs").WaitingEdition} WaitingEdition */

export { SCHEDULED_EDITIONS_MAX, SCHEDULE_STATES, SCHEDULED_CHECK_UNAVAILABLE, CASE_FILE_MAX, CASE_FILE_CODE_MAX } from "./schedule.mjs";
export { PUBLISH_SCHEDULE_SCHEMA, PUBLISH_SCHEDULE_TABLES, PUBLISH_SCHEDULE_DECLARATIONS } from "./schema.mjs";
export { PUBLISH_SCHEDULE_CHECKS } from "./checks.mjs";

/** @param {unknown} v @returns {string} */
const str = (v) => (typeof v === "string" && v.trim() ? v.trim() : "");

/**
 * R2: the one publisher of a waiting edition, as `ratification` registers it. It may answer at once or with a Promise.
 * @typedef {{publishScheduled: (entry: PublishEntry, now: string) => PublisherAnswer | Promise<PublisherAnswer>}} ScheduledPublisherArg
 */
/** R2: the publisher as held, with the module that registered it. @typedef {{module: string, publishScheduled: (entry: PublishEntry, now: string) => PublisherAnswer | Promise<PublisherAnswer>}} ScheduledPublisher */
/** R6: what a listener is told. @typedef {{publishAt: string | null}} PublishWakeNotice */
/** R6: one registered listener. @typedef {{module: string, fn: (notice: PublishWakeNotice) => unknown}} PublishListener */
/** R2: a refusal of a publisher's registration. @typedef {{ok: false, reason: "PROVIDER_MALFORMED" | "PROVIDER_DECLARED", detail: string, module?: string}} RegistrationRefusal */
/** R6: membership's refusal of a listener, as `listenerRefusal` answers it. @typedef {NonNullable<ReturnType<typeof listenerRefusal>>} ListenerRefused */
/**
 * R8: what `publication` R77 takes: the source it reads a waiting edition through.
 * @typedef {{module: string, isWaiting: (caseId: unknown, edition: unknown) => boolean, signedAtOf: (caseId: unknown, edition: unknown) => string | null, signerOf: (caseId: unknown, edition: unknown) => SignerOf | null}} WaitingEditionsSource
 */
/** R8: publication R77's answer to the registration, as this module keeps it. @typedef {{readonly ok?: boolean, readonly reason?: string}} WaitingSourceAnswer */
/**
 * What this module reads of `publication`: its R1 standing and its R77 registration (offered once T41-36 merges).
 * @typedef {Object} PublicationDoors
 * @property {(doc: {readonly text: string, readonly case_id: string}, viewer: string | null) => boolean} hasCaseStanding a `case_documents` row's `text` and `case_id`, read under its R40
 * @property {(source: WaitingEditionsSource) => WaitingSourceAnswer} [registerWaitingEditions]
 */
/** The host's storage, as `publishScheduleOf` reads it. @typedef {{sql: SqlHandle}} ScheduleStorage */
/**
 * The instance's dependencies (each reached through its factory on the same host unless given).
 * @typedef {Object} ScheduleDeps
 * @property {ScheduleStorage} storage
 * @property {RecordCore} record
 * @property {Membership} membership
 * @property {PublicationDoors} publication
 * @property {(() => LocalFacts | null) | null} [localFacts]
 * @property {(() => string) | null | undefined} [now] the clock, an ISO string
 */
/**
 * What `publishScheduleOf` takes: each absent dependency is made on the host.
 * @typedef {Object} ScheduleDepsArg
 * @property {ScheduleStorage} [storage]
 * @property {RecordCore} [record]
 * @property {Membership} [membership]
 * @property {PublicationDoors} [publication]
 * @property {LocalFacts | null} [localFacts] the instance, or null for none
 * @property {(() => string) | null} [now]
 */
/** The host `publishScheduleOf` keys its instance by: publication's, as the providers it reaches on the same host take it. @typedef {PublicationHost} ScheduleHost */

export class PublishSchedule {
  /** @type {ScheduledPublisher | null} */
  #publisher = null;        // R2 (K1790): {module, publishScheduled}, filled once by ratification
  /** @type {PublishListener[]} */
  #publishListeners = [];   // R6 (K1816): [{module, fn}], one per module
  /** @type {{ok: true} | RecordRefusal | null} */
  purgeDeclaration = null;  // R10: record-core's answer to this module's declaration, set at creation
  /** @type {WaitingSourceAnswer | null} */
  waitingSource = null;     // R8: publication R77's answer to this module's registration, or null when R77 is not offered

  /** @type {() => LocalFacts | null} */
  #localFacts = () => null;

  /** @param {ScheduleDeps} deps */
  constructor({ storage, record, membership, publication, localFacts = null, now = null }) {
    /** @type {SqlHandle} */
    this.sql = storage.sql;
    /** @type {RecordCore} */
    this.record = record;
    /** @type {Membership} */
    this.membership = membership;
    /** @type {PublicationDoors} */
    this.publication = publication;
    if (typeof localFacts === "function") this.#localFacts = localFacts;
    /** @type {() => string} the clock, an ISO string */
    this.now = typeof now === "function" ? now : () => new Date().toISOString();
  }

  /** R1: `local-facts`' instance, which answers the governing zone (its R2), or null when none is made.
   *  @returns {LocalFacts | null} */
  localFacts() {
    try { return this.#localFacts(); } catch { return null; }
  }

  /** @returns {void} */
  migrate() { migratePublishSchedule(this.sql); }

  /* ---------------------------------------------------------------- R2, R6: the registrations */

  /** R2 (K1790): `ratification` fills, once at start, the one publisher of a waiting edition:
   *  `publishScheduled(entry, now)` → `{published: true, published_at, after: {containers}}` or
   *  `{stopped: [{code, translation}]}`; `containers` is `[{case, edition, built, code?}]`, one per case file the publisher
   *  assembled (G54), stored at settle and stated as `case_file_at_settle`; an answer without it states `unknown`. Called as
   *  `registerScheduledPublisher(publisher)` or `registerScheduledPublisher(module, publisher)`; a second registration is
   *  refused `PROVIDER_DECLARED`, one without the door `PROVIDER_MALFORMED`. With none, a due edition is stopped
   *  `SCHEDULED_CHECK_UNAVAILABLE` and never published unchecked.
   *  @param {unknown} moduleOrPublisher the module's name, or the publisher (`ScheduledPublisherArg`)
   *  @param {unknown} [maybePublisher] the publisher, after the module's name
   *  @returns {{ok: true, module: string} | RegistrationRefusal} */
  registerScheduledPublisher(moduleOrPublisher, maybePublisher = undefined) {
    const pub = typeof moduleOrPublisher === "string" ? maybePublisher : moduleOrPublisher;
    const module = typeof moduleOrPublisher === "string" ? str(moduleOrPublisher) : str(pub && typeof pub === "object" && "module" in pub ? pub.module : undefined) || "unnamed";
    if (!pub || typeof pub !== "object" || !isPublisher(pub))
      return { ok: false, reason: "PROVIDER_MALFORMED", detail: "the scheduled publisher gives the door publishScheduled" };
    if (this.#publisher)
      return { ok: false, reason: "PROVIDER_DECLARED", module: this.#publisher.module,
               detail: localize("publish-schedule.index.the_scheduled_publisher_is_already", "the scheduled publisher is already registered by {module}", { module: String(this.#publisher.module) }) };
    this.#publisher = { module, publishScheduled: pub.publishScheduled };
    return { ok: true, module };
  }
  /** R2: the registered publisher, or null. @returns {ScheduledPublisher | null} */
  scheduledPublisher() { return this.#publisher; }

  /** R6 (K1811, K1816; answers R27's model): one listener per module, refused through `membership.listenerRefusal`,
   *  told `{publishAt}` (R2's `publishWake()` as it then stands) once after an edition is set to wait (R1), its time
   *  moved or cancelled (R3), or a due edition taken (R2), so `scheduler` re-arms its alarm. Writes nothing.
   *  @param {unknown} module @param {unknown} fn `(notice: PublishWakeNotice) => unknown`
   *  @returns {{ok: true, module: string} | ListenerRefused | null} null never in practice: `listenerRefusal` refuses
   *  every module that is not a text and every fn that is not a function */
  onPublishScheduled(module, fn) {
    const bad = listenerRefusal(this.#publishListeners, module, fn);
    if (bad || typeof module !== "string" || !isListenerFn(fn)) return bad;
    this.#publishListeners.push({ module, fn });
    return { ok: true, module };
  }
  /** R6: the listeners, for ./schedule.mjs. @returns {PublishListener[]} */
  publishListeners() { return this.#publishListeners; }

  /* ---------------------------------------------------------------- R1–R5, R7, R8 (./schedule.mjs) */

  /** R1. @param {ScheduleArgs} [a] @returns {ScheduleAnswer} */
  scheduleEdition(a) { return schedule.scheduleEdition(this, a); }
  /** R2. @returns {string | null} */
  publishWake() { return schedule.publishWake(this); }
  /** R2. @param {unknown} [now] @returns {Promise<DueAnswer>} */
  publishDue(now) { return schedule.publishDue(this, now); }
  /** R3. @param {MoveArgs} [a] @returns {MoveAnswer} */
  publishAtMove(a) { return schedule.publishAtMove(this, a); }
  /** R3. @param {CancelArgs} [a] @returns {MoveAnswer} */
  publishAtCancel(a) { return schedule.publishAtCancel(this, a); }
  /** R4. @param {ScheduledEditionsArgs} [a] @returns {EditionsAnswer} */
  scheduledEditions(a) { return schedule.scheduledEditions(this, a); }
  /** R1: the group's time zone as R1 reads it (local-facts first, then the profiles), or null. @returns {string | null} */
  groupZone() { return schedule.groupZone(this); }
  /** R7 (N681): the case's waiting edition, or null, for `case-authoring` (its R58, R59).
   *  @param {unknown} caseId @returns {WaitingEdition | null} */
  waitingEditionOf(caseId) { return schedule.waitingEditionOf(this, caseId); }
  /** R8: whether a case edition waits (`publication` R21's waiting clause). @param {unknown} caseId @param {unknown} edition @returns {boolean} */
  isWaiting(caseId, edition) { return schedule.isWaiting(this, caseId, edition); }
  /** R5, R8: a waiting case edition's signing instant, or null. @param {unknown} caseId @param {unknown} edition @returns {string | null} */
  signedAtOf(caseId, edition) { return schedule.signedAtOf(this, caseId, edition); }
  /** R8 (K2529): a waiting case edition's `{signer, delivered_by}`, or null. @param {unknown} caseId @param {unknown} edition @returns {SignerOf | null} */
  signerOf(caseId, edition) { return schedule.signerOf(this, caseId, edition); }

  /** R8: the source `publication` R77 takes, its two doors bound to this instance. @returns {WaitingEditionsSource} */
  waitingEditions() {
    return { module: "publish-schedule", isWaiting: (c, e) => this.isWaiting(c, e), signedAtOf: (c, e) => this.signedAtOf(c, e),
             signerOf: (c, e) => this.signerOf(c, e) };
  }
}

/** @param {object} pub @returns {pub is ScheduledPublisherArg} */
const isPublisher = (pub) => "publishScheduled" in pub && typeof pub.publishScheduled === "function";
/** @param {unknown} fn @returns {fn is (notice: PublishWakeNotice) => unknown} */
const isListenerFn = (fn) => typeof fn === "function";

/** @type {WeakMap<object, PublishSchedule>} */
const instances = new WeakMap();

/** The one instance for a host (K61). The first call creates it with `deps`, creates `scheduled_editions`, declares it
 *  (R10), and registers R8's source with `publication` once it offers `registerWaitingEditions` (its R77; K2483).
 *  @param {ScheduleHost} host @param {ScheduleDepsArg | null} [deps] @returns {PublishSchedule} */
export function publishScheduleOf(host, deps) {
  let ps = instances.get(host);
  if (!ps) {
    const d = deps || {};
    const storage = d.storage || host.storage;
    const record = d.record || recordOf(host);
    const membership = d.membership || membershipOf(host, { record });
    /** @type {PublicationDoors} */
    const publication = d.publication || publicationOf(host, { record, membership });
    /* R1: the governing zone is local-facts' (its R2), made on first read as retrieval R69 makes it; a test passes its own. */
    const localFacts = d.localFacts !== undefined ? () => d.localFacts ?? null
                                                  : () => localFactsOf(host, { storage, record, membership });
    ps = new PublishSchedule({ storage, record, membership, publication, localFacts, now: d.now });
    instances.set(host, ps);
    ps.migrate();
    /* R10: the declaration's answer is kept, so a refused one (TABLE_DECLARED: nothing declared) is seen. */
    ps.purgeDeclaration = record.declareTable("publish-schedule", PUBLISH_SCHEDULE_DECLARATIONS.map((t) => ({ ...t })));
    /* R8 (K2483): only once publication offers R77; until then publication reads its own copy. */
    if (publication && typeof publication.registerWaitingEditions === "function") {
      try { ps.waitingSource = publication.registerWaitingEditions(ps.waitingEditions()); }
      catch { ps.waitingSource = { ok: false, reason: "PROVIDER_MALFORMED" }; }
    }
  }
  return ps;
}

/** The module's ops (K3), as entries of the plane's op map (`plane/store.mjs`). R3, R4 (DEC-147): `by` and `viewer` the
 *  control plane's stamps, read from the query, so a caller's own copy in a body never wins; an absent viewer is no
 *  viewer at all, never the plane's whole read.
 *  @param {PublishSchedule} ps @param {URL} url @param {unknown} body the request's body, this module's own door (R2)
 *  @returns {{publishatmove: () => MoveAnswer, publishatcancel: () => MoveAnswer, publishschedule: () => EditionsAnswer}} */
export function publishScheduleOps(ps, url, body) {
  /** @param {string} k */
  const q = (k) => url.searchParams.get(k);
  /** @type {{case?: unknown, edition?: unknown, at?: unknown}} the op's own body, decoded here (R2) */
  const b = body && typeof body === "object" ? body : {};
  return {
    publishatmove: () => ps.publishAtMove({ case: b.case, edition: b.edition, at: b.at, by: q("by") }),
    publishatcancel: () => ps.publishAtCancel({ case: b.case, edition: b.edition, by: q("by") }),
    publishschedule: () => ps.scheduledEditions({ case: q("case"), state: q("state"), after: q("after"),
                                                  limit: q("limit"), viewer: q("viewer") || "" }),
  };
}

/* R12 (T51; K4168; op-declarations R80, op-grades R49): the ops this module serves that the screens send, declared by their owner beside
   the ops map: each row's class, weight and description are the op's existing rows', its fields are what the arm reads. */
export const DECLARED_OPS = Object.freeze({
  publishatcancel: { classes: ["admin","member","probe"], machineClasses: [], mutating: true, weight: "reversible", description: localize("publish-schedule.declared.publishatcancel", "case-directed: keyed by a case edition waiting to be published, reached from the case and the owner's queue; an owner's act until the set time"),
    fields: { accepts: ["case","edition"], requires: ["case","edition"] } },
  publishatmove: { classes: ["admin","member","probe"], machineClasses: [], mutating: true, weight: "irreversible", description: localize("publish-schedule.declared.publishatmove", "case-directed: keyed by a case edition waiting to be published, reached from the case and the owner's queue; an owner's act until the set time"),
    fields: { accepts: ["case","edition","at"], requires: ["case","edition","at"] } },
});
