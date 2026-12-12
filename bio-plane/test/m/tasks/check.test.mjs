/* "Ask for a check" at its interface (T34, N557; DEC-135, Bob's): the request (R13), the To dos and the take (R14), the
   task acts on a check's To do (R3), the check or reasoned concern (R15), the requester's read and the checks on a target
   (R16), and the invariants (R17). membership is real: its R106 addresses, its R80 decides sight, its R24 the expertise. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { world, NOW, iso, projectOf, first, firstTwo, present, historyOf, okOf, refusalOf, textOf } from "./world.mjs";
/** @import { Reads, DbRow } from "./world.mjs" */
/** @import { Tasks, TasksOpsBody, TaskForwardAnswer, TaskResolveAnswer } from "../../../src/tasks/index.mjs" */
import { CHECK_REQUEST_CHECKS, TASK_ACTOR_CHECKS, TASKS_TABLES, tasksOps } from "../../../src/tasks/index.mjs";
import { MACHINE_CLASS_PREFIX } from "../../../src/record-grammar/index.mjs";

const PRJ = projectOf("Team").projectId, FIND = "INFO-2026-0001-finding", PRJ2 = projectOf("Other").projectId, OTHER = "INFO-2026-0002-hidden",
      LOOSE = "INFO-2026-0003-loose";
const MACHINE = `${MACHINE_CLASS_PREFIX}daemon`;

/* olga owns PRJ; FIND belongs to it. cpa1 declared CPA, cpa2's is confirmed, both joined; cpa3 declared CPA and is no
   participant, so cannot see FIND; gone declared CPA and is revoked; plain is joined with no expertise; ada administers. */
function seeded() {
  const w = world();
  for (const m of ["olga", "cpa1", "cpa2", "cpa3", "gone", "plain"]) w.member(m);
  w.member("ada", { role: "admin" });
  for (const m of ["olga", "cpa1", "cpa2", "cpa3", "gone", "plain", "ada"]) w.run(`UPDATE members SET handle=? WHERE member_id=?`, `h-${m}`, m);
  w.bundle(PRJ, "project"); w.bundle(FIND); w.run(`UPDATE bundles SET project=? WHERE bundle_id=?`, PRJ, FIND);
  w.bundle(PRJ2, "project"); w.bundle(OTHER); w.run(`UPDATE bundles SET project=? WHERE bundle_id=?`, PRJ2, OTHER);
  w.bundle(LOOSE);
  w.join(PRJ, "olga", { owner: true }); w.join(PRJ, "cpa1"); w.join(PRJ, "cpa2"); w.join(PRJ, "gone"); w.join(PRJ, "plain");
  w.join(PRJ2, "plain", { owner: true });
  for (const m of ["cpa1", "cpa2", "cpa3", "gone"]) assert.equal(w.membership.expertiseDeclare({ memberId: m, label: "CPA" }).ok, true);
  assert.equal(w.membership.expertiseConfirm({ memberId: "cpa2", label: "CPA", by: "ada" }).ok, true);
  w.run(`UPDATE members SET status='revoked' WHERE member_id='gone'`);
  return w;
}
/** @template R @param {{t: {checkRequest: (args: object) => R}}} w @param {object} [a] @returns {R} */
const ask = (w, a = {}) => w.t.checkRequest({ target: FIND, label: "CPA", by: "olga", viewer: "member:olga", now: iso(NOW), ...a });
/* a request the test makes to read what it made: refused, the test fails naming the refusal */
/** @param {{t: Tasks}} w @param {object} [a] */
const asked = (w, a = {}) => okOf(ask(w, a), "the check request");
/* every row of every table this module writes, so an act that must write nothing is shown to have written nothing */
/** @param {Reads} w */
const snapshot = (w) => TASKS_TABLES.map((t) => w.all(`SELECT * FROM ${t} ORDER BY 1, 2`));
/** @param {Reads} w @param {unknown} request */
const todos = (w, request) => w.all(`SELECT t.* FROM check_todos c JOIN tasks t ON t.id = c.task WHERE c.request=? ORDER BY t.assignee`, request);
/** A code of this module's C-138 family. @typedef {keyof typeof CHECK_REQUEST_CHECKS} CheckCode */
/** @param {CheckCode} code */
const row = (code) => CHECK_REQUEST_CHECKS[code];
/* a refusal as the acts answer it, by the members this reads (one an answer does not carry reads as undefined); handed back
   as the refusal it is, for the test to read further */
/**
 * @template {object} R
 * @param {R} r
 * @param {CheckCode} code
 * @returns {R & {ok: false}}
 */
function refused(r, code) {
  const a = rowOf(r);
  assert.deepEqual([a.ok, a.reason, a.code, a.check, a.translation], [false, code, code, row(code).check, row(code).translation], JSON.stringify(r));
  assert.equal(typeof a.detail, "string");
  return refusalOf(r);
}
/* what a test reads of an answer under its row: its `ok`, and the row's members as the answer carries them (one it does
   not carry reads as undefined) */
/** @template {object} R @param {R} r */
const rowOf = (r) => ({ ok: "ok" in r ? r.ok : undefined, reason: "reason" in r ? r.reason : undefined, code: "code" in r ? r.code : undefined,
  check: "check" in r ? r.check : undefined, translation: "translation" in r ? r.translation : undefined,
  detail: "detail" in r ? r.detail : undefined });
/* an answer's code, or undefined where it carries none */
/** @template {object} R @param {R} r */
const codeOf = (r) => ("code" in r ? r.code : undefined);
/* an answer's `already` (R3, R14: answered and not written), or undefined where it carries none */
/** @template {object} R @param {R} r */
const alreadyOf = (r) => ("already" in r ? r.already : undefined);
/* The first item's outcome in a set act's answer (record-core R50, R52): a set whose item is refused is retained whole and
   carries each item's outcome in `items`; an answer that is no such set fails the test. Of the refusals a forward may
   answer, member-roster's NO_SUCH_MEMBER alone names a `member` (its R49), and a set's answer names none. */
/** @param {TaskForwardAnswer | TaskResolveAnswer} set */
const firstItemOf = (set) => {
  if (set.ok || "member" in set || !("items" in set)) assert.fail(`not a set with its items: ${JSON.stringify(set)}`);
  return present(set.items?.[0], "ok");
};
/* A value past the stated kind of what an act takes (a request id that is a number), handed as it is to show the act answers
   it as absent: its kind left unstated (ARCH, PR 2039: a conversion leaves unstated what a provider cannot yet take). */
