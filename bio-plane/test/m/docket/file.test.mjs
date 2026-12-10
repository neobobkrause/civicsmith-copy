/* docket: filing to the record (R1), the pressure mark (R2), a record entry taken back (R11), the contesting filing told
   to reevaluation (R13) and who may act (R18), at the module's interface. Every refusal is shown with its negative
   control: the same call with only that condition put right is accepted. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { seeded, world, file, V, MACHINE, CASE, SUBJECT, OTHER_SUBJECT, RESPONSE, OUTCOME, post, NOT_JOINED, notJoinedOk,
         filed, read, refused as refusal } from "./fixture.mjs";
import { DOCKET_CHECKS, FOUND_BY, PRESSURE_KINDS, docketOps } from "../../../src/docket/index.mjs";
/** @import { FileAnswer, PressureAnswer, FileArgs, PressureArgs, Marked, MarksAnswer, MarksPage, DocketRead, RecordView } from "../../../src/docket/index.mjs" */
/** @import { World } from "./fixture.mjs" */
/** An act's answer these tests check. @typedef {FileAnswer | PressureAnswer} Answer */

/** The row of DOCKET_CHECKS a code names; a code with no row fails the test.
 *  @param {string} code @returns {{readonly check: string, readonly where: string, readonly translation: string}} */
const rowFor = (code) => {
  const hit = Object.entries(DOCKET_CHECKS).find(([k]) => k === code);
  assert.ok(hit !== undefined, `${code} has a row`);
  return hit[1];
};
/** @param {Answer} r @param {string} code */
const rowOk = (r, code) => {
  assert.equal(r.ok, false, JSON.stringify(r).slice(0, 200));
  const f = refusal(r);
  assert.equal(f.reason, code);
  assert.equal(f.code, code);
  assert.equal(f.check, rowFor(code).check);
  assert.equal(f.translation, rowFor(code).translation);
};
/** A mark that was made; a refusal fails the test. @param {PressureAnswer} r @returns {Marked} */
const markedOk = (r) => { assert.ok(r.ok, JSON.stringify(r).slice(0, 300)); return r; };
/** A page of marks that was read; a refusal fails the test. @param {MarksAnswer} r @returns {MarksPage} */
const page = (r) => { assert.ok(r.ok, JSON.stringify(r).slice(0, 300)); return r; };
/** The one item of a list. @template T @param {T[]} xs @returns {T} */
const first = (xs) => { const [x] = xs; assert.ok(x !== undefined, "one item"); return x; };
/** A record entry on the member's read; one absent or public fails the test.
 *  @param {DocketRead} d @param {string | null} id @returns {RecordView} */
const recordOf = (d, id) => {
  const e = d.entries.find((x) => x.entry === id);
  assert.ok(e !== undefined && "contests" in e, `record entry ${id} on the read`);
  return e;
};
/** A URL carrying the control plane's stamps. @param {{author: string, viewer: string}} q @returns {URL} */
const url = (q) => new URL(`https://x/?${new URLSearchParams(q)}`);
/* Refused with nothing written anywhere; then the control, accepted. */
/** @param {World} w @param {() => Answer} bad @param {() => {ok: boolean}} good @param {string} code @param {string} [act] @returns {Answer} */
function refusedThenAccepted(w, bad, good, code, act = "docketfile") {
  const before = w.snapshot();
  const r = bad();
  if (code === "NO_SUCH_CASE") assert.equal(refusal(r).reason, code);
  else if (code === NOT_JOINED) notJoinedOk(r, act);
  else rowOk(r, code);
  assert.deepEqual(w.snapshot(), before, `${code}: nothing written`);
  const ok = good();
  assert.equal(ok.ok, true, `${code}'s control: ${JSON.stringify(ok).slice(0, 300)}`);
  return r;
}

test("R1 R18 a machine or AI credential, an operator token, an administrator's class or nobody is MACHINE_CANNOT_FILE_DOCKET", () => {
  const w = seeded();
  for (const who of [MACHINE, "class:daemon", "token:operator", "class:admin", "", null])
    refusedThenAccepted(w, () => file(w, { author: who, viewer: who }), () => file(w), "MACHINE_CANNOT_FILE_DOCKET");
});

