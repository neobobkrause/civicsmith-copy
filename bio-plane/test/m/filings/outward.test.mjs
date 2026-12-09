/* filings — what leaves the instance and what it is prepared from (T18, the Action layer: K608, K613 (3)): the in-band
   quartet on approved bytes and exports (R22), communications (R23), the exhibits' grades beside the venue's standard
   (R25) and the group's template library (R26). Driven at the module's interface and through its ops, over the real
   modules. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { world, V, NOW, MACHINE, STRANGER, PROFILE, DOC, EVID, sha, WORDS, LAW, WHY } from "./fixture.mjs";
import { Filings, INBAND_RULE, inbandBlock } from "../../../src/filings/index.mjs";
import { inbandQuartet } from "../../../src/inband.mjs";
import { validate } from "../../../../jurisdictions/index.mjs";
import { word } from "../../../src/setup-words/index.mjs";
import { proposalLabel } from "../../../src/record-grammar/labels.mjs";
/** @import { ActionDoc, PromotionFacade } from "./fixture.mjs" */
/** @import { RecordCore } from "../../../src/record-core/index.mjs" */
/** @import { Profile, EvidenceGrade } from "../../../../jurisdictions/types.mjs" */
/** The parts of the fixture's world `prep` and `drafted` read: its filings and its action maker. @typedef {{f: Filings, action: (o?: ActionDoc) => string}} Drafting */
/** The parts of the fixture's world `declareBar` reads: the record, the project, its text and promotion.
 *  @typedef {{record: RecordCore, proj: string, text: (id: string) => string | null, promotion: PromotionFacade}} Revising */
/** The part of the fixture's world `withEvidence` reads: its profile reader. @typedef {{profile: (id?: string) => Profile | null}} Profiling */

/** Asserts `v` holds, as `assert.ok` does, so the checker reads what follows as holding it.
 *  @param {unknown} v @param {string} [why] @returns {asserts v} */
function ensure(v, why) { assert.ok(v, why); }
/** A refusal's code, read as `r.reason` reads it: absent (undefined) on an answer that is not one.
 *  @param {object} r @returns {unknown} */
const reasonOf = (r) => ("reason" in r ? r.reason : undefined);

const COUNSEL = { name: "A. Counsel", organisation: "Test Chambers" };
const OUTSIDER = V("quinn");
/** @param {string} text @returns {string} */
const rehash = (text) => createHash("sha256").update(JSON.stringify(text, null, 1), "utf8").digest("hex");
/** @param {Drafting} x @param {string} action @param {{text?: string}} [over] */
const prep = (x, action, over = {}) => x.f.filingPrepare({ action, preparer: V("bo"), viewer: V("bo"), ...over });
/** A Tier 1 draft in the member's words on a fresh action, its one unfillable blank written in.
 *  @param {Drafting} x @param {ActionDoc} [o] */
function drafted(x, o = {}) {
  const A = x.action(o);
  const d = prep(x, A, { text: WORDS });
  assert.equal(d.ok, true, JSON.stringify(d).slice(0, 300));
  ensure("text" in d && typeof d.text === "string", JSON.stringify(d).slice(0, 300));
  return { A, d, text: d.text.replace("[UNFILLED: law]", LAW) };
}
/** The project's bundle.md revised by its owner to declare `required_strength` (strength R14).
 *  @param {Revising} x @param {string[]} lines */
function declareBar(x, lines) {
  const head = x.record.head(x.proj);
  ensure(head, "the project is held");
  const held = x.text(x.proj);
  ensure(held !== null, "the project's bundle.md is held");
  const text = held.replace(/^---\n/, `---\nrequired_strength:\n${lines.map((l) => `  ${l}`).join("\n")}\n`);
  const r = x.promotion.promote({ bundleId: x.proj, base: head.bundleSha, snapKey: `bar-${lines.join()}`, author: V("olive"),
                                  files: [{ path: "bundle.md", text }], meta: { object_type: "project" } });
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 300));
}
/** The test profile under another id, `bylaw_complaint` carrying `evidence` (jurisdictions R39).
 *  @param {Profiling} x @param {string} id @param {{standard: string, accepts: EvidenceGrade[], contestable?: EvidenceGrade[]}} evidence */
