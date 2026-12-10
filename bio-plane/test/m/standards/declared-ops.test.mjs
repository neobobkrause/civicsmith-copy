/* standards R62 (T51; K4168): each op this module declares in DECLARED_OPS is held true against the op as the door runs it
   (test-support R15): only its requires raise no refusal naming a declared field, a call without each required one is refused
   naming it, and a field outside accepts is dropped or refused naming it. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { declaredOpHolds } from "../../declared-ops.mjs";
import { DECLARED_OPS, standardsOps } from "../../../src/standards/index.mjs";
import { seeded, V, REASON } from "./fixture.mjs";
/** @import { OpFields, OpDeclaration } from "../../declared-ops.mjs" */
/** @import { Standards, StandardDeclared } from "../../../src/standards/index.mjs" */
/** An answer of this module's ops, read member by member. @typedef {{readonly [field: string]: unknown}} Answer */
/** The ops these tests run. @typedef {"standardinforce" | "standarddeclare" | "standardadopt" | "lawrelate" | "courtlink"} Op */
/** The world the calls run in, with the ids the sample fields stand for.
 *  @typedef {{s: Standards, at: string, bt: string, ct: string, a: string, b: string, court: string, proposal: string}} Env */
/** The instance the world built: `seeded()` always builds it. @param {{s: Standards | null}} w @returns {Standards} */
const built = (w) => w.s ?? assert.fail("seeded() builds the instance");
/** A declared standard's id; a refusal fails the test, as reading its id would. @param {StandardDeclared} r @returns {string} */
const idOf = (r) => (r.ok ? r.id : assert.fail(`standardDeclare answers: ${JSON.stringify(r).slice(0, 300)}`));
/** One op's `DECLARED_OPS` entry, its fields copied as test-support's declaration reads them. @param {Op} op @returns {OpDeclaration} */
const declarationOf = (op) => {
  const f = DECLARED_OPS[op].fields;
  return { fields: { accepts: [...f.accepts], requires: [...f.requires] } };
};
/** @param {unknown} v @returns {v is Answer} */
const isAnswer = (v) => typeof v === "object" && v !== null;
/** @param {unknown} x @param {unknown} y */
const sameCode = (x, y) => isAnswer(x) && isAnswer(y) && x.ok === y.ok && (x.code ?? x.reason) === (y.code ?? y.reason);
/* a world with two ordinances, a court decision and a proposal; the ids stand for the sample ones */
/** @returns {Promise<Env>} */
const mkEnv = async () => {
  const w = seeded();
  const at = w.passage().contentId, bt = w.passage().contentId, ct = w.passage().contentId;
  const a = idOf(w.declare({ cite: "PEBL § 10", text: [at] }));
  const b = idOf(w.declare({ cite: "PEBL § 20", text: [bt] }));
  const court = idOf(w.declare({ cite: "Doe v. Roe", kind: "court", issuer: "Supreme Court", text: [ct] }));
  const proposed = built(w).standardPropose({ cite: "PEBL § 77", kind: "ordinance", issuer: "Port Ellery Selectboard", why: "the team holds the town to it", proposer: V("carol"), viewer: V("carol") });
  if (!proposed.ok) return assert.fail(`standardPropose answers: ${JSON.stringify(proposed).slice(0, 300)}`);
  const proposal = proposed.proposal.id;
  return Object.assign(w, { at, bt, ct, a, b, court, proposal });
};
/** @param {OpFields} f @param {OpFields} m */
const swap = (f, m) => {
  /** @type {OpFields} */
  const out = {};
  for (const [k, v] of Object.entries(f)) out[k] = k in m ? m[k] : v;
  return out;
};

/* a refusal names a field by its code (the table; an entry {code, end} also needs the answer to carry that end) or, as the default does, by the field as a whole word of its code or detail */
/** @param {unknown} v @returns {string} */
const words = (v) => (v == null ? "" : typeof v === "string" ? v : JSON.stringify(v));
/** @param {{[field: string]: (string | {readonly [member: string]: string})[]}} codes @param {boolean} [strict] */
const named = (codes, strict = false) => /** @param {unknown} answer @param {string} field */ (answer, field) => {
  if (!isAnswer(answer)) return false;
  const hit = /** @param {string | {readonly [member: string]: string}} c */ (c) => (typeof c === "string" ? answer.code === c || answer.reason === c || answer.error === c
    : (answer.code === c.code || answer.reason === c.code) && Object.entries(c).every(([k, v]) => k === "code" || answer[k] === v));
  if ((codes[field] || []).some(hit)) return true;
  return !strict && new RegExp(`(^|[^\\w])${field}($|[^\\w])`).test([answer.code, answer.detail].map(words).join(" "));
};
/* the call as the door runs it: the stamps and every field in the address, the fields as the body, the arm asked of a fresh owner */
/** @param {Op} op @param {{[stamp: string]: string}} [stamps] @param {(() => Promise<Env>) | null} [setup]
 *  @param {((url: URL, fields: OpFields, env: Env, op: Op) => unknown) | null} [invoke] @param {((given: OpFields, env: Env) => OpFields) | null} [adapt] */
