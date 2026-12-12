/* A standing find (R28; N698, DEC-164 (6), K1865, K1941) and the draft's reach (R1, T35; N686, K1837), at the
   interface. A standing find runs the real `retrieval.findIn` (its R73–R75), so these tests stand on retrieval's own
   test world, which holds the extraction tables a find reads (`readings`, `capture_text`); answers is built over it as
   the composition root builds it. No model provider is registered but a counting one, to show none is called. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, V } from "../retrieval/fixture.mjs";
import { answersOf, ANSWERS_CHECKS, ASK_SCOPE, askAdmits, draftAdmits, STANDING_FIND_MAX, STANDING_FIND_LABEL,
         STANDING_LABEL, FIND_ORIGIN } from "../../../src/answers/index.mjs";
import { answersOps } from "../../../src/answers/ops.mjs";

/** @import { World, Capture } from "../retrieval/fixture.mjs" */
/** @import { Answers } from "../../../src/answers/index.mjs" */
/** @import { StandingSetArgs } from "../../../src/answers/standing.mjs" */
/** @import { StandingEntry } from "../../../src/answers/index.mjs" */
/** @import { StandingAsk } from "../../../src/answers/index.mjs" */
/** @import { GrantOpRefused } from "../../../src/answers/index.mjs" */
/** @import { NotFound } from "../../../src/answers/scope.mjs" */

/**
 * retrieval's test world with answers built over it: the asks the standing answerer was handed, the day the clock is
 * set to, ann's project and the captures arriving in it.
 * @typedef {World & {calls: StandingAsk[], a: Answers, at: (d: string) => void, proj: string, n: number,
 *   arrive: (text: string) => Capture}} FindWorld
 */

const ANN = V("ann"), VERA = V("vera");

/** A member of an answer read path by path, as the language reads `v.a.b` (a TypeError on null or undefined): the
 *  answers here are unions, or `unknown`, whose members the test knows.
 *  @param {unknown} v @param {...string} path @returns {unknown} */
function get(v, ...path) {
  let x = v;
  for (const k of path) {
    if (x === null || x === undefined) throw new TypeError(`Cannot read properties of ${x} (reading '${k}')`);
    /* an object read member by member: each member unknown until the assertion checks it */
    x = typeof x === "object" ? /** @type {{readonly [member: string]: unknown}} */ (x)[k] : undefined;
  }
  return x;
}
/** A read's answer that carries hits, as the test reads `.hits` of it (one without them throws, as reading into its
 *  absent hits would). @template {{hits: unknown}} T @param {T | GrantOpRefused | NotFound | null} r @returns {T} */
function hit(r) {
  if (!r || !("hits" in r)) throw new TypeError(`the read answered no hits: ${JSON.stringify(r)}`);
  return r;
}
/** `target` behind a proxy that tells `told` each method called, with its arguments, then calls it on `target`.
 *  @template {object} T @param {T} target @param {(name: string | symbol, args: unknown[]) => void} told @returns {T} */
function watched(target, told) {
  /* the target read member by member: a method is called through, any other member answered as it is */
  const members = /** @type {{readonly [member: string | symbol]: unknown}} */ (/** @type {unknown} */ (target));
  return new Proxy(target, { get: (_t, k) => { const v = members[k]; return typeof v === "function"
    ? (/** @type {unknown[]} */ ...a) => { told(k, a); return /** @type {(...a: unknown[]) => unknown} */ (v).apply(target, a); } : v; } });
}
/** The entry of a run's new finds, as the test reads it (R20); its absence throws, as reading into it would.
 *  @param {StandingEntry | undefined} e @returns {StandingEntry} */
function entry(e) {
  if (!e) throw new TypeError("Cannot read properties of undefined (an entry)");
  return e;
}
/** A find's new matches as a run records them (R28): the matches told, whether truncated, the count of the rest, and
 *  `partial` when not every capture of the scope was read; each match keyed by kind, capture, extent and the words read.
 *  @typedef {{origin: string, truncated: boolean, more: number, partial?: true, matches: {kind: string, capture_sha: string,
 *    origin: string, words: string, extent: unknown, as_read: unknown}[]}} FindFinds */
/** An entry's finds, read as a find's (R28): the entry states them `unknown`, the test knows they are a find's.
 *  @param {StandingEntry} e @returns {FindFinds} */
