/* agent-worker — ITS ANSWERS, READ AS ITS CALLERS READ THEM, AT THE MEMBER'S INTERFACE: its default export
 * `fetch(request, env)` driven in this process, and the readers `answerOf` and `signinAnswerOf` of `src/answers.mjs`,
 * which hand an answer back stated and unchanged (Provides, Terms: a refusal is `{ok: false, reason, code, detail,
 * worker: "agent-worker", …extra}`; R43: never reworded), or `null` for what is no answer of this member. */
import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.mjs";
import { answerOf, signinAnswerOf } from "../src/answers.mjs";

/** One request to the member with no bindings at all. @param {string} path @param {string} body */
async function asked(path, body) {
  const res = await worker.fetch(new Request(`http://agent-worker/${path}`, { method: "POST", body,
    headers: { "content-type": "application/json" } }), {});
  /** @type {unknown} */
  const parsed = await res.json();
  return { status: res.status, parsed };
}

test("Terms, R43: each route's own refusal reads back whole and unchanged, a refusal of agent-worker's", async () => {
  for (const path of ["run", "ask", "draft", "transcribe", "signin", "nowhere"]) {
    const { status, parsed } = await asked(path, "{}");
    const answer = answerOf(parsed);
    assert.ok(answer !== null, `${path}: an answer`);
    assert.deepEqual(answer, parsed, `${path}: unchanged`);
    assert.ok(status >= 400, `${path}: refused`);
    assert.equal(answer.ok, false, path);
    assert.equal(typeof answer.code, "string", path);
    assert.equal(answer.reason, answer.code, path);
    assert.equal(typeof answer.detail, "string", path);
    assert.equal(answer.worker, "agent-worker", path);
  }
});

test("agent-worker-routes R83, R84: POST /signin's own refusal carries its trace, and reads back so", async () => {
  const { parsed } = await asked("signin", "{}");
  const answer = signinAnswerOf(parsed);
  assert.ok(answer !== null);
  assert.equal(typeof answer.trace, "string");
  assert.ok(answer.trace.length > 0);
  assert.deepEqual(answer, parsed);
});

test("Terms: a relayed answer of any JSON shape reads back as it is, nested lists and objects included", () => {
  const relayed = { ok: true, translation: "texte", usage: { input_tokens: 3, output: [1, 2.5, null] }, calls: [],
                    held: false, nested: { deep: [{ a: "b" }] } };
  assert.deepEqual(answerOf(JSON.parse(JSON.stringify(relayed))), relayed);
  assert.deepEqual(answerOf({}), {});
  assert.deepEqual(signinAnswerOf({ trace: "t-1", token: "x", valid_for: 60 }), { trace: "t-1", token: "x", valid_for: 60 });
});

test("Terms: what is no JSON object is no answer of this member", () => {
  for (const v of [null, undefined, 0, "ok", true, [], [{ ok: true }], new Map(), new Date(0), () => 1])
    assert.equal(answerOf(v), null, String(v));
  /* bounds: a value JSON cannot carry, at any depth, is no answer */
  for (const v of [{ n: NaN }, { n: Infinity }, { f: () => 1 }, { deep: [{ d: new Date(0) }] }, { s: Symbol("s") },
                   { big: 1n }])
    assert.equal(answerOf(v), null);
  assert.equal(signinAnswerOf(null), null);
});

test("agent-worker-routes R84: a /signin answer with no trace string is not /signin's answer", () => {
  assert.equal(signinAnswerOf({ ok: true }), null);
  assert.equal(signinAnswerOf({ ok: true, trace: 7 }), null);
  assert.equal(signinAnswerOf({ ok: true, trace: null }), null);
  assert.deepEqual(answerOf({ ok: true, trace: 7 }), { ok: true, trace: 7 });
});
