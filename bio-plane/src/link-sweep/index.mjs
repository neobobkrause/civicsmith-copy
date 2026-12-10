/* link-sweep — the ratified link sweep (requirements: `build/requirements/link-sweep.md`; Intake Doctrine §4, §6, §9):
 * a sweep's definition and who may write one, its run for `scheduler`, and what members need to look at. The daemon it
 * runs under, with its pause, its idempotence key and its landing, is `monitoring`'s.
 *
 * Split from `monitoring` with N506 (K617, K1159; T24): `monitoring/sweep.mjs` and `sweep-match.mjs`, the sweep's
 * share of `checks.mjs` (C-18.16–C-18.18 and C-18.5's sweep arm) and of `schema.mjs` (`sweep_runs`, `sweep_filed`),
 * and the sweep services of `index.mjs` (`sweepDue`, `sweepWake`, `sweepTick`, `sweeps`, `sweepConditions`, the scope
 * check's registration, the `sweeps` route). Monitoring R53–R64 are R1–R12 here, no meaning changed.
 *
 * REACHED as `linkSweepOf(host, deps)` (K61): one instance per host, created on the first call. At creation it creates
 * its tables and declares them to record-core's purge, hands monitoring its share of C-18.5, the fence and the slate
 * (`registerSweep`, monitoring R66), and registers with capture-requests the scope check its R45 calls (R12) when
 * `captureRequests` is given, else on the first sweep service asked (so the composition root's own capture-requests,
 * built with its deps, is the one reached).
 * `deps` (each reached through its factory on the same host unless given; a test passes its own): `record`,
 * `membership`, `promotion` (layer 2); `capture` (`acquire`, `sourceReachability`, `heldCount`); `observationLog`
 * (its one append); `projectStage` (R4's closed test); `captureRequests` (R12); `monitoring` (`sweepHost`,
 * `registerSweep`: its R65, R66); `now`, the instance clock in milliseconds.
 *
 * READ CONTRACTS it joins in its own SQL: record-core's `bundles` and `files` (R4, R9's `data/gathering.json`, R12's
 * requests), provenance's `register` and `captured_locators` (R6's `already_held`), as `monitoring` read them. */

import { recordOf } from "../record-core/index.mjs";
import { membershipOf } from "../membership/index.mjs";
import { promotionOf } from "../promotion/index.mjs";
import { captureOf } from "../capture/index.mjs";
import { observationLogOf } from "../observation-log/index.mjs";
import { projectStageOf } from "../project-stage/index.mjs";
import { captureRequestsOf } from "../capture-requests/index.mjs";
import { monitoringOf } from "../monitoring/index.mjs";
import { LinkSweep, LINK_SWEEP_MODULE } from "./sweep.mjs";
import { LINK_SWEEP_TABLES } from "./schema.mjs";
import { localize } from "../setup-words/index.mjs";

export { LinkSweep, LINK_SWEEP_MODULE, linksOf, SWEEP_TICK_BATCH, SWEEP_RUNS_SHOWN, SWEEP_CONDITION_KINDS, SWEEP_ACTOR,
         SWEEP_PURPOSE, SWEEP_CONSUMER, ANOMALY_MIN_RUNS, ANOMALY_WINDOW, ANOMALY_FACTOR, ANOMALY_FLOOR, ANOMALY_DRY_MEDIAN,
         SILENT_RUNS } from "./sweep.mjs";
export * from "./checks.mjs";
export { compileTerm, inScope, cut, isCut, TERM_MAX, MATCH_TEXT_MAX, TERM_PROGRAM_MAX, TERM_REPEAT_MAX } from "./sweep-match.mjs";
export { LINK_SWEEP_SCHEMA, LINK_SWEEP_TABLES, migrateLinkSweep } from "./schema.mjs";

/** @import { RecordCore, RecordContext, SqlHandle, TableEntry } from "../record-core/index.mjs" */
/** @import { Membership, StoreContext } from "../membership/index.mjs" */
/** @import { ObservationLog, Storage as ObservationLogStorage } from "../observation-log/index.mjs" */
/** @import { ProjectStage, ProjectStageHost } from "../project-stage/index.mjs" */
/** @import { CaptureRequests, CaptureRequestsHost } from "../capture-requests/index.mjs" */

