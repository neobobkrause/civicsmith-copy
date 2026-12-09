/* The three shared-inquiry FINDINGs (R2: stance-changed-here-not-elsewhere, new-version-arrived-from-another-team,
   shared-inquiry-concluded-by-another-project) at feedItems' interface, and the candidate page they read under (R11).
   Converted from the old suites' queue-producers shares (`build/jobs/T17/legacy-tests.md`): `current.test.mjs` (the
   details of R2's first two kinds, the counted silence, the purge), `conclude-project.test.mjs` (the third kind's
   `basis.elsewhere` per project) and `project-sight.test.mjs` §10 (D-480: a hidden project's citations, or a hidden
   target, take no slot). basis-versions and ai-runs are fakes answering in their published shapes (basis-versions R8,
   R9, R22, R37; ai-runs R28); `refs`, `bundles` and membership's sight are real. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, byId, NOW, iso, dayWord } from "./world.mjs";
import { word } from "../../../src/setup-words/index.mjs";

/** @import { FeedAnswer, ItemAge, JsonValue, JsonRecord } from "../../../src/queue-producers/index.mjs" */
/** @import { Viewer, VersionsArgs } from "./world.mjs" */

/** A project's dated stance on the shared question, as basis-versions answers it. @typedef {{ version: string, at: string, by: string }} Stance */
/** A project's conclusion, as basis-versions' `conclusionOf` answers it. @typedef {{ version: string, claim: string, by: string, at: string }} Conclusion */
/** A project's last conclusion act, as basis-versions' `conclusionRecordOf` answers it in `stance`. @typedef {{ act: string, version: string, at: string }} ConclusionAct */
/** What `shared` lays over its world: basis-versions' and ai-runs' reads, the shared question's type, and whether SEV's citation is kept.
 *  @typedef {{ basisVersions?: { conclusionOf?: (projectId: string, inquiryId: string, viewer: Viewer) => unknown,
 *    conclusionRecordOf?: (projectId: string, inquiryId: string, viewer: Viewer) => unknown, basisVersions?: (args: VersionsArgs) => unknown },
 *    aiRuns?: { runFor?: (run: string, viewer: Viewer) => unknown }, type?: string, sev?: boolean }} SharedExtra */

const INQ = "INQ-2026-4000-shared";
/** basis-versions' projects drawing on an inquiry: the list, its bound and whether it cut.
 *  @param {JsonRecord[]} list @param {{ readonly [member: string]: JsonValue }} [extra] */
const drawing = (list, extra = {}) => Object.assign(list, { bound: 32, truncated: false, ...extra });
/** @param {FeedAnswer} r @param {string} kind */
const ofKind = (r, kind) => r.items.filter((i) => i.kind === kind);
/** A value the test found, asserted present. @template T @param {T | undefined} x @param {string} what @returns {T} */
const found = (x, what) => { if (x === undefined) assert.fail(`not found: ${what}`); return x; };
/** A member read as a string, failing the test when it is not one. @param {JsonValue | undefined} v @param {string} what @returns {string} */
const str = (v, what) => { if (typeof v !== "string") assert.fail(`not a string: ${what}`); return v; };
/** A member read as a record, failing the test when it is not one. @param {JsonValue | undefined} v @param {string} what @returns {JsonRecord} */
const rec = (v, what) => {
  if (typeof v !== "object" || v === null || Array.isArray(v) || v instanceof Uint8Array || v instanceof ArrayBuffer) assert.fail(`not a record: ${what}`);
  return v;
};
/** A member read as a list of records, failing the test when it is not one. @param {JsonValue | undefined} v @param {string} what @returns {JsonRecord[]} */
const recs = (v, what) => { if (!Array.isArray(v)) assert.fail(`not a list: ${what}`); return v.map((x) => rec(x, what)); };
/** An item's age, which the test expects undetermined. @param {ItemAge} age */
const undetermined = (age) => { if (age.state !== "undetermined") assert.fail(`determined since ${age.since}`); return age; };
/** An item's age, which the test expects determined. @param {ItemAge} age */
const determined = (age) => { if (age.state !== "determined") assert.fail(`undetermined: ${age.reason}`); return age; };

