/* link-sweep R13, R14, R15 (T51; K4189, K4168; UC-034, UC-035): a member's doors to define and to ratify a sweep, driven as the
   door drives them (the ops map with `url` and `body`, the control plane's stamps in the address), over the real record,
   promotion and monitoring, whose `write` (its R77) is the one writer of the file. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { listWorld, sweepDef, NOW_MS, SEED, U, page, site, filedBundles } from "./fixture.mjs";
import { linkSweepOps, DECLARED_OPS, SWEEP_CHECKS, RATIFY_NOTICE } from "../../../src/link-sweep/index.mjs";
import { GATHERING_LANDS_AT } from "../../../src/monitoring/index.mjs";
import { OBJECT_TYPES } from "../../../src/record-grammar/index.mjs";
/** @import { LinkSweep } from '../../../src/link-sweep/sweep.mjs' */
/** @import { RecordCore } from '../../../src/record-core/index.mjs' */
/** @import { OpName } from './fixture.mjs' */

const PROJ = "PROJ-2026-0990-write";
const LIST = "INFO-2026-0990-list";
const FIELDS = { title: "Council minutes", sources: ["https://records.example.org/council"], seeds: [SEED], match: { terms: ["minutes"] },
                 cadence: "weekly", budget: { per_run: 10, backlog: 20 } };

/* the op as the door runs it: the stamps in the address, the fields as the body */
/** @param {{s: LinkSweep}} w @param {OpName} op @param {unknown} body
 *  @param {{author?: string | null, viewer?: string | null}} [stamps] each absent is the member alice (viewer: the author) */
const door = (w, op, body, { author = "member:alice", viewer = author } = {}) => {
  const q = new URLSearchParams({ op });
  if (author) q.set("author", author);
  if (viewer) q.set("viewer", viewer);
  return linkSweepOps(w.s, new URL("http://do/?" + q), body)[op]();
};
/** The list's `data/gathering.json` as the record holds it: its text (none for a blob), or null when it holds none.
 *  @param {{record: RecordCore}} w @returns {string | null | undefined} */
const fileOf = (w) => { const f = w.record.readFile(LIST, "data/gathering.json"); return f ? (typeof f === "string" ? f : "text" in f ? f.text : undefined) : null; };
/** A JSON object as these tests read one. @typedef {{readonly [field: string]: unknown}} JsonObject */
/** @param {unknown} v @returns {v is JsonObject} */
const isObj = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
/** A JSON list as these tests read one. @typedef {readonly unknown[]} JsonList */
/** @param {unknown} v @returns {v is JsonList} */
const isList = (v) => Array.isArray(v);
/** The list's gathering file parsed, an object as the module writes it (a read of a member below would throw on none).
 *  @param {{record: RecordCore}} w @returns {JsonObject} */
const gathering = (w) => {
  const t = fileOf(w);
  assert.ok(typeof t === "string", "the list holds data/gathering.json inline");
  /** @type {unknown} */
  const g = JSON.parse(t);
  assert.ok(isObj(g), "data/gathering.json is an object");
  return g;
};
/** The file's sweeps (a read of one below would throw on none). @param {JsonObject} g @returns {JsonList} */
const sweepsIn = (g) => { const s = g.sweeps; assert.ok(isList(s), "the file's sweeps are a list"); return s; };
/** The file's sweep at `i`, an object (a read of a member below would throw on none). @param {JsonObject} g @param {number} i @returns {JsonObject} */
const sweepAt = (g, i) => { const s = sweepsIn(g)[i]; assert.ok(isObj(s), `the file's sweep ${i} is an object`); return s; };
/** A value's `detail` as `v.detail` reads it: an object's own, perhaps undefined, and none of a primitive's.
 *  @param {unknown} v @returns {{detail?: unknown}} */
const readOf = (v) => (typeof v === "object" && v !== null ? v : {});
/** A finding's `detail` in words, as `RegExp.test(f.detail)` reads it (`f.detail` throws on null or undefined).
 *  @param {unknown} f @returns {string} */
const detailOf = (f) => { assert.ok(f !== null && f !== undefined, "a finding is a value"); return String(readOf(f).detail); };
/** @param {unknown} [sweeps] @param {unknown} [daemon] */
const world = (sweeps = [], daemon = undefined) => listWorld({ list: LIST, project: PROJ, sweeps, daemon });

