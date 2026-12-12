/* standards' published fixtures (fixtures.mjs) checked against the module's real answers, and the contract run for the
   refusals law-relations' host hands it (fix-round 10, K4990, K4993, K5044). */
import { test } from "node:test";
import assert from "node:assert/strict";
import * as F from "./fixtures.mjs";
import { seeded, V, REASON } from "./fixture.mjs";
/** @import { Standards, StandardDeclared } from "../../../src/standards/index.mjs" */

const CHECKS = ["ok", "reason", "code", "check", "translation", "detail"];
/** An answer's fields beyond the row's own. @param {{readonly [field: string]: unknown}} r */
const rest = (r) => Object.fromEntries(Object.entries(r).filter(([k]) => !CHECKS.includes(k)));
/** The names of an answer's fields beyond the row's own. @param {object} r */
const restKeys = (r) => Object.keys(r).filter((k) => !CHECKS.includes(k));
/** The instance the world built: `seeded()` always builds it. @param {{s: Standards | null}} w @returns {Standards} */
const built = (w) => w.s ?? assert.fail("seeded() builds the instance");
/** A declaration the test goes on to read as recorded: a refusal fails the test here. @param {StandardDeclared} r */
const recorded = (r) => {
  if (!r.ok) return assert.fail(`standardDeclare answers: ${JSON.stringify(r).slice(0, 300)}`);
  return r;
};
/** A refusal's reason, where the answer is one. @param {object} r */
const reasonOf = (r) => ("reason" in r ? r.reason : undefined);
/** A refusal's code, where the answer is one. @param {object} r */
const codeOf = (r) => ("code" in r ? r.code : undefined);
/** The standard a refusal names, where it names one. @param {object} r */
const standardOf = (r) => ("standard" in r ? r.standard : undefined);
/** An answer's `known_through`, where it carries one. @param {object} r */
const throughOf = (r) => ("known_through" in r ? r.known_through : undefined);

test("R43 fixture bindsAt: the real answer for a body that issued the standard in force, binds, and for another body, which it does not", () => {
  const f = F.bindsAt();
  assert.equal(f.binds.ok, true);
  assert.deepEqual([f.binds.standard, f.binds.body, f.binds.date, f.binds.state], [f.standard, f.body, f.date, "binds"]);
  assert.ok(f.binds.rests_on.some((x) => "issuer" in x && x.issuer === f.body), "names the issuer it rests on");
  if (!f.other.ok) return assert.fail(`bindsAt answers the other body: ${JSON.stringify(f.other).slice(0, 300)}`);
  assert.equal(f.other.body, f.elsewhere);
  assert.notEqual(f.other.state, "binds", "a law binds only the body that issued it, one adopted it or one imposes it");
  /* the same answer the module gives asked directly */
  const w = seeded();
  assert.equal(reasonOf(built(w).bindsAt({ standard: "STD-2026-9999-x", body: f.body, date: f.date, viewer: F.MEMBER })), "NO_SUCH_STANDARD");
});

test("R5 R17 fixture standardRead: a held policy read with its fields, and NO_SUCH_STANDARD for an absent id and for a viewer naming no member", () => {
  const f = F.standardRead();
  const r = f.read;
  assert.equal(r.ok, true);
  assert.equal(r.id, f.id);
  assert.deepEqual([r.designation, r.edition, r.access, r.issuer, r.kind], ["AI 9.1", "2023", "free", "Public Works", "policy"]);
  assert.deepEqual(r.text, [f.contentId]);
  assert.deepEqual(r.texts.map((t) => t.content_id), [f.contentId]);
  assert.deepEqual(r.requires_quoted.map(/** @param {{content_id: string}} t */ (t) => t.content_id), [f.contentId]);
  for (const a of [f.absent, f.unseen]) {
    assert.deepEqual([a.ok, a.reason, codeOf(a)], [false, "NO_SUCH_STANDARD", "NO_SUCH_STANDARD"]);
  }
  assert.equal(standardOf(f.absent), f.absentId);
  assert.equal(standardOf(f.unseen), f.id);
  assert.deepEqual(restKeys(f.unseen).sort(), restKeys(f.absent).sort(), "one answer to one condition");
});

