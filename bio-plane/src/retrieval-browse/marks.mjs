/* retrieval-browse — the two registrations and the reads they feed (R4, R11; moved from retrieval R76, R86 by T51-29,
 * K3841): `registerRecordedBy` (a later module's read of who recorded a match, called by `findIn`), `registerBrowseMarks`
 * (the one read of a member's watches and the team's flags, called by `browse`), and `entitiesFor` (the registry's name
 * lookup `people` reads). Registered reads run in the modules' total order (`membership` R83). */
import { listenerRefusal, MODULE_ORDER } from "../membership/index.mjs";
import { entitiesOf } from "../entities/index.mjs";
import { eventsOf } from "../events/index.mjs";
import { standardsOf } from "../standards/index.mjs";
import { moneyOf } from "../money/index.mjs";
import { peopleOf } from "../people/index.mjs";
import { provenanceOf } from "../provenance/index.mjs";
import { RECORDED_BY_MODULES } from "./findin.mjs";
import { say } from "./words.mjs";

/** @import { ListenerRefused } from '../member-roster/index.mjs' */
/** @import { PlaneHost, SqlValue } from './index.mjs' */
/** @import { RegisterEntry } from '../provenance/index.mjs' */

/** What a recorded-by read is asked for one capture (R1, R4). @typedef {{ captureSha: string, limit: number, viewer: string }} RecordedArgs */
/** R4: a recording module's read of who recorded what in one capture; it answers in `events` R49's shape, which `findIn`
 *  checks before it reads it. @typedef {(args: RecordedArgs) => unknown} RecordedReadFn */
/** A recording module's instance, as R1 calls it: its `recordedBy`, where it offers one. @typedef {{ recordedBy?: RecordedReadFn }} Recorder */
/** A recording module as handed (R14's `recorders`): its instance, a function that makes it, or null for none.
 *  @typedef {Recorder | (() => Recorder | null) | null} RecorderSlot */
/** R1, R4: one read a find calls, in order, or why it cannot be called.
 *  @typedef {{ module: string, read: RecordedReadFn, registered: boolean } | { module: string, read: null, registered: false, why: string }} RecordedReadEntry */
/** R11: what the registered read of marks is asked: the ids marked (`only`), or the marks of named ids.
 *  @typedef {{ viewer: string, only: "watched" | "flagged", limit: number } | { viewer: string, ids: SqlValue[] }} BrowseMarksArgs */
/** R11: the one later module's read of a member's watches and the team's flags; `browse` checks its answer before it reads it.
 *  @typedef {(args: BrowseMarksArgs) => unknown} BrowseMarksFn */
/** R11: the registered read of marks. @typedef {{ module: string, fn: BrowseMarksFn }} BrowseMarksEntry */
/** R4, R11: a registration's answer: recorded, or membership's refusal (its R81). @typedef {{ ok: true, module: string } | ListenerRefused} Registration */
/** An alias of a registered entity, as `entities.aliasesOf` answers it (its R55). @typedef {{ alias: string, entity_id: string, kind: string, label: string }} HeldAlias */
/**
 * R2's `people` and R9: the name lookups of `entities` a find reads (its R52 `namingIn`, R55 `aliasesOf`).
 * @typedef {Object} EntitiesPort
 * @property {(args: { captureShas: string[], kinds: string[], limit: number, viewer: string }) => NamingAnswer} namingIn
 * @property {(args: { kinds: string[], limit: number, after: string | null, viewer: string }) => AliasesAnswer} [aliasesOf]
 */
/** A followed entity `namingIn` names. @typedef {{ entity_id: string, entity_kind: string, entity_label: string }} NamedEntity */
/** A reference `namingIn` corresponds to a held name (`entities` R17).
 *  @typedef {{ entity_id: string, capture_sha: string, ref: string, key: null | string, label: null | string, correspondence: string, matched_alias: string }} NamingCandidate */