test("R13 sweepset adds a sweep: its id minted from the title in R1's form, unique, written ratified: false, R1's fields only, and it is never due (R4)", async () => {
  const { w } = world();
  const a = await door(w, "sweepset", { bundle: LIST, ...FIELDS, ratified: true, id: "forced", extra: "x" });
  assert.equal(a.ok, true, JSON.stringify(a));
  assert.equal(a.sweep, `${LIST}#council-minutes`);
  assert.equal(a.ratified, false, "written unratified, whatever the body says");
  const f = gathering(w);
  const { title: _title, ...untitled } = FIELDS;
  assert.deepEqual(f.sweeps, [{ id: "council-minutes", title: "Council minutes", ratified: false, ...untitled }]);
  const last = w.manifest(LIST).at(-1);
  assert.ok(last, "the list has a history");
  assert.equal(last.author, "member:alice", "authored by the member, never mechanical");
  /* a second sweep of the same title is a second id; the first is byte-identical */
  const first = JSON.stringify(sweepsIn(f)[0]);
  const b = await door(w, "sweepset", { bundle: LIST, ...FIELDS });
  assert.equal(b.sweep, `${LIST}#council-minutes-2`);
  assert.equal(JSON.stringify(sweepsIn(gathering(w))[0]), first);
  /* R4: never due while unratified */
  assert.equal(w.s.sweepDue(NOW_MS), null);
  assert.equal(w.s.sweepWake(NOW_MS), null);
  const read = w.s.sweeps({ viewer: "member:alice" }).sweeps;
  assert.deepEqual(read.map((x) => [x.sweep, x.ratified, x.due]), [[`${LIST}#council-minutes`, false, false], [`${LIST}#council-minutes-2`, false, false]]);
  /* it fetches nothing */
  const calls = site(w, {});
  const t = await w.s.sweepTick(NOW_MS);
  assert.deepEqual([t.ran.length, calls.length], [0, 0]);
});

test("R13 sweepset with sweep changes one and leaves ratified as it is; the other sweeps and the daemon block survive byte for byte", async () => {
  const { w } = world([sweepDef({ id: "minutes", ratified: false }), sweepDef({ id: "agendas", ratified: false })], { enabled: true, sweep_budget: 7 });
  const before = gathering(w);
  const r = await door(w, "sweepset", { bundle: LIST, sweep: `${LIST}#minutes`, ...FIELDS, title: "Minutes, retitled", cadence: "daily" });
  assert.equal(r.ok, true, JSON.stringify(r));
  const after = gathering(w);
  assert.deepEqual(sweepsIn(after)[0], { ...sweepAt(before, 0), ...FIELDS, title: "Minutes, retitled", cadence: "daily", ratified: false });
  assert.equal(JSON.stringify(sweepsIn(after)[1]), JSON.stringify(sweepsIn(before)[1]));
  assert.deepEqual(after.daemon, before.daemon);
  /* an owner changing a ratified sweep leaves it ratified (R3: it re-ratifies) */
  await door(w, "sweepratify", { sweep: `${LIST}#agendas`, ratified: true });
  const c = await door(w, "sweepset", { bundle: LIST, sweep: `${LIST}#agendas`, ...FIELDS, cadence: "monthly" });
  assert.equal(c.ok, true, JSON.stringify(c));
  assert.equal(c.ratified, true);
  assert.equal(sweepAt(gathering(w), 1).cadence, "monthly");
});

