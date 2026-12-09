/* following R20, R21: every policy the group holds watched at its published copy, every version seen kept, and the
   changes a member reviews as "Noticed". */
import { word } from "../../../src/setup-words/index.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, sha, MEMBER, BOB, OUTSIDER, MACHINE, T0, DAY } from "./fixture.mjs";
/** @import { Following, PolicyChange } from "../../../src/following/index.mjs" */
/** @import { HeldPolicy } from "./fixture.mjs" */

/**
 * The part of a world `policy` uses: a bundle filed, a policy's text passage held from a capture, and the policies held.
 * @typedef {{readonly bundle: (id: string, options?: {type?: string, project?: string}) => string,
 *            readonly policyText: (contentId: string, captureSha: string, bundleId: string, address: string | null, retrieved: string) => string,
 *            readonly policies: HeldPolicy[]}} PolicyWorld
 */
/** The part of a world `watches` uses: following over it, and the world's clock. @typedef {{readonly f: Following, readonly t: number}} WatchingWorld */
/**
 * What a test asks of `policy`: the policy's id, the address its text was captured at and the bundle it is filed in
 * (each with its default), the project that bundle is in, and any field of the policy as the fixture holds it for
 * `standards` (a `HeldPolicy`'s, and fields of the test's own beside them).
 * @typedef {{id?: string, address?: string, bundle?: string, project?: string, kind?: string, held?: string, text?: string[],
 *   access?: unknown, superseded_by?: string | null, sight?: "group" | "bundle", readers?: string[],
 *   period?: {from: string | null, to: string | null}, version_basis?: unknown, temporal?: unknown[], [field: string]: unknown}} PolicyAsk
 */
/** What a listener is told (following R19): the follow and its next due instant, null when it is ended.
 *  @typedef {{follow: number | string, due: string | null}} Told */
/** What `readAll` asks of `policyChanges`: since, limit and viewer (the cursor `after` is set by `readAll` over any given).
 *  @typedef {{since?: unknown, limit?: number, viewer?: string, after?: unknown}} ChangesAsk */

/** The reason of an act's answer: a refusal's, none when the act was recorded (read as before: absent is undefined).
 *  @param {object} r @returns {unknown} */
const reasonOf = (r) => ("reason" in r ? r.reason : undefined);
const ADDR = "https://ellery.example/policies/records-retention";
const HELD = "2026-10-01T00:00:00Z";
const DUE = Date.parse("2026-10-08T00:00:00Z");
const V1 = "<h1>Records retention</h1><p>Keep for 2 years.</p>";
const V2 = "<h1>Records retention</h1><p>Keep for 1 year.</p>";

/* A held policy whose text is a passage of a capture of `address` (the bytes V1 at ADDR, else its own), filed in
   `bundle`. */
/** @param {PolicyWorld} w @param {PolicyAsk} [ask] @returns {HeldPolicy} */
function policy(w, { id = "STD-2026-0001-policy", address = ADDR, bundle = "INFO-2026-0300-policy", ...x } = {}) {
  w.bundle(bundle, { project: x.project || "" });
  const text = w.policyText(`cid-${id}`, sha(address === ADDR ? V1 : `held at ${address}`), bundle, address, HELD);
  /** @type {HeldPolicy} */
  const p = { id, text: [text], ...x };
  w.policies.push(p);
  return p;
}
/** The policy watches `viewer` sees. @param {WatchingWorld} w @param {string} [viewer] */
const watches = (w, viewer = MEMBER) => w.f.follows({ viewer, now: w.t }).items.filter((i) => i.kind === "policy");

