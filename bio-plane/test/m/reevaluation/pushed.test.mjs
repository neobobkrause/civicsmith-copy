/* reevaluation: the pushed notice (R14) and the member's choice (R15), Bob's 2026-09-25 00:40Z version doctrine, rules 2
   and 3: one notice per (holder, reference, newer capture), only when the newer version affects the passage or whether
   it does is undetermined; ADOPT writes a new version pinned to the newer capture and KEEP records staying; either
   closes the notice for good, and a machine may take neither. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, V, U, MACHINE } from "./fixture.mjs";
import { REEVALUATION_ACT_CHECKS, NOTE_MAX, ADOPT_WHY_MAX, reevaluationOps } from "../../../src/reevaluation/index.mjs";
/** @import { World } from "./fixture.mjs" */
/** @import { RaisedNotice, BasisEvent, AdoptAnswer, ActRefusal, KeepAnswer } from "../../../src/reevaluation/index.mjs" */
/** @import { ActCode } from "../../../src/reevaluation/checks.mjs" */

const OLD = "INFO-2026-0001-old", NEW = "INFO-2026-0002-new", NEWER = "INFO-2026-0003-newer";
const Q = "INQ-2026-0001-q", Q2 = "INQ-2026-0002-q2";
const ADMIN = "class:admin";
const CUT = "the budget was cut";
/* R15 (DEC-88): an adoption's required why. */
const WHY = "the newer version restates the same cut";

/** The first of a list, where it holds one. @template V @param {readonly V[]} list @returns {V} */
function firstOf(list) {
  const [one] = list;
  assert.ok(one !== undefined, "one in the list");
  return one;
}

/** A notice raised on a leg (not on a case's cited part). @param {RaisedNotice | undefined} n */
function onLeg(n) {
  assert.ok(n && n.kind !== "case", "a notice on a leg");
  return n;
}

/** A member's act, refused. @param {AdoptAnswer | ActRefusal | KeepAnswer} a */
function refused(a) {
  assert.ok(!a.ok, "refused");
  return a;
}

/** An adoption, taken. @param {AdoptAnswer} a */
function adopted(a) {
  assert.ok(a.ok, "adopted");
  return a;
}

/** A keep, taken. @param {ActRefusal | KeepAnswer} a */
function kept(a) {
  assert.ok(a.ok, "kept");
  return a;
}

/** A held bundle's front matter. @param {World} w @param {string} id @returns {{[field: string]: unknown}} */
function fmOf(w, id) {
  const fm = w.fm(id);
  assert.ok(fm, "a held bundle");
  return fm;
}

/** @param {unknown} v @returns {v is readonly unknown[]} */
const isList = (v) => Array.isArray(v);

/** A front-matter list's entries, each an object as the document holds it. @param {unknown} v @returns {object[]} */
function entries(v) {
  assert.ok(isList(v), "a list");
  return v.map((x) => {
    assert.ok(typeof x === "object" && x !== null, "an entry");
    return x;
  });
}

/** A passage's held capture. @param {World} w @param {unknown} cid */
function captureOf(w, cid) {
  const row = w.content.contentRow(cid);
  assert.ok(row, "a held passage");
  return row.capture_sha;
}

/** A question resting (leg 0) on page 2 of an older capture; a newer capture of the same address whose page 2 reads
 *  `newText` (null: the newer capture is unread).
 *  @param {{newText?: string | null, address?: boolean, grade?: string | null, q2?: boolean}} [options] */
function setup({ newText = "something else entirely", address = true, grade = null, q2 = false } = {}) {
  const w = world();
  const a = w.cap("a", "old"), b = w.cap("b", "new");
  w.doc(OLD, [a]); w.doc(NEW, [b]);
  w.read(a.sha, [U(0, "alpha"), U(1, CUT)]);
  if (newText !== null) w.read(b.sha, [U(0, "alpha"), U(1, newText)]);
  if (address) { w.at(a.sha, "ex.org/doc", "2026-09-01T00:00:00Z"); w.at(b.sha, "ex.org/doc", "2026-09-20T00:00:00Z"); }
  const cid = w.passage(OLD, a.sha);
  if (grade) w.inquiry(Q, { legs: [{ target: OLD, content_id: cid, grade, grade_axis: "capture", grade_source: "capture" },
                                   { target: NEW }] });
  else w.inquiry(Q, { legs: [{ target: OLD, content_id: cid }, { target: NEW }] });
  if (q2) w.inquiry(Q2, { legs: [{ target: OLD, content_id: cid }] });
  return { w, a, b, cid };
}

