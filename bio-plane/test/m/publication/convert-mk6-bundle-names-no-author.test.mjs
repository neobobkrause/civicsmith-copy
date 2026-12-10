/* publication — converted from `test/mk6-bundle-names-no-author.test.mjs` (MK-6), publication's share: "the
   whole-population arm after a real publication, no published object naming the member". The old suite is not deleted
   (K619). Provenance's share (R28: the observation's own files name its author only as `observer:<id>`) is
   provenance's and is not asserted here. After a real publication (a member's firsthand observation, a finding resting
   on it, a case prepared over the finding, the author's attribution act, the case signed, the finding and then the
   observation published), at each of the four levels, nothing this module publishes names the member: every row of
   the published projection (R40's tables and the signed case document) and every published answer this module gives.
   The needles are the member id always, and the handle and the cover wherever the chosen level does not publish them
   (`case-tensions` R5, was this module's R17: each level publishes its own value). The positive controls: the working record does hold the member id (the
   register's author, the attribution act's chooser), and the matcher sees the signer's name and each level's value in
   the same population. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { planeWorld as world, V, SIG } from "./fixture.mjs";
import { ATTRIBUTION_LEVELS } from "../../../src/publication/index.mjs";
/** @import { FixtureRow } from "./fixture.mjs" */
/** @import { Publication } from "../../../src/publication/index.mjs" */

/** @param {unknown} v @returns {v is object} */
const isObj = (v) => typeof v === "object" && v !== null;
/** @param {unknown} v @returns {v is readonly unknown[]} */
const isList = (v) => Array.isArray(v);

const M = "mk6memberid", HANDLE = "mk6handle", COVER = "the mk6coverword volunteer";
const F = "INQ-2026-0001", DOC = "INFO-2026-0009-minutes", CASE = "CASE-2026-0001";
/* The published projection (R40, R31's exempt list): these tables and the SIGNED case documents. */
const PUBLISHED_TABLES = ["published_bundles", "published_shas", "published_cases", "published_case_members", "cases",
                          "published_edges"];

/* A real publication at one attribution level: the member's observation, the finding F resting on it, the case over F
   excluding DOC and citing the observation's capture, the author's act at `level`, the case signed by olive, F
   published (its reference to the observation held privately), then the observation published as the case's evidence
   (the reference becomes a serve edge), then F revised so the case carries a revision flag. */
/** @param {string} level */
function published(level) {
  const w = world();
  w.member("olive");
  w.member(M, { handle: HANDLE, cover: COVER });
  const proj = w.project("Parks", "olive");
  w.doc(DOC);
  const obs = w.observe(M, "MK6-WORDS: I watched the clerk stamp the contract RECEIVED before the vote.");
  const captureRow = w.row(`SELECT capture_sha FROM register WHERE bundle_id=?`, obs);
  assert.ok(captureRow);
  const capture = captureRow.capture_sha;
  assert.ok(typeof capture === "string");
  w.inquiry(F, { legs: [{ target: obs }] });
  const roles = [{ target: F, version_sha: w.head(F) }];
  w.prepare(CASE, 1, { project: proj, roles, attributions: [{ observation: obs }],
    excluded: [{ target: DOC, description: "the minutes", reason: "out of scope" }],
    citations: [{ target: obs, version: "pinned", capture }] });
  const signed = {
    attribute: w.op("attribute", { by: M }, { caseId: CASE, edition: 1, observation: obs, level,
                                                    reason: "This level is how I want my words shown." }),
    case: w.signCase(CASE, 1, { project: proj,
      roster: roles.map((r) => ({ bundle_id: r.target, version_sha: r.version_sha, role: "load_bearing" })) }),
    finding: w.signFinding(F, { edges: [{ to: obs, kind: "cites" }] }),
    observation: w.signFinding(obs, { sig: SIG(10) }),
  };
  const revised = w.inquiry(F, { legs: [{ target: obs }], question: "Was it stamped first, on reflection?" });
  const acts = { ...signed, revision: revised };
  const docRow = w.row(`SELECT doc_sha FROM case_documents WHERE case_id=?`, CASE);
  assert.ok(docRow);
  const docSha = docRow.doc_sha;
  assert.ok(typeof docSha === "string");
  return { w, proj, obs, capture, acts, docSha };
}

/* Every published row, table by table (the signed case documents' rows whole, text included). */
/** @param {{rows: (q: string, ...a: unknown[]) => FixtureRow[]}} w */
function publishedRows(w) {
  /** @type {{[table: string]: FixtureRow[]}} */
  const out = {};
  for (const t of PUBLISHED_TABLES) out[t] = w.rows(`SELECT * FROM ${t}`);
  out.signed_case_documents = w.rows(`SELECT * FROM case_documents WHERE sig_armored IS NOT NULL`);
  return out;
}

