/* promotion's `reopen` — requirement-named tests (build/requirements/promotion.md R21–R26). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { makePromotion, doc, create, T0 } from "./fixtures.mjs";
import { parseFrontmatter, STATES, vocabFor } from "../../../src/record-grammar/index.mjs";
import { EDGE_REASON_MAX, REOPENABLE_FROM, DISPOSITIONS } from "../../../src/promotion/index.mjs";
/** @import { Refusal, Registered, ReopenArgs, ReopenAnswer, ReopenedNotice } from '../../../src/promotion/index.mjs' */
/** @import { MakePromotionOptions } from './fixtures.mjs' */

/**
 * What these tests ask of a promotion instance: its reopening.
 * @typedef {{reopen: (args?: ReopenArgs) => ReopenAnswer}} Reopener
 */
/**
 * The refusal a test already expects of a registration: an acceptance fails the test here, before `reason` is read.
 * @param {Refusal | Registered} a
 * @returns {Refusal}
 */
function refused(a) {
  if (a.ok) assert.fail(`expected a refusal: ${JSON.stringify(a)}`);
  return a;
}

const ID = "INQ-2026-0001";
/** @param {string} state @param {Record<string, unknown>} [extra] @returns {string} */
const inq = (state, extra = {}) => doc({ id: ID, object_type: "inquiry", title: "Where did the fund go?", current_state: state,
  prior_state: "open", created: T0, last_updated: T0, group: "test-group", disposition_reason: "\"set aside\"",
  case_id: "CASE-2026-0001", case_edition: 1, state_history: "[]", ...extra },
  "\n## Question\n\nWhere did the fund go?\n\n## Session Log\n\n### Session x | Formation | agent\n\n## Review Notes\n");

/** @param {string} [state] @param {MakePromotionOptions} [opts] */
function setup(state = "deferred", opts = {}) {
  const env = makePromotion(opts);
  const r = env.p.promote({ ...create(ID, inq(state)), replay: true,
    files: [{ path: "bundle.md", text: inq(state) }, { path: "data/notes.txt", text: "carried" },
            { path: "data/cap.pdf", blobSha: "a".repeat(64), bytes: 10 }] });
  assert.equal(r.ok, true, JSON.stringify(r));
  return { ...env, first: r };
}
/** @param {Reopener} p @param {ReopenArgs} [over] @returns {ReopenAnswer} */
const call = (p, over = {}) => p.reopen({ target: ID, reason: "new evidence arrived", viewer: "member:ann", author: "member:ann", ...over });

test("R21: an empty author or a machine identity is refused MACHINE_CANNOT_REOPEN before anything else", () => {
  const { p } = setup();
  for (const author of [null, "", "  ", "token:ai", "token:mechanical"])
    assert.equal(p.reopen({ target: null, reason: "", author }).reason, "MACHINE_CANNOT_REOPEN");
});

test("R22: the reason is required, bounded and free of quotes, backslashes and newlines", () => {
  const { p } = setup();
  assert.equal(call(p, { reason: "" }).reason, "NO_REASON");
  assert.equal(call(p, { reason: "   " }).reason, "NO_REASON");
  assert.equal(call(p, { reason: "x".repeat(EDGE_REASON_MAX + 1) }).reason, "BAD_REASON");
  for (const bad of ['a "quote"', "back\\slash", "new\nline"]) assert.equal(call(p, { reason: bad }).reason, "BAD_REASON");
  assert.equal(call(p, { reason: "x".repeat(EDGE_REASON_MAX) }).ok, true);
});

