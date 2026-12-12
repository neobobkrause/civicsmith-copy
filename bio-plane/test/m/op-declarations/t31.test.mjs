/* op-declarations R15 and R16: the specs of `wizard-scripts`' ops (N528; DEC-120, DEC-121; wizard-scripts R3–R16) and of
   `case-import`'s watch ops (N534; DEC-101 (3); case-import R17) — each compared whole with the stamps its lists name,
   both session sets and its NEEDS row, in the form of R14's tests in `t28.test.mjs`. Each comparison has a negative
   control: a drifted table is seen. */
import { test } from "node:test";
import assert from "node:assert/strict";
import * as O from "../../../src/op-declarations/index.mjs";
import { caseImportOps } from "../../../src/case-import/index.mjs";
import { wizardScriptsOps } from "../../../src/wizard-scripts/index.mjs";
import { REGISTERED } from "./register-owners.mjs";

/** @import { OpSpec } from "../../../src/op-declarations/index.mjs" */
/* A stand-in past a provider's stated kind, handed as it is: its kind left unstated until the provider takes what this
   file hands (ARCH, "A conversion leaves unstated what a provider cannot yet take"). */
/** @param v */
const unstated = (v) => v;

const { OPS, SESSION_OPS, NEEDS, UNATTENDED_BY_DECISION, ACT_GATE, PLAN_RUN_SCOPE } = O;
/** a value the test reads on; absent, it throws a TypeError, as reading a member of it would
 *  @template T @param {T | null | undefined} v @param {string} what @returns {T} */
const must = (v, what) => {
  if (v === null || v === undefined) throw new TypeError(`${what} is absent`);
  return v;
};
/** A list, its items still to be read as `unknown`. @typedef {readonly unknown[]} List */
/** @param {unknown} v @returns {v is List} */
const isList = (v) => Array.isArray(v);
/** @type {Array<[string, List]>} every export that is an array, in the namespace's order */
const LISTS = [];
for (const [name, v] of Object.entries(O)) if (isList(v)) LISTS.push([name, v]);
/** @param {string} op @returns {string[]} */
const listsHolding = (op) => LISTS.filter(([, list]) => list.includes(op)).map(([name]) => name).sort();
/** @param {OpSpec} spec @returns {unknown} */
const plain = (spec) => ({ ...spec, ...(isList(spec.classes) ? { classes: [...spec.classes] } : {}),
                           ...(isList(spec.machineClasses) ? { machineClasses: [...spec.machineClasses] } : {}) });
/** @type {OpSpec} */
const SESSION_ONLY = { classes: ["admin", "member"], machineClasses: [], mutating: false };
/** @type {OpSpec} */
const ANY = { classes: ["admin", "member", "probe"], mutating: false };
/** @param {string} op @param {string} cls @returns {boolean} */
const admitsBearer = (op, cls) => {
  const spec = must(OPS[op], op);
  return isList(spec.classes)
    && (isList(spec.machineClasses) ? spec.machineClasses : spec.classes).includes(cls);
};
/* An agent credential is admitted only to an op a member reaches with no machineClasses and no bearer fence (R2). */
/** @param {string} op @returns {boolean} */
const agentReachable = (op) => {
  const spec = must(OPS[op], op);
  return isList(spec.classes) && spec.classes.includes("member")
    && !isList(spec.machineClasses) && !O.GOVERNANCE_ACTIONS.includes(op) && !O.IDENTITY_ACTIONS.includes(op);
};

/* The stamps each list confers at the door (control-plane reads the lists, its R50, R52). */
/** @type {{readonly [list: string]: readonly string[]}} */
const STAMPS = { WIZARD_SCRIPTS_ACTIONS: ["viewer"], WIZARD_SCRIPTS_AUTHOR: ["author"], WIZARD_SCRIPTS_BY: ["by"],
                 WIZARD_PROPOSAL_ACTIONS: ["proposer"], WIZARD_PROGRESS_ACTIONS: [], WIZARD_SCRIPTS_READS: ["viewer"],
                 WIZARD_CHECK_READS: [], CASE_IMPORT_ACTIONS: ["viewer"], CASE_IMPORT_BY: ["by"] };
/** @param {string} op @param {readonly string[]} [lists] @returns {string[]} */
const stampsOf = (op, lists = listsHolding(op)) => [...new Set(lists.flatMap((l) => STAMPS[l] ?? []))].sort();

/* R15's ops as it lists them: spec, lists, stamps, NEEDS row, and whether an `ai` credential may reach it. */
/** @typedef {{readonly spec: OpSpec, readonly like?: string, readonly needs: string | null, readonly lists: readonly string[],
 *    readonly stamps: readonly string[], readonly ai: boolean}} Row  an op's expected spec, NEEDS row, lists, stamps and agent reach */