/* Every published answer this module gives about that publication, by method and by op. */
/** @param {{p: Publication, op: (name: string, query?: {[param: string]: unknown}, body?: unknown) => unknown}} w
 *  @param {string} obs @param {string} docSha */
function publishedAnswers(w, obs, docSha) {
  return {
    caseEditionState: w.p.caseEditionState(CASE, 1, "test-group"),
    caseDocument: w.p.caseDocument(CASE, 1, ""),
    "op=casedocument": w.op("casedocument", { case: CASE, edition: 1 }),
    "op=publishedcasedoctext": w.op("publishedcasedoctext", { sha256: docSha }),
    publishedRegistryFor: w.p.publishedRegistryFor(F, [obs]),
    publishedCaseRegistryFor: w.p.publishedCaseRegistryFor([CASE]),
    "op=publishedtargets": w.op("publishedtargets", { ids: `${F},${obs}` }),
    publishedEditionsOf: w.p.publishedEditionsOf({ finding: F }),
    publishedEditionsOfObservation: w.p.publishedEditionsOf({ finding: obs }),
    excludedBy: w.p.excludedBy(DOC, V("olive")),
    "op=excludedby": w.op("excludedby", { id: DOC, viewer: "class:daemon" }),
    excludedByObservation: w.p.excludedBy(obs, V("olive")),
    caseFlags: w.p.caseTensionsModule.caseFlags({ caseId: CASE }),
    "op=caseflags": w.op("caseflags", {}),
    caseCitedParts: w.p.caseCitedParts({ case: CASE }),
    ratifiedCases: w.p.ratifiedCases({}),
  };
}

/** @param {{[name: string]: unknown}} population @param {string} needle */
const hits = (population, needle) =>
  Object.entries(population).filter(([, v]) => JSON.stringify(v).includes(needle)).map(([k]) => k);

test("R25 R40 (case-tensions R5, was R17) after a real publication at each attribution level, no published row and no published answer names the member id, nor the handle or cover the level does not publish", () => {
  assert.deepEqual([...ATTRIBUTION_LEVELS], ["group", "project", "cover", "name"]);
  for (const level of ATTRIBUTION_LEVELS) {
    const { w, proj, obs, acts, docSha } = published(level);
    /* the publication was driven, every act answering ok, and the case edition is complete */
    assert.deepEqual(Object.entries(acts).map(([k, r]) => [k, isObj(r) && "ok" in r ? r.ok : undefined]),
                     [["attribute", true], ["case", true], ["finding", true], ["observation", true], ["revision", true]], level);
    const attributed = acts.attribute;
    assert.ok(isObj(attributed) && "level" in attributed);
    assert.equal(attributed.level, level);
    const observed = acts.observation;
    assert.ok("heldLinked" in observed);
    assert.equal(observed.heldLinked, 1, "the finding's reference to the observation became a serve edge");
    /* the working record names the member: the needle is live */
    assert.deepEqual(w.rows(`SELECT author FROM register WHERE bundle_id=?`, obs), [{ author: M }]);
    assert.deepEqual(w.rows(`SELECT chosen_by FROM observation_attributions`), [{ chosen_by: M }]);

    const rows = publishedRows(w);
    const answers = publishedAnswers(w, obs, docSha);
    /* the population is the publication, not empty */
    for (const [t, list] of Object.entries(rows)) assert.ok(list.length > 0, `${level}: ${t} holds the publication`);
    const bundles = rows.published_bundles, edges = rows.published_edges, signedDocs = rows.signed_case_documents;
    assert.ok(bundles && edges && signedDocs);
    assert.deepEqual(bundles.map((r) => r.bundle_id).sort(), [obs, F].sort());
    assert.deepEqual(edges.map((e) => [e.from_bundle, e.to_bundle, e.disclosure]), [[F, obs, "serve"]]);
    const st = answers.caseEditionState;
    assert.ok(st && st.document);
    assert.deepEqual([st.complete, st.findings.map((f) => f.bundle_id), st.document.doc_sha], [true, [F], docSha]);
    const doc = answers.caseDocument, opDoc = answers["op=casedocument"];
    assert.ok("ratified" in doc && isObj(opDoc) && "ok" in opDoc);
    assert.deepEqual([doc.ok, doc.ratified, opDoc.ok], [true, true, true]);
    const docText = answers["op=publishedcasedoctext"];
    assert.ok(isObj(docText) && "found" in docText);
    assert.equal(docText.found, true);
    assert.deepEqual(Object.keys(answers.publishedRegistryFor).sort(), [obs, F].sort());
    const targets = answers["op=publishedtargets"];
    assert.ok(isObj(targets) && "registry" in targets && isObj(targets.registry));
    assert.deepEqual(Object.keys(targets.registry).sort(), [obs, F].sort());
    const editions = answers.publishedEditionsOf.items;
    assert.ok(editions);
    assert.deepEqual(editions.map((i) => [i.case, i.edition, i.project]), [[CASE, 1, proj]]);
    const excluded = answers.excludedBy.cases;
    assert.ok(excluded);
    assert.deepEqual(excluded.map((c) => { assert.ok("case_id" in c); return [c.case_id, c.bundle_id]; }), [[CASE, F]]);
    const opExcluded = answers["op=excludedby"];
    assert.ok(isObj(opExcluded) && "cases" in opExcluded && isList(opExcluded.cases));
    assert.deepEqual(opExcluded.cases.map((c) => {
      assert.ok(isObj(c) && "case_id" in c && "bundle_id" in c);
      return [c.case_id, c.bundle_id];
    }), [[CASE, F]]);
    assert.deepEqual(answers.caseFlags.flags.map((f) => [f.case_id, f.bundle_id, f.outstanding]), [[CASE, F, true]]);
    const opFlags = answers["op=caseflags"];
    assert.ok(isObj(opFlags) && "count" in opFlags);
    assert.equal(opFlags.count, 1);
    const parts = answers.caseCitedParts.parts;
    assert.ok(parts);
    assert.deepEqual(parts.map((p) => p.bundle_id), [obs]);
    assert.deepEqual(answers.ratifiedCases.cases, [CASE]);

    /* THE MATCHER SEES NAMES: the signer is found in the published rows and answers, and so is the level's value */
    const population = { ...rows, ...answers };
    assert.ok(hits(population, "olive").includes("published_bundles"), `${level}: the signer is published`);
    assert.ok(hits(population, "olive").includes("caseEditionState"));
    const shown = { group: "test-group", project: proj, cover: COVER, name: HANDLE }[level];
    const signedText = signedDocs[0]?.text;
    assert.ok(typeof signedText === "string");
    assert.ok(signedText.includes(`    level: ${level}\n    shown: "${shown}"`), `${level}: the signed document states the level's own value`);
    assert.equal(doc.text, signedText);

    /* NO PUBLISHED ROW AND NO PUBLISHED ANSWER NAMES THE MEMBER, nor the handle or cover this level does not publish */
    const needles = { member_id: M, ...(level === "name" ? {} : { handle: HANDLE }),
                      ...(level === "cover" ? {} : { cover: "mk6coverword" }) };
    assert.deepEqual(Object.fromEntries(Object.entries(needles).map(([k, v]) => [k, hits(population, v)])),
                     Object.fromEntries(Object.keys(needles).map((k) => [k, []])), level);
  }
});

