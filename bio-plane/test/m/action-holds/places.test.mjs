/* action-holds' T45 requirements at their interface (N858 D10; Actions D10; `BIO_Action_v0_2.md` §4 rules 1, 10, 12):
   R2's places (an action, an entry of one, a project, or a case naming its project) and `from` (a pressure mark, a
   pressure record, a docket `legal` mark, a counsel matter); R11 the hold notice a member sent, recording nothing of any
   member's receipt or compliance; R12 pressure recorded outside any action, creating none, and `pressureFor`; R13 the
   machine fence over every act, the tables and their purge. Each refusal with its control (K874). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, V, MACHINE, received, accepted, present } from "./fixture.mjs";
import * as holds from "../../../src/action-holds/index.mjs";
import { noSuchProject } from "../../../src/membership/index.mjs";
import { correspondEntryRefusal } from "../../../src/action-records/index.mjs";
import { docketEntryRead } from "../docket/fixtures.mjs";

const A = "ACTN-2026-0001-a", B = "ACTN-2026-0002-b", I = "INFO-2026-0001-d";
const ALICE = V("alice"), BOB = V("bob"), CAROL = V("carol");
const ABSENT = "PROJ-2026-0404-absent";
const NO_ENTRY = docketEntryRead().absent;
const MARK_CODES = { machine: "MACHINE_CANNOT_MARK_PRESSURE", shape: "PRESSURE_REFUSED" };
/** @import { HoldAnswer, HoldStated, HoldReleased, HoldPreview, HoldsOfAnswer, HoldsRefusal, HoldNoticeAnswer, HoldNoticeRecorded,
 *    PressureRecordAnswer, PressureRecorded } from "../../../src/action-holds/index.mjs" */
/** @import { Row } from "../../../src/record-core/index.mjs" */

/** A hold act's answer that is not a refusal; a refusal fails the test (its hold was read). @param {HoldAnswer} r
 *  @returns {HoldStated | HoldReleased | HoldPreview} */
const answered = (r) => { if (!r.ok) assert.fail(`refused: ${JSON.stringify(r)}`); return r; };
/** `holdsOf`'s answer at a place; a refusal fails the test (its statements were read). @param {HoldsRefusal | HoldsOfAnswer} r
 *  @returns {HoldsOfAnswer} */
const holdsAt = (r) => { if (!r.ok) assert.fail(`refused: ${JSON.stringify(r)}`); return r; };
/** A pressure record written; a refusal fails the test (its name was read). @param {PressureRecordAnswer} r @returns {PressureRecorded} */
const recorded = (r) => { if (!r.ok) assert.fail(`refused: ${JSON.stringify(r)}`); return r; };
/** A hold notice recorded; a refusal fails the test (its place in the record was read). @param {HoldNoticeAnswer} r
 *  @returns {HoldNoticeRecorded} */
const noticed = (r) => { if (!r.ok) assert.fail(`refused: ${JSON.stringify(r)}`); return r; };
/** The reason an answer gives, none where it gives none. @param {object} r */
const reasonOf = (r) => ("reason" in r ? r.reason : undefined);
/** A refusal's catalogue code, none where the answer carries none. @param {object} r */
const codeOf = (r) => ("code" in r ? r.code : undefined);
/** A refusal's catalogue check, none where the answer carries none. @param {object} r */
const checkOf = (r) => ("check" in r ? r.check : undefined);
/** A refusal's catalogue translation, none where the answer carries none. @param {HoldAnswer} r */
const translationOf = (r) => ("translation" in r ? r.translation : undefined);
/** What prompted a hold statement, none where the answer states none. @param {HoldAnswer} r */
const fromOf = (r) => ("from" in r ? r.from : undefined);
/** The project an answer names, none where it names none. @param {object} r */
const projectOf = (r) => ("project" in r ? r.project : undefined);
/** The case an answer names, none where it names none. @param {object} r */
const caseOf = (r) => ("case" in r ? r.case : undefined);
/** A refusal's detail, none where the answer carries none. @param {object} r */
const detailOf = (r) => ("detail" in r ? r.detail : undefined);
/** The projects a hold statement covers, none where the answer states none. @param {object} r */
const projectsOf = (r) => ("projects" in r ? r.projects : undefined);
/** The projects a release restarted, none where the answer states none. @param {object} r */
const restartedOf = (r) => ("restarted" in r ? r.restarted : undefined);
/** The artifact a record is held as, none where it is held as an account. @param {object} r */
const shaOf = (r) => ("artifact_sha" in r ? r.artifact_sha : undefined);

