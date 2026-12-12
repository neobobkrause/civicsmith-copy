/* store-assembly R83 (case-import R33; op-declarations R80, R81; K4168, K4202): the half of case-import's acceptance check
   that reads op-declarations' assembled tables, moved here from case-import's tests (ARCH, "The declared-operations checks
   in op-grades' tests": op-declarations comes after case-import, and the read-back is the assembly's). The start's
   registration (`register.mjs`) hands every owner's rows, case-import's among them, to op-declarations; that it is not
   refused, and that each op's classes, `mutating` and fields are read back with the owner's values, is proved for every
   owner in declarations.test.mjs. What is proved here alone: the stamps and the capability case-import declares for its
   four new ops are the ones the assembled `OP_STAMPS` and `NEEDS` hold. (That op-grades accepts the rows, its R49 and
   R50, stays case-import's own: declared-grades.test.mjs there.) */
import "../../../src/store-assembly/register.mjs";   /* the start's registration first: it is refused once a table has been read */
import { test } from "node:test";
import assert from "node:assert/strict";
import { DECLARED_OPS } from "../../../src/case-import/index.mjs";
import { OWNERS } from "../../../src/store-assembly/declarations.mjs";
import { OPS, OP_STAMPS, NEEDS } from "../../../src/op-declarations/index.mjs";

test("R83 (case-import R33; op-declarations R80, R81): the assembly started over the real modules holds case-import's four new ops (importregrade, rerunstart, rerunpair, rerunread) with the stamps and the capability case-import declares for each, read back from the assembled OP_STAMPS and NEEDS: rerunstart and rerunpair stamped viewer and by and needing contribute, the two reads stamped viewer and needing none", () => {
  assert.equal(OWNERS["case-import"], DECLARED_OPS, "the assembly hands case-import's own rows to the registration");
  /* the four ops that have no hand row, each with the row case-import declares (the other five declare no stamps or capability: theirs are the hand rows') */
  const rows = [
    { op: "importregrade", row: DECLARED_OPS.importregrade },
    { op: "rerunstart", row: DECLARED_OPS.rerunstart },
    { op: "rerunpair", row: DECLARED_OPS.rerunpair },
    { op: "rerunread", row: DECLARED_OPS.rerunread },
  ];
  for (const { op, row } of rows) {
    assert.ok(Object.hasOwn(OPS, op), `${op} is in the assembled table`);
    assert.deepEqual(OP_STAMPS[op], row.stamps, `${op}: the door's stamps are the ones case-import declares`);
    assert.equal(NEEDS[op] ?? null, row.needs, `${op}: the capability a session needs is the one case-import declares`);
  }
  /* the values themselves, as case-import's check read them back */
  assert.equal(NEEDS.rerunstart, "contribute");
  assert.deepEqual(OP_STAMPS.rerunpair, ["viewer", "by"]);
  assert.deepEqual([NEEDS.rerunpair, NEEDS.importregrade ?? null, NEEDS.rerunread ?? null], ["contribute", null, null]);
  assert.deepEqual([OP_STAMPS.rerunstart, OP_STAMPS.importregrade, OP_STAMPS.rerunread], [["viewer", "by"], ["viewer"], ["viewer"]]);
  /* control: the comparison is not vacuous, since the rows' stamps and capabilities differ among themselves */
  assert.notDeepEqual(OP_STAMPS.rerunpair, OP_STAMPS.rerunread);
  assert.notEqual(NEEDS.rerunstart, NEEDS.rerunread ?? null);
});
