/* money's refusals that share record-grammar's act rows, at its interface: R26. */
import test from "node:test";
import assert from "node:assert/strict";
import { seeded, ANN } from "./fixture.mjs";
import { moneyOps } from "../../../src/money/index.mjs";
import { SHARED_ACT_CHECKS } from "../../../src/record-grammar/index.mjs";
/** @import { Money } from "../../../src/money/index.mjs" */
/** @import { Row } from "../../../src/record-core/index.mjs" */
/** @import { Bound } from "./fixture.mjs" */

/** @param {Record<string, string>} q */
const url = (q) => new URL(`https://do.invalid/?${new URLSearchParams(q)}`);
const ROW = SHARED_ACT_CHECKS.NO_BASIS;
/** @param {{ one(q: string, ...a: Bound[]): Row | null }} s */
const types = (s) => s.one(`SELECT count(*) AS n FROM money_fund_types`)?.n;

/* Every site that answers NO_BASIS: `setFundType` with no basis, called directly and through its op arm. */
/** @param {{ m: Money, general: string }} s */
const sites = (s) => {
  /** @param {object} over */
  const direct = (over) => s.m.setFundType({ fund: s.general, type: "governmental", by: ANN, ...over });
  /** @type {[string, typeof direct][]} */
  const all = [
    ["setFundType", direct],
    ["op moneyfundtype", (over) => moneyOps(s.m, url({}), { fund: s.general, type: "governmental", by: ANN, ...over }).moneyfundtype()],
  ];
  return all;
};

test("R26 every NO_BASIS money answers carries record-grammar's shared row C-33.40, its check and translation, never a bare code", () => {
  const s = seeded();
  assert.equal(ROW.check, "C-33.40");
  for (const [site, call] of sites(s)) for (const basis of [undefined, null, "", "   ", 7]) {
    const r = call({ basis });
    const at = `${site} with basis ${JSON.stringify(basis)}`;
    assert.equal(r.ok, false, at);
    assert.ok("code" in r && "detail" in r, at);
    assert.deepEqual([r.reason, r.code], ["NO_BASIS", "NO_BASIS"], at);
    assert.equal("check" in r ? r.check : undefined, ROW.check, at);
    assert.equal("translation" in r ? r.translation : undefined, ROW.translation, at);
    assert.equal(typeof r.detail, "string", `${at}: the site's own particular is kept beside the row`);
    assert.notEqual(r.detail, "", at);
  }
  assert.equal(types(s), 0, "a refused act writes nothing");
});

test("R26 negative control: with a basis the act lands, and money's own codes answer no shared row", () => {
  const s = seeded();
  for (const [site, call] of sites(s)) {
    const r = call({ basis: "ACFR note 1" });
    assert.equal(r.ok, true, site);
    assert.equal("check" in r ? r.check : undefined, undefined, site);
    assert.equal("translation" in r ? r.translation : undefined, undefined, site);
  }
  const own = [
    s.m.setFundType({ fund: s.general, type: "nonesuch", basis: "b", by: ANN }),
    s.m.setFundType({ fund: s.city, type: "governmental", basis: "b", by: ANN }),
    s.m.recordFact(s.fact({ amount: undefined })),
    s.m.recordFact(s.fact({ source: undefined })),
    s.m.withdrawFact({ factId: "MNY-2026-aaaaaaaaaaaaaaaa", by: ANN }),
  ];
  assert.deepEqual(own.map((r) => ("reason" in r ? r.reason : undefined)), ["UNKNOWN_FUND_TYPE", "NOT_A_FUND", "NO_AMOUNT", "NO_SOURCE", "NO_REASON"]);
  for (const r of own) {
    const reason = "reason" in r ? r.reason : undefined;
    assert.equal("check" in r ? r.check : undefined, undefined, reason);
    assert.equal("translation" in r ? r.translation : undefined, undefined, reason);
  }
});
