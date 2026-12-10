/* case-authoring (T39; N806; K2333, K2374, K2377): a member document a case rests on, over the real case-disclosures
   (its R6, R7, R22) and the real case-carriage, whose `documentCopy` (its R16) reads its own record of each document's
   copy as the test writes it (`w.documentCopy`), or is answered in its place where the test says (`w.copies`). R55: `publishCase`
   answers the first refusal of the first step that refuses, so case-disclosures R6's DOCUMENT_COPY_UNDETERMINED,
   DOCUMENT_COPY_PENDING and DOCUMENT_NOT_CLEANABLE reach `op=publish`'s answer exactly as case-disclosures answers them,
   and the act writes nothing (R18), not even the copy's queueing that R16's read makes inside the act's transaction.
   R34's pre-flight answers each `first`. R14: a document carried as its cleaned copy is stated so in `materials:`. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, V } from "./fixture.mjs";
import { CASE_DISCLOSURE_CHECKS } from "../../../src/case-authoring/index.mjs";
import { materialsOf } from "../../../src/case-grammar/index.mjs";
import { COPY_CLEANED_LABEL } from "../../../src/case-carriage/index.mjs";
import { membersOf, itemsOf } from "./read.mjs";
/** @import { World } from "./fixture.mjs" */
/** @import { Ratification } from "../../../src/ratification/index.mjs" */
/** @import { DisclosureCode } from "../../../src/case-disclosures/checks.mjs" */

const DOC = "INFO-2026-0001-a", DOC2 = "INFO-2026-0002-b";
const Q = "INQ-2026-0001-q", Q2 = "INQ-2026-0002-q";
const COPY = "c".repeat(64);
/* `copies` states, each as case-carriage R16 answers it: recorded in its own `document_copies` (`clean`, `copy`,
   `refused`), unrecorded (`pending`: R16 queues it), fetched by this copy (`public`, answered in place of the real read:
   a receipt would make it a Grade B capture needing co-attestation, case-disclosures R2), its own `undetermined`
   answer, or a read that throws (`unread`). */
const REFUSED = { code: "PDF_ENCRYPTED", detail: "the file is encrypted" };
/** Ratification with its pre-flight answering ready, every other member forwarded as `t[p]` reads it, a function bound
 *  to `t`. @param {Ratification} real @returns {Ratification} */
const ratified = (real) => new Proxy(real, { get: (t, p) => {
  if (p === "caseRatifyPreflight") return () => ({ ok: true, ready: true, refusals: [] });
  /** @type {unknown} */
  const v = Reflect.get(t, p);
  return typeof v === "function" ? v.bind(t) : v;
} });

/* Q rests on DOC, Q2 on DOC2, each a member document in the state `copies` gives it (default `clean`). */
/** @param {{readonly [doc: string]: string}} [copies] */
function setup(copies = {}) {
  const w = world({ ratification: ratified });
  w.member("alice");
  /** @type {{[doc: string]: string}} */
  const shas = {};
  for (const ref of [DOC, DOC2]) {
    const state = copies[ref] ?? "clean";
    const sha = w.doc(ref, undefined, { copy: null });
    shas[ref] = sha;
    stateOf(w, sha, state);
  }
  w.finding(Q, [{ target: DOC }]);
  w.finding(Q2, [{ target: DOC2 }]);
  const P = w.project("Team", "alice", [Q, Q2]);
  return { w, P, shas };
}
/** @param {World} w @param {string} sha @param {string} state */
function stateOf(w, sha, state) {
  if (state === "clean") w.documentCopy(sha, "clean");
  else if (state === "copy") w.documentCopy(sha, "copy", { sha256: COPY });
  else if (state === "refused") w.documentCopy(sha, "refused", { refused: REFUSED });
  /* "pending": nothing recorded, so R16 answers pending and queues it */
  else if (state === "public") w.copies.set(sha, { state: "public", copy: null, refused: null });
  else if (state === "undetermined") w.copies.set(sha, { state: "undetermined", copy: null, refused: null });
  else if (state === "unread") w.copies.set(sha, () => { throw new Error("the copies table could not be read"); });
}
/** @param {string} P @param {readonly string[]} targets @param {{readonly [target: string]: string}} [roles] */
const args = (P, targets, roles) => ({ project: P, targets, viewer: V("alice"), author: "alice", scope: "s",
  statement: "It does not cover the amendments.", subjectPosition: "not_sought", subjectJustification: "A public record.",
  biasAcknowledgement: "We read the minutes as the account.", excluded: [], tieAttested: true,
  roles: roles || Object.fromEntries(targets.map((t) => [t, "load_bearing"])) });
const SUPPORTING = { [Q]: "load_bearing", [Q2]: "supporting" };
/** case-grammar R12's rows of the case document op=publish's answer `r` names, by ref: a document missing, or stating
 *  none, throws, as reading it did. @param {World} w @param {unknown} r */
