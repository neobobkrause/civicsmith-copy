/* control-plane R57 (T35; N686, K1837, K1841, K2038; agent-worker R59, ai-runs R48, wizard-scripts R25): the two drafts, asked
   of the object's `draft` (plane's, which posts agent-worker's `POST /draft`) once every refusal is answered, their use
   counted as a draft and the draft checked at the door before the member sees it. Driven through `makeFetch(hooks)` over the
   harness's store, the object's `draft` a recorder answering as plane's does. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { M, world, call, opCalls, refused, FORGED, at, listOf } from "./harness.mjs";
/** @import { FakeEnv, FakeStub, HookContext, JsonObject, SendObject, Sendable, World } from "./harness.mjs" */
/** A world whose objects' `draft` records what it is asked. @typedef {World & {asked: JsonObject[], traced: {trace: Json | undefined, memberRef: Json | undefined}[]}} DraftWorld */
/** @import { Json } from "./harness.mjs" */
import { draftDue } from "../../../src/control-plane/draft.mjs";

const USE = { input_tokens: 10, output_tokens: 5, cache_read_input_tokens: 0, cache_creation_input_tokens: 0, total_cost_usd: null };
/** @param {Sendable} o @param {number} [status] @returns {Response} */
const reply = (o, status = 200) => new Response(JSON.stringify(o), { status });

/* ---- the Worker's half ---- */

/* A world whose store answers the two drafts as their owners do past every refusal (or with `refusal`), and whose objects
   record what their `draft` is asked. */
/** @param {SendObject | null} [refusal] @param {SendObject | null} [drafted] @param {number} [status] @returns {DraftWorld} */
function draftWorld(refusal = null, drafted = null, status = 200) {
  /** @type {JsonObject[]} */
  const asked = [];
  /** @type {{trace: Json | undefined, memberRef: Json | undefined}[]} */
  const traced = [];
  const w = world({ answer: (c) => (["writinghelp", "groupdescriptiondraft"].includes(c.route)
    ? reply({ ok: true, result: refusal ?? { ok: false, reason: "ASSISTANT_DRAFT_UNAVAILABLE", firsthand: c.route === "writinghelp" && (c.body === null ? undefined : at(c.body, "op")) === "observe" } })
    : null) });
  const get = w.env.STORE.get.bind(w.env.STORE);
  /** @param {string} id @returns {FakeStub & {draft: (args: JsonObject) => Promise<Response>}} */
  w.env.STORE.get = (id) => ({ ...get(id),
    /** the door's ask of the draft, the JSON it hands the object @param {JsonObject} args */
    async draft(args) {
    /* R93 (T48): the trace and member ref the door hands every draft are kept apart (t48-door.test.mjs pins them) */
    const { trace, memberRef, ...rest } = args;
    traced.push({ trace, memberRef });
    asked.push({ ns: id, ...rest });
    return reply(drafted ?? { ok: true, task: { op: args.op }, draft: { text: "The lift was out.", focus: "Tenants.", purpose: "Tenants." },
                              label: { kind: "machine" }, usage: USE, calls: 2, grant: "GRANT-SECRET", suggestions: false, read: [] }, status);
  } });
  return { ...w, asked, traced };
}
/** @param {string[]} [seen] */
const packHooks = (seen = []) => ({
  publicOp: async () => M.json({ ok: true }), publicInstanceGroup: async () => ({ answered: true, result: {} }),
  gatedOp: /** @param {HookContext} ctx */ async (ctx) => { seen.push(ctx.op); return ctx.op === "affordances" ? M.json({ ok: true, result: { catalog: [], vocabularies: {} } }) : undefined; },
});

test("R57 (N686, K1983): past every refusal (the owner's ASSISTANT_DRAFT_UNAVAILABLE), the door asks the object's draft with the session's member and token, the request's own words, the field's firsthand as the owner stated it and the pack it holds, and answers the draft with `store` and `tokenClass`; whatever the caller forged, no stamp of theirs reaches it", async () => {
  const { env, S, asked } = draftWorld();
  /** @type {string[]} */
  const seen = [];
  const help = await call(env, { op: "writinghelp", token: S.ann, method: "POST", hooks: packHooks(seen),
                                 params: { by: FORGED, viewer: FORGED },
                                 body: { op: "notewrite", field: "text", told: "the lift was out", by: FORGED, member: FORGED } });
  assert.deepEqual([help.status, at(at(help.json, "result"), "text"), at(help.json, "store"), at(help.json, "tokenClass")], [200, "The lift was out.", "bio", "member"], help.text.slice(0, 300));
  assert.equal(help.text.includes("GRANT-SECRET"), false, "the grant is never answered");
  const gdd = await call(env, { op: "groupdescriptiondraft", token: S.founder, method: "POST", hooks: packHooks(seen),
                                body: { answers: [{ question: "Who?", text: "Tenants" }] } });
  assert.deepEqual([at(at(at(gdd.json, "result"), "focus"), "text"), at(at(at(gdd.json, "result"), "purpose"), "text"), at(at(at(at(gdd.json, "result"), "focus"), "label"), "kind")], ["Tenants.", "Tenants.", "machine"]);
  assert.equal(gdd.status, 200, gdd.text.slice(0, 300));
  const [a, b] = asked;
  assert.deepEqual({ ...a, pack: undefined }, { ns: "bio", op: "writinghelp", member: "ann", session: S.ann, told: "the lift was out",
                                                act: "notewrite", field: "text", firsthand: false, pack: undefined });
  assert.deepEqual({ ...b, pack: undefined }, { ns: "bio", op: "groupdescriptiondraft", member: "admin", session: S.founder,
                                                told: [{ question: "Who?", text: "Tenants" }], act: null, field: null, firsthand: false, pack: undefined });
  /* the pack is the untargeted affordances answer's, rendered (R41): the hook was asked for it */
  assert.ok(seen.includes("affordances"));
  for (const x of asked) assert.ok(x.pack === null || typeof at(x.pack, "version") === "string", JSON.stringify(x.pack).slice(0, 200));
  /* the owner's firsthand reaches the object */
  await call(env, { op: "writinghelp", token: S.ann, method: "POST", hooks: packHooks(), body: { op: "observe", field: "text", told: "x" } });
  assert.equal(at(asked.at(-1), "firsthand"), true);
});