test("R1 a case absent, with no ratified edition, or whose project the viewer does not see is NO_SUCH_CASE, one answer", () => {
  const w = seeded();
  w.st.sql.exec(`INSERT INTO cases (case_id, project_id, opened) VALUES ('CASE-2026-0202', ?, 't')`, w.P);   /* never ratified */
  /** @param {{readonly [field: string]: unknown}} r */
  const strip = ({ case: _c, ...x }) => x;
  const absent = file(w, { case: "CASE-2026-9999" });
  const unratified = file(w, { case: "CASE-2026-0202" });
  const unseen = file(w, {}, "dave");
  for (const a of [absent, unratified, unseen]) {
    const r = refusal(a);
    assert.equal(r.reason, "NO_SUCH_CASE");
    assert.equal(r.check, undefined, "NO_SUCH_CASE carries no row of this module (R22)");
    assert.deepEqual(strip(r), strip(absent), "the same answer for each");
  }
  refusedThenAccepted(w, () => file(w, {}, "dave"), () => file(w, {}, "bob"), "NO_SUCH_CASE");
});

test("R1 `author` not a joined participant of the project is membership's PROJECT_ACT_NOT_A_PARTICIPANT (K4557, K231)", () => {
  const w = seeded();
  /* carol is invited, sees the project in full, and has not joined: the arm itself, writing nothing; bob, joined, files */
  refusedThenAccepted(w, () => file(w, {}, "carol"), () => file(w, {}, "bob"), NOT_JOINED);
  /* a member who sees it as the viewer but files as a non-participant is refused the same */
  refusedThenAccepted(w, () => file(w, { author: V("carol"), viewer: V("bob") }), () => file(w), NOT_JOINED);
  refusedThenAccepted(w, () => file(w, { author: V("dave"), viewer: V("bob") }), () => file(w, {}, "alice"), NOT_JOINED);
});

/* K4557 (E9), the walker's case: a member invited to the project and not yet joined, through the real entry path (the ops
   map the control plane routes, the member's own session stamps). Seen red before the change: `docketpressure` marked for her
   (it asked no participation) and `docketfile` answered the module's own DOCKET_NOT_A_PARTICIPANT. */
test("R2 K4557 an invited member who has not joined cannot mark a record entry: membership's PROJECT_ACT_NOT_A_PARTICIPANT, nothing written", () => {
  const w = seeded();
  /** @param {string} who @param {string | null} entry @param {{kind: string, note?: string}} [pressure] @returns {PressureAnswer} */
  const as = (who, entry, pressure = { kind: "legal", note: "A letter from counsel." }) =>
    docketOps(w.docket, url({ author: V(who), viewer: V(who) }), { entry, pressure }).docketpressure();
  const e = filed(file(w)).entry;
  /* carol is invited, sees the project in full, has not joined; dave has no part in it and sees nothing of it */
  const before = w.snapshot();
  notJoinedOk(as("carol", e), "docketpressure");
  assert.deepEqual(w.snapshot(), before, "nothing written");
  assert.equal(page(w.docket.docketPressureMarks({})).marks.length, 0, "no mark reaches the plane's reads");
  assert.equal(refusal(as("dave", e)).reason, "NO_SUCH_DOCKET_ENTRY", "sight first: one who sees nothing is told nothing of it");
  /* the order: sight, then the joined test, then the entry's own conditions */
  notJoinedOk(as("carol", e, { kind: "rude" }), "docketpressure");
  assert.equal(refusal(as("carol", "DKT-2026-9999")).reason, "NO_SUCH_DOCKET_ENTRY", "an absent entry is answered before it");
  /* controls: bob, joined, marks; her refusal then stands over a marked entry as over an unmarked one */
  const ok = as("bob", e);
  assert.equal(ok.ok, true);
  notJoinedOk(as("carol", e), "docketpressure");
  /* the same member once she joins marks another entry; a member leaving still counts as joined, as membership R54 reads it */
  const e2 = filed(file(w)).entry, e3 = filed(file(w)).entry;
  w.join(w.P, "carol", "joined");
  assert.equal(as("carol", e2).ok, true);
  w.join(w.P, "carol", "leaving");
  assert.equal(as("carol", e3).ok, true);
});

