/* case-disclosures (DEC-112 (3)(4)(5), DEC-119; DEC-96 item 4): what a case carries — the method it is signed under
   (R5), every document and observation its findings reach with what this copy holds whole (R6) and who attests it
   (R7), the terms (R8), off-the-record material presentable like any other (R9) with its attesting member stated at
   their level (R10), a chain stopping at another group's finding (R12), each reached finding's grading facts and
   passages (R15), no case-level strength (R19) and nothing composed (R20). At this module's interface:
   `materialsJudged`, `disclosureBlocks`, `findingFacts`, `methodOf`, `carriesBodyLines`. Ported from case-authoring's
   `carries` and `rests` arms (N529). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, V, T0, sha } from "./fixture.mjs";
import { CASE_DISCLOSURE_CHECKS, carriesBodyLines, chainsOf, materialHeld, materialRows } from "../../../src/case-disclosures/index.mjs";
import { GRADING_METHOD_VERSION, DEPTH_BOUND, recomputePair } from "../../../src/strength/index.mjs";
import { CATALOG_VERSION } from "../../../src/promotion/index.mjs";
import { canonicalJson } from "../../../src/record-grammar/index.mjs";
import { contentIdFor } from "../../../src/content/index.mjs";
import { CASE_DOCUMENT_FORMAT, extractedTextOf, materialBlockLines, methodBlockLines, materialsOf, methodOf, GRADING_FACT_FIELDS,
         gradingFactsLines, passagesLines, gradingFactsOf, passagesOf } from "../../../src/case-grammar/index.mjs";
import { word, localize } from "../../../src/setup-words/index.mjs";
import { factUnavailable } from "../promotion/fixtures.mjs";
import { gradingFactsUnread } from "../strength/fixtures.mjs";
/** @import { Cell } from "./fixture.mjs" */
/** @import { RefusalHead, AttributionRead, MaterialsRefusal } from "../../../src/case-disclosures/index.mjs" */
/** @import { BadCompleteness } from "../../../src/case-disclosures/accepted.mjs" */
/** @import { ChainWalk } from "../../../src/case-disclosures/materials.mjs" */
/** @import { DisclosureCode } from "../../../src/case-disclosures/checks.mjs" */
/** A test world. @typedef {ReturnType<typeof world>} World */
/** What `blocks` is handed beside the world and the members. @typedef {{attributionOf?: ReadonlyMap<Cell, AttributionRead>,
 *  project?: string, supporting?: readonly string[]}} BlocksOptions */

const DOC = "INFO-2026-0001-a", DOC2 = "INFO-2026-0002-b";
const Q = "INQ-2026-0001-q", Q2 = "INQ-2026-0002-q", Q3 = "INQ-2026-0003-q";
const CO_ATTESTED = { attestations: [{ kind: "rfc3161", service: "tsa.example", file: "snapshots/timestamp-abc.tsr",
                                       sha256: "d".repeat(64) }],
                      co_archive: { service: "archive.example", locator: "https://archive.example/web/x" } };
const AT = "2026-09-28T01:00:00Z";
/** A read the test makes only of an answer it expects; any other value fails it, as the read would have.
 *  @template T @param {T | null | undefined} v @returns {T} */
function held(v) {
  assert.ok(v !== null && v !== undefined, "an answer is held");
  return v;
}
/** A member of a service these tests do not script: asked, it fails. @returns {never} */
const unasked = () => { throw new Error("not asked here"); };
/** A value handed to a provider whose stated kind does not yet take it, read as it is: its kind left unstated until the
 *  provider takes what the test hands it (ARCH: a conversion leaves unstated what a provider cannot yet take). @param v */
const unstated = (v) => v;
/** The two axes a pair is graded on. @type {("capture" | "connection")[]} */
const AXES = ["capture", "connection"];
/** C-120.8's members and materials, read from the first refusal, which is C-120.8.
 *  @param {readonly MaterialsRefusal[]} refusals */
function notPresentableOf(refusals) {
  const r = refusals[0];
  assert.ok(r && "not_presentable" in r, "C-120.8 first");
  return r.not_presentable;
}
/* A case document's front matter of `lines`, at the format that requires the DEC-112 blocks. */
/** @param {World} w @param {readonly string[]} lines */
const fmOf = (w, lines) => w.fm(["---", `format: ${CASE_DOCUMENT_FORMAT}`, ...lines, "---", ""].join("\n"));
/** @param {string} bundle */
const textSha = (bundle) => sha(held(canonicalJson([{ extent: { kind: "doc-para", para: 1 }, ref: "paragraph 1",
                                                 text: `the text of ${bundle}` }])));