/** @param v */
const unstated = (v) => v;

/* ---- R13 ---- */

test("R13: checkRequest's refusals in order, each writing nothing", () => {
  const w = seeded();
  const before = snapshot(w);
  for (const by of [null, "", MACHINE, `${MACHINE_CLASS_PREFIX}ai`]) refused(ask(w, { by }), "MACHINE_CANNOT_CHECK");
  refused(ask(w, { by: MACHINE, target: "INFO-2026-9999-none", label: null }), "MACHINE_CANNOT_CHECK");   // asked first
  // a target not held and one not in by's sight: one answer
  const absent = ask(w, { target: "INFO-2026-9999-none" }), hidden = ask(w, { target: OTHER });
  refused(absent, "NO_SUCH_CHECK_TARGET");
  assert.deepEqual(hidden, absent, "a target by may not see answers as one not held");
  refused(ask(w, { target: null }), "NO_SUCH_CHECK_TARGET");
  refused(ask(w, { target: OTHER, by: "olga", label: null }), "NO_SUCH_CHECK_TARGET");   // before the address
  // not an owner of the project the target belongs to; a project itself; a target in no project
  refused(ask(w, { by: "cpa1" }), "CHECK_NOT_AN_OWNER");
  // D54 (K2408, K2442): an administrator neither invited nor joined to a hidden project does not see what belongs to it
  // (membership R43, R80), so the target answers as one not held, before ownership is asked
  assert.deepEqual(ask(w, { by: "ada" }), absent, "an uninvited administrator: the hidden project's item answers as absent");
  refused(ask(w, { target: LOOSE }), "CHECK_NOT_AN_OWNER");
  refused(ask(w, { by: "cpa1", label: null }), "CHECK_NOT_AN_OWNER");   // before the address
  // neither or both of label and member
  refused(ask(w, { label: null }), "CHECK_ADDRESS_ONE");
  refused(ask(w, { label: undefined }), "CHECK_ADDRESS_ONE");
  refused(ask(w, { member: "cpa1" }), "CHECK_ADDRESS_ONE");
  refused(ask(w, { label: "   ", member: "cpa1" }), "CHECK_ADDRESS_ONE");
  // an empty label: membership R106's answer, as it gives it
  for (const label of ["", "   "]) {
    const r = ask(w, { label });
    assert.deepEqual(r, w.membership.checkAddressees({ target: FIND, label }));
    assert.ok(!Array.isArray(r), "membership's refusal, not a list of addressees");
    assert.equal(r.code, "EXPERTISE_NO_LABEL");
  }
  // a named member who is not active, not a member, or cannot see the target
  for (const member of ["gone", "cpa3", "nobody", ""]) refused(ask(w, { label: null, member }), "CHECK_MEMBER_REFUSED");
  // a note over 1,000 characters once trimmed
  const long = refused(ask(w, { note: "x".repeat(1001) }), "CHECK_NOTE_TOO_LONG");
  assert.equal("max" in long ? long.max : undefined, 1000);
  refused(ask(w, { label: null, member: "cpa1", note: ` ${"y".repeat(1001)} ` }), "CHECK_NOTE_TOO_LONG");
  refused(ask(w, { label: null, member: "gone", note: "x".repeat(1001) }), "CHECK_MEMBER_REFUSED");   // before the note
  assert.deepEqual(snapshot(w), before, "nothing was written by any refusal");
});

test("R13 (D54; K2408, K2442): an administrator, the founder included, neither invited nor joined to a hidden project is answered NO_SUCH_CHECK_TARGET; seeing it (discoverable, or invited) and owning nothing, CHECK_NOT_AN_OWNER", async () => {
  const w = seeded();
  assert.equal((await w.credentials.claim({ password: "a founder's password", tokenFp: "fp" })).ok, true);
  const before = snapshot(w);
  const absent = ask(w, { target: "INFO-2026-9999-none" });
  refused(absent, "NO_SUCH_CHECK_TARGET");
  // hidden (no setting recorded: R45's default) and neither invited nor joined: one answer with an id that names nothing
  for (const by of ["ada", "admin"]) {
    assert.equal(w.membership.inSight(FIND, `member:${by}`), false, `fixture: ${by} does not see FIND`);
    for (const target of [FIND, PRJ]) assert.deepEqual(ask(w, { by, target }), absent, `${by} on ${target}`);
    assert.deepEqual(ask(w, { by, target: PRJ, label: null, member: "cpa1" }), absent, "before the address");
  }
  // negative control (1): the project set discoverable, every administrator sees it whole and is asked ownership
  assert.equal(w.membership.projectVisibilitySet({ projectId: PRJ, setting: "discoverable", by: "olga", viewer: "member:olga" }).ok, true);
  for (const by of ["ada", "admin"]) {
    assert.equal(w.membership.inSight(FIND, `member:${by}`), true, `fixture: ${by} sees FIND`);
    for (const target of [FIND, PRJ]) refused(ask(w, { by, target }), "CHECK_NOT_AN_OWNER");
  }
  assert.equal(w.membership.projectVisibilitySet({ projectId: PRJ, setting: "hidden", by: "olga", viewer: "member:olga" }).ok, true);
  assert.deepEqual(ask(w, { by: "ada" }), absent, "hidden again: absent again");
  // negative control (2): hidden, but the administrator invited (or the founder joined): seen, and no owner
  w.join(PRJ, "ada", { state: "invited" }); w.join(PRJ, "admin");
  for (const by of ["ada", "admin"]) {
    assert.equal(w.membership.inSight(FIND, `member:${by}`), true, `fixture: ${by} sees FIND`);
    for (const target of [FIND, PRJ]) refused(ask(w, { by, target }), "CHECK_NOT_AN_OWNER");
  }
  assert.deepEqual(snapshot(w), before, "nothing was written by any refusal");
});