test("R20 every held policy whose text is from a capture of a public https address is watched with no member act, author none, due 7 days from its last read; one held cited, at no public address, superseded, or not a policy is not", () => {
  const w = world();
  /** @type {Told[]} */
  const told = [];
  w.f.onFollowed("scheduler", (x) => told.push(x));
  policy(w);
  policy(w, { id: "STD-2026-0002-policy", held: "cited" });
  policy(w, { id: "STD-2026-0003-policy", address: "http://ellery.example/p", bundle: "INFO-2026-0301-p" });
  policy(w, { id: "STD-2026-0004-policy", superseded_by: "STD-2026-0001-policy", bundle: "INFO-2026-0302-p" });
  policy(w, { id: "STD-2026-0005-ordinance", kind: "ordinance", bundle: "INFO-2026-0303-p" });
  const ws = watches(w);
  assert.equal(ws.length, 1);
  const [x] = ws;
  assert.ok(x && "author" in x, "the watch is listed as a follow, with its author");
  assert.deepEqual([x.subject.standard, x.subject.address, x.author, x.cadence, x.last_read, x.next_due],
                   ["STD-2026-0001-policy", ADDR, null, "weekly", HELD, "2026-10-08T00:00:00Z"]);
  assert.ok(x.watch);
  assert.match(x.watch, /standing watch/);
  assert.deepEqual(told, [{ follow: x.follow, due: "2026-10-08T00:00:00Z" }], "the watch's making is told once, with its next due");
  assert.equal(w.f.followDue(T0), false);
  assert.equal(w.f.followWake(T0), DUE);
  /* only the policy itself ends it: no member unfollows the group's standing watch */
  assert.equal(reasonOf(w.f.unfollow({ follow: x.follow, author: MEMBER })), "NOT_THE_AUTHOR");
  assert.equal(reasonOf(w.f.unfollow({ follow: x.follow, author: MACHINE })), "NOT_THE_AUTHOR");
  assert.equal(watches(w).length, 1, "made once, however often it is read");
});

