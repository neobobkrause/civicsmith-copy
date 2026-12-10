/* store-assembly's copy of plane's test of this name (K624: by copy). store-assembly R11 (K921): `local-facts` and `filing-templates` composed on the object's storage: built in the order of R2,
   migrated as R3 says (their tables, and filing-templates' take of the library `filings` R26 kept), their tables
   declared to purge through record-core (K23), and every op of their ops maps reaching its handler through
   control-plane's door. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { store } from "./fixture.mjs";
import { recordOf } from "../../../src/record-core/index.mjs";
import { localFactsOf, localFactsOps, LOCAL_FACTS_TABLES } from "../../../src/local-facts/index.mjs";
import { filingTemplatesOf, filingTemplatesOps, FILING_TEMPLATES_TABLES, MIGRATED_NOTE } from "../../../src/filing-templates/index.mjs";
/** @import { RouteMap } from "../../../src/store-assembly/assemble.mjs" */
/** @import { FixtureStore } from "./fixture.mjs" */
/* A stand-in past a provider's stated kind, handed as it is: its kind left unstated until the provider takes what this
   file hands (ARCH, "A conversion leaves unstated what a provider cannot yet take"). */
/** @param v */
const unstated = (v) => v;

/** a value the test reads on; absent, it throws a TypeError, as reading a member of it would
 *  @template T @param {T | null | undefined} v @param {string} what @returns {T} */
const must = (v, what) => {
  if (v === null || v === undefined) throw new TypeError(`${what} is absent`);
  return v;
};
/** An answer the test reads member by member. @typedef {{readonly [field: string]: unknown}} Fields */
/** @param {unknown} v @returns {v is Fields} */
const isFields = (v) => typeof v === "object" && v !== null;
/** An answer, asserted an object, read member by member. @param {unknown} v @returns {Fields} */
const fields = (v) => { assert.ok(isFields(v), "the answer is an object"); return v; };
/** A list, its items still to be read as `unknown`. @typedef {readonly unknown[]} List */
/** @param {unknown} v @returns {v is List} */
const isList = (v) => Array.isArray(v);
/** A member of an answer, asserted a list. @param {unknown} v @returns {List} */
const list = (v) => { assert.ok(isList(v), "the member is a list"); return v; };
/** The module that declared a table, as record-core's refusal names it; an answer that is no refusal names none.
 *  @param {{readonly ok: boolean, readonly declaredBy?: unknown}} a */
const declaredByOf = (a) => (a.ok === false ? a.declaredBy : undefined);
/** the test's stand-in where an owner's map is read for its keys only: no instance (kept to this one place) */
const NO_INSTANCE = /** @type {never} */ (null);

/* local-facts' tables, each named as it states them */
const LF = [...LOCAL_FACTS_TABLES];
const FT = [...FILING_TEMPLATES_TABLES];
/** @param {FixtureStore} x */
const tableNames = (x) => [...x.ctx.storage.sql.exec(`SELECT name FROM sqlite_master WHERE type='table'`)].map((r) => r.name);
/** The first row a query answers, which the test reads on. @param {FixtureStore} x @param {string} q @param {...unknown} a */
const one = (x, q, ...a) => must([...x.ctx.storage.sql.exec(q, ...a)][0], q);

/* Every module that declared a table to purge, in declaration order (record-core R21: purge clears in that order),
   each named once, from the whole-store purge's `removed` and each table's declarer. */
/** @param {FixtureStore} x */
function declarers(x) {
  const rc = recordOf(x.ctx);
  /** @type {unknown[]} */
  const out = [];
  for (const t of Object.keys(rc.purge().removed)) {
    const m = declaredByOf(rc.declarePurge("zz-probe", [t]));
    if (!out.includes(m)) out.push(m);
  }
  return out;
}

test("R11: construction builds local-facts and filing-templates, each creating its tables and declaring them to purge under its own name", async () => {
  const x = await store();
  const names = tableNames(x);
  for (const t of [...LF, ...FT]) assert.ok(names.includes(t), `table ${t}`);
  const rc = recordOf(x.ctx);
  for (const t of LF) assert.equal(declaredByOf(rc.declarePurge("zz-probe", [t])), "local-facts", t);
  for (const t of FT) assert.equal(declaredByOf(rc.declarePurge("zz-probe", [t])), "filing-templates", t);
  /* filing-templates' opaque ids' seed is held under its name (record-core R70) */
  assert.equal(rc.registerMintSeed("filing-templates", []).ok, false);
});

