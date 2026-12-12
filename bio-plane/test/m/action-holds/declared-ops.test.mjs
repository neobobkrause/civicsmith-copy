/* action-holds R20 (T51; K4168): each op this module declares in DECLARED_OPS is held true against the op as the door runs it
   (test-support R15): only its requires raise no refusal naming a declared field, a call without each required one is refused
   naming it, and a field outside accepts is dropped or refused naming it. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { declaredOpHolds } from "../../declared-ops.mjs";
import { DECLARED_OPS, actionHoldsOps } from "../../../src/action-holds/index.mjs";
import { world, V, received } from "./fixture.mjs";
/** @import { OpFields } from "../../declared-ops.mjs" */
/** @import { ActionHoldsOps } from "../../../src/action-holds/index.mjs" */
/** What an answer says, as `sameCode` compares it: whether it is ok, and its code, else its reason; none of a value that
 *  is no object. @param {unknown} v @returns {[unknown, unknown]} */
const said = (v) => {
  if (v === null || typeof v !== "object") return [undefined, undefined];
  const code = "code" in v ? v.code : undefined;
  return ["ok" in v ? v.ok : undefined, code ?? ("reason" in v ? v.reason : undefined)];
};
/** @param {unknown} x @param {unknown} y */
const sameCode = (x, y) => x && y && said(x)[0] === said(y)[0] && said(x)[1] === said(y)[1];
const ALICE = V("alice");
const A = "ACTN-2026-0001-a";
/* alice's project holding an action with two received entries; with `held`, a hold already in place on the action */
/** Each world's project, kept beside the world rather than on it. @type {WeakMap<object, string>} */
const projectOf = new WeakMap();
/** @param {boolean} [held] */
const mkWorld = (held = false) => {
  const w = world();
  const P = w.project("alice");
  projectOf.set(w, P);
  w.action(A, [`project: ${P}`, ...received(2)]);
  if (held) {
    const h = w.h.actionHold({ target: A, hold: "in_place", reason: "preserving", viewer: ALICE, author: ALICE });
    if (!h.ok) throw new Error("fixture hold refused: " + JSON.stringify(h));
  }
  return w;
};
/* the named fields that point at a place are filled with the place the world holds */
/** @param {OpFields} fields */
const placed = (fields, env) => Object.fromEntries(Object.entries(fields).map(([k, v]) => [k,
  k === "target" ? A : k === "project" ? projectOf.get(env) : k === "place" ? { target: A } : v]));

/* a refusal names a field by its code (the table) or, as the default does, by the field as a whole word of its code or detail */
/** @param {unknown} v @returns {string} */
const words = (v) => (v == null ? "" : typeof v === "string" ? v : JSON.stringify(v));
/** @param {{readonly [field: string]: string[]}} codes @param {boolean} [strict]
 *  @returns {(answer: unknown, field: string) => boolean} */
const named = (codes, strict = false) => (given, field) => {
  if (!given || typeof given !== "object") return false;
  const answer = { field: "field" in given ? given.field : undefined, argument: "argument" in given ? given.argument : undefined,
    code: "code" in given ? given.code : undefined, reason: "reason" in given ? given.reason : undefined,
    error: "error" in given ? given.error : undefined, detail: "detail" in given ? given.detail : undefined };
  if (answer.field === field || answer.argument === field || (typeof answer.field === "string" && answer.field.startsWith(field + "."))) return true;
  if ((codes[field] || []).some((c) => answer.code === c || answer.reason === c || answer.error === c)) return true;
  return !strict && new RegExp(`(^|[^\\w])${field}($|[^\\w])`).test([answer.code, answer.detail].map(words).join(" "));
};
/** The op named, run on the ops as the door builds them. @param {ActionHoldsOps} ops @param {string} op */
const run = (ops, op) => {
  switch (op) {
    case "actionhold": return ops.actionhold();
    case "actionholdrelease": return ops.actionholdrelease();
    case "actionholdpreview": return ops.actionholdpreview();
    case "holdnoticesent": return ops.holdnoticesent();
    case "actionpressure": return ops.actionpressure();
    case "pressurerecord": return ops.pressurerecord();
    case "holdsplaced": return ops.holdsplaced();
    default: return assert.fail(`no op ${op} in this module's ops`);
  }
};
/* the call as the door runs it: the stamps and every field in the address, the fields as the body, the arm asked of a fresh owner */
/** @param {string} op @param {{readonly [stamp: string]: string}} [stamps] */
const mk = (op, stamps = {}, setup = null, invoke = null, adapt = null) => /** @param {OpFields} given */ async (given) => {
  const env = setup ? await setup() : await (mkWorld());
  const fields = adapt ? adapt(given, env) : given;
  const q = new URLSearchParams();
  q.set("op", op);
  for (const [k, v] of Object.entries(stamps)) q.set(k, v);
  for (const [k, v] of Object.entries(fields)) q.set(k, typeof v === "string" ? v : String(JSON.stringify(v)));
  const url = new URL("http://x/?" + q);
  return invoke ? await invoke(url, fields, env, op) : await (run(actionHoldsOps(env.h, url, fields), op));
};

