/* case-authoring G29 (fix round 6; B-15; K4598; R16 amended, R86): the case document's `case_citations:` rows carry every
   document the case's findings rest on, each with its full capture sha. They were only the project's own `cites` edges, and a
   case prepared from a question holds one edge, to the question (`no_bytes`), so the evidence behind the finding was never a
   row, and the ceremony (screens-publish R13: one line "per piece of evidence they rest on") had nothing to sign but that row.
   Why the tests missed it: seam4.test.mjs (screens-publish) hand-writes `citations`; nothing prepared a case from a question
   that cites a document and read the rows back. These tests prepare through the real `publish` and read the stored document. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, sha } from "./fixture.mjs";
import { canonicalJson } from "../../../src/record-grammar/index.mjs";
import { signedCitations } from "../../../src/case-grammar/index.mjs";
import { findingFactsRefusal } from "../../../src/ratification/finding.mjs";
import { membersOf } from "./read.mjs";
/** @import { World } from "./fixture.mjs" */
/** @import { FrontValue, FrontList } from "../../../src/record-grammar/frontmatter.mjs" */

const DOC = "INFO-2026-0001-a", DOC2 = "INFO-2026-0002-b", DOC3 = "INFO-2026-0003-c";
const Q = "INQ-2026-0001-q", Q2 = "INQ-2026-0002-q";

/** The bundle's head: a bundle the record does not hold throws, as reading its head did. @param {World} w @param {string} id */
const headOf = (w, id) => {
  const head = w.record.head(id);
  if (!head) throw new TypeError("Cannot read properties of null (reading 'bundleSha')");
  return head.bundleSha;
};
const setup = () => { const w = world(); w.member("alice"); return w; };
/** The stored text of the case document op=publish's answer `r` names: a document missing, or holding no text, throws,
 *  as reading it did. @param {World} w @param {unknown} r @returns {string} */
const bodyOf = (w, r) => {
  const text = w.row(`SELECT text FROM case_documents WHERE case_id=? AND edition=?`, membersOf(r).caseId, membersOf(r).edition)?.text;
  if (typeof text !== "string") throw new TypeError("Cannot read properties of null (reading 'text')");
  return text;
};
/** Its front matter's `case_citations`. @param {World} w @param {unknown} r */
const rowsOf = (w, r) => w.fm(bodyOf(w, r)).case_citations;
/** A front-matter value as a list, as calling a list's method on it reads it: anything else throws.
 *  @param {FrontValue | undefined} v @returns {FrontList} */
const listOf = (v) => {
  if (!Array.isArray(v)) throw new TypeError(`${String(v)} is not a list`);
  return v;
};
/** A member as `v.key` reads it: a TypeError, as the language throws, for null or undefined; else the member a
 *  front-matter map holds, and nothing for any other value. @param {FrontValue | undefined} v @param {string} key */
const fieldOf = (v, key) => {
  if (v === null || v === undefined) throw new TypeError(`Cannot read properties of ${v} (reading '${key}')`);
  return typeof v === "object" && !Array.isArray(v) ? v[key] : undefined;
};

test("G29 R16 R86 (the walker's case): a case prepared from a question that cites a document passage — the real publish — signs a row for the document with its full capture sha, beside the question's own", () => {
  const w = setup();
  const a = w.doc(DOC);
  w.finding(Q, [{ target: DOC }]);
  const r = membersOf(w.publish(w.project("Team", "alice", [Q]), "alice", [Q]));
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 300));
  const want = [{ target: Q, version: "no_bytes", capture: null }, { target: DOC, version: "only_capture", capture: a, bundle_sha: headOf(w, DOC) }];
  assert.deepEqual(rowsOf(w, r), want, "the stored document");
  assert.deepEqual(r.case_citations, want, "the answer says what the document says");
  /* what `casedocument` answers as `citations.rows` is read from these bytes */
  const signed = signedCitations(bodyOf(w, r));
  assert.equal(signed.state, "signed");
  assert.deepEqual(listOf(signed.rows).map((x) => [fieldOf(x, "target"), fieldOf(x, "capture") === "null" ? null : fieldOf(x, "capture")]), [[Q, null], [DOC, a]]);
  assert.match(a, /^[0-9a-f]{64}$/);
  assert.ok(bodyOf(w, r).includes(`- ${DOC}: `) && bodyOf(w, r).includes(a), "the body prints the evidence line with the sha");
});

