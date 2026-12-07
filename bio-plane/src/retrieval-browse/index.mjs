/* retrieval-browse — "Find in this" and browse, split from retrieval (build/requirements/retrieval-browse.md; T51-29, N1212,
 * K617, K624, K3841). Two reads that are not a search of the whole record's text: `findIn`, a find over one scope by kind
 * (people, money, dates, requirements, events, a term), each match a citable address with who already recorded it; and
 * `browse`, what the viewer may see, newest first, with no words, narrowed to what is new, watched, flagged or awaiting
 * review, with the whole set's count and the scopes a member narrows a find to (DEC-330 A14, A15). It writes nothing, runs
 * no search statement of its own and mints nothing.
 *
 * K61 / P4: `retrievalBrowseOf(deps)` answers the one instance per Durable Object storage. This module imports nothing of
 * `retrieval` (a later module): it calls back only through five host reads `retrieval` hands it — `sight`, `planOf`,
 * `runQuery`, `localeOf` and `selectionRead` (R14) — so the gate, the compile and the selections stay `retrieval`'s own
 * rules. A missing host read is a refusal named in the answer, never a throw. */
import { Browser } from "./browse.mjs";
import { Finder } from "./findin.mjs";
import { findIn } from "./find.mjs";
import { Marks } from "./marks.mjs";

export { Browser, BROWSE_KINDS, BROWSE_ONLY, BROWSE_SCOPES, BROWSE_LIMIT_DEFAULT, BROWSE_LIMIT_MAX, BROWSE_MARKS_MAX,
         BROWSE_ID_CHUNK } from "./browse.mjs";
export { Finder, FIND_KINDS, FIND_MATCHERS, FIND_CAPTURES_PER_CALL, FIND_IDS_MAX, FIND_ITEMS_DEFAULT, FIND_ITEMS_MAX,
         FIND_WORDS_MAX, FIND_TERM_MAX, FIND_EVENT_TYPES, FIND_PEOPLE_KINDS, FIND_ORIGIN, FIND_ROW_CELLS_MAX,
         RECORDED_BY_MODULES, RECORDED_BY_LIMIT, RECORDED_NONE_REGISTERED, matchMoney, matchDates, matchRequirements,
         cutWords, extentOfSource } from "./findin.mjs";

/** @import { Statement } from '../query.mjs' */
/** @import { RecorderSlot, EntitiesPort, ProvenancePort, RecordedReadEntry, BrowseMarksEntry, RecordedReadFn, BrowseMarksFn,
 *            Registration } from './marks.mjs' */
/** @import { FindArgs, FindAnswer } from './find.mjs' */
/** @import { BrowseArgs, BrowseAnswer, ScopeArgs, ScopeAnswer } from './browse.mjs' */

/** A value in one SQL row, as the Durable Object's sql hands it over. @typedef {string | number | bigint | null} SqlValue */
/** One row an SQL read answers, column name to value. @typedef {Readonly<{[column: string]: SqlValue}>} SqlRow */
/** A value bound to a statement's `?`. @typedef {SqlValue | undefined} SqlBinding */
/** The Durable Object's sql, as this module asks it (R14). @typedef {{ exec(query: string, ...bindings: SqlBinding[]): Iterable<SqlRow, undefined, undefined> }} SqlHandle */
/** The plane's storage, from which `events`, `standards`, `money`, `people`, `entities` and `provenance` are made when first asked (R14).
 *  @typedef {{ storage: { sql: SqlHandle } }} PlaneHost */
/** The gate's answer for one viewer: whether the bundle `bundleId` is in their sight (R14's `sight`). @typedef {(bundleId: SqlValue | undefined) => boolean} Sees */
/**
 * What `planOf` compiles for a `term` find (R14, R18): the passage query over the bundles holding the scope's captures.
 * @typedef {Object} PlanInput
 * @property {string} q the query, `passage:"<term>"`
 * @property {string} viewer
 * @property {SqlValue[]} ids the bundles searched, at most 64
 * @property {"passage"} rows
 * @property {number} rowLimit
 * @property {number} rowOffset
 */
/** A compiled search (R14's `planOf`): its gated statement over the passages. @typedef {{ statements: { meaning(): Statement } }} Plan */
/** The running count `runQuery` keeps over one find's statements. @typedef {{ applied: number }} Tally */
/**
 * One passage row the gated executor answers for a `term` find (R14's `runQuery`).
 * @typedef {Object} PassageRow
 * @property {string} capture_sha
 * @property {number} seq
 * @property {string} extent the unit's extent, as `capture_text` stores it (JSON)
 * @property {string | null} [snippet]
 */