/* P alice's hidden project, D alice's discoverable one, Q carol's hidden one; A in P with two received entries (the
   first marked legal), B in no project with one; a case CASE-1 owned by P and CASE-3 by Q (publication's `cases`, its
   R40 read contract). */
function ground() {
  const w = world();
  const P = w.project("alice"), D = w.project("alice", "discoverable"), Q = w.project("carol");
  w.action(A, [`project: ${P}`, ...received(2)]);
  w.action(B, received(1));
  w.mark(A, 0, "legal");
  w.st.db.exec(`CREATE TABLE IF NOT EXISTS cases (case_id TEXT PRIMARY KEY, project_id TEXT NOT NULL, opened TEXT NOT NULL)`);
  w.st.db.exec(`INSERT INTO cases VALUES ('CASE-2026-0001', '${P}', 't'), ('CASE-2026-0003', '${Q}', 't')`);
  /** @param {object} x */
  const H = (x) => w.h.actionHold({ hold: "in_place", reason: "preserving", viewer: ALICE, author: ALICE, ...x });
  return { w, P, D, Q, H };
}
/** The rows in table `t`. @param {{rows: (q: string) => Row[]}} w @param {string} t */
const count = (w, t) => {
  const [row] = w.rows(`SELECT COUNT(*) AS n FROM ${t}`);
  if (!row) assert.fail(`no count of ${t}`);
  return row.n;
};

