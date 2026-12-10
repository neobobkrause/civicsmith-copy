/* money-checks R4, R5, R11, R12: detectors as data, versioned, switched per project; the ops map. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, shareDetector, SHARE_RECIPE, ALICE, ADMIN_BOB, MACHINE, withFields, reasonOf, definedOf, ranOf, found,
         isMembers } from "./fixture.mjs";
import { moneyChecksOps, SHIPPED } from "../../../src/money-checks/index.mjs";
/** @import { ActArgs } from "../../../src/money-checks/index.mjs" */

test("R4: defineDetector's refusals, each writing nothing", () => {
  const w = world();
  const before = w.snapshot();
  /** @type {[ActArgs, string][]} */
  const cases = [
    [{ label: "" }, "NO_LABEL"],
    [{ population: null }, "NO_POPULATION"],
    [{ population: { per: "person" } }, "BAD_POPULATION"],
    [{ population: { per: "fact", kinds: [] } }, "BAD_POPULATION"],
    [{ population: { per: "fact", wards: ["x"] } }, "BAD_POPULATION"],
    [{ condition: { ...SHARE_RECIPE, method: "bio-calc/9" } }, "BAD_RECIPE"],
    [{ condition: { ...SHARE_RECIPE, steps: [...SHARE_RECIPE.steps.slice(0, 3), { op: "eval", as: "x", code: "1" }], output: "x" } }, "BAD_RECIPE"],
    [{ condition: { ...SHARE_RECIPE, output: "portion" } }, "BAD_RECIPE"],
    [{ condition: { ...SHARE_RECIPE, inputs: [...SHARE_RECIPE.inputs, { name: "other", kind: "table" }] } }, "BAD_RECIPE"],
    [{ parameters: [] }, "BAD_RECIPE"],
    [{ parameters: [{ name: "share", value: "0.5", citation: "" }] }, "MONEY_CHECK_NO_CITATION"],
    [{ parameters: [{ name: "share", value: "half", citation: "x" }] }, "BAD_VALUE"],
    [{ denominator: " " }, "NO_DENOMINATOR"],
    [{ derivation: "" }, "NO_DERIVATION"],
    [{ detectorId: "md-none" }, "NO_SUCH_DETECTOR"],
  ];
  for (const [over, code] of cases) assert.equal(reasonOf(w.c.defineDetector(shareDetector(over))), code, code);
  assert.deepEqual(w.snapshot(), before);
  /* calc-grammar's refusal is carried with its step */
  const r = w.c.defineDetector(shareDetector({ condition: { ...SHARE_RECIPE, method: "bio-calc/9" } }));
  const first = ("errors" in r ? r.errors : undefined)?.[0];
  assert.ok(isMembers(first), "the refusal carries calc-grammar's errors");
  assert.equal(first.code, "METHOD_UNKNOWN");
});

test("R4: an author that is not a member (a machine credential, class:<cls>, or none) is refused MEMBER_ACT_ONLY before any other refusal, writing nothing", () => {
  const w = world();
  const before = w.snapshot();
  /** @type {ActArgs} */
  const broken = { label: "", population: null, condition: null, parameters: "x", denominator: "", derivation: "", detectorId: "md-none" };
  /** @type {readonly ActArgs[]} */
  const overs = [{}, broken];
  for (const by of [MACHINE, "class:shipped", "class:probe", "class:daemon", "", "  ", null, undefined]) {
    for (const over of overs) {
      const r = w.c.defineDetector(shareDetector(withFields(over, { by })));
      assert.equal(reasonOf(r), "MEMBER_ACT_ONLY", `${String(by)} ${JSON.stringify(over)}`);
      assert.equal(r.ok, false);
    }
  }
  const bare = w.c.defineDetector({ label: "x" });
  assert.equal(reasonOf(bare), "MEMBER_ACT_ONLY");
  assert.equal(reasonOf(w.c.defineDetector()), "MEMBER_ACT_ONLY");
  assert.deepEqual(w.snapshot(), before);
  /* a member's own definition passes the same gate */
  assert.equal(w.c.defineDetector(shareDetector()).ok, true);
});

test("R4: a condition or population naming a person entity is refused SUBJECT_IS_PERSON", () => {
  const w = world();
  w.entityAs("ENT-2026-0300", "person");
  w.entityAs("ENT-2026-0301", "institution");
  /** @param {string} ent */
  const naming = (ent) => ({ ...SHARE_RECIPE, steps: [{ op: "select", as: "mine", from: "facts", where: [{ field: "to_entity", test: "eq", value: ent }] },
    { op: "share", as: "portion", part: "mine", whole: "facts", field: "amount" }, { op: "compare", as: "past", a: "portion", b: "share" }] });
  const r = w.c.defineDetector(shareDetector({ condition: naming(w.id("ENT-2026-0300")) }));
  assert.equal(reasonOf(r), "SUBJECT_IS_PERSON");
  assert.equal("entity" in r ? r.entity : undefined, w.id("ENT-2026-0300"));
  assert.equal(w.c.defineDetector(shareDetector({ condition: naming(w.id("ENT-2026-0301")) })).ok, true);
});