/** @param {World} w @param {string} capture @param {string} [text] */
const account = (w, capture, text = "I saved it myself.") => w.st.sql.exec(`INSERT INTO capture_accounts (capture_sha, seq,
  by, text, signature, key_b64, at) VALUES (?, 1, 'alice', ?, 'SIG-of-alice-7f3', 'AAAA', ?)`, capture, text, "2026-09-27T12:00:00Z");
/** A refusal of the C-120 family, with its row's check and translation.
 *  @param {Readonly<RefusalHead<DisclosureCode>> | BadCompleteness | undefined} r @param {DisclosureCode} code */
function refused(r, code) {
  assert.equal(r?.ok, false, JSON.stringify(r).slice(0, 400));
  assert.ok(r && "check" in r, "a refusal of the family names its check");
  assert.deepEqual([r.reason, r.code, r.check, r.translation],
    [code, code, CASE_DISCLOSURE_CHECKS[code].check, CASE_DISCLOSURE_CHECKS[code].translation]);
}
/** @returns {World} */
function setup() { const w = world(); for (const m of ["alice", "bo"]) w.member(m); return w; }
/** @param {World} w @param {readonly string[]} members @param {readonly string[]} [supporting] @param {string} [viewer] */
const judged = (w, members, supporting = [], viewer = V("alice")) => w.cd.materialsJudged(w.prepared(members), w.roles(members, supporting), viewer);
/* What `publishCase` asks after its last refusal, in its order: R4's sources, then the blocks. */
/** @param {World} w @param {readonly string[]} members @param {BlocksOptions} [options] */
function blocks(w, members, { attributionOf = new Map(/** @type {[Cell, AttributionRead][]} none */ ([])), project = "PROJ-x", supporting = [] } = {}) {
  const reached = judged(w, members, supporting);
  const docs = reached.materials.filter((m) => m.kind === "document").map((m) => m.sha);
  assert.ok(docs.every((s) => typeof s === "string"), "each document's capture is named");
  const withheld = w.cd.withheldOf(w.cd.sourcesStated(docs, V("alice")));
  return { reached, withheld, out: w.cd.disclosureBlocks({ reached, withheld, attributionOf, project, author: "alice", at: AT }) };
}

test("R5: methodOf answers strength's GRADING_METHOD_VERSION and promotion's CATALOG_VERSION at the call, which case-grammar's methodBlockLines and carriesBodyLines write inside the signed bytes", () => {
  const w = world();
  const m = w.cd.methodOf();
  assert.deepEqual(m, { grading: GRADING_METHOD_VERSION, checks: CATALOG_VERSION });
  const fm = fmOf(w, methodBlockLines(m));
  assert.deepEqual(methodOf(fm), m);
  const body = carriesBodyLines(m, { rows: [], attestations: [] }, "g").join("\n");
  assert.ok(body.includes(word("case-disclosures.grade_case_reached", { method: GRADING_METHOD_VERSION, method_2: CATALOG_VERSION })));
  const none = localize("case-disclosures.document.not_stated_bracketed", "(not stated)");
  assert.ok(carriesBodyLines(null, { rows: [] }, null).join("\n").includes(word("case-disclosures.grade_case_reached", { method: none, method_2: none })));
});

