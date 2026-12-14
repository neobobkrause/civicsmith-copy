/* network-notices: the activity level (R7, R8, R9, R10, R28) and the attestations that carry it (R12, R13), at the
   module's interface. The member acts are real history entries committed through record-core at stated instants. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createPublicKey, verify } from "node:crypto";
import { seeded, post, prepare, V, MACHINE, NOW, DAY, WEEK, monday, day } from "./fixture.mjs";
import { ACTIVITY_LEVELS, ACTIVITY_METHOD, ACTIVITY_METHOD_VERSION, ACTIVITY_WINDOW, ATTESTATION_FORMAT, levelOf }
  from "../../../src/network-notices/index.mjs";
import { instanceStatement } from "../../../src/attestation/index.mjs";
import { noKeyInstanceSign } from "../attestation/fixtures.mjs";
import { canonicalJson } from "../../../src/record-grammar/json.mjs";
import { createHash } from "node:crypto";
/** @import { World } from "./fixture.mjs" */
/** @import { Activity, AttestationJson, AttestationRow, MemberNotice, MemberNotices, NoticeRefusal, Prepared, PrepareAnswer, RequiredRefusal, Refused }
    from "../../../src/network-notices/index.mjs" */

const A = V("alice");
/** SHA-256, hex, of a text's UTF-8 (`update` reads a text as UTF-8). @type {(s: string) => string} */
const sha = (s) => createHash("sha256").update(s).digest("hex");
/** @type {(w: World, project?: string, who?: string) => Promise<Activity>} */
const postedActivity = async (w, project = w.P, who = "alice") => (await post(w, { project }, who)).attestation.json.activity;
/** @type {(iso: string) => number} */
const at = (iso) => Date.parse(iso);
/** The first notice a member's read of a project answers: the read answered, holding a notice.
 * @param {World} w @param {string} project @param {string} viewer @returns {MemberNotice} */
function firstNotice(w, project, viewer) {
  const read = w.nn.noticesOf({ project, viewer });
  assert.equal(read.ok, true);
  const n = read.notices[0];
  assert.ok(n);
  return n;
}
/** The answer, asserted refused. @param {PrepareAnswer | MemberNotices | NoticeRefusal | RequiredRefusal} r @returns {Refused} */
function refused(r) {
  assert.equal(r.ok, false);
  return r;
}

test("R7 the level is one of five words by counted weeks, with the cut-offs at 0/1, 3/4, 6/7 and 9/10", async () => {
  assert.deepEqual(ACTIVITY_LEVELS.map((l) => [l.level, l.min, l.max]),
    [["Very active", 10, 13], ["Active", 7, 9], ["Some work", 4, 6], ["Quiet", 1, 3], ["Dormant", 0, 0]]);
  const want = { 0: "Dormant", 1: "Quiet", 3: "Quiet", 4: "Some work", 6: "Some work", 7: "Active", 9: "Active", 10: "Very active", 13: "Very active" };
  for (const [k, level] of Object.entries(want)) {
    assert.equal(levelOf(Number(k)), level);
    const w = seeded();
    w.weeksOfWork(w.P, Number(k));
    const a = await postedActivity(w);
    assert.equal(a.weeks_counted, Number(k));
    assert.equal(a.level, level, `${k} counted weeks`);
  }
});

test("R8 R28 a member act is a member-authored write to the project's records; machine, AI and mechanical writes never count, nor do other projects'", async () => {
  const w = seeded();
  /** @type {(i: number) => number} */
  const wk = (i) => monday(NOW) - i * WEEK + DAY;
  w.act(w.P, wk(1), { author: MACHINE });                       /* an AI run's write */
  w.act(w.P, wk(2), { author: "token:ingest" });                /* a machine credential */
  w.act(w.P, wk(3), { author: "claude" });                      /* a non-member author */
  w.act(w.P, wk(4), { author: A, writer: "mechanical" });       /* a mechanical writer */
  w.act(w.Q, wk(5), { author: V("dave") });                     /* another project's record */
  w.act(w.P, wk(6), { author: "" });                            /* no author */
  assert.equal((await postedActivity(w)).weeks_counted, 0, "an AI-only week counts zero");
  /* a member's adoption of a machine draft counts; the draft does not */
  const w2 = seeded();
  const draft = w2.act(w2.P, wk(2), { author: MACHINE });
  w2.act(w2.P, wk(1), { author: V("carol"), bundle: draft });
  w2.commit(w2.P, { at: wk(3), author: V("bob"), type: "project", state: "forming" });   /* the project's own record */
  const a = await postedActivity(w2);
  assert.equal(a.weeks_counted, 2);
});

