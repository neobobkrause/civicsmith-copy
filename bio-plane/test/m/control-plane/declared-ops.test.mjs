/* control-plane R112 (T51; K4206, K4210; op-declarations R80, op-grades R49): each op this module declares in DECLARED_OPS is held true
   against the op as the door runs it (test-support R15): only its requires raise no refusal naming a declared field, a call without
   each required one is refused naming it, and a field outside accepts is dropped or refused naming it. The door's own map is driven
   with real neighbours (capture, case-account, action-clocks, their fixtures), and `subscriptionsignin`, whose arm is the door's own,
   through the whole door; its `step` is judged by agent-worker (R66), which the test stands in for with the refusal R66 gives. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { declaredOpHolds } from "../../declared-ops.mjs";
import { OWNER_MAP_DECLARED_OPS as DECLARED_OPS, ownerOps as controlPlaneOwnerOps } from "../../../src/store-assembly/owner-ops.mjs";
import { OPS, OP_STAMPS, NEEDS } from "../../../src/op-declarations/index.mjs";
import { fresh } from "../capture/fixture.mjs";
import { world as caseWorld, V as CV } from "../case-account/fixture.mjs";
import { world as clockWorld, MACHINE, CLK } from "../action-clocks/fixture.mjs";
import { boot as translationsBoot } from "../translations/fixture.mjs";
import { translationsOps, DECLARED_OPS as TRANSLATIONS_DECLARED } from "../../../src/translations/index.mjs";
import { DECLARED_OPS as SIGNIN_DECLARED } from "../../../src/signin-door/index.mjs";
import { call, at } from "./harness.mjs";
import { callers } from "./door-routes.mjs";
/** @import { OpFields } from "../../declared-ops.mjs" */
/** @import { Json } from "./harness.mjs" */

/* A stand-in handed where store-assembly states every owner's getter (`OwnerGetters`), though each call below serves one op and
   asks one owner: left unstated (ARCH, "A conversion leaves unstated what a provider cannot yet take"); it waits on store-assembly. */
/** @param v */
const unstated = (v) => v;
/** The members of an answer the ops hand back that a refusal is judged by, each as a plain read gives it: an object's member,
 *  none of anything else, and a read of null or nothing throws, as a plain read does (R2, case 6: the answers of the ops this
 *  module declares and of its door).
 *  @param {unknown} v @returns {{ok?: unknown, code?: unknown, reason?: unknown, status?: unknown, argument?: unknown, field?: unknown}} */
const fieldsOf = (v) => {
  if (v === null || v === undefined) throw new TypeError(`Cannot read properties of ${v}`);
  if (typeof v !== "object") return {};
  return { ok: "ok" in v ? v.ok : undefined, code: "code" in v ? v.code : undefined, reason: "reason" in v ? v.reason : undefined,
           status: "status" in v ? v.status : undefined, argument: "argument" in v ? v.argument : undefined,
           field: "field" in v ? v.field : undefined };
};

/* a refusal names a field by its code (the table) or by the field itself (`argument`, `field`), never by a sentence */
/** @param {{readonly [field: string]: string[]}} codes @returns {(answer: unknown, field: string) => boolean} */
const named = (codes) => (answer, field) => {
  if (!answer || typeof answer !== "object") return false;
  const a = fieldsOf(answer);
  if (a.argument === field || a.field === field) return true;
  const code = a.code ?? a.reason;
  return (codes[field] ?? []).some((c) => c === code);
};
/** @param {unknown} x @param {unknown} y */
const sameCode = (x, y) => x && y && fieldsOf(x).ok === fieldsOf(y).ok
  && (fieldsOf(x).code ?? fieldsOf(x).reason) === (fieldsOf(y).code ?? fieldsOf(y).reason);
const BYTES = new TextEncoder().encode("a page of notes");
/** @param {string} op @param {OpFields} query @returns {URL} */
const url = (op, query) => {
  const u = new URL(`http://do/${op}`);
  for (const [k, v] of Object.entries(query)) if (v !== undefined) u.searchParams.set(k, String(v));
  return u;
};

