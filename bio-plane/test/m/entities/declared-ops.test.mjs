/* entities R62 (T51; K4168): each op this module declares in DECLARED_OPS is held true against the op as the door runs it
   (test-support R15): only its requires raise no refusal naming a declared field, a call without each required one is refused
   naming it, and a field outside accepts is dropped or refused naming it. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { declaredOpHolds } from "../../declared-ops.mjs";
import { DECLARED_OPS, entitiesOps } from "../../../src/entities/index.mjs";
import { world, sha } from "./fixture.mjs";
import { RELATION_KINDS } from "../../../src/entities/index.mjs";
/** @import { Entities, EntitiesOps, OpsUrl, DeclaredOp } from "../../../src/entities/index.mjs" */
/** @import { OpDeclaration } from "../../declared-ops.mjs" */
/** One op's declaration as the helper reads it: the fields it accepts and requires, the lists as declared.
 *  @param {DeclaredOp} d @returns {OpDeclaration} */
const declarationOf = (d) => {
  /** @type {{accepts?: string[], requires?: (string | string[])[]}} */
  const fields = { accepts: d.fields.accepts, requires: d.fields.requires };
  return { fields };
};
/**
 * An op's answer as these helpers read it: an object whose `ok`, `code`, `reason`, `error` and `detail` are read when
 * present.
 * @typedef {{readonly ok?: unknown, readonly code?: unknown, readonly reason?: unknown, readonly error?: unknown,
 *            readonly detail?: unknown}} OpAnswer
 */
/** the world the calls run in: the registry and its two subjects @typedef {{e: Entities, a: string | undefined, b: string | undefined}} Env */
/** an answer's members as these helpers read them; a value that is no object has none @param {unknown} v @returns {OpAnswer} */
const asAnswer = (v) => (v && typeof v === "object" ? v : {});
/* a registry holding two subjects, the first with one alias */
/** @returns {Promise<Env>} */
const mkWorld = async () => {
  const w = world();
  const a = w.e.createEntity({ note: "a subject the test registers", kind: "office", label: "Harbour Office", aliases: ["ho:1"], declaredBy: "member:ann" });
  const b = w.e.createEntity({ note: "a subject the test registers", kind: "body", label: "Port Board", declaredBy: "member:ann" });
  assert.equal(a.ok && b.ok, true, JSON.stringify([a, b]));
  if (!a.ok || !b.ok) throw new Error("unreachable: asserted above");
  return { ...w, a: a.entity_id, b: b.entity_id };
};
/** @param {unknown} x @param {unknown} y */
const sameCode = (x, y) => { const p = asAnswer(x), r = asAnswer(y); return x && y && p.ok === r.ok && (p.code ?? p.reason) === (r.code ?? r.reason); };
/** @param {Record<string, unknown>} fields @param {Env} env */
const seeded = (fields, env) => { const f = { ...fields }; for (const k of ["entityId", "fromEntity"]) if (k in f) f[k] = env.a; if ("toEntity" in f) f.toEntity = env.b; return f; };

/* a refusal names a field by its code (the table) or, as the default does, by the field as a whole word of its code or detail */
/** @param {unknown} v */
const words = (v) => (v == null ? "" : typeof v === "string" ? v : JSON.stringify(v));
/** @param {Record<string, string[]>} codes @param {boolean} [strict] */
const named = (codes, strict = false) =>
  /** @param {unknown} given @param {string} field */
  (given, field) => {
  if (!given || typeof given !== "object") return false;
  const answer = asAnswer(given);
  if ((codes[field] || []).some((c) => answer.code === c || answer.reason === c || answer.error === c)) return true;
  return !strict && new RegExp(`(^|[^\\w])${field}($|[^\\w])`).test([answer.code, answer.detail].map(words).join(" "));
};
/* the call as the door runs it: the stamps and every field in the address, the fields as the body, the arm asked of a fresh owner */
/**
 * @param {keyof EntitiesOps} op
 * @param {Record<string, string>} [stamps]
 * @param {(() => Promise<Env>) | null} [setup]
 * @param {((url: URL, fields: Record<string, unknown>, env: Env, op: string) => unknown) | null} [invoke]
 * @param {((given: Record<string, unknown>, env: Env) => Record<string, unknown>) | null} [adapt]
 */
