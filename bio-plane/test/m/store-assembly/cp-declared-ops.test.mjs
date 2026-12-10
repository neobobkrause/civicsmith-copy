/* store-assembly's copy of control-plane's declared-ops.test.mjs. R85 (T51; K4206, K4210; op-declarations R80, op-grades R49): each op this module declares in OWNER_MAP_DECLARED_OPS is held true
   against the op as the door runs it (test-support R15): only its requires raise no refusal naming a declared field, a call without
   each required one is refused naming it, and a field outside accepts is dropped or refused naming it. The owner map is driven
   with real neighbours (capture, case-account, action-clocks, their fixtures). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { declaredOpHolds } from "../../declared-ops.mjs";
import { OWNER_MAP_DECLARED_OPS as DECLARED_OPS, ownerOps } from "../../../src/store-assembly/owner-ops.mjs";
import { OPS, OP_STAMPS, NEEDS } from "../../../src/op-declarations/index.mjs";
import { fresh } from "../capture/fixture.mjs";
import { world as caseWorld, V as CV } from "../case-account/fixture.mjs";
import { world as clockWorld, MACHINE, CLK } from "../action-clocks/fixture.mjs";
/** @import { OwnerGetters } from "../../../src/store-assembly/owner-ops.mjs" */
/** @import { DeclaredOp } from "../../../src/store-assembly/declared.mjs" */
/** @import { OpDeclaration, OpFields } from "../../declared-ops.mjs" */

/** The members of an answer these tests compare, each absent where the answer has none.
 *  @typedef {{ok?: unknown, code?: unknown, reason?: unknown, argument?: unknown, field?: unknown}} AnswerMembers */
/** An answer's members as a member read finds them: an object's, and none of anything else (a primitive or a function
 *  has none of these members). @param {unknown} answer @returns {AnswerMembers} */
const membersOf = (answer) => (answer !== null && typeof answer === "object" ? answer : {});
/* a refusal names a field by its code (the table) or by the field itself (`argument`, `field`), never by a sentence */
/** @param {{readonly [field: string]: readonly string[]}} codes @returns {(answer: unknown, field: string) => boolean} */
const named = (codes) => (answer, field) => {
  if (!answer || typeof answer !== "object") return false;
  const a = membersOf(answer);
  if (a.argument === field || a.field === field) return true;
  /** @type {readonly unknown[]} */
  const known = codes[field] ?? [];
  return known.includes(a.code ?? a.reason);
};
/** @param {unknown} x @param {unknown} y @returns {unknown} */
const sameCode = (x, y) => {
  if (!x || !y) return x && y;
  const a = membersOf(x), b = membersOf(y);
  return a.ok === b.ok && (a.code ?? a.reason) === (b.code ?? b.reason);
};
const BYTES = new TextEncoder().encode("a page of notes");
/** @param {string} op @param {{readonly [field: string]: unknown}} query @returns {URL} */
const url = (op, query) => {
  const u = new URL(`http://do/${op}`);
  for (const [k, v] of Object.entries(query)) if (v !== undefined) u.searchParams.set(k, `${v}`);   /* as the address writes it */
  return u;
};
/** The fields of `parts` in order, a later field over an earlier one of the same name, as spreading them lays them.
 *  @param {...{readonly [field: string]: unknown}} parts @returns {{readonly [field: string]: unknown}} */
const merged = (...parts) => {
  /** @type {{[field: string]: unknown}} */
  const all = {};
  for (const part of parts) for (const [k, v] of Object.entries(part)) all[k] = v;
  return all;
};
/* Every getter the owner map takes, each throwing if asked: a call below hands its one owner over the getter its op
   reaches, so an arm that asked any other owner fails, as it did when the map was handed that getter alone. */
/** @param {string} name @returns {never} */
const unasked = (name) => { throw new TypeError(`of.${name} is not a function`); };
/** @type {OwnerGetters} */
const UNASKED = { aiUse: () => unasked("aiUse"), aiRuns: () => unasked("aiRuns"), caseAccount: () => unasked("caseAccount"),
  review: () => unasked("review"), legEarning: () => unasked("legEarning"), capture: () => unasked("capture"),
  steps: () => unasked("steps"), investigation: () => unasked("investigation"),
  questionExplorer: () => unasked("questionExplorer"), actionClocks: () => unasked("actionClocks"),
  filings: () => unasked("filings"), actionPlans: () => unasked("actionPlans") };
/* A declared row as test-support's helper takes it: the helper's kind may widen the row's lists, so it is handed copies
   of the same fields, which it reads as it reads the row's own. */
/** @param {DeclaredOp} row @returns {OpDeclaration} */
const declarationOf = (row) => ({ fields: { accepts: [...row.fields.accepts], requires: [...row.fields.requires] } });