test("R2 places: an action, an entry of one, a project or a case's project, each its own place with its own hold; exactly one place, else HOLD_PLACE_REFUSED after NO_TARGET; a hold on an action with no pressure mark lands", () => {
  const { w, P, D, Q, H } = ground();
  /* NO_TARGET when nothing names a place; HOLD_PLACE_REFUSED after it, for two places or a position with no action */
  const none = H({});
  assert.equal(reasonOf(none), "NO_TARGET");
  assert.equal(reasonOf(H({ hold: "kept", target: "", project: "" })), "NO_TARGET", "NO_TARGET before HOLD_REFUSED");
  for (const x of [{ target: A, project: P }, { target: A, case: "CASE-2026-0001" }, { project: P, case: "CASE-2026-0001" },
                   { target: A, ord: 0, project: P }, { project: P, ord: 0 }, { case: "CASE-2026-0001", ord: 1 }])
    assert.equal(reasonOf(H({ ...x, hold: "kept" })), "HOLD_PLACE_REFUSED", `${JSON.stringify(x)}: before HOLD_REFUSED`);
  const two = H({ target: A, project: P });
  assert.deepEqual([codeOf(two), checkOf(two)], ["HOLD_PLACE_REFUSED", "C-149.8"]);
  assert.equal(count(w, "action_holds"), 0, "no refusal writes");
  /* the control: a hold on an action with no pressure mark lands, at the whole action */
  const whole = H({ target: B });
  assert.deepEqual(whole, { ok: true, target: B, ord: null, hold: "in_place", reason: "preserving", by: ALICE,
                            at: "2026-09-28T12:00:00Z", projects: [] });
  /* an entry with no mark, the whole action, a project, a case: four places, each with its own hold */
  assert.deepEqual(projectsOf(H({ target: A, ord: 1 })), [P], "an entry's hold covers its action's project");
  assert.deepEqual(projectsOf(H({ target: A })), [P], "so does the whole action's");
  const proj = H({ project: D, projects: [P] });
  assert.deepEqual([proj.ok, projectOf(proj), projectsOf(proj), "target" in proj], [true, D, [D, P].sort(), false]);
  const viaCase = H({ case: "CASE-2026-0001" });
  assert.deepEqual([viaCase.ok, projectOf(viaCase), caseOf(viaCase), projectsOf(viaCase)], [true, P, "CASE-2026-0001", [P]]);
  assert.deepEqual(holdsAt(w.h.holdsOf({ project: P, viewer: ALICE })).holds.map((h) => h.seq), [1], "the case's hold is its project's place");
  /* each place's latest statement is its own: releasing the whole action leaves its entry's hold in place */
  assert.equal(w.h.actionHoldRelease({ target: A, reason: "done", viewer: ALICE, author: ALICE }).ok, true);
  assert.deepEqual([holdsAt(w.h.holdsOf({ target: A, viewer: ALICE })).hold, holdsAt(w.h.holdsOf({ target: A, ord: 1, viewer: ALICE })).hold],
    ["released", "in_place"]);
  const held = w.h.projectHolds({ projects: [P, D], viewer: ALICE });
  accepted(held);
  assert.deepEqual(held.projects.map((p) => p.held), [true, true]);
  /* a project place the author may not name is refused as a named project is; a case likewise, as an absent project */
  assert.deepEqual([reasonOf(H({ project: Q })), reasonOf(H({ project: ABSENT })), reasonOf(H({ project: "not-a-project" }))],
    ["NO_SUCH_PROJECT", "NO_SUCH_PROJECT", "NO_SUCH_PROJECT"]);
  const bobs = w.h.actionHold({ project: D, hold: "in_place", reason: "x", viewer: BOB, author: BOB });
  assert.deepEqual([reasonOf(bobs), checkOf(bobs)], ["PROJECT_SEEN_NOT_A_PARTICIPANT", "C-70.1"]);
  const hiddenCase = H({ case: "CASE-2026-0003" }), absentCase = H({ case: "CASE-2026-0404" });
  assert.deepEqual([reasonOf(hiddenCase), projectOf(hiddenCase), Object.keys(hiddenCase)],
    [reasonOf(absentCase), "CASE-2026-0003", Object.keys(absentCase)], "a case one may not see is answered as an absent one");
  /* the release and the preview take a place as the hold does */
  assert.deepEqual(w.h.holdReleasePreview({ project: D, viewer: ALICE }), { ok: true, project: D, hold: "in_place",
    restarts: [D], out_of_view: false }, "P stays held by the entry's and the case's holds");
  assert.deepEqual(restartedOf(w.h.actionHoldRelease({ case: "CASE-2026-0001", reason: "done", viewer: ALICE, author: ALICE })), []);
  assert.deepEqual(restartedOf(w.h.actionHoldRelease({ project: D, reason: "done", viewer: ALICE, author: ALICE })), [D]);
  assert.equal(reasonOf(w.h.actionHoldRelease({ project: D, reason: "again", viewer: ALICE, author: ALICE })), "HOLD_ALREADY_RELEASED");
  /* the op takes each place */
  /** @param {string} q @param {unknown} body */
  const op = (q, body) => holds.actionHoldsOps(w.h, new URL(`https://x/?viewer=${ALICE}&author=${ALICE}&${q}`), body);
  assert.equal(projectOf(op(`project=${D}&hold=in_place&reason=r`, null).actionhold()), D);
  assert.equal(projectOf(op("", { case: "CASE-2026-0001", hold: "in_place", reason: "r" }).actionhold()), P);
  assert.equal(answered(op(`project=${D}`, null).actionholdpreview()).hold, "in_place");
  assert.equal(answered(op(`project=${D}&reason=r`, null).actionholdrelease()).hold, "released");
});