test("R14: an affected newer capture raises one notice per (holder, reference, newer capture); never for A or B; a re-sweep raises nothing", () => {
  {
    const { w, a, b, cid } = setup();
    const r = w.r.raiseNotices({});
    assert.deepEqual([r.ok, r.examined, r.count, r.truncated, r.cursor], [true, 2, 1, false, null], "leg 1 rests on the newest capture itself");
    const n = onLeg(r.raised[0]);
    assert.deepEqual([n.holder, n.ord, n.content_id, n.target, n.capture_sha, n.newer_capture, n.grade, n.affects],
      [Q, 0, cid, OLD, a.sha, b.sha, "NOT_FOUND", "affected"]);
    assert.equal(w.r.raiseNotices({}).count, 0, "a notice once raised is never raised again");
    const list = w.r.notices({ viewer: ADMIN });
    const listed = firstOf(list.notices);
    assert.deepEqual([list.count, listed.notice, listed.state, listed.newer_bundle],
      [1, n.notice, "open", NEW]);
  }
  {
    const { w } = setup({ newText: `${CUT} today and more` });
    const r = w.r.raiseNotices({});
    assert.deepEqual([r.count, firstOf(r.raised).grade, firstOf(r.raised).affects], [1, "C", "affected"]);
  }
  for (const newText of [CUT]) {
    const { w } = setup({ newText });
    assert.equal(w.r.raiseNotices({}).count, 0, "A: unaffected, no notice");
  }
  {
    const { w, a, b } = setup({ newText: CUT });
    /* B: the same text at another place */
    w.read(b.sha, [U(0, CUT), U(1, "alpha")]);
    assert.equal(w.r.raiseNotices({}).count, 0, "B: unaffected, no notice");
    assert.ok(a && b);
  }
  {
    const { w } = setup({ newText: null });
    const r = w.r.raiseNotices({});
    assert.deepEqual([r.count, firstOf(r.raised).grade, firstOf(r.raised).affects], [1, "UNDETERMINED", "undetermined"],
      "undetermined is notified as undetermined, never passed over");
  }
});

test("R14: chain_unread raises no pushed notice; a yet newer capture raises a new one; each holder is told; the sweep pages; listeners hear it", () => {
  {
    const { w } = setup({ address: false });
    const r = w.r.raiseNotices({});
    assert.deepEqual([r.count, r.chain_unread], [0, 2], "no newer capture can be known: the pull read answers it by name");
  }
  {
    const { w, cid } = setup({ q2: true });
    /** @type {BasisEvent[]} */
    const heard = [];
    w.r.onBasisChanged("conformance", (e) => heard.push(e));
    const first = w.r.raiseNotices({ limit: 1 });
    assert.deepEqual([first.count, first.truncated, first.cursor], [1, true, `${Q}#0`]);
    /** @type {string[]} */
    const holders = [];
    for (let cur = first.cursor; cur;) {
      const page = w.r.raiseNotices({ limit: 1, after: cur });
      holders.push(...page.raised.map((n) => onLeg(n).holder));
      cur = page.cursor;
    }
    assert.deepEqual(holders, [Q2], "one notice to each holder, the rest of the legs read page by page");
    assert.deepEqual(heard.map((e) => [e.kind, e.subject, e.source, firstOf(e.dependents).bundle_id, "affects" in e ? e.affects : undefined]),
      [["passage", cid, "newer_capture", Q, "affected"], ["passage", cid, "newer_capture", Q2, "affected"]]);
    /* a yet newer capture */
    const c = w.cap("c", "newest");
    w.doc(NEWER, [c]);
    w.read(c.sha, [U(0, "alpha"), U(1, "rewritten again")]);
    w.at(c.sha, "ex.org/doc", "2026-09-25T00:00:00Z");
    const again = w.r.raiseNotices({});
    assert.deepEqual(again.raised.map((n) => [onLeg(n).holder, n.ord, n.newer_capture]), [[Q, 0, c.sha], [Q, 1, c.sha], [Q2, 0, c.sha]],
      "every reference whose capture has a yet newer version, the whole-document leg on the newer capture included");
    assert.equal(w.r.notices({ viewer: ADMIN }).count, 5);
    assert.equal(w.r.notices({ holder: Q2, viewer: ADMIN }).count, 2);
    assert.equal(w.r.notices({ viewer: "nobody" }).count, 0, "a holder the viewer may not see is withheld");
  }
});