test("R5 R17 fixture standardReadWorld: the real instance reads the policies a test declares, for a member and for a stranger", () => {
  const f = F.standardReadWorld();
  const p = f.policy({ cite: "Franchise Agreement" });
  const got = f.standardRead({ id: p.id, viewer: f.member });
  assert.equal(got.ok, true);
  assert.equal(got.cite, "Franchise Agreement");
  assert.equal(f.standardRead({ id: p.id, viewer: f.stranger }).reason, "NO_SUCH_STANDARD");
  assert.equal(f.standardRead({ id: "STD-2026-9999-policy", viewer: f.member }).reason, "NO_SUCH_STANDARD");
  assert.equal((f.standards ?? assert.fail("the world builds the instance")).standardRead({ id: p.id, viewer: f.member }).ok, true, "the instance itself is the real one");
  assert.equal(f.declare({ cite: "Another Code § 1" }).ok, true);
});

test("R5 R8 fixture standardRow: one held standard's row (cite, kind, issuer, texts, period) and the standards list holding it", () => {
  const f = F.standardRow();
  if (!f.row.ok) return assert.fail(`standardRead answers: ${JSON.stringify(f.row).slice(0, 300)}`);
  assert.deepEqual([f.row.ok, f.row.id, f.row.cite, f.row.kind, f.row.issuer], [true, f.std, "Administrative Instruction 9.1, §2", "policy", "Public Works"]);
  assert.deepEqual(f.row.text, [f.cnt]);
  assert.deepEqual(f.row.texts.map((t) => [t.content_id, t.standing]), [[f.cnt, (f.row.texts[0] ?? assert.fail("a text is read")).standing]]);
  assert.deepEqual(f.row.period, { from: "2023-01-01", to: null });
  assert.equal(f.standards.ok, true);
  assert.deepEqual(f.standards.items.map(/** @param {{id: string}} i */ (i) => i.id), [f.std, f.ordinance].sort());
  assert.deepEqual([f.standards.count, f.standards.truncated], [2, false]);
  assert.match(f.std, /^STD-\d{4}-\d{4}-policy$/);
});

test("R32 fixture standardsEmptyReads: standardsAt, standardsWithPortion and addressesOf over a record holding no standard", () => {
  const f = F.standardsEmptyReads();
  assert.deepEqual(f.standardsAt, { ok: true, items: [], truncated: false });
  assert.deepEqual(f.standardsWithPortion, { ok: true, items: [], truncated: false });
  assert.equal(f.addressesOf.ok, true);
  assert.deepEqual(f.addressesOf.addresses, []);
  assert.equal(f.addressesOf.truncated, false);
});

test("R8 fixture standardsIn: the real list over a record holding no standard", () => {
  const f = F.standardsIn();
  assert.equal(f.ok, true);
  assert.deepEqual(f.items, []);
  assert.deepEqual([f.count, f.truncated, f.cursor], [0, false, null]);
});

/* The refusals law-relations' host (the standards instance) hands it, each stated as data: the code and the fields it
   carries beyond the row's own (`check`, `translation`, `detail`). Each is run against the real code through the law
   ops the host serves. law-relations' hand-built refusals must equal these; the real answer has no `host` field. */