test("R1 K4557 docketfile by an invited member answers membership's code, through the ops map, one code for the one condition (K231)", () => {
  const w = seeded();
  /** @param {string} who @returns {FileAnswer} */
  const as = (who) => docketOps(w.docket, url({ author: V(who), viewer: V(who) }),
    { case: CASE, edition: 1, kind: "response", from: { kind: "subject", entity: SUBJECT }, capture: w.cap.sha, proposed: "both",
      reason: "The subject's reply to edition 1." }).docketfile();
  const before = w.snapshot();
  notJoinedOk(as("carol"), "docketfile");
  assert.deepEqual(w.snapshot(), before, "nothing written");
  assert.equal(as("bob").ok, true, "control: a joined member files");
  w.join(w.P, "carol", "joined");
  assert.equal(as("carol").ok, true, "control: she files once she has joined");
});

test("R1 the form checks, each refused with nothing written, each with its control", () => {
  const w = seeded();
  refusedThenAccepted(w, () => file(w, { edition: 2 }), () => file(w, { edition: 1 }), "DOCKET_NO_EDITION");
  for (const edition of [null, "one", 0, 1.5]) rowOk(file(w, { edition }), "DOCKET_NO_EDITION");
  for (const from of [null, "nobody", {}, { kind: "press" }])
    refusedThenAccepted(w, () => file(w, { from }), () => file(w), "DOCKET_NOT_ATTRIBUTED");
  refusedThenAccepted(w, () => file(w, { from: { kind: "subject", entity: OTHER_SUBJECT } }), () => file(w), "DOCKET_NOT_THE_SUBJECT");
  rowOk(file(w, { from: { kind: "subject" } }), "DOCKET_NOT_THE_SUBJECT");
  refusedThenAccepted(w, () => file(w, { from: { kind: "holder", grant: 1 } }), () => file(w), "DOCKET_NO_STANDING");
  for (const name of ["", "   ", "x".repeat(201), "two\nlines", null])
    rowOk(file(w, { kind: "reaction", from: { kind: "other", name } }), "DOCKET_NOT_ATTRIBUTED");
  assert.equal(file(w, { kind: "reaction", from: { kind: "other", name: "x".repeat(200) } }).ok, true, "a name at the bound");
  refusedThenAccepted(w, () => file(w, { capture: "f".repeat(64) }), () => file(w), "DOCKET_NO_CAPTURE");
  const unlocated = w.capture("unlocated", { held: false });
  refusedThenAccepted(w, () => file(w, { capture: unlocated.sha }), () => file(w, { capture: w.cap.sha }), "DOCKET_NO_CAPTURE");
  rowOk(file(w, { capture: "not-a-sha" }), "DOCKET_NO_CAPTURE");
  refusedThenAccepted(w, () => file(w, { kind: "rumour" }), () => file(w, { kind: "statement" }), "DOCKET_KIND_UNKNOWN");
  /* the kind fits who it is from: a response or a statement from the subject or a holder, a reaction from anyone else,
     an outcome from anyone */
  rowOk(file(w, { kind: "reaction" }), "DOCKET_KIND_UNKNOWN");
  rowOk(file(w, { kind: "response", from: { kind: "other", name: "A columnist" } }), "DOCKET_KIND_UNKNOWN");
  rowOk(file(w, { kind: "statement", from: { kind: "other", name: "A columnist" } }), "DOCKET_KIND_UNKNOWN");
  assert.equal(file(w, { ...OUTCOME, from: { kind: "other", name: "The council" } }).ok, true);
  assert.equal(file(w, OUTCOME).ok, true);
  for (const x of [{ proposed: "maybe" }, { proposed: null }, { reason: "" }, { reason: "  " }, { reason: "r".repeat(2001) }, { reason: null }])
    refusedThenAccepted(w, () => file(w, x), () => file(w, { proposed: "record", reason: "r".repeat(2000) }), "DOCKET_NO_REASON");
  for (const proposed of ["record", "public", "both"]) assert.equal(file(w, { proposed }).ok, true);
});

