/* Wizard scripts (R32, R33; N528, DEC-121 (1), (5); K1397) at feedItems' interface. `wizard-scripts.brokenScripts` (its
   R13) and `submittedFor` (its R17) are fakes answering in the shapes K1397 fixes for them, filled per test; membership is
   real, so a script's project owners (membership R65) and the administrators (its R86) are its own. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, byId, NOW, iso } from "./world.mjs";
import { word } from "../../../src/setup-words/index.mjs";

/** @import { World, StandInsOver, PageArgs } from "./world.mjs" */
/** @import { FeedAnswer, QueueItem, JsonValue, JsonRecord, JsonList } from "../../../src/queue-producers/index.mjs" */

const DAY = 86400000;
/** @param {JsonRecord[]} entries @param {JsonRecord} [extra] */
const page = (entries, extra = {}) => ({ ok: true, entries, cursor: null, truncated: false, ...extra });
/** @param {FeedAnswer} r @param {RegExp} re */
const ids = (r, re) => r.items.filter((i) => re.test(i.kind)).map((i) => i.id).sort();
/** A member read as a string; the test fails when it is not one. @param {JsonValue | undefined} v @param {string} what @returns {string} */
const str = (v, what) => { if (typeof v !== "string") assert.fail(what); return v; };
/** A member read as a record; the test fails when it is not one. @param {JsonValue | undefined} v @param {string} what @returns {JsonRecord} */
const rec = (v, what) => {
  if (typeof v !== "object" || v === null || Array.isArray(v) || v instanceof Uint8Array || v instanceof ArrayBuffer) assert.fail(what);
  return v;
};
/** A member read as a list; the test fails when it is not one. @param {JsonValue | undefined} v @param {string} what @returns {JsonList} */
const list = (v, what) => { if (!Array.isArray(v)) assert.fail(what); return v; };
/** The read's item by id; the test fails when there is none. @param {FeedAnswer} r @param {string} id @returns {QueueItem} */
const item = (r, id) => { const it = byId(r)[id]; if (!it) assert.fail(id); return it; };
const FORBIDDEN = /\b(obligation|condition|subject|bundle)s?\b/i;

/* olga owns PRJ-1, alice is a member of it and authored the scripts; ada the administrator; PRJ-H a project alice may not see. */
/** @param {StandInsOver} fakes @returns {World} */
function people(fakes) {
  const w = world(fakes);
  w.member("ada", { role: "admin" }); w.member("alice"); w.member("bob"); w.member("olga"); w.member("hank");
  w.bundle("PRJ-1", "project"); w.bundle("PRJ-H", "project");
  w.join("PRJ-1", "olga", { owner: true }); w.join("PRJ-1", "alice"); w.join("PRJ-1", "bob");
  w.join("PRJ-H", "hank", { owner: true });
  return w;
}
const REFUSAL = { code: "WIZARD_SCREEN_UNKNOWN", check: "C-131.4", translation: "A step names a screen this copy no longer has." };