test("R13: a request by label addresses, at that instant, exactly whom membership R106 answers; it answers the number, never names", () => {
  const w = seeded();
  const addressees = w.membership.checkAddressees({ target: FIND, label: "CPA" });
  assert.ok(Array.isArray(addressees), "membership's addressees, not a refusal");
  const expect = addressees.map((a) => a.memberId);
  assert.deepEqual(expect, ["cpa1", "cpa2"], "fixture: cpa3 cannot see, gone is revoked");
  const r = asked(w, { label: "  CPA  ", note: `  ${"n".repeat(1000)}  ` });
  assert.deepEqual(Object.keys(r).sort(), ["addressed", "at", "ok", "request"]);
  assert.deepEqual([r.ok, r.at, r.addressed], [true, iso(NOW), 2]);
  assert.match(r.request, /^chkreq-[a-z0-9]{16}$/);
  assert.equal(/cpa|olga|h-/.test(JSON.stringify(r)), false, "no addressee is named");
  const stored = w.all(`SELECT * FROM check_requests`)[0];
  assert.deepEqual({ ...stored }, { request: r.request, target: FIND, label: "CPA", member: null, note: "n".repeat(1000),
    by: "olga", at: iso(NOW), addressed: 2 }, "recorded {request, target, label, member, note, by, at}, the label normalised");
  assert.deepEqual(todos(w, r.request).map((t) => t.assignee), expect, "one To do per addressee");
  // no one who cannot see the target is ever addressed, whatever their expertise
  assert.equal(todos(w, r.request).some((t) => t.assignee === "cpa3" || t.assignee === "gone"), false);
  // addressing is at the instant: one who declares later is not added; a label no one holds addresses none
  assert.equal(w.membership.expertiseDeclare({ memberId: "plain", label: "CPA" }).ok, true);
  assert.equal(todos(w, r.request).length, 2);
  const none = asked(w, { label: "Actuary", note: "   " });
  assert.deepEqual([none.ok, none.addressed], [true, 0]);
  assert.equal(first(w.all(`SELECT note FROM check_requests WHERE request=?`, none.request), "note").note, null, "an empty note reads as null");
});

test("R13: a request may name one member instead (DEC-135 (6)); that member alone is addressed", () => {
  const w = seeded();
  const r = asked(w, { label: null, member: "plain", note: "please look" });
  assert.deepEqual([r.ok, r.addressed], [true, 1]);
  assert.deepEqual(todos(w, r.request).map((t) => [t.assignee, t.kind, t.status, t.subject_desc]), [["plain", "check-requested", "open", "please look"]]);
  assert.deepEqual(w.all(`SELECT label, member FROM check_requests`).map((x) => ({ ...x })), [{ label: null, member: "plain" }]);
  // a project itself is a target its owner may ask on
  assert.equal(ask(w, { target: PRJ, label: null, member: "cpa1" }).ok, true);
  assert.equal(asked(w, { target: PRJ2, by: "plain", label: null, member: "plain" }).addressed, 1, "the requester may name themself");
});

/* ---- R14 ---- */

test("R14: each addressee holds a To do (kind check-requested, assigned, role member, open) that R2 and R6 answer to them and to no one R9 withholds it from", () => {
  const w = seeded();
  const r = asked(w);
  const [t1, t2] = firstTwo(todos(w, r.request));
  /** @type {[DbRow, string][]} */
  const addressed = [[t1, "cpa1"], [t2, "cpa2"]];
  for (const [t, m] of addressed) {
    assert.deepEqual([t.kind, t.refers_to, t.assignee, t.assignee_role, t.status], ["check-requested", FIND, m, "member", "open"]);
    assert.match(String(t.id), /^TASK-2026-\d{4}-check$/);
    const mine = w.t.taskList({ viewer: `member:${m}`, assignee: m });
    assert.deepEqual(mine.tasks.map((x) => x.id), [t.id], "R2 answers it to the addressee");
    assert.deepEqual(w.t.recentTasks({ viewer: `member:${m}`, assignees: [m], statuses: ["open"] }).map((x) => x.id), [t.id], "and R6");
    assert.equal(w.t.taskExists({ id: t.id, viewer: `member:${m}` }), true);
  }
  // withheld from one who cannot see the target, by R9's gate, the counts included
  assert.deepEqual(w.t.taskList({ viewer: "member:cpa3" }).tasks, []);
  assert.equal(w.t.taskList({ viewer: "member:cpa3" }).counts.open, 0);
  assert.equal(w.t.taskExists({ id: t1.id, viewer: "member:cpa3" }), false);
  // two To dos of one kind on one target stand together; the drained inbox's one-live-task rule still holds for its kinds
  w.task("TASK-2026-0101-a", FIND);
  assert.throws(() => w.task("TASK-2026-0102-b", FIND), /UNIQUE/);
  assert.equal(ask(w).ok, true, "a second request on the same target adds To dos beside the first's");
  assert.equal(first(w.all(`SELECT count(*) c FROM tasks WHERE kind='check-requested' AND status='open' AND refers_to=?`, FIND), "c").c, 4);
});

test("R14: checkTake's refusals, each writing nothing; NO_SUCH_CHECK_REQUEST is one answer for an absent request and one whose target the taker may not see", () => {
  const w = seeded();
  const r = asked(w);
  const before = snapshot(w);
  for (const by of [null, "", MACHINE]) refused(w.t.checkTake({ request: r.request, by }), "MACHINE_CANNOT_CHECK");
  const absent = w.t.checkTake({ request: "chkreq-none", by: "cpa1" });
  refused(absent, "NO_SUCH_CHECK_REQUEST");
  for (const [request, by] of [[r.request, "cpa3"], [r.request, "gone"], [r.request, "nobody"], [null, "cpa1"], [7, "cpa1"]])
    assert.deepEqual(w.t.checkTake(unstated({ request, by })), absent, `${request} by ${by}`);
  assert.deepEqual(snapshot(w), before);
});