test("R11, R2, R20 (T33-28, T33-31): local-facts, now in layer 5, declares before standards and every layer-9 module, and filing-templates sits after action-clocks and before filings, as their purge declarations show", async () => {
  const order = declarers(await store());
  const at = (/** @type {string} */ m) => { const i = order.indexOf(m); assert.notEqual(i, -1, m); return i; };
  for (const m of ["consequences", "action-clocks", "filing-templates", "standards", "filings", "escalation", "action-plans"])
    assert.ok(at("local-facts") < at(m), `local-facts before ${m}`);
  assert.ok(at("action-clocks") < at("filing-templates"), "filing-templates after action-clocks");
  assert.ok(at("filing-templates") < at("filings"), "filing-templates before filings");
  /* standards moved to layer 5 (T33-31): after local-facts, before every layer-9 module */
  for (const m of ["conformance", "consequences", "action-clocks", "filing-templates", "filings"])
    assert.ok(at("standards") < at(m), `standards before ${m}`);
});

test("R11, R3: a store written before the two modules opens with their tables, and the library `filings` R26 kept is taken once, as drafts", async () => {
  const db = new DatabaseSync(":memory:");
  const first = await store({ db });
  /* An older store: no local-facts or filing-templates table, and one template in filings' library. */
  for (const t of [...LF, ...FT]) db.exec(`DROP TABLE IF EXISTS ${t}`);
  db.prepare(`INSERT INTO filing_templates (template_id, name, kind, text, from_filing, action_id, basis, author, at)
              VALUES (?,?,?,?,?,?,?,?,?)`)
    .run("FT-old-1", "Records request", "records_request", "Dear {{counterparty}}", "FIL-1", "ACT-1", "{}", "member:alice",
         "2026-09-01T00:00:00Z");
  assert.equal(tableNames(first).includes("tpl_templates"), false);
  const old = await store({ db });
  for (const t of [...LF, ...FT]) assert.ok(tableNames(old).includes(t), `table ${t}`);
  const taken = [...old.ctx.storage.sql.exec(`SELECT template_id, name, origin, migrated_from FROM tpl_templates`)].map((r) => ({ ...r }));
  assert.equal(taken.length, 1);
  const kept = must(taken[0], "the template taken");
  assert.deepEqual([kept.name, kept.origin, kept.migrated_from], ["Records request", "group", "FT-old-1"]);
  assert.equal(one(old, `SELECT count(*) c FROM tpl_versions WHERE template_id = ?`, kept.template_id).c, 1);
  assert.equal(one(old, `SELECT text FROM tpl_notes WHERE template_id = ?`, kept.template_id).text, MIGRATED_NOTE);
  assert.equal(one(old, `SELECT count(*) c FROM filing_templates`).c, 1, "filings' library is read, never written");
  /* A second construction takes nothing again and changes no table. */
  const again = await store({ db });
  assert.equal(one(again, `SELECT count(*) c FROM tpl_templates`).c, 1);
  assert.equal(one(again, `SELECT count(*) c FROM tpl_versions`).c, 1);
});

/* Instants and minted ids differ between two objects; everything else must not. */
/** @param {string} text */
const mask = (text) => text.replace(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z/g, "<instant>").replace(/"(ms|feeds_ms)":[\d.]+/g, '"$1":"<n>"');

