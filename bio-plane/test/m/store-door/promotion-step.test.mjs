/* R5 (was control-plane R42; moved at the split, K1974): this module's promotion step, exported whole (`promotionStep`),
   registered here as `plane` registers it, under this module's name at the rank `legacy-store`'s step had (after layer 10, before every module of layer 11 and `tasks`): the
   testimony slot's check and projection (provenance R52) and the sight index (D-497), each answer's keys and values as
   they were, and every step's checks and projections in their old order. The module after the step is the first of
   layer 11 in `build/modules.json`, read there, never a fixed name (N548). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { record, STEP_ORDER, FIRST_LATER, STEP, MODULES } from "./record.mjs";
import { promotionStep } from "../../../src/store-door/step.mjs";
import { instanceSetupOf } from "../../../src/setup.mjs";
import { recordOf } from "../../../src/record-core/index.mjs";
/** @import { DoorReply, JsonObject, Json } from "./harness.mjs" */
/** @import { TestHost, StoredRow, StoredValue, RecordOptions, TestStep } from "./record.mjs" */
/** @import { PromotionStep } from "../../../src/store-door/step.mjs" */
/** @import { PromoteAnswer, StepContext } from "../../../src/promotion/index.mjs" */
/** @import { InlineFile, BlobFile } from "../../../src/record-core/index.mjs" */

/**
 * What these tests use of a record: its host, its promotion's `promote`, and its door.
 * @typedef {{readonly ctx: TestHost, readonly promotion: {readonly promote: (pkg: unknown) => PromoteAnswer},
 *   readonly go: (path: string, method?: string, body?: unknown, headers?: {readonly [name: string]: string}) => Promise<DoorReply>}} StepWorld
 */
/** A JSON value the test reads member by member. @param {Json | undefined} v @returns {JsonObject} */
function obj(v) {
  assert.ok(v !== null && typeof v === "object" && !Array.isArray(v), `an object: ${JSON.stringify(v)}`);
  return v;
}
/** A file record-core holds inline: its text. @param {InlineFile | BlobFile | null} f @returns {string} */
function textOf(f) {
  assert.ok(f && "text" in f, "an inline file");
  return f.text;
}

/** @param {string} title */
const projMd = (title) => ["---", "object_type: project", "schema: project@1", `title: "${title}"`, "current_state: forming",
  "prior_state: null", `created: "2026-09-27T00:00:00Z"`, `last_updated: "2026-09-27T00:00:00Z"`,
  `objective: "Find out what happened."`, "references: []", "state_history: []", "---", "", "## Objective", "", "Find out.", ""].join("\n");

/** The one row `q` reads. @param {{readonly ctx: TestHost}} x @param {string} q @param {...unknown} a @returns {StoredRow} */
const one = (x, q, ...a) => {
  const [row] = [...x.ctx.storage.sql.exec(q, ...a)];
  assert.ok(row, `a row of ${q}`);
  return row;
};

/* A record with its group recorded and members alice and bob; the step registered unless `step: false`. */
/** @param {RecordOptions} [opts] */
async function world(opts = { step: true }) {
  const x = await record(opts);
  instanceSetupOf(x.ctx).instanceGroupSeed({ slug: "oak-watch", author: "admin" });
  for (const m of ["alice", "bob"])
    x.ctx.storage.sql.exec(`INSERT INTO members (member_id, cover, handle, role, status, capabilities, created, updated)
                            VALUES (?, ?, ?, 'member', 'active', '["contribute"]', 't', 't')`, m, `Cover ${m}`, `h_${m}`);
  return x;
}
/** @param {StepWorld} x @param {string} [title] @param {string} [snapKey] @returns {PromoteAnswer} */
const createProject = (x, title = "Budget watch", snapKey = "k1") => x.promotion.promote({ base: null, snapKey,
  author: "member:alice", ownerMemberId: "alice", files: [{ path: "bundle.md", text: projMd(title) }], meta: { object_type: "project" } });