/** @param {readonly string[]} lists @param {readonly string[]} stamps @returns {Row} */
const MEMBER_ACT = (lists, stamps) => ({ spec: { ...SESSION_ONLY, mutating: true }, needs: "contribute", lists, stamps, ai: false });
/** @type {Row} */
const READ = { spec: SESSION_ONLY, needs: null, lists: ["WIZARD_SCRIPTS_READS"], stamps: ["viewer"], ai: false };
/** @type {{readonly [op: string]: Row}} */
const R15 = {
  wizarddraft:   MEMBER_ACT(["WIZARD_SCRIPTS_ACTIONS", "WIZARD_SCRIPTS_AUTHOR"], ["author", "viewer"]),
  wizardrevise:  MEMBER_ACT(["WIZARD_SCRIPTS_ACTIONS", "WIZARD_SCRIPTS_AUTHOR"], ["author", "viewer"]),
  wizardsubmit:  MEMBER_ACT(["WIZARD_SCRIPTS_ACTIONS", "WIZARD_SCRIPTS_AUTHOR"], ["author", "viewer"]),
  wizardapprove: MEMBER_ACT(["WIZARD_SCRIPTS_ACTIONS", "WIZARD_SCRIPTS_BY"], ["by", "viewer"]),
  wizardretire:  MEMBER_ACT(["WIZARD_SCRIPTS_ACTIONS", "WIZARD_SCRIPTS_BY"], ["by", "viewer"]),
  wizardeditorgrant:  { spec: { ...SESSION_ONLY, mutating: true }, needs: null, lists: ["WIZARD_SCRIPTS_BY"], stamps: ["by"], ai: false },
  wizardeditorrevoke: { spec: { ...SESSION_ONLY, mutating: true }, needs: null, lists: ["WIZARD_SCRIPTS_BY"], stamps: ["by"], ai: false },
  wizardpropose: { spec: { ...ANY, mutating: true }, like: "templatepropose", needs: "contribute",
                   lists: ["WIZARD_PROPOSAL_ACTIONS", "WIZARD_SCRIPTS_ACTIONS"], stamps: ["proposer", "viewer"], ai: true },
  wizardprogress: { spec: { ...SESSION_ONLY, mutating: true }, needs: null, lists: ["WIZARD_PROGRESS_ACTIONS"], stamps: [], ai: false },
  wizards: READ, wizardread: READ, wizardsat: READ, wizarduse: READ, wizardcandidates: READ,
  wizardcheck: { spec: ANY, needs: null, lists: ["WIZARD_CHECK_READS"], stamps: [], ai: true },
};
/** @type {{readonly [op: string]: Row}} */
const R16 = {
  importwatch:   { spec: { ...SESSION_ONLY, mutating: true }, like: "importaccept", needs: "contribute",
                   lists: ["CASE_IMPORT_ACTIONS", "CASE_IMPORT_BY"], stamps: ["by", "viewer"], ai: false },
  importunwatch: { spec: { ...SESSION_ONLY, mutating: true }, like: "importaccept", needs: "contribute",
                   lists: ["CASE_IMPORT_ACTIONS", "CASE_IMPORT_BY"], stamps: ["by", "viewer"], ai: false },
};