test("R2 from: a pressure mark, a pressure record, a docket legal mark or a counsel matter, standing at the place, recorded with the statement; anything else HOLD_FROM_REFUSED after the place's own refusals", () => {
  const { w, P, D, H } = ground();
  const docket = {
    /** @param {{entry: string, viewer: string}} asked */
    docketPressureOf: ({ entry, viewer }) => entry === "DKT-1" && w.membership.sight(P, viewer) === "full"
      ? { ok: true, entry, case: "CASE-2026-0001", project: P, kind: "legal", note: "n", at: "t" }
      : entry === "DKT-2" ? { ok: true, entry, case: "CASE-2026-0001", project: P, kind: "retaliation", note: "n", at: "t" }
      : entry === "DKT-3" ? { ok: true, entry, pressure: null }
      : NO_ENTRY,
    docketPressureMarks: () => ({ ok: true, marks: [], cursor: null }),
  };
  const h = holds.actionHoldsOf({ storage: w.st }, { record: w.record, membership: w.membership, docket, doorbell: null,
                                                     ratification: null, now: () => w.clock.ms });
  /** @param {object} x */
  const X = (x) => h.actionHold({ hold: "in_place", reason: "preserving", viewer: ALICE, author: ALICE, ...x });
  const rec = recorded(h.pressureRecord({ project: P, pressure: { kind: "legal", note: "a letter" }, account: "by post", at: "2026-09-20",
                                 viewer: ALICE, author: ALICE })).pressure;
  /* each form lands at its place, and the statement and the read carry it */
  const fromMark = X({ target: A, ord: 0, from: { mark: { target: A, ord: 0 } } });
  assert.deepEqual([fromMark.ok, fromOf(fromMark)], [true, { mark: { target: A, ord: 0 } }]);
  assert.deepEqual(fromOf(X({ target: A, from: JSON.stringify({ mark: { target: A, ord: "0" } }) })), { mark: { target: A, ord: 0 } },
    "the whole action, from its entry's mark, as JSON");
  assert.deepEqual(fromOf(X({ project: P, from: { pressure: rec } })), { pressure: rec });
  assert.deepEqual(fromOf(X({ project: P, from: { docket_entry: "DKT-1" } })), { docket_entry: "DKT-1" });
  assert.deepEqual(holdsAt(h.holdsOf({ project: P, viewer: ALICE })).holds.map((s) => s.from),
    [{ pressure: rec }, { docket_entry: "DKT-1" }]);
  /* a counsel matter: the project itself, once its scope is counsel_matter (project-roster R21, R23) */
  assert.equal(reasonOf(X({ project: P, from: { counsel_matter: P } })), "HOLD_FROM_REFUSED", "scope none: not a counsel matter");
  const roster = h.roster;
  assert.ok(roster, "project-roster is reached on the host");
  roster.migrate();                                    /* its tables, as the store's boot migrates them */
  const scoped = roster.projectScopeSet({ projectId: P, scope: "counsel_matter", reason: "counsel engaged", by: "alice", viewer: ALICE });
  assert.equal(scoped.ok, true, JSON.stringify(scoped));
  assert.deepEqual(fromOf(X({ project: P, from: { counsel_matter: P } })), { counsel_matter: P });
  /* refused: no such form, nothing there, or not standing at the place */
  for (const from of [{ nothing: 1 }, "not json", [1], { mark: { target: A, ord: 0 }, pressure: rec },
                      { mark: { target: A, ord: 1 } }, { mark: { target: B, ord: 0 } }, { mark: { target: A, ord: "x" } },
                      { pressure: `${P}#pressure/9` }, { pressure: `${D}#pressure/1` }, { pressure: "nonsense" },
                      { docket_entry: "DKT-2" }, { docket_entry: "DKT-3" }, { docket_entry: "DKT-404" }, { docket_entry: "" },
                      { counsel_matter: D }])
    assert.equal(reasonOf(X({ project: P, from })), "HOLD_FROM_REFUSED", JSON.stringify(from));
  assert.equal(reasonOf(X({ target: A, ord: 1, from: { mark: { target: A, ord: 0 } } })), "HOLD_FROM_REFUSED", "another entry's mark");
  assert.equal(reasonOf(X({ target: A, from: { pressure: rec } })), "HOLD_FROM_REFUSED", "a record stands at a project, not an action");
  assert.equal(reasonOf(X({ project: D, from: { docket_entry: "DKT-1" } })), "HOLD_FROM_REFUSED", "the mark's project is P");
  const bobs = h.actionHold({ project: D, from: { docket_entry: "DKT-1" }, hold: "in_place", reason: "x", viewer: BOB, author: BOB });
  assert.equal(reasonOf(bobs), "PROJECT_SEEN_NOT_A_PARTICIPANT", "the place's own refusals come first");
  const r = X({ project: P, from: { nothing: 1 } });
  assert.deepEqual([codeOf(r), checkOf(r), translationOf(r)], ["HOLD_FROM_REFUSED", "C-149.9", holds.ACTION_HOLDS_CHECKS.HOLD_FROM_REFUSED.translation]);
  /* a docket that cannot be read answers its own refusal, and nothing is written */
  const n = count(w, "action_holds");
  const broken = holds.actionHoldsOf({ storage: w.st, z: 1 }, { record: w.record, membership: w.membership, doorbell: null,
    ratification: null, docket: { docketPressureOf: () => ({ ok: false, reason: "DOCKET_UNREADABLE" }) } });
  assert.equal(reasonOf(broken.actionHold({ project: P, from: { docket_entry: "DKT-1" }, hold: "in_place", reason: "x", viewer: ALICE,
                                   author: ALICE })), "DOCKET_UNREADABLE");
  assert.equal(count(w, "action_holds"), n);
  /* the op carries `from` in the body or the query */
  const op = holds.actionHoldsOps(h, new URL(`https://x/?project=${P}&hold=in_place&reason=r&viewer=${ALICE}&author=${ALICE}`),
    { from: { docket_entry: "DKT-1" } }).actionhold();
  assert.deepEqual(fromOf(op), { docket_entry: "DKT-1" });
});