test("G29 R86: a passage names its capture: of a document holding two captures, the row is pinned to the one the finding's leg names", () => {
  const w = setup();
  const a = w.doc(DOC);
  const reg = w.row(`SELECT * FROM register WHERE capture_sha=?`, a);
  if (!reg) throw new TypeError("Cannot convert undefined or null to object");
  const b = sha("another capture of the document");
  const cols = Object.keys(reg);
  w.st.sql.exec(`INSERT INTO register (${cols.join(",")}) VALUES (${cols.map(() => "?").join(",")})`,
    ...cols.map((c) => (c === "capture_sha" ? b : reg[c])));
  const cid = sha("passage of DOC");
  w.st.sql.exec(`INSERT INTO content (content_id, capture_sha, bundle_id, extent_kind, extent, ref, minted_by, at, stale)
                 VALUES (?, ?, ?, 'doc-para', ?, 'paragraph 1', 'plane', '2026-01-01', 0)`, cid, a, DOC, canonicalJson({ kind: "doc-para", para: 1 }));
  w.finding(Q, [{ target: DOC, content_id: cid }]);
  const r = membersOf(w.publish(w.project("Team", "alice", [Q]), "alice", [Q]));
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 300));
  assert.deepEqual(listOf(rowsOf(w, r)).filter((x) => fieldOf(x, "target") === DOC), [{ target: DOC, version: "pinned", capture: a, bundle_sha: headOf(w, DOC) }]);
});

test("G29 R86: every document the findings rest on, either role and through every member, once each, in the order the members and legs give them", () => {
  const w = setup();
  const a = w.doc(DOC), b = w.doc(DOC2), c = w.doc(DOC3);
  w.finding(Q, [{ target: DOC }, { target: DOC2 }]);
  w.finding(Q2, [{ target: DOC2 }, { target: DOC3 }]);
  const r = membersOf(w.publish(w.project("Team", "alice", [Q, Q2]), "alice", [Q, Q2], { roles: { [Q]: "load_bearing", [Q2]: "supporting" } }));
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 300));
  assert.deepEqual(listOf(rowsOf(w, r)).map((x) => [fieldOf(x, "target"), fieldOf(x, "capture")]),
    [[Q, null], [Q2, null], [DOC, a], [DOC2, b], [DOC3, c]]);
});

test("G29 R86 (control): a document the project also cites keeps its own row, not a second; a finding resting only on another finding adds none", () => {
  const w = setup();
  const a = w.doc(DOC);
  w.finding(Q, [{ target: DOC }]);
  const r = membersOf(w.publish(w.project("Team", "alice", [Q, { target: DOC, extent_capture: a }]), "alice", [Q]));
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 300));
  assert.deepEqual(rowsOf(w, r), [{ target: Q, version: "no_bytes", capture: null }, { target: DOC, version: "pinned", capture: a, bundle_sha: headOf(w, DOC) }]);
  /* one level deep: a finding resting on another finding names that finding's evidence in neither row nor capture */
  const w2 = setup();
  w2.doc(DOC);
  w2.finding(Q2, [{ target: DOC }]);
  w2.finding(Q, [{ target: Q2 }]);
  const r2 = membersOf(w2.publish(w2.project("Team", "alice", [Q]), "alice", [Q]));
  assert.equal(r2.ok, true, JSON.stringify(r2).slice(0, 300));
  assert.deepEqual(rowsOf(w2, r2), [{ target: Q, version: "no_bytes", capture: null }]);
});

