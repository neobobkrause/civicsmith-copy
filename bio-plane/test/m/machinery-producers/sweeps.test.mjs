/* The sweep and working-on-notice statuses (R4, R5; K1036 (8), DEC-111, K1031) at conditionItems' interface (R1),
   copied from queue-producers' `sweeps.test.mjs` (its R26, R27; K1850). `link-sweep.sweepConditions` (its R11; N506) and
   `network-notices.noticesOf` (its R22) are fakes answering in the shapes their requirements publish, filled per test;
   membership and record-core are real, so who is a project's member or owner (membership R65, R74) and who may see a
   sweep's bundle (its R43) are their own. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, byId, NOW, iso } from "./world.mjs";
import { MachineryProducers } from "../../../src/machinery-producers/index.mjs";
import { linkSweepOf, SWEEP_CONDITION_KINDS } from "../../../src/link-sweep/index.mjs";
import { ACTIVITY_METHOD_VERSION } from "../../../src/network-notices/index.mjs";

/** @import { World, ItemsById } from "./world.mjs" */
/** @import { ConditionItemsAnswer, MachineryItem, MachineryProducersDeps, MonitoringDep, Viewer } from "../../../src/machinery-producers/index.mjs" */
/** @import { MemberNotice, MemberAttestation, MissRow } from "../../../src/network-notices/index.mjs" */

/**
 * A condition as `link-sweep.sweepConditions` answers one (its R11), written by a test: the sweep, its kind, since when
 * (null where link-sweep could not date it) and the detail of its kind.
 * @typedef {{sweep: string, kind: "sweep-held-backlog", since: string | null, detail: {backlog: number, limit: number}}
 *   | {sweep: string, kind: "sweep-yield-anomaly", since: string | null, detail: {filed: number, median: number}}
 *   | {sweep: string, kind: "sweep-seed-unreachable", since: string | null,
 *      detail: {seeds: {seed: string, reachability: {state: string}}[]}}
 *   | {sweep: string, kind: "sweep-redirect-out-of-scope", since: string | null,
 *      detail: {redirects: {address: string, target: string}[]}}
 *   | {sweep: string, kind: "sweep-silent", since: string | null, detail: {runs: number}}} TestCondition
 */
/** A condition a fake link-sweep answers, a kind it does not publish or a malformed sweep name among them. Each member
 *  is only read. @typedef {{readonly sweep: string, readonly kind: string, readonly since: string | null, readonly detail: object}} AnyCondition */
/** What link-sweep was asked by: the viewer and the read's instant. @typedef {{viewer: Viewer, now: number}} SweepAsked */
/** What network-notices was asked by: the project and the viewer. @typedef {{project: string, viewer: Viewer}} NoticesAsked */
/** A notice's own facts a test gives `notice`, each else its default.
 *  @typedef {{attestations?: MemberAttestation[], lapse_date?: string | null, missed_monthlies?: MissRow[]}} NoticeFacts */

const DAY = 86400000;
/** @param {ConditionItemsAnswer} r @param {RegExp} re @returns {MachineryItem[]} */
const ofKind = (r, re) => r.items.filter((i) => re.test(i.kind));
/** @param {ConditionItemsAnswer} r @param {RegExp} re @returns {string[]} */
const ids = (r, re) => ofKind(r, re).map((i) => i.id).sort();
/** The item of `id` in a read's items by id, which must stand. @param {ItemsById} m @param {string} id @returns {MachineryItem} */
const itemOf = (m, id) => { const it = m[id]; assert.ok(it, `${id} stands`); return it; };
/** An item's detail, its words (an update-ready item's detail is its release's facts). @param {MachineryItem} it @returns {string} */
const words = (it) => { const d = it.detail; assert.ok(typeof d === "string", "the item's detail is its words"); return d; };
const SWEEP_KINDS = ["sweep-held-backlog", "sweep-yield-anomaly", "sweep-seed-unreachable", "sweep-redirect-out-of-scope", "sweep-silent"];