test("R11 holdNoticeSent: refusals in R11's order (C-149.10, .11); a hold in place takes the record, held as bytes or her account; a released one is refused; nothing about any recipient is recorded or answered", () => {
  const { w, P, D, Q, H } = ground();
  const s = w.doc(I);
  H({ target: A, ord: 0 });
  H({ project: D });
  w.h.actionHoldRelease({ project: D, reason: "done", viewer: ALICE, author: ALICE });
  /** @param {object} x */
  const N = (x) => w.h.holdNoticeSent({ place: { target: A, ord: 0 }, at: "2026-09-29", medium: "email", account: "I emailed all members",
                                        viewer: ALICE, author: ALICE, ...x });
  /* each refusal, with everything after it wrong too */
  const worse = { place: { project: Q }, at: "2026-02-31", artifactSha: s };
  assert.deepEqual([N({ author: MACHINE, ...worse }), N({ author: "", ...worse }), N({ ...worse, place: {} }),
    N({ ...worse, place: { target: A, project: P } }), N({ ...worse, place: { target: "ACTN-2026-0404-x" } }),
    N({ ...worse, place: { target: I } }), N({ ...worse, place: { target: A, ord: 9 } }), N({ ...worse }),
    N({ ...worse, place: { project: D } }), N({ ...worse, place: { target: A } }), N({ ...worse, place: { target: A, ord: 0 } }),
    N({ artifactSha: s }), N({ account: "" })].map(reasonOf),
    ["MACHINE_CANNOT_SEND", "MACHINE_CANNOT_SEND", "NO_TARGET", "HOLD_PLACE_REFUSED", "NO_SUCH_BUNDLE", "NOT_AN_ACTION",
     "HOLD_PLACE_REFUSED", "NO_SUCH_PROJECT", "HOLD_NOT_IN_PLACE", "HOLD_NOT_IN_PLACE", "BAD_DATE", "CAPTURE_AND_TESTIMONY",
     "NEITHER_CAPTURE_NOR_TESTIMONY"]);
  const m = N({ author: MACHINE }), released = N({ place: { project: D } }), never = N({ place: { target: A } });
  assert.deepEqual([codeOf(m), checkOf(m)], ["MACHINE_CANNOT_SEND", "C-149.10"]);
  assert.deepEqual([checkOf(released), projectOf(released), detailOf(released)], ["C-149.11", D, detailOf(never)], "released and never placed: one answer");
  assert.equal(holds.ACTION_HOLDS_CHECKS.HOLD_NOT_IN_PLACE.where, "src/action-holds/index.mjs holdNotInPlace > is-hold-not-in-place");
  /** @type {[object, string][]} */
  const badFields = [[{ at: "" }, "BAD_DATE"], [{ at: "2026-9-29" }, "BAD_DATE"], [{ account: "a\nb" }, "BAD_ACCOUNT"],
                     [{ medium: "x".repeat(501) }, "BAD_MEDIUM"], [{ account: "", artifactSha: "abc" }, "BAD_SHA"],
                     [{ account: "", artifactSha: "f".repeat(64) }, "UNREGISTERED_ARTIFACT"]];
  for (const [x, code] of badFields)
    assert.equal(reasonOf(N(x)), code, JSON.stringify(x));
  assert.equal(checkOf(N({ at: "" })), "C-33.6", "the date's row is action-grammar's");
  assert.equal(count(w, "hold_notices"), 0, "no refusal writes");
  /* a hold in place takes the record: as her account, and as the bytes sent */
  const one = N({});
  assert.deepEqual(one, { ok: true, target: A, ord: 0, seq: 1, at: "2026-09-29", medium: "email", held_as: "testimony",
                          account: "I emailed all members", by: ALICE, recorded_at: "2026-09-28T12:00:00Z", weight: "single" });
  const two = N({ account: "", artifactSha: `sha256:${s.toUpperCase()}`, medium: "" });
  accepted(two);
  assert.deepEqual([two.ok, two.seq, two.held_as, shaOf(two), two.medium], [true, 2, "capture", s, null]);
  const viaCase = w.h.holdNoticeSent({ place: JSON.stringify({ case: "CASE-2026-0001" }), at: "2026-09-29", account: "posted",
                                       viewer: ALICE, author: ALICE });
  assert.equal(reasonOf(viaCase), "HOLD_NOT_IN_PLACE", "the case's project place holds nothing yet");
  /* rule 10: nothing of any recipient, read, acknowledgement or compliance, in the record or any read */
  const cols = w.rows(`PRAGMA table_info(hold_notices)`).map((c) => c.name);
  for (const c of cols) assert.doesNotMatch(c, /recipient|read|ack|compl|to_|member/i, c);
  const read = w.h.holdsOf({ target: A, ord: 0, viewer: ALICE });
  assert.deepEqual(holdsAt(read).notices.map((n) => Object.keys(n).sort()), [["account", "at", "by", "held_as", "medium", "recorded_at", "seq"],
    ["artifact_sha", "at", "by", "held_as", "medium", "recorded_at", "seq"]]);
  assert.doesNotMatch(JSON.stringify(read), /recipient|acknowledg|complied|compliance/i);
  /* the exported minter answers the same row wherever it is called (filings R47) */
  assert.deepEqual(holds.holdNotInPlace({ project: D }), released);
  assert.deepEqual(Object.keys(holds.holdNotInPlace(null)).sort(), ["check", "code", "detail", "ok", "reason", "translation"]);
  assert.doesNotThrow(() => holds.holdNotInPlace(new Proxy({}, { get() { throw new Error("no"); } })));
  /* the op, with the stamps */
  /** @param {string} q @param {unknown} body */
  const op = (q, body) => holds.actionHoldsOps(w.h, new URL(`https://x/?${q}`), body).holdnoticesent();
  assert.equal(reasonOf(op(`viewer=${ALICE}&author=${MACHINE}`, { place: { target: A, ord: 0 }, at: "2026-09-29", account: "a", author: ALICE })),
    "MACHINE_CANNOT_SEND", "the author is the stamp, never the body's");
  assert.equal(noticed(op(`viewer=${ALICE}&author=${ALICE}&at=2026-09-30&account=again`, { place: { target: A, ord: 0 } })).seq, 3);
});

