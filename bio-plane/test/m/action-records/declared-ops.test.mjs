/* action-records R20 (T51; K4168): each op this module declares in DECLARED_OPS is held true against the op as the door runs it
   (test-support R15): only its requires raise no refusal naming a declared field, a call without each required one is refused
   naming it, and a field outside accepts is dropped or refused naming it. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { declaredOpHolds } from "../../declared-ops.mjs";
import { DECLARED_OPS, actionRecordsOps } from "../../../src/action-records/index.mjs";
import { world, A, ledger, progressionsStandIn } from "./fixture.mjs";
/** @import { DeclaredOp } from "../../../src/action-records/index.mjs" */
/** @import { OpDeclaration, OpFields } from "../../declared-ops.mjs" */
/** @typedef {"actionlawspropose" | "actionscope" | "actionstake" | "actioninquiry"} DeclaredName the ops this module declares */
/**
 * An answer's members these tests read, each by its written-out name; undefined where it has none.
 * @typedef {{ok: unknown, code: unknown, reason: unknown, error: unknown, field: unknown, argument: unknown, detail: unknown}} Read
 */
/** @param {unknown} a @returns {Read} */
const read = (a) => (a && typeof a === "object"
  ? { ok: "ok" in a ? a.ok : undefined, code: "code" in a ? a.code : undefined, reason: "reason" in a ? a.reason : undefined,
      error: "error" in a ? a.error : undefined, field: "field" in a ? a.field : undefined,
      argument: "argument" in a ? a.argument : undefined, detail: "detail" in a ? a.detail : undefined }
  : { ok: undefined, code: undefined, reason: undefined, error: undefined, field: undefined, argument: undefined, detail: undefined });
/** @param {unknown} x @param {unknown} y @returns {unknown} */
const sameCode = (x, y) => { const a = read(x), b = read(y); return x && y && a.ok === b.ok && (a.code ?? a.reason) === (b.code ?? b.reason); };
const IN = "ACTN-2026-0010-in";
/* alice and bob, a project of alice's bob joined, an action in it, and one in no project */
const mkWorld = () => {
  const w = world({ deps: { progressions: progressionsStandIn() } });
  w.member("alice"); w.member("bob");
  const project = w.project("Water testing", "alice");
  w.join(project, "alice", "bob");
  w.action(IN, ledger("sent"), { project });
  w.action(A, ledger("sent"));
  return w;
};
/** One op's declaration as the helper reads it: its fields, copied. @param {DeclaredOp} d @returns {OpDeclaration} */
const declarationOf = (d) => {
  /** @type {(string | string[])[]} */
  const requires = [];
  for (const r of d.fields.requires) requires.push(r);
  return { fields: { accepts: [...d.fields.accepts], requires } };
};

/* a refusal names a field by its code (the table) or, as the default does, by the field as a whole word of its code or detail */
/** @param {unknown} v @returns {string} */
const words = (v) => (v == null ? "" : typeof v === "string" ? v : JSON.stringify(v));
/** @param {{[field: string]: string[]}} codes @param {boolean} [strict] @returns {(answer: unknown, field: string) => boolean} */
const named = (codes, strict = false) => (answer, field) => {
  if (!answer || typeof answer !== "object") return false;
  const a = read(answer);
  if (a.field === field || a.argument === field || (typeof a.field === "string" && a.field.startsWith(field + "."))) return true;
  if ((codes[field] || []).some((c) => a.code === c || a.reason === c || a.error === c)) return true;
  return !strict && new RegExp(`(^|[^\\w])${field}($|[^\\w])`).test([a.code, a.detail].map(words).join(" "));
};
/* the call as the door runs it: the stamps and every field in the address, the fields as the body, the arm asked of a fresh owner */
/** @param {DeclaredName} op @param {{[stamp: string]: string}} [stamps] @returns {(given: OpFields) => Promise<unknown>} */
const mk = (op, stamps = {}) => async (given) => {
  const env = mkWorld();
  const fields = given;
  const q = new URLSearchParams();
  q.set("op", op);
  for (const [k, v] of Object.entries(stamps)) q.set(k, v);
  for (const [k, v] of Object.entries(fields)) q.set(k, typeof v === "string" ? v : JSON.stringify(v));
  const url = new URL("http://x/?" + q);
  return actionRecordsOps(env.make(), url, fields)[op]();
};

test("R20 action-records declares actionlawspropose: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "actionlawspropose", declaration: declarationOf(DECLARED_OPS["actionlawspropose"]), call: mk("actionlawspropose", {"proposer":"member:alice","viewer":"member:alice"}),
    refusedNaming: named({"target":["NO_TARGET"],"laws":["NO_LAWS"]}, true), values: { target: A, laws: [{ level: "state", citation: "Other" }] }, same: sameCode });
});

test("R20 action-records declares actionscope: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "actionscope", declaration: declarationOf(DECLARED_OPS["actionscope"]), call: mk("actionscope", {"author":"member:alice","viewer":"member:alice"}),
    refusedNaming: named({"target":["NO_TARGET"],"confidential":["BAD_SCOPE"],"reason":["SCOPE_NO_REASON"]}, true), values: { target: A, confidential: true, reason: "the clerk asked us to keep it quiet" }, same: sameCode });
});

test("R20 action-records declares actionstake: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "actionstake", declaration: declarationOf(DECLARED_OPS["actionstake"]), call: mk("actionstake", {"author":"member:alice","viewer":"member:alice"}),
    refusedNaming: named({"target":["NO_TARGET"],"stake":["STAKE_MALFORMED"]}, true), values: { target: A, stake: "We are the neighbours of the school" }, same: sameCode });
});

test("R20 action-records declares actioninquiry: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "actioninquiry", declaration: declarationOf(DECLARED_OPS["actioninquiry"]), call: mk("actioninquiry", {"author":"member:bob","viewer":"member:bob"}),
    refusedNaming: named({"action":["NO_TARGET"],"question":["ACTION_INQUIRY_NO_QUESTION"]}, true), values: { action: IN, question: "Why was the water tested only twice?" }, same: sameCode });
});