test("R32 (wizard-scripts R13; DEC-121 (5)): FINDINGs wizard-withdrawn and wizard-restored, one per entry brokenScripts answers, keyed FINDING::wizard-<kind>::<script>@<version>::<at>, to the script's project owners and its version's author and nobody else; a group script's owners are the administrators", () => {
  /** @type {PageArgs[]} */
  const asked = [];
  const entries = [
    { script: "WIZ-a", version: 2, kind: "withdrawn", at: iso(NOW - 3 * DAY), name: "File a records request", project: "PRJ-1", author: "alice", refusal: REFUSAL },
    { script: "WIZ-a", version: 2, kind: "restored", at: iso(NOW - DAY), name: "File a records request", project: "PRJ-1", author: "alice", refusal: null },
    { script: "WIZ-g", version: 1, kind: "withdrawn", at: "not an instant", name: "Comment on an agenda", project: null, author: "bob", refusal: REFUSAL },
    { script: "WIZ-h", version: 1, kind: "withdrawn", at: iso(NOW), name: "Hidden", project: "PRJ-H", author: "alice", refusal: REFUSAL },
    { script: "WIZ-x", version: 1, kind: "broken", at: iso(NOW), name: "x", project: "PRJ-1", author: "alice", refusal: null }];
  const w = people({ wizardScripts: { brokenScripts: (a) => { asked.push(a);
    return a.after ? page(entries.slice(2)) : page(entries.slice(0, 2), { truncated: true, cursor: "c1" }); } } });
  const RE = /^wizard-(withdrawn|restored)$/;
  const A1 = `FINDING::wizard-withdrawn::WIZ-a@2::${iso(NOW - 3 * DAY)}`, A2 = `FINDING::wizard-restored::WIZ-a@2::${iso(NOW - DAY)}`;
  const G = "FINDING::wizard-withdrawn::WIZ-g@1::not an instant";
  const alice = w.read("alice");
  assert.deepEqual(asked.slice(0, 2).map((a) => [a.after, a.viewer]), [[null, "member:alice"], ["c1", "member:alice"]],
    "wizard-scripts' read, under the viewer, its cursor followed");
  assert.deepEqual(ids(alice, RE), [A1, A2].sort(), "the version's author; never a script of a project she may not see; an unknown kind is no item");
  assert.ok(!JSON.stringify(alice).includes("PRJ-H") && !JSON.stringify(alice).includes("WIZ-h"), "R11");
  assert.deepEqual(ids(w.read("olga"), RE), [A1, A2].sort(), "the script's project owner");
  assert.deepEqual(ids(w.read("bob"), RE), [G], "a project member who is no owner nor author is told nothing of WIZ-a; the author of the group script his");
  assert.deepEqual(ids(w.read("ada"), RE), [G], "a group script's owners are the administrators (K1397)");
  assert.deepEqual(ids(w.read("hank"), RE).length, 1, "the owner of the other project, of its script");
  assert.deepEqual(ids(w.read(null, "class:admin"), RE), [], "a caller with no member is none of them");
  const m = byId(alice);
  const wd = m[A1], rs = m[A2];
  assert.ok(wd, A1); assert.ok(rs, A2);
  assert.deepEqual([wd.class, wd.kind, rs.class, rs.kind], ["FINDING", "wizard-withdrawn", "FINDING", "wizard-restored"]);
  assert.deepEqual(wd.subject, { kind: "wizard_version", id: "WIZ-a@2", script: "WIZ-a", version: 2, name: "File a records request",
    project: "PRJ-1", refusal: { code: "WIZARD_SCREEN_UNKNOWN", check: "C-131.4", translation: REFUSAL.translation } },
    "its subject the version, naming its name and the first refusal");
  assert.equal(wd.summary, word("queue.wizard-withdrawn.summary", { name: "File a records request" }), "naming its name");
  assert.equal(rs.summary, word("queue.wizard-restored.summary", { name: "File a records request" }));
  assert.equal(wd.detail, `${word("queue.wizard-withdrawn.detail")} ${word("queue.wizard-withdrawn.detail.reason", { reason: REFUSAL.translation })}`,
    "the first refusal in plain words, the row's translation");
  assert.equal(rs.detail, word("queue.wizard-restored.detail"));
  assert.ok(!rs.detail.includes(REFUSAL.translation) && !("refusal" in rs.subject), "a return names no refusal");
  assert.deepEqual(wd.recipients, ["olga", "alice"]); assert.deepEqual(item(w.read("ada"), G).recipients, ["ada", "bob"]);
  assert.deepEqual(wd.age, { state: "determined", since: iso(NOW - 3 * DAY), ms: 3 * DAY });
  assert.equal(item(w.read("ada"), G).age.state, "undetermined");
  assert.deepEqual(wd.case.ancestors.map((a) => [a.id, a.depth]), [["PRJ-1", 0]], "homed under the script's project");
  assert.deepEqual(item(w.read("ada"), G).case.ancestors, [], "a group script has no project home");
  assert.equal(wd.basis.source, "wizard-scripts.brokenScripts");
  for (const it of [wd, rs]) for (const s of [it.summary, it.detail, str(it.basis.detail, "its basis's detail"), ...it.options.map((o) => str(o.label, "an option's label"))])
    assert.doesNotMatch(s, FORBIDDEN, s);
  // raised once and never repeated: the same read twice, and much later, the same items; nothing here makes it leave
  assert.deepEqual(ids(w.read("alice"), RE), ids(alice, RE));
  assert.deepEqual(ids(w.read("alice", "member:alice", { now: NOW + 60 * DAY }), RE), ids(alice, RE));
});

