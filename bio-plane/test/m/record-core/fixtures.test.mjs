/* record-core's published fixtures (`fixtures.mjs`), each called here and its real answer checked. A user's test takes
   these answers from the fixture; this file is what keeps them record-core's own. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { RECORD_CORE_CHECKS, PER_ITEM_CHECKS } from "../../../src/record-core/index.mjs";
import { coreOver, evidencePartsRefusal, perItemRetained, tableDeclarationRefusals } from "./fixtures.mjs";
/** @import { TableEntry } from "../../../src/record-core/index.mjs" */

test("R21 R34: coreOver answers bundleInfo, declarePurge and declareTable as record-core does, over the test's own database", () => {
  const db = new DatabaseSync(":memory:");
  const core = coreOver(db);
  assert.equal(core.bundleInfo("PROJ-2026-0001"), null);
  core.addBundle("PROJ-2026-0001", "project", "A project");
  assert.deepEqual(core.bundleInfo("PROJ-2026-0001"), { id: "PROJ-2026-0001", type: "project", title: "A project", project: null });
  assert.deepEqual(core.declarePurge("m", ["m_t"]), { ok: true });
  const twice = core.declarePurge("n", ["m_t"]);
  assert.ok(twice.ok === false, "the second declaration is refused");
  assert.deepEqual([twice.reason, twice.table, twice.declaredBy], ["TABLE_DECLARED", "m_t", "m"]);
  /** @type {TableEntry} */
  const noSight = { name: "m_u", purge: "clear", expunge: "none", export: "admin-only", derive: "stored", version_chain: false };
  /** @type {TableEntry} */
  const e = { ...noSight, sight: "bundle" };
  const missing = core.declareTable("m", [noSight]), missingAgain = core.declareTable("m", [noSight]);
  assert.ok(missing.ok === false && missingAgain.ok === false, "a table with no sight is refused");
  assert.deepEqual([missing.reason, missingAgain.class], ["TABLE_CLASS_MISSING", "sight"]);
  const unknown = core.declareTable("m", [{ ...e, sight: "nobody" }]);
  assert.ok(unknown.ok === false, "a sight outside its class is refused");
  assert.equal(unknown.reason, "TABLE_CLASS_UNKNOWN");
  assert.deepEqual(core.declareTable("m", [e]), { ok: true });
  const counted = db.prepare(`SELECT COUNT(*) AS n FROM bundles`).get();
  assert.ok(counted, "the count answers a row");
  assert.equal(counted.n, 1, "the rows are in the test's database");
});

test("R38 R87: evidencePartsRefusal answers EVIDENCE_STORE_REFUSED (C-102.39) whether the store's completion fails or its upload throws", async () => {
  const { refused, threw } = await evidencePartsRefusal();
  assert.ok(refused.ok === false && threw.ok === false, "both answers are refusals");
  for (const r of [refused, threw]) {
    assert.deepEqual([r.ok, r.code, r.check], [false, "EVIDENCE_STORE_REFUSED", "C-102.39"]);
    assert.equal(r.translation, RECORD_CORE_CHECKS.EVIDENCE_STORE_REFUSED.translation);
    assert.equal(typeof r.detail, "string");
  }
  assert.match(refused.detail, /R2 is down/);
  assert.match(threw.detail, /would not begin/);
});

test("R49 R50 R55: perItemRetained answers SET_ITEMS_RETAINED (C-75.5) with one applied item and one retained", () => {
  const { answer: r, seen } = perItemRetained();
  assert.ok(r.ok === false, "the set is refused with items retained");
  assert.deepEqual([r.ok, r.reason, r.code, r.check, r.translation],
    [false, "SET_ITEMS_RETAINED", "SET_ITEMS_RETAINED", "C-75.5", PER_ITEM_CHECKS.SET_ITEMS_RETAINED.translation]);
  assert.deepEqual([r.op, r.weight, r.count, r.applied, r.retained], ["taskresolve", "per-item", 2, 1, 1]);
  assert.ok(r.items, "the refusal lists its items");
  assert.deepEqual(r.items.map((i) => [i.index, i.outcome]), [[0, "applied"], [1, "retained"]]);
  const retained = r.items[1];
  assert.ok(retained && "reason" in retained, "the retained item carries its reason");
  assert.equal(retained.reason, "SET_ITEM_MALFORMED");
  assert.deepEqual(seen, [{ id: "a", actor: "m" }], "the act ran for the item that applies alone");
});

test("R21 R80: tableDeclarationRefusals answers TABLE_DECLARED naming its holder, TABLE_NAME_INVALID and TABLE_CLASS_UNKNOWN", () => {
  const r = tableDeclarationRefusals("tx", { by: "holder" });
  assert.deepEqual(r.first, { ok: true });
  for (const x of [r.declaredAgainByPurge, r.declaredAgainByTable]) {
    assert.ok(x.ok === false, "a second declaration is refused");
    assert.deepEqual([x.ok, x.code, x.check, x.table, x.declaredBy], [false, "TABLE_DECLARED", "C-102.27", "tx", "holder"]);
    assert.equal(x.module, "holder-again");
  }
  const { invalidName, unknownClass } = r;
  assert.ok(invalidName.ok === false && unknownClass.ok === false, "a bad name and an unknown class are refused");
  assert.deepEqual([invalidName.code, invalidName.check], ["TABLE_NAME_INVALID", "C-102.26"]);
  assert.deepEqual([unknownClass.code, unknownClass.check, unknownClass.class], ["TABLE_CLASS_UNKNOWN", "C-102.22", "purge"]);
});
