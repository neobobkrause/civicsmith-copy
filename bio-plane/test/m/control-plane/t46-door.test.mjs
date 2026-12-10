/* control-plane T46 (T46-59): R57's
   status report (`statusreportassist`), its text check (`textcheck`) and the `untested` label every draft passes; R20's group
   fields in the review copy's in-band quartet; R77's member-run door (`airundispatch`); R54's `joindoors`; R76's
   explanation level (`infolevelset`, `infolevel`). Driven through `makeFetch(hooks)` over the harness's store, which records
   every request the plane makes, with stand-in objects for plane's RPC methods (`draft`, `groupFields`,
   `dispatchMemberRun`) and a stand-in `AGENT_WORKER` binding for the sign-in. */
import { test } from "node:test";
import { word } from "../../../src/setup-words/index.mjs";
import assert from "node:assert/strict";
import { M, O, world, call, opCalls, refused, aik, cred, FORGED, at, obj, str } from "./harness.mjs";
/** @import { World, Json, JsonObject, Sendable, SendObject, HookContext, CallOptions } from "./harness.mjs" */
/** What the door hands an object's RPC method, as these stand-ins read it. @typedef {{readonly [arg: string]: Sendable}} RpcArgs */
/** The RPC methods a stand-in object carries, by name: each handed the door's arguments and the object's id.
 *  @typedef {{readonly [method: string]: (args: RpcArgs, id: string) => Promise<unknown>}} RpcMethods */
import { ok, callers, routesForSessions } from "./door-routes.mjs";
import { DRAFT_OPS, draftDue, draftAsk, untestedOf } from "../../../src/control-plane/draft.mjs";
const { inbandQuartet } = await import("../../../src/inband.mjs");

const { OPS, OP_STAMPS } = O;
/** @param {Sendable} o @param {number} [status] @returns {Response} */
const reply = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });
const USE = { input_tokens: 10, output_tokens: 5, cache_read_input_tokens: 0, cache_creation_input_tokens: 0, total_cost_usd: null };
/* `run-rules`' `untestedLabel` shape, as the plane's draft door carries it on the test-instance exception */
const UNTESTED = Object.freeze({ kind: "untested", part: "draft:writinghelp", set: "GT-1", set_version: 1, words: "ai.label.untested" });
const packHooks = () => ({
  publicOp: async () => M.json({ ok: true }), publicInstanceGroup: async () => ({ answered: true, result: {} }),
  gatedOp: async (/** @type {HookContext} */ ctx) => (ctx.op === "affordances" ? M.json({ ok: true, result: { catalog: [], vocabularies: {} } }) : undefined),
});
/* A store whose objects carry the RPC methods `methods` names (each a recorder), beside the harness's routes. */
/** @template {World} W @param {W} w @param {RpcMethods} methods @returns {W} */
function withObject(w, methods) {
  const get = w.env.STORE.get.bind(w.env.STORE);
  w.env.STORE.get = (id) => ({ ...get(id), ...Object.fromEntries(Object.entries(methods).map(([k, f]) => [k, (/** @type {RpcArgs} */ args) => f(args, id)])) });
  return w;
}

/* ================================================================ R57 */

/** A member as an optional read (`v?.k`) gives it. @param {Json | undefined} v @param {string} k @returns {Json | undefined} */
const atOpt = (v, k) => (v === null || v === undefined ? undefined : at(v, k));
/** The last of what a stand-in was asked, which a test relies on being there. @param {SendObject[]} list @returns {SendObject} */
const lastOf = (list) => {
  const last = list.at(-1);
  assert.ok(last, "the stand-in was asked");
  return last;
};