test("R6, R7: materialsJudged lists every document a member's chain reaches with what this copy holds — bytes and extracted text, its fingerprint — included when whole; material only a supporting member reaches, not held whole, is listed included: false and never refused", () => {
  const w = setup();
  const a = w.doc(DOC, CO_ATTESTED, { receipt: true }), b = w.doc(DOC2, {}, { indexed: false });
  w.finding(Q, [{ target: DOC }]);
  w.finding(Q2, [{ target: DOC2 }]);
  const r = judged(w, [Q, Q2], [Q2]);
  assert.deepEqual(r.refusals, []);
  assert.deepEqual(r.materials.map((m) => [m.ref, m.kind, m.sha, m.members, m.rests_under, m.included, m.held]), [
    [DOC, "document", a, [Q], "load_bearing", true, { bytes: true, text: true, text_sha: textSha(DOC), whole: true, missing: [] }],
    [DOC2, "document", b, [Q2], "supporting", false, { bytes: true, text: false, text_sha: null, whole: false, missing: ["extracted_text"] }]]);
  assert.deepEqual([r.refs, r.findings], [[], [{ id: Q, member: Q }, { id: Q2, member: Q2 }]]);
  const { out } = blocks(w, [Q, Q2], { supporting: [Q2] });
  assert.deepEqual(out.materials.rows, [
    { ref: DOC, kind: "document", sha: a, text_sha: textSha(DOC), origin: `https://example.org/${DOC}`,
      archived_copy: "https://archive.example/web/x", included: true, rests_under: "load_bearing", title: `Document ${DOC}`, obscured: null },
    { ref: DOC2, kind: "document", sha: b, text_sha: null, origin: null, archived_copy: null, included: false, rests_under: "supporting",
      title: `Document ${DOC2}`, obscured: null }]);
  /* read back through case-grammar's one reader */
  const fm = fmOf(w, materialBlockLines({ materials: out.materials.rows, attestations: out.materials.attestations }));
  assert.deepEqual(held(materialsOf(fm)).materials, out.materials.rows);
  const body = carriesBodyLines(w.cd.methodOf(), out.materials, out.group).join("\n");
  assert.ok(body.includes(word("case-disclosures.case_carries")));
  /** @param {string} ref */
  const line = (ref) => body.split("\n").find((l) => l.startsWith(`- ${ref}, `));
  assert.ok(line(DOC2)?.includes(`fingerprint ${b}: ${word("case-disclosures.included_fingerprint_origin")}`));
  assert.ok(line(DOC)?.includes(`fingerprint ${a}: ${word("case-disclosures.travels_whole_case")}`));
  assert.ok(line(DOC)?.includes(localize("case-disclosures.document.a_load_bearing", "a load-bearing")));
});

test("R6 (C-120.8): a load-bearing member resting on material not held whole — text not indexed, indexed in part, a unit cut, or its bytes gone — is RELIED_ON_NOT_PRESENTABLE, naming each member and material and what it lacks; it writes nothing", () => {
  /** @type {[string, string[], (w: World, c: string) => void][]} */
  const spoilt = [
    ["not indexed", ["extracted_text"], () => {}],
    ["partial", ["extracted_text"], (w, c) => w.indexText(c, DOC2, [{ text: "half" }], "partial")],
    ["a unit cut", ["extracted_text"], (w, c) => w.indexText(c, DOC2, [{ text: "cut", truncated: true }])],
    ["bytes gone", ["bytes"], (w, c) => { w.indexText(c, DOC2); w.st.sql.exec(`DELETE FROM files WHERE bundle_id=? AND path='snapshots/c0.txt'`, DOC2); }],
  ];
  for (const [why, lacks, spoil] of spoilt) {
    const w = setup();
    w.doc(DOC);
    const c = w.doc(DOC2, {}, { indexed: false });
    spoil(w, c);
    w.finding(Q, [{ target: DOC }, { target: DOC2 }]);
    const before = w.snapshot();
    const r = judged(w, [Q]);
    assert.equal(r.refusals.length, 1, why);
    refused(r.refusals[0], "RELIED_ON_NOT_PRESENTABLE");
    assert.deepEqual(notPresentableOf(r.refusals), [{ target: Q, materials: [{ ref: DOC2, kind: "document", sha: c, missing: lacks }] }], why);
    assert.deepEqual(w.snapshot(), before, `${why}: nothing written`);
  }
  /* negative control: the same material under a supporting member only */
  const w = setup(); w.doc(DOC); w.doc(DOC2, {}, { indexed: false });
  w.finding(Q, [{ target: DOC }]); w.finding(Q2, [{ target: DOC2 }]);
  assert.deepEqual(judged(w, [Q, Q2], [Q2]).refusals, []);
  refused(judged(w, [Q2]).refusals[0], "RELIED_ON_NOT_PRESENTABLE");
});