test("R33 (wizard-scripts R7, R17; DEC-121 (1)): one OBLIGATION wizard-approval-requested per (version, owner) submittedFor answers the viewer, keyed OBLIGATION::wizard-approval-requested::<script>@<version>::<owner>, to that owner and nobody else; it leaves when approved, withdrawn or retired", () => {
  /** @type {PageArgs[]} */
  const asked = [];
  let answered = [
    { script: "WIZ-a", version: 3, owner: "olga", name: "File a records request", author: "alice", submitted_at: iso(NOW - 2 * DAY), project: "PRJ-1" },
    { script: "WIZ-g", version: 1, owner: "ada", name: "Comment on an agenda", author: "bob", submitted_at: "not an instant", project: null },
    { script: "WIZ-h", version: 1, owner: "olga", name: "Hidden", author: "hank", submitted_at: iso(NOW), project: "PRJ-H" }];
  const w = people({ wizardScripts: { submittedFor: (a) => { asked.push(a);
    return a.after ? page(answered.slice(1)) : page(answered.slice(0, 1), { truncated: answered.length > 1, cursor: answered.length > 1 ? "c1" : null }); } } });
  const RE = /^wizard-approval-requested$/;
  const O = "OBLIGATION::wizard-approval-requested::WIZ-a@3::olga", A = "OBLIGATION::wizard-approval-requested::WIZ-g@1::ada";
  const olga = w.read("olga");
  assert.deepEqual(asked.slice(0, 2).map((a) => [a.after, a.viewer]), [[null, "member:olga"], ["c1", "member:olga"]]);
  assert.deepEqual(ids(olga, RE), [O, "OBLIGATION::wizard-approval-requested::WIZ-h@1::olga"].sort());
  assert.deepEqual(ids(w.read("ada"), RE), [A]);
  assert.deepEqual(ids(w.read("alice"), RE), [], "never the author");
  assert.deepEqual(ids(w.read("bob"), RE), [], "nor another member");
  assert.deepEqual(ids(w.read(null, "class:admin"), RE), []);
  const it = item(olga, O);
  assert.deepEqual([it.class, it.kind], ["OBLIGATION", "wizard-approval-requested"]);
  assert.deepEqual(it.subject, { kind: "wizard_version", id: "WIZ-a@3", script: "WIZ-a", version: 3, name: "File a records request",
    author: "alice", project: "PRJ-1" }, "its subject the version, naming its name and author");
  assert.equal(it.summary, word("queue.wizard-approval-requested.summary", { author: "alice", name: "File a records request" }));
  assert.equal(it.detail, word("queue.wizard-approval-requested.detail"));
  assert.deepEqual(it.age, { state: "determined", since: iso(NOW - 2 * DAY), ms: 2 * DAY }, "aged from the submission");
  assert.equal(item(w.read("ada"), A).age.state, "undetermined");
  assert.deepEqual(it.recipients, ["olga"]);
  assert.deepEqual(it.options.map((o) => o.id), ["wizardapprove"]);
  assert.deepEqual(it.case.ancestors.map((a) => [a.id, a.depth]), [["PRJ-1", 0]]);
  /* R11: a script of a project the viewer may not see keeps its item (the approver was asked) but names no project */
  const hid = item(olga, "OBLIGATION::wizard-approval-requested::WIZ-h@1::olga");
  assert.equal(hid.subject.project, null); assert.ok(!JSON.stringify(olga).includes('"PRJ-H"'));
  for (const s of [it.summary, it.detail, str(it.basis.detail, "its basis's detail"), ...it.options.map((o) => str(o.label, "an option's label"))]) assert.doesNotMatch(s, FORBIDDEN, s);
  assert.deepEqual(ids(w.read("olga"), RE), ids(olga, RE), "raised once");
  answered = answered.slice(1);
  assert.ok(!ids(w.read("olga"), RE).includes(O), "approved, withdrawn or retired: the read no longer answers it, and it leaves");
});

