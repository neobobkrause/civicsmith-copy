/* case-checker at its interface: `checkCaseFile` (R1–R12, R16, R18) and `readCaseFile` (R19), over real case files
   (`./fixture.mjs`): a clean case file recreates every finding, and each check has its negative control. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as CC from "../../../src/case-checker/index.mjs";
import * as CG from "../../../src/case-grammar/index.mjs";
import { canonicalJson } from "../../../src/record-grammar/json.mjs";
import { CATALOG_VERSION } from "../../../src/gate.mjs";
import { GRADING_METHOD_VERSIONS } from "../../../src/strength/method.mjs";
import { METHOD as CALC_METHOD } from "../../../src/calc-grammar/index.mjs";
import { captureAccountStatement, ratifyStatement, NS_RELEASE } from "../../../src/sshsig.mjs";
import { W, like, hasLike, caseFile, caseFiles, gradingFacts, byId, sha, keyFor, MINUTES_SHA, calcRow, CALC, CALC_INPUT, CALC_INPUT_SHA, COPY_BYTES, COPY_SHA, OBSCURED_LABEL, A, B, C, MINUTES, MEMO, MEMO_BYTES, MEMO_ACCOUNT, MINUTES_BYTES, REF, GROUP, CASE } from "./fixture.mjs";

/** @import { CaseCheck, CaseCheckArgs } from "../../../src/case-checker/index.mjs" */
/** @import { FixtureOptions, CalcRowOver } from "./fixture.mjs" */

/** A value the test relies on being there: absent, the test fails here, where reading it threw a TypeError before.
 *  @template T @param {T | null | undefined} v @returns {T} */
const present = (v) => { if (v === null || v === undefined) assert.fail("missing"); return v; };
/** A finding of an answer, by finding; one the answer lacks fails the test (`present`).
 *  @template {{finding: string}} F @param {{findings: readonly F[]}} answer @param {string} id @returns {F} */
const findingIn = (answer, id) => present(byId(answer)[id]);
/** The `value` of a result an entry states or recomputes; anything else fails the test, where reading it threw a
 *  TypeError, or compared undefined, before. @param {unknown} v @returns {unknown} */
const valueIn = (v) => { assert.ok(typeof v === "object" && v !== null && "value" in v); return v.value; };

/** The `check` a publication check's finding names, read as `x.check` read it: a finding with none, or no object,
 *  answers undefined, and null or undefined fails the test (`present`), where reading it threw a TypeError before.
 *  @param {unknown} x @returns {unknown} */
const checkOf = (x) => { const o = present(x); return typeof o === "object" && o !== null && "check" in o ? o.check : undefined; };
/** Each finding's passages, as the fixture's own passages files carry them. */
const passagesOfFixture = () => Object.fromEntries([A, B, C].map((id) => [id,
  /** @type {readonly object[]} the fixture's own passages file, decoded */ (JSON.parse(present(caseFiles().texts.get(CG.caseFilePath("passages", id)))))]));
/** @param {FixtureOptions} [opts] @param {CaseCheckArgs} [args] @returns {Promise<CaseCheck>} */
const check = (opts = {}, args = {}) => CC.checkCaseFile({ parts: caseFile(opts).parts, ...args });
/** @param {CaseCheck} answer */
const results = (answer) => Object.fromEntries(answer.findings.map((f) => [f.finding, f.result]));
const ALL_RECREATED = { [A]: "recreated", [C]: "recreated", [B]: "recreated" };

test("R1 R11: a clean case file recreates every finding, members and the finding a member's chain reaches, with the answer's whole shape", async () => {
  for (const parts of [1, 2, 3]) {
    const r = await check({ parts });
    assert.deepEqual(Object.keys(r).sort(), ["account", "calculations", "case", "checker", "complete_edition", "edition", "findings", "format", "group", "integrity",
      "lens", "lens_statement", "obscured", "publication_checks", "rests_on_another_group", "rests_on_another_group_statement", "signatures", "standards_use", "statement"]);
    assert.equal(r.account, null);           /* R24: no account block */
    assert.equal(r.lens.name, "as_published"); assert.equal(r.lens_statement, CC.LENS_LIMIT_STATEMENT);   /* R23 */
    assert.equal(r.standards_use, null);     /* R22: no criteria file */
    assert.deepEqual(r.obscured, []);        /* R1, R8: no material carried as its copy */
    assert.equal(r.format, "bio-case-file/1"); assert.equal(r.case, CASE); assert.equal(r.edition, 2); assert.equal(r.group, GROUP);
    assert.deepEqual(r.checker, { grading_versions: [...GRADING_METHOD_VERSIONS], checks_version: CATALOG_VERSION, calc_versions: [CALC_METHOD] });
    assert.deepEqual(r.calculations, []);
    assert.deepEqual(results(r), ALL_RECREATED, `${parts} part(s)`);
    for (const f of r.findings) {
      assert.deepEqual(Object.keys(f), ["finding", "role", "result", "missing", "differs", "pair", "bar_met"]);
      assert.deepEqual(f.missing, []); assert.deepEqual(f.differs, []);
    }
    assert.deepEqual(findingIn(r, A).role, "load_bearing"); assert.deepEqual(findingIn(r, C).role, "supporting"); assert.deepEqual(findingIn(r, B).role, "reached");
    assert.equal(r.integrity.intact, true); assert.deepEqual(r.integrity.departures, []);
    assert.equal(r.statement, CC.RECREATION_STATEMENT);
    assert.equal(r.statement, W("case-checker.recreation_statement"));
  }
});

test("R1: pure and never throws: any input answers the whole answer, malformed input naming each departure with every finding it names did_not_recreate", async () => {
  for (const bad of [undefined, null, 7, "x", {}, { parts: null }, { parts: [] }, { parts: ["not bytes"] }, { parts: [new Uint8Array(40)] }]) {
    const r = await CC.checkCaseFile(bad);
    assert.equal(r.statement, CC.RECREATION_STATEMENT);
    assert.equal(r.integrity.intact, false);
    assert.ok(r.integrity.departures.length > 0);
    assert.ok(Array.isArray(r.findings));
    assert.deepEqual(r.obscured, []);
  }
  /* a manifest that is not the format: each departure named; the findings it lists do not recreate */
  const r = await check({ manifest: (m) => { m.format = "bio-case-file/9"; } });
  assert.ok(r.integrity.departures.some((d) => /format/.test(d)), r.integrity.departures.join("; "));
  assert.deepEqual(new Set(Object.values(results(r))), new Set(["did_not_recreate"]));
  /* a part that is not a ZIP among good ones is named, and nothing is thrown */
  const cf = caseFile({ parts: 2 });
  const r2 = await CC.checkCaseFile({ parts: [cf.parts[0], new Uint8Array([1, 2, 3])] });
  assert.ok(r2.integrity.departures.includes(W("case-checker.check.part_given_problem", { given: 2, problem: W("case-checker.problem.part_zip_archive") })));
});

