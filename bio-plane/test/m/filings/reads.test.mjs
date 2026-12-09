/* filings — the action's filings (R13), the evidence package's available-actions block and its read for escalation
   (R15, R21), and the invariants: every item names its source (R18), append-only, keyed to the action, purged with it,
   and an invisible action answers as absent (R19). Driven at the module's interface, over the real modules. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, V, MACHINE, STRANGER, F, CASE, PROFILE, WHY } from "./fixture.mjs";
import { COUNSEL_SENTENCE, TIER_WORDS, filingsOf } from "../../../src/filings/index.mjs";
import { combine } from "../../../../jurisdictions/index.mjs";
import { word } from "../../../src/setup-words/index.mjs";
/** @import { DetermineOver } from "./fixture.mjs" */

/** Asserts `v` holds, as `assert.ok` does, so the checker reads what follows as holding it.
 *  @param {unknown} v @param {string} [why] @returns {asserts v} */
function ensure(v, why) { assert.ok(v, why); }

const COUNSEL = { name: "A. Counsel", organisation: "Test Chambers" };
/** R15's tier words, read by a kind's numeric tier. @type {Readonly<{[tier: number]: string}>} */
const TIER_BY_NUMBER = TIER_WORDS;

async function busy() {
  const x = world();
  const A = x.action();
  const T3 = x.action({ kind: "commitment_claim" });
  const d1 = x.f.filingPrepare({ action: A, preparer: MACHINE, viewer: MACHINE });
  ensure(d1.ok, JSON.stringify(d1).slice(0, 300));
  x.clock.now = "2026-09-28T02:00:00Z";
  const d2 = x.f.filingPrepare({ action: A, preparer: V("bo"), viewer: V("bo") });
  ensure(d2.ok, JSON.stringify(d2).slice(0, 300));
  const text = d2.text.replace("[UNFILLED: bylaw]", "P.E.B.L. § 12");
  (await x.f.filingApprove({ filing: d2.id, text, author: V("bo"), viewer: V("bo") }));
  x.f.filingRecordSent({ filing: d2.id, at: "2026-09-29", account: "handed in", author: V("bo"), viewer: V("bo") });
  const p1 = x.f.counselPacket({ reason: WHY, action: T3, counsel: COUNSEL, author: V("olive"), viewer: V("olive") });
  ensure(p1.ok, JSON.stringify(p1).slice(0, 300));
  (await x.f.counselPacketExport({ id: p1.id, version: 1, author: V("olive"), viewer: V("olive") }));
  x.clock.now = "2026-09-28T03:00:00Z";
  const p2 = x.f.counselPacket({ reason: WHY, action: T3, counsel: { name: "B. Counsel", organisation: "Other Chambers" }, author: V("olive"), viewer: V("olive") });
  x.f.theoryPropose({ action: T3, theory: "A breach.", standards: [x.S1], why: "named", proposer: V("bo"), viewer: V("bo") });
  return { x, A, T3, d1, d2, p1, p2, text };
}

test("R13 filingsFor lists the action's drafts (tier, label, approval, sending) and its counsel packets (each version with counsel, basis_changed and exports), in creation order; NO_SUCH_ACTION for an absent or invisible action", async () => {
  const { x, A, T3, d1, d2, p1 } = await busy();
  const r = x.f.filingsFor({ action: A, viewer: V("bo") });
  ensure(r.ok && Array.isArray(r.drafts), JSON.stringify(r).slice(0, 300));
  assert.deepEqual(r.drafts.map((d) => [d.filing, "tier" in d ? d.tier : undefined, d.label.state]), [[d1.id, 1, "machine_proposed"], [d2.id, 1, "member_proposed"]]);
  ensure(r.drafts[0] && r.drafts[1], "two drafts");
  assert.equal(r.drafts[0].approval, null);
  assert.equal(r.drafts[0].sending, null);
  ensure(r.drafts[1].approval && r.drafts[1].sending, "the second is approved and sent");
  assert.deepEqual([r.drafts[1].approval.approved_by, r.drafts[1].sending.ord, r.drafts[1].sending.sent_on], [V("bo"), 0, "2026-09-29"]);
  assert.deepEqual(r.packets, []);
  const t = x.f.filingsFor({ action: T3, viewer: V("bo") });
  ensure(t.ok && Array.isArray(t.packets), JSON.stringify(t).slice(0, 300));
  assert.deepEqual(t.packets.map((p) => [p.packet, p.version, p.counsel.name, p.basis_changed, p.exports.length]),
                   [[p1.id, 1, "A. Counsel", null, 1], [p1.id, 2, "B. Counsel", null, 0]]);
  ensure(t.packets[0] && t.packets[0].exports[0], "the first version's export");
  assert.equal(t.packets[0].exports[0].exported_by, V("olive"));
  const absent = x.f.filingsFor({ action: "ACTION-NONE", viewer: V("bo") });
  const hidden = x.f.filingsFor({ action: A, viewer: STRANGER });
  ensure("reason" in absent && "reason" in hidden, "both refused");
  assert.deepEqual([absent.reason, absent.detail], [hidden.reason, hidden.detail]);
  assert.equal(absent.reason, "NO_SUCH_ACTION");
  assert.equal(x.op("filingsfor", { action: A, viewer: V("olive") }).drafts.length, 2, "the op answers the same read");
});

