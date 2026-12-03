/* provenance-routes: the route-marker tally on the audit (R6, record-core R68), driven through record-core's own
   `auditPass` over the real modules. Moved from `test/m/provenance/audit-figures.test.mjs` by N512 (provenance R54),
   its assertions unchanged, the registration's holder now this module. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, V, provDoc } from "./fixture.mjs";
import { routeFinding, OBSERVATION_MEANS, ROUTE_FINDING_KEY, ROUTE_TALLY_NOTE, ROUTE_TALLY_MARKED_MAX,
         PROVENANCE_ROUTES_MODULE } from "../../../src/provenance-routes/index.mjs";
import { localize } from "../../../src/setup-words/index.mjs";
/** @import { ProvenanceRoutes, AssessAnswer, RouteTally, TallyPage, RouteMark } from '../../../src/provenance-routes/index.mjs' */
/** @import { AuditReport } from '../../../src/record-core/index.mjs' */
/** @import { SqlHandle } from '../../../src/membership/index.mjs' */
/** @import { Capture } from './fixture.mjs' */
/**
 * What these tests use of a world: this module's instance, a capture and a promotion.
 * @typedef {Object} RouteWorld
 * @property {ProvenanceRoutes} routes
 * @property {(name: string, text?: string) => Capture} cap
 * @property {(id: string, options: {captures: Capture[], docs?: unknown[]}) => {ok: boolean}} promoteInfo
 */
/** A statement on the marks table, with its arguments. @typedef {{q: string, args: unknown[]}} Seen */

/** The route an assessment answers, where it gives one. @param {AssessAnswer} a */
const routeIn = (a) => "route" in a ? a.route : undefined;
/** The route tally an audit page carries under `route`, as this module's finding (R6) answers it.
 *  @param {AuditReport} p @returns {RouteTally} */
const routeOn = (p) => /** @type {RouteTally} */ (p.route);
/** What `.reason` reads of an answer, where it gives one. @param {object} a @returns {unknown} */
const reasonOf = (a) => "reason" in a ? a.reason : undefined;
/** What `.heldBy` reads of an answer, where it gives one. @param {object} a @returns {unknown} */
const heldByOf = (a) => "heldBy" in a ? a.heldBy : undefined;

/* An information bundle whose route the record cannot show (its one document is "in hand", with no custodian). */
/** @param {RouteWorld} w @param {string} id */
const unshowable = (w, id) => {
  const c = w.cap(id);
  assert.equal(w.promoteInfo(id, { captures: [c], docs: [{ ...provDoc(c), locator: "in hand" }] }).ok, true, id);
  return c;
};
/** @param {RouteWorld} w @param {string} id */
const showable = (w, id) => {
  const c = w.cap(id);
  assert.equal(w.promoteInfo(id, { captures: [c] }).ok, true, id);
  return c;
};
/** @param {{routes: ProvenanceRoutes}} w @param {string} id */
const assess = (w, id) => w.routes.provenanceRouteAssess({ bundleId: id, author: V("ruth"), viewer: V("ruth") });
/* Every statement on the marks table, with its arguments, while `fn` runs. */
/** @template T @param {{st: {sql: SqlHandle}}} w @param {() => T | PromiseLike<T>} fn
 *  @returns {Promise<{out: T, seen: Seen[]}>} */
function marksRead(w, fn) {
  const exec = w.st.sql.exec.bind(w.st.sql);
  /** @type {Seen[]} */
  const seen = [];
  w.st.sql.exec = (q, ...args) => { if (/FROM provenance_route_marks m\b/.test(q)) seen.push({ q, args }); return exec(q, ...args); };
  return Promise.resolve(fn()).then((out) => { w.st.sql.exec = exec; return { out, seen }; });
}