/** @param {{owner?: SendObject | null, drafted?: SendObject | ((args: RpcArgs) => SendObject) | null, status?: number}} [o] */
function draftWorld({ owner = null, drafted = null, status = 200 } = {}) {
  /** @type {SendObject[]} */
  const asked = [];
  /** @type {{trace: Sendable, memberRef: Sendable}[]} */
  const traced = [];
  const w = world({ answer: (c) => {
    if (["writinghelp", "groupdescriptiondraft"].includes(c.route))
      return reply({ ok: true, result: { ok: false, reason: "ASSISTANT_DRAFT_UNAVAILABLE" } });
    if (c.route === "translationdraft")
      return reply({ ok: true, result: { ok: false, reason: "ASSISTANT_DRAFT_UNAVAILABLE", direction: "from", language: "es", words: [{ key: "k", en: "x" }] } });
    if (c.route === "translationdraftrecord") return reply({ ok: true, result: { ok: true, recorded: 1 } });
    if (c.route === "statusreportassist")
      return reply({ ok: true, result: owner ?? { ok: true, plan: "PLAN-1", as_of: "2026-10-12T00:00:00Z",
                                                   items: [{ section: "holds", none: true }, { section: "watches", none: true }] } });
    return null;
  } });
  withObject(w, { draft: async (args, id) => {
    /* R93 (T48): the trace and member ref the door hands every draft are kept apart (t48-door.test.mjs pins them) */
    const { trace, memberRef, ...rest } = args;
    traced.push({ trace, memberRef });
    asked.push({ ns: id, ...rest });
    const base = drafted ?? { ok: true, task: { op: args.op }, label: { kind: "machine" }, usage: USE, calls: 1, grant: null,
      suggestions: false, read: [],
      draft: args.op === "statusreportdraft" ? { text: "Where it stands.", sources: [0, 1] }
        : args.op === "textcheck" ? { sentences: [] }
        : args.op === "translationdraft" ? [{ key: "k", text: "y" }]
        : { text: "The lift was out.", focus: "Tenants.", purpose: "Tenants." } };
    return reply(typeof base === "function" ? base(args) : base, status);
  } });
  return { ...w, asked, traced };
}

test("R57 (T46; N897 (2); plane R40, agent-worker R79): a draft the plane admitted on the test-instance exception answers its `untested` label in the answer the member receives, for every draft this door routes (writinghelp, groupdescriptiondraft, translationdraft, statusreportassist, textcheck); a draft admitted by the bar carries none (negative control)", async () => {
  /** @type {{readonly [op: string]: Sendable}} */
  const bodies = { writinghelp: { op: "notewrite", field: "text", told: "the lift" }, groupdescriptiondraft: { answers: [{ question: "Who?", text: "T" }] },
                   translationdraft: { direction: "from", language: "es", keys: ["k"] }, statusreportassist: { plan: "PLAN-1" },
                   textcheck: { text: "The landlord ignored us." } };
  for (const labelled of [true, false]) {
    const x = draftWorld({ drafted: (args) => ({ ok: true, task: { op: args.op }, label: { kind: "machine" }, usage: USE, calls: 1,
      suggestions: true, read: [], ...(labelled ? { untested: { ...UNTESTED, part: `draft:${args.op}` } } : {}),
      draft: args.op === "statusreportdraft" ? { text: "Where it stands.", sources: [0] } : args.op === "textcheck" ? { sentences: [] }
        : args.op === "translationdraft" ? [{ key: "k", text: "y" }] : { text: "The lift was out.", focus: "Tenants.", purpose: "Tenants." } }) });
    for (const [op, body] of Object.entries(bodies)) {
      const r = await call(x.env, { op, token: x.S.ann, method: "POST", hooks: packHooks(), body });
      assert.equal(r.status, 200, `${op}: ${r.text.slice(0, 300)}`);
      const u = atOpt(at(r.json, "result"), "untested");
      if (labelled) assert.deepEqual(u, { ...UNTESTED, part: `draft:${lastOf(x.asked).op}` }, op);
      else assert.equal(u, undefined, `${op}: a draft admitted by the bar carries no label`);
    }
  }
  assert.deepEqual(untestedOf({ untested: "yes" }), {}, "only the label's object is passed, nothing invented");
});

