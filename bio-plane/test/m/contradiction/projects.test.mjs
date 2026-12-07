/* contradiction R49–R55, R19 (DEC-85 as K456 clarified it): a conflict between projects whose other side a member may
   not see — the notice, the opt-in, the reveal, responses and their relay — over the fixture DEC-85 names: two
   projects, each hidden from the other, drawing on the two sides of one duty. */
import test from "node:test";
import assert from "node:assert/strict";
import { word } from "../../../src/setup-words/index.mjs";
import { world, sha, MACHINE } from "./fixture.mjs";
import { refusedWith } from "./seed.mjs";
import { CONTRADICTION_CANDIDATE_CHECKS, NOTICE_SENTENCE, NOTICE_NAMED_SENTENCE, NOTICE_RESPONSES_MAX, EMAIL_MAX, PAGE_MAX } from "../../../src/contradiction/index.mjs";
import { MEMBERSHIP_CHECKS } from "../../../src/membership/index.mjs";
/** @import { World } from "./fixture.mjs" */
/** @import { Disclosure } from "../../../src/contradiction/index.mjs" */

const ROWS = CONTRADICTION_CANDIDATE_CHECKS;
/** @import { CandidateCheck } from "../../../src/contradiction/index.mjs" */
/** A value past the kind the module states for it, handed as it is: its kind left unstated, as the test hands what a
 *  caller may send outside the stated domain (ARCH: a conversion leaves unstated what a provider cannot yet take). @param v */
const unstated = (v) => v;
/** @param {object} r the answer, which `refusedWith` reads for its refusal's members @param {CandidateCheck} code */
const refused = (r, code) => refusedWith(assert, ROWS[code], r, code);
/** The value itself; where it is missing the test fails here, as reading a member of it would.
 *  @template T @param {T | null | undefined} v @param {string} [member] the member the test reads of it @returns {T} */
const present = (v, member = "") => {
  if (v === undefined || v === null) throw new TypeError(`Cannot read properties of ${v} (reading '${member}')`);
  return v;
};
/** The first item of a list, failing the test where there is none, as reading a member of it would.
 *  @template T @param {readonly T[] | null | undefined} xs @returns {T} */
const firstOf = (xs) => present(present(xs, "0")[0]);
/** A refusal's member as reading it answers: undefined where the answer holds no such member. @param {object} r */
const codeOf = (r) => ("code" in r ? r.code : undefined);
/** @param {object} r */
const checkOf = (r) => ("check" in r ? r.check : undefined);
const RUN = "RUN-2026-0001";
const PA = "PROJ-2026-0001-alpha", PB = "PROJ-2026-0002-beta";
const HA = sha("passage held by alpha"), HB = sha("passage held by beta");
const IX = "INQ-2026-0001-x", IY = "INQ-2026-0002-y";
const M1 = "member:m1", M2 = "member:m2", M3 = "member:m3", OUT = "member:outsider";

/* m2 takes part in alpha only, m3 in beta only; m1 in both (sees the conflict whole). Alpha's passage is filed in
   alpha, beta's in beta; each project draws on the question resting on its own passage. */
/** @param {{label?: string, extraParties?: string[], discoverable?: string[]}} [opts] @returns {World & {id: string}} */
function twoHidden({ label = "record", extraParties = [], discoverable = [] } = {}) {
  const w = world();
  /** @param {string} p */
  const vis = (p) => ({ visibility: discoverable.includes(p) ? "discoverable" : null });
  w.runs.set(RUN, { status: "running", principal: M1 });
  w.project(PA, [{ id: "m2", owner: 1 }, "m1"], vis(PA));
  w.project(PB, [{ id: "m3", owner: 1 }, "m1"], vis(PB));
  w.content(HA, "capHA", PA, { ref: "p. 3 of alpha's minutes" });
  w.content(HB, "capHB", PB, { ref: "p. 9 of beta's report" });
  w.inquiry(IX); w.leg(IX, 0, "supports", { content: HA, target: PA });
  w.inquiry(IY); w.leg(IY, 0, "supports", { content: HB, target: PB });
  w.resolution("capHA", PA, "E1"); w.resolution("capHB", PB, "E1");
  w.reading("capHA", PA, { contentType: "minutes", date: "2026-01-01" });
  w.reading("capHB", PB, { contentType: "report", date: "2026-02-01" });
  w.draws(IX, PA); w.draws(IY, PB);
  for (const p of extraParties) { w.project(p, [{ id: "m3", owner: 1 }], vis(p)); w.draws(IY, p); }
  const formed = w.c.pairs({ key: "K4", viewer: MACHINE });
  const pair = firstOf(formed.ok !== false ? formed.pairs : undefined);
  const r = w.c.propose({ run: RUN, proposedBy: "class:ai/t", viewer: MACHINE, caller: M1,
                          proposals: [{ key: "K4", a: pair.a, b: pair.b, label, reason: "alpha's minutes and beta's report disagree" }] });
  return Object.assign(w, { id: present(firstOf(r.ok !== false ? r.candidates : undefined).candidate, "candidate") });
}
/** @param {World} w @param {unknown} project @param {unknown} viewer */
const notices = (w, project, viewer) => w.c.conflictNotices({ project, viewer });
/** The answer as a page of notices; a refusal, which holds none, fails the test here, as reading them would.
 *  @param {World} w @param {unknown} project @param {unknown} viewer @param {{project?: unknown, after?: unknown, limit?: unknown, viewer?: unknown}} [extra] over conflictNotices' arguments */