/**
 * K61: the Durable Object's state `linkSweepOf` is handed, as each module it reaches through its factory on this host
 * takes it (record-core, membership, project-stage, capture-requests, observation-log); its storage is the one the
 * sweep's own tables are in.
 * @typedef {RecordContext & StoreContext & ProjectStageHost & CaptureRequestsHost & {readonly storage: ObservationLogStorage}
 *           & {readonly storage: {readonly sql: SqlHandle}}} LinkSweepHost
 */
/** The promotion instance `promotionOf` answers. @typedef {ReturnType<typeof promotionOf>} LinkSweepPromotion */
/**
 * What `linkSweepOf` is handed on its first call (K61): each module it uses, else that module's factory on the same
 * host (`capture`, `observationLog`, `projectStage`, `captureRequests` and `monitoring` reached on first use); a test
 * passes its own.
 * @typedef {Object} LinkSweepOfDeps
 * @property {{readonly sql: SqlHandle}} [storage] the storage the sweep's tables are in; absent is the host's
 * @property {RecordCore} [record]
 * @property {Membership} [membership]
 * @property {LinkSweepPromotion} [promotion]
 * @property {ReturnType<typeof captureOf>} [capture] capture's instance, as `captureOf` answers it
 * @property {ObservationLog} [observationLog]
 * @property {ProjectStage} [projectStage]
 * @property {CaptureRequests} [captureRequests] given, the sweep scope check (R12) is registered at creation
 * @property {ReturnType<typeof monitoringOf>} [monitoring] monitoring's instance, as `monitoringOf` answers it
 * @property {(() => number) | null} [now] the instance clock in milliseconds; absent or null is `Date.now`
 */

/** @type {WeakMap<object, LinkSweep>} */
const instances = new WeakMap();

/** The storage `host.storage ? host.storage : host` answers, handed on as it is: its kind left unstated, since the
 *  `: host` branch is no storage and only a change at run time could drop it (ARCH: a conversion leaves unstated what
 *  it cannot yet take; PR 2039). @param v */
const unstated = (v) => v;

/** K61: the one LinkSweep for this object's storage, created on the first call; `deps` is read on that call only.
 *  @param {LinkSweepHost} host
 *  @param {LinkSweepOfDeps} [deps] absent is none given
 *  @returns {LinkSweep} the same instance for every caller over one storage */
export function linkSweepOf(host, deps) {
  const storage = host && host.storage ? host.storage : host;
  let s = instances.get(storage);
  if (!s) {
    /** @type {LinkSweepOfDeps} */
    const d = deps || {};
    const record = d.record || recordOf(host);
    const membership = d.membership || membershipOf(host, { record });
    const promotion = d.promotion || promotionOf(host, { record, membership });
    /* the later services are reached on first use, so the composition root's own instances are the ones reached */
    /** A thunk answering `given` when it was given, else `make()`'s answer, made on the first call and kept.
     *  @template {object} T @param {T | null | undefined} given @param {() => T} make @returns {() => T} */
    const lazy = (given, make) => { /** @type {T | null} */ let v = given || null; return () => (v ||= make()); };
    s = new LinkSweep({ storage: unstated(d.storage || storage), record, membership, promotion, now: d.now || null,
      capture: lazy(d.capture, () => captureOf(host)),
      observationLog: lazy(d.observationLog, () => observationLogOf(host, { record, membership })),
      projectStage: lazy(d.projectStage, () => projectStageOf(host, { record, membership })),
      captureRequests: lazy(d.captureRequests, () => captureRequestsOf(host, { record })),
      monitoring: lazy(d.monitoring, () => monitoringOf(host, { record, membership, promotion })) });
    instances.set(storage, s);
    s.migrate();
    record.declarePurge(LINK_SWEEP_MODULE, LINK_SWEEP_TABLES.map(/** @returns {string | TableEntry} */ (t) => ({ name: t.name, keys: [...t.keys] })));
    /* R1–R3, R9: C-18.5's sweep arm, the fence and the slate share, with monitoring (its R66) */
    s.registration = s.registerWithMonitoring();
    /* R12: the sweep scope check capture-requests R45 calls, at creation when it was handed in */
    if (d.captureRequests) s.registerSweepScope();
  }
  return s;
}

/**
 * The body of `sweepset` and `sweepratify` (R13, R14), each field as the request carries it, read and judged by the
 * sweep's own door.
 * @typedef {Object} LinkSweepOpBody
 * @property {unknown} [bundle]
 * @property {unknown} [sweep]
 * @property {unknown} [title]
 * @property {unknown} [sources]
 * @property {unknown} [seeds]
 * @property {unknown} [match]
 * @property {unknown} [cadence]
 * @property {unknown} [budget]
 * @property {unknown} [ratified]
 */
