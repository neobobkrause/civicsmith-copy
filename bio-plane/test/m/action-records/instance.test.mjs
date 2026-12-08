/* action-records' instance, tables and ops map at its interface (R11, R13, R15; was `actions` R36's six tables, R39;
   new R15, `case-account` R12's form). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, storage, V, M, MACHINE, A, B, HIDDEN, INFO, ledger, progressionsStandIn, standardsStandIn, asHost } from "./fixture.mjs";
import { recordOf, RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
import * as records from "../../../src/action-records/index.mjs";
/** @import { World } from "./fixture.mjs" */

const SIX = ["action_law_proposals", "action_risk_proposals", "action_seeks_proposals", "action_receipts", "action_scopes", "action_promises"];
const SEVEN = [...SIX, "action_stakes"];
const E1 = "ENT-2026-0001-council";
/** One row in each of the six tables for `id`, through the acts. @param {World} w @param {string} id @returns {void} */
function fill(w, id) {
  const ar = w.make();
  const out = [
    ar.actionLawsPropose({ target: id, laws: [{ level: "state", citation: "X" }], proposer: MACHINE, viewer: MACHINE }),
    ar.actionRiskPropose({ target: id, tier: 2, basis: "b", proposer: MACHINE, viewer: MACHINE }),
    ar.actionSeeksPropose({ target: id, seeks: [{ progression: "meeting", entity: E1, stage: "notice" }], proposer: MACHINE, viewer: MACHINE }),
    ar.actionReceipt({ target: id, ord: 0, at: "2026-09-03", how: "by hand", account: "handed over", viewer: MACHINE, author: M }),
    ar.actionScope({ target: id, confidential: true, reason: "r", viewer: MACHINE, author: M }),
    ar.actionPromise({ target: id, kind: "other", text: "t", viewer: MACHINE, author: M }),
    ar.actionStake({ target: id, stake: "we are the school's neighbours", viewer: MACHINE, author: M })];
  for (const r of out) assert.equal(r.ok, true, JSON.stringify(r).slice(0, 200));
}

test("R11 the seven tables (ACTION_RECORDS_TABLES) are this module's, keyed by bundle_id, declared once to record-core's purge as action-records; a bundle's purge clears its rows and no other's; every act answers an invisible action as an absent one", () => {
  assert.deepEqual([...records.ACTION_RECORDS_TABLES], SEVEN);
  assert.ok(Object.isFrozen(records.ACTION_RECORDS_TABLES));
  const w = world({ deps: { progressions: progressionsStandIn() } });
  const mine = w.record.declaredTables().filter((t) => SEVEN.includes(t.name));
  assert.deepEqual(mine.map((t) => [t.name, t.module, t.purge, t.sight]), SEVEN.map((n) => [n, "action-records", "clear", "bundle"]));
  for (const t of SEVEN) assert.ok(w.rows(`PRAGMA table_info(${t})`).some((c) => c.name === "bundle_id"), `${t} keyed by bundle_id`);
  for (const t of SEVEN) assert.equal(records.actionRecordsOwns(t), true, t);
  assert.equal(records.actionRecordsOwns({ name: "action_basis" }), false, "control: actions' own table");
  /* declared once: the same host's second call declares nothing again */
  assert.equal(w.make(), w.r);
  assert.equal(w.record.declaredTables().filter((t) => SEVEN.includes(t.name)).length, 7);
  w.action(A, ledger("sent")); w.action(B, ledger("sent"));
  fill(w, A); fill(w, B);
  w.record.purge({ bundleId: A });
  for (const t of SEVEN) {
    assert.equal(w.row(`SELECT COUNT(*) AS n FROM ${t} WHERE bundle_id=?`, A)?.n, 0, `${t}: the purged action's rows cleared`);
    assert.equal(w.row(`SELECT COUNT(*) AS n FROM ${t} WHERE bundle_id=?`, B)?.n, 1, `${t}: another action's rows kept`);
  }
  w.record.purge({});
  for (const t of SEVEN) assert.equal(w.row(`SELECT COUNT(*) AS n FROM ${t}`)?.n, 0, `${t}: the whole-store purge`);
  /* an invisible action is answered exactly as an absent one, by every act */
  const v = world({ deps: { progressions: progressionsStandIn() } });
  v.hidden(HIDDEN, ledger("sent"));
  const ABSENT = "ACTN-2026-0404-none";
  const vr = v.make();
  /** @param {string} target */
  const asks = (target) => [
    vr.actionLawsPropose({ target, laws: [{ level: "state", citation: "X" }], proposer: M, viewer: M }),
    vr.actionRiskPropose({ target, tier: 2, basis: "b", proposer: M, viewer: M }),
    vr.actionSeeksPropose({ target, seeks: [{ progression: "meeting", entity: E1, stage: "notice" }], proposer: M, viewer: M }),
    vr.actionReceipt({ target, ord: 0, at: "2026-09-03", how: "h", account: "a", viewer: M, author: M }),
    vr.actionScope({ target, confidential: true, reason: "r", viewer: M, author: M }),
    vr.actionPromise({ target, kind: "other", text: "t", viewer: M, author: M }),
    vr.actionStake({ target, stake: "s", viewer: M, author: M })];
  const hid = asks(HIDDEN), abs = asks(ABSENT);
  hid.forEach((r, i) => assert.deepEqual({ ...r, action: null }, { ...abs[i], action: null }, `act ${i}: invisible as absent`));
  for (const r of hid) {
    assert.ok("reason" in r && "action" in r);
    assert.deepEqual([r.reason, r.action], ["NO_SUCH_ACTION", HIDDEN]);
  }
  for (const t of SEVEN) assert.equal(v.row(`SELECT COUNT(*) AS n FROM ${t}`)?.n, 0, t);
  fill(v, HIDDEN); /* control: a viewer who sees it (a machine credential, membership R43) */
});