/* Projects A and B draw on INQ; C does not; SEV cites INQ in `refs` but withdrew, so basis-versions does not answer it
   as drawing (its R37 confirms the citation's own status) — the producer names whom that read answers and no other. */
/** @param {() => JsonRecord[]} stances @param {SharedExtra} [extra] */
function shared(stances, extra = {}) {
  const w = world({
    basisVersions: {
      projectsDrawingOn: (inq) => drawing(inq === INQ ? stances() : []),
      basisVersions: () => ({ ok: true, truncated: false, versions: [] }),
      conclusionOf: () => null, conclusionRecordOf: () => ({ stance: null }), ...extra.basisVersions },
    aiRuns: { runFor: () => null, ...extra.aiRuns } });
  w.bundle(INQ, extra.type || "inquiry", { title: "the transfer question" });
  for (const p of ["PRJ-A", "PRJ-B", "PRJ-C", "PRJ-SEV"]) w.bundle(p, "project", { title: p.slice(4) });
  w.cite("PRJ-A", INQ); w.cite("PRJ-B", INQ);
  /* SEV's `refs` row is the one the projection keeps though the citation was severed; whether it is a HOME is queue
     R7's walk (passed in), so only the first test, about whom the producer NAMES, carries it. */
  if (extra.sev) w.cite("PRJ-SEV", INQ);
  return w;
}

test("R2: stance-changed-here-not-elsewhere is a comparison, never a count: one item per project holding a dated stance others do not share, its elsewhere enumerated, its age the project's own date", () => {
  /** @type {{ A: Stance | null, B: Stance | null }} */
  const st = { A: { version: "opening account", at: "2026-07-03T00:00:00Z", by: "ruth" }, B: null };
  const w = shared(() => [{ id: "PRJ-A", title: "A", current: st.A }, { id: "PRJ-B", title: "B", current: st.B }], { sev: true });
  let items = ofKind(w.read(null, "class:admin"), "stance-changed-here-not-elsewhere");
  assert.deepEqual(items.map((i) => [i.class, i.subject.id, i.subject.version]), [["FINDING", "PRJ-A", "opening account"]],
    "ONE item, for the one project that took a dated act; B, which moved nothing, is not the subject of one");
  const it = found(items[0], "the one item");
  assert.equal(it.id, `FINDING::stance-changed-here-not-elsewhere::${INQ}::PRJ-A`);
  assert.deepEqual(recs(it.basis.elsewhere, "elsewhere").map((e) => [e.project, e.version, e.state]), [["PRJ-B", null, "stands_on_nothing"]],
    "enumerated and never summarised: B stands on NOTHING, a different fact from a different reading");
  assert.deepEqual(it.basis.drawing_projects, ["PRJ-A", "PRJ-B"], "the projects basis-versions answers as drawing: never the withdrawn SEV, never C");
  assert.ok(!JSON.stringify(it.basis).includes("PRJ-SEV") && !JSON.stringify(it.basis).includes("PRJ-C"));
  assert.deepEqual(it.age, { state: "determined", since: "2026-07-03T00:00:00Z", ms: NOW - Date.parse("2026-07-03T00:00:00Z") },
    "the project's own authored date, never the read's clock");
  assert.deepEqual(it.basis.here, { project: "PRJ-A", title: "A", version: "opening account", at: "2026-07-03T00:00:00Z", by: "ruth" });
  const pointer = rec(it.basis.pointer, "the pointer"), grain = rec(it.options_grain, "the options' grain");
  assert.deepEqual([pointer.kind, pointer.field, pointer.settings_row],
    ["dated_frontmatter_field", "current_versions", false], "the pointer's shape is published on the item");
  assert.deepEqual([grain.offered, grain.missing, /versioncurrent/.test(str(grain.detail, "the grain's detail"))],
    ["document", "stance", true], "no act moving another project's stance is offered, and the gap is declared");
  assert.deepEqual(it.options, [{ id: "opt", on: [INQ] }]);
  assert.deepEqual(rec(it.basis.bounds, "the bounds").inquiries_truncated, false);
  /* R43: the sentences by key; the date and the author each only when the stance carries it */
  const K = "queue.stance-changed-here-not-elsewhere";
  assert.equal(it.summary, word(`${K}.summary.one`, { project: "A", version: "opening account" }));
  assert.equal(it.detail, [word(`${K}.detail`, { question: "the transfer question", n: 2, project: "A", version: "opening account" }),
    word(`${K}.detail.at`, { date: dayWord("2026-07-03") }), word(`${K}.detail.by`, { who: "ruth" })].join(" "));
  assert.deepEqual([it.summary_key, it.detail_key], [`${K}.summary.one`, `${K}.detail`]);
  // both diverge: two items, each naming the other's actual reading
  st.B = { version: "the audit alone", at: "2026-07-04T00:00:00Z", by: "bob" };
  items = ofKind(w.read(null, "class:admin"), "stance-changed-here-not-elsewhere");
  assert.deepEqual(items.map((i) => [i.subject.id, recs(i.basis.elsewhere, "elsewhere").map((e) => [e.project, e.version, e.state])]).sort(),
    [["PRJ-A", [["PRJ-B", "the audit alone", "stands_elsewhere"]]], ["PRJ-B", [["PRJ-A", "opening account", "stands_elsewhere"]]]]);
  // convergence is silence
  st.B = { version: "opening account", at: "2026-07-05T00:00:00Z", by: "bob" };
  assert.equal(ofKind(w.read(null, "class:admin"), "stance-changed-here-not-elsewhere").length, 0,
    "two projects on ONE reading mint nothing: agreement is not a notification");
  // an unreadable date is undetermined, never measured from the read
  st.B = { version: "the audit alone", at: "yesterday", by: "bob" };
  const b = found(byId(w.read(null, "class:admin"))[`FINDING::stance-changed-here-not-elsewhere::${INQ}::PRJ-B`], "B's item");
  const age = undetermined(b.age);
  assert.deepEqual([age.state, age.reason], ["undetermined", "unparseable_stance_date"]);
});