test("R15: a machine may take neither act (C-110.1, C-110.2); an unknown or closed notice is refused; each refusal writes nothing", () => {
  const { w } = setup();
  const n = firstOf(w.r.raiseNotices({}).raised);
  const before = w.snapshot();
  /** @type {["adoptVersion" | "keepVersion", ActCode, string][]} */
  const acts = [["adoptVersion", "MACHINE_CANNOT_ADOPT_VERSION", "C-110.1"],
                ["keepVersion", "MACHINE_CANNOT_KEEP_VERSION", "C-110.2"]];
  for (const [act, code, check] of acts) {
    for (const author of [MACHINE, "", null]) {
      const r = refused(w.r[act]({ notice: n.notice, author, viewer: ADMIN }));
      assert.deepEqual([r.ok, r.code, r.check, r.translation], [false, code, check, REEVALUATION_ACT_CHECKS[code].translation]);
    }
    const nf = refused(w.r[act]({ notice: "RN-nope", why: WHY, author: "alice", viewer: ADMIN }));
    assert.deepEqual([nf.code, nf.check], ["VERSION_NOTICE_NOT_FOUND", "C-110.3"]);
    assert.equal(refused(w.r[act]({ notice: n.notice, why: WHY, author: "alice", viewer: "nobody" })).code, "VERSION_NOTICE_NOT_FOUND",
      "a notice on a question the viewer may not see answers as absent");
  }
  const bad = refused(w.r.keepVersion({ notice: n.notice, why: "x".repeat(NOTE_MAX + 1), author: "alice", viewer: ADMIN }));
  assert.deepEqual([bad.code, bad.check], ["VERSION_CHOICE_WHY_MALFORMED", "C-110.5"]);
  assert.equal(refused(w.r.keepVersion({ notice: n.notice, why: "a\nb", author: "alice", viewer: ADMIN })).code, "VERSION_CHOICE_WHY_MALFORMED");
  assert.deepEqual(w.snapshot(), before);
  assert.equal(w.r.keepVersion({ notice: n.notice, author: "alice", viewer: ADMIN }).ok, true);
  const closed = refused(w.r.adoptVersion({ notice: n.notice, why: WHY, author: "bo", viewer: ADMIN }));
  assert.deepEqual([closed.code, closed.check, closed.state], ["VERSION_NOTICE_CLOSED", "C-110.4", "kept"]);
});

test("R15: KEEP records staying on the earlier version with who, when, why and both captures, and closes the notice for that capture", () => {
  const { w, a, b } = setup();
  const n = firstOf(w.r.raiseNotices({}).raised);
  const k = kept(w.r.keepVersion({ notice: n.notice, why: "the earlier wording is what we quoted", author: "alice", viewer: ADMIN }));
  assert.deepEqual([k.ok, k.act, k.author, k.at, k.why, k.capture_sha, k.newer_capture], [true, "kept", "alice",
    "2026-09-28T01:00:00Z", "the earlier wording is what we quoted", a.sha, b.sha]);
  const row = firstOf(w.r.notices({ state: "kept", viewer: ADMIN }).notices);
  assert.deepEqual([row.state, row.closed_by, row.why], ["kept", "alice", "the earlier wording is what we quoted"]);
  assert.equal(w.r.notices({ viewer: ADMIN }).count, 0, "no longer open");
  assert.equal(w.r.raiseNotices({}).count, 0, "a later sweep does not raise it again for the same capture");
  const text = w.text(Q);
  assert.equal(w.text(Q), text, "the reference is not moved");
});

