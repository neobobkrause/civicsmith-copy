/* The tallies and what an ask keeps (R13, R14), the tables' classes (R23), the module's rows (R24), and that no place is
   named in its behaviour or outward text (R25), at the interface; with the ops map the control plane routes. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { answersWorld, answer, V } from "./fixture.mjs";
import { ANSWERS_CHECKS, ANSWERS_TABLES, ASK_SCOPE, STANDING_LABEL, ANSWER_LABEL, answersOps } from "../../../src/answers/index.mjs";
import { list } from "../../../../jurisdictions/index.mjs";

/** @import { AnswersWorld } from "./fixture.mjs" */
/** @import { RuleArgs } from "../../../src/answers/rules.mjs" */

const BOB = V("bob"), ALICE = V("alice");

/** A member of an answer read path by path, as the language reads `v.a.b` (a TypeError on null or undefined): the ops
 *  map answers `unknown`, whose members the test knows.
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
/** One arm of the ops map, run (a missing arm throws as calling it would). @param {{[op: string]: () => unknown}} ops
 *  @param {string} op @returns {unknown} */
function arm(ops, op) {
  const f = ops[op];
  if (!f) throw new TypeError(`ops.${op} is not a function`);
  return f();
}

/* One ask under bob's grant: two reads, a rule answer and the check of an answer with one fabricated sentence. */
/** @param {AnswersWorld} w @param {string} [g] @param {string} [id] */
async function ask(w, g = "g-ask", id = w.standard({ from: "2020-01-01", to: null })) {
  w.a.logRead({ grant: g, viewer: BOB, op: "search", args: { q: "budget" },
                answer: { ok: true, total: 1, hits: [{ bundle_id: "INFO-2026-0001-minutes", title: "Council minutes" }] } });
  const rule = await w.a.ruleAnswer({ service: "standard", args: { id }, viewer: BOB, grant: g });
  if (!("rule_id" in rule)) throw new Error(`the rule answer was not held: ${JSON.stringify(rule)}`);
  /* the standard service's value: the standard's texts (R8), the first quoted */
  const value = /** @type {{texts: [{text: string}]}} */ (rule.value);
  return w.a.check({ grant: g, viewer: BOB, answer: answer({
    holdings: [{ address: "INFO-2026-0001-minutes", quote: "Council minutes" }],
    rules: [{ rule_id: rule.rule_id, service: "standard", value: rule.value, label: "legal_information", quote: value.texts[0].text }],
    sentences: [{ text: "The minutes are held.", kind: "quote", support: ["h1"] },
                { text: "The bylaw reads as quoted.", kind: "rule", support: ["r1"] },
                { text: "The law requires a hearing.", kind: "rule", support: [] }] }) });
}

test("R13 counts per local day and mode: asks answered, refused by code, sentences withheld by code; no member, viewer, question, address or text; read by an administrator only", async () => {
  const w = answersWorld();
  const r = await ask(w);
  if (!r.ok) throw new Error(`the answer was refused: ${JSON.stringify(r)}`);
  assert.deepEqual(r.withheld.map((x) => x.code), ["ANSWER_RULE_NOT_PLANE"]);
  w.a.check({ grant: "g-ask", viewer: BOB, answer: { not: "an answer" } });
  w.a.countAsk({ outcome: "refused", codes: ["AI_LIMIT_REACHED"], mode: "ask", at: "2026-10-06T02:00:00Z" });
  assert.equal(w.a.countAsk({ outcome: "maybe", mode: "ask" }).ok, false);
  const t = w.a.tallies({ viewer: ALICE });
  assert.equal(t.ok, true);
  /* 01:00Z and 02:00Z on 6 October are 5 October in the profile's zone */
  assert.deepEqual(t.tallies.map((x) => [x.day, x.mode, x.kind, x.code, x.n]), [
    ["2026-10-05", "ask", "answered", "", 1],
    ["2026-10-05", "ask", "refused", "AI_LIMIT_REACHED", 1],
    ["2026-10-05", "ask", "refused", "ANSWER_MALFORMED", 1],
    ["2026-10-05", "ask", "withheld", "ANSWER_RULE_NOT_PLANE", 1],
  ]);
  const first = t.tallies[0];
  assert.ok(first);
  assert.deepEqual(Object.keys(first).sort(), ["code", "day", "kind", "mode", "n", "zone"]);
  const text = JSON.stringify(w.rows(`SELECT * FROM answers_tallies`));
  for (const leak of ["bob", "budget", "INFO-2026", "minutes", "hearing", "g-ask"]) assert.doesNotMatch(text, new RegExp(leak, "i"), leak);
  assert.deepEqual(w.a.tallies({ viewer: ALICE, from: "2026-10-06" }).tallies, []);
  for (const viewer of [BOB, V("carol"), "class:ai", null]) {
    const refused = w.a.tallies({ viewer });
    assert.equal("reason" in refused ? refused.reason : undefined, "NOT_AN_ADMIN", String(viewer));
  }
});

test("R14 an ask writes no row but the counts: every table holds the same rows after an ask, except R13's", async () => {
  const w = answersWorld();
  const id = w.standard({ from: "2019-01-01", to: null });   /* the world's own writes, before the ask */
  const before = w.snapshot();
  await ask(w, "g-ask", id);
  const after = w.snapshot();
  assert.deepEqual(Object.keys(after).filter((t) => JSON.stringify(after[t]) !== JSON.stringify(before[t])), ["answers_tallies"]);
  /* and an ask with no member act beside it changes the counts alone */
  const b2 = w.snapshot();
  w.a.logRead({ grant: "g2", viewer: BOB, op: "search", args: {}, answer: { ok: true, hits: [] } });
  await w.a.ruleAnswer({ service: "profiles", args: { section: "time_zone" }, viewer: BOB, grant: "g2" });
  w.a.check({ grant: "g2", viewer: BOB, answer: answer() });
  const a2 = w.snapshot();
  assert.deepEqual(Object.keys(a2).filter((t) => JSON.stringify(a2[t]) !== JSON.stringify(b2[t])), ["answers_tallies"]);
});