const findsOf = (e) => /** @type {FindFinds} */ (e.finds);
const code = (/** @type {unknown} */ r) => get(r, "code") ?? get(r, "reason");
const tables = (/** @type {World} */ w) => w.rows(`SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE '%fts%' ORDER BY name`)
  .map((t) => [t.name, w.count(String(t.name))]);

/* ann's project holding one capture, and a document outside it; the profile states English (R75). */
/** @returns {FindWorld} */
function findWorld() {
  const base = world();
  base.record.setSetting("jurisdiction_profiles", ["test-port-ellery"], "member:ann");
  const iso = () => new Date(base.clock.now).toISOString();
  /** @type {StandingAsk[]} */
  const calls = [];
  const answers = answersOf(base.host, { record: base.record, membership: base.membership, retrieval: base.retrieval, now: iso });
  base.record.setSetting("answers_standing_ai", true, "admin");   /* every switch on: a find still calls no model */
  answers.registerStandingAnswerer("agent-worker", async (/** @type {StandingAsk} */ x) => { calls.push(x); return null; });
  const at = (/** @type {string} */ d) => { base.clock.now = Date.parse(`${d}T15:00:00Z`); };
  const a = base.cap("a.pdf", "a bytes"), out = base.cap("o.pdf", "o bytes");
  const proj = base.project("Ann's budget work", "ann", { captures: [a] });
  base.doc("INFO-OUT", {}, { captures: [out] });
  base.unit(a.sha, proj, 0, "The Clerk shall publish the agenda. The budget is $4.2 million.");
  base.unit(out.sha, "INFO-OUT", 0, "The council must not meet in secret. It spent $9 million.");
  /** @type {FindWorld} */
  const w = Object.assign(base, { calls, a: answers, at, proj, n: 0,
    /** A capture arriving in ann's project, its page stating `text`. @param {string} text @returns {Capture} */
    arrive: (text) => {
      const c = w.cap(`c${++w.n}.pdf`, `c bytes ${w.n}`);
      w.doc(`INFO-C${w.n}`, { project: w.proj }, { captures: [c] });
      w.unit(c.sha, `INFO-C${w.n}`, 0, text);
      return c;
    } });
  /* the plane makes every module's tables at boot: retrieval's zone meets local-facts (its R69), and the four recording
     modules a find reads (its R73's `recorded`, K2122) are made now, before any test takes its snapshot */
  w.retrieval.zone();
  w.retrieval.recordedReads();
  return w;
}
/** @param {FindWorld} w @param {StandingSetArgs} [over] */
const setFind = (w, over = {}) => w.a.standingQuestionSet({ author: ANN, find: { scope: { project: w.proj }, kinds: ["requirements", "money"] },
                                                         cadence: "daily", ends: "2026-12-31", ...over });