/* PRJ-1 with its sweep bundle GATH-1 (alice and bob members, olga its owner); PRJ-H with GATH-H, which alice may not see;
   GATH-0 in no project; carl a member of nothing. */
/** @param {() => readonly AnyCondition[]} conditions @returns {{w: World, asked: SweepAsked[]}} */
function sweepWorld(conditions) {
  /** @type {SweepAsked[]} */
  const asked = [];
  const w = world({ linkSweep: { sweepConditions: (a) => { asked.push(a); return { ok: true, conditions: conditions() }; } } });
  for (const m of ["alice", "bob", "olga", "carl", "hana"]) w.member(m);
  w.bundle("PRJ-1", "project"); w.bundle("PRJ-H", "project");
  w.bundle("GATH-1", "information", { title: "Council agendas" }); w.bundle("GATH-H"); w.bundle("GATH-0");
  w.run(`UPDATE bundles SET project='PRJ-1' WHERE bundle_id='GATH-1'`);
  w.run(`UPDATE bundles SET project='PRJ-H' WHERE bundle_id='GATH-H'`);
  w.join("PRJ-1", "olga", { owner: true }); w.join("PRJ-1", "alice"); w.join("PRJ-1", "bob", { state: "leaving" });
  w.join("PRJ-H", "hana");
  return { w, asked };
}

/** @param {string} sweep @param {string} [at] @returns {TestCondition[]} */
const allFive = (sweep, at = iso(NOW - 3 * DAY)) => [
  { sweep, kind: "sweep-held-backlog", since: at, detail: { backlog: 40, limit: 40 } },
  { sweep, kind: "sweep-yield-anomaly", since: at, detail: { filed: 30, median: 3 } },
  { sweep, kind: "sweep-seed-unreachable", since: at, detail: { seeds: [{ seed: "https://x.example/list", reachability: { state: "fetch_failed" } }] } },
  { sweep, kind: "sweep-redirect-out-of-scope", since: at, detail: { redirects: [{ address: "https://x.example/a", target: "https://y.example/b" }] } },
  { sweep, kind: "sweep-silent", since: iso(NOW - 10 * DAY), detail: { runs: 4 } }];