test("R1 refusals come in R1's order: a call breaking several conditions is answered by the earliest", () => {
  const w = seeded();
  const all = { edition: 9, from: null, capture: "x", kind: "rumour", proposed: "maybe", reason: "" };
  rowOk(file(w, { ...all, author: MACHINE, viewer: MACHINE }), "MACHINE_CANNOT_FILE_DOCKET");
  assert.equal(refusal(file(w, { ...all, case: "CASE-2026-9999" })).reason, "NO_SUCH_CASE");
  notJoinedOk(file(w, { ...all, author: V("dave"), viewer: V("bob") }), "docketfile");
  /** @type {[string, FileArgs][]} */
  const steps = [["DOCKET_NO_EDITION", { edition: 1 }], ["DOCKET_NOT_ATTRIBUTED", { from: { kind: "subject", entity: OTHER_SUBJECT } }],
                 ["DOCKET_NOT_THE_SUBJECT", { from: { kind: "subject", entity: SUBJECT } }], ["DOCKET_NO_CAPTURE", { capture: w.cap.sha }],
                 ["DOCKET_KIND_UNKNOWN", { kind: "response" }], ["DOCKET_NO_REASON", { proposed: "both", reason: "why" }]];
  /** @type {FileArgs} */
  let x = { ...all };
  for (const [code, fix] of steps) { rowOk(file(w, x), code); x = { ...x, ...fix }; }
  assert.equal(file(w, x).ok, true);
});

test("R1 the entry is recorded with its instant, author, from, capture, proposal, reason, contests and found_by", () => {
  const w = seeded();
  const pasted = filed(file(w, { contests: true }));
  const watched = filed(file(w, { kind: "statement", capture: w.swept.sha, contests: "false" }));
  assert.equal(pasted.ok, true);
  assert.equal(pasted.found_by, "paste");
  assert.equal(watched.found_by, "watch", "a capture its register filed with a sweep origin (acquisition R21) is found by a watch");
  assert.ok(FOUND_BY.includes(pasted.found_by) && FOUND_BY.includes(watched.found_by));
  assert.match(String(pasted.entry), /^DKT-2026-\d{4}$/);
  assert.equal(pasted.filed_at, "2026-10-01T12:00:00Z");
  const d = read(w.docket.docketOf({ case: CASE, viewer: V("alice") }));
  /** @param {string | null} id */
  const rec = (id) => recordOf(d, id);
  assert.deepEqual({ ...rec(pasted.entry), prompts: undefined }, {
    shelf: "record", at: "2026-10-01T12:00:00Z", entry: pasted.entry, edition: 1, kind: "response",
    from: { kind: "subject", entity: SUBJECT }, capture: w.cap.sha, proposed: "both", reason: RESPONSE(w).reason,
    found_by: "paste", contests: true, answers: null, author: "bob", filed_at: "2026-10-01T12:00:00Z", state: "pending",
    pressure: null, prompts: undefined });
  assert.equal(rec(watched.entry).contests, false, "contests is true only when the member says so");
  assert.equal(rec(watched.entry).found_by, "watch");
});

test("R13 a contesting filing is told to reevaluation once, after it commits; a throw there never undoes it", () => {
  const w = seeded();
  const plain = file(w);
  assert.equal(w.reeval.acted.length, 0, "a filing that does not contest tells nothing");
  const c = filed(file(w, { contests: true }));
  assert.deepEqual(w.reeval.acted, [{ kind: "contested", case: CASE, entry: c.entry }]);
  /* told after the commit: the entry is already readable through the registration when docketActed runs */
  const reg = first(w.reeval.registrations).fns;
  assert.deepEqual(reg.contested({}).contested.map((x) => x.entry), [c.entry]);
  w.reeval.throws = true;
  const thrown = filed(file(w, { contests: true }));
  assert.equal(thrown.ok, true, "a throw in reevaluation never refuses the filing");
  assert.equal(w.reeval.acted.length, 2);
  assert.ok(read(w.docket.docketOf({ case: CASE, viewer: V("bob") })).entries.some((e) => e.entry === thrown.entry), "nor undoes it");
  assert.ok(plain.ok);
});

