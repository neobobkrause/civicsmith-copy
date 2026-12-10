/* workbooks: recompute through the instance's engine (R6), what is not compared (R7), and the disclosure (R8). The
   engine is the real `sheet-worker` member over its pinned wasm, reached as the plane reaches it (`ctx.recompute`),
   over the member's own corpus fixtures; a stand-in engine reaches the answers no real workbook gives. */
import test from "node:test";
import assert from "node:assert/strict";
import { world, seeded, xlsx, V, sha } from "./fixture.mjs";
import { ENGINE_MEASURE, RECOMPUTE_MEANING } from "../../../src/workbooks/index.mjs";
import { fixture, makeMember, realEngine, bucket, post, call, ON } from "../../../../sheet-worker/test/helpers.mjs";
import { word } from "../../../src/setup-words/index.mjs";
/** @import { Member, WorkerEnv } from "../../../../sheet-worker/src/member.mjs" */
/** @import { Engine } from "../../../../sheet-worker/src/enginecore.mjs" */

/** What a real recompute is given: the member, and the instance's settings. @typedef {{member?: Member, env?: WorkerEnv}} RealOptions */
/** Where `realRecompute` finds the world once it is made: its evidence store. @typedef {{w?: {ev: {m: Map<string, Uint8Array>}}}} Holder */

/* an answer stated only as an object, read member by member as the assertions read it */
/** @param {unknown} v @returns {v is {readonly [k: string]: unknown}} */
const isObj = (v) => typeof v === "object" && v !== null;
/** @param {unknown} v @returns {{readonly [k: string]: unknown}} */
const obj = (v) => { if (!isObj(v)) throw new TypeError(`not an object: ${String(v)}`); return v; };
/** A member along a path of names and positions. @param {unknown} v @param {...(string | number)} path @returns {unknown} */
const dig = (v, ...path) => path.reduce((/** @type {unknown} */ x, k) => obj(x)[k], v);
/** A list an answer holds, element by element. @param {unknown} v @returns {unknown[]} */
const list = (v) => {
  const o = obj(v);
  const n = o.length;
  if (typeof n !== "number") throw new TypeError("not a list");
  return Array.from({ length: n }, (_, i) => o[i]);
};
/** @param {unknown} v @returns {number} */
const num = (v) => { if (typeof v !== "number") throw new TypeError(`not a number: ${String(v)}`); return v; };
/** @param {unknown} v @returns {string} */
const str = (v) => { if (typeof v !== "string") throw new TypeError(`not a string: ${String(v)}`); return v; };
/** A text's or a list's length. @param {unknown} v @returns {number} */
const lengthOf = (v) => (typeof v === "string" ? v.length : num(dig(v, "length")));

/* `ctx.recompute` over the real member: it reads the capture from its own R2 stand-in, as the deployed member does. */
/** @param {Holder} holder @param {RealOptions} [opts] @returns {(s: string) => Promise<unknown>} */
function realRecompute(holder, { member = makeMember(realEngine()), env = { SHEET_RECOMPUTE: ON.SHEET_RECOMPUTE, VERSION: ON.VERSION } } = {}) {
  return async (s) => {
    const held = holder.w;
    if (!held) throw new TypeError("the world is not made yet");
    const bytes = held.ev.m.get(s);
    const r2 = bucket(bytes ? { [`bio/captures/${s}`]: bytes } : {});
    /** @type {WorkerEnv} */
    const withCaptures = { ...env };
    withCaptures.CAPTURES = r2.binding;
    return (await call(member, post({ capture_sha: s, store: "bio" }), withCaptures)).body;
  };
}

/** @param {Uint8Array} bytes @param {RealOptions} [opts] */
async function realSeeded(bytes, opts = {}) {
  /** @type {Holder} */
  const holder = {};
  const w = await seeded({ recompute: realRecompute(holder, opts) }, bytes);
  holder.w = w;
  return w;
}