test("R28 a standing find is set by the member's own act over a findIn scope, the question optional; both a query and a find, or neither, STANDING_NEEDS_SEARCH; a find findIn refuses is refused with that refusal; each refusal writes nothing", () => {
  const w = findWorld();
  const before = tables(w);
  for (const over of [{ query: "title:budget" }, { find: undefined }, { find: null }]) {
    const r = setFind(w, over);
    assert.equal(code(r), "STANDING_NEEDS_SEARCH", JSON.stringify(over));
    assert.equal(get(r, "check"), ANSWERS_CHECKS.STANDING_NEEDS_SEARCH.check);
    assert.equal(get(r, "translation"), ANSWERS_CHECKS.STANDING_NEEDS_SEARCH.translation);
  }
  assert.equal(code(setFind(w, { find: { scope: { project: "PROJ-none" }, kinds: ["money"] } })), "NO_SUCH_PROJECT");
  assert.equal(code(setFind(w, { author: VERA })), "NO_SUCH_PROJECT", "under the author's sight: ann's project is not vera's");
  assert.equal(code(setFind(w, { find: { scope: { project: w.proj }, kinds: [] } })), "NO_KINDS");
  assert.equal(code(setFind(w, { find: { scope: { project: w.proj }, kinds: ["vibes"] } })), "KIND_UNKNOWN");
  assert.equal(code(setFind(w, { find: { scope: { project: w.proj }, kinds: ["term"] } })), "NO_TERM");
  assert.equal(code(setFind(w, { find: { scope: { bundle: "x" }, kinds: ["money"] } })), "SCOPE_UNKNOWN");
  assert.equal(code(setFind(w, { author: "class:ai" })), "MACHINE_CANNOT_AUTHOR");
  assert.equal(code(setFind(w, { cadence: "hourly" })), "BAD_CADENCE");
  assert.equal(code(setFind(w, { ends: "2026-01-01" })), "STANDING_NEEDS_END");
  assert.deepEqual(tables(w), before, "a refusal writes nothing");
  const r = setFind(w);
  assert.equal(get(r, "ok"), true, JSON.stringify(r));
  assert.equal(get(r, "question"), null, "no 'For which question'");
  assert.deepEqual(get(r, "find"), { scope: { project: w.proj }, kinds: ["requirements", "money"], term: null });
  const named = setFind(w, { question: "Is the budget published?", find: { scope: { project: w.proj }, kinds: "term", term: "agenda" } });
  assert.equal(get(named, "ok"), true);
  const got = get(w.a.standingQuestionRead({ id: get(named, "id"), viewer: ANN }), "question");
  assert.equal(get(got, "question"), "Is the budget published?"); assert.equal(get(got, "query"), null);
  assert.deepEqual(get(got, "find"), { scope: { project: w.proj }, kinds: ["term"], term: "agenda" });
  assert.equal(code(w.a.standingQuestionRead({ id: get(r, "id"), viewer: VERA })), "NO_SUCH_STANDING_QUESTION", "its author's alone (R16)");
  /* the ops map passes the body's find, the author the control plane's stamp */
  const url = new URL(`https://x/?viewer=${encodeURIComponent(ANN)}`);
  const standingset = answersOps(w.a, url, { find: { scope: { project: w.proj }, kinds: ["money"] }, cadence: "weekly", ends: "2026-12-31" }).standingset;
  if (!standingset) throw new TypeError("answersOps(...).standingset is not a function");
  const viaOp = standingset();
  assert.equal(get(viaOp, "ok"), true, JSON.stringify(viaOp));
});

test("R28 each run calls findIn under its author's sight; a first run finds nothing new; a match is new when its extent was not in the previous run's; the new matches reach the author once, as one entry, Found by search, answer null; no model is called and nothing else is recorded", async () => {
  const w = findWorld();
  const q = setFind(w);
  const first = await w.a.standingTick(new Date(w.clock.now).toISOString());
  assert.deepEqual(first.ran.map((x) => [x.id, x.new_found]), [[get(q, "id"), false]], "a first run finds nothing new");
  w.at("2026-09-28");
  assert.equal(get((await w.a.standingTick(new Date(w.clock.now).toISOString())).ran[0], "new_found"), false, "nothing arrived");
  const c = w.arrive("The Treasurer must report within seven days. A grant of $50,000 was received.");
  const outside = w.cap("z.pdf", "z bytes");
  w.doc("INFO-Z", {}, { captures: [outside] });
  w.unit(outside.sha, "INFO-Z", 0, "Outside the scope, the board shall meet.");
  w.at("2026-09-29");
  const before = tables(w);
  const t = await w.a.standingTick(new Date(w.clock.now).toISOString());
  assert.equal(get(t.ran[0], "new_found"), true);
  assert.equal(get(t.ran[0], "held_back"), null, "no AI half for a find");
  const after = tables(w);
  assert.deepEqual(after.filter(([n], i) => JSON.stringify(after[i]) !== JSON.stringify(before[i])).map(([n]) => n),
                   ["standing_runs"], "the run records its own row and nothing else (no fact, no content, no reading)");
  assert.equal(w.calls.length, 0, "no model is called, though every switch is on and an answerer is registered");
  const got = w.a.standingAnswersFor({ member: ANN });
  assert.equal(got.entries.length, 1);
  const e = entry(got.entries[0]);
  const finds = findsOf(e);
  assert.equal(e.answer, null); assert.equal(e.held_back, null);
  assert.equal(e.label, STANDING_FIND_LABEL); assert.notEqual(e.label, STANDING_LABEL); assert.doesNotMatch(e.label, /machine/);
  assert.equal(e.origin, FIND_ORIGIN); assert.equal(finds.origin, "search");
  assert.equal(e.question.question, null);
  assert.equal(finds.truncated, false); assert.equal(finds.more, 0);
  assert.deepEqual(finds.matches.map((m) => [m.kind, m.capture_sha]).sort(), [["money", c.sha], ["requirements", c.sha]],
                   "only the new capture's matches; the scope's old ones and the capture outside it are not told");
  for (const m of finds.matches) {
    assert.equal(m.origin, "search");
    assert.ok(m.words && m.extent, JSON.stringify(m));
  }
  const money = finds.matches.find((m) => m.kind === "money");
  if (!money) throw new TypeError("Cannot read properties of undefined (reading 'words')");
  assert.match(money.words, /\$50,000/);
  /* told once: the next run finds nothing new, and nothing after the cursor */
  w.at("2026-09-30");
  assert.equal(get((await w.a.standingTick(new Date(w.clock.now).toISOString())).ran[0], "new_found"), false);
  assert.deepEqual(w.a.standingAnswersFor({ member: ANN, after: e.run }).entries, []);
  for (const m of [VERA, "admin", null]) assert.deepEqual(w.a.standingAnswersFor({ member: m }).entries, [], String(m));
  /* R26's rule holds: no account was asked for at any step (none is configured in this world) */
  assert.equal(w.calls.length, 0);
});