test("R23: NO_TARGET; absent and unseen targets answer NO_SUCH_BUNDLE identically; NOT_AN_INQUIRY; NO_DOCUMENT", () => {
  const { p, record, membership } = setup();
  assert.equal(call(p, { target: "" }).reason, "NO_TARGET");
  const absent = call(p, { target: "INQ-2026-0404" });
  membership.hidden.add(ID);
  const unseen = call(p);
  assert.deepEqual({ ...unseen, target: null }, { ...absent, target: null });
  assert.equal(absent.reason, "NO_SUCH_BUNDLE");
  membership.hidden.delete(ID);
  assert.equal(call(p, { viewer: null }).reason, "NO_SUCH_BUNDLE");
  const info = "INFO-2026-0001";
  p.promote(create(info, doc({ id: info, object_type: "information", title: "I", current_state: "collected", created: T0, last_updated: T0 })));
  assert.equal(call(p, { target: info }).reason, "NOT_AN_INQUIRY");
  record.db.prepare("UPDATE files SET content=NULL, blob_sha='b' WHERE bundle_id=? AND path='bundle.md'").run(ID);
  assert.equal(call(p).reason, "NO_DOCUMENT");
});

test("R51: DISPOSITIONS is the frozen list [deferred, dismissed], and REOPENABLE_FROM is that same frozen array", () => {
  assert.deepEqual(DISPOSITIONS, ["deferred", "dismissed"]);
  assert.ok(Object.isFrozen(DISPOSITIONS));
  /* The same array, not a copy: one list, so the publication and the refusal cannot disagree. */
  assert.equal(REOPENABLE_FROM, DISPOSITIONS);
  /* Frozen: no caller can add, remove or change a word, in either spelling. */
  assert.throws(() => { "use strict"; DISPOSITIONS.push("concluded"); }, TypeError);
  assert.throws(() => { REOPENABLE_FROM[0] = "open"; }, TypeError);
  assert.deepEqual(REOPENABLE_FROM, ["deferred", "dismissed"]);
  /* Each word is a state the inquiry table declares, with an edge back to open (R24 reopens from it). */
  for (const d of DISPOSITIONS) assert.ok((vocabFor(STATES, "inquiry")?.edges[d] || []).includes("open"), d);
});

test("R24: reopenable from a disposition (REOPENABLE_FROM, R51) or as a case member; otherwise NOT_SET_DOWN naming the set; an undeclared move is ILLEGAL_TRANSITION", () => {
  assert.equal(REOPENABLE_FROM, DISPOSITIONS);
  for (const s of REOPENABLE_FROM) assert.equal(call(setup(s).p).ok, true);
  const conc = setup("concluded");
  const r = call(conc.p);
  assert.deepEqual([r.reason, r.from, r.reopenable], ["NOT_SET_DOWN", "concluded", REOPENABLE_FROM]);
  const member = setup("concluded", { caseMember: new Set([ID]) });
  assert.equal(call(member.p).ok, true);
  const open = setup("open", { caseMember: new Set([ID]) });
  assert.equal(call(open.p).reason, "ILLEGAL_TRANSITION");
  const divided = setup("divided", { caseMember: new Set([ID]) });
  assert.equal(call(divided.p).reason, "ILLEGAL_TRANSITION");
  /* A state named by an inherited key has no edges of its own: refused ILLEGAL_TRANSITION, never thrown (R37's kind of no). */
  for (const key of ["toString", "constructor", "hasOwnProperty"]) {
    const odd = setup(key, { caseMember: new Set([ID]) });
    const x = call(odd.p);
    assert.deepEqual([x.reason, x.from], ["ILLEGAL_TRANSITION", key], key);
  }
});