test("R14: any active member who can see the target may take it, addressed or not; the others' To do closes in the same act, naming the taker", () => {
  const w = seeded();
  const r = asked(w);
  const [t1, t2] = firstTwo(todos(w, r.request));
  const at = iso(NOW + 5000);
  const took = okOf(w.t.checkTake({ request: r.request, by: "plain", now: at }), "the take");   // not addressed: expertise gates nothing
  assert.ok("todo" in took, "a first take, not a taker's second");
  assert.deepEqual([took.ok, took.request, took.target, took.taken], [true, r.request, FIND, { handle: "h-plain", at }]);
  const all = todos(w, r.request);
  const mine = present(all.find((t) => t.assignee === "plain"), "id");
  assert.deepEqual([mine.id, mine.status, mine.kind, mine.refers_to], [took.todo, "open", "check-requested", FIND], "created for a taker who held none");
  for (const t of [t1, t2]) {
    const now = present(all.find((x) => x.id === t.id), "status");
    assert.deepEqual([now.status, now.resolved_at], ["resolved", at]);
    assert.deepEqual(historyOf(now.history).at(-1), { at, event: "taken", actor: "plain", handle: "h-plain" });
  }
  // so R6's resolvedTasks (and queue R39 through it) answers each as closed by the member who took it
  const closed = present(w.t.resolvedTasks({ viewer: "member:cpa1", since: iso(NOW) }).find((x) => x.id === t1.id), "history");
  assert.deepEqual(closed.history.at(-1), { at, event: "taken", actor: "plain", handle: "h-plain" });
  // a second take by the taker: already, nothing written; another's: CHECK_ALREADY_TAKEN, naming who and when
  const before = snapshot(w);
  assert.deepEqual(w.t.checkTake({ request: r.request, by: "plain", now: iso(NOW + 9000) }),
    { ok: true, already: true, request: r.request, taken: { handle: "h-plain", at } });
  const late = refused(w.t.checkTake({ request: r.request, by: "cpa1" }), "CHECK_ALREADY_TAKEN");
  assert.deepEqual("taken" in late ? late.taken : undefined, { handle: "h-plain", at });
  assert.match(late.detail, /h-plain/);
  assert.deepEqual(snapshot(w), before);
});

test("R14: an addressee who takes keeps their own To do open; exactly one take succeeds, however many arrive", () => {
  const w = seeded();
  const r = asked(w);
  const [t1, t2] = firstTwo(todos(w, r.request));
  const answers = ["cpa2", "cpa1", "plain", "olga", "cpa2"].map((by) => w.t.checkTake({ request: r.request, by, now: iso(NOW + 1) }));
  assert.equal(answers.filter((a) => a.ok && !("already" in a && a.already)).length, 1, "one take succeeds");
  assert.deepEqual(answers.map((a) => (a.ok ? ("already" in a && a.already ? "already" : "taken") : a.code)),
    ["taken", "CHECK_ALREADY_TAKEN", "CHECK_ALREADY_TAKEN", "CHECK_ALREADY_TAKEN", "already"]);
  const kept = okOf(present(answers[0], "todo"), "the first take");
  assert.ok("todo" in kept, "a first take, not a taker's second");
  assert.equal(kept.todo, t2.id, "the taker's own To do, kept");
  assert.deepEqual(w.all(`SELECT taker FROM check_takes`).map((x) => x.taker), ["cpa2"]);
  const now = todos(w, r.request);
  assert.deepEqual(now.map((t) => [t.id, t.status]), [[t1.id, "resolved"], [t2.id, "open"]]);
  // a take that finds the take row already written by another (two arriving together) answers as taken, writing nothing
  const r2 = asked(w);
  w.run(`INSERT INTO check_takes (request, taker, handle, at) VALUES (?, 'cpa1', 'h-cpa1', ?)`, r2.request, iso(NOW));
  refused(w.t.checkTake({ request: r2.request, by: "cpa2" }), "CHECK_ALREADY_TAKEN");
});

/* ---- R3 ---- */

test("R3: a check's To do is never forwarded (CHECK_NOT_FORWARDED), by its holder or an administrator; nothing changes", () => {
  const w = seeded();
  const r = asked(w);
  const t1 = first(todos(w, r.request), "id");
  const id1 = textOf(t1.id, "id");
  const before = snapshot(w);
  for (const actor of ["cpa1", "ada", "plain"]) {
    const f = w.t.taskForward({ id: id1, to: "plain", actor });
    refused(f, "CHECK_NOT_FORWARDED");
  }
  refused(firstItemOf(w.t.taskForward({ items: [{ id: t1.id }], to: "plain", actor: "cpa1" })), "CHECK_NOT_FORWARDED");
  assert.equal(codeOf(w.t.taskForward({ id: id1, to: "plain", actor: MACHINE })), "MACHINE_CANNOT_FORWARD", "the machine fence first");
  assert.deepEqual(snapshot(w), before);
  // a resolved To do is still a check's: not forwarded
  w.t.taskResolve({ id: id1, actor: "cpa1" });
  refused(w.t.taskForward({ id: id1, to: "plain", actor: "cpa1" }), "CHECK_NOT_FORWARDED");
});

test("R3: taskResolve by an addressee who has not taken it closes that To do only; the request stays open to the others", () => {
  const w = seeded();
  const r = asked(w);
  const [t1, t2] = firstTwo(todos(w, r.request));
  const id1 = textOf(t1.id, "id");
  const at = iso(NOW + 100);
  // the fence of R3 holds as for any task: another member may not
  const ny = w.t.taskResolve({ id: id1, actor: "plain" });
  assert.ok("check" in ny, "a refusal under its row");
  assert.deepEqual([ny.code, ny.check, ny.translation], ["TASK_NOT_YOURS", "C-76.1", TASK_ACTOR_CHECKS.TASK_NOT_YOURS.translation]);
  assert.equal(codeOf(w.t.taskResolve({ id: id1, actor: MACHINE })), "MACHINE_CANNOT_RESOLVE");
  assert.deepEqual(w.t.taskResolve({ id: id1, actor: "cpa1", now: at }), { ok: true, id: t1.id, status: "resolved", resolved_at: at });
  const after = todos(w, r.request);
  assert.deepEqual(after.map((t) => [t.assignee, t.status]), [["cpa1", "resolved"], ["cpa2", "open"]]);
  assert.deepEqual(historyOf(first(after, "history").history).at(-1), { at, event: "resolved", actor: "cpa1" });
  assert.equal(alreadyOf(w.t.taskResolve({ id: id1, actor: "cpa1" })), true, "once");
  assert.equal(present(w.t.checkRequests({ viewer: "member:olga" }).requests[0], "taken").taken, null, "the request is untaken");
  // the one who closed theirs may still take it (any member who can see the target), and gets a To do again
  const took = okOf(w.t.checkTake({ request: r.request, by: "cpa1", now: iso(NOW + 200) }), "the take");
  assert.equal(took.ok, true);
  assert.ok("todo" in took, "a take that gives a To do again");
  assert.notEqual(took.todo, t1.id);
  assert.equal(present(todos(w, r.request).find((t) => t.id === t2.id), "status").status, "resolved", "the other's closed by the take");
  // an administrator who sees the target may close an addressee's untaken To do, as any task's; one neither invited nor
  // joined to the hidden project does not see it, and is answered as for no task (K2575, D54)
  const r2 = asked(w);
  const t3 = textOf(first(todos(w, r2.request), "id").id, "id");
  assert.deepEqual(w.t.taskResolve({ id: t3, actor: "ada" }), { ok: false, reason: "NO_SUCH_TASK" });
  w.join(PRJ, "ada", { state: "invited" });
  assert.equal(w.t.taskResolve({ id: t3, actor: "ada" }).ok, true);
});