test("R4: one CONDITION for each condition sweepConditions answers the viewer, the five sweep-* kinds, keyed CONDITION::<kind>::<bundle>#<id>, its subject the sweep's bundle, its age from since, its detail the condition's", () => {
  /** @type {TestCondition[]} */
  let conds = allFive("GATH-1#agendas");
  const { w, asked } = sweepWorld(() => conds);
  const r = w.read("alice");
  assert.deepEqual(asked.at(-1), { viewer: "member:alice", now: NOW }, "the viewer and the read's instant are link-sweep's to read by");
  assert.deepEqual(ids(r, /^sweep-/), SWEEP_KINDS.map((k) => `CONDITION::${k}::GATH-1#agendas`).sort(), "each key as stated");
  const m = byId(r);
  for (const c of conds) {
    const it = itemOf(m, `CONDITION::${c.kind}::GATH-1#agendas`);
    assert.deepEqual([it.class, it.kind], ["CONDITION", c.kind]);
    assert.deepEqual(it.subject, { kind: "bundle", id: "GATH-1", sweep: "GATH-1#agendas", sweep_id: "agendas", project: "PRJ-1" },
      "its subject the sweep's bundle");
    const since = c.since;
    assert.ok(since !== null, "each of the five is dated");
    assert.deepEqual(it.age, { state: "determined", since, ms: NOW - Date.parse(since) }, "its age runs from since");
    const basis = it.basis;
    assert.ok(basis.source === "link-sweep.sweepConditions" && "condition" in basis, "its basis carries the condition");
    assert.deepEqual(basis.condition, c.detail, "its detail comes from the condition, whole");
    assert.equal(it.basis.source, "link-sweep.sweepConditions");
    assert.equal(typeof it.summary, "string"); assert.equal(typeof it.detail, "string");
    assert.deepEqual(it.case.ancestors.map((a) => [a.id, a.depth]), [["PRJ-1", 0]], "homed under the sweep's project");
    assert.deepEqual(it.options, [{ id: "opt", on: ["GATH-1"] }], "R7: the acts on the sweep's record, which a member's change answers");
    assert.ok(!("disposition" in it) && !("catalogue_id" in it));
  }
  /* the sentences say what the condition's detail gives */
  assert.match(words(itemOf(m, "CONDITION::sweep-held-backlog::GATH-1#agendas")), /40 of its captures .* limit of 40/);
  assert.match(words(itemOf(m, "CONDITION::sweep-yield-anomaly::GATH-1#agendas")), /filed 30 against a median of 3/);
  assert.match(words(itemOf(m, "CONDITION::sweep-seed-unreachable::GATH-1#agendas")), /https:\/\/x\.example\/list/);
  assert.match(words(itemOf(m, "CONDITION::sweep-redirect-out-of-scope::GATH-1#agendas")), /https:\/\/x\.example\/a to https:\/\/y\.example\/b/);
  assert.match(itemOf(m, "CONDITION::sweep-silent::GATH-1#agendas").summary, /last 4 runs/);
  assert.match(itemOf(m, "CONDITION::sweep-held-backlog::GATH-1#agendas").summary, /"Council agendas" \(agendas\)/);
  /* each kind leaves when its condition leaves, the others standing */
  for (const k of SWEEP_KINDS) {
    conds = allFive("GATH-1#agendas").filter((c) => c.kind !== k);
    const now = ids(w.read("alice"), /^sweep-/);
    assert.ok(!now.includes(`CONDITION::${k}::GATH-1#agendas`), `${k} leaves with its condition`);
    assert.equal(now.length, 4);
  }
  conds = [];
  assert.deepEqual(ids(w.read("alice"), /^sweep-/), [], "nothing stands once link-sweep answers nothing");
  /* a since link-sweep could not date is undetermined, never this read's clock */
  conds = [{ sweep: "GATH-1#agendas", kind: "sweep-held-backlog", since: null, detail: { backlog: 1, limit: 1 } }];
  assert.equal(itemOf(byId(w.read("alice")), "CONDITION::sweep-held-backlog::GATH-1#agendas").age.state, "undetermined");
});

test("R4: it goes to the members of the sweep's project who may see its bundle, and to nobody else", () => {
  /** @type {AnyCondition[]} */
  const conds = [...allFive("GATH-1#agendas"), ...allFive("GATH-H#hidden"), ...allFive("GATH-0#orphan")];
  /* link-sweep gates by sight (its R11); a fake that answers every sweep to every viewer still yields only the right items */
  const { w } = sweepWorld(() => conds);
  const one = SWEEP_KINDS.map((k) => `CONDITION::${k}::GATH-1#agendas`).sort();
  assert.deepEqual(ids(w.read("alice"), /^sweep-/), one, "a joined member");
  assert.deepEqual(ids(w.read("bob"), /^sweep-/), one, "a leaving member is still a member");
  assert.deepEqual(ids(w.read("olga"), /^sweep-/), one, "the owner is a member");
  assert.deepEqual(ids(w.read("carl"), /^sweep-/), [], "a member of no project is told nothing");
  assert.deepEqual(ids(w.read("hana"), /^sweep-/), SWEEP_KINDS.map((k) => `CONDITION::${k}::GATH-H#hidden`).sort(),
    "hana, a member of the other project, sees only its sweep");
  assert.ok(!JSON.stringify(w.read("alice")).includes("GATH-H"), "R6: a sweep whose bundle alice may not see is named nowhere");
  assert.deepEqual(ids(w.read(null, "class:admin"), /^sweep-/), [], "a caller with no member is none of the members it goes to");
  assert.ok(!ofKind(w.read("olga"), /^sweep-/).some((i) => i.id.includes("GATH-0")), "a sweep in no project has no members");
  /* a member who joins the project but may not see the bundle: alice loses sight of GATH-1 when it moves to PRJ-H */
  w.run(`UPDATE bundles SET project='PRJ-H' WHERE bundle_id='GATH-1'`);
  assert.deepEqual(ids(w.read("alice"), /^sweep-/), [], "a member who may not see the sweep's bundle is given nothing");
  /* a kind link-sweep does not publish, or a malformed name, mints nothing */
  conds.length = 0;
  conds.push({ sweep: "GATH-H#hidden", kind: "sweep-other", since: iso(NOW), detail: {} },
             { sweep: "GATH-H", kind: "sweep-silent", since: iso(NOW), detail: {} },
             { sweep: "GATH-H#", kind: "sweep-silent", since: iso(NOW), detail: {} });
  assert.deepEqual(ids(w.read("hana"), /^sweep-/), []);
});