/* conformance's R7: a determination of the same act superseding `id` (`over` its other fields); answers its id. The
   world `x` is left unstated under ARCH's decision "A conversion leaves unstated what a provider cannot yet take":
   it reads the act's id from conformance's `determinationRead`, whose answer conformance leaves unstated. */
/** @param {string} id @param {DetermineOver} [over] */
const supersede = (x, id, over = {}) => x.determine({ supersedes: id, reason: "corrected",
  act: { ...x.act, id: x.conformance.determinationRead({ id, viewer: MACHINE }).act.id }, ...over });

/* R15's block as publication serves it. The world `x` is left unstated under ARCH's decision "A conversion leaves
   unstated what a provider cannot yet take": public-read's `publishedCase` states its evidence package as unknown. */
function block(x) {
  const c = x.pr.publishedCase({ caseId: CASE });
  return c.evidence_package.blocks.available_actions;
}

test("R15 the available-actions block of a published case a live determination rests on: every kind against its offices with tier and words; for Tier 3 the standards, the factual basis, the counsel sentence and the profile's legal organisations; the risk classification in the metadata; never a template or packet content", async () => {
  const { x } = (await busy());
  const b = block(x);
  const view = combine([PROFILE]).view;
  ensure(view && view.action_kinds && view.legal_organisations, "the test profile's view");
  assert.deepEqual(b.kinds.map((k) => [k.kind, k.label, k.tier, k.words]),
                   view.action_kinds.map((k) => [k.kind, k.label, k.tier, k.tier === undefined ? undefined : TIER_BY_NUMBER[k.tier]]));
  assert.deepEqual(b.metadata.risk_classification, Object.fromEntries(view.action_kinds.map((k) => [k.kind, k.tier])));
  const t3 = b.kinds.find((k) => k.kind === "commitment_claim");
  assert.equal(t3.counsel, COUNSEL_SENTENCE);
  assert.deepEqual(t3.legal_organisations.map((o) => [o.name, o.contacts]), view.legal_organisations.map((o) => [o.name, o.contacts]));
  assert.deepEqual(b.determinations.map((d) => d.determination), [x.D]);
  const [d] = b.determinations;
  assert.deepEqual([d.office.role, d.office.body, d.office.in_profile], ["Selectboard", "Port Ellery Selectboard", true]);
  assert.deepEqual(d.tier3.standards, [x.S1], "the standards the theory rests on: those found noncompliant");
  assert.deepEqual(d.tier3.factual_basis, [{ finding: F, case: CASE, edition: 1 }]);
  assert.equal(d.tier3.counsel, COUNSEL_SENTENCE);
  const bytes = JSON.stringify(b);
  for (const k of view.action_kinds.filter((k) => k.template)) assert.equal(bytes.includes(String(k.template)), false, `no template of ${k.kind}`);
  assert.equal(bytes.includes("A breach."), false, "no candidate theory");
  assert.equal(bytes.includes("Not for filing"), false, "no packet content");
  /* the profile names no legal organisation: said so */
  const x0 = world();
  const bare = { ...x0.profile(PROFILE), id: "test-filings-noorg", legal_organisations: [] };
  const y = world({ profiles: [bare] });
  const t = block(y).kinds.find((k) => k.kind === "commitment_claim");
  assert.deepEqual(t.legal_organisations, []);
  assert.equal(t.legal_organisations_says, word("filings.profile_names_legal"));
  /* the determination superseded: the live one that supersedes it is listed in its place */
  const D2 = supersede(y, y.D);
  assert.deepEqual(block(y).determinations.map((d) => d.determination), [D2]);
  /* a case edition no live determination rests on (none of its findings has one): no action is listed against an office */
  const none = y.f.evidenceBlock({ caseId: CASE, edition: 1, findings: [] });
  assert.deepEqual([none.determinations, none.determinations_read], [[], true]);
  assert.equal(none.says, word("filings.says.live_determination_rests"));
});

