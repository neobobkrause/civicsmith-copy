/* filings — a member's approval (R6), the sending a member records (R7) and the machine fences on both (R16). Driven at
   the module's interface, over the real modules. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, V, MACHINE, STRANGER, WORDS, LAW, WHY } from "./fixture.mjs";
import { FILING_TEXT_MAX } from "../../../src/filings/index.mjs";
import { createHash } from "node:crypto";
import { word } from "../../../src/setup-words/index.mjs";
/** @import { Filings } from "../../../src/filings/index.mjs" */
/** @import { Actions } from "../../../src/actions/index.mjs" */
/** @import { PromoteAnswer } from "../../../src/promotion/index.mjs" */
/** @import { ActionDoc, DetermineOver } from "./fixture.mjs" */
/** The parts of the fixture's world a change R6 names reaches: actions' acts, a revision, a determination and D.
 *  @typedef {{actions: Actions, revise: (id: string, edit: (text: string) => string) => PromoteAnswer,
 *    determine: (over?: DetermineOver) => string, D: string}} Changing */

/** Asserts `v` holds, as `assert.ok` does, so the checker reads what follows as holding it.
 *  @param {unknown} v @param {string} [why] @returns {asserts v} */
function ensure(v, why) { assert.ok(v, why); }

/** @param {string} s @returns {string} */
const sha = (s) => createHash("sha256").update(s, "utf8").digest("hex");

/* A Tier 1 draft in the member's own words (R28), prepared by a machine, with its one unfillable blank written in by
   the approving member. */
/** @param {ActionDoc} [o] */
function drafted(o = {}) {
  const x = world();
  const A = x.action(o);
  const d = x.f.filingPrepare({ action: A, text: WORDS, preparer: MACHINE, viewer: MACHINE });
  assert.equal(d.ok, true, JSON.stringify(d).slice(0, 300));
  const text = d.text.replace("[UNFILLED: law]", LAW);
  return { x, A, d, text };
}
/** @param {{f: Filings}} x @param {unknown} filing the draft's id, as `filingPrepare` answers it @param {{author?: string, viewer?: string, text?: unknown}} [over] */
const approve = (x, filing, over = {}) => x.f.filingApprove({ filing, author: V("bo"), viewer: V("bo"), ...over });
/* conformance's R7: a determination of the same act superseding `id`. The world `x` is left unstated under ARCH's
   decision "A conversion leaves unstated what a provider cannot yet take": it reads the act's id from conformance's
   `determinationRead`, whose answer conformance leaves unstated. */
/** @param {string} id */
const supersede = (x, id) => x.determine({ supersedes: id, reason: "corrected",
  act: { ...x.act, id: x.conformance.determinationRead({ id, viewer: MACHINE }).act.id } });

test("R6 refusals in order: MACHINE_CANNOT_APPROVE, NO_SUCH_FILING (absent and invisible one answer), FILING_STALE naming what changed, STILL_UNFILLED, TEXT_UNWRITABLE; negative controls", async () => {
  const { x, d, text } = drafted();
  assert.equal((await approve(x, d.id, { author: MACHINE, text })).reason, "MACHINE_CANNOT_APPROVE");
  assert.equal((await approve(x, d.id, { author: "", text })).reason, "MACHINE_CANNOT_APPROVE");
  assert.equal((await approve(x, "FIL-NONE", { author: MACHINE })).reason, "MACHINE_CANNOT_APPROVE", "asked first");
  const absent = (await approve(x, "FIL-NONE", { text }));
  const hidden = (await approve(x, d.id, { text, viewer: STRANGER }));
  assert.deepEqual([absent.reason, absent.detail], [hidden.reason, hidden.detail]);
  assert.equal(absent.reason, "NO_SUCH_FILING");
  assert.equal((await approve(x, d.id)).reason, "STILL_UNFILLED", "the draft's own text still holds a blank");
  assert.deepEqual((await approve(x, d.id)).unfilled, ["law"]);
  assert.equal((await approve(x, d.id, { text: `${"x".repeat(FILING_TEXT_MAX)}y` })).reason, "TEXT_UNWRITABLE");
  assert.equal((await approve(x, d.id, { text: "a lone \uD800 surrogate" })).reason, "TEXT_UNWRITABLE", "not UTF-8 text");
  assert.equal((await approve(x, d.id, { text: 42 })).reason, "TEXT_UNWRITABLE");
  assert.equal((await approve(x, d.id, { text: "   " })).reason, "TEXT_UNWRITABLE");
  assert.equal((await approve(x, d.id, { text: `[UNFILLED: x] ${"y".repeat(FILING_TEXT_MAX)}` })).reason, "STILL_UNFILLED", "asked before the bound");
  assert.equal((await approve(x, d.id, { text })).ok, true, "negative control");
});