test("R25: reopening is a new promotion over the head: state history, Session Log, prior/current state, cleared disposition and edition, carried files", () => {
  const { p, record, first } = setup("dismissed");
  const r = call(p);
  if (!r.ok) assert.fail(JSON.stringify(r));
  assert.deepEqual([r.ok, r.from, r.to, r.why, r.author, r.weight], [true, "dismissed", "open", "new evidence arrived", "member:ann", "single"]);
  const file = record.readFile(ID, "bundle.md");
  const text = file && "text" in file ? file.text : undefined;
  if (typeof text !== "string") assert.fail("bundle.md is not held inline");
  const fm = parseFrontmatter(text).data;
  assert.ok(fm, "the document has front matter");
  assert.deepEqual([fm.current_state, fm.prior_state, fm.disposition_reason, fm.case_edition, fm.case_id],
                   ["open", "dismissed", "", null, "CASE-2026-0001"]);
  assert.equal(fm.last_updated, r.at);
  const history = Array.isArray(fm.state_history) ? fm.state_history : assert.fail("state_history is a list");
  assert.deepEqual(history.at(-1), { timestamp: r.at, from_state: "dismissed", to_state: "open",
                                               blurb: "new evidence arrived", author: "member:ann" });
  assert.match(text, new RegExp(`### Session ${r.at} \\| Reopened \\| member:ann\\nTrigger: op=reopen on ${ID}`));
  assert.equal(record.head(ID)?.currentState, "open");
  assert.equal(record.one("SELECT COUNT(*) AS n FROM manifest WHERE bundle_id=?", ID)?.n, 2);
  const notes = record.readFile(ID, "data/notes.txt");
  assert.ok(notes && "text" in notes);
  assert.equal(notes.text, "carried");
  const cap = record.readFile(ID, "data/cap.pdf");
  assert.ok(cap && "blobSha" in cap);
  assert.equal(cap.blobSha, "a".repeat(64));
  const firstSha = first.bundleSha;
  if (typeof firstSha !== "string") assert.fail(`the first promotion left no digest: ${JSON.stringify(first)}`);
  assert.ok(record.one("SELECT 1 AS x FROM history WHERE bundle_id=? AND sha256=?", ID, firstSha));
  /* Every rule of promote applies: a later module's refusal refuses the reopening, returned with target. */
  const again = setup("deferred");
  again.p.registerStep("later", { check: () => ({ ok: false, reason: "LATER_SAYS_NO" }) });
  assert.deepEqual([call(again.p).reason, call(again.p).target], ["LATER_SAYS_NO", ID]);
  /* A state_history block that cannot be extended is refused. */
  const bad = makePromotion();
  const t = inq("deferred", { state_history: "oops" });
  assert.equal(bad.p.promote({ ...create(ID, t), replay: true }).ok, true);
  assert.equal(call(bad.p).reason, "UNSPLICEABLE_STATE_HISTORY");
});

test("R26: a live edge citing the target does not refuse a reopening", () => {
  const { p } = setup("deferred", { citedBy: { [ID]: ["INQ-2026-0099"] } });
  assert.equal(call(p).ok, true);
});

/** @returns {Promise<void>} */
const tick = () => new Promise((r) => setTimeout(r, 0));

