/* citation R25 (T52-21; W11, C-K5; amends R4, R15, R19, R23): on a question `sever` and `reinstate` act on ONE passage,
   named by its part as `cite` names it; the other passages of the same document keep their status and role, and the
   document's references entry is severed exactly when none of its passages is live. At the module's interface, over the
   real `inquiry`'s `restsOnLive`. */
import test from "node:test";
import assert from "node:assert/strict";
import { world, V } from "./fixture.mjs";
import { CITE_CHECKS, DECLARED_OPS } from "../../../src/citation/index.mjs";
/** @import { CitationWorld } from "./fixture.mjs" */
/** @import { MoveAnswer, CiteAnswer, ExtentBag, CitationRefused } from "../../../src/citation/index.mjs" */
/** @import { FrontMap } from "../../../src/record-grammar/frontmatter.mjs" */

const ANN = { viewer: V("ann"), owner: "o", author: "member:ann", identity: V("ann") };
const DOC = "INFO-2026-0001-doc", Q = "INQ-2026-0001-q";
/** @type {ExtentBag} */
const P2 = { extent_kind: "pdf-page", extent_page: "0" };
/** @type {ExtentBag} */
const P3 = { extent_kind: "pdf-page", extent_page: "1" };
/** The acts a call names by a value. @type {("sever" | "reinstate")[]} */
const ACTS = ["sever", "reinstate"];

/* The entries of a list in `id`'s frontmatter (`references`, `basis`), each a map; a document without them fails. */
/** @param {CitationWorld} w @param {string} id @param {string} key @returns {FrontMap[]} */
function listIn(w, id, key) {
  const fm = w.fm(id);
  if (!fm) return assert.fail(`${id} has no frontmatter`);
  const list = fm[key];
  if (!Array.isArray(list)) return assert.fail(`${id}'s ${key} is not a list`);
  return list.map((e) => (e !== null && typeof e === "object" && !Array.isArray(e) ? e : assert.fail(`${id}'s ${key} holds a non-map`)));
}
/* The booted inquiry (the world is made with `{inquiry: true}`). */
/** @param {CitationWorld} w */
function inquiryOf(w) {
  const inq = w.inquiryModule;
  if (!inq) return assert.fail("the world has no booted inquiry");
  return inq;
}
/* An answer's `reason`, as reading the member reads it (none where the answer carries none). */
/** @param {MoveAnswer | CiteAnswer} r */
const reasonOf = (r) => ("reason" in r ? r.reason : undefined);

/** @param {[string, string]} [roles] */
async function setup(roles = ["supports", "cuts_against"]) {
  const w = world({ inquiry: true });
  w.info(DOC);
  w.inquiry(Q);
  const h = await w.select([DOC]);
  for (const { extent, role } of [{ extent: P2, role: roles[0] }, { extent: P3, role: roles[1] }]) {
    const c = w.cit.cite({ project: Q, handle: h, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, role, extent });
    assert.equal(c.ok, true, JSON.stringify(c).slice(0, 300));
  }
  return { w, h };
}
/** @param {CitationWorld} w */
const legs = (w) => listIn(w, Q, "basis").map((l) => [l.extent_page, l.role, l.status ?? null]);
/** @param {CitationWorld} w */
const entry = (w) => listIn(w, Q, "references").find((e) => e.target === DOC);
/** @param {CitationWorld} w */
const rests = (w) => [...new Set(inquiryOf(w).restsOnLive(DOC).confirmed.map((l) => l.bundle_id))];

test("R25: severing one passage by its part leaves the other leg live and the document still resting; reinstating it with a role changes only that leg", async () => {
  const { w, h } = await setup();
  const s = w.cit.sever({ project: Q, handle: h, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, reason: "it does not say that", extent: P3 });
  assert.equal(s.ok, true, JSON.stringify(s).slice(0, 300));
  assert.deepEqual(legs(w), [[0, "supports", null], [1, "cuts_against", "severed"]]);
  assert.equal(entry(w)?.status, "confirmed", "paragraph 2 still rests");
  assert.deepEqual(rests(w), [Q]);
  const r = w.cit.reinstate({ project: Q, handle: h, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, reason: "wrong side", extent: P3, role: "supports" });
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 300));
  assert.deepEqual(legs(w), [[0, "supports", null], [1, "supports", null]]);
  assert.equal(entry(w)?.status, "confirmed");
  /* the leg itself is never deleted: both stay, with their parts */
  assert.equal(listIn(w, Q, "basis").length, 2);
});