test("R2 R11: a changed byte in a carried file differs for each finding that needs it; a missing part makes its findings recreated_in_part, naming each file to fetch", async () => {
  const r = await check({ edit: (b) => { const x = Buffer.from(present(b.get(CG.caseFilePath("document", MINUTES)))); x[3] = (x[3] ?? 0) ^ 1; b.set(CG.caseFilePath("document", MINUTES), x); } });
  assert.equal(findingIn(r, A).result, "did_not_recreate");
  assert.ok(hasLike(findingIn(r, A).differs, "integrity", "case-checker.check.file_differs_manifest", { path: CG.caseFilePath("document", MINUTES) }));
  assert.equal(findingIn(r, C).result, "recreated");     /* C's chain does not reach the minutes */
  /* bytes the manifest lists consistently, but not the bytes the signed materials block fingerprints */
  const swapped = await check({ mutate: (t) => t.set(CG.caseFilePath("document", MINUTES), "%PDF other minutes") });
  assert.deepEqual(swapped.integrity.departures, []);
  assert.ok(hasLike(findingIn(swapped, A).differs, "integrity", "case-checker.check.carried_not_signed_bytes",
    { carried: W("case-checker.check.carried_document", { ref: MINUTES }), sha: sha(MINUTES_BYTES) }));
  assert.equal(findingIn(swapped, C).result, "recreated");
  /* a part fingerprint the manifest lists falsely is a departure of the whole case */
  const fp = await check({ parts: 2, manifest: (m) => { present(m.parts[1]).sha256 = sha("not it"); } });
  assert.ok(fp.integrity.departures.includes(W("case-checker.push.part_files_recompute", { index: 2, sha256: sha("not it") })), fp.integrity.departures.join("; "));
  assert.deepEqual(new Set(Object.values(results(fp))), new Set(["did_not_recreate"]));
  /* a file absent from its part: missing for the findings needing it, named with its fingerprint */
  const gone = await check({ edit: (b) => b.delete(CG.caseFilePath("document", MEMO)) });
  assert.equal(findingIn(gone, A).result, "recreated_in_part");
  assert.equal(findingIn(gone, B).result, "recreated_in_part");
  assert.ok(findingIn(gone, A).missing.some((e) => e.sha256 === sha(MEMO_BYTES)
    && e.detail.includes(W("case-checker.check.fetch_material", { kind: W("case-checker.check.kind_document"), sha: sha(MEMO_BYTES) }))));
  assert.equal(findingIn(gone, C).result, "recreated");
  /* a whole part missing (part 2 of 2 not given) */
  const two = caseFile({ parts: 2 });
  const half = await CC.checkCaseFile({ parts: [two.parts[0]] });
  assert.equal(present(half.integrity.parts.find((p) => p.index === 2)).state, "missing");
  assert.deepEqual(new Set(Object.values(results(half))), new Set(["recreated_in_part"]));
  assert.ok(half.findings.every((f) => f.differs.length === 0 && f.missing.length > 0));
});

test("R19: readCaseFile answers the manifest, every file with its kind, fingerprint, size and carried bytes, and the departures; pure and never throws", () => {
  const cf = caseFile({ parts: 2 });
  const r = CC.readCaseFile(cf.parts);
  assert.deepEqual(r.manifest, cf.manifest);
  assert.deepEqual(r.departures, []);
  assert.equal(r.files.length, cf.manifest.files.length);
  for (const f of r.files) {
    const row = present(cf.manifest.files.find((x) => x.path === f.path));
    assert.equal(f.kind, row.kind); assert.equal(f.sha256, row.sha256); assert.equal(f.bytes, row.bytes); assert.equal(f.state, "intact");
    assert.equal(sha(Buffer.from(present(f.content))), row.sha256);
  }
  assert.equal(present(r.files.find((f) => f.kind === "finding" && f.finding === A)).path, CG.caseFilePath("finding", A));
  assert.equal(present(r.files.find((f) => f.kind === "document" && f.ref === MINUTES)).path, CG.caseFilePath("document", MINUTES));
  /* negative controls: an unlisted entry, a tampered file, a missing part, junk */
  const extra = caseFile({ unlisted: new Map([["extra.txt", Buffer.from("hi")]]) });
  const tampered = CC.readCaseFile(caseFile({ edit: (b) => b.set(CG.caseFilePath("finding", C), Buffer.from("changed")) }).parts);
  const t = present(tampered.files.find((f) => f.path === CG.caseFilePath("finding", C)));
  assert.equal(t.state, "differs"); assert.equal(t.content, null);
  const half = CC.readCaseFile([cf.parts[1]]);
  assert.ok(half.files.some((f) => f.state === "missing"));
  for (const junk of [undefined, null, [], [null], ["x"], [new Uint8Array(3)]]) {
    const j = CC.readCaseFile(junk);
    assert.ok(Array.isArray(j.departures) && j.departures.length > 0);
    assert.ok(Array.isArray(j.files));
  }
  assert.equal(extra.parts.length, 1);
  /* the unlisted entry is named, and every listed file is still read */
  const ex = CC.readCaseFile(extra.parts);
  assert.ok(ex.departures.includes(W("case-checker.push.part_given_carries_manifest_list", { given: 1, name: "extra.txt" })), ex.departures.join(" | "));
  assert.equal(ex.files.some((f) => f.path === "extra.txt"), false);
  assert.ok(ex.files.every((f) => f.state === "intact"));
});

test("R3: the case document's signature and each member's verify over their statements; a forged one differs for the case and every finding; a key the case file does not list differs", async () => {
  const r = await check();
  assert.equal(present(r.signatures.case).verified, true);
  assert.equal(present(r.signatures.case).listed_in_case_file, true);
  assert.deepEqual(r.signatures.findings.map((s) => [s.finding, s.verified]), [[A, true], [C, true]]);
  /* forged: the case document signed by a key the case file does not list */
  const forged = await check({ caseSigner: "mallory" });
  assert.equal(present(forged.signatures.case).verified, false);
  assert.equal(present(forged.signatures.case).reason, "UNKNOWN_KEY");
  assert.deepEqual(new Set(Object.values(results(forged))), new Set(["did_not_recreate"]));
  assert.ok(forged.findings.every((f) => hasLike(f.differs, "signature", "case-checker.check.case_signature_says", { words: W("case-checker.text.made_key_case") })));
  /* a signature over other bytes */
  const wrong = await check({ mutate: (t) => t.set(CG.caseFilePath("case_signature"), present(t.get(CG.caseFilePath("finding_signature", A)))) });
  assert.equal(present(wrong.signatures.case).verified, false);
  assert.deepEqual(new Set(Object.values(results(wrong))), new Set(["did_not_recreate"]));
  /* a member's signature by an unlisted key differs for that member */
  const fsig = await check({ findingSigner: "mallory" });
  assert.equal(findingIn(fsig, A).result, "did_not_recreate");
  assert.ok(hasLike(findingIn(fsig, A).differs, "signature", "case-checker.check.finding_signature_says", { id: A, words: W("case-checker.text.made_key_case") }));
});

test("R3: with the group's published keys each signing key is said to be among them or not; without them the answer says they were not checked", async () => {
  const none = await check();
  assert.equal(none.signatures.keys_checked, false);
  assert.equal(none.signatures.keys_statement, CC.KEYS_NOT_CHECKED_STATEMENT);
  assert.equal("among_published_keys" in present(none.signatures.case), false);
  const all = await check({}, { keys: ["group", "alice", "bob"].map((k) => keyFor(k).line) });
  assert.equal(all.signatures.keys_checked, true);
  assert.equal(all.signatures.keys_statement, null);
  assert.equal(present(all.signatures.case).among_published_keys, true);
  assert.deepEqual(results(all), ALL_RECREATED);
  /* the case document's key is not among the group's published keys: it differs */
  const notPublished = await check({}, { keys: [keyFor("alice").line, keyFor("bob").line] });
  assert.equal(present(notPublished.signatures.case).among_published_keys, false);
  assert.equal(present(notPublished.signatures.case).verified, false);
  assert.ok(notPublished.findings.every((f) => f.result === "did_not_recreate"));
});

