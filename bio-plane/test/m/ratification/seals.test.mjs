/* ratification R37 (DEC-111; K1031 (3)): once a case edition's commit (R3) is accepted, the case ceremony calls
   `network-notices.openSeals({case, edition})` (its R17) outside the commit's transaction. A failure there never changes
   the ceremony's answer: it is stated, and the `working-on-attest` consumer retries it. Driven at the store half
   (`ratifyCaseDocument`) and the Worker half (`caseRatifyOp`), with a stand-in `openSeals` that answers, refuses, throws
   and rejects, and with the real network-notices module on the same host. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, caseMd, plane, newKey, signCase, cleanCase, fmText, CASE_BODY, V } from "./fixture.mjs";
import { caseConclusionRowLines } from "../../../src/ratification/index.mjs";
import { caseRatifyOp } from "../../../src/ratification/ops.mjs";
import { networkNoticesOf } from "../../../src/network-notices/index.mjs";
/** @import { SealsAnswer, SealsRead, CaseDocumentFacts } from "../../../src/ratification/index.mjs" */
/** @import { AttestingKey } from "../../../src/credentials/index.mjs" */
/** @import { FixtureRow, SealArgs, PlaneReply } from "./fixture.mjs" */
/** A provider's answer, or a value past its stated kind, read as it is: its kind left unstated until the provider takes what this file
 *  reads (ARCH, PR 2039: a conversion leaves unstated what a provider cannot yet take). Here also the fixture's
 *  recording publication, which network-notices states as publication's class `Publication` (private members, which no
 *  stand-in can be stated as). @param v */
const unstated = (v) => v;

/** The case act's answer as these tests read it: every member any of its arms may hold that the tests read.
 *  @typedef {{ok?: boolean, reason?: string, seals?: SealsAnswer, caseId?: string | null, edition?: number | null, project?: unknown,
 *    roster?: string[], ratified_at?: string, attestor?: {member?: unknown}}} CaseActRead */
/** The case document facts a test steers, with the attribution and signers it sets beside them.
 *  @typedef {CaseDocumentFacts & {attribution: {reached: string[], legacy: string[], stated: string[], current: string[]},
 *    signers: AttestingKey[]}} SteeredFacts */
/** A stand-in for network-notices' `openSeals`. @typedef {(a: SealArgs) => SealsRead | Promise<SealsRead>} OpenSeals */
/** the value the test reads next, which it requires to be there @template T @param {T | undefined | null} v @returns {T} */
const present = (v) => { assert.ok(v !== undefined && v !== null, "the value read is there"); return v; };
/** The act's answer the Worker half relays, as this module's own op writes it (its own channel), from the reply the
 *  stand-in plane's `json` built. @param {PlaneReply} res @returns {CaseActRead} */
const bodyOf = (res) => /** @type {CaseActRead} this module's own answer */ (res.body);

const Q1 = "INQ-2026-0001-first", CASE = "CASE-2026-0001";
const OWN = { version: "first", claim: "the council approved it", falsifier: "f", falsifier_override: null,
              by: "member:alice", at: "2026-09-27T10:00:00Z" };
const SIG = "-----BEGIN SSH SIGNATURE-----\nAAAA\n-----END SSH SIGNATURE-----\n";

/** @param {{row: (q: string, ...a: unknown[]) => FixtureRow | null}} w */
const ratified = (w) => w.row(`SELECT ratified_at FROM case_documents WHERE case_id=? AND edition=1`, CASE)?.ratified_at;

function setup() {
  const w = world();
  w.member("alice");
  const P = w.project("Team", "alice");
  w.inquiry(Q1);
  w.bv.conc.set(w.key(P, Q1), unstated(OWN));
  const members = [{ id: Q1, pin: w.sha(Q1), role: "load_bearing" }];
  const text = caseMd({ caseId: CASE, edition: 1, project: P, members, rowLines: caseConclusionRowLines,
                        conclusions: [[Q1, w.r.caseConclusionFor(P, Q1, V("alice"), "open")]] });
  const docSha = w.caseDoc(CASE, 1, text);
  /** @param {{sigArmored?: string | null, docSha?: string, attestorMember?: string}} [o] @returns {Promise<CaseActRead>} */
  const commit = (o = {}) => w.r.ratifyCaseDocument({ caseId: CASE, edition: 1, docSha, sigArmored: SIG, attestorKey: "KEY",
    attestorMember: "alice", gateVersion: "plane-gate/1.0", deliveredBy: V("alice"), ...o });
  /* what the stand-in saw when it was called: whether a transaction was open, and whether the edition was committed */
  /** @type {{inTransaction: unknown, ratified: unknown}[]} */
  const seen = [];
  const answer = w.openSeals;
  w.openSeals = (a) => { seen.push({ inTransaction: w.st.db.isTransaction,
    ratified: w.row(`SELECT ratified_at FROM case_documents WHERE case_id=? AND edition=?`, a.case, a.edition)?.ratified_at ?? null });
    return answer(a); };
  return { w, P, docSha, commit, seen };
}