test("R3: the taker's To do closes only by R15's record: taskResolve on it is refused CHECK_CLOSES_BY_RECORD, writing nothing", () => {
  const w = seeded();
  const r = asked(w);
  const took = okOf(w.t.checkTake({ request: r.request, by: "cpa1" }), "the take");
  assert.ok("todo" in took, "a first take, not a taker's second");
  const before = snapshot(w);
  refused(w.t.taskResolve({ id: took.todo, actor: "cpa1" }), "CHECK_CLOSES_BY_RECORD");
  // an administrator: only one who sees the target reaches the record rule (K2575, D54)
  assert.deepEqual(w.t.taskResolve({ id: took.todo, actor: "ada" }), { ok: false, reason: "NO_SUCH_TASK" });
  w.join(PRJ, "ada", { state: "invited" });
  refused(w.t.taskResolve({ id: took.todo, actor: "ada" }), "CHECK_CLOSES_BY_RECORD");
  refused(firstItemOf(w.t.taskResolve({ items: [{ id: took.todo }], actor: "cpa1" })), "CHECK_CLOSES_BY_RECORD");
  assert.equal(codeOf(w.t.taskResolve({ id: took.todo, actor: "plain" })), "TASK_NOT_YOURS", "the fence is asked first");
  assert.deepEqual(snapshot(w), before);
  assert.equal(w.t.checkRecord({ request: r.request, verdict: "check", by: "cpa1" }).ok, true);
  assert.equal(first(w.all(`SELECT status FROM tasks WHERE id=?`, took.todo), "status").status, "resolved", "closed by the record");
  assert.equal(alreadyOf(w.t.taskResolve({ id: took.todo, actor: "cpa1" })), true, "and then reads as resolved");
});

/* ---- R15 ---- */

test("R15: checkRecord's refusals in order, each writing nothing", () => {
  const w = seeded();
  const r = asked(w), untaken = asked(w);
  w.t.checkTake({ request: r.request, by: "cpa1" });
  const before = snapshot(w);
  /** @param {object} a */
  const rec = (a) => w.t.checkRecord({ request: r.request, verdict: "concern", reason: "the sum is off", by: "cpa1", ...a });
  for (const by of [null, "", MACHINE]) refused(rec({ by }), "MACHINE_CANNOT_CHECK");
  refused(rec({ by: MACHINE, verdict: "nonsense" }), "MACHINE_CANNOT_CHECK");
  const absent = rec({ request: "chkreq-none" });
  refused(absent, "NO_SUCH_CHECK_REQUEST");
  assert.deepEqual(rec({ by: "cpa3" }), absent, "a target the checker may not see answers as absent");
  assert.deepEqual(rec({ by: "gone" }), absent);
  refused(rec({ by: "cpa2" }), "CHECK_NOT_YOURS");
  refused(rec({ request: untaken.request }), "CHECK_NOT_YOURS");
  refused(rec({ by: "cpa2", verdict: "nonsense" }), "CHECK_NOT_YOURS");   // before the verdict
  for (const verdict of [null, "approve", "Check", ""]) refused(rec({ verdict }), "CHECK_VERDICT_UNKNOWN");
  refused(rec({ verdict: "maybe", reason: null }), "CHECK_VERDICT_UNKNOWN");   // before the reason
  for (const reason of [undefined, null, "", "   \n "]) refused(rec({ reason }), "CHECK_NO_REASON");
  const long = refused(rec({ reason: "r".repeat(4001) }), "CHECK_REASON_TOO_LONG");
  assert.equal(long.max, 4000);
  refused(rec({ verdict: "check", reason: ` ${"r".repeat(4001)} ` }), "CHECK_REASON_TOO_LONG");
  assert.deepEqual(snapshot(w), before);
});

test("R15: the record carries the checker's handle by value and expertise as membership R24 answers it at that instant: confirmed, self-declared or null; one per request", () => {
  const w = seeded();
  /** @type {[string, string | null][]} */
  const cases = [["cpa2", "confirmed"], ["cpa1", "self-declared"], ["plain", null]];
  for (const [by, expertise] of cases) {
    const r = asked(w);
    w.t.checkTake({ request: r.request, by });
    const at = iso(NOW + 1000);
    const out = w.t.checkRecord({ request: r.request, verdict: "concern", reason: "  the total omits line 4  ", by, now: at });
    assert.equal(out.ok, true);
    const { ok, ...record } = out;
    assert.deepEqual(Object.keys(record), ["check", "request", "target", "checker", "handle", "label", "expertise", "verdict", "reason", "at"]);
    assert.match(record.check, /^chk-[a-z0-9]{16}$/);
    assert.deepEqual({ ...record, check: null }, { check: null, request: r.request, target: FIND, checker: by, handle: `h-${by}`,
      label: "CPA", expertise, verdict: "concern", reason: "the total omits line 4", at }, by);
    // one record per request: the first is answered
    const again = refused(w.t.checkRecord({ request: r.request, verdict: "check", by }), "CHECK_ALREADY_RECORDED");
    assert.deepEqual(again.record, record);
    // the handle is held by value
    w.run(`UPDATE members SET handle=? WHERE member_id=?`, `renamed-${by}`, by);
    assert.equal(present(w.t.checksOf({ target: FIND, viewer: "member:olga" }).find((c) => c.check === record.check), "handle").handle, `h-${by}`);
    w.run(`UPDATE members SET handle=? WHERE member_id=?`, `h-${by}`, by);
  }
  // a confirmation withdrawn reads as not declared (R106's reading); a "check" verdict needs no reason, and a blank reads null
  assert.equal(w.membership.expertiseConfirm({ memberId: "cpa2", label: "CPA", by: "ada", withdraw: true }).ok, true);
  const r = asked(w);
  w.t.checkTake({ request: r.request, by: "cpa2" });
  const out = okOf(w.t.checkRecord({ request: r.request, verdict: "check", reason: "   ", by: "cpa2" }), "the check");
  assert.deepEqual([out.expertise, out.reason, out.verdict], [null, null, "check"]);
  // a request to a named member has no label, so no expertise
  const named = asked(w, { label: null, member: "cpa2" });
  w.t.checkTake({ request: named.request, by: "cpa2" });
  const n = okOf(w.t.checkRecord({ request: named.request, verdict: "check", by: "cpa2" }), "the check");
  assert.deepEqual([n.label, n.expertise], [null, null]);
});