const rowsOf = (w, r) => {
  const doc = w.row(`SELECT text FROM case_documents WHERE case_id=? AND edition=?`, membersOf(r).caseId, membersOf(r).edition);
  if (!doc) throw new TypeError("Cannot read properties of null (reading 'text')");
  const rows = materialsOf(w.fm(doc.text))?.materials;
  if (!rows) throw new TypeError("the case document states no materials");
  return new Map(rows.map((m) => [m.ref, m]));
};
/* the refusal as case-disclosures R22's table holds it: its code, its check and its translation */
/** @param {unknown} r op=publish's answer @param {DisclosureCode} code */
function refused(r, code) {
  const m = membersOf(r);
  assert.equal(m.ok, false, JSON.stringify(r).slice(0, 400));
  assert.deepEqual([m.reason, m.code, m.check, m.translation],
    [code, code, CASE_DISCLOSURE_CHECKS[code].check, CASE_DISCLOSURE_CHECKS[code].translation]);
}
test("R55, R18: a load-bearing member document whose publication copy is still being made — case-disclosures R6's DOCUMENT_COPY_PENDING, naming the document and each load-bearing member — is op=publish's answer exactly and the pre-flight's first (R34); the act writes nothing, R16's queueing taken back with it; a supporting member's only is listed included: false and publishes", () => {
  const { w, P, shas } = setup({ [DOC]: "pending" });
  const before = w.snapshot();
  const pub = w.ca.publishCase(args(P, [Q]));
  refused(pub, "DOCUMENT_COPY_PENDING");
  assert.deepEqual([membersOf(pub).pending, membersOf(pub).document], [[{ target: Q, materials: [{ ref: DOC, sha: shas[DOC] }] }], DOC]);
  assert.deepEqual(w.snapshot(), before, "nothing written: R16's queueing, made inside the act, is taken back with it");
  const pre = w.ca.publishPreflight(args(P, [Q]));
  assert.deepEqual([membersOf(pre).first, membersOf(pre).ready, membersOf(pre).blockers], [membersOf(pub), false, []]);
  assert.deepEqual(w.snapshot(), before);
  /* negative control: only a supporting member reaches it, so it is listed, not carried, and never refused */
  const sup = setup({ [DOC2]: "pending" });
  const ok = sup.w.ca.publishCase(args(sup.P, [Q, Q2], SUPPORTING));
  assert.equal(ok.ok, true, JSON.stringify(ok).slice(0, 400));
  const rows = rowsOf(sup.w, ok);
  assert.deepEqual([rows.get(DOC2)?.sha, rows.get(DOC2)?.included, rows.get(DOC2)?.obscured], [sup.shas[DOC2], false, null]);
  assert.deepEqual([rows.get(DOC)?.included, rows.get(DOC)?.obscured], [true, null]);
  assert.deepEqual(sup.w.rows(`SELECT capture FROM document_copy_queue`), [{ capture: sup.shas[DOC2] }],
    "an act that commits keeps R16's queueing");
});

test("R55, R18: a load-bearing member document doc-clean refused — case-disclosures R6's DOCUMENT_NOT_CLEANABLE, naming the document, each load-bearing member and doc-clean's code — is op=publish's answer exactly and the pre-flight's first (R34), writing nothing; a supporting member's only is listed included: false and publishes", () => {
  const { w, P, shas } = setup({ [DOC]: "refused" });
  const before = w.snapshot();
  const pub = w.ca.publishCase(args(P, [Q]));
  refused(pub, "DOCUMENT_NOT_CLEANABLE");
  assert.deepEqual([membersOf(pub).not_cleanable, membersOf(pub).document],
    [[{ target: Q, materials: [{ ref: DOC, sha: shas[DOC], refused: "PDF_ENCRYPTED" }] }], DOC]);
  assert.deepEqual(w.snapshot(), before, "nothing written");
  const pre = w.ca.publishPreflight(args(P, [Q]));
  assert.deepEqual([membersOf(pre).first, membersOf(pre).ready, membersOf(pre).blockers], [membersOf(pub), false, []]);
  assert.deepEqual(w.snapshot(), before);
  /* negative control: supporting only */
  const sup = setup({ [DOC2]: "refused" });
  const ok = sup.w.ca.publishCase(args(sup.P, [Q, Q2], SUPPORTING));
  assert.equal(ok.ok, true, JSON.stringify(ok).slice(0, 400));
  const rows = rowsOf(sup.w, ok);
  assert.deepEqual([rows.get(DOC2)?.included, rows.get(DOC2)?.obscured], [false, null]);
});