test("R15 R19: ADOPT writes a new basis version with the leg pinned to the newer capture; the live basis and the old reference stay readable", () => {
  const { w, a, b, cid } = setup({ grade: "B" });
  const n = firstOf(w.r.raiseNotices({}).raised);
  const liveBefore = JSON.stringify(fmOf(w, Q).basis);
  const legsBefore = JSON.stringify(w.rows(`SELECT * FROM inquiry_basis ORDER BY bundle_id, ord`));
  const answer = w.r.adoptVersion({ notice: n.notice, why: WHY, author: "alice", viewer: ADMIN });
  assert.equal(answer.ok, true, JSON.stringify(answer).slice(0, 600));
  const r = adopted(answer);
  assert.deepEqual([r.act, r.version, r.state, r.capture_sha, r.newer_capture], ["adopted", `adopt-${b.sha.slice(0, 8)}-0`,
    "suggested", a.sha, b.sha]);
  assert.ok("grade_not_carried" in r, "the grade not carried");
  assert.deepEqual(r.grade_not_carried.grade, "B");
  const fm = fmOf(w, Q);
  assert.equal(JSON.stringify(fm.basis), liveBefore, "the live basis is untouched");
  assert.equal(JSON.stringify(w.rows(`SELECT * FROM inquiry_basis ORDER BY bundle_id, ord`)), legsBefore);
  const v = entries(fm.basis_versions).find((x) => "name" in x && x.name === r.version);
  assert.ok(v && "state" in v && "relationship" in v, "the version");
  assert.deepEqual([v.state, v.relationship], ["suggested", "and"]);
  const vlegs = entries(fm.basis_version_legs).filter((l) => "version" in l && l.version === r.version);
  assert.deepEqual(vlegs.map((l) => ("target" in l ? l.target : undefined)), [NEW, NEW], "the adopted leg names the document the newer capture is held in");
  const vleg = firstOf(vlegs);
  assert.deepEqual(["extent_kind" in vleg ? vleg.extent_kind : undefined, "extent_page" in vleg ? vleg.extent_page : undefined,
    "extent_capture" in vleg ? vleg.extent_capture : undefined, "content_id" in vleg ? vleg.content_id : undefined,
    "grade" in vleg ? vleg.grade : undefined],
    ["pdf-page", 1, b.sha, undefined, undefined]);
  /* the old reference: its content row and the live leg on it are still read */
  assert.equal(captureOf(w, cid), a.sha);
  assert.equal(firstOf(w.rows(`SELECT content_id FROM inquiry_basis WHERE bundle_id=? AND ord=0`, Q)).content_id, cid);
  /* the version's own legs name the newer capture's passage (basis-versions' projection) */
  const pinned = firstOf(w.rows(`SELECT content_id FROM inquiry_basis_version_legs WHERE bundle_id=? AND name=? AND ord=0`, Q, r.version));
  assert.equal(captureOf(w, pinned.content_id), b.sha);
  const row = firstOf(w.r.notices({ state: "adopted", viewer: ADMIN }).notices);
  assert.deepEqual([row.closed_by, row.adopted_version], ["alice", r.version]);
  assert.equal(w.r.raiseNotices({}).count, 0, "closed for that capture");
});

test("R15: ADOPT names the newer capture's held row at the same extent; a leg no longer as the notice read it is refused (C-110.9), nothing written", () => {
  const { w, b } = setup();
  const there = w.passage(NEW, b.sha);
  const n = firstOf(w.r.raiseNotices({}).raised);
  const answer = w.r.adoptVersion({ notice: n.notice, why: WHY, author: "alice", viewer: ADMIN });
  assert.equal(answer.ok, true, JSON.stringify(answer).slice(0, 400));
  const r = adopted(answer);
  const leg = firstOf(entries(fmOf(w, Q).basis_version_legs).filter((l) => "version" in l && l.version === r.version));
  assert.deepEqual(["content_id" in leg ? leg.content_id : undefined, "extent_capture" in leg ? leg.extent_capture : undefined,
    "extent_kind" in leg ? leg.extent_kind : undefined], [there, undefined, undefined]);
  /* a second notice whose leg has since changed */
  const s2 = setup();
  const n2 = firstOf(s2.w.r.raiseNotices({}).raised);
  const text = s2.w.text(Q);
  assert.ok(text !== null, "Q is held");
  s2.w.promote(Q, text.replace(/  - target: INFO-2026-0001-old\n    role: supports\n    content_id: [0-9a-f]+\n/, ""));
  const before = s2.w.snapshot();
  const gone = refused(s2.w.r.adoptVersion({ notice: n2.notice, why: WHY, author: "alice", viewer: ADMIN }));
  assert.deepEqual([gone.ok, gone.code, gone.check], [false, "VERSION_ADOPT_UNWRITABLE", "C-110.9"]);
  assert.deepEqual(s2.w.snapshot(), before);
  assert.equal(s2.w.r.notices({ viewer: ADMIN }).count, 1, "the notice stays open");
});