test("R15: the check gates nothing: no capability, sight, grade or act changes with it or its expertise", () => {
  const w = seeded();
  const r = asked(w);
  w.t.checkTake({ request: r.request, by: "cpa2" });
  /** @param {Reads} x */
  const others = (x) => x.all(`SELECT name FROM sqlite_master WHERE type='table' AND name NOT IN (${TASKS_TABLES.map(() => "?").join(",")})
                                AND name NOT LIKE 'sqlite_%' ORDER BY name`, ...TASKS_TABLES)
    .map(({ name }) => [name, x.all(`SELECT * FROM "${name}"`)]);
  const facts = () => ["olga", "cpa1", "cpa2", "plain", "cpa3"].map((m) => [w.membership.memberFacts(m),
    w.membership.inSight(FIND, `member:${m}`), w.membership.inSight(OTHER, `member:${m}`),
    w.membership.isProjectOwner(PRJ, m), w.membership.expertiseList({ memberId: m })]);
  const [tablesBefore, factsBefore] = [others(w), facts()];
  assert.equal(w.t.checkRecord({ request: r.request, verdict: "concern", reason: "wrong", by: "cpa2" }).ok, true);
  assert.deepEqual(others(w), tablesBefore, "no other module's table is written");
  assert.deepEqual(facts(), factsBefore, "rights, sight and expertise unchanged");
});

/* ---- R16 ---- */

test("R16: checkRequests answers the viewer's own requests newest first, untaken as null, then taken and checked, paged with truncated and next", () => {
  const w = seeded();
  /** @type {{request: string}[]} */
  const made = [];
  for (let i = 0; i < 5; i++) made.push(asked(w, { now: iso(NOW + i * 1000), note: `n${i}` }));
  const ids = made.map((m) => m.request);
  ask(w, { target: PRJ2, by: "plain", label: null, member: "plain" });   // another member's: never olga's
  const all = w.t.checkRequests({ viewer: "member:olga" });
  assert.deepEqual([all.ok, all.limit, all.truncated, all.next], [true, 200, false, null]);
  assert.deepEqual(all.requests.map((q) => q.request), made.map((m) => m.request).reverse());
  assert.deepEqual(all.requests[4], { request: ids[0], target: FIND, label: "CPA", member: null, note: "n0",
    at: iso(NOW), addressed: 2, taken: null, check: null }, "no one has taken it: the requester sees that");
  // taken, then checked
  w.t.checkTake({ request: ids[0], by: "cpa1", now: iso(NOW + 9000) });
  assert.deepEqual(present(w.t.checkRequests({ viewer: "member:olga" }).requests[4], "taken").taken, { handle: "h-cpa1", at: iso(NOW + 9000) });
  const rec = w.t.checkRecord({ request: ids[0], verdict: "check", by: "cpa1" });
  const { ok, ...record } = rec;
  assert.deepEqual(present(w.t.checkRequests({ viewer: "member:olga" }).requests[4], "check").check, record);
  // pages
  const p1 = w.t.checkRequests({ viewer: "member:olga", limit: 2 });
  assert.deepEqual([p1.requests.map((q) => q.request), p1.truncated, p1.next], [[ids[4], ids[3]], true, ids[3]]);
  const p2 = w.t.checkRequests({ viewer: "member:olga", limit: 2, after: p1.next });
  assert.deepEqual([p2.requests.map((q) => q.request), p2.truncated], [[ids[2], ids[1]], true]);
  const p3 = w.t.checkRequests({ viewer: "member:olga", limit: 2, after: p2.next });
  assert.deepEqual([p3.requests.map((q) => q.request), p3.truncated, p3.next], [[ids[0]], false, null]);
  const exact = w.t.checkRequests({ viewer: "member:olga", limit: 5 });
  assert.deepEqual([exact.requests.length, exact.truncated], [5, false], "truncated is measured one past the cap");
  for (const [asked, got] of [[0, 1], [9999, 500], [null, 200], ["x", 200]]) assert.equal(w.t.checkRequests({ viewer: "member:olga", limit: asked }).limit, got);
  assert.deepEqual(w.t.checkRequests({ viewer: "member:olga", after: "chkreq-unknown" }).requests, [], "an unknown cursor names no page");
  // no viewer, a machine, an unrecognised one: no requests
  for (const viewer of [null, "who:knows", "class:admin", MACHINE]) assert.deepEqual(w.t.checkRequests({ viewer }).requests, [], String(viewer));
});

test("R16, R9: a request whose target the viewer may no longer see is left out and not counted", () => {
  const w = seeded();
  const keep = asked(w, { now: iso(NOW) });
  const lost = asked(w, { target: PRJ2, by: "plain", label: null, member: "plain", now: iso(NOW + 1000) });
  const also = asked(w, { target: OTHER, by: "plain", label: null, member: "plain", now: iso(NOW + 2000) });
  assert.deepEqual(w.t.checkRequests({ viewer: "member:plain" }).requests.map((q) => q.request), [also.request, lost.request]);
  w.run(`DELETE FROM project_participants WHERE project_id=? AND member_id='plain'`, PRJ2);
  const after = w.t.checkRequests({ viewer: "member:plain", limit: 1 });
  assert.deepEqual([after.requests, after.truncated, after.next], [[], false, null], "neither shown nor counted toward the page");
  assert.equal(JSON.stringify(after).includes(PRJ2), false);
  assert.equal(present(w.t.checkRequests({ viewer: "member:olga" }).requests[0], "request").request, keep.request);
});

