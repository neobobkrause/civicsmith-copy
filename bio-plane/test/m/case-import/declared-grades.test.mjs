/* case-import R33 (K4168, K4202; op-grades R49, R50): the declaration is accepted by op-grades. Its registration is once and
   before the first read of any of op-grades' tables, so it stands alone in this file, whose process reads none before it.
   That the assembled table holds each op with this module's values (op-declarations R80, R81) is store-assembly's (its R83). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { DECLARED_OPS } from "../../../src/case-import/index.mjs";
import { registerDeclaredOps } from "../../../src/op-grades/index.mjs";

test("R33 the declaration is accepted by op-grades (R49, R50): the five ops with hand rows agree with them, the four new ones register; control: a row that disagrees with a hand row is refused, naming the op", () => {
  /* control first: a refused registration is refused whole and adds nothing, so the real one still registers after it */
  const { refusal: _, ...row } = DECLARED_OPS.importaccept;
  assert.throws(
    () => registerDeclaredOps({ "case-import": { importaccept: { ...row, weight: "terminal" } } }),
    (/** @type {unknown} */ e) => e instanceof Error && /DECLARED_OP_DISAGREES: importaccept/.test(e.message)
  );
  const r = registerDeclaredOps({ "case-import": DECLARED_OPS });
  assert.deepEqual([...r.registered].sort(), ["importregrade", "rerunpair", "rerunread", "rerunstart"]);
  assert.deepEqual([...r.agreed].sort(), ["caseimport", "importaccept", "importacceptwithdraw", "importflag", "importwatch"]);
});
