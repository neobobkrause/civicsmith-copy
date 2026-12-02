/* record-core R85, R86 (T51; B2, K4259): `allocid` is declared in DECLARED_OPS beside the ops map, and its declaration holds
   against the arm as the door runs it (test-support R15); an allocid call with no prefix or no year is refused naming what
   it lacks and allocates nothing, the same call with both allocating as before (R86). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { DECLARED_OPS, recordCoreOps, recordOf, RECORD_CORE_CHECKS } from "../../../src/record-core/index.mjs";
import { localize } from "../../../src/setup-words/index.mjs";
import { declaredOpHolds } from "../../declared-ops.mjs";
import { storage } from "./storage.mjs";
/** @import { RecordCore, OpsUrl, Refusal, MintExhausted, Row } from "../../../src/record-core/index.mjs" */
/** @import { TestStorage } from "./storage.mjs" */
/** What the allocid arm answers. @typedef {{id: string} | MintExhausted | Refusal} AllocAnswer */

/** @returns {{s: TestStorage, rc: RecordCore}} */
const fresh = () => { const s = storage(); const rc = recordOf({ storage: s }); rc.migrate(); return { s, rc }; };
/** @param {TestStorage} s @param {string} q @param {...unknown} a @returns {Row[]} */
const rows = (s, q, ...a) => [...s.sql.exec(q, ...a)];
/** @param {string} op @param {{[field: string]: string}} [params] @returns {OpsUrl} */
const opsUrl = (op, params = {}) => {
  const u = new URL(`https://plane.invalid/?op=${op}`);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  return { searchParams: { get: (name) => u.searchParams.get(name), has: (name) => u.searchParams.has(name) } };
};
/* the door's arm, as the router calls it: the fields as the query, the body absent */
/** @param {RecordCore} rc @param {{[field: string]: string}} params @returns {AllocAnswer} */
const allocid = (rc, params) => recordCoreOps(rc, opsUrl("allocid", params), null, {}).allocid();
/* two successful allocations answer the same thing whatever counter each reached; a refusal is the same when its code is */
/** @param {AllocAnswer} x @returns {string | undefined} */
const idOf = (x) => ("id" in x && typeof x.id === "string" ? x.id : undefined);
/** @param {AllocAnswer} x @returns {string | undefined} */
const codeOf = (x) => ("reason" in x ? x.reason : undefined);
/** @param {AllocAnswer} x @param {AllocAnswer} y @returns {boolean} */
const sameAnswer = (x, y) => (idOf(x) === undefined) === (idOf(y) === undefined) && codeOf(x) === codeOf(y);

test("R85 record-core declares allocid as a substrate write that admin, member and probe callers may send", () => {
  const d = DECLARED_OPS["allocid"];
  assert.deepEqual(d.classes, ["admin", "member", "probe"]);
  assert.equal(d.mutating, true);
  assert.equal(d.weight, "substrate");
  assert.equal(d.needs, "contribute");
  assert.deepEqual(d.fields, { accepts: ["prefix", "year"], requires: ["prefix", "year"] });
  assert.equal(d.description, localize("record-core.declared.allocid", "substrate: id allocation"));
});

test("R85 record-core declares allocid: its requires alone raise no refusal naming a declared field, each missing one is refused naming it, and a field outside accepts is dropped", async () => {
  await declaredOpHolds({ op: "allocid", declaration: DECLARED_OPS["allocid"], same: sameAnswer, outside: undefined,
    /** @param {{[field: string]: string}} fields */
    call: (fields) => { const { rc } = fresh(); return allocid(rc, fields); } });
});

test("R86 allocIdOp refuses a call with no prefix, or with no year, naming what it lacks, and allocates nothing (control: both given allocates)", () => {
  const { s, rc } = fresh();
  const noPrefix = allocid(rc, { year: "2026" });
  assert.ok("ok" in noPrefix);
  assert.equal(noPrefix.ok, false);
  assert.equal(noPrefix.code, "ALLOCID_PREFIX_REQUIRED");
  assert.equal(noPrefix.check, RECORD_CORE_CHECKS.ALLOCID_PREFIX_REQUIRED.check);
  const noYear = allocid(rc, { prefix: "INFO" });
  assert.ok("ok" in noYear);
  assert.equal(noYear.ok, false);
  assert.equal(noYear.code, "ALLOCID_YEAR_REQUIRED");
  assert.equal(noYear.check, RECORD_CORE_CHECKS.ALLOCID_YEAR_REQUIRED.check);
  assert.deepEqual(rows(s, `SELECT scope FROM seq`), [], "no counter stepped by a refused call");
  assert.deepEqual(allocid(rc, { prefix: "INFO", year: "2026" }), { id: "INFO-2026-0001" }, "control: both given allocates");
});