test("R2: a legacy-typed shared question diverges as an inquiry does (the map rule)", () => {
  const w = shared(() => [{ id: "PRJ-A", title: "A", current: { version: "legacy reading", at: iso(NOW), by: "ruth" } },
                          { id: "PRJ-B", title: "B", current: null }], { type: "focus" });
  assert.deepEqual(ofKind(w.read(null, "class:admin"), "stance-changed-here-not-elsewhere").map((i) => [i.subject.id, i.subject.version]),
    [["PRJ-A", "legacy reading"]]);
});

test("R2: new-version-arrived-from-another-team reads the team from the run's context, never infers it; the silence it cannot attribute is counted both ways; the source is a declared exclusion", () => {
  const versions = [
    { name: "opening account", state: "accepted", hidden: false, run: "RUN-A", author: "ruth", at: "2026-07-03T00:00:00Z", description: "d1" },
    { name: "the audit alone", state: "accepted", hidden: true, run: "RUN-B", author: "ruth", at: "2026-07-04T00:00:00Z", description: "d2" },
    { name: "composed by hand", state: "suggested", hidden: false, run: null, author: "ruth", at: "2026-07-05T00:00:00Z" },
    { name: "read under an unrelated project", state: "suggested", hidden: false, run: "RUN-C", author: "ruth", at: "2026-07-06T00:00:00Z" }];
  /** @type {{ readonly [run: string]: string }} */
  const runs = { "RUN-A": "PRJ-A", "RUN-B": "PRJ-B", "RUN-C": "PRJ-C" };
  const w = shared(() => [{ id: "PRJ-A", title: "A", current: null }, { id: "PRJ-B", title: "B", current: null }], {
    basisVersions: { basisVersions: () => ({ ok: true, truncated: false, versions }) },
    aiRuns: { runFor: (run) => (runs[run] ? { run, context_type: "project", context_id: runs[run] } : null) } });
  const r = w.read(null, "class:admin");
  const items = ofKind(r, "new-version-arrived-from-another-team").sort((x, y) => (str(x.basis.version, "a version") < str(y.basis.version, "a version") ? -1 : 1));
  assert.deepEqual(items.map((i) => [i.basis.version, i.basis.from_project]), [["opening account", "PRJ-A"], ["the audit alone", "PRJ-B"]],
    "two items, not three or four: a hand-composed reading and one from a run under a project not drawing here mint nothing");
  assert.deepEqual(items.map((i) => rec(i.basis.team_attribution, "the team's attribution")).map((t) => [t.state, t.via]),
    [["determined", "ai_runs.context"], ["determined", "ai_runs.context"]]);
  const first = found(items[0], "the first item"), second = found(items[1], "the second item");
  assert.ok(/D-266/.test(str(rec(first.basis.team_attribution, "the team's attribution").detail, "its detail")), "the declared gap is named on the item");
  assert.deepEqual([first.case.ancestors.map((a) => a.id), recs(first.case.excluded, "excluded").map((e) => [e.id, e.reason])],
    [["PRJ-B"], [["PRJ-A", "authored_here"]]], "A's reading is not filed under A, and the removal is declared");
  assert.deepEqual([second.case.ancestors.map((a) => a.id), recs(second.case.excluded, "excluded").map((e) => e.id)], [["PRJ-A"], ["PRJ-B"]], "the mirror");
  const firstAge = determined(first.age);
  assert.deepEqual([firstAge.state, firstAge.since], ["determined", "2026-07-03T00:00:00Z"]);
  const V = "queue.new-version-arrived-from-another-team";
  assert.equal(first.summary, word(`${V}.summary`, { version: "opening account", question: "the transfer question", project: "A" }));
  assert.equal(first.detail, [word(`${V}.detail`, { question: "the transfer question", n: 2, project: "A", version: "opening account" }),
    word(`${V}.detail.state`, { state: word("queue.fill.state.accepted") }), word(`${V}.detail.by`, { who: "ruth" }), word(`${V}.detail.at`, { date: dayWord("2026-07-03") })].join(" "),
    "the reading's state through queue.fill.state.<code>");
  assert.equal(second.detail, [word(`${V}.detail`, { question: "the transfer question", n: 2, project: "B", version: "the audit alone" }),
    word(`${V}.detail.state`, { state: word("queue.fill.state.accepted") }), word(`${V}.detail.hidden`), word(`${V}.detail.by`, { who: "ruth" }), word(`${V}.detail.at`, { date: dayWord("2026-07-04") })].join(" "));
  assert.deepEqual([second.basis.state, second.basis.hidden], ["accepted", true], "a hidden reading is returned and flagged, never filtered");
  assert.deepEqual(r.facts.unattributed, { count: 2, inquiries: [INQ] },
    "D-266: the silence is counted, both ways of being unattributable, as an exact figure, naming no reading");
  assert.ok(!JSON.stringify(r.facts.unattributed).includes("composed by hand"));
  const grain = rec(first.options_grain, "the options' grain");
  assert.deepEqual([grain.offered, grain.missing], ["document", "version"]);
});