test("R12: no HYP- id is an input, subject or parameter of a check or detector", () => {
  const w = world();
  const hyp = "HYP-2026-0001";
  const cond = { ...SHARE_RECIPE, steps: [{ op: "select", as: "mine", from: "facts", where: [{ field: "to_entity", test: "eq", value: hyp }] },
    { op: "share", as: "portion", part: "mine", whole: "facts", field: "amount" }, { op: "compare", as: "past", a: "portion", b: "share" }] };
  assert.equal(reasonOf(w.c.defineDetector(shareDetector({ condition: cond }))), "HYPOTHESIS_NOT_INPUT");
  assert.equal(reasonOf(w.c.defineDetector(shareDetector({ parameters: [{ name: "share", value: "0.5", citation: hyp }] }))), "HYPOTHESIS_NOT_INPUT");
  assert.equal(reasonOf(w.c.stateParameter({ check: "junction_stages", name: "award_stage", value: hyp, citation: "x", by: ALICE })), "HYPOTHESIS_NOT_INPUT");
  assert.equal(reasonOf(w.c.stateParameter({ check: "change_orders_past_share", name: "share", value: "0.1", citation: "x", contract: hyp, by: ALICE })),
               "HYPOTHESIS_NOT_INPUT");
  assert.equal(w.count("money_detector_versions"), SHIPPED.length);
});

test("R4: a member's definition is theirs; a change is a new version, earlier versions kept; shipped ones are data", () => {
  const w = world();
  const d = definedOf(w.c.defineDetector(shareDetector()));
  assert.equal(d.ok, true);
  assert.equal(d.origin, "member");
  assert.equal(d.version, 1);
  const d2 = definedOf(w.c.defineDetector(shareDetector({ detectorId: d.detector_id, label: "payee share, revised", by: ADMIN_BOB })));
  assert.equal(d2.version, 2);
  const listed = w.c.detectors({ viewer: ALICE }).detectors;
  const mine = found(listed.find((x) => x.detector_id === d.detector_id), "the member's detector");
  assert.deepEqual(mine.versions.map((v) => [v.version, v.label, v.by]), [[1, "payee share", ALICE], [2, "payee share, revised", ADMIN_BOB]]);
  assert.equal(mine.by, ALICE);
  const s = found(SHIPPED[0], "the first shipped detector");
  const shipped = found(listed.find((x) => x.detector_id === s.detectorId), "the shipped detector");
  assert.equal(shipped.origin, "shipped");
  assert.equal(shipped.versions[0]?.parameters?.[0]?.value, null);
  /* a member states the shipped detector's threshold by a new version; it stays shipped in origin */
  const s2 = definedOf(w.c.defineDetector({ detectorId: s.detectorId, label: s.label, population: s.population, condition: s.condition,
    denominator: s.denominator, derivation: s.derivation, parameters: [{ name: "share", value: "0.4", citation: "our own word" }], by: ALICE }));
  assert.equal(s2.version, 2);
  assert.equal(s2.origin, "shipped");
});

test("R5: switchDetector is a member's act per project; off raises nothing for it; detectors answers the switch", () => {
  const w = world();
  w.project("PROJ-2026-0001-a", ["alice"]);
  w.project("PROJ-2026-0002-b", ["bob"]);
  const d = definedOf(w.c.defineDetector(shareDetector()));
  /** @type {ActArgs} */
  const base = { detectorId: d.detector_id, project: "PROJ-2026-0001-a", on: false, by: ALICE };
  assert.equal(reasonOf(w.c.switchDetector(withFields(base, { by: MACHINE }))), "MEMBER_ACT_ONLY");
  assert.equal(reasonOf(w.c.switchDetector(withFields(base, { detectorId: "md-x" }))), "NO_SUCH_DETECTOR");
  assert.equal(reasonOf(w.c.switchDetector(withFields(base, { project: "" }))), "NO_PROJECT");
  assert.equal(reasonOf(w.c.switchDetector(withFields(base, { project: "PROJ-2026-0002-b" }))), "NO_SUCH_PROJECT");
  assert.equal(reasonOf(w.c.switchDetector(withFields(base, { on: "no" }))), "NO_SWITCH");
  assert.equal(w.c.switchDetector(base).ok, true);
  /** @param {string} viewer */
  const sw = (viewer) => found(w.c.detectors({ viewer }).detectors.find((x) => x.detector_id === d.detector_id), "the detector").switches;
  assert.deepEqual(sw(ALICE), [{ project: "PROJ-2026-0001-a", on: false }]);
  /* with no act a detector is off in a project (R6, N607) */
  assert.equal(found(w.c.detectors({ viewer: ALICE }).detectors.find((x) => x.detector_id === d.detector_id), "the detector").default_switch, "off");
  assert.equal(w.c.switchDetector(withFields(base, { on: true })).ok, true);
  assert.deepEqual(sw(ALICE), [{ project: "PROJ-2026-0001-a", on: true }]);
  assert.equal(w.count("money_detector_switches"), 2);
  /* a project the viewer cannot see is not listed */
  w.c.switchDetector(withFields(base, { project: "PROJ-2026-0002-b", by: ADMIN_BOB }));
  assert.deepEqual(sw(ALICE).map((s) => s.project), ["PROJ-2026-0001-a"]);
  /* each detector answers its gate (none yet) */
  assert.equal(w.c.detectors({ viewer: ALICE }).detectors[0]?.versions[0]?.gate, null);
});

