/* store-assembly's copy of plane's test of this name (K624: by copy). plane: the Durable Object class (R1–R5, R9), driven through its own interface: construction over a storage, its
   `fetch` (the store's one door), its route map, `alarm`/`onAlarm`/`schedAlarmAt`, and what the modules it built hold. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { store, storage, assembleStore, STEP_ORDER, stepOrderFrom } from "./fixture.mjs";
import { recordOf } from "../../../src/record-core/index.mjs";
import { promotionOf } from "../../../src/promotion/index.mjs";
import { provenanceOf } from "../../../src/provenance/index.mjs";
import { retrievalOf } from "../../../src/retrieval/index.mjs";
import { schedulerOf } from "../../../src/scheduler/index.mjs";
import { instanceSetupOf } from "../../../src/setup.mjs";
import { moduleOrderFrom } from "../../../src/membership/index.mjs";
const STEP = "store-door";   /* store-door's promotion step (its R5, was control-plane R42), registered under its name (K2037) */
/** @import { SqlHandle } from "../../../src/record-core/index.mjs" */
/* A stand-in past a provider's stated kind, handed as it is: its kind left unstated until the provider takes what this
   file hands (ARCH, "A conversion leaves unstated what a provider cannot yet take"). */
/** @param v */
const unstated = (v) => v;
const { MODULE_MAPS, ownMaps } = await import("./maps.mjs");   /* after the fixture: control-plane reaches `cloudflare:workers` */

/** An answer, read member by member. @typedef {{readonly [field: string]: unknown}} Answer */
/** @param {unknown} v @returns {v is Answer} */
const isAnswer = (v) => v !== null && typeof v === "object";
/** A list, read entry by entry. @param {unknown} v @returns {v is readonly unknown[]} */
const isList = (v) => Array.isArray(v);
/** The value at `path` in an answer, member by member; undefined where a step is no object.
 *  @param {unknown} v @param {...(string | number)} path @returns {unknown} */
const at = (v, ...path) => {
  let cur = v;
  for (const k of path) cur = isAnswer(cur) ? cur[k] : undefined;
  return cur;
};
/** A module of `build/modules.json`, by its id and its layer. @typedef {{readonly id: string, readonly layer: number}} FileModule */
/** @param {unknown} m @returns {m is FileModule} */
const isFileModule = (m) => isAnswer(m) && typeof m.id === "string" && typeof m.layer === "number";

/** @param {SqlHandle} sql */
const tables = (sql) => [...sql.exec(`SELECT type, name, sql FROM sqlite_master ORDER BY type, name`)].map((r) => ({ ...r }));
/** @param {Response} res @returns {Promise<{status: number, body: unknown}>} */
const json = async (res) => ({ status: res.status, body: await res.json() });

test("R1: construction starts instance-setup once per object: a second construction on the same object starts nothing, and its registrations stand once", async () => {
  const st = storage();
  const env = { STORE: { idFromName: (/** @type {string} */ n) => n } };
  for (let i = 0; i < 2; i++) { assembleStore(st.ctx, unstated(env)); for (const p of st.blocked) await p; }
  const again = await instanceSetupOf(st.ctx).start();
  assert.equal(again.started, false, "instance-setup had already started on this object");
  /* Its registrations were made once: the producing-group fact and the group-domain consumer refuse a second. */
  assert.equal(promotionOf(st.ctx).registerFact("producingGroup", "instance-setup", () => null).ok, false);
  assert.equal(at(schedulerOf(st.ctx).register("instance-setup", { name: "group-domain-recheck", key: "groupdomain",
    due: () => null, wake: () => null, tick: () => null }), "reason"), "CONSUMER_DECLARED");
});

test("R1, R6: every store request is answered by control-plane's one frame: the envelope, the unknown route, the body that is not JSON, and instance-setup's routes inside it", async () => {
  const x = await store();
  const ok = await json(await x.fetch("/instancegrouppublic"));
  assert.equal(ok.status, 200);
  assert.ok(isAnswer(ok.body));
  assert.equal(ok.body.ok, true);
  assert.ok(Object.hasOwn(ok.body, "result"), "an answer is {ok: true, result}");
  const unknown = await json(await x.fetch("/no-such-op"));
  assert.deepEqual(unknown, { status: 400, body: { ok: false, error: "unknown op: no-such-op" } });
  const inherited = await json(await x.fetch("/toString"));
  assert.equal(inherited.status, 400, "an inherited name is no route");
  const bad = await json(await x.fetch("/instancegroupseed", { method: "POST", body: "{not json" }));
  assert.equal(bad.status, 400);
  assert.equal(at(bad.body, "reason"), "BAD_JSON");
  const seeded = await json(await x.fetch("/instancegroupseed?author=admin", { method: "POST", body: JSON.stringify({ slug: "oak-watch" }) }));
  assert.equal(at(seeded.body, "result", "ok"), true, "instance-setup's route is reached through the frame");
  assert.equal(at(seeded.body, "result", "group"), "oak-watch");
});

