/* divide (R23–R26): a question declared two questions, every leg re-homed on children that supersede it, the parent and
   every child landing together. And the machine fence on the acts that restructure (R30). */
import test from "node:test";
import assert from "node:assert/strict";
import { world, V, MACHINE, inquiryMd } from "./fixture.mjs";
import { localize } from "../../../src/setup-words/index.mjs";
/** @import { Inquiry, ActRefusal } from "../../../src/inquiry/index.mjs" */
/** @import { FrontValue, FrontList } from "../../../src/record-grammar/frontmatter.mjs" */
/** @import { WorldOptions } from "./fixture.mjs" */

/** `v`, which reading a member of would throw on if missing; a missing one fails here.
 *  @template T @param {T | null | undefined} v @returns {T} */
const present = (v) => { if (v === null || v === undefined) assert.fail("missing"); return v; };
/** Member `name` of a frontmatter value, as reading it answers; a missing value fails here, where reading it would throw.
 *  @param {FrontValue | undefined} v @param {string} name @returns {FrontValue | undefined} */
const at = (v, name) => {
  if (v === null || v === undefined) assert.fail(`no value to read ${name} of`);
  return typeof v === "object" && !Array.isArray(v) ? v[name] : undefined;
};
/** A frontmatter value read as a list; anything else fails here, where a list's method would throw on it.
 *  @param {FrontValue | undefined} v @returns {FrontList} */
const list = (v) => { if (!Array.isArray(v)) assert.fail(`not a list: ${JSON.stringify(v)}`); return v; };
/** An act's answer the test reads as a refusal; an acceptance fails here, where the test's reads of it would not hold.
 *  @template {{ok: true}} A @param {A | ActRefusal} r @returns {ActRefusal} */
const refused = (r) => { if (r.ok === true) assert.fail("accepted, not refused"); return r; };

const A = "INFO-2026-0001-a", B = "INFO-2026-0002-b";
const P = "INQ-2026-0001-p", C1 = "INQ-2026-0002-a", C2 = "INQ-2026-0003-b";
const kids = (a = [0], b = [1]) => [{ id: C1, question: "First half?", legs: a }, { id: C2, question: "Second half?", legs: b }];
/** @param {WorldOptions} [opts] */
function setup(opts = {}) {
  const w = world(opts); w.doc(A); w.doc(B);
  w.inquiry(P, { legs: [{ target: A }, { target: B, role: "cuts_against" }] });
  return w;
}
/** @param {{k: Inquiry}} w @param {object} [extra] */
const div = (w, extra = {}) => w.k.divide({ target: P, reason: "two questions", children: kids(), viewer: "admin", author: V("alice"), ...extra });

test("R23 R30 refusals in order, each writing nothing: a machine or empty author first (C-32.7)", () => {
  /** @type {Set<unknown>} */
  const caseMembers = new Set();
  const w = setup({ caseMembers });
  const sha = present(w.record.head(P)).bundleSha;
  const m = div(w, { author: MACHINE });
  assert.equal(m.reason, "MACHINE_CANNOT_DIVIDE"); assert.equal(refused(m).check, "C-32.7"); assert.ok(refused(m).translation);
  assert.equal(div(w, { author: "" }).reason, "MACHINE_CANNOT_DIVIDE");
  assert.equal(div(w, { reason: " " }).reason, "NO_REASON");
  assert.equal(div(w, { reason: "x".repeat(501) }).reason, "BAD_REASON");
  assert.equal(div(w, { target: "" }).reason, "NO_TARGET");
  assert.equal(div(w, { target: "INQ-2026-0099-x" }).reason, "NO_SUCH_BUNDLE");
  assert.equal(div(w, { viewer: null }).reason, "NO_SUCH_BUNDLE", "invisible answers as absent");
  assert.equal(div(w, { target: A }).reason, "NOT_AN_INQUIRY");
  caseMembers.add(P);
  assert.equal(div(w).reason, "PUBLISHED_CANNOT_DIVIDE");
  caseMembers.delete(P);
  w.inquiry("INQ-2026-0009-u", { legs: [{ target: P }] });
  assert.equal(div(w).reason, "CITED", "a confirmed live leg rests on it");
  w.promote("INQ-2026-0009-u", present(w.text("INQ-2026-0009-u")).replace("status: confirmed", "status: severed"));
  assert.equal(div(w, { children: kids().slice(0, 1) }).reason, "TOO_FEW_CHILDREN");
  assert.equal(div(w, { children: [{ ...kids()[0], id: "nope" }, kids()[1]] }).reason, "BAD_CHILD_ID");
  assert.equal(div(w, { children: [kids()[0], { ...kids()[1], id: C1 }] }).reason, "BAD_CHILD_ID", "repeated");
  assert.equal(div(w, { children: [kids()[0], { ...kids()[1], id: P }] }).reason, "BAD_CHILD_ID", "the parent");
  w.inquiry(C2);
  assert.equal(div(w).reason, "CHILD_EXISTS");
  w.record.purge({ bundleId: C2 });
  assert.equal(div(w, { children: [kids()[0], { ...kids()[1], question: "" }] }).reason, "NO_CHILD_QUESTION");
  assert.equal(div(w, { children: [kids()[0], { ...kids()[1], question: 'a "q"' }] }).reason, "BAD_CHILD_QUESTION");
  assert.equal(div(w, { children: kids([0], []) }).reason, "NO_APPORTIONMENT", "a child given none");
  const orphan = div(w, { children: kids([0], [0]) });
  assert.equal(orphan.reason, "NO_APPORTIONMENT"); assert.equal(refused(orphan).cuts_against_orphans, 1, "orphans that cut against are counted");
  assert.equal(div(w, { children: kids([0], [7]) }).reason, "BAD_APPORTIONMENT");
  assert.equal(present(w.record.head(P)).bundleSha, sha, "nothing moved");
});

