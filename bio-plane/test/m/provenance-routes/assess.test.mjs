/* provenance-routes: a member's route assessment (R4), and undetermined stated, never rounded (R11). Moved from
   `test/m/provenance/chain-route.test.mjs` and `convert-chain-marker.test.mjs` by N512 (provenance R22, R37's route
   clause), their assertions unchanged. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, V, provDoc, infoMd } from "./fixture.mjs";
import { ROUTE_MARK_NOTE, ROUTE_MARK_CHECKS } from "../../../src/provenance-routes/index.mjs";
import { word } from "../../../src/setup-words/index.mjs";

/** @import { ProvenanceRoutes, AssessAnswer, RebuildAnswer, RowRefusal, DocumentOutcome } from '../../../src/provenance-routes/index.mjs' */
/** @import { PromoteAnswer } from '../../../src/promotion/index.mjs' */
/** @import { Capture } from './fixture.mjs' */

/**
 * What a test reads of a world: its captures, its promotion of an information bundle, and this module's instance.
 * @typedef {Object} World
 * @property {(name: string, text?: string) => Capture & {sha: string}} cap
 * @property {(id: string, options: {captures: Capture[], docs?: unknown[]}) => PromoteAnswer} promoteInfo
 * @property {ProvenanceRoutes} routes
 */
/** A C-34 row's code. @typedef {"ROUTE_MARK_NO_AUTHOR" | "ROUTE_MARK_NO_BUNDLE" | "ROUTE_MARK_NO_SUCH_BUNDLE" | "ROUTE_MARK_NOT_A_DOCUMENT"} RouteCode */
/** An assessment's call, as a test gives it. @typedef {{bundleId?: string, author?: string | null, viewer?: string}} AssessArgs */
/** The assessment's answer where it is not refused, and none where it is.
 *  @param {AssessAnswer} a */
const assessed = (a) => a.ok ? a : undefined;
/** The assessment's refusal, and none where it answered.
 *  @param {AssessAnswer} a @returns {RowRefusal | undefined} */
const refused = (a) => a.ok ? undefined : a;
/** What `.bundleId` reads of an answer, where it gives one. @param {AssessAnswer} a @returns {string | undefined} */
const bundleIdOf = (a) => "bundleId" in a ? a.bundleId : undefined;
/** What `.objectType` reads of an answer, where it gives one. @param {AssessAnswer} a @returns {unknown} */
const objectTypeOf = (a) => "objectType" in a ? a.objectType : undefined;
/** What `.reason` reads of a rebuild's answer, where it gives one. @param {RebuildAnswer} a @returns {unknown} */
const reasonOf = (a) => "reason" in a ? a.reason : undefined;
/** What `.documents` reads of a rebuild's answer, where it gives them.
 *  @param {RebuildAnswer} a @returns {DocumentOutcome[] | undefined} */
const documentsOf = (a) => "documents" in a ? a.documents : undefined;

/** @param {World} w @param {string} id @param {{secondRouted?: boolean}} [options] */
function twoDocs(w, id, { secondRouted = false } = {}) {
  const a = w.cap(`${id}-a`), b = w.cap(`${id}-b`);
  const docs = [provDoc(a), { ...provDoc(b), ...(secondRouted ? {} : { locator: "in hand" }) }];
  assert.equal(w.promoteInfo(id, { captures: [a, b], docs }).ok, true);
  return { a, b };
}