/** What `selectionRead` is asked (retrieval R77). @typedef {{ handle: string, viewer: string, owner: string }} SelectionReadArgs */
/** What `selectionRead` answers: the selection's members, or its refusal (retrieval R19, R77).
 *  @typedef {{ ok: true, members: ReadonlyArray<string> } | { ok: false, reason?: string, detail?: string }} SelectionRead */
/**
 * R14: the five host reads `retrieval` hands this module; any may be missing, and a find that needs one answers
 * `HOST_READ_MISSING` naming it.
 * @typedef {Object} HostReads
 * @property {(viewer: string) => Sees} [sight]
 * @property {(input: PlanInput) => Plan} [planOf]
 * @property {(statement: Statement, tally: Tally) => ReadonlyArray<PassageRow>} [runQuery]
 * @property {() => string | null | undefined} [localeOf]
 * @property {(args: SelectionReadArgs) => SelectionRead | null | undefined} [selectionRead]
 */
/** R14's names of the host reads. @typedef {"sight" | "planOf" | "runQuery" | "localeOf" | "selectionRead"} HostReadName */
/**
 * R14: what `retrievalBrowseOf` is handed.
 * @typedef {Object} Deps
 * @property {SqlHandle | null} [sql] the Durable Object's sql; none is refused by a throw
 * @property {unknown} [membership] kept as handed
 * @property {PlaneHost | null} [host]
 * @property {ReadonlyArray<string> | null} [order] the modules' total order; `MODULE_ORDER` unless a test hands its own
 * @property {EntitiesPort | null | undefined} [entities] entities' name lookup, unless made from `host`
 * @property {{ [module: string]: RecorderSlot | undefined } | null} [recorders] the four recording modules, unless made from `host`
 * @property {ProvenancePort | null | undefined} [provenance] provenance's register marks, unless made from `host`
 * @property {(viewer: string) => Sees} [sight]
 * @property {(input: PlanInput) => Plan} [planOf]
 * @property {(statement: Statement, tally: Tally) => ReadonlyArray<PassageRow>} [runQuery]
 * @property {() => string | null | undefined} [localeOf]
 * @property {(args: SelectionReadArgs) => SelectionRead | null | undefined} [selectionRead]
 */

/* R14: the host reads, and what each is for. */
/** @type {ReadonlyArray<HostReadName>} */
const HOST_READS = Object.freeze(["sight", "planOf", "runQuery", "localeOf", "selectionRead"]);

/** @type {WeakMap<SqlHandle, RetrievalBrowse>} */
const instances = new WeakMap();

/** A host read the module was not handed, called anyway: the TypeError the call itself raises. @param {HostReadName} name @returns {never} */
const notHanded = (name) => { throw new TypeError(`this.reads.${name} is not a function`); };

export class RetrievalBrowse {
  /** @type {SqlHandle} */ #sql;
  /** @type {Marks} */ #marks;

  /** @param {Deps} deps */
  constructor({ sql, membership = null, host = null, order = null, entities = undefined, recorders = null, provenance = undefined, ...reads }) {
    if (!sql || typeof sql.exec !== "function") throw new Error("retrieval-browse: deps.sql is the Durable Object's sql");
    this.#sql = sql;
    /** @type {unknown} */
    this.membership = membership;
    /** @type {HostReads} */
    const handed = {};
    for (const n of HOST_READS) {
      if (n === "sight" && typeof reads.sight === "function") handed.sight = reads.sight;
      else if (n === "planOf" && typeof reads.planOf === "function") handed.planOf = reads.planOf;
      else if (n === "runQuery" && typeof reads.runQuery === "function") handed.runQuery = reads.runQuery;
      else if (n === "localeOf" && typeof reads.localeOf === "function") handed.localeOf = reads.localeOf;
      else if (n === "selectionRead" && typeof reads.selectionRead === "function") handed.selectionRead = reads.selectionRead;
    }
    /** @type {Readonly<HostReads>} */
    this.reads = Object.freeze(handed);
    this.#marks = new Marks({ order, host, entities, recorders, provenance });
    this.finder = new Finder(this);
    this.browser = new Browser(this);
  }