test("R11: the ops map has one arm per act and read, reading the stamps the control plane sets", () => {
  const w = world();
  const url = new URL("https://x/?viewer=member%3Aalice&project=PROJ-2026-0001-a&contract=&check=junction_stages");
  const ops = moneyChecksOps(w.c, url, shareDetector());
  assert.deepEqual(Object.keys(ops).sort(), ["moneyamountchecks", "moneycheckparam", "moneycheckparams", "moneydetectordefine",
    "moneydetectorgate", "moneydetectors", "moneydetectorsrun", "moneydetectorswitch", "moneyjunction", "moneynoticed"]);
  assert.equal(ops.moneydetectordefine().ok, true);
  assert.equal(reasonOf(ops.moneyamountchecks()), "NO_CONTRACT");
  assert.equal(ops.moneycheckparams().ok, true);
  assert.equal(ops.moneydetectors().ok, true);
  assert.equal(reasonOf(ops.moneynoticed()), "NO_SUCH_PROJECT");
  /* the body cannot set the viewer: a read takes it from the URL */
  const ops2 = moneyChecksOps(w.c, new URL("https://x/?project=PROJ-2026-0001-a"), { viewer: "admin" });
  w.project("PROJ-2026-0001-a", ["bob"]);
  assert.equal(reasonOf(ops2.moneynoticed()), "NO_SUCH_PROJECT");
});

test("R11 (N618): op=moneydetectorsrun runs only for the machine (class:daemon) or an administrator; anyone else is refused NOT_AN_ADMIN and nothing runs", () => {
  const w = world();
  w.entityAs("ENT-2026-0010", "institution");
  w.entityAs("ENT-2026-0011", "institution");
  w.factAs("MNY-2026-f1", { to: "ENT-2026-0010", amount: "700" });
  w.factAs("MNY-2026-f2", { to: "ENT-2026-0011", amount: "100" });
  w.switchOn(definedOf(w.c.defineDetector(shareDetector())).detector_id);
  const url = new URL("https://x/");
  const before = w.snapshot();
  for (const by of [ALICE, "member:carol", "class:probe", "class:shipped", "", null, undefined, "admin-ish"]) {
    const r = moneyChecksOps(w.c, url, { by, budgetMs: 10_000 }).moneydetectorsrun();
    assert.equal(reasonOf(r), "NOT_AN_ADMIN", String(by));
    assert.equal(r.ok, false);
  }
  assert.equal(reasonOf(moneyChecksOps(w.c, url, null).moneydetectorsrun()), "NOT_AN_ADMIN");
  assert.deepEqual(w.snapshot(), before);
  const machine = ranOf(moneyChecksOps(w.c, url, { by: MACHINE, budgetMs: 10_000 }).moneydetectorsrun());
  assert.equal(machine.ok, true);
  assert.equal(machine.written, 1);
  const admin = ranOf(moneyChecksOps(w.c, url, { by: ADMIN_BOB }).moneydetectorsrun());
  assert.equal(admin.ok, true);
  assert.equal(admin.unchanged, 1);
  assert.equal(admin.budget_ms, 1000);
  /* the guard reads the author before the budget: a member's bad budget is still NOT_AN_ADMIN */
  assert.equal(reasonOf(moneyChecksOps(w.c, url, { by: ALICE, budgetMs: 0 }).moneydetectorsrun()), "NOT_AN_ADMIN");
  assert.equal(reasonOf(moneyChecksOps(w.c, url, { by: MACHINE, budgetMs: 0 }).moneydetectorsrun()), "NO_BUDGET");
});