test("R32, R33 against wizard-scripts itself (K1397, K1399): a break and a return, and a submission, read through the real brokenScripts and submittedFor", async () => {
  const fx = await import("../wizard-scripts/fixture.mjs");
  const { defaultFakes, providers } = await import("./world.mjs");
  const { QueueProducers } = await import("../../../src/queue-producers/index.mjs");
  const w = fx.seeded();                 // alice and bob owners of P, frank joined in P, erin an administrator
  const a = fx.approved(w);              // frank's script, approved by alice
  w.clock.now = "2026-10-05T00:00:00Z";
  fx.restart(w, { screens: fx.SCREENS.filter((s) => s.id !== "filing-draft") });
  w.clock.now = "2026-10-07T00:00:00Z";
  const back = fx.restart(w);
  const d = fx.draft(w, { name: "Second" });
  const sub = back.wizardSubmit({ version: d.version, author: fx.V("frank"), viewer: fx.V("frank") });
  assert.equal(sub.ok, true);
  w.st.db.exec(`CREATE TABLE IF NOT EXISTS inquiry_basis (bundle_id TEXT, ord INTEGER, role TEXT, target_id TEXT, content_id TEXT, note TEXT);
    CREATE TABLE IF NOT EXISTS refs (bundle_id TEXT, target_id TEXT, kind TEXT);
    CREATE TABLE IF NOT EXISTS progression_instances (progression_key TEXT, entity_id TEXT, stage_key TEXT, capture_sha TEXT, bundle_id TEXT)`);
  const p = new QueueProducers({ host: w.host, storage: w.st,
    deps: { ...providers({ ...defaultFakes(), credentials: { signerList: () => ({ signers: [] }) } }), record: w.record, membership: w.membership, wizardScripts: back } });
  const read = (/** @type {string} */ m) => p.feedItems({ member: m, viewer: fx.V(m), now: Date.parse("2026-10-08T00:00:00Z") });
  const ids = (/** @type {FeedAnswer} */ r) => r.items.filter((i) => /^wizard-/.test(i.kind)).map((i) => i.id).sort();
  const [v1, v2] = [`${a.script}@1`, `${d.script}@${String(d.version).split("@").pop()}`];
  const broke = [`FINDING::wizard-restored::${v1}::2026-10-07T00:00:00Z`, `FINDING::wizard-withdrawn::${v1}::2026-10-05T00:00:00Z`];
  assert.deepEqual(ids(read("frank")), broke, "the version's author: its break and its return; no approval of his own");
  const alice = read("alice");
  assert.ok(broke.every((id) => ids(alice).includes(id)), "a project owner: the break and the return");
  assert.ok(ids(alice).includes(`OBLIGATION::wizard-approval-requested::${v2}::alice`), "and the approval asked of her");
  assert.ok(ids(read("bob")).includes(`OBLIGATION::wizard-approval-requested::${v2}::bob`), "each owner his own");
  assert.deepEqual(ids(read("dave")), [], "nobody else");
  const wd = alice.items.find((i) => i.id === broke[1]);
  assert.ok(wd, broke[1]);
  const refusal = rec(wd.subject.refusal, "its subject's refusal");
  assert.equal(refusal.code, "WIZARD_SCREEN_UNKNOWN");
  assert.ok(typeof refusal.translation === "string" && wd.detail.includes(refusal.translation), "the row's translation, in plain words");
  assert.deepEqual(list(wd.recipients, "its recipients").sort(), ["alice", "bob", "frank"]);
});