/* K4609 (R16, R86): ratification verifies an evidence signature over `ratifyStatement(id, sha)` only when `sha` is the
   document bundle's head (R4's `RATIFY_STALE`), and a capture's sha is not that head, so every document row also carries
   `bundle_sha`, the head as of the prepare act. */

test("K4609 R16 R86: through the real publish, every document row — the project's own edge and a resting document — carries bundle_sha equal to the head read after the prepare; the question's row carries none", () => {
  const w = setup();
  const a = w.doc(DOC), b = w.doc(DOC2);
  w.finding(Q, [{ target: DOC2 }]);
  const r = membersOf(w.publish(w.project("Team", "alice", [Q, { target: DOC, extent_capture: a }]), "alice", [Q]));
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 300));
  const want = [{ target: Q, version: "no_bytes", capture: null },
    { target: DOC, version: "pinned", capture: a, bundle_sha: headOf(w, DOC) },
    { target: DOC2, version: "only_capture", capture: b, bundle_sha: headOf(w, DOC2) }];
  assert.match(headOf(w, DOC), /^[0-9a-f]{64}$/);
  assert.notEqual(headOf(w, DOC), a, "a capture's sha is not the head");
  assert.deepEqual(r.case_citations, want, "the answer");
  assert.deepEqual(rowsOf(w, r), want, "the stored document");
  assert.deepEqual(listOf(signedCitations(bodyOf(w, r)).rows).map((x) => [fieldOf(x, "target"), fieldOf(x, "bundle_sha")]),
    [[Q, undefined], [DOC, headOf(w, DOC)], [DOC2, headOf(w, DOC2)]], "what casedocument answers as citations.rows");
  const body = bodyOf(w, r);
  assert.ok(body.slice(body.indexOf("## Citations")).includes(headOf(w, DOC2)), "the body's Citations section states it");
});

test("K4609 R86: an undetermined row (several captures named, no sha) carries bundle_sha all the same", () => {
  const w = setup();
  w.doc(DOC);
  const reg = w.row(`SELECT * FROM register WHERE bundle_id=?`, DOC);
  if (!reg) throw new TypeError("Cannot convert undefined or null to object");
  const cols = Object.keys(reg);
  w.st.sql.exec(`INSERT INTO register (${cols.join(",")}) VALUES (${cols.map(() => "?").join(",")})`,
    ...cols.map((c) => (c === "capture_sha" ? sha("a second capture") : reg[c])));
  w.doc(DOC2);
  w.finding(Q, [{ target: DOC2 }]);
  const r = membersOf(w.publish(w.project("Team", "alice", [Q, DOC]), "alice", [Q]));
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 300));
  assert.deepEqual(listOf(rowsOf(w, r)).filter((x) => fieldOf(x, "target") === DOC),
    [{ target: DOC, version: "undetermined", capture: null, bundle_sha: headOf(w, DOC) }]);
});

test("K4609 R86 (seam, real ratification): the head a row carries is the sha ratification's gate facts hold, so a signature over ratifyStatement(row.target, row.bundle_sha) is not RATIFY_STALE; a capture's sha is", () => {
  const w = setup();
  const a = w.doc(DOC);
  w.finding(Q, [{ target: DOC }]);
  const r = membersOf(w.publish(w.project("Team", "alice", [Q]), "alice", [Q]));
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 300));
  const row = listOf(rowsOf(w, r)).find((x) => fieldOf(x, "target") === DOC);
  /* the row's head, as the signature is taken over it: a row without one throws */
  const head = fieldOf(row, "bundle_sha");
  if (typeof head !== "string") throw new TypeError("the row carries no bundle_sha");
  const facts = w.ratification.gateFacts(DOC, "member:alice");
  assert.equal(facts.ok, true);
  assert.equal(findingFactsRefusal(facts, { bundleId: DOC, expectedSha: head }), null);
  assert.equal(findingFactsRefusal(facts, { bundleId: DOC, expectedSha: a })?.body.reason, "RATIFY_STALE", "control: the capture's sha is stale");
});