const page = (w, project, viewer, extra = {}) => {
  const r = w.c.conflictNotices({ project, viewer, ...extra });
  /* every answer but a refusal is `ok: true` */
  if (r.ok === false) throw new TypeError(`Cannot read properties of undefined (reading 'notices'): ${JSON.stringify(r).slice(0, 300)}`);
  return r;
};
/** The first notice a member of `project` is answered. @param {World} w @param {string} project @param {string} viewer */
const notice = (w, project, viewer) => firstOf(page(w, project, viewer).notices);
/** A shown side's source bundle, as reading it answers. @param {{source: object}} side */
const bundleOf = (side) => ("bundle" in side.source ? side.source.bundle : undefined);
/** The marks on the first referent `tensionsOn` answers. @param {World} w @param {{ref: string, version: string}[]} referents @param {string} viewer */
const marks = (w, referents, viewer) => firstOf(w.c.tensionsOn({ referents, viewer }).referents).marks;

test("R49: parties are the projects reached through each side; a conflict between projects is a standing duty or plurality; a viewer sees it half when they may see exactly one side", () => {
  const w = twoHidden();
  assert.equal(page(w, PA, M2).notices.length, 1);
  assert.equal(page(w, PB, M3).notices.length, 1);
  assert.equal(page(w, PA, M1).notices.length, 0);           /* m1 sees it whole: not a notice */
  /* a lead is not a conflict between projects: no notice */
  const lead = twoHidden({ label: "world" });
  assert.deepEqual(page(lead, PA, M2).notices, []);
  /* resolved is no longer standing */
  w.c.clarify({ candidate: w.id, choice: "one_wrong", wrongSide: "a", reason: "r", viewer: M1, author: M1 });
  assert.deepEqual(page(w, PA, M2).notices, []);
});

test("R50: refusals in order — the existence answer, no such project, a viewer who is not a joined participant", () => {
  const w = twoHidden();
  w.project("PROJ-2026-0003-open", ["m3"], { visibility: "discoverable" });
  const ex = notices(w, "PROJ-2026-0003-open", M2);
  assert.equal(codeOf(ex), "PROJECT_SEEN_NOT_A_PARTICIPANT");
  for (const [project, viewer] of [["PROJ-2026-0404-none", M2], [PB, M2], [null, M2], [IX, M2]]) {
    const r = notices(w, project, viewer);
    assert.equal(codeOf(r), "NO_SUCH_PROJECT", JSON.stringify([project, viewer]));
  }
  w.participant(PA, "outsider", { state: "invited" });
  const np = notices(w, PA, OUT);
  assert.equal(codeOf(np), "NOT_A_PARTICIPANT");
  assert.equal(checkOf(np), MEMBERSHIP_CHECKS.NOT_A_PARTICIPANT.check);
});

