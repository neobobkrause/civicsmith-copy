/* filing-templates over the modules it uses, the real ones (record-core, membership, jurisdictions, record-grammar,
   action-grammar) on a real SQLite database (node:sqlite) standing in for a Durable Object's storage, answering as
   workerd's does (a cursor). Members and project participations are rows of membership's own tables, written as its
   acts would leave them; a project is a real bundle committed through record-core. The jurisdiction profiles are the
   test profile (`build/layers.md`, "No jurisdiction in the product", rule 3) and, where a test needs a second profile,
   a made-up copy of it under another id (`test-harbour`), handed in as `jurisdictions`. Every test drives
   `filing-templates` at its interface. */
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { recordOf, RECORD_SCHEMA, EMPTY_STRING_SHA } from "../../../src/record-core/index.mjs";
import { membershipOf } from "../../../src/membership/index.mjs";
import { OBJECT_TYPES } from "../../../src/record-grammar/index.mjs";
import * as jurisdictions from "../../../../jurisdictions/index.mjs";
import { filingTemplatesOf } from "../../../src/filing-templates/index.mjs";
/** @import { Profile, ProfileSummary, Combination, Template, TemplateReview } from "../../../../jurisdictions/types.mjs" */
/** @import { RecordCore, MintExhausted } from "../../../src/record-core/index.mjs" */
/** @import { Membership } from "../../../src/membership/index.mjs" */
/** @import { FilingTemplates, TemplateRefusal, NoTemplateGrant, TemplatesListed, ProposalsListed, DraftArgs } from "../../../src/filing-templates/index.mjs" */

/** Any answer of this module's acts and reads: an answer (`ok: true`), or one of the refusals they answer.
 *  @typedef {{ok: true} | TemplateRefusal | NoTemplateGrant | MintExhausted} Answer */
/** The answer, which the test expects to be no refusal: a refusal fails here, as reading through it would.
 *  @template {{ok: true}} T @param {T | TemplateRefusal | NoTemplateGrant | MintExhausted} r @returns {T} */
export const okOf = (r) => { if (!r.ok) assert.fail(`refused: ${JSON.stringify(r).slice(0, 300)}`); return r; };
/** Whether the answer is the one dead answer through a grant's door (R8), which no other refusal is.
 *  @param {Answer} r @returns {r is NoTemplateGrant} */
export const isDead = (r) => !r.ok && r.reason === "NO_TEMPLATE_GRANT";
/** The dead answer through a grant's door, which the test expects. @param {Answer} r @returns {NoTemplateGrant} */
export const deadOf = (r) => { if (!isDead(r)) assert.fail(`not the dead answer: ${JSON.stringify(r).slice(0, 300)}`); return r; };
/** One of this module's refusals, which the test expects: an answer fails here, as reading a refusal's fields through it
 *  would, and so do the mint running out, which no test expects, and the dead answer through a grant's door.
 *  @param {Answer} r @returns {Readonly<TemplateRefusal>} */
export const refusalOf = (r) => {
  if (r.ok) assert.fail(`answered: ${JSON.stringify(r).slice(0, 300)}`);
  /* record-core's MintExhausted is the one refusal naming the prefix whose ids ran out */
  if ("prefix" in r) assert.fail(`the mint ran out: ${JSON.stringify(r).slice(0, 300)}`);
  if (isDead(r)) assert.fail("the dead answer through a grant's door (deadOf reads it)");
  return r;
};
/** The templates `templatesFor` lists, which the test expects (not its open proposals, not a refusal).
 *  @param {TemplatesListed | ProposalsListed | TemplateRefusal} r @returns {TemplatesListed} */
export const listedOf = (r) => { const l = okOf(r); if (!("templates" in l)) assert.fail("open proposals, not templates"); return l; };
/** The open proposals `templatesFor` lists for `state: "proposed"`, which the test expects.
 *  @param {TemplatesListed | ProposalsListed | TemplateRefusal} r @returns {ProposalsListed} */
export const proposalsOf = (r) => { const l = okOf(r); if (!("proposals" in l)) assert.fail("templates, not open proposals"); return l; };