test("R57 (T46; N920; K2953, K2996; plan-work R14, agent-worker R76): `statusreportassist` is among the drafts; past the owner's items answer (`ok: true`, its items) the door hands the plane's draft door `{op: \"statusreportdraft\", member, session, plan, items}` (the owner's plan and items, never the caller's), with no told, grant, firsthand or pack, counts the use as a draft, writes nothing, and answers the labelled draft with the owner's plan and `as_of`; a plan the viewer may not see is answered as plan-work gives it (NO_SUCH_PLAN), nothing sent (negative control); a machine credential is refused before the store", async () => {
  assert.ok(DRAFT_OPS.includes("statusreportassist"));
  const spec = OPS.statusreportassist;
  assert.deepEqual([spec?.classes, spec?.machineClasses, spec?.mutating], [["admin", "member"], [], false]);
  const x = draftWorld();
  const r = await call(x.env, { op: "statusreportassist", token: x.S.ann, method: "POST", hooks: packHooks(),
                                params: { viewer: FORGED }, body: { plan: "PLAN-1", items: [{ forged: true }], viewer: FORGED } });
  assert.equal(r.status, 200, r.text.slice(0, 300));
  assert.deepEqual(x.asked, [{ ns: "bio", op: "statusreportdraft", member: "ann", session: x.S.ann, plan: "PLAN-1",
                               items: [{ section: "holds", none: true }, { section: "watches", none: true }] }]);
  assert.deepEqual(at(r.json, "result"), { ok: true, plan: "PLAN-1", as_of: "2026-10-12T00:00:00Z",
                                    draft: { text: "Where it stands.", sources: [0, 1] }, label: { kind: "machine" } });
  const inner = opCalls(x.env).filter((c) => c.route === "statusreportassist");
  assert.equal(inner.length, 1);
  assert.equal(inner[0]?.params.viewer, "member:ann", "the viewer the door stamps");
  assert.deepEqual(opCalls(x.env).map((c) => c.route), ["statusreportassist", "askusage"], "the use counted, nothing written");
  assert.equal(at(opCalls(x.env)[1]?.body, "mode"), "draft");
  /* negative control: the owner's refusal is answered as given, nothing sent */
  const hidden = draftWorld({ owner: { ok: false, reason: "NO_SUCH_PLAN", detail: "no such plan" } });
  const h = await call(hidden.env, { op: "statusreportassist", token: hidden.S.ann, method: "POST", hooks: packHooks(), body: { plan: "PLAN-9" } });
  assert.deepEqual([at(at(h.json, "result"), "ok"), at(at(h.json, "result"), "reason"), hidden.asked], [false, "NO_SUCH_PLAN", []]);
  assert.equal(draftDue("statusreportassist", { result: { ok: true, items: [] } }), false, "no items, no draft");
  assert.deepEqual(draftAsk("statusreportassist", { plan: "FORGED", items: [1] }, { member: "m", session: "s", owner: { plan: "P", items: [2] } }),
                   { op: "statusreportdraft", member: "m", session: "s", plan: "P", items: [2] });
  for (const token of [x.env.ADMIN_TOKEN, x.env.DAEMON_TOKEN]) {
    x.env.calls.length = 0;
    const m = await call(x.env, { op: "statusreportassist", token, method: "POST", body: { plan: "PLAN-1" } });
    assert.equal(at(m.json, "ok"), false);
    assert.deepEqual(opCalls(x.env), []);
  }
});