test("R2: record-core is handed the evidence bucket and the prefix of the object's own namespace, `bio` for any other object", async () => {
  for (const [name, prefix] of [["bio", "bio/captures/"], ["scratch", "scratch/captures/"], [null, "bio/captures/"]]) {
    /** @type {string[]} */
    const keys = [];
    const bucket = { put: async (/** @type {string} */ k) => { keys.push(k); }, get: async (/** @type {string} */ k) => { keys.push(k); return null; },
                     head: async (/** @type {string} */ k) => { keys.push(k); return null; } };
    const st = storage();
    st.ctx.id = { equals: (other) => name !== null && other === name, toString: () => String(name) };
    assembleStore(st.ctx, unstated({ STORE: { idFromName: (/** @type {string} */ n) => n }, CAPTURES: bucket }));
    for (const p of st.blocked) await p;
    const ev = recordOf(st.ctx).evidenceStore();
    assert.ok(ev, `${name}: an evidence store`);
    await ev.head("ab12");
    assert.deepEqual(keys, [`${prefix}ab12`], `${name}: the bucket handed in, under ${prefix}`);
  }
  const st = storage();
  assembleStore(st.ctx, unstated({ STORE: { idFromName: (/** @type {string} */ n) => n } }));
  for (const p of st.blocked) await p;
  assert.equal(recordOf(st.ctx).evidenceStore(), null, "no bucket bound, no evidence store");
});

test("R2: before the first request every module's start registrations are held, each slot in the modules' order, the stats sight as `store-assembly`, the leg grades as `inquiry` and store-door's step (was control-plane's) under its name", async () => {
  const x = await store();
  /* The stats sight and the leg grades are the one registration of their slot. */
  const second = recordOf(x.ctx).registerStatsSource("probe", () => ({}));
  assert.equal(at(second, "code"), "STATS_SOURCE_DECLARED");
  assert.equal(at(second, "heldBy"), "store-assembly");
  assert.deepEqual(retrievalOf(x.ctx).registerLegGrades("probe", () => []), { ok: false, reason: "RESOLVER_DECLARED", module: "probe", declaredBy: "inquiry" });
  /* Every step a module of the order registers at start is held: a second registration of each is refused. */
  for (const m of ["provenance", "extraction", "retrieval", "inquiry", "basis-versions", "strength", "bias", "ai-runs",
                   "intent", "reevaluation", "case-tensions", "ratification", "money", "hypotheses", "standards", "conformance", "actions",
                   "escalation", "action-plans", "monitoring", "tasks", STEP])
    assert.equal(promotionOf(x.ctx).registerStep(m, {}).ok, false, `${m}'s step is held`);
  /* queue and tasks have made their tables. */
  const names = tables(x.ctx.storage.sql).map((t) => t.name);
  for (const t of ["tasks", "queue_state"]) assert.ok(names.includes(t), `table ${t}`);
});

/* R10 (T50; N1171; K3268, K3368 (2); membership R146): the order laws, read from `build/modules.json`'s modules (their
   ids, their layers), never from a list typed here: the step is ranked once, every module of layers 1-10 before it and
   every later one after it, directly before the first layer-11 module, and the rest in the file's order. */
/** @param {readonly FileModule[]} mods @param {readonly string[]} stepOrder */
function orderLaws(mods, stepOrder) {
  const at = stepOrder.indexOf(STEP);
  assert.equal(stepOrder.filter((m) => m === STEP).length, 1, "the step is ranked once");
  for (const m of mods) {
    if (m.layer <= 10) assert.ok(stepOrder.indexOf(m.id) < at, `${m.id} (layer ${m.layer}) ranks before the step`);
    else assert.ok(stepOrder.indexOf(m.id) > at, `${m.id} (layer ${m.layer}) ranks after the step`);
  }
  const first11 = mods.find((m) => m.layer > 10);
  assert.ok(first11, "the file holds a layer-11 module");
  assert.equal(stepOrder[at + 1], first11.id, "directly before the first layer-11 module");
  assert.deepEqual(stepOrder.filter((m) => m !== STEP), mods.map((m) => m.id), "otherwise the file's order");
}
/** @returns {FileModule[]} */
const modulesFile = () => {
  /** @type {unknown} the file: its modules, or an object holding them under `modules` */
  const file = JSON.parse(readFileSync(new URL("../../../../build/modules.json", import.meta.url), "utf8"));
  const listed = at(file, "modules") || file;
  assert.ok(isList(listed), "the file lists its modules");
  return listed.filter((m) => at(m, "id") !== STEP).map((m) => { assert.ok(isFileModule(m), JSON.stringify(m)); return m; });
};