test("R2 a pressure mark: refusals in order, each writing nothing; appended once, never rewriting the entry", () => {
  const w = seeded();
  const e = filed(file(w)).entry;
  /** @param {PressureArgs} [x] @param {string} [who] @returns {PressureAnswer} */
  const mark = (x = {}, who = "bob") => w.docket.docketPressure({ entry: e, pressure: { kind: "legal", note: "A letter from counsel." },
                                                                author: V(who), viewer: V(who), ...x });
  for (const who of [MACHINE, "token:operator", null])
    refusedThenAccepted(w, () => mark({ author: who, viewer: who }), () => ({ ok: true }), "MACHINE_CANNOT_MARK_DOCKET_PRESSURE");
  /* N526 (DEC-49, one code one row): the refusal is this module's own code and row, never action-grammar's
     `MACHINE_CANNOT_MARK_PRESSURE` (C-117.14, `actions`' own), which no row here holds */
  const machine = refusal(mark({ author: MACHINE, viewer: MACHINE }));
  assert.deepEqual([machine.reason, machine.code, machine.check], ["MACHINE_CANNOT_MARK_DOCKET_PRESSURE", "MACHINE_CANNOT_MARK_DOCKET_PRESSURE", "C-129.10"]);
  assert.equal(Object.hasOwn(DOCKET_CHECKS, "MACHINE_CANNOT_MARK_PRESSURE"), false, "action-grammar's code has no row here");
  assert.ok(!Object.values(DOCKET_CHECKS).some((r) => r.check === "C-117.14"), "nor its check");
  /** @param {{readonly [field: string]: unknown}} r */
  const strip = ({ entry: _e, ...x }) => x;
  const absent = mark({ entry: "DKT-2026-9999" });
  const unseen = mark({}, "dave");
  rowOk(absent, "NO_SUCH_DOCKET_ENTRY");
  rowOk(unseen, "NO_SUCH_DOCKET_ENTRY");
  assert.deepEqual(strip(absent), strip(unseen), "absent and unseen answer alike");
  for (const pressure of [null, { kind: "rude" }, { kind: "legal", note: "n".repeat(501) }, "legal"])
    refusedThenAccepted(w, () => mark({ pressure }), () => ({ ok: true }), "DOCKET_PRESSURE_REFUSED");
  const before = w.rows(`SELECT * FROM docket_record`);
  const ok = markedOk(mark({ pressure: { kind: "retaliation", note: "n".repeat(500) } }));
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.pressure, { kind: "retaliation", note: "n".repeat(500), at: "2026-10-01T12:00:00Z" });
  assert.deepEqual(w.rows(`SELECT * FROM docket_record`), before, "the entry itself is never rewritten");
  refusedThenAccepted(w, () => mark(), () => ({ ok: true }), "DOCKET_PRESSURE_MARKED");
  /* N533 (K1331, DEC-49): both are this module's own codes and rows, C-129.12 and C-129.13, never action-grammar's
     `PRESSURE_MARKED` (C-117.17) or `PRESSURE_REFUSED` (C-117.15), which no row here holds */
  const marked = refusal(mark()), refused = refusal(mark({ pressure: { kind: "rude" } }));
  assert.deepEqual([marked.reason, marked.code, marked.check], ["DOCKET_PRESSURE_MARKED", "DOCKET_PRESSURE_MARKED", "C-129.12"]);
  assert.deepEqual([refused.reason, refused.code, refused.check], ["DOCKET_PRESSURE_MARKED", "DOCKET_PRESSURE_MARKED", "C-129.12"],
                   "R2's order: an entry already marked is answered before the kind is read");
  const fresh = filed(file(w)).entry;
  const bad = refusal(w.docket.docketPressure({ entry: fresh, pressure: { kind: "rude" }, author: V("bob"), viewer: V("bob") }));
  assert.deepEqual([bad.reason, bad.code, bad.check], ["DOCKET_PRESSURE_REFUSED", "DOCKET_PRESSURE_REFUSED", "C-129.13"]);
  for (const code of ["PRESSURE_MARKED", "PRESSURE_REFUSED"]) assert.equal(Object.hasOwn(DOCKET_CHECKS, code), false, `${code} has no row here`);
  assert.ok(!Object.values(DOCKET_CHECKS).some((r) => ["C-117.15", "C-117.17"].includes(r.check)), "nor their checks");
  for (const kind of PRESSURE_KINDS) assert.equal(w.docket.docketPressure({ entry: filed(file(w)).entry, pressure: { kind }, author: V("alice"), viewer: V("alice") }).ok, true);
  const d = read(w.docket.docketOf({ case: CASE, viewer: V("bob") }));
  assert.deepEqual(recordOf(d, e).pressure, { ...ok.pressure, by: { member: "bob", handle: "h_bob" } }, "R30: and who made it");
});

