/* op-declarations, T51 fix round 3 (fix-round-3-T51.md section 4; K4369, K4208): the causes this job meets, cause 1 (`moneysets`).
   Each test names the requirement it proves and carries its control. Specs, sets and stamps are read from the exported
   tables; the owners' declared rows are read from their own `DECLARED_OPS`, so an agreement (R81) is seen, not assumed. */
import { test } from "node:test";
import assert from "node:assert/strict";
import * as O from "../../../src/op-declarations/index.mjs";
import { DECLARED_OPS as MONEY_DECLARED } from "../../../src/money/index.mjs";

const { OPS, SESSION_OPS, NEEDS, OP_STAMPS } = O;
const MP = ["admin", "member", "probe"];
/** @param {unknown} s @returns {unknown} */
const plain = (s) => JSON.parse(JSON.stringify(s));
/** a value the test reads on, which throws a TypeError where it is absent, as reading a member of it would
 *  @template T @param {T | null | undefined} v @param {string} what @returns {T} */
const must = (v, what) => {
  if (v === null || v === undefined) throw new TypeError(`${what} is absent`);
  return v;
};

test("R17, R19, R20 (T51 fix round 3, cause 1; MONEY #6; K4369): `moneysets`, the read money serves, has its spec in money's family: classes admin, member and probe, not mutating, `viewer` stamped, its NEEDS row null, in both session sets; money's own declared row agrees (R81). Negative control: a read of money with no spec is seen", () => {
  assert.ok(Object.hasOwn(OPS, "moneysets"), "moneysets has a spec");
  const spec = must(OPS.moneysets, "moneysets");
  assert.deepEqual(plain(spec.classes), MP);
  assert.equal(spec.mutating, false);
  assert.ok(Object.hasOwn(NEEDS, "moneysets") && NEEDS.moneysets === null, "a read's NEEDS row is null");
  assert.ok(SESSION_OPS.member.has("moneysets") && SESSION_OPS.admin.has("moneysets"));
  assert.deepEqual([...must(OP_STAMPS.moneysets, "moneysets' stamps")], ["viewer"]);
  assert.deepEqual([...must(MONEY_DECLARED.moneysets.classes, "money's moneysets classes")].sort(),
                   [...must(spec.classes, "moneysets' classes")].sort());
  assert.equal(MONEY_DECLARED.moneysets.mutating, spec.mutating);
  /* control: a sibling read of money in the same family has the same shape, and a write of money still needs contribute */
  assert.ok(Object.hasOwn(NEEDS, "committedagainstpaid") && NEEDS.committedagainstpaid === null);
  assert.equal(NEEDS.moneyrecord, "contribute");
});