test("R8 R28 volume never moves the level: fifty acts in one week count as one week", async () => {
  const w = seeded();
  for (let i = 0; i < 50; i++) w.act(w.P, monday(NOW) - WEEK + i * 60000);
  const a = await postedActivity(w);
  assert.equal(a.weeks_counted, 1);
  assert.equal(a.level, "Quiet");
});

test("R9 activity is {level, weeks_counted, window: 13, as_of, method} over the 13 complete weeks before as_of", async () => {
  const w = seeded();
  w.act(w.P, monday(NOW) + 3600000);                 /* this week, not complete: not counted */
  w.act(w.P, monday(NOW) - 13 * WEEK);               /* the window's first instant: counted */
  w.act(w.P, monday(NOW) - 13 * WEEK - 1000);        /* just before the window: not counted */
  const a = await postedActivity(w);
  assert.deepEqual(a, { level: "Quiet", weeks_counted: 1, window: ACTIVITY_WINDOW, as_of: day(NOW), method: ACTIVITY_METHOD_VERSION });
});

test("R10 activityMethod answers the method as fixed text with its version, with no credential; attestations name the version", async () => {
  const w = seeded();
  const m = w.nn.activityMethod();
  assert.equal(m.ok, true);
  assert.equal(m.version, ACTIVITY_METHOD_VERSION);
  assert.deepEqual(m.method, ACTIVITY_METHOD);
  /** @type {("window" | "counted" | "member_act" | "levels" | "never_counted")[]} */
  const fields = ["window", "counted", "member_act", "levels", "never_counted"];
  for (const k of fields) assert.ok(m.method[k], k);
  assert.match(m.method.window, /13 complete UTC ISO weeks/);
  assert.equal(m.method.levels.length, 5);
  assert.equal(JSON.stringify(w.nn.activityMethod()), JSON.stringify(m), "fixed");
  assert.equal((await postedActivity(w)).method, ACTIVITY_METHOD_VERSION);
  /* an earlier attestation keeps naming the version it was computed under: its stored JSON is never re-written */
  const stored = /** @type {{json: string}[]} the module's own table */ (w.rows(`SELECT json FROM nn_attestations`))[0]?.json;
  assert.ok(stored);
  assert.equal(/** @type {AttestationJson} the module's own stored JSON */ (JSON.parse(stored)).activity.method, ACTIVITY_METHOD_VERSION);
});

test("R12 an attestation carries exactly its fields, and is signed (R13) with the instance key over attestation's statement", async () => {
  const w = seeded();
  w.weeksOfWork(w.P, 2);
  w.publish(w.P, "CASE-2026-0001-budget");
  const r = await post(w);
  const json = r.attestation.json;
  assert.deepEqual(Object.keys(json).sort(), ["activity", "as_of", "cases", "format", "group", "kind", "notice", "openings", "revision", "seals", "status"]);
  assert.equal(json.format, ATTESTATION_FORMAT);
  assert.equal(json.kind, "posted");
  assert.equal(json.status, "open");
  assert.equal(json.revision, r.prepared.digest);
  assert.deepEqual(json.cases, [{ case: "CASE-2026-0001-budget", edition: 1 }]);
  assert.deepEqual(json.seals, []);
  assert.deepEqual(json.openings, []);
  const row = /** @type {AttestationRow[]} the module's own table */ (w.rows(`SELECT * FROM nn_attestations`))[0];
  assert.ok(row);
  assert.equal(row.digest, sha(canonicalJson(json) ?? ""));   /* an object always has its text */
  const key = w.attestation.instanceKeys().find((k) => k.key_id === row.key_id);
  assert.ok(key);
  const pub = createPublicKey({ key: { kty: "OKP", crv: "Ed25519", x: Buffer.from(key.public_key, "base64").toString("base64url") }, format: "jwk" });
  assert.equal(verify(null, Buffer.from(instanceStatement(ATTESTATION_FORMAT, row.digest)), pub, Buffer.from(row.signature, "base64")), true);
});

