/* affordances: R19's backing for every op op-grades' `t35.mjs` grades `reasoned` (its R22, K2043; K2049), each driven at
   its owning module's own interface over that module's own fixture, as t33-backing.test.mjs drives T33's: called
   well-formed but without its authored reason, it is refused with its owner's code, which is in JUSTIFICATION_REFUSALS;
   called with it, it is accepted. The last test holds the list driven here to the ops `t35.mjs` grades `reasoned`. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { JUSTIFICATION_REFUSALS, RUNGS } from "../../../src/op-grades/index.mjs";
import { T35_RUNGS } from "../../../src/op-grades/t35.mjs";
/* Every op t35.mjs grades, written out so each of its rungs is read by a name the checker reads (S3); the list test
   holds it to t35.mjs's own keys. */
/** @type {Array<keyof typeof T35_RUNGS>} */
const T35_OPS = ["coarchiveset", "standardforce", "standardforcewithdraw", "standardrelease", "standardadoption",
  "standardimpose", "standardbenchmark", "usewithdraw", "uselink", "useunlink"];

/* Each op driven below, by its owner; the last test holds this list to t35.mjs. */
const DRIVEN = {
  standardforce: "standards", standardforcewithdraw: "standards", standardrelease: "standards", standardadoption: "standards",
  standardimpose: "standards", standardbenchmark: "standards", usewithdraw: "events", uselink: "duties", useunlink: "duties",
};

/* The backing of one op: graded `reasoned`; without its reason refused with `code`, in the family; with it accepted. Each
   answer is its owner's own kind, read only for the members it carries. */
/**
 * @template {object} R @template {object} A
 * @param {string} op @param {string} code @param {R} refused the answer without the reason @param {A} accepted the answer with it
 */
function backed(op, code, refused, accepted) {
  assert.ok(Object.hasOwn(DRIVEN, op), op);
  assert.equal(RUNGS[op], "reasoned", op);
  const got = ("code" in refused ? refused.code : undefined) ?? ("reason" in refused ? refused.reason : undefined);
  assert.notEqual("ok" in refused ? refused.ok : undefined, true, `${op}: accepted without its reason: ${JSON.stringify(refused).slice(0, 300)}`);
  assert.equal(got, code, `${op}: ${JSON.stringify(refused).slice(0, 300)}`);
  if (typeof got !== "string") assert.fail(`${op}: ${JSON.stringify(refused).slice(0, 300)}`);
  assert.ok(JUSTIFICATION_REFUSALS.includes(got), `${op}: ${got} is not in JUSTIFICATION_REFUSALS`);
  assert.equal("ok" in accepted ? accepted.ok : undefined, true, `${op}: refused with its reason: ${JSON.stringify(accepted).slice(0, 300)}`);
}

/* ---- standards (R35, R37, R40, R43) ---- */
import * as stFix from "../standards/fixture.mjs";
/** @import { StandardDeclared } from "../../../src/standards/index.mjs" */
/** A declared standard's id, the test failing where the declaration was refused. @param {StandardDeclared} d @returns {string} */
const idOf = (d) => {
  if (d.ok !== true) assert.fail(JSON.stringify(d).slice(0, 300));
  return d.id;
};