test("R6 FILING_STALE names each change since the draft: the tier, the counterparty, the determination, the governing laws, a superseded determination", async () => {
  /** @type {[string, (x: Changing, A: string) => {readonly ok?: unknown} | void][]} */
  const cases = [
    ["the governing tier", (x, A) => x.actions.actionRiskTier({ target: A, tier: 2, reason: "raised on review", author: V("olive"), viewer: V("olive") })],
    ["the counterparty", (x, A) => x.revise(A, (t) => t.replace('role: "Selectboard"', 'role: "Town Clerk"')
                                                          .replace('body: "Port Ellery Selectboard"', 'body: "City of Port Ellery"'))],
    [word("filings.the_determination_the_action_rests"), (x, A) => { const D9 = x.determine(); x.revise(A, (t) => t.replace(`target: ${x.D}`, `target: ${D9}`)); }],
    [word("filings.governing_laws"), (x, A) => x.actions.actionLaws({ target: A, laws: [{ level: "state", citation: "Test Stat. § 1.100" }],
                                                           author: V("olive"), viewer: V("olive") })],
    ["superseded", (x) => supersede(x, x.D)],
  ];
  for (const [named, change] of cases) {
    const { x, A, d, text } = drafted();
    const c = change(x, A);
    assert.notEqual(c && c.ok, false, `${named}: the act landed: ${String(JSON.stringify(c)).slice(0, 200)}`);
    const r = (await approve(x, d.id, { text }));
    assert.equal(r.reason, "FILING_STALE", named);
    assert.ok(r.changed.some((s) => s.includes(named)), `${named}: ${r.changed}`);
    assert.equal(x.count("filing_approvals"), 0);
  }
  const { x, A, d, text } = drafted();
  x.revise(A, (t) => t.replace('date: "2026-04-01"', 'date: "2026-04-15"'));
  assert.equal((await approve(x, d.id, { text })).ok, true, "negative control: a change R6 does not name (the clock)");
});

test("R6 a member approves the draft's text or an edited text; the approved text is the member's, recorded with who, when and its SHA-256; at most once (ALREADY_APPROVED)", async () => {
  const { x, d, text } = drafted();
  const r = (await approve(x, d.id, { text }));
  assert.deepEqual([r.ok, r.filing, r.approved_by, r.at, r.sha, r.edited], [true, d.id, V("bo"), "2026-09-28T01:00:00Z", sha(text), true]);
  assert.deepEqual(x.row(`SELECT text, sha, approved_by, at FROM filing_approvals WHERE filing_id=?`, d.id),
                   { text, sha: sha(text), approved_by: V("bo"), at: "2026-09-28T01:00:00Z" });
  const again = (await approve(x, d.id, { text, author: V("cy"), viewer: V("cy") }));
  assert.deepEqual([again.reason, again.approved_by], ["ALREADY_APPROVED", V("bo")]);
  const B = x.action({ kind: "records_request", risk_tier: 2, law: "Test Stat. § 1.100" });
  const d2 = x.f.filingPrepare({ action: B, preparer: V("bo"), viewer: V("bo") });
  assert.equal(d2.ok, true, JSON.stringify(d2).slice(0, 300));
  const own = `${d2.text}\n\nThe minutes of the meeting of 2 March.`;
  assert.equal((await approve(x, d2.id, { text: own })).ok, true);
  const kept = x.row(`SELECT text FROM filing_drafts WHERE filing_id=?`, d2.id);
  ensure(kept, "the draft is never edited");
  assert.equal(kept.text, d2.text, "the draft is never edited");
});

