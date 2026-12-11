/* ai-accounts R36 (T51; K4168): each op this module declares in DECLARED_OPS is held true against the op as the door runs it
   (test-support R15): only its requires raise no refusal naming a declared field, a call without each required one is refused
   naming it, and a field outside accepts is dropped or refused naming it. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { declaredOpHolds } from "../../declared-ops.mjs";
import { DECLARED_OPS, aiAccountsOps } from "../../../src/ai-accounts/index.mjs";
import { world } from "./fixture.mjs";
import { ACCOUNT_KINDS } from "../../../src/ai-accounts/index.mjs";
/** @import { World } from "./fixture.mjs" */
/** @import { AccountOps } from "../../../src/ai-accounts/index.mjs" */
/**
 * The fields of a call, by name, as the test gives them.
 * @typedef {{[field: string]: unknown}} Fields
 */
/* a group of active members (ann, bob) with the founder as its administrator */
const mkWorld = async () => { const w = await world().group("ann", "bob"); w.project("PROJ", "ann"); return w; };
/* test-support's `declaredOpHolds` (its R15) states `refusedNaming` and `same` as taking `unknown`, so these read each
   answer's fields from an unknown by `in`, as any decode of an unknown value does (R2/R3); the answers are this module's
   own op replies. */
/** @param {unknown} v @returns {[unknown, unknown]} the answer's `ok` and its code (else its reason) */
const verdict = (v) => (typeof v === "object" && v !== null
  ? ["ok" in v ? v.ok : undefined, ("code" in v ? v.code : undefined) ?? ("reason" in v ? v.reason : undefined)]
  : [undefined, undefined]);
/* two answers agree when both are done or both refused for the same reason, whatever the instants and secrets in them */
/** @param {unknown} x @param {unknown} y */
const sameCode = (x, y) => { const vx = verdict(x), vy = verdict(y); return !!x && !!y && vx[0] === vy[0] && vx[1] === vy[1]; };
/** @param {URL} url @param {Fields} fields @param {World} env @param {keyof AccountOps} op */
const asMember = (url, fields, env, op) => aiAccountsOps(env.a, url, { ...fields, member: "ann" }, {})[op]();

/* a refusal names a field by one of its codes (code, reason, error or refused), from the table; else, when no code is
   listed and not strict, by the field as a whole word of the answer's code or detail */
/** @param {unknown} v */
const words = (v) => (v == null ? "" : typeof v === "string" ? v : JSON.stringify(v));
/** @param {{[field: string]: string[]}} codes @param {boolean} [strict] */
const named = (codes, strict = false) => (/** @type {unknown} */ answer, /** @type {string} */ field) => {
  if (!answer || typeof answer !== "object") return false;
  const is = (/** @type {string} */ c) => ("code" in answer && answer.code === c) || ("reason" in answer && answer.reason === c)
    || ("error" in answer && answer.error === c) || ("refused" in answer && answer.refused === c);
  if ((codes[field] || []).some(is)) return true;
  const code = "code" in answer ? answer.code : undefined, detail = "detail" in answer ? answer.detail : undefined;
  return !strict && new RegExp(`(^|[^\\w])${field}($|[^\\w])`).test([code, detail].map(words).join(" "));
};
/* the call as the door runs it: the stamps and every field in the address, the fields as the body, the arm asked of a fresh owner */
/**
 * @param {keyof AccountOps} op
 * @param {{[k: string]: string}} [stamps]
 * @param {(() => Promise<World>) | null} [setup]
 * @param {((url: URL, fields: Fields, env: World, op: keyof AccountOps) => unknown) | null} [invoke]
 * @param {((given: Fields, env: World) => Fields) | null} [adapt]
 */
const mk = (op, stamps = {}, setup = null, invoke = null, adapt = null) => async (/** @type {Fields} */ given) => {
  const env = setup ? await setup() : await (mkWorld());
  const fields = adapt ? adapt(given, env) : given;
  const q = new URLSearchParams({ op, ...stamps, ...Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)])) });
  const url = new URL("http://x/?" + q);
  return invoke ? await invoke(url, fields, env, op) : await (aiAccountsOps(env.a, url, fields, {})[op]());
};

test("R35 ai-accounts declares subscriptiondisconnect: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "subscriptiondisconnect", declaration: DECLARED_OPS["subscriptiondisconnect"] ?? null, call: mk("subscriptiondisconnect", {"by":"ann","viewer":"member:ann"}),
    refusedNaming: named({}), same: sameCode });
});

test("R35 ai-accounts declares groupkeynoticeseen: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "groupkeynoticeseen", declaration: DECLARED_OPS["groupkeynoticeseen"] ?? null, call: mk("groupkeynoticeseen", {"by":"ann","viewer":"member:ann"}),
    refusedNaming: named({}), same: sameCode });
});