/** The value, which the fixture expects present: a missing one fails here, as reading through it would.
 *  @template T @param {T | null | undefined} v @returns {T} */
const present = (v) => { if (v === null || v === undefined) throw new TypeError("fixture: a value expected present is missing"); return v; };

/** A value a column of this storage's tables holds, as node:sqlite hands it back (no table here holds a blob).
 *  @typedef {null | number | bigint | string} StoredValue */
/** A row a statement answers, column to value. @typedef {{readonly [column: string]: StoredValue}} StoredRow */
/**
 * workerd's cursor over a statement's rows: read by iterating it, by `toArray()` (the rows not yet read) or by `one()`
 * (the one row left, else it throws).
 * @typedef {{next: () => IteratorResult<StoredRow, undefined>, [Symbol.iterator]: () => Cursor,
 *            toArray: () => StoredRow[], one: () => StoredRow}} Cursor
 */
/** The storage's SQL: one statement with its bindings, answering a cursor.
 *  @typedef {{readonly exec: (q: string, ...args: unknown[]) => Cursor}} TestSql */
/**
 * The stand-in storage: the node:sqlite database under it (`db`) for a test's own statements, its SQL, and a
 * transaction as a savepoint.
 * @typedef {Object} TestStorage
 * @property {DatabaseSync} db
 * @property {TestSql} sql
 * @property {<T>(fn: () => T) => T} transactionSync runs `fn` as one savepoint, rolled back when it throws
 * @property {undefined} [storage] none: it is the storage itself, not a state holding one
 */

/** A value bound to a statement: a boolean as 1 or 0, an absent value as null, the rest as node:sqlite takes them; any
 *  other value node:sqlite cannot bind is refused here, as it would refuse it.
 *  @param {unknown} v @returns {null | number | bigint | string | Uint8Array} */
const bind = (v) => {
  if (v === undefined) return null;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (v === null || typeof v === "number" || typeof v === "bigint" || typeof v === "string" || v instanceof Uint8Array) return v;
  throw new TypeError("fixture: a value SQLite cannot bind");
};
/** @type {StoredRow} a row with no column, which each row read is built on */
const NO_COLUMNS = {};
/** @param {StoredRow[]} rows @returns {Cursor} */
function cursor(rows) {
  let i = 0;
  /** @type {Cursor} */
  const c = {
    next() {
      const value = rows[i];
      if (i < rows.length && value !== undefined) { i++; return { done: false, value }; }
      return { done: true, value: undefined };
    },
    [Symbol.iterator]() { return c; },
    toArray() { const out = rows.slice(i); i = rows.length; return out; },
    one() {
      const rest = c.toArray();
      const only = rest[0];
      if (rest.length !== 1 || only === undefined) throw new Error(`Expected exactly one result, got ${rest.length}`);
      return only;
    },
  };
  return c;
}
/** A Durable Object's storage over an in-memory SQLite database. @returns {TestStorage} */
export function storage() {
  const db = new DatabaseSync(":memory:");
  let n = 0;
  /** @type {TestSql} */
  const sql = { exec(q, ...args) {
    const st = db.prepare(q);
    /* each row copied as a plain object, column by column; no table these tests write holds a blob */
    return cursor(st.columns().length ? st.all(...args.map(bind)).map((r) => Object.entries(r).reduce((row, [k, v]) => {
      if (v instanceof Uint8Array) throw new TypeError(`fixture: column ${k} holds a blob`);
      return { ...row, [k]: v };
    }, NO_COLUMNS)) : (st.run(...args.map(bind)), []));
  } };
  return { db, sql,
    /** @template T @param {() => T} fn @returns {T} */
    transactionSync(fn) {
      const sp = `sp${n++}`;
      db.exec(`SAVEPOINT ${sp}`);
      try { const r = fn(); db.exec(`RELEASE ${sp}`); return r; }
      catch (e) { db.exec(`ROLLBACK TO ${sp}`); db.exec(`RELEASE ${sp}`); throw e; }
    } };
}