test("R13 each refusal in its order, writing nothing: MACHINE_CANNOT_SET_SWEEP, ABSENT, NO_SUCH_SWEEP, then the grammar, the term check and the fence relayed", async () => {
  const { w } = world([sweepDef({ id: "minutes", ratified: false }), sweepDef({ id: "agendas", ratified: true })]);
  let held = fileOf(w), n = w.manifest(LIST).length;
  const nothing = () => assert.deepEqual([fileOf(w), w.manifest(LIST).length], [held, n], "file and history unchanged");
  /* 1: a machine or a nameless author */
  for (const author of ["class:daemon", "", null, "class:admin"]) {
    const r = await door(w, "sweepset", { bundle: LIST, ...FIELDS }, { author, viewer: "member:alice" });
    assert.deepEqual([r.ok, r.code], [false, "MACHINE_CANNOT_SET_SWEEP"], String(author));
    assert.equal(r.check, SWEEP_CHECKS.MACHINE_CANNOT_SET_SWEEP.check);
    assert.equal(r.translation, SWEEP_CHECKS.MACHINE_CANNOT_SET_SWEEP.translation);
  }
  nothing();
  /* control: the same call by a member is not refused as a machine's */
  assert.equal((await door(w, "sweepset", { bundle: LIST, ...FIELDS })).ok, true);
  held = fileOf(w); n = w.manifest(LIST).length;
  /* 2: a bundle absent, or unseen by the viewer, identically */
  const absent = await door(w, "sweepset", { bundle: "INFO-2026-0990-none", ...FIELDS });
  const unseen = await door(w, "sweepset", { bundle: LIST, ...FIELDS }, { author: "member:alice", viewer: "member:nobody" });
  assert.deepEqual([absent.ok, absent.reason, unseen.ok, unseen.reason], [false, "ABSENT", false, "ABSENT"]);
  assert.equal(JSON.stringify({ ...unseen, bundle: 0 }), JSON.stringify({ ...absent, bundle: 0 }), "the same answer");
  /* 3: a sweep the file lacks */
  const no = await door(w, "sweepset", { bundle: LIST, sweep: `${LIST}#nothing`, ...FIELDS });
  assert.deepEqual([no.ok, no.reason], [false, "NO_SUCH_SWEEP"]);
  /* 4: R1's and R2's findings, monitoring R27's refusal relayed */
  const g = await door(w, "sweepset", { bundle: LIST, sweep: `${LIST}#minutes`, ...FIELDS, cadence: "hourly", budget: { per_run: 0, backlog: 1 } });
  assert.deepEqual([g.ok, g.code], [false, "GATHERING_REFUSED"]);
  assert.ok(g.findings.some((/** @type {unknown} */ x) => /\bcadence\b/.test(detailOf(x))) && g.findings.some((/** @type {unknown} */ x) => /\bbudget\b/.test(detailOf(x))));
  const t = await door(w, "sweepset", { bundle: LIST, sweep: `${LIST}#minutes`, ...FIELDS, match: { terms: ["/(a)\\1/"] } });
  assert.deepEqual([t.ok, t.code], [false, "SWEEP_TERM_REFUSED"]);
  const miss = await door(w, "sweepset", { bundle: LIST, ...FIELDS, title: undefined });
  assert.deepEqual([miss.ok, miss.code], [false, "GATHERING_REFUSED"]);
  assert.ok(miss.findings.some((/** @type {unknown} */ x) => /\btitle is missing/.test(detailOf(x))));
  nothing();
  /* 5: R3's fence relayed: a non-owner changing a ratified sweep (control: the same member may change an unratified one) */
  const own = await door(w, "sweepset", { bundle: LIST, sweep: `${LIST}#agendas`, ...FIELDS, cadence: "monthly" }, { author: "member:bob" });
  assert.deepEqual([own.ok, own.code], [false, "SWEEP_RATIFY_NOT_AN_OWNER"]);
  nothing();
  const ok = await door(w, "sweepset", { bundle: LIST, sweep: `${LIST}#minutes`, ...FIELDS, cadence: "monthly" }, { author: "member:bob" });
  assert.equal(ok.ok, true, JSON.stringify(ok));
});

test("R13 R14 a bundle in no project has no owner: an unratified sweep is added, and ratifying it is refused by the fence, relayed", async () => {
  const none = "INFO-2026-0991-none";
  const { w } = listWorld({ list: none, project: null, sweeps: [sweepDef({ id: "minutes", ratified: false })] });
  const a = await door(w, "sweepset", { bundle: none, ...FIELDS });
  assert.equal(a.ok, true, JSON.stringify(a));
  const r = await door(w, "sweepratify", { sweep: `${none}#minutes`, ratified: true });
  assert.deepEqual([r.ok, r.code], [false, "SWEEP_RATIFY_NOT_AN_OWNER"]);
});