test("R2: shared-inquiry-concluded-by-another-project tells the other projects and moves none, its elsewhere enumerating where each stands, concluded, withdrawn or not", () => {
  /** @type {{ [project: string]: Conclusion }} */
  const concluded = { "PRJ-A": { version: "paper trail", claim: "it followed the process", by: "ruth", at: "2026-07-07T00:00:00Z" },
                      "PRJ-B": { version: "the audit", claim: "it bypassed the vote", by: "ruth", at: "2026-07-08T00:00:00Z" } };
  /** @type {{ [project: string]: ConclusionAct | null }} */
  const record = { "PRJ-A": { act: "concluded", version: "paper trail", at: "2026-07-07T00:00:00Z" },
                   "PRJ-B": { act: "concluded", version: "the audit", at: "2026-07-08T00:00:00Z" }, "PRJ-D": null };
  const w = shared(() => [{ id: "PRJ-A", title: "A", current: null }, { id: "PRJ-B", title: "B", current: null },
                          { id: "PRJ-D", title: "D", current: null }], {
    basisVersions: { conclusionOf: (p) => concluded[p] || null, conclusionRecordOf: (p) => ({ stance: record[p] || null }) } });
  w.bundle("PRJ-D", "project"); w.cite("PRJ-D", INQ);
  let m = byId(w.read(null, "class:admin"));
  const aboutA = found(m[`FINDING::shared-inquiry-concluded-by-another-project::${INQ}::PRJ-A`], "the item about A");
  const aboutB = found(m[`FINDING::shared-inquiry-concluded-by-another-project::${INQ}::PRJ-B`], "the item about B");
  assert.deepEqual([aboutA.class, aboutA.basis.version, aboutB.basis.version], ["FINDING", "paper trail", "the audit"],
    "each conclusion is told, one item per concluding project, naming its reading");
  assert.deepEqual([aboutA.case.ancestors.map((a) => a.id).sort(), recs(aboutA.case.excluded, "excluded").map((e) => [e.id, e.reason])],
    [["PRJ-B", "PRJ-D"], [["PRJ-A", "concluded_here"]]], "not filed under the project that concluded, and the removal declared");
  assert.deepEqual(recs(aboutA.basis.elsewhere, "elsewhere").map((e) => [e.project, e.state, e.version]),
    [["PRJ-B", "concluded", "the audit"], ["PRJ-D", "not_concluded", null]]);
  assert.deepEqual([aboutA.subject.kind, aboutA.subject.id, aboutA.basis.claim], ["project_conclusion", "PRJ-A", "it followed the process"]);
  const C = "queue.shared-inquiry-concluded-by-another-project";
  assert.equal(aboutA.summary, word(`${C}.summary`, { project: "A", question: "the transfer question", version: "paper trail" }));
  assert.equal(aboutA.detail, [word(`${C}.detail`, { question: "the transfer question", n: 3, project: "A", version: "paper trail" }),
    word(`${C}.detail.by`, { who: "ruth" }), word(`${C}.detail.at`, { date: dayWord("2026-07-07") })].join(" "));
  assert.deepEqual(aboutA.age, { state: "determined", since: "2026-07-07T00:00:00Z", ms: NOW - Date.parse("2026-07-07T00:00:00Z") });
  // B withdraws: the others are no longer told B concluded, and A's notice shows B withdrawn, never "not concluded"
  delete concluded["PRJ-B"];
  record["PRJ-B"] = { act: "withdrawn", version: "the audit", at: "2026-07-09T00:00:00Z" };
  m = byId(w.read(null, "class:admin"));
  assert.equal(m[`FINDING::shared-inquiry-concluded-by-another-project::${INQ}::PRJ-B`], undefined);
  const elsewhere = recs(found(m[`FINDING::shared-inquiry-concluded-by-another-project::${INQ}::PRJ-A`], "the item about A").basis.elsewhere, "elsewhere");
  assert.deepEqual(found(elsewhere.find((e) => e.project === "PRJ-B"), "B elsewhere").state, "withdrawn");
});