// fixtures-run: law-relations host-refusals
test("R10 R17 R23 host-refusals: the ten refusals standards gives law-relations, each with its code and its own fields, from the real code", () => {
  const w = seeded();
  const a = recorded(w.declare({ cite: "PEBL § 70" })), b = recorded(w.declare({ cite: "PEBL § 71", text: [w.passage().contentId] }));
  /** The relation these rows relate, before a row's own fields. @type {{readonly [field: string]: unknown}} */
  const rel = { type: "refers_to", from: a.id, to: b.id, citation: a.text[0], reason: REASON, author: V("bob") };
  /** The relation with a row's own fields over it. @param {{readonly [field: string]: unknown}} over */
  const relWith = (over) => ({ ...rel, ...over });
  const proposed = built(w).lawPropose({ what: "relation", type: "refers_to", from: a.id, to: b.id, proposer: V("bob"), why: "because" });
  assert.equal(proposed.ok, true);
  const proposal = proposed.proposal.id;
  const adopted = built(w).lawRelate(relWith({ proposal }));
  assert.equal(adopted.ok, true);
  /** Each row: the code, the real answer (read field by field), and the fields it carries beyond the row's own.
   *  @type {[string, {readonly [field: string]: unknown}, {readonly [field: string]: unknown}][]} */
  const rows = [
    ["STANDARD_NO_ID", built(w).lawRelationsOf({}), { op: "lawrelations" }],
    ["STANDARD_DATE_INVALID", built(w).stillStanding({ decision: a.id, date: "not-a-day" }), { date: "not-a-day" }],
    ["STANDARD_FIELD_UNKNOWN", built(w).lawRelate(relWith({ bogus: 1 })),
     { rejected: ["bogus"], accepted: ["type", "from", "to", "citation", "effective", "edition", "reason", "author", "viewer", "proposal"] }],
    ["STANDARD_NO_REASON", built(w).lawRelate(relWith({ reason: "" })), { max_chars: 2000 }],
    ["STANDARD_NO_SUCH_PROPOSAL", built(w).lawRelate(relWith({ proposal: "lprop-none" })), { proposal: "lprop-none" }],
    ["STANDARD_PROPOSAL_ADOPTED", built(w).lawRelate(relWith({ proposal })), { proposal, adopted_as: adopted.relation.id }],
    ["STANDARD_PROPOSER_UNNAMED", built(w).lawPropose({ what: "relation", why: "w" }), {}],
    ["STANDARD_WHY_INVALID", built(w).lawPropose({ what: "relation", proposer: V("bob"), why: "" }), { max: 240 }],
    ["NO_SUCH_STANDARD", built(w).lawRelate(relWith({ from: "STD-2026-9999-x" })), { standard: "STD-2026-9999-x", id: "STD-2026-9999-x", end: "from" }],
    ["PORTION_UNKNOWN", built(w).lawRelate(relWith({ to: { standard: b.id, portion: "9" } })), { end: "to", standard: b.id, portion: "9" }],
  ];
  for (const [code, got, fields] of rows) {
    assert.equal(got.ok, false, code);
    assert.deepEqual([got.reason, got.code], [code, code], code);
    assert.equal(typeof got.detail, "string", `${code} says what it refused`);
    assert.ok(typeof got.detail === "string" && got.detail.length > 0, code);
    assert.equal(got.host, undefined, `${code}: the real answer has no host field`);
    assert.deepEqual(rest(got), fields, code);
  }
});

test("R7 R20 fixture inForceKnown: the real answers carry known_through beside why on the day a member's record decides, and none the day after", () => {
  const f = F.inForceKnown();
  const want = { through: f.through, source: { captureSha: f.captureSha, extent: f.extent }, by: f.member };
  if (!f.known.ok || !f.knownAt.ok || !f.afterDay.ok) return assert.fail(`the reads answer: ${JSON.stringify([f.known, f.knownAt, f.afterDay]).slice(0, 300)}`);
  assert.equal(f.known.state, "in_force");
  assert.deepEqual(throughOf(f.known), want);
  assert.deepEqual(throughOf(f.knownAt), want);
  assert.equal(typeof f.known.why, "string");
  assert.equal(f.known.why, f.knownAt.why);
  assert.equal(f.afterDay.state, "undetermined");
  assert.equal(throughOf(f.afterDay), undefined);
});