/* ---- the calls: each drives the door's map as the door does, its stamps read from the address ---- */
const MEMBER = "member:ann";
/** @param {OpFields} fields */
const uploadOf = async (fields) => {
  const { c } = fresh();
  return controlPlaneOwnerOps(unstated({ capture: () => c }), url("captureupload", { ...fields, by: MEMBER }), BYTES).captureupload();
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
  return controlPlaneOwnerOps(unstated({ caseAccount: () => w.cacc }), url("accountdrafts", { ...fields, viewer: CV("alice") }), undefined).accountdrafts();
};
/** @param {OpFields} fields */
const proposeOf = async (fields) => {
  const w = caseSetup();
  const u = url("accountpropose", { by: AI, viewer: AI });
  return controlPlaneOwnerOps(unstated({ caseAccount: () => w.cacc }), u, fields).accountpropose();
};

const A = "ACTN-2026-0001-a";
/** @param {OpFields} fields */
const clockOf = async (fields) => {
  const w = clockWorld();
  w.action(A, ["clock:", ...CLK("2026-09-01"), ...CLK("2026-12-01")]);
  return controlPlaneOwnerOps(unstated({ actionClocks: () => w.c }), url("clockpropose", { ...fields, proposer: MACHINE, viewer: MACHINE }), undefined).clockpropose();
};

/* R116 (C15): `interfacewords` is translations' arm (R66), declared here because the shell sends it (K4317); every field is the
   address's, the viewer the door's stamp */
/** @param {OpFields} fields */
const wordsOf = async (fields) => {
  const w = translationsBoot();
  const q = new URLSearchParams({ op: "interfacewords", viewer: MEMBER, ...Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, String(v)])) });
  return translationsOps(w.m, new URL(`http://x/?${q}`), {}).interfacewords();
};

/* agent-worker R66's judgment of `step` (the stand-in: its refusal for any other step is BAD_STEP, by code) */
const AGENT_STEPS = ["start", "code", "state", "signout"];
const agentWorker = { fetch: async (/** @type {string | URL | Request} */ _url, /** @type {{readonly body: string}} */ init) => {
  const p = /** @type {Json} the door's own request to agent-worker, JSON as it writes it (R2, case 6) */ (JSON.parse(init.body));
  const step = at(p, "step");
  const judged = typeof step === "string" && AGENT_STEPS.includes(step);
  const body = judged ? { ok: true, member: at(p, "member"), step }
    : { ok: false, code: "BAD_STEP", detail: "step is not one of start, code, state, signout" };
  return new Response(JSON.stringify(body), { status: judged ? 200 : 400, headers: { "content-type": "application/json" } });
} };
/** @param {OpFields} fields */
const signinOf = async (fields) => {
  const { w, sessions } = callers();
  w.env.AGENT_WORKER = agentWorker;
  const ann = sessions.find((s) => s.name === "ann");
  assert.ok(ann);
  const r = await call(w.env, { op: "subscriptionsignin", token: ann.token, method: "POST", body: unstated(fields) });
  return { status: r.status, ...(typeof r.json === "object" && r.json !== null ? r.json : {}) };
};
/* the door stamps a trace per request (R93), so two answers are the same when their words and status are */
/** @param {unknown} x @param {unknown} y */
const sameSignin = (x, y) => sameCode(x, y) && fieldsOf(x).status === fieldsOf(y).status;

test("R112 (K4206) captureupload: its statement is required, a missing one refused naming it; name and type are optional; the arm's fields and the hand row agree", async () => {
  await declaredOpHolds({ op: "captureupload", declaration: DECLARED_OPS.captureupload, call: uploadOf,
    refusedNaming: named({ statement: ["UPLOAD_NO_STATEMENT"] }), values: { statement: "the notes from the meeting" }, same: sameCode });
  assert.deepEqual(DECLARED_OPS.captureupload.fields.requires, ["statement"]);
});

test("R112 (K4206) accountdrafts: its case is required, a missing one refused naming it, and a field outside accepts is dropped", async () => {
  await declaredOpHolds({ op: "accountdrafts", declaration: DECLARED_OPS.accountdrafts, call: draftsOf,
    refusedNaming: named({ case: ["NO_SUCH_CASE"] }), values: { case: CASE }, same: sameCode });
});

