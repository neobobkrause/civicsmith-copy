/* R13: a policy's silent change (N652; K1727, K1740; DEC-145 (5)), over the real `following` (its R20 watches and R21
   `policyChanges`) on following's own test world (the profile's zone America/Halifax, UTC-3 in October), and the real
   `membership` (alice, bob and outsider members, root an administrator). `standards`' declaration read (its R5: the
   declarer, `declared_by`) is a stand-in over the policies the test holds, with following's own sight rule. */
import test from "node:test";
import assert from "node:assert/strict";
import { world, sha, MEMBER, BOB, MACHINE, DAY } from "../following/fixture.mjs";
import { standardReadWorld } from "../standards/fixtures.mjs";
import { fresh, reader, ofKind, sentences, snapshot, notHintFailures, JUDGMENT, HINT, SIGNAL, dayOn } from "./fixture.mjs";
import { HINT_MARK, POLICY_CHANGES_MAX, POLICY_CHANGE_DAYS } from "../../../src/notice-producers/index.mjs";
import { WORDS } from "../ai-use/fixture.mjs";
/** @import { NoticeProducersDeps, NoticeFills } from "../../../src/notice-producers/index.mjs" */
/** @import { HeldPolicy } from "../following/fixture.mjs" */
/** A page of following R21's read, as R13 asks it. @typedef {{since: number, after: string | null, limit: number, viewer: string | null}} ChangesAsked */

/* `words.json`'s sentence of `key`, its placeholders filled (a key the file lacks fails here) */
/** @param {string} key @param {NoticeFills} [fills] */
const say = (key, fills = {}) => {
  const sentence = WORDS[key];
  assert.ok(typeof sentence === "string", `${key} is in words.json`);
  return sentence.replace(/\{([A-Za-z_]+)\}/g, (m, /** @type {string} */ k) => (k in fills ? String(fills[k]) : m));
};

const KIND = "policy-changed-noticed";
const ADDR = "https://ellery.example/policies/records-retention";
const SRC = "https://ellery.example/policies/sources";
const HELD = "2026-10-01T00:00:00Z";
const DUE = Date.parse("2026-10-08T00:00:00Z");
const V1 = "<h1>Records retention</h1><p>Keep for 2 years.</p>";
const V2 = "<h1>Records retention</h1><p>Keep for 1 year.</p>";
const V3 = "<p>third</p>";
const P1 = "STD-2026-0001-policy", P2 = "STD-2026-0002-policy";
const AFTER = Date.parse("2026-10-25T12:00:00Z");

/* A held policy whose text is a passage of a capture of `address`, filed in `bundle` (following's own test's form). */
/** @param {{bundle: (id: string, options?: {type?: string, project?: string}) => string, policies: HeldPolicy[],
 *    policyText: (contentId: string, captureSha: string, bundleId: string, address: string | null, retrieved: string) => string}} w
 *  @param {{id?: string, address?: string, bundle?: string, project?: string, sight?: "group" | "bundle", readers?: string[]}} [options] */
function policy(w, { id = P1, address = ADDR, bundle = "INFO-2026-0300-policy", ...x } = {}) {
  w.bundle(bundle, { project: x.project || "" });
  const text = w.policyText(`cid-${id}`, sha(address === ADDR ? V1 : `held at ${address}`), bundle, address, HELD);
  /** @type {HeldPolicy} */
  const p = { id, text: [text], cite: `the policy ${id}`, declared_by: MEMBER, ...x };
  w.policies.push(p);
  return p;
}
/* standards R5 as read here: the declaration's fields and its declarer, to a viewer who may see the policy. */
const noStandard = standardReadWorld();
const standardsOver = (/** @type {{policies: HeldPolicy[]}} */ w) => ({ standardRead: (/** @type {{id: string | null, viewer: string | null}} */ { id, viewer }) => {
  const p = w.policies.find((x) => x.id === id);
  const sees = p && (p.readers ? viewer != null && p.readers.includes(viewer) : /^member:/.test(String(viewer)));
  return sees ? { ok: true, id, cite: p.cite, declared_by: p.declared_by } : noStandard.standardRead({ id, viewer });
} });
async function setup({ second = false } = {}) {
  const w = world();
  const p = policy(w);
  if (second) {
    w.project("PRJ-2026-0001-a");
    policy(w, { id: P2, address: SRC, bundle: "INFO-2026-0310-src", project: "PRJ-2026-0001-a", sight: "bundle", readers: [BOB] });
  }
  w.f.follows({ viewer: MEMBER });
  const versions = [V2, V1, V3];
  for (let i = 0; i < versions.length; i++) {
    w.serve(ADDR, versions[i]);
    w.serve(SRC, `s${i}`);
    w.t = DUE + i * 7 * DAY;
    await w.f.followTick(w.t);
  }
  const n = fresh(w.host, { membership: w.membership, following: w.f, standards: standardsOver(w) });
  const { read } = reader(n);
  const items = (/** @type {string} */ member, now = AFTER) => ofKind(read(member, { now }), KIND);
  return { w, p, n, read, items };
}