function withEvidence(x, id, evidence) {
  const p = x.profile(PROFILE);
  ensure(p && p.action_kinds, "the test profile and its kinds are held");
  const out = { ...p, id, action_kinds: p.action_kinds.map((k) => (k.kind === "bylaw_complaint" ? { ...k, evidence: { basis: "TEST", ...evidence } } : k)) };
  assert.equal(validate(out).ok, true, JSON.stringify(validate(out).errors));
  return out;
}

test("R22 an approved filing's bytes carry the in-band quartet: its hash over the text above the rule by inbandQuartet, the date, the author and both floors (the project's bar); a draft carries none; a reader re-hashes it", async () => {
  const x = world();
  const { d, text } = drafted(x);
  assert.equal("inband" in d, false, "a draft not yet approved carries none");
  assert.equal(d.text.includes(INBAND_RULE), false);
  const r = await x.f.filingApprove({ filing: d.id, text, author: V("bo"), viewer: V("bo") });
  assert.equal(r.ok, true);
  const q = r.inband;
  assert.equal(q.format, "bio-inband/1");
  assert.deepEqual([q.hash.sha256, q.date, q.author], [rehash(text), r.at, V("bo")]);
  assert.deepEqual(q, (await inbandQuartet({ subject: text, over: q.hash.over, date: r.at, author: V("bo"), bar: null, group: x.pr.groupFields() })).quartet,
                   "the one hasher's quartet, nothing computed beside it");
  assert.deepEqual([q.floors.declared, q.floors.capture, q.floors.connection], [false, null, null], "no bar declared");
  assert.equal(r.bytes, `${text}\n${inbandBlock(q)}`);
  /* a reader holding only the bytes: the text above the rule, re-hashed */
  const above = r.bytes.slice(0, r.bytes.indexOf(`\n${INBAND_RULE}\n`));
  assert.equal(rehash(above), q.hash.sha256);
  assert.ok(r.bytes.includes(word("filings.hash_sha_bytes", { sha256: q.hash.sha256, over: q.hash.over, bytes: q.hash.bytes, canonical: q.hash.canonical }))
            && r.bytes.includes(word("filings.date_author", { date: r.at, author: V("bo") })));
  assert.equal(r.sha, sha(text), "R6's SHA-256 stays the approved text's");
  const stored = x.row(`SELECT inband FROM filing_approvals WHERE filing_id=?`, d.id);
  ensure(stored && typeof stored.inband === "string", "stored as served");
  assert.deepEqual(JSON.parse(stored.inband), q, "stored as served");
  /* the project declares its bar: the floors are the project's, both axes */
  declareBar(x, ["capture: B", "connection: C"]);
  const two = drafted(x);
  const r2 = await x.f.filingApprove({ filing: two.d.id, text: two.text, author: V("cy"), viewer: V("cy") });
  assert.deepEqual([r2.inband.floors.declared, r2.inband.floors.capture, r2.inband.floors.connection], [true, "B", "C"]);
  assert.ok(r2.bytes.includes(word("filings.floors_capture_connection", { capture: "B", connection: "C", detail: r2.inband.floors.detail ?? "" }).trimEnd()));
  /* through the op, awaited as control-plane's dispatch awaits it */
  const three = drafted(x);
  const o = await x.op("filingapprove", { author: V("bo"), viewer: V("bo") }, { filing: three.d.id, text: three.text });
  assert.deepEqual([o.ok, o.inband.hash.sha256], [true, rehash(three.text)]);
});