test("R19: standards' standardforce (declared and confirmed), standardforcewithdraw, standardrelease, standardadoption, standardimpose and standardbenchmark, graded `reasoned` (op-grades R22), are refused without their reason with STANDARD_NO_REASON, in JUSTIFICATION_REFUSALS, and accepted with it", () => {
  const B = stFix.V("bob"), REASON = stFix.REASON;
  /** @param {stFix.World<StandardDeclared>} w @param {string} words */
  const policyWith = (w, words) => {
    const t = w.passage("hso", { text: words });
    const id = idOf(w.declare({ cite: "HSO 4/21 para 3", kind: "policy", issuer: "Harbour Master", text: [t.contentId],
                                portion: { path: "3", content_id: t.contentId } }));
    return { id, t };
  };
  /* standardforce, its declaring arm (forceDeclare) */
  {
    const w = stFix.seeded();
    const { id, t } = policyWith(w, "The Harbour Master may waive the fee at their discretion.");
    const holder = w.entity("Harbour Master");
    const call = /** @param {string} reason */ (reason) => w.s.forceDeclare({ standard: id, portion: "3", force: "discretionary",
      holder, criteria: "none", citation: t.contentId, author: B, viewer: B, reason });
    backed("standardforce", "STANDARD_NO_REASON", call(""), call(REASON));
  }
  /* standardforce, its confirming arm (forceConfirm of a machine's proposal) */
  {
    const w = stFix.seeded();
    const { id, t } = policyWith(w, "Every vessel shall report.");
    const prop = w.s.forcePropose({ standard: id, portion: "3", force: "mandatory", citation: t.contentId, why: "Reads 'shall'.",
                                    proposer: stFix.MACHINE });
    assert.equal(prop.ok, true, JSON.stringify(prop).slice(0, 300));
    const call = /** @param {string} reason */ (reason) => w.s.forceConfirm({ proposal: prop.proposal.id, author: B, viewer: B, reason });
    backed("standardforce", "STANDARD_NO_REASON", call(""), call(REASON));
  }
  /* standardforcewithdraw */
  {
    const w = stFix.seeded();
    const { id, t } = policyWith(w, "The Harbour Master may waive the fee at their discretion.");
    const f = w.s.forceDeclare({ standard: id, portion: "3", force: "discretionary", holder: w.entity("Harbour Master"),
                                 criteria: "none", citation: t.contentId, reason: REASON, author: B, viewer: B });
    assert.equal(f.ok, true, JSON.stringify(f).slice(0, 300));
    const call = /** @param {string} reason */ (reason) => w.s.forceWithdraw({ force: f.force.id, author: B, reason });
    backed("standardforcewithdraw", "STANDARD_NO_REASON", call(""), call("The clause was misread."));
  }
  /* standardrelease: a policy whose text is filed in a project only its owner sees */
  {
    const w = stFix.seeded();
    const P = w.project("Source material", "alice");
    const hidden = w.passage("leaked", { text: "Staff shall not discuss the waiver." });
    w.st.sql.exec(`UPDATE content SET bundle_id=? WHERE content_id=?`, P, hidden.contentId);
    w.st.sql.exec(`UPDATE bundles SET project=? WHERE bundle_id=?`, P, hidden.bundleId);
    const A = stFix.V("alice");
    const r = w.declare({ cite: "HSO 4/21 para 3", kind: "policy", issuer: "Harbour Master", text: [hidden.contentId],
                          portion: { path: "3", content_id: hidden.contentId }, author: A, viewer: A });
    assert.equal(r.ok, true, JSON.stringify(r).slice(0, 300));
    const call = /** @param {string} reason */ (reason) => w.s.releaseStandard({ standard: r.id, author: A, reason });
    backed("standardrelease", "STANDARD_NO_REASON", call(""), call("The source agreed."));
  }
  /* standardadoption */
  {
    const w = stFix.seeded();
    const std = idOf(w.declare({ cite: "MHS 101-2020 edition", kind: "standard", issuer: "MHSI", period: { from: "2020-01-01", to: null } }));
    const at = w.passage().contentId;
    const act = idOf(w.declare({ text: [at], issuer: "Port Ellery Selectboard" }));
    const call = /** @param {string} reason */ (reason) => w.s.adoptionRecord({ standard: std, act, edition: "2020", from: "2021-07-01",
      mode: "by_reference", citation: at, author: B, viewer: B, reason });
    backed("standardadoption", "STANDARD_NO_REASON", call(""), call(REASON));
  }
  /* standardimpose and standardbenchmark */
  {
    const w = stFix.seeded();
    const body = w.entity("Port Ellery Selectboard"), other = w.entity("Marlow Schools Board");
    const lawText = w.passage().contentId;
    const statute = idOf(w.declare({ cite: "Some Code § 4", kind: "statute", issuer: "State", period: { from: "2020-01-01", to: "2040-12-31" } }));
    const law = idOf(w.declare({ cite: "PEBL § 70", text: [lawText], issuer: "State", period: { from: "2022-01-01", to: "2040-01-01" } }));
    const impose = /** @param {string} reason */ (reason) => w.s.impositionRecord({ standard: statute, body, law, citation: lawText, author: B, viewer: B, reason });
    backed("standardimpose", "STANDARD_NO_REASON", impose(""), impose(REASON));
    const pol = idOf(w.declare({ cite: "Board Rule A12", kind: "policy", issuer: other, period: { from: "2020-01-01", to: null } }));
    const bench = /** @param {string} reason */ (reason) => w.s.benchmarkDeclare({ standard: pol, body, author: B, reason });
    backed("standardbenchmark", "STANDARD_NO_REASON", bench(""), bench("We compare against it."));
  }
});