test("R57 (T46; N917; plane R41, agent-worker R76): `textcheck` is asked of the plane's draft door with the body's `text` alone (`{op: \"textcheck\", member, session, text}`, no told, grant, firsthand or pack), answered labelled, its use counted as a draft and nothing recorded or handed to filings; a `text` in the address never reaches it; the plane's ending is relayed as given; every machine credential is refused before anything is asked (negative control)", async () => {
  const spec = OPS.textcheck;
  assert.deepEqual([spec?.classes, spec?.machineClasses, spec?.mutating], [["admin", "member"], [], false]);
  const x = draftWorld();
  for (const [token, member] of [[x.S.ann, "ann"], [x.S.founder, "admin"]]) {
    x.asked.length = 0; x.env.calls.length = 0;
    const r = await call(x.env, { op: "textcheck", token, method: "POST", params: { text: "from the address", by: FORGED },
                                  body: { text: "The landlord ignored us.", told: "x", firsthand: true } });
    assert.equal(r.status, 200, r.text.slice(0, 300));
    assert.deepEqual(x.asked, [{ ns: "bio", op: "textcheck", member, session: token, text: "The landlord ignored us." }]);
    assert.deepEqual(at(r.json, "result"), { ok: true, draft: { sentences: [] }, label: { kind: "machine" } });
    assert.deepEqual(opCalls(x.env).map((c) => [c.route, atOpt(c.body, "mode")]), [["askusage", "draft"]], "counted; nothing recorded");
  }
  const ending = draftWorld({ drafted: { ok: false, code: "AI_PART_NOT_DEPLOYED", check: "C-22.29", detail: "not deployed" }, status: 403 });
  const e = await call(ending.env, { op: "textcheck", token: ending.S.ann, method: "POST", body: { text: "t" } });
  assert.deepEqual([e.status, at(e.json, "ok"), at(e.json, "code")], [403, false, "AI_PART_NOT_DEPLOYED"]);
  assert.deepEqual(opCalls(ending.env).map((c) => [c.route, c.body]), [["wizardrefusaltally", { op: "textcheck", code: "AI_PART_NOT_DEPLOYED" }]],
                   "an ending counts no use; only the refusal's tally (R50)");
  const agent = aik();
  const m = withObject(world({ creds: { [agent]: cred({ writes: Object.keys(OPS) }) } }), { draft: async () => { throw new Error("asked"); } });
  for (const token of [m.env.ADMIN_TOKEN, m.env.DAEMON_TOKEN, agent]) {
    const r = await call(m.env, { op: "textcheck", token, method: "POST", body: { text: "t" } });
    assert.equal(at(r.json, "ok"), false);
    assert.notEqual(r.status, 200);
  }
});

/* ================================================================ R20 */

test("R20 (T46; N905; public-read R34, R7; K2999): the review copy's in-band quartet carries `group`, the object's `groupFields()` read at that request, beside `hash`, which it never enters: the same draft under two different group fields answers the same `hash` (control); with no such read on the object, `group` is null and nothing is guessed", async () => {
  const copy = { ok: true, draft: "D1", updated_by: "iris", required_strength: "B", text: "the draft's words",
                 last_change: { kind: "comment", at: "2026-08-01T12:00:00.123Z", by: "ann" } };
  const A = { group: "grp-a", name: "Rivertown Tenants", domain: null, domain_verified_at: null, stake: "tenants", detail: null };
  const B = { group: "grp-b", name: "Hilltop", domain: "hill.example", domain_verified_at: "2026-09-01", stake: null, detail: null };
  /** @type {(Json | undefined)[]} */
  const hashes = [];
  for (const fields of [A, B, null]) {
    const w = world({ answer: (c) => (c.route === "reviewcopy" ? reply({ ok: true, result: copy }) : null) });
    let reads = 0;
    if (fields) withObject(w, { groupFields: async (_a, id) => { reads++; assert.equal(id, "bio"); return fields; } });
    /** @type {CallOptions[]} */
    const reqs = [{ params: { secret: "s3cret" } }, { token: w.S.ann, params: { draft: "D1" } }];
    for (const req of reqs) {
      const r = await call(w.env, { op: "reviewcopy", ...req });
      assert.equal(r.status, 200, r.text.slice(0, 200));
      const { inband, ...rest } = obj(r.json);
      assert.deepEqual(at(inband, "group"), fields);
      const { quartet } = await inbandQuartet({ subject: rest, over: str(at(at(inband, "hash"), "over")), date: copy.last_change.at,
                                                author: copy.updated_by, bar: copy.required_strength, group: fields });
      assert.deepEqual(inband, quartet);
      hashes.push(at(at(inband, "hash"), "sha256"));
    }
    if (fields) assert.equal(reads, 2, "read at each request");
  }
  assert.equal(new Set(hashes).size, 1, "the group fields never enter the hash");
  /* the dead answer reads no group */
  const dead = withObject(world({ answer: (c) => (c.route === "reviewcopy" ? reply({ ok: true, result: { ok: false, reason: "NO_REVIEW_COPY" } }) : null) }),
    { groupFields: async () => { throw new Error("read"); } });
  const d = await call(dead.env, { op: "reviewcopy", params: { secret: "nope" } });
  assert.equal(d.status, 404);
});