/** @type {Array<[string, {readonly [op: string]: Row}, number]>} */
const CASES = [["R15", R15, 15], ["R16", R16, 2]];
for (const [R, ops, n] of CASES) {
  test(`${R}, R2: OPS holds the spec ${R} gives each of its ops — compared whole, none naming ai; only the ops ${R} opens to any credential admit a bearer or an agent credential (negative control: a drifted spec is seen)`, () => {
    assert.equal(Object.keys(ops).length, n);
    for (const [op, want] of Object.entries(ops)) {
      assert.ok(Object.hasOwn(OPS, op), `${op} has no spec`);
      assert.deepEqual(plain(must(OPS[op], op)), want.spec, op);
      if (want.like) assert.deepEqual(plain(must(OPS[op], op)), plain(must(OPS[want.like], want.like)), `${op} as ${want.like}`);
      assert.ok(!JSON.stringify(OPS[op]).includes('"ai"'), op);
      assert.equal(agentReachable(op), want.ai, `${op}: agent credential`);
      for (const cls of ["admin", "member", "probe"]) assert.equal(admitsBearer(op, cls), want.ai, `${op}: ${cls}`);
      assert.equal(admitsBearer(op, "daemon"), false, op);
      assert.ok(!PLAN_RUN_SCOPE.reads.includes(op) && !PLAN_RUN_SCOPE.writes.includes(op), op);
    }
    const first = must(Object.keys(ops)[0], "an op");
    assert.notDeepEqual(plain({ ...must(OPS[first], first), machineClasses: ["admin"] }), must(ops[first], first).spec);
    assert.notDeepEqual(plain({ ...must(OPS[first], first), mutating: !must(OPS[first], first).mutating }), must(ops[first], first).spec);
  });

  test(`${R}, R3: each of ${R}'s ops is in SESSION_OPS.member and SESSION_OPS.admin (the act gate answers session) with the NEEDS row ${R} gives it — contribute for its member acts, a present null otherwise — and none is unattended (negative control: an op with no row reads as needing nothing)`, () => {
    for (const [op, want] of Object.entries(ops)) {
      assert.ok(SESSION_OPS.member.has(op) && SESSION_OPS.admin.has(op), `${op} is not in both session sets`);
      assert.equal(ACT_GATE.mode(op), "session", op);
      assert.ok(Object.hasOwn(NEEDS, op), `${op} has no NEEDS row`);
      assert.equal(NEEDS[op], want.needs, op);
      assert.equal(ACT_GATE.needs(op), want.needs, op);
      assert.ok(!Object.hasOwn(UNATTENDED_BY_DECISION, op), op);
    }
    assert.equal(Object.hasOwn(NEEDS, "wizardnosuch"), false);
    assert.equal(ACT_GATE.needs("wizardnosuch"), null);
    assert.equal(ACT_GATE.mode("wizardnosuch"), "machine");
  });

  test(`${R}, R4: the act lists name each of ${R}'s ops' stamps, and no list of another module names one (negative control: a stamped op moved out of a list loses that stamp)`, () => {
    for (const [op, want] of Object.entries(ops)) {
      assert.deepEqual(listsHolding(op), [...want.lists].sort(), op);
      assert.deepEqual(stampsOf(op), want.stamps, op);
    }
    const first = must(Object.keys(ops)[0], "an op");
    assert.deepEqual(stampsOf(first, []), []);
    assert.deepEqual(stampsOf("nosuchop"), []);
  });
}

test("R15, R4: the wizard lists are exactly R15's ops — the progress tally and the check stamp nothing that names a member, the proposal names its proposer and never an author", () => {
  assert.deepEqual([...O.WIZARD_SCRIPTS_ACTIONS], ["wizarddraft", "wizardrevise", "wizardsubmit", "wizardapprove", "wizardretire",
                                                   "wizardpropose"]);
  assert.deepEqual([...O.WIZARD_SCRIPTS_AUTHOR], ["wizarddraft", "wizardrevise", "wizardsubmit"]);
  assert.deepEqual([...O.WIZARD_SCRIPTS_BY], ["wizardapprove", "wizardretire", "wizardeditorgrant", "wizardeditorrevoke"]);
  assert.deepEqual([...O.WIZARD_PROPOSAL_ACTIONS], ["wizardpropose"]);
  assert.deepEqual([...O.WIZARD_PROGRESS_ACTIONS], ["wizardprogress"]);
  assert.deepEqual([...O.WIZARD_SCRIPTS_READS], ["wizards", "wizardread", "wizardsat", "wizarduse", "wizardcandidates"]);
  assert.deepEqual([...O.WIZARD_CHECK_READS], ["wizardcheck"]);
  const wizardLists = LISTS.filter(([name]) => name.startsWith("WIZARD_"));
  assert.deepEqual([...new Set(wizardLists.flatMap(([, l]) => l))].sort(), Object.keys(R15).sort());
  for (const op of ["wizardprogress", "wizardcheck"])
    for (const s of ["author", "by", "viewer", "proposer"]) assert.ok(!stampsOf(op).includes(s), `${op}: ${s}`);
  assert.ok(!stampsOf("wizardpropose").includes("author") && !O.QUERY_AUTHOR_ACTIONS.includes("wizardpropose"));
});