test("R12 a monthly attestation is issued on each month's first day while the notice is open, once; never after a stop", async () => {
  const w = seeded();
  const one = await post(w);
  w.clock.now = at("2026-10-15T00:00:00Z");
  assert.equal((await w.nn.attestTick()).monthly.length, 0, "the notice's own month takes none");
  w.clock.now = at("2026-11-01T00:10:00Z");
  assert.equal(w.nn.attestDue(), w.clock.now);
  const t = await w.nn.attestTick();
  assert.deepEqual(t.monthly.map((m) => [m.kind, m.as_of]), [["monthly", "2026-11-01"]]);
  assert.equal((await w.nn.attestTick()).monthly.length, 0, "each issued once");
  assert.equal(w.nn.attestDue(w.clock.now + 3600000), null);
  assert.equal(w.nn.attestWake(), at("2026-11-02T00:00:00Z"));
  await post(w, { notice: one.notice, final: "stopped" });
  w.clock.now = at("2026-12-01T00:10:00Z");
  assert.equal((await w.nn.attestTick()).monthly.length, 0, "a stopped notice takes no monthly");
  assert.equal(firstNotice(w, w.P, A).attestations.filter((a) => a.kind === "monthly").length, 1);
});

test("R12 a project reaching closed while the notice is open gets a closed attestation at once; an owner may still stop it with a handoff", async () => {
  const w = seeded();
  const one = await post(w);
  w.clock.now += DAY;
  w.close(w.P);
  const t = await w.nn.attestTick();
  assert.deepEqual(t.closed, [one.notice]);
  const n = firstNotice(w, w.P, A);
  assert.equal(n.status, "closed");
  assert.equal(/** @type {AttestationJson} the module's own stored JSON */ (n.attestations.at(-1)?.json).status, "closed");
  w.clock.now = at("2026-11-01T00:10:00Z");
  assert.equal((await w.nn.attestTick()).monthly.length, 0, "a closed notice takes no monthly");
  const stop = await post(w, { notice: one.notice, final: "stopped", handoff: "The council took it up" });
  assert.equal(stop.revision, 2);
  assert.equal(firstNotice(w, w.P, A).status, "stopped");
});

test("R1 R12 R14 R22 (D54, K2442) a HIDDEN project's close is read as an internal caller: the closed attestation, the seal skipped and NOTICE_PROJECT_CLOSED, while every member's own read stays fenced", async () => {
  const w = seeded();
  const LAST = monday(NOW) - WEEK;
  /* P and Q are hidden (no owner made them discoverable), and the founder's viewer sees neither whole (D54) */
  for (const pid of [w.P, w.Q]) {
    assert.equal(w.membership.visibilityOf(pid), "hidden");
    assert.equal(w.membership.sight(pid, "admin"), "existence");
    const s = w.projectStage.projectStage({ project: pid, viewer: "admin" });
    assert.equal(s.ok === false ? s.reason : null, "PROJECT_SEEN_NOT_A_PARTICIPANT");
  }
  const p = await post(w), q = await post(w, { project: w.Q }, "dave");
  w.act(w.P, LAST + DAY);
  w.act(w.Q, LAST + DAY, { author: V("dave") });
  w.close(w.P, { at: LAST + 2 * DAY });
  /* the closed attestation, at once, for the closed hidden project only */
  const t = await w.nn.attestTick();
  assert.deepEqual(t.closed, [p.notice]);
  assert.equal(firstNotice(w, w.P, A).status, "closed");
  assert.equal(firstNotice(w, w.Q, V("dave")).status, "open", "not closed answers not closed");
  /* the seal: the closed hidden project is never sealed; the open hidden one is */
  const s = await w.nn.sealTick();
  assert.deepEqual(s.sealed.map((x) => x.projects), [1]);
  assert.deepEqual(w.rows(`SELECT project FROM nn_week_seals`).map((r) => r.project), [w.Q]);
  /* the owner's change: refused as closed on P, accepted on Q; a stop of P's notice is still taken */
  const closed = await prepare(w, { notice: p.notice, wording: "changed" });
  assert.equal(refused(closed).reason, "NOTICE_PROJECT_CLOSED");
  assert.equal((await prepare(w, { project: w.Q, notice: q.notice, wording: "changed" }, "dave")).ok, true);
  assert.equal((await prepare(w, { notice: p.notice, final: "stopped" })).ok, true);
  /* the internal read widened no member's sight: each read is still fenced by its own viewer */
  assert.equal(refused(w.nn.noticesOf({ project: w.P, viewer: V("dave") })).reason, "NO_SUCH_PROJECT", "dave takes no part in P");
  assert.equal(refused(w.nn.noticesOf({ project: w.Q, viewer: A })).reason, "NO_SUCH_PROJECT", "alice takes no part in Q");
  assert.equal(refused(await prepare(w, { project: w.Q })).reason, "NO_SUCH_PROJECT");
  const founder = refused(w.nn.noticesOf({ project: w.P, viewer: "admin" }));
  assert.deepEqual([founder.reason, ("check" in founder ? founder.check : undefined)], ["PROJECT_SEEN_NOT_A_PARTICIPANT", "C-70.1"], "the founder at EXISTENCE");
  assert.ok(!JSON.stringify(founder).includes("NOTE-"), "nothing of the notices");
});