/* ================================================================ R77, R80 */

/* R80 (T47; N955): the member-run door takes no credential from the page. The object's `dispatchMemberRun` stand-in
   records what it is handed and answers as ai-runs would: a run dispatched for its principal, refused to anyone else. */
/** @param {{answer?: (args: RpcArgs) => SendObject}} [o] */
function runWorld({ answer } = {}) {
  const agent = aik();
  const w = world({ creds: { [agent]: cred({ tokenId: "agent-ann", principal: "member:ann", writes: ["airundispatch"] }) } });
  /** @type {SendObject[]} */
  const asked = [];
  withObject(w, { dispatchMemberRun: async (args, id) => {
    /* R93 (T48): the trace and member ref the door hands the dispatch are kept apart (t48-door.test.mjs pins them) */
    const { trace, memberRef, ...rest } = args;
    asked.push({ ns: id, ...rest });
    return answer ? answer(args)
      : args.by !== "member:ann" ? { run: args.run, dispatched: false, found: true, status: "running", code: "AI_RUN_NOT_PRINCIPAL",
                                     check: "C-22.12", translation: "not yours", detail: word("ai-runs.note.run_continued_principal") }
      : { run: args.run, found: true, dispatched: true, status: "running", dispatch: { state: "DISPATCHED" } };
  } });
  return { ...w, agent, asked };
}

test("R77, R80 (T47; N955; K2976, K2999, K3027; ai-runs R18, credentials R63): `airundispatch` is declared for a member, mutating, with no `machineClasses`; a member's `check` run opened by her session is dispatched once, under her session alone, through the object's `dispatchMemberRun` with exactly `{run, by, viewer, at}`: `run` from the body, `by` and `viewer` the member her session names, no `credential` argument; a sentinel credential sent with the request (body fields, a header) is in no request the plane makes, no argument of the dispatch and not in the answer; the answer is ai-runs', as given", async () => {
  const spec = OPS.airundispatch;
  assert.deepEqual([spec?.classes, Object.hasOwn(spec ?? {}, "machineClasses"), spec?.mutating], [["admin", "member"], false, true]);
  const x = runWorld();
  const SENTINEL = aik();
  const r = await call(x.env, { op: "airundispatch", token: x.S.ann, method: "POST", params: { by: FORGED, run: "RUN-forged" },
                                headers: { "x-ai-credential": SENTINEL },
                                body: { run: "RUN-1", by: FORGED, viewer: FORGED, credential: SENTINEL, aiCredential: SENTINEL } });
  assert.equal(r.status, 200, r.text.slice(0, 300));
  assert.equal(x.asked.length, 1, "dispatched once");
  const [dispatched] = x.asked;
  assert.ok(dispatched);
  const { at: when, ...rest } = dispatched;
  assert.deepEqual(rest, { ns: "bio", run: "RUN-1", by: "member:ann", viewer: "member:ann" });
  assert.equal(Object.hasOwn(dispatched, "credential"), false, "no credential argument");
  assert.ok(!Number.isNaN(Date.parse(String(when))));
  assert.deepEqual(at(r.json, "result"), { run: "RUN-1", found: true, dispatched: true, status: "running", dispatch: { state: "DISPATCHED" } });
  assert.equal(r.text.includes(SENTINEL), false, "the sentinel is never answered");
  for (const c of x.env.calls)
    assert.equal(JSON.stringify([c.url.href, c.headers, c.body]).includes(SENTINEL), false, `${c.route}: the sentinel crossed`);
});

