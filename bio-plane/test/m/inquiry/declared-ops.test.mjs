/* inquiry R86 (T51; K4168, K4202): each op this module declares in DECLARED_OPS is held true against the op as the door runs it
   (test-support R15): only its requires raise no refusal naming a declared field, a call without each required one is refused
   naming it, and a field outside accepts is dropped or refused naming it. */
import test from "node:test";
import assert from "node:assert/strict";
import { declaredOpHolds } from "../../declared-ops.mjs";
import { DECLARED_OPS, inquiryOps } from "../../../src/inquiry/index.mjs";
import { world, V } from "./fixture.mjs";

const A = "INFO-2026-0001-a", B = "INFO-2026-0002-b";
const Q = "INQ-2026-0001-q", C1 = "INQ-2026-0002-a", C2 = "INQ-2026-0003-b";
/**
 * An op's answer as these helpers read it: an object whose `ok`, `code` and `reason` are read when present.
 * @typedef {{readonly ok?: unknown, readonly code?: unknown, readonly reason?: unknown}} OpAnswer
 */
/** an answer's members as these helpers read them; a value that is no object has none @param {unknown} v @returns {OpAnswer} */
const asAnswer = (v) => (v && typeof v === "object" ? v : {});
/** @param {unknown} x @param {unknown} y */
const sameCode = (x, y) => { const p = asAnswer(x), r = asAnswer(y); return x && y && p.ok === r.ok && (p.code ?? p.reason) === (r.code ?? r.reason); };
/* a refusal names a field by its code alone */
/** @param {{[field: string]: string[]}} codes */
const named = (codes) => /** @param {unknown} answer @param {string} field */ (answer, field) => !!answer && typeof answer === "object"
  && (codes[field] || []).some((c) => asAnswer(answer).code === c || asAnswer(answer).reason === c);
/* the call as the door runs it: the stamps in the address, every field in the body, the arm asked of a fresh owner */
/** @param {"inquirydivide" | "inquiryground"} op */
const mk = (op) => /** @param {{[field: string]: unknown}} fields */ async (fields) => {
  const w = world(); w.doc(A); w.doc(B);
  w.inquiry(Q, { legs: [{ target: A }, { target: B }] });
  const url = new URL(`http://x/?op=${op}&viewer=admin&author=${encodeURIComponent(V("alice"))}`);
  return inquiryOps(w.k, url, { ...fields })[op]();
};

test("R86 inquiry declares inquirydivide and inquiryground, rows with the class, weight and description of the op's existing rows", () => {
  assert.deepEqual(Object.keys(DECLARED_OPS).sort(), ["inquirydivide", "inquiryground"]);
  assert.ok(Object.isFrozen(DECLARED_OPS));
  for (const row of Object.values(DECLARED_OPS)) {
    assert.deepEqual(row.classes, ["admin", "member", "probe"]);
    assert.equal(row.mutating, true);
    assert.equal(row.weight, "reasoned");
    assert.ok(Array.isArray(row.fields.accepts) && Array.isArray(row.fields.requires));
  }
  assert.equal(DECLARED_OPS.inquirydivide.description, "act.inquirydivide.does");
  assert.equal(DECLARED_OPS.inquiryground.description, "act.inquiryground.does");
});

test("R86 inquirydivide: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "inquirydivide", declaration: DECLARED_OPS["inquirydivide"], call: mk("inquirydivide"),
    refusedNaming: named({ target: ["NO_TARGET"], reason: ["NO_REASON"], children: ["TOO_FEW_CHILDREN"] }),
    values: { target: Q, reason: "two questions",
              children: [{ id: C1, question: "First half?", legs: [0] }, { id: C2, question: "Second half?", legs: [1] }] },
    same: sameCode });
});

test("R86 inquiryground: its requires alone raise no refusal naming a field, each missing one is refused naming it, and a field outside accepts is dropped or refused", async () => {
  await declaredOpHolds({ op: "inquiryground", declaration: DECLARED_OPS["inquiryground"], call: mk("inquiryground"),
    refusedNaming: named({ target: ["NO_TARGET"], grounds: ["NO_PARTITION"] }),
    values: { target: Q, grounds: [{ ground: "g1", legs: [0] }, { ground: "g2", legs: [1] }] },
    same: sameCode });
});

test("R86 control: the helper fails a declaration that requires a field the arm does not refuse without", async () => {
  const wrong = { ...DECLARED_OPS.inquiryground, fields: { accepts: ["target", "grounds", "reason"], requires: ["target", "grounds", "reason"] } };
  await assert.rejects(declaredOpHolds({ op: "inquiryground", declaration: wrong, call: mk("inquiryground"),
    refusedNaming: named({ target: ["NO_TARGET"], grounds: ["NO_PARTITION"], reason: ["NO_REASON"] }),
    values: { target: Q, grounds: [{ ground: "g1", legs: [0] }, { ground: "g2", legs: [1] }], reason: "x" }, same: sameCode }),
    /reason/);
});
