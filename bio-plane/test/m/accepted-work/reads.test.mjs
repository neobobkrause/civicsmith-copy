/* accepted-work: the three reads (R2). */
import test from "node:test";
import assert from "node:assert/strict";
import { world, obj, list, importer, REF, REF2, ALICE, NOW } from "./fixture.mjs";
import { ACCEPTED_WORK_ABSENT, isAcceptedWorkAbsent, isAcceptedWorkUnreadable } from "../../../src/accepted-work/index.mjs";

/** The four reads, by name. @typedef {"acceptedFinding" | "openFlagsOn" | "acceptanceWithdrawals" | "publisherMoves"} ReadName */
/** @type {ReadName[]} */
const NAMES = ["acceptedFinding", "openFlagsOn", "acceptanceWithdrawals", "publisherMoves"];
/** @type {[ReadName, Record<string, unknown>][]} */
const READS = [
  ["acceptedFinding", { ref: REF, edition: 1, viewer: ALICE }],
  ["openFlagsOn", { ref: REF, edition: 1, viewer: ALICE }],
  ["acceptanceWithdrawals", { after: null, limit: 10 }],
  ["publisherMoves", { after: null, limit: 10 }],
];

test("R2 each read (publisherMoves among them) answers the registered function's answer, unchanged: the finding with its pair and acceptance (or null), the open flags, the withdrawals page", () => {
  const w = world();
  w.source.publish(REF, 1, { pair: { evidence: "A", inference: "C" } });
  w.source.accept(REF, 1);
  w.source.publish(REF, 2);
  w.source.flags.push({ ref: REF, edition: 1, flag: "F1", finding: "INQ-2026-0007-found", issue: "a date is wrong", at: NOW });
  const f = obj(w.aw.acceptedFinding({ ref: REF, edition: 1, viewer: ALICE }));
  assert.deepEqual(f, w.source.fns.finding({ ref: REF, edition: 1, viewer: ALICE }));
  assert.deepEqual(f.pair, { evidence: "A", inference: "C" }, "the pair as the edition publishes it");
  assert.equal(obj(w.aw.acceptedFinding({ ref: REF, edition: 2, viewer: ALICE })).acceptance, null, "held, not accepted");
  assert.equal(w.aw.acceptedFinding({ ref: REF, edition: 3, viewer: ALICE }), null, "not held at that edition");
  assert.equal(w.aw.acceptedFinding({ ref: REF2, edition: 1, viewer: ALICE }), null, "not held at all");
  w.source.hidden.add("member:mallory");
  assert.equal(w.aw.acceptedFinding({ ref: REF, edition: 1, viewer: "member:mallory" }), null, "a viewer who may not see it");
  assert.deepEqual(w.aw.openFlagsOn({ ref: REF, edition: 1, viewer: ALICE }),
    { flags: [{ flag: "F1", finding: "INQ-2026-0007-found", issue: "a date is wrong", at: NOW }], complete: true });
  assert.deepEqual(w.aw.openFlagsOn({ ref: REF, edition: 2, viewer: ALICE }), { flags: [], complete: true });
  w.source.withdraw(REF, 1); w.source.withdraw(REF2, 1);
  const p1 = obj(w.aw.acceptanceWithdrawals({ limit: 1 }));
  assert.equal(list(p1.withdrawals).length, 1);
  assert.equal(obj(list(p1.withdrawals)[0]).withdrawal, "W1");
  assert.equal(p1.cursor, "W1");
  const p2 = obj(w.aw.acceptanceWithdrawals({ after: p1.cursor, limit: 1 }));
  assert.deepEqual(list(p2.withdrawals).map((x) => obj(x).withdrawal), ["W2"]);
  assert.equal(p2.cursor, null);
  /* any answer the registered function gives is the read's answer, as given */
  const odd = { anything: [1, 2] };
  const w2 = world({ register: false });
  const s = importer();
  w2.aw.registerAcceptedWork("case-import", { finding: () => odd, openFlags: () => odd, withdrawals: () => odd,
                                              moves: () => odd });
  for (const [name, args] of READS) assert.equal(w2.aw[name](args), odd, name);
});

test("R2 with none registered each read answers {absent: true}, stated as accepted_work_absent, and never throws", () => {
  const w = world({ register: false });
  for (const [name, args] of READS) {
    const a = obj(w.aw[name](args));
    assert.equal(a.absent, true, name);
    assert.equal(a.reason, ACCEPTED_WORK_ABSENT, name);
    assert.equal(ACCEPTED_WORK_ABSENT, "accepted_work_absent");
    assert.equal(typeof a.detail, "string");
    assert.equal(a.ok, undefined, "a read is not a refusal");
  }
  for (const name of NAMES) {
    assert.equal(obj(w.aw[name]()).absent, true, `${name} with no arguments`);
    assert.equal(obj(w.aw[name](undefined)).absent, true);
  }
});