/** A member's viewer. @param {string} id @returns {string} */
export const V = (id) => `member:${id}`;
export const MACHINE = "class:ai";
export const NOW = "2026-10-01T12:00:00Z";
export const TEST = "test-port-ellery";
export const HARBOUR = "test-harbour";
/** The SHA-256 of `s`'s UTF-8 bytes, as lowercase hex. @param {string} s @returns {string} */
export const sha = (s) => createHash("sha256").update(s, "utf8").digest("hex");
/** A grant's secret's digest, made from `s`. @param {string} s @returns {string} */
export const secret = (s) => sha(`secret:${s}`);

/**
 * A jurisdictions-shaped reader, as `filingTemplatesOf` takes one (`jurisdictions`): a profile by id (null where none
 * is held), the held profiles, and their combination.
 * @typedef {{readonly get: (id: string) => Profile | null, readonly list: () => ProfileSummary[],
 *            readonly combine: (l: (string | Profile)[]) => Combination}} Jurisdictions
 */

/* A second made-up profile: the test profile under another id, its kinds' templates removed (so each profile template
   id is the test profile's alone) and its records request kind at Tier 1. */
/** @returns {Profile} */
export function harbourProfile() {
  const p = present(jurisdictions.get(TEST));
  p.id = HARBOUR;
  p.name = "Harbour test profile";
  for (const k of present(p.action_kinds)) { delete k.template; delete k.templates; if (k.kind === "records_request") { k.tier = 1; delete k.advisory; } }
  return p;
}
const harbour = harbourProfile();
/** @type {Jurisdictions} */
export const twoProfiles = {
  get: (id) => (id === HARBOUR ? structuredClone(harbour) : jurisdictions.get(id)),
  list: () => [...jurisdictions.list(), { id: HARBOUR, name: harbour.name, covers: harbour.covers, test: true }],
  combine: (l) => jurisdictions.combine(Array.isArray(l) ? l.map((x) => (x === HARBOUR ? structuredClone(harbour) : x)) : l),
};

/**
 * What a test hands `world`: the profiles the instance records as active (null: none recorded), a jurisdictions-shaped
 * reader handed in as `jurisdictions` (null: the module itself), and a step run on the world before this module is
 * made over it (null: none).
 * @typedef {Object} WorldOptions
 * @property {string[] | null} [profiles]
 * @property {Jurisdictions | null} [jur]
 * @property {((w: WorldBase) => void) | null} [before]
 */
/**
 * The world before this module is made over it: the storage, the real modules over it, the clock, and helpers that
 * write membership's rows and record-core's bundles and read the storage back.
 * @typedef {Object} WorldBase
 * @property {TestStorage} st
 * @property {{storage: TestStorage, env?: null}} host
 * @property {RecordCore} record
 * @property {Membership} membership
 * @property {{now: string}} clock
 * @property {(q: string, ...a: unknown[]) => StoredRow[]} rows
 * @property {(t: string) => number} count the rows of table `t`
 * @property {() => Snapshot} snapshot every `tpl_` table's rows, as JSON, by table
 * @property {(id: string, opts?: {role?: string, status?: string}) => void} member
 * @property {(slug: string, owner: string) => string} project a project bundle, `owner` its owner (joined); answers its id
 * @property {(projectId: string, memberId: string, state?: string, owner?: boolean) => void} join
 * @property {(projectId: string) => void} discoverable
 */
/** Every `tpl_` table's rows, as JSON, by table. @typedef {{[table: string]: string}} Snapshot */
/** The world with this module over it (`ft`). @typedef {WorldBase & {ft: FilingTemplates}} World */
/** The common world `seeded` makes: `P` and `Q` its two projects. @typedef {World & {P: string, Q: string}} Seeded */

