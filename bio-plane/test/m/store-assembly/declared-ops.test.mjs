/* store-assembly's copy of plane's test. plane R72 -> R84 (T51 fix round; K4168, K4202): the two ops the assembly answers itself, `ask` (the door's arm) and `readtranslate`
   (the draft path), each held true by `test-support`'s `declaredOpHolds` against the op as the door runs it: only its
   requires raise no refusal naming a declared field, a call without each required entry is refused naming it, and a field
   outside `accepts` is dropped or refused naming it. The rows are also the hand rows' (R83's registration refused no row). */
import "../../../src/store-assembly/register.mjs";   /* the start's registration first */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { store, deployed, GATE_FLAGS, GATE_SET, disclosed } from "./fixture.mjs";
import { declaredOpHolds } from "../../declared-ops.mjs";
import { DECLARED_OPS } from "../../../src/store-assembly/declared.mjs";
import { OWNERS } from "../../../src/store-assembly/declarations.mjs";
import { askOp, assistantGateOf } from "../../../src/store-assembly/ask.mjs";
import { credentialsOf } from "../../../src/credentials/index.mjs";
import { aiAccountsOf } from "../../../src/ai-accounts/index.mjs";
import { hypothesesOf } from "../../../src/hypotheses/index.mjs";
import { instanceSetupOf } from "../../../src/setup.mjs";
import { declaredFields, OPS } from "../../../src/op-declarations/index.mjs";
/** @import { AssemblyEnv } from "../../../src/store-assembly/assemble.mjs" */
/** @import { FixtureStore, FixtureArgs } from "./fixture.mjs" */
/** @import { OpFields } from "../../declared-ops.mjs" */
/* A stand-in past a provider's stated kind, handed as it is: its kind left unstated until the provider takes what this
   file hands (ARCH, "A conversion leaves unstated what a provider cannot yet take"). */
/** @param v */
const unstated = (v) => v;

/** An answer, read member by member. @typedef {{readonly [field: string]: unknown}} Answer */
/** @param {unknown} v @returns {v is Answer} */
const isAnswer = (v) => v !== null && typeof v === "object";
/** The value at `path` in an answer, member by member; undefined where a step is no object.
 *  @param {unknown} v @param {...(string | number)} path @returns {unknown} */
const at = (v, ...path) => {
  let cur = v;
  for (const k of path) cur = isAnswer(cur) ? cur[k] : undefined;
  return cur;
};
/** a value the test reads on; absent, it throws a TypeError, as reading a member of it would
 *  @template T @param {T | null | undefined} v @param {string} what @returns {T} */
const must = (v, what) => {
  if (v === null || v === undefined) throw new TypeError(`${what} is absent`);
  return v;
};
/** whether `op` names one of the assembly's own declared ops @param {string} op @returns {op is "ask" | "readtranslate" | "owedwork"} */
const isOwnOp = (op) => Object.hasOwn(DECLARED_OPS, op);

const SESSION = "s".repeat(64);
const SEAL = "a-long-seal-secret-for-the-declared-ops-test";
const SECRET = "sk-ant-zz-declared-ann";

/* ann: a live session and an API key of her own; an administrator who keeps no material away; agent-worker answers an ask's
   stream and a reading's translation. Every call a test makes is asked of this one object. */
async function world() {
  /** @type {Array<[string, unknown]>} each post agent-worker was sent: its address and its body */
  const posts = [];
  /** @type {AssemblyEnv} */
  const env = { ACCOUNT_SEAL_SECRET: SEAL, AGENT_WORKER: { fetch: async (u, init) => {
    const body = JSON.parse(init.body);
    posts.push([u, body]);
    return u === "https://agent-worker/draft"
      ? new Response(JSON.stringify({ ok: true, translation: `[${at(body, "task", "language")}] ${at(body, "task", "text")}`, language: at(body, "task", "language"),
                                      usage: { input_tokens: 1, output_tokens: 1 }, calls: 1 }), { status: 200, headers: { "content-type": "application/json" } })
      : new Response('{"event":"answer","ok":true}\n', { status: 200, headers: { "content-type": "application/x-ndjson" } });
  } } };
  const x = await store({ env, before: (ctx) => assistantGateOf(ctx, { flags: GATE_FLAGS, testSet: GATE_SET }) });
  await deployed(x.ctx);
  const sql = x.ctx.storage.sql;
  /** @param {string} id @param {string} [role] */
  const member = (id, role = "member") => sql.exec(`INSERT INTO members (member_id, cover, handle, role, status, capabilities, created, updated)
    VALUES (?, ?, ?, ?, 'active', '["contribute"]', 't', 't')`, id, `Cover ${id}`, `h_${id}`, role);
  member("ada", "admin");
  assert.equal(credentialsOf(x.ctx).aiKeepAwaySet({ on: false, by: "ada" }).ok, true);
  member("ann");
  sql.exec(`INSERT INTO sessions (token_sha, role, expires, created) VALUES (?, 'member:ann', ?, 'x')`,
           createHash("sha256").update(SESSION).digest("hex"), Date.now() + 3600e3);
  await disclosed(x.ctx);
  assert.equal((await aiAccountsOf(x.ctx).accountReferenceSet({ member: "member:ann", kind: "apikey", secret: SECRET, by: "member:ann" })).ok, true);
  assert.equal(instanceSetupOf(x.ctx, x.env).memberLanguageSet({ language: "es", by: "member:ann" }).ok, true);
  const note = hypothesesOf(x.ctx).noteWrite({ text: "Meeting notes: the vote is Tuesday.", by: "member:ann" });
  assert.equal(note.ok, true, JSON.stringify(note));
  return { ...x, posts, note: note.note };
}