test("R16: checksOf answers every check on a target oldest first, to a viewer who can see it; else [] as for a target with none", () => {
  const w = seeded();
  /** @type {unknown[]} */
  const recs = [];
  /** @type {[number, string][]} */
  const takers = [[2, "cpa2"], [1, "cpa1"]];
  for (const [i, by] of takers) {
    const r = asked(w);
    w.t.checkTake({ request: r.request, by });
    const { ok, ...rec } = w.t.checkRecord({ request: r.request, verdict: "check", by, now: iso(NOW + i * 1000) });
    recs.push(rec);
  }
  assert.deepEqual(w.t.checksOf({ target: FIND, viewer: "member:plain" }), [recs[1], recs[0]], "oldest first");
  assert.deepEqual(w.t.checksOf({ target: FIND, viewer: "class:admin" }).length, 2);
  assert.deepEqual(w.t.checksOf({ target: FIND, viewer: "member:cpa3" }), [], "a target the viewer may not see");
  assert.deepEqual(w.t.checksOf({ target: LOOSE, viewer: "member:cpa3" }), [], "as one with none");
  for (const q of [{ target: FIND }, { target: FIND, viewer: "who:knows" }, {}, null, "x", { target: 7, viewer: "class:admin" }])
    assert.deepEqual(w.t.checksOf(q), []);
});

test("R16: the reads write nothing and never throw, even on a store without the tables", () => {
  const w = seeded();
  ask(w);
  const before = snapshot(w);
  w.t.checkRequests({ viewer: "member:olga" }); w.t.checksOf({ target: FIND, viewer: "member:olga" });
  assert.deepEqual(snapshot(w), before);
  for (const t of TASKS_TABLES) w.db.exec(`DROP TABLE ${t}`);
  assert.deepEqual(w.t.checkRequests({ viewer: "member:olga" }), { ok: true, requests: [], limit: 200, truncated: false, next: null });
  assert.deepEqual(w.t.checksOf({ target: FIND, viewer: "member:olga" }), []);
  for (const q of [null, undefined, 7, []]) { assert.equal(w.t.checkRequests(q).ok, true); assert.deepEqual(w.t.checksOf(q), []); }
});

/* ---- R17 ---- */

test("R17: requests, takes and checks are append-only: no act updates or deletes a row of them, and a request's row never changes", () => {
  const w = seeded();
  const r = asked(w);
  const req = w.all(`SELECT * FROM check_requests`);
  const mark = w.statements.length;
  w.t.checkTake({ request: r.request, by: "cpa1" });
  w.t.checkTake({ request: r.request, by: "cpa2" });
  w.t.checkRecord({ request: r.request, verdict: "concern", reason: "x", by: "cpa1" });
  w.t.checkRecord({ request: r.request, verdict: "check", by: "cpa1" });
  w.t.checkRequests({ viewer: "member:olga" });
  const writes = w.statements.slice(mark).filter((q) => /\b(UPDATE|DELETE|REPLACE)\b/i.test(q) && /check_(requests|todos|takes|records)/.test(q));
  assert.deepEqual(writes, [], "only inserts reach this module's check tables");
  assert.deepEqual(w.all(`SELECT * FROM check_requests`), req);
  assert.deepEqual([first(w.all(`SELECT count(*) c FROM check_takes`), "c").c, first(w.all(`SELECT count(*) c FROM check_records`), "c").c], [1, 1]);
});

test("R17 (Design Requirement 12): a machine never requests, takes or records a check, whatever its class", () => {
  const w = seeded();
  const r = asked(w);
  const before = snapshot(w);
  for (const cls of ["admin", "member", "probe", "daemon", "ai"]) {
    const by = `${MACHINE_CLASS_PREFIX}${cls}`;
    refused(ask(w, { by }), "MACHINE_CANNOT_CHECK");
    refused(w.t.checkTake({ request: r.request, by }), "MACHINE_CANNOT_CHECK");
    refused(w.t.checkRecord({ request: r.request, verdict: "check", by }), "MACHINE_CANNOT_CHECK");
  }
  assert.deepEqual(snapshot(w), before);
});

test("R17: each refusal R3 and R13–R15 add carries its row in this module's own family, C-138, its region where it is answered", () => {
  const all = Object.keys(CHECK_REQUEST_CHECKS);
  /* the family's first fifteen are R3's and R13–R15's; R19's two follow (its own test, sign.test.mjs) */
  const codes = all.slice(0, 15);
  assert.deepEqual(codes, ["MACHINE_CANNOT_CHECK", "NO_SUCH_CHECK_TARGET", "CHECK_NOT_AN_OWNER", "CHECK_ADDRESS_ONE",
    "CHECK_MEMBER_REFUSED", "CHECK_NOTE_TOO_LONG", "NO_SUCH_CHECK_REQUEST", "CHECK_ALREADY_TAKEN", "CHECK_NOT_YOURS",
    "CHECK_VERDICT_UNKNOWN", "CHECK_NO_REASON", "CHECK_REASON_TOO_LONG", "CHECK_ALREADY_RECORDED", "CHECK_NOT_FORWARDED",
    "CHECK_CLOSES_BY_RECORD"]);
  assert.deepEqual(Object.values(CHECK_REQUEST_CHECKS).map((r) => r.check), all.map((_, i) => `C-138.${i + 1}`), "numbered in order, no gap");
  const src = readFileSync(new URL("../../../src/tasks/index.mjs", import.meta.url), "utf8");
  for (const [code, r] of Object.entries(CHECK_REQUEST_CHECKS)) {
    assert.ok(Object.isFrozen(r) && r.translation.length > 20, code);
    assert.match(r.where, /^src\/tasks\/index\.mjs \S+ > is-[a-z-]+$/, code);
    const [fn, region] = r.where.replace("src/tasks/index.mjs ", "").split(" > ");
    const span = new RegExp(`DEC-49 REGION ${region}\\b([\\s\\S]*?)END DEC-49 REGION ${region}\\b`).exec(src);
    assert.ok(span && (span[1] ?? "").includes(`"${code}"`), `${code} is answered inside its region ${region}`);
    assert.ok(src.includes(`  ${fn}(`), `${fn} is a function of the module`);
  }
  // every refusal the five acts and R3's two arms can answer is a row here, or membership's own EXPERTISE_NO_LABEL
  const w = seeded();
  /** @type {Set<unknown>} */
  const seen = new Set();
  const r = asked(w);
  const answers = [ask(w, { by: MACHINE }), ask(w, { target: "INFO-2026-9999-none" }), ask(w, { by: "cpa1" }), ask(w, { label: null }),
    ask(w, { label: " " }), ask(w, { label: null, member: "gone" }), ask(w, { note: "x".repeat(1001) }),
    w.t.checkTake({ request: "none", by: "cpa1" })].map(rowOf);
  const todo = textOf(first(todos(w, r.request), "id").id, "id");
  answers.push(rowOf(w.t.taskForward({ id: todo, to: "plain", actor: "cpa1" })));
  w.t.checkTake({ request: r.request, by: "cpa1" });
  answers.push(...[w.t.checkTake({ request: r.request, by: "cpa2" }), w.t.taskResolve({ id: todo, actor: "cpa1" }),
    w.t.checkRecord({ request: r.request, verdict: "check", by: "cpa2" }), w.t.checkRecord({ request: r.request, verdict: "x", by: "cpa1" }),
    w.t.checkRecord({ request: r.request, verdict: "concern", by: "cpa1" }),
    w.t.checkRecord({ request: r.request, verdict: "check", reason: "r".repeat(4001), by: "cpa1" })].map(rowOf));
  w.t.checkRecord({ request: r.request, verdict: "check", by: "cpa1" });
  answers.push(rowOf(w.t.checkRecord({ request: r.request, verdict: "check", by: "cpa1" })));
  const rows = new Map(Object.entries(CHECK_REQUEST_CHECKS));
  for (const a of answers) {
    assert.equal(a.ok, false);
    assert.equal(a.reason, a.code, "the code a door reads first is the row's code");
    seen.add(a.code);
    if (a.code === "EXPERTISE_NO_LABEL") continue;
    /* the code's row; a code with none, the read throws as reading a member of no row would */
    const at = present(typeof a.code === "string" ? rows.get(a.code) : undefined, "check");
    assert.deepEqual([a.check, a.translation], [at.check, at.translation]);
  }
  assert.deepEqual([...seen].filter((c) => c !== "EXPERTISE_NO_LABEL").sort(), [...codes].sort(), "every row is reached");
});

