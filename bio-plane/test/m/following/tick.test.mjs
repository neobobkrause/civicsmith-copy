/* following R12–R14, R16, R17: due, wake and the tick for `scheduler`; what members see; the invariants. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, body, MEMBER, OUTSIDER, MACHINE, T0, DAY } from "./fixture.mjs";
import { FOLLOWING_TABLES } from "../../../src/following/index.mjs";
/** @import { Following, FollowListener, TickRead } from "../../../src/following/index.mjs" */
/** @import { ListenerRefused } from "../../../src/member-roster/index.mjs" */

/** The part of a world the helpers use: following over it. @typedef {{readonly f: Following}} FollowingWorld */
/** What a test hands `followRegister` over the address, author and viewer `reg` names: any of the members
 *  `followRegister` takes, each as it takes it. @typedef {{address?: unknown, render?: unknown, gated?: unknown, cadence?: unknown,
 *  home?: unknown, ends?: unknown, proceeding?: unknown, author?: unknown, viewer?: unknown}} RegisterExtra */
/** What a listener is told (following R19): the follow and its next due instant, null when it is ended.
 *  @typedef {{follow: number | string, due: string | null}} Told */
/** The columns record-core declares for every table, read by name below. @typedef {"purge" | "expunge" | "export" | "sight" | "derive" | "version_chain"} TableClass */

/** The address of the test's register `n`. @param {number} n @returns {string} */
const REG = (n) => `https://registry.ellery.example/r/${n}`;
/** A member's follow of register `n`. @param {FollowingWorld} w @param {number} n @param {RegisterExtra} [x] */
const reg = (w, n, x = {}) => w.f.followRegister({ address: REG(n), author: MEMBER, viewer: MEMBER, ...x });
/** The reason of an act's answer: a refusal's, none when the act was recorded (read as before: absent is undefined).
 *  @param {object} r @returns {unknown} */
const reasonOf = (r) => ("reason" in r ? r.reason : undefined);
/** The follow a tick's read names, failing the test where it names none (a per-meeting capture's read): there the old
 *  read answered undefined, which none of the follows the test expects is. @param {TickRead} r @returns {number} */
const followOfRead = (r) => {
  if (!("follow" in r)) assert.fail(`no follow read: ${JSON.stringify(r)}`);
  return r.follow;
};

test("R12 due while any follow or per_meeting capture is due; wake is the earliest instant one falls due, or null; a follow is due daily from its last read unless it names a longer cadence", async () => {
  const w = world();
  assert.equal(w.f.followDue(T0), false);
  assert.equal(w.f.followWake(T0), null, "no follow, no wake");
  reg(w, 1);
  reg(w, 2, { cadence: "weekly" });
  assert.equal(w.f.followDue(T0), true, "never read: due now");
  assert.equal(w.f.followWake(T0), T0);
  w.serve(REG(1), "a"); w.serve(REG(2), "b");
  await w.f.followTick(T0);
  assert.equal(w.f.followDue(T0 + 1000), false);
  assert.equal(w.f.followWake(T0 + 1000), T0 + DAY, "the daily follow is next, a day from its read");
  assert.equal(w.f.followDue(T0 + DAY), true);
  await w.f.followTick(T0 + DAY);
  assert.equal(w.f.followWake(T0 + DAY + 1000), T0 + 2 * DAY);
  w.f.unfollow({ follow: 1, author: MEMBER });
  assert.equal(w.f.followWake(T0 + DAY + 1000), T0 + 7 * DAY, "the weekly follow, seven days from its read");
  /* a per_meeting capture is a candidate too */
  const b = body(w);
  w.bundle("INFO-2026-0100-agenda");
  w.watched.push({ bundle: "INFO-2026-0100-agenda", address: "https://ellery.example/agenda" });
  w.f.perMeetingBody({ address: "https://ellery.example/agenda", body: b, notice: "notice_of_sitting", author: MEMBER, viewer: MEMBER });
  assert.equal(w.f.followWake(T0 + DAY + 1000), Date.parse("2026-10-12T10:00:00Z"));
});

