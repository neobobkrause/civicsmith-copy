/* standards: proposals and their adoption (R9, R10). */
import test from "node:test";
import assert from "node:assert/strict";
import { seeded, V, MACHINE, BYLAW, REASON } from "./fixture.mjs";
import { STANDARDS_CHECKS, WHY_MAX } from "../../../src/standards/index.mjs";
import { proposalLabel } from "../../../src/record-grammar/labels.mjs";

test("R9 a proposal is stored apart from standards, labelled by proposalLabel(proposer, \"standard\") with who proposed it and whether it is machine work, with a why of at most 240 characters; it is never a standard, never listed by standardsIn, and is answered with a sentence saying so", () => {
  const w = seeded();
  const text = w.passage().contentId;
  const before = w.count("standards");
  const m = w.s.standardPropose({ cite: BYLAW, kind: "ordinance", text: [text], why: "The permit was issued under it.",
                                  act: "ACT-2026-0001-permit", proposer: MACHINE, viewer: MACHINE });
  assert.equal(m.ok, true);
  assert.equal(m.standard, false);
  assert.match(m.says, /a proposal and not a standard/);
  const label = proposalLabel(MACHINE, "standard");
  assert.deepEqual([m.proposal.by, m.proposal.state, m.proposal.machine_work, m.proposal.says],
                   [label.by, "machine_proposed", true, label.says]);
  assert.deepEqual([m.proposal.cite, m.proposal.kind, m.proposal.issuer, m.proposal.text, m.proposal.why, m.proposal.act, m.proposal.adoption],
                   [BYLAW, "ordinance", null, [text], "The permit was issued under it.", "ACT-2026-0001-permit", null]);
  const b = w.s.standardPropose({ cite: BYLAW, why: "x".repeat(WHY_MAX), proposer: V("carol") });
  assert.equal(b.ok, true, "a why of 240 characters");
  assert.deepEqual([b.proposal.state, b.proposal.machine_work], ["member_proposed", false]);
  assert.equal(w.count("standards"), before, "a proposal is never a standard");
  assert.equal(w.count("standard_proposals"), 2, "stored apart");
  const listed = w.s.standardsIn({ viewer: V("carol") });
  if (!listed.ok) assert.fail(JSON.stringify(listed).slice(0, 300));
  assert.equal(listed.count, 0, "never listed");
  const unread = w.s.standardRead({ id: m.proposal.id, viewer: V("carol") });
  if (!("reason" in unread)) assert.fail(JSON.stringify(unread).slice(0, 300));
  assert.equal(unread.reason, "NO_SUCH_STANDARD", "never read as one");
  /* its refusals, each with its row */
  /** @type {{readonly [field: string]: unknown}} */
  const good = { cite: BYLAW, why: "Because.", proposer: V("carol") };
  /** The good proposal with the fields given over it. @param {{readonly [field: string]: unknown}} over @returns {{readonly [field: string]: unknown}} */
  const goodWith = (over) => ({ ...good, ...over });
  /** @type {[{readonly [field: string]: unknown}, "STANDARD_WHY_INVALID" | "STANDARD_PROPOSER_UNNAMED" | "STANDARD_NO_CITE" | "STANDARD_KIND_UNKNOWN" | "STANDARD_TEXT_UNRESOLVED" | "STANDARD_ACT_INVALID" | "STANDARD_FIELD_UNKNOWN"][]} */
  const cases = [
    [goodWith({ why: "x".repeat(WHY_MAX + 1) }), "STANDARD_WHY_INVALID"], [goodWith({ why: " " }), "STANDARD_WHY_INVALID"],
    [goodWith({ proposer: "" }), "STANDARD_PROPOSER_UNNAMED"], [goodWith({ cite: "" }), "STANDARD_NO_CITE"],
    [goodWith({ kind: "opinion" }), "STANDARD_KIND_UNKNOWN"], [goodWith({ text: ["f".repeat(64)] }), "STANDARD_TEXT_UNRESOLVED"],
    [goodWith({ act: 7 }), "STANDARD_ACT_INVALID"], [goodWith({ merit: "high" }), "STANDARD_FIELD_UNKNOWN"],
  ];
  const snap = w.snapshot();
  for (const [call, code] of cases) {
    const r = w.s.standardPropose(call);
    if (!("check" in r)) assert.fail(JSON.stringify(r).slice(0, 300));
    assert.equal(r.reason, code, JSON.stringify(call).slice(0, 80));
    assert.equal(r.check, STANDARDS_CHECKS[code].check);
  }
  assert.deepEqual(w.snapshot(), snap, "a refused proposal writes nothing");
});