test("R3 R8 (K1275): material from a source whose identity is withheld recreates like any other, and a forged attesting member's signature on it differs for each finding whose chain reaches it", async () => {
  const clean = await check();
  const memoRows = clean.signatures.attestations.filter((a) => a.ref === MEMO);
  assert.deepEqual(memoRows.map((a) => [a.by_kind, a.state]), [["member", "checked"], ["group", "checked"]]);
  const forged = await check({ memoAccountSigner: "mallory" });
  assert.equal(present(forged.signatures.attestations.find((a) => a.ref === MEMO && a.by_kind === "member")).state, "fails");
  assert.equal(findingIn(forged, A).result, "did_not_recreate");
  assert.equal(findingIn(forged, B).result, "did_not_recreate");
  assert.ok(hasLike(findingIn(forged, B).differs, "signature", "case-checker.check.member_account_says", { ref: MEMO, words: W("case-checker.text.made_key_case") }));
  assert.equal(findingIn(forged, C).result, "recreated");
  /* an account whose words were changed after signing */
  const changed = await check({ memoAccountSigned: "Some other words." });
  assert.equal(findingIn(changed, B).result, "did_not_recreate");
  /* a group row is the case document's signature: it fails with it */
  const unsigned = await check({ caseSigner: "mallory" });
  assert.ok(unsigned.signatures.attestations.filter((a) => a.by_kind === "group").every((a) => a.state === "fails"));
  /* a project row must name a material the manifest lists */
  const noFile = await check({ mutate: (t) => { t.delete(CG.caseFilePath("document", MINUTES)); t.delete(CG.caseFilePath("extracted_text", MINUTES)); } });
  assert.equal(present(noFile.signatures.attestations.find((a) => a.by_kind === "project")).state, "fails");
});

test("R3 (N530): a member's account is verified over signatures.captureAccountStatement in the ratify namespace, and over no other spelling of it", async () => {
  assert.equal(CC.accountStatement, captureAccountStatement, "the very function signatures provides");
  /* signed over that statement: checked */
  const over = await check({ memoAccountMessage: captureAccountStatement(sha(MEMO_BYTES), MEMO_ACCOUNT) });
  assert.equal(present(over.signatures.attestations.find((a) => a.ref === MEMO && a.by_kind === "member")).state, "checked");
  assert.deepEqual(results(over), ALL_RECREATED);
  /* signed over a near spelling of it, or over another statement: fails for each finding whose chain reaches the memo */
  for (const bad of [`bio-capture-account ${sha(MEMO_BYTES)} \n${MEMO_ACCOUNT}`, `bio-capture-account ${sha(MEMO_BYTES)}\n${MEMO_ACCOUNT}\n`,
                     `bio-capture-account\n${sha(MEMO_BYTES)}\n${MEMO_ACCOUNT}`, String(ratifyStatement(MEMO, sha(MEMO_BYTES)))]) {
    const r = await check({ memoAccountMessage: Buffer.from(bad) });
    assert.equal(present(r.signatures.attestations.find((a) => a.ref === MEMO && a.by_kind === "member")).state, "fails", bad);
    assert.equal(findingIn(r, A).result, "did_not_recreate"); assert.equal(findingIn(r, B).result, "did_not_recreate");
    assert.equal(findingIn(r, C).result, "recreated");
  }
  /* signed over that statement, but in another namespace */
  const ns = await check({ memoAccountNamespace: NS_RELEASE });
  assert.equal(present(ns.signatures.attestations.find((a) => a.ref === MEMO && a.by_kind === "member")).state, "fails");
  assert.ok(hasLike(findingIn(ns, B).differs, "signature", "case-checker.check.member_account_says", { ref: MEMO, words: W("case-checker.text.made_purpose") }));
});

test("R4: each relied-on passage is found where it is said to be; a moved passage or a wrong content id differs, and extracted text not carried is missing", async () => {
  const moved = await check({ quoted: "Adjourned at nine." });             /* on page 2, said to be on page 1 */
  assert.equal(findingIn(moved, A).result, "did_not_recreate");
  assert.ok(hasLike(findingIn(moved, A).differs, "passage", "case-checker.check.passage_not_found", { where: W("case-checker.where", { document: MINUTES_SHA, id: A }) }));
  const forgedRows = /** @param {readonly object[] | undefined} rows */ (rows) => present(rows) .map((p) => ({ ...p, content_id: sha("another") }));
  const forged = await check({ signedPassages: { [A]: forgedRows(passagesOfFixture()[A]) }, mutate: (t) =>
    t.set(CG.caseFilePath("passages", A), JSON.stringify(forgedRows(passagesOfFixture()[A]))) });
  assert.ok(hasLike(findingIn(forged, A).differs, "passage", "case-checker.check.passage_content_id_differs",
    { where: W("case-checker.where", { document: MINUTES_SHA, id: A }), content_id: sha("another") }));
  /* the carried file must say what the signed document states: only the document is signed */
  const unsigned = await check({ mutate: (t) => t.set(CG.caseFilePath("passages", A), JSON.stringify(forgedRows(passagesOfFixture()[A]))) });
  assert.ok(hasLike(findingIn(unsigned, A).differs, "passage", "case-checker.check.carried_passages_differ", { id: A }));
  const noText = await check({ edit: (b) => b.delete(CG.caseFilePath("extracted_text", MINUTES)) });
  assert.equal(findingIn(noText, A).result, "recreated_in_part");
  const whereMinutes = W("case-checker.where", { document: MINUTES_SHA, id: A });
  assert.ok(findingIn(noText, A).missing.some((e) => e.check === "passage" && e.detail.startsWith(W("case-checker.check.passage_text_not_carried", { where: whereMinutes }))
    && e.detail.includes(W("case-checker.check.fetch_material", { kind: W("case-checker.check.kind_document"), sha: MINUTES_SHA }))));
  /* the text at an extent */
  const units = CG.extractedTextOf([{ extent: { kind: "pdf-page", page: 0 }, ref: "p1", text: "one" }, { extent: { kind: "pdf-page", page: 1 }, ref: "p2", text: "two" }]);
  assert.equal(CC.textAtExtent(units, { kind: "pdf-page", page: 1 }), "two");
  assert.equal(CC.textAtExtent(units, { kind: "pdf-page", page: 0, rect: [0, 0, 10, 10] }), "one");
  assert.equal(CC.textAtExtent(units, { kind: "document" }), "one\ntwo");
  assert.equal(CC.textAtExtent(units, { kind: "pdf-page", page: 5 }), null);
  assert.equal(CC.textAtExtent("not json", { kind: "document" }), null);
});