test("R23 the producing group undetermined, and CHILD_REFUSED when a child's document fails the grammar", () => {
  /* no recorded group, and a parent document written before documents named one (its bytes edited as a legacy store holds them) */
  const w = setup();
  /* the test's own stand-in for the producing group, which it sets to none */
  /** @type {{value: string | null}} */
  const groupRef = w.groupRef;
  groupRef.value = null;
  w.st.sql.exec(`UPDATE files SET content = replace(content, 'group: test-group' || char(10), '') WHERE bundle_id=? AND path='bundle.md'`, P);
  const g = w.k.divide({ target: P, reason: "two", children: kids(), viewer: "admin", author: V("alice") });
  assert.equal(g.reason, "GROUP_UNDETERMINED"); assert.equal(refused(g).check, "C-64.1"); assert.equal(w.record.head(C1), null);
  /* a leg the children would carry that the grammar refuses: a resolution grade with no subject */
  const w3 = world(); w3.doc(A); w3.doc(B);
  w3.inquiry(P, { legs: [{ target: A }, { target: B }] });
  w3.promote(P, present(w3.text(P)).replace("    role: supports\n", "    role: supports\n    grade: B\n    grade_axis: connection\n    grade_source: resolution\n"), undefined, { replay: true });
  const cr = w3.k.divide({ target: P, reason: "two", children: kids(), viewer: "admin", author: V("alice") });
  assert.equal(cr.reason, "CHILD_REFUSED"); assert.ok(refused(cr).findings.length);
  assert.equal(w3.record.head(C1), null);
  /* an entry requirement the children would fail (inquiry-grammar R1): a surfacing the copied bytes cannot carry */
  const w4 = world(); w4.doc(A); w4.doc(B);
  assert.equal(w4.promote(P, inquiryMd(P, { legs: [{ target: A }, { target: B }] }).replace("surfaced_by: human", "surfaced_by: robot"),
    null, { replay: true }).ok, true, "a replayed creation is held verbatim");
  const er = w4.k.divide({ target: P, reason: "two", children: kids(), viewer: "admin", author: V("alice") });
  assert.equal(er.reason, "CHILD_REFUSED", JSON.stringify(er).slice(0, 300));
  assert.ok(refused(er).findings.some((/** @type {{check: string, detail: string}} */ x) => x.check === "C-2.8" && x.detail
    === localize("inquiry-grammar.grammar.surfaced_by_surfaced_by_is_p", "who surfaced this inquiry is '{surfaced_by}', which is not one of: agent, human", { surfaced_by: "robot" })));
  assert.deepEqual([w4.record.head(C1), at(w4.fm(P), "current_state")], [null, "open"], "nothing moved");
});

