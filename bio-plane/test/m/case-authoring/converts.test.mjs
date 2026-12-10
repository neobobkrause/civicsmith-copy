/* case-authoring: the shares of the legacy suites converted in T18 (`build/jobs/T17/legacy-tests.md`): `casesign`,
   `grounds`, `d84-case-manifest`, `d442-publish-writes-nothing`, `caseproduction`, `publish` (and `reviewcopy`'s, in
   statement.test.mjs). Each proves at `publishCase`'s interface what only the legacy suite drove: the document's reader
   prose and headings (R14), a grouped member's frozen grounds (R14), the manifest with no lens (R14, R15), the searched
   section counted once (R17), the answer's `next` (R15). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, V, AUTHORED } from "./fixture.mjs";
import { searchedSection } from "../../../src/case-authoring/index.mjs";
import { CASE_DOCUMENT_FORMAT } from "../../../src/publication/index.mjs";
import { LENS_HEAD } from "../../../src/case-grammar/index.mjs";
import { word, localize } from "../../../src/setup-words/index.mjs";
import { membersOf, itemsOf } from "./read.mjs";
/** @import { World } from "./fixture.mjs" */
/** @import { Members } from "./read.mjs" */
/** @import { FrontMap, FrontList, FrontValue } from "../../../src/record-grammar/frontmatter.mjs" */

const DOC = "INFO-2026-0001-a", DOC2 = "INFO-2026-0002-b", DOC3 = "INFO-2026-0003-c", DOC4 = "INFO-2026-0004-d";
const Q = "INQ-2026-0001-q", Q2 = "INQ-2026-0002-q";
/** The axes a pair answers, as the tests walk them. @type {readonly ["capture", "connection"]} */
const AXES = ["capture", "connection"];
/** A value read where it must be present: as reading a member of null or undefined did, a TypeError when it is absent.
 *  @template T @param {T | null | undefined} v @returns {T} */
const known = (v) => { if (v === null || v === undefined) throw new TypeError("absent"); return v; };
/** A text read as one: as a text's own methods on what is not one did, a TypeError when it is none.
 *  @param {unknown} x @returns {string} */
const textAt = (x) => { if (typeof x !== "string") throw new TypeError("not a text"); return x; };
/** A front-matter value read as a map: as reading a member of none did, a TypeError when it is no map.
 *  @param {FrontValue | undefined} v @returns {FrontMap} */
const mapAt = (v) => { if (v === null || v === undefined || typeof v !== "object" || Array.isArray(v)) throw new TypeError("not a map"); return v; };
/** A front-matter value read as a list of maps: as mapping what is not a list did, a TypeError when it is none, and
 *  each of its items read as a map. @param {FrontValue | undefined} v @returns {FrontMap[]} */
const rowsAt = (v) => { if (!Array.isArray(v)) throw new TypeError("not a list"); return v.map(mapAt); };
/** A front-matter value read as a list: as reading its length did, a TypeError when it is none.
 *  @param {FrontValue | undefined} v @returns {FrontList} */
const listAt = (v) => { if (!Array.isArray(v)) throw new TypeError("not a list"); return v; };
/** The members of the first item of a list this module answers (`x[0]`), none when there is none. @param {unknown} x */
const first = (x) => membersOf(itemsOf(x)[0]);
/** The case document an answer names. @param {World} w @param {Members} r */
const docOf = (w, r) => known(w.row(`SELECT * FROM case_documents WHERE case_id=? AND edition=?`, r.caseId, r.edition));
/** @param {string} text */
const bodyOf = (text) => text.slice(text.indexOf("\n---\n", 4) + 5);
const GROUNDS = ["grounds:", "  - ground: charter", "    asserted_by: alice", '    at: "2026-09-27T00:00:00Z"',
                 "  - ground: code", "    asserted_by: alice", '    at: "2026-09-27T00:00:00Z"'];

function setup() {
  const w = world();
  for (const m of ["alice", "bo"]) w.member(m);
  for (const d of [DOC, DOC2, DOC3, DOC4]) w.doc(d);
  return w;
}

