/* Converts `bio-plane/test/caseobject.test.mjs`, public-read's share only: R4 — `publishedmanifest`'s `production`
   string and its `cases[].project_id` and `caseMembers` fields (ord, bundle_id, version_sha, role), through the
   public read with no credential (the old suite's blocks 1 and 2). The rest of that suite (the schema's NOT NULL
   constraint, the design document parse, the publishing act) belongs to other modules.
   The old suite published and ratified a case through a whole Worker and read it back off `op=publishedmanifest`;
   here the same facts are rebuilt on public-read's world through publication's commits as ratification makes them
   (w.prepare, w.signCase, w.signFinding), and read through this module's op and through the door's
   `publishedmanifest` arm over the published store's stub. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, stubOf } from "./fixture.mjs";
import { publicReadDoorOp } from "../../../src/public-read/door.mjs";
import { localize } from "../../../src/setup-words/index.mjs";
/** @import { DoorHelpers, DoorAnswer } from "../../../src/public-read/door.mjs" */
/** A test world. @typedef {ReturnType<typeof world>} World */

const F = "INQ-2026-0001", G = "INQ-2026-0002";

/** @param {unknown} o @param {number} [status] */
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });
/** What spreading `v` into an object copies: an object's own members, a string's characters by index, nothing of any
 *  other value. @param {unknown} v @returns {object} */
const spreadOf = (v) => (typeof v === "string" ? { ...v.split("") } : v && typeof v === "object" ? v : {});
/** @type {DoorHelpers} */
const helpers = {
  json,
  requiredArgument: (op, argument, shape) => ({ reason: "REQUIRED_ARGUMENT_MISSING", op, argument, shape }),
  storeSilent: (op) => json({ ok: false, reason: "STORE_DID_NOT_ANSWER", op }, 502),
  storeRefusal: /** @param {DoorAnswer & {status?: number}} out */ (out) => json({ ok: false, ...spreadOf(out.result) }, out.status || 409),
  doAnswer: async (res) => {
    /** @type {unknown} */
    let out = null; try { out = await (await res).json(); } catch { out = null; }
    return out && typeof out === "object" && "ok" in out && out.ok === true ? { answered: true, result: "result" in out ? out.result : undefined } : { answered: false };
  },
};
/** An answer's object, read member by member. @typedef {{readonly [key: string]: unknown}} Fields */
/** @param {unknown} v @returns {v is Fields} */
const isFields = (v) => !!v && typeof v === "object";
/** @param {unknown} v @returns {v is readonly unknown[]} */
const isList = (v) => Array.isArray(v);
/** `v`'s members, as reading one of `v` reads them: a TypeError on null or undefined, none on any other value.
 *  @param {unknown} v @returns {Fields} */
const rec = (v) => {
  if (v === null || v === undefined) throw new TypeError(`cannot read a member of ${v}`);
  return isFields(v) ? v : {};
};
/** `v` as a list; as calling a list's method on anything else, a TypeError. @param {unknown} v @returns {readonly unknown[]} */
const list = (v) => {
  if (!isList(v)) throw new TypeError("not a list");
  return v;
};
/* The public read as a stranger meets it: no credential, the envelope kept. */
/** @param {World} w */
const publicIndex = async (w) => {
  const res = await publicReadDoorOp("publishedmanifest", new URL("https://plane/api/?op=publishedmanifest"), {},
                                     stubOf(w), helpers);
  /* as reading a member of nothing, a TypeError where the door answered null */
  if (!res) throw new TypeError("the door answered null for op=publishedmanifest");
  /** @type {unknown} */
  const body = await res.json();
  return { status: res.status, body };
};

/* The production sentence is held by the product (its nulls and its one join instruction are all in it). */
/** @param {unknown} p */
function assertProduction(p) {
  assert.equal(typeof p, "string");
  assert.equal(p, localize("public-read.index.a_case_is_a_production", "DEC-72: a case is a PRODUCTION OF A PROJECT, and the standard of evidence it was held to is that project's, told to the publishing act at the time it was made. Where `project_id` is null NO PROJECT IS RECORDED as this case's publisher — the case was published before this model, and an absent owner is not a claim that it had none, it is this record saying it does not know. Where a member's `role` is null NOBODY DESIGNATED that member load-bearing or supporting, so nothing here says whether the case rests on it: a designation is authored by the publisher and is never derived, so the record will not supply one it was not given. Where `version_sha` is null the member was rostered without a version being pinned, and the finding it names may have moved since. None of the three is a gap in this answer; each is a state of the record. Where a case edition's `bar` is null NO STANDARD OF EVIDENCE IS RECORDED for it, and that is NOT a bar of zero: the edition predates the case carrying its own bar, or none was ever declared, and a case that cleared no declared standard says so. AND THE JOIN BETWEEN `caseMembers` AND `published` IS `version_sha` TO `bundle_sha`, NEVER EDITION TO EDITION: `caseMembers.edition` is the CASE's edition and `published.edition` is the FINDING's own, and since the artifact flip a member of a case's edition 2 may be at its own edition 1. A join on the two numbers does not fail — it silently drops the members the pin exists to name."));
}

