/* reevaluation: R14's case half through the registration publication fills (R26, N210): a ratified case's owners are
   told once per affected or undetermined cited part, a cited part being a document the edition cites at the capture it
   pinned (publication R41's `{bundle_id, capture_sha}`, K365), graded directly at that capture; nobody else is told;
   with none registered the answer says so. `publication` is a stand-in here (it fills the registration in layer 8):
   `parts` answers publication R41's shape and `cases` lists the cases with a ratified edition. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, V, U } from "./fixture.mjs";
import { CASE_CURSOR, REEVALUATION_ACT_CHECKS } from "../../../src/reevaluation/index.mjs";
import { listenerRefusal } from "../../../src/membership/index.mjs";
/** @import { World } from "./fixture.mjs" */
/** @import { RaisedNotice, RaiseNoticesAnswer, BasisEvent, AdoptAnswer, ActRefusal, KeepAnswer, PageArgs } from "../../../src/reevaluation/index.mjs" */

const OLD = "INFO-2026-0001-old", NEW = "INFO-2026-0002-new", SAME = "INFO-2026-0003-same";
const CASE = "CASE-2026-0001-one", CASE2 = "CASE-2026-0002-unratified", CASE3 = "CASE-2026-0003-three";
const ADMIN = "class:admin";

/** The first of a list, where it holds one. @template V @param {readonly V[]} list @returns {V} */
function firstOf(list) {
  const [one] = list;
  assert.ok(one !== undefined, "one in the list");
  return one;
}

/** A notice raised on a case's cited part. @param {RaisedNotice | undefined} n */
function onCase(n) {
  assert.ok(n && n.kind === "case", "a notice on a case's cited part");
  return n;
}

/** A passage telling on a case's cited part. @param {BasisEvent} e */
function onCasePart(e) {
  assert.ok(e.kind === "passage" && "captures" in e && "case" in e, "a passage telling on a case's cited part");
  return e;
}

/** A sweep tick's answer, once the sweep ran (it was pending).
 *  @param {{pending: false} | RaiseNoticesAnswer} a @returns {RaiseNoticesAnswer} */
function ran(a) {
  assert.ok("raised" in a, "the sweep ran");
  return a;
}

/** A member's act, refused. @param {AdoptAnswer | ActRefusal | KeepAnswer} a */
function refused(a) {
  assert.ok(!a.ok, "refused");
  return a;
}

/** A keep, taken. @param {ActRefusal | KeepAnswer} a */
function kept(a) {
  assert.ok(a.ok, "kept");
  return a;
}

/** A registration malformed on purpose, handed as it is: `registerCaseParts` states its argument as the two functions,
 *  though it refuses any other value itself, so the value's kind is left unstated (ARCH: a conversion leaves unstated
 *  what a provider cannot yet take). @param {any} v @returns {any} */
function unstated(v) { return v; }

/** Part OLD cited by CASE at its pinned capture a; a newer capture b of the same address that rewrites it; owners owen
 *  of project P; ann, a member who owns nothing. `register: false` leaves the slot empty.
 *  @param {{newText?: string, address?: boolean, register?: boolean, extra?: string[]}} [options] */
function setup({ newText = "something else entirely", address = true, register = true, extra = [] } = {}) {
  const w = world();
  const a = w.cap("a", "old"), b = w.cap("b", "new");
  w.doc(OLD, [a], { extra }); w.doc(NEW, [b]);
  w.read(a.sha, [U(0, "alpha"), U(1, "the budget was cut")]);
  w.read(b.sha, [U(0, "alpha"), U(1, newText)]);
  if (address) { w.at(a.sha, "ex.org/doc", "2026-09-01T00:00:00Z"); w.at(b.sha, "ex.org/doc", "2026-09-20T00:00:00Z"); }
  w.member("owen"); w.member("ann");
  const P = w.project("Case work", "owen");
  /** @type {string[]} */
  const asked = [];
  /** @type {{[caseId: string]: {case: string, edition: number, project: string, parts: {bundle_id: string, capture_sha: string}[]} | undefined}} */
  const ratified = { [CASE]: { case: CASE, edition: 1, project: P, parts: [{ bundle_id: OLD, capture_sha: a.sha }] } };
  const pub = {
    ratified,
    // fixtures-contract: publication case-cited-parts
    parts: (/** @type {{case: string}} */ { case: c }) => {
      asked.push(c);
      return pub.ratified[c]
        ? { ok: true, ...pub.ratified[c], limit: 1000, truncated: false }
        : { ok: false, reason: "NO_SUCH_CASE_EDITION", case: c, edition: null };
    },
    cases: (/** @type {PageArgs} */ { after = "", limit = 200 }) => {
      const ids = [CASE, CASE2, CASE3].filter((c) => c > after).slice(0, limit);
      return { cases: ids, cursor: ids.length ? ids[ids.length - 1] ?? null : null };
    },
  };
  if (register) assert.deepEqual(w.r.registerCaseParts("publication", pub), { ok: true, module: "publication" });
  return { w, a, b, P, pub, asked };
}
/** @param {World} w */
const caseNotices = (w) => w.rows(`SELECT * FROM reevaluation_case_notices ORDER BY notice_id`);