/**
 * The module's ops over one instance, each answering as the instance's own method does.
 * @typedef {Object} LinkSweepOps
 * @property {() => ReturnType<typeof LinkSweep.prototype.sweeps>} sweeps R9
 * @property {() => ReturnType<typeof LinkSweep.prototype.sweepSet>} sweepset R13
 * @property {() => ReturnType<typeof LinkSweep.prototype.sweepRatify>} sweepratify R14
 */
/** The module's own ops' body (R2: its own door): an object that is not a list.
 *  @param {unknown} v @returns {v is LinkSweepOpBody} */
const isOpBody = (v) => !!v && typeof v === "object" && !Array.isArray(v);

/** The module's ops (K3), as entries of the plane's one op map, which the plane composes and control-plane's routes
 *  spread (`control-plane/dispatch.mjs`). `viewer` and `author` are the control plane's stamps, read from the query, so a
 *  caller's own copy never wins; the body carries the fields. R9: the sweeps the viewer may see. R13, R14: a member's
 *  doors to define and to ratify a sweep.
 *  @param {LinkSweep} s the instance the ops act on
 *  @param {URL} url the request's address, whose query carries the stamps `viewer` and `author`, and `now`
 *  @param {unknown} body the request's body; one that is not an object (or is a list) carries no fields
 *  @returns {LinkSweepOps} */
export function linkSweepOps(s, url, body) {
  /** @param {string} k @returns {string | null} */
  const q = (k) => url.searchParams.get(k);
  /** @type {LinkSweepOpBody} */
  const b = isOpBody(body) ? body : {};
  return {
    sweeps: () => s.sweeps({ viewer: q("viewer"), now: q("now") }),
    sweepset: () => s.sweepSet({ bundle: b.bundle ?? null, sweep: b.sweep ?? null, title: b.title, sources: b.sources, seeds: b.seeds,
                                match: b.match, cadence: b.cadence, budget: b.budget, author: q("author"), viewer: q("viewer") }),
    sweepratify: () => s.sweepRatify({ sweep: b.sweep ?? null, ratified: b.ratified, author: q("author"), viewer: q("viewer") }),
  };
}

/* R15 (T51; K4168, K4189; op-declarations R80, op-grades R49): the ops this module serves that the screens send or that this
   tranche adds, declared by their owner beside the ops map: each row's class, weight and description are the op's existing
   rows', its fields what the arm reads (the stamps `viewer` and `author` excluded). */
/** R15: the ratify screen's words, written once here by key for `screens-intake`'s watching screen: ratifying sends the
 *  team's fetches to the named hosts, within the scope and budget shown. */
export const RATIFY_NOTICE = localize("link-sweep.ratify.notice", "Ratifying sends the team's fetches to the named hosts within the scope and budget shown, each filing at collected, never higher.");

export const DECLARED_OPS = Object.freeze({
  sweeps: { classes: ["admin", "member", "probe"], mutating: false, weight: "read",
    description: localize("link-sweep.declared.sweeps", "read: the link sweeps the viewer may see, each with its definition as quoted data, its ratification, its schedule and its last runs; writes nothing"),
    fields: { accepts: ["now"], requires: [] } },
  sweepset: { classes: ["admin", "member"], machineClasses: [], mutating: true, needs: "contribute", weight: "reversible", stamps: ["author", "viewer"],
    description: localize("link-sweep.declared.sweepset", "a member defines a sweep or changes one: a team's named standing intent to watch listing pages, kept unratified until an owner ratifies it, and it fetches nothing"),
    fields: { accepts: ["bundle","sweep","title","sources","seeds","match","cadence","budget"], requires: ["bundle","title","sources","seeds","match","cadence","budget"] } },
  sweepratify: { classes: ["admin", "member"], machineClasses: [], mutating: true, needs: "contribute", weight: "reversible", stamps: ["author", "viewer"],
    description: localize("link-sweep.declared.sweepratify", "a project owner ratifies a sweep, or any member who may write the bundle stops it; it fetches nothing itself, and ratifying lets the team's fetches run within the scope and budget shown"),
    fields: { accepts: ["sweep","ratified"], requires: ["sweep","ratified"] } },
});