test("R50, R25 (K4233): the founder's session is the bare viewer `admin`; joined to a project it is answered that project's notices, invited only it is refused NOT_A_PARTICIPANT, and an ordinary member's answers are as before", () => {
  const w = twoHidden();
  w.participant(PA, "admin", { state: "joined" });
  const told = notices(w, PA, "admin");
  assert.equal(told.ok, true);
  assert.equal(told.notices.length, 1);
  assert.equal(firstOf(told.notices).candidate, w.id);
  assert.equal(page(w, PA, "member:admin").notices.length, 1);            /* the other spelling of the same member */
  /* R25's project reach: the founder, joined, is told the unseen half of the conflict */
  assert.deepEqual(marks(w, [{ ref: HA, version: "capHA" }], "admin"),
                   [{ mark: "unseen_conflict", candidate: w.id, weight: "duty", project: PA }]);
  /* invited only: seen as a participant, not joined: refused */
  const v = twoHidden();
  v.participant(PA, "admin", { state: "invited" });
  const np = notices(v, PA, "admin");
  assert.equal(codeOf(np), "NOT_A_PARTICIPANT");
  assert.equal(checkOf(np), MEMBERSHIP_CHECKS.NOT_A_PARTICIPANT.check);
  /* control: an ordinary member, joined (answered) and invited (refused), as ever */
  assert.equal(page(w, PA, M2).notices.length, 1);
  w.participant(PA, "outsider", { state: "invited" });
  assert.equal(codeOf(notices(w, PA, OUT)), "NOT_A_PARTICIPANT");
  /* control: a machine credential has no member and is refused */
  assert.equal(codeOf(notices(w, PA, MACHINE)), "NOT_A_PARTICIPANT");
});

test("R50, R55: a notice carries the seen side verbatim and the fixed sentence, and withholds the other side, the key, the machine's reason and the party count", () => {
  const w = twoHidden();
  const n = notice(w, PA, M2);
  assert.deepEqual([n.candidate, n.project, n.weight, n.state], [w.id, PA, "duty", "open"]);
  const side = present(n.side, "content_id");
  assert.deepEqual([side.content_id, side.capture_sha, side.ref, side.doctype, side.date, bundleOf(side)],
                   [HA, "capHA", "p. 3 of alpha's minutes", "minutes", "2026-01-01", PA]);
  assert.equal(n.says, NOTICE_SENTENCE);
  assert.equal(NOTICE_SENTENCE, word("contradiction.notice_sentence"));
  assert.deepEqual([n.opted_in, n.asked_by_another, n.revealed, n.parties, n.responses], [null, false, false, undefined, []]);
  const bytes = JSON.stringify(notices(w, PA, M2));
  for (const leak of [HB, "capHB", PB, "beta", IY, "report", "K4", "disagree", "why", "explanation"]) assert.ok(!bytes.includes(leak), leak);
  /* the same bytes with one hidden party and with three */
  const three = twoHidden({ extraParties: ["PROJ-2026-0005-gamma", "PROJ-2026-0006-delta"] });
  assert.equal(JSON.stringify(notices(three, PA, M2)).replaceAll(three.id, "ID"), bytes.replaceAll(w.id, "ID"));
  /* the page */
  assert.deepEqual([page(w, PA, M2).limit, page(w, PA, M2).truncated, page(w, PA, M2).cursor], [50, false, w.id]);
  assert.deepEqual(page(w, PA, M2, { after: w.id }).notices, []);
});