test("R15 (DEC-88): ADOPT requires the member's why (C-110.29): absent, not a string, blank or over 2,000 characters is refused after the machine refusal with nothing written; a reasoned adoption records it with the version and on the notice; KEEP still takes none", () => {
  const { w, b } = setup();
  const n = firstOf(w.r.raiseNotices({}).raised);
  const before = w.snapshot();
  const fmBefore = JSON.stringify(w.fm(Q));
  const row = REEVALUATION_ACT_CHECKS.VERSION_ADOPT_NO_REASON;
  for (const why of [undefined, null, 42, ["a reason"], { why: "a reason" }, "", "   \n ", "x".repeat(ADOPT_WHY_MAX + 1)]) {
    const r = refused(why === undefined ? w.r.adoptVersion({ notice: n.notice, author: "alice", viewer: ADMIN })
      : w.r.adoptVersion({ notice: n.notice, why, author: "alice", viewer: ADMIN }));
    assert.deepEqual([r.ok, r.reason, r.code, r.check, r.translation, r.notice, "limit" in r ? r.limit : undefined],
      [false, "VERSION_ADOPT_NO_REASON", "VERSION_ADOPT_NO_REASON", "C-110.29", row.translation, n.notice, ADOPT_WHY_MAX],
      `refused: ${JSON.stringify(why)?.slice(0, 40)}`);
  }
  /* the machine refusal is asked first, reason or none */
  for (const why of [undefined, "a reason"])
    assert.equal(refused(w.r.adoptVersion({ notice: n.notice, why, author: MACHINE, viewer: ADMIN })).code, "MACHINE_CANNOT_ADOPT_VERSION");
  assert.deepEqual(w.snapshot(), before, "nothing written by any refusal");
  assert.equal(JSON.stringify(w.fm(Q)), fmBefore, "no new version");
  assert.deepEqual(w.r.notices({ viewer: ADMIN }).notices.map((x) => [x.notice, x.state]), [[n.notice, "open"]], "the notice still open");
  /* exactly 2,000 characters, padded with blanks, is a why */
  const long = `  ${"y".repeat(ADOPT_WHY_MAX)}  `;
  const adoptedLong = w.r.adoptVersion({ notice: n.notice, why: long, author: "alice", viewer: ADMIN });
  assert.equal(adoptedLong.ok, true, JSON.stringify(adoptedLong).slice(0, 400));
  const ok = adopted(adoptedLong);
  assert.equal(ok.why, long.trim());
  const fm = fmOf(w, Q);
  const v = entries(fm.basis_versions).find((x) => "name" in x && x.name === ok.version);
  assert.ok(v && "description" in v && typeof v.description === "string", "the version's description");
  assert.ok(v.description.endsWith(`Why: ${long.trim()}`), "the why is recorded with the new version");
  const logged = w.text(Q);
  assert.ok(logged !== null, "Q is held");
  assert.ok(logged.includes(`Trigger: adoptVersion on ${n.notice}`) && logged.includes(`Why: ${long.trim()}\n`),
    "and in its Session Log entry");
  const closed = firstOf(w.r.notices({ state: "adopted", viewer: ADMIN }).notices);
  assert.deepEqual([closed.notice, closed.state, closed.closed_by, closed.why, closed.adopted_version, closed.newer_capture],
    [n.notice, "adopted", "alice", long.trim(), ok.version, b.sha], "and on the notice's closure");
  /* a why on several lines keeps its words: the closure holds it as given, the log on one line */
  const s2 = setup();
  const n2 = firstOf(s2.w.r.raiseNotices({}).raised);
  const multi = "the newer version is the adopted budget;\nthe earlier one was a draft \"as circulated\"";
  const adopted2 = s2.w.r.adoptVersion({ notice: n2.notice, why: multi, author: "alice", viewer: ADMIN });
  assert.equal(adopted2.ok, true, JSON.stringify(adopted2).slice(0, 400));
  const ok2 = adopted(adopted2);
  assert.equal(firstOf(s2.w.r.notices({ state: "adopted", viewer: ADMIN }).notices).why, multi);
  const logged2 = s2.w.text(Q);
  assert.ok(logged2 !== null, "Q is held");
  assert.ok(logged2.includes(`Why: the newer version is the adopted budget; the earlier one was a draft "as circulated"\n`));
  assert.equal(entries(fmOf(s2.w, Q).basis_versions).filter((x) => "name" in x && x.name === ok2.version).length, 1, "one version, the document intact");
  /* KEEP is unchanged: its why stays optional */
  const s3 = setup();
  const n3 = firstOf(s3.w.r.raiseNotices({}).raised);
  const k = kept(s3.w.r.keepVersion({ notice: n3.notice, author: "alice", viewer: ADMIN }));
  assert.deepEqual([k.ok, k.act, k.why], [true, "kept", null]);
});

test("R15 (DEC-88): the versionadopt op carries why from the body, as versionkeep does", () => {
  const { w } = setup();
  const n = firstOf(w.r.raiseNotices({}).raised);
  const op = (/** @type {unknown} */ body, qs = "") => reevaluationOps(w.r, new URL(`https://plane/x?author=alice&viewer=${ADMIN}${qs}`), body).versionadopt();
  assert.equal(refused(op({ notice: n.notice })).code, "VERSION_ADOPT_NO_REASON");
  const r = adopted(op({ notice: n.notice, why: "the newer text is the one in force" }));
  assert.deepEqual([r.ok, r.why], [true, "the newer text is the one in force"]);
});