test("R5: each pair recomputes at the stated method version; a changed recorded grade differs naming the axis, the recorded and the recomputed grade; an unknown version is missing naming it", async () => {
  const r = await check();
  assert.deepEqual(findingIn(r, A).pair, { capture: { state: "graded", grade: "B" }, connection: { state: "graded", grade: "B" }, testimony: { state: "unrated", grade: null } });
  const changed = await check({ recorded: (p) => ({ ...p, [A]: { ...present(p[A]), capture: { state: "graded", grade: "A" } } }) });
  const d = present(findingIn(changed, A).differs.find((e) => e.check === "grade"));
  assert.deepEqual([d.axis, d.recorded, d.recomputed], ["capture", "A", "B"]);
  assert.equal(findingIn(changed, A).result, "did_not_recreate");
  /* the answer a leg states for the finding it rests on recomputes too: changed, it differs for both */
  const legFacts = gradingFacts(); present(present(present(legFacts[A]).legs[1]).answer).capture = { state: "graded", grade: "D" };
  const leg = await check({ signedFacts: legFacts, mutate: (t) => t.set(CG.caseFilePath("grading_facts", A), JSON.stringify(legFacts[A])) });
  assert.ok(findingIn(leg, B).differs.some((e) => e.check === "grade" && e.recorded === "D" && e.detail === W("case-checker.check.grade_differs",
    { axis: e.axis, from: W("case-checker.from.grading_facts", { from: A }), recorded: e.recorded, id: B, recomputed: e.recomputed })));
  assert.ok(hasLike(findingIn(leg, A).differs, "grade", "case-checker.check.rests_on_unrecomputed", { parent: A, id: B, axis: "capture" }));
  /* the carried grading facts must be what the signed document states */
  const lied = await check({ mutate: (t) => t.set(CG.caseFilePath("grading_facts", C), JSON.stringify({ legs: [] })) });
  assert.ok(hasLike(findingIn(lied, C).differs, "grade", "case-checker.check.carried_facts_differ", { id: C }));
  /* a version this checker does not hold */
  /* the version the case file states is replaced, whichever it is (strength R31 moves the current one) */
  const unknown = await check({ mutate: (t) => {
    const doc = present(t.get(CG.caseFilePath("case_document")));
    assert.match(doc, /grading: "bio-grading\/\d+"/);
    t.set(CG.caseFilePath("case_document"), doc.replace(/grading: "bio-grading\/\d+"/, 'grading: "bio-grading/99"'));
  } });
  for (const f of unknown.findings) {
    assert.ok(f.missing.some((e) => e.check === "grade" && e.version === "bio-grading/99"
      && e.detail === W("case-checker.check.grading_method_not_held", { version: "bio-grading/99", held: GRADING_METHOD_VERSIONS.join(", ") })), f.finding);
    assert.equal(f.pair, null);
  }
});

test("R6: a load-bearing member reaching the bar answers true; one short of it false, naming each axis, and that differs; a supporting member is not_asked; a case with no bar no_bar", async () => {
  const r = await check();
  assert.equal(findingIn(r, A).bar_met, true);
  assert.equal(findingIn(r, C).bar_met, "not_asked");
  assert.equal(findingIn(r, B).bar_met, "not_asked");
  const high = await check({ bar: { declared: true, capture: "A", connection: "A" } });
  assert.equal(findingIn(high, A).bar_met, false);
  assert.deepEqual(findingIn(high, A).differs.filter((e) => e.check === "bar").map((e) => [e.axis, e.bar]), [["capture", "A"], ["connection", "A"]]);
  assert.equal(findingIn(high, A).result, "did_not_recreate");
  assert.equal(findingIn(high, C).bar_met, "not_asked");
  const none = await check({ bar: { declared: false, capture: null, connection: null } });
  assert.equal(findingIn(none, A).bar_met, "no_bar");
});

test("R7: the publication checks run over the case document; a refusal differs for the case; record-bound arms are named unasked; a stated catalogue version not the checker's is said", async () => {
  const r = await check();
  assert.equal(r.publication_checks.ran, true);
  assert.deepEqual(r.publication_checks.findings, []);
  assert.equal(r.publication_checks.stated_version, CATALOG_VERSION);
  assert.equal(r.publication_checks.checker_version, CATALOG_VERSION);
  assert.equal(r.publication_checks.statement, null);
  assert.ok(r.publication_checks.unasked.some((u) => /C-21\.1/.test(u)));
  const refused = await check({ mutate: (t) => t.set(CG.caseFilePath("case_document"), present(t.get(CG.caseFilePath("case_document"))).replace('case_scope: "Who approved the lease, and on what record."', 'case_scope: ""')) });
  assert.ok(refused.publication_checks.findings.some((x) => checkOf(x) === "C-41.5"));
  assert.ok(refused.findings.every((f) => f.result === "did_not_recreate" && hasLike(f.differs, "publication", "case-checker.check.publication_check_fails", { check: "C-41.5" })));
  const older = await check({ mutate: (t) => t.set(CG.caseFilePath("case_document"), present(t.get(CG.caseFilePath("case_document"))).replace(`checks: "${CATALOG_VERSION}"`, 'checks: "1.0.0"')) });
  assert.equal(older.publication_checks.stated_version, "1.0.0");
  assert.equal(older.publication_checks.statement, CC.CHECKS_VERSION_STATEMENT("1.0.0", CATALOG_VERSION));
  assert.equal(older.publication_checks.statement, W("case-checker.text.publication_checks_ran", { own: CATALOG_VERSION, stated: "1.0.0" }));
  assert.equal(CC.CHECKS_VERSION_STATEMENT(null, CATALOG_VERSION), W("case-checker.text.publication_checks_ran", { own: CATALOG_VERSION, stated: W("case-checker.check.none") }));
});

test("R8: every material a load-bearing chain reaches is listed included and carried whole; listed not included differs, and carried bytes missing are missing", async () => {
  const notIncluded = await check({ memoIncluded: false, mutate: (t) => { t.delete(CG.caseFilePath("document", MEMO)); t.delete(CG.caseFilePath("extracted_text", MEMO)); } });
  assert.equal(findingIn(notIncluded, A).result, "did_not_recreate");
  assert.ok(hasLike(findingIn(notIncluded, A).differs, "presentability", "case-checker.check.load_bearing_not_whole", { id: A, what: W("case-checker.check.the_document", { ref: MEMO }) }));
  /* B is reached, not a load-bearing member: not asked to be presentable, and nothing it lacks is missing */
  assert.equal(findingIn(notIncluded, B).result, "recreated");
  const more = gradingFacts(); present(more[A]).legs.push({ target: "INFO-2026-0077-gone", kind: "document", role: "supports", grade: "C", grade_axis: "capture", grade_source: "capture" });
  const unlisted = await check({ facts: more });
  assert.ok(hasLike(findingIn(unlisted, A).differs, "presentability", "case-checker.check.chain_reaches_unlisted", { id: A, kind: "document", target: "INFO-2026-0077-gone" }));
  const gone = await check({ edit: (b) => b.delete(CG.caseFilePath("document", MINUTES)) });
  assert.equal(findingIn(gone, A).result, "recreated_in_part");
  assert.ok(findingIn(gone, A).missing.some((e) => e.check === "presentability" && e.origin === "https://records.example/minutes.pdf"));
});

test("R8 R1 (T37; N757, DEC-180 (4), K2206): a photo carried as its copy is presentable when the copy is carried at its digest, its extracted text and the original's bytes not asked; the answer's obscured states each such row with its label; a /3 case file recreates", async () => {
  const r = await check({ obscureMemo: true });
  assert.equal(r.format, "bio-case-file/3");
  assert.deepEqual(r.integrity.departures, []);
  assert.deepEqual(results(r), ALL_RECREATED);
  assert.deepEqual(r.obscured, [{ ref: MEMO, sha: sha(MEMO_BYTES), copy: COPY_SHA, label: OBSCURED_LABEL }]);
  assert.equal(r.complete_edition.equal, true, r.complete_edition.detail ?? undefined);
  assert.equal(present(r.integrity.files.find((f) => f.kind === "obscured")).state, "intact");
  /* the attestations of the photo are checked as before: the member's account is over the original's SHA-256 */
  assert.deepEqual(r.signatures.attestations.filter((a) => a.ref === MEMO).map((a) => [a.by_kind, a.state]), [["member", "checked"], ["group", "checked"]]);
  /* R16: the same arguments, the same answer */
  assert.equal(canonicalJson(r), canonicalJson(await check({ obscureMemo: true })));
});