test("R2 when the registered function throws (or answers a promise, which no synchronous reader could wait for) each read answers {unreadable: true}, never throws and never carries the stack", async () => {
  const w = world();
  w.source.throws = "the import table is locked";
  for (const [name, args] of READS) {
    const a = obj(w.aw[name](args));
    assert.equal(a.unreadable, true, name);
    assert.ok(!("stack" in a));
    assert.ok(String(a.detail).includes("the import table is locked"));
  }
  const w2 = world({ register: false });
  w2.aw.registerAcceptedWork("case-import", { finding: () => { throw "a string"; }, openFlags: () => { throw null; },
    withdrawals: () => { throw new Error("x".repeat(5000)); }, moves: () => { throw undefined; } });
  for (const [name, args] of READS) {
    const a = obj(w2.aw[name](args));
    assert.equal(a.unreadable, true, name);
    assert.ok(String(a.detail).length < 400, "the detail is bounded");
  }
  const w3 = world({ register: false });
  const later = () => Promise.reject(new Error("later"));
  w3.aw.registerAcceptedWork("case-import", { finding: later, openFlags: later, withdrawals: later, moves: later });
  for (const [name, args] of READS) assert.equal(obj(w3.aw[name](args)).unreadable, true, name);
  /** @type {Promise<void>} */
  const tick = new Promise((r) => setImmediate(r));
  await tick;   // no unhandled rejection is left behind
});

test("R2 none of the reads writes: the database is byte-for-byte the same after every read, registered or not", () => {
  const w = world();
  w.source.publish(REF, 1); w.source.accept(REF, 1); w.source.withdraw(REF, 1); w.source.move(REF, "edition", 2);
  const dump = () => JSON.stringify(w.tables().map((t) => [t, w.st.rows(`SELECT * FROM "${t}"`)]));
  const before = dump();
  for (const [name, args] of READS) w.aw[name](args);
  w.aw.acceptedLegRefusals({ legs: [{ target: REF, target_edition: 1 }], viewer: ALICE });
  assert.equal(dump(), before);
});

test("R2 a read handed arguments that cannot be read answers, never throws: absent with none registered, else unreadable", () => {
  const hostile = { get ref() { throw new Error("boom"); }, get after() { throw new Error("boom"); } };
  const w = world(), bare = world({ register: false });
  for (const name of NAMES) {
    for (const args of [null, 7, "x", []]) assert.doesNotThrow(() => w.aw[name](args));
    assert.equal(obj(w.aw[name](hostile)).unreadable, true, name);
    assert.equal(obj(bare.aw[name](hostile)).absent, true, name);
  }
  assert.equal(w.source.calls.length, 4 * 4, "only readable arguments reached the registered functions");
});

test("R2 a reader tells the absent and the unreadable answers from the registered function's own by the module's two checks: each holds of its own answer from every read, and of no other", () => {
  const bare = world({ register: false });
  const w = world();
  w.source.publish(REF, 1); w.source.accept(REF, 1);
  const broken = world();
  broken.source.throws = "the import table is locked";
  for (const [name, args] of READS) {
    const absent = bare.aw[name](args), unread = broken.aw[name](args), given = w.aw[name](args);
    assert.equal(isAcceptedWorkAbsent(absent), true, `${name} absent`);
    assert.equal(isAcceptedWorkUnreadable(absent), false, `${name} absent is not unreadable`);
    assert.equal(isAcceptedWorkUnreadable(unread), true, `${name} unreadable`);
    assert.equal(isAcceptedWorkAbsent(unread), false, `${name} unreadable is not absent`);
    assert.equal(isAcceptedWorkAbsent(given), false, `${name} the registered answer is not absent`);
    assert.equal(isAcceptedWorkUnreadable(given), false, `${name} the registered answer is not unreadable`);
  }
  /* bounds: a value that only looks like one, or no object at all, is neither */
  for (const v of [null, undefined, 0, "accepted_work_absent", [], {}, { absent: true }, { absent: "true", reason: ACCEPTED_WORK_ABSENT, detail: "" },
                   { unreadable: true, reason: ACCEPTED_WORK_ABSENT, detail: "" }, { absent: true, reason: ACCEPTED_WORK_ABSENT }]) {
    assert.equal(isAcceptedWorkAbsent(v), false, JSON.stringify(v) ?? String(v));
    assert.equal(isAcceptedWorkUnreadable(v), false, JSON.stringify(v) ?? String(v));
  }
  assert.equal(isAcceptedWorkAbsent({ absent: true, reason: ACCEPTED_WORK_ABSENT, detail: "" }), true);
  assert.equal(isAcceptedWorkUnreadable({ unreadable: true, reason: "accepted_work_unreadable", detail: "" }), true);
});