test("R50, R55 (T41, D64): a non-hidden party the viewer may see by name is named from the start, {id, name}, with the fixed sentence; its side, members and contents stay withheld; a hidden party is never named or counted", () => {
  assert.equal(NOTICE_NAMED_SENTENCE, word("contradiction.notice_named_sentence"));
  /** @param {World} w */
  const named = (w) => notice(w, PA, M2);
  /* beta discoverable: named to alpha's member from the start, before any opt-in */
  const w = twoHidden({ discoverable: [PB] });
  const n = named(w);
  assert.deepEqual([n.named, n.says], [[{ id: PB, name: `title of ${PB}` }], NOTICE_NAMED_SENTENCE]);
  assert.deepEqual([n.opted_in, n.asked_by_another, n.revealed, n.parties], [null, false, false, undefined]);
  const side = present(n.side, "content_id");
  assert.deepEqual([side.content_id, bundleOf(side)], [HA, PA]);
  /* sight is unchanged: beta's side, its question, its contents and members stay withheld, and so do the key and reason */
  const bytes = JSON.stringify(notices(w, PA, M2));
  for (const leak of [HB, "capHB", IY, "report", "p. 9", "K4", "disagree", "m3", "Cover m3", "h_m3", "m1"]) assert.ok(!bytes.includes(leak), leak);
  assert.deepEqual(w.c.candidatesFor({ on: { candidate: w.id }, viewer: M2 }).candidates, []);
  refused(w.c.contextFacts({ candidate: w.id, viewer: M2 }), "NO_SUCH_CANDIDATE");
  /* negative control: beta hidden, nothing named, today's sentence */
  const h = named(twoHidden());
  assert.deepEqual([h.named, h.says], [[], NOTICE_SENTENCE]);
  assert.ok(!JSON.stringify(h).includes(PB));
  /* a hidden party beside a named one is never counted: the same bytes with and without two hidden parties */
  const mixed = twoHidden({ discoverable: [PB], extraParties: ["PROJ-2026-0005-gamma", "PROJ-2026-0006-delta"] });
  assert.equal(JSON.stringify(notices(mixed, PA, M2)).replaceAll(mixed.id, "ID"), bytes.replaceAll(w.id, "ID"));
  /* each discoverable party through the other side is named, in id order; the hidden ones are not */
  const many = twoHidden({ discoverable: [PB, "PROJ-2026-0006-delta"], extraParties: ["PROJ-2026-0005-gamma", "PROJ-2026-0006-delta"] });
  assert.deepEqual(named(many).named.map((p) => p.id), [PB, "PROJ-2026-0006-delta"]);
  assert.ok(!JSON.stringify(notices(many, PA, M2)).includes("gamma"));
  /* a discoverable project on the viewer's own side is not "that project": not named */
  const own = twoHidden();
  own.project("PROJ-2026-0009-ours", [{ id: "m2", owner: 1 }], { visibility: "discoverable" }); own.draws(IX, "PROJ-2026-0009-ours");
  assert.deepEqual([named(own).named, named(own).says], [[], NOTICE_SENTENCE]);
  /* a hidden party is never named, even to an administrator, who sees a hidden project at existence (membership R44) */
  const adm = twoHidden();
  adm.rows(`UPDATE members SET role='admin' WHERE member_id='m2'`);
  assert.deepEqual([named(adm).named, named(adm).says], [[], NOTICE_SENTENCE]);
  assert.ok(!JSON.stringify(notices(adm, PA, M2)).includes(PB));
  /* the other way round: beta's member is told alpha's name only when alpha is not hidden */
  assert.deepEqual(notice(twoHidden({ discoverable: [PA] }), PB, M3).named, [{ id: PA, name: `title of ${PA}` }]);
  assert.deepEqual(notice(w, PB, M3).named, []);
});

test("R50 (N368): the page is at most 50 in candidate id order after `after`, a non-number 50, truncated observed one past at its cut, and the cursor resumes", () => {
  /* 51 half-seen duties for alpha's members: 50 K4 pairs (the pairing's own bound) between alpha's 26 passages on one
     capture and beta's two on another, and one K1 pair of a question alpha draws on, resting on one of each */
  const w = world();
  w.runs.set(RUN, { status: "running", principal: M1 });
  w.project(PA, [{ id: "m2", owner: 1 }]);
  w.project(PB, [{ id: "m3", owner: 1 }]);
  w.inquiry(IX); w.inquiry(IY); w.inquiry("INQ-2026-0003-z");
  const alpha = Array.from({ length: 26 }, (_, i) => w.content(sha(`alpha ${i}`), "c1-alpha", PA));
  const beta = [0, 1].map((i) => w.content(sha(`beta ${i}`), "c0-beta", PB));
  alpha.forEach((c, i) => w.leg(IX, i, "supports", { content: c, target: PA }));
  beta.forEach((c, i) => w.leg(IY, i, "supports", { content: c, target: PB }));
  w.leg("INQ-2026-0003-z", 0, "supports", { content: alpha[0] ?? null, target: PA });
  w.leg("INQ-2026-0003-z", 1, "cuts_against", { content: beta[0] ?? null, target: PB });
  w.resolution("c1-alpha", PA, "E1"); w.resolution("c0-beta", PB, "E1");
  w.reading("c1-alpha", PA, { contentType: "minutes" }); w.reading("c0-beta", PB, { contentType: "report" });
  w.draws(IX, PA); w.draws("INQ-2026-0003-z", PA); w.draws(IY, PB);
  const formed = w.c.pairs({ viewer: MACHINE });
  const pairs = present(formed.ok !== false ? formed.pairs : undefined, "filter").filter((p) => p.key === "K4" || p.key === "K1");
  assert.deepEqual([pairs.filter((p) => p.key === "K4").length, pairs.filter((p) => p.key === "K1").length], [50, 1]);
  const r = w.c.propose({ run: RUN, proposedBy: "class:ai/t", viewer: MACHINE, caller: M1,
                          proposals: pairs.map((p) => ({ key: p.key, a: p.a, b: p.b, label: "record", reason: "r" })) });
  assert.equal("written" in r ? r.written : undefined, 51, JSON.stringify(r).slice(0, 300));
  const ids = present(r.ok !== false ? r.candidates : undefined, "map").map((c) => c.candidate).sort();
  assert.equal(PAGE_MAX, 50);
  for (const limit of [null, "x", 0, 999]) {
    const read = page(w, PA, M2, { limit });
    assert.deepEqual([read.limit, read.notices.length, read.truncated, read.cursor], [50, 50, true, ids[49]], String(limit));
    assert.deepEqual(read.notices.map((n) => n.candidate), ids.slice(0, 50));
  }
  const rest = page(w, PA, M2, { after: ids[49] });
  assert.deepEqual([rest.notices.map((n) => n.candidate), rest.truncated, rest.cursor], [[ids[50]], false, ids[50]]);
  const one = page(w, PA, M2, { limit: 1 });
  assert.deepEqual([one.limit, one.notices.map((n) => n.candidate), one.truncated], [1, [ids[0]], true]);
  const two = page(w, PA, M2, { limit: 1, after: one.cursor });
  assert.deepEqual([two.notices.map((n) => n.candidate), two.truncated], [[ids[1]], true]);
  const last = page(w, PA, M2, { limit: 2, after: ids[48] });
  assert.deepEqual([last.notices.map((n) => n.candidate), last.truncated], [[ids[49], ids[50]], false]);
});