test("R14 (casesign): the document a person reviews states every authored sentence under its canonical headings — Scope, Findings In This Case with each member's role and pin, What This Excludes, the lens with the bias acknowledgement (R40), Standard Of Evidence, What Was Searched — says which half of the roster claims what, and prints an undeclared bar as absent, never zero", () => {
  const w = setup();
  w.finding(Q, [{ target: DOC, grade: "D", grade_axis: "connection", grade_source: "testimony" }]);
  w.finding(Q2, [{ target: DOC, grade: "D", grade_axis: "connection", grade_source: "testimony" }]);
  const P = w.project("Team", "alice", [Q, Q2]);
  const excluded = [{ target: DOC2, description: "the comparison memo", reason: "a records request is outstanding" }];
  const r = membersOf(w.publish(P, "alice", [Q, Q2], { excluded, subjectPosition: "sought_and_answered",
                                              roles: { [Q]: "load_bearing", [Q2]: "supporting" } }));
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 300));
  const text = textAt(docOf(w, r).text), fm = w.fm(text), body = bodyOf(text);
  assert.equal(fm.format, CASE_DOCUMENT_FORMAT);
  assert.deepEqual(fm.case_findings, [Q, Q2]);
  assert.deepEqual(rowsAt(fm.case_roles).map((x) => [x.target, x.role, x.version_sha]),
    [[Q, "load_bearing", w.head(Q)], [Q2, "supporting", w.head(Q2)]]);
  for (const s of [AUTHORED.scope, AUTHORED.statement, AUTHORED.subjectJustification, AUTHORED.biasAcknowledgement,
                   "the comparison memo", "a records request is outstanding"])
    assert.ok(body.includes(s), `the body prints: ${s}`);
  for (const h of ["## Scope", "## Findings In This Case", "## What This Excludes", LENS_HEAD,
                   "## Standard Of Evidence", "## What Was Searched"])
    assert.match(body, new RegExp(`^${h}$`, "m"), h);
  /* R40: the lens section prints the acknowledgement, once, where its own section stood */
  assert.equal(body.split(AUTHORED.biasAcknowledgement).length - 1, 1, "the acknowledgement is printed once");
  assert.equal(/^## Bias Acknowledgement$/m.test(body), false);
  assert.match(body, /A LOAD-BEARING finding is one this case rests on/);
  assert.match(body, /A SUPPORTING finding travels with the case and is not presented as carrying it/);
  assert.deepEqual([/NO STANDARD OF EVIDENCE WAS DECLARED/.test(body), /An absent bar is not a bar of zero/.test(body),
                    mapAt(fm.required_strength).declared], [true, true, false]);
  assert.deepEqual([typeof fm.searched, mapAt(fm.searched).subject_source], ["object", "case_basis"]);
});

test("R17 (casesign): members whose legs name no capture the record holds make every level partial, never searched or empty, and the section's unidentified is the largest any one level could not resolve, counted once, not once per level", () => {
  const w = world(); w.member("alice");
  /* a question leg names no content: an unresolvable referent at every level */
  w.finding(Q, [{ target: Q2 }]);
  const P = w.project("Team", "alice", [Q]);
  const r = membersOf(w.publish(P, "alice", [Q]));
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 300));
  const fm = w.fm(docOf(w, r).text);
  assert.deepEqual(rowsAt(fm.searched_levels).map((l) => l.outcome), ["partial", "partial", "partial"]);
  assert.ok(rowsAt(fm.searched_levels).every((l) => Number(l.unidentified) >= 1));
  assert.equal(mapAt(fm.searched).unidentified, Math.max(...rowsAt(fm.searched_levels).map((l) => Number(l.unidentified))));
  /* the section itself: three levels of two each is two, never six */
  const section = searchedSection({ at: "t", subjectSource: "case_basis", levels: ["document", "content", "meaning"].map((level) =>
    ({ level, subject_kind: level === "document" ? "address" : "capture", subjects: [], unidentified: 2 })) });
  const s = known(section.ok ? section : null);
  assert.deepEqual([s.levels.map((l) => l.outcome), s.summary.unidentified], [["partial", "partial", "partial"], 2]);
});