test("R22 every counsel-packet export carries the in-band quartet over the packet's rendering; each export is stamped with its own date and author", async () => {
  const x = world();
  const T3 = x.action({ kind: "commitment_claim" });
  const p = x.f.counselPacket({ reason: WHY, action: T3, counsel: COUNSEL, author: V("olive"), viewer: V("olive") });
  ensure(p.ok, JSON.stringify(p).slice(0, 300));
  const read = x.f.counselPacketRead({ id: p.id, viewer: V("olive") });
  const e = await x.f.counselPacketExport({ id: p.id, author: V("olive"), viewer: V("olive") });
  ensure(read.ok, JSON.stringify(read).slice(0, 300));
  ensure(e.ok && "inband" in e && typeof e.bytes === "string", JSON.stringify(e).slice(0, 300));
  const face = Filings.render(read);
  assert.deepEqual([e.inband.hash.sha256, e.inband.author, e.inband.date], [rehash(face), V("olive"), e.at]);
  assert.equal(e.bytes, `${face}\n${inbandBlock(e.inband)}`);
  assert.equal(e.sha, sha(e.bytes), "the export's digest is of the bytes handed over");
  const stored = x.row(`SELECT inband FROM counsel_packet_exports WHERE sha=?`, e.sha);
  ensure(stored && typeof stored.inband === "string");
  assert.deepEqual(JSON.parse(stored.inband), e.inband);
  x.clock.now = "2026-09-28T05:00:00Z";
  const e2 = await x.f.counselPacketExport({ id: p.id, author: V("bo"), viewer: V("bo") });
  ensure(e2.ok && "inband" in e2 && e2.inband, JSON.stringify(e2).slice(0, 300));
  assert.deepEqual([e2.inband.author, e2.inband.date, e2.inband.hash.sha256], [V("bo"), "2026-09-28T05:00:00Z", rehash(face)]);
});