test("R8: a chain reaches what its legs target, through inquiry legs, to strength's depth bound and no further, as the viewer sees the record; findings lists every inquiry reached, members first", () => {
  const w = setup();
  w.doc(DOC);
  const c = w.doc(DOC2, {}, { indexed: false });
  w.finding(Q3, [{ target: DOC2 }]);
  w.finding(Q2, [{ target: Q3 }]);
  w.finding(Q, [{ target: DOC }, { target: Q2 }]);
  const r = judged(w, [Q]);
  assert.deepEqual(held(notPresentableOf(r.refusals)[0]).materials.map((m) => m.sha), [c], "two inquiries down");
  assert.deepEqual(r.findings, [{ id: Q, member: Q }, { id: Q2, member: Q }, { id: Q3, member: Q }]);
  assert.equal(DEPTH_BOUND, 6);
  const ids = Array.from({ length: DEPTH_BOUND + 1 }, (_, i) => `INQ-2026-01${String(i).padStart(2, "0")}-d`);
  /** @param {number} n */
  const deep = (n) => {
    const x = setup(); x.doc(DOC); x.doc(DOC2, {}, { indexed: false });
    x.finding(held(ids[n]), [{ target: DOC2 }]);
    for (let i = n - 1; i >= 0; i--) x.finding(held(ids[i]), [{ target: DOC }, { target: held(ids[i + 1]) }]);
    return judged(x, [held(ids[0])]);
  };
  assert.deepEqual(deep(DEPTH_BOUND).refusals, [], `the document ${DEPTH_BOUND + 1} inquiries down is past the bound`);
  refused(deep(DEPTH_BOUND - 1).refusals[0], "RELIED_ON_NOT_PRESENTABLE");
  /* a target the viewer may not see is not followed and not listed */
  const h = setup();
  h.doc(DOC);
  const H = h.project("Hidden", "bo", []);
  h.finding(Q, [{ target: DOC }]);
  h.st.sql.exec(`UPDATE bundles SET project=? WHERE bundle_id=?`, H, DOC);
  assert.deepEqual(judged(h, [Q], [], V("bo")).materials.map((m) => m.ref), [DOC], "bo sees H's document");
  assert.deepEqual(judged(h, [Q], [], V("alice")).materials, [], "alice does not: not followed, not listed (R17)");
  void T0;
});

test("R7: material_attestations states, per material, the attesting member's signed accounts at their named level, its co-attestation (timestamp and co-archive), the project's register row, and the group's own row signed 'case'; no table is added", () => {
  const w = setup();
  const a = w.doc(DOC, CO_ATTESTED, { receipt: true });
  account(w, a);
  w.finding(Q, [{ target: DOC }]);
  const tables = w.rows(`SELECT name FROM sqlite_master WHERE type='table'`).length;
  const before = w.snapshot();
  const { out } = blocks(w, [Q], { project: "PROJ-team" });
  const reg = held(w.row(`SELECT bundle_id, registered FROM register WHERE capture_sha=?`, a));
  const ts = w.cd.captureFacts(a).timestamp_at;
  assert.deepEqual(out.materials.attestations, [
    { ref: DOC, by_kind: "member", by: "alice", level: "name", at: "2026-09-27T12:00:00Z", signature: "SIG-of-alice-7f3", recorded_in: null },
    ...(ts ? [{ ref: DOC, by_kind: "co_attestation", by: "timestamp", level: null, at: ts, signature: null, recorded_in: null }] : []),
    { ref: DOC, by_kind: "co_attestation", by: "https://archive.example/web/x", level: null, at: null, signature: null, recorded_in: null },
    { ref: DOC, by_kind: "project", by: "PROJ-team", level: null, at: reg.registered, signature: null, recorded_in: reg.bundle_id },
    { ref: DOC, by_kind: "group", by: "test-group", level: null, at: AT, signature: "case", recorded_in: null }]);
  assert.equal(out.group, "test-group");
  assert.equal(w.rows(`SELECT name FROM sqlite_master WHERE type='table'`).length, tables, "no new table");
  assert.deepEqual(w.snapshot(), before, "nothing written");
  const body = carriesBodyLines(w.cd.methodOf(), out.materials, out.group).join("\n");
  /** @param {string} attester */
  const attested = (attester) => localize("case-disclosures.document.attested_by", "  - Attested: {attester}.", { attester });
  for (const s of [attested(word("case-disclosures.vouches_signing_case", { group: "test-group" })),
                   attested(word("case-disclosures.record_holds_registered", { by: "PROJ-team", at: reg.registered, recorded_in: reg.bundle_id })),
                   attested(word("case-disclosures.third_party_archive", { by: "https://archive.example/web/x" })),
                   attested(["alice", word("case-disclosures.credited_level_chose", { level: "name" }),
                             localize("case-disclosures.document.attested_on", "on {at}", { at: "2026-09-27T12:00:00Z" }),
                             word("case-disclosures.with_their_signature")].join(", "))])
    assert.ok(body.includes(s), s);
  /* no producing group: the group row names none, and the words say "the group" */
  const g = world({ deps: { promotion: { fact: () => factUnavailable() } } });
  g.member("alice"); g.doc(DOC); g.finding(Q, [{ target: DOC }]);
  const og = blocks(g, [Q]).out;
  assert.deepEqual([og.group, og.materials.attestations.at(-1)?.by], [null, null]);
  assert.ok(carriesBodyLines(null, og.materials, og.group).join("\n").includes(word("case-disclosures.vouches_signing_case",
    { group: localize("case-disclosures.document.the_team", "the team") })));
  /* negative control for "no new table": a table created inside the same read is counted (T42-23b) */
  /** @type {World | null} */
  let made = null;
  const n = world({ deps: { promotion: { fact: () => { made?.st.sql.exec(`CREATE TABLE IF NOT EXISTS added_by_read (x)`); return { ok: true, value: "g" }; } } } });
  made = n; n.member("alice"); n.doc(DOC); n.finding(Q, [{ target: DOC }]);
  const counted = n.rows(`SELECT name FROM sqlite_master WHERE type='table'`).length;
  blocks(n, [Q]);
  assert.equal(n.rows(`SELECT name FROM sqlite_master WHERE type='table'`).length, counted + 1, "a table the read adds is counted");
});