test("R24 R25 R34 the parent moves to divided with where every leg went; each child open, titled, carrying its legs, disclosing parent and siblings", () => {
  const w = setup(); w.listen();
  const r = div(w);
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 400));
  const pf = w.fm(P);
  assert.equal(at(pf, "current_state"), "divided"); assert.equal(at(pf, "prior_state"), "open");
  assert.deepEqual([at(at(pf, "division"), "reason"), at(at(pf, "division"), "apportioned_by"), at(at(pf, "division"), "into")], ["two questions", V("alice"), [C1, C2]]);
  assert.deepEqual(list(at(pf, "division_apportionment")).map((x) => [at(x, "ord"), at(x, "target"), at(x, "role"), at(x, "to")]),
    [[0, A, "supports", C1], [1, B, "cuts_against", C2]], "every leg, including the one that cuts against (R34)");
  /** @type {[string, string, string][]} each child, the leg it carries and its sibling */
  const homes = [[C1, A, C2], [C2, B, C1]];
  for (const [id, leg, sib] of homes) {
    const f = w.fm(id);
    assert.equal(at(f, "current_state"), "open"); assert.equal(at(f, "title"), id === C1 ? "First half?" : "Second half?");
    assert.deepEqual(list(at(f, "basis")).map((l) => at(l, "target")), [leg]);
    assert.ok(list(at(f, "references")).some((x) => at(x, "rel") === "supersedes" && at(x, "target") === P && at(x, "reason") === "two questions"));
    assert.ok(list(at(f, "references")).some((x) => at(x, "rel") === "cites" && at(x, "target") === leg));
    assert.equal(at(f, "division_parent"), P); assert.deepEqual(at(f, "division_siblings"), [sib]);
    assert.equal(at(f, "conclusion"), ""); assert.equal(at(f, "disposition_reason"), "");
  }
  assert.equal(at(list(at(w.fm(C2), "basis"))[0], "role"), "cuts_against");
  assert.deepEqual(r.children.map((/** @type {{id: unknown}} */ c) => c.id), [C1, C2]);
  assert.deepEqual(r.apportionment.map((/** @type {{to: unknown}} */ a) => a.to), [[C1], [C2]]);
  assert.equal(r.cuts_against, 1);
  assert.equal(present(r.reevaluation).source, "supersession"); assert.deepEqual(w.raisedCalls.map((c) => [c.target, c.cause]), [[P, "supersession"]]);
  assert.deepEqual(w.k.supersededBy(P), [C1, C2]);
});

test("R26 the parent and every child land together or none does", () => {
  const w = setup();
  const sha = present(w.record.head(P)).bundleSha;
  /* the second child's creation is refused inside the act (its id is taken between the pre-flight and the write) */
  const realPromote = w.promotion.promote.bind(w.promotion);
  w.promotion.promote = (pkg) => (pkg !== null && typeof pkg === "object" && "bundleId" in pkg && pkg.bundleId === C2 ? { ok: false, reason: "OVERSIZE_INLINE", detail: "too big" } : realPromote(pkg));
  const r = div(w);
  w.promotion.promote = realPromote;
  assert.equal(r.ok, false); assert.equal(r.reason, "OVERSIZE_INLINE"); assert.equal(r.child, C2);
  assert.equal(present(w.record.head(P)).bundleSha, sha, "the parent rolled back");
  assert.equal(at(w.fm(P), "current_state"), "open");
  assert.equal(w.record.head(C1), null, "the first child rolled back");
  assert.equal(r.created, undefined, "no partial answer");
});

test("R42 R25 a division carries the listener's own failures as reevaluation.listeners_failed; a listener that throws is named and the division stands", () => {
  const w = setup();
  w.k.onRaised("reevaluation", (/** @type {{target: unknown, cause: unknown}} */ { target, cause }) => ({ raised: [{ bundle_id: "DEP", ord: 0, target, cause }], listeners_failed: ["intent"] }));
  const r = div(w);
  assert.equal(r.ok, true);
  assert.deepEqual(r.reevaluation, { source: "supersession", since: r.at, raised: [{ bundle_id: "DEP", ord: 0, target: P, cause: "supersession" }],
                                     listeners_failed: ["intent"] });
  const w2 = setup();
  w2.k.onRaised("reevaluation", () => { throw new Error("boom"); });
  const t = div(w2);
  assert.equal(t.ok, true); assert.equal(at(w2.fm(P), "current_state"), "divided");
  assert.deepEqual(present(t.reevaluation).listeners_failed, ["reevaluation"]); assert.deepEqual(present(t.reevaluation).raised, []);
});