test("R46: onReopened — after an accepted reopening commits, every listener is called once, in the modules' total order, with {target, from, at, author, viewer}; its object answer joins the reply under its module id", async () => {
  const { makeRecord, makeMembership } = await import("./fixtures.mjs");
  const { promotionOf } = await import("../../../src/promotion/index.mjs");
  const record = makeRecord();
  const p = promotionOf({}, { record, membership: makeMembership(), order: ["reevaluation", "later", "legacy-store"],
                              now: () => "2026-09-27T10:00:00.000Z" });
  p.registerFact("producingGroup", "legacy-store", () => "test-group");
  p.registerFact("caseMember", "legacy-store", () => false);
  assert.equal(p.promote({ ...create(ID, inq("deferred")), replay: true }).ok, true);
  /** @type {[string, ReopenedNotice, unknown][]} */
  const seen = [];
  /** @type {[string, {raised: string[]} | null | undefined][]} */
  const listeners = [["legacy-store", undefined], ["later", null], ["reevaluation", { raised: ["INQ-2026-0009"] }]];
  /* Registered out of order; called in the modules' order. Each sees the reopening committed. */
  for (const [m, out] of listeners)
    assert.deepEqual(p.onReopened(m, (n) => { const head = record.head(n.target); assert.ok(head); seen.push([m, n, head.currentState]); return out; }), { ok: true, module: m });
  const r = call(p);
  assert.equal(r.ok, true, JSON.stringify(r));
  const n = { target: ID, from: "deferred", at: "2026-09-27T10:00:00Z", author: "member:ann", viewer: "member:ann" };
  assert.deepEqual(seen, [["reevaluation", n, "open"], ["later", n, "open"], ["legacy-store", n, "open"]]);
  /* The listener's object joins under its module id; null and undefined add nothing; reopen's own keys stand. */
  assert.deepEqual(r, { ok: true, target: ID, from: "deferred", to: "open", why: "new evidence arrived", author: "member:ann",
                        at: n.at, weight: "single", reevaluation: { raised: ["INQ-2026-0009"] } });
  /* Once per module: a second registration is LISTENER_DECLARED; one naming no module or no function is refused. */
  assert.equal(refused(p.onReopened("reevaluation", () => ({}))).reason, "LISTENER_DECLARED");
  /** @type {[string | null, (() => null) | null][]} */
  const malformed = [["", () => null], [null, () => null], ["x", null]];
  for (const [m, fn] of malformed) assert.equal(refused(p.onReopened(m, fn)).reason, "LISTENER_MALFORMED");
  /* onReopened and onCommitted are separate registrations: one does not declare the other. */
  assert.equal(p.onCommitted("reevaluation", () => null).ok, true);
  /* A listener cannot replace a key of reopen's own answer. */
  const env = setup();
  env.p.onReopened("target", () => ({ forged: true }));
  env.p.onReopened("weight", () => "not an object");
  const r2 = call(env.p);
  if (!r2.ok) assert.fail(JSON.stringify(r2));
  assert.deepEqual([r2.ok, r2.target, r2.weight], [true, ID, "single"]);
});

test("R46: never for a refused reopening — whatever refused it, the reopen's own fences or a rule of promote", async () => {
  const { p, record } = setup("concluded");
  let called = 0;
  p.onReopened("later", () => { called++; return { x: 1 }; });
  const refused = [call(p, { author: "token:ai" }), call(p, { reason: "" }), call(p, { target: "" }), call(p, { target: "INQ-2026-0404" }),
                   call(p) /* NOT_SET_DOWN */];
  const again = setup("deferred");
  again.p.onReopened("later", () => { called++; return { x: 1 }; });
  again.p.registerStep("step", { check: () => ({ ok: false, reason: "LATER_SAYS_NO" }) });
  refused.push(call(again.p));
  assert.deepEqual(refused.map((r) => r.reason),
                   ["MACHINE_CANNOT_REOPEN", "NO_REASON", "NO_TARGET", "NO_SUCH_BUNDLE", "NOT_SET_DOWN", "LATER_SAYS_NO"]);
  for (const r of refused) assert.equal("x" in r || "later" in r, false);
  await tick();
  assert.equal(called, 0);
  assert.equal(record.head(ID)?.currentState, "concluded");
});

test("R46: a listener that throws, rejects or answers later adds nothing and changes neither the reopening's answer, what it wrote, nor another listener's call", async () => {
  /** @param {(n: ReopenedNotice) => unknown} bad */
  const run = async (bad) => {
    const env = setup("dismissed");
    /** @type {string[]} */
    const order = [];
    env.p.onReopened("a-bad", (n) => { order.push("a"); return bad(n); });
    env.p.onReopened("b-good", () => { order.push("b"); return { fine: true }; });
    const r = call(env.p);
    const written = env.record.dump();
    await tick(); await tick();
    assert.equal(env.record.dump(), written);
    return { r, order, env };
  };
  const base = await run(() => null);
  for (const bad of [() => { throw new Error("boom"); }, async () => { throw new Error("later boom"); },
                     async () => ({ late: true }), () => Promise.reject(new Error("rejected"))]) {
    const { r, order, env } = await run(bad);
    assert.deepEqual(order, ["a", "b"]);
    assert.deepEqual(r, base.r);
    if (!r.ok) assert.fail(JSON.stringify(r));
    assert.deepEqual(r["b-good"], { fine: true });
    assert.equal("a-bad" in r, false);
    assert.equal(env.record.head(ID)?.currentState, "open");
  }
});
