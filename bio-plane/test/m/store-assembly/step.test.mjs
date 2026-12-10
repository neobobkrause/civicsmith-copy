/* store-assembly's copy of plane's test of this name (K624: by copy). store-assembly R100 (K861, K923): store-door's promotion step (its R5, was control-plane R42: provenance's testimony slot and membership's sight
   index), its export registered by plane under control-plane's name, each promotion answering as it answered under
   `legacy-store` (pinned). Its rank in the step order is `store.test.mjs`' R2 pin. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { store } from "./fixture.mjs";
import { recordOf } from "../../../src/record-core/index.mjs";
import { promotionOf } from "../../../src/promotion/index.mjs";
import { instanceSetupOf } from "../../../src/setup.mjs";
/** @import { AssemblyHost } from "../../../src/store-assembly/assemble.mjs" */
/** @import { SqlValue } from "../../../src/record-core/index.mjs" */

/** A value the test reads on, asserted present. @template T @param {T | null | undefined} x @param {string} [what] @returns {T} */
const there = (x, what) => { assert.ok(x !== null && x !== undefined, what); return x; };
/** An answer the test reads member by member. @typedef {{readonly [field: string]: unknown}} Fields */
/** @param {unknown} v @returns {v is Fields} */
const isFields = (v) => typeof v === "object" && v !== null;
/** A route's answer, asserted an object, read member by member. @param {unknown} v @returns {Fields} */
const fields = (v) => { assert.ok(isFields(v), "the answer is an object"); return v; };

const projMd = (/** @type {string} */ title) => ["---", "object_type: project", "schema: project@1", `title: "${title}"`, "current_state: forming",
  "prior_state: null", `created: "2026-09-27T00:00:00Z"`, `last_updated: "2026-09-27T00:00:00Z"`,
  `objective: "Find out what happened."`, "references: []", "state_history: []", "---", "", "## Objective", "", "Find out.", ""].join("\n");

/* A store with its group recorded, members alice and bob, and one project of alice's (hidden: the default). */
async function world() {
  const x = await store();
  instanceSetupOf(x.ctx).instanceGroupSeed({ slug: "oak-watch", author: "admin" });
  for (const m of ["alice", "bob"])
    x.ctx.storage.sql.exec(`INSERT INTO members (member_id, cover, handle, role, status, capabilities, created, updated)
                            VALUES (?, ?, ?, 'member', 'active', '["contribute"]', 't', 't')`, m, `Cover ${m}`, `h_${m}`);
  const created = promotionOf(x.ctx).promote({ base: null, snapKey: "k1", author: "member:alice", ownerMemberId: "alice",
    files: [{ path: "bundle.md", text: projMd("Budget watch") }], meta: { object_type: "project" } });
  assert.equal(created.ok, true, JSON.stringify(created));
  return { ...x, created, P: created.bundleId };
}
/** The first row a query reads. @param {{readonly ctx: AssemblyHost}} x @param {string} q @param {...SqlValue} a */
const one = (x, q, ...a) => there([...x.ctx.storage.sql.exec(q, ...a)][0], "a row");

test("R100: store-door's step (was control-plane's), registered under its name (its R42), keeps the projection's answer: a project's creation answers its visibility read back and gains its sight row; a revision answers no visibility", async () => {
  const x = await world();
  assert.deepEqual(Object.keys(x.created).sort(), ["bundleId", "bundleSha", "ok", "owner", "rowVersion", "visibility"]);
  assert.equal(x.created.visibility, "hidden");
  assert.equal(x.created.owner, "alice");
  assert.equal(x.created.rowVersion, 1);
  const row = one(x, `SELECT bundle_sha, row_version FROM bundles WHERE bundle_id = ?`, x.P);
  assert.equal(x.created.bundleSha, row.bundle_sha);
  assert.equal(one(x, `SELECT count(*) c FROM project_sight WHERE project_id = ?`, x.P).c, 1, "the sight index follows the bundle");
  const file = recordOf(x.ctx).readFile(x.P, "bundle.md");
  assert.ok(file && "text" in file, "the bundle file is held inline");
  const text = file.text;
  const idLine = text.split("\n").find((l) => l.startsWith("id:"));
  const rev = promotionOf(x.ctx).promote({ bundleId: x.P, base: x.created.bundleSha, snapKey: "k2", author: "member:alice",
    files: [{ path: "bundle.md", text: projMd("Budget watch, renamed").replace("---\n", `---\n${idLine}\n`) }],
    meta: { object_type: "project" } });
  assert.equal(rev.ok, true, JSON.stringify(rev));
  assert.equal(rev.rowVersion, 2);
  assert.equal(Object.hasOwn(rev, "visibility"), false);
  assert.equal(Object.hasOwn(rev, "testimony"), false, "no other path's answer gains the testimony key");
});

test("R100: store-door's step (was control-plane's) keeps the testimony slot: op=testify's later work runs inside its promotion and its answer carries it; a refused testimony writes nothing", async () => {
  const x = await world();
  const r = fields(await x.call("/testify?author=member:alice", { words: "The gate on the north side was chained shut.", observedAt: "2026-09-01" }));
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.match(String(r.content_id), /^[0-9a-f]{64}$/, "the content row the slot minted");
  const row = [...x.ctx.storage.sql.exec(`SELECT bundle_id, capture_sha FROM content WHERE content_id = ?`, r.content_id)].map((o) => ({ ...o }));
  assert.deepEqual(row, [{ bundle_id: r.bundle_id, capture_sha: r.capture_sha }]);
  const before = one(x, `SELECT count(*) c FROM content`).c, bundles = one(x, `SELECT count(*) c FROM bundles`).c;
  const bad = fields(await x.call("/testify?author=member:alice", { words: "", observedAt: "2026-09-01" }));
  assert.equal(bad.ok, false);
  assert.equal(one(x, `SELECT count(*) c FROM content`).c, before);
  assert.equal(one(x, `SELECT count(*) c FROM bundles`).c, bundles);
});