/** `namingIn`'s answer. @typedef {{ ok: true, truncated: boolean, entities: NamedEntity[], candidates: NamingCandidate[] } | { ok: false, reason: string }} NamingAnswer */
/** `aliasesOf`'s answer: a page of aliases, or its refusal with `reason`. @typedef {{ ok: boolean, aliases?: HeldAlias[], truncated?: boolean, next?: null | string, reason?: string }} AliasesAnswer */
/** R1, R19: provenance's reader of its register (its R11, R73, R74: wholes only), which this module asks instead of
 *  reading the table. @typedef {{ registerOf(asked: { bundleIds?: ReadonlyArray<string>, captureShas?: ReadonlyArray<string> }): ReadonlyArray<RegisterEntry> }} ProvenancePort */
/** The recording modules R1 names. @typedef {"events" | "standards" | "money" | "people"} RecordingModule */

/* A value handed on as it is, its kind left unstated where a provider's stated kind cannot yet carry it (ARCH, "A conversion
   leaves unstated what a provider cannot yet take"; "A converted user follows what its providers now state"): `moneyOf`'s
   `Ctx` and `peopleOf`'s `PeopleCtx` state the rows their sql answers without the `Uint8Array` node:sqlite hands back
   (record-core's and membership's `SqlValue`), so the plane's host, stated as membership's sql, is handed to them unstated.
   Listed for ARCH. */
/** @param v */
const unstated = (v) => v;

/** R1: the recording module `m`'s instance, made from the plane's storage. @param {string} m @param {PlaneHost} host @returns {Recorder | null} */
function makeRecorder(m, host) {
  if (m === "events") return eventsOf(host);
  if (m === "standards") return standardsOf(host, undefined);
  if (m === "money") return moneyOf(unstated(host));
  return peopleOf(unstated(host));
}

export class Marks {
  /** @type {{ module: string, fn: RecordedReadFn, seq: number }[]} */
  #recordedBy = [];             // R4: {module, fn, seq}
  /** @type {BrowseMarksEntry | null} */
  #browseMarks = null;          // R11: {module, fn}
  /** @type {ReadonlyArray<string>} */ #order;
  /** @type {PlaneHost | null} */ #host;
  /** @type {EntitiesPort | null | undefined} */ #entities;
  /** @type {Map<string, RecorderSlot | undefined>} */ #recorders;
  /** @type {ProvenancePort | null | undefined} */ #provenance;