test("R2: the shared question purged, all three kinds go quiet though the citing projects' edges remain (derived on read, nothing stored)", () => {
  const w = shared(() => [{ id: "PRJ-A", title: "A", current: { version: "v1", at: iso(NOW), by: "ruth" } },
                          { id: "PRJ-B", title: "B", current: { version: "v2", at: iso(NOW), by: "bob" } }], {
    basisVersions: { basisVersions: () => ({ ok: true, truncated: false, versions: [{ name: "v1", state: "accepted", run: "RUN-A", at: iso(NOW) }] }),
                     conclusionOf: (p) => (p === "PRJ-A" ? { version: "v1", claim: "c", by: "ruth", at: iso(NOW) } : null) },
    aiRuns: { runFor: (run) => ({ run, context_type: "project", context_id: "PRJ-A" }) } });
  /** @param {FeedAnswer} r */
  const kinds = (r) => [...new Set(r.items.filter((i) => i.basis && i.basis.inquiry === INQ).map((i) => i.kind))].sort();
  assert.deepEqual(kinds(w.read(null, "class:admin")),
    ["new-version-arrived-from-another-team", "shared-inquiry-concluded-by-another-project", "stance-changed-here-not-elsewhere"]);
  w.run(`DELETE FROM bundles WHERE bundle_id=?`, INQ);
  assert.deepEqual(kinds(w.read(null, "class:admin")), [], "a question that no longer exists is announced by nobody");
  const edges = found(w.db.prepare(`SELECT COUNT(*) AS n FROM refs WHERE target_id=?`).get(INQ), "the count of edges").n;
  assert.ok(typeof edges === "number" && edges >= 2, "while the citing edges outlive it");
});