test("R15 the block is registered with publication once, at start, and computed at each read", async () => {
  const { x } = (await busy());
  const again = x.pr.registerEvidenceBlock("filings", "available_actions", () => 1);
  ensure("reason" in again, "refused");
  assert.equal(again.reason, "PROVIDER_DECLARED");
  assert.equal(filingsOf(x.host), x.f, "one instance per host");
  const first = block(x);
  const s3 = x.declare({ cite: "P.E.B.L. § 13", kind: "ordinance", issuer: "Port Ellery Selectboard", period: { from: "2020-01-01", to: "2030-12-31" } });  /* closed, so it binds (conformance R27; civil-time R22) */
  supersede(x, x.D, { standards: [{ standard: x.S1, outcome: "noncompliant" }, { standard: s3, outcome: "noncompliant" }] });
  assert.deepEqual(block(x).determinations[0].tier3.standards, [x.S1, s3], "computed at the read");
  assert.notDeepEqual(first, block(x));
});

test("R21 availableActions answers R15's block for a determination's offices, from the same composer; NO_SUCH_DETERMINATION for an absent or invisible one, one answer", async () => {
  const { x } = (await busy());
  const r = x.f.availableActions({ determination: x.D, viewer: V("bo") });
  assert.deepEqual([r.ok, r.determination, r.live], [true, x.D, true]);
  const b = block(x);
  assert.deepEqual([r.kinds, r.metadata, r.determinations], [b.kinds, b.metadata, b.determinations]);
  const absent = x.f.availableActions({ determination: "CONF-NONE", viewer: V("bo") });
  const hidden = x.f.availableActions({ determination: x.D, viewer: V("quinn") });
  assert.deepEqual([absent.reason, absent.detail], [hidden.reason, hidden.detail]);
  assert.equal(absent.reason, "NO_SUCH_DETERMINATION");
  /* conformance R27 (K2021): no standard is shown to bind Nowhere Harbour, so its outcomes are compliant */
  const D8 = x.determine({ act: { ...x.act, description: "the harbour works let", actor: { role: "Harbour Master", body: "Nowhere Harbour" } },
                           standards: [{ standard: x.S1, outcome: "compliant" }, { standard: x.S2, outcome: "compliant" }] });
  const off = x.f.availableActions({ determination: D8, viewer: V("bo") }).determinations[0].office;
  assert.deepEqual([off.in_profile, off.role], [false, "Harbour Master"]);
  assert.equal(off.says, word("filings.says.office_active_profile_lists"));
  assert.equal(x.op("availableactions", { determination: x.D, viewer: V("olive") }).ok, true);
});

test("R18 every filled value, packet item and chronology event names the record source it was read from; an undetermined fact is stated as undetermined, never defaulted", async () => {
  const { x, A, T3, d2 } = (await busy());
  const d = x.f.filingPrepare({ action: A, preparer: V("bo"), viewer: V("bo") });
  ensure(d.ok, JSON.stringify(d).slice(0, 300));
  for (const b of d.blanks) assert.ok(typeof b.source === "string" && b.source, b.name);
  for (const u of d.unfilled) assert.ok(typeof u.why === "string" && u.why, u.name);
  assert.ok(d2.blanks.length);
  /* R33: an event of the chronology's set in each place a lane holds one (dated, and placed nowhere) */
  x.event({ value: "2026-04-02", concerns: [x.SUBJECT] });
  x.event({ concerns: [x.SUBJECT] });
  const p3 = x.f.counselPacket({ reason: WHY, action: T3, counsel: COUNSEL, author: V("olive"), viewer: V("olive") });
  ensure(p3.ok, JSON.stringify(p3).slice(0, 300));
  assert.deepEqual([p3.sections.chronology.lanes.world.items.length, p3.sections.chronology.lanes.world.placed_nowhere.length], [2, 1], "the act's event and the subject's");
  const read = x.f.counselPacketRead({ id: p3.id, viewer: V("olive") });
  ensure(read.ok, JSON.stringify(read).slice(0, 300));
  const s = read.sections;
  ensure(s, "the packet's sections");
  for (const [name, sec] of Object.entries(s)) {
    /* R33: the chronology's items are its lanes' */
    let items = sec.items;
    if (name === "chronology") {
      const worldLane = sec.lanes && sec.lanes.world, oursLane = sec.lanes && sec.lanes.ours;
      ensure(worldLane && worldLane.items && worldLane.placed_nowhere && oursLane && oursLane.sources, `${name}: its lanes`);
      items = [...worldLane.items, ...worldLane.placed_nowhere, ...oursLane.sources.flatMap((o) => o.items || [])];
    }
    ensure(items, `${name}: its items`);
    for (const item of items) {
      if (name === "exhibits") {
        ensure(Array.isArray(item.cited_by), name);
        assert.ok(item.cited_by.length && item.sha256, name);
      }
      else assert.ok(typeof item.source === "string" && item.source, `${name}: ${JSON.stringify(item).slice(0, 80)}`);
    }
    for (const u of sec.undated || []) assert.ok(u.source && u.why);
  }
  const deadlines = s.deadlines;
  ensure(deadlines && deadlines.items, "the deadlines section's items");
  const dl = deadlines.items[0];
  ensure(dl && typeof dl.date === "object" && dl.date !== null && "state" in dl.date && "why" in dl.date, "the first deadline's date");
  assert.equal(dl.date.state, "undetermined");
  assert.ok(dl.date.why);
  /* an act whose event is placed nowhere starts no single day: the chronology reads from the earliest event (R33), and
     a claim deadline starting at the act is undetermined, with why */
  const Dp = x.determine({ act: { ...x.act, event: x.event({ kind: "adoption" }) }, standards: [{ standard: x.S1, outcome: "compliant" }, { standard: x.S2, outcome: "compliant" }] });  /* conformance R27: no date binds */
  const P = x.action({ kind: "commitment_claim", legs: [{ target: Dp, kind: "rests_on" }] });
  const pp = x.f.counselPacket({ reason: WHY, action: P, counsel: COUNSEL, author: V("olive"), viewer: V("olive") });
  ensure(pp.ok, JSON.stringify(pp).slice(0, 300));
  assert.deepEqual([pp.sections.chronology.from, pp.sections.chronology.from_says === word("filings.act_states_date")], [null, true]);
  assert.equal(pp.sections.deadlines.items.find((i) => i.starts === "act")?.date.state ?? "undetermined", "undetermined");
});