  /** `order` is the modules' total order (`MODULE_ORDER` unless a test hands its own); `host` makes `events`, `standards`,
   *  `money`, `people` and `entities` when first asked unless handed (`recorders`, `entities`).
   *  @param {{ order?: ReadonlyArray<string> | null, host?: PlaneHost | null, entities?: EntitiesPort | null | undefined,
   *            recorders?: { [module: string]: RecorderSlot | undefined } | null, provenance?: ProvenancePort | null | undefined }} [opts] */
  constructor({ order = null, host = null, entities = undefined, recorders = null, provenance = undefined } = {}) {
    this.#order = Array.isArray(order) ? order : MODULE_ORDER;
    this.#host = host;
    this.#entities = entities;
    this.#provenance = provenance;
    this.#recorders = new Map(RECORDED_BY_MODULES.map((m) =>
      [m, recorders && typeof recorders === "object" && recorders[m] !== undefined ? recorders[m] : undefined]));
  }

  /** @param {string} m @returns {number} */
  #rank(m) { const i = this.#order.indexOf(m); return i === -1 ? Infinity : i; }

  /** R4 (N715; K31, K2063): a later module's read by capture and extent, `fn({captureSha, extent?, limit, viewer})`
   *  answering in `events` R49's shape, which R1 calls for every capture a find reads, after the four it names. A
   *  malformed registration, or a second by the same module, is refused by membership's `listenerRefusal` (its R81); the
   *  four R1 names are held already, so none of them registers here. Reads run in the modules' total order.
   *  @param {unknown} module @param {RecordedReadFn} fn @returns {Registration} */
  registerRecordedBy(module, fn) {
    const held = [...RECORDED_BY_MODULES.map((m) => ({ module: m })), ...this.#recordedBy];
    const refused = listenerRefusal(held, module, fn);
    if (refused) return refused;
    /* A name `listenerRefusal` passed is a written-out string (membership R81), so `String` hands back the name itself. */
    const name = String(module);
    this.#recordedBy.push({ module: name, fn, seq: this.#recordedBy.length });
    this.#recordedBy.sort((a, b) => (this.#rank(a.module) - this.#rank(b.module)) || (a.seq - b.seq));
    return { ok: true, module: name };
  }

  /** R11 (N1092; DEC-238 S23 "A"; K31's pattern, as R4): the one later module (`following`) that holds a member's watches
   *  and the team's second-look flags registers its read once at start: `fn({viewer, only, limit})` answers
   *  `{items, truncated}` (the ids marked) and `fn({viewer, ids})` answers `{watched, flagged}` for those ids. A malformed
   *  registration, or a second whoever makes it (the slot takes one), is refused by membership's `listenerRefusal`.
   *  @param {unknown} module @param {BrowseMarksFn} fn @returns {Registration} */
  registerBrowseMarks(module, fn) {
    const refused = listenerRefusal(this.#browseMarks, module, fn);
    if (refused) return refused;
    const name = String(module);
    this.#browseMarks = { module: name, fn };
    return { ok: true, module: name };
  }

  /** R10, R11: the registered read of marks, or null. @returns {BrowseMarksEntry | null} */
  browseMarks() { return this.#browseMarks; }

  /** R1, R4: the reads a find calls, in order: `events`, `standards`, `money` and `people`'s `recordedBy`, then each
   *  registered one. `read` is null, with why, for a module whose instance offers none; `registered` says which.
   *  @returns {RecordedReadEntry[]} */
  recordedReads() {
    /** @type {RecordedReadEntry[]} */
    const own = RECORDED_BY_MODULES.map((m) => {
      /** @type {RecorderSlot | undefined} */
      let slot = this.#recorders.get(m);
      if (slot === undefined) {
        slot = null;
        try { if (this.#host) slot = makeRecorder(m, this.#host); } catch { slot = null; }
        this.#recorders.set(m, slot);
      }
      if (typeof slot === "function") {
        try { slot = slot(); } catch { slot = null; }
        this.#recorders.set(m, slot);
      }
      const inst = slot;
      const recordedBy = inst ? inst.recordedBy : undefined;
      return inst && typeof recordedBy === "function"
        ? { module: m, read: (/** @type {RecordedArgs} */ a) => recordedBy.call(inst, a), registered: false }
        : { module: m, read: null, registered: false,
            why: inst ? say("retrieval.why.offers_recordedby_read", { m }) : say("retrieval.why.reachable", { m }) };
    });
    return [...own, ...this.#recordedBy.map((r) => ({ module: r.module, read: r.fn, registered: true }))];
  }

  /** R2's `people`: entities' name lookup (its R17), the host's own unless a caller handed one; null when none.
   *  @returns {EntitiesPort | null} */
  entitiesFor() {
    if (this.#entities === undefined) {
      this.#entities = null;
      try { if (this.#host) this.#entities = entitiesOf(this.#host); } catch { this.#entities = null; }
    }
    return this.#entities;
  }

  /** R1, R19: provenance's reader of its register (its R11, R73, R74), the host's own instance unless a caller handed one;
   *  null when none can be had. @returns {ProvenancePort | null} */
  provenanceFor() {
    if (this.#provenance === undefined) {
      this.#provenance = null;
      try { if (this.#host) this.#provenance = provenanceOf(this.#host); } catch { this.#provenance = null; }
    }
    return this.#provenance;
  }
}

