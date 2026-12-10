/* R42 (N422): when the registered `onRaised` answers an object, an act's reply carries what that object names as it
   stands when the reply is read, never a copy taken when the listener returned. `reevaluation` writes the listeners
   that failed onto its answer after the outermost commit (its R8, record-core R66); the stand-in below does exactly
   that through the real record-core's `afterCommit`, and each act is driven under a caller's transaction, for
   `staled` (R41), `dispose` (R21) and `divide` (R25). */
import test from "node:test";
import assert from "node:assert/strict";
import { world, V } from "./fixture.mjs";
import { word } from "../../../src/setup-words/index.mjs";
/** @import { Inquiry, ActRefusal } from "../../../src/inquiry/index.mjs" */
/** @import { RecordCore } from "../../../src/record-core/index.mjs" */

/** What `onRaised`'s listener is told. @typedef {{target: string, cause: string, since: string}} RaisedNotice */
/** reevaluation's answer as the stand-in builds it, its late failures named on it after the commit
 *  @typedef {{source: string, since: string, raised: {bundle_id: string, ord: number, target?: string}[], listeners_failed?: string[]}} LateAnswer */
/** the value the test reads next, which it requires to be there @template T @param {T | undefined | null} v @returns {T} */
const present = (v) => { assert.ok(v !== undefined && v !== null, "the value read is there"); return v; };
/** An act's answer the test reads as its acceptance; a refusal fails here, where the test's reads of it would not hold.
 *  @template {{ok: true}} A @param {A | ActRefusal} r @returns {A} */
const accepted = (r) => { if (r.ok !== true) assert.fail(`refused: ${JSON.stringify(r).slice(0, 300)}`); return r; };
/** What `act` answered, run inside a caller's transaction that itself answers `outcome` (null commits; a refusal rolls
 *  back). @template T @param {RecordCore} record @param {() => T} act @param {null | {ok: false, reason: string}} [outcome]
 *  @returns {T} */
function underTransaction(record, act, outcome = null) {
  /** @type {T[]} */
  const got = [];
  record.transact(() => { got.push(act()); return outcome; });
  for (const v of got) return v;
  return assert.fail("the act ran inside the transaction");
}

const A = "INFO-2026-0001-a", B = "INFO-2026-0002-b";
const Q1 = "INQ-2026-0001-q", Q2 = "INQ-2026-0002-r", C1 = "INQ-2026-0003-c", C2 = "INQ-2026-0004-d";

/* reevaluation's shape: the answer handed back at once, its failed listeners named on it only after the commit */
/** @param {{k: Inquiry, record: RecordCore}} w @param {string[]} [failing] */
function lateFailures(w, failing = ["intent"]) {
  /** @type {LateAnswer[]} */
  const answers = [];
  w.k.onRaised("reevaluation", (/** @type {RaisedNotice} */ { target, cause, since }) => {
    /** @type {LateAnswer} */
    const out = { source: cause, since, raised: [{ bundle_id: "DEP", ord: 0, target }] };
    answers.push(out);
    w.record.afterCommit(() => { out.listeners_failed = [...failing]; });
    return out;
  });
  return answers;
}

test("R42 R21 N422 dispose under a caller's transaction: listeners_failed written after the outermost commit reaches the reply", () => {
  const w = world(); w.inquiry(Q1); w.inquiry(Q2);
  const answers = lateFailures(w);
  w.select("h", [Q1, Q2]);
  /** @type {{has: boolean, keys: string[]} | undefined} */
  let during;
  const r = underTransaction(w.record, () => {
    const r = w.k.dispose({ handle: "h", to: "deferred", reason: "later", viewer: "admin", owner: "o", author: V("alice") });
    const reevaluation = present(accepted(r).reevaluation);
    during = { has: "listeners_failed" in reevaluation, keys: Object.keys(reevaluation) };
    return r;
  });
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 300));
  assert.equal(answers.length, 2);
  assert.deepEqual(during, { has: false, keys: ["source", "since", "raised"] }, "absent while none has failed");
  const reevaluation = present(r.reevaluation);
  assert.deepEqual(reevaluation.listeners_failed, ["intent"], "read after the commit, each module once");
  assert.ok(Object.keys(reevaluation).includes("listeners_failed"));
  assert.deepEqual(JSON.parse(JSON.stringify(reevaluation)),
    { source: "deferred", since: reevaluation.since, raised: [{ bundle_id: "DEP", ord: 0, target: Q1 }, { bundle_id: "DEP", ord: 0, target: Q2 }],
      listeners_failed: ["intent"] }, "the reply as it is sent");
});