/** @param {StepWorld} x @param {string} words */
const testify = (x, words) => x.go("testify?author=member:alice", "POST", { words, observedAt: "2026-09-01" });

test("R5: the rank: after every module of layers 1-10 (monitoring's included), before tasks' and every later module's", () => {
  const mods = MODULES;
  const at = STEP_ORDER.indexOf(STEP);
  assert.ok(at > 0);
  assert.equal(STEP_ORDER.filter((m) => m === STEP).length, 1);
  /* whatever this module's own place in the order: it is a layer-11 module, yet its step ranks before every one of them */
  assert.equal(mods.find((m) => m.id === STEP)?.layer, 11);
  for (const m of mods) {
    if (m.id === STEP || !STEP_ORDER.includes(m.id)) continue;
    if (m.layer <= 10) assert.ok(STEP_ORDER.indexOf(m.id) < at, `${m.id} (layer ${m.layer}) ranks before the step`);
    else assert.ok(STEP_ORDER.indexOf(m.id) > at, `${m.id} (layer ${m.layer}) ranks after the step`);
  }
  assert.ok(STEP_ORDER.indexOf("monitoring") < at && at < STEP_ORDER.indexOf("tasks"));
  /* the module directly after the step is the first module of layer 11 in build/modules.json, whichever it is (N548) */
  const firstLater = mods.find((m) => m.layer > 10 && m.id !== STEP);
  assert.ok(firstLater && STEP_ORDER.includes(firstLater.id), "a layer-11 module follows the step");
  assert.equal(firstLater.id, FIRST_LATER);
  assert.equal(STEP_ORDER[at + 1], firstLater.id);
  const lastEarlier = [...mods].reverse().find((m) => m.layer <= 10 && STEP_ORDER.includes(m.id));
  assert.ok(lastEarlier, "a module of layers 1-10 ranks before the step");
  assert.equal(STEP_ORDER[at - 1], lastEarlier.id, "the module directly before the step is the last of layers 1-10");
});

test("R5: the step is a {check, project} pair of functions and registers nothing itself", async () => {
  const x = await world({ step: false });
  const s = promotionStep(x.ctx);
  assert.deepEqual(Object.keys(s).sort(), ["check", "project"]);
  assert.equal(typeof s.check, "function");
  assert.equal(typeof s.project, "function");
  /* nothing was registered under this module's name: the composition root's registration is accepted */
  const r = x.promotion.registerStep(STEP, s);
  assert.notEqual(r && r.ok, false, JSON.stringify(r));
});

test("R5: a project's creation answers its visibility read back and gains its sight row; a revision answers neither visibility nor testimony", async () => {
  const x = await world();
  const created = createProject(x);
  assert.equal(created.ok, true, JSON.stringify(created));
  assert.deepEqual(Object.keys(created).sort(), ["bundleId", "bundleSha", "ok", "owner", "rowVersion", "visibility"]);
  assert.equal(created.visibility, "hidden");
  assert.equal(created.owner, "alice");
  assert.equal(created.rowVersion, 1);
  const P = created.bundleId;
  assert.equal(created.bundleSha, one(x, `SELECT bundle_sha FROM bundles WHERE bundle_id = ?`, P).bundle_sha);
  assert.equal(one(x, `SELECT count(*) c FROM project_sight WHERE project_id = ?`, P).c, 1, "the sight index follows the bundle");
  const idLine = textOf(recordOf(x.ctx).readFile(P, "bundle.md")).split("\n").find((l) => l.startsWith("id:"));
  const rev = x.promotion.promote({ bundleId: P, base: created.bundleSha, snapKey: "k2", author: "member:alice",
    files: [{ path: "bundle.md", text: projMd("Budget watch, renamed").replace("---\n", `---\n${idLine}\n`) }],
    meta: { object_type: "project" } });
  assert.equal(rev.ok, true, JSON.stringify(rev));
  assert.equal(rev.rowVersion, 2);
  assert.equal(Object.hasOwn(rev, "visibility"), false);
  assert.equal(Object.hasOwn(rev, "testimony"), false, "no other path's answer gains the testimony key");
  assert.equal(one(x, `SELECT count(*) c FROM project_sight WHERE project_id = ?`, P).c, 1, "a revision recomputes the same row");
});