test("R6: the audit answers the route tally under `route`, every key present, the marked bundles named with their state, over the page's ids only", async () => {
  const w = world();
  unshowable(w, "INFO-2026-0001-marked");
  showable(w, "INFO-2026-0002-present");
  showable(w, "INFO-2026-0003-never");
  w.inquiry("INQ-2026-0004-question");
  unshowable(w, "INFO-2026-0005-hidden");
  unshowable(w, "INFO-2026-0006-ended");
  for (const id of ["INFO-2026-0001-marked", "INFO-2026-0002-present", "INFO-2026-0005-hidden", "INFO-2026-0006-ended"]) assess(w, id);
  /* A later assessment that shows the route ends the standing mark (R5): the highest seq is the finding. */
  const ended = "INFO-2026-0006-ended", c = w.cap(ended);
  assert.equal(w.promoteInfo(ended, { captures: [c], base: w.head(ended)?.bundleSha ?? null }).ok, true);
  assert.equal(routeIn(assess(w, ended))?.finding, "PRESENT");
  const visible = (/** @type {string} */ id) => id !== "INFO-2026-0005-hidden";
  const pass = await w.record.auditPass({ after: "", limit: 10, visible });
  assert.equal(ROUTE_FINDING_KEY, "route");
  const mark = w.routes.routeOf("INFO-2026-0001-marked", "information");
  assert.deepEqual(pass.route, {
    tally: { LOOKED_INDETERMINATE: 1, PRESENT: 2, NEVER_LOOKED: 1, notApplicable: 1 },
    marked: [{ bundleId: "INFO-2026-0001-marked", state: "collected", ...mark }],
    markedTotal: 1, markedShown: 1, means: OBSERVATION_MEANS, note: ROUTE_TALLY_NOTE });
  assert.equal(JSON.stringify(pass.route).includes("INFO-2026-0005-hidden"), false, "a bundle the page withholds carries nothing out");
  /* Every key present on a page with none of a kind: NEVER_LOOKED stated, never absent. */
  const fresh = world();
  showable(fresh, "INFO-2026-0001-a");
  assert.deepEqual(routeOn(await fresh.record.auditPass({ after: "", limit: 10, visible: () => true })).tally,
                   { LOOKED_INDETERMINATE: 0, PRESENT: 0, NEVER_LOOKED: 1, notApplicable: 0 });
  assert.deepEqual((await fresh.record.auditPass({ after: "", limit: 10, visible: () => false })).route,
                   { tally: { LOOKED_INDETERMINATE: 0, PRESENT: 0, NEVER_LOOKED: 0, notApplicable: 0 }, marked: [],
                     markedTotal: 0, markedShown: 0, means: OBSERVATION_MEANS, note: ROUTE_TALLY_NOTE });
});

test("R6: the finding never moves ok, clean, withErrors, tally or offenders, and its meanings and note are the fixed ones", async () => {
  const w = world();
  for (const n of [1, 2, 3]) unshowable(w, `INFO-2026-000${n}-x`);
  const before = await w.record.auditPass({ after: "", limit: 10, visible: () => true });
  for (const n of [1, 2, 3]) assess(w, `INFO-2026-000${n}-x`);
  const after = await w.record.auditPass({ after: "", limit: 10, visible: () => true });
  assert.deepEqual([routeOn(before).tally.NEVER_LOOKED, routeOn(after).tally.LOOKED_INDETERMINATE], [3, 3]);
  for (const k of ["ok", "checked", "clean", "withErrors", "tally", "tallyDetail", "offenders", "limit", "cursor"])
    assert.deepEqual(after[k], before[k], k);
  assert.equal(Object.keys(after.tally).some((k) => /route|LOOKED|PRESENT/.test(k)), false, "never inside the tally");
  assert.deepEqual(OBSERVATION_MEANS, {
    NEVER_LOOKED: localize("provenance-routes.index.nobody_looked_at_this_level", "nobody looked at this level for this subject"),
    LOOKED_ABSENT: localize("provenance-routes.index.we_looked_and_it_is_positively", "we looked and it is positively not there"),
    LOOKED_INDETERMINATE: localize("provenance-routes.index.we_looked_and_could_not", "we looked and could not tell"),
    PRESENT: localize("provenance-routes.index.we_looked_and_it_is", "we looked and it is there"),
    partial: localize("provenance-routes.index.we_looked_and_got_part", "we looked and got part of it (SWH's crawl status; CPDF-5's measured 88% case)") });
  assert.equal(Object.isFrozen(OBSERVATION_MEANS), true);
  assert.equal(ROUTE_TALLY_NOTE, localize("provenance-routes.index.these_are_stated_doubts_not", "these are STATED DOUBTS, not conformance errors, and they are deliberately not counted in `tally` or `withErrors`: each names a document whose route cannot be shown, standing where the team put it (DEC-56/DEC-19). `NEVER_LOOKED` is a different fact again — it means no assessment has run, not that anything is wrong."));
  for (const f of /** @type {const} */ (["NEVER_LOOKED", "LOOKED_INDETERMINATE", "PRESENT"]))
    assert.equal(routeFinding("information", f === "NEVER_LOOKED" ? null : /** @type {RouteMark} */ ({ finding: f })).means, OBSERVATION_MEANS[f]);
});

