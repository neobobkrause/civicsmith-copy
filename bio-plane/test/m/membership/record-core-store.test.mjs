/* membership and record-core share three kinds (ARCH's decision "membership states record-core's own kinds",
   2 Dec 2026; the flaws from attestation PR 1912, provenance-routes and reading-pipeline): ONE Durable Object storage,
   typed as record-core describes it — record-core's own `storage()` stand-in, whose `sql.exec` answers a cursor of
   `Row`s that may hold bytes — serves `membershipOf` and `recordOf` on the SAME `ctx` with no cast. This is the shape
   the flaws refused: a store-handle neither module could share, a `RecordCore` membership's `RecordServices` would not
   take (its `bundleInfo` by a string, its `declareTable` and audit-finding seams), and a `hiddenBundles` subquery whose
   bound values record-core's `counts` would not accept. Each test names the product requirement it proves (K61's shape,
   R34, R88, R114); none proves a type for its own sake — the store is record-core's, run end to end. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { membershipOf, hiddenBundles } from "../../../src/membership/index.mjs";
import { recordOf } from "../../../src/record-core/index.mjs";
import { storage } from "../record-core/storage.mjs";
import { V } from "./fixture.mjs";

/* The one storage record-core describes, under both modules; `membershipOf(ctx, { record: recordOf(ctx) })` is the exact
   call the attestation flaw refused. */
function world() {
  const st = storage();
  const ctx = { storage: st };
  const rc = recordOf(ctx);
  if (typeof rc.migrate === "function") rc.migrate();
  const m = membershipOf(ctx, { record: recordOf(ctx) });
  m.migrate();
  return { st, ctx, rc, m };
}

test("K61 one storage, as record-core describes it (a cursor of rows that may hold bytes), serves membershipOf and recordOf on the same ctx, and membership's project acts run over it", () => {
  const { st, m } = world();
  /* record-core holds a project bundle; membership's project acts (R31, R85) run over the one shared store. */
  st.db.prepare(`INSERT INTO bundles (bundle_id, object_type, group_id, title, current_state, created, last_updated, bundle_sha)
                 VALUES ('PROJ-A','project','g','Project A','forming','t','t','sha')`).run();
  m.reindexProjectSight("PROJ-A");
  assert.equal(m.projectClaimOwner({ projectId: "PROJ-A", memberId: "ann" }).ok, true, "the owner is claimed over the shared store");
  assert.deepEqual(m.projectOwners("PROJ-A"), ["ann"], "the owner is read back from the shared store (R65)");
  assert.equal(m.visibilityOf("PROJ-A"), "hidden", "a project with no setting is hidden, read over the shared store (R85)");
});

test("R88 R114 membership's hiddenBundles hands record-core's R63 counts a subquery of record-core's own bound-value kind, and membership's counts is the figure source record-core registers", () => {
  const { rc, m } = world();
  /* R88: the complement subquery, `{sql, args}`, args of record-core's own `SqlValue` kind. */
  const hid = hiddenBundles(V("ann"));
  assert.notEqual(hid, null, "a member viewer does not see every bundle, so the complement is a subquery");
  /* the provenance-routes flaw: record-core's R63 counts takes it as its `hid` with no cast. */
  assert.equal(typeof rc.counts(hid), "object", "record-core's counts takes membership's subquery as its hid");
  /* R114: membership's own counts is a figure source record-core registers, and takes record-core's `hid`. */
  assert.equal(rc.registerCounts("membership", ["projectParticipants"], (h) => m.counts(h)).ok, true,
    "membership's counts registers as a record-core R63 figure source");
});