test("R7 refusals: MACHINE_CANNOT_FILE, NO_SUCH_FILING, NOT_APPROVED, ALREADY_SENT, then actions' own refusals; nothing is recorded on a refusal", async () => {
  const { x, A, d, text } = drafted();
  const send = (over = {}) => x.f.filingRecordSent({ filing: d.id, at: "2026-09-29", medium: "in person", account: "handed to the clerk",
                                                     author: V("bo"), viewer: V("bo"), ...over });
  assert.equal(send({ author: MACHINE }).reason, "MACHINE_CANNOT_FILE");
  assert.equal(send({ author: "" }).reason, "MACHINE_CANNOT_FILE");
  assert.equal(send({ filing: "FIL-NONE" }).reason, "NO_SUCH_FILING");
  assert.equal(send({ viewer: STRANGER }).reason, "NO_SUCH_FILING", "an invisible action's draft answers as absent");
  assert.equal(send().reason, "NOT_APPROVED");
  (await approve(x, d.id, { text }));
  assert.equal(send({ at: "tomorrow" }).reason, "BAD_DATE", "actions' refusal passes through");
  assert.equal(send({ account: null }).reason, "NEITHER_CAPTURE_NOR_TESTIMONY");
  assert.equal(send({ account: null, artifactSha: "ab".repeat(32) }).reason, "UNREGISTERED_ARTIFACT");
  assert.equal(x.count("filing_sendings"), 0, "nothing recorded on a refusal");
  assert.deepEqual(x.read(A).correspondence, []);
  assert.equal(send().ok, true);
  const again = send();
  assert.deepEqual([again.reason, again.ord], ["ALREADY_SENT", 0]);
});

