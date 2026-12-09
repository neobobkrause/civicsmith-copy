/* The FINDING producer over progressions' proposalsFeed (R2's proposal share, R10; N107's cardinality finding),
   driven with a real `proposalsFeed` answer: progressions over record-core and membership on node:sqlite, the entity
   registry a provider the test controls in entities' shapes. The viewer's gate, homes and options are the caller's
   (the functions passed in); the test hands in recorders for them. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { recordOf, RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
import { membershipOf } from "../../../src/membership/index.mjs";
import { progressionsOf } from "../../../src/progressions/index.mjs";
import { proposalFindingItems, CARDINALITY_EXCEEDED } from "../../../src/queue-producers/index.mjs";
import { word } from "../../../src/setup-words/index.mjs";
import { homeOfEmpty } from "../provenance/fixtures.mjs";

/** @import { QueueItem, HomeSet, ItemOption, JsonValue, JsonRecord } from "../../../src/queue-producers/index.mjs" */
/** @import { Feed, EntityFacts } from "../../../src/progressions/index.mjs" */

/** A value node:sqlite binds. @typedef {string | number | bigint | null | Uint8Array} Bindable */
/** A value a column of these tables holds: none holds a blob. @typedef {string | number | bigint | null} Value */
/** A row a statement read, column by column. @typedef {{ readonly [column: string]: Value }} Row */
/** The test's SQL handle: one statement, its bindings, and its rows (an array). @typedef {{ exec(q: string, ...a: unknown[]): Row[] }} LocalSql */
/** A capture's resolution to an entity, as the test holds it (entities R16). @typedef {{ capture_sha: string, bundle_id: string, grade: string }} HeldResolution */

/** A value bound to a statement's `?`: undefined as null, a boolean as 1 or 0, any other value SQLite binds as handed.
 *  @param {unknown} v @returns {Bindable} */
const bind = (v) => {
  if (v === undefined) return null;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (v === null || typeof v === "string" || typeof v === "number" || typeof v === "bigint" || v instanceof Uint8Array) return v;
  throw new TypeError("SQLite cannot bind this value");
};
/** A row as node:sqlite read it, a plain copy, each column checked to hold no blob (none of these tables holds one).
 *  @param {{ readonly [column: string]: Bindable }} r @returns {Row} */
const plain = (r) => {
  /** @type {{ [column: string]: Value }} */
  const out = {};
  for (const [k, v] of Object.entries(r)) { if (v instanceof Uint8Array) throw new TypeError("these tables hold no blob"); out[k] = v; }
  return out;
};
const NOW = "2026-09-01T00:00:00.000Z";

/** A member read as text, failing the test when it is not. @param {JsonValue | Value | undefined} v @param {string} what @returns {string} */
const str = (v, what) => (typeof v === "string" ? v : assert.fail(`${what} is not text`));
/** A member read as a list, failing the test when it is not one. @param {JsonValue | undefined} v @param {string} what @returns {JsonValue[]} */
const list = (v, what) => (Array.isArray(v) ? v : assert.fail(`${what} is not a list`));
/** A member read as a record, failing the test when it is not one. @param {JsonValue | undefined} v @param {string} what @returns {JsonRecord} */
const rec = (v, what) => (v !== null && typeof v === "object" && !Array.isArray(v) && !ArrayBuffer.isView(v) && !(v instanceof ArrayBuffer) ? v : assert.fail(`${what} is not a record`));
/** The item of `m` by its id, failing the test when there is none. @param {{ readonly [id: string]: QueueItem }} m @param {string} id @returns {QueueItem} */
const the = (m, id) => m[id] ?? assert.fail(`no item ${id}`);
/** A feed made by hand in progressions R18's shape, relabelled once: a stand-in for `proposalsFeed`'s answer, at the members this module reads.
 *  @param {unknown} feed @returns {Feed} */
const handMade = (feed) => /** @type {Feed} a stand-in for progressions' answer, at the members this module reads */ (feed);
/** queue's walk where the items' homes do not matter to the test: an empty answer, relabelled once.
 *  @returns {HomeSet} */
const noHomes = () => /** @type {HomeSet} a stand-in for queue's walk, whose answer these checks do not read */ (/** @type {unknown} */ ({}));