test("R13: one FINDING policy-changed-noticed per change with amendment_held false, keyed by watch and later capture, to the member who declared the policy and to nobody else", async () => {
  const { w, items } = await setup();
  const mine = items("alice");
  const [change] = w.f.policyChanges({ viewer: MEMBER }).changes;
  assert.ok(change, "a change");
  const watch = change.watch;
  assert.deepEqual(mine.map((i) => i.id), [sha(V2), sha(V1), sha(V3)].map((s) => `FINDING::${KIND}::${watch}::${s}`));
  for (const it of mine) {
    assert.equal(it.class, "FINDING");
    assert.equal(it.label, "noticed");
    assert.deepEqual(it.recipients, ["alice"]);
    assert.equal(it.subject.kind, "standard");
    assert.equal(it.subject.id, P1);
    assert.equal(it.subject.address, ADDR);
  }
  assert.deepEqual(mine.map((i) => [i.subject.before?.capture, i.subject.after?.capture]), [[sha(V1), sha(V2)], [sha(V2), sha(V1)], [sha(V1), sha(V3)]]);
  for (const m of ["bob", "outsider", "root"]) assert.deepEqual(items(m), [], m);
});

test("R13 R20: its summary and detail are queue.policy-changed-noticed.summary and .detail, the detail exactly DEC-145 (5)'s sentence as words.json holds it, {date} the local day of the earlier capture in the profile's zone by date.daymonth, {policy} the policy's cite", async () => {
  const { items } = await setup();
  const got = items("alice");
  const detailOn = (/** @type {number} */ d, /** @type {string} */ m) => say("queue.policy-changed-noticed.detail", { date: dayOn(d, m) });
  assert.deepEqual(got.map((i) => i.detail), [detailOn(30, "september"), detailOn(7, "october"), detailOn(14, "october")],
    "midnight UTC is the evening before in Halifax");
  for (const it of got) {
    assert.equal(it.summary_key, "queue.policy-changed-noticed.summary");
    assert.equal(it.detail_key, "queue.policy-changed-noticed.detail");
    const fills = it.fills;
    assert.ok(fills, "the item's fills");
    assert.equal(fills.policy, `the policy ${P1}`);
    assert.equal(it.summary, say("queue.policy-changed-noticed.summary", fills));
    assert.equal(it.detail, say("queue.policy-changed-noticed.detail", fills));
    assert.equal(it.summary, `Changed without notice: the policy ${P1}`);
  }
  /* read in the next local year, the same capture's day names its year (date.daymonthyear); control above: this year's names none */
  const later = (await setup()).items("alice", Date.parse("2027-01-05T12:00:00Z"));
  assert.ok(later.length > 0, "a change still inside the window");
  for (const it of later) {
    const date = it.fills?.date;
    assert.ok(typeof date === "string", "the day as a fill");
    assert.match(date, /^[A-Z][a-z]+ \d{1,2}, 2026$/, date);
  }
});

test("R13: it never says what the change means, never states a violation, is never a finding of the record, and is no hint (no R11 mark)", async () => {
  const { items } = await setup();
  for (const it of items("alice")) {
    assert.deepEqual(notHintFailures(it, HINT_MARK), []);
    for (const s of sentences(it)) {
      assert.doesNotMatch(s, JUDGMENT, s);
      assert.doesNotMatch(s, /\b(?:means?|meaning|weaken\w*|strengthen\w*|illegal|significan\w*|finding)\b/i, s);
      assert.doesNotMatch(s, HINT, s);
      assert.doesNotMatch(s, SIGNAL, s);
    }
  }
});

test("R13: it leaves when a later read answers the change with amendment_held true (a superseding version effective between the captures)", async () => {
  const { w, p, items } = await setup();
  assert.equal(items("alice").length, 3);
  w.policies.push({ id: "STD-2026-0009-policy", text: [], period: { from: "2026-10-05", to: null } });
  p.superseded_by = "STD-2026-0009-policy";
  assert.deepEqual(items("alice").map((i) => i.subject.after?.capture), [sha(V1), sha(V3)], "the first change is covered");
});