test("R27, R19: the seen side reads unseen_conflict for a joined participant of a party reached through it, and nothing else of the other side; nobody else is told", () => {
  const w = twoHidden();
  const ref = [{ ref: HA, version: "capHA" }];
  assert.deepEqual(marks(w, ref, M2),
                   [{ mark: "unseen_conflict", candidate: w.id, weight: "duty", project: PA }]);
  assert.deepEqual(marks(w, ref, M1), [{ mark: "in_tension", candidate: w.id }]);
  assert.deepEqual(marks(w, ref, OUT), []);
  /* a member of alpha who has not joined is told nothing */
  w.participant(PA, "outsider", { state: "invited" });
  assert.deepEqual(marks(w, ref, OUT), []);
  /* the half-seen conflict is not answered as a candidate */
  assert.deepEqual(w.c.candidatesFor({ on: { candidate: w.id }, viewer: M2 }).candidates, []);
  refused(w.c.contextFacts({ candidate: w.id, viewer: M2 }), "NO_SUCH_CANDIDATE");
});

test("R51: opt-in refusals in order; an opt-in is the project's act; a repeat answers already with the first; the others learn only asked_by_another", () => {
  const w = twoHidden();
  /** @param {{candidate?: unknown, project?: unknown, words?: unknown, viewer?: unknown, author?: unknown, at?: string | null}} a over optIn's arguments */
  const opt = (a) => w.c.optIn({ candidate: w.id, project: PA, viewer: M2, author: M2, ...a });
  refused(opt({ author: "class:ai" }), "MACHINE_CANNOT_ACT_ON_CANDIDATE");
  refused(opt({ candidate: "" }), "NO_CANDIDATE");
  assert.equal(codeOf(opt({ project: PB })), "NO_SUCH_PROJECT");
  refused(opt({ candidate: sha("none") }), "NO_SUCH_CANDIDATE");
  /* a project that is a party only through the side the viewer cannot see */
  w.participant(PB, "m2", {}); w.participant(PA, "m3", {});
  w.project("PROJ-2026-0007-zeta", ["m2"]);
  const notParty = w.c.optIn({ candidate: w.id, project: "PROJ-2026-0007-zeta", viewer: M2, author: M2 });
  refused(notParty, "NOT_A_PARTY");
  const lead = twoHidden({ label: "world" });
  refused(lead.c.optIn({ candidate: lead.id, project: PA, viewer: M2, author: M2 }), "NOT_A_PROJECT_CONFLICT");
  const closed = twoHidden();
  closed.c.clarify({ candidate: closed.id, choice: "one_wrong", wrongSide: "a", reason: "r", viewer: M1, author: M1 });
  refused(closed.c.optIn({ candidate: closed.id, project: PA, viewer: M2, author: M2 }), "CANDIDATE_CLOSED");
  const f = twoHidden();
  const r0 = f.c.optIn({ candidate: f.id, project: PA, words: "x".repeat(501), viewer: M2, author: M2 });
  refused(r0, "WORDS_MALFORMED");
  const r = f.c.optIn({ candidate: f.id, project: PA, words: "we would like to settle this", viewer: M2, author: M2 });
  assert.deepEqual([r.ok, "wrote" in r ? r.wrote : undefined, "revealed" in r ? r.revealed : undefined], [true, true, false]);
  const again = f.c.optIn({ candidate: f.id, project: PA, words: "again", viewer: M2, author: M2 });
  /* every answer but a refusal is `ok: true`; one with no opt-in fails here, as reading its words would */
  if (again.ok === false) throw new TypeError("Cannot read properties of undefined (reading 'words')");
  const firstOptIn = present(again.opted_in, "words");
  assert.deepEqual([again.already, again.wrote, firstOptIn.words, firstOptIn.member], [true, false, "we would like to settle this", M2]);
  const own = notice(f, PA, M2);
  assert.deepEqual([present(own.opted_in, "member").member, own.asked_by_another], [M2, false]);
  const other = notice(f, PB, M3);
  assert.deepEqual([other.opted_in, other.asked_by_another, other.revealed], [null, true, false]);
  assert.ok(!JSON.stringify(other).includes(PA));                 /* never named, nor counted */
});