test("R26: one registration; a malformed one is LISTENER_MALFORMED and a second LISTENER_DECLARED, both membership's (its R81)", () => {
  const w = world();
  const fns = { parts: () => null, cases: () => ({ cases: [] }) };
  for (const [module, f] of [["", fns], ["publication", null], ["publication", { parts: fns.parts }],
                             ["publication", { cases: fns.cases }], ["publication", () => null]]) {
    const r = w.r.registerCaseParts(module, unstated(f));
    assert.deepEqual(r, listenerRefusal(null, module, null), `malformed: ${module} ${typeof f}`);
    assert.equal("reason" in r ? r.reason : undefined, "LISTENER_MALFORMED");
  }
  assert.deepEqual(w.r.registerCaseParts("publication", fns), { ok: true, module: "publication" });
  for (const module of ["publication", "someone-else"]) {
    const r = w.r.registerCaseParts(module, fns);
    assert.deepEqual(r, listenerRefusal({ module: "publication" }, module, fns.parts));
    assert.equal("reason" in r ? r.reason : undefined, "LISTENER_DECLARED");
  }
});

test("R26: with none registered, no case owner is told and the answer says so (case_parts_absent)", () => {
  const { w } = setup({ register: false });
  const r = w.r.raiseNotices({});
  assert.deepEqual([r.ok, "case_parts_absent" in r ? r.case_parts_absent : undefined, r.cursor, r.truncated], [true, true, null, false]);
  assert.ok("case_parts_why" in r, "says why");
  assert.match(r.case_parts_why, /not the same as none/);
  assert.equal(caseNotices(w).length, 0);
  const { w: w2 } = setup();
  const r2 = w2.r.raiseNotices({});
  assert.equal("case_parts_absent" in r2 ? r2.case_parts_absent : undefined, undefined, "registered: not said");
});

test("R14 R26: an affected cited part tells the case's owners once per (case, part, newer capture); nobody else is told; a re-sweep tells nobody again", () => {
  const { w, a, b, P, asked } = setup();
  /** @type {BasisEvent[]} */
  const heard = [];
  w.r.onBasisChanged("conformance", (e) => heard.push(e));
  const r = w.r.raiseNotices({});
  assert.deepEqual([r.count, r.cursor, r.truncated], [1, null, false]);
  const n = onCase(r.raised[0]);
  assert.deepEqual([n.kind, n.case, n.edition, n.project, n.part, n.capture_sha, n.newer_capture, n.grade,
                    n.affects, n.owners], ["case", CASE, 1, P, OLD, a.sha, b.sha, "NOT_FOUND", "affected", ["owen"]]);
  assert.deepEqual(asked, [CASE, CASE2, CASE3], "each listed case is asked for its parts; one not ratified is passed over");
  assert.deepEqual(heard.map((t) => onCasePart(t)).map((e) => [e.kind, e.subject, e.source, e.affects, e.case.case, e.case.owners, e.notice]),
    [["passage", OLD, "newer_capture", "affected", CASE, ["owen"], n.notice]]);
  assert.equal(w.r.raiseNotices({}).count, 0, "told once");
  /* the owners read it; nobody else is told; a machine credential reads the record as it holds it */
  const owen = w.r.notices({ viewer: V("owen") });
  const seen = firstOf(owen.notices);
  assert.deepEqual([owen.count, seen.notice, seen.kind, seen.holder,
                    seen.target, "case" in seen ? seen.case : undefined], [1, n.notice, "case", CASE, OLD,
    { case: CASE, edition: 1, project: P, part: OLD }]);
  assert.deepEqual([seen.newer_capture, seen.affects], [b.sha, "affected"]);
  assert.equal(w.r.notices({ viewer: V("ann") }).count, 0, "a member who owns nothing is not told");
  assert.equal(w.r.notices({ viewer: "nobody" }).count, 0);
  assert.equal(w.r.notices({ viewer: ADMIN }).count, 1);
  assert.equal(w.r.notices({ holder: CASE, viewer: V("owen") }).count, 1, "listed by its case");
});

