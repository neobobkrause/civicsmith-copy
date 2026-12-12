/* accepted-work over the modules it uses, each the real one (record-core, membership, promotion), on a real SQLite
   database (node:sqlite) standing in for a Durable Object's storage, at the plane's shape (`sql.exec` answers a cursor).
   `case-import`'s registration (R1) is a stand-in the test controls: what another group's case holds, which editions
   this group has accepted, the open flags (with their history) and the withdrawals. Every test drives `accepted-work`
   at its interface: its registration, its reads, its leg check, and an inquiry's promotion through `promotion`. */
import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";
import { recordOf, RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
import { membershipOf } from "../../../src/membership/index.mjs";
import { promotionOf } from "../../../src/promotion/index.mjs";
import { importedFindingRef } from "../../../src/inquiry-grammar/index.mjs";
import { acceptedWorkOf } from "../../../src/accepted-work/index.mjs";
import { word } from "../../../src/setup-words/index.mjs";
/** @import { AcceptedWorkService } from "../../../src/accepted-work/index.mjs" */
/** @import { RecordCore } from "../../../src/record-core/index.mjs" */
/** @import { Membership } from "../../../src/membership/index.mjs" */

/** A value node:sqlite binds to a statement's parameter. @typedef {null | number | bigint | string | Uint8Array} Bindable */
/** A row as node:sqlite reads it back. @typedef {{[column: string]: null | number | bigint | string | Uint8Array}} FixtureRow */
/**
 * A cursor as workerd's `sql.exec` answers one: an iterator over the rows, read once.
 * @typedef {{next: () => IteratorResult<FixtureRow, undefined>, [Symbol.iterator]: () => Cursor,
 *   toArray: () => FixtureRow[], one: () => FixtureRow}} Cursor
 */
/**
 * The storage stand-in: the database, its `sql.exec`, a reader of rows, and `transactionSync`.
 * @typedef {Object} FixtureStorage
 * @property {DatabaseSync} db
 * @property {{exec: (q: string, ...args: unknown[]) => Cursor}} sql
 * @property {(q: string, ...a: unknown[]) => FixtureRow[]} rows
 * @property {<T>(fn: () => T) => T} transactionSync
 * @property {undefined} [storage] none: it is the storage itself
 */
/** @typedef {Readonly<Record<string, unknown>>} Obj an object, read member by member */
/** A leg as a test writes it. @typedef {{target: string, target_edition?: unknown, role?: string}} Leg */
/** @param {unknown} v @returns {v is readonly unknown[]} */
const isList = (v) => Array.isArray(v);

/** @param {unknown} v @returns {Bindable} */
const bind = (v) => (v === undefined ? null : typeof v === "boolean" ? (v ? 1 : 0) : /** @type {Bindable} node:sqlite judges it */ (v));

/** @param {FixtureRow[]} rows @returns {Cursor} */
function cursor(rows) {
  let i = 0;
  /** @type {Cursor} */
  const c = {
    next() {
      const value = rows[i];
      if (i >= rows.length || value === undefined) return { done: true, value: undefined };
      i++;
      return { done: false, value };
    },
    [Symbol.iterator]() { return c; },
    toArray() { const out = rows.slice(i); i = rows.length; return out; },
    one() {
      const rest = c.toArray();
      const [only] = rest;
      if (rest.length !== 1 || only === undefined) throw new Error(`Expected exactly one result from SQL query, but got ${rest.length}`);
      return only;
    },
  };
  return c;
}

/** @returns {FixtureStorage} */
function storage() {
  const db = new DatabaseSync(":memory:");
  let n = 0;
  const sql = {
    /** @param {string} q @param {...unknown} args @returns {Cursor} */
    exec(q, ...args) {
      const st = db.prepare(q);
      return cursor(st.columns().length ? st.all(...args.map(bind)).map((r) => ({ ...r })) : (st.run(...args.map(bind)), []));
    },
  };
  return {
    db, sql, rows: (q, ...a) => [...sql.exec(q, ...a)],
    /** @template T @param {() => T} fn @returns {T} */
    transactionSync(fn) {
      const sp = `sp${n++}`;
      db.exec(`SAVEPOINT ${sp}`);
      try { const r = fn(); db.exec(`RELEASE ${sp}`); return r; }
      catch (e) { db.exec(`ROLLBACK TO ${sp}`); db.exec(`RELEASE ${sp}`); throw e; }
    },
  };
}

export const IMPORT = "a".repeat(64);
export const OTHER_IMPORT = "b".repeat(64);
/** A ref spelled by `inquiry-grammar` R11. @param {string} importId @param {string} finding @returns {string} */
function refOf(importId, finding) {
  const r = importedFindingRef(importId, finding);
  if (r === null) throw new Error(`not a ref: ${importId}/${finding}`);
  return r;
}
export const REF = refOf(IMPORT, "INQ-2026-0007-found");
export const REF2 = refOf(OTHER_IMPORT, "INQ-2026-0003-other");

/** An answer a test reads member by member: it must be an object. @param {unknown} v @returns {Obj} */
export function obj(v) {
  assert.ok(v !== null && typeof v === "object" && !Array.isArray(v), `an object: ${String(v)}`);
  return /** @type {Obj} a test reads its members */ (v);
}
/** A refusal's findings, each read member by member. @param {Obj} r @returns {Obj[]} */
export const findingsOf = (r) => list(r.findings).map(obj);
/** A list a test reads: it must be an array. @param {unknown} v @returns {readonly unknown[]} */
export function list(v) {
  if (isList(v)) return v;
  return assert.fail(`a list: ${String(v)}`);
}
export const ALICE = "member:alice";
export const NOW = "2026-10-03T01:00:00.000Z";

/** The bare world: a host with record-core, membership and promotion, and `accepted-work` made over them.
 *  @param {{register?: boolean}} [opts] */
export function world({ register = true } = {}) {
  const st = storage();
  const host = { storage: st };
  const bare = RECORD_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  for (const t of bare.split(";")) if (t.trim()) st.db.exec(t);
  const record = recordOf(host, { evidence: null, evidencePrefix: "bio/captures/" });
  record.migrate();
  const membership = membershipOf(host, { record });
  membership.migrate();
  const promotion = promotionOf(host, { record, membership, now: () => NOW });
  promotion.registerFact("producingGroup", "instance-setup", () => "test-group");
  promotion.registerFact("citedBy", "connections", () => []);
  promotion.registerFact("caseMember", "publication", () => false);
  const aw = acceptedWorkOf(host, { record, promotion, membership });   // membership is handed as users hand it, and not read
  const source = importer();
  if (register) {
    const r = aw.registerAcceptedWork("case-import", source.fns);
    if (!r.ok) throw new Error(`fixture registration refused: ${JSON.stringify(r)}`);
  }
  let n = 0;
  const w = {
    st, host, record, membership, promotion, aw, source,
    count: () => st.rows(`SELECT COUNT(*) AS n FROM bundles`)[0]?.n,
    tables: () => st.rows(`SELECT name FROM sqlite_master WHERE type='table' ORDER BY name`).map((r) => r.name),
    sha: (/** @type {string} */ id) => record.head(id)?.bundleSha ?? null,
    /** A promotion of an inquiry document with these legs, over its head (or a creation).
     *  @param {string} id @param {Leg[]} legs @param {{question?: string, pkg?: Obj}} [extra] */
    promote(id, legs, extra = {}) {
      const head = record.head(id);
      return obj(promotion.promote({ bundleId: id, base: head ? head.bundleSha : null, snapKey: `k${++n}`, author: ALICE,
        files: [{ path: "bundle.md", text: inquiryMd(id, legs, extra.question) }], meta: { object_type: "inquiry" },
        ...(extra.pkg || {}) }));
    },
  };
  return w;
}

/** A stand-in for `case-import`'s registration (its R16): `held` maps `ref\0edition` to the finding as published;
 *  `accepted` holds the `ref\0edition` pairs whose acceptance is in force; `moved` the publisher moves in the order
 *  recorded (its R18); `flagged` every flag with its opening and clearing instants (its R8); `calls` records each call. */
/**
 * The registration's stand-in: what it holds, the calls it received, and its functions.
 * @typedef {Object} Importer
 * @property {Map<string, Obj>} held
 * @property {Set<string>} accepted
 * @property {{ref: unknown, edition: unknown, flag: unknown, finding: unknown, issue: unknown, at: unknown}[]} flags
 * @property {{withdrawal: string, import: string, edition: unknown, refs: string[], at: string}[]} withdrawn
 * @property {Obj[]} moved
 * @property {Obj[]} flagged
 * @property {[string, Obj][]} calls
 * @property {string | null} throws
 * @property {Set<unknown>} hidden
 * @property {(ref: string, edition: unknown, extra?: Obj) => void} publish
 * @property {(ref: string, edition: unknown) => void} accept
 * @property {(ref: string, edition: unknown) => void} withdraw
 * @property {(ref: string, kind: string, edition: unknown, extra?: Obj) => void} move
 * @property {(ref: string, edition: unknown, flag: string, opened_at: string, cleared_at?: string | null, extra?: Obj) => void} flag
 * @property {ImporterFns} fns
 */
/**
 * @typedef {Object} ImporterFns
 * @property {(args: Obj) => Obj | null} finding
 * @property {(args: Obj) => {flags: Obj[], complete: boolean}} openFlags
 * @property {(args: Obj) => {withdrawals: Obj[], cursor: unknown}} withdrawals
 * @property {(args: Obj) => {moves: Obj[], cursor: unknown}} moves
 * @property {(args: Obj) => {flags: Obj[], complete: boolean}} flagHistory
 */
/** @returns {Importer} */
export function importer() {
  /** @type {Importer} */
  const s = {
    held: new Map(/** @type {[string, Obj][]} */ ([])), accepted: new Set(/** @type {string[]} */ ([])), flags: [],
    withdrawn: [], moved: [], flagged: [], calls: [], throws: null, hidden: new Set(/** @type {unknown[]} */ ([])),
    publish(ref, edition, extra = {}) {
      s.held.set(`${ref}\u0000${edition}`, { ref, import: ref.slice(9, 73), group: "other-group", case: "CASE-1", edition,
        finding: ref.slice(74), manifest_sha: "c".repeat(64), result: "recreated", pair: { evidence: "B", inference: "B" },
        ...extra });
    },
    accept(ref, edition) { s.accepted.add(`${ref}\u0000${edition}`); },
    withdraw(ref, edition) {
      s.accepted.delete(`${ref}\u0000${edition}`);
      s.withdrawn.push({ withdrawal: `W${s.withdrawn.length + 1}`, import: ref.slice(9, 73), edition, refs: [ref], at: NOW });
    },
    /** A publisher move, as `case-import` R18 records it: an edition, or a withdrawal (of an edition, or `all`). */
    move(ref, kind, edition, extra = {}) {
      const seq = s.moved.length + 1;
      s.moved.push({ move: `M${seq}`, import: ref.slice(9, 73), group: "other-group", case: "CASE-1", kind, edition, seq,
        date: "2026-10-03", at: NOW, what_changed: kind === "edition" ? `edition ${edition}: a date corrected` : null,
        reason: kind === "withdrawal" ? "the source was retracted" : null, key_listed: true, taken_back: null, ...extra });
    },
    /** A flag on an edition (or its named finding), opened at `opened_at` and, when given, cleared at `cleared_at`. */
    flag(ref, edition, flag, opened_at, cleared_at = null, extra = {}) {
      s.flagged.push({ ref, edition, flag, finding: ref.slice(74), issue: `issue ${flag}`, opened_at, cleared_at, ...extra });
    },
    fns: {
      finding(args) {
        s.calls.push(["finding", args]);
        if (s.throws) throw new Error(s.throws);
        const { ref, edition, viewer } = args;
        if (s.hidden.has(viewer)) return null;
        const f = s.held.get(`${ref}\u0000${edition}`);
        if (!f) return null;
        return { ...f, acceptance: s.accepted.has(`${ref}\u0000${edition}`)
          ? { by: ALICE, at: NOW, reason: "We recreated it.", checked: ["evidence"], gaps: [] } : null };
      },
      openFlags(args) {
        s.calls.push(["openFlags", args]);
        if (s.throws) throw new Error(s.throws);
        return { flags: s.flags.filter((f) => f.ref === args.ref && f.edition === args.edition)
          .map(({ flag, finding, issue, at }) => ({ flag, finding, issue, at })), complete: true };
      },
      withdrawals(args) {
        s.calls.push(["withdrawals", args]);
        if (s.throws) throw new Error(s.throws);
        const after = typeof args.after === "string" ? s.withdrawn.findIndex((x) => x.withdrawal === args.after) + 1 : 0;
        const limit = typeof args.limit === "number" && Number.isInteger(args.limit) ? args.limit : 100;
        const page = s.withdrawn.slice(after, after + limit);
        return { withdrawals: page, cursor: after + limit < s.withdrawn.length ? page[page.length - 1]?.withdrawal : null };
      },
      moves(args) {
        s.calls.push(["moves", args]);
        if (s.throws) throw new Error(s.throws);
        const after = typeof args.after === "string" ? s.moved.findIndex((x) => x.move === args.after) + 1 : 0;
        const limit = typeof args.limit === "number" && Number.isInteger(args.limit) && args.limit >= 1 && args.limit <= 200 ? args.limit : 200;
        const page = s.moved.slice(after, after + limit);
        return { moves: page, cursor: after + limit < s.moved.length ? page[page.length - 1]?.move : null };
      },
      /* its R8's flags and clears: every flag open at any instant from `since` through now, in opening order */
      flagHistory(args) {
        s.calls.push(["flagHistory", args]);
        if (s.throws) throw new Error(s.throws);
        if (s.hidden.has(args.viewer)) return { flags: [], complete: true };
        return { flags: s.flagged
          .filter((f) => f.ref === args.ref && f.edition === args.edition
            && (f.cleared_at === null || typeof args.since !== "string" || String(f.cleared_at) >= args.since))
          .sort((a, b) => (String(a.opened_at) < String(b.opened_at) ? -1 : String(a.opened_at) > String(b.opened_at) ? 1 : 0))
          .map(({ flag, finding, issue, opened_at, cleared_at }) => ({ flag, finding, issue, opened_at, cleared_at })),
          complete: true };
      },
    },
  };
  return s;
}

/** A leg on an imported finding at an edition, as `inquiry-grammar` R11 spells it.
 *  @param {string} ref @param {unknown} edition @returns {Leg} */
export const onRef = (ref, edition) => ({ target: ref, target_edition: edition, role: "supports" });

/** An inquiry document whose basis is `legs` ({target, target_edition?, role?}); a ref is never in `references[]`.
 *  @param {string} id @param {Leg[]} [legs] @param {string} [question] @returns {string} */
export function inquiryMd(id, legs = [], question = `Is ${id} answered?`) {
  return ["---", `id: ${id}`, "object_type: inquiry", "schema: inquiry@1", `title: "${question}"`,
    "current_state: open", "prior_state: null", `created: "2026-10-03T00:00:00Z"`,
    `last_updated: "2026-10-03T00:00:00Z"`, "group: test-group", "references: []", "state_history: []",
    "surfaced_by: human", 'disposition_reason: ""',
    ...(legs.length ? ["basis:", ...legs.flatMap((l) => [`  - target: ${l.target}`, `    role: ${l.role || "supports"}`,
      ...(l.target_edition !== undefined ? [`    target_edition: ${String(l.target_edition)}`] : [])])] : []),
    "---", "", "## Question", "", question, "", word("conformance.rests"), "", "## Conclusion", "",
    word("conformance.falsify"), "", "## Session Log", "", "## Review Notes", ""].join("\n");
}
