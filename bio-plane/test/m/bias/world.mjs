/* The bias module over the real modules it uses: record-core (its schema and `recordOf`), membership and credentials
   (each migrated, membership first, as the composition root boots them; K789: the founder's claim and a member's
   password are credentials') and promotion, over node:sqlite (SQLite, the engine a Durable Object runs), with this module's tables.
   Each world is its own storage, so `biasOf` answers a fresh instance. Every test drives the module at its interface:
   the promotion it joins, its services and its ops. Also: documents in the catalogue's grammar. */
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { recordOf, RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
import { membershipOf } from "../../../src/membership/index.mjs";
import { credentialsOf } from "../../../src/credentials/index.mjs";
import { promotionOf } from "../../../src/promotion/index.mjs";
import { biasOf, biasOps, BIAS_SCHEMA } from "../../../src/bias/index.mjs";
/** @import { PromoteAnswer } from "../../../src/promotion/index.mjs" */
/** @import { SqlRow, BiasEnv, BiasOps, BiasService, WorkProduct, WorkProductSource } from "../../../src/bias/index.mjs" */

/**
 * A value the test's database binds: text, a number, bytes or null.
 * @typedef {string | number | bigint | Uint8Array | null} TestSqlValue
 */
/**
 * The test's SQL handle over its own database: `exec` answers the rows read, as an array (none for a write).
 * @typedef {{exec(q: string, ...args: unknown[]): SqlRow[]}} TestSql
 */
/**
 * The test's storage: its SQL handle and a transaction as a savepoint. It is no Durable Object's state, so it holds no
 * `storage`.
 * @typedef {{sql: TestSql, transactionSync: <T>(fn: () => T) => T, storage?: undefined}} TestStorage
 */
/**
 * A statement as the test writes it (bias R2–R7): its members as a bias set's front matter carries them.
 * @typedef {{readonly [member: string]: unknown}} TestStatement
 */
/**
 * A bias set's front matter as the test writes it.
 * @typedef {{readonly [member: string]: unknown}} TestFrontMatter
 */
/**
 * `world`'s options: `entities` absent is no registry (null), present (even `undefined`) is handed to `biasOf` as
 * given; `env` the instance bindings; `biasSchema` this module's schema text as it stands (absent or true), as a store
 * before `settled_kind` and `reason` ("legacy"), or none of this module's tables ("none").
 * @typedef {{entities?: unknown, env?: BiasEnv, biasSchema?: boolean | "legacy" | "none"}} WorldOptions
 */
/**
 * A work product as the test's source holds it (bias R33): the work product, and the viewers that may read it
 * (absent: every viewer).
 * @typedef {WorkProduct & {readers?: string[]}} TestWorkProduct
 */

/** @param {unknown} s @returns {string} */
export const sha = (s) => createHash("sha256").update(Buffer.from(String(s), "utf8")).digest("hex");
/* A value bound as the store binds it: a boolean as 1 or 0, none as null; anything else as given. */
/** @param {unknown} v @returns {TestSqlValue} */
const bind = (v) => {
  if (v === undefined || v === null) return null;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (typeof v === "string" || typeof v === "number" || typeof v === "bigint" || v instanceof Uint8Array) return v;
  throw new TypeError("Provided value cannot be bound to SQLite parameter");
};
/** @param {TestSql | DatabaseSync} sql @param {string} text */
const run = (sql, text) => {
  const bare = text.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  for (const st of bare.split(";")) if (st.trim()) sql.exec(st);
};

export const T0 = "2026-07-01T00:00:00Z";
export const T1 = "2026-07-02T00:00:00Z";
export const RESIDUE = "BIO checks that each statement below names a registered subject and carries a justification. "
  + "It does NOT check whether a second source was independent of the first.";

/** An adopter's reason (bias R11, DEC-88), which every adoption that is not proving its refusal sends. */
export const WHY = "We adopt this lens because the office is a party to matters this group examines.";

/** A statement, well formed unless overridden.
 *  @param {string} id @param {TestStatement} [over] @returns {TestStatement} */
export const S = (id, over = {}) => {
  /** @type {TestStatement} */
  const made = { id, kind: "scrutiny", subject: "ENT-2026-0007",
    text: `Statement ${id}: claims from this office need a second, independent record before they bear load.`,
    justification: `Why ${id} is held: the office is a party to matters this group examines.`, citations: [],
    locked: false };
  return { ...made, ...over };
};

/** A bias set's front matter, well formed unless overridden.
 *  @param {string} id @param {TestFrontMatter} [over] @returns {TestFrontMatter} */
export const FM = (id, over = {}) => {
  /** @type {TestFrontMatter} */
  const made = { id, object_type: "bias", title: `Lens ${id}`, current_state: "draft", prior_state: null,
    created: T0, last_updated: T0, group: "test-group", statements: [S("s1")] };
  return { ...made, ...over };
};

/** @param {unknown} v @returns {string} */
const scalar = (v) => v === null ? "null" : typeof v === "string" ? JSON.stringify(v)
  : typeof v === "boolean" || typeof v === "number" ? String(v) : JSON.stringify(v);

/** A list the test reads item by item. @typedef {readonly unknown[]} TestList */
/** @param {unknown} v @returns {v is TestList} */
const isList = (v) => Array.isArray(v);

/** Front matter in the catalogue's grammar (arrays of maps in flow style inside an item, which it parses).
 *  @param {TestFrontMatter} fm @returns {string} */
export function yaml(fm) {
  const lines = ["---"];
  for (const [k, v] of Object.entries(fm)) {
    if (v === undefined) continue;
    if (isList(v) && v.length && v[0] && typeof v[0] === "object") {
      lines.push(`${k}:`);
      for (const row of v) {
        const keys = Object.entries(/** @type {TestStatement} each item a map, as the first is */ (row)).filter(([, x]) => x !== undefined);
        const first = keys[0];
        if (!first) throw new TypeError("Cannot read properties of undefined (reading '0')");
        lines.push(`  - ${first[0]}: ${scalar(first[1])}`);
        for (const [rk, rv] of keys.slice(1)) lines.push(`    ${rk}: ${isList(rv) ? JSON.stringify(rv) : scalar(rv)}`);
      }
    } else if (isList(v)) lines.push(`${k}: ${v.length ? JSON.stringify(v) : "[]"}`);
    else lines.push(`${k}: ${scalar(v)}`);
  }
  lines.push("---");
  return lines.join("\n");
}

/** A bias set's bundle.md: its front matter and its sections, the residue section as given (null leaves it out).
 *  @param {TestFrontMatter} fm @param {string | null} [residue] @returns {string} */
export const biasMd = (fm, residue = RESIDUE) => [yaml(fm), "", "## Statements", "", "The lens.", "",
  "## Adoption", "", "Adopted by the group.", "",
  ...(residue === null ? [] : ["## What This Does Not Enforce", "", residue, ""]),
  "## Session Log", "", "## Review Notes", ""].join("\n");

/** @param {WorldOptions} [opts] */
export function world(opts = {}) {
  /* `entities` absent is no registry (null); `entities: undefined` given reaches the real one (`entitiesOf`). */
  const entities = "entities" in opts ? opts.entities : null, env = opts.env || {};
  const db = new DatabaseSync(":memory:");
  /** @type {TestSql} */
  const sql = { exec(q, ...args) {
    const st = db.prepare(q);
    /* bias's tables hold text, numbers and nulls, never bytes: a row is read as bias's own row kind. */
    return st.columns().length ? st.all(...args.map(bind)).map((r) => /** @type {SqlRow} */ ({ ...r }))
      : (st.run(...args.map(bind)), []);
  } };
  let n = 0;
  /** @type {TestStorage} */
  const storage = { sql, transactionSync(fn) {
    const sp = `sp${n++}`;
    db.exec(`SAVEPOINT ${sp}`);
    try { const r = fn(); db.exec(`RELEASE ${sp}`); return r; }
    catch (e) { db.exec(`ROLLBACK TO ${sp}`); db.exec(`RELEASE ${sp}`); throw e; }
  } };
  run(sql, RECORD_SCHEMA);
  /* `biasSchema`: absent or true, this module's schema text as it stands; "legacy", as a store created before
     `bias_debts.settled_kind` and `bias_adoptions.reason` held them (R45); "none", none of this module's tables (a
     store `migrate()` finds bare). */
  if (opts.biasSchema === "legacy") {
    const noKind = BIAS_SCHEMA.replace(/,\n\s*settled_kind\s+TEXT[^\n]*\n/, "\n");
    const older = noKind.replace(/\n\s*reason\s+TEXT,[^\n]*/, "");
    if (noKind === BIAS_SCHEMA || older === noKind)
      throw new Error("world: the schema text no longer declares settled_kind and reason where expected");
    run(sql, older);
  } else if (opts.biasSchema !== "none") run(sql, BIAS_SCHEMA);
  db.exec(`CREATE TABLE ai_runs (run TEXT PRIMARY KEY)`);   // another module's table, for "nothing else was written"
  const ctx = { storage };
  const record = recordOf(ctx);
  record.migrate();
  const membership = membershipOf(ctx, { record });
  membership.migrate();
  const credentials = credentialsOf(ctx, { record, membership });
  credentials.migrate();
  let clock = Date.parse("2026-07-02T00:00:00Z");
  const promotion = promotionOf(ctx, { record, membership, now: () => new Date(clock).toISOString() });
  promotion.registerFact("producingGroup", "instance-setup", () => "test-group");
  promotion.registerFact("citedBy", "connections", () => []);
  promotion.registerFact("caseMember", "publication", () => false);
  const bias = biasOf(ctx, { record, membership, promotion, entities, env });
  const w = {
    db, sql, ctx, record, membership, credentials, promotion, bias,
    /** @param {string} q @param {...unknown} a @returns {SqlRow | null} */
    row: (q, ...a) => sql.exec(q, ...a)[0] ?? null,
    /** @param {string} q @param {...unknown} a @returns {SqlRow[]} */
    rows: (q, ...a) => sql.exec(q, ...a),
    /** @param {string} t @returns {unknown} */
    count: (t) => {
      const counted = sql.exec(`SELECT count(*) AS n FROM ${t}`)[0];
      if (!counted) throw new TypeError("Cannot read properties of undefined (reading 'n')");
      return counted.n;
    },
    dump: () => ["bundles", "files", "history", "manifest", "bias_statements", "bias_adoptions", "bias_debts",
                 "bias_debt_sweeps", "bias_debt_settlements"]
      .map((t) => JSON.stringify(sql.exec(`SELECT * FROM ${t} ORDER BY rowid`))).join("\n"),
    /** Promote a bias set: its creation, or a revision over its head.
     *  @param {string} id @param {TestFrontMatter} fm
     *  @param {{residue?: string | null, replay?: boolean, meta?: {readonly [member: string]: unknown}, key?: string | null}} [how] */
    promote(id, fm, { residue = RESIDUE, replay = false, meta = {}, key = null } = {}) {
      const head = record.head(id);
      /** @type {TestFrontMatter} */
      const named = { id };
      return promotion.promote({ bundleId: id, base: head ? head.bundleSha : null, snapKey: key || `k${n++}`,
        author: "member:ann", files: [{ path: "bundle.md", text: biasMd({ ...fm, ...named }, residue) }], meta,
        ...(replay ? { replay: true } : {}) });
    },
    /** Write a set and move it along the machine to `state` (draft → proposed → adopted), one promotion each.
     *  @param {string} id @param {TestStatement[]} statements @param {"draft" | "proposed" | "adopted"} [state]
     *  @param {TestFrontMatter} [over] */
    set(id, statements, state = "adopted", over = {}) {
      /** @type {{draft: string[], proposed: string[], adopted: string[]}} */
      const paths = { draft: ["draft"], proposed: ["draft", "proposed"], adopted: ["draft", "proposed", "adopted"] };
      const path = paths[state];
      /** @type {PromoteAnswer | undefined} */
      let r;
      /** @type {string | null} */
      let prior = null;
      for (const st of path) {
        /** @type {TestFrontMatter} */
        const step = { statements, current_state: st, prior_state: prior };
        r = w.promote(id, FM(id, { ...step, ...over }));
        if (!r.ok) throw new Error(`promote ${id} to ${st}: ${JSON.stringify(r)}`);
        prior = st;
      }
      return r;
    },
    /** A bundle of another type (a project, for a project scope), written straight into record-core.
     *  @param {string} id @param {string} [type] */
    bundle(id, type = "project") {
      record.transact(() => record.commit({ bundleId: id, type, title: id, project: null, snapKey: "p0", kind: "promotion",
        base: sha(""), author: "x", writer: null, operation: null,
        files: [{ path: "bundle.md", text: `---\nid: ${id}\n---\n`, sha256: sha(`---\nid: ${id}\n---\n`), bytes: 10 }],
        state: "forming", priorState: null, group: "test-group", created: T0, lastUpdated: T0, criticality: null, at: T0 }));
      if (type === "project") membership.reindexProjectSight(id);
      return id;
    },
    /** @param {number} [ms] */
    tick(ms = 60000) { clock += ms; return clock; },
    /** @param {string} [query] @param {unknown} [body] @returns {BiasOps} */
    ops(query = "", body = null) { return biasOps(bias, new URL(`http://x/?${query}`), body); },
    /* Members: the founder claims; an administrator; members enrolled all the way to active. */
    /** @param {...string} members */
    async group(...members) {
      await credentials.claim({ password: "founder-passphrase-1", tokenFp: "fp-1" });
      await w.enrol("second", "admin");
      for (const id of members) await w.enrol(id);
      return w;
    },
    /** @param {string} id @param {"member" | "admin"} [role] */
    async enrol(id, role = "member") {
      const a = await membership.memberAdd({ memberId: id, cover: `cover of ${id}`, role, capabilities: null, by: "admin" });
      if (!a.ok) throw new Error(`memberAdd ${id}: ${JSON.stringify(a)}`);
      return membership.enroll({ invite: a.invite, handle: id, password: `${id}-passphrase-x` });
    },
    /** A project owned by `owner` (a member id).
     *  @param {string} id @param {string} owner */
    project(id, owner) {
      w.bundle(id, "project");
      membership.projectClaimOwner({ projectId: id, memberId: owner });
      membership.reindexProjectSight(id);
      return id;
    },
  };
  return w;
}

/** A work-product source over a plain map, for the debt (R33): `wps[key] = {context, principal, lens, ranUnder,
 *  rerunOf, readers}`; `readers` the viewers that may read it (absent: every viewer).
 *  @param {{[key: string]: TestWorkProduct}} wps @returns {WorkProductSource} */
export function source(wps) {
  return {
    list: (after, limit) => Object.keys(wps).sort().filter((k) => k > after).slice(0, limit),
    read: async (k) => (wps[k] ? { ...wps[k] } : null),
    visible: async (k, viewer) => !!wps[k] && (!wps[k].readers || wps[k].readers.includes(viewer)),
  };
}