test("R35 ai-accounts declares groupkeyremove: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "groupkeyremove", declaration: DECLARED_OPS["groupkeyremove"] ?? null, call: mk("groupkeyremove", {"by":"admin","viewer":"admin"}),
    refusedNaming: named({}), same: sameCode });
});

test("R35 ai-accounts declares groupkeyswitch: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "groupkeyswitch", declaration: DECLARED_OPS["groupkeyswitch"] ?? null, call: mk("groupkeyswitch", {"by":"admin","viewer":"admin"}),
    refusedNaming: named({}), same: sameCode });
});

test("R35 ai-accounts declares groupkeyset: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "groupkeyset", declaration: DECLARED_OPS["groupkeyset"] ?? null, call: mk("groupkeyset", {"by":"admin","viewer":"admin"}),
    refusedNaming: named({"key":["NO_SECRET"]}, true), same: sameCode });
});

test("R35 ai-accounts declares accountreferenceset: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "accountreferenceset", declaration: DECLARED_OPS["accountreferenceset"] ?? null, call: mk("accountreferenceset", {"by":"ann","viewer":"member:ann"}, null, (url, fields, env, op) => (asMember(url, fields, env, op))),
    refusedNaming: named({"kind":["UNKNOWN_ACCOUNT_KIND"],"secret":["NO_SECRET"]}, true), values: { kind: ACCOUNT_KINDS[0] }, same: sameCode });
});

test("R35 ai-accounts declares accountreferenceremove: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "accountreferenceremove", declaration: DECLARED_OPS["accountreferenceremove"] ?? null, call: mk("accountreferenceremove", {"by":"ann","viewer":"member:ann"}, null, (url, fields, env, op) => (asMember(url, fields, env, op))),
    refusedNaming: named({}), same: sameCode });
});

test("R36 ai-accounts declares projectkeyset: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "projectkeyset", declaration: DECLARED_OPS["projectkeyset"] ?? null, call: mk("projectkeyset", {"by":"ann","viewer":"member:ann"}),
    refusedNaming: named({"project":["NO_SUCH_PROJECT"],"key":["NO_SECRET"]}, true), values: {"project":"PROJ"}, same: sameCode });
});

test("R36 ai-accounts declares projectsigninset: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "projectsigninset", declaration: DECLARED_OPS["projectsigninset"] ?? null, call: mk("projectsigninset", {"by":"ann","viewer":"member:ann"}),
    refusedNaming: named({"project":["NO_SUCH_PROJECT"]}, true), values: {"project":"PROJ"}, same: sameCode });
});

test("R36 ai-accounts declares projectaccountremove: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "projectaccountremove", declaration: DECLARED_OPS["projectaccountremove"] ?? null, call: mk("projectaccountremove", {"by":"ann","viewer":"member:ann"}),
    refusedNaming: named({"project":["NO_SUCH_PROJECT"]}, true), values: {"project":"PROJ"}, same: sameCode });
});

test("R36 ai-accounts declares projectaccountswitch: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "projectaccountswitch", declaration: DECLARED_OPS["projectaccountswitch"] ?? null, call: mk("projectaccountswitch", {"by":"ann","viewer":"member:ann"}),
    refusedNaming: named({"project":["NO_SUCH_PROJECT"]}, true), values: {"project":"PROJ"}, same: sameCode });
});

test("R36 ai-accounts declares projectaikeepaway: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "projectaikeepaway", declaration: DECLARED_OPS["projectaikeepaway"] ?? null, call: mk("projectaikeepaway", {"by":"ann","viewer":"member:ann"}),
    refusedNaming: named({"project":["NO_SUCH_PROJECT"]}, true), values: {"project":"PROJ"}, same: sameCode });
});

test("R36 ai-accounts declares projectkeynoticeseen: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "projectkeynoticeseen", declaration: DECLARED_OPS["projectkeynoticeseen"] ?? null, call: mk("projectkeynoticeseen", {"by":"ann","viewer":"member:ann"}),
    refusedNaming: named({"project":["NO_SUCH_PROJECT"]}, true), values: {"project":"PROJ"}, same: sameCode });
});

test("R36 ai-accounts declares aikeepaway: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "aikeepaway", declaration: DECLARED_OPS["aikeepaway"] ?? null, call: mk("aikeepaway", {"by":"ann","viewer":"member:ann"}),
    refusedNaming: named({}, true), same: sameCode });
});

test("R37 ai-accounts declares accountusesset: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "accountusesset", declaration: DECLARED_OPS["accountusesset"] ?? null, call: mk("accountusesset", {"by":"ann","viewer":"member:ann"}),
    refusedNaming: named({}), values: { owner: "member:ann", switch: "ask", on: true }, same: sameCode });
});