/* a call as the door runs it: `ask` through the Worker's arm over the object's RPC, with the credential in the header;
   `readtranslate` through the draft path of the object's RPC, with her session */
/** @param {FixtureStore} x @returns {(fields: OpFields) => Promise<unknown>} */
const asking = (x) => async (fields) => {
  const { store: named, ...body } = fields;
  const url = new URL(`http://plane/ask${named ? `?store=${encodeURIComponent(String(named))}` : ""}`);
  const req = new Request(url, { method: "POST", headers: { authorization: `Bearer ${SESSION}` }, body: JSON.stringify(body) });
  const env = { STORE: { idFromName: (/** @type {string} */ n) => n, get: () => ({ ask: (/** @type {FixtureArgs} */ a) => x.s.ask(a) }) } };
  return askOp({ req, url, env: unstated(env), viaSession: true, sessMember: "ann" });
};
/** @param {FixtureStore} x @returns {(fields: OpFields) => Promise<Response>} */
const reading =(x) => async (fields) =>
  x.s.draft({ op: "readtranslate", member: "ann", session: SESSION, pack: { layers: [] }, ...fields });
/* the same answer whatever the grant or instant a call minted */
/** @param {unknown} a @param {unknown} b @returns {boolean} */
const sameAnswer = (a, b) => JSON.stringify({ ...(isAnswer(a) ? a : {}), grant: null }) === JSON.stringify({ ...(isAnswer(b) ? b : {}), grant: null });

test("R84 the assembly declares ask: its requires (none) raise no refusal naming a field, and a field outside accepts is dropped or refused naming it", async () => {
  const x = await world();
  assert.deepEqual(DECLARED_OPS.ask.fields.requires, [], "the plane's arm refuses nothing for a missing field; the assistant's own refusal is agent-worker's");
  await declaredOpHolds({ op: "ask", declaration: DECLARED_OPS.ask, call: asking(x), same: sameAnswer });
  /* control: a field it does accept reaches the assistant (the question), so the call is the ask the door runs */
  await asking(x)({ question: "Who holds the clerk's office?" });
  assert.equal(must(x.posts.at(-1), "the last post")[0], "https://agent-worker/ask");
  assert.equal(at(must(x.posts.at(-1), "the last post")[1], "question"), "Who holds the clerk's office?");
});

test("R84 the assembly declares readtranslate: its requires alone raise no refusal naming a field, a call without subject is refused naming it, and a field outside accepts is dropped or refused naming it", async () => {
  const x = await world();
  await declaredOpHolds({ op: "readtranslate", declaration: DECLARED_OPS.readtranslate, call: reading(x),
    values: { subject: { kind: "note", id: x.note }, language: "es" }, same: sameAnswer });
  /* control: with its subject the reading is made, so the refusal above was for the missing field alone */
  const res = await reading(x)({ subject: { kind: "note", id: x.note } });
  const ok = await res.json();
  assert.equal(at(ok, "ok"), true, JSON.stringify(ok));
  assert.deepEqual(at(ok, "label"), { kind: "machine" });
});

test("R84 the two declarations are the assembly's own in the assembly, agree with the hand rows, and carry the fields the arms read", () => {
  for (const op of Object.keys(DECLARED_OPS)) assert.ok(isOwnOp(op), op);
  for (const op of Object.keys(DECLARED_OPS)) if (isOwnOp(op)) assert.equal(OWNERS["store-assembly"][op], DECLARED_OPS[op], `${op}: the assembly holds store-assembly's own row (under the module 'store-assembly', not 'plane')`);
  assert.equal(Object.hasOwn(OWNERS, "plane"), false, "plane is no owner in this assembly");
  for (const op of Object.keys(DECLARED_OPS)) {
    assert.ok(isOwnOp(op), op);
    const d = DECLARED_OPS[op];
    const spec = must(OPS[op], op);
    assert.deepEqual(declaredFields(op), d.fields, `${op}: the assembled fields are the declared ones`);
    assert.deepEqual([spec.classes, spec.machineClasses, spec.mutating], [d.classes, d.machineClasses, d.mutating],
      `${op}: copied from the hand row, never chosen`);
  }
  assert.deepEqual(DECLARED_OPS.ask.fields.accepts, ["question", "conversation", "project", "store", "token"]);
  assert.deepEqual(DECLARED_OPS.readtranslate.fields, { accepts: ["subject", "language"], requires: ["subject"] });
});
