/* store-assembly's copy of plane's test of this name (K624: by copy). store-assembly R13 (N520; DEC-116): `docket` composed on the object's storage: built in the order of R2 (directly after
   `publication`), migrated as R3 says, its tables declared to purge through record-core (K23), started so that it fills
   `reevaluation`'s docket registration before the first request, handed to `public-read`, `network-notices` and `queue`
   as the docket they read, and every op of its ops map reaching its handler through control-plane's door. */
import { OPS } from "../../../src/op-declarations/index.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { store, storage } from "./fixture.mjs";
import { recordOf } from "../../../src/record-core/index.mjs";
import { reevaluationOf } from "../../../src/reevaluation/index.mjs";
import { publicReadOf } from "../../../src/public-read/index.mjs";
import { networkNoticesOf } from "../../../src/network-notices/index.mjs";
import { docketOf, docketOps, DOCKET_TABLES } from "../../../src/docket/index.mjs";
import { CASE_CARRIAGE_MARK_TABLES, CASE_CARRIAGE_DOCUMENT_TABLES } from "../../../src/case-carriage/index.mjs";
/** @import { AssemblyHost } from "../../../src/store-assembly/assemble.mjs" */
/** @import { RecordCore } from "../../../src/record-core/index.mjs" */
/* A stand-in past a provider's stated kind, handed as it is: its kind left unstated until the provider takes what this
   file hands (ARCH, "A conversion leaves unstated what a provider cannot yet take"). */
/** @param v */
const unstated = (v) => v;

/** An answer read member by member. @typedef {{readonly [member: string]: unknown}} Fields */
/** @param {unknown} v @returns {v is Fields} */
const isFields = (v) => v !== null && typeof v === "object";
/** An answer whose members the test reads: an object, a TypeError otherwise, as reading a member of it would be.
 *  @param {unknown} v @returns {Fields} */
const fields = (v) => {
  if (!isFields(v)) throw new TypeError("the answer is not an object");
  return v;
};
/** a value the test reads on; absent, it throws a TypeError, as reading a member of it would
 *  @template T @param {T | null | undefined} v @param {string} what @returns {T} */
const must = (v, what) => {
  if (v === null || v === undefined) throw new TypeError(`${what} is absent`);
  return v;
};
/** An assembled store, the part these helpers read: its object's state. @typedef {{readonly ctx: AssemblyHost}} Held */

const DK = [...DOCKET_TABLES];
/** @param {Held} x */
const tableNames = (x) => [...x.ctx.storage.sql.exec(`SELECT name FROM sqlite_master WHERE type='table'`)].map((r) => r.name);
/** @param {Held} x @param {string} q */
const one = (x, q) => must([...x.ctx.storage.sql.exec(q)][0], "the row");
/** The module that declared table `t` to purge, as record-core's refusal of a probe's declaration names it.
 *  @param {RecordCore} rc @param {string} t */
const declaredBy = (rc, t) => {
  const d = rc.declarePurge("zz-probe", [t]);
  return "declaredBy" in d ? d.declaredBy : undefined;
};

/* Every module that declared a table to purge, in declaration order (record-core R21), each named once. */
/** @param {Held} x */
function declarers(x) {
  /** @type {unknown[]} */
  const out = [];
  const rc = recordOf(x.ctx);
  for (const t of Object.keys(rc.purge().removed)) {
    const m = declaredBy(rc, t);
    if (!out.includes(m)) out.push(m);
  }
  return out;
}

test("R13: construction builds docket, which creates its tables and declares them to purge under its own name", async () => {
  const x = await store();
  const names = tableNames(x);
  for (const t of DK) assert.ok(names.includes(t), `table ${t}`);
  const rc = recordOf(x.ctx);
  for (const t of DK) assert.equal(declaredBy(rc, t), "docket", t);
  /* its record entries' mint seed is held under its name (record-core R70) */
  assert.equal(rc.registerMintSeed("docket", []).ok, false);
  /* negative control: a table no module declared is free to a probe */
  assert.equal(rc.declarePurge("zz-probe", ["zz_none"]).ok, true);
});

test("R13, R2, R16, R22 (K1643; T37, K2226): docket is built after publication, case-carriage (its marks tables declared to purge by publication's factory, directly after publication's) and case-tensions (whose tables publication's factory also makes), and before network-notices and layer 9, as the purge declarations show", async () => {
  const x = await store();
  const order = declarers(x);
  const at = (/** @type {string} */ m) => { const i = order.indexOf(m); assert.notEqual(i, -1, m); return i; };
  assert.equal(at("case-carriage"), at("publication") + 1, "case-carriage directly after publication");
  assert.equal(at("case-tensions"), at("case-carriage") + 1, "case-tensions directly after case-carriage");
  assert.equal(at("docket"), at("case-tensions") + 1, "docket directly after case-tensions");
  assert.ok(at("docket") < at("network-notices"), "before network-notices");
  assert.ok(at("docket") < at("conformance"), "before layer 9");
  /* case-carriage's purgeable tables are exactly its marks, photo copies and member documents' queue and copies (its R12;
     T39, K2377); its held materials stay exempt (its R6, R12) */
  const rc = recordOf(x.ctx);
  const mine = Object.keys(rc.purge().removed).filter((t) => declaredBy(rc, t) === "case-carriage");
  assert.deepEqual(mine.sort(), [...CASE_CARRIAGE_MARK_TABLES, ...CASE_CARRIAGE_DOCUMENT_TABLES].map((t) => t.name).sort());
  /* and a whole-store purge clears a mark it holds */
  x.ctx.storage.sql.exec(`INSERT INTO photo_marks (capture, areas, by, at) VALUES (?, '[]', 'member:olive', 't')`, "a".repeat(64));
  rc.purge();
  assert.equal(one(x, `SELECT count(*) c FROM photo_marks`).c, 0);
});