test("R12 pressureRecord: refusals in R12's order; a record lands in a project the member sees at FULL with no action created; pressureFor lists marks and records together, each with where it arrived, paged", () => {
  const { w, P, D, Q } = ground();
  const s = w.doc(I);
  /** @param {object} x */
  const R = (x) => w.h.pressureRecord({ project: P, pressure: { kind: "legal", note: "a threatening letter" }, account: "it came by post",
                                        at: "2026-09-20", viewer: ALICE, author: ALICE, ...x });
  const worse = { pressure: { kind: "x" }, project: Q, at: "nope", artifactSha: s };
  assert.deepEqual([R({ author: MACHINE, ...worse }), R({ author: "", ...worse }), R({ ...worse }), R({ ...worse, pressure: undefined }),
    R({ ...worse, pressure: { kind: "legal", note: "n" } }), R({ ...worse, pressure: { kind: "legal", note: "n" }, project: ABSENT }),
    R({ at: "nope", artifactSha: s }), R({ artifactSha: s }), R({ account: "" })].map(reasonOf),
    /* the other modules' codes are read from the producers that mint them (membership's `noSuchProject`; action-records'
       R16 site, `correspondEntryRefusal`), never hand-listed (K3268) */
    [MARK_CODES.machine, MARK_CODES.machine, MARK_CODES.shape, MARK_CODES.shape, noSuchProject(Q).reason, noSuchProject(ABSENT).reason,
     present(correspondEntryRefusal({ at: "nope", account: "a" }, {})).reason,
     present(correspondEntryRefusal({ at: "2026-09-20", artifactSha: s, account: "a" }, {})).reason,
     present(correspondEntryRefusal({ at: "2026-09-20" }, {})).reason]);
  assert.equal(reasonOf(w.h.pressureRecord({ project: D, pressure: { kind: "legal", note: "n" }, account: "a", at: "2026-09-20", viewer: BOB,
                                    author: BOB })), "NO_SUCH_PROJECT", "a project seen only at EXISTENCE is answered as absent");
  assert.equal(reasonOf(R({ pressure: { kind: "legal", note: 'a"b' } })), "PRESSURE_REFUSED");
  assert.equal(count(w, "pressure_records"), 0, "no refusal writes");
  /* the control: a record lands, creating no action */
  const actions = () => w.rows(`SELECT COUNT(*) AS n FROM bundles WHERE object_type='action'`)[0].n;
  const before = actions();
  const one = R({});
  assert.deepEqual(one, { ok: true, pressure: `${P}#pressure/1`, project: P, kind: "legal", note: "a threatening letter",
                          at: "2026-09-20", held_as: "testimony", account: "it came by post", by: ALICE,
                          recorded_at: "2026-09-28T12:00:00Z", weight: "single" });
  const two = R({ pressure: { kind: "discrediting", note: "a post" }, account: "", artifactSha: s });
  accepted(two);
  assert.deepEqual([two.pressure, two.held_as, shaOf(two)], [`${P}#pressure/2`, "capture", s]);
  assert.equal(actions(), before, "no action is created to the sender");
  /* pressureFor: marks and records together, each with where it arrived */
  w.mark(A, 1, "other", ALICE, "a call");
  const all = w.h.pressureFor({ viewer: ALICE });
  accepted(all);
  assert.deepEqual(all.items.map((x) => [x.arrived, x.kind, x.project]), [
    [{ action: A, ord: 0 }, "legal", P], [{ action: A, ord: 1 }, "other", P],
    [{ pressure: `${P}#pressure/1` }, "legal", P], [{ pressure: `${P}#pressure/2` }, "discrediting", P]]);
  const inP = w.h.pressureFor({ project: P, viewer: ALICE });
  accepted(inP);
  assert.deepEqual(inP.items.length, 4);
  const onA = w.h.pressureFor({ action: A, viewer: ALICE });
  accepted(onA);
  assert.deepEqual(onA.items.map((x) => ("ord" in x.arrived ? x.arrived.ord : undefined)), [0, 1], "an action's marks alone");
  const inD = w.h.pressureFor({ project: D, viewer: ALICE });
  accepted(inD);
  assert.deepEqual(inD.items, []);
  assert.equal(reasonOf(w.h.pressureFor({ project: Q, viewer: ALICE })), "NO_SUCH_PROJECT");
  const carols = w.h.pressureFor({ viewer: CAROL });
  accepted(carols);
  assert.deepEqual(carols.items, [], "carol sees neither the action nor the project");
  const p1 = w.h.pressureFor({ viewer: ALICE, limit: 3 });
  accepted(p1);
  assert.deepEqual([p1.items.length, p1.truncated, p1.cursor], [3, true, `${P}#pressure/1`]);
  const p2 = w.h.pressureFor({ viewer: ALICE, after: p1.cursor });
  accepted(p2);
  assert.deepEqual(p2.items.map((x) => x.arrived), [{ pressure: `${P}#pressure/2` }]);
  const afterA0 = w.h.pressureFor({ viewer: ALICE, after: `${A}#0`, limit: 1 });
  accepted(afterA0);
  assert.deepEqual(afterA0.items.map((x) => x.arrived), [{ action: A, ord: 1 }]);
  /* a legal record may carry a hold (R2's project place, from it), and is no longer due */
  assert.equal(w.h.actionHold({ project: P, from: { pressure: one.pressure }, hold: "in_place", reason: "r", viewer: ALICE,
                                author: ALICE }).ok, true);
  const due = w.h.holdsDue({ viewer: ALICE });
  accepted(due);
  assert.ok(!due.items.some((x) => "pressure" in x.arrived && x.arrived.pressure));
  /* the op */
  const op = holds.actionHoldsOps(w.h, new URL(`https://x/?project=${P}&at=2026-09-21&account=a%20call&pressure_kind=other&pressure_note=n&viewer=${ALICE}&author=${ALICE}`), null);
  assert.equal(recorded(op.pressurerecord()).pressure, `${P}#pressure/3`);
});