test("R20 action-holds declares actionhold: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "actionhold", declaration: DECLARED_OPS["actionhold"], call: mk("actionhold", {"viewer":"member:alice","author":"member:alice"}, null, null, (fields, env) => (placed(fields, env))),
    refusedNaming: named({"hold":["HOLD_REFUSED"],"reason":["HOLD_REFUSED"],"target":["NO_TARGET"],"project":["NO_TARGET"],"case":["NO_TARGET"]}, true), values: {"hold":"in_place","reason":"preserving"}, same: sameCode });
});

test("R20 action-holds declares actionholdrelease: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "actionholdrelease", declaration: DECLARED_OPS["actionholdrelease"], call: mk("actionholdrelease", {"viewer":"member:alice","author":"member:alice"}, async () => (mkWorld(true)), null, (fields, env) => (placed(fields, env))),
    refusedNaming: named({"reason":["HOLD_REFUSED"],"target":["NO_TARGET"],"project":["NO_TARGET"],"case":["NO_TARGET"]}, true), values: {"reason":"the matter closed"}, same: sameCode });
});

test("R20 action-holds declares holdnoticesent: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "holdnoticesent", declaration: DECLARED_OPS["holdnoticesent"], call: mk("holdnoticesent", {"viewer":"member:alice","author":"member:alice"}, async () => (mkWorld(true)), null, (fields, env) => (placed(fields, env))),
    refusedNaming: named({"place":["NO_TARGET"],"at":["BAD_DATE"],"account":["NEITHER_CAPTURE_NOR_TESTIMONY"],"artifact_sha":["NEITHER_CAPTURE_NOR_TESTIMONY"]}, true), values: {"at":"2026-10-02","account":"told by phone"}, same: sameCode });
});

test("R20 action-holds declares actionpressure: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "actionpressure", declaration: DECLARED_OPS["actionpressure"], call: mk("actionpressure", {"viewer":"member:alice","author":"member:alice"}, null, null, (fields, env) => (placed(fields, env))),
    refusedNaming: named({"target":["NO_TARGET"],"ord":["PRESSURE_NO_ENTRY"],"pressure":["PRESSURE_REFUSED"],"pressure_kind":["PRESSURE_REFUSED"],"pressure_note":["PRESSURE_REFUSED"]}, true),
    values: {"ord":0,"pressure":{"kind":"legal","note":"a letter threatening suit"}}, same: sameCode });
});

test("R20 action-holds declares pressurerecord: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "pressurerecord", declaration: DECLARED_OPS["pressurerecord"], call: mk("pressurerecord", {"viewer":"member:alice","author":"member:alice"}, null, null, (fields, env) => (placed(fields, env))),
    refusedNaming: named({"project":["NO_SUCH_PROJECT"],"at":["BAD_DATE"],"account":["NEITHER_CAPTURE_NOR_TESTIMONY","CAPTURE_AND_TESTIMONY"],"artifact_sha":["NEITHER_CAPTURE_NOR_TESTIMONY","CAPTURE_AND_TESTIMONY"],"pressure":["PRESSURE_REFUSED"],"pressure_kind":["PRESSURE_REFUSED"],"pressure_note":["PRESSURE_REFUSED"]}, true),
    values: {"at":"2026-10-02","account":"told by phone","pressure":{"kind":"legal","note":"a letter threatening suit"}}, same: sameCode });
});

test("R21 action-holds: an actionpressure call without ord is refused naming ord (PRESSURE_NO_ENTRY, field ord), and the same call with ord marks the entry", async () => {
  const stamps = { viewer: "member:alice", author: "member:alice" };
  const pressure = { kind: "legal", note: "a letter threatening suit" };
  const noOrd = await mk("actionpressure", stamps, null, null, (fields, env) => placed(fields, env))({ target: A, pressure });
  assert.equal(noOrd.ok, false);
  assert.equal(noOrd.reason, "PRESSURE_NO_ENTRY");
  assert.equal(noOrd.field, "ord");
  const withOrd = await mk("actionpressure", stamps, null, null, (fields, env) => placed(fields, env))({ target: A, ord: 0, pressure });
  assert.equal(withOrd.ok, true);
  assert.equal(withOrd.ord, 0);
});

test("R20 R22 action-holds declares actionholdpreview: its requires alone raise no refusal naming a field, the missing place is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "actionholdpreview", declaration: DECLARED_OPS["actionholdpreview"], call: mk("actionholdpreview", {"viewer":"member:alice"}, async () => (mkWorld(true)), null, (fields, env) => (placed(fields, env))),
    refusedNaming: named({"target":["NO_TARGET"],"project":["NO_TARGET"],"case":["NO_TARGET"]}, true), values: {}, same: sameCode });
});

test("R20 R22 action-holds declares holdsplaced: it requires nothing, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "holdsplaced", declaration: DECLARED_OPS["holdsplaced"], call: mk("holdsplaced", {"viewer":"member:alice"}, async () => (mkWorld(true)), null, (fields, env) => (placed(fields, env))),
    refusedNaming: named({}, true), values: {}, same: sameCode });
});