test("R7, R8: an observation a chain reaches (a member's authored words, provenance R48's `authored`) is a material of kind observation, held whole by its own bytes, its member row from the attribution the caller hands", () => {
  const w = setup();
  w.doc(DOC);
  w.st.sql.exec(`UPDATE register SET authored=1 WHERE bundle_id=?`, DOC);
  w.finding(Q, [{ target: DOC }]);
  const r = judged(w, [Q]);
  assert.deepEqual(r.materials.map((m) => [m.kind, m.held]), [["observation", { bytes: true, text: true, text_sha: null, whole: true, missing: ["text"].slice(1) }]]);
  const attributionOf = new Map([[DOC, { observation: DOC, level: "name", shown: "alice" }]]);
  const { out } = blocks(w, [Q], { attributionOf });
  assert.deepEqual(out.materials.attestations[0], { ref: DOC, by_kind: "member", by: "alice", level: "name", at: null, signature: null, recorded_in: null });
  assert.equal(out.materials.rows[0]?.text_sha, null);
  const none = held(blocks(w, [Q]).out.materials.attestations[0]);
  assert.deepEqual([none.by, none.level], [null, null], "no attribution: nobody named");
  assert.ok(carriesBodyLines(null, blocks(w, [Q]).out.materials, "g").join("\n")
    .includes(word("case-disclosures.member_chosen_credited")));
});

test("R9, R10: off-the-record material (a knocker's capture stated Withheld) is presentable like any other — included, never refused — its origin not stated, and its attesting member's row and account carry the account's text only, never their handle or signature, until they choose cover or name", () => {
  const w = setup();
  const k = w.doc(DOC, CO_ATTESTED);
  w.knocked(k);
  account(w, k, "Handed to me at the door.");
  w.finding(Q, [{ target: DOC }]);
  const prep = w.prepared([Q]);
  const reached = judged(w, [Q]);
  assert.deepEqual([reached.refusals, reached.materials[0]?.included], [[], true], "never refused because it is off-the-record");
  const withheld = w.cd.withheldOf(w.cd.sourcesStated([k], V("alice")));
  assert.deepEqual([...withheld], [k]);
  const resting = w.cd.restingCaptures(prep);
  const facts = new Map([[k, w.cd.captureFacts(k)]]);
  for (const level of [null, "group", "project"]) {
    const attributionOf = new Map(level ? [[k, { capture: k, level, shown: null }]] : []);
    const out = w.cd.disclosureBlocks({ resting, facts: new Map(facts), reached, withheld, attributionOf, project: "P", author: "alice", at: AT });
    assert.equal(out.materials.rows[0]?.origin, null, "no knock address, no origin");
    assert.deepEqual(out.materials.attestations.filter((x) => x.by_kind === "member"),
      [{ ref: DOC, by_kind: "member", by: null, level, at: "2026-09-27T12:00:00Z", signature: null, recorded_in: null }], String(level));
    assert.deepEqual(out.captures[0]?.accounts, [{ by: null, at: "2026-09-27T12:00:00Z", text: "Handed to me at the door.", signature: null }]);
    assert.equal(out.captures[0]?.grade, w.prov.captureGrade(k).grade, "the grade as recorded");
    const said = JSON.stringify(out) + carriesBodyLines(null, out.materials, out.group).join("\n");
    for (const leak of ["SIG-of-alice-7f3", "AAAA", "h_alice", "\"alice\""]) assert.equal(said.includes(leak), false, `${level}: names ${leak}`);
  }
  for (const level of ["cover", "name"]) {
    const attributionOf = new Map([[k, { capture: k, level, shown: level === "name" ? "alice" : "Cover alice" }]]);
    const out = w.cd.disclosureBlocks({ resting, facts: new Map(facts), reached, withheld, attributionOf, project: "P", author: "alice", at: AT });
    assert.deepEqual(out.materials.attestations.filter((x) => x.by_kind === "member").map((x) => [x.by, x.level, x.signature]),
      [[level === "name" ? "alice" : "Cover alice", level, "SIG-of-alice-7f3"]]);
    assert.equal(out.captures[0]?.accounts[0]?.signature, "SIG-of-alice-7f3");
    assert.equal(out.materials.rows[0]?.origin, null, "its origin is still not stated");
  }
  /* an off-the-record capture with no account: one row for the member, at their level, naming nobody */
  const x = setup(); const k2 = x.doc(DOC); x.knocked(k2); x.finding(Q, [{ target: DOC }]);
  const o2 = blocks(x, [Q]).out;
  assert.deepEqual(o2.materials.attestations.filter((a) => a.by_kind === "member"),
    [{ ref: DOC, by_kind: "member", by: null, level: null, at: null, signature: null, recorded_in: null }]);
});