/** @param {WorldOptions} [options] @returns {World} */
export function world({ profiles = [TEST], jur = null, before = null } = {}) {
  const st = storage();
  /** @type {{storage: TestStorage, env?: null}} */
  const host = { storage: st };
  const bare = RECORD_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  for (const t of bare.split(";")) if (t.trim()) st.db.exec(t);
  const clock = { now: NOW };
  const record = recordOf(host, { evidence: null, evidencePrefix: "bio/captures/" });
  record.migrate();
  const membership = membershipOf(host, { record });
  membership.migrate();
  if (profiles) record.setSetting("jurisdiction_profiles", profiles, "test");
  let n = 0;
  /** @type {WorldBase} */
  const w = {
    st, host, record, membership, clock,
    rows: (q, ...a) => [...st.sql.exec(q, ...a)],
    count: (t) => Number(st.sql.exec(`SELECT COUNT(*) AS n FROM ${t}`).one().n),
    snapshot() {
      /** @type {Snapshot} */
      const none = {};
      /** @param {Snapshot} out @param {StoredRow} table @returns {Snapshot} */
      const add = (out, { name }) => ({ ...out, [String(name)]: JSON.stringify([...st.sql.exec(`SELECT * FROM ${name}`)]) });
      return [...st.sql.exec(`SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'tpl_%' ORDER BY name`)].reduce(add, none);
    },
    member(id, { role = "member", status = "active" } = {}) {
      st.sql.exec(`INSERT INTO members (member_id, cover, handle, role, status, capabilities, created, updated)
                   VALUES (?, ?, ?, ?, ?, '["contribute"]', 't', 't')`, id, `Cover ${id}`, `h_${id}`, role, status);
    },
    project(slug, owner) {
      const id = `PROJ-2026-${String(++n).padStart(4, "0")}-${slug}`;
      const type = present(OBJECT_TYPES.PROJ);
      const text = ["---", `id: ${id}`, `object_type: ${type}`, `title: "${slug}"`, "current_state: forming", "---", "", "P.", ""].join("\n");
      record.transact(() => record.commit({ bundleId: id, type, title: slug, project: null, snapKey: `b${n}`, kind: "promotion",
        base: EMPTY_STRING_SHA, author: V(owner), writer: null, operation: null,
        files: [{ path: "bundle.md", text, sha256: sha(text), bytes: Buffer.byteLength(text) }], state: "forming", priorState: null,
        group: "test-group", created: clock.now, lastUpdated: clock.now, criticality: null, at: clock.now }));
      w.join(id, owner, "joined", true);
      return id;
    },
    join(projectId, memberId, state = "joined", owner = false) {
      st.sql.exec(`INSERT OR REPLACE INTO project_participants (project_id, member_id, state, owner, created, updated)
                   VALUES (?, ?, ?, ?, 't', 't')`, projectId, memberId, state, owner ? 1 : 0);
    },
    /* A project set discoverable, as membership's visibility act leaves its index (`project_sight`, R85); a project
       with no row is hidden. Since D54 an administrator neither invited nor joined sees a hidden project only at
       EXISTENCE, a discoverable one whole (membership R43, R44). */
    discoverable(projectId) {
      st.sql.exec(`INSERT OR REPLACE INTO project_sight (project_id, setting) VALUES (?, 'discoverable')`, projectId);
    },
  };
  if (typeof before === "function") before(w);
  const now = () => Date.parse(clock.now);
  /** @type {FilingTemplates} */
  const ft = jur ? filingTemplatesOf(host, { record, membership, now, jurisdictions: jur }) : filingTemplatesOf(host, { record, membership, now });
  return Object.assign(w, { ft });
}

/** The common world: alice and bob joined owners of P; carol invited to P, not joined; dave outside P, owner of Q;
 *  erin an administrator outside P (P hidden, so since D54 erin sees it only at EXISTENCE: none of its templates);
 *  frank joined in P, not an owner.
 *  @param {WorldOptions} [opts] @returns {Seeded} */
export function seeded(opts = {}) {
  const w = world(opts);
  for (const m of ["alice", "bob", "carol", "dave", "frank"]) w.member(m);
  w.member("erin", { role: "admin" });
  const P = w.project("budget", "alice");
  w.join(P, "bob", "joined", true);
  w.join(P, "frank");
  w.join(P, "carol", "invited");
  const Q = w.project("harbour", "dave");
  return Object.assign(w, { P, Q });
}