test("R13 no place is named in this module's behaviour or outward text: with the test profile active, no answer of any act or read names a place", () => {
  const w = world({ profiles: ["test-port-ellery"], deps: { progressions: progressionsStandIn(), standards: standardsStandIn() } });
  assert.deepEqual(w.record.getSetting("jurisdiction_profiles"), ["test-port-ellery"], "the test profile is the active one");
  w.action(A, ledger("sent", "received"));
  w.doc(INFO);
  fill(w, A);
  const ar = w.make();
  const answers = [
    ar.lawProposalsFor(A), ar.riskProposalsFor(A), ar.seeksProposalsFor(A), ar.receiptsOf(A), ar.scopeOf(A), ar.promisesOf(A),
    ar.lawProposalsFor(B), ar.riskProposalsFor(B), ar.seeksProposalsFor(B),
    ar.lawEntries([]), ar.lawEntries([{ level: "x" }]), ar.badRiskTier(A, 9, "the act"), ar.standardSeen("STD-2026-0404-x", M),
    ar.seeksRefusal({ action_kind: "records_request", seeks: [{ progression: "zoning", entity: E1, stage: "x" }] }),
    ar.actionLawsPropose({ target: A, laws: [{ level: "state", citation: "Y" }], proposer: M, viewer: M }),
    ar.actionRiskPropose({ target: A, tier: 3, basis: "b", proposer: M, viewer: M }),
    ar.actionReceipt({ target: A, ord: 1, at: "2026-09-03", how: "h", account: "a", viewer: M, author: M }),
    ar.actionReceipt({ target: A, ord: 0, at: "2026-09-03", how: "h", artifactSha: "e".repeat(64), viewer: M, author: M }),
    ar.actionScope({ target: A, confidential: false, reason: "r", viewer: M, author: M }),
    ar.actionScope({ target: A, confidential: false, reason: "r", viewer: M, author: M }),
    ar.actionPromise({ target: A, kind: "x", text: "t", viewer: M, author: M }),
    ar.actionPromise({ target: A, kind: "other", text: "t", viewer: MACHINE, author: MACHINE }),
    ar.stakeOf(A), ar.actionStake({ target: A, stake: "s", viewer: M, author: M }),
    ar.actionStake({ target: A, stake: "x".repeat(1001), viewer: M, author: M }),
    ar.actionStake({ target: A, stake: "s", viewer: M, author: MACHINE })];
  const text = JSON.stringify(answers);
  for (const place of ["Port Ellery", "Oakland", "Alameda", "California", "Hayward"])
    assert.equal(text.includes(place), false, `no answer names ${place}`);
  /* control: the scan sees a place where one is written (the fixture's counterparty body is in the action's bytes) */
  assert.equal(w.text(A)?.includes("Port Ellery"), true);
});