test("R55, R18: a member document whose copy's state cannot be read — R16's undetermined, or a read that throws — is case-disclosures R6's DOCUMENT_COPY_UNDETERMINED, naming the document and the members reaching it, whichever chain reaches it (fail closed): op=publish's answer exactly and the pre-flight's first (R34), writing nothing", () => {
  for (const state of ["undetermined", "unread"]) {
    /** @type {[{readonly [target: string]: string} | undefined, string][]} */
    const chains = [[undefined, Q], [SUPPORTING, Q2]];
    for (const [roles, target] of chains) {
      const ref = target === Q ? DOC : DOC2;
      const { w, P, shas } = setup({ [ref]: state });
      const before = w.snapshot();
      const pub = w.ca.publishCase(args(P, [Q, Q2], roles));
      refused(pub, "DOCUMENT_COPY_UNDETERMINED");
      assert.deepEqual(itemsOf(membersOf(pub).undetermined).map(membersOf).map((u) => [u.ref, u.sha, u.members]), [[ref, shas[ref], [target]]], `${state}, ${target}`);
      assert.equal(typeof membersOf(itemsOf(membersOf(pub).undetermined)[0]).why, "string");
      assert.equal(membersOf(pub).document, ref);
      assert.deepEqual(w.snapshot(), before, "nothing written");
      const pre = w.ca.publishPreflight(args(P, [Q, Q2], roles));
      assert.deepEqual([membersOf(pre).first, membersOf(pre).ready, membersOf(pre).blockers], [membersOf(pub), false, []]);
    }
  }
});

test("R55: case-disclosures R6's document refusals reach op=publish in R6's order — undetermined, then pending, then not cleanable — the first answered and the rest among the pre-flight's blockers (R34); an earlier step's refusal (the bar, R6) comes first with every document refusal among blockers", () => {
  const w = world({ ratification: ratified });
  w.member("alice");
  const D3 = "INFO-2026-0003-c", Q3 = "INQ-2026-0003-q";
  const s1 = w.doc(DOC, undefined, { copy: null }), s2 = w.doc(DOC2, undefined, { copy: null }), s3 = w.doc(D3);
  stateOf(w, s1, "refused");
  stateOf(w, s3, "undetermined");
  w.finding(Q, [{ target: DOC }]); w.finding(Q2, [{ target: DOC2 }]); w.finding(Q3, [{ target: D3 }]);
  const P = w.project("Team", "alice", [Q, Q2, Q3]);
  const pub = w.ca.publishCase(args(P, [Q, Q2, Q3]));
  refused(pub, "DOCUMENT_COPY_UNDETERMINED");
  const pre = w.ca.publishPreflight(args(P, [Q, Q2, Q3]));
  assert.deepEqual(pre.first, pub);
  assert.deepEqual(pre.blockers.map((b) => membersOf(b).reason), ["DOCUMENT_COPY_PENDING", "DOCUMENT_NOT_CLEANABLE"]);
  /* the bar refuses first: every document refusal is a blocker, in R6's order */
  const low = world({ ratification: ratified });
  low.member("alice");
  low.doc(DOC, undefined, { copy: null });
  low.finding(Q, [{ target: DOC }]);
  const LP = low.project("Team", "alice", [Q], { extra: ["required_strength:", "  capture: A"] });
  const early = low.ca.publishPreflight(args(LP, [Q]));
  assert.equal(early.first?.reason, "BELOW_PROJECT_STRENGTH");
  assert.deepEqual(early.blockers.map((b) => membersOf(b).reason), ["DOCUMENT_COPY_PENDING"]);
  assert.equal(low.ca.publishCase(args(LP, [Q])).reason, "BELOW_PROJECT_STRENGTH");
});

test("R14: a member document carried as its cleaned copy is stated so — its materials: row included: false with obscured: {copy, label, marked, kind} (case-grammar R12 since T41; kind as case-carriage R22 hands it, case-grammar R31 since T47), the copy's SHA-256 and case-carriage's COPY_CLEANED_LABEL, its sha the original's — and the document stores it unsigned; a document fetched by this copy (public) or carrying no details (clean) travels whole with obscured null", () => {
  for (const other of ["public", "clean"]) {
    const { w, P, shas } = setup({ [DOC]: "copy", [DOC2]: other });
    const r = w.ca.publishCase(args(P, [Q, Q2]));
    assert.equal(r.ok, true, JSON.stringify(r).slice(0, 400));
    const rows = rowsOf(w, r);
    assert.deepEqual([rows.get(DOC)?.sha, rows.get(DOC)?.included, rows.get(DOC)?.obscured],
      [shas[DOC], false, { copy: COPY, label: COPY_CLEANED_LABEL, marked: true, kind: "document" }]);
    assert.deepEqual([rows.get(DOC2)?.sha, rows.get(DOC2)?.included, rows.get(DOC2)?.obscured], [shas[DOC2], true, null], other);
    assert.equal(w.row(`SELECT sig_armored FROM case_documents WHERE case_id=?`, membersOf(r).caseId)?.sig_armored, null, "stored unsigned");
  }
});