test("R25, control: severing both passages severs the document's entry, reinstating one makes it confirmed again", async () => {
  const { w, h } = await setup();
  for (const extent of [P2, P3]) assert.equal(w.cit.sever({ project: Q, handle: h, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, reason: "cut", extent }).ok, true);
  assert.equal(entry(w)?.status, "severed");
  assert.deepEqual(rests(w), []);
  assert.equal(reasonOf(w.cit.cite({ project: Q, handle: h, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, role: "supports", extent: { extent_kind: "pdf-page", extent_page: "5" } })), "SEVERED_EDGE");
  assert.equal(w.cit.reinstate({ project: Q, handle: h, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, reason: "back", extent: P2 }).ok, true);
  assert.equal(entry(w)?.status, "confirmed");
  assert.deepEqual(legs(w), [[0, "supports", null], [1, "cuts_against", "severed"]]);
});

test("R25: two legs and no part named answers WHICH_PASSAGE naming each part, writing nothing; a part no leg holds, or a leg not in the source state, is NOT_CITED / NOT_SEVERED", async () => {
  const { w, h } = await setup();
  const before = w.md(Q);
  for (const act of ACTS) {
    const answer = w.cit[act]({ project: Q, handle: h, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, reason: "x" });
    assert.ok("passages" in answer, JSON.stringify(answer).slice(0, 300));
    /* WHICH_PASSAGE is this module's own refusal; the answer's kind also admits a write's refusal, whose members are
       open, so the answer that names passages is read as the module's refusal. */
    const r = /** @type {CitationRefused} */ (answer);
    assert.deepEqual([r.ok, r.reason, r.check, r.offenders], [false, "WHICH_PASSAGE", CITE_CHECKS.WHICH_PASSAGE.check, [DOC]]);
    assert.deepEqual(r.passages?.[DOC]?.map((p) => p.extent_page), [0, 1]);
  }
  assert.equal(reasonOf(w.cit.sever({ project: Q, handle: h, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, reason: "x", extent: { extent_kind: "pdf-page", extent_page: "6" } })), "NOT_CITED");
  assert.equal(reasonOf(w.cit.reinstate({ project: Q, handle: h, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, reason: "x", extent: P3 })), "NOT_SEVERED");
  assert.equal(w.md(Q), before, "nothing written");
  assert.equal(w.cit.sever({ project: Q, handle: h, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, reason: "x", extent: P3 }).ok, true);
  assert.equal(reasonOf(w.cit.sever({ project: Q, handle: h, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, reason: "again", extent: P3 })), "NOT_CITED");
});

test("R25, control: a one-leg document with no part named behaves as R15 states; its leg is severed and, reinstated, as cited", async () => {
  const w = world({ inquiry: true });
  w.info(DOC);
  w.inquiry(Q);
  const h = await w.select([DOC]);
  assert.equal(w.cit.cite({ project: Q, handle: h, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, role: "supports" }).ok, true);
  const basis = JSON.stringify(listIn(w, Q, "basis"));
  assert.equal(w.cit.sever({ project: Q, handle: h, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, reason: "cut" }).ok, true);
  assert.equal(entry(w)?.status, "severed");
  assert.equal(listIn(w, Q, "basis")[0]?.status, "severed", "the leg carries its own status while severed (K5407)");
  assert.deepEqual(rests(w), []);
  assert.equal(w.cit.reinstate({ project: Q, handle: h, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, reason: "back" }).ok, true);
  assert.equal(JSON.stringify(listIn(w, Q, "basis")), basis, "reinstated, the status line is gone and the leg is as cited");
});

test("R25: a part on a call naming several documents is EXTENT_ON_MANY; an unknown part field is refused by name; the declaration accepts the part's fields", async () => {
  const { w } = await setup();
  w.info("INFO-2026-0002-doc");
  const both = await w.select([DOC, "INFO-2026-0002-doc"]);
  assert.equal(reasonOf(w.cit.sever({ project: Q, handle: both, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, reason: "x", extent: P2 })), "EXTENT_ON_MANY");
  const one = await w.select([DOC]);
  assert.equal(reasonOf(w.cit.sever({ project: Q, handle: one, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, reason: "x", extent: { extent_nope: "1" } })), "UNKNOWN_EXTENT_FIELD");
  for (const op of ACTS) for (const f of ["content_id", "extent_page"]) assert.ok(DECLARED_OPS[op].fields.accepts.includes(f), `${op} accepts ${f}`);
});

test("R25, control: the project arm is unchanged — its edge is the document", async () => {
  const w = world({ inquiry: true });
  w.info(DOC);
  const p = w.project();
  const h = await w.select([DOC]);
  w.cit.cite({ project: p, handle: h, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity });
  const s = w.cit.sever({ project: p, handle: h, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, reason: "x" });
  assert.ok("severed" in s, JSON.stringify(s).slice(0, 300));
  assert.deepEqual([s.ok, s.severed], [true, [DOC]]);
  assert.equal(listIn(w, p, "references").find((e) => e.target === DOC)?.status, "severed");
});