test("R14 R26: a newer capture that leaves the part unaffected tells nobody; undetermined is told; an unread chain tells nobody", () => {
  {
    const { w } = setup({ newText: "the budget was cut" });
    const r = w.r.raiseNotices({});
    assert.deepEqual([r.count, caseNotices(w).length], [0, 0], "A: unaffected");
  }
  {
    const { w, b } = setup();
    delete w.ex.units[b.sha];
    const r = w.r.raiseNotices({});
    assert.deepEqual([r.count, firstOf(r.raised).grade, firstOf(r.raised).affects], [1, "UNDETERMINED", "undetermined"]);
  }
  {
    const { w } = setup({ address: false });
    const r = w.r.raiseNotices({});
    assert.deepEqual([r.count, r.chain_unread], [0, 1], "no newer capture can be known");
  }
});

test("R26: a cited part is graded directly at the capture the edition pinned (its capture_sha), not today's", () => {
  const w = world();
  const x = w.cap("x", "first-held"), a = w.cap("a", "old"), b = w.cap("b", "new");
  w.doc(OLD, [x, a], { extra: [`content_hash: "${x.sha}"`] });
  w.doc(NEW, [b]);
  w.read(a.sha, [U(0, "alpha"), U(1, "the budget was cut")]);
  w.read(b.sha, [U(0, "alpha"), U(1, "something else entirely")]);
  w.at(a.sha, "ex.org/doc", "2026-09-01T00:00:00Z"); w.at(b.sha, "ex.org/doc", "2026-09-20T00:00:00Z");
  w.member("owen");
  const P = w.project("Case work", "owen");
  /* the part's live document names another capture (x); the edition pinned a, in any spelling of its hex */
  w.r.registerCaseParts("publication", {
    parts: () => ({ case: CASE, edition: 2, project: P, parts: [{ bundle_id: OLD, capture_sha: ` ${a.sha.toUpperCase()} ` }] }),
    cases: ({ after = "" }) => ({ cases: [CASE].filter((c) => c > after), cursor: null }) });
  const r = w.r.raiseNotices({});
  assert.deepEqual(r.raised.map((n) => onCase(n)).map((n) => [n.part, n.capture_sha, n.newer_capture, n.edition]), [[OLD, a.sha, b.sha, 2]]);
  /* a part naming no whole capture (none, not a sha-256, or only a bundle sha, the shape before K365) is passed over:
     nothing is graded, nobody told */
  for (const bad of [{ bundle_id: OLD }, { bundle_id: OLD, capture_sha: "abc" }, { bundle_id: OLD, bundle_sha: a.sha },
                     { capture_sha: a.sha }, null]) {
    const w2 = setup({ register: false }).w;
    w2.r.registerCaseParts("publication", {
      parts: () => ({ case: CASE, edition: 1, project: null, parts: [bad] }),
      cases: ({ after = "" }) => ({ cases: [CASE].filter((c) => c > after), cursor: null }) });
    const r2 = w2.r.raiseNotices({});
    assert.deepEqual([r2.count, caseNotices(w2).length], [0, 0], JSON.stringify(bad));
  }
});