test("R4 (N506): the sweep statuses are read through link-sweep.sweepConditions (its R11), never monitoring's, and the five kinds are link-sweep's own", () => {
  const conds = allFive("GATH-1#agendas");
  const { w, asked } = sweepWorld(() => conds);
  /* negative control: a monitoring that still answered sweep statuses is never asked */
  /** @type {MonitoringDep & {sweepConditions?: () => never}} the world's monitoring fake, which the module is handed */
  const monitoring = w.fakes.monitoring;
  monitoring.sweepConditions = () => { throw new Error("monitoring.sweepConditions was read"); };
  const r = w.read("alice");
  assert.equal(asked.length, 1, "link-sweep is asked once per read");
  assert.deepEqual(ids(r, /^sweep-/), SWEEP_KINDS.map((k) => `CONDITION::${k}::GATH-1#agendas`).sort());
  assert.deepEqual([...MachineryProducers.SWEEP_CONDITION_KINDS], [...SWEEP_CONDITION_KINDS], "the kinds link-sweep exports");
  assert.deepEqual([...SWEEP_CONDITION_KINDS].sort(), [...SWEEP_KINDS].sort());
});

test("R4 (N506): handed no link-sweep dep, the producers read the host's one link-sweep instance (linkSweepOf)", () => {
  const { w } = sweepWorld(() => []);
  /* every dep the world hands but link-sweep, each set on its own member */
  /** @type {MachineryProducersDeps} */
  const deps = {};
  deps.record = w.record;
  deps.membership = w.membership;
  deps.governor = w.fakes.governor;
  deps.capture = w.fakes.capture;
  deps.captureRequests = w.fakes.captureRequests;
  deps.monitoring = w.fakes.monitoring;
  deps.actions = w.fakes.actions;
  deps.networkNotices = w.fakes.networkNotices;
  deps.provenance = w.fakes.provenance;
  const p = new MachineryProducers({ host: w.host, storage: w.host.storage, deps });
  const ls = linkSweepOf(w.host, { record: w.record, membership: w.membership });
  /** @type {unknown} what link-sweep was asked by */
  let asked = null;
  ls.sweepConditions = (a) => { asked = a; return { ok: true, conditions: allFive("GATH-1#agendas").slice(0, 1) }; };
  const r = p.conditionItems({ member: "alice", viewer: "member:alice", now: NOW });
  assert.deepEqual(asked, { viewer: "member:alice", now: NOW });
  assert.deepEqual(ids(r, /^sweep-/), ["CONDITION::sweep-held-backlog::GATH-1#agendas"]);
});

/* PRJ-1 owned by olga and ada, alice a member and not an owner; each notice answered as network-notices R22 answers it. */
/** @param {() => MemberNotice[]} notices @returns {{w: World, asked: NoticesAsked[]}} */
function noticeWorld(notices) {
  /** @type {NoticesAsked[]} */
  const asked = [];
  const w = world({ networkNotices: { noticesOf: (a) => { asked.push(a);
    return { ok: true, project: a.project, notices: a.project === "PRJ-1" ? notices() : [], sealed_weeks: [], methodVersion: ACTIVITY_METHOD_VERSION }; } } });
  for (const m of ["alice", "olga", "ada", "hana"]) w.member(m);
  w.bundle("PRJ-1", "project", { title: "Contracts" }); w.bundle("PRJ-2", "project");
  w.join("PRJ-1", "olga", { owner: true }); w.join("PRJ-1", "ada", { owner: true }); w.join("PRJ-1", "alice");
  w.join("PRJ-2", "hana", { owner: true });
  return { w, asked };
}
/** @param {string} as_of @param {string} [published_at] @param {string} [level] @returns {MemberAttestation} */
const monthly = (as_of, published_at = `${as_of}T00:05:00Z`, level = "Some work") =>
  ({ kind: "monthly", as_of, digest: "digest", published_at, json: { activity: { level } } });