test("R2, R100 (K1416, K1832; control-plane R42): store-door's step (was control-plane's) ranks after every module of layers 1-10 and before every later module of `build/modules.json`, directly before the first layer-11 module, so checks and refusals keep their order; a pure module the order does not rank holds no step", async () => {
  const mods = modulesFile();
  orderLaws(mods, STEP_ORDER);
  const x = await store();
  /* K1832: a module the plane builds nothing for (a pure library, such as case-catalogue) is not asked for a rank; it
     holds no step on the constructed store, so nothing of it is ranked last (promotion R39). Every module that is
     ranked is ranked by its layer. */
  /** @type {string[]} */
  const unranked = [];
  for (const m of mods) {
    if (STEP_ORDER.includes(m.id)) continue;
    unranked.push(m.id);
    assert.equal(promotionOf(x.ctx).registerStep(m.id, {}).ok, true, `${m.id} is not ranked, so it holds no step`);
  }
  assert.ok(unranked.length < mods.length / 10, `few modules unranked: ${unranked.join()}`);
  /* negative control: a ranked module that registers a step holds it (refused a second) */
  assert.equal(promotionOf(x.ctx).registerStep("ratification", {}).ok, false);
  /* Observed on a promotion: probes registered either side of it see its testimony check run between them. */
  instanceSetupOf(x.ctx).instanceGroupSeed({ slug: "oak-watch", author: "admin" });
  /** @type {string[]} */
  const seen = [];
  for (const m of ["scheduler", "wizard-scripts", "affordances"]) promotionOf(x.ctx).registerStep(m, { check: () => { seen.push(m); return null; } });
  provenanceOf(x.ctx).onTestimony("zz-probe", { check: () => { seen.push(STEP); return null; } });
  const r = await x.call("/testify?author=member:m-riley", { words: "The gate was chained.", observedAt: "2026-09-01" });
  assert.equal(at(r, "ok"), true, JSON.stringify(r));
  assert.deepEqual(seen, ["scheduler", STEP, "wizard-scripts", "affordances"]);
});

test("R10 (T50; N1171; K3268; membership R146): the order laws read the file, so they hold after a module is added to it and another moved, with no edit to a list in the tests; control: a step order that holds the step after the first layer-11 module, or lacks the file's last module, fails them", () => {
  const mods = modulesFile();
  /* a module added in layer 3 and one in layer 11 (the last), and one existing module moved within its layer */
  /** @type {FileModule[]} */
  const added = [...mods.slice(0, 40), { id: "zz-added-3", layer: 3 }, ...mods.slice(40), { id: "zz-added-11", layer: 11 }];
  const l = added.findIndex((m) => m.id === "zz-added-3");
  const moved = [...added];
  const before1 = moved[l - 1], before2 = moved[l - 2];
  assert.ok(before1 && before2);
  moved[l - 1] = before2; moved[l - 2] = before1;
  for (const list of [mods, added, moved]) orderLaws(list, stepOrderFrom(moduleOrderFrom(list)));
  /* the real order is the same rule over the file itself */
  assert.deepEqual([...STEP_ORDER], [...stepOrderFrom(moduleOrderFrom(mods))]);
  /* controls */
  const good = [...stepOrderFrom(moduleOrderFrom(mods))];
  const layer11 = mods.find((m) => m.layer > 10);
  assert.ok(layer11, "the file holds a layer-11 module");
  const first11 = good.indexOf(layer11.id);
  const late = good.filter((m) => m !== STEP); late.splice(first11 + 1, 0, STEP);
  assert.throws(() => orderLaws(mods, late), "the step after the first layer-11 module is refused");
  assert.throws(() => orderLaws(mods, good.slice(0, -1)), "an order lacking the file's last module is refused");
});

test("R3: the migration pass is idempotent: a second construction on one storage changes no table, and the PROJ ledger is seeded from the live bundles", async () => {
  const x = await store();
  const sql = x.ctx.storage.sql;
  const cols = [...sql.exec(`PRAGMA table_info(bundles)`)].filter((c) => c.pk || (c.notnull && c.dflt_value === null));
  const id = "PROJ-2026-zz-seed";
  sql.exec(`INSERT INTO bundles (${cols.map((c) => c.name).join(",")}) VALUES (${cols.map(() => "?").join(",")})`,
           ...cols.map((c) => (c.name === "bundle_id" ? id : /INT/i.test(String(c.type)) ? 0 : "x")));
  const was = tables(sql);
  const again = await store({ db: x.db });
  assert.deepEqual(tables(again.ctx.storage.sql), was, "the second migration changes no table");
  assert.deepEqual([...sql.exec(`SELECT source FROM minted_ids WHERE id = ?`, id)].map((r) => r.source), ["live"]);
});