const agreeing = () => xlsx([{ name: "S", cells: { A1: { n: "0.1" }, A2: { n: "0.2" }, A3: { f: "A1+A2", v: "0.30000000000000004" },
  B1: { s: "a" }, B2: { f: "B1&\"b\"", v: "ab", t: "str" }, C1: { f: "A1>0", v: "1", t: "b" }, C2: { f: "ROUND(A3,2)", v: "0.3" },
  D9: { s: `${Math.random()}` } } }]);

test("R6 recompute pairs each recomputed formula cell with the file's cached value, numbers within a relative 1e-9, text and booleans exactly, and records status, engine, version, time, counts, the differing and the not recomputed", async () => {
  const w = await realSeeded(agreeing());
  w.clock.now = "2026-10-06T05:00:00.000Z";
  const r = await w.wb.recompute({ ...w.at, by: V("bob") });
  assert.equal(dig(r, "ok"), true);
  const x = dig(r, "recompute");
  assert.equal(dig(x, "status"), "agrees");
  assert.equal(dig(x, "engine"), ENGINE_MEASURE.engine);
  assert.equal(dig(x, "engine_version"), ENGINE_MEASURE.engine_version);
  assert.equal(dig(x, "at"), "2026-10-06T05:00:00.000Z");
  assert.deepEqual(dig(x, "counts"), { compared: 4, agreed: 4, differed: 0, not_recomputed: 0, volatile: 0, cache_stale: 0 });
  assert.deepEqual([dig(x, "differing"), dig(x, "not_recomputed")], [[], []]);
  /* one cell off in each kind, and one within 1e-9 */
  const w2 = await realSeeded(xlsx([{ name: "S", cells: { A1: { n: "1000000" }, A2: { f: "A1*3", v: "3000000.000001" },
    A3: { f: "A1*3", v: "3000000.01" }, B1: { s: "a" }, B2: { f: "B1&\"b\"", v: "aB", t: "str" }, C1: { f: "A1>0", v: "0", t: "b" },
    C2: { f: "A1", v: "1000000", t: "str" } } }]));
  const y = dig(await w2.wb.recompute({ ...w2.at, by: V("bob") }), "recompute");
  assert.equal(dig(y, "status"), "differs");
  assert.deepEqual(dig(y, "counts"), { compared: 5, agreed: 1, differed: 4, not_recomputed: 0, volatile: 0, cache_stale: 0 });
  assert.deepEqual(list(dig(y, "differing")).map((d) => dig(d, "cell")), ["S!C1", "S!B2", "S!C2", "S!A3"], "in the engine's order; 3000000.000001 is within 1e-9; a number cached as text differs");
  assert.deepEqual(dig(y, "differing", 3), { cell: "S!A3", cached: "3000000.01", cached_type: "number", engine_value: 3000000, engine_type: "number" });
  /* recorded, and read back */
  assert.equal(dig(await w2.wb.readWorkbook({ ...w2.at, viewer: V("carol") }), "recompute", "differing", "length"), 4);
  assert.equal(w2.count("workbook_recomputes"), 1);
});