/* CASE-2026-0001 edition 1: F load-bearing and G supporting, both pinned, owned by the project; F published. */
function publishedCase() {
  const w = world();
  w.member("ruth"); w.member("olive");
  const proj = w.project("Parks", "ruth");
  w.inquiry(F); w.inquiry(G);
  const pinF = w.head(F), pinG = w.head(G);
  const roles = [{ target: F, version_sha: pinF, role: "load_bearing" }, { target: G, version_sha: pinG, role: "supporting" }];
  w.prepare("CASE-2026-0001", 1, { project: proj, roles });
  assert.equal(w.signCase("CASE-2026-0001", 1, { project: proj, signer: "ruth",
    roster: roles.map(/** @param {{target: string, version_sha: unknown, role: string}} r */ (r) => ({ bundle_id: r.target, version_sha: r.version_sha, role: r.role })) }).ok, true);
  assert.equal(w.signFinding(F, { signer: "ruth" }).ok, true);
  return { w, proj, pinF, pinG };
}

test("R4 (caseobject) publishedmanifest answers on an empty record, with cases and caseMembers lists and the production sentence", async () => {
  const w = world();
  const m = w.read("publishedmanifest");
  assert.deepEqual([m.ok, m.scope, m.cases, m.caseMembers], [true, "published", [], []]);
  assertProduction(m.production);
  const r = await publicIndex(w);
  assert.equal(r.status, 200);
  assert.equal(rec(r.body).ok, true);
  assert.deepEqual([Array.isArray(rec(rec(r.body).result).cases), Array.isArray(rec(rec(r.body).result).caseMembers)], [true, true]);
  assert.equal(rec(rec(r.body).result).production, m.production);
});

test("R4 (caseobject) a published case's row names its owning project_id, and each member row carries ord, bundle_id, the pinned version_sha and the authored role", async () => {
  const { w, proj, pinF, pinG } = publishedCase();
  const m = w.read("publishedmanifest");
  assertProduction(m.production);
  assert.deepEqual(m.cases.map(/** @param {Fields} c */ (c) => [c.case_id, c.edition, c.project_id]), [["CASE-2026-0001", 1, proj]]);
  assert.equal("project_id" in m.cases[0], true);
  /* every member of the roster, in its order, with exactly these fields */
  assert.deepEqual(m.caseMembers, [
    { case_id: "CASE-2026-0001", edition: 1, ord: 0, bundle_id: F, version_sha: pinF, role: "load_bearing" },
    { case_id: "CASE-2026-0001", edition: 1, ord: 1, bundle_id: G, version_sha: pinG, role: "supporting" }]);
  /* the pin is the hash the member was published at: the join is version_sha to bundle_sha */
  const pubF = m.published.find(/** @param {Fields} p */ (p) => p.bundle_id === F);
  assert.equal(pubF.bundle_sha, m.caseMembers[0].version_sha);
  /* G is declared and not yet ratified: in caseMembers, not in published */
  assert.equal(m.published.some(/** @param {Fields} p */ (p) => p.bundle_id === G), false);
  /* the same through the door, with no credential, envelope wrapped */
  const r = await publicIndex(w);
  assert.equal(r.status, 200);
  assert.deepEqual([rec(r.body).ok, list(rec(rec(r.body).result).cases).map((c) => rec(c).project_id), rec(rec(r.body).result).caseMembers],
                   [true, [proj], m.caseMembers]);
  assert.equal(rec(rec(r.body).result).production, m.production);
  assert.deepEqual(w.pr.publishedManifest(), m);
});

test("R4 (caseobject) the nulls production describes arrive as nulls: a case with no cases row keeps its place with project_id null, an undesignated role and an unpinned version are null", () => {
  const w = world();
  w.member("ruth");
  const proj = w.project("Parks", "ruth");
  w.inquiry(F); w.inquiry(G);
  const pinF = w.head(F);
  w.prepare("CASE-2026-0002", 1, { project: proj, roles: [{ target: F, version_sha: pinF }, { target: G, version_sha: "none" }] });
  /* a roster row with no role, and one with neither role nor pin, as a pre-CASE-2/-3 store holds them */
  assert.equal(w.signCase("CASE-2026-0002", 1, { project: proj, signer: "ruth",
    roster: [{ bundle_id: F, version_sha: pinF }, { bundle_id: G }] }).ok, true);
  /* a store migrated from before DEC-72 holds a published case with no `cases` row */
  w.st.sql.exec(`DELETE FROM cases WHERE case_id='CASE-2026-0002'`);
  const m = w.read("publishedmanifest");
  assert.deepEqual(m.cases.map(/** @param {Fields} c */ (c) => [c.case_id, c.edition, "project_id" in c, c.project_id]),
                   [["CASE-2026-0002", 1, true, null]]);
  assert.deepEqual(m.caseMembers.map(/** @param {Fields} x */ (x) => [x.ord, x.bundle_id, x.version_sha, x.role]),
                   [[0, F, pinF, null], [1, G, null, null]]);
  assertProduction(m.production);
});