test("R52: the last opt-in records one reveal naming the parties; they see each other's names; a later party joins when it opts in; a truncated side records none; sight is never widened", () => {
  const w = twoHidden();
  w.c.optIn({ candidate: w.id, project: PA, viewer: M2, author: M2 });
  const last = w.c.optIn({ candidate: w.id, project: PB, viewer: M3, author: M3 });
  assert.deepEqual([last.ok, "revealed" in last ? last.revealed : undefined], [true, true]);
  const reveals = w.rows(`SELECT parties FROM contradiction_optins WHERE kind='revealed'`);
  assert.deepEqual(reveals.map((r) => JSON.parse(String(r.parties))), [[PA, PB]]);
  const a = notice(w, PA, M2), b = notice(w, PB, M3);
  assert.deepEqual([a.revealed, a.parties], [true, [{ id: PB, name: `title of ${PB}` }]]);
  assert.deepEqual([b.revealed, b.parties], [true, [{ id: PA, name: `title of ${PA}` }]]);
  /* sight is not widened: the other side stays unseen, and no act reaches it */
  assert.ok(!JSON.stringify(a).includes(HB));
  assert.deepEqual(w.c.candidatesFor({ on: { candidate: w.id }, viewer: M2 }).candidates, []);
  refused(w.c.clarify({ candidate: w.id, choice: "one_wrong", wrongSide: "a", reason: "r", viewer: M2, author: M2 }), "NO_SUCH_CANDIDATE");
  /* a party arriving after the reveal gets a notice, and is revealed only when it opts in; no second reveal is recorded */
  const late = "PROJ-2026-0008-late";
  w.project(late, [{ id: "m3", owner: 1 }]); w.draws(IY, late);
  const n = notice(w, late, M3);
  assert.deepEqual([n.revealed, n.parties, n.asked_by_another], [false, undefined, true]);
  w.c.optIn({ candidate: w.id, project: late, viewer: M3, author: M3 });
  assert.deepEqual(present(notice(w, late, M3).parties, "map").map((p) => p.id), [PA, PB]);
  assert.equal(w.count("contradiction_optins"), 4);               /* three opt-ins and one reveal */
  /* truncated parties: no reveal, and the notice says so */
  const t = twoHidden();
  for (let i = 0; i < 33; i++) { const p = `PROJ-2026-${String(100 + i).padStart(4, "0")}-p`; t.project(p, ["m3"]); t.draws(IY, p); }
  const tn = notice(t, PA, M2);
  assert.equal(tn.reveal_undetermined, true);
  t.c.optIn({ candidate: t.id, project: PA, viewer: M2, author: M2 });
  assert.equal(t.rows(`SELECT 1 FROM contradiction_optins WHERE kind='revealed'`).length, 0);
});

