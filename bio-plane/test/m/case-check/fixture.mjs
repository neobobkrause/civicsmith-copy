/* case-check over record-core and membership (the real ones) on a real SQLite database (node:sqlite) standing in for a
   Durable Object's storage, at the plane's shape (`sql.exec` answers a one-pass cursor, K316). What it uses of
   `case-authoring` (`publishPreflight`, `publishCase`, `calculationsAtPublication`: its R34, R14, R56), `publication`
   (`hasCaseStanding`, its R1, and its `cases`, `published_cases` and `case_documents` read contract, R40) and
   `case-carriage` (`sourcesLapsedSince`, `acceptedWorkLapsedSince`, `marksLapsedSince`: its R21, R19, R20) are
   providers the test controls, in the shapes of those modules' Provides. Every test drives the module at its interface. */
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { recordOf, RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
import { membershipOf, viewerPredicate } from "../../../src/membership/index.mjs";
import { parseFrontmatter } from "../../../src/record-grammar/index.mjs";
import { caseCheckOf } from "../../../src/case-check/index.mjs";
/** @import { CheckArgs, CheckAuthoring, CheckPublication, CheckCarriage, StandingSubject, CaseCheck, CheckStorage, CheckAndHoldAnswer, CaseCheckAnswer, CheckMade, CheckStateAnswer, CaseCheckRefusal, HeldAnswer, HeldItem, VoidAnswer } from "../../../src/case-check/index.mjs" */
/** @import { RecordCore, Row, SqlValue } from "../../../src/record-core/index.mjs" */
/** @import { Membership } from "../../../src/membership/index.mjs" */
/** @import { FrontMap } from "../../../src/record-grammar/frontmatter.mjs" */
/** @import { PublishArgs } from "../../../src/case-authoring/index.mjs" */
/**
 * A statement's rows, as workerd's cursor hands them: read by iterating it, by `toArray()` (the rows not yet read) or by
 * `one()` (the one row left, else it throws).
 * @typedef {{next: () => IteratorResult<Row, undefined>, [Symbol.iterator]: () => Cursor, toArray: () => Row[], one: () => Row}} Cursor
 */
/** The stand-in storage: its SQL, the node:sqlite database under it, and savepoint transactions.
 *  @typedef {{db: DatabaseSync, sql: {exec: (q: string, ...args: unknown[]) => Cursor}, transactionSync: <T>(fn: () => T) => T}} TestStorage */

/** A value a stand-in answers as it is: anything but a function. @typedef {{readonly [k: string]: unknown} | readonly unknown[] | string | number | boolean | null | undefined} Fixed */
/** What R34's stand-in answers: a value, or a function of the act's arguments. @typedef {Fixed | ((args: CheckArgs) => unknown)} PreStandIn */
/** What R14's stand-in names: the case and edition a run prepares, or a refusal.
 *  @typedef {{readonly ok?: unknown, readonly caseId?: unknown, readonly edition?: unknown, readonly reason?: unknown}} Gate */
/** case-authoring's side, as a test sets it. @typedef {{pre: PreStandIn, gate: (a: CheckArgs) => Gate, throws: unknown}} AuthoringState */
/** One lapse in case-carriage's histories, `to` null while it stands. @typedef {{row: unknown, from: string, to: string | null}} Lapse */
/** A kind of lapse. @typedef {"sources" | "accepted" | "marks"} LapseKind */
/**
 * case-carriage's side, as a test sets it: what lapsed AT the read (a value, or a function of the read's arguments),
 * and the histories.
 * @typedef {{sources: Fixed | ((text: unknown, since: string) => unknown), accepted: Fixed | ((fm: FrontMap, signer: string, since: string) => unknown),
 *   marks: Fixed | ((fm: FrontMap, since: string) => unknown), lapses: {sources: Lapse[], accepted: Lapse[], marks: Lapse[]}}} CarriageState
 */
/**
 * What each stand-in was asked, in order.
 * @typedef {{preflight: {args: CheckArgs, facts: unknown}[], publish: {args: CheckArgs, facts: unknown}[], gathered: CheckArgs[],
 *   standing: {doc: StandingSubject, viewer: unknown}[], sources: {text: unknown, since: string}[],
 *   accepted: {fm: FrontMap, signer: string, since: string}[], marks: {fm: FrontMap, since: string}[]}} Calls
 */
/**
 * One world: the store, the controlled providers, and helpers that write what they read.
 * @typedef {Object} World
 * @property {TestStorage} st
 * @property {{readonly storage: CheckStorage}} host
 * @property {RecordCore} record
 * @property {Membership} membership
 * @property {CaseCheck} c
 * @property {{now: string}} clock
 * @property {Calls} calls
 * @property {AuthoringState} ca
 * @property {CarriageState} cc
 * @property {CheckAuthoring} caseAuthoring
 * @property {CheckPublication} publication
 * @property {CheckCarriage} caseCarriage
 * @property {(q: string, ...a: unknown[]) => Row[]} rows
 * @property {(q: string, ...a: unknown[]) => Row | null} row
 * @property {(t: string) => SqlValue | undefined} count
 * @property {() => {[table: string]: string}} snapshot
 * @property {(caseId: unknown, edition: unknown, project: unknown, n: number) => string} docText
 * @property {(id: string, type?: string) => void} bundle
 * @property {(id: unknown) => SqlValue} head
 * @property {(id: string, to?: string | null) => void} move
 * @property {(id: string, role?: string) => void} member
 * @property {(id: string, owners?: string[], joined?: string[]) => void} project
 * @property {(caseId: string, edition: number) => void} reauthor
 * @property {(k: LapseKind, row: unknown) => void} lapse
 * @property {(k: LapseKind) => void} undo
 * @property {(caseId: string, edition: number, project?: string) => void} ratify
 */

/** @param {string} ddl @returns {string[]} */
const statements = (ddl) => ddl.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n")
  .split(";").map((t) => t.trim()).filter(Boolean);
/** A list read item by item, each unknown until checked: the test's own kind. @typedef {unknown[]} Items */
/** @param {unknown} v @returns {v is Items} */
const isList = (v) => Array.isArray(v);

/** @param {unknown} s @returns {string} */
export const sha = (s) => createHash("sha256").update(String(s)).digest("hex");
/** @param {string} id @returns {string} */
export const V = (id) => `member:${id}`;
export const NOW = "2026-10-11T12:00:00Z";
export const P = "PROJ-2026-0001-p", P2 = "PROJ-2026-0002-q";
export const F1 = "INQ-2026-0001-a", F2 = "INQ-2026-0002-b", F3 = "INQ-2026-0003-c";

/** What node:sqlite binds for a test's value: undefined as null, a boolean as 1 or 0.
 *  @param {unknown} v @returns {null | number | bigint | string | Uint8Array} */
const bind = (v) => {
  if (v === undefined || v === null) return null;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (typeof v === "string" || typeof v === "number" || typeof v === "bigint" || v instanceof Uint8Array) return v;
  throw new TypeError("Provided value cannot be bound to SQLite parameter.");
};

/** @param {Row[]} rows @returns {Cursor} */
function cursor(rows) {
  const it = rows[Symbol.iterator]();
  /** @type {Cursor} */
  const c = { [Symbol.iterator]() { return c; }, next: () => it.next(), toArray: () => [...it],
              one() { const all = [...it], only = all[0]; if (all.length !== 1 || only === undefined) throw new Error(`Expected exactly one result, got ${all.length}.`); return only; } };
  return c;
}

/** @returns {TestStorage} */
export function storage() {
  const db = new DatabaseSync(":memory:");
  let n = 0;
  const sql = {
    /** @param {string} q @param {...unknown} args @returns {Cursor} */
    exec(q, ...args) {
      const st = db.prepare(q);
      return cursor(st.columns().length ? st.all(...args.map(bind)).map((r) => ({ ...r }))
                                        : (st.run(...args.map(bind)), []));
    },
  };
  return {
    db, sql,
    transactionSync(fn) {
      const sp = `sp${n++}`;
      db.exec(`SAVEPOINT ${sp}`);
      try { const r = fn(); db.exec(`RELEASE ${sp}`); return r; }
      catch (e) { db.exec(`ROLLBACK TO ${sp}`); db.exec(`RELEASE ${sp}`); throw e; }
    },
  };
}

/* publication's read contract (its R40): only the columns this module reads. */
const PUBLICATION_DDL = `
CREATE TABLE cases (case_id TEXT PRIMARY KEY, project_id TEXT);
CREATE TABLE published_cases (case_id TEXT NOT NULL, edition INTEGER NOT NULL, PRIMARY KEY (case_id, edition));
CREATE TABLE case_documents (case_id TEXT NOT NULL, edition INTEGER NOT NULL, text TEXT, doc_sha TEXT, sig_armored TEXT,
                             ratified_at TEXT, PRIMARY KEY (case_id, edition));
`;

/** A stand-in host handed where case-check states the whole host its providers take, left unstated (ARCH: a user
 *  states the host its providers accept): only its storage is real, and every provider it would make is handed in.
 *  @param v */
const unstated = (v) => v;

/** One world: the store, the controlled providers, and helpers that write what they read. @returns {World} */
export function world() {
  const st = storage();
  /** @type {{readonly storage: CheckStorage}} the stand-in host: its storage alone */
  const host = { storage: st };
  for (const t of statements(RECORD_SCHEMA)) st.db.exec(t);
  for (const t of statements(PUBLICATION_DDL)) st.db.exec(t);
  const record = recordOf(host, { evidence: null, evidencePrefix: "bio/captures/" });
  record.migrate();
  const membership = membershipOf(host, { record });
  membership.migrate();
  const clock = { now: NOW };
  /** @type {Calls} */
  const calls = { preflight: [], publish: [], gathered: [], standing: [], sources: [], accepted: [], marks: [] };
  let prepared = 0;
  /** @param {string} q @param {...unknown} a @returns {Row[]} */
  const rows = (q, ...a) => st.sql.exec(q, ...a).toArray();
  /** @param {string} q @param {...unknown} a @returns {Row | null} */
  const row = (q, ...a) => st.sql.exec(q, ...a).toArray()[0] ?? null;
  /** @param {unknown} id @returns {SqlValue} */
  const head = (id) => row(`SELECT bundle_sha FROM bundles WHERE bundle_id=?`, id)?.bundle_sha ?? null;
  /** @param {unknown} caseId @param {unknown} edition @param {unknown} project @param {number} n @returns {string} */
  const docText = (caseId, edition, project, n) => ["---", "format: bio-case-document/7", `case_id: ${caseId}`,
    `case_edition: ${edition}`, `case_project: ${project}`, `prepared: ${n}`, "---", "", "The case.", ""].join("\n");

  /* case-authoring's side. `pre` is the pre-flight's answer (R34's shape); `gate(args)` answers publishCase's identity
     or a refusal; every run that is not refused stores a preparation (a new text, so a new doc_sha), as R14 does
     through publication's store, and `throws` makes the act throw after storing. */
  /** @type {AuthoringState} */
  const ca = {
    pre: { ok: true, wrote: false, ready: true, first: null, blockers: [], steps: [] },
    gate: (a) => ({ caseId: a["caseId"] || "CASE-2026-0001", edition: 1 }),
    throws: null,
  };
  /** @type {CheckAuthoring} */
  const caseAuthoring = {
    publishPreflight(args, facts) {
      calls.preflight.push({ args, facts });
      const pre = ca.pre;
      return typeof pre === "function" ? pre(args) : pre;
    },
    publishCase(args, facts) {
      calls.publish.push({ args, facts });
      return record.transact(() => {
        const g = ca.gate(args);
        if (g.ok === false) return g;
        const given = args["targets"];
        const targets = isList(given) ? given : [args["target"]].filter(Boolean);
        const text = docText(g.caseId, g.edition, args["project"], ++prepared);
        st.sql.exec(`INSERT OR REPLACE INTO case_documents (case_id, edition, text, doc_sha) VALUES (?,?,?,?)`,
                    g.caseId, g.edition, text, sha(text));
        if (ca.throws) throw ca.throws;
        const roles = /** @type {{readonly [target: string]: unknown}} the test's own roles */ (args["roles"] || {});
        return { ok: true, caseId: g.caseId, minted: false, edition: g.edition, project: args["project"],
                 caseDocument: { case_id: g.caseId, edition: g.edition, doc_sha: sha(text), bytes: text.length,
                                 read: `op=casedocument&case=${g.caseId}&edition=${g.edition}` },
                 findings: targets.map((t) => ({ target: t, bundleSha: head(t), promoted: false, role: roles[String(t)] })),
                 roles };
      });
    },
    async calculationsAtPublication(args) { calls.gathered.push(args); return { calculations: [], workbooks: [], marker: "facts" }; },
  };

  /* publication's side: `hasCaseStanding` (its R1) as publication states it: a member-scope stamp stands; else
     standing in every project the document's `case_project` and the case's `cases` row name. */
  /** @type {CheckPublication} */
  const publication = {
    hasCaseStanding(doc, viewer) {
      calls.standing.push({ doc, viewer });
      const gate = viewerPredicate(viewer);
      if (gate.scope === "DENY") return false;
      if (gate.scope === "member") return true;
      const named = String((parseFrontmatter(String(doc.text ?? "")).data || {})["case_project"] ?? "").trim();
      const r = row(`SELECT project_id FROM cases WHERE case_id=?`, doc.case_id);
      const projects = [...new Set([named, String(r?.project_id ?? "")].filter(Boolean))];
      if (!projects.length) return false;
      return projects.every((p) => !!row(
        `SELECT 1 AS seen FROM bundles b WHERE b.bundle_id=? AND b.object_type='project' AND ${gate.sql}`, p, ...gate.args));
    },
  };

  /* case-carriage's side (its R19–R21), each read over the interval from `since` to the read. What lapsed AT the read
     is what the test sets (a function of the read's arguments, or a value; `null` settings answer "nothing lapsed");
     beside it, `cc.lapses` holds case-carriage's histories as the test writes them through `w.lapse` and `w.undo`:
     one `{row, from, to}` per lapse, `to` null while it stands, so a lapse that stood at any instant of the interval
     is answered, undone or not. An answer outside the read's shape is passed through unchanged. */
  /** @type {CarriageState} */
  const cc = { sources: [], accepted: null, marks: [], lapses: { sources: [], accepted: [], marks: [] } };
  /** @param {LapseKind} k @param {string} since @returns {unknown[]} */
  const during = (k, since) => cc.lapses[k].filter((l) => l.from <= clock.now && (l.to === null || l.to >= since))
    .map((l) => l.row);
  /** @type {CheckCarriage} */
  const caseCarriage = {
    sourcesLapsedSince(text, since) {
      calls.sources.push({ text, since });
      const v = cc.sources, now = typeof v === "function" ? v(text, since) : v;
      return isList(now) ? [...now, ...during("sources", since)] : now;
    },
    acceptedWorkLapsedSince(fm, signer, since) {
      calls.accepted.push({ fm, signer, since });
      const v = cc.accepted, now = typeof v === "function" ? v(fm, signer, since) : v, then = during("accepted", since);
      if (now !== null && now !== undefined) return now;
      return then.length ? { withdrawn: then, undisclosed: [] } : null;
    },
    marksLapsedSince(fm, since) {
      calls.marks.push({ fm, since });
      const v = cc.marks, now = typeof v === "function" ? v(fm, since) : v;
      return isList(now) ? [...now, ...during("marks", since)] : now;
    },
  };

  const c = caseCheckOf(unstated(host), { record, caseAuthoring, publication, caseCarriage, now: () => clock.now });
  let bundles = 0;
  /** @type {World} */
  const w = {
    st, host, record, membership, c, clock, calls, ca, cc, caseAuthoring, publication, caseCarriage,
    rows, row, head, docText,
    count: (t) => st.sql.exec(`SELECT COUNT(*) AS n FROM ${t}`).one()["n"],
    snapshot() {
      /** @type {{[table: string]: string}} */
      const out = {};
      for (const { name } of st.sql.exec(`SELECT name FROM sqlite_master WHERE type='table' ORDER BY name`))
        out[String(name)] = JSON.stringify(st.sql.exec(`SELECT * FROM "${name}"`).toArray());
      return out;
    },
    /** A bundle row (record-core's `bundles`, its R37) at a fresh sha. */
    bundle(id, type = "inquiry") {
      bundles++;
      st.sql.exec(`INSERT INTO bundles (bundle_id,object_type,group_id,title,current_state,created,last_updated,bundle_sha)
                   VALUES (?,?,?,?,?,?,?,?)`, id, type, "g", id, type === "project" ? "forming" : "concluded",
                  NOW, NOW, `sha-${id}-${bundles}`);
    },
    /** A new version of a finding: its current sha moves (record-core's commit, as far as `bundles` shows it). */
    move(id, to = null) {
      bundles++;
      st.sql.exec(`UPDATE bundles SET bundle_sha=?, row_version=row_version+1 WHERE bundle_id=?`, to ?? `sha-${id}-${bundles}`, id);
    },
    member(id, role = "member") {
      st.sql.exec(`INSERT INTO members (member_id, cover, handle, role, status, capabilities, created, updated)
                   VALUES (?,?,?,?,?,?,?,?)`, id, `Cover ${id}`, `h_${id}`, role, "active", '["contribute","publish"]', NOW, NOW);
    },
    project(id, owners = [], joined = []) {
      w.bundle(id, "project");
      owners.forEach((m, i) => st.sql.exec(`INSERT INTO project_participants (project_id, member_id, state, owner,
        owner_order, created, updated) VALUES (?,?,?,?,?,?,?)`, id, m, "joined", 1, i + 1, NOW, NOW));
      for (const m of joined)
        st.sql.exec(`INSERT INTO project_participants (project_id, member_id, state, owner, created, updated)
                     VALUES (?,?,?,?,?,?)`, id, m, "joined", 0, NOW, NOW);
    },
    /** The stored preparation re-authored in place (publication R21's `reauthorSection`: an acknowledgement list), so
     *  its doc_sha moves. */
    reauthor(caseId, edition) {
      const d = row(`SELECT text FROM case_documents WHERE case_id=? AND edition=?`, caseId, edition);
      if (!d) throw new TypeError(`Cannot read properties of null (reading 'text')`);
      const text = `${d["text"]}acknowledged: 1\n`;
      st.sql.exec(`UPDATE case_documents SET text=?, doc_sha=? WHERE case_id=? AND edition=?`, text, sha(text), caseId, edition);
    },
    /** A lapse recorded in case-carriage's history now (`k` one of `sources`, `accepted`, `marks`): a source's
     *  consent withdrawn, an acceptance withdrawn, a photo's copy changed. */
    lapse(k, r) { cc.lapses[k].push({ row: r, from: clock.now, to: null }); },
    /** Every standing lapse of `k` undone now: the consent given again, the acceptance restored, the copy derived again. */
    undo(k) { for (const l of cc.lapses[k]) if (l.to === null) l.to = clock.now; },
    /** A case edition ratified (publication's commit: its `cases` and `published_cases` rows; the document signed). */
    ratify(caseId, edition, project = P) {
      st.sql.exec(`INSERT OR IGNORE INTO cases (case_id, project_id) VALUES (?,?)`, caseId, project);
      st.sql.exec(`INSERT INTO published_cases (case_id, edition) VALUES (?,?)`, caseId, edition);
      st.sql.exec(`UPDATE case_documents SET sig_armored='sig', ratified_at=? WHERE case_id=? AND edition=?`, NOW, caseId, edition);
    },
  };
  return w;
}

/** The standard world: members ann (owner of P), ed (joined to P), quinn (owner of P2) and out (in no project); the
 *  findings F1–F3 at their first versions. @returns {World} */
export function standard() {
  const w = world();
  for (const m of ["ann", "ed", "quinn", "out"]) w.member(m);
  w.project(P, ["ann"], ["ed"]);
  w.project(P2, ["quinn"]);
  for (const f of [F1, F2, F3]) w.bundle(f);
  return w;
}

/** op=publish's arguments for `targets` in `project`, by `author`, with the case named and the statement where given.
 *  @param {string[]} targets @param {{project?: string, author?: string, caseId?: string, statement?: string}} [over]
 *  @returns {PublishArgs} */
export const args = (targets, { project = P, author = "ann", caseId, statement = "It does not cover the amendments." } = {}) => ({
  project, targets, roles: Object.fromEntries(targets.map((t, i) => [t, i ? "supporting" : "load_bearing"])),
  scope: "s", statement, subjectPosition: "not_sought",
  subjectJustification: "A public record.", biasAcknowledgement: "Ours.", excluded: [], viewer: V(author), author,
  caseId });

/** R1's answer where a test expects a check made or answered again; any other answer throws, naming it.
 *  @param {CheckAndHoldAnswer} r @returns {CheckMade} */
export function made(r) {
  if (r.ok !== true) throw new Error(`no check was made: ${JSON.stringify(r)}`);
  return r;
}

/** R3's items, where a test expects them; the refusal throws, naming it. @param {HeldAnswer} r @returns {HeldItem[]} */
export function listed(r) {
  if (r.ok !== true) throw new Error(`no items were answered: ${JSON.stringify(r)}`);
  return r.items;
}

/** R1's answer where a test expects a refusal (the pre-flight not ready, case-authoring's own, or this module's),
 *  read field by field; a check made throws, naming it.
 *  @param {CheckAndHoldAnswer} r @returns {{readonly [field: string]: unknown}} */
export function refusedAct(r) {
  if (r.ok !== false) throw new Error(`a check was made: ${JSON.stringify(r)}`);
  if (r.reason === "PREPARATION_UNDETERMINED" || r.reason === "MINT_EXHAUSTED") return { ...r };
  return r;
}

/** R2's void state, where a test expects one; any other answer throws, naming it.
 *  @param {CaseCheckAnswer} r @returns {VoidAnswer} */
export function voided(r) {
  if (r.ok !== true || r.state !== "void") throw new Error(`no void state was answered: ${JSON.stringify(r)}`);
  return r;
}

/** R2's answer where a test expects the fence's refusal; a state throws, naming it.
 *  @param {CaseCheckAnswer} r @returns {CaseCheckRefusal} */
export function refused(r) {
  if (r.ok !== false) throw new Error(`no refusal was answered: ${JSON.stringify(r)}`);
  return r;
}

/** R2's answer where a test expects a state; the fence's refusal throws, naming it.
 *  @param {CaseCheckAnswer} r @returns {CheckStateAnswer} */
export function seen(r) {
  if (r.ok !== true) throw new Error(`no state was answered: ${JSON.stringify(r)}`);
  return r;
}