test("R8 R9 R2 (T37; N757): a copy listed but not carried is missing naming the copy, for each finding whose chain reaches it (presentability for a load-bearing member), and supplied later it fills; carried with other bytes it differs", async () => {
  const path = CG.caseFilePath("obscured", MEMO);
  const cf = caseFile({ obscureMemo: true, edit: (b) => b.delete(path) });
  const gone = await CC.checkCaseFile({ parts: cf.parts });
  assert.deepEqual(results(gone), { [A]: "recreated_in_part", [C]: "recreated", [B]: "recreated_in_part" });
  const fetch = like("case-checker.check.copy_not_carried_fetch", { what: W("case-checker.check.the_document", { ref: MEMO }), sha: COPY_SHA });
  assert.ok(findingIn(gone, A).missing.some((e) => e.check === "presentability" && e.copy === COPY_SHA && e.sha256 === COPY_SHA && fetch.test(e.detail)));
  assert.ok(findingIn(gone, B).missing.some((e) => e.check === "integrity" && e.copy === COPY_SHA && fetch.test(e.detail)));
  /* the original's bytes and extracted text are not asked, and nothing differs */
  for (const id of [A, B]) {
    assert.deepEqual(findingIn(gone, id).differs, [], id);
    assert.equal(findingIn(gone, id).missing.some((e) => e.sha256 === sha(MEMO_BYTES)), false, id);
  }
  assert.deepEqual(gone.integrity.documents.wanted.map((w) => [w.path, w.kind, w.sha256]), [[path, "obscured", COPY_SHA]]);
  assert.deepEqual(gone.obscured, [{ ref: MEMO, sha: sha(MEMO_BYTES), copy: COPY_SHA, label: OBSCURED_LABEL }]);
  /* R9: the copy's bytes supplied later fill it */
  const filled = await CC.checkCaseFile({ parts: cf.parts, documents: [Buffer.from(COPY_BYTES)] });
  assert.deepEqual(results(filled), ALL_RECREATED);
  assert.deepEqual(filled.integrity.documents.used, [COPY_SHA]);
  /* the original's bytes supplied fill nothing: the case names the copy */
  const original = await CC.checkCaseFile({ parts: cf.parts, documents: [Buffer.from(MEMO_BYTES)] });
  assert.equal(findingIn(original, A).result, "recreated_in_part");
  assert.deepEqual(original.integrity.documents.unmatched.map((u) => u.sha256), [sha(MEMO_BYTES)]);
  /* R2: carried with other bytes, it differs for each finding whose chain reaches it */
  const other = await check({ obscureMemo: true, edit: (b) => b.set(path, Buffer.from("%PDF-1.7 the memo, uncovered")) });
  assert.equal(findingIn(other, A).result, "did_not_recreate");
  assert.equal(findingIn(other, B).result, "did_not_recreate");
  assert.ok(hasLike(findingIn(other, A).differs, "integrity", "case-checker.check.file_differs_manifest", { path }));
  assert.equal(findingIn(other, C).result, "recreated");
});

test("R8 R2 (T37; case-grammar R13): a case file that also carries the original of a photo carried as its copy departs, and no finding recreates; one naming a copy no file carries departs too", async () => {
  const both = await check({ obscureMemo: true, mutate: (t) => t.set(CG.caseFilePath("document", MEMO), MEMO_BYTES) });
  assert.ok(both.integrity.departures.length > 0);
  assert.equal(both.integrity.intact, false);
  assert.deepEqual(new Set(Object.values(results(both))), new Set(["did_not_recreate"]));
  assert.ok(both.findings.every((f) => f.differs.some((e) => e.check === "integrity" && e.about === "case file")));
  /* the row names a copy the case file does not list at all: a departure, and the copy is named to fetch */
  const unlisted = await check({ obscureMemo: true, mutate: (t) => t.delete(CG.caseFilePath("obscured", MEMO)) });
  assert.ok(unlisted.integrity.departures.length > 0);
  assert.deepEqual(new Set(Object.values(results(unlisted))), new Set(["did_not_recreate"]));
  assert.ok(findingIn(unlisted, A).missing.some((e) => e.check === "presentability" && e.copy === COPY_SHA));
  /* an obscured file no row names departs */
  const stray = await check({ mutate: (t) => t.set(CG.caseFilePath("obscured", MINUTES), COPY_BYTES) });
  assert.ok(stray.integrity.departures.length > 0);
  assert.deepEqual(new Set(Object.values(results(stray))), new Set(["did_not_recreate"]));
});

test("R8 R14 (T37): a /2 case file and a /1 one, which carry no copy, still recreate as they did, with obscured []", async () => {
  /** @type {Array<[FixtureOptions, string]>} */
  const formats = [[{}, "bio-case-file/1"], [{ criteria: [] }, "bio-case-file/2"]];
  for (const [opts, format] of formats) {
    const r = await check(opts);
    assert.equal(r.format, format);
    assert.deepEqual(r.integrity.departures, [], format);
    assert.deepEqual(results(r), ALL_RECREATED, format);
    assert.deepEqual(r.obscured, [], format);
  }
});

test("R9: a document supplied later that matches a missing file's fingerprint fills the gap and the finding is re-checked; one that matches nothing is named and never used; every file to supply is named (K2143)", async () => {
  const cf = caseFile({ edit: (b) => b.delete(CG.caseFilePath("document", MINUTES)) });
  const before = await CC.checkCaseFile({ parts: cf.parts });
  assert.equal(findingIn(before, A).result, "recreated_in_part");
  const after = await CC.checkCaseFile({ parts: cf.parts, documents: [Buffer.from(MINUTES_BYTES)] });
  assert.deepEqual(results(after), ALL_RECREATED);
  assert.deepEqual(after.integrity.documents.used, [sha(MINUTES_BYTES)]);
  /* the files to supply (K2143): named before, in the manifest's order; none once supplied */
  const path = CG.caseFilePath("document", MINUTES);
  assert.deepEqual(before.integrity.documents.wanted, [{ path, kind: "document", sha256: sha(MINUTES_BYTES), detail: W("case-checker.check.not_carried_fetch", { what: path, sha: sha(MINUTES_BYTES) }) }]);
  assert.deepEqual(after.integrity.documents.wanted, []);
  assert.deepEqual((await check()).integrity.documents.wanted, []);
  assert.equal(present(after.integrity.files.find((f) => f.path === CG.caseFilePath("document", MINUTES))).state, "supplied");
  const stranger = await CC.checkCaseFile({ parts: cf.parts, documents: [Buffer.from("some other document")] });
  assert.equal(findingIn(stranger, A).result, "recreated_in_part");
  assert.deepEqual(stranger.integrity.documents.unmatched.map((u) => u.sha256), [sha("some other document")]);
  assert.equal(present(stranger.integrity.documents.unmatched[0]).detail, W("case-checker.check.supplied_matches_nothing", { sha: sha("some other document") }));
  assert.deepEqual(stranger.integrity.documents.used, []);
  /* bytes matching a file that is carried are not "used": nothing was missing there */
  const carried = await check({}, { documents: [Buffer.from(MINUTES_BYTES)] });
  assert.equal(carried.integrity.documents.unmatched.length, 1);
});