test("R15 actionRecordsOf answers the one instance per host; its deps reached lazily on the host unless given; at creation it creates its seven tables (the six with actions' DDL), keeping a running store's rows and adding action_law_proposals' standard column where absent", () => {
  const w = world();
  assert.equal(records.actionRecordsOf(asHost(w.host)), w.r, "the same instance, whatever deps a later caller gives");
  assert.equal(records.actionRecordsOf(asHost(w.host), { record: null }), w.r);
  assert.ok(w.r instanceof records.ActionRecords);
  /* deps not given are reached on the host: the real modules */
  assert.equal(typeof w.r.membership?.memberList, "function", "membership on the host");
  assert.equal(typeof w.r.progressions?.readProgression, "function", "progressions on the host");
  assert.equal(typeof w.r.standards?.standardRead, "function", "standards on the host");
  /* given deps win */
  const prog = progressionsStandIn(), std = standardsStandIn();
  const g = world({ deps: { progressions: prog, standards: std } });
  const gr = g.make();
  assert.equal(gr.progressions, prog); assert.equal(gr.standards, std);
  /* a running store's tables, created by actions' DDL before the split and before `standard` existed, keep their rows */
  const st = storage();
  const host = { storage: st };
  const bare = RECORD_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  for (const t of bare.split(";")) if (t.trim()) st.db.exec(t);
  st.db.exec(`CREATE TABLE action_law_proposals (bundle_id TEXT NOT NULL, proposed_by TEXT NOT NULL, ord INTEGER NOT NULL,
    level TEXT NOT NULL, citation TEXT NOT NULL, proposed_at TEXT NOT NULL, PRIMARY KEY (bundle_id, proposed_by, ord))`);
  st.db.exec(`INSERT INTO action_law_proposals VALUES ('${A}', 'class:daemon', 0, 'state', 'Old Act', '2026-01-01T00:00:00Z')`);
  st.db.exec(`CREATE TABLE action_scopes (bundle_id TEXT NOT NULL, seq INTEGER NOT NULL, confidential INTEGER NOT NULL,
    reason TEXT NOT NULL, by TEXT NOT NULL, at TEXT NOT NULL, PRIMARY KEY (bundle_id, seq))`);
  st.db.exec(`INSERT INTO action_scopes VALUES ('${A}', 1, 1, 'kept', 'member:alice', '2026-01-01T00:00:00Z')`);
  const record = recordOf(host, { evidence: null });
  record.migrate();
  const r = records.actionRecordsOf(asHost(host), { record });
  assert.ok(st.sql.exec(`PRAGMA table_info(action_law_proposals)`).toArray().some((c) => c.name === "standard"), "standard added");
  assert.deepEqual(r.lawProposalsFor(A).proposals.map((p) => p.laws), [[{ level: "state", citation: "Old Act" }]], "rows kept, no data move");
  assert.equal(r.confidential(A), true, "a scope stated before the split stands");
  for (const t of SIX) assert.ok(st.sql.exec(`SELECT name FROM sqlite_master WHERE type='table' AND name=?`, t).toArray().length, t);
  r.migrate(); /* running it again changes nothing */
  assert.equal(r.lawProposalsFor(A).proposals.length, 1);
});