test("R28 at most 500 new matches per entry, truncated with the count of the rest", async () => {
  const w = findWorld();
  const q = setFind(w, { find: { scope: { project: w.proj }, kinds: ["money"] } });
  await w.a.standingTick(new Date(w.clock.now).toISOString());
  /* 260 captures arriving, two amounts each: 520 new matches over two of findIn's pages (200 captures each) */
  const caps = [];
  for (let i = 0; i < 260; i++) caps.push(w.cap(`m${i}.pdf`, `many bytes ${i}`));
  w.doc("INFO-MANY", { project: w.proj }, { captures: caps });
  caps.forEach((c, i) => w.unit(c.sha, "INFO-MANY", 0, `Item ${i} cost $${i + 1}. Its upkeep is $${i + 1000}.`));
  w.at("2026-09-28");
  await w.a.standingTick(new Date(w.clock.now).toISOString());
  const e = entry(w.a.standingAnswersFor({ member: ANN }).entries.find((x) => x.question.id === get(q, "id")));
  const finds = findsOf(e);
  assert.equal(finds.matches.length, STANDING_FIND_MAX);
  assert.equal(finds.truncated, true);
  assert.equal(finds.more, 20, "the count of the rest");
  assert.equal(finds.partial, undefined, "every capture of the scope was read");
  assert.equal(new Set(finds.matches.map((m) => `${m.capture_sha}/${m.as_read}`)).size, STANDING_FIND_MAX);
  /* the 20 not told are kept as seen with the rest: the next run tells none of them again */
  w.at("2026-09-29");
  assert.equal(get((await w.a.standingTick(new Date(w.clock.now).toISOString())).ran[0], "new_found"), false);
});