test("R14 sweepratify: the owner ratifies, the sweep is due at the next tick (R4) and files at collected (R7); the answer carries who, when, due and next", async () => {
  const { w } = world([sweepDef({ id: "minutes", ratified: false })]);
  const name = `${LIST}#minutes`;
  assert.equal(w.s.sweepDue(NOW_MS), null);
  const r = await door(w, "sweepratify", { sweep: name, ratified: true });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.deepEqual([r.sweep, r.ratified, r.ratified_by, r.due], [name, true, "member:alice", true]);
  assert.match(String(r.ratified_at), /^\d{4}-\d\d-\d\dT/);
  assert.ok("next" in r);
  assert.equal(sweepAt(gathering(w), 0).ratified, true);
  assert.equal(w.s.sweepDue(NOW_MS), NOW_MS);
  site(w, { [SEED]: { body: page([[U("m/1.html"), "Minutes one"]]) }, [U("m/1.html")]: { body: "<html>one</html>" } });
  const t = await w.s.sweepTick(NOW_MS);
  assert.deepEqual(t.ran.map((x) => [x.sweep, x.filed]), [[name, 1]]);
  assert.deepEqual(filedBundles(w).map((f) => [f.current_state, f.project]), [[GATHERING_LANDS_AT, PROJ]]);
});

test("R14 sweepratify refusals in order, writing nothing: MACHINE_CANNOT_SET_SWEEP, ABSENT, NO_SUCH_SWEEP, the fence; a non-owner member is refused to ratify while any writer stops it; already in the asked state is {ok, existed}", async () => {
  const { w } = world([sweepDef({ id: "minutes", ratified: false }), sweepDef({ id: "agendas", ratified: true })]);
  const name = (/** @type {string} */ id) => `${LIST}#${id}`;
  const held = fileOf(w), n = w.manifest(LIST).length;
  const nothing = () => assert.deepEqual([fileOf(w), w.manifest(LIST).length], [held, n]);
  const m = await door(w, "sweepratify", { sweep: name("minutes"), ratified: true }, { author: "class:daemon", viewer: "member:alice" });
  assert.deepEqual([m.ok, m.code], [false, "MACHINE_CANNOT_SET_SWEEP"]);
  const abs = await door(w, "sweepratify", { sweep: "INFO-2026-0990-none#minutes", ratified: true });
  assert.deepEqual([abs.ok, abs.reason], [false, "ABSENT"]);
  const unseen = await door(w, "sweepratify", { sweep: name("minutes"), ratified: true }, { author: "member:alice", viewer: "member:nobody" });
  assert.deepEqual([unseen.ok, unseen.reason], [false, "ABSENT"]);
  const no = await door(w, "sweepratify", { sweep: name("nothing"), ratified: true });
  assert.deepEqual([no.ok, no.reason], [false, "NO_SUCH_SWEEP"]);
  const noRat = await door(w, "sweepratify", { sweep: name("minutes") });
  assert.deepEqual([noRat.ok, noRat.argument], [false, "ratified"]);
  /* the fence: a joined member who is not an owner cannot ratify */
  const bob = await door(w, "sweepratify", { sweep: name("minutes"), ratified: true }, { author: "member:bob" });
  assert.deepEqual([bob.ok, bob.code], [false, "SWEEP_RATIFY_NOT_AN_OWNER"]);
  nothing();
  /* control: any writer stops it, a ratified sweep, the member who is no owner included */
  const stop = await door(w, "sweepratify", { sweep: name("agendas"), ratified: false }, { author: "member:bob" });
  assert.deepEqual([stop.ok, stop.ratified, stop.due], [true, false, false]);
  assert.equal(sweepAt(gathering(w), 1).ratified, false);
  /* already in the asked state: nothing written */
  const before = [fileOf(w), w.manifest(LIST).length];
  /** @type {ReadonlyArray<[string, boolean]>} each sweep's id and the state it is already in */
  const asked = [["agendas", false], ["minutes", false]];
  for (const [id, state] of asked) {
    const same = await door(w, "sweepratify", { sweep: name(id), ratified: state });
    assert.deepEqual([same.ok, same.existed], [true, true]);
  }
  assert.deepEqual([fileOf(w), w.manifest(LIST).length], before);
});