test("R13: a declarer no longer active, or a machine, sends it to the administrators instead", async () => {
  const { w, p, items } = await setup();
  w.st.sql.exec(`UPDATE members SET status='revoked' WHERE member_id='alice'`);
  assert.deepEqual(items("alice"), []);
  const admin = items("root");
  assert.equal(admin.length, 3);
  assert.deepEqual(admin[0]?.recipients, ["root"]);
  assert.equal(admin[0]?.basis.recipients_rule, "administrators");
  for (const m of ["bob", "outsider"]) assert.deepEqual(items(m), [], m);
  w.st.sql.exec(`UPDATE members SET status='active' WHERE member_id='alice'`);
  p.declared_by = MACHINE;
  assert.equal(items("root").length, 3);
  assert.deepEqual(items("alice"), []);
});

test("R13: only while the recipient may see the policy: a change policyChanges leaves out for that viewer is no item", async () => {
  const { w, p, items } = await setup({ second: true });
  /* P2 is seen by bob alone, declared by alice: alice is its recipient and cannot see it; bob sees it, and is not */
  assert.deepEqual([...new Set(items("alice").map((i) => i.subject.id))], [P1]);
  assert.deepEqual(items("bob"), []);
  /* declared by bob: his */
  const p2 = w.policies.find((x) => x.id === P2);
  assert.ok(p2, "P2 is held");
  p2.declared_by = BOB;
  assert.deepEqual([...new Set(items("bob").map((i) => i.subject.id))], [P2]);
  /* the administrators' turn reaches an administrator only for what they see */
  p.readers = [MEMBER];
  w.st.sql.exec(`UPDATE members SET status='revoked' WHERE member_id='alice'`);
  assert.deepEqual(items("root"), []);
});

test("R13: read for the changes whose later capture is no older than 90 days", async () => {
  const { items } = await setup();
  const edge = DUE + POLICY_CHANGE_DAYS * DAY;
  assert.equal(items("alice", edge).length, 3, "exactly 90 days old");
  assert.deepEqual(items("alice", edge + 1).map((i) => i.subject.after?.capture), [sha(V1), sha(V3)]);
  assert.deepEqual(items("alice", edge + 14 * DAY + 1), []);
});

test("R13: following cursor to at most 1,000 changes, facts naming the bound and truncated", async () => {
  const { w } = await setup();
  const change = (/** @type {number} */ i) => ({ watch: 1, standard: P1, address: ADDR, before: { capture: `b${i}`, at: "2026-10-20T00:00:00Z" },
    after: { capture: `a${i}`, at: "2026-10-21T00:00:00Z" }, amendment_held: false });
  const over = (/** @type {number} */ total) => {
    /** @type {{after: string | null, limit: number, viewer: string | null}[]} */
    const asked = [];
    const following = { policyChanges: (/** @type {ChangesAsked} */ { after, limit, viewer }) => {
      asked.push({ after, limit, viewer });
      const from = after === null ? 0 : Number(after);
      const page = Array.from({ length: Math.max(0, Math.min(limit, total - from)) }, (_, k) => change(from + k));
      return { ok: true, changes: page, cursor: from + page.length < total ? String(from + page.length) : null };
    } };
    const r = reader(fresh(w.host, { membership: w.membership, following, standards: standardsOver(w) })).read("alice", { now: AFTER });
    return { r, asked };
  };
  const at = over(POLICY_CHANGES_MAX);
  assert.equal(ofKind(at.r, KIND).length, POLICY_CHANGES_MAX);
  assert.deepEqual(at.r.facts.policy_change, { bound: POLICY_CHANGES_MAX, days: POLICY_CHANGE_DAYS, truncated: false });
  const past = over(POLICY_CHANGES_MAX + 1);
  assert.equal(ofKind(past.r, KIND).length, POLICY_CHANGES_MAX);
  assert.deepEqual(past.r.facts.policy_change, { bound: POLICY_CHANGES_MAX, days: POLICY_CHANGE_DAYS, truncated: true });
  assert.ok(past.asked.every((a) => a.limit <= 200 && a.viewer === MEMBER), "pages of at most 200, as the viewer");
  assert.equal(past.asked.reduce((n, a) => n + a.limit, 0), POLICY_CHANGES_MAX);
});