test("R4: a member's route assessment, marked only when it changes, never moving the bundle", () => {
  const w = world({ now: "2026-09-27T03:00:00.123Z" });
  twoDocs(w, "INFO-2026-0001-x");
  const head0 = w.head("INFO-2026-0001-x");
  const files0 = w.record.readImage("INFO-2026-0001-x");
  const r = (/** @type {AssessArgs} */ args) => w.routes.provenanceRouteAssess({ author: V("ruth"), viewer: V("ruth"), ...args });
  const m1 = r({ bundleId: "INFO-2026-0001-x" });
  assert.deepEqual([m1.ok, bundleIdOf(m1), assessed(m1)?.appended], [true, "INFO-2026-0001-x", true]);
  assert.equal(assessed(m1)?.route.finding, "LOOKED_INDETERMINATE");
  assert.equal(assessed(m1)?.route.note, ROUTE_MARK_NOTE);
  assert.deepEqual(assessed(m1)?.documents.map((d) => d.outcome), ["derivable", "undetermined"]);
  assert.ok(assessed(m1)?.documents[1]?.missing?.length, "the undetermined document says what is missing");
  assert.deepEqual([assessed(m1)?.route.stateAt, assessed(m1)?.route.by, assessed(m1)?.route.seq, assessed(m1)?.route.at], ["collected", V("ruth"), 1, "2026-09-27T03:00:00Z"]);
  assert.match(m1.detail, /Its state has NOT moved/);
  assert.deepEqual(w.head("INFO-2026-0001-x"), head0, "state and bytes never move");
  assert.deepEqual(w.record.readImage("INFO-2026-0001-x"), files0);
  const m2 = r({ bundleId: "INFO-2026-0001-x" });
  assert.equal(assessed(m2)?.appended, false, "the same finding appends nothing");
  assert.match(m2.detail, /nothing was appended/);
  assert.equal(w.count("provenance_route_marks"), 1);
  /* A different member finding the same thing appends nothing either: the mark records what was found. */
  assert.equal(assessed(r({ bundleId: "INFO-2026-0001-x", author: V("sam") }))?.appended, false);
  /* Refusals, each with its row. */
  const no = r({ author: "", bundleId: "INFO-2026-0001-x" });
  assert.deepEqual([refused(no)?.reason, refused(no)?.check], ["ROUTE_MARK_NO_AUTHOR", "C-34.1"]);
  const machine = r({ author: "token:member", bundleId: "INFO-2026-0001-x" });
  assert.deepEqual([refused(machine)?.reason, refused(machine)?.check], ["ROUTE_MARK_NO_AUTHOR", "C-34.1"], "REC-158: a machine is nobody's name");
  assert.deepEqual([refused(r({ bundleId: "" }))?.reason, refused(r({ bundleId: "" }))?.check], ["ROUTE_MARK_NO_BUNDLE", "C-34.2"]);
  assert.deepEqual([refused(r({ bundleId: "INFO-2026-0404-x" }))?.reason, refused(r({ bundleId: "INFO-2026-0404-x" }))?.check], ["ROUTE_MARK_NO_SUCH_BUNDLE", "C-34.3"]);
  const unseen = r({ bundleId: "INFO-2026-0001-x", viewer: "stranger" });
  const absent = r({ bundleId: "INFO-2026-0404-x" });
  assert.deepEqual({ ...unseen, bundleId: null }, { ...absent, bundleId: null }, "absent and unseen alike");
  w.inquiry("INQ-2026-0001-q");
  const q = r({ bundleId: "INQ-2026-0001-q" });
  assert.deepEqual([refused(q)?.reason, refused(q)?.check, objectTypeOf(q)], ["ROUTE_MARK_NOT_A_DOCUMENT", "C-34.4", "inquiry"]);
  assert.equal(w.count("provenance_route_marks"), 1, "no refusal appended a mark");
  /* A later assessment that finds the route shown appends PRESENT. */
  const w3 = world();
  twoDocs(w3, "INFO-2026-0003-y", { secondRouted: true });
  const p = w3.routes.provenanceRouteAssess({ bundleId: "INFO-2026-0003-y", author: V("r"), viewer: V("r") });
  assert.deepEqual([assessed(p)?.route.finding, assessed(p)?.route.marked, assessed(p)?.route.note],
                   ["PRESENT", false, word("provenance-routes.note.document_route_assessed")]);
  assert.match(p.detail, /every document in this register can show its route/);
});

test("R4: a document whose chain is already recorded is outcome `recorded`, and its route shows", () => {
  const w = world();
  const cap = w.cap("a");
  const witnessed = [{ who: word("capture-sources.name.internet_archive_wayback"), asserts: "served the replay", evidence: "CDX record",
                       bound: false, via: "archive.org" }];
  const doc = { file: cap.path, locator: "", authority_state: "undetermined", authority_basis: "nothing was established",
                capture: { grade: "C" }, provenance_chain: witnessed };
  assert.equal(w.promoteInfo("INFO-2026-0001-r", { captures: [cap], docs: [doc], pkg: { replay: true } }).ok, true);
  const m = w.routes.provenanceRouteAssess({ bundleId: "INFO-2026-0001-r", author: V("riley"), viewer: V("riley") });
  assert.equal(assessed(m)?.route.finding, "PRESENT");
  assert.deepEqual(assessed(m)?.documents, [{ index: 0, file: cap.path, outcome: "recorded", hops: 1 }]);
});