test("R24 each child carries its legs verbatim: a leg naming a passage names the same passage on the child and rests on it there (N360)", () => {
  const w = world(); const [capA] = w.doc(A); w.doc(B);
  /* a passage of A: a content row other than the whole document, written as content's own row would be */
  const PASSAGE = "e".repeat(64);
  w.st.sql.exec(`INSERT INTO content (content_id, capture_sha, bundle_id, extent_kind, extent, ref, minted_by, at, stale)
                 VALUES (?, ?, ?, 'pdf-page', '{"kind":"pdf-page","page":0}', 'p. 1', 'plane', 't', 0)`, PASSAGE, capA, A);
  const parent = inquiryMd(P, { legs: [{ target: A, content_id: PASSAGE, note: "the first page" }, { target: B, role: "cuts_against" }] })
    .replace("    role: cuts_against\n", "    role: cuts_against\n    grade: C\n    grade_axis: connection\n    grade_source: hunch\n"
      + "    author: member:alice\n    date: 2026-09-27\n");
  assert.equal(w.promote(P, parent).ok, true);
  const parentLeg = (/** @type {number} */ ord) => present(w.row(`SELECT content_id FROM inquiry_basis WHERE bundle_id=? AND ord=?`, P, ord)).content_id;
  assert.equal(parentLeg(0), PASSAGE);
  const r = div(w);
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 400));
  /* the child's leg is the parent's, field for field, the passage among them */
  assert.deepEqual(at(w.fm(C1), "basis"), [list(at(w.fm(P), "basis"))[0]]);
  assert.deepEqual(at(w.fm(C2), "basis"), [list(at(w.fm(P), "basis"))[1]]);
  assert.equal(at(list(at(w.fm(C1), "basis"))[0], "content_id"), PASSAGE);
  /* and the projection rests the child's leg on the parent leg's passage, not on the whole document */
  assert.equal(present(w.row(`SELECT content_id FROM inquiry_basis WHERE bundle_id=? AND ord=0`, C1)).content_id, PASSAGE);
  assert.equal(present(w.row(`SELECT content_id FROM inquiry_basis WHERE bundle_id=? AND ord=0`, C2)).content_id, parentLeg(1));
  /* the leg's lines are the parent's bytes */
  const lines = (/** @type {string} */ id) => present(w.text(id)).split("\n");
  const legOf = (/** @type {string} */ id, /** @type {string} */ t) => { const ls = lines(id); const i = ls.indexOf(`  - target: ${t}`, ls.indexOf("basis:"));
    const out = [ls[i]]; for (let j = i + 1; /^ {4}\S/.test(String(ls[j])); j++) out.push(ls[j]); return out; };
  assert.deepEqual(legOf(C1, A), legOf(P, A)); assert.deepEqual(legOf(C2, B), legOf(P, B));
});

test("R24 R34 R8 R85 a grouped question divides: a child given each of its groups whole carries them verbatim; a child given part of a group carries no partition", () => {
  const w = world(); w.doc(A); w.doc(B); const Cx = "INFO-2026-0003-c", Dx = "INFO-2026-0004-d"; w.doc(Cx); w.doc(Dx);
  w.inquiry(P, { legs: [{ target: A }, { target: B, role: "cuts_against" }, { target: Cx }, { target: Dx }] });
  /* R85: the leg that cuts against is in no ground */
  const g = w.k.ground({ target: P, grounds: [{ ground: "g1", legs: [0, 3] }, { ground: "g2", legs: [2] }], viewer: "admin", author: V("alice") });
  assert.equal(g.ok, true, JSON.stringify(g).slice(0, 300));
  w.clock.now = "2026-09-29T00:00:00Z";
  const r = w.k.divide({ target: P, reason: "two questions", viewer: "admin", author: V("bob"),
    children: [{ id: C1, question: "First half?", legs: [0, 1, 3] }, { id: C2, question: "Second half?", legs: [0, 2] }] });
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 600));
  const pf = w.fm(P), f1 = w.fm(C1), f2 = w.fm(C2);
  /* C1 holds all of g1: the group, its legs' labels and its row (who asserted it, when) travel unchanged */
  assert.deepEqual(at(f1, "basis"), [list(at(pf, "basis"))[0], list(at(pf, "basis"))[1], list(at(pf, "basis"))[3]]);
  assert.deepEqual(at(f1, "grounds"), [list(at(pf, "grounds"))[0]]);
  assert.deepEqual(list(at(f1, "grounds")).map((x) => [at(x, "ground"), at(x, "asserted_by"), at(x, "at")]), [["g1", V("alice"), "2026-09-28T01:00:00Z"]]);
  assert.equal(at(list(at(f1, "basis"))[1], "role"), "cuts_against", "the leg that cuts against travels with the part it was apportioned to (R34)");
  assert.equal(at(list(at(f1, "basis"))[1], "ground"), undefined, "and names no ground (R85)");
  /* C2 holds part of g1: no assertion about the part is made for anyone, so the child is ungrouped (its weakest leg) */
  assert.equal(at(f2, "grounds"), undefined);
  assert.ok(list(at(f2, "basis")).every((l) => at(l, "ground") === undefined));
  assert.deepEqual(list(at(f2, "basis")).map((l) => at(l, "target")), [A, Cx]);
  assert.deepEqual(w.rows(`SELECT ground FROM inquiry_basis WHERE bundle_id=? ORDER BY ord`, C1).map((x) => x.ground), ["g1", null, "g1"]);
  assert.deepEqual(w.rows(`SELECT ground FROM inquiry_basis WHERE bundle_id=? ORDER BY ord`, C2).map((x) => x.ground), [null, null]);
});