test("R23 communicationPrepare: any credential prepares a communication for an action, stored apart, labelled, evidence: false, from no template; R6 and R7 apply unchanged (approved with the quartet, recorded sent by a member); filingsFor lists it marked a communication; the instance transmits nothing", async () => {
  const x = world();
  const T3 = x.action({ kind: "commitment_claim" });
  const before = x.text(T3);
  const m = x.f.communicationPrepare({ action: T3, text: "A briefing for the press on the works order.", purpose: "press briefing",
                                       preparer: MACHINE, viewer: MACHINE });
  assert.equal(m.ok, true, JSON.stringify(m).slice(0, 300));
  ensure(m.ok && "form" in m, JSON.stringify(m).slice(0, 300));
  assert.deepEqual([m.form, m.label.state, m.label.machine_work, m.evidence], ["communication", "machine_proposed", true, false]);
  assert.equal(m.label.says, proposalLabel(MACHINE, "communication").says);
  assert.equal(m.says, word("filings.says.draft_communication_nobody"));
  assert.match(m.id, /^FIL-2026-\d{4}$/, "the drafts' own id space");
  assert.equal(m.text, "A briefing for the press on the works order.", "the preparer's words, no template read, any tier");
  assert.equal(x.text(T3), before, "stored apart: the action's bytes are untouched");
  assert.equal(x.count("communication_drafts"), 1);
  assert.equal(x.count("filing_drafts"), 0);
  /* R6 unchanged: a machine never approves; a member does, with the quartet */
  assert.equal((await x.f.filingApprove({ filing: m.id, author: MACHINE, viewer: MACHINE })).reason, "MACHINE_CANNOT_APPROVE");
  const ap = await x.f.filingApprove({ filing: m.id, author: V("bo"), viewer: V("bo") });
  assert.deepEqual([ap.ok, ap.form, ap.edited, ap.inband.hash.sha256], [true, "communication", false, rehash(m.text)]);
  assert.equal((await x.f.filingApprove({ filing: m.id, author: V("bo"), viewer: V("bo") })).reason, "ALREADY_APPROVED");
  /* R7 unchanged: one sent entry, by a member's own hand */
  assert.equal(x.f.filingRecordSent({ filing: m.id, at: "2026-09-29", account: "x", author: MACHINE, viewer: MACHINE }).reason, "MACHINE_CANNOT_FILE");
  const s = x.f.filingRecordSent({ filing: m.id, at: "2026-09-29", account: "read to the reporter", author: V("bo"), viewer: V("bo") });
  assert.deepEqual([s.ok, s.ord, s.held_as], [true, 0, "testimony"]);
  const rd = x.read(T3);
  ensure(rd.ok && Array.isArray(rd.correspondence), JSON.stringify(rd).slice(0, 300));
  assert.deepEqual(rd.correspondence.map((e) => [e.direction, e.account]), [["sent", "read to the reporter"]]);
  /* R13: listed among the drafts, marked */
  x.clock.now = "2026-09-28T02:00:00Z";
  const c2 = x.op("communicationprepare", { author: V("cy"), viewer: V("cy") }, { action: T3, text: "Words.", purpose: "a statement" });
  assert.equal(c2.ok, true);
  const l = x.f.filingsFor({ action: T3, viewer: V("bo") });
  ensure(l.ok && Array.isArray(l.drafts), JSON.stringify(l).slice(0, 300));
  assert.deepEqual(l.drafts.map((r) => [r.filing, r.form, "purpose" in r ? r.purpose : undefined, r.label.state, !!r.approval, !!r.sending]),
                   [[m.id, "communication", "press briefing", "machine_proposed", true, true],
                    [c2.id, "communication", "a statement", "member_proposed", false, false]]);
  /* R6's staleness applies to it: the tier changed since */
  const A = x.action();
  const c3 = x.f.communicationPrepare({ action: A, text: "t", purpose: "p", preparer: V("bo"), viewer: V("bo") });
  ensure(c3.ok && "id" in c3, JSON.stringify(c3).slice(0, 300));
  x.actions.actionRiskTier({ target: A, tier: 2, reason: "raised", author: V("olive"), viewer: V("olive") });
  assert.equal((await x.f.filingApprove({ filing: c3.id, author: V("bo"), viewer: V("bo") })).reason, "FILING_STALE");
  /* refusals with negative controls */
  /** @param {{preparer?: string, viewer?: string, action?: string, text?: string | null, purpose?: string | null}} o */
  const cp = (o) => x.f.communicationPrepare({ action: A, text: "t", purpose: "p", preparer: V("bo"), viewer: V("bo"), ...o });
  assert.equal(reasonOf(cp({ preparer: " " })), "COMMUNICATION_NO_PREPARER");
  assert.equal(reasonOf(cp({ viewer: STRANGER })), "NO_SUCH_ACTION", "invisible answers as absent");
  assert.equal(reasonOf(cp({ action: x.action({ state: "resolved", resolution: "complied" }) })), "ACTION_CLOSED");
  for (const t of [null, "", "  ", "\uD800", "x".repeat(65537)]) assert.equal(reasonOf(cp({ text: t })), "COMMUNICATION_TEXT_REFUSED", String(t).slice(0, 9));
  for (const p of [null, "", "x".repeat(501)]) assert.equal(reasonOf(cp({ purpose: p })), "COMMUNICATION_PURPOSE_REFUSED");
  assert.equal(cp({ purpose: "x".repeat(500) }).ok, true, "500 characters is allowed");
});