test("R57: an owner's refusal, and every answer that is not the owner's ASSISTANT_DRAFT_UNAVAILABLE, is answered as given and asks no draft; a machine credential is refused before the store (negative control: `draftDue` reads only that code, under `result`)", async () => {
  /** @type {SendObject[]} */
  const refusals = [{ ok: false, reason: "WRITING_HELP_NOTHING_TOLD" }, { ok: false, reason: "AI_KEPT_AWAY" }, { ok: true, text: "x" }];
  for (const refusal of refusals) {
    const { env, S, asked } = draftWorld(refusal);
    const r = await call(env, { op: "writinghelp", token: S.ann, method: "POST", hooks: packHooks(), body: { told: "x" } });
    assert.deepEqual([r.status, at(at(r.json, "result"), "reason") ?? null, asked.length], [200, refusal.reason ?? null, 0], JSON.stringify(refusal));
  }
  /* every binding class (admin, probe, daemon) is a machine credential the op refuses 403 before the store */
  /** @type {("ADMIN_TOKEN" | "PROBE_TOKEN" | "DAEMON_TOKEN")[]} */
  const bindings = ["ADMIN_TOKEN", "PROBE_TOKEN", "DAEMON_TOKEN"];
  for (const k of bindings) {
    const { env, asked } = draftWorld();
    const m = await call(env, { op: "writinghelp", token: env[k], method: "POST", hooks: packHooks(), body: { told: "x" } });
    assert.deepEqual([m.status, at(m.json, "reason")], [403, "CLASS_FORBIDDEN"], k);
    assert.deepEqual([asked.length, opCalls(env).length], [0, 0], k);
  }
  /* admission R5 (K2166): the retired shared member binding is refused 401 MEMBER_TOKEN_RETIRED, no draft asked, no op call */
  {
    const { env, asked } = draftWorld();
    const m = await call(env, { op: "writinghelp", token: env.MEMBER_TOKEN, method: "POST", hooks: packHooks(), body: { told: "x" } });
    refused(m, 401, "MEMBER_TOKEN_RETIRED", "C-38.11");
    assert.deepEqual([asked.length, opCalls(env).length], [0, 0]);
  }
  assert.equal(draftDue("writinghelp", { result: { ok: false, reason: "ASSISTANT_DRAFT_UNAVAILABLE" } }), true);
  assert.equal(draftDue("writinghelp", { ok: false, reason: "ASSISTANT_DRAFT_UNAVAILABLE" }), false);
  assert.equal(draftDue("index", { result: { ok: false, reason: "ASSISTANT_DRAFT_UNAVAILABLE" } }), false);
});

test("R57 (ai-runs R48): a draft that reached the model is counted to the member's day as a draft through the store's `askusage`, the member its viewer, whatever the check answers; an ending is not counted and is relayed as given, as is plane's AGENT_WORKER_UNBOUND, and the grant is never answered", async () => {
  const counted = /** @param {FakeEnv} env */ (env) => env.calls.filter((c) => c.route === "askusage").map((c) => [c.params.viewer, at(c.body, "mode"), at(c.body, "calls"), c.url.href.includes("GRANT")]);
  const ok = draftWorld();
  await call(ok.env, { op: "writinghelp", token: ok.S.ann, method: "POST", hooks: packHooks(), body: { op: "notewrite", field: "text", told: "the lift was out" } });
  assert.deepEqual(counted(ok.env), [["member:ann", "draft", 2, false]]);
  // fixtures-generic: exhausted (the door relays an ending as the object's draft gave it, whatever its word)
  const end = draftWorld(null, { ok: false, code: "exhausted", detail: "the turns ran out", grant: "GRANT-SECRET" }, 502);
  const e = await call(end.env, { op: "writinghelp", token: end.S.ann, method: "POST", hooks: packHooks(), body: { told: "x" } });
  assert.deepEqual([e.status, at(e.json, "code"), at(e.json, "detail"), e.text.includes("GRANT-SECRET")], [502, "exhausted", "the turns ran out", false]);
  assert.deepEqual(counted(end.env), []);
  const unbound = draftWorld(null, { ok: false, reason: "AGENT_WORKER_UNBOUND", detail: "no assistant" }, 503);
  const u = await call(unbound.env, { op: "groupdescriptiondraft", token: unbound.S.founder, method: "POST", hooks: packHooks(), body: { answers: [] } });
  assert.deepEqual([u.status, at(u.json, "reason")], [503, "AGENT_WORKER_UNBOUND"]);
});