test("R4, R11: every register state is recorded, never refused, and anything undetermined is LOOKED_INDETERMINATE, never rounded", () => {
  const w = world();
  const c = w.cap("c");
  const mk = (/** @type {string} */ id, /** @type {string | null} */ prov) => w.promotion.promote({ bundleId: id, base: null, snapKey: id, author: "member:alice", replay: true,
    meta: { object_type: "information" }, files: [{ path: "bundle.md", text: infoMd(id) }, { path: c.path, text: c.text },
      ...(prov === null ? [] : [{ path: "data/provenance.json", text: prov }])] });
  /** @type {Array<[string, string | null, string]>} */
  const cases = [["INFO-2026-0001-absent", null, "absent"], ["INFO-2026-0002-unparsable", "{x", "unparsable"],
                 ["INFO-2026-0003-nodocs", JSON.stringify({ nope: 1 }), "no_documents"],
                 ["INFO-2026-0004-empty", JSON.stringify({ documents: [] }), "empty"]];
  for (const [id, prov, state] of cases) {
    assert.equal(mk(id, prov).ok, true, id);
    const m = w.routes.provenanceRouteAssess({ bundleId: id, author: V("r"), viewer: V("r") });
    assert.deepEqual([m.ok, assessed(m)?.route.finding, assessed(m)?.route.register, assessed(m)?.route.marked, assessed(m)?.route.documents], [true, "LOOKED_INDETERMINATE", state, true, 0], id);
  }
  /* One document of three undetermined: the bundle's route is undetermined, the count says how many, the per-document
     list says which. Negative control: all three derivable is PRESENT. */
  const w2 = world();
  const [a, b, d] = [w2.cap("a"), w2.cap("b"), w2.cap("d")];
  assert.equal(w2.promoteInfo("INFO-2026-0001-x", { captures: [a, b, d], docs: [provDoc(a), { ...provDoc(b), locator: "in hand" }, provDoc(d)] }).ok, true);
  const m = w2.routes.provenanceRouteAssess({ bundleId: "INFO-2026-0001-x", author: V("r"), viewer: V("r") });
  assert.deepEqual([assessed(m)?.route.finding, assessed(m)?.route.undetermined, assessed(m)?.route.documents, assessed(m)?.documents.map((x) => x.outcome)],
                   ["LOOKED_INDETERMINATE", 1, 3, ["derivable", "undetermined", "derivable"]]);
  assert.notEqual(assessed(m)?.route.finding, "PRESENT");
  assert.notEqual(assessed(m)?.route.finding, "LOOKED_ABSENT", "a route that cannot be shown is never counted absent");
  assert.equal(w2.promoteInfo("INFO-2026-0002-y", { captures: [w2.cap("e")] }).ok, true);
  assert.equal(assessed(w2.routes.provenanceRouteAssess({ bundleId: "INFO-2026-0002-y", author: V("r"), viewer: V("r") }))?.route.finding, "PRESENT");
  /* The rebuild states the same document undetermined, with its reason, rather than inventing a hop for it. */
  const rb = w2.routes.provenanceChainRebuild({ bundleId: "INFO-2026-0001-x", author: V("r"), viewer: V("r") });
  assert.deepEqual([reasonOf(rb), documentsOf(rb)?.[1]?.outcome], ["EVIDENCE_INSUFFICIENT", "undetermined"]);
  assert.ok(documentsOf(rb)?.[1]?.missing?.length);
});

test("R4, R5: a later PRESENT ends the standing mark, appended after it, the earlier mark still readable", () => {
  const w = world();
  const id = "INFO-2026-0001-x";
  const a = w.cap("a"), b = w.cap("b");
  assert.equal(w.promoteInfo(id, { captures: [a, b], docs: [provDoc(a), { ...provDoc(b), locator: "in hand" }] }).ok, true);
  const m1 = w.routes.provenanceRouteAssess({ bundleId: id, author: V("riley"), viewer: V("riley") });
  assert.deepEqual([assessed(m1)?.route.finding, assessed(m1)?.route.seq], ["LOOKED_INDETERMINATE", 1]);
  assert.deepEqual(w.routes.provenanceRoutesMarked({ viewer: V("x") }).documents.map((d) => d.bundleId), [id]);
  const rev = w.promoteInfo(id, { captures: [a, b], docs: [provDoc(a), provDoc(b)], base: w.head(id)?.bundleSha ?? null });
  assert.equal(rev.ok, true, JSON.stringify(rev));
  const m2 = w.routes.provenanceRouteAssess({ bundleId: id, author: V("sam"), viewer: V("sam") });
  assert.deepEqual([assessed(m2)?.appended, assessed(m2)?.route.finding, assessed(m2)?.route.marked, assessed(m2)?.route.seq], [true, "PRESENT", false, 2]);
  const now = w.routes.routeOf(id, "information");
  assert.deepEqual([now.finding, now.marked, now.seq], ["PRESENT", false, 2]);
  const roster = w.routes.provenanceRoutesMarked({ viewer: V("x") });
  assert.deepEqual([roster.documents.length, roster.cause, roster.census.marked, roster.census.standing],
                   [0, "none_standing", 0, { PRESENT: 1 }]);
  assert.deepEqual(w.rows(`SELECT seq, finding, by FROM provenance_route_marks WHERE bundle_id=? ORDER BY seq`, id).map((r) => ({ ...r })),
                   [{ seq: 1, finding: "LOOKED_INDETERMINATE", by: V("riley") }, { seq: 2, finding: "PRESENT", by: V("sam") }]);
});