test("R17: no place is named in the check acts' behaviour or outward text", () => {
  const places = /\b(oakland|alameda|california|berkeley|ca\.gov|oaklandca)\b/i;
  for (const r of Object.values(CHECK_REQUEST_CHECKS)) assert.equal(places.test(r.translation), false, r.check);
  const w = seeded();
  const r = asked(w);
  w.t.checkTake({ request: r.request, by: "cpa1" });
  w.t.checkRecord({ request: r.request, verdict: "check", by: "cpa1" });
  const text = JSON.stringify([w.all(`SELECT subject_text, subject_desc FROM tasks`), w.t.checkRequests({ viewer: "member:olga" }),
    w.t.checksOf({ target: FIND, viewer: "member:olga" })]);
  assert.equal(places.test(text), false);
});

/* ---- R10 (K3145): through the door's stamping ---- */

/* The control plane stamps a session's `by` in the viewer's form (`member:<id>`; the founder's bare `admin`, a machine's
   `class:<cls>`; admission's resolveSession, control-plane R53's `stampOf.by`) and the viewer likewise, in the address. */
/* the ops as the door answers them under the stamps; a test asks the one it names (`door(w, by, body).checkrequest()`) */
/**
 * @param {{t: Tasks}} w
 * @param {string | null} by @param {TasksOpsBody} body
 */
const door = (w, by, body) => {
  const q = new URLSearchParams(); if (by !== null) { q.set("by", by); q.set("viewer", by); }
  return tasksOps(w.t, new URL(`http://do/x?${q}`), body);
};

test("R13–R16, R10 (K3145): through the door's stamping, `by=member:<id>` asks, takes and records as that member, never as `member:member:<id>`", () => {
  const w = seeded();
  const r = okOf(door(w, "member:olga", { target: FIND, label: "CPA", note: "please" }).checkrequest(), "the request");
  assert.deepEqual([r.ok, r.addressed], [true, 2], JSON.stringify(r));
  assert.equal(first(w.all(`SELECT by FROM check_requests WHERE request=?`, r.request), "by").by, "olga", "recorded under the member, folded once");
  assert.equal(first(historyOf(first(todos(w, r.request), "history").history), "actor").actor, "olga");
  const took = okOf(door(w, "member:cpa1", { request: r.request }).checktake(), "the take");
  assert.deepEqual([took.ok, took.taken.handle], [true, "h-cpa1"], JSON.stringify(took));
  assert.equal(first(w.all(`SELECT taker FROM check_takes WHERE request=?`, r.request), "taker").taker, "cpa1");
  assert.equal(alreadyOf(door(w, "member:cpa1", { request: r.request }).checktake()), true, "the taker again, by the same stamp");
  refused(door(w, "member:cpa2", { request: r.request }).checktake(), "CHECK_ALREADY_TAKEN");
  const rec = okOf(door(w, "member:cpa1", { request: r.request, verdict: "concern", reason: "the sum" }).checkrecord(), "the check");
  assert.deepEqual([rec.ok, rec.checker, rec.handle, rec.expertise], [true, "cpa1", "h-cpa1", "self-declared"], JSON.stringify(rec));
  // the reads, under the viewer stamp the door sets beside it
  assert.deepEqual(door(w, "member:olga", {}).checkrequests().requests.map((q) => q.request), [r.request]);
  assert.equal(door(w, null, {}).checksof().length, 0, "unstamped: nothing");
  assert.equal(tasksOps(w.t, new URL(`http://do/x?viewer=member%3Aolga&target=${FIND}`), {}).checksof().length, 1);
  // the stamp and a bare id (a caller in process) are one member: each refusal answers alike
  for (const a of [{ target: FIND, label: "CPA" }, { target: OTHER, label: "CPA" }, { target: FIND, label: null }])
    assert.deepEqual({ ...door(w, "member:cpa1", a).checkrequest(), request: null },
      { ...w.t.checkRequest({ ...a, by: "cpa1" }), request: null }, JSON.stringify(a));
  // controls: a machine's stamp and an empty one are refused; only one `member:` is folded, so a doubled prefix names no member
  for (const by of ["class:daemon", "member:", null]) refused(door(w, by, { target: FIND, label: "CPA" }).checkrequest(), "MACHINE_CANNOT_CHECK");
  refused(door(w, "member:member:olga", { target: FIND, label: "CPA" }).checkrequest(), "NO_SUCH_CHECK_TARGET");
  refused(door(w, "member:member:cpa2", { request: asked(w).request }).checktake(), "NO_SUCH_CHECK_REQUEST");
  // the founder's bare `admin` is taken as it is (the K2575 rules over it unchanged)
  assert.deepEqual(door(w, "admin", { target: FIND, label: "CPA" }).checkrequest(), w.t.checkRequest({ target: FIND, label: "CPA", by: "admin" }));
});