test("R80 (controls): another member's session is refused AI_RUN_NOT_PRINCIPAL as ai-runs gives it; an `ai` credential, even her own, hands no credential and is stamped its machine form (refused by ai-runs, never her principal); a binding class likewise; with no `dispatchMemberRun` on the object the door answers 503 AGENT_WORKER_UNBOUND, nothing sent", async () => {
  const x = runWorld();
  const o = await call(x.env, { op: "airundispatch", token: x.S.bare, method: "POST", body: { run: "RUN-1" } });
  assert.deepEqual([o.status, at(at(o.json, "result"), "ok"), at(at(o.json, "result"), "reason"), at(at(o.json, "result"), "code"), lastOf(x.asked).by],
                   [403, false, "AI_RUN_NOT_PRINCIPAL", "AI_RUN_NOT_PRINCIPAL", "member:bea"]);
  const n = x.asked.length;
  const a = await call(x.env, { op: "airundispatch", token: x.agent, method: "POST", body: { run: "RUN-1" } });
  assert.equal(x.asked.length, n + 1, "admitted by admission's member reach (op-declarations R51), then dispatched");
  assert.equal(lastOf(x.asked).by, "class:ai/agent-ann", "an ai credential is the machine, never her principal");
  assert.equal(Object.hasOwn(lastOf(x.asked), "credential"), false);
  assert.deepEqual([a.status, atOpt(at(a.json, "result"), "code")], [403, "AI_RUN_NOT_PRINCIPAL"]);
  const m = await call(x.env, { op: "airundispatch", token: x.env.ADMIN_TOKEN, method: "POST", body: { run: "RUN-1" } });
  assert.deepEqual([atOpt(at(m.json, "result"), "code"), lastOf(x.asked).by, Object.hasOwn(lastOf(x.asked), "credential")],
                   ["AI_RUN_NOT_PRINCIPAL", "class:admin", false]);
  const bare = world();
  const u = await call(bare.env, { op: "airundispatch", token: bare.S.ann, method: "POST", body: { run: "RUN-1" } });
  assert.deepEqual([u.status, at(u.json, "reason")], [503, "AGENT_WORKER_UNBOUND"]);
  assert.deepEqual(opCalls(bare.env).map((c) => c.route), ["wizardrefusaltally"], "nothing sent; only the refusal's tally (R50)");
});

/* ================================================================ R54, R76 */

test("R54 (T46; N654; membership R130): `joindoors` reaches membership's route for an administrator's or a member's session with `by` the session's own member id (the form membership asks `isAdministrator` of), none taken from the caller; every machine credential is refused before any store request; membership's NOT_AN_ADMIN is answered as given", async () => {
  const spec = OPS.joindoors;
  assert.deepEqual([spec?.classes, spec?.machineClasses, spec?.mutating], [["admin", "member"], [], false]);
  const { w, machines } = callers({ answer: (c) => (c.route === "joindoors"
    ? ok(c.params.by === "admin" ? { ok: true, websiteKey: { live: false }, joinLink: { live: false } } : { ok: false, reason: "NOT_AN_ADMIN", detail: "not an administrator" })
    : null) });
  /** @type {[string, string][]} */
  const asks = [[w.S.founder, "admin"], [w.S.ann, "ann"]];
  for (const [token, by] of asks) {
    w.env.calls.length = 0;
    const r = await call(w.env, { op: "joindoors", token, params: { by: FORGED, limit: "5" } });
    const [inner] = opCalls(w.env);
    assert.ok(inner);
    assert.deepEqual([inner.route, inner.params.by, inner.params.limit], ["joindoors", by, "5"]);
    assert.equal(JSON.stringify(inner).includes(FORGED), false);
    if (by === "ann") assert.deepEqual([at(at(r.json, "result"), "ok"), at(at(r.json, "result"), "reason")], [false, "NOT_AN_ADMIN"]);
    else assert.equal(at(at(r.json, "result"), "ok"), true);
  }
  for (const m of machines) {
    w.env.calls.length = 0;
    const r = await call(w.env, { op: "joindoors", token: m.token, params: m.params ?? {} });
    assert.equal(at(r.json, "ok"), false, m.name);
    assert.deepEqual(opCalls(w.env).filter((c) => c.route === "joindoors"), [], m.name);
  }
});

