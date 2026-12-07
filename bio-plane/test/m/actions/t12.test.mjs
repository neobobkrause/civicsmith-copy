/* actions' T12 entry at its interface: R8's `DETERMINATION_SUPERSEDED` through conformance R20 (N312, K275). (R31's
   entry cursor, N311, went with R31's held copy: N428.) */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, V, actionMd, CP } from "./fixture.mjs";
import { determinationRead } from "../conformance/fixtures.mjs";
import * as conformance from "../../../src/conformance/index.mjs";
/** @import { PromoteAnswer } from "../../../src/promotion/index.mjs" */

/** The determination a DETERMINATION_SUPERSEDED refusal names and the one that superseded it (conformance R20), as the
 *  answer holds them (undefined where it holds none).
 *  @param {PromoteAnswer} r @returns {unknown[]} */
const named = (r) => ["determination" in r ? r.determination : undefined, "superseded_by" in r ? r.superseded_by : undefined];

const M = V("alice");
const A = "ACTN-2026-0001-a";

/* conformance's own determinations (its published `determinationRead`, R9): a live one, one a later determination
   superseded, and the one that superseded it. Each is held in the record as a bundle, as the document it stands for. */
function grounded() {
  const f = determinationRead();
  const w = world({ conformance: f.conformance });
  for (const id of [f.live, f.superseded, f.supersededBy])
    assert.equal(w.promote(id, ["---", `id: ${id}`, "object_type: determination", `title: ${id}`, "current_state: recorded",
      'created: "2026-09-01T00:00:00Z"', 'last_updated: "2026-09-01T00:00:00Z"', "---", "", "d", ""].join("\n"),
      { author: f.viewer, extra: { replay: true } }).ok, true);
  return { f, w };
}
/** @param {...string} ids @returns {string} */
const md = (...ids) => mdFor(A, ...ids);
/** @param {string} id @param {...string} ids @returns {string} */
const mdFor = (id, ...ids) => actionMd(id, [...CP, "action_kind: other", "breach: true", "action_basis:",
  ...ids.flatMap((d) => [`  - target: ${d}`, "    kind: rests_on"])]);

test("R8 (N312) a breach action resting only on a superseded determination is refused DETERMINATION_SUPERSEDED, answered through conformance R20", () => {
  const { f, w } = grounded();
  const author = { author: f.viewer };
  const r = w.promote(A, md(f.superseded), author);
  assert.deepEqual([r.ok, r.reason, r.code, ...named(r)], [false, "DETERMINATION_SUPERSEDED", "DETERMINATION_SUPERSEDED", f.superseded, f.supersededBy]);
  assert.equal(typeof r.detail, "string");
  assert.equal(w.promote(A, md(f.superseded, f.live), author).ok, true, "a live leg beside a superseded one rests the action");
  assert.equal(named(w.promote(A, md(f.superseded, f.superseded), author))[0], f.superseded, "the first superseded leg is named");
  assert.equal(w.record.head(A) !== null, true);
  assert.equal(w.promote("ACTN-2026-0002-b", mdFor("ACTN-2026-0002-b", f.superseded), author).detail, r.detail,
    "the same detail for every superseded determination: one fixed sentence (conformance R20)");
  assert.equal(w.record.head("ACTN-2026-0002-b"), null, "nothing was written");
  /* negative control: a live determination rests the action. */
  assert.equal(w.promote("ACTN-2026-0003-c", mdFor("ACTN-2026-0003-c", f.live), author).ok, true);
});

test("R8 (N312) the answer is conformance's own, check and translation its catalogue row's", () => {
  const { f, w } = grounded();
  const r = w.promote(A, md(f.superseded), { author: f.viewer });
  assert.deepEqual(r, conformance.determinationSuperseded(f.superseded, f.supersededBy));
  assert.ok(r.check && r.translation, "its row's");
});