test("R4: every C-34 refusal carries its row's check and translation, and every row is reached", () => {
  const w = world();
  w.promoteInfo("INFO-2026-0001-x", { captures: [w.cap("a")] });
  w.inquiry("INQ-2026-0001-q");
  const ask = (/** @type {AssessArgs} */ args) => w.routes.provenanceRouteAssess({ author: V("ruth"), viewer: V("ruth"), bundleId: "INFO-2026-0001-x", ...args });
  /** @type {Array<[RouteCode, AssessAnswer]>} */
  const cases = [
    ["ROUTE_MARK_NO_AUTHOR", ask({ author: "" })],
    ["ROUTE_MARK_NO_AUTHOR", ask({ author: null })],
    ["ROUTE_MARK_NO_AUTHOR", ask({ author: "token:member" })],
    ["ROUTE_MARK_NO_BUNDLE", ask({ bundleId: "" })],
    ["ROUTE_MARK_NO_SUCH_BUNDLE", ask({ bundleId: "INFO-2026-0404-none" })],
    ["ROUTE_MARK_NO_SUCH_BUNDLE", ask({ viewer: "stranger" })],
    ["ROUTE_MARK_NOT_A_DOCUMENT", ask({ bundleId: "INQ-2026-0001-q" })],
  ];
  for (const [code, r] of cases) {
    assert.equal(r.ok, false, code);
    assert.equal(refused(r)?.reason, code);
    assert.equal(refused(r)?.code, code);
    assert.equal(refused(r)?.check, ROUTE_MARK_CHECKS[code].check, code);
    assert.equal(refused(r)?.translation, ROUTE_MARK_CHECKS[code].translation, code);
  }
  /** @type {RouteCode[]} */
  const codes = [...new Set(cases.map(([c]) => c))];
  assert.deepEqual(codes.slice().sort(), Object.keys(ROUTE_MARK_CHECKS).sort(), "every row is reached");
  assert.deepEqual(codes.map((c) => ROUTE_MARK_CHECKS[c].check).sort(), ["C-34.1", "C-34.2", "C-34.3", "C-34.4"]);
  for (const c of codes) {
    const row = ROUTE_MARK_CHECKS[c];
    assert.ok(typeof row.translation === "string" && row.translation.split(/\s+/).length >= 8, c);
    assert.equal(row.translation.includes(c), false, c);
    assert.equal(row.where, "src/provenance-routes/index.mjs provenanceRouteAssess > is-route-mark", `${c}'s where names this module's site`);
  }
  assert.match(String(cases[0]?.[1].detail), /is a named act/);
  assert.match(String(cases[2]?.[1].detail), /is a machine credential/);
  assert.equal(w.count("provenance_route_marks"), 0, "no refusal appended a mark");
});

test("R4: a bundle in a hidden project the founder is not in is refused to the founder as absent (D54), and assessable once the project is discoverable", () => {
  const w = world();
  twoDocs(w, "INFO-2026-0001-h");
  const P = w.project("PROJ-2026-0009-p");   /* hidden: no setting recorded; olive its owner */
  w.fence("INFO-2026-0001-h", P);
  const ask = (/** @type {string} */ viewer) => w.routes.provenanceRouteAssess({ bundleId: "INFO-2026-0001-h", author: V("ruth"), viewer });
  const absent = w.routes.provenanceRouteAssess({ bundleId: "INFO-2026-0404-x", author: V("ruth"), viewer: "admin" });
  for (const founder of ["admin", V("admin")]) {
    const r = ask(founder);
    assert.deepEqual([refused(r)?.reason, refused(r)?.check], ["ROUTE_MARK_NO_SUCH_BUNDLE", "C-34.3"], founder);
    assert.deepEqual({ ...r, bundleId: null }, { ...absent, bundleId: null }, `${founder}: absent and unseen alike`);
  }
  assert.equal(w.count("provenance_route_marks"), 0, "no refusal appended a mark");
  assert.equal(ask(V("olive")).ok, true, "its owner sees it");
  /* Negative control: discoverable, the founder sees it whole (K2409) and the assessment runs. */
  assert.equal(w.membership.projectVisibilitySet({ projectId: P, setting: "discoverable", by: "olive", viewer: V("olive") }).ok, true);
  const seen = ask("admin");
  assert.deepEqual([seen.ok, assessed(seen)?.route.finding], [true, "LOOKED_INDETERMINATE"]);
});