test("R7 an engine error is listed not_recomputed with its cause, never a disagreement; a volatile cell is listed and never compared; a cached error where the engine gives a value is cache_stale; a whole-workbook refusal records 'not recomputed here' with the reason as given", async () => {
  /* circular references, from the corpus: #CIRC!, cause circular */
  const circ = await realSeeded(fixture("corpus-zoning-fees-iterating.xlsx"));
  const c = dig(await circ.wb.recompute({ ...circ.at, by: V("bob") }), "recompute");
  assert.ok(num(dig(c, "counts", "not_recomputed")) > 0);
  assert.ok(list(dig(c, "not_recomputed")).some((n) => dig(n, "cause") === "circular" && dig(n, "error") === "#CIRC!"));
  for (const n of list(dig(c, "not_recomputed"))) assert.ok(!list(dig(c, "differing")).some((d) => dig(d, "cell") === dig(n, "cell")), "never counted a disagreement");
  assert.equal(dig(c, "counts", "compared"), num(dig(c, "counts", "agreed")) + num(dig(c, "counts", "differed")));
  /* implicit intersection, from the corpus */
  const nofa = await realSeeded(fixture("corpus-nofa-implicit-intersection.xlsx"));
  const n = dig(await nofa.wb.recompute({ ...nofa.at, by: V("bob") }), "recompute");
  assert.ok(list(dig(n, "not_recomputed")).some((x) => dig(x, "cause") === "implicit_intersection"));
  assert.ok(["partial", "differs"].includes(String(dig(n, "status"))));
  /* an unsupported function, a volatile cell, a stale cache, a missing cache */
  const syn = await realSeeded(xlsx([{ name: "S", cells: { A1: { n: "2" }, A2: { f: "WEBSERVICE(\"x\")", v: "#VALUE!", t: "e" },
    A3: { f: "NOW()", v: "45000" }, A4: { f: "A1*2", v: "#N/A", t: "e" }, A5: { f: "A1*3" }, A6: { f: "A1+1", v: "3" } } }]));
  const s = dig(await syn.wb.recompute({ ...syn.at, by: V("bob") }), "recompute");
  assert.deepEqual(dig(s, "counts"), { compared: 1, agreed: 1, differed: 0, not_recomputed: 1, volatile: 1, cache_stale: 2 });
  assert.equal(dig(s, "status"), "partial");
  assert.deepEqual(list(dig(s, "not_recomputed")).map((x) => [dig(x, "cell"), dig(x, "cause")]), [["S!A2", "unsupported_function"]]);
  assert.deepEqual(list(dig(s, "volatile")).map((x) => dig(x, "cell")), ["S!A3"]);
  assert.deepEqual(list(dig(s, "cache_stale")).map((x) => [dig(x, "cell"), dig(x, "cached"), dig(x, "engine_value")]), [["S!A4", "#N/A", 4], ["S!A5", null, 6]]);
  /* whole-workbook refusals, each recorded as given */
  /** @type {Array<[string, RealOptions, string] | [string, RealOptions, string, Uint8Array]>} */
  const cases = [
    ["not enabled", { env: { VERSION: "t" } }, "NOT_ENABLED"],
    ["external links", {}, "EXTERNAL_LINKS", fixture("corpus-external-link.xlsx")],
    ["over a bound", { member: makeMember(realEngine(), { bounds: { maxUnzippedBytes: 9e6, maxCells: 2, timeBudgetMs: 120000 } }) }, "OVER_BOUND"],
    ["time limit", { member: makeMember(realEngine(), { now: (() => { let t = 0; return () => (t += 1e6); })(), turn: async () => {} }) }, "TIME_LIMIT"],
    /* a stand-in that is deliberately no whole engine: it has only `open`, which answers the pinned build is absent */
    ["engine absent", { member: makeMember(/** @type {Engine} */ (/** @type {unknown} */ ({ open: () => "the wasm is not the pinned build", close() {} }))) }, "ENGINE_ABSENT"],
  ];
  for (const [what, opts, code, bytes] of cases) {
    const w = await realSeeded(bytes || agreeing(), opts);
    const r = dig(await w.wb.recompute({ ...w.at, by: V("bob") }), "recompute");
    assert.equal(dig(r, "status"), word("workbooks.recomputed"), what);
    assert.equal(dig(r, "reason"), code, what);
    assert.ok(dig(r, "why") && lengthOf(dig(r, "why")) > 3, `${what}: the reason's words as given`);
    assert.deepEqual(dig(r, "counts"), { compared: 0, agreed: 0, differed: 0, not_recomputed: 0, volatile: 0, cache_stale: 0 });
  }
  const given = await seeded({ recompute: async () => ({ ok: false, reason: "ENGINE_FAILED", why: "the engine said: no" }) });
  const g = dig(await given.wb.recompute({ ...given.at, by: V("bob") }), "recompute");
  assert.deepEqual([dig(g, "reason"), dig(g, "why")], ["ENGINE_FAILED", "the engine said: no"], "as given, word for word");
  /* no binding to the engine, and no answer */
  const none = await seeded();
  assert.deepEqual(pick(dig(await none.wb.recompute({ ...none.at, by: V("bob") }), "recompute")), [word("workbooks.recomputed"), "NO_ENGINE", word("workbooks.why.engine_bound")]);
  for (const engine of [async () => { throw new Error("the binding hung up"); }, async () => undefined, async () => "text", async () => ({ ok: true })]) {
    const w = await seeded({ recompute: engine });
    const r = dig(await w.wb.recompute({ ...w.at, by: V("bob") }), "recompute");
    assert.equal(dig(r, "status"), word("workbooks.recomputed"));
    assert.equal(dig(r, "reason"), "NO_ANSWER");
  }
});
/** @param {unknown} r @returns {unknown[]} */
const pick = (r) => [dig(r, "status"), dig(r, "reason"), dig(r, "why")];