test("R53: respond — R51's first seven, not before opt-in, a text, its cap, a well-formed disclosure of one's own; cover true fills the author's own; an email is stated, not verified", () => {
  const w = twoHidden();
  /** @param {{candidate?: unknown, project?: unknown, text?: unknown, disclose?: Disclosure | null, viewer?: unknown, author?: unknown,
   *    at?: string | null}} a over respond's arguments */
  const say = (a) => w.c.respond({ candidate: w.id, project: PA, text: "our minutes are the adopted text", viewer: M2, author: M2, ...a });
  refused(say({ author: "" }), "MACHINE_CANNOT_ACT_ON_CANDIDATE");
  refused(say({ candidate: null }), "NO_CANDIDATE");
  assert.equal(codeOf(say({ project: PB })), "NO_SUCH_PROJECT");
  refused(say({ candidate: sha("x") }), "NO_SUCH_CANDIDATE");
  refused(say({}), "RESPONSE_BEFORE_OPT_IN");
  w.c.optIn({ candidate: w.id, project: PA, viewer: M2, author: M2 });
  for (const text of [null, "", "   "]) refused(say({ text }), "RESPONSE_NO_TEXT");
  refused(say({ text: "x".repeat(2001) }), "WORDS_MALFORMED");
  /* each malformed disclosure and the part its refusal names; the first, a bare word, is outside respond's stated
     `Disclosure` and is handed in all the same, as the refusal it tests is of what a caller may send */
  /** @type {[Disclosure | string, string][]} */
  const malformed = [["cover", word("contradiction.text.disclosure_itself")], [{ name: "x" }, "name"], [{ cover: 3 }, "cover"],
                     [{ email: "a@b" }, "email"], [{ email: "a@b.org, c@d.org" }, "email"],
                     [{ email: `${"a".repeat(EMAIL_MAX)}@b.org` }, "email"]];
  for (const [disclose, part] of malformed) {
    const r = say({ disclose: unstated(disclose) });
    refused(r, "DISCLOSURE_MALFORMED");
    assert.equal("part" in r ? r.part : undefined, part);
  }
  refused(say({ disclose: { cover: "Cover m3" } }), "DISCLOSURE_NOT_YOURS");
  assert.equal(w.count("contradiction_responses"), 0);
  const mine = say({ disclose: { cover: true, email: "m2@example.org" } });
  assert.deepEqual([mine.ok, "shared" in mine ? mine.shared : undefined, "email_says" in mine ? mine.email_says : undefined], [true, { cover: true, email: true }, word("contradiction.email_says.stated_verified")]);
  assert.deepEqual(w.one(`SELECT cover, email, author FROM contradiction_responses`), { cover: "Cover m2", email: "m2@example.org", author: M2 });
  /* an email another member already disclosed is not theirs to share */
  w.c.optIn({ candidate: w.id, project: PB, viewer: M3, author: M3 });
  refused(w.c.respond({ candidate: w.id, project: PB, text: "t", disclose: { email: "M2@example.org" }, viewer: M3, author: M3 }), "DISCLOSURE_NOT_YOURS");
  const none = w.c.respond({ candidate: w.id, project: PB, text: "our report is later", viewer: M3, author: M3 });
  assert.deepEqual("shared" in none ? none.shared : undefined, { cover: false, email: false });
});

test("R54: the relay — nothing before the reveal, then every response of the other parties with only its text, chosen disclosures, project and instant; the notice carries those after the project's own latest, at most 20", () => {
  const w = twoHidden();
  w.c.optIn({ candidate: w.id, project: PA, viewer: M2, author: M2 });
  w.clock.now = "2026-09-28T01:00:00Z";
  w.c.respond({ candidate: w.id, project: PA, text: "alpha speaks first", disclose: { cover: true }, viewer: M2, author: M2 });
  /* before the reveal beta hears nothing: it has not opted in, and nothing is relayed yet */
  assert.deepEqual(notice(w, PB, M3).responses, []);
  w.c.optIn({ candidate: w.id, project: PB, viewer: M3, author: M3 });
  const toB = notice(w, PB, M3);
  assert.equal(toB.responses.length, 1);
  const relayed = firstOf(toB.responses);
  assert.deepEqual(Object.keys(relayed).sort(), ["at", "cover", "project", "response", "text"]);
  assert.deepEqual([relayed.text, relayed.cover, relayed.project, relayed.at],
                   ["alpha speaks first", "Cover m2", { id: PA, name: `title of ${PA}` }, "2026-09-28T01:00:00Z"]);
  const bytes = JSON.stringify(toB);
  for (const leak of [M2, "h_m2"]) assert.ok(!bytes.includes(leak), leak);
  /* beta answers; its notice then carries only alpha's responses after beta's own latest */
  w.clock.now = "2026-09-28T02:00:00Z";
  w.c.respond({ candidate: w.id, project: PB, text: "beta replies", disclose: { email: "beta@example.org" }, viewer: M3, author: M3 });
  assert.deepEqual(notice(w, PB, M3).responses, []);
  const toA = notice(w, PA, M2).responses;
  assert.deepEqual(toA.map((r) => [r.text, r.email, r.email_says]), [["beta replies", "beta@example.org", word("contradiction.email_says.stated_verified")]]);
  for (let i = 0; i < 21; i++) w.c.respond({ candidate: w.id, project: PB, text: `more ${i}`, viewer: M3, author: M3 });
  const many = notice(w, PA, M2);
  assert.equal(NOTICE_RESPONSES_MAX, 20);
  assert.deepEqual([many.responses.length, many.responses_truncated, firstOf(many.responses).text], [20, true, "more 20"]);
});