test("R13 a tick reads at most 50 due subjects, oldest due first or in the rank's order, each claimed under the host's epoch so a retry never reads one twice; it answers its fields, and paused it reads nothing", async () => {
  const w = world();
  for (let i = 1; i <= 55; i++) { reg(w, i); w.serve(REG(i), `r${i}`); }
  /* make 1–5 the oldest due: read once, a day and more ago */
  const t = await w.f.followTick(T0);
  assert.deepEqual(Object.keys(t).sort(), ["at", "captured", "configured", "epoch", "failed", "member_act_required", "paused", "read", "unscheduled"].sort());
  assert.equal(t.configured, true);
  assert.equal(t.read.length, 50);
  assert.deepEqual(t.read.map(followOfRead), Array.from({ length: 50 }, (_, i) => i + 1), "never read, then by id");
  /* the five left over are the oldest due on the next tick */
  const t2 = await w.f.followTick(T0 + 1000);
  assert.deepEqual(t2.read.map(followOfRead), [51, 52, 53, 54, 55]);
  /* the rank's order, offered as {kind, id, waitingSince} */
  let offered = null;
  const rank = (items) => { offered = items; return [...items].reverse(); };
  const t3 = await w.f.followTick(T0 + DAY + 5000, rank);
  assert.equal(offered.length, 55);
  assert.deepEqual([offered[0].kind, offered[0].id, offered[0].waitingSince], ["follow:register", "follow:1", T0 + DAY]);
  assert.deepEqual(t3.read.slice(0, 3).map(followOfRead), [55, 54, 53]);
  /* a throwing rank leaves the order read */
  const t4 = await w.f.followTick(T0 + 3 * DAY, () => { throw new Error("x"); });
  assert.ok(t4.read[0]);
  assert.equal(followOfRead(t4.read[0]), 1);
  /* a retry under an open epoch reads no subject twice: one failed, so the epoch stays open */
  const w2 = world();
  reg(w2, 1); reg(w2, 2);
  w2.serve(REG(1), "a");                           /* REG(2) does not answer */
  const a = await w2.f.followTick(T0);
  assert.equal(a.failed.length, 1);
  const before = w2.fetches.length;
  const b = await w2.f.followTick(T0 + 1000);
  assert.equal(w2.fetches.length, before, "both subjects were claimed under the open epoch");
  assert.ok("skipped" in b, "the tick says what it skipped");
  assert.deepEqual(b.skipped, ["follow:2"]);
  /* not re-entrant */
  w2.sweepHost.running.add("following");
  const busy = await w2.f.followTick(T0 + 2000);
  assert.ok("busy" in busy, "the tick says it is busy");
  assert.equal(busy.busy, true);
  w2.sweepHost.running.delete("following");
  /* paused: nothing read, and it says so */
  w2.pause(true);
  const p = await w2.f.followTick(T0 + 2 * DAY);
  assert.equal(p.paused.paused, true);
  assert.equal(p.read.length + p.captured.length, 0);
  assert.equal(w2.fetches.length, before);
});

