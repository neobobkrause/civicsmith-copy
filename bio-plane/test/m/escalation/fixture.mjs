/* escalation over the modules it uses: the real ones built before layer 9 (record-core, membership, promotion,
   jurisdictions' `combine` over its test profile), on a real SQLite database (node:sqlite) standing in for a Durable
   Object's storage; and stand-ins, in the shape of their Provides, for the four layer-9 modules built beside it,
   which the test controls and records: conformance (`determinationRead` R9, `determinationsFor` R11), consequences
   (`addressed` R9, `consequencesOf` R7), actions (`actionRead` with its ledger, `actionsFor` R30, `actionFacts` R12's
   clock rule) and filings (`filingsFor` R13, `availableActions` R21). An action is a real `ACTN-` bundle whose document carries `breach`, `action_basis`,
   `counterparty` and, when asked, `premise_override` (actions' Terms and R8), committed through record-core; its
   ledger is the stand-in's. Every test drives `escalation` at its interface. */
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { recordOf, RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
import { membershipOf } from "../../../src/membership/index.mjs";
import { promotionOf } from "../../../src/promotion/index.mjs";
import { escalationOf } from "../../../src/escalation/index.mjs";
import { parseFrontmatter } from "../../../src/record-grammar/frontmatter.mjs";
import { entitiesOf } from "../../../src/entities/index.mjs";
import { eventsOf } from "../../../src/events/index.mjs";
import { linesOf } from "../../../src/lines/index.mjs";
import { word } from "../../../src/setup-words/index.mjs";
import { actionRead as publishedActionRead } from "../actions/fixtures.mjs";
/** @import { FrontMap, FrontList, FrontValue } from "../../../src/record-grammar/frontmatter.mjs" */
/** @import { RecordCore, InlineFile, BlobFile } from "../../../src/record-core/index.mjs" */
/** @import { Membership } from "../../../src/membership/index.mjs" */
/** @import { Entities, ProvenanceServices } from "../../../src/entities/index.mjs" */
/** @import { Events } from "../../../src/events/index.mjs" */
/** @import { Lines } from "../../../src/lines/index.mjs" */
/** @import { NoSuchAction } from "../../../src/action-records/index.mjs" */
/** @import { Escalation } from "../../../src/escalation/index.mjs" */

/** A value node:sqlite binds. @typedef {null | number | bigint | string | Uint8Array} SqlBinding */
/** A value of the test's tables, none of which holds a blob. @typedef {null | number | bigint | string} ColumnValue */
/** A row the stand-in's SQL answers, column to value. @typedef {{readonly [column: string]: ColumnValue}} Row */
/**
 * workerd's cursor over the rows a statement answers: its column names and counts, iterated, or read whole (`toArray`,
 * the rows not yet read), as its one row (`one`, which throws when there is not exactly one) or as lists of values (`raw`).
 * @typedef {{columnNames: string[], rowsRead: number, rowsWritten: number, next: () => IteratorResult<Row, undefined>,
 *   [Symbol.iterator]: () => Cursor, toArray: () => Row[], one: () => Row, raw: () => IterableIterator<ColumnValue[]>}} Cursor
 */
/**
 * The storage stand-in: the node:sqlite database, its SQL (answering a cursor, as workerd's does) and its transactions
 * (savepoints, rolled back when `fn` throws). It is a storage, never a state holding one: it has no `storage`.
 * @typedef {{readonly db: DatabaseSync, readonly sql: {exec: (q: string, ...args: unknown[]) => Cursor},
 *   readonly transactionSync: <T>(fn: () => T) => T, readonly storage?: undefined}} Storage
 */
/** The host stand-in: a Durable Object's state holding the storage stand-in. @typedef {{readonly storage: Storage}} Host */

/**
 * What `world` takes: the clock's instant, the jurisdiction profiles set, the stand-ins left out (by name: conformance,
 * consequences, actions, filings), and whether the real entities, events and lines are made on the storage.
 * @typedef {Object} WorldOpts
 * @property {string} [now]
 * @property {string[]} [profiles]
 * @property {string[]} [omit]
 * @property {boolean} [structure]
 */
/** A reader's stamp, as escalation hands it to a stand-in: a member, a class, or none. @typedef {string | null | undefined} Viewer */
/** A stand-in's refusal, by its reason. @typedef {{ok: false, reason: string}} StandInRefusal */
/**
 * A value a test writes into a stand-in's state, which the stand-in hands on as it is: text, a number, yes or no, none,
 * or a list or record of them.
 * @typedef {string | number | boolean | null | undefined | HeldList | HeldRecord} Held
 */
/** @typedef {Held[]} HeldList */
/** @typedef {{[member: string]: Held}} HeldRecord */

/** An office as a determination's act names it, or a test writes it. @typedef {{readonly role?: string, readonly body?: string, readonly entity_id?: string | undefined}} Office */
/** A standard's outcome. @typedef {{standard: string, outcome: string}} Outcome */
/** A comparison row (conformance R9). @typedef {{requires: string, did: string, reading: string, content: string[]}} ComparisonRow */
/**
 * A standard's outcome as `determine` takes it: its in-force answer, why, disagreement and rows where a test states them.
 * @typedef {{standard: string, outcome: string, in_force?: string, in_force_why?: string | null, disagreement?: string | null,
 *   rows?: ComparisonRow[]}} OutcomeGiven
 */
/**
 * A standard as conformance R9's `standards` states it.
 * @typedef {{standard: string, outcome: string, in_force: string, in_force_why: string | null, disagreement: string | null,
 *   rows: ComparisonRow[]}} StandardRead
 */
/** A finding a determination rests on. @typedef {{finding: string, case: string, edition: number, version_sha: string, role: string}} FindingRead */
/**
 * The act a determination determined: its id (none where a test clears it), its event, description, office, day and
 * evidence, and its when where a test states one (an event's, as events reads it); a test may leave out the description
 * or the day, which escalation R29 then states undetermined.
 * @typedef {{id: string | null, event?: string | undefined, description?: string, actor: Office, at?: string, evidence: string[],
 *   when?: Held}} HeldAct
 */
/**
 * A determination as the conformance stand-in holds it, in conformance R9's shape; a test may change it in place.
 * @typedef {Object} HeldDetermination
 * @property {string} id
 * @property {string | undefined} project
 * @property {HeldAct} act
 * @property {Outcome[]} outcomes
 * @property {StandardRead[]} standards
 * @property {string} at
 * @property {string} author
 * @property {string | null} superseded_by
 * @property {FindingRead[]} findings
 * @property {HeldRecord} [event] the event its act names, as events reads it, where a test states one (T33)
 * @property {HeldRecord} [void] its voiding (conformance R33), where a test states one
 */
/** A determination as conformance R9 reads it. @typedef {HeldDetermination & {ok: true, live: boolean}} DeterminationRead */
/** A determination as conformance R11 lists it. @typedef {HeldDetermination & {live: boolean}} DeterminationListed */
/** R11's page. @typedef {{ok: true, items: DeterminationListed[], cursor: string | null, truncated: boolean}} DeterminationsPage */
/**
 * What `determinationsFor` takes (conformance R11).
 * @typedef {{act?: string | null | undefined, standard?: string | null | undefined, outcome?: string | null | undefined,
 *   live?: boolean | undefined, after?: string | null | undefined, limit?: number | undefined, viewer?: Viewer}} DeterminationsForArgs
 */
/** A cure link as the stand-in holds it (conformance R36). @typedef {{link: string, determination: string, standard: string, cure: string, at: string, ended?: boolean}} CureLink */
/** A standing cure link as `curesOf` answers it. @typedef {{link: string, cure: string, standard: string, by: string, at: string, cure_standing: boolean}} CureRead */
/** One standard's cure links. @typedef {{standard: string, link: CureRead | null, ended: CureLink[]}} CureStanding */
/** `curesOf`'s answer (conformance R37). @typedef {StandInRefusal | {ok: true, determination: string, standards: CureStanding[]}} CuresAnswer */
/**
 * The conformance stand-in: its reads, its cure links (absent where a test deletes them: a conformance not yet holding
 * them) and its page size (absent is 200; a test sets it).
 * @typedef {Object} ConformanceStandIn
 * @property {(args: {id: string, viewer?: Viewer}) => StandInRefusal | DeterminationRead} determinationRead
 * @property {(args: DeterminationsForArgs) => DeterminationsPage} determinationsFor
 * @property {(args: {determination: string, standard?: string | null | undefined, viewer?: Viewer}) => CuresAnswer} [curesOf]
 * @property {number} [pageSize]
 */
/** What `addressed` answers (consequences R9). @typedef {{state: string, parts: {id: string}[], says?: string}} Addressed */
/**
 * A consequence part (consequences R7) as a test records it: its id, state and causation, and whatever else it states.
 * @typedef {{id: string, state?: string | null | undefined, causation: {state?: string | null | undefined, [member: string]: Held},
 *   [member: string]: Held}} ConsequencePart
 */
/**
 * `consequencesOf`'s answer (consequences R7).
 * @typedef {StandInRefusal | {ok: true, determination: string, standard: null, parts: ConsequencePart[], totals: HeldList,
 *   undetermined: string[], unproven: string[], says: string}} ConsequencesAnswer
 */
/**
 * The consequences stand-in.
 * @typedef {Object} ConsequencesStandIn
 * @property {(args: {determination: string, viewer?: Viewer}) => Addressed} addressed
 * @property {(args: {determination: string, viewer?: Viewer}) => ConsequencesAnswer} consequencesOf
 */
/** One entry of an action's ledger, as actions' `actionCorrespond` appends it (R16). @typedef {{ord: number, direction: string, at: string, recorded_at: string, author: string}} LedgerEntry */
/** A leg of an action's basis, as its document states it. @typedef {{target: FrontValue | undefined, kind: FrontValue | undefined}} Leg */
/**
 * An action as actions R29 reads it: what its document states, its ledger, and R82's `reply_owed` (absent where the
 * read carries none).
 * @typedef {{ok: true, id: string, current_state: FrontValue, kind: FrontValue, resolution: FrontValue,
 *   confidential?: boolean | undefined, reply_owed?: {owed: boolean} | undefined, correspondence: LedgerEntry[], legs: Leg[],
 *   premise_override: FrontValue, breach: boolean, counterparty: FrontValue, clock: FrontList}} ActionRead
 */
/** What `actionRead` takes: the action's id, the reader's stamp and the as-of instant. @typedef {{id: string, viewer?: Viewer, now?: number | undefined}} ActionReadArgs */
/** What `actionsFor` takes (actions R30). @typedef {{determination?: string | null | undefined, after?: string | null | undefined, limit?: number | undefined, viewer?: Viewer}} ActionsForArgs */
/** An action as `actionsFor` lists it. @typedef {{id: string, state: FrontValue, kind: FrontValue, counterparty: FrontValue, counterparty_state: FrontValue}} ActionListed */
/** R30's page. @typedef {{ok: true, items: ActionListed[], limit: number, truncated: boolean, cursor: string | null}} ActionsPage */
/** What `actionFacts` answers (actions R12's clock rule). @typedef {{kind: FrontValue, clock_next: FrontValue, clock_overdue: boolean | null}} ActionFacts */
/**
 * The actions stand-in, its page size absent (200) unless a test sets it.
 * @typedef {Object} ActionsStandIn
 * @property {(args: ActionReadArgs) => NoSuchAction | ActionRead} actionRead
 * @property {(args: ActionsForArgs) => ActionsPage} actionsFor
 * @property {(text: string | null | undefined, nowMs: number) => ActionFacts} actionFacts
 * @property {number} [pageSize]
 */
/** A filing tier `availableActions` names (filings R21). @typedef {{kind: string, tier: number, words: string, counsel?: string}} AvailableKind */
/**
 * The filings stand-in.
 * @typedef {Object} FilingsStandIn
 * @property {(args: {action: string, viewer?: Viewer}) => {ok: true, drafts: {id: string, tier: number}[], packets: HeldList}} filingsFor
 * @property {(args: {determination: string, viewer?: Viewer}) => StandInRefusal | {ok: true, kinds: AvailableKind[]}} availableActions
 */
/** The stand-ins a world hands escalation. @typedef {{conformance: ConformanceStandIn, consequences: ConsequencesStandIn, actions: ActionsStandIn, filings: FilingsStandIn}} StandIns */
/**
 * What each stand-in was asked, in order.
 * @typedef {Object} Calls
 * @property {{id: string, viewer: Viewer}[]} determinationRead
 * @property {{act: string | null | undefined, standard: string | null | undefined, outcome: string | null | undefined,
 *   live: boolean | undefined, after: string | null | undefined, viewer: Viewer}[]} determinationsFor
 * @property {{determination: string, viewer: Viewer}[]} addressed
 * @property {{determination: string, viewer: Viewer}[]} consequencesOf
 * @property {{id: string, viewer: Viewer, now?: number | undefined}[]} actionRead
 * @property {{determination: string | null | undefined, after: string | null | undefined, viewer: Viewer}[]} actionsFor
 * @property {{nowMs: number}[]} actionFacts
 * @property {{action: string, viewer: Viewer}[]} filingsFor
 * @property {{determination: string, viewer: Viewer}[]} availableActions
 */
/** A source of acts registered with events (its R30), as events states one. @typedef {(...args: unknown[]) => unknown} EventSource */
/** The event source escalation registered, kept for a test to call, and how often it registered. @typedef {{module: string | null, fn: EventSource | null, registrations: number}} Source */
/** What `revise` takes: the action's new legs, and its `reply_owed` where stated. @typedef {{restsOn?: string[], replyOwed?: boolean | undefined}} ReviseOpts */
/** What `member` takes: the member's role and status. @typedef {{role?: string, status?: string}} MemberOpts */
/**
 * What `determine` takes: the project, the outcomes per standard, the act's office, id and event, when it was recorded,
 * the determination superseding it, and the findings it rests on.
 * @typedef {Object} DetermineArgs
 * @property {string | undefined} [project]
 * @property {OutcomeGiven[]} [outcomes]
 * @property {Office} [actor]
 * @property {string | null} [act]
 * @property {string | null} [event]
 * @property {string} [at]
 * @property {string | null} [supersededBy]
 * @property {string[]} [findings]
 */
/** An action's counterparty, field by field, as its document states it. @typedef {{readonly [field: string]: string | undefined}} Counterparty */
/** A clock entry as `action` takes it; an absent text, basis or status is written as a default. @typedef {{text?: string, date?: string, basis?: string, status?: string}} ClockGiven */
/**
 * What `action` takes: the project, whether it states a breach, its legs, counterparty and clock, a premise override's
 * reason, its `reply_owed`, kind and resolution.
 * @typedef {Object} ActionArgs
 * @property {string | undefined} [project]
 * @property {boolean} [breach]
 * @property {string[]} [restsOn]
 * @property {Counterparty} [counterparty]
 * @property {ClockGiven[]} [clock]
 * @property {string | null} [override]
 * @property {boolean | undefined} [replyOwed]
 * @property {string} [kind]
 * @property {string | undefined} [resolution]
 */
/**
 * What `actionMd` writes an action's document from.
 * @typedef {{id: string, project: string | undefined, breach: boolean, restsOn: string[], counterparty: Counterparty,
 *   clock: ClockGiven[], override: string | null, at: string, replyOwed: boolean | undefined, kind?: string,
 *   resolution: string | undefined}} ActionMdArgs
 */

/**
 * What `opened` reads and sets of a seeded world: its escalation, its determination, and the escalation's id once opened.
 * @typedef {{esc: Escalation, D: string, E?: string}} OpenableWorld
 */
/**
 * What `toStage` reads and sets of a seeded world: besides `opened`'s, its project, its acts that make an action and
 * record a ledger entry, and the ids it sets as it goes (see `World`).
 * @typedef {OpenableWorld & {P: string, N?: string, R?: number, A5?: string,
 *   action: (args?: ActionArgs) => string, correspond: (action: string, direction: string, at: string, recordedAt?: string) => number}} StagedWorld
 */

/* A provider's value, or a stand-in short of a provider's stated kind, handed on as it is: its kind left unstated until the
   provider takes what this file hands it (ARCH: a conversion leaves unstated what a provider cannot yet take). */
/** @param v */
const unstated = (v) => v;
/* A value read where the code reads (or sets) a member of it: absent (null or undefined), it throws the TypeError the
   plain read would throw; present, it is handed back narrowed. No runtime change. */
/** @template T @param {T | null | undefined} v @param {string} member the member the read names
 *  @param {"reading" | "setting"} [how] @returns {T} */
const present = (v, member, how = "reading") => {
  if (v === null || v === undefined) throw new TypeError(`Cannot ${how === "reading" ? "read" : "set"} properties of ${v} (${how} '${member}')`);
  return v;
};
/* A member of a front-matter value, read as the plain read `v.key` reads it: null throws the TypeError that read throws;
   a map answers its member; any other value (text, number, yes or no, list) holds none of the members read here. */
/** @param {FrontValue} v @param {string} key @returns {FrontValue | undefined} */
const memberOf = (v, key) => (typeof v === "object" && !Array.isArray(v) ? present(v, key)[key] : undefined);
/* The same read through optional chaining, `v?.key`: none for an absent value. */
/** @param {FrontValue | undefined} v @param {string} key @returns {FrontValue | undefined} */
const memberIfAny = (v, key) => (v === null || v === undefined ? undefined : memberOf(v, key));
/* A bundle.md the fixture wrote, as the read answers it: absent, it throws as the plain `.text` read would; the
   fixture writes its documents inline, never as a blob. */
/** @param {InlineFile | BlobFile | null} f @returns {string} */
const inlineText = (f) => {
  const held = present(f, "text");
  assert.ok("text" in held, "the fixture's documents are held inline");
  return held.text;
};

/* actions R43, R106: the one refusal for an action that is unknown, unseen or no action, as actions' published `actionRead`
   answers it, naming the id asked. */
/** @type {NoSuchAction | null} */
let noSuchActionShape = null;
/** @param {string} id @returns {NoSuchAction} */
export const noSuchAction = (id) => {
  if (noSuchActionShape === null) {
    const unknown = publishedActionRead().unknownAnswer;
    /* the published answer for an unknown id is the refusal, never a read (as actions' fixtures test asserts it) */
    assert.ok(!("current_state" in unknown));
    noSuchActionShape = unknown;
  }
  return Object.assign({}, noSuchActionShape, { action: id });
};

/* A binding as node:sqlite takes it; anything else is handed on for SQLite to judge (an argument handed into this
   storage's own `exec`). */
/** @param {unknown} v @returns {SqlBinding} */
const bind = (v) => /** @type {SqlBinding} */ (v === undefined ? null : typeof v === "boolean" ? (v ? 1 : 0) : v);

/* A cursor as workerd's `sql.exec` answers one: an iterator over the rows, read once, with `toArray()` and `one()`;
   never an array, so `[0]` or `.length` on it is undefined, as in a Durable Object (LEGACY-TESTS #6 J2). */
/** @param {Row[]} rows @returns {Cursor} */
function cursor(rows) {
  let i = 0;
  const [first] = rows;
  /** @type {Cursor} */
  const c = {
    columnNames: first ? Object.keys(first) : [],
    rowsRead: rows.length,
    rowsWritten: 0,
    next() {
      /* a row below the length is never undefined: the rows are the objects the statement answered */
      const value = i < rows.length ? rows[i++] : undefined;
      return value !== undefined ? { done: false, value } : { done: true, value: undefined };
    },
    [Symbol.iterator]() { return c; },
    toArray() { const out = rows.slice(i); i = rows.length; return out; },
    one() {
      const rest = c.toArray();
      const [row] = rest;
      if (rest.length !== 1 || row === undefined) throw new Error(`Expected exactly one result from SQL query, but got ${rest.length}`);
      return row;
    },
    raw() { return c.toArray().map((r) => Object.values(r))[Symbol.iterator](); },
  };
  return c;
}

/** A Durable Object's storage over an in-memory SQLite database. @returns {Storage} */
export function storage() {
  const db = new DatabaseSync(":memory:");
  let n = 0;
  const sql = {
    /** @param {string} q @param {...unknown} args @returns {Cursor} */
    exec(q, ...args) {
      const st = db.prepare(q);
      return cursor(st.columns().length ? st.all(...args.map(bind)).map((r) => /** @type {Row} a row of the test's own database */ ({ ...r })) : (st.run(...args.map(bind)), []));
    },
  };
  return {
    db, sql,
    /** @template T @param {() => T} fn @returns {T} */
    transactionSync(fn) {
      const sp = `sp${n++}`;
      db.exec(`SAVEPOINT ${sp}`);
      try { const r = fn(); db.exec(`RELEASE ${sp}`); return r; }
      catch (e) { db.exec(`ROLLBACK TO ${sp}`); db.exec(`RELEASE ${sp}`); throw e; }
    },
  };
}

/** A member's id as the plane writes it. @param {string} id @returns {string} */
export const V = (id) => `member:${id}`;
export const MACHINE = "class:ai";
export const NOW = "2026-09-28T01:00:00Z";
export const DAY = 86400000;
/** An instant's milliseconds. @param {string} iso @returns {number} */
export const ms = (iso) => Date.parse(iso);

/** An office of the test profile: its role and body; it names no entity. @typedef {{readonly role: string, readonly body: string, readonly entity_id?: undefined}} ProfileOffice */
/** The test profile's offices (jurisdictions' `test-port-ellery`): elected, not elected, oversight, not oversight.
 *  @type {{readonly clerk: ProfileOffice, readonly board: ProfileOffice, readonly harbour: ProfileOffice, readonly examiner: ProfileOffice, readonly unlisted: ProfileOffice}} */
export const OFFICE = {
  clerk: { role: "Town Clerk", body: "City of Port Ellery" },                   // elected: false, oversight unstated
  board: { role: "Selectboard", body: "Port Ellery Selectboard" },              // elected: true, oversight unstated
  harbour: { role: "Harbour District Board", body: "Port Ellery Harbour District" }, // elected, oversight: false
  examiner: { role: "Examiner of Accounts", body: "Marlow County Audit Office" },     // not elected, oversight: true
  unlisted: { role: "Water Board", body: "Nowhere Water District" },
};

/** A world over a fresh storage (see `World`); its promotion's kind is the value's own (S5, promotion's instance).
 *  @param {WorldOpts} [opts] */
export function world({ now = NOW, profiles = ["test-port-ellery"], omit = [], structure = false } = {}) {
  const st = storage();
  /** @type {Host} */
  const host = { storage: st };
  const bare = RECORD_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  for (const t of bare.split(";")) if (t.trim()) st.db.exec(t);
  const clock = { now };
  const record = recordOf(host, { evidence: null, evidencePrefix: "bio/captures/" });
  record.migrate();
  const membership = membershipOf(host, { record });
  membership.migrate();
  const promotion = promotionOf(host, { record, membership, now: () => clock.now });
  promotion.registerFact("producingGroup", "instance-setup", () => "test-group");
  record.setSetting("jurisdiction_profiles", profiles, "test");

  /** @type {Calls} */
  const calls = { determinationRead: [], determinationsFor: [], addressed: [], consequencesOf: [], actionRead: [],
                  actionsFor: [], actionFacts: [], filingsFor: [], availableActions: [] };
  /* conformance's stand-in: determinations as its R9 answers them, sight by the determination's project. */
  /** @type {Map<string, HeldDetermination>} */
  const determinations = new Map([]);
  /** @param {string | undefined} project @param {Viewer} viewer @returns {boolean} */
  const sees = (project, viewer) => viewer === null || viewer === undefined || membership.inSight(project, viewer);
  /** @type {ConformanceStandIn} */
  const conformance = {
    determinationRead({ id, viewer }) {
      calls.determinationRead.push({ id, viewer });
      const d = determinations.get(id);
      if (!d || !sees(d.project, viewer)) return { ok: false, reason: "NO_SUCH_DETERMINATION" };
      return { ok: true, ...structuredClone(d), live: !d.superseded_by };
    },
    determinationsFor({ act, standard, outcome, live, after, limit = 200, viewer }) {
      calls.determinationsFor.push({ act, standard, outcome, live, after, viewer });
      const all = [...determinations.values()].filter((d) => sees(d.project, viewer))
        .filter((d) => !act || d.act.id === act)
        .filter((d) => !live || !d.superseded_by)
        .filter((d) => !standard || d.outcomes.some((o) => o.standard === standard && (!outcome || o.outcome === outcome)))
        .filter((d) => standard || !outcome || d.outcomes.some((o) => o.outcome === outcome))
        .sort((a, b) => (a.id < b.id ? -1 : 1)).filter((d) => !after || d.id > after);
      const cap = Math.min(limit, conformance.pageSize ?? 200);
      const items = all.slice(0, cap).map((d) => ({ ...structuredClone(d), live: !d.superseded_by }));
      return { ok: true, items, cursor: items.at(-1)?.id ?? null, truncated: all.length > cap };
    },
  };
  /* conformance R37 (T45; K2850): the cure links, `curesOf` answering `{standards: [{standard, link, ended}]}`, the
     standing link or null (a test may set
     `conformance.curesOf` to another shape, or delete it, to drive escalation R14's defensive read). */
  /** @type {CureLink[]} */
  const cureLinks = [];
  conformance.curesOf = ({ determination, standard, viewer }) => {
    const d = determinations.get(determination);
    if (!d || !sees(d.project, viewer)) return { ok: false, reason: "NO_SUCH_DETERMINATION" };
    const mine = cureLinks.filter((l) => l.determination === determination && (!standard || l.standard === standard))
      .filter((l) => { const c = determinations.get(l.cure); return c && sees(c.project, viewer); });
    const stds = [...new Set(d.outcomes.map((o) => o.standard))].filter((x) => !standard || x === standard);
    return { ok: true, determination, standards: stds.map((x) => {
      const l = mine.filter((y) => y.standard === x && !y.ended).at(-1);
      /* a link in `mine` names a cure the stand-in holds (the filter above kept only those) */
      return { standard: x, link: l ? { link: l.link, cure: l.cure, standard: x, by: V("alice"), at: l.at,
                                         cure_standing: !present(determinations.get(l.cure), "superseded_by").superseded_by } : null,
               ended: mine.filter((y) => y.standard === x && y.ended) };
    }) };
  };
  /* consequences' stand-in: `addressed` per determination, `undetermined` "no consequence recorded" by default (K172). */
  /** @type {Map<string, Addressed>} */
  const addressedBy = new Map([]);
  /* and `consequencesOf` (R7): the live parts recorded per determination, in R7's part shape; NO_SUCH_DETERMINATION for
     one absent or unseen, as conformance answers it. */
  /** @type {Map<string, ConsequencePart[]>} */
  const parts = new Map([]);
  /** @type {ConsequencesStandIn} */
  const consequences = {
    addressed({ determination, viewer }) {
      calls.addressed.push({ determination, viewer });
      return addressedBy.get(determination) || { state: "undetermined", parts: [], says: word("escalation.consequence_recorded") };
    },
    consequencesOf({ determination, viewer }) {
      calls.consequencesOf.push({ determination, viewer });
      const d = determinations.get(determination);
      if (!d || !sees(d.project, viewer)) return { ok: false, reason: "NO_SUCH_DETERMINATION" };
      const ps = structuredClone(parts.get(determination) || []);
      return { ok: true, determination, standard: null, parts: ps, totals: [],
               undetermined: ps.filter((p) => p.state === "undetermined").map((p) => p.id),
               unproven: ps.filter((p) => p.causation.state === "unproven").map((p) => p.id),
               says: ps.length ? "each part is what it is" : word("escalation.consequence_recorded") };
    },
  };
  /* actions' stand-in: the ledger of each action, and R12's clock rule over the document's clock. */
  /** @type {Map<string, LedgerEntry[]>} */
  const ledgers = new Map([]);
  /** @type {ActionsStandIn} */
  const actions = {
    actionRead({ id, viewer, now }) {
      if (now !== undefined) calls.actionRead.push({ id, viewer, now });
      else calls.actionRead.push({ id, viewer });
      const h = typeof id === "string" ? record.head(id) : null;
      if (!h || (viewer !== null && viewer !== undefined && !membership.inSight(id, viewer))) return noSuchAction(id);
      if (h.type !== "action") return noSuchAction(id);
      const hidden = actionHidden.has(id) && viewer !== null && viewer !== undefined && viewer !== V("alice");
      if (hidden) return noSuchAction(id);
      /** @type {FrontMap} */
      const fm = parseFrontmatter(inlineText(record.readFile(id, "bundle.md"))).data || {};
      const legs = (Array.isArray(fm.action_basis) ? fm.action_basis : []).map((l) => ({ target: memberOf(l, "target"), kind: memberOf(l, "kind") }));
      return { ok: true, id, current_state: fm.current_state ?? null, kind: fm.action_kind ?? null,
               resolution: fm.resolution ?? null, ...(confidential.has(id) ? { confidential: true } : {}),
               /* actions R82, as its read answers it: `{owed, ...}`, absent reading owed */
               ...(!replyFromDocOnly ? { reply_owed: { owed: fm.reply_owed !== false } } : {}),
               correspondence: structuredClone(ledgers.get(id) || []), legs,
               premise_override: fm.premise_override ?? null,
               breach: fm.breach === true, counterparty: fm.counterparty ?? null, clock: Array.isArray(fm.clock) ? fm.clock : [] };
    },
    /* R30: the visible actions with a rests_on leg naming `determination`, in id order, a page at a time. */
    actionsFor({ determination, after = null, limit = 200, viewer }) {
      calls.actionsFor.push({ determination, after, viewer });
      const all = [...ledgers.keys()].sort().filter((id) => !after || id > after).filter((id) => {
        const r = actions.actionRead({ id, viewer });
        calls.actionRead.pop();
        return r.ok && (!determination || r.legs.some((l) => l.kind === "rests_on" && l.target === determination));
      });
      const cap = Math.min(limit, actions.pageSize ?? 200);
      const items = all.slice(0, cap).map((id) => {
        /** @type {FrontMap} */
        const fm = parseFrontmatter(inlineText(record.readFile(id, "bundle.md"))).data || {};
        return { id, state: fm.current_state ?? null, kind: fm.action_kind ?? null,
                 counterparty: memberIfAny(fm.counterparty, "role") ?? null, counterparty_state: memberIfAny(fm.counterparty, "state") ?? null };
      });
      return { ok: true, items, limit: cap, truncated: all.length > cap, cursor: items.at(-1)?.id ?? null };
    },
    actionFacts(text, nowMs) {
      calls.actionFacts.push({ nowMs });
      const fm = typeof text === "string" ? parseFrontmatter(text).data : null;
      if (!fm || fm.object_type !== "action") return { kind: null, clock_next: null, clock_overdue: null };
      /* a date is matched as the pattern reads any value, as text */
      const pend = (Array.isArray(fm.clock) ? fm.clock : []).filter((c) => c && memberOf(c, "status") === "pending" && /^\d{4}-\d{2}-\d{2}$/.test(String(memberOf(c, "date"))))
        .map((c) => memberOf(c, "date")).sort();
      const next = pend[0] ?? null;
      const today = new Date(nowMs).toISOString().slice(0, 10);
      /* `next` matched the pattern as text, so it compares with `today` as its text */
      return { kind: fm.action_kind ?? null, clock_next: next, clock_overdue: next === null ? null : String(next) < today };
    },
  };
  /** @type {Set<string>} */
  const actionHidden = new Set();
  /* actions R87 (T45): the actions whose latest scope statement is confidential, as the read answers them */
  /** @type {Set<string>} */
  const confidential = new Set();
  /* R6: when set, the read carries no reply_owed, so escalation reads the document (actions not yet merged) */
  let replyFromDocOnly = false;
  /* filings' stand-in. */
  /** @type {FilingsStandIn} */
  const filings = {
    filingsFor({ action, viewer }) { calls.filingsFor.push({ action, viewer }); return { ok: true, drafts: [{ id: `FD-${action}`, tier: 1 }], packets: [] }; },
    availableActions({ determination, viewer }) {
      calls.availableActions.push({ determination, viewer });
      return { ok: true, kinds: [{ kind: "complaint", tier: 1, words: "Tier 1" }, { kind: "lawsuit", tier: 3, words: "Tier 3",
        counsel: "such an action requires competent counsel" }] };
    },
  };
  const given = Object.fromEntries(Object.entries({ conformance, consequences, actions, filings }).filter(([k]) => !omit.includes(k)));
  /* R4, R12, R30 (T33-76): with `structure`, the real entities, events and lines on this storage, each through its own
     factory (which reaches the modules it uses itself), escalation reaching them as its deps; otherwise none is given, and an events stand-in takes
     the registration. Either way the registered source is kept, so a test can call it with a viewer (events R30 calls
     it without one). */
  /** @type {Source} */
  const source = { module: null, fn: null, registrations: 0 };
  /** @type {Entities | null} */
  let ents = null;
  /** @type {Events | null} */
  let ev = null;
  /** @type {Lines | null} */
  let lines = null;
  if (structure) {
    /* No capture is cited here (every line is a member's testimony, every entity declared), so the capture-side
       modules the three read through (provenance, content, extraction) are given as empty stand-ins, never reached. */
    /** @type {{provenance: ProvenanceServices, content: {}, extraction: {}}} */
    const unread = { provenance: {}, content: {}, extraction: {} };
    ents = entitiesOf(host, { record, membership, provenance: unread.provenance });
    ents.migrate();
    /* handed to events unstated: its stated `Provenance`, `Content` and `Extraction` are the providers' classes, which these
       empty stand-ins are not */
    ev = eventsOf(host, { record, membership, entities: ents, provenance: unstated(unread.provenance), content: unstated(unread.content),
                          extraction: unstated(unread.extraction), now: () => clock.now });
    ev.migrate();
    /* handed to lines unstated: lines' stated `EntitiesServices` does not yet take entities' `readEntity` answer (a
       refusal among them), and its `ProvenanceServices` and `ContentServices` ask for what these empty stand-ins lack */
    lines = linesOf(host, { record, entities: unstated(ents), events: ev, provenance: unstated(unread.provenance), content: unstated(unread.content),
                            now: () => clock.now });
    lines.migrate();
  }
  const events = {
    /** @param {string} module @param {EventSource} fn */
    registerEventSource(module, fn) {
      source.registrations++;
      Object.assign(source, { module, fn });
      return ev ? ev.registerEventSource(module, fn) : { ok: true };
    },
  };
  /* no explicit migrate: the factory migrates its tables at construction (K267). The stand-ins are short of their
     providers' kinds, so the dependencies are handed on unstated. */
  const esc = escalationOf(host, unstated({ record, membership, promotion, ...given, events,
                                            ...(structure ? { entities: ents, lines } : {}), now: () => clock.now }));

  let n = 0, nd = 0, na = 0;
  /**
   * The world a test drives: the storage and the real modules on it, escalation, the clock, the stand-ins with what they
   * were asked and what they hold, and the acts that write the record. `P`, `D`, `E`, `N`, `R` and `A5` are set by
   * `seeded`, `opened` and `toStage` as each is made, and `clerk` by a test; each is absent until then. Promotion's instance is told by the value: its
   * kind is not in promotion's interface files (S5).
   * @typedef {Object} World
   * @property {Storage} st
   * @property {Host} host
   * @property {RecordCore} record
   * @property {Membership} membership
   * @property {typeof promotion} promotion
   * @property {Escalation} esc
   * @property {{now: string}} clock
   * @property {Calls} calls
   * @property {Map<string, HeldDetermination>} determinations
   * @property {Map<string, Addressed>} addressedBy
   * @property {Map<string, LedgerEntry[]>} ledgers
   * @property {Set<string>} actionHidden
   * @property {Source} source
   * @property {Entities | null} ents
   * @property {Events | null} ev
   * @property {Lines | null} lines
   * @property {StandIns} stand
   * @property {Map<string, ConsequencePart[]>} parts
   * @property {(q: string, ...a: unknown[]) => Row[]} rows
   * @property {CureLink[]} cureLinks
   * @property {Set<string>} confidential
   * @property {(v: boolean) => void} replyFromDoc
   * @property {(determination: string, standard: string, cure: string, at?: string) => string} linkCure
   * @property {(id: string, opts?: ReviseOpts) => void} revise
   * @property {(t: string) => ColumnValue | undefined} count
   * @property {(id: string) => string | null} text
   * @property {(id: string) => FrontMap | null} fm
   * @property {() => {[table: string]: string}} snapshot
   * @property {(id: string, opts?: MemberOpts) => void} member
   * @property {(title: string, owner: string) => string} project
   * @property {(projectId: string, memberId: string, state?: string) => void} join
   * @property {(args?: DetermineArgs) => string} determine
   * @property {(id: string, by?: string) => void} supersede
   * @property {(args?: ActionArgs) => string} action
   * @property {(kind: string, label: string) => string} ent
   * @property {(kind: string, from: string, to: string, valid?: {from: string, to?: string}) => string} say
   * @property {(action: string, direction: string, at: string, recordedAt?: string) => number} correspond
   * @property {string} [P] the project `seeded` makes
   * @property {string} [D] the determination `seeded` records
   * @property {string} [E] the escalation `opened` opens
   * @property {string} [N] the notification action `toStage` attaches
   * @property {number} [R] the position of the response `toStage` records
   * @property {string} [A5] the action `toStage` attaches at stage 5
   * @property {string} [clerk] the clerk's office's entity, where a test registers it
   * @property {string} [D2] a second determination, where a test records one
   * @property {string} [E2] a second escalation, where a test opens one
   * @property {string} [A2] a second action, where a test makes one
   */
  /** @type {World} */
  const w = {
    st, host, record, membership, promotion, esc, clock, calls, determinations, addressedBy, ledgers, actionHidden,
    source, ents, ev, lines,
    stand: { conformance, consequences, actions, filings },
    parts,
    rows: (q, ...a) => [...st.sql.exec(q, ...a)],
    cureLinks, confidential, replyFromDoc(v) { replyFromDocOnly = v; },
    /** conformance R36's link, as the stand-in holds it: `cure` named the cure of `determination` for `standard`. */
    linkCure(determination, standard, cure, at = clock.now) {
      const link = `CURE-${cureLinks.length + 1}`;
      cureLinks.push({ link, determination, standard, cure, at });
      return link;
    },
    /** A member's revision of an action's document: its legs replaced (actions R8 (d)), everything else kept. */
    revise(id, { restsOn = [], replyOwed } = {}) {
      const h = record.head(id);
      let text = inlineText(record.readFile(id, "bundle.md"));
      const legs = restsOn.length ? ["action_basis:", ...restsOn.flatMap((t) => [`  - target: ${t}`, "    kind: rests_on"])].join("\n") : "action_basis: []";
      text = text.replace(/action_basis:(?: \[\])?(?:\n  - target: .*\n    kind: rests_on)*/, legs);
      if (replyOwed !== undefined) text = text.replace(/\n---\n\n## Action/, `\nreply_owed: ${replyOwed}\n---\n\n## Action`);
      /* a text's digest is of its UTF-8 bytes, the hash's own default for text */
      const sha = createHash("sha256").update(text).digest("hex");
      record.transact(() => record.commit({ bundleId: id, type: "action", title: id, project: null, snapKey: `r${++na}`,
        kind: "promotion", base: present(h, "bundleSha").bundleSha, author: V("alice"), writer: null, operation: null,
        files: [{ path: "bundle.md", text, sha256: sha, bytes: Buffer.byteLength(text) }], state: "active", priorState: "active",
        group: "test-group", created: clock.now, lastUpdated: clock.now, criticality: null, at: clock.now }));
    },
    count: (t) => st.sql.exec(`SELECT COUNT(*) AS n FROM ${t}`).one().n,
    text: (id) => { const f = record.readFile(id, "bundle.md"); return (f && "text" in f ? f.text : undefined) ?? null; },
    fm: (id) => { const f = record.readFile(id, "bundle.md"); const t = f && "text" in f ? f.text : undefined; return t ? parseFrontmatter(t).data : null; },
    snapshot() {
      /** @type {{[table: string]: string}} each table by name, its rows as JSON */
      const out = {};
      /* a table's name is text, as sqlite_master holds it */
      for (const { name } of st.sql.exec(`SELECT name FROM sqlite_master WHERE type='table' ORDER BY name`))
        out[String(name)] = JSON.stringify([...st.sql.exec(`SELECT * FROM ${name}`)]);
      return out;
    },
    member(id, { role = "member", status = "active" } = {}) {
      st.sql.exec(`INSERT INTO members (member_id, cover, handle, role, status, capabilities, created, updated)
                   VALUES (?, ?, ?, ?, ?, '["contribute"]', 't', 't')`, id, `Cover ${id}`, `h_${id}`, role, status);
    },
    project(title, owner) {
      const r = promotion.promote({ base: null, snapKey: `k${++n}`, author: V(owner), ownerMemberId: owner,
        files: [{ path: "bundle.md", text: projMd(title) }], meta: { object_type: "project" } });
      if (!r.ok) throw new Error(`fixture project refused: ${JSON.stringify(r).slice(0, 400)}`);
      return r.bundleId;
    },
    join(projectId, memberId, state = "joined") {
      st.sql.exec(`INSERT OR REPLACE INTO project_participants (project_id, member_id, state, owner, created, updated)
                   VALUES (?, ?, ?, 0, 't', 't')`, projectId, memberId, state);
    },
    /** A determination as conformance records it: per-standard outcomes, an act with an actor office. */
    determine({ project, outcomes, actor = OFFICE.clerk, act = null, event = null, at = clock.now, supersededBy = null, findings = [] } = {}) {
      const id = `CONF-2026-${String(++nd).padStart(4, "0")}-determination`;
      /* R9's `standards`: each outcome with its in-force answer, rows and disagreement, as an outcome states them, else
         one diverging row over content `c1` */
      const standards = present(outcomes, "map").map((o) => ({ standard: o.standard, outcome: o.outcome, in_force: o.in_force ?? "in_force",
        in_force_why: o.in_force_why ?? null, disagreement: o.disagreement ?? null,
        rows: o.rows ?? [{ requires: `what ${o.standard} requires`, did: "what the act did", reading: "diverges", content: ["c1"] }] }));
      /* the act: with its event where one is named, else without */
      const actId = act ?? `ACT-2026-${String(nd).padStart(4, "0")}`;
      /** @type {HeldAct} */
      let heldAct;
      if (event) heldAct = { id: actId, event, description: "the act", actor, at: "2026-09-01", evidence: ["c1"] };
      else heldAct = { id: actId, description: "the act", actor, at: "2026-09-01", evidence: ["c1"] };
      determinations.set(id, { id, project, act: heldAct, outcomes: present(outcomes, "map").map((o) => ({ standard: o.standard, outcome: o.outcome })),
        standards, at, author: V("alice"), superseded_by: supersededBy,
        findings: findings.map((f) => ({ finding: f, case: "CASE-1", edition: 1, version_sha: "0".repeat(8), role: "basis" })) });
      return id;
    },
    supersede(id, by = "CONF-2026-9999-determination") { present(determinations.get(id), "superseded_by", "setting").superseded_by = by; },
    /** A real action bundle whose document states the breach, its legs and counterparty (by default the clerk's office,
     *  named); its ledger the stand-in's. */
    action({ project, breach = true, restsOn = [], counterparty = { state: "named", role: OFFICE.clerk.role, body: OFFICE.clerk.body }, clock: clk = [],
             override = null, replyOwed, kind = "request_for_comment", resolution } = {}) {
      const id = `ACTN-2026-${String(++na).padStart(4, "0")}-act`;
      const text = actionMd({ id, project, breach, restsOn, counterparty, clock: clk, override, at: clock.now, replyOwed, kind, resolution });
      /* a text's digest is of its UTF-8 bytes, the hash's own default for text */
      const sha = createHash("sha256").update(text).digest("hex");
      record.transact(() => record.commit({ bundleId: id, type: "action", title: id, project: null, snapKey: `a${na}`,
        kind: "promotion", base: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855", author: V("alice"),
        writer: null, operation: null, files: [{ path: "bundle.md", text, sha256: sha, bytes: Buffer.byteLength(text) }],
        state: "active", priorState: null, group: "test-group", created: clock.now, lastUpdated: clock.now,
        criticality: null, at: clock.now }));
      ledgers.set(id, []);
      return id;
    },
    /** A registered entity (entities' own act); `structure` worlds only. */
    ent(kind, label) {
      const r = present(ents, "createEntity").createEntity({ kind, label, note: `${label}, registered by the test`, declaredBy: V("alice") });
      if (!r.ok) throw new Error(`fixture entity refused: ${r.reason} ${r.detail}`);
      assert.ok(typeof r.entity_id === "string", "a registered entity names its id");
      return r.entity_id;
    },
    /** A member's testimony line (lines' shortest valid act); `structure` worlds only. */
    say(kind, from, to, valid = { from: "2020-01-01", to: "2030-12-31" }) {
      const r = present(lines, "recordLine").recordLine({ kind, from, to, valid, basis: { statement: "the charter says so" }, by: V("alice") });
      /* lines' answer is read as the plain reads read it: a member it lacks is undefined */
      if (!("ok" in r) || !r.ok) throw new Error(`fixture line refused: ${"reason" in r ? r.reason : undefined} ${"detail" in r ? r.detail : undefined}`);
      assert.ok(typeof r.line_id === "string", "a recorded line names its id");
      return r.line_id;
    },
    /** One ledger entry, as actions' `actionCorrespond` appends it (R16): its position, direction, date and recording time. */
    correspond(action, direction, at, recordedAt = clock.now) {
      const l = present(ledgers.get(action), "push");
      l.push({ ord: l.length, direction, at, recorded_at: recordedAt, author: V("alice") });
      return l.length - 1;
    },
  };
  return w;
}

/** A project's bundle.md. @param {string} title @returns {string} */
export function projMd(title) {
  return ["---", "object_type: project", "schema: project@1", `title: "${title}"`, "current_state: forming",
          "prior_state: null", `created: "2026-09-27T00:00:00Z"`, `last_updated: "2026-09-27T00:00:00Z"`,
          `objective: "Find out what happened."`, "references: []", "state_history: []", "---", "",
          "## Objective", "", "Find out.", ""].join("\n");
}

/** An action's bundle.md. @param {ActionMdArgs} args @returns {string} */
function actionMd({ id, project, breach, restsOn, counterparty, clock, override, at, replyOwed, kind = "request_for_comment", resolution }) {
  const legs = restsOn.length ? ["action_basis:", ...restsOn.flatMap((t) => [`  - target: ${t}`, "    kind: rests_on"])] : ["action_basis: []"];
  const cp = ["counterparty:", ...Object.entries(counterparty).map(([k, v]) => `  ${k}: "${v}"`)];
  const clk = clock.length ? ["clock:", ...clock.flatMap((c) => [`  - text: "${c.text ?? "reply due"}"`, `    date: "${c.date}"`,
    `    basis: "${c.basis ?? "the rule"}"`, `    status: ${c.status ?? "pending"}`])] : ["clock: []"];
  return ["---", `id: ${id}`, "object_type: action", `title: "${id}"`, `action_kind: ${kind}`, "current_state: active",
    `project: ${project}`, `created: "${at}"`, `last_updated: "${at}"`, `breach: ${breach ? "true" : "false"}`,
    /* actions R8: a member's override of an unestablished premise, stamped with who and when */
    ...(override ? ["premise_override:", `  reason: "${override}"`, `  by: ${V("alice")}`, `  at: "${at}"`] : []), ...legs, ...cp,
    ...clk, "correspondence: []", ...(replyOwed !== undefined ? [`reply_owed: ${replyOwed}`] : []),
    ...(resolution ? [`resolution: ${resolution}`] : []), "---", "", "## Action", "", "An action.", ""].join("\n");
}

/** The common world: alice and bob joined in P, carol a member outside it; a determination noncompliant on two
 *  standards (and compliant on a third) of an act by the clerk's office. Its kind is the world's (see `world`).
 *  @param {WorldOpts} [opts] */
export function seeded(opts = {}) {
  const w = world(opts);
  for (const m of ["alice", "bob", "carol"]) w.member(m);
  /* `P`, then `D`, set on the world as each is made */
  const p = Object.assign(w, { P: w.project("Budget watch", "alice") });
  p.join(p.P, "bob");
  return Object.assign(p, { D: p.determine({ project: p.P, outcomes: [{ standard: "STD-2026-0001-a", outcome: "noncompliant" },
    { standard: "STD-2026-0002-b", outcome: "noncompliant" }, { standard: "STD-2026-0003-c", outcome: "compliant" }] }) });
}

/** Open an escalation of `w.D` by bob; throws on refusal.
 *  @param {OpenableWorld} w */
export function opened(w) {
  const r = w.esc.escalationOpen({ reason: "Worth pursuing.", determination: w.D, author: V("bob"), viewer: V("bob") });
  if (!r.ok) throw new Error(`fixture open refused: ${JSON.stringify(r).slice(0, 400)}`);
  w.E = r.id;
  return r;
}

/** Drive an open escalation of `w.D` to `stage` along 1→2→3→4 (and 4→5 or 4→7), the record meeting each trigger.
 *  Returns the notification action.
 *  @param {StagedWorld} w @param {number} stage @returns {string | null} */
export function toStage(w, stage) {
  opened(w);
  /** @param {number} to */
  const go = (to) => { const r = w.esc.escalationAdvance({ id: w.E, to, reason: `to ${to}`, author: V("bob"), viewer: V("bob") });
                       if (!r.ok) throw new Error(`fixture advance to ${to} refused: ${JSON.stringify(r).slice(0, 600)}`); };
  if (stage === 1) return null;
  go(2);
  const n = w.action({ project: w.P, restsOn: [w.D] });
  w.N = n;
  const at = w.esc.escalationAttach({ reason: "This act serves the stage.", id: w.E, action: n, author: V("bob"), viewer: V("bob") });
  if (!at.ok) throw new Error(`fixture attach refused: ${JSON.stringify(at)}`);
  if (stage === 2) return n;
  w.correspond(n, "sent", "2026-09-02");
  go(3);
  if (stage === 3) return n;
  w.R = w.correspond(n, "received", "2026-09-10");
  go(4);
  if (stage === 4) return n;
  const ev = w.esc.escalationEvaluate({ id: w.E, response: { action: n, ord: w.R }, reading: "denied", reason: "Refused outright.",
                                        author: V("bob"), viewer: V("bob") });
  if (!ev.ok) throw new Error(`fixture evaluate refused: ${JSON.stringify(ev)}`);
  if (stage === 5 || stage === 7) { go(stage); return n; }
  if (stage === 6) {
    go(5);
    const a5 = w.action({ project: w.P, restsOn: [w.D] });
    w.A5 = a5;
    const r = w.esc.escalationAttach({ reason: "This act serves the stage.", id: w.E, action: a5, author: V("bob"), viewer: V("bob") });
    if (!r.ok) throw new Error(`fixture attach 5 refused: ${JSON.stringify(r)}`);
    w.correspond(a5, "sent", "2026-09-15");
    go(6);
    return n;
  }
  throw new Error(`no fixture path to stage ${stage}`);
}