test("R6: the marked list is bounded at 20 in page order, markedTotal and markedShown saying how many", async () => {
  const w = world();
  const ids = Array.from({ length: 23 }, (_, i) => `INFO-2026-${String(i + 1).padStart(4, "0")}-m`);
  for (const id of ids) { unshowable(w, id); assess(w, id); }
  const pass = await w.record.auditPass({ after: "", limit: 50, visible: () => true });
  assert.equal(ROUTE_TALLY_MARKED_MAX, 20);
  assert.deepEqual([routeOn(pass).markedTotal, routeOn(pass).markedShown, routeOn(pass).marked.length], [23, 20, 20]);
  assert.deepEqual(routeOn(pass).marked.map((m) => m.bundleId), ids.slice(0, 20));
  assert.equal(routeOn(pass).tally.LOOKED_INDETERMINATE, 23);
  /* Negative control: under the bound, every marked bundle is shown. */
  const few = await w.record.auditPass({ after: "", limit: 5, visible: () => true });
  assert.deepEqual([routeOn(few).markedTotal, routeOn(few).markedShown], [5, 5]);
});

test("R6: the marks are read over the page's own id range, never the whole table, and kept for the page's ids", async () => {
  const w = world();
  for (const n of [1, 2, 3, 4, 5, 6]) { unshowable(w, `INFO-2026-000${n}-r`); assess(w, `INFO-2026-000${n}-r`); }
  const visible = (/** @type {string} */ id) => id !== "INFO-2026-0003-r";
  const { out, seen } = await marksRead(w, () => w.record.auditPass({ after: "INFO-2026-0001-r", limit: 2, visible }));
  assert.deepEqual(routeOn(out).marked.map((m) => m.bundleId), ["INFO-2026-0002-r", "INFO-2026-0004-r"]);
  assert.deepEqual(seen.map((s) => s.args), [["INFO-2026-0001-r", "INFO-2026-0004-r"]], "one read, bounded by the page's range");
  assert.match(seen[0]?.q ?? "", /m\.bundle_id > \? AND m\.bundle_id <= \?/);
  assert.equal(routeOn(out).markedTotal, 2, "the withheld bundle inside the range rides on nothing");
  const none = await marksRead(w, () => w.record.auditPass({ after: "INFO-2026-0006-r", limit: 2, visible: () => true }));
  assert.deepEqual([none.seen.length, routeOn(none.out).markedTotal], [0, 0]);
});

test("R6: registered once, at start, under `route` by this module: a second registration, or another module asking for the key, is refused", () => {
  const w = world();
  assert.equal(PROVENANCE_ROUTES_MODULE, "provenance-routes");
  const again = w.record.registerAuditFinding("provenance-routes", "route", () => ({}));
  assert.deepEqual([again.ok, reasonOf(again)], [false, "AUDIT_CHECK_DECLARED"]);
  const taken = w.record.registerAuditFinding("someone-else", "route", () => ({}));
  assert.deepEqual([taken.ok, reasonOf(taken), heldByOf(taken)], [false, "AUDIT_CHECK_DECLARED", "provenance-routes"]);
  unshowable(w, "INFO-2026-0001-a");
  assess(w, "INFO-2026-0001-a");
  const before = w.snapshot();
  const page = { bundles: [{ bundleId: "INFO-2026-0001-a", type: "information", state: "collected" }], after: "", last: "INFO-2026-0001-a" };
  assert.equal(w.routes.routeTally(page).markedTotal, 1);
  assert.deepEqual(w.snapshot(), before, "the finding writes nothing");
  /* Malformed pages answer the empty tally, never a throw. */
  for (const p of /** @type {unknown[]} */ ([undefined, {}, { bundles: "x" }, { bundles: [null, 7] }]))
    assert.deepEqual(w.routes.routeTally(/** @type {TallyPage | undefined} */ (p)).tally, { LOOKED_INDETERMINATE: 0, PRESENT: 0, NEVER_LOOKED: 0, notApplicable: 0 });
});