/** @param {string} id @param {string} status @param {NoticeFacts} [extra] @returns {MemberNotice} */
const notice = (id, status, extra = {}) => ({ notice: id, status, opened_at: "2026-05-01T10:00:00Z", revisions: [],
  attestations: extra.attestations ?? [{ kind: "posted", as_of: "2026-05-01", digest: "digest", published_at: "2026-05-01T10:00:00Z", json: { activity: { level: "Active" } } }],
  level: null, next_monthly: status === "open" ? "2026-10-01" : null, lapse_date: extra.lapse_date ?? null,
  missed_monthlies: extra.missed_monthlies ?? [] });

test("R5: notice-attestation-missed, for the owners of a project whose open notice missed a monthly attestation for want of a key, keyed CONDITION::notice-attestation-missed::<notice>; it leaves when one is issued", () => {
  let n = notice("WO-1", "open", { missed_monthlies: [{ month: "2026-08", at: "2026-08-01T00:00:00Z" }] });
  const { w, asked } = noticeWorld(() => [n]);
  const id = "CONDITION::notice-attestation-missed::WO-1";
  const it = byId(w.read("olga"))[id];
  assert.deepEqual(asked.at(-1), { project: "PRJ-1", viewer: "member:olga" }, "read through noticesOf, under the viewer");
  assert.ok(it?.kind === "notice-attestation-missed" && "month" in it.basis, "a missed monthly's item stands");
  assert.deepEqual([it.class, it.kind, it.subject], ["CONDITION", "notice-attestation-missed",
    { kind: "notice", id: "WO-1", project: "PRJ-1", status: "open" }]);
  assert.deepEqual(it.age, { state: "determined", since: "2026-08-01T00:00:00Z", ms: NOW - Date.parse("2026-08-01T00:00:00Z"), days: 31 });
  assert.deepEqual([it.basis.source, it.basis.month, it.basis.recipients_rule], ["network-notices.noticesOf", "2026-08", "project_owners"]);
  assert.deepEqual(it.recipients, w.membership.projectOwners("PRJ-1"), "the project's owners, as membership R65 lists them");
  assert.deepEqual([...it.recipients].sort(), ["ada", "olga"]);
  assert.deepEqual(it.case.ancestors.map((a) => [a.id, a.depth]), [["PRJ-1", 0]]);
  assert.ok(byId(w.read("ada"))[id], "every owner");
  assert.equal(byId(w.read("alice"))[id], undefined, "a member who is not an owner is told nothing");
  assert.equal(byId(w.read("hana"))[id], undefined, "nor the owner of another project");
  assert.equal(byId(w.read(null, "class:admin"))[id], undefined, "nor a caller with no member");
  /* a monthly issued before the miss does not answer it; one issued after it does */
  n = { ...n, attestations: [...n.attestations, monthly("2026-07-01")] };
  assert.ok(byId(w.read("olga"))[id], "an earlier monthly leaves it standing");
  n = { ...n, attestations: [...n.attestations, monthly("2026-09-01")] };
  assert.equal(byId(w.read("olga"))[id], undefined, "it leaves when a monthly is issued");
  /* a later miss raises it again; a stopped notice takes no monthly and raises nothing */
  n = { ...n, missed_monthlies: [...n.missed_monthlies, { month: "2026-10", at: "2026-10-01T00:00:00Z" }] };
  assert.ok(byId(w.read("olga", "member:olga", { now: Date.parse("2026-10-02T00:00:00Z") }))[id]);
  n = { ...n, status: "stopped" };
  assert.equal(byId(w.read("olga"))[id], undefined);
});