test("R16, R6: every op case-import's ops map serves has a spec and is named by the tables, the watch ops among them; case-import's acts list names exactly the map's mutating ops (negative control: an op added to the map without a spec is seen)", () => {
  const served = Object.keys(caseImportOps(unstated({}), new URL("https://instance.invalid/"), {}));
  for (const op of Object.keys(R16)) assert.ok(served.includes(op), `${op} is not served`);
  /* an op case-import declares that no act list names is stamped by its declaration (R80, K3268): read, not listed */
  const DECLARED = Object.keys(must(REGISTERED["case-import"], "case-import's declarations"));
  const declaredOnly = (/** @type {string} */ op) => DECLARED.includes(op) && listsHolding(op).length === 0;
  for (const op of served) {
    assert.ok(Object.hasOwn(OPS, op) && Object.hasOwn(NEEDS, op), `${op}: no spec or NEEDS row`);
    assert.ok(SESSION_OPS.member.has(op) && SESSION_OPS.admin.has(op), op);
    if (declaredOnly(op)) assert.deepEqual([...must(O.OP_STAMPS[op], op)].sort(), [...(must(must(REGISTERED["case-import"], "case-import's declarations")[op], op).stamps ?? ["viewer"])].sort(), op);
  }
  assert.deepEqual([...O.CASE_IMPORT_ACTIONS].sort(), served.filter((op) => must(OPS[op], op).mutating && !declaredOnly(op)).sort());
  assert.deepEqual([...O.CASE_IMPORT_BY].sort(), served.filter((op) => must(OPS[op], op).mutating && !declaredOnly(op)).sort());
  assert.deepEqual([...served, "importwatchall"].filter((op) => !Object.hasOwn(OPS, op)), ["importwatchall"]);
});

test("R15, R6: every op R15 declares is a name the door can answer and is named by OPS, NEEDS, an act list and both session sets; the names wizard-scripts does not serve are no op", () => {
  for (const op of Object.keys(R15)) {
    assert.match(op, /^[a-z]+$/, op);
    assert.ok(Object.hasOwn(OPS, op) && Object.hasOwn(NEEDS, op), op);
    assert.ok(listsHolding(op).length > 0, `${op} is in no act list`);
    assert.ok(SESSION_OPS.member.has(op) && SESSION_OPS.admin.has(op), op);
  }
  /* Only R15's fifteen are wizard ops: no abandon event (wizard-scripts R15), no delete (R9: retired, never deleted). */
  assert.deepEqual(Object.keys(OPS).filter((op) => op.startsWith("wizard")).sort(), Object.keys(R15).sort());
  for (const op of ["wizardabandon", "wizarddelete", "wizardedit", "recipes"]) assert.ok(!Object.hasOwn(OPS, op), op);
});

test("R15, R6: every op wizard-scripts' ops map serves has a spec and is named by the tables, and the map serves exactly R15's fifteen beside its T34 family (`startfrom`, `baseupdates`; R15, R28) — the wizard lists name exactly the fifteen, its mutating ops the acts and its reads the reads (negative control: an op added to the map without a spec is seen)", () => {
  /* the map's names alone are read here, and no arm is run: it is handed an instance with no member, which
     wizard-scripts' `WizardScripts` is not, so unstated */
  const all = Object.keys(wizardScriptsOps(unstated({}), new URL("https://instance.invalid/"), {}));
  const family = Object.keys(must(O.OP_FAMILIES["wizard-scripts"], "wizard-scripts' family").kinds);
  for (const op of all.filter((o) => family.includes(o))) assert.ok(Object.hasOwn(OPS, op) && Object.hasOwn(O.OP_STAMPS, op), op);
  assert.deepEqual(all.filter((o) => family.includes(o)).sort(), ["baseupdates", "startfrom"]);
  const served = all.filter((o) => !family.includes(o));
  assert.deepEqual([...served].sort(), Object.keys(R15).sort());
  for (const op of served) {
    assert.ok(Object.hasOwn(OPS, op) && Object.hasOwn(NEEDS, op), `${op}: no spec or NEEDS row`);
    assert.ok(listsHolding(op).some((l) => l.startsWith("WIZARD_")), `${op} is in no wizard list`);
    assert.ok(SESSION_OPS.member.has(op) && SESSION_OPS.admin.has(op), op);
  }
  const wizardOps = (/** @type {RegExp} */ re) => [...new Set(LISTS.filter(([name]) => re.test(name)).flatMap(([, l]) => l))].sort();
  assert.deepEqual(wizardOps(/^WIZARD_.*(ACTIONS|AUTHOR|BY)$/), served.filter((op) => must(OPS[op], op).mutating).sort());
  assert.deepEqual(wizardOps(/^WIZARD_.*READS$/), served.filter((op) => !must(OPS[op], op).mutating).sort());
  /* The tally route the door calls from within itself is no op of the map and has no spec (R6; K1396). */
  assert.ok(!served.includes("wizardrefusaltally") && !Object.hasOwn(OPS, "wizardrefusaltally"));
  assert.deepEqual([...served, "wizarddelete"].filter((op) => !Object.hasOwn(OPS, op)), ["wizarddelete"]);
});