test("R12: a chain stops at a leg on another group's finding — none of that group's material is asked of this copy — and the leg is answered in refs", () => {
  const w = setup();
  w.doc(DOC);
  w.imports.edition("a".repeat(64), 2, { findings: [{ finding: "INQ-2026-0042-x", result: "recreated" }] });
  const ref = w.imports.accept("a".repeat(64), 2, "INQ-2026-0042-x");
  w.finding(Q, [{ target: DOC }, { target: ref, target_edition: 2 }]);
  w.finding(Q2, [{ target: Q }]);
  const r = judged(w, [Q2]);
  assert.deepEqual(r.refs, [{ member: Q2, leg_of: Q, ord: 1, ref }]);
  assert.deepEqual(r.materials.map((m) => m.ref), [DOC], "only this team's document");
  assert.deepEqual(r.refusals, []);
  /* chainsOf is the walk: a ref is never read as a local id */
  /** @type {unknown[]} */
  const asked = [];
  /** @type {ChainWalk} */
  const io = { rows: () => [{ ord: 0, target_id: ref, content_id: null }], one: (q, id) => { asked.push(id); return null; },
               parseRef: (t) => (t === ref ? { ok: true } : null), visible: () => true, normalizeType: (t) => t };
  assert.deepEqual(chainsOf([{ id: Q, role: "load_bearing" }], io, 1), { materials: [], refs: [{ member: Q, leg_of: Q, ord: 0, ref }], findings: [{ id: Q, member: Q }] });
  assert.deepEqual(asked, []);
});