test("R13 a machine credential never marks pressure, places or releases a hold, records a hold notice or a pressure record; the tables are this module's, keyed and purged; an invisible action or project reads as absent", () => {
  const { w, P, D, H } = ground();
  H({ target: A, ord: 0 });
  for (const who of [MACHINE, "token:cron", "", null]) {
    const as = { viewer: ALICE, author: who };
    assert.deepEqual([
      reasonOf(w.h.actionPressure({ target: A, ord: 1, pressure: { kind: "legal", note: "n" }, ...as })),
      reasonOf(w.h.actionHold({ project: P, hold: "in_place", reason: "r", ...as })),
      reasonOf(w.h.actionHoldRelease({ target: A, ord: 0, reason: "r", ...as })),
      reasonOf(w.h.holdNoticeSent({ place: { target: A, ord: 0 }, at: "2026-09-29", account: "a", ...as })),
      reasonOf(w.h.pressureRecord({ project: P, pressure: { kind: "legal", note: "n" }, account: "a", at: "2026-09-20", ...as }))],
      ["MACHINE_CANNOT_MARK_PRESSURE", "MACHINE_CANNOT_SET_HOLD", "MACHINE_CANNOT_SET_HOLD", "MACHINE_CANNOT_SEND",
       "MACHINE_CANNOT_MARK_PRESSURE"], String(who));
  }
  /* the tables, each keyed by bundle_id, declared to purge; a project place's statements and records purge with it */
  assert.deepEqual([...holds.ACTION_HOLDS_TABLES], ["action_pressure", "action_holds", "action_hold_projects", "hold_notices",
                                                    "pressure_records"]);
  for (const t of holds.ACTION_HOLDS_TABLES)
    assert.ok(w.rows(`PRAGMA table_info(${t})`).some((c) => c.name === "bundle_id"), t);
  const declared = Object.fromEntries(w.record.declaredTables().map((d) => [d.name, d]));
  for (const t of holds.ACTION_HOLDS_TABLES) assert.equal(declared[t].purge, "clear", t);
  assert.equal(holds.actionHoldsOwns("hold_notices"), true);
  assert.equal(holds.actionHoldsOwns("correspondence"), false);
  H({ project: D });
  w.h.holdNoticeSent({ place: { project: D }, at: "2026-09-29", account: "told them", viewer: ALICE, author: ALICE });
  w.h.pressureRecord({ project: D, pressure: { kind: "legal", note: "n" }, account: "a", at: "2026-09-20", viewer: ALICE, author: ALICE });
  w.h.actionHoldRelease({ project: D, reason: "done", viewer: ALICE, author: ALICE });
  w.record.purge({ bundleId: D });
  for (const t of ["action_holds", "action_hold_projects", "hold_notices", "pressure_records"])
    assert.equal(w.rows(`SELECT COUNT(*) AS n FROM ${t} WHERE bundle_id=?`, D)[0].n, 0, t);
  /* every read answers an invisible action or project as an absent one */
  for (const [inv, abs] of [[w.h.holdsOf({ target: A, viewer: "nobody" }), w.h.holdsOf({ target: "ACTN-2026-0404-x", viewer: ALICE })],
                            [w.h.holdsOf({ project: P, viewer: CAROL }), w.h.holdsOf({ project: ABSENT, viewer: CAROL })],
                            [w.h.pressureFor({ action: A, viewer: "nobody" }), w.h.pressureFor({ action: "ACTN-2026-0404-x", viewer: ALICE })],
                            [w.h.pressureFor({ project: P, viewer: CAROL }), w.h.pressureFor({ project: ABSENT, viewer: CAROL })]])
    assert.deepEqual([reasonOf(inv), Object.keys(inv).sort(), detailOf(inv)], [reasonOf(abs), Object.keys(abs).sort(), detailOf(abs)]);
  /* no place is named in this module's behaviour or outward text */
  const said = JSON.stringify([holds.ACTION_HOLDS_CHECKS, w.h.holdsOf({ target: A, ord: 0, viewer: ALICE })]);
  assert.doesNotMatch(said, /Oakland|California|Alameda|Port Ellery/);
});