test("R39 against wizard-scripts itself (its R26, K1869 (4)): a copy whose base gets a newer approved version is told once to each of the copy's editors R26 names, through the real baseUpdates", async () => {
  const fx = await import("../wizard-scripts/fixture.mjs");
  const { defaultFakes, providers } = await import("./world.mjs");
  const { QueueProducers } = await import("../../../src/queue-producers/index.mjs");
  const w = fx.seeded();                 // alice and bob owners of P, frank joined in P, dave outside P, erin an administrator
  const base = fx.approved(w, { name: "Base" });
  const cp = w.wz.wizardDraft({ project: w.P, copy: base.version, name: "Copy", author: fx.V("bob"), viewer: fx.V("bob") });
  assert.equal(cp.ok, true);
  w.st.db.exec(`CREATE TABLE IF NOT EXISTS inquiry_basis (bundle_id TEXT, ord INTEGER, role TEXT, target_id TEXT, content_id TEXT, note TEXT);
    CREATE TABLE IF NOT EXISTS refs (bundle_id TEXT, target_id TEXT, kind TEXT);
    CREATE TABLE IF NOT EXISTS progression_instances (progression_key TEXT, entity_id TEXT, stage_key TEXT, capture_sha TEXT, bundle_id TEXT)`);
  const p = new QueueProducers({ host: w.host, storage: w.st,
    deps: { ...providers({ ...defaultFakes(), credentials: { signerList: () => ({ signers: [] }) } }), record: w.record, membership: w.membership, wizardScripts: w.wz } });
  const read = (/** @type {string} */ m) => p.feedItems({ member: m, viewer: fx.V(m), now: Date.parse("2026-10-08T00:00:00Z") });
  const told = (/** @type {string} */ m) => read(m).items.filter((i) => i.kind === "wizard-base-updated");
  assert.deepEqual(told("alice"), [], "the base has not moved: nothing");
  w.clock.now = "2026-10-05T00:00:00Z";
  const n2 = w.wz.wizardDraft({ from: base.version, author: fx.V("frank"), viewer: fx.V("frank") });
  if (!("version" in n2)) assert.fail("the newer base version is drafted");
  w.wz.wizardRevise({ version: n2.version, steps: [fx.STEPS[1], fx.STEPS[0]], author: fx.V("frank"), viewer: fx.V("frank") });
  w.wz.wizardSubmit({ version: n2.version, author: fx.V("frank"), viewer: fx.V("frank") });
  w.wz.wizardApprove({ version: n2.version, by: fx.V("alice"), viewer: fx.V("alice") });
  w.clock.now = "2026-10-06T00:00:00Z";
  for (const m of ["alice", "bob"]) {
    const items = told(m);
    assert.deepEqual(items.map((i) => i.id), [`FINDING::wizard-base-updated::${cp.script}::${n2.version}::${m}`],
      `${m}, an approver of the copy (no editor holds a grant): told once`);
    const x = items[0];
    assert.ok(x, m);
    assert.deepEqual([x.recipients, x.subject.id, x.subject.base_version, x.basis.based_on], [[m], cp.script, n2.version, base.version]);
    assert.equal(x.summary, word("queue.wizard-base-updated.summary", { base: "Base", version: n2.version, name: "Copy" }));
    assert.deepEqual(x.basis.steps, { copy: fx.STEPS, base: [fx.STEPS[1], fx.STEPS[0]] }, "both step lists, to see what changed");
    if (x.age.state !== "determined") assert.fail("aged from the instant R26 first found the pair");
    assert.deepEqual(x.age.since, "2026-10-06T00:00:00Z", "aged from the instant R26 first found the pair");
    assert.deepEqual(x.options.map((o) => o.id), ["wizardread", "wizardrevise"]);
  }
  assert.equal(told("alice").length, 1, "read again: still one, its instant unchanged");
  assert.deepEqual(told("frank"), [], "frank wrote the newer base version but is neither editor nor approver of the copy");
  assert.deepEqual(told("dave"), [], "nobody outside the copy's project");
  /* an editor grant names the editors instead (R26), and they alone are told */
  w.wz.wizardEditorGrant({ member: "frank", by: fx.V("erin") });
  assert.deepEqual(told("frank").map((i) => i.id), [`FINDING::wizard-base-updated::${cp.script}::${n2.version}::frank`]);
  assert.deepEqual(told("alice"), []);
});