test("R13, R3: a store written before docket opens with its tables, and a second construction changes nothing", async () => {
  const db = new DatabaseSync(":memory:");
  const first = await store({ db });
  for (const t of DK) db.exec(`DROP TABLE IF EXISTS ${t}`);
  assert.equal(DK.some((t) => tableNames(first).includes(t)), false);
  const old = await store({ db });
  for (const t of DK) assert.ok(tableNames(old).includes(t), `table ${t}`);
  const shape = (/** @type {Held} */ x) => [...x.ctx.storage.sql.exec(`SELECT type, name, sql FROM sqlite_master WHERE name LIKE 'docket%' ORDER BY name`)].map((r) => ({ ...r }));
  const was = shape(old);
  const again = await store({ db });
  assert.deepEqual(shape(again), was);
  for (const t of DK) assert.equal(one(again, `SELECT count(*) c FROM ${t}`).c, 0, t);
});

test("R13: before the first request docket has filled reevaluation's docket registration, so no other module can, and it was built with the plane's environment", async () => {
  const x = await store({ env: { BIO_NOW_MS: "1790000000000" } });
  const probe = reevaluationOf(x.ctx).registerDocket("zz-probe", { withdrawals: () => ({}), contested: () => ({}) });
  assert.equal(probe.ok, false, JSON.stringify(probe));
  assert.deepEqual(docketOf(x.ctx).registration, { ok: true, module: "docket" });
  assert.equal(docketOf(x.ctx).env, x.env, "docket holds the object's environment");
  /* negative control: a reevaluation on a host the plane never built takes the registration */
  assert.equal(reevaluationOf(storage().ctx).registerDocket("zz-probe", { withdrawals: () => ({}), contested: () => ({}) }).ok, true);
});

test("R13: public-read and network-notices read the plane's own docket", async () => {
  const x = await store();
  const docket = docketOf(x.ctx);
  assert.equal(publicReadOf(x.ctx).docket, docket, "public-read R20, R21");
  assert.equal(networkNoticesOf(x.ctx).docket, docket, "network-notices R21");
  /* observed through public-read's own answer: the docket's latest date as the plane's docket answers it */
  /** @type {unknown} */
  let asked = null;
  const was = docket.lastEntryOf;
  docket.lastEntryOf = (/** @type {{case?: unknown} | undefined} */ a) => { asked = a; return "2026-10-01"; };
  try { assert.equal(publicReadOf(x.ctx).docket.lastEntryOf({ case: "CASE-1" }), "2026-10-01"); }
  finally { docket.lastEntryOf = was; }
  assert.deepEqual(asked, { case: "CASE-1" });
});

/* Instants and minted ids differ between two objects; everything else must not. */
/** @param {string} text */
const mask = (text) => text.replace(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z/g, "<instant>").replace(/"(ms|feeds_ms)":[\d.]+/g, '"$1":"<n>"');

test("R13, R6: every op of docket's map is in the route map and answers through control-plane's door what its own map answers called directly", async () => {
  const u = new URL("http://do/");
  const ops = Object.keys(docketOps(unstated(null), u, null));
  assert.ok(ops.length > 0 && ops.every((op) => Object.hasOwn(OPS, op)), "docket's map holds only ops op-declarations declares");
  const x = await store(), twin = await store();
  const map = Object.keys(x.s.routes(u, null));
  for (const op of ops) assert.ok(map.includes(op), `the route map lacks ${op}`);
  for (const op of ops) {
    const path = `${op}?viewer=member:nobody&author=member:nobody&by=member:nobody&case=CASE-none&entry=DKT-none`;
    const res = await x.fetch(`/${path}`, { method: "POST", body: "{}" });
    const direct = await docketOps(docketOf(twin.ctx), new URL(`http://do/${path}`), {})[op]();
    assert.equal(res.status, 200, op);
    assert.deepEqual(JSON.parse(mask(await res.text())), JSON.parse(mask(JSON.stringify({ ok: true, result: direct }))), op);
  }
  /* negative control: a machine's filing is docket's own refusal, inside the door's envelope */
  const machine = await (await x.fetch("/docketfile?viewer=class:admin&author=token:admin", { method: "POST", body: "{}" })).json();
  const result = fields(fields(machine).result);
  assert.deepEqual([fields(machine).ok, result.ok, result.reason], [true, false, "MACHINE_CANNOT_FILE_DOCKET"]);
});

test("R13: queue is handed the plane's docket, so op=queue through the door asks that docket's coreDue for queue-producers' docket items", async () => {
  const x = await store();
  x.ctx.storage.sql.exec(`INSERT INTO members (member_id, cover, handle, role, status, capabilities, created, updated)
                          VALUES ('bob', 'Cover bob', 'h_bob', 'member', 'active', '["contribute"]', 't', 't')`);
  /** @type {Array<{case?: unknown, viewer?: unknown} | undefined>} */
  const asked = [];
  docketOf(x.ctx).coreDue = (/** @type {{case?: unknown, viewer?: unknown} | undefined} */ a) => { asked.push(a); return unstated({ ok: true, cases: [] }); };
  const r = await (await x.fetch("/queue?member=bob&viewer=member:bob")).json();
  assert.equal(fields(r).ok, true, JSON.stringify(r));
  assert.ok(asked.length >= 1, "the plane's docket was asked for the core due");
  assert.ok(asked.every((a) => a && a.viewer !== undefined), "asked with a viewer");
});