  /* The module's own two reads over the Durable Object's sql (other modules' read contracts only). */
  /** @param {string} q @param {...SqlBinding} a @returns {SqlRow[]} */
  rowsOf(q, ...a) { return [...this.#sql.exec(q, ...a)]; }
  /** @param {string} q @param {...SqlBinding} a @returns {SqlRow | null} */
  oneOf(q, ...a) { const r = this.rowsOf(q, ...a); return r.length ? (r[0] ?? null) : null; }

  /* The host reads, as the moved code calls them. */
  /** @param {string} viewer @returns {Sees} */
  sight(viewer) { return (this.reads.sight ?? notHanded("sight"))(viewer); }
  /** @param {PlanInput} input @returns {Plan} */
  planOf(input) { return (this.reads.planOf ?? notHanded("planOf"))(input); }
  /** @param {Statement} statement @param {Tally} tally @returns {ReadonlyArray<PassageRow>} */
  runQuery(statement, tally) { return (this.reads.runQuery ?? notHanded("runQuery"))(statement, tally); }
  /** @returns {string | null | undefined} */
  localeOf() { return (this.reads.localeOf ?? notHanded("localeOf"))(); }
  /** @param {SelectionReadArgs} args @returns {SelectionRead | null | undefined} */
  selectionRead(args) { return (this.reads.selectionRead ?? notHanded("selectionRead"))(args); }
  /** R14: which of `names` the host did not hand. @param {ReadonlyArray<HostReadName>} names @returns {HostReadName[]} */
  missing(names) { return names.filter((n) => !this.reads[n]); }

  /** @returns {EntitiesPort | null} */
  entitiesFor() { return this.#marks.entitiesFor(); }
  /** R19: the parts of the captures held in parts by `bundleIds`, as provenance marks them (its R73): the digests of the
   *  parts' rows, which are no capture of their own. Only a bundle with a row of a whole (`register.whole`, provenance
   *  R48) is asked. @param {ReadonlyArray<SqlValue | undefined>} bundleIds @returns {Set<unknown>} */
  partsHeldIn(bundleIds) {
    const prov = this.#marks.provenanceFor();
    /** @type {Set<unknown>} */
    const parts = new Set();
    if (!prov || typeof prov.registeredFor !== "function") return parts;
    for (const id of bundleIds)
      for (const row of prov.registeredFor(id)) if ("part_of" in row && row.part_of) parts.add(row.capture_sha);
    return parts;
  }
  /** @returns {RecordedReadEntry[]} */
  recordedReads() { return this.#marks.recordedReads(); }
  /** @returns {BrowseMarksEntry | null} */
  browseMarks() { return this.#marks.browseMarks(); }

  /** R1–R9: `op=findin` (`find.mjs`). @param {FindArgs} [args] @returns {FindAnswer} */
  findIn(args = {}) { return findIn(this, args); }
  /** R10–R12: `op=browse` (`browse.mjs`). @param {BrowseArgs} [args] @returns {BrowseAnswer} */
  browse(args = {}) { return this.browser.read(args); }
  /** R13: the ids a scope of `BROWSE_SCOPES` holds. @param {ScopeArgs} [args] @returns {ScopeAnswer} */
  scopeMembers(args = {}) { return this.browser.scopeMembers(args); }
  /** R4, R11. @param {unknown} module @param {RecordedReadFn} fn @returns {Registration} */
  registerRecordedBy(module, fn) { return this.#marks.registerRecordedBy(module, fn); }
  /** @param {unknown} module @param {BrowseMarksFn} fn @returns {Registration} */
  registerBrowseMarks(module, fn) { return this.#marks.registerBrowseMarks(module, fn); }
}

/** R14: the one instance per Durable Object storage. `deps`: the Durable Object's `sql`, `membership`, `host` (from which
 *  `events`, `standards`, `money`, `people` and `entities` are made when first asked, unless handed as `recorders` and
 *  `entities`), `order` (`MODULE_ORDER` unless a test hands its own) and the five host reads.
 *  @param {Deps | null | undefined} deps @returns {RetrievalBrowse} */
export function retrievalBrowseOf(deps) {
  const key = deps && deps.sql;
  let r = key && typeof key === "object" ? instances.get(key) : undefined;
  if (!r) {
    r = new RetrievalBrowse(deps || {});
    if (key && typeof key === "object") instances.set(key, r);
  }
  return r;
}