test("R7 R30 the sending is one `sent` correspondence entry on the action, held as the capture sent or the member's account, linked both ways; no state moves and no clock entry is written; `proposed` carries the next state and the clock entries action-clocks offers (its R2)", async () => {
  const { x, A, d, text } = drafted();
  (await approve(x, d.id, { text }));
  const bytes = x.capture("INFO-2026-0003-sent", text);
  const before = x.read(A);
  const r = x.f.filingRecordSent({ filing: d.id, at: "2026-09-29", medium: "mail", artifactSha: bytes, author: V("bo"), viewer: V("bo") });
  assert.deepEqual([r.ok, r.filing, r.action, r.ord, r.held_as], [true, d.id, A, 0, "capture"]);
  const after = x.read(A);
  ensure(after.ok && Array.isArray(after.correspondence), JSON.stringify(after).slice(0, 300));
  assert.deepEqual(after.correspondence.map((e) => [e.ord, e.direction, e.at, e.medium, e.artifact_sha, e.author]),
                   [[0, "sent", "2026-09-29", "mail", bytes, V("bo")]], "one sent entry, held as the capture of the bytes");
  assert.deepEqual([after.current_state, after.clock], [before.current_state, before.clock], "no state moved, no clock entry written");
  const listed = x.f.filingsFor({ action: A, viewer: V("bo") });
  ensure(listed.ok && Array.isArray(listed.drafts) && listed.drafts[0] && listed.drafts[0].sending, "the draft names the entry");
  assert.equal(listed.drafts[0].sending.ord, 0, "the draft names the entry");
  assert.deepEqual(x.row(`SELECT filing_id FROM filing_sendings WHERE action_id=? AND ord=?`, A, 0), { filing_id: d.id },
                   "the entry names the draft");
  assert.deepEqual([r.proposed.next_state.from, r.proposed.next_state.to], ["active", "awaiting_response"]);
  assert.deepEqual(r.proposed.clocks, [], "the kind has no deadline starting at filing or receipt");
  /* A records request: its deadline starts at receipt, and action-clocks offers the clock entry (stored apart). */
  const B = x.action({ kind: "records_request", risk_tier: 2, state: "planned", law: "Test Stat. § 1.100" });
  const d2 = x.f.filingPrepare({ action: B, preparer: V("bo"), viewer: V("bo") });
  assert.equal(d2.ok, true, JSON.stringify(d2).slice(0, 300));
  (await approve(x, d2.id, { text: `${d2.text}\n\nThe minutes.` }));
  const s = x.f.filingRecordSent({ filing: d2.id, at: "2026-09-29", account: "emailed", author: V("bo"), viewer: V("bo") });
  assert.equal(s.held_as, "testimony");
  assert.deepEqual([s.proposed.next_state.from, s.proposed.next_state.to], ["planned", "active"]);
  assert.deepEqual(s.proposed.clocks.map((c) => [c.rule, c.starts, c.offered.ok, c.offered.proposal.rule]),
                   [["records_answer", "received", true, "records_answer"]]);
  assert.equal(x.read(B).current_state, "planned");
  /* R30: an offered entry counted in business days states the calendar's status as action-clocks R10 states it. The
     receipt is counted from the group's own first `sent` entry, 12 March (action-clocks C-1), never a `received` one. */
  const C = x.action({ kind: "records_request", risk_tier: 2, law: "Test Stat. § 1.100" });
  assert.equal(x.actions.actionCorrespond({ target: C, direction: "sent", at: "2026-03-12", account: "the request, emailed",
                                            author: V("bo"), viewer: V("bo") }).ok, true);
  const d3 = x.f.filingPrepare({ action: C, preparer: V("bo"), viewer: V("bo") });
  assert.equal(d3.ok, true, JSON.stringify(d3).slice(0, 300));
  await approve(x, d3.id);
  const s3 = x.f.filingRecordSent({ filing: d3.id, at: "2026-09-29", account: "emailed", author: V("bo"), viewer: V("bo") });
  const offered = s3.proposed.clocks[0].offered.proposal;
  assert.deepEqual([offered.entry.date, offered.calendar.status], ["2026-03-19", "unconfirmed"],
                   "from Thursday 12 March, five business days on the profile's calendar (only Sunday is the weekend): 13, 14, 16, 18 and 19, the 17th a holiday; no member confirmed 2026");
  const held = x.read(B).clock;
  const again = x.read(B);
  ensure(again.ok && Array.isArray(again.clock), "the offer is not on the clock");
  assert.deepEqual(held, again.clock.filter((c) => {
    ensure(c !== null && typeof c === "object" && !Array.isArray(c), "a clock entry");
    return c.text !== "records_answer";
  }), "the offer is not on the clock");
});

test("R16 nothing a machine writes approves, sends, names counsel or exports; a machine prepares drafts and proposals, each labelled", async () => {
  const { x, d, text } = drafted();
  assert.equal(d.label.machine_work, true);
  assert.equal((await approve(x, d.id, { author: MACHINE, text })).reason, "MACHINE_CANNOT_APPROVE");
  (await approve(x, d.id, { text }));
  assert.equal(x.f.filingRecordSent({ filing: d.id, at: "2026-09-29", account: "x", author: "token:runner", viewer: MACHINE }).reason,
               "MACHINE_CANNOT_FILE");
  const T3 = x.action({ kind: "commitment_claim" });
  const counsel = { name: "A. Counsel", organisation: "Test Chambers" };
  assert.equal(x.f.counselPacket({ reason: WHY, action: T3, counsel, author: MACHINE, viewer: MACHINE }).reason, "MACHINE_CANNOT_NAME_COUNSEL");
  const p = x.f.counselPacket({ reason: WHY, action: T3, counsel, author: V("olive"), viewer: V("olive") });
  assert.equal(p.ok, true, JSON.stringify(p).slice(0, 300));
  assert.equal((await x.f.counselPacketExport({ id: p.id, version: 1, author: MACHINE, viewer: MACHINE })).reason, "MACHINE_CANNOT_EXPORT");
  const t = x.f.theoryPropose({ action: T3, theory: "A breach of the bylaw.", standards: [x.S1],
                                why: "the determination names it", proposer: MACHINE, viewer: MACHINE });
  assert.deepEqual([t.ok, t.proposal.label.machine_work], [true, true]);
  assert.deepEqual([x.count("filing_sendings"), x.count("counsel_packet_exports")], [0, 0]);
});