test("R19 drafts, approvals, sendings, packets, exports and proposals are append-only, keyed to the action and declared to purge; every read answers an action the viewer may not see as absent", async () => {
  const { x, A, T3, d1, d2, p1 } = await busy();
  const tables = ["filing_drafts", "filing_approvals", "filing_sendings", "counsel_packets", "counsel_packet_exports", "theory_proposals"];
  const snap = x.snapshot(tables);
  /* further acts add rows and change none */
  x.f.filingPrepare({ action: A, preparer: V("bo"), viewer: V("bo") });
  x.f.counselPacket({ reason: WHY, action: T3, counsel: COUNSEL, author: V("olive"), viewer: V("olive") });
  (await x.f.filingApprove({ filing: d2.id, text: "again", author: V("cy"), viewer: V("cy") }));
  const after = x.snapshot(tables);
  for (const t of tables) {
    const was = snap[t], is = after[t];
    ensure(was !== undefined && is !== undefined, `${t}: snapshotted`);
    const before = JSON.parse(was), now = JSON.parse(is);
    assert.deepEqual(now.slice(0, before.length), before, `${t}: earlier rows unchanged`);
  }
  /* purge of one action clears its rows only */
  const report = x.record.purge({ bundleId: A });
  for (const t of tables) assert.ok(t in report.removed, `${t} is declared`);
  const drafts = x.row(`SELECT COUNT(*) AS n FROM filing_drafts WHERE action_id=?`, A);
  const approvals = x.row(`SELECT COUNT(*) AS n FROM filing_approvals WHERE action_id=?`, A);
  const packets = x.row(`SELECT COUNT(*) AS n FROM counsel_packets WHERE action_id=?`, T3);
  ensure(drafts && approvals && packets, "each count is read");
  assert.equal(drafts.n, 0);
  assert.equal(approvals.n, 0);
  ensure(typeof packets.n === "number", "a count");
  assert.ok(packets.n > 0, "another action's rows stay");
  /* invisible answers as absent, in every read */
  assert.equal(x.f.counselPacketRead({ id: p1.id, viewer: STRANGER }).reason, "NO_SUCH_PACKET");
  const unseen = x.f.filingsFor({ action: T3, viewer: STRANGER });
  ensure("reason" in unseen, "refused");
  assert.equal(unseen.reason, "NO_SUCH_ACTION");
  assert.equal(x.f.theoryPropose({ action: T3, theory: "t", standards: [x.S1], why: "w", proposer: V("bo"), viewer: STRANGER }).reason,
               "NO_SUCH_ACTION");
  const B = x.action();
  const d = x.f.filingPrepare({ action: B, preparer: V("bo"), viewer: V("bo") });
  ensure(d.ok, JSON.stringify(d).slice(0, 300));
  assert.equal((await x.f.filingApprove({ filing: d.id, text: "t", author: V("bo"), viewer: STRANGER })).reason, "NO_SUCH_FILING");
  assert.equal(d1.ok, true);
});
