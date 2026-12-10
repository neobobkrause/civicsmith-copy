/* money R27 (T51; K4168): each op this module declares in DECLARED_OPS is held true against the op as the door runs it
   (test-support R15): only its requires raise no refusal naming a declared field, a call without each required one is refused
   naming it, and a field outside accepts is dropped or refused naming it. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { declaredOpHolds } from "../../declared-ops.mjs";
import { DECLARED_OPS, moneyOps } from "../../../src/money/index.mjs";
import { seeded, sha, ANN } from "./fixture.mjs";
/** @import { Money } from '../../../src/money/index.mjs' */

/** The ops this file holds to their declarations. @typedef {"recordfact" | "createset" | "include" | "exclude" | "reconcile" | "committedagainstpaid" | "authoritychain"} Op */
/** The fields one call sends. @typedef {Record<string, unknown>} Fields */
/** A seeded world with a set and two facts: what the calls read of it. @typedef {{ m: Money, setId: unknown, f1: unknown, f2: unknown, contract: unknown }} Env */

/** The members of an answer a refusal is read by, each undefined where the answer has none.
 *  @param {unknown} a @returns {{ ok: unknown, code: unknown, reason: unknown, error: unknown, detail: unknown }} */
const fieldsOf = (a) => {
  if ((typeof a !== "object" && typeof a !== "function") || a === null) return { ok: undefined, code: undefined, reason: undefined, error: undefined, detail: undefined };
  return { ok: "ok" in a ? a.ok : undefined, code: "code" in a ? a.code : undefined, reason: "reason" in a ? a.reason : undefined,
    error: "error" in a ? a.error : undefined, detail: "detail" in a ? a.detail : undefined };
};
/** @param {unknown} x @param {unknown} y */
const sameCode = (x, y) => {
  if (!x || !y) return x && y;
  const a = fieldsOf(x), b = fieldsOf(y);
  return a.ok === b.ok && (a.code ?? a.reason) === (b.code ?? b.reason);
};
/* the door's names for the arms they alias */
/** @type {{ recordfact: "moneyrecord", createset: "moneysetcreate", include: "moneysetinclude", exclude: "moneysetexclude", reconcile: "moneyreconcile" }} */
const ARM = { recordfact: "moneyrecord", createset: "moneysetcreate", include: "moneysetinclude", exclude: "moneysetexclude", reconcile: "moneyreconcile" };
/** The door's arm for an op: its alias, or the op itself. @param {Op} op */
const armOf = (op) => (op === "committedagainstpaid" || op === "authoritychain" ? op : ARM[op]);
/* a seeded world with a set and two facts, whose ids stand for the sample ones */
/** @returns {Promise<Env>} */
const mkEnv = async () => {
  const s = seeded();
  const made = s.m.createSet({ purpose: "trail", label: "a set", by: ANN });
  const setId = "set_id" in made ? made.set_id : undefined;
  const f1 = s.rec();
  const f2 = s.rec({ basis: "cash" });
  return { ...s, setId, f1, f2 };
};
/** @param {Fields} fields @param {Env} env @returns {Fields} */
const ids = (fields, env) => { const f = { ...fields }; if ("setId" in f) f.setId = env.setId; if ("factId" in f || "id" in f) { if ("factId" in f) f.factId = env.f1; if ("id" in f) f.id = env.f1; } if ("a" in f) f.a = env.f1; if ("b" in f) f.b = env.f2; if ("contract" in f) f.contract = env.contract; return f; };
/** @param {URL} url @param {Fields} fields @param {Env} env @param {Op} op */
const asDoor = (url, fields, env, op) => moneyOps(env.m, url, { ...fields, by: ANN })[armOf(op)]();

/* a refusal names a field by its code (the table) or, as the default does, by the field as a whole word of its code or detail */
/** @param {unknown} v @returns {string} */
const words = (v) => (v == null ? "" : typeof v === "string" ? v : JSON.stringify(v));
/** @param {Record<string, string[]>} codes @param {boolean} [strict] @returns {(answer: unknown, field: string) => boolean} */
const named = (codes, strict = false) => (answer, field) => {
  if (!answer || typeof answer !== "object") return false;
  const a = fieldsOf(answer);
  if ((codes[field] || []).some((c) => a.code === c || a.reason === c || a.error === c)) return true;
  return !strict && new RegExp(`(^|[^\\w])${field}($|[^\\w])`).test([a.code, a.detail].map(words).join(" "));
};
/* the call as the door runs it: the stamps and every field in the address, the fields as the body, the arm asked of a fresh owner */
/** @param {Op} op @param {Record<string, string>} [stamps] @param {(() => Promise<Env>) | null} [setup]
 *  @param {((url: URL, fields: Fields, env: Env, op: Op) => unknown) | null} [invoke]
 *  @param {((fields: Fields, env: Env) => Fields) | null} [adapt]
 *  @returns {(given: Fields) => Promise<unknown>} */