test("R9 R20 R11 (N599): a supplied document whose SHA-256 is a calculation input's stated hash fills that input when the case file lacks it, absent or carried with other bytes; the calculation recomputes and every finding resting on it re-checks", async () => {
  const doc = Buffer.from(CALC_INPUT);
  const filledRight = /** @param {CaseCheck} r */ (r) => {
    assert.deepEqual(r.calculations.map((c) => [c.calc, c.result, c.differs, c.missing, c.supplied]), [[CALC, "agrees", [], [], [{ input: "pay", sha256: CALC_INPUT_SHA }]]]);
    assert.deepEqual(results(r), ALL_RECREATED);
    assert.deepEqual(r.integrity.documents.used, [CALC_INPUT_SHA]);
    assert.deepEqual(r.integrity.documents.unmatched, []);
  };
  /* absent: the manifest does not list the input at all */
  const absent = caseFile({ withCalculation: true, dropCalcInput: true });
  assert.equal(findingIn(await CC.checkCaseFile({ parts: absent.parts }), A).result, "recreated_in_part");
  filledRight(await CC.checkCaseFile({ parts: absent.parts, documents: [doc] }));
  /* listed, but its part does not carry it */
  const notCarried = caseFile({ withCalculation: true, edit: (b) => { for (const k of [...b.keys()]) if (present(k).includes(CALC_INPUT_SHA)) b.delete(k); } });
  filledRight(await CC.checkCaseFile({ parts: notCarried.parts, documents: [doc] }));
  /* carried with other bytes: the input is filled, and the carried file still reads as differing from the manifest */
  const other = caseFile({ withCalculation: true, edit: (b) => { for (const k of [...b.keys()]) if (present(k).includes(CALC_INPUT_SHA)) b.set(k, Buffer.from(CALC_INPUT.replace('"60"', '"6"'))); } });
  const otherBefore = await CC.checkCaseFile({ parts: other.parts });
  assert.equal(present(otherBefore.calculations[0]).result, "not_recomputed");
  assert.equal(findingIn(otherBefore, A).result, "recreated_in_part");
  const otherAfter = await CC.checkCaseFile({ parts: other.parts, documents: [doc] });
  filledRight(otherAfter);
  assert.equal(present(otherAfter.integrity.files.find((f) => f.path.includes(CALC_INPUT_SHA))).state, "differs");
  assert.equal(otherAfter.integrity.intact, false);
  /* carried with other bytes: wanted until a document fills it */
  assert.deepEqual(otherBefore.integrity.documents.wanted.map((w) => [w.kind, w.sha256]), [["calculation", CALC_INPUT_SHA]]);
  assert.match(present(otherBefore.integrity.documents.wanted[0]).detail, like("case-checker.check.carried_other_bytes_fetch", { sha: CALC_INPUT_SHA }));
  assert.deepEqual(otherAfter.integrity.documents.wanted, []);
  /* bytes that are not the input fill nothing and are named; bytes matching an input carried intact are not used */
  const stranger = await CC.checkCaseFile({ parts: absent.parts, documents: [Buffer.from(CALC_INPUT.replace('"60"', '"61"'))] });
  assert.equal(present(stranger.calculations[0]).result, "not_recomputed");
  assert.equal("supplied" in present(stranger.calculations[0]), false);
  assert.equal(findingIn(stranger, A).result, "recreated_in_part");
  assert.deepEqual(stranger.integrity.documents.used, []);
  assert.equal(present(stranger.integrity.documents.unmatched[0]).detail, W("case-checker.check.supplied_matches_nothing", { sha: sha(CALC_INPUT.replace('"60"', '"61"')) }));
  const intact = await check({ withCalculation: true }, { documents: [doc] });
  assert.deepEqual([intact.integrity.documents.used, intact.integrity.documents.unmatched.map((u) => u.sha256)], [[], [CALC_INPUT_SHA]]);
  assert.equal("supplied" in present(intact.calculations[0]), false);
  /* the filled input recomputes for real: a stated result it does not give differs, and the finding resting on it does not recreate */
  const row = calcRow();
  const wrong = await check({ withCalculation: true, dropCalcInput: true, calcRow: { results: { [row.result_key]: { value: "3", sign: "+", precision: "exact" } } } }, { documents: [doc] });
  assert.equal(present(wrong.calculations[0]).result, "differs");
  assert.equal(findingIn(wrong, A).result, "did_not_recreate");
  assert.equal(findingIn(wrong, C).result, "recreated");
  /* a method version this checker does not hold: the input is filled, the calculation still not recomputed, naming the version */
  const later = await check({ withCalculation: true, dropCalcInput: true, calcRow: { method_version: "bio-calc/9" } }, { documents: [doc] });
  assert.equal(present(later.calculations[0]).result, "not_recomputed");
  assert.deepEqual(present(later.calculations[0]).missing.map((e) => e.version), ["bio-calc/9"]);
  assert.deepEqual(later.integrity.documents.used, [CALC_INPUT_SHA]);
  /* one document filling a missing file and the input together, each named once; R16: the same arguments, the same answer */
  const both = caseFile({ withCalculation: true, dropCalcInput: true, edit: (b) => b.delete(CG.caseFilePath("document", MINUTES)) });
  const args = { parts: both.parts, documents: [Buffer.from(MINUTES_BYTES), doc, doc] };
  const r = await CC.checkCaseFile(args);
  assert.deepEqual(results(r), ALL_RECREATED);
  assert.deepEqual(r.integrity.documents.used, [sha(MINUTES_BYTES), CALC_INPUT_SHA]);
  assert.equal(canonicalJson(r), canonicalJson(await CC.checkCaseFile(args)));
});

test("R10: the carried complete edition equals the one the rest of the case file renders; a different one differs for the case", async () => {
  const r = await check();
  assert.equal(r.complete_edition.equal, true);
  assert.equal(r.complete_edition.sha256, r.complete_edition.rendered_sha256);
  const other = await check({ completeEdition: "<!doctype html><p>another edition</p>" });
  assert.equal(other.complete_edition.equal, false);
  assert.deepEqual(new Set(Object.values(results(other))), new Set(["did_not_recreate"]));
  assert.ok(other.findings.every((f) => hasLike(f.differs, "complete_edition", "case-checker.check.complete_edition_differs")));
});

/* R10 (DEC-124; K1365 (1)): a `/6` case file as published before T31, built and packed by this fixture on `main` @
   d2b7451b80 (the commit T31 opened from) and kept whole as bytes, so its complete edition is the one rendered then. */
const BEFORE_T31 = readFileSync(new URL("./case-file-6-before-T31.zip", import.meta.url));

test("R10: a bio-case-document/6 case file whose complete edition was rendered before T31 still compares equal, with no differs entry", async () => {
  const r = await CC.checkCaseFile({ parts: [new Uint8Array(BEFORE_T31)] });
  const doc = r.integrity.files.find((f) => f.kind === "case_document");
  assert.ok(doc && doc.state === "intact");
  assert.equal(r.complete_edition.equal, true, r.complete_edition.detail ?? undefined);
  assert.equal(r.complete_edition.sha256, r.complete_edition.rendered_sha256);
  for (const f of r.findings) assert.deepEqual(f.differs, [], f.finding);
  assert.deepEqual(results(r), ALL_RECREATED);
  /* and it is the edition that names the product as it was then */
  const read = CC.readCaseFile([new Uint8Array(BEFORE_T31)]);
  const edition = new TextDecoder().decode(present(present(read.files.find((f) => f.kind === "complete_edition")).content));
  assert.match(new TextDecoder().decode(present(present(read.files.find((f) => f.kind === "case_document")).content)), /^---\nformat: bio-case-document\/6\n/);
  assert.ok(edition.includes("Made with CivicOS") && !edition.includes("Civicsmith"));
});