test("R11 (D-480): a hidden project's citations, or a hidden target, take no slot in the shared-question page; one the viewer can see does", () => {
  const CAP = 64;                                      // the published bound, QUEUE_SHARED_INQUIRIES_MAX
  const QQ = "INQ-2026-9480-zz-shared";                // sorts after every filler
  const w = world({ basisVersions: {
    projectsDrawingOn: (inq) => drawing(inq === QQ ? [{ id: "PRJ-VA", title: "VA", current: { version: "v1", at: iso(NOW), by: "vera" } },
                                                     { id: "PRJ-VB", title: "VB", current: null }] : []),
    basisVersions: () => ({ ok: true, truncated: false, versions: [] }), conclusionOf: () => null } });
  w.member("vera");
  w.bundle(QQ, "inquiry");
  for (const p of ["PRJ-VA", "PRJ-VB", "PRJ-VP"]) { w.bundle(p, "project"); w.join(p, "vera"); }
  for (const p of ["PRJ-H1", "PRJ-H2"]) w.bundle(p, "project");        // vera never joins these
  w.cite("PRJ-VA", QQ); w.cite("PRJ-VB", QQ);
  /** @param {FeedAnswer} r */
  const mine = (r) => ofKind(r, "stance-changed-here-not-elsewhere").filter((i) => i.basis.inquiry === QQ);
  /** @param {FeedAnswer} r */
  const bounds = (r) => mine(r).map((i) => rec(i.basis.bounds, "the bounds")).map((b) => [b.inquiries_examined, b.inquiries_bound, b.inquiries_truncated]);
  assert.deepEqual(bounds(w.read("vera")), [[1, CAP, false]], "the fixture is live: her divergence, one question examined");
  // two hidden projects jointly cite 70 fillers that sort before her question
  for (let i = 1; i <= 70; i++) { const f = `INQ-2026-9480-a${String(i).padStart(2, "0")}`; w.cite("PRJ-H1", f); w.cite("PRJ-H2", f); }
  assert.deepEqual(bounds(w.read("vera")), [[1, CAP, false]], "a hidden project's citations move nothing and take no slot");
  assert.equal(mine(w.read(null, "class:admin")).length, 0, "the witness: a credential the gate does not filter sees the crowding push it off");
  // her visible candidates filled to exactly the bound
  for (let i = 1; i < CAP; i++) { const f = `INQ-2026-9480-c${String(i).padStart(3, "0")}`; w.cite("PRJ-VA", f); w.cite("PRJ-VB", f); }
  assert.deepEqual(bounds(w.read("vera")), [[CAP, CAP, false]], "the page exactly full and not truncated");
  w.cite("PRJ-VA", "PRJ-H1"); w.cite("PRJ-VB", "PRJ-H1");
  assert.deepEqual(bounds(w.read("vera")), [[CAP, CAP, false]], "a target she cannot see takes no slot");
  w.cite("PRJ-VA", "PRJ-VP"); w.cite("PRJ-VB", "PRJ-VP");
  assert.deepEqual(bounds(w.read("vera")), [[CAP, CAP, true]], "a target she can see does, and the page says it was cut");
  assert.ok(!JSON.stringify(w.read("vera")).includes("PRJ-H1"), "the hidden project is named nowhere");
});