test("R20 the tick reads a watch every 7 days as a capture through acquire attributed to it: the same bytes land nothing new, different bytes are kept as a new capture beside every earlier one", async () => {
  const w = world();
  policy(w);
  w.serve(ADDR, V1);
  w.t = DUE - 1000;
  assert.equal((await w.f.followTick(w.t)).read.length, 0, "not due before 7 days");
  assert.equal(w.fetches.length, 0);
  w.t = DUE;
  const t1 = await w.f.followTick(w.t);
  assert.deepEqual(t1.read.map((r) => ["kind" in r ? r.kind : undefined, r.outcome]), [["policy", "unchanged"]]);
  const o = w.fetches[0];
  assert.deepEqual([o.cls, o.captureRequest.locator, o.captureRequest.purpose, o.captureRequest.heldSha, o.captureRequest.credential],
                   ["daemon", ADDR, "following", sha(V1), undefined], "a daemon read, conditional on the bytes held, with no credential");
  assert.equal(w.landed.length, 0, "the same bytes land nothing new");
  assert.equal(w.f.followWake(w.t + 1000), DUE + 7 * DAY);
  /* changed */
  w.serve(ADDR, V2);
  w.t = DUE + 7 * DAY;
  const t2 = await w.f.followTick(w.t);
  assert.equal(t2.captured.length, 1);
  assert.ok(t2.captured[0]);
  const c2 = t2.captured[0];
  /* only a policy's new version holds the one before it: without it, the old read of its capture threw */
  if (!("before" in c2) || !c2.before) assert.fail(`no version before: ${JSON.stringify(c2)}`);
  assert.deepEqual([c2.standard, c2.capture, c2.before.capture], ["STD-2026-0001-policy", sha(V2), sha(V1)]);
  assert.equal(w.landed.length, 1);
  assert.equal(w.landed[0].request.target, null, "a new capture, never replacing the earlier one");
  assert.ok(w.landed[0].say.notes.includes(word("following.text.group_standing_watch")));
  assert.match(w.landed[0].say.notes, /never higher: verifying it is a named member's decision/);
  assert.deepEqual(w.rows(`SELECT seq, capture_sha FROM policy_versions ORDER BY seq`).map((r) => [r.seq, r.capture_sha]),
                   [[1, sha(V1)], [2, sha(V2)]], "every version seen is kept");
  /* changed back: a third version, the first still kept */
  w.serve(ADDR, V1);
  w.t += 7 * DAY;
  await w.f.followTick(w.t);
  assert.deepEqual(w.rows(`SELECT capture_sha FROM policy_versions ORDER BY seq`).map((r) => r.capture_sha), [sha(V1), sha(V2), sha(V1)]);
});

test("R20 an address that does not answer is recorded failed with its reason and stays watched, read again 7 days on; one behind an account or a fee is never read on the tick (member_act_required)", async () => {
  const w = world();
  /** @type {Told[]} */
  const told = [];
  w.f.onFollowed("scheduler", (x) => told.push(x));
  policy(w);
  policy(w, { id: "STD-2026-0002-policy", access: "paywalled", address: "https://paid.ellery.example/p", bundle: "INFO-2026-0301-p" });
  policy(w, { id: "STD-2026-0003-policy", access: "reading_room", address: "https://room.ellery.example/p", bundle: "INFO-2026-0302-p" });
  w.t = DUE;
  const t = await w.f.followTick(w.t);
  assert.equal(t.failed.length, 1);
  assert.ok(t.failed[0]);
  const f0 = t.failed[0];
  assert.deepEqual(["standard" in f0 ? f0.standard : undefined, f0.reason], ["STD-2026-0001-policy", "FETCH_FAILED"]);
  assert.deepEqual(t.member_act_required.map((m) => ["standard" in m ? m.standard : undefined, m.gate]).sort(), [["STD-2026-0002-policy", "paywalled"], ["STD-2026-0003-policy", "reading_room"]]);
  assert.deepEqual(w.fetches.map((o) => o.captureRequest.locator), [ADDR], "nothing gated is fetched");
  const listed = watches(w);
  assert.equal(listed.length, 3, "still watched");
  const failed = listed.find((i) => "standard" in i.subject && i.subject.standard === "STD-2026-0001-policy");
  assert.ok(failed && "last_outcome" in failed, "the failed watch is listed with its last outcome");
  assert.deepEqual([failed.last_outcome, failed.next_due], ["failed", "2026-10-15T00:00:00Z"]);
  const paywalled = listed.find((i) => "access" in i.subject && i.subject.access === "paywalled");
  assert.ok(paywalled && "unscheduled" in paywalled, "the paywalled watch is listed with its unscheduled reason");
  assert.match(paywalled.unscheduled, /member's own act/);
  assert.equal(w.f.followDue(w.t + 1000), false, "a failed read is not retried before 7 days");
  w.serve(ADDR, V1);
  w.t = DUE + 7 * DAY;
  assert.deepEqual((await w.f.followTick(w.t)).read.find((r) => ("standard" in r ? r.standard : undefined) === "STD-2026-0001-policy").outcome, "unchanged");
});

test("R20 a watch ends when its policy is superseded, its listeners told; each capture takes the sight of the policy it watches", async () => {
  const w = world();
  /** @type {Told[]} */
  const told = [];
  w.f.onFollowed("scheduler", (x) => told.push(x));
  const p = policy(w);
  w.project("PRJ-2026-0001-a");
  const hidden = policy(w, { id: "STD-2026-0002-policy", address: "https://ellery.example/policies/sources", bundle: "INFO-2026-0310-src",
                             project: "PRJ-2026-0001-a", sight: "bundle", readers: [MEMBER] });
  const [a, b] = watches(w).map((x) => ("follow" in x ? x.follow : undefined));
  assert.deepEqual(watches(w, BOB).map((x) => ("standard" in x.subject ? x.subject.standard : undefined)), ["STD-2026-0001-policy"], "a policy kept from a member keeps its watch from them");
  assert.equal(watches(w, "nobody").length, 0);
  w.serve(ADDR, V2);
  w.serve("https://ellery.example/policies/sources", "changed");
  w.t = DUE;
  await w.f.followTick(w.t);
  /** @param {string} addr */
  const land = (addr) => w.landed.find((l) => l.request.locators[0] === addr);
  assert.equal(land(ADDR).request.bundle, null, "a policy every member sees: its capture is the team's");
  assert.equal(land("https://ellery.example/policies/sources").request.bundle, "INFO-2026-0310-src", "kept from the public: its capture lands in its source's project");
  /* superseded: the watch ends, told with no next due */
  p.superseded_by = "STD-2026-0009-policy";
  assert.deepEqual(watches(w).map((x) => ("follow" in x ? x.follow : undefined)), [b]);
  assert.deepEqual(told.at(-1), { follow: a, due: null });
  assert.notEqual(w.one(`SELECT ended_at FROM follows WHERE follow_id=?`, a).ended_at, null);
  hidden.held = "absent";
  assert.equal(watches(w).length, 0, "no longer held with its text: no longer watched");
});

test("R21 policyChanges answers one entry per kept capture differing from the one before, in order, paged by cursor, with amendment_held; a change in a policy the viewer may not see is left out whole; it writes nothing and states no meaning", async () => {
  const w = world();
  const p = policy(w);
  w.project("PRJ-2026-0001-a");
  policy(w, { id: "STD-2026-0002-policy", address: "https://ellery.example/policies/sources", bundle: "INFO-2026-0310-src",
              project: "PRJ-2026-0001-a", sight: "bundle", readers: [MEMBER] });
  w.f.follows({ viewer: MEMBER });
  const versions = [V2, V1, "<p>third</p>"];
  for (let i = 0; i < versions.length; i++) {
    w.serve(ADDR, versions[i]);
    w.serve("https://ellery.example/policies/sources", `s${i}`);
    w.t = DUE + i * 7 * DAY;
    await w.f.followTick(w.t);
  }
  const before = JSON.stringify(w.rows(`SELECT * FROM policy_versions`)) + JSON.stringify(w.rows(`SELECT * FROM follows`));
  const all = w.f.policyChanges({ viewer: MEMBER });
  assert.equal(all.ok, true);
  assert.equal(all.changes.length, 6);
  assert.equal(all.cursor, null);
  const mine = all.changes.filter((c) => c.standard === "STD-2026-0001-policy");
  assert.deepEqual(mine.map((c) => [c.before.capture, c.after.capture]), [[sha(V1), sha(V2)], [sha(V2), sha(V1)], [sha(V1), sha("<p>third</p>")]]);
  assert.ok(mine[0]);
  assert.deepEqual(Object.keys(mine[0]).sort(), ["address", "after", "amendment_held", "before", "standard", "watch"]);
  assert.deepEqual([mine[0].address, mine[0].before.at, mine[0].after.at], [ADDR, HELD, "2026-10-08T00:00:00Z"]);
  assert.ok(all.changes.every((c, i, a) => i === 0 || a[i - 1].after.at <= c.after.at), "in order of the later capture's instant");
  /* sight: the hidden policy's changes are left out whole */
  assert.deepEqual([...new Set(w.f.policyChanges({ viewer: BOB }).changes.map((c) => c.standard))], ["STD-2026-0001-policy"]);
  assert.equal(w.f.policyChanges({ viewer: null }).changes.length, 0);
  /* paging: limit, cursor, clamp */
  const p1 = w.f.policyChanges({ viewer: MEMBER, limit: 4 });
  assert.equal(p1.changes.length, 4);
  const p2 = w.f.policyChanges({ viewer: MEMBER, limit: 4, after: p1.cursor });
  assert.deepEqual([...p1.changes, ...p2.changes], all.changes);
  assert.equal(p2.cursor, null);
  assert.equal(w.f.policyChanges({ viewer: MEMBER, limit: 0 }).changes.length, 1, "clamped to 1–200");
  assert.equal(w.f.policyChanges({ viewer: MEMBER, limit: 999 }).changes.length, 6);
  /* amendment_held: none held */
  assert.deepEqual(mine.map((c) => c.amendment_held), [false, false, false]);
  /* a superseding version effective between the first two captures */
  w.policies.push({ id: "STD-2026-0009-policy", text: [], period: { from: "2026-10-05", to: null } });
  p.superseded_by = "STD-2026-0009-policy";
  assert.deepEqual(w.f.policyChanges({ viewer: MEMBER }).changes.filter((c) => c.standard === p.id).map((c) => c.amendment_held), [true, false, false]);
  /* an amendment (an adopted temporal relation into the policy) effective between the last two */
  p.superseded_by = null;
  p.temporal = [{ type: "amends", direction: "in", effective: { date: "2026-10-20" } },
                { type: "amends", direction: "out", effective: { date: "2026-10-09" } },
                { type: "amends", direction: "in", withdrawn: { by: MEMBER }, effective: { date: "2026-10-10" } }];
  assert.deepEqual(w.f.policyChanges({ viewer: MEMBER }).changes.filter((c) => c.standard === p.id).map((c) => c.amendment_held), [false, false, true]);
  assert.equal(JSON.stringify(w.rows(`SELECT * FROM policy_versions`)) + JSON.stringify(w.rows(`SELECT * FROM follows`)), before, "it writes nothing");
  assert.doesNotMatch(JSON.stringify(all), /\b(?:violat|breach|illegal|suspicious|significan|silent)/i);
  assert.match(all.note, /never a finding/);
  assert.equal(OUTSIDER.startsWith("member:"), true);
});

test("R21 with since (an instant), only changes whose later capture's instant is at or after it are answered, across pages, the order, after, limit and cursor unchanged; a since that is not an instant answers none with since_invalid", async () => {
  const w = world();
  const ids = [1, 2, 3, 4, 5].map((i) => `STD-2026-000${i}-policy`);
  /** @param {number} i @returns {string} */
  const addr = (i) => `https://ellery.example/policies/p${i}`;
  ids.forEach((id, i) => policy(w, { id, address: addr(i), bundle: `INFO-2026-03${10 + i}-p` }));
  w.f.follows({ viewer: MEMBER });
  /* 92 weekly reads, each changing all five policies: 460 changes, 5 at each read's instant */
  const READS = 92, WINDOW_FROM = 50;
  for (let k = 0; k < READS; k++) {
    ids.forEach((_, i) => w.serve(addr(i), `p${i} v${k}`));
    w.t = DUE + k * 7 * DAY;
    await w.f.followTick(w.t);
  }
  /** The instant of read `k`, to the second. @param {number} k @returns {string} */
  const stamp = (k) => new Date(DUE + k * 7 * DAY).toISOString().replace(/\.000Z$/, "Z");
  /** Every change answered, page after page. @param {ChangesAsk} x @returns {PolicyChange[]} */
  const readAll = (x) => {
    /** @type {PolicyChange[]} */
    const out = [];
    /** @type {string | null} */
    let after = null;
    for (let i = 0; i < 100; i++) {
      const r = w.f.policyChanges({ viewer: MEMBER, ...x, after });
      assert.equal(r.ok, true);
      assert.ok(r.changes.length <= (x.limit ?? 200));
      out.push(...r.changes);
      if (!r.cursor) return out;
      after = r.cursor;
    }
    throw new Error("the cursor never ended");
  };
  const all = readAll({});
  assert.equal(all.length, READS * 5, "without since, every change, as before");
  assert.ok(all.every((c, i, a) => i === 0 || a[i - 1].after.at <= c.after.at));
  /* the window from read 50: exactly the changes at or after its instant, oldest first, across pages of 200 */
  const since = stamp(WINDOW_FROM);
  const first = w.f.policyChanges({ viewer: MEMBER, since });
  assert.equal(first.changes.length, 200);
  assert.ok(first.cursor);
  assert.equal(first.since_invalid, undefined);
  assert.ok(first.changes[0]);
  assert.equal(first.changes[0].after.at, since, "a change at since itself is answered: the window reads from its start");
  const windowed = readAll({ since });
  assert.deepEqual(windowed, all.filter((c) => c.after.at >= since));
  assert.equal(windowed.length, (READS - WINDOW_FROM) * 5);
  /* paging by limit and cursor is unchanged within the window */
  assert.deepEqual(readAll({ since, limit: 7 }), windowed);
  /* `after` still bounds from its cursor: since and after together read the later of the two starts */
  const early = w.f.policyChanges({ viewer: MEMBER, limit: 3 });
  assert.deepEqual(w.f.policyChanges({ viewer: MEMBER, since, after: early.cursor, limit: 5 }).changes, windowed.slice(0, 5));
  const deep = w.f.policyChanges({ viewer: MEMBER, since, limit: 12 });
  assert.deepEqual(w.f.policyChanges({ viewer: MEMBER, since, after: deep.cursor, limit: 5 }).changes, windowed.slice(12, 17));
  /* compared as an instant: a fraction after a read's second excludes that read; ms since the epoch read alike */
  const fromFraction = readAll({ since: `${stamp(WINDOW_FROM).slice(0, 19)}.250Z` });
  assert.ok(fromFraction[0]);
  assert.equal(fromFraction[0].after.at, stamp(WINDOW_FROM + 1));
  assert.deepEqual(readAll({ since: DUE + WINDOW_FROM * 7 * DAY }), windowed);
  assert.deepEqual(readAll({ since: "2026-10-07T00:00:00+00:00" }), all, "a since before every change answers them all");
  assert.deepEqual(w.f.policyChanges({ viewer: MEMBER, since: stamp(READS) }), { ok: true, changes: [], cursor: null,
    note: first.note }, "a since after every change answers none, and it is not invalid");
  /* sight still applies within the window */
  ids.slice(1).forEach((id) => { const held = w.policies.find((p) => p.id === id); assert.ok(held); held.readers = [MEMBER]; });
  assert.deepEqual(readAll({ since, viewer: BOB }), windowed.filter((c) => c.standard === ids[0]));
  /* a since that is not an instant: none, said so */
  for (const bad of ["", " ", "last week", "2026-13-40T00:00:00Z", NaN, Infinity, {}, [], true]) {
    const r = w.f.policyChanges({ viewer: MEMBER, since: bad });
    assert.deepEqual([r.ok, r.changes, r.cursor, r.since_invalid], [true, [], null, true], JSON.stringify(bad));
    assert.match(r.note, /not an instant/);
  }
  assert.equal(w.f.policyChanges({ viewer: MEMBER, since: null }).changes.length, 200, "no since: no window");
});