test("R42 R25 N422 divide under a caller's transaction carries the late failures; a transaction that rolls back never names any", () => {
  const setup = () => {
    const w = world(); w.doc(A); w.doc(B);
    w.inquiry(Q1, { legs: [{ target: A }, { target: B }] });
    return w;
  };
  const div = (/** @type {{k: Inquiry}} */ w) => w.k.divide({ target: Q1, reason: "two questions", viewer: "admin", author: V("alice"),
    children: [{ id: C1, question: "First?", legs: [0] }, { id: C2, question: "Second?", legs: [1] }] });
  const w = setup(); lateFailures(w, ["intent", "queue"]);
  const r = underTransaction(w.record, () => div(w));
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 300));
  assert.deepEqual(present(r.reevaluation).listeners_failed, ["intent", "queue"]);
  /* rolled back: the held call is dropped (record-core R66), so the reply names no failure */
  const w2 = setup(); lateFailures(w2);
  const t = underTransaction(w2.record, () => div(w2), { ok: false, reason: "CALLER_ROLLED_BACK" });
  assert.equal(t.ok, true);
  assert.equal(present(t.reevaluation).listeners_failed, undefined);
  assert.equal("listeners_failed" in present(t.reevaluation), false);
});

test("R41 R42 N422 a re-read inside content's transaction carries failures written after it commits, beside a listener that threw", () => {
  const w = world(); const [cap] = w.doc(A);
  w.inquiry(Q1, { legs: [{ target: A }] }); w.inquiry(Q2, { legs: [{ target: A }] });
  const cid = present(w.row(`SELECT content_id FROM inquiry_basis WHERE bundle_id=?`, Q1)).content_id;
  w.k.onRaised("reevaluation", (/** @type {RaisedNotice} */ { target, cause, since }) => {
    if (target === Q2) throw new Error("boom");
    /** @type {LateAnswer} */
    const out = { source: cause, since, raised: [{ bundle_id: "DEP", ord: 0 }] };
    w.record.afterCommit(() => { out.listeners_failed = ["intent"]; });
    return out;
  });
  const r = underTransaction(w.record, () => w.k.staled({ capture_sha: cap, rows: [{ content_id: cid }] }));
  assert.deepEqual(present(r.reevaluation).listeners_failed, ["intent", "reevaluation"],
    "in the order the inquiries were told: the late failure read now, the throw named at once");
  /* outside any transaction the late write happens at once, and the reply reads the same */
  const s = w.k.staled({ capture_sha: cap, rows: [{ content_id: cid }] });
  assert.deepEqual(present(s.reevaluation).listeners_failed, ["intent", "reevaluation"]);
});

test("R42 N422 a listener answering only the dependents, or nothing registered: no listeners_failed, and the absence said", () => {
  const w = world(); w.inquiry(Q1); w.listen(); w.select("h", [Q1]);
  const r = w.k.dispose({ handle: "h", to: "deferred", reason: "later", viewer: "admin", owner: "o", author: V("alice") });
  assert.equal("listeners_failed" in present(accepted(r).reevaluation), false);
  const w2 = world(); w2.inquiry(Q1); w2.select("h", [Q1]);
  const t = w2.k.dispose({ handle: "h", to: "deferred", reason: "later", viewer: "admin", owner: "o", author: V("alice") });
  assert.equal(t.reevaluation, undefined); assert.equal(t.reevaluation_absent, word("inquiry.reevaluation_absent"));
});
