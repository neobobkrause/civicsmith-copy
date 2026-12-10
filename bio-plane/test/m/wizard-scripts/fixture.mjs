/* wizard-scripts over the modules it uses, the real ones (record-core, membership, filing-templates, record-grammar) on
   a real SQLite database (node:sqlite) standing in for a Durable Object's storage, answering as workerd's does (a
   cursor). Members and project participations are rows of membership's own tables, written as its acts would leave
   them; a project is a real bundle committed through record-core. The screen registry and the Civicsmith library here
   are test ones, small enough to reason about (the carried ones, SCREEN_REGISTRY and CIVICSMITH_LIBRARY, are tested in
   library.test.mjs), and the jurisdiction profile is a made-up test one (`profiles`), whose records-request template
   filing-templates offers. Every test drives `wizard-scripts` at its interface. */
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { recordOf, RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
import { membershipOf } from "../../../src/membership/index.mjs";
import { projectRosterOf } from "../../../src/project-roster/index.mjs";
import { filingTemplatesOf } from "../../../src/filing-templates/index.mjs";
import { aiAccountsOf } from "../../../src/ai-accounts/index.mjs";
import { wizardScriptsOf, WizardScripts } from "../../../src/wizard-scripts/index.mjs";
/** @import { RecordCore, MintExhausted } from "../../../src/record-core/index.mjs" */
/** @import { Membership } from "../../../src/membership/index.mjs" */
/** @import { NotAnAdmin } from "../../../src/member-roster/index.mjs" */
/** @import { FilingTemplates, ProfileReader } from "../../../src/filing-templates/index.mjs" */
/** @import { Profile, Template, TemplateSource, TemplateReview } from "../../../../jurisdictions/types.mjs" */
/** @import { AiAccounts } from "../../../src/ai-accounts/index.mjs" */
/** @import { WizardRefusal, PassedRefusal, Registered, RegistrationParts, WizardEnv, DraftArgs, Drafted } from "../../../src/wizard-scripts/index.mjs" */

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
export const NOW = "2026-10-03T12:00:00Z";
export const TEST = "test-port-ellery";
/** The test profile's records-request template, which filing-templates offers while the profile is active and the
 *  template is attributed (`reviewed`). */
export const OFFERED_TEMPLATE = "TPL-test-records-request";
/** R22 (T45): the name the attributed records-request template is given, so its handle is `records-request`
 *  (filing-templates R26). */
export const RECORDS_REQUEST_NAME = "Records request";

/** filing-templates R15 (T45; v0.2 rule 11; K2851): the test profile filing-templates reads (through `get`, the one
 *  reading it makes), made up here, standing for the test profile's records request: one kind, its venue not a court,
 *  and its template attributed as rule 11 offers it (a named writer, the public sources it was written from, a
 *  professional's review with no concerns and another approver) and named "Records request", so its handle is
 *  `records-request` (filing-templates R26); or, with `name` null, keeping its kind's label for a name. `reviewed: false`
 *  leaves out its sources and its professional review, so it is not offered (R15). No place, law or venue is real. */
export const PRO_REVIEW = Object.freeze({ reviewer: "Dee Example", kind: "professional", organisation: "Test Legal Society",
                                          credential: "solicitor (test)", scope: "the whole text", outcome: "no_concerns", at: "2026-08-25" });
/** The test profile's records-request template, written in place in each of its four forms (named or not, reviewed or
 *  not), its members in one order: `name` only when given, `sources` and `PRO_REVIEW`'s copy only when reviewed.
 *  @param {string | null} name @param {boolean} reviewed @returns {Template} */
function recordsTemplate(name, reviewed) {
  const id = OFFERED_TEMPLATE, version = 1, use = "file", basis = "TEST";
  const text = "To the {{counterparty_role}}: under {{law}}, {{group}} asks for the records described below.";
  const notes = "A made-up template for tests.", authored_by = "Ada Example", approved_by = "Cy Example", approved_at = "2026-09-01";
  const contributors = ["Ben Example"];
  /** @type {TemplateSource[]} */
  const sources = [{ citation: "Test Records Act § 1" }];
  /** @type {TemplateReview[]} */
  const professional = [{ reviewer: PRO_REVIEW.reviewer, kind: PRO_REVIEW.kind, organisation: PRO_REVIEW.organisation,
                          credential: PRO_REVIEW.credential, scope: PRO_REVIEW.scope, outcome: PRO_REVIEW.outcome, at: PRO_REVIEW.at }];
  if (name && reviewed)
    return { id, version, use, name, text, notes, authored_by, contributors, approved_by, approved_at, basis, sources, reviews: professional };
  if (name) return { id, version, use, name, text, notes, authored_by, contributors, approved_by, approved_at, basis, reviews: [] };
  if (reviewed) return { id, version, use, text, notes, authored_by, contributors, approved_by, approved_at, basis, sources, reviews: professional };
  return { id, version, use, text, notes, authored_by, contributors, approved_by, approved_at, basis, reviews: [] };
}
/** @param {{reviewed?: boolean, name?: string | null}} [opts] @returns {ProfileReader} */
export function profiles({ reviewed = true, name = RECORDS_REQUEST_NAME } = {}) {
  const template = recordsTemplate(name, reviewed);
  /** @type {Profile} */
  const profile = { id: TEST, name: "A test place", covers: ["A test place"], test: true,
                    action_kinds: [{ kind: "records_request", label: "request under the records act", tier: 2, laws: ["Test Records Act"],
                                     venue: { name: "the test clerk", how: "email", basis: "TEST" }, template, basis: "TEST" }] };
  return { get: (id) => (id === TEST ? structuredClone(profile) : null) };
}

const EMPTY = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";
/** The SHA-256 of `s`'s UTF-8 bytes, as lowercase hex. @param {string} s @returns {string} */
export const sha = (s) => createHash("sha256").update(s, "utf8").digest("hex");

/** A test screen registry: three screens and their acts. */
export const SCREENS = Object.freeze([
  { id: "case-home", acts: ["casenote", "casejoin"] },
  { id: "filing-draft", acts: ["filingsave", "filingapprove"] },
  { id: "publish", acts: ["publish", "whatchangedpropose"] },
]);
export const OPS = Object.freeze(["casenote", "casejoin", "filingsave", "filingapprove", "publish", "whatchangedpropose", "escalationreasondraft",
                                   "writinghelp", "groupdescriptiondraft"]);
/** The acts a machine is refused (op-grades' MACHINE_REFUSALS keys, its R5, here a test's; K1974). */
export const MACHINE_REFUSED = Object.freeze(["filingapprove", "publish"]);
/** The labelled machine drafts (case-authoring R39's ops). */
export const MACHINE_DRAFTS = Object.freeze(["whatchangedpropose", "escalationreasondraft"]);
/** A step's draft as a test writes it: one of R2's three sources. @typedef {{text: string} | {template: string} | {machine: string}} TestDraft */
/** What a test adds to a step: its draft and its side trip. @typedef {{draft?: TestDraft, via?: string}} StepExtra */
/** A step as a test writes it: R2's keys, `draft` and `via` where given.
 *  @typedef {{screen: string, act: string | null, what: string, why: string} & StepExtra} TestStep */
/** A step, whole. @param {string} screen @param {string | null} act @param {StepExtra} [extra] @returns {TestStep} */
export const step = (screen, act, extra = {}) => ({ screen, act, what: `Do ${act ?? "nothing"} on ${screen}`, why: "Because it moves the case", ...extra });
export const STEPS = Object.freeze([step("case-home", "casenote"), step("filing-draft", "filingsave")]);
/** A test Civicsmith library: one required script and one optional. */
export const LIBRARY = Object.freeze([
  { id: "WIZ-2026-9001", name: "Start a case", required: true, version: 2, steps: [step("case-home", "casejoin"), step("case-home", "casenote")],
    approved: { by: "Bob", at: "2026-10-01T00:00:00Z" } },
  { id: "WIZ-2026-9002", name: "Publish", required: false, version: 1,
    steps: [step("publish", "publish", { draft: { machine: "whatchangedpropose" } })], approved: { by: "Bob", at: "2026-10-02T00:00:00Z" } },
]);
/** The test registration, `x`'s parts over it. @param {RegistrationParts & {door?: unknown}} [x] @returns {RegistrationParts & {door?: unknown}} */
export const registration = (x = {}) => ({ screens: SCREENS, ops: OPS, machineRefused: MACHINE_REFUSED, machineDrafts: MACHINE_DRAFTS,
                                           library: LIBRARY, ...x });

/** `templates`: `"reviewed"` (the default: the test profile's template attributed, so filing-templates offers it as
 *  "Records request", or with `recordsRequest: null` under its kind's label) or `"unreviewed"` (not offered, R15);
 *  `jurisdictions`, a profile reader (`get`) in place of either. */
/**
 * What a test hands `world`: whether to register (and the registration's changes), whether the test profile's template
 * is attributed, the name it is given, a profile reader in place of the test one, and the Worker environment.
 * @typedef {{register?: boolean, reg?: RegistrationParts & {door?: unknown}, templates?: "reviewed" | "unreviewed",
 *   recordsRequest?: string | null, jurisdictions?: ProfileReader | null, env?: WizardEnv}} WorldOptions
 */
/**
 * The world with this module over it: the storage and host, the real modules over it, the clock, and helpers that
 * write membership's rows and record-core's bundles and read the storage back.
 * @typedef {Object} World
 * @property {TestStorage} st
 * @property {{storage: TestStorage, env?: WizardEnv}} host
 * @property {RecordCore} record
 * @property {Membership} membership
 * @property {{now: string}} clock
 * @property {FilingTemplates} filingTemplates
 * @property {AiAccounts} accounts
 * @property {(q: string, ...a: unknown[]) => StoredRow[]} rows
 * @property {(t: string) => number} count the rows of table `t`
 * @property {() => {[table: string]: string}} snapshot every `wiz_` table's rows, as JSON, by table
 * @property {(id: string, opts?: {role?: string, status?: string}) => void} member
 * @property {(slug: string, owner: string) => string} project a project bundle, `owner` its owner (joined); answers its id
 * @property {(projectId: string, memberId: string, state?: string, owner?: boolean) => void} join
 * @property {WizardScripts} wz
 * @property {string} [P] `seeded`'s first project
 * @property {string} [Q] `seeded`'s second project
 */
/** The common world `seeded` makes: `P` and `Q` its two projects. @typedef {World & {P: string, Q: string}} Seeded */

/** @param {WorldOptions} [options] @returns {World} */
export function world({ register = true, reg = {}, templates = "reviewed", recordsRequest = RECORDS_REQUEST_NAME, jurisdictions = null, env = undefined } = {}) {
  const st = storage();
  /* `env`, the Worker environment, when a test gives one: `ai-runs` reads whether this is a test instance from it (R34) */
  /** @type {{storage: TestStorage, env?: WizardEnv}} */
  let host;
  if (env === undefined) host = { storage: st };
  else host = { storage: st, env };
  const bare = RECORD_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  for (const t of bare.split(";")) if (t.trim()) st.db.exec(t);
  const clock = { now: NOW };
  const record = recordOf(host, { evidence: null, evidencePrefix: "bio/captures/" });
  record.migrate();
  const membership = membershipOf(host, { record });
  membership.migrate();
  /* project-roster's tables, as the host's boot creates them after membership's (K4065): queue-producers reads its projects through this store */
  projectRosterOf(host, { record, membership }).migrate();
  record.setSetting("jurisdiction_profiles", [TEST], "test");
  const now = () => Date.parse(clock.now);
  const filingTemplates = filingTemplatesOf(host, { record, membership, now,
    jurisdictions: jurisdictions ?? profiles({ reviewed: templates === "reviewed", name: recordsRequest }) });
  /* ai-accounts, real: its keep-away (R7's `aiKeptAway`) is what R24 reads; off until an administrator sets it */
  const accounts = aiAccountsOf(host, { record, membership });
  accounts.migrate();
  let n = 0;
  const w = {
    st, host, record, membership, clock, filingTemplates, accounts,
    /** @param {string} q @param {...unknown} a @returns {StoredRow[]} */
    rows: (q, ...a) => [...st.sql.exec(q, ...a)],
    /** @param {string} t @returns {number} */
    count: (t) => Number(st.sql.exec(`SELECT COUNT(*) AS n FROM ${t}`).one().n),
    /** @returns {{[table: string]: string}} */
    snapshot() {
      /** @type {{[table: string]: string}} */
      const out = {};
      for (const { name } of st.sql.exec(`SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'wiz_%' ORDER BY name`))
        out[String(name)] = JSON.stringify([...st.sql.exec(`SELECT * FROM ${name}`)]);
      return out;
    },
    /** @param {string} id @param {{role?: string, status?: string}} [opts] @returns {void} */
    member(id, { role = "member", status = "active" } = {}) {
      st.sql.exec(`INSERT INTO members (member_id, cover, handle, role, status, capabilities, created, updated)
                   VALUES (?, ?, ?, ?, ?, '["contribute"]', 't', 't')`, id, `Cover ${id}`, `h_${id}`, role, status);
    },
    /** @param {string} slug @param {string} owner @returns {string} */
    project(slug, owner) {
      const id = `PROJ-2026-${String(++n).padStart(4, "0")}-${slug}`;
      const text = ["---", `id: ${id}`, "object_type: project", `title: "${slug}"`, "current_state: forming", "---", "", "P.", ""].join("\n");
      record.transact(() => record.commit({ bundleId: id, type: "project", title: slug, project: null, snapKey: `b${n}`, kind: "promotion",
        base: EMPTY, author: V(owner), writer: null, operation: null,
        files: [{ path: "bundle.md", text, sha256: sha(text), bytes: Buffer.byteLength(text) }], state: "forming", priorState: null,
        group: "test-group", created: clock.now, lastUpdated: clock.now, criticality: null, at: clock.now }));
      w.join(id, owner, "joined", true);
      return id;
    },
    /** @param {string} projectId @param {string} memberId @param {string} [state] @param {boolean} [owner] @returns {void} */
    join(projectId, memberId, state = "joined", owner = false) {
      st.sql.exec(`INSERT OR REPLACE INTO project_participants (project_id, member_id, state, owner, created, updated)
                   VALUES (?, ?, ?, ?, 't', 't')`, projectId, memberId, state, owner ? 1 : 0);
    },
  };
  /** @type {World} */
  const made = Object.assign(w, { wz: wizardScriptsOf(host, { record, membership, filingTemplates, accounts, now }) });
  if (register) { const r = made.wz.wizardRegister(registration(reg)); if (!r.ok) throw new Error(JSON.stringify(r)); }
  return made;
}

/** The common world: alice and bob joined owners of P; frank joined in P, not an owner; carol invited to P, not
 *  joined; dave outside P, owner of Q; erin an administrator outside P. */
/** @param {WorldOptions} [opts] @returns {Seeded} */
export function seeded(opts = {}) {
  const w = world(opts);
  for (const m of ["alice", "bob", "carol", "dave", "frank"]) w.member(m);
  w.member("erin", { role: "admin" });
  const P = w.project("budget", "alice");
  w.P = P;
  w.join(P, "bob", "joined", true);
  w.join(P, "frank");
  w.join(P, "carol", "invited");
  const Q = w.project("harbour", "dave");
  w.Q = Q;
  return Object.assign(w, { P, Q });
}

/** The object constructed again on the same storage (a Durable Object's next wake), registered with `reg`'s changes. */
/** @param {World} w @param {RegistrationParts & {door?: unknown}} [reg] @returns {WizardScripts & {registered: Registered}} */
export function restart(w, reg = {}) {
  const x = new WizardScripts({ storage: w.st, record: w.record, membership: w.membership, filingTemplates: w.filingTemplates,
                                accounts: w.accounts, now: () => Date.parse(w.clock.now) });
  x.migrate();
  const r = x.wizardRegister(registration(reg));
  if (!r.ok) throw new Error(JSON.stringify(r));
  return Object.assign(x, { registered: r });
}

/** The answer, which the fixture expects to be no refusal.
 *  @template {{ok: true}} T @param {T | WizardRefusal | MintExhausted} r @param {string} what @returns {T} */
const must = (r, what) => { if (!r || !r.ok) throw new Error(`fixture ${what} refused: ${JSON.stringify(r).slice(0, 400)}`); return r; };
/** A recorded draft in P by `who` (default frank), its steps revised to `steps`. */
/** What a test sets on `draft` (and `approved`): the author, the steps, the name and the project; `approved`'s approver.
 *  @typedef {{who?: string, steps?: readonly TestStep[], name?: string, project?: string | null, by?: string}} DraftFields */
/** @param {Seeded} w @param {DraftFields} [x] @returns {Drafted} */
export function draft(w, { who = "frank", steps = STEPS, name = "Note and save", project = null } = {}) {
  const d = must(w.wz.wizardDraft({ project: project ?? w.P, name, recorded: steps.map((s) => ({ screen: s.screen, act: s.act ?? null })),
                                    author: V(who), viewer: V(who) }), "draft");
  must(w.wz.wizardRevise({ version: d.version, steps, author: V(who), viewer: V(who) }), "revise");
  return d;
}
/** A draft submitted by its author and approved by alice (an owner who is not its author). */
/** @param {Seeded} w @param {DraftFields} [x] @returns {Drafted} */
export function approved(w, x = {}) {
  const d = draft(w, x);
  const who = x.who ?? "frank";
  must(w.wz.wizardSubmit({ version: d.version, author: V(who), viewer: V(who) }), "submit");
  const by = x.by ?? "alice";
  must(w.wz.wizardApprove({ version: d.version, by: V(by), viewer: V(by) }), "approve");
  return d;
}

/** D54 (membership R43, R44; K2408): a project's owner sets it discoverable, so an administrator neither invited nor
 *  joined sees it at FULL again (a hidden project, the default, it sees only at EXISTENCE: none of its scripts). */
/** @param {Seeded} w @param {string} [project] @param {string} [owner] */
export function discoverable(w, project = w.P, owner = "alice") {
  const r = w.membership.projectVisibilitySet({ projectId: project, setting: "discoverable", reason: "open to the group", by: owner, viewer: V(owner) });
  if (!r.ok) throw new Error(`fixture discoverable refused: ${JSON.stringify(r).slice(0, 400)}`);
  return r;
}

/** Any answer of this module's acts and reads: an answer (`ok: true`), or one of the refusals they answer.
 *  @typedef {{ok: true} | WizardRefusal | PassedRefusal | MintExhausted | NotAnAdmin} Answer */
/** The answer, which the test expects to be no refusal: a refusal fails here, as reading through it would.
 *  @template {{ok: true}} T @param {T | WizardRefusal | PassedRefusal | MintExhausted | NotAnAdmin} r @returns {T} */
export const okOf = (r) => { if (!r.ok) assert.fail(`refused: ${JSON.stringify(r).slice(0, 300)}`); return r; };
/** Whether an answer is a refusal this module answers (or passes through, R27): not an answer, not record-core's mint
 *  running out, not membership's `NOT_AN_ADMIN`. @param {Answer} r @returns {r is WizardRefusal} */
const isOwnRefusal = (r) => r.ok === false && !("prefix" in r) && r.reason !== "NOT_AN_ADMIN";
/** One of this module's refusals, which the test expects: an answer fails here, as reading a refusal's fields through
 *  it would, and so do the mint running out, which no test expects, and membership's `NOT_AN_ADMIN`.
 *  @param {Answer} r @returns {WizardRefusal} */
export const refusalOf = (r) => {
  if (!isOwnRefusal(r)) return assert.fail(`not a refusal of wizard-scripts': ${JSON.stringify(r).slice(0, 300)}`);
  return r;
};
/** The value, which the test expects present: a missing one fails here, as reading through it would.
 *  @template T @param {T | null | undefined} v @param {string} [what] @returns {T} */
export const present = (v, what) => { if (v === null || v === undefined) assert.fail(what ?? "a value expected present is missing"); return v; };