const mk = (op, stamps = {}, setup = null, invoke = null, adapt = null) => /** @param {OpFields} given */ async (given) => {
  const env = setup ? await setup() : await (mkEnv());
  const fields = adapt ? adapt(given, env) : given;
  /** @type {{[field: string]: string}} */
  const head = {};
  head.op = op;
  for (const [k, v] of Object.entries(stamps)) head[k] = v;
  const q = new URLSearchParams({ ...head, ...Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, typeof v === "string" ? v : JSON.stringify(v)])) });
  const url = new URL("http://x/?" + q);
  return invoke ? await invoke(url, fields, env, op) : await (standardsOps(env.s, url, op === "standardinforce" ? fields : { ...fields, author: V("bob") })[op]());
};

test("R61 standards declares standardinforce: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "standardinforce", declaration: declarationOf("standardinforce"), call: mk("standardinforce", {"viewer":"member:bob"}),
    refusedNaming: named({"id":["STANDARD_NO_ID"],"date":["STANDARD_DATE_INVALID"]}, true), values: {"date":"2026-08-01"}, same: sameCode });
});

test("R62 standards declares standarddeclare: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "standarddeclare", declaration: declarationOf("standarddeclare"), call: mk("standarddeclare", {"viewer":"member:bob"}),
    refusedNaming: named({"cite":["STANDARD_NO_CITE"],"kind":["STANDARD_KIND_UNKNOWN"],"issuer":["STANDARD_NO_ISSUER"],"reason":["STANDARD_NO_REASON"],"bogus":["STANDARD_FIELD_UNKNOWN"]}, true), values: { cite: "PEBL § 30", kind: "ordinance", issuer: "Port Ellery Selectboard", reason: REASON }, outside: ["bogus"], same: sameCode });
});

test("R62 standards declares standardadopt: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "standardadopt", declaration: declarationOf("standardadopt"), call: mk("standardadopt", {"viewer":"member:bob"}, null, null, (fields, env) => (swap(fields, { proposal: env.proposal }))),
    refusedNaming: named({"proposal":["STANDARD_NO_SUCH_PROPOSAL"],"bogus":["STANDARD_FIELD_UNKNOWN"]}, true), outside: ["bogus"], same: sameCode });
});

test("R62 standards declares lawrelate: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "lawrelate", declaration: declarationOf("lawrelate"), call: mk("lawrelate", {"viewer":"member:bob"}, null, null, (fields, env) => (swap(fields, { from: env.a, to: env.b, citation: env.at }))),
    refusedNaming: named({"type":["LAW_RELATION_UNKNOWN"],"from":[{"code":"NO_SUCH_STANDARD","end":"from"}],"to":[{"code":"NO_SUCH_STANDARD","end":"to"}],"citation":["LAW_RELATION_NO_CITATION"],"reason":["STANDARD_NO_REASON"],"bogus":["STANDARD_FIELD_UNKNOWN"]}, true), values: { type: "refers_to", reason: REASON }, outside: ["bogus"], same: sameCode });
});

test("R62 standards declares courtlink: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "courtlink", declaration: declarationOf("courtlink"), call: mk("courtlink", {"viewer":"member:bob"}, null, null, (fields, env) => (swap(fields, { from: env.court, to: env.a, citation: env.ct }))),
    refusedNaming: named({"type":["LAW_RELATION_UNKNOWN"],"from":[{"code":"NO_SUCH_STANDARD","end":"from"}],"to":[{"code":"NO_SUCH_STANDARD","end":"to"}],"citation":["LAW_RELATION_NO_CITATION"],"reason":["STANDARD_NO_REASON"],"bogus":["STANDARD_FIELD_UNKNOWN"]}, true), values: { type: "interprets", reason: REASON }, outside: ["bogus"], same: sameCode });
});