function world() {
  const db = new DatabaseSync(":memory:");
  let n = 0;
  /** @type {LocalSql} */
  const sql = { exec(q, ...a) { const st = db.prepare(q); return st.columns().length ? st.all(...a.map(bind)).map(plain) : (st.run(...a.map(bind)), []); } };
  const host = { storage: { sql,
    /** @template T @param {() => T} fn @returns {T} */
    transactionSync(fn) { const sp = `sp${n++}`; db.exec(`SAVEPOINT ${sp}`); try { const r = fn(); db.exec(`RELEASE ${sp}`); return r; } catch (e) { db.exec(`ROLLBACK TO ${sp}`); db.exec(`RELEASE ${sp}`); throw e; } } } };
  for (const t of RECORD_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n").split(";")) if (t.trim()) db.exec(t);
  const record = recordOf(host, { evidence: null, evidencePrefix: "bio/captures/" });
  record.migrate();
  membershipOf(host, { record }).migrate();
  /** @type {Map<string, EntityFacts>} */
  const ents = new Map();
  /** @type {Map<string, Map<string, HeldResolution>>} */
  const res = new Map();
  const entities = {
    /** @param {string} id */
    has: (id) => ents.has(id),
    /** @param {{ entityId: string }} args */
    readEntity: ({ entityId }) => { const e = ents.get(entityId); return e ? { ok: true, found: true, entity: { ...e, aliases: [], relations: [] } } : { ok: true, found: false, entity: null }; },
    /** @param {string} id */
    strongestByCapture: (id) => new Map(res.get(id) || []),
  };
  const p = progressionsOf(host, { record, extraction: { readingOf: () => null }, provenance: homeOfEmpty(),
                                   entities, now: () => NOW, nowMs: null });
  p.migrate();
  const w = {
    p, sql,
    /** @param {string} id */
    bundle: (id) => sql.exec(`INSERT INTO bundles (bundle_id,object_type,group_id,title,current_state,created,last_updated,bundle_sha) VALUES (?,?,?,?,?,?,?,?)`, id, "information", "g", id, "collected", NOW, NOW, "x"),
    /** @param {string} id @param {string} label */
    entity: (id, label) => ents.set(id, { entity_id: id, kind: "contract", label }),
    /** @param {string} e @param {string} sha @param {string} b @param {string} grade */
    resolve: (e, sha, b, grade) => { const held = res.get(e) ?? new Map(); res.set(e, held); held.set(sha, { capture_sha: sha, bundle_id: b, grade }); },
    /** @param {{ readonly [stage: string]: { within?: string } }} [overrides] @param {{ basis?: string, citation?: string }} [extra] */
    define: (overrides = {}, extra = {}) => p.defineProgression({ progressionKey: "proc", label: "Procurement", declaredBy: "member:alice",
      basis: "the procurement code names these stages", ...extra,
      stages: [{ key: "need", cardinality: "1", required: "always" },
               { key: "award", after: "need", cardinality: "0..1", required: "always" },
               { key: "contract", after: "award", cardinality: "0..n", required: "usually" }].map((s) => ({ ...s, ...(overrides[s.key] || {}) })) }),
    /** @param {string} entityId @param {{ stage: string, captureSha: string }[]} placements */
    thread: (entityId, placements) => p.threadInstance({ progressionKey: "proc", entityId, placements, threadedBy: "member:alice", viewer: "class:member" }),
  };
  return w;
}

/* ENT-1: two documents at `need` (declared 1), `contract` missing. ENT-2: two at `award` (0..1), all present.
   ENT-3: `award` missing, `contract` missing. So proc::need is a cardinality finding alone, proc::award is a missing
   stage (ENT-3) with a cardinality finding (ENT-2) on the same key, and proc::contract a missing stage alone. */
async function seeded() {
  const w = world();
  for (const b of ["B1", "B2", "B3", "B4", "B5", "B6", "B7", "B8", "B9"]) w.bundle(b);
  w.entity("ENT-1", "One"); w.entity("ENT-2", "Two"); w.entity("ENT-3", "Three");
  w.resolve("ENT-1", "s1a", "B1", "A"); w.resolve("ENT-1", "s1b", "B2", "C"); w.resolve("ENT-1", "s1c", "B3", "A");
  w.resolve("ENT-2", "s2a", "B4", "B"); w.resolve("ENT-2", "s2b", "B5", "B"); w.resolve("ENT-2", "s2c", "B6", "A"); w.resolve("ENT-2", "s2d", "B7", "A");
  w.resolve("ENT-3", "s3a", "B8", "A"); w.resolve("ENT-3", "s3b", "B9", "A");
  assert.equal(w.define().ok, true);
  await w.thread("ENT-1", [{ stage: "need", captureSha: "s1a" }, { stage: "need", captureSha: "s1b" }, { stage: "award", captureSha: "s1c" }]);
  await w.thread("ENT-2", [{ stage: "need", captureSha: "s2a" }, { stage: "award", captureSha: "s2b" }, { stage: "award", captureSha: "s2c" },
                           { stage: "contract", captureSha: "s2d" }]);
  await w.thread("ENT-3", [{ stage: "need", captureSha: "s3a" }, { stage: "need", captureSha: "s3b" }]);
  return w;
}

/* The caller's side: the viewer sees every bundle but `hidden`; homes and options record what they were asked. */
/** @param {{ sql: LocalSql }} w @param {{ hidden?: string[], max?: number }} [opts] */
function caller(w, { hidden = [], max = 8 } = {}) {
  /** @type {{ homes: string[][], options: string[][] }} */
  const asked = { homes: [], options: [] };
  return { asked, deps: {
    /** @param {string} pk @param {string} eid @returns {string[]} */
    subjectsOf: (pk, eid) => w.sql.exec(`SELECT DISTINCT bundle_id FROM progression_instances WHERE progression_key=? AND entity_id=? ORDER BY bundle_id`, pk, eid)
      .map((r) => str(r.bundle_id, "a bundle id")).filter((b) => !hidden.includes(b)),
    /** @param {string[]} s @returns {HomeSet} */
    homesOf: (s) => { asked.homes.push([...s]); return { state: "determined", ungrouped: false, reasons: [], depth_bound: 6, ancestors: [], of: [...s] }; },
    /** @param {string[]} s @returns {ItemOption[]} */
    optionsOf: (s) => { asked.options.push([...s]); return [{ id: "cite", act: "cite", on: [...s] }]; },
    subjectsMax: max } };
}
/** The items by id. @param {readonly QueueItem[]} items @returns {{ [id: string]: QueueItem }} */
const byId = (items) => Object.fromEntries(items.map((i) => [i.id, i]));

test("R2 (N107): one FINDING per (progression, stage), the cardinality finding aggregated in its own words, never as absent", async () => {
  const w = await seeded();
  const feed = w.p.proposalsFeed(Date.parse(NOW));
  const { deps, asked } = caller(w);
  const items = proposalFindingItems(feed, deps);
  const ids = items.map((i) => i.id);
  assert.deepEqual([...ids].sort(), ["FINDING::proc::award", "FINDING::proc::contract", "FINDING::proc::need"]);
  assert.equal(new Set(ids).size, ids.length, "queue R32: no item twice");
  const m = byId(items);
  for (const it of items) {
    assert.equal(it.class, "FINDING");
    assert.ok(["missing_predecessor", "overdue_successor", CARDINALITY_EXCEEDED].includes(it.kind), `R2 names ${it.kind}`);
    assert.deepEqual(it.age, { state: "undetermined", reason: "derived_on_read", detail: "detail" in it.age ? it.age.detail : undefined });
    assert.equal(it.assignee, null); assert.equal(it.assignee_role, null);
    assert.equal(it.subject.kind, "progression_stage"); assert.equal(it.subject.id, null);
    assert.equal(it.subject.definition_version, 1);
    assert.equal(it.id, `FINDING::${it.subject.progression_key}::${it.subject.stage_key}`);
  }
  // the cardinality finding alone: its own kind and words, and not "required and absent"
  const need = the(m, "FINDING::proc::need");
  assert.equal(need.kind, CARDINALITY_EXCEEDED);
  assert.equal(need.summary, word("queue.cardinality_exceeded.summary", { progression: "Procurement", stage: "need" }));
  assert.equal(need.detail, word("queue.cardinality_exceeded.detail.exactly.other", { n: 2, documents: 4, stage: "need" }));
  assert.deepEqual([need.summary_key, need.detail_key], ["queue.cardinality_exceeded.summary", "queue.cardinality_exceeded.detail.exactly.other"]);
  assert.deepEqual(need.basis.kinds, [CARDINALITY_EXCEEDED]);
  assert.equal(need.basis.n, 2);
  assert.equal(need.basis.cardinality, "1");
  assert.equal(need.prior_disposition, null);
  assert.deepEqual(need.subject.bundles, ["B1", "B2", "B3", "B8", "B9"]);
  // the missing stage with a cardinality finding at the same key: one item, the proposal's kind leading, both named
  const award = the(m, "FINDING::proc::award");
  assert.equal(award.kind, "missing_predecessor");
  assert.deepEqual(award.basis.kinds, ["missing_predecessor", CARDINALITY_EXCEEDED]);
  assert.equal(award.summary, word("queue.missing_predecessor.summary", { progression: "Procurement", stage: "award" }));
  assert.equal(award.detail, `${word("queue.missing_predecessor.detail.one", { stage: "award" })} ${word("queue.cardinality_exceeded.also", {
    cardinality: word("queue.cardinality_exceeded.detail.atmost.one", { stage: "award", documents: 2 }) })}`, "the cardinality sentence joins it");
  assert.deepEqual([award.summary_key, award.detail_key], ["queue.missing_predecessor.summary", "queue.missing_predecessor.detail.one"]);
  assert.deepEqual(award.basis.cardinality_exceeded, { n: 1, cardinality: "0..1", document_count: 2, grade: "B", grade_determined: true });
  assert.deepEqual(award.subject.bundles, ["B8", "B9", "B4", "B5", "B6", "B7"]);
  // a missing stage alone is as it was
  const contract = the(m, "FINDING::proc::contract");
  assert.equal(contract.kind, "missing_predecessor");
  assert.deepEqual(contract.basis.kinds, ["missing_predecessor"]);
  assert.equal(contract.basis.cardinality_exceeded, undefined);
  assert.equal(contract.basis.n, 2);
  assert.equal(asked.homes.length, 3); assert.equal(asked.options.length, 3);
});

test("R8 (N107's share): options are the caller's acts on the item's subjects, and the item carries the instance-scope key", async () => {
  const w = await seeded();
  const feed = w.p.proposalsFeed(Date.parse(NOW));
  const { deps, asked } = caller(w, { max: 3 });
  const items = proposalFindingItems(feed, deps);
  items.forEach((it, i) => {
    // homes and options are asked once each, of every subject the viewer may see, in order; the cut to the first
    // eight is the options' own (the caller's `#queueOptions`), the named bundles are cut at subjectsMax
    assert.deepEqual(asked.homes[i], asked.options[i]);
    assert.deepEqual(it.case.of, asked.homes[i]);
    assert.deepEqual(it.options, [{ id: "cite", act: "cite", on: asked.options[i] }]);
    assert.deepEqual(it.subject.bundles, (asked.homes[i] ?? assert.fail("homes asked for each item")).slice(0, 3));
    // the disposition is keyed <progression>::<stage> at instance scope and requires the definition version the
    // item was derived against: the subject carries all three, and the item is a FINDING
    assert.equal(it.class, "FINDING");
    assert.equal(`FINDING::${it.subject.progression_key}::${it.subject.stage_key}`, it.id);
    assert.ok(Number.isInteger(it.subject.definition_version));
    assert.equal(it.basis.progression_key, it.subject.progression_key);
    assert.equal(it.basis.stage_key, it.subject.stage_key);
  });
  // the key the item publishes is the key the act accepts: deciding it at that version removes exactly that item
  const need = items.find((i) => i.kind === "cardinality_exceeded") ?? assert.fail("a cardinality item");
  const r = w.p.disposeProposal({ key: `${need.subject.progression_key}::${need.subject.stage_key}`, to: "deferred",
                                  reason: "checking", definitionVersion: need.subject.definition_version, decidedBy: "member:bob" });
  assert.equal(r.ok, true);
  const after = proposalFindingItems(w.p.proposalsFeed(Date.parse(NOW)), caller(w).deps).map((i) => i.id).sort();
  assert.deepEqual(after, items.map((i) => i.id).filter((id) => id !== need.id).sort());
});

test("R2, R11: the grade is the weakest instance's; subjects the viewer may not see are not named; at most subjectsMax", async () => {
  const w = await seeded();
  const feed = w.p.proposalsFeed(Date.parse(NOW));
  const m = byId(proposalFindingItems(feed, caller(w, { hidden: ["B2", "B9"], max: 2 }).deps));
  const need = the(m, "FINDING::proc::need");
  // ENT-1's weakest link is C (need s1b C → award A), ENT-3 has one placed stage, so its grade is undetermined
  assert.equal(need.basis.grade, null);
  assert.equal(need.basis.grade_determined, false);
  assert.deepEqual(need.subject.bundles, ["B1", "B3"]);
  assert.ok(!JSON.stringify(m).includes('"B2"') && !JSON.stringify(m).includes('"B9"'), "R11: a hidden bundle is named nowhere");
  assert.deepEqual(need.case.of, ["B1", "B3", "B8"]);
  assert.ok(Object.values(m).every((i) => list(i.subject.bundles, "the bundles").length <= 2));
});

test("R2, R10: a decision that applies removes the item; one about an earlier version travels as prior_disposition", async () => {
  const w = await seeded();
  const d = w.p.disposeProposal({ key: "proc::need", to: "deferred", reason: "being checked", definitionVersion: 1, decidedBy: "member:bob" });
  assert.equal(d.ok, true);
  const c = w.p.disposeProposal({ key: "proc::contract", to: "dismissed", reason: "not needed here", definitionVersion: 1, decidedBy: "member:bob" });
  assert.equal(c.ok, true);
  let m = byId(proposalFindingItems(w.p.proposalsFeed(Date.parse(NOW)), caller(w).deps));
  assert.deepEqual(Object.keys(m), ["FINDING::proc::award"], "D-79: a decided finding leaves the list only by the decision");
  // a new version of the flow: the earlier decisions no longer apply, and each reopened item carries its decision
  assert.equal(w.define({ contract: { within: "2 weeks" } }, { basis: "the statute gives two weeks", citation: "Code 1.2" }).ok, true);
  m = byId(proposalFindingItems(w.p.proposalsFeed(Date.parse(NOW)), caller(w).deps));
  assert.deepEqual(Object.keys(m).sort(), ["FINDING::proc::award", "FINDING::proc::contract", "FINDING::proc::need"]);
  /** @type {[string, string, string][]} */
  const decided = [["FINDING::proc::need", "deferred", "being checked"], ["FINDING::proc::contract", "dismissed", "not needed here"]];
  for (const [key, state, reason] of decided) {
    const pd = rec(the(m, key).prior_disposition, "the prior disposition");
    assert.equal(pd.state, state); assert.equal(pd.reason, reason); assert.equal(pd.decided_by, "member:bob");
    assert.equal(pd.definition_version, 1); assert.equal(pd.applies, false);
    assert.equal(the(m, key).subject.definition_version, 2);
  }
  assert.equal(the(m, "FINDING::proc::award").prior_disposition, null);
  // R10: the basis names the source and the derivation, for every item
  for (const it of Object.values(m)) {
    assert.equal(it.basis.source, "proposalsFeed");
    assert.match(str(it.basis.detail, "the basis's detail"), /DERIVED \(D-79\)/);
    assert.equal(it.basis.progression_key, "proc");
  }
});

test("R2: an overdue proposal leads with overdue_successor and says how many are past a deadline", () => {
  /* each instance in progressions R18's published shape: its grade and whether it is past its deadline */
  /** @param {string} e @param {boolean} [overdue] */
  const inst = (e, overdue = true) => ({ entity_id: e, progression_key: "p", definition_version: 3, grade: "B", grade_determined: true, overdue });
  const feed = handMade({ instances: [], dispositions: [], proposals: [
    { key: "p::s", progression_key: "p", progression_label: "Flow", stage_key: "s", stage_label: "Stage", required: "always",
      definition_version: 3, surfaced_by: "machine", overdue: true, overdue_count: 2, n: 3, kinds: ["missing_predecessor", "overdue_successor"],
      grade: "B", grade_determined: true, prior_disposition: null, instances: [inst("E1"), inst("E2"), inst("E3", false)] }] });
  const [it] = proposalFindingItems(feed, { subjectsOf: (pk, e) => [`${e}-a`, `${e}-b`, `${e}-c`], homesOf: noHomes, optionsOf: () => [], subjectsMax: 8 });
  if (!it) assert.fail("one item");
  assert.equal(it.kind, "overdue_successor");
  assert.equal(it.detail, word("queue.overdue_successor.detail.other", { stage: "Stage", n: 3, overdue: 2 }));
  assert.equal(it.summary, word("queue.overdue_successor.summary", { progression: "Flow", stage: "Stage" }));
  assert.deepEqual(it.basis.kinds, ["missing_predecessor", "overdue_successor"]);
  assert.equal(it.basis.overdue_count, 2);
  assert.equal(list(it.subject.bundles, "the bundles").length, 8, "at most eight subject bundles are named");
  assert.equal(proposalFindingItems(handMade({ proposals: [], instances: [] }), { subjectsOf: () => [], homesOf: noHomes, optionsOf: () => [] }).length, 0);
});

test("R2, R11 (K2581): each proposal finding's counts are over the instances the viewer may see, and a finding with none seen is withheld; the negative control, every instance seen, counts all", () => {
  /** @param {string} e @param {string} grade @param {boolean} overdue */
  const inst = (e, grade, overdue) => ({ entity_id: e, progression_key: "p", definition_version: 1, grade, grade_determined: true, overdue });
  /** @param {string} e @param {string} grade @param {number} docs */
  const card = (e, grade, docs) => ({ progression_key: "p", progression_label: "Flow", definition_version: 1, entity_id: e,
    findings: [{ kind: CARDINALITY_EXCEEDED, stage_key: "c", stage_label: "Cap", cardinality: "1", document_count: docs, grade, grade_determined: true }] });
  const feed = handMade({ dispositions: [],
    instances: [card("E1", "B", 2), card("E9", "D", 7)],
    proposals: [
      { key: "p::s", progression_key: "p", progression_label: "Flow", stage_key: "s", stage_label: "Stage", required: "always",
        definition_version: 1, surfaced_by: "machine", overdue: true, overdue_count: 2, n: 3, kinds: ["missing_predecessor", "overdue_successor"],
        grade: "D", grade_determined: true, prior_disposition: null, instances: [inst("E1", "B", false), inst("E2", "A", false), inst("E9", "D", true)] },
      { key: "p::t", progression_key: "p", progression_label: "Flow", stage_key: "t", stage_label: "Hidden stage", required: "always",
        definition_version: 1, surfaced_by: "machine", overdue: true, overdue_count: 1, n: 1, kinds: ["missing_predecessor", "overdue_successor"],
        grade: "D", grade_determined: true, prior_disposition: null, instances: [inst("E9", "D", true)] }] });
  /** @param {string[]} seenIds */
  const run = (seenIds) => proposalFindingItems(feed, { subjectsOf: (pk, e) => (seenIds.includes(e) ? [`${e}-doc`] : []),
    homesOf: noHomes, optionsOf: () => [], subjectsMax: 8 });
  /* E9 is behind bundles the viewer may not see */
  const part = Object.fromEntries(run(["E1", "E2"]).map((i) => [i.id, i]));
  assert.deepEqual(Object.keys(part).sort(), ["FINDING::p::c", "FINDING::p::s"], "the stage whose only instance is unseen earns no item");
  const s = the(part, "FINDING::p::s");
  assert.deepEqual([s.kind, s.basis.n, s.basis.overdue_count, s.basis.grade, s.basis.kinds],
    ["missing_predecessor", 2, 0, "B", ["missing_predecessor"]], "n, overdue, grade and kind over the two seen instances only");
  assert.equal(s.detail, word("queue.missing_predecessor.detail.other", { stage: "Stage", n: 2 }), "the sentence counts the seen instances");
  const c = the(part, "FINDING::p::c");
  assert.deepEqual([c.basis.n, c.basis.document_count, c.basis.grade], [1, 2, "B"], "the cardinality group over its one seen instance");
  assert.equal(c.detail, word("queue.cardinality_exceeded.detail.exactly.one", { stage: "Cap", documents: 2 }));
  assert.ok(!/E9|7 in all|\b3 instances/.test(JSON.stringify(run(["E1", "E2"]))), "R11: nothing of the unseen instance is counted or named");
  assert.equal(run([]).length, 0, "none seen: no item at all");
  /* the negative control: every instance seen, the feed's own counts stand */
  const all = Object.fromEntries(run(["E1", "E2", "E9"]).map((i) => [i.id, i]));
  assert.deepEqual(Object.keys(all).sort(), ["FINDING::p::c", "FINDING::p::s", "FINDING::p::t"]);
  const allS = the(all, "FINDING::p::s"), allC = the(all, "FINDING::p::c");
  assert.deepEqual([allS.kind, allS.basis.n, allS.basis.overdue_count, allS.basis.grade],
    ["overdue_successor", 3, 1, "D"]);
  assert.deepEqual([allC.basis.n, allC.basis.document_count, allC.basis.grade], [2, 9, "D"]);
});