test("R25 (case-tensions R5, was R17) the unsigned preparation, which names the member nowhere either, is not in the published population until signed, and the level's value enters it only with the signature", () => {
  const w = world();
  w.member("olive");
  w.member(M, { handle: HANDLE, cover: COVER });
  const proj = w.project("Parks", "olive");
  const obs = w.observe(M);
  w.inquiry(F, { legs: [{ target: obs }] });
  const roles = [{ target: F, version_sha: w.head(F) }];
  w.prepare(CASE, 1, { project: proj, roles, attributions: [{ observation: obs }] });
  const attributed = w.op("attribute", { by: M }, { caseId: CASE, edition: 1, observation: obs, level: "cover",
                                                reason: "This level is how I want my words shown." });
  assert.ok(isObj(attributed) && "ok" in attributed);
  assert.equal(attributed.ok, true);
  /* prepared and chosen, not signed: the published projection holds nothing of it, and an outsider reads no document */
  const rowsBefore = publishedRows(w);
  assert.deepEqual(Object.values(rowsBefore).map((l) => l.length), PUBLISHED_TABLES.map(() => 0).concat([0]));
  const refused = w.p.caseDocument(CASE, 1, "");
  assert.ok("reason" in refused);
  assert.equal(refused.reason, "NO_CASE_DOCUMENT");
  assert.equal(w.p.caseEditionState(CASE, 1), null);
  /* the unsigned text itself names the level's value and never the member */
  const textRow = w.row(`SELECT text FROM case_documents`);
  assert.ok(textRow);
  const text = textRow.text;
  assert.ok(typeof text === "string");
  assert.ok(text.includes(COVER));
  assert.ok(!text.includes(M) && !text.includes(HANDLE));
  /* signed: the document joins the population, carrying the value, and still not the member */
  w.signCase(CASE, 1, { project: proj, roster: roles.map((r) => ({ bundle_id: r.target, version_sha: r.version_sha })) });
  const after = { ...publishedRows(w), caseDocument: w.p.caseDocument(CASE, 1, ""),
                  caseEditionState: w.p.caseEditionState(CASE, 1) };
  assert.ok(hits(after, COVER).includes("signed_case_documents"));
  assert.deepEqual([hits(after, M), hits(after, HANDLE)], [[], []]);
});