const mk = (op, stamps = {}, setup = null, invoke = null, adapt = null) => async (given) => {
  const env = setup ? await setup() : await (mkEnv());
  const fields = adapt ? adapt(given, env) : given;
  const q = new URLSearchParams({ op, ...stamps, ...Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)])) });
  const url = new URL("http://x/?" + q);
  return invoke ? await invoke(url, fields, env, op) : await (asDoor(url, fields, env, op));
};

test("R27 money declares recordfact: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "recordfact", declaration: DECLARED_OPS["recordfact"], call: mk("recordfact", {"viewer":"member:ann"}),
    refusedNaming: named({"amount":["NO_AMOUNT"],"as_read":["NO_AS_READ"],"currency":["NO_CURRENCY"],"sign":["NO_SIGN"],"precision":["UNKNOWN_PRECISION"],"kind":["UNKNOWN_MONEY_KIND"],"phase":["UNKNOWN_PHASE"],"basis":["UNKNOWN_BASIS","NO_BASIS"],"period":["NO_PERIOD"],"source":["NO_SOURCE"],"bogus":["UNKNOWN_FIELD"]}, true), values: { amount: "100.00", as_read: "$100.00", currency: "USD", sign: "+", precision: "exact", kind: "expenditure", phase: "adopted", basis: "cash", period: { fiscal: "FY2013-14" }, source: { capture_sha: sha("ledger"), extent: { kind: "pdf-page", page: 3 } } }, outside: ["bogus"], same: sameCode });
});

test("R27 money declares createset: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "createset", declaration: DECLARED_OPS["createset"], call: mk("createset", {"viewer":"member:ann"}),
    refusedNaming: named({"purpose":["UNKNOWN_PURPOSE"],"label":["NO_LABEL"]}, true), values: {"purpose":"trail","label":"a set to read"}, same: sameCode });
});

test("R27 money declares include: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "include", declaration: DECLARED_OPS["include"], call: mk("include", {"viewer":"member:ann"}, null, null, (fields, env) => (ids(fields, env))),
    refusedNaming: named({"setId":["NO_SUCH_SET"],"factId":["NO_SUCH_FACT"],"reason":["NO_REASON"]}, true), values: {"reason":"it belongs to the trail"}, same: sameCode });
});

test("R27 money declares exclude: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "exclude", declaration: DECLARED_OPS["exclude"], call: mk("exclude", {"viewer":"member:ann"}, null, null, (fields, env) => (ids(fields, env))),
    refusedNaming: named({"setId":["NO_SUCH_SET"],"factId":["NO_SUCH_FACT"],"reason":["NO_REASON"]}, true), values: {"reason":"it does not belong"}, same: sameCode });
});

test("R27 money declares reconcile: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "reconcile", declaration: DECLARED_OPS["reconcile"], call: mk("reconcile", {"viewer":"member:ann"}, null, null, (fields, env) => (ids(fields, env))),
    refusedNaming: named({"a":["NO_SUCH_FACT","NO_FACTS"],"b":["NO_SUCH_FACT","NO_FACTS"]}, true), same: sameCode });
});

test("R27 money declares committedagainstpaid: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "committedagainstpaid", declaration: DECLARED_OPS["committedagainstpaid"], call: mk("committedagainstpaid", {"viewer":"member:ann"}, null, null, (fields, env) => (ids(fields, env))),
    refusedNaming: named({"contract":["NO_ENTITY"]}, true), same: sameCode });
});

test("R27 money declares authoritychain: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "authoritychain", declaration: DECLARED_OPS["authoritychain"], call: mk("authoritychain", {"viewer":"member:ann"}, null, null, (fields, env) => (ids(fields, env))),
    refusedNaming: named({"id":["NO_FACT"]}, true), same: sameCode });
});