/* ---- the calls: each drives the door's map as the door does, its stamps read from the address ---- */
const MEMBER = "member:ann";
/** @param {OpFields} fields */
const uploadOf = async (fields) => {
  const { c } = fresh();
  return ownerOps({ ...UNASKED, capture: () => c }, url("captureupload", merged(fields, { by: MEMBER })), BYTES).captureupload();
};

const CASE = "CASE-2026-0001", RUN = "RUN-2026-0001", DOC = "INFO-2026-0001-a", Q = "INQ-2026-0001-q", AI = "class:ai";
function caseSetup() {
  const w = caseWorld();
  for (const m of ["alice", "bo"]) w.member(m);
  w.doc(DOC);
  w.finding(Q, [{ target: DOC }]);
  const P = w.project("Team", "alice", [Q]);
  w.join(P, "bo");
  w.runs.set(RUN, { status: "running" });
  w.published(CASE, P);
  return w;
}
/** @param {OpFields} fields */
const draftsOf = async (fields) => {
  const w = caseSetup();
  return ownerOps({ ...UNASKED, caseAccount: () => w.cacc }, url("accountdrafts", merged(fields, { viewer: CV("alice") })), undefined).accountdrafts();
};
/** @param {OpFields} fields */
const proposeOf = async (fields) => {
  const w = caseSetup();
  const u = url("accountpropose", { by: AI, viewer: AI });
  return ownerOps({ ...UNASKED, caseAccount: () => w.cacc }, u, fields).accountpropose();
};

const A = "ACTN-2026-0001-a";
/** @param {OpFields} fields */
const clockOf = async (fields) => {
  const w = clockWorld();
  w.action(A, ["clock:", ...CLK("2026-09-01"), ...CLK("2026-12-01")]);
  return ownerOps({ ...UNASKED, actionClocks: () => w.c }, url("clockpropose", merged(fields, { proposer: MACHINE, viewer: MACHINE })), undefined).clockpropose();
};

test("R85 (K4206) captureupload: its statement is required, a missing one refused naming it; name and type are optional; the arm's fields and the hand row agree", async () => {
  await declaredOpHolds({ op: "captureupload", declaration: declarationOf(DECLARED_OPS.captureupload), call: uploadOf,
    refusedNaming: named({ statement: ["UPLOAD_NO_STATEMENT"] }), values: { statement: "the notes from the meeting" }, same: sameCode });
  assert.deepEqual(DECLARED_OPS.captureupload.fields.requires, ["statement"]);
});

test("R85 (K4206) accountdrafts: its case is required, a missing one refused naming it, and a field outside accepts is dropped", async () => {
  await declaredOpHolds({ op: "accountdrafts", declaration: declarationOf(DECLARED_OPS.accountdrafts), call: draftsOf,
    refusedNaming: named({ case: ["NO_SUCH_CASE"] }), values: { case: CASE }, same: sameCode });
});

test("R85 (K4206) accountpropose: its case, framing, text and run are required, each missing one refused naming it; kind and flags are optional", async () => {
  await declaredOpHolds({ op: "accountpropose", declaration: declarationOf(DECLARED_OPS.accountpropose), call: proposeOf,
    refusedNaming: named({ case: ["NO_SUCH_CASE"], framing: ["BAD_ACCOUNT_FRAMING"], run: ["NO_SUCH_RUN"] }),
    values: { case: CASE, framing: "time_order", text: "First the award.", run: RUN }, same: sameCode });
});

test("R85 (K4210) clockpropose: its target and rule are required, each missing one refused naming it; a field outside accepts is dropped", async () => {
  await declaredOpHolds({ op: "clockpropose", declaration: declarationOf(DECLARED_OPS.clockpropose), call: clockOf,
    refusedNaming: named({ target: ["NO_TARGET"], rule: ["NO_SUCH_RULE"] }), values: { target: A, rule: "records_answer" }, same: sameCode });
});

test("R85 (K4206, K4210) each declaration agrees with its hand row: the classes, machine classes, mutating flag, stamps and needs the door's tables hold", () => {
  /** @type {{readonly [op: string]: DeclaredOp}} every row of the table, by its op */
  const rows = DECLARED_OPS;
  for (const [op, row] of Object.entries(rows)) {
    assert.equal(row.mutating, OPS[op].mutating, `${op} mutating`);
    assert.deepEqual(row.classes, OPS[op].classes, `${op} classes`);
    if (row.machineClasses !== undefined) assert.deepEqual(row.machineClasses, OPS[op].machineClasses, `${op} machine classes`);
    assert.deepEqual(row.stamps, OP_STAMPS[op], `${op} stamps`);
    assert.equal(row.needs ?? null, NEEDS[op] ?? null, `${op} needs`);
  }
  /* control: a row that disagreed would be a different row, so the comparison is not vacuous */
  assert.notDeepEqual(DECLARED_OPS.clockpropose.stamps, DECLARED_OPS.captureupload.stamps);
});