test("R23 its tables are declared with their classes: the counts admin-only; standing questions and their runs seen by their owner alone, export never", () => {
  const w = answersWorld();
  const mine = w.record.declaredTables().filter((d) => d.module === "answers");
  assert.deepEqual(mine.map((d) => [d.name, d.export, d.sight]), [
    ["answers_tallies", "admin-only", "group"], ["standing_questions", "never", "owner"], ["standing_runs", "never", "owner"]]);
  for (const d of mine) for (const k of ["purge", "expunge", "derive", "version_chain"]) assert.ok(k in d, `${d.name}.${k}`);
  assert.equal(ANSWERS_TABLES.length, 3);
});

test("R24 its rows are held in its own table with their translations: the four checks, ANSWER_MALFORMED, the rule services' and the standing questions' refusals", () => {
  const rows = new Map(Object.entries(ANSWERS_CHECKS));
  for (const c of ["ANSWER_MALFORMED", "ANSWER_CITES_UNREAD", "ANSWER_FIGURE_UNSOURCED", "ANSWER_RULE_NOT_PLANE",
                   "ANSWER_ABSENCE_WITHOUT_LEVEL", "RULE_SERVICE_UNKNOWN", "RULE_SERVICE_EXISTS", "MACHINE_CANNOT_AUTHOR",
                   "BAD_CADENCE", "STANDING_NEEDS_END"]) assert.ok(rows.get(c), c);
  const checks = Object.values(ANSWERS_CHECKS).map((r) => r.check);
  assert.equal(new Set(checks).size, checks.length);
  for (const [code, r] of Object.entries(ANSWERS_CHECKS)) {
    assert.ok(Object.isFrozen(r), code);
    assert.match(r.check, /^C-135\.\d+$/);
    assert.ok(r.translation && r.translation.length > 20, code);
    assert.match(r.where, /^src\/answers\//);
  }
});

test("R25 no place is named in its behaviour or outward text", async () => {
  const places = list().flatMap((p) => [p.name, ...p.covers]).flatMap((n) => [n, n.replace(/^(City|County) of /, "")]);
  const outward = JSON.stringify([ANSWERS_CHECKS, ASK_SCOPE, STANDING_LABEL, ANSWER_LABEL]);
  for (const p of places) assert.ok(!outward.includes(p), p);
  /* with no profile active, the services answer undetermined or not held, naming no place */
  const w = answersWorld({ profiles: null });
  /** @type {[string, RuleArgs][]} */
  const asks = [["profiles", { section: "time_zone" }], ["deadlinecompute", { rule: "records_answer", start: "2026-03-02" }]];
  for (const [service, args] of asks) {
    const r = await w.a.ruleAnswer({ service, args, viewer: BOB });
    assert.ok("not_held" in r ? r.not_held : undefined, service);
    for (const p of places) assert.ok(!JSON.stringify(r).includes(p), `${service}: ${p}`);
  }
});

test("the ops map routes each op to its service with the control plane's stamps from the query, never the body's", async () => {
  const w = answersWorld();
  const url = (/** @type {{[k: string]: string}} */ q) => new URL(`https://plane.test/?${new URLSearchParams(q)}`);
  const ops = answersOps(w.a, url({ viewer: BOB, grant: "g-op", service: "profiles" }), { args: { section: "time_zone" }, viewer: ALICE });
  const r = await arm(ops, "rule");
  assert.equal(get(r, "value", "entry", "value"), "America/Halifax");
  assert.ok(w.a.readLog("g-op").rule(get(r, "rule_id")));
  assert.equal(get(arm(answersOps(w.a, url({ viewer: BOB }), {}), "asktallies"), "reason"), "NOT_AN_ADMIN");
  const set = answersOps(w.a, url({ viewer: BOB }), { question: "q", query: "title:budget", cadence: "weekly", ends: "2026-12-31", author: ALICE });
  const s = arm(set, "standingset");
  assert.equal(get(s, "ok"), true);
  const id = get(s, "id");
  /* the set question's id, a string once `ok` is true; the checker cannot see it through the ops map */
  if (typeof id !== "string") throw new TypeError(`the set question's id is ${String(id)}`);
  assert.equal(get(arm(answersOps(w.a, url({ viewer: ALICE, id }), {}), "standing"), "code"), "NO_SUCH_STANDING_QUESTION");
  assert.equal(get(arm(answersOps(w.a, url({ viewer: BOB, id }), {}), "standing"), "question", "id"), id);
  assert.equal(get(arm(answersOps(w.a, url({ viewer: BOB }), {}), "standing"), "questions", "length"), 1);
  assert.equal(get(arm(answersOps(w.a, url({ viewer: BOB }), {}), "standinganswers"), "ok"), true);
  assert.equal(get(arm(answersOps(w.a, url({ viewer: BOB, id }), {}), "standingend"), "ok"), true);
  assert.equal(get(arm(answersOps(w.a, url({ viewer: BOB, grant: "g-op" }), { answer: answer() }), "answercheck"), "ok"), true);
  assert.equal(get(arm(answersOps(w.a, url({ viewer: ALICE }), { on: true }), "standingaiswitch"), "ok"), true);
  assert.equal(get(arm(answersOps(w.a, url({ viewer: ALICE }), { on: false }), "ruleservicesswitch"), "ok"), true);
});