/* ---- events (R45) ---- */
import * as evFix from "../events/fixture.mjs";

test("R19: events' usewithdraw, graded `reasoned` (op-grades R22), is refused without its reason with NO_REASON, in JUSTIFICATION_REFUSALS, and accepted with it", () => {
  const M = evFix.MEMBER;
  const w = evFix.world();
  const page = /** @param {number} n */ (n) => ({ kind: "pdf-page", page: n });
  const texts = ["The director grants the variance.", "Reason: the lot is too narrow for the setback."];
  const s = w.capture("t35-use", { pages: texts.length, units: texts.map((text, i) => ({ seq: i, extent: page(i), text })) });
  const director = w.entity("Dana Director"), owner = w.entity("Owen Owner");
  const signed = w.ev.recordDatedFact({ captureSha: s, extent: page(0), kind: "signed", value: "2026-03-04", method: "read by a member", by: M });
  if (!("dated_fact" in signed)) assert.fail(JSON.stringify(signed).slice(0, 300));
  const d = w.ev.recordDiscretion({ kind: "discretion", provision: { standard: "STD-2026-0001", portion: "§4.2" },
    statedReason: { captureSha: s, extent: page(1) }, outcome: { value: "granted", extent: { captureSha: s, extent: page(0) } },
    attestations: [{ datedFactId: signed.dated_fact.dated_fact_id }],
    participants: [{ entityId: director, role: "decider", attestation: 0 }, { entityId: owner, role: "subject", attestation: 0 }],
    by: M });
  assert.equal(d.ok, true, JSON.stringify(d).slice(0, 300));
  if (!("event_id" in d)) assert.fail(JSON.stringify(d).slice(0, 300));
  const call = /** @param {string} reason */ (reason) => w.ev.withdrawUse({ eventId: d.event_id, by: M, reason });
  backed("usewithdraw", "NO_REASON", call(" "), call("recorded against the wrong permit"));
});

/* ---- duties (R27) ---- */
import * as duFix from "../duties/fixture.mjs";

test("R19: duties' uselink and useunlink, graded `reasoned` (op-grades R22), are refused without their reason with DUTY_NO_REASON, in JUSTIFICATION_REFUSALS, and accepted with it", () => {
  const B = duFix.BOB, E = duFix.E, ZONE = duFix.ZONE;
  const w = duFix.world();
  const charter = w.standard({ cite: "Test Code § 502", portion: "s502" });
  const declared = w.declare({ modality: "power", obligee: null, performance: { act: "grant variances" },
                               source: { kind: "standard", standard: charter, portion: "s502" }, time: { basis: "window" } });
  const power = "duty_id" in declared ? declared.duty_id : undefined;
  if (typeof power !== "string") assert.fail(JSON.stringify(declared).slice(0, 300));
  const use = w.use({ decider: E.council, value: { value: "2026-02-15", precision: "day", zone: ZONE } });
  const link = /** @param {string} reason */ (reason) => w.duties.linkUse({ dutyId: power, eventId: use, by: B, reason });
  backed("uselink", "DUTY_NO_REASON", link(" "), link("the minutes say it was under s502"));
  const unlink = /** @param {string} reason */ (reason) => w.duties.unlinkUse({ dutyId: power, eventId: use, by: B, reason });
  backed("useunlink", "DUTY_NO_REASON", unlink(" "), unlink("the minutes were misread"));
});

/* ---- the list ---- */
test("R19: every op op-grades' t35.mjs grades `reasoned` is driven here", () => {
  assert.deepEqual(T35_OPS, Object.keys(T35_RUNGS), "every op t35.mjs grades is named here");
  const graded = T35_OPS.filter((op) => T35_RUNGS[op] === "reasoned").sort();
  assert.deepEqual(Object.keys(DRIVEN).sort(), graded);
});