test("R15 (casesign): the answer's next names op=caseratify, the case's signature, before op=ratify, each member's", () => {
  const w = setup();
  w.finding(Q, [{ target: DOC }]); w.finding(Q2, [{ target: DOC2 }]);
  const P = w.project("Team", "alice", [Q, Q2]);
  for (const targets of [[Q], [Q, Q2]]) {
    const r = membersOf(w.publish(P, "alice", targets, { newCase: true }));
    assert.equal(r.ok, true, JSON.stringify(r).slice(0, 300));
    assert.ok(textAt(r.next).includes("op=caseratify") && textAt(r.next).indexOf("op=caseratify") < textAt(r.next).indexOf("op=ratify)"), textAt(r.next));
    assert.match(textAt(r.next), targets.length === 1 ? /ratify the finding itself \(op=ratify\)/
                                              : /ratify EACH of these 2 findings \(op=ratify\)/);
    w.st.sql.exec(`DELETE FROM case_documents`);
  }
});

test("R14 (grounds): a grouped member's frozen grounds are stated in the case document, one row per ground and axis with its state and grade, and in its prose; an ungrouped member states none; nothing is written on the finding", () => {
  const w = setup();
  w.finding(Q, [{ target: DOC, grade: "C", grade_axis: "capture", grade_source: "capture", ground: "charter" },
                { target: DOC2, grade: "D", grade_axis: "capture", grade_source: "capture", ground: "code" }],
            { lines: GROUNDS });
  w.finding(Q2, [{ target: DOC3, grade: "C", grade_axis: "capture", grade_source: "capture" },
                 { target: DOC4, grade: "D", grade_axis: "capture", grade_source: "capture" }]);
  const P = w.project("Team", "alice", [Q, Q2]);
  const before = [w.head(Q), w.text(Q)];
  const r = membersOf(w.publish(P, "alice", [Q, Q2]));
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 300));
  const text = textAt(docOf(w, r).text), fm = w.fm(text);
  const strength = w.strength.strengthOf(Q);
  const pair = known(strength.ok ? strength : null);
  const want = AXES.flatMap((axis) => known(pair[axis].grounds).map((g) => [axis, g.ground, g.state, g.grade]));
  assert.equal(want.length, 4, "two grounds on each frozen axis");
  const rows = rowsAt(fm.case_strength_grounds).filter((x) => x.target === Q);
  assert.deepEqual(rows.map((x) => [x.axis, x.ground, x.state, x.grade === "null" ? null : x.grade]), want);
  assert.ok(rows.some((x) => x.axis === "capture" && x.ground === "charter" && x.state === "graded" && x.grade === "C"));
  assert.ok(rows.some((x) => x.axis === "capture" && x.ground === "code" && x.state === "graded" && x.grade === "D"));
  assert.deepEqual(rowsAt(fm.case_strength_grounds).filter((x) => x.target === Q2), [], "an ungrouped member states none");
  assert.ok(bodyOf(text).includes("  - capture, group 'charter': grade C"));
  assert.deepEqual([w.head(Q), w.text(Q)], before);
  assert.equal(/strength_grounds/.test(String(w.text(Q))), false, "none in the finding");
});