test("R112 (K4206) accountpropose: its case, framing, text and run are required, each missing one refused naming it; kind and flags are optional", async () => {
  await declaredOpHolds({ op: "accountpropose", declaration: DECLARED_OPS.accountpropose, call: proposeOf,
    refusedNaming: named({ case: ["NO_SUCH_CASE"], framing: ["BAD_ACCOUNT_FRAMING"], run: ["NO_SUCH_RUN"] }),
    values: { case: CASE, framing: "time_order", text: "First the award.", run: RUN }, same: sameCode });
});

test("R112 (K4210) clockpropose: its target and rule are required, each missing one refused naming it; a field outside accepts is dropped", async () => {
  await declaredOpHolds({ op: "clockpropose", declaration: DECLARED_OPS.clockpropose, call: clockOf,
    refusedNaming: named({ target: ["NO_TARGET"], rule: ["NO_SUCH_RULE"] }), values: { target: A, rule: "records_answer" }, same: sameCode });
});

/* the declaration is signin-door's (R6 there, K5052 (4)), read from its own DECLARED_OPS; it declares no `fields` yet, so this is RED BY NAME until signin-door adds them (REPORTed) */
test("R112 (K4210) subscriptionsignin: its step is required, a step agent-worker does not judge refused naming it by BAD_STEP; a field outside accepts is dropped", async () => {
  await declaredOpHolds({ op: "subscriptionsignin", declaration: SIGNIN_DECLARED.subscriptionsignin, call: signinOf,
    refusedNaming: named({ step: ["BAD_STEP"] }), values: { step: "signout" }, same: sameSignin });
});

test("R116, R112 (K4317) interfacewords: it requires nothing (the viewer's own language is the default), `language` and `v` are accepted, a malformed language is refused naming it, and a field outside accepts is dropped", async () => {
  /* the declaration is translations' (R21 there, K5052 (4)), read from its own DECLARED_OPS; the plane's registry holds it from there */
  const declaration = TRANSLATIONS_DECLARED.interfacewords;
  assert.ok(declaration, "translations declares interfacewords");
  assert.equal(Object.fromEntries(Object.entries(DECLARED_OPS)).interfacewords, undefined, "control-plane's owner map holds no row of its own for it");
  assert.deepEqual(declaration.fields, { accepts: ["language", "v"], requires: [] });
  await declaredOpHolds({ op: "interfacewords", declaration, call: wordsOf,
    refusedNaming: named({ language: ["LANGUAGE_MALFORMED"] }), values: { language: "es", v: "9.8.7" }, same: sameCode });
  /* control: `language` is read, so a malformed one is refused naming it (the declaration is not vacuous) */
  const bad = await wordsOf({ language: "bad tag" });
  assert.equal(bad.ok, false);
  assert.ok(named({ language: ["LANGUAGE_MALFORMED"] })(bad, "language"), JSON.stringify(bad).slice(0, 200));
});

test("R112 (K4206, K4210) each declaration agrees with its hand row: the classes, machine classes, mutating flag, stamps and needs the door's tables hold", () => {
  for (const [op, row] of Object.entries(DECLARED_OPS)) {
    const spec = OPS[op];
    assert.ok(spec, `${op} has a hand row`);
    assert.equal(row.mutating, spec.mutating, `${op} mutating`);
    assert.deepEqual(row.classes, spec.classes, `${op} classes`);
    if (row.machineClasses !== undefined) assert.deepEqual(row.machineClasses, spec.machineClasses, `${op} machine classes`);
    assert.deepEqual(row.stamps, OP_STAMPS[op], `${op} stamps`);
    assert.equal(row.needs ?? null, NEEDS[op] ?? null, `${op} needs`);
  }
  /* control: a row that disagreed would be a different row, so the comparison is not vacuous */
  assert.notDeepEqual(DECLARED_OPS.clockpropose.stamps, DECLARED_OPS.captureupload.stamps);
});
