/* provenance-routes: the route ops map the composition root spreads (R9), driven over the real modules with the query
   the control plane stamps. Moved from `test/m/provenance/ops.test.mjs`:154 by N512 (provenance R53's three route
   arms), its assertions unchanged. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, V } from "./fixture.mjs";
import { provenanceRouteOps } from "../../../src/provenance-routes/ops.mjs";
import { provenanceRouteOps as reexported } from "../../../src/provenance-routes/index.mjs";
/** @import { ProvenanceRoutes, AssessAnswer } from '../../../src/provenance-routes/index.mjs' */

/** What `.applied` reads of an answer, where it gives one. @param {object} a @returns {unknown} */
const appliedOf = (a) => "applied" in a ? a.applied : undefined;
/** What `.changed` reads of an answer, where it gives one. @param {object} a @returns {unknown} */
const changedOf = (a) => "changed" in a ? a.changed : undefined;
/** What `.reason` reads of an answer, where it gives one. @param {object} a @returns {unknown} */
const reasonOf = (a) => "reason" in a ? a.reason : undefined;
/** What `.cause` reads of an answer, where it gives one. @param {object} a @returns {unknown} */
const causeOf = (a) => "cause" in a ? a.cause : undefined;
/** What `.limit` reads of an answer, where it gives one. @param {object} a @returns {unknown} */
const limitOf = (a) => "limit" in a ? a.limit : undefined;
/** The route an assessment's answer gives, where it gives one.
 *  @param {AssessAnswer} a */
const routeIn = (a) => "route" in a ? a.route : undefined;

/** @param {{routes: ProvenanceRoutes}} w @param {string} [query] @param {unknown} [body] */
const ops = (w, query = "", body = null) => provenanceRouteOps(w.routes, new URL(`http://do/?${query}`), body);
/** @param {{[k: string]: string}} o */
const qs = (o) => new URLSearchParams(o).toString();

test("R9: three route arms, each a function of no arguments, keyed by op name; building the map runs nothing", () => {
  assert.equal(reexported, provenanceRouteOps, "the module's index exports the one map");
  const w = world();
  w.promoteInfo("INFO-2026-0001-c", { captures: [w.cap("c")] });
  const map = ops(w);
  assert.deepEqual(Object.keys(map).sort(), ["provenancechain", "provenanceroute", "provenanceroutes"]);
  /** @type {ReadonlyArray<readonly [string, () => unknown]>} */
  const arms = [["provenancechain", map.provenancechain], ["provenanceroute", map.provenanceroute], ["provenanceroutes", map.provenanceroutes]];
  for (const [k, f] of arms) assert.deepEqual([typeof f, f.length], ["function", 0], k);
  const before = w.snapshot();
  ops(w, qs({ bundleId: "INFO-2026-0001-c", apply: "1", author: V("ruth"), viewer: V("ruth") }));
  assert.deepEqual(w.snapshot(), before);
});

test("R9: provenancechain, provenanceroute and provenanceroutes take the bundle, viewer and author from the query; apply only when it is 1", () => {
  const w = world();
  const c = w.cap("c");
  w.promoteInfo("INFO-2026-0001-c", { captures: [c] });
  /** @type {{[k: string]: string}} */
  const stamped = { bundleId: "INFO-2026-0001-c", viewer: V("ruth"), author: V("ruth") };
  for (const apply of [null, "true", "yes", "0", ""]) {
    const query = apply === null ? stamped : { ...stamped, apply };
    const r = ops(w, qs(query)).provenancechain();
    assert.deepEqual([r.ok, appliedOf(r), changedOf(r)], [true, false, 1], `apply=${apply}`);
  }
  const reg0 = w.record.readFile("INFO-2026-0001-c", "data/provenance.json")?.sha256;
  /** @type {{[k: string]: string}} */
  const appliedQuery = { bundleId: "INFO-2026-0001-c", viewer: V("ruth"), author: V("ruth"), apply: "1" };
  const applied = ops(w, qs(appliedQuery)).provenancechain();
  assert.deepEqual([applied.ok, appliedOf(applied)], [true, true], JSON.stringify(applied));
  assert.notEqual(w.record.readFile("INFO-2026-0001-c", "data/provenance.json")?.sha256, reg0, "the chain was written");
  assert.equal(reasonOf(ops(w, qs({ bundleId: "INFO-2026-0001-c", viewer: V("ruth") })).provenancechain()), "NO_AUTHOR",
               "the author is the query's stamp");
  /* The body's identity is never read: an author or viewer in the body reaches nothing. */
  assert.equal(reasonOf(ops(w, qs({ bundleId: "INFO-2026-0001-c", viewer: V("ruth") }), { author: V("ruth"), bundleId: "x" }).provenancechain()),
               "NO_AUTHOR");
  assert.equal(reasonOf(ops(w, qs({ bundleId: "INFO-2026-0001-c", author: V("ruth") }), { viewer: V("ruth") }).provenancechain()),
               "NO_SUCH_BUNDLE", "no viewer stamped sees nothing");
  /* The route act and the roster. */
  const m = ops(w, qs(stamped)).provenanceroute();
  assert.deepEqual([m.ok, routeIn(m)?.finding, routeIn(m)?.by], [true, "PRESENT", V("ruth")]);
  assert.equal(reasonOf(ops(w, qs({ bundleId: "INFO-2026-0001-c", viewer: V("ruth") })).provenanceroute()), "ROUTE_MARK_NO_AUTHOR");
  assert.equal(reasonOf(ops(w, qs({ bundleId: "INFO-2026-0001-c", author: V("ruth"), viewer: "stranger" })).provenanceroute()),
               "ROUTE_MARK_NO_SUCH_BUNDLE");
  assert.equal(reasonOf(ops(w, qs({ author: V("ruth"), viewer: V("ruth") }), { bundleId: "INFO-2026-0001-c" }).provenanceroute()),
               "ROUTE_MARK_NO_BUNDLE", "the bundle is the query's, never the body's");
  const roster = ops(w, qs({ viewer: V("x"), limit: "5", after: "" })).provenanceroutes();
  assert.deepEqual(roster, w.routes.provenanceRoutesMarked({ after: "", limit: "5", viewer: V("x") }));
  assert.deepEqual([causeOf(roster), limitOf(roster)], ["none_standing", 5]);
  assert.equal(causeOf(ops(w).provenanceroutes()), "no_documents_visible", "no viewer stamped sees nothing");
  /* Each arm answers exactly what its service answers for the same parameters. */
  assert.deepEqual(ops(w, qs(stamped)).provenancechain(),
                   w.routes.provenanceChainRebuild({ bundleId: "INFO-2026-0001-c", apply: false, viewer: V("ruth"), author: V("ruth") }));
});