test("R14 follows answers every follow the viewer may see with its subject, author, period, cadence, last read, next due and unscheduled reason, so a follow not being read is visible without a tick", async () => {
  const w = world();
  const b = body(w);
  w.project("PRJ-2026-0001-a");
  w.bundle("INFO-2026-0002-a", { project: "PRJ-2026-0001-a" });
  w.f.followBody({ body: b, from: "2026-09-01", until: "2026-12-31", cadence: "weekly", author: MEMBER, viewer: MEMBER });
  reg(w, 1, { home: "INFO-2026-0002-a" });
  reg(w, 2, { gated: { kind: "account" } });
  w.bundle("INFO-2026-0100-agenda");
  w.watched.push({ bundle: "INFO-2026-0100-agenda", address: "https://ellery.example/agenda" });
  const items = w.f.follows({ viewer: MEMBER }).items;
  const bf = items.find((i) => i.kind === "body");
  assert.ok(bf && "author" in bf, "the body's follow is listed with its author");
  const subject = bf.subject;
  assert.deepEqual(["id" in subject ? subject.id : undefined, bf.author, bf.period, bf.cadence, bf.last_read, bf.next_due], [b, MEMBER, { from: "2026-09-01", until: "2026-12-31" }, "weekly", null, "2026-10-06T12:00:00Z"]);
  const gated = items.find((i) => "follow" in i && i.follow === 3);
  assert.ok(gated && "unscheduled" in gated, "the gated register's follow is listed with its unscheduled reason");
  assert.match(gated.unscheduled, /member's own act/);
  const perMeeting = items.find((i) => i.kind === "per_meeting");
  assert.ok(perMeeting && "unscheduled" in perMeeting, "the per_meeting watch is listed with its unscheduled reason");
  assert.match(perMeeting.unscheduled, /names no body/);
  /* sight: the outsider sees nothing of the project's follow */
  const theirs = w.f.follows({ viewer: OUTSIDER }).items;
  assert.equal(theirs.some((i) => "follow" in i && i.follow === 2), false);
  assert.equal(theirs.some((i) => "follow" in i && i.follow === 1), true);
  assert.equal(w.f.follows({ viewer: "nobody" }).items.length, 0, "an absent viewer sees nothing");
  w.serve(REG(1), "x");
  await w.f.followTick(T0);
  const after = w.f.follows({ viewer: MEMBER }).items.find((i) => "follow" in i && i.follow === 2);
  assert.ok(after && "last_read" in after, "the register's follow is listed with its last read");
  assert.equal(after.last_read, "2026-10-06T12:00:00Z");
  assert.equal(after.next_due, "2026-10-07T12:00:00Z");
});

test("R16 following is mechanical: a tick captures and records, lands at collected and never verified, and states no meaning of a change", async () => {
  const w = world();
  reg(w, 1);
  w.serve(REG(1), "v1");
  await w.f.followTick(T0);
  w.serve(REG(1), "v2");
  const t = await w.f.followTick(T0 + DAY);
  assert.equal(t.captured.length, 1);
  for (const l of w.landed) {
    assert.match(l.say.notes, /Filed at collected and never higher: verifying it is a named member's decision/);
    assert.equal(l.filed.doc.verified, undefined);
  }
  assert.doesNotMatch(JSON.stringify(t), /\b(?:violat|breach|illegal|suspicious|finding|significan)/i);
});

test("R17 its tables are declared with their classes; a person query's follow takes the narrowest sight of its author's project", () => {
  const w = world();
  const decl = w.record.declaredTables().filter((d) => d.module === "following");
  assert.deepEqual(decl.map((d) => d.name).sort(), FOLLOWING_TABLES.map((t) => t.name).sort());
  /** @type {TableClass[]} */
  const classes = ["purge", "expunge", "export", "sight", "derive", "version_chain"];
  for (const d of decl) for (const c of classes) assert.ok(d[c] !== undefined, `${d.name}.${c}`);
  const follows = decl.find((d) => d.name === "follows");
  assert.ok(follows);
  assert.equal(follows.sight, "bundle");
  w.project("PRJ-2026-0001-a");
  w.bundle("INFO-2026-0002-a", { project: "PRJ-2026-0001-a" });
  const r = w.f.followPersonQuery({ register: "ellery.licences", scheme: "ellery_licence", value: "L-00042", address: "https://licences.ellery.example/search?licence=L-00042",
                                    home: "INFO-2026-0002-a", author: MEMBER, viewer: MEMBER });
  assert.equal(r.ok, true);
  assert.equal(w.f.follows({ viewer: MEMBER }).items.length, 1);
  assert.equal(w.f.follows({ viewer: OUTSIDER }).items.length, 0, "a member outside the project sees no person query");
  assert.equal(reasonOf(w.f.followPersonQuery({ register: "ellery.licences", scheme: "ellery_licence", value: "L-00042", address: "https://licences.ellery.example/search?licence=L-00042",
                                       home: "INFO-2026-0002-a", author: OUTSIDER, viewer: OUTSIDER })), "NO_SUCH_HOME");
  assert.equal(MACHINE, "class:daemon");
});

test("R19 onFollowed: one registration per module; after a follow is recorded, ended, or its next due instant changes, fn({follow, due}) is called once after the act; a throwing fn never undoes the act", async () => {
  const w = world();
  /** @type {Told[]} */
  const told = [];
  /* not a function, as a caller outside the checker could hand it: the listener's stated kind is set aside on purpose */
  const notAFunction = /** @type {FollowListener} */ (/** @type {unknown} */ ("not a function"));
  assert.equal(reasonOf(w.f.onFollowed("scheduler", notAFunction)), "LISTENER_MALFORMED");
  assert.equal(reasonOf(w.f.onFollowed("", () => {})), "LISTENER_MALFORMED");
  assert.equal(w.f.onFollowed("scheduler", (x) => told.push(x)).ok, true);
  assert.equal(reasonOf(w.f.onFollowed("scheduler", () => {})), "LISTENER_DECLARED");
  assert.equal(w.f.onFollowed("queue", () => { throw new Error("a listener that fails"); }).ok, true);
  /* recorded: due now (never read) */
  const r = reg(w, 1);
  assert.equal(r.ok, true, "the throwing listener does not undo the act");
  assert.deepEqual(told, [{ follow: 1, due: "2026-10-06T12:00:00Z" }]);
  /* a refused act tells nothing */
  reg(w, 2, { author: MACHINE });
  assert.equal(told.length, 1);
  /* read: the next due instant moved a day on */
  w.serve(REG(1), "a");
  await w.f.followTick(T0);
  assert.deepEqual(told.at(-1), { follow: 1, due: "2026-10-07T12:00:00Z" });
  assert.equal(told.length, 2);
  /* a failed read does not move it: nothing told */
  const g = reg(w, 3);
  await w.f.followTick(T0 + 1000);
  assert.equal(told.filter((x) => x.follow === ("follow" in g ? g.follow : undefined)).length, 1, "only its recording");
  /* ended: no next due */
  w.f.unfollow({ follow: 1, author: MEMBER });
  assert.deepEqual(told.at(-1), { follow: 1, due: null });
  assert.equal(w.rows(`SELECT ended_at FROM follows WHERE follow_id=1`)[0].ended_at !== null, true);
  /* a per-meeting watch: its link, and each capture taken, tell the watch's next capture */
  const b = body(w);
  w.bundle("INFO-2026-0100-agenda");
  w.watched.push({ bundle: "INFO-2026-0100-agenda", address: "https://ellery.example/agenda" });
  w.f.perMeetingBody({ address: "https://ellery.example/agenda", body: b, notice: "notice_of_sitting", author: MEMBER, viewer: MEMBER });
  assert.deepEqual(told.at(-1), { follow: "per_meeting:https://ellery.example/agenda", due: "2026-10-12T10:00:00Z" });
  w.t = Date.parse("2026-10-12T10:00:00Z");
  await w.f.followTick(w.t);
  assert.deepEqual(told.filter((x) => String(x.follow).startsWith("per_meeting:")).at(-1),
                   { follow: "per_meeting:https://ellery.example/agenda", due: "2026-11-09T11:00:00Z" });
});