test("R5: the sight index is the step's: a sight row lost is re-derived by the next promotion only with the step registered", async () => {
  for (const step of [true, false]) {
    const x = await world({ step });
    const created = createProject(x);
    assert.equal(created.ok, true, JSON.stringify(created));
    const P = created.bundleId;
    x.ctx.storage.sql.exec(`DELETE FROM project_sight WHERE project_id = ?`, P);
    const idLine = textOf(recordOf(x.ctx).readFile(P, "bundle.md")).split("\n").find((l) => l.startsWith("id:"));
    const rev = x.promotion.promote({ bundleId: P, base: created.bundleSha, snapKey: "k2", author: "member:alice",
      files: [{ path: "bundle.md", text: projMd("Budget watch, again").replace("---\n", `---\n${idLine}\n`) }],
      meta: { object_type: "project" } });
    assert.equal(rev.ok, true, JSON.stringify(rev));
    assert.equal(one(x, `SELECT count(*) c FROM project_sight WHERE project_id = ?`, P).c, step ? 1 : 0,
                 step ? "the step re-derives the row" : "negative control: without the step nothing re-derives it");
  }
});

test("R5: op=testify's answer carries the testimony slot's work, done inside its promotion; a refused testimony writes nothing", async () => {
  const x = await world();
  const r = await testify(x, "The gate on the north side was chained shut.");
  assert.equal(r.json.ok, true, JSON.stringify(r.json));
  const out = obj(r.json.result);
  assert.equal(out.ok, true, JSON.stringify(out));
  assert.match(String(out.content_id), /^[0-9a-f]{64}$/, "the content row the slot minted");
  const row = [...x.ctx.storage.sql.exec(`SELECT bundle_id, capture_sha FROM content WHERE content_id = ?`, out.content_id)].map((o) => ({ ...o }));
  assert.deepEqual(row, [{ bundle_id: out.bundle_id, capture_sha: out.capture_sha }]);
  const before = one(x, `SELECT count(*) c FROM content`).c, bundles = one(x, `SELECT count(*) c FROM bundles`).c;
  const bad = (await testify(x, "")).json;
  assert.equal(obj(bad.result ?? bad).ok, false);
  assert.equal(one(x, `SELECT count(*) c FROM content`).c, before);
  assert.equal(one(x, `SELECT count(*) c FROM bundles`).c, bundles);
});

test("R5: negative control: without the step, a testimony's promotion carries no testimony work", async () => {
  const x = await world({ step: false });
  const out = (await testify(x, "The gate on the north side was chained shut.")).json;
  const r = obj(out.result ?? out);
  assert.equal(Object.hasOwn(r, "content_id") && /^[0-9a-f]{64}$/.test(String(r.content_id)), false, JSON.stringify(r));
});