export const TEXT = "To the {{counterparty_role}}: {{group}} asks under {{law}}.";
/** The fields a test sets on `draft`'s (and `approved`'s) call, over its defaults: `templateDraft`'s own. @typedef {DraftArgs} DraftFields */
/** A new template's draft in P by alice (records_request, file, the test profile), answering its version id.
 *  @param {Seeded} w @param {DraftFields} [x] */
export function draft(w, x = {}) {
  const r = w.ft.templateDraft({ project: w.P, kind: "records_request", use: "file", profiles: [TEST], name: "Records ask",
                                 text: TEXT, author: V("alice"), viewer: V("alice"), ...x });
  if (!r.ok) throw new Error(`fixture draft refused: ${JSON.stringify(r).slice(0, 400)}`);
  return r;
}
/** A version taken through a grant, submission, a professional review (the records request kind is Tier 2) and
 *  approval by bob, an owner who is not its author.
 *  @param {Seeded} w @param {DraftFields} [x] */
export function approved(w, x = {}) {
  const d = draft(w, x);
  const g = w.ft.templateReviewGrant({ version: d.version, recipient: "Pat Lawyer", organisation: "Legal Aid (test)",
                                       secretSha: secret(d.version), by: V("alice"), viewer: V("alice") });
  if (!g.ok) throw new Error(JSON.stringify(g));
  const s = w.ft.templateSubmit({ version: d.version, reviewers: ["bob"], author: V("alice"), viewer: V("alice") });
  if (!s.ok) throw new Error(JSON.stringify(s));
  const rv = w.ft.templateReview({ version: d.version, outcome: "no_concerns", scope: "legal sufficiency", secretSha: secret(d.version) });
  if (!rv.ok) throw new Error(JSON.stringify(rv));
  const a = w.ft.templateApprove({ version: d.version, by: V("bob"), viewer: V("bob") });
  if (!a.ok) throw new Error(JSON.stringify(a));
  return { ...d, grant: g.grant };
}

/** R15 (T45): the profile's templates as v0.2 rule 11 offers them: each given the public sources it was written from
 *  and a professional's review with no concerns, so every one of `base`'s profile templates is offered. `base` is a
 *  jurisdictions-shaped reader (default the module itself); the profiles are otherwise unchanged. */
/** @type {TemplateReview} */
export const PRO_REVIEW = { reviewer: "Dee Example", kind: "professional", organisation: "Marlow Commons Legal Society (test)",
                            credential: "solicitor (test)", scope: "the whole text", outcome: "no_concerns", at: "2026-08-25" };
/** The profile, its templates attributed in place. @param {Profile} p @returns {Profile} */
export function attributed(p) {
  /** @param {Template} t @returns {Template} */
  const fix = (t) => {
    const given = t.sources ?? [];
    return { ...t, sources: given.length ? given : [{ citation: "P.E.B.L. § 1" }],
             reviews: [...(t.reviews || []).filter((r) => r.kind !== "professional"), PRO_REVIEW] };
  };
  for (const k of p.action_kinds || []) {
    if (k.template) k.template = fix(k.template);
    if (Array.isArray(k.templates)) k.templates = k.templates.map(fix);
  }
  return p;
}
/** @param {Jurisdictions} [base] @param {((p: Profile) => void) | null} [edit] @returns {Jurisdictions} */
export function reviewedOf(base = jurisdictions, edit = null) {
  /** @param {string} id @returns {Profile | null} */
  const get = (id) => { const p = base.get(id); if (!p) return p; attributed(p); if (edit) edit(p); return p; };
  return { ...base, get, list: () => base.list(), combine: (l) => base.combine(Array.isArray(l) ? l.map((x) => (typeof x === "string" ? get(x) || x : x)) : l) };
}
/** Every template the test profile carries, by id, read from jurisdictions' own declaration (its R40, R81; N1073). */
export const PROFILE_IDS = Object.freeze(present(present(jurisdictions.get(TEST)).action_kinds)
  .flatMap((k) => [k.template, ...(k.templates ?? [])]).filter((t) => t !== undefined && t !== null).map((t) => t.id));