test("R11 a record entry is taken back by a later record act with a reason, and reads taken-back; nothing is deleted", () => {
  const w = seeded();
  const e = filed(file(w)).entry;
  /** @param {FileArgs} [x] @param {string} [who] @returns {FileAnswer} */
  const back = (x = {}, who = "bob") => w.docket.docketFile({ case: CASE, takesBack: e, reason: "Filed against the wrong case.",
                                                             author: V(who), viewer: V(who), ...x });
  rowOk(back({ author: MACHINE, viewer: MACHINE }), "MACHINE_CANNOT_FILE_DOCKET");
  assert.equal(refusal(back({}, "dave")).reason, "NO_SUCH_CASE");
  notJoinedOk(back({ author: V("dave"), viewer: V("bob") }), "docketfile");
  refusedThenAccepted(w, () => back({ takesBack: "DKT-2026-9999" }), () => ({ ok: true }), "NO_SUCH_DOCKET_ENTRY");
  for (const reason of ["", null, "r".repeat(2001)]) refusedThenAccepted(w, () => back({ reason }), () => ({ ok: true }), "DOCKET_NO_REASON");
  const r = back();
  assert.equal(r.ok, true);
  assert.equal("state" in r ? r.state : undefined, "taken-back");
  refusedThenAccepted(w, () => back(), () => ({ ok: true }), "DOCKET_ENTRY_SETTLED");
  const d = read(w.docket.docketOf({ case: CASE, viewer: V("alice") }));
  const x = recordOf(d, e);
  assert.equal(x.state, "taken-back");
  assert.deepEqual(x.taken_back, { reason: "Filed against the wrong case.", at: "2026-10-01T12:00:00Z" });
  assert.equal(w.count("docket_record"), 1, "the entry stays");
});

test("R11 a placed record entry is taken back only in public; one taken back is not contested any more (R13)", async () => {
  const w = seeded();
  const f = filed(file(w, { contests: true }));
  await post(w, { kind: "response", entry: f.entry });
  rowOk(w.docket.docketFile({ case: CASE, takesBack: f.entry, reason: "r", author: V("bob"), viewer: V("bob") }), "DOCKET_ENTRY_SETTLED");
  const g = filed(file(w, { contests: true }));
  const reg = first(w.reeval.registrations).fns;
  assert.deepEqual(reg.contested({}).contested.map((x) => x.entry).sort(), [f.entry, g.entry].sort());
  w.docket.docketFile({ case: CASE, takesBack: g.entry, reason: "Withdrawn by the member.", author: V("bob"), viewer: V("bob") });
  assert.deepEqual(reg.contested({}).contested.map((x) => x.entry), [f.entry]);
});

test("R18 only a member files: no machine, AI run, operator token or administrator's class files, marks or takes back", () => {
  const w = seeded();
  const e = filed(file(w)).entry;
  for (const who of [MACHINE, "class:daemon", "token:operator", "class:admin", "ai:run-1"]) {
    const f = file(w, { author: who, viewer: V("bob") });
    assert.equal(f.ok, false);
    assert.equal(refusal(f).reason, "MACHINE_CANNOT_FILE_DOCKET", `${who} files nothing`);
    assert.equal(refusal(w.docket.docketPressure({ entry: e, pressure: { kind: "other" }, author: who, viewer: V("bob") })).reason,
                 "MACHINE_CANNOT_MARK_DOCKET_PRESSURE");
    assert.equal(refusal(w.docket.docketFile({ case: CASE, takesBack: e, reason: "r", author: who, viewer: V("bob") })).reason,
                 "MACHINE_CANNOT_FILE_DOCKET");
  }
  assert.equal(w.count("docket_record"), 1);
  assert.equal(w.count("docket_marks"), 0);
  /* a world with no group slug still files to the record: the slug is a public entry's (R4) */
  const bare = world({ slug: null });
  for (const m of ["alice", "bob"]) bare.member(m);
  const P = bare.project("budget", "alice");
  bare.subjects.set("INQ-2026-0001-x", SUBJECT);
  bare.publish(P, CASE, 1, [{ id: "INQ-2026-0001-x", role: "load_bearing" }]);
  const cap = bare.capture("reply");
  /* `file(bare, {}, "alice")` written out: this world is not the seeded one `file` takes */
  assert.equal(bare.docket.docketFile({ case: CASE, edition: 1, kind: "response", from: { kind: "subject", entity: SUBJECT }, capture: cap.sha,
                                         proposed: "both", reason: "The subject's reply to edition 1.", author: V("alice"), viewer: V("alice") }).ok, true);
});