test("R10: a bio-case-document/7 case file compares its complete edition rendered with the name Civicsmith; one carrying the CivicOS words differs for the case", async () => {
  /** @type {FixtureOptions} */
  const seven = { format: "bio-case-document/7" };
  const r = await check(seven);
  assert.equal(r.complete_edition.equal, true, r.complete_edition.detail ?? undefined);
  assert.deepEqual(results(r), ALL_RECREATED);
  const edition = present(caseFile(seven).bytesOf.get(CG.caseFilePath("complete_edition"))).toString("utf8");
  assert.ok(edition.includes("Civicsmith") && !edition.includes("CivicOS"));
  /* the same /7 case file carrying an edition in the old words: the rest renders another edition, so it differs */
  const old = await check({ ...seven, completeEdition: edition.replaceAll("Civicsmith", "CivicOS") });
  assert.equal(old.complete_edition.equal, false);
  assert.deepEqual(new Set(Object.values(results(old))), new Set(["did_not_recreate"]));
  assert.ok(old.findings.every((f) => hasLike(f.differs, "complete_edition", "case-checker.check.complete_edition_differs")));
  /* and a /6 case file carrying the new words differs the same way */
  const six = present(caseFile().bytesOf.get(CG.caseFilePath("complete_edition"))).toString("utf8");
  const renamed = await check({ completeEdition: six.replaceAll("CivicOS", "Civicsmith") });
  assert.equal(renamed.complete_edition.equal, false);
});

test("R10 R25 (T51-142): a bio-case-document/8 case file is accepted as a /7 one is, and compares its complete edition rendered in its own format's words; a /7 case file stays as it was", async () => {
  /** @type {FixtureOptions} */
  const eight = { format: "bio-case-document/8" };
  const r = await check(eight);
  assert.equal(r.complete_edition.equal, true, r.complete_edition.detail ?? undefined);
  assert.deepEqual(r.integrity.departures, []);
  assert.deepEqual(results(r), ALL_RECREATED);
  const edition8 = present(caseFile(eight).bytesOf.get(CG.caseFilePath("complete_edition"))).toString("utf8");
  const edition7 = present(caseFile({ format: "bio-case-document/7" }).bytesOf.get(CG.caseFilePath("complete_edition"))).toString("utf8");
  assert.ok(edition8.includes("Civicsmith") && !edition8.includes("CivicOS"));
  assert.notEqual(edition8, edition7, "the /8 edition is rendered in the /8 words, not the /7 ones");
  /* control: the /7 case file's edition carried in the /8 case file is not the edition the rest renders; and the other way round */
  const swapped = await check({ ...eight, completeEdition: edition7 });
  assert.equal(swapped.complete_edition.equal, false);
  assert.ok(swapped.findings.every((f) => hasLike(f.differs, "complete_edition", "case-checker.check.complete_edition_differs")));
  const swapped7 = await check({ format: "bio-case-document/7", completeEdition: edition8 });
  assert.equal(swapped7.complete_edition.equal, false);
  /* control: a /7 case file checked beside it is as before */
  const seven = await check({ format: "bio-case-document/7" });
  assert.equal(seven.complete_edition.equal, true, seven.complete_edition.detail ?? undefined);
  assert.deepEqual(results(seven), ALL_RECREATED);
});

test("R12: no answer composes a case-level strength or a single verdict: pairs are per finding and per axis, and recreation is never stated as endorsement", async () => {
  for (const r of [await check(), await check({ caseSigner: "mallory" })]) {
    const top = Object.keys(r);
    for (const k of ["strength", "pair", "result", "verdict", "score", "trust", "endorsed"]) assert.equal(top.includes(k), false, k);
    for (const f of r.findings) if (f.pair) assert.deepEqual(Object.keys(f.pair), ["capture", "connection", "testimony"]);
    const words = JSON.stringify(r).split(CC.RECREATION_STATEMENT).join("");
    assert.equal(/endorse/i.test(words), false);
    assert.equal(/case (is|was) (true|proven|verified)/i.test(words), false);
  }
});

test("R16: the same arguments always give the same answer, byte-identical canonical JSON", async () => {
  const cf = caseFile({ parts: 2, withImported: true });
  const a = canonicalJson(await CC.checkCaseFile({ parts: cf.parts, keys: [keyFor("group").line] }));
  const b = canonicalJson(await CC.checkCaseFile({ parts: cf.parts.map((p) => new Uint8Array(p)), keys: [keyFor("group").line] }));
  assert.equal(a, b);
  /* reads only its arguments: the parts are not changed */
  const copy = cf.parts.map((p) => Buffer.from(p));
  await CC.checkCaseFile({ parts: cf.parts });
  cf.parts.forEach((p, i) => assert.equal(Buffer.compare(Buffer.from(p), present(copy[i])), 0));
});

test("R18: a finding resting on another group's accepted finding recreates up to that leg, lists it under rests_on_another_group, adds no missing entry and is never recreated on that group's behalf", async () => {
  const r = await check({ withImported: true });
  assert.deepEqual(results(r), ALL_RECREATED);
  assert.deepEqual(findingIn(r, A).missing, []);
  assert.deepEqual(r.rests_on_another_group, [{ group: "riverside-watch", case: "CASE-2026-0007", edition: 2, finding: "INQ-2026-0042-lease", manifest_sha: sha("their manifest") }]);
  assert.equal(r.rests_on_another_group_statement, CC.REST_ON_ANOTHER_GROUP_STATEMENT);
  assert.equal(r.rests_on_another_group_statement, W("case-checker.rest_on_another_group_statement"));
  /* the imported finding is not itself a finding of this answer */
  assert.equal(r.findings.some((f) => f.finding === REF || f.finding === "INQ-2026-0042-lease"), false);
  /* the row's pair is that leg's fact: a recorded pair that differs from it differs */
  const off = await check({ withImported: true, recorded: (p) => ({ ...p, [A]: { ...present(p[A]), connection: { state: "graded", grade: "A" } } }) });
  assert.equal(findingIn(off, A).result, "did_not_recreate");
  /* with no imported leg, nothing is listed */
  assert.deepEqual((await check()).rests_on_another_group, []);
});

test("R20 R11 R1: each calculation recomputes by calc-grammar's evaluator over its carried inputs; a finding resting on one that agrees recreates", async () => {
  const r = await check({ withCalculation: true });
  assert.deepEqual(r.calculations.map((c) => [c.calc, c.result, c.differs, c.missing]), [[CALC, "agrees", [], []]]);
  assert.deepEqual(results(r), ALL_RECREATED);
  assert.deepEqual(r.checker.calc_versions, [CALC_METHOD]);
  /* R16: the same arguments, the same answer */
  assert.equal(canonicalJson(r), canonicalJson(await check({ withCalculation: true })));
});