const mk = (op, stamps = {}, setup = null, invoke = null, adapt = null) =>
  /** @param {Record<string, unknown>} given */
  async (given) => {
  const env = setup ? await setup() : await (mkWorld());
  const fields = adapt ? adapt(given, env) : given;
  const q = new URLSearchParams({ op, ...stamps, ...Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)])) });
  const url = new URL("http://x/?" + q);
  const params = url.searchParams;
  /** @type {OpsUrl} the request's query, as the arms read it */
  const asked = { searchParams: { get: (name) => params.get(name) } };
  return invoke ? await invoke(url, fields, env, op) : await (entitiesOps(env.e, asked, fields)[op]());
};

test("R62 entities declares entitycreate: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "entitycreate", declaration: declarationOf(DECLARED_OPS["entitycreate"]), call: mk("entitycreate", {}),
    refusedNaming: named({"kind":["NO_KIND"],"label":["ENTITY_NO_LABEL"],"note":["ENTITY_NO_NOTE"]}, true), values: {"kind":"office","label":"Clerk's Office","note":"the clerk's office"}, same: sameCode });
});

test("R62 entities declares entityalias: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "entityalias", declaration: declarationOf(DECLARED_OPS["entityalias"]), call: mk("entityalias", {}, null, null, (fields, env) => (seeded(fields, env))),
    refusedNaming: named({"entityId":["NO_ENTITY"],"alias":["NO_ALIAS"]}, true), values: {"alias":"ho:2"}, same: sameCode });
});

test("R62 entities declares aliaswithdraw: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "aliaswithdraw", declaration: declarationOf(DECLARED_OPS["aliaswithdraw"]), call: mk("aliaswithdraw", {}, null, null, (fields, env) => (seeded(fields, env))),
    refusedNaming: named({"entityId":["NO_ENTITY"],"alias":["NO_SUCH_ALIAS"],"reason":["NO_REASON"]}, true), values: {"alias":"ho:1","reason":"the name was wrong"}, same: sameCode });
});

test("R62 entities declares relationdeclare: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "relationdeclare", declaration: declarationOf(DECLARED_OPS["relationdeclare"]), call: mk("relationdeclare", {}, null, null, (fields, env) => (seeded(fields, env))),
    refusedNaming: named({"fromEntity":["NO_ENDS"],"toEntity":["NO_ENDS"],"relation":["UNKNOWN_RELATION"],"justification":["NO_JUSTIFICATION"],"citation":["NO_CITATION"]}, true), values: { relation: RELATION_KINDS[0], justification: "the board oversees the office", citation: "ordinance 12" }, same: sameCode });
});

test("R62 entities declares resolve: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "resolve", declaration: declarationOf(DECLARED_OPS["resolve"]), call: mk("resolve", {}),
    refusedNaming: named({"captureSha":["NO_SHA"],"items":["NO_SHA"]}, true), values: { captureSha: sha("c") }, same: sameCode });
});

test("R62 entities declares resolvetestify: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "resolvetestify", declaration: declarationOf(DECLARED_OPS["resolvetestify"]), call: mk("resolvetestify", {}, null, null, (fields, env) => (seeded(fields, env))),
    refusedNaming: named({"captureSha":["NO_SHA"],"entityId":["NO_ENTITY"],"basis":["NO_BASIS"]}, true), values: { captureSha: sha("c"), basis: "I saw it" }, same: sameCode });
});

test("R62 entities declares resolutiondefect: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "resolutiondefect", declaration: declarationOf(DECLARED_OPS["resolutiondefect"]), call: mk("resolutiondefect", {}),
    refusedNaming: named({"captureSha":["NO_SHA"],"ref":["NO_REF"],"entityId":["NO_ENTITY"],"reason":["NO_REASON"]}, true), same: sameCode });
});

test("R62 entities declares entitybyalias: a read with no required field, its accepts is alias, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "entitybyalias", declaration: declarationOf(DECLARED_OPS["entitybyalias"]), call: mk("entitybyalias", {}),
    values: { alias: "ho:1" }, same: sameCode });
});

test("R62 entities declares resolutions: a read whose one required field is sha256 (refused NO_SHA without it), its accepts are sha256 and limit, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "resolutions", declaration: declarationOf(DECLARED_OPS["resolutions"]), call: mk("resolutions", {}),
    refusedNaming: named({"sha256":["NO_SHA"]}, true), values: { sha256: sha("c") }, same: sameCode });
});