test("R5: the testimony slot's check refusal refuses the promotion, and its projection refusal rolls the whole promotion back; nothing is written", async () => {
  /** @type {Array<"check" | "project">} */
  const arms = ["check", "project"];
  for (const which of arms) {
    const x = await world();
    const { provenanceOf } = await import("../../../src/provenance/index.mjs");
    const reg = provenanceOf(x.ctx).onTestimony("probe-refuser", { [which]: () => ({ ok: false, reason: "PROBE_REFUSED" }) });
    assert.equal(reg.ok, true, JSON.stringify(reg));
    const counts = () => ["bundles", "content", "files", "history"].map((t) => one(x, `SELECT count(*) c FROM ${t}`).c);
    const before = counts();
    const r = (await testify(x, "The gate on the north side was chained shut.")).json;
    const out = obj(r.result ?? r);
    assert.equal(out.ok, false, `${which}: ${JSON.stringify(r)}`);
    if (which === "check") assert.equal(out.reason, "PROBE_REFUSED");
    assert.deepEqual(counts(), before, `${which}: nothing of the promotion was written`);
  }
  /* off the testimony path the slot answers nothing, so a refusing slot participant is never asked */
  const y = await world({ step: false });
  const { provenanceOf } = await import("../../../src/provenance/index.mjs");
  provenanceOf(y.ctx).onTestimony("probe-refuser", { project: () => ({ ok: false, reason: "PROBE_REFUSED" }) });
  y.ctx.storage.sql.exec(`DELETE FROM project_sight`);
  const created = createProject(y);
  assert.equal(created.ok, true, JSON.stringify(created));
  /** @type {StepContext} a project's promotion off the testimony path: its package carries no testimony, and the step reads
   *  nothing of it but the bundle and the package */
  const offPath = { bundleId: created.bundleId, pkg: {}, state: {}, base: null, meta: {}, snapKey: "k1", author: "member:alice",
                    writer: null, operation: null, replay: false, register: [], files: [], head: null, creation: true,
                    promotedType: "project", promotedTitle: undefined, promotedState: undefined, promotedPriorState: null,
                    promotedClosedReason: null, promotedCreated: undefined, promotedLastUpdated: undefined, documentType: null,
                    envelopeType: null, docFm: null, bundleMd: { path: "bundle.md" } };
  assert.equal(promotionStep(y.ctx).project(offPath), null, "a promotion off the testimony path: no testimony key, nothing thrown");
});

test("R5: probe steps on either side see today's order: every check before the write, then every projection, in rank; a refusal ahead of the step stops its check", async () => {
  const at = STEP_ORDER.indexOf(STEP);
  const before = STEP_ORDER[at - 1], after = STEP_ORDER[at + 1];
  assert.ok(before !== undefined && after !== undefined, "modules rank on either side of the step");
  /** @type {string[]} */
  const log = [];
  /** @param {string} name @param {TestStep} s @returns {TestStep} */
  const wrap = (name, s) => ({ check: (c) => { log.push(`${name}.check`); return s.check ? s.check(c) : null; },
                               project: (c) => { log.push(`${name}.project`); return s.project ? s.project(c) : null; } });
  let refuseBefore = false;
  /** @type {StepWorld | null} */
  let x = null;
  /** @type {{before?: StoredValue | undefined, after?: StoredValue | undefined}} */
  const seen = {};
  /** The world, once made. @returns {StepWorld} */
  const made = () => { assert.ok(x, "the world is made"); return x; };
  /** @param {StepContext} c */
  const sight = (c) => one(made(), `SELECT count(*) c FROM project_sight WHERE project_id = ?`, c.bundleId).c;
  /** @type {{step?: PromotionStep}} */
  const holder = {};
  /** The step, once registered. @returns {PromotionStep} */
  const held = () => { assert.ok(holder.step, "the step is held"); return holder.step; };
  /** @type {TestStep} */
  const late = { check: (c) => held().check(c), project: (c) => held().project(c) };
  x = await world({ step: wrap(STEP, late), probes: {
    [after]: wrap(after, { project: (c) => { seen.after = sight(c); return null; } }),
    [before]: wrap(before, { check: () => (refuseBefore ? { ok: false, reason: "PROBE_REFUSED" } : null),
                             project: (c) => { seen.before = sight(c); made().ctx.storage.sql.exec(`DELETE FROM project_sight`); return null; } }),
  } });
  holder.step = promotionStep(x.ctx);
  const created = createProject(x);
  assert.equal(created.ok, true, JSON.stringify(created));
  assert.deepEqual(log, [`${before}.check`, `${STEP}.check`, `${after}.check`,
                         `${before}.project`, `${STEP}.project`, `${after}.project`]);
  assert.equal(seen.after, 1, "the step after sees the sight row the step re-derived");
  log.splice(0);
  refuseBefore = true;
  const refused = createProject(x, "Refused first", "k9");
  assert.equal(refused.ok, false);
  assert.equal(refused.reason, "PROBE_REFUSED");
  assert.deepEqual(log, [`${before}.check`], "a refusal ahead of the step: its check never runs");
});