test("R15: findingFacts answers one grading_facts row per leg of each finding reached, as strength.gradingFacts answers it (levels null), and one passage per leg naming a content row with the extracted unit's text at that extent, null where none is held; a refused finding contributes no row and is answered in unread", () => {
  const w = setup();
  const a = w.doc(DOC, {}, { receipt: true });
  w.doc(DOC2);
  const cid = contentIdFor(a, { kind: "doc-para", para: 1 }, null);
  w.content(cid, a, DOC, "paragraph 1", canonicalJson({ kind: "doc-para", para: 1 }));
  const chain = [{ kind: "doc-para", para: 2 }];
  const gone = contentIdFor(sha("unindexed"), { kind: "doc-para", para: 9 }, unstated(chain));
  w.content(gone, sha("unindexed"), DOC2, "paragraph 9", canonicalJson({ kind: "doc-para", para: 9 }));
  w.st.sql.exec("UPDATE content SET chain = ? WHERE content_id = ?", canonicalJson(chain), gone);
  w.finding(Q2, [{ target: DOC2, grade: "C", grade_axis: "capture", grade_source: "capture" }]);
  w.finding(Q, [{ target: DOC, content_id: cid, grade: "B", grade_axis: "capture", grade_source: "capture" },
                { target: Q2 }, { target: DOC2, content_id: gone }]);
  const reached = judged(w, [Q]);
  const f = w.cd.findingFacts(reached.findings, V("alice"));
  assert.deepEqual(f.unread, []);
  for (const id of [Q, Q2]) {
    const answer = w.strength.gradingFacts({ inquiry: id, levels: null, viewer: V("alice") });
    assert.ok("legs" in answer, id);
    const given = answer.legs;
    assert.deepEqual(f.grading.filter((g) => g.finding === id), given.map((g, ord) => ({ finding: id, ord, ...g })), id);
  }
  const fm = fmOf(w, [...gradingFactsLines(f.grading), ...passagesLines(f.passages)]);
  const facts = gradingFactsOf(fm);
  for (const id of [Q, Q2]) {
    const re = recomputePair({ legs: held(facts)[id], version: GRADING_METHOD_VERSION });
    const live = w.strength.strengthOf(id);
    assert.ok("capture" in re && "capture" in live, id);
    for (const axis of AXES) assert.deepEqual([re[axis].state, re[axis].grade], [live[axis].state, live[axis].grade], `${id} ${axis}`);
  }
  assert.ok(GRADING_FACT_FIELDS.length > 2);
  const p = f.passages.filter((x) => x.finding === Q);
  assert.deepEqual(p.find((x) => x.content_id === cid), { finding: Q, ord: 0, content_id: cid, capture_sha: a,
    extent: { kind: "doc-para", para: 1 }, chain: null, quoted: `the text of ${DOC}` });
  /* R15 (K5148): the extent is the canonical extent object and the chain its value or null, so the checker recomputes each content id */
  for (const row of f.passages) {
    assert.equal(typeof row.extent, "object", `${row.content_id} extent`);
    assert.ok(row.chain === null || Array.isArray(row.chain), `${row.content_id} chain`);
    assert.equal(contentIdFor(row.capture_sha, row.extent, unstated(row.chain)), row.content_id, `${row.content_id} recomputes`);
  }
  assert.equal(held(p.find((x) => x.content_id === gone)).quoted, null, "none held there: null, never filled");
  assert.deepEqual(held(p.find((x) => x.content_id === gone)).chain, chain, "a held chain is its value, parsed");
  assert.deepEqual(held(held(passagesOf(fm))[Q]).map((x) => x.content_id).sort(), p.map((x) => x.content_id).sort());
  assert.ok(extractedTextOf(held(w.extraction.unitsOf(a)).units)?.includes(JSON.stringify(`the text of ${DOC}`)));
  /* a refusing or throwing gradingFacts: no row, answered in unread */
  for (const gf of [() => gradingFactsUnread(), () => { throw new Error("down"); }]) {
    const x = world({ deps: { strength: { gradingFacts: gf } } });
    const out = x.cd.findingFacts([{ id: Q, member: Q }, { id: Q, member: Q2 }], V("alice"));
    assert.deepEqual([out.grading, out.passages, out.unread.map((u) => u.finding)], [[], [], [Q]]);
    assert.ok(out.unread[0]?.reason);
  }
});

test("R19: no answer or row composes a case-level strength — every pair is per member and per axis, and no answer carries a strength key", () => {
  const w = setup();
  w.doc(DOC, CO_ATTESTED, { receipt: true });
  w.finding(Q2, [{ target: DOC, grade: "C", grade_axis: "capture", grade_source: "capture" }]);
  w.finding(Q, [{ target: DOC }, { target: Q2 }]);
  const reached = judged(w, [Q]);
  const f = w.cd.findingFacts(reached.findings, V("alice"));
  const out = blocks(w, [Q]).out;
  for (const answer of [reached, f, out, w.cd.restingCaptures(w.prepared([Q])), w.cd.methodOf()]) {
    const json = JSON.stringify(answer, (k, v) => (v instanceof Map ? [...v] : v instanceof Set ? [...v] : v));
    assert.equal(/"(strength|case_strength|pair)"/.test(json), false, json.slice(0, 120));
  }
  assert.ok(f.grading.every((g) => g.finding && Number.isInteger(g.ord)), "each row per finding and leg");
});

