/* provenance-routes composed with provenance in the composition root's order (layer 3: provenance, attestation,
   provenance-routes): `op=stats`' figure keys keep their order, `routeMarks` after provenance's `register` (R10), and
   this module, not provenance, holds the audit's `route` finding (R6), the figure (R10) and the table (R12) (N512,
   K1220: the route side moves whole). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, V, provDoc } from "./fixture.mjs";

/** @import { AssessAnswer, RouteFinding } from '../../../src/provenance-routes/index.mjs' */
/** @import { FindingValue, FindingRecord } from '../../../src/record-core/index.mjs' */

/** What the test reads of a registration's answer, whichever branch of its union it is, each member as a plain read
 *  gives it (absent is undefined). @param {object} a */
const fieldsOf = (a) => ({
  reason: "reason" in a ? a.reason : undefined, heldBy: "heldBy" in a ? a.heldBy : undefined,
  declaredBy: "declaredBy" in a ? a.declaredBy : undefined,
});
/** The route finding an assessment carries; one without it is no answer the test reads.
 *  @param {AssessAnswer} a @returns {RouteFinding} */
const routeOf = (a) => {
  if ("route" in a) return a.route;
  throw new TypeError(`no route: ${JSON.stringify(a)}`);
};
/** A finding's answer as the door carries it, read as the object it is; anything else is no answer the test reads.
 *  @param {FindingValue | undefined} v @returns {FindingRecord} */
const jsonRecord = (v) => {
  if (v && typeof v === "object" && !Array.isArray(v) && !ArrayBuffer.isView(v) && !(v instanceof ArrayBuffer)) return v;
  throw new TypeError(`not an object: ${JSON.stringify(v)}`);
};

test("R10: composed after provenance, op=stats' figures keep their order: routeMarks directly after register", () => {
  const w = world({ withProvenance: true });
  const c = w.cap("a");
  assert.equal(w.promoteInfo("INFO-2026-0001-a", { captures: [c], docs: [{ ...provDoc(c), locator: "in hand" }] }).ok, true);
  w.routes.provenanceRouteAssess({ bundleId: "INFO-2026-0001-a", author: V("ruth"), viewer: V("ruth") });
  const keys = Object.keys(w.record.counts(null));
  const at = keys.indexOf("register");
  assert.ok(at >= 0, `provenance's figure is registered: ${keys}`);
  assert.equal(keys[at + 1], "routeMarks", `routeMarks follows register: ${keys}`);
  assert.equal(keys.filter((k) => k === "routeMarks").length, 1);
  assert.deepEqual([w.record.counts(null).register, w.record.counts(null).routeMarks], [1, 1]);
  /* Negative control: built before provenance, the order would differ, so the pin is on the composition order. */
  assert.notDeepEqual(["routeMarks", "register"], keys.slice(at, at + 2));
});

test("R6, R10, R12: composed with provenance, this module holds the route finding, the figure and the table", async () => {
  const w = world({ withProvenance: true });
  const route = w.record.registerAuditFinding("someone-else", "route", () => ({}));
  assert.deepEqual([fieldsOf(route).reason, fieldsOf(route).heldBy], ["AUDIT_CHECK_DECLARED", "provenance-routes"]);
  const fig = w.record.registerCounts("someone-else", ["routeMarks"], () => ({}));
  assert.deepEqual([fieldsOf(fig).reason, fieldsOf(fig).heldBy], ["COUNTS_DECLARED", "provenance-routes"]);
  const reg = w.record.registerCounts("someone-else", ["register"], () => ({}));
  assert.deepEqual([fieldsOf(reg).reason, fieldsOf(reg).heldBy], ["COUNTS_DECLARED", "provenance"], "register stays provenance's");
  const table = w.record.declarePurge("someone-else", ["provenance_route_marks"]);
  assert.deepEqual([fieldsOf(table).reason, fieldsOf(table).declaredBy], ["TABLE_DECLARED", "provenance-routes"]);
  /* And the whole path works through provenance's register step: a promoted register, assessed and audited. */
  const c = w.cap("b");
  assert.equal(w.promoteInfo("INFO-2026-0002-b", { captures: [c] }).ok, true);
  assert.equal(routeOf(w.routes.provenanceRouteAssess({ bundleId: "INFO-2026-0002-b", author: V("ruth"), viewer: V("ruth") })).finding, "PRESENT");
  const pass = await w.record.auditPass({ after: "", limit: 5, visible: () => true });
  assert.deepEqual(jsonRecord(pass.route).tally, { LOOKED_INDETERMINATE: 0, PRESENT: 1, NEVER_LOOKED: 0, notApplicable: 0 });
});