test("R25 every draft and packet shows each exhibit's capture grade (provenance's) and whether it is co-attested; with no venue standard, it reads undetermined and the grades stand alone; nothing is refused for a grade", () => {
  const x = world();
  const { d } = drafted(x);
  const docSha = sha(`the text of ${DOC}`), evSha = sha(`the text of ${EVID}`);
  const ex = Object.fromEntries(d.exhibits.map((e) => [e.sha256, e]));
  assert.deepEqual(Object.keys(ex).sort(), [docSha, evSha].sort(), "the captures the draft rests on");
  for (const s of [docSha, evSha]) {
    const g = x.prov.captureGrade(s);
    assert.deepEqual([ex[s].grade.grade, ex[s].grade.route, ex[s].grade.determined], [g.grade, g.route, g.determined], "provenance's grade");
  }
  assert.deepEqual([ex[evSha].grade.grade, ex[evSha].coattested], ["B", true], "a trusted timestamp and a co-archive");
  assert.deepEqual([ex[docSha].grade.grade, ex[docSha].coattested], [null, false]);
  assert.equal(ex[docSha].coattested_why, word("filings.record_holds", { stamp: word("filings.neither_a_trusted_timestamp_nor") }));
  assert.equal(d.venue_standard.state, "undetermined", "the profile states no standard for this kind");
  assert.equal(d.venue_standard.why, word("filings.why.venue_standard_undetermined", { why: word("filings.profile_states_standard") }));
  for (const e of d.exhibits) assert.deepEqual([e.venue.state, e.venue.flagged], ["undetermined", false]);
  const stored = x.row(`SELECT exhibits FROM filing_drafts WHERE filing_id=?`, d.id);
  ensure(stored && typeof stored.exhibits === "string", "stored with the draft");
  assert.deepEqual(JSON.parse(stored.exhibits), d.exhibits, "stored with the draft");
  /* the Tier 3 kind's venue states a standard: the packet shows it beside the grades */
  const T3 = x.action({ kind: "commitment_claim" });
  const p = x.f.counselPacket({ reason: WHY, action: T3, counsel: COUNSEL, author: V("olive"), viewer: V("olive") });
  ensure(p.ok, JSON.stringify(p).slice(0, 300));
  const sec = p.sections.exhibits;
  assert.equal(sec.venue_standard.state, "stated");
  const prof = x.profile();
  ensure(prof && prof.action_kinds, "the test profile and its kinds are held");
  const claimKind = prof.action_kinds.find((k) => k.kind === "commitment_claim");
  ensure(claimKind && claimKind.evidence, "the Tier 3 kind states its evidence standard");
  assert.equal(sec.venue_standard.standard, claimKind.evidence.standard);
  const pe = Object.fromEntries(sec.items.map((e) => [e.sha256, e]));
  assert.deepEqual([pe[evSha].venue.state, pe[evSha].venue.flagged], ["accepted", false], "B is within what the venue accepts");
  assert.deepEqual([pe[docSha].venue.state, pe[docSha].venue.flagged], ["undetermined", false], "an unmeasured grade is not read against it");
  assert.ok(p.ok, "never refused for a grade");
  /* negative control (K874): the same capture once this copy has fetched it (a direct receipt, provenance R62) reads B
     in the next draft, so DOC's null above is its missing receipt, never a grade left unread */
  const rc = x.prov.recordReceipt({ addressNorm: `example.org/${DOC}`, captureSha: docSha, retrieved: NOW, via: "direct" });
  assert.equal(rc.recorded, true, JSON.stringify(rc).slice(0, 200));
  const again = drafted(x).d.exhibits.find((e) => e.sha256 === docSha);
  assert.deepEqual([again.grade.grade, again.grade.grade === x.prov.captureGrade(docSha).grade, again.coattested], ["B", true, false]);
});