test("R28 a selection is frozen at set time into the ids it then holds (K1982): the find outlives the selection; over 200 ids it is refused SCOPE_TOO_LARGE, writing no question", async () => {
  const w = findWorld();
  const c = w.arrive("The clerk shall file the report.");
  const sel = await w.retrieval.selectionCreate({ owner: ANN, viewer: ANN, ids: ["INFO-C1", "INFO-OUT"] });
  assert.equal(sel.ok, true, JSON.stringify(sel));
  assert.equal(code(setFind(w, { find: { scope: { selection: sel.handle }, kinds: ["requirements"] }, author: VERA })), "SELECTION_NOT_YOURS",
               "read under the selection's owner");
  const q = setFind(w, { find: { scope: { selection: sel.handle }, kinds: ["requirements"] } });
  assert.equal(get(q, "ok"), true, JSON.stringify(q));
  assert.deepEqual(get(q, "find", "scope"), { ids: ["INFO-C1", "INFO-OUT"] });
  assert.deepEqual(get(w.a.standingQuestionRead({ id: get(q, "id"), viewer: ANN }), "question", "find", "scope"), { ids: ["INFO-C1", "INFO-OUT"] });
  w.retrieval.selectionRelease({ handle: sel.handle, owner: ANN });
  await w.a.standingTick(new Date(w.clock.now).toISOString());
  const more = w.cap("late.pdf", "late bytes");
  w.doc("INFO-C1", { project: w.proj }, { captures: [w.cap("c1.pdf", "c bytes 1"), more] });
  w.unit(more.sha, "INFO-C1", 0, "The treasurer must reconcile the accounts.");
  w.at("2026-09-28");
  const t = await w.a.standingTick(new Date(w.clock.now).toISOString());
  assert.equal(get(t.ran[0], "new_found"), true, "the released selection's ids still run, and a capture arriving in one is new");
  assert.deepEqual(findsOf(entry(w.a.standingAnswersFor({ member: ANN }).entries[0])).matches.map((m) => m.capture_sha), [more.sha]);
  assert.equal(w.rows(`SELECT held_back_json FROM standing_runs WHERE stq_id=? AND held_back_json IS NOT NULL`, get(q, "id")).length, 0);
  /* over 200 */
  const ids = [];
  for (let i = 0; i < 201; i++) { const id = `INFO-S${i}`; w.doc(id, {}, {}); ids.push(id); }
  const big = await w.retrieval.selectionCreate({ owner: ANN, viewer: ANN, ids });
  assert.equal(big.ok, true, JSON.stringify(big));
  const n = w.count("standing_questions");
  const r = setFind(w, { find: { scope: { selection: big.handle }, kinds: ["money"] } });
  assert.equal(code(r), "SCOPE_TOO_LARGE"); assert.equal(get(r, "limit"), 200); assert.equal(get(r, "got"), 201);
  assert.equal(w.count("standing_questions"), n, "no question written");
  assert.equal(c.sha.length, 64);
});

test("R28 a run whose scope findIn now refuses ran, found nothing, and says why", async () => {
  const w = findWorld();
  const c = w.arrive("The clerk shall file.");
  const q = setFind(w, { find: { scope: { capture: c.sha }, kinds: ["requirements"] } });
  assert.equal(get(q, "ok"), true, JSON.stringify(q));
  w.retrieval.findIn = () => ({ ok: false, reason: "CAPTURE_NOT_HELD", detail: "gone" });
  const t = await w.a.standingTick(new Date(w.clock.now).toISOString());
  assert.equal(get(t.ran[0], "new_found"), false);
  const run = w.rows(`SELECT held_back_json FROM standing_runs WHERE stq_id=?`, get(q, "id"))[0];
  assert.deepEqual(JSON.parse(String(get(run, "held_back_json"))), { condition: "query_refused", reason: "CAPTURE_NOT_HELD" });
});

test("R21 a standing find reads one record read, retrieval's findIn, under its author's sight: no capture request, no fetch, no outside read, no AI run", async () => {
  const w = findWorld();
  /** @type {string[]} */
  const touched = [];
  const real = w.retrieval;
  w.a.deps.retrieval = watched(real, (k) => { touched.push(String(k)); });
  w.a.resolved.clear();
  setFind(w);
  await w.a.standingTick(new Date(w.clock.now).toISOString());
  w.arrive("A fee of $10 must be paid.");
  w.at("2026-09-28");
  await w.a.standingTick(new Date(w.clock.now).toISOString());
  assert.deepEqual([...new Set(touched)].sort(), ["findIn", "zone"], "findIn, and the zone its days are counted on");
  assert.equal(w.calls.length, 0);
});