test("R14, R15 (d84-case-manifest): with no lens adopted the manifest is stated not in force — in the front matter, the answer and the body's Bias Manifest section — never blank; with a lens in force its pairs and hash are named in prose", () => {
  const w = setup();
  w.finding(Q, [{ target: DOC }]);
  const P = w.project("Team", "alice", [Q]);
  const r = membersOf(w.publish(P, "alice", [Q]));
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 300));
  const text = textAt(docOf(w, r).text), fm = w.fm(text);
  assert.deepEqual([mapAt(fm.bias_manifest).in_force, mapAt(fm.bias_manifest).stated, mapAt(fm.bias_manifest).statements_sha, mapAt(fm.bias_manifest).scope,
                    mapAt(fm.bias_manifest).scope_id, fm.bias_manifest_bundles],
    [false, word("bias.manifest_force"), null, "project", P, []]);
  assert.match(text, /^## Bias Manifest$/m);
  assert.ok(text.includes(word("case-authoring.body.manifest_force_case", { scope_id: P })));
  assert.deepEqual([membersOf(r.bias_manifest).in_force, membersOf(r.bias_manifest).stated], [false, word("bias.manifest_force")]);
  assert.deepEqual([typeof fm.bias_acknowledgement, new RegExp(`^${LENS_HEAD}$`, "m").test(text), mapAt(fm.completeness).acknowledged,
                    fm.completeness_acknowledgements], ["string", true, 0, []]);
  /* in force: each pair and the hash, as the lens stood at the act */
  const lens = { in_force: true, statements_sha: "f".repeat(64), lock_violations: [], pins_proposed: [],
                 bundles: [{ bundle_id: "BIAS-2026-0001-i", revision: "a".repeat(64), scope: "instance" },
                           { bundle_id: "BIAS-2026-0002-p", revision: "b".repeat(64), scope: "project" }] };
  const x = world({ deps: { bias: { biasManifest: () => lens } } });
  x.member("alice"); x.doc(DOC); x.finding(Q, [{ target: DOC }]);
  const on = membersOf(x.publish(x.project("Team", "alice", [Q]), "alice", [Q]));
  const ot = textAt(docOf(x, on).text), ofm = x.fm(ot);
  assert.deepEqual(rowsAt(ofm.bias_manifest_bundles).map((b) => [b.bundle_id, b.revision, b.scope]),
    lens.bundles.map((b) => [b.bundle_id, b.revision, b.scope]));
  for (const s of [`- BIAS-2026-0001-i (instance) at revision ${"a".repeat(64)}`,
                   `- BIAS-2026-0002-p (project) at revision ${"b".repeat(64)}`,
                   word("case-authoring.body.hash_effective_statement", { statements_sha: String("f".repeat(64)) })])
    assert.ok(ot.includes(s), s);
});

