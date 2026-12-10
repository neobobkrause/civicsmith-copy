/* workbooks R19 (T51; K4168): each op this module declares in DECLARED_OPS is held true against the op as the door runs it
   (test-support R15): only its requires raise no refusal naming a declared field, a call without each required one is refused
   naming it, and a field outside accepts is dropped or refused naming it. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { declaredOpHolds } from "../../declared-ops.mjs";
import { DECLARED_OPS, workbooksOps } from "../../../src/workbooks/ops.mjs";
import { seeded, BASIC, V } from "./fixture.mjs";
/** @import { Workbooks } from "../../../src/workbooks/index.mjs" */
/** @import { DeclaredOp } from "../../../src/workbooks/ops.mjs" */
/** @import { OpFields, OpDeclaration } from "../../declared-ops.mjs" */
/** An op this module declares. @typedef {"addworkbook" | "bind" | "recordcheck"} DeclaredName */
/** The world a call runs in: bob's workbook, its capture and project, a second capture and a table. @typedef {{wb: Workbooks, cap: unknown, cap2: unknown, P: unknown, t: unknown}} Env */
/** An answer read member by member. @typedef {{readonly [member: string]: unknown}} Rec */
/** @param {unknown} v @returns {v is Rec} */
const isRec = (v) => typeof v === "object" && v !== null;

/** @param {unknown} x @param {unknown} y */
const sameCode = (x, y) => isRec(x) && isRec(y) && x.ok === y.ok && (x.code ?? x.reason) === (y.code ?? y.reason);
/* the common world: bob's workbook of one capture in project P, a second capture to add, and a table to bind to */
/** @returns {Promise<Env>} */
const mkBook = async () => { const w = await seeded(); const cap2 = w.capture(BASIC()).capSha; const t = await w.table([["amount", "number"]], [["300"]]); return { wb: w.wb, cap: w.cap, cap2, P: w.P, t }; };
/* the real capture, project and input stand for the ones the call names; the control plane stamps its member into the body as `by` */
/** @param {string} by @returns {(fields: OpFields, env: Env) => OpFields} */
const real = (by) => (fields, env) => {
  /** @type {OpFields} */
  const out = {};
  for (const [k, v] of Object.entries(fields)) out[k] = v;
  out.by = by;
  if ("captureSha" in fields) out.captureSha = env.cap;
  if ("project" in fields) out.project = env.P;
  if ("input" in fields) out.input = { table: env.t, range: "A1" };
  return out;
};
/** The arm the door runs for each declared op. @type {{readonly addworkbook: "workbookadd", readonly bind: "workbookbind", readonly recordcheck: "workbooksecondcheck"}} */
const ARMS = { addworkbook: "workbookadd", bind: "workbookbind", recordcheck: "workbooksecondcheck" };
/** @param {DeclaredName} op */
const arm = (op) => ARMS[op];
/* the declaration as the helper reads it: its fields, each list its own */
/** @param {DeclaredOp} d @returns {OpDeclaration} */
const declarationOf = (d) => ({ fields: { accepts: [...d.fields.accepts], requires: [...d.fields.requires] } });

/* a refusal names a field by its code (the table) or, as the default does, by the field as a whole word of its code or detail */
/** @param {unknown} v @returns {string} */
const words = (v) => (v == null ? "" : typeof v === "string" ? v : JSON.stringify(v));
/** @param {{[field: string]: string[]}} codes @param {boolean} [strict] @returns {(answer: unknown, field: string) => boolean} */
const named = (codes, strict = false) => (answer, field) => {
  if (!isRec(answer)) return false;
  if ((codes[field] || []).some((c) => answer.code === c || answer.reason === c || answer.error === c)) return true;
  return !strict && new RegExp(`(^|[^\\w])${field}($|[^\\w])`).test([answer.code, answer.detail].map(words).join(" "));
};
/* the call as the door runs it: the stamps and every field in the address, the fields as the body, the arm asked of a fresh owner */
/** @param {DeclaredName} op @param {{[stamp: string]: string}} [stamps] @param {(() => Promise<Env>) | null} [setup]
 *  @param {((url: URL, fields: OpFields, env: Env, op: DeclaredName) => unknown) | null} [invoke] @param {((given: OpFields, env: Env) => OpFields) | null} [adapt]
 *  @returns {(given: OpFields) => Promise<unknown>} */
const mk = (op, stamps = {}, setup = null, invoke = null, adapt = null) => async (given) => {
  const env = setup ? await setup() : await (mkBook());
  const fields = adapt ? adapt(given, env) : given;
  /** @type {{[param: string]: string}} */
  const params = { op };
  for (const [k, v] of Object.entries(stamps)) params[k] = v;
  for (const [k, v] of Object.entries(fields)) params[k] = typeof v === "string" ? v : JSON.stringify(v);
  const q = new URLSearchParams(params);
  const url = new URL("http://x/?" + q);
  return invoke ? await invoke(url, fields, env, op) : await (workbooksOps(env.wb, url, fields)[arm(op)]());
};

test("R19 workbooks declares addworkbook: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "addworkbook", declaration: declarationOf(DECLARED_OPS["addworkbook"]), call: mk("addworkbook", {}, null, null, (fields, env) => { const out = real(V("bob"))(fields, env); if ("captureSha" in fields) out.captureSha = env.cap2; return out; }),
    refusedNaming: named({"captureSha":["NO_SHA"],"question":["NO_QUESTION"],"period":["NO_PERIOD"],"project":["NO_PROJECT"]}, true), same: sameCode });
});

test("R19 workbooks declares bind: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "bind", declaration: declarationOf(DECLARED_OPS["bind"]), call: mk("bind", {}, null, null, (fields, env) => (real(V("bob"))(fields, env))),
    refusedNaming: named({"captureSha":["NO_SUCH_WORKBOOK"],"project":["NO_SUCH_WORKBOOK"],"range":["BAD_RANGE"],"input":["NO_SUCH_INPUT"]}, true), values: {"range":"Model!B3"}, same: sameCode });
});

test("R19 workbooks declares recordcheck: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "recordcheck", declaration: declarationOf(DECLARED_OPS["recordcheck"]), call: mk("recordcheck", {}, null, null, (fields, env) => (real(V("carol"))(fields, env))),
    refusedNaming: named({"captureSha":["NO_SUCH_WORKBOOK"],"project":["NO_SUCH_WORKBOOK"],"outcome":["UNKNOWN_OUTCOME"]}, true), values: {"outcome":"agrees"}, same: sameCode });
});