test("R1 the draft's reach is the asking scope: draftAdmits admits exactly what askAdmits admits; a draft's reads go through logRead under its grant with R2's removals, and write no R13 count; a translation draft reads nothing of the record, the asking scope included", () => {
  const w = findWorld();
  for (const e of ASK_SCOPE) {
    assert.equal(draftAdmits(e.op), true, e.op);
    assert.equal(draftAdmits(e.op, "own_words"), true, e.op);
    /* (T37; N669, K2200) run-rules R22: a translation draft's reach is nothing; any other kind reads nothing (fail closed) */
    for (const kind of ["translation", "vibes", null, 7]) assert.equal(draftAdmits(e.op, kind), false, `${e.op} ${kind}`);
  }
  for (const op of ["standingset", "findin", "sources", "export", "purge", "entitycreate", "", null, undefined, 7, {}]) {
    assert.equal(draftAdmits(op), askAdmits(op), String(op));
    assert.equal(draftAdmits(op), false, String(op));
    assert.equal(draftAdmits(op, "translation"), false, String(op));
  }
  const before = tables(w);
  const read = hit(w.a.logRead({ grant: "g-draft", viewer: VERA, op: "search", args: { q: "budget" },
                             answer: { ok: true, count: 3, hits: [{ bundle_id: "INFO-OUT" }, { bundle_id: w.proj }, { tie_id: "MTI-2026-0001-x" }] } }));
  assert.deepEqual(read.hits, [{ bundle_id: "INFO-OUT" }], "ann's hidden project and the tie removed (R2)");
  assert.equal(read.count, 1);
  assert.equal(get(w.a.logRead({ grant: "g-draft", viewer: VERA, op: "standingset", answer: {} }), "reason"), "GRANT_OP_REFUSED");
  assert.equal(w.a.readLog("g-draft").answered("INFO-OUT"), true);
  assert.deepEqual(tables(w), before, "a draft's reads write nothing: no tally, no row");
});

test("R28 (N729; K1991) a selection is read at set time through retrieval's read-only selectionRead, never selectionResolve: setting a find leaves the selection's life and every selection row byte-identical; NO_SUCH_SELECTION (an expired selection left unswept), NOT_YOURS and SCOPE_TOO_LARGE each write nothing", async () => {
  const w = findWorld();
  w.arrive("The clerk shall file the report.");
  const sel = await w.retrieval.selectionCreate({ owner: ANN, viewer: ANN, ids: ["INFO-C1", "INFO-OUT"] });
  const ids = [];
  for (let i = 0; i < 201; i++) { const id = `INFO-S${i}`; w.doc(id, {}, {}); ids.push(id); }
  const big = await w.retrieval.selectionCreate({ owner: ANN, viewer: ANN, ids });
  const resolved = [];
  const realResolve = w.retrieval.selectionResolve;
  w.retrieval.selectionResolve = (...a) => { resolved.push(a); return realResolve.apply(w.retrieval, a); };
  const selRows = () => JSON.stringify([w.rows(`SELECT * FROM selections ORDER BY handle`),
                                        w.rows(`SELECT * FROM selection_items ORDER BY handle, ord`)]);
  const scope = (/** @type {unknown} */ handle) => ({ find: { scope: { selection: handle }, kinds: ["requirements"] } });
  w.clock.sel += 1000;
  /* each refusal writes nothing: no question, and no selection row touched */
  const quiet = tables(w), rows0 = selRows();
  assert.equal(code(setFind(w, { ...scope(get(sel, "handle")), author: VERA })), "SELECTION_NOT_YOURS");
  const tooBig = setFind(w, scope(get(big, "handle")));
  assert.deepEqual([code(tooBig), get(tooBig, "limit"), get(tooBig, "got")], ["SCOPE_TOO_LARGE", 200, 201]);
  assert.equal(code(setFind(w, scope("sel-none"))), "NO_SUCH_SELECTION");
  assert.deepEqual(tables(w), quiet, "no refusal writes a row");
  assert.equal(selRows(), rows0, "no refusal extends a selection's life");
  /* a find set over a selection freezes its ids and extends nothing */
  const q = setFind(w, scope(get(sel, "handle")));
  assert.equal(get(q, "ok"), true, JSON.stringify(q));
  assert.deepEqual(get(q, "find", "scope"), { ids: ["INFO-C1", "INFO-OUT"] });
  assert.equal(selRows(), rows0, "the selection's expires and rows are byte-identical after the set");
  assert.equal(resolved.length, 0, "selectionResolve is never called");
  /* an expired selection, not yet swept: refused NO_SUCH_SELECTION, left as it was, nothing written */
  w.clock.sel += 10 * 60 * 1000;
  const n = w.count("standing_questions"), rows1 = selRows();
  assert.equal(code(setFind(w, scope(get(sel, "handle")))), "NO_SUCH_SELECTION");
  assert.equal(w.count("standing_questions"), n);
  assert.equal(selRows(), rows1, "the expired selection is not swept");
  assert.equal(w.count("selections"), 2);
  assert.equal(resolved.length, 0);
});