test("R25 the venue's standard flags an exhibit below every grade it accepts, one accepted only co-attested that is not, and one at a grade the profile marks contestable; profiles that disagree leave it undetermined", () => {
  const x0 = world();
  const evSha = sha(`the text of ${EVID}`);
  /** @param {{standard: string, accepts: EvidenceGrade[], contestable?: EvidenceGrade[]}} evidence @param {string} id */
  const reading = (evidence, id) => {
    const x = world({ profiles: [withEvidence(x0, id, evidence)] });
    const r = drafted(x).d;
    return { std: r.venue_standard, ev: r.exhibits.find((e) => e.sha256 === evSha).venue, r };
  };
  const below = reading({ standard: "only originals", accepts: [{ grade: "A" }] }, "test-ev-a");
  assert.deepEqual([below.std.state, below.ev.state, below.ev.flagged], ["stated", "below", true]);
  assert.equal(below.ev.says, word("filings.says.below_grade_venue"));
  assert.equal(below.r.ok, true, "flagged, never refused");
  const contest = reading({ standard: "copies admitted", accepts: [{ grade: "A" }], contestable: [{ grade: "B" }] }, "test-ev-c");
  assert.deepEqual([contest.ev.state, contest.ev.flagged], ["contestable", true]);
  const accepted = reading({ standard: "attested copies", accepts: [{ grade: "B", coattested: true }] }, "test-ev-b");
  assert.deepEqual([accepted.ev.state, accepted.ev.flagged], ["accepted", false], "co-attested, as the venue asks");
  /* a B capture held without attestations: the venue accepts B only co-attested */
  const x = world({ profiles: [withEvidence(x0, "test-ev-b2", { standard: "attested copies", accepts: [{ grade: "B", coattested: true }] })] });
  const reply = x.capture("INFO-2026-0003-reply", "the clerk's reply");
  x.prov.recordReceipt({ address: "https://example.org/reply", addressNorm: "example.org/reply", captureSha: reply,
                         retrieved: "2026-09-27T00:00:00Z" });
  const A = x.action();
  const c = x.actions.actionCorrespond({ target: A, direction: "received", at: "2026-03-12", artifactSha: reply, author: V("bo"), viewer: V("bo") });
  assert.equal(c.ok, true, JSON.stringify(c).slice(0, 200));
  const graded = prep(x, A);
  ensure(graded.ok, JSON.stringify(graded).slice(0, 300));
  const e = graded.exhibits.find((i) => i.sha256 === reply);
  ensure(e, "the reply is an exhibit");
  assert.deepEqual([e.grade.grade, e.coattested, e.venue.state, e.venue.flagged], ["B", false, "below", true]);
  assert.equal(e.venue.says, word("filings.says.venue_accepts_grade"));
  assert.deepEqual(e.cited_by, [`${A}#0`], "the correspondence's capture is an exhibit");
  /* two profiles stating different standards: withheld, the grades alone */
  const y = world({ profiles: [withEvidence(x0, "test-ev-d1", { standard: "one", accepts: [{ grade: "A" }] }),
                               withEvidence(x0, "test-ev-d2", { standard: "two", accepts: [{ grade: "B" }] })] });
  const u = drafted(y).d;
  assert.equal(u.venue_standard.state, "undetermined");
  assert.equal(u.venue_standard.why, word("filings.why.venue_standard_undetermined", { why: word("filings.active_profiles_give") }));
});

test("R19 communications are keyed to their action and purged with it; the retired R26 library's table is written by nothing", async () => {
  const x = world();
  const { A, d, text } = drafted(x);
  await x.f.filingApprove({ filing: d.id, text, author: V("bo"), viewer: V("bo") });
  assert.equal(x.f.templateSave({ filing: d.id, name: "kept", author: V("bo"), viewer: V("bo") }).ok, true);
  assert.equal(x.count("filing_templates"), 0, "R32 hands the draft to filing-templates; filings keeps no library (K921, K986)");
  assert.equal(x.f.communicationPrepare({ action: A, text: "t", purpose: "p", preparer: V("bo"), viewer: V("bo") }).ok, true);
  const report = x.record.purge({ bundleId: A });
  for (const t of ["communication_drafts", "filing_templates"]) assert.ok(t in report.removed, `${t} is declared`);
  assert.equal(x.count("communication_drafts"), 0);
});