test("R9 R10 standardAdopt is R1 by a member naming the proposal: the standard records the proposal it came from, the proposal its adoption, and a proposal is adopted at most once", () => {
  const w = seeded();
  const text = w.passage().contentId;
  const proposed = w.s.standardPropose({ cite: BYLAW, kind: "ordinance", issuer: "Port Ellery Selectboard", text: [text],
                                         why: "It governs permits.", proposer: MACHINE });
  if (!proposed.ok) assert.fail(JSON.stringify(proposed).slice(0, 300));
  const p = proposed.proposal;
  /* a machine never adopts */
  assert.equal(w.s.standardAdopt({ proposal: p.id, author: MACHINE }).reason, "MACHINE_CANNOT_DECLARE_STANDARD");
  assert.equal(w.s.standardAdopt({ proposal: "STDP-2026-9999", author: V("bob") }).reason, "STANDARD_NO_SUCH_PROPOSAL");
  assert.equal(w.s.standardAdopt({ proposal: p.id, author: V("bob"), viewer: "nobody" }).reason, "STANDARD_NO_SUCH_PROPOSAL",
               "a viewer the record admits to nothing is answered as for an absent proposal");
  /* R1 holds on an adoption: the member's own fields are checked */
  assert.equal(w.s.standardAdopt({ proposal: p.id, author: V("bob"), kind: "opinion" }).reason, "STANDARD_KIND_UNKNOWN");
  const a = w.s.standardAdopt({ proposal: p.id, author: V("bob"), viewer: V("bob"), reason: REASON,
                               period: { from: "2019-01-01", to: null } });
  assert.equal(a.ok, true);
  assert.equal(a.proposal, p.id, "the standard records the proposal it came from");
  assert.deepEqual([a.cite, a.kind, a.issuer, a.text, a.declared_by], [BYLAW, "ordinance", "Port Ellery Selectboard", [text], V("bob")]);
  assert.deepEqual(a.adopted.from_proposal, ["cite", "kind", "issuer", "text"], "the fields taken from the proposal are named");
  const read = w.s.standardRead({ id: a.id, viewer: V("carol") });
  if (!read.ok) assert.fail(JSON.stringify(read).slice(0, 300));
  assert.equal(read.proposal, p.id);
  assert.deepEqual(w.rows(`SELECT proposal_id, standard_id, adopted_by FROM standard_adoptions`),
                   [{ proposal_id: p.id, standard_id: a.id, adopted_by: V("bob") }], "the proposal records its adoption");
  /* adopted at most once; the proposal records its adoption and the refusal names it */
  const snap = w.snapshot();
  const again = w.s.standardAdopt({ proposal: p.id, author: V("carol") });
  assert.equal(again.reason, "STANDARD_PROPOSAL_ADOPTED");
  if (again.ok) assert.fail(JSON.stringify(again).slice(0, 300));
  assert.deepEqual(["proposal" in again ? again.proposal : undefined, "standard" in again ? again.standard : undefined], [p.id, a.id]);
  assert.equal(again.check, STANDARDS_CHECKS.STANDARD_PROPOSAL_ADOPTED.check);
  assert.deepEqual(w.snapshot(), snap);
  /* a member's own fields win over the proposal's, and the answer says none came from it */
  const proposedQ = w.s.standardPropose({ cite: "MCBC 2024-1", why: "A commitment.", proposer: V("carol") });
  if (!proposedQ.ok) assert.fail(JSON.stringify(proposedQ).slice(0, 300));
  const q = proposedQ.proposal;
  const b = w.s.standardAdopt({ proposal: q.id, author: V("bob"), reason: REASON, cite: "MCBC 2024-2", kind: "commitment",
                                issuer: "Marlow County Commission", text: [text] });
  assert.equal(b.ok, true);
  assert.equal(b.cite, "MCBC 2024-2");
  assert.deepEqual(b.adopted.from_proposal, []);
  /* a proposal naming no text (R9): stored, and saying so; the adopting member must name it (R2) */
  const bare = w.s.standardPropose({ cite: BYLAW, why: "Maybe.", proposer: MACHINE });
  if (!bare.ok) assert.fail(JSON.stringify(bare).slice(0, 300));
  assert.deepEqual([bare.ok, bare.text_held], [true, false]);
  assert.match(bare.says, /stored with no captured text, and cannot be adopted until a member names/);
  const withText = w.s.standardPropose({ cite: BYLAW, why: "With text.", proposer: MACHINE, text: [text] });
  assert.equal("text_held" in withText ? withText.text_held : undefined, undefined);
  const r = bare.proposal;
  assert.equal(w.s.standardAdopt({ proposal: r.id, author: V("bob"), kind: "ordinance", issuer: "Selectboard", reason: REASON }).reason,
               "STANDARD_NO_TEXT");
  /* whatever the proposer stated: a text the adopting member names is the one checked */
  assert.equal(w.s.standardAdopt({ proposal: r.id, author: V("bob"), kind: "ordinance", issuer: "Selectboard", reason: REASON, text: [text] }).ok, true);
});