test("R12 a lapse after two consecutive Dormant monthlies with no revision between; a revision between avoids it", async () => {
  const lapse = seeded();
  const one = await post(lapse);
  lapse.clock.now = at("2026-11-01T00:10:00Z");
  await lapse.nn.attestTick();
  const n1 = firstNotice(lapse, lapse.P, A);
  assert.equal(n1.level?.level, "Dormant");
  assert.equal(n1.lapse_date, "2026-12-01", "the lapse date while one is running");
  lapse.clock.now = at("2026-12-01T00:10:00Z");
  const t = await lapse.nn.attestTick();
  assert.deepEqual(t.lapsed, [one.notice]);
  const n2 = firstNotice(lapse, lapse.P, A);
  assert.equal(n2.status, "lapsed");
  assert.equal(n2.attestations.at(-1)?.kind, "lapsed");
  lapse.clock.now = at("2027-01-01T00:10:00Z");
  assert.equal((await lapse.nn.attestTick()).monthly.length, 0, "a lapsed notice takes no monthly");
  assert.equal(lapse.nn.noticesPublic({}).items.length, 5, "it stays served");

  const kept = seeded();
  const k1 = await post(kept);
  kept.clock.now = at("2026-11-01T00:10:00Z");
  await kept.nn.attestTick();
  kept.clock.now = at("2026-11-20T10:00:00Z");
  await post(kept, { notice: k1.notice, wording: "Still at it" });
  assert.equal(firstNotice(kept, kept.P, A).lapse_date, null);
  kept.clock.now = at("2026-12-01T00:10:00Z");
  const t2 = await kept.nn.attestTick();
  assert.deepEqual(t2.lapsed, []);
  assert.equal(firstNotice(kept, kept.P, A).status, "open");
});

test("R13 a monthly falling due with no key bound is not issued; the miss is stated and the last attested level shown with its date", async () => {
  const w = seeded();
  w.weeksOfWork(w.P, 4);
  await post(w);
  const sign = w.attestation.instanceSign;
  const keyRefusal = await noKeyInstanceSign();
  w.attestation.instanceSign = async () => keyRefusal;
  w.clock.now = at("2026-11-01T00:10:00Z");
  const t = await w.nn.attestTick();
  assert.equal(t.monthly.length, 0);
  assert.deepEqual(t.missed.map((m) => m.month), ["2026-11"]);
  const n = firstNotice(w, w.P, A);
  assert.deepEqual(n.missed_monthlies.map((m) => m.month), ["2026-11"]);
  assert.deepEqual(n.level, { level: "Some work", as_of: "2026-10-01" });
  assert.equal(n.attestations.length, 1);
  /* the key bound again later: the month stays missed, never issued late */
  w.attestation.instanceSign = sign;
  w.clock.now += DAY;
  assert.equal((await w.nn.attestTick()).monthly.length, 0);
});