test("R54: the read — this project's own responses attributed, the others' as relayed once revealed, in the order written, a page of 50; refusals", () => {
  const w = twoHidden();
  /** @param {{candidate?: unknown, project?: unknown, after?: unknown, limit?: unknown, viewer?: unknown}} a over conflictResponses' arguments */
  const read = (a) => w.c.conflictResponses({ candidate: w.id, project: PA, viewer: M2, ...a });
  /** The answer as a page of responses; a refusal, which holds none, fails the test here, as reading them would.
   *  @param {{candidate?: unknown, project?: unknown, after?: unknown, limit?: unknown, viewer?: unknown}} a */
  const responses = (a) => {
    const r = read(a);
    /* every answer but a refusal is `ok: true` */
    if (r.ok === false) throw new TypeError(`Cannot read properties of undefined (reading 'responses'): ${JSON.stringify(r).slice(0, 300)}`);
    return r;
  };
  assert.equal(codeOf(read({ project: PB })), "NO_SUCH_PROJECT");
  refused(read({ candidate: "" }), "NO_CANDIDATE");
  refused(read({ candidate: sha("x") }), "NO_SUCH_CANDIDATE");
  w.project("PROJ-2026-0007-zeta", ["m2"]);
  refused(read({ project: "PROJ-2026-0007-zeta" }), "NO_SUCH_CANDIDATE");      /* not a party */
  w.c.optIn({ candidate: w.id, project: PA, viewer: M2, author: M2 });
  w.c.respond({ candidate: w.id, project: PA, text: "first", viewer: M2, author: M2 });
  w.c.optIn({ candidate: w.id, project: PB, viewer: M3, author: M3 });
  w.c.respond({ candidate: w.id, project: PB, text: "second", viewer: M3, author: M3 });
  const r = responses({});
  assert.deepEqual(r.responses.map((x) => [x.own, x.text, "author" in x ? x.author : undefined]), [[true, "first", M2], [false, "second", undefined]]);
  assert.deepEqual([r.revealed, r.limit, r.truncated], [true, 50, false]);
  const p1 = responses({ limit: 1 });
  assert.deepEqual([p1.responses.length, p1.truncated], [1, true]);
  assert.deepEqual(responses({ after: p1.cursor }).responses.map((x) => x.text), ["second"]);
  assert.ok(!JSON.stringify(r).includes(M3));
});

test("R55: nothing answered to a viewer who sees the conflict half names or counts its other side, its kind, bundle, source, project or members, but the revealed projects and what a responder chose", () => {
  const w = twoHidden();
  w.c.clarify({ candidate: w.id, choice: "differs", coordinates: ["time_or_occasion"], explanation: "beta's report is later", viewer: M1, author: M1 });
  const all = [notices(w, PA, M2), w.c.tensionsOn({ referents: [{ ref: HA, version: "capHA" }], viewer: M2 }),
               w.c.candidatesFor({ on: { content: HA }, viewer: M2 }), w.c.candidatesFor({ on: { project: PA }, viewer: M2 })];
  const bytes = JSON.stringify(all);
  for (const leak of [HB, "capHB", PB, IY, "report", "beta", "m3", "disagree", "later"]) assert.ok(!bytes.includes(leak), leak);
});