test("R8 every answer stating a recompute calls it agreement between the two engines, never accuracy, with the disclosure naming the engine and version and its measured agreement on the corpus; results are recomputed only by the act", async () => {
  const w = await realSeeded(agreeing());
  const before = await w.wb.readWorkbook({ ...w.at, viewer: V("bob") });
  assert.equal(dig(before, "recompute"), null, "nothing is recomputed on a read");
  const r = dig(await w.wb.recompute({ ...w.at, by: V("bob") }), "recompute");
  /* DEC-149's wording (T35-39): the engine is named as the one your group's Civicsmith runs, never "the instance's" */
  const text = word("workbooks.recomputed_engine_group", { engine: String(ENGINE_MEASURE.engine), engine_version: String(ENGINE_MEASURE.engine_version) });
  for (const x of [r, dig(await w.wb.readWorkbook({ ...w.at, viewer: V("carol") }), "recompute")]) {
    assert.equal(dig(x, "meaning"), RECOMPUTE_MEANING);
    assert.equal(dig(x, "meaning"), word("workbooks.agreement_between_file"));
    assert.ok(!/\b(the|this) (instance|plane)\b/i.test(`${dig(x, "meaning")} ${dig(x, "disclosure", "text")}`), "no 'the instance' or 'the plane' in what a member reads");
    assert.equal(dig(x, "disclosure", "text"), text);
    assert.deepEqual(dig(x, "disclosure", "measure"), ENGINE_MEASURE);
    assert.match(str(dig(x, "disclosure", "measure", "cells")), /98\.85%/);
    assert.match(str(dig(x, "disclosure", "measure", "workbooks")), /81 of 111/);
    assert.ok(!/accura(te|cy)/.test(JSON.stringify(x).split(RECOMPUTE_MEANING).join("")), "never called accurate");
  }
  assert.equal(dig(await w.wb.readWorkbook({ ...w.at, viewer: V("bob") }), "disclosure", "text"), text, "the workbook's read carries it");
  /* an engine build no measure was taken on says so */
  const other = await seeded({ recompute: async () => ({ ok: true, engine: "ironcalc", engine_version: "other", cells: [] }) });
  const o = dig(await other.wb.recompute({ ...other.at, by: V("bob") }), "recompute");
  assert.equal(dig(o, "disclosure", "measure", "measured"), false);
  assert.match(str(dig(o, "disclosure", "text")), /\(ironcalc other\)/);
  /* a refusal discloses "not recomputed here" */
  const off = await seeded();
  await off.wb.recompute({ ...off.at, by: V("bob") });
  assert.match(str(dig(await off.wb.readWorkbook({ ...off.at, viewer: V("bob") }), "disclosure", "text")), /^not recomputed here: no engine bound; open it in any spreadsheet program$/);
  /* a second act is a second recompute, kept beside the first */
  await w.wb.recompute({ ...w.at, by: V("carol") });
  assert.equal(w.count("workbook_recomputes"), 2);
  assert.equal(dig(await w.wb.readWorkbook({ ...w.at, viewer: V("bob") }), "recompute", "by"), V("carol"), "the latest");
  void sha; void world;
});
