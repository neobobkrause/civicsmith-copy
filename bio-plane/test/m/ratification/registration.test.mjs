/* ratification R8, R9: what this module registers at creation, driven through the modules it registers with. The
   case-document catalogue is the one promotion's `runCaseGate` runs (R8, promotion R47); C-2.8's case-member arm is a
   promotion check that refuses a promotion of malformed case-member bytes, replays exempt, and an audit check the
   record's audit sweep counts (R9, promotion R39, record-core R59). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, inqMd, V } from "./fixture.mjs";
import { checkCaseDocument } from "../../../src/ratification/index.mjs";

/** the value the test reads next, which it requires to be there @template T @param {T | undefined | null} v @returns {T} */
const present = (v) => { assert.ok(v !== undefined && v !== null, "the value read is there"); return v; };
/** An answer as the test reads it: its outcome, its reason and the findings a refusal carries.
 *  @typedef {{ok: unknown, reason?: unknown, findings?: unknown}} Answer */
/** One of this module's own C-2.8 findings (its promotion step's) as a refusal carries it. @typedef {{check: string, detail: string}} StepFinding */
/** This module's own findings on a refusal promotion hands back, read for their codes and words (ARCH: unknown values a
 *  module reads from its own channel, case 2), which the test requires the answer to carry. @param {Answer} r @returns {StepFinding[]} */
const findingsIn = (r) => /** @type {StepFinding[]} */ (present(r.findings));
/** An answer's `reason`, read as it is (none on an answer that carries none). @param {object} r */
const reasonOf = (r) => ("reason" in r ? r.reason : undefined);

const Q = "INQ-2026-0001-member";
/* bytes that claim to be a case member (a frozen published_strength pair) and carry nothing else a member must */
const claiming = (edition = 0) => inqMd(Q, { extra: [`edition: ${edition}`, "published_strength:",
  "  - axis: capture", "    state: graded", "    grade: B", "  - axis: connection", "    state: unrated", "    grade: null"] });

test("R8: promotion's case gate runs this module's catalogue, and a second catalogue is refused", () => {
  const w = world();
  const fm = { format: "bio-case-document/4", case_id: "CASE-2026-0001", case_edition: 1 };
  const g = w.promotion.runCaseGate({ caseId: "CASE-2026-0001", edition: 1, fm, body: null, memberBasis: null, priorCase: null });
  assert.equal(g.ok, false);
  assert.deepEqual(g.findings.map((x) => x.check),
    checkCaseDocument(fm, { caseId: "CASE-2026-0001", edition: 1 }).filter((x) => x.severity === "error").map((x) => x.check));
  assert.ok(g.findings.some((x) => x.check === "C-41.4"));
  const again = w.promotion.registerCaseCatalogue("someone-else", () => []);
  assert.equal(again.ok, false);
  assert.match(present(again.detail), /already registered by ratification/);
});

test("R9: a promotion of bytes claiming to be a case member that do not carry what one must is refused CASE_MEMBER_REFUSED, naming each C-2.8 finding; nothing is written", () => {
  const w = world();
  const res = w.promotion.promote({ bundleId: Q, base: null, snapKey: "k1", author: V("alice"),
    files: [{ path: "bundle.md", text: claiming() }], meta: { object_type: "inquiry" } });
  assert.equal(res.reason, "CASE_MEMBER_REFUSED");
  assert.ok(findingsIn(res).length >= 3 && findingsIn(res).every((x) => x.check === "C-2.8"), JSON.stringify(findingsIn(res)));
  assert.ok(findingsIn(res).some((x) => /integer edition/.test(x.detail)));
  assert.equal(w.record.head(Q), null);
});

test("R9: ordinary working bytes, and a replay of the record's own past, are not asked", () => {
  const w = world();
  assert.equal(w.inquiry(Q).ok, true);
  const replay = w.promotion.promote({ bundleId: "INQ-2026-0002-old", base: null, snapKey: "k9", author: V("alice"),
    replay: true, files: [{ path: "bundle.md", text: claiming().replaceAll(Q, "INQ-2026-0002-old") }],
    meta: { object_type: "inquiry" } });
  assert.equal(replay.reason === "CASE_MEMBER_REFUSED", false, JSON.stringify(replay).slice(0, 300));
});

test("R9: the audit sweep counts the case-member arm over a held bundle, and each registration is made once", async () => {
  const w = world();
  const id = "INQ-2026-0003-held";
  w.promotion.promote({ bundleId: id, base: null, snapKey: "k1", author: V("alice"), replay: true,
    files: [{ path: "bundle.md", text: claiming().replaceAll(Q, id) }], meta: { object_type: "inquiry" } });
  assert.ok(w.record.head(id), "held through the replay");
  const pass = await w.record.auditPass({});
  assert.equal(pass.tally["C-2.8"], 3, "the edition, the completeness block and the exclusion field");
  const control = world();
  control.promotion.promote({ bundleId: id, base: null, snapKey: "k1", author: V("alice"), replay: true,
    files: [{ path: "bundle.md", text: inqMd(id) }], meta: { object_type: "inquiry" } });
  assert.equal((await control.record.auditPass({})).tally["C-2.8"], undefined, "working bytes draw none");
  assert.equal(w.promotion.registerStep("ratification", { check: () => null }).ok, false);
  assert.equal(w.record.registerAuditCheck("ratification", () => []).ok, false);
});

test("record-core R70 (K783): this module registers its mint-seed sources once at creation, `cases` and `case_documents`, and the ledger learns a live case id from each", () => {
  const w = world();
  const again = w.record.registerMintSeed("ratification", [["CASE", "cases", "case_id"]]);
  assert.deepEqual([again.ok, reasonOf(again)], [false, "MINT_SEED_DECLARED"], "registered at creation, once");
  const minted = (/** @type {string} */ id) => w.row(`SELECT source FROM minted_ids WHERE id=?`, id)?.source ?? null;
  const P = w.project("Team", "alice");
  w.st.sql.exec(`INSERT INTO cases (case_id, project_id, opened) VALUES (?, ?, ?)`, "CASE-2026-0042", P, "t");
  w.caseDoc("CASE-2026-0043", 1, "---\nformat: bio-case-document/5\n---\n");
  assert.deepEqual([minted("CASE-2026-0042"), minted("CASE-2026-0043")], [null, null], "negative control: not yet seeded");
  w.record.seedMintLedger([]);
  assert.deepEqual([minted("CASE-2026-0042"), minted("CASE-2026-0043")], ["live", "live"],
    "the first from `cases` alone, the second from `case_documents` alone");
});