test("R14, R13 (d442-publish-writes-nothing): a second project's new case over bytes another case pins states the member at that pin with its own edition, its frozen pair exactly as the answer gives it, both exclusions, the sections What This Excludes and What Each Finding Reached, and a receipt naming the pin and the publishing project; nothing is written on the finding", () => {
  const w = setup();
  w.finding(Q, [{ target: DOC, grade: "C", grade_axis: "capture", grade_source: "capture" }]);
  const A = w.project("A", "alice", [Q]);
  const B = w.project("B", "bo", [Q]);
  const excluded = [{ description: "the side letter", reason: "not in hand" },
                    { target: DOC2, description: "the memo", reason: "withheld" }];
  const prepared = w.publish(A, "alice", [Q], { excluded }), a = membersOf(prepared); w.ratify(prepared);
  const PIN = textAt(first(a.findings).bundleSha), textQ = w.text(Q);
  assert.equal(w.publication.commitEdition({ bundleId: Q, edition: 1, bundleSha: PIN, title: "q", attestorKey: "k",
    gateVersion: "1.37.0", sigArmored: "s-q-1", shas: [], edges: [], at: "2026-09-28T02:00:00Z" }).ok, true);
  const b = membersOf(w.publish(B, "bo", [Q], { excluded, newCase: true }));
  assert.equal(b.ok, true, JSON.stringify(b).slice(0, 300));
  assert.deepEqual([w.head(Q), w.text(Q)], [PIN, textQ], "nothing written on the finding");
  const text = textAt(docOf(w, b).text), fm = w.fm(text), body = bodyOf(text);
  const row = known(rowsAt(fm.case_roles).find((x) => x.target === Q));
  assert.deepEqual([fm.format, row.role, row.version_sha, row.edition], [CASE_DOCUMENT_FORMAT, "load_bearing", PIN, 1]);
  const s = rowsAt(fm.case_strength).filter((x) => x.target === Q);
  assert.deepEqual(s.map((x) => x.axis).sort(), ["capture", "connection"]);
  assert.deepEqual(s.map((x) => ({ axis: x.axis, state: x.state, grade: x.grade === "null" ? null : x.grade,
                                   weakest: x.weakest === "null" ? null : x.weakest })), first(b.findings).strength);
  assert.deepEqual([Array.isArray(fm.case_strength_grounds), typeof mapAt(fm.completeness).statement, listAt(fm.completeness_excluded).length],
    [true, "string", 2]);
  assert.match(body, /^## What This Excludes$/m);
  assert.match(body, /^## What Each Finding Reached, As Read For This Case$/m);
  const log = known(body.split("## Session Log")[1]).split("\n");
  assert.ok(log.some((l) => l.includes(Q) && l.includes(PIN) && /edition 1\b/.test(l)), "the receipt names the pin and edition");
  assert.ok(body.includes(`Published by: ${B}`));
});

test("R2 (caseproduction; D54): the owner fence is keyed on the pair — a joined participant who owns nothing and an owner of another project are each NOT_THE_PROJECT_OWNER; an administrator neither invited nor joined sees a hidden project only at existence (membership's C-70.1), and one who sees it (a discoverable project, or invited) is NOT_THE_PROJECT_OWNER — and every authority refusal comes before the authored fields: only the owner reaches NO_STATEMENT", () => {
  const w = setup();
  w.member("root", { role: "admin" });
  w.finding(Q, [{ target: DOC }]);
  const P = w.project("Team", "alice", [Q]);
  const OTHER = w.project("Other", "bo", [Q]);
  w.join(P, "bo"); w.join(OTHER, "alice");
  const before = w.snapshot();
  const ruth = membersOf(w.publish(P, "bo", [Q]));
  assert.deepEqual([ruth.ok, ruth.reason], [false, "NOT_THE_PROJECT_OWNER"]);
  assert.equal(ruth.detail, localize("case-authoring.index.publishing_is_proj_s_own", "publishing is {proj}'s own production and is wielded by an OWNER of it (DEC-72). An administrator sees every project and directs none of them, and a participant who is not an owner contributes to the work without putting the project's name on it.", { proj: P }));
  const wrong = membersOf(w.publish(OTHER, "alice", [Q]));
  assert.deepEqual([wrong.ok, wrong.reason, wrong.project], [false, "NOT_THE_PROJECT_OWNER", OTHER],
    "alice owns a project, and not this one");
  assert.equal(membersOf(w.publish(P, "bo", [Q], { author: "class:daemon" })).reason, "MACHINE_CANNOT_PUBLISH", "R1 first");
  const probe = (/** @type {string} */ who) => membersOf(w.publish(P, who, [Q], { statement: "" })).reason;
  assert.deepEqual(["alice", "bo", "root"].map(probe), ["NO_STATEMENT", "NOT_THE_PROJECT_OWNER", "PROJECT_SEEN_NOT_A_PARTICIPANT"],
    "D54: an administrator neither invited nor joined sees the hidden project only at existence");
  const seen = membersOf(w.publish(P, "root", [Q], { statement: "" }));
  assert.deepEqual([seen.check, seen.project, seen.name, seen.owners], ["C-70.1", P, "Team", ["h_alice"]],
    "its id, name and owners' handles, as membership R44 answers a hidden project's existence");
  assert.equal(JSON.stringify(seen).includes(Q), false, "the existence refusal names nothing inside the project");
  assert.deepEqual(w.snapshot(), before, "nothing written");
  /* negative controls: an invited administrator, and any administrator of a discoverable project, sees it, and is no owner */
  w.join(P, "root", "invited");
  assert.equal(probe("root"), "NOT_THE_PROJECT_OWNER", "an invited administrator sees it at FULL");
  const x = setup(); x.member("root", { role: "admin" }); x.finding(Q, [{ target: DOC }]);
  const XP = x.project("Open", "alice", [Q]);
  assert.equal(x.membership.projectVisibilitySet({ projectId: XP, setting: "discoverable", reason: "open work", by: "alice",
                                                    viewer: V("alice") }).ok, true);
  assert.equal(membersOf(x.publish(XP, "root", [Q], { statement: "" })).reason, "NOT_THE_PROJECT_OWNER",
    "a discoverable project stays seen whole by an administrator (K2409)");
});

test("R6, R14, R15 (caseproduction): the bar is read at the act — a member refused under the project's bar publishes load-bearing once the project lowers it, the answer carrying the new bar — while a document authored under the old bar keeps stating it", () => {
  const x = world(); x.member("alice"); for (const d of [DOC, DOC2]) x.doc(d);
  x.finding(Q, [{ target: DOC, grade: "C", grade_axis: "capture", grade_source: "capture" }]);
  x.finding(Q2, [{ target: DOC2, grade: "C", grade_axis: "capture", grade_source: "capture" }]);
  const XP = x.project("Team", "alice", [Q, Q2], { extra: ["required_strength:", "  capture: B"] });
  const old = membersOf(x.publish(XP, "alice", [Q2, Q], { roles: { [Q2]: "load_bearing", [Q]: "supporting" } }));
  assert.deepEqual([old.ok, old.reason, old.target, old.axis, old.required, old.reached], [false, "BELOW_PROJECT_STRENGTH", Q2, "capture", "B", "C"]);
  const kept = membersOf(x.publish(XP, "alice", [Q], { roles: { [Q]: "load_bearing" } }));
  assert.deepEqual([kept.ok, kept.reason], [false, "BELOW_PROJECT_STRENGTH"]);
  assert.equal(x.reviseProject(XP, "Team", "alice", [Q, Q2], ["required_strength:", "  capture: D"]).ok, true);
  const now = membersOf(x.publish(XP, "alice", [Q2], { roles: { [Q2]: "load_bearing" } }));
  assert.deepEqual([now.ok, now.edition, first(now.findings).role, membersOf(now.required).capture], [true, 1, "load_bearing", "D"]);
  assert.match(textAt(docOf(x, now).text), /^  capture: D$/m);
  /* a document authored under the old bar keeps stating it after the bar moves */
  const y = world(); y.member("alice"); y.doc(DOC);
  y.finding(Q, [{ target: DOC, grade: "C", grade_axis: "capture", grade_source: "capture" }]);
  const YP = y.project("Team", "alice", [Q], { extra: ["required_strength:", "  capture: C"] });
  const under = membersOf(y.publish(YP, "alice", [Q]));
  assert.equal(under.ok, true, JSON.stringify(under).slice(0, 300));
  assert.equal(y.reviseProject(YP, "Team", "alice", [Q], ["required_strength:", "  capture: D"]).ok, true);
  assert.equal(mapAt(y.fm(docOf(y, under).text).required_strength).capture, "C", "frozen at the act");
  assert.deepEqual(y.strength.projectBar(YP).capture, "D");
});

test("R15 (publish): each finding's per-axis pair names its weakest leg — the target of the leg that sets the axis's grade, among several — beside its axis, state and grade, and nothing else; the act answers no case-level strength", () => {
  const w = setup();
  w.finding(Q, [{ target: DOC, grade: "B", grade_axis: "capture", grade_source: "capture" },
                { target: DOC2, grade: "C", grade_axis: "capture", grade_source: "capture" },
                { target: DOC3, grade: "B", grade_axis: "capture", grade_source: "capture" }]);
  const P = w.project("Team", "alice", [Q]);
  const r = membersOf(w.publish(P, "alice", [Q]));
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 300));
  const strength = w.strength.strengthOf(Q);
  const pair = known(strength.ok ? strength : null);
  assert.deepEqual(first(r.findings).strength, AXES.map((axis) => ({ axis, state: pair[axis].state,
    grade: pair[axis].grade, weakest: pair[axis].weakest ? pair[axis].weakest.target_id : null })));
  assert.deepEqual([first(first(r.findings).strength).grade, first(first(r.findings).strength).weakest], ["C", DOC2], "the weaker of two capture legs");
  assert.equal("strength" in r, false);
});