test("R15 a refused declaration is thrown at creation and no instance is kept; control: a host with its tables undeclared creates one", () => {
  const w = world({ create: false });
  const held = w.record.declarePurge("someone-else", ["action_scopes"]);
  assert.equal(held.ok === false, false, "the other module's declaration stands");
  assert.throws(() => w.make(), /action-records: its tables could not be declared \(TABLE_DECLARED/);
  assert.throws(() => w.make(), /TABLE_DECLARED/, "no instance was kept: a second call declares again");
  assert.equal(w.record.declaredTables().filter((t) => t.module === "action-records").length, 0, "nothing declared");
  const ok = world({ create: false });
  assert.ok(ok.make() instanceof records.ActionRecords);
});

test("R15 actionRecordsOps publishes one route arm per act, each answering exactly what its act answers; the target from the query, else the body; the stamps from the query only; a catalogue-backed refusal with its row", () => {
  const w = world({ deps: { progressions: progressionsStandIn() } });
  w.action(A, ledger("sent"));
  const ar = w.make();
  /** @param {string} qs @param {unknown} [body] */
  const ops = (qs, body = null) => records.actionRecordsOps(ar, new URL(`https://x/?${qs}`), body);
  /* one arm per act of R1–R6, R17 and R19 */
  const served = Object.keys(ops(""));
  assert.equal(served.length, 8, "one arm per act");
  assert.ok(served.includes("actionstake") && served.includes("actioninquiry"), "R17 and R19 ride on the same map");
  const arms = ops("");
  for (const f of [arms.actionlawspropose, arms.actionseekspropose, arms.actionriskpropose, arms.actionreceipt, arms.actionscope,
    arms.actionpromise, arms.actionstake, arms.actioninquiry]) assert.equal(typeof f, "function");
  /* the stamps are the query's: a body naming another proposer, author or viewer is not read */
  const lp = ops(`target=${A}&viewer=${MACHINE}&proposer=${MACHINE}`, { laws: [{ level: "state", citation: "X" }], proposer: M, viewer: M }).actionlawspropose();
  assert.ok(lp.ok);
  assert.deepEqual([lp.ok, lp.proposal.by], [true, MACHINE]);
  const noStamp = ops(`target=${A}`, { laws: [{ level: "state", citation: "X" }], proposer: M }).actionlawspropose();
  assert.ok("reason" in noStamp);
  assert.equal(noStamp.reason, "NO_AUTHOR", "a body's proposer never stamps");
  const sc = ops(`viewer=${M}&author=${M}`, { target: A, confidential: true, reason: "r", author: V("bob") }).actionscope();
  assert.ok(sc.ok);
  assert.deepEqual([sc.ok, sc.by, sc.target], [true, M, A], "the target from the body when the query has none; the author the query's");
  const scNo = ops(`viewer=${M}`, { target: A, confidential: false, reason: "r", author: M }).actionscope();
  assert.ok("reason" in scNo);
  assert.equal(scNo.reason, "MACHINE_CANNOT_SET_SCOPE", "a body's author never stamps");
  assert.ok("check" in scNo && "translation" in scNo && scNo.check && scNo.translation, "with its row");
  /* the query's target wins over the body's */
  const elsewhere = ops(`target=ACTN-2026-0404-x&viewer=${M}&proposer=${M}`, { target: A, tier: 1, basis: "b" }).actionriskpropose();
  assert.ok("reason" in elsewhere);
  assert.equal(elsewhere.reason, "NO_SUCH_ACTION");
  /* tier and basis from the query, else the body */
  const rk = ops(`target=${A}&viewer=${M}&proposer=${M}&tier=2`, { tier: 3, basis: "from the body" }).actionriskpropose();
  assert.ok(rk.ok);
  assert.deepEqual([rk.ok, rk.proposal.tier, rk.proposal.basis], [true, 2, "from the body"]);
  const bt = ops(`target=${A}&viewer=${M}&proposer=${M}&tier=9&basis=b`).actionriskpropose();
  assert.ok("reason" in bt && "check" in bt);
  assert.deepEqual([bt.reason, bt.check], ["BAD_RISK_TIER", "C-90.2"]);
  /* seeks from the body, else the query */
  const sk = ops(`target=${A}&viewer=${M}&proposer=${M}&seeks=${encodeURIComponent(JSON.stringify([{ progression: "budget", entity: E1, stage: "adopted" }]))}`).actionseekspropose();
  assert.ok(sk.ok);
  assert.deepEqual([sk.ok, sk.proposal.seeks.map((x) => x.stage)], [true, ["adopted"]]);
  /* receipt and promise: every field from the query, else the body */
  const rc = ops(`target=${A}&viewer=${M}&author=${M}`, { ord: 0, kind: "service", at: "2026-09-03", how: "post", party: "clerk", account: "a" }).actionreceipt();
  assert.ok(rc.ok);
  assert.deepEqual([rc.ok, rc.kind, rc.party, rc.how], [true, "service", "clerk", "post"]);
  const pm = ops(`target=${A}&viewer=${M}&author=${M}&kind=embargo`, { kind: "other", text: "until the 9th" }).actionpromise();
  assert.ok(pm.ok);
  assert.deepEqual([pm.ok, pm.kind, pm.text], [true, "embargo", "until the 9th"]);
  const ends = ops(`target=${A}&viewer=${M}&author=${M}&ends=${pm.seq}`, { kind: "embargo", text: "lifted" }).actionpromise();
  assert.ok(ends.ok && "ends" in ends);
  assert.deepEqual([ends.ok, ends.ends], [true, pm.seq]);
  /* exactly what the act answers: the same call through the act and through the op (on twin worlds) */
  const twin = () => { const t = world(); t.action(A, ledger("sent")); return t; };
  const t1 = twin(), t2 = twin();
  const viaAct = t1.make().actionPromise({ target: A, kind: "other", text: "t", viewer: M, author: M });
  const viaOp = records.actionRecordsOps(t2.make(), new URL(`https://x/?target=${A}&kind=other&text=t&viewer=${M}&author=${M}`), null).actionpromise();
  assert.deepEqual(viaOp, viaAct);
});