test("R57 (wizard-scripts R25; DEC-153 (2)): the door checks the draft before the member sees it — a sentence stating a fact neither told nor read is withheld whole, the same fact read under the grant (`read`) is kept, a read while the switch is off or in a firsthand field is refused by name — and a description over its field's limit is not answered", async () => {
  const draft = { text: "The lift was out. Rent rose to 1,250 in May." };
  /** @param {SendObject} extra @param {SendObject} [body] */
  const run = async (extra, body = { op: "notewrite", field: "text", told: "the lift was out" }) => {
    const w = draftWorld(null, { ok: true, draft, usage: USE, calls: 1, grant: "G", suggestions: false, read: [], ...extra });
    return call(w.env, { op: "writinghelp", token: w.S.ann, method: "POST", hooks: packHooks(), body });
  };
  const bare = await run({});
  assert.deepEqual([at(at(bare.json, "result"), "text"), listOf(at(at(bare.json, "result"), "withheld")).map((x) => at(x, "sentence"))], ["The lift was out.", ["Rent rose to 1,250 in May."]]);
  const read = await run({ suggestions: true, read: ["Rent rose to 1,250 in May, the notice says."] });
  assert.deepEqual([at(at(read.json, "result"), "text"), at(at(read.json, "result"), "withheld")], ["The lift was out. Rent rose to 1,250 in May.", []]);
  const off = await run({ suggestions: false, read: ["something read"] });
  assert.deepEqual([off.status, at(off.json, "reason")], [409, "WRITING_HELP_SUGGESTIONS_OFF"]);
  const first = await run({ suggestions: true, read: ["something read"] }, { op: "observe", field: "text", told: "x" });
  assert.deepEqual([first.status, at(first.json, "reason")], [409, "WRITING_HELP_FIRSTHAND_READ"]);
  const long = draftWorld(null, { ok: true, draft: { focus: "Tenants. ".repeat(200), purpose: "Tenants." }, usage: USE, calls: 1, read: [] });
  const l = await call(long.env, { op: "groupdescriptiondraft", token: long.S.founder, method: "POST", hooks: packHooks(),
                                   body: { answers: [{ question: "Who?", text: "Tenants" }] } });
  assert.deepEqual([l.status, at(l.json, "reason")], [409, "ASSISTANT_DRAFT_UNAVAILABLE"]);
});

test("R57, R99 (T51; K3962): a group draft whose checked field is over its limit (focus 1,000, purpose 4,000 characters) is answered 409 ASSISTANT_DRAFT_UNAVAILABLE with nothing drafted, its `detail` the code's `localize` sentence with the field named; control: a draft inside the limits is answered whole", async () => {
  const { checkedDraft } = await import("../../../src/control-plane/draft.mjs");
  const long = "Tenants. ".repeat(130).trim();   /* over 1,000 characters */
  const ask = { op: "groupdescriptiondraft", told: [long, "Tenants."], firsthand: false };
  const drafted = /** @param {string} focus */ (focus) => ({ ok: true, draft: { focus, purpose: "Tenants." }, suggestions: false, read: [] });
  const over = checkedDraft(ask, drafted(long), 200, "member:ann");
  assert.equal(over.status, 409);
  assert.equal(over.body.ok, false);
  assert.equal(over.body.reason, "ASSISTANT_DRAFT_UNAVAILABLE");
  /* the sentence is the code's `localize` row (a test never holds its text, K3810): it names the field, one sentence per field */
  assert.equal(typeof over.body.detail, "string");
  assert.ok(over.body.detail.includes("focus"));
  const overPurpose = checkedDraft({ ...ask, told: ["Tenants.", "x ".repeat(2100).trim()] },
    { ok: true, draft: { focus: "Tenants.", purpose: "x ".repeat(2100).trim() }, suggestions: false, read: [] }, 200, "member:ann");
  assert.equal(overPurpose.status, 409);
  assert.ok(overPurpose.body.detail.includes("purpose") && !overPurpose.body.detail.includes("focus"));
  const within = checkedDraft(ask, drafted("Tenants."), 200, "member:ann");
  assert.equal(within.status, 200);
  assert.equal(within.body.ok, true);
});