test("R20: everything a row asserts arrived as an argument or was read from the record at the call — the blocks restate the facts handed in, and the author and instant are the caller's stamps; nothing is composed", () => {
  const w = setup();
  const a = w.doc(DOC, CO_ATTESTED, { receipt: true });
  w.finding(Q, [{ target: DOC }]);
  const reached = judged(w, [Q]);
  const resting = w.cd.restingCaptures(w.prepared([Q]));
  const facts = new Map([[a, { ...w.cd.captureFacts(a), grade: "Z-as-handed", co_archive: "https://handed.example/x" }]]);
  const out = w.cd.disclosureBlocks({ resting, facts, reached, project: "P-handed", author: "someone", at: "AT-handed" });
  assert.equal(out.captures[0]?.grade, "Z-as-handed");
  assert.equal(out.materials.rows[0]?.archived_copy, "https://handed.example/x");
  assert.ok(out.materials.attestations.some((x) => x.by_kind === "co_attestation" && x.by === "https://handed.example/x"));
  assert.ok(out.materials.attestations.some((x) => x.by_kind === "project" && x.by === "P-handed"));
  assert.ok(out.materials.attestations.some((x) => x.by_kind === "group" && x.at === "AT-handed"));
  /* the flag rows are R14's judgment and the stamps, as handed */
  const flags = { open: [{ ref: "r", edition: 2, flag: "F1", issue: "i", at: "t0" }], byFlag: new Map([["F1", { flag: "F1", words: "w" }]]) };
  assert.deepEqual(w.cd.disclosureBlocks({ flags, author: "someone", at: "AT-handed" }).flags,
    [{ ref: "r", edition: 2, flag: "F1", issue: "i", flagged_at: "t0", words: "w", acknowledged_by: "someone", acknowledged_at: "AT-handed" }]);
  /* the pure helpers restate what they are handed */
  const held = materialHeld({ kind: "document", sha: a }, { one: () => null, readFile: () => null, unitsOf: () => null,
                                                                  sha256: unasked, extractedTextOf: unasked });
  assert.deepEqual(held, { bytes: false, text: false, text_sha: null, whole: false, missing: ["bytes", "extracted_text"] });
  const rows = materialRows([{ ref: "x", kind: "observation", sha: "s", held: { text_sha: null }, included: true, rests_under: "supporting" }],
    { project: "p", group: "g", at: "t", facts: () => { throw new Error("not asked for an observation"); }, origin: () => "o",
      registered: () => null, member: () => [] });
  assert.deepEqual(rows, { rows: [{ ref: "x", kind: "observation", sha: "s", text_sha: null, origin: "o", archived_copy: null,
    included: true, rests_under: "supporting", title: null, obscured: null }], attestations: [{ ref: "x", by_kind: "group", by: "g", level: null, at: "t", signature: "case", recorded_in: null }] });
});

test("R7 (fix round 4, C47; K4438): each materials: row carries `title`, the document's title as its capture holds it, so the signed case names a document by its title and not its address; null for an observation and for a document that states none (nothing about a person is added, R26)", () => {
  const w = setup();
  const FAQ = "Freedom of Information Act: frequently asked questions", REPORT = "Capture B";
  const a = w.doc(DOC, {}, { receipt: true, title: FAQ });
  const b = w.doc(DOC2, {}, { title: REPORT });
  const c = w.doc("INFO-2026-0003-c", {}, { title: "A note by the member" });
  const d = w.doc("INFO-2026-0004-d");
  w.st.sql.exec(`UPDATE register SET authored=1 WHERE bundle_id=?`, "INFO-2026-0003-c");
  w.st.sql.exec(`UPDATE bundles SET title=NULL WHERE bundle_id=?`, "INFO-2026-0004-d");
  w.finding(Q, [{ target: DOC }, { target: DOC2 }, { target: "INFO-2026-0003-c" }, { target: "INFO-2026-0004-d" }]);
  const { out } = blocks(w, [Q]);
  assert.deepEqual(out.materials.rows.map((r) => [r.ref, r.kind, r.sha, r.title]), [
    [DOC, "document", a, FAQ], [DOC2, "document", b, REPORT],
    ["INFO-2026-0003-c", "observation", c, null], ["INFO-2026-0004-d", "document", d, null]]);
  /* control: a title is the capture's own; the document's address (origin) is never taken for it */
  assert.equal(out.materials.rows[0]?.origin, `https://example.org/${DOC}`);
  assert.notEqual(out.materials.rows[0]?.title, out.materials.rows[0]?.origin);
  /* control: blank words are no title */
  w.st.sql.exec(`UPDATE bundles SET title='   ' WHERE bundle_id=?`, DOC2);
  assert.equal(blocks(w, [Q]).out.materials.rows[1]?.title, null);
  /* the written block (case-grammar R12): each title is in the block's lines, and the one reader gives the rows back */
  const rows = out.materials.rows;
  const lines = materialBlockLines({ materials: rows, attestations: out.materials.attestations });
  assert.ok(lines.join("\n").includes(FAQ) && lines.join("\n").includes(REPORT), "the titles are written into the case document");
  const fm = fmOf(w, lines);
  assert.deepEqual(held(held(materialsOf(fm)).materials).map((r) => [r.ref, r.title]), rows.map((r) => [r.ref, r.title]));
  assert.deepEqual(held(materialsOf(fm)).materials, rows);
});