test("R15 the module declares its three ops by key, and the ratify words say what ratifying sends, by key", () => {
  assert.deepEqual(Object.keys(DECLARED_OPS).sort(), ["sweeps", "sweepratify", "sweepset"].sort());
  /** @type {ReadonlyArray<"sweepset" | "sweepratify">} */
  const writing = ["sweepset", "sweepratify"];
  for (const op of writing) {
    const d = DECLARED_OPS[op];
    assert.deepEqual([d.classes, d.machineClasses, d.mutating, d.weight], [["admin", "member"], [], true, "reversible"], op);
  }
  assert.deepEqual([DECLARED_OPS.sweeps.mutating, DECLARED_OPS.sweeps.classes], [false, ["admin", "member", "probe"]]);
  assert.ok(typeof RATIFY_NOTICE === "string" && RATIFY_NOTICE.length > 0, "the ratify screen's sentence is written once, by key, here");
  for (const d of Object.values(DECLARED_OPS)) assert.ok(typeof d.description === "string" && d.description.length > 0);
});

/* a project's own bundle carrying `gathering.json`: the project document, promoted by its owner, then revised to hold the sweeps */
/** @param {unknown} sweeps */
const projectWorld = (sweeps) => {
  const { w } = listWorld({ list: "INFO-2026-0992-other", project: null });
  const md = (/** @type {string | null} */ id) => ["---", ...(id ? [`id: ${id}`] : []), "object_type: project", "schema: project@1", 'title: "The Sweeping Project"', "current_state: forming",
    "prior_state: null", 'created: "2026-10-03T00:00:00Z"', 'last_updated: "2026-10-03T00:00:00Z"', "group: test-group",
    "objective: Know whether the award was proper", "references: []", "state_history: []", "---", "", "## Objective", "", "Know it.", ""].join("\n");
  const made = w.promotion.promote({ base: null, snapKey: "k-proj-1", author: "member:alice", meta: { object_type: OBJECT_TYPES.PROJ },
    files: [{ path: "bundle.md", text: md(null) }] });
  assert.equal(made.ok, true, JSON.stringify(made));
  const P = made.bundleId;
  w.st.sql.exec(`INSERT OR REPLACE INTO project_sight (project_id, setting) VALUES (?, 'discoverable')`, P);
  w.inProject(P, { owner: "alice", joined: ["bob"] });
  const t = JSON.stringify({ sweeps });
  const head = w.record.head(P);
  assert.ok(head, "the project document is held");
  const rev = w.promotion.promote({ bundleId: P, base: head.bundleSha, snapKey: "k-proj-2", author: "member:alice", meta: { object_type: OBJECT_TYPES.PROJ },
    files: [{ path: "bundle.md", text: md(P) }, { path: "data/gathering.json", text: t }] });
  return { w, P, rev };
};

test("R14 a project's own bundle belongs to that project: the owner ratifies a sweep defined on it, a non-owner is refused, a bundle in no project has no owner", async () => {
  const { w, P, rev } = projectWorld([sweepDef({ id: "minutes", ratified: false })]);
  assert.equal(rev.ok, true, JSON.stringify(rev));
  const info = w.record.bundleInfo(P);
  assert.ok(info, "the project document is held");
  assert.deepEqual([info.type, info.project], [OBJECT_TYPES.PROJ, null]);
  const name = `${P}#minutes`;
  const bob = await door(w, "sweepratify", { sweep: name, ratified: true }, { author: "member:bob" });
  assert.deepEqual([bob.ok, bob.code], [false, "SWEEP_RATIFY_NOT_AN_OWNER"]);
  const own = await door(w, "sweepratify", { sweep: name, ratified: true });
  assert.equal(own.ok, true, JSON.stringify(own));
  assert.deepEqual([own.ratified, own.ratified_by], [true, "member:alice"]);
  const stop = await door(w, "sweepratify", { sweep: name, ratified: false }, { author: "member:bob" });
  assert.deepEqual([stop.ok, stop.ratified], [true, false]);
  /* control: a bundle in no project still has no owner (the R13 R14 test above) */
});

test("R4 R14 a ratified sweep on a project's own bundle is not due once that project is closed", async () => {
  const { w, P } = projectWorld([sweepDef({ id: "minutes", ratified: true })]);
  assert.equal(w.s.sweepDue(NOW_MS), NOW_MS);
  w.stages[P] = "closed";
  assert.equal(w.s.sweepDue(NOW_MS), null);
});