test("R26 R25: the case half follows the legs in the sweep's cursor, one case counting one toward the limit, and a pass reads it to its end", () => {
  const { w, b } = setup();
  /* a question resting on the old passage too, so the leg half has one leg */
  const held = firstOf(w.rows(`SELECT capture_sha FROM register WHERE bundle_id=?`, OLD)).capture_sha;
  assert.ok(typeof held === "string", "a held capture");
  const cid = w.passage(OLD, held);
  w.inquiry("INQ-2026-0001-q", { legs: [{ target: OLD, content_id: cid }] });
  const first = w.r.raiseNotices({ limit: 1 });
  assert.deepEqual([first.raised.map((n) => n.kind ?? "leg"), first.truncated, first.cursor], [["leg"], true, CASE_CURSOR]);
  /** @type {[string | null, unknown[]][]} */
  const pages = [];
  for (let cur = first.cursor; cur;) {
    const p = w.r.raiseNotices({ limit: 1, after: cur });
    pages.push([p.cursor, p.raised.map((n) => ("case" in n ? n.case : undefined))]);
    cur = p.cursor;
  }
  assert.deepEqual(pages, [[`${CASE_CURSOR}${CASE}`, [CASE]], [`${CASE_CURSOR}${CASE2}`, []], [`${CASE_CURSOR}${CASE3}`, []], [null, []]]);
  /* the scheduled sweep runs the same pass: a newer capture after it tells the owners of the yet newer version */
  const c = w.cap("c", "newest");
  w.doc("INFO-2026-0009-newest", [c]);
  w.read(c.sha, [U(0, "alpha"), U(1, "rewritten again")]);
  w.at(c.sha, "ex.org/doc", "2026-09-25T00:00:00Z");
  const now = Date.parse("2026-09-28T02:00:00Z");
  /** @type {RaisedNotice[]} */
  const told = [];
  for (let i = 0; i < 10 && w.r.noticeSweepDue(now) !== null; i++) told.push(...ran(w.r.noticeSweep(now)).raised);
  assert.equal(w.r.noticeSweepDue(now), null, "the pass completed");
  assert.deepEqual(told.filter((n) => n.kind === "case").map((n) => [n.case, n.newer_capture]), [[CASE, c.sha]]);
  assert.ok(b);
});

test("R15 R26: an owner keeps the earlier version of a case's cited part; adopting it is refused (a new edition is the case's authors'); others read it as absent", () => {
  const { w, a, b } = setup();
  const n = firstOf(w.r.raiseNotices({}).raised);
  const before = w.snapshot();
  const ann = refused(w.r.keepVersion({ notice: n.notice, author: "ann", viewer: V("ann") }));
  assert.deepEqual([ann.code, ann.check], ["VERSION_NOTICE_NOT_FOUND", "C-110.3"], "not an owner: absent");
  const m = refused(w.r.keepVersion({ notice: n.notice, author: "class:daemon", viewer: ADMIN }));
  assert.equal(m.code, "MACHINE_CANNOT_KEEP_VERSION");
  const ad = refused(w.r.adoptVersion({ notice: n.notice, why: "the newer text is the one in force", author: "owen", viewer: V("owen") }));
  assert.deepEqual([ad.ok, ad.code, ad.check, ad.translation, ad.notice], [false, "VERSION_ADOPT_UNWRITABLE", "C-110.9",
    REEVALUATION_ACT_CHECKS.VERSION_ADOPT_UNWRITABLE.translation, n.notice]);
  assert.ok(typeof ad.detail === "string", "says why");
  assert.match(ad.detail, /new edition/);
  assert.deepEqual(w.snapshot(), before, "each refusal writes nothing");
  const k = kept(w.r.keepVersion({ notice: n.notice, why: "the edition quotes the earlier text", author: "owen", viewer: V("owen") }));
  assert.deepEqual([k.ok, k.act, k.author, k.capture_sha, k.newer_capture, k.why], [true, "kept", "owen", a.sha, b.sha,
    "the edition quotes the earlier text"]);
  assert.match(k.says, new RegExp(`case ${CASE}'s cited part ${OLD}`));
  const row = firstOf(w.r.notices({ state: "kept", viewer: V("owen") }).notices);
  assert.deepEqual([row.state, row.closed_by, row.why], ["kept", "owen", "the edition quotes the earlier text"]);
  assert.equal(w.r.notices({ viewer: V("owen") }).count, 0, "no longer open");
  assert.equal(w.r.raiseNotices({}).count, 0, "not told again for the same capture");
  assert.equal(refused(w.r.keepVersion({ notice: n.notice, author: "owen", viewer: V("owen") })).code, "VERSION_NOTICE_CLOSED");
});