test("R5: notice-lapse-near, for the owners while a lapse is due within 7 days, keyed CONDITION::notice-lapse-near::<notice>; it leaves on a revision, a stop or the lapse", () => {
  let n = notice("WO-2", "open", { lapse_date: "2026-09-09", attestations: [monthly("2026-08-01", undefined, "Dormant")] });
  const { w } = noticeWorld(() => [n]);
  const id = "CONDITION::notice-lapse-near::WO-2";
  assert.equal(byId(w.read("olga"))[id], undefined, "8 days before the lapse: not yet");
  n = { ...n, lapse_date: "2026-09-08" };
  const it = byId(w.read("olga"))[id];
  assert.ok(it, "7 days before the lapse");
  assert.ok(it.kind === "notice-lapse-near" && "lapse_date" in it.basis, "a lapse's item");
  assert.deepEqual([it.class, it.kind, it.basis.lapse_date, it.basis.window_days], ["CONDITION", "notice-lapse-near", "2026-09-08", 7]);
  assert.deepEqual(it.age, { state: "determined", since: "2026-09-01T00:00:00Z", ms: 0, days: 0 }, "aged from the day the window opened");
  assert.deepEqual(it.options.map((o) => o.id), ["noticeprepare"], "a revision or a stop answers it (network-notices R6, R11)");
  assert.ok(!("due" in it), "R25: no due on it");
  assert.equal(byId(w.read("alice"))[id], undefined, "a non-owner is told nothing");
  n = { ...n, lapse_date: null };
  assert.equal(byId(w.read("olga"))[id], undefined, "a revision ends the running lapse, and it leaves");
  n = { ...n, lapse_date: "2026-09-08" };
  assert.ok(byId(w.read("olga"))[id]);
  n = { ...n, status: "stopped", lapse_date: null };
  assert.equal(byId(w.read("olga"))[id], undefined, "a stop");
  n = { ...n, status: "lapsed" };
  assert.equal(byId(w.read("olga"))[id], undefined, "the lapse");
});

test("R5: notice-project-closed, for the owners when the project closed while the notice was open, keyed CONDITION::notice-project-closed::<notice>; it leaves after 30 days or on an owner's stop", () => {
  const closedAt = "2026-08-10T12:00:00Z";
  let n = notice("WO-3", "closed", { attestations: [{ kind: "closed", as_of: "2026-08-10", digest: "digest", published_at: closedAt, json: {} }] });
  const { w } = noticeWorld(() => [n]);
  const id = "CONDITION::notice-project-closed::WO-3";
  const it = byId(w.read("olga"))[id];
  assert.ok(it?.kind === "notice-project-closed", "a closing's item stands");
  assert.deepEqual([it.class, it.kind, it.subject.status], ["CONDITION", "notice-project-closed", "closed"]);
  assert.deepEqual(it.age, { state: "determined", since: closedAt, ms: NOW - Date.parse(closedAt), days: 22 });
  assert.deepEqual(it.options.map((o) => o.id), ["noticeprepare"], "the owner's stop, which may add a handoff");
  assert.equal(byId(w.read("alice"))[id], undefined, "a non-owner is told nothing");
  /* R36: 30 local days from the closing's day (2026-08-10, the world's zone UTC): it stands through 2026-09-08 and leaves
     at the first instant of 2026-09-09, never 720 hours after the instant */
  assert.ok(byId(w.read("olga", "member:olga", { now: Date.parse("2026-09-08T23:59:59Z") }))[id], "within 30 days");
  assert.equal(byId(w.read("olga", "member:olga", { now: Date.parse("2026-09-09T00:00:00Z") }))[id], undefined, "after 30 days it leaves");
  n = { ...n, status: "stopped" };
  assert.equal(byId(w.read("olga"))[id], undefined, "an owner's stop");
  /* no other notice state raises it, and an open notice never does */
  n = notice("WO-3", "open");
  assert.deepEqual(ids(w.read("olga"), /^notice-/), []);
});