test("R37: once the commit is accepted, openSeals is called once with the committed case and edition, after the commit and outside its transaction; its answer is the act's `seals`", async () => {
  const { w, P, commit, seen } = setup();
  const r = await commit();
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 300));
  assert.deepEqual(w.sealCalls, [{ case: CASE, edition: 1 }], "once, with the committed case and edition");
  assert.equal(seen.length, 1);
  assert.equal(present(seen[0]).inTransaction, false, "outside the commit's transaction");
  assert.ok(present(seen[0]).ratified, "after the commit: the edition is already ratified when the seals are opened");
  assert.deepEqual(r.seals, { ok: true, case: CASE, edition: 1, project: null, opened: [], attestation: null });
  assert.deepEqual([r.caseId, r.edition, r.project, r.roster], [CASE, 1, P, [Q1]]);
});

test("R37: openSeals refusing, throwing or rejecting leaves the answer and the commit unchanged, and the failure is stated with its retry by working-on-attest", async () => {
  const base = setup();
  const ok = await base.commit();
  const { seals: _ignored, ratified_at: _at, project: _p, ...want } = ok;
  /** @type {[string, OpenSeals, string][]} */
  const failures = [
    ["refuses", async () => ({ ok: false, reason: "NO_PUBLISHED_EDITION", detail: "no ratified edition" }), "NO_PUBLISHED_EDITION"],
    ["throws", () => { throw new Error("seal store unavailable"); }, "OPEN_SEALS_FAILED"],
    ["rejects", async () => { throw new Error("timestamp authority down"); }, "OPEN_SEALS_FAILED"],
    ["answers nothing", async () => undefined, "OPEN_SEALS_FAILED"]];
  for (const [name, fail, reason] of failures) {
    const s = setup();
    s.w.openSeals = fail;
    const r = await s.commit();
    const { seals: stated, ratified_at, project, ...rest } = r;
    const seals = present(stated);
    assert.deepEqual(rest, want, `${name}: the ceremony's answer is unchanged`);
    assert.equal(project, s.P);
    assert.equal(typeof ratified_at, "string");
    assert.deepEqual([seals.ok, seals.opened, seals.reason], [false, false, reason], name);
    assert.match(String(seals.detail), new RegExp(`case ${CASE} edition 1 were not opened at this act`), name);
    assert.match(String(seals.detail), /The edition is committed and this answer stands; the working-on-attest consumer retries the opening\./, name);
    assert.ok(ratified(s.w), `${name}: the commit stands`);
    assert.equal(s.w.row(`SELECT COUNT(*) AS n FROM published_cases WHERE case_id=?`, CASE)?.n, 1, name);
    assert.equal(s.w.sealCalls.length, 1, name);
  }
});

test("R37: a refused commit, a rolled-back one and a retry answering existed call nothing", async () => {
  const { w, P, commit, docSha } = setup();
  assert.equal((await commit({ sigArmored: null })).reason, "CASE_UNSIGNED");
  assert.equal((await commit({ docSha: "f".repeat(64) })).reason, "CASE_RATIFY_STALE");
  assert.equal((await commit({ attestorMember: "bo" })).reason, "CASE_SIGNER_NOT_AN_OWNER");
  w.bv.conc.set(w.key(P, Q1), unstated({ ...OWN, version: "second" }));
  const moved = await commit();
  assert.equal(moved.reason, "CASE_CONCLUSION_MOVED");
  assert.equal("seals" in moved, false);
  w.bv.conc.set(w.key(P, Q1), unstated(OWN));
  const real = w.publication.commitCaseEdition;
  w.publication.commitCaseEdition = () => ({ ok: false, reason: "CASE_EDITION_ALREADY_RATIFIED" });
  assert.equal((await commit()).reason, "CASE_EDITION_ALREADY_RATIFIED");
  w.publication.commitCaseEdition = () => { throw new Error("disk"); };
  await assert.rejects(commit(), /disk/);
  assert.deepEqual(w.sealCalls, [], "nothing refused or rolled back opens a seal");
  w.publication.commitCaseEdition = real;
  assert.equal((await commit()).ok, true);
  assert.equal(w.sealCalls.length, 1);
  assert.deepEqual(await commit(), { ok: true, existed: true, caseId: CASE, edition: 1, evidenceMaterials: [] });
  assert.equal(w.sealCalls.length, 1, "a retry answering existed opens nothing");
  assert.ok(docSha);
});