test("R3: a store written before the additive columns opens: the columns are added before and after the owners' tables, and its schema ends as a fresh store's", async () => {
  const fresh = await store();
  const db = new DatabaseSync(":memory:");
  await store({ db });
  /* An older store: `bundles` without REC-18's column and `inquiry_basis` without REC-82's, its index gone with it. */
  db.exec(`DROP INDEX IF EXISTS inquiry_basis_content`);
  db.exec(`ALTER TABLE bundles DROP COLUMN inquiry_subject_entity`);
  db.exec(`ALTER TABLE inquiry_basis DROP COLUMN content_id`);
  const old = await store({ db });
  const cols = (/** @type {string} */ t) => [...old.ctx.storage.sql.exec(`PRAGMA table_info(${t})`)].map((c) => c.name);
  assert.ok(cols("bundles").includes("inquiry_subject_entity"));
  assert.ok(cols("inquiry_basis").includes("content_id"));
  const shape = (/** @type {SqlHandle} */ sql) => tables(sql).map((t) => ({ type: t.type, name: t.name }));
  assert.deepEqual(shape(old.ctx.storage.sql), shape(fresh.ctx.storage.sql));
  const ok = await json(await old.fetch("/stats"));
  assert.equal(at(ok.body, "ok"), true, "it answers");
});

test("R3: a migration that throws leaves the object unanswering: the pass is not skipped", async () => {
  const st = storage();
  st.ctx.storage.sql.exec(`CREATE VIEW bundles AS SELECT 1 AS bundle_id`);   /* an object no owner's CREATE can pass */
  assembleStore(st.ctx, unstated({ STORE: { idFromName: (/** @type {string} */ n) => n } }));
  const settled = await Promise.allSettled(st.blocked);
  assert.equal(settled[0]?.status, "rejected", "the migration pass threw inside blockConcurrencyWhile");
});

test("R6: the route map is the union of every module's own ops map, instance-setup's and control-plane's, in that order, and each op answers as its module's own map does", async () => {
  const x = await store();
  const url = new URL("http://do/x?viewer=member:nobody&id=X-none&sha256=" + "0".repeat(64));
  const map = x.s.routes(url, {});
  const own = ownMaps(x.ctx, url, {});
  /* every module's map spread over the ones before it, as `Object.assign` would: a later map's arm in an earlier key's place */
  const union = new Map(own.flatMap(([, m]) => Object.entries(m)));
  assert.deepEqual(Object.keys(map), [...union.keys()], "the same routes in the same order");
  assert.equal(own.length, MODULE_MAPS.length);
  /* Each op is the handler its module's map holds: the reads that write nothing answer alike through either. */
  let n = 0;
  for (const op of ["instancegrouppublic", "groupidentitypublic", "profiles", "stats", "projectvisibility", "content",
                    "inboxlist", "publishedlist", "taskslist", "affordancefacts", "actionkinds"]) {
    if (!Object.hasOwn(map, op)) continue;
    const mapped = new Map(Object.entries(map)).get(op), united = union.get(op);
    assert.ok(mapped && united, `op=${op} is held by both`);
    const a = JSON.stringify(await mapped() ?? null), b = JSON.stringify(await united() ?? null);
    assert.equal(a, b, `op=${op}`);
    n++;
  }
  assert.ok(n >= 6, `${n} reads compared`);
});

test("R97: the plane holds no route, no table and no answer of its own: every route is a module's, and every answer is a module's through the door", async () => {
  const x = await store();
  const url = new URL("http://do/x");
  const owners = new Map(/** @type {[string, string][]} none at first */ ([]));
  for (const [mod, m] of ownMaps(x.ctx, url, null)) for (const op of Object.keys(m)) if (!owners.has(op)) owners.set(op, mod);
  for (const op of Object.keys(x.s.routes(url, null))) assert.ok(owners.has(op), `op=${op} is a module's`);
  /* The class answers nothing outside the frame: the unknown route's refusal is the frame's own sentence. */
  const r = await json(await x.fetch("/plane"));
  assert.deepEqual(r.body, { ok: false, error: "unknown op: plane" });
  /* No table is named for it. */
  assert.equal(tables(x.ctx.storage.sql).some((t) => /plane/i.test(String(t.name)) && !/^(?:sqlite_)/.test(String(t.name))), false);
});