test("R11, R6: every op of local-facts' and filing-templates' maps is in the route map and answers through control-plane's door what its own map answers called directly", async () => {
  const u = new URL("http://do/");
  const ops = [...Object.keys(localFactsOps(NO_INSTANCE, u, null)), ...Object.keys(filingTemplatesOps(NO_INSTANCE, u, null))];
  /* K3268 (T51): the ops are read from the two owners' own maps, never listed here: local-facts' (its R10–R15, `grouprules`
     and `rulefields` among them) and filing-templates' (`templates`, which is its own, K991, among them) */
  assert.ok(ops.length > 0 && ops.includes("rulefields") && ops.includes("templatebyhandle"), "R44: the T51 reads are in the owners' maps");
  assert.ok(Object.keys(filingTemplatesOps(NO_INSTANCE, u, null)).includes("templates"), "op=templates is filing-templates'");
  const x = await store(), twin = await store();
  const map = Object.keys(x.s.routes(u, null));
  for (const op of ops) assert.ok(map.includes(op), `the route map lacks ${op}`);
  /* `op=templates` is filing-templates' (K991): the map's handler answers as its own. */
  for (const op of ops) {
    const path = `${op}?viewer=member:nobody&author=member:nobody&path=tz`;
    const res = await x.fetch(`/${path}`, { method: "POST", body: "{}" });
    const url = new URL(`http://do/${path}`);
    /** @type {RouteMap} the owner's own map, each op's arm */
    const own = LF_OPS.has(op) ? localFactsOps(localFactsOf(twin.ctx), url, {}) : filingTemplatesOps(filingTemplatesOf(twin.ctx), url, {});
    const direct = await must(own[op], op).call(own);
    assert.equal(res.status, 200, op);
    assert.deepEqual(JSON.parse(mask(await res.text())), JSON.parse(mask(JSON.stringify({ ok: true, result: direct }))), op);
  }
  /* negative control: a machine's confirmation is local-facts' own refusal, inside the door's envelope */
  const machine = fields(await (await x.fetch("/factconfirm?viewer=class:admin", { method: "POST", body: JSON.stringify({ by: "token:admin", path: "x", act: "confirm", how: "h" }) })).json());
  assert.deepEqual([machine.ok, fields(machine.result).ok, fields(machine.result).reason], [true, false, "MACHINE_CANNOT_CONFIRM"]);
});
const LF_OPS = new Set(Object.keys(localFactsOps(NO_INSTANCE, new URL("http://do/"), null)));

test("R11: queue is handed the composed filing-templates and local-facts, so op=queue through the door raises queue-producers R20's review request from the plane's own instance and asks its local-facts for R20's facts due", async () => {
  const { actionClocksOf } = await import("../../../src/action-clocks/index.mjs");
  const x = await store();
  x.ctx.storage.sql.exec(`INSERT INTO members (member_id, cover, handle, role, status, capabilities, created, updated)
                          VALUES ('bob', 'Cover bob', 'h_bob', 'member', 'active', '["contribute"]', 't', 't')`);
  const read = async () => fields(await (await x.fetch("/queue?member=bob&viewer=member:bob")).json()).result;
  /** the items of a queue answer (none where it carries none) @param {unknown} r */
  const itemsOf = (r) => list(fields(r).items || []);
  const kinds = (/** @type {unknown} */ r) => itemsOf(r).map((i) => fields(i).kind);
  /* negative control: nothing asked, nothing raised */
  assert.equal(kinds(await read()).includes("template-review-requested"), false);
  /* The plane's own instances answer: a review asked of bob, and one live action reading one fact. */
  const asked = { template: "TPL-a", version: "TPL-a@1", name: "Records request", kind: "records_request", member: "bob",
                  asked_by: { id: "olga", name: "Olga" }, asked_at: "2026-09-01T00:00:00Z" };
  filingTemplatesOf(x.ctx).reviewsRequested = () => ({ ok: true, items: [unstated(asked)], limit: 500, truncated: false, cursor: null });
  const PATH = "profile:p/time_zone";
  /** @type {unknown[]} */
  const dueAsked = [];
  actionClocksOf(x.ctx).calendarFactsRead = () => unstated({ ok: true, paths: [{ path: PATH, actions: [{ action: "ACT-1", project: null, created_by: "bob" }] }] });
  localFactsOf(x.ctx).factsDue = (a) => { dueAsked.push(a); return { ok: true, due: [], unknown: [] }; };
  /* queue R94: a derivation is kept while the record's write counter is unchanged, so the swapped answers are read only after a row is written */
  x.ctx.storage.sql.exec(`INSERT INTO members (member_id, cover, handle, role, status, capabilities, created, updated)
                          VALUES ('carol', 'Cover carol', 'h_carol', 'member', 'active', '["contribute"]', 't', 't')`);
  const r = await read();
  const item = itemsOf(r).find((i) => fields(i).kind === "template-review-requested");
  assert.ok(item, JSON.stringify(kinds(r)));
  assert.equal(fields(item).id, "OBLIGATION::template-review-requested::TPL-a@1::bob");
  assert.deepEqual(dueAsked.map((a) => fields(a).paths), [[PATH]], "local-facts' factsDue asked over the paths a live action reads");
});