test("R37: with the real network-notices module, an edition complete at its document's ratification has its opening requested and answered (no week sealed, none opened); one still awaiting members is refused by it and stated, the commit unchanged", async () => {
  /** @param {typeof done.w} w */
  const boot = (w) => {
    const nn = networkNoticesOf(w.host, { storage: w.st, record: w.record, membership: w.membership,
      credentials: w.credentials, promotion: w.promotion, publication: unstated(w.publication) });
    w.openSeals = (a) => nn.openSeals(a);
  };
  /* complete at its document's ratification: every member already published at its pin, so publication stamps the
     edition's `ratified_at` in the commit (its R53), as it does when the last member lands */
  const done = setup();
  boot(done.w);
  const real = done.w.publication.commitCaseEdition;
  done.w.publication.commitCaseEdition = (a) => {
    const c = real(a);
    done.w.st.sql.exec(`UPDATE published_cases SET ratified_at=? WHERE case_id=? AND edition=?`, a.at, a.case, a.edition);
    return c;
  };
  const r = await done.commit();
  assert.equal(r.ok, true);
  const seals = /** @type {SealsAnswer & {case?: unknown, edition?: unknown, project?: unknown, attestation?: unknown}} network-notices' answer, relayed whole */ (present(r.seals));
  assert.deepEqual([seals.ok, seals.case, seals.edition, seals.project, seals.opened, seals.attestation],
    [true, CASE, 1, done.P, [], null], JSON.stringify(r.seals));
  assert.deepEqual(done.w.st.sql.exec(`SELECT case_id, edition, project FROM nn_open_requests`),
    [{ case_id: CASE, edition: 1, project: done.P }], "the request is kept for the working-on-attest consumer");
  /* still awaiting its member: network-notices reads no published edition yet (reported to BOB) */
  const open = setup();
  boot(open.w);
  const o = await open.commit();
  assert.deepEqual([o.ok, present(o.seals).opened, present(o.seals).reason], [true, false, "NO_PUBLISHED_EDITION"]);
  assert.match(String(present(o.seals).detail), /working-on-attest consumer retries/);
  assert.ok(ratified(open.w), "the commit stands");
});

test("R37: op=caseratify relays `seals`; a throwing openSeals leaves the act's status and answer as they were, the failure stated", async () => {
  /** @param {boolean} fail */
  const run = async (fail) => {
    const w = world();
    const key = await newKey();
    w.member("alice", { signer: key });
    const P = w.project("Team", "alice");
    w.inquiry(Q1);
    w.bv.conc.set(w.key(P, Q1), unstated(OWN));
    const conc = w.r.caseConclusionFor(P, Q1, V("alice"), "open");
    const doc = cleanCase({ caseId: CASE, edition: 1, project: P, members: [{ id: Q1, pin: w.sha(Q1) }] });
    const text = fmText(doc, { raw: ["case_conclusions:", ...caseConclusionRowLines(Q1, conc)], body: CASE_BODY });
    const docSha = w.caseDoc(CASE, 1, text);
    /** @type {SteeredFacts} */
    const facts = { ok: true, doc: { case_id: CASE, edition: 1, doc_sha: docSha, text },
      attribution: { reached: [], legacy: [], stated: [], current: [] }, signers: w.credentials.attestingKeys(),
      memberBasis: null, priorCase: null };
    w.pub.facts.set(`${CASE}#1`, facts);
    if (fail) w.openSeals = () => { throw new Error("seal store unavailable"); };
    const p = plane(w);
    const res = await caseRatifyOp(p.request({ caseId: CASE, edition: 1, expectedSha: docSha,
                                               sig: await signCase(key, CASE, 1, docSha) }), unstated(p.stub), p.ctx);
    return { res: { status: res.status, body: bodyOf(res) }, w };
  };
  const good = await run(false), bad = await run(true);
  assert.deepEqual([good.res.status, good.res.body.ok, present(good.res.body.seals).ok], [200, true, true]);
  assert.deepEqual([bad.res.status, bad.res.body.ok, present(bad.res.body.seals).opened, present(bad.res.body.seals).reason],
    [200, true, false, "OPEN_SEALS_FAILED"]);
  const strip = (/** @type {CaseActRead} */ { seals, ratified_at, project, attestor, ...b }) => ({ ...b, attestor: present(attestor).member });   /* two worlds: their own ids and keys */
  assert.deepEqual(strip(bad.res.body), strip(good.res.body), "the ceremony's answer is otherwise the same");
  assert.equal(bad.w.sealCalls.length, 1);
});