test("R20 R11: a stated result or result key that recomputes differently differs, naming the result, the stated and the recomputed value; the finding resting on it does not recreate", async () => {
  const row = calcRow();
  const wrong = await check({ withCalculation: true, calcRow: { results: { [row.result_key]: { value: "3", sign: "+", precision: "exact" } } } });
  const c = present(wrong.calculations[0]);
  assert.equal(c.result, "differs");
  assert.deepEqual([present(c.differs[0]).result, valueIn(present(c.differs[0]).stated), valueIn(present(c.differs[0]).recomputed)], [row.result_key, "3", "2"]);
  assert.equal(findingIn(wrong, A).result, "did_not_recreate");
  assert.ok(hasLike(findingIn(wrong, A).differs, "calculation", "case-checker.check.result_differs",
    { calc: CALC, stated: canonicalJson(present(c.differs[0]).stated), recomputed: canonicalJson(present(c.differs[0]).recomputed) }));
  assert.equal(findingIn(wrong, C).result, "recreated");      /* C's chain rests on no calculation */
  /* case-grammar's writer keys every row itself, so a stated key that does not recompute is a document changed after */
  const key = await check({ withCalculation: true, calcRow: { results: { [sha("another key")]: row.results[row.result_key] } },
    mutate: (t) => t.set(CG.caseFilePath("case_document"), present(t.get(CG.caseFilePath("case_document"))).replace(`result_key: '"${row.result_key}"'`, `result_key: '"${sha("another key")}"'`)) });
  assert.ok(present(key.calculations[0]).differs.some((e) => e.result === "result_key" && e.stated === sha("another key") && e.recomputed === row.result_key));
  assert.equal(findingIn(key, A).result, "did_not_recreate");
  /* a recipe the evaluator refuses does not recompute */
  const bad = await check({ withCalculation: true, calcRow: { recipe: { ...row.recipe, steps: [{ op: "eval", as: "n" }] } } });
  assert.equal(present(bad.calculations[0]).result, "differs");
  assert.ok(hasLike(present(bad.calculations[0]).differs, "calculation", "case-checker.check.evaluator_refuses", { calc: CALC, refused: "RECIPE_INVALID" }));
});

test("R20 R11: an input absent or whose bytes differ from its hash, or a method version not held, is missing; the finding resting on it is recreated_in_part", async () => {
  const gone = await check({ withCalculation: true, dropCalcInput: true });
  /* an input the manifest does not list at all */
  assert.equal(present(gone.calculations[0]).result, "not_recomputed");
  assert.ok(present(gone.calculations[0]).missing.some((e) => e.input === "pay" && e.sha256 === CALC_INPUT_SHA && like("case-checker.check.input_not_carried", { name: "pay", calc: CALC, sha: CALC_INPUT_SHA }).test(e.detail)));
  assert.equal(findingIn(gone, A).result, "recreated_in_part");
  assert.equal(findingIn(gone, C).result, "recreated");
  /* listed, but its carried bytes are not the bytes its hash names */
  const changed = await check({ withCalculation: true, calcInput: CALC_INPUT.replace('"60"', '"6"') });
  assert.ok(present(changed.calculations[0]).missing.some((e) => e.input === "pay"));
  assert.notEqual(findingIn(changed, A).result, "recreated");
  /* a method version this checker does not hold */
  const later = await check({ withCalculation: true, calcRow: { method_version: "bio-calc/9" } });
  assert.ok(present(later.calculations[0]).missing.some((e) => e.version === "bio-calc/9" && like("case-checker.check.calculation_method_not_held", { calc: CALC, held: "bio-calc/9" }).test(e.detail)));
  assert.equal(findingIn(later, A).result, "recreated_in_part");
  /* a document supplied later that is the input completes it (R9) */
  const cf = caseFile({ withCalculation: true, edit: (b) => { for (const k of [...b.keys()]) if (present(k).includes(CALC_INPUT_SHA)) b.delete(k); } });
  const before = await CC.checkCaseFile({ parts: cf.parts });
  assert.equal(present(before.calculations[0]).result, "not_recomputed");
  const after = await CC.checkCaseFile({ parts: cf.parts, documents: [Buffer.from(CALC_INPUT)] });
  assert.equal(present(after.calculations[0]).result, "agrees");
  assert.deepEqual(results(after), ALL_RECREATED);
});

test("R20: a row the document discloses as differing or unbound is answered with that disclosure and is not a differs entry for being so; undisclosed, it is", async () => {
  const row = calcRow();
  /** @type {CalcRowOver} */
  const off = { results: { [row.result_key]: { value: "3", sign: "+", precision: "exact" } } };
  const disclosed = await check({ withCalculation: true, calcRow: { ...off, recompute: "differs", disclosed: "Our count differs from the office's published count." } });
  const c = present(disclosed.calculations[0]);
  assert.equal(c.disclosed, "Our count differs from the office's published count.");
  assert.deepEqual([c.differs, c.missing], [[], []]);
  assert.deepEqual(results(disclosed), ALL_RECREATED);
  const unbound = await check({ withCalculation: true, dropCalcInput: true, calcRow: { recompute: "unbound", disclosed: "The input was not published." } });
  assert.deepEqual([present(unbound.calculations[0]).differs, present(unbound.calculations[0]).missing], [[], []]);
  assert.equal(present(unbound.calculations[0]).disclosed, "The input was not published.");
  /* a status recorded without a disclosure is checked like any row */
  const undisclosed = await check({ withCalculation: true, calcRow: { ...off, recompute: "differs", disclosed: null } });
  assert.equal(present(undisclosed.calculations[0]).result, "differs");
  assert.equal(findingIn(undisclosed, A).result, "did_not_recreate");
});

test("R20 (K1448): a workbook, or a value from a third party's engine, is not_recomputed with the sentence that the publishing copy's engine recomputed it, never as agreeing", async () => {
  /** @type {CalcRowOver[]} */
  const overs = [/* a workbook row as case-grammar R18 states it (K1639): its capture's SHA-256, no recipe, no inputs, no key */
                 { calc: sha("a workbook"), recipe: null, inputs: {}, results: {}, method_version: "ironcalc/0.5", recompute: "not_recomputed" },
                 { recipe: { kind: "workbook", sheet: "Totals", cell: "B4" }, method_version: "ironcalc/0.5" },
                 { method_version: "ironcalc/0.5" }];
  for (const over of overs) {
    const r = await check({ withCalculation: true, calcRow: over });
    const c = present(r.calculations[0]);
    assert.equal(c.result, "not_recomputed");
    if (over.calc) assert.equal(findingIn(r, C).result, "recreated");
    assert.equal(c.statement, CC.NOT_RECOMPUTED_STATEMENT);
    assert.equal(c.statement, W("case-checker.not_recomputed_statement"));
    assert.deepEqual([c.differs, c.missing], [[], []]);
  }
  /* the carried row file and the PROV-O rendering must say what the signed rows state: only the document is signed */
  const rowLies = await check({ withCalculation: true, mutate: (t) => t.set(CG.caseFilePath("calculation", CALC), CG.calculationFileText(calcRow({ disclosed: "x" }))) });
  assert.ok(hasLike(findingIn(rowLies, A).differs, "calculation", "case-checker.check.calculation_file_differs", { calc: CALC }));
  assert.equal(findingIn(rowLies, C).result, "recreated");
  const provLies = await check({ withCalculation: true, mutate: (t) => t.set(CG.caseFilePath("calculation", "prov"), CG.provOf([])) });
  assert.ok(provLies.findings.every((f) => hasLike(f.differs, "calculation", "case-checker.check.provenance_file_differs")));
  /* a chain resting on a calculation the document does not list differs */
  const unlisted = await check({ withCalculation: true, calculations: [] });
  assert.ok(hasLike(findingIn(unlisted, A).differs, "calculation", "case-checker.check.chain_rests_on_unlisted_calculation", { id: A, calc: CALC }));
});