test("R76 (T46; DEC-162; instance-setup R79; op-declarations R50): `infolevelset` and `infolevel` reach instance-setup's routes of their own names for a member's or the founder's session, `infolevelset`'s `by` and `infolevel`'s `viewer` stamped from the session and none taken from the caller, the body's `level` and `asked` kept; every machine credential is refused before any store request; a refusal is instance-setup's, answered as given", async () => {
  assert.ok(OP_STAMPS.infolevelset?.includes("by"));
  assert.ok(OP_STAMPS.infolevel?.includes("viewer"));
  await routesForSessions(["infolevelset", "infolevel"], /** @param {string} op @returns {JsonObject} */ (op) => (op === "infolevelset" ? { level: "pause", asked: true } : {}));
});

/* ================================================================ R17 (K3003) */

test("R17, R29 (T46; K3003): the acts that record their own clock (`aicredentialmint`, `transcribe`, `airunopen`, `airunclose` and the seventeen others whose owner reads `at` as its record's time) never receive a caller's `at`, in the address or the body, so no caller dates its own act; the rest of the body reaches the owner; an op whose `at` is a date the caller states (`milestonereminder`'s day) keeps it (negative control)", async () => {
  const AT = "1999-01-01T00:00:00Z";
  const { w } = callers();
  /* the module's own list of such acts, imported, never hand-typed here (K3268) */
  const { ACT_CLOCK_OPS: ACT_CLOCK } = await import("../../../src/control-plane/index.mjs");
  assert.equal(ACT_CLOCK.length, 21, "the module's list is read whole");
  for (const op of ACT_CLOCK) {
    w.env.calls.length = 0;
    /* each by a caller its row admits: a member's session, else the daemon (the scan's) */
    const spec = OPS[op];
    assert.ok(spec, op);
    const machine = spec.classes && !spec.classes.includes("member");
    const r = await call(w.env, { op, token: machine ? w.env.DAEMON_TOKEN : w.S.founder, method: "POST", params: { at: AT },
                                  body: { at: AT, note: "kept", writes: [], run: "RUN-1", bundleId: "B", extent: {}, text: "t" } });
    const inner = opCalls(w.env).filter((c) => c.route === op);
    assert.equal(inner.length, 1, `${op}: ${r.text.slice(0, 200)}`);
    const [one] = inner;
    assert.ok(one, op);
    assert.equal(Object.hasOwn(one.params, "at"), false, `${op}: no caller's at in the address`);
    assert.equal(one.body && typeof one.body === "object" && Object.hasOwn(one.body, "at"), false, `${op}: no caller's at in the body`);
    assert.equal(at(one.body, "note"), "kept", `${op}: the rest of the body kept`);
  }
  w.env.calls.length = 0;
  await call(w.env, { op: "milestonereminder", token: w.S.ann, method: "POST", body: { milestone: "M-1", at: "2026-11-01" } });
  const [kept] = opCalls(w.env).filter((c) => c.route === "milestonereminder");
  assert.ok(kept);
  assert.equal(at(kept.body, "at"), "2026-11-01", "a stated day is the caller's to state");
});