test("R13: a following or standards that throws contributes no item and is named in facts.failed; the read writes nothing", async () => {
  const { w } = await setup();
  const boom = () => { throw new Error("down"); };
  const run = (/** @type {NoticeProducersDeps} */ deps) => reader(fresh(w.host, { membership: w.membership, following: w.f, standards: standardsOver(w), ...deps })).read("alice", { now: AFTER });
  /** @type {[NoticeProducersDeps, string][]} */
  const failing = [[{ following: { policyChanges: boom } }, "following"], [{ following: { policyChanges: () => null } }, "following"],
                   [{ standards: { standardRead: boom } }, "standards"]];
  for (const [deps, name] of failing) {
    const r = run(deps);
    assert.deepEqual(ofKind(r, KIND), []);
    assert.ok(r.facts.failed.includes(name), name);
  }
  const before = snapshot((q) => w.st.sql.exec(q));
  assert.equal(ofKind(run({}), KIND).length, 3);
  assert.deepEqual(snapshot((q) => w.st.sql.exec(q)), before);
});

test("R13 (T36): policyChanges is read with since, the instant 90 days before the call: a history of 1,200 changes older than the window is never read and never uses up the bound", async () => {
  const { w } = await setup();
  const old = Array.from({ length: 1200 }, (_, i) => ({ watch: 1, standard: P1, address: ADDR,
    before: { capture: `ob${i}`, at: "2026-01-01T00:00:00Z" }, after: { capture: `oa${i}`, at: new Date(Date.parse("2026-02-01T00:00:00Z") + i * 1000).toISOString() }, amendment_held: false }));
  const fresh3 = [0, 1, 2].map((i) => ({ watch: 1, standard: P1, address: ADDR,
    before: { capture: `nb${i}`, at: "2026-10-20T00:00:00Z" }, after: { capture: `na${i}`, at: `2026-10-2${1 + i}T00:00:00Z` }, amendment_held: false }));
  const all = [...old, ...fresh3];
  /** @type {ChangesAsked[]} */
  const asked = [];
  /* following R21 with since: only changes whose later capture is at or after it, the order, after and limit unchanged */
  const following = { policyChanges: (/** @type {ChangesAsked} */ { since, after, limit, viewer }) => {
    asked.push({ since, after, limit, viewer });
    const lo = since === undefined || since === null ? -Infinity : Date.parse(new Date(Math.ceil(Number(since) / 1000) * 1000).toISOString());
    const rows = all.filter((c) => Date.parse(c.after.at) >= lo);
    const from = after === null ? 0 : Number(after);
    const page = rows.slice(from, from + limit);
    return { ok: true, changes: page, cursor: from + page.length < rows.length ? String(from + page.length) : null };
  } };
  const r = reader(fresh(w.host, { membership: w.membership, following, standards: standardsOver(w) })).read("alice", { now: AFTER });
  assert.ok(asked.length >= 1 && asked.every((a) => a.since === AFTER - POLICY_CHANGE_DAYS * DAY), "since is the instant 90 days before the call, on every page");
  assert.deepEqual(ofKind(r, KIND).map((i) => i.subject.after?.capture), ["na0", "na1", "na2"]);
  assert.deepEqual(r.facts.policy_change, { bound: POLICY_CHANGES_MAX, days: POLICY_CHANGE_DAYS, truncated: false });
  assert.equal(asked.length, 1, "the old history is never paged through");
  /* a since following refuses as not an instant is a failure, never read as no change */
  const bad = reader(fresh(w.host, { membership: w.membership, standards: standardsOver(w),
    following: { policyChanges: () => ({ ok: true, changes: [], cursor: null, since_invalid: true }) } })).read("alice", { now: AFTER });
  assert.ok(bad.facts.failed.includes("following"));
});

test("R26 (T51; N889; DEC-340) R13 writes no day as ISO text: the earlier capture's day names its month and day, and its year in the next year", async () => {
  const got = (await setup()).items("alice");
  for (const it of got) assert.doesNotMatch(it.summary + it.detail, /\d{4}-\d{2}-\d{2}/, "no ISO day");
  const later = (await setup()).items("alice", Date.parse("2027-01-05T12:00:00Z"));
  assert.ok(later.length > 0, "a change still inside the window");
  for (const it of later) {
    assert.doesNotMatch(it.summary + it.detail, /\d{4}-\d{2}-\d{2}/, "no ISO day");
    const date = it.fills?.date;
    assert.ok(typeof date === "string" && it.detail.includes(date), "the day as the sentence names it");
  }
});
