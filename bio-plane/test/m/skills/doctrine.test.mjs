import { test } from "node:test";
import assert from "node:assert/strict";
import * as pack from "../../../src/skillpack.mjs";
import * as doctrine from "../../../src/skilldoctrine.mjs";
import { OBSERVATION_LEVELS, OBSERVATION_STATES, DEFINITIVE_STATES } from "../../../src/observation-log/index.mjs";
import { RUN_BOUNDS, RUN_ENDINGS, AI_RUN_CHECKS } from "../../../src/run-rules/index.mjs";
import * as strength from "../../../src/strength/index.mjs";
import { SUGGEST_LEVELS, SUGGEST_CHECKS } from "../../../src/run-productions/index.mjs";
import * as deployment from "../../../src/run-rules/index.mjs";
import { AI_RUN_OPEN_CHECKS } from "../../../src/run-rules/index.mjs";
import { RECOMMEND_PROMPT } from "../../../src/contradiction.mjs";
import { BASIS_ROLES, EARNED_GRADE_SOURCES } from "../../../src/record-grammar/index.mjs";
import { BASIS_VERSION_CHECKS, CONCLUDE_ACT_CHECKS } from "../../../src/basis-versions/index.mjs";
import { ROOT, SRC, owners, read, norm, foundIn, section, canonDocuments, published, stringLiterals, isList, isFields,
         valuesOf, entriesOf } from "./fixture.mjs";
/** @import { AnyFields } from './fixture.mjs' */

const { DEFERRED_ROWS, JUDGED_ROWS, TABLE_SOURCE, CLAUSES, controlFlowAuthority, CONTROL_FLOW_AUTHORITY,
        PROHIBITIONS, PERMITTED_AUTO_COMPOSITION, SURVEY_SOURCE, DESIGN_SOURCE, DEPLOYMENT_SEQUENCE, GATE_ADDRESS,
        absenceByLevel, reportsAs, LICENSES_A_CONCLUSION, LICENSES_NOTHING, FACTS_SOURCE, SEQUENCING_SOURCE,
        judgementLayers, JUDGEMENT_VERSION, JUDGEMENT_ID, JUDGEMENT_EDITION } = doctrine;
const IS = "docs/development/INVESTIGATIVE-SESSION.md";
const FRAMEWORK = "docs/architecture/BIO_Content_Framework_v0_10.md";

/* §14b.4's table, both columns, as the design document holds it. */
function table() {
  const lines = read(TABLE_SOURCE).split("\n");
  const h = lines.findIndex((l) => /^\| deterministic — code, not skill \| the model's judgement \|$/.test(l));
  assert.ok(h >= 0, "§14b.4's table is where TABLE_SOURCE says");
  /** @type {string[][]} */
  const rows = [];
  for (let i = h + 2; i < lines.length && (lines[i] ?? "").startsWith("|"); i++)
    rows.push((lines[i] ?? "").split("|").slice(1, -1).map((c) => c.trim()));
  return { left: rows.map((r) => r[0]), right: rows.map((r) => r[1]).filter((c) => c !== "—") };
}

/* Every C-number a keyed row of an owner's family carries, for the families the doctrine reads its numbers from:
   strength's, run-productions', run-rules' (C-22.7 is held only in run-rules' AI_RUN_CHECKS, its R11; N299, K617),
   basis-versions' (C-25, C-32.2) and the fence owners' (the fixture's `owners`). The check catalogue is read
   nowhere (rule 1). */
/** @returns {Set<string>} */
function keyedNumbers() {
  /** @type {Set<string>} */
  const out = new Set();
  /** @type {readonly unknown[]} */
  const families = [strength.VERSION_STRENGTH_CHECKS, SUGGEST_CHECKS, AI_RUN_CHECKS, BASIS_VERSION_CHECKS,
                    CONCLUDE_ACT_CHECKS, ...valuesOf(owners)];
  for (const rows of families) {
    if (!isFields(rows)) throw new TypeError("a check family is an object");
    for (const row of Object.values(rows)) if (isFields(row) && typeof row.check === "string") out.add(row.check);
  }
  return out;
}
/* The one number R15 lets the doctrine type: C-32.6, whose holder (case-authoring) is later in the order (P4; K787
   (6), K811). C-2.8 is read from inquiry-grammar's keyed rows since its T33 job (K1609). */
const TYPED = ["C-32.6"];

/* An export called with any two arguments, as R24 drives every function export. */
/** @param {unknown} v @returns {v is (a: unknown, b: unknown) => unknown} */
const isCallable = (v) => typeof v === "function";

/* Every string anywhere inside a value. */
/** @param {unknown} v @returns {string[]} */
const strings = (v) => typeof v === "string" ? [v] : isFields(v) ? Object.values(v).flatMap(strings) : [];

test("R14 DEFERRED_ROWS and JUDGED_ROWS are §14b.4's two columns, verbatim and in order", () => {
  const t = table();
  assert.deepEqual(DEFERRED_ROWS, t.left);
  assert.deepEqual(JUDGED_ROWS, t.right);
  assert.equal(TABLE_SOURCE, IS);
  const granted = new Set(CLAUSES.flatMap((c) => c.judges));
  for (const g of granted) assert.ok(JUDGED_ROWS.includes(g), `the skill's authority is exactly JUDGED_ROWS: ${g}`);
});

test("R15 every clause judges within JUDGED_ROWS and defers within DEFERRED_ROWS, the defers cover DEFERRED_ROWS, and each is enforced by a keyed C-number or says why not", () => {
  const keyed = keyedNumbers();
  /** @type {Set<string>} */
  const ids = new Set();
  for (const c of CLAUSES) {
    assert.ok(!ids.has(c.id), `clause ids are distinct: ${c.id}`); ids.add(c.id);
    assert.ok(Array.isArray(c.judges) && c.judges.every((j) => JUDGED_ROWS.includes(j)), `${c.id} judges`);
    assert.ok(Array.isArray(c.defers) && c.defers.every((d) => DEFERRED_ROWS.includes(d)), `${c.id} defers`);
    assert.ok(Array.isArray(c.enforced_by));
    if (c.enforced_by.length === 0)
      assert.ok(typeof c.unenforced_because === "string" && c.unenforced_because.trim(), `${c.id} says why unenforced`);
    for (const n of c.enforced_by) {
      assert.match(n, /^C-\d+\.\d+$/, `${c.id} cites a C-number`);
      if (TYPED.includes(n)) assert.ok(!keyed.has(n), `${n} is typed, read from no earlier owner's row`);
      else assert.ok(keyed.has(n), `${c.id}'s ${n} is read from an owner's keyed row`);
    }
  }
  assert.deepEqual([...new Set(CLAUSES.flatMap((c) => c.defers))].sort(), [...DEFERRED_ROWS].sort());
  /* Exactly that number is typed: the doctrine's source holds no other C-number literal, and each typed one
     is cited. */
  const literals = SRC.flatMap((f) => stringLiterals(read(f))).filter((l) => /^C-\d+\.\d+$/.test(l));
  assert.deepEqual([...new Set(literals)].sort(), [...TYPED].sort(), "the C-numbers typed in the source");
  const cited = new Set([...CLAUSES, ...PROHIBITIONS].flatMap((x) => x.enforced_by));
  for (const n of TYPED) assert.ok(cited.has(n), `${n} is cited`);
});

test("R16 controlFlowAuthority finds each control-flow pattern and finds none in the clauses' grants, the prohibitions or the deployment record", () => {
  /** @type {{readonly [name: string]: string}} */
  const trips = {
    "a bound stated as a quantity": "Search at most three passes before reporting.",
    "a bound stated as a numeral": "Run 4 fetches and then compose.",
    "a termination condition": "Stop the search when the record is thin.",
    "the termination decision itself": "Decide for yourself when it is enough and report.",
    "self-assessed recall as a stopping rule": "Report once you are satisfied the record is covered.",
    "a loop written as an instruction": "Keep searching until something turns up.",
  };
  assert.deepEqual(Object.keys(trips).sort(), CONTROL_FLOW_AUTHORITY.map((p) => p.name).sort());
  for (const [name, text] of Object.entries(trips)) assert.ok(controlFlowAuthority(text).includes(name), `${name}: ${text}`);
  for (const text of ["Search two versions deep.", "at most two levels", "Iterate while the queue holds items.",
                      "Decide how many sub-sessions to open.", "Continue until you think you have enough."])
    assert.ok(controlFlowAuthority(text).length > 0, `a pass budget or stopping rule: ${text}`);
  for (const odd of [undefined, null, 3, {}, ["stop the loop"]]) assert.deepEqual(controlFlowAuthority(odd), []);
  assert.deepEqual(controlFlowAuthority("the four levels, and what each level's reports mean"), []);
  for (const c of CLAUSES) assert.deepEqual(controlFlowAuthority(c.decides), [], `clause ${c.id}'s decides`);
  for (const p of PROHIBITIONS)
    for (const s of strings(p)) assert.deepEqual(controlFlowAuthority(s), [], `prohibition ${p.id}: ${s}`);
  for (const s of strings(DEPLOYMENT_SEQUENCE)) assert.deepEqual(controlFlowAuthority(s), [], `deployment record: ${s}`);
});

test("R17 five prohibitions, each text and because verbatim in its source, named again in the design document, with what its fence does not reach; the permitted auto-composition is not a sixth", () => {
  assert.deepEqual(PROHIBITIONS.map((p) => p.id), ["no-generated-justification", "no-single-confidence-score",
    "no-connection-density-ranking", "machine-proposed-is-never-a-connection", "no-boilerplate-to-clear-a-gate"]);
  const is = read(IS);
  for (const p of PROHIBITIONS) {
    const src = read(p.source);
    assert.ok([SURVEY_SOURCE, DESIGN_SOURCE].includes(p.source));
    assert.ok(foundIn(src, p.text), `${p.id} text in ${p.source}`);
    assert.ok(foundIn(src, p.because), `${p.id} because in ${p.source}`);
    assert.ok(foundIn(is, p.also_named_in), `${p.id} also named in ${IS}`);
    assert.ok(typeof p.does_not_reach === "string" && p.does_not_reach.trim(), `${p.id} does_not_reach`);
    if (p.enforced_by.length === 0) assert.ok(p.unenforced_because?.trim(), `${p.id} says why unenforced`);
  }
  assert.equal(PROHIBITIONS[4]?.source, DESIGN_SOURCE, "the fifth is the design document's own");
  assert.ok(PROHIBITIONS.slice(0, 4).every((p) => p.source === SURVEY_SOURCE));
  assert.ok(!PROHIBITIONS.some((p) => p.id === PERMITTED_AUTO_COMPOSITION.id), "not a sixth prohibition");
  const survey = read(PERMITTED_AUTO_COMPOSITION.source);
  /** @type {readonly ("text" | "permitted_because" | "the_line" | "and_the_other_side")[]} */
  const permittedKeys = ["text", "permitted_because", "the_line", "and_the_other_side"];
  for (const k of permittedKeys)
    assert.ok(foundIn(survey, PERMITTED_AUTO_COMPOSITION[k]), `permitted ${k} in the survey`);
  assert.ok(foundIn(is, PERMITTED_AUTO_COMPOSITION.also_named_in));
  assert.ok(PERMITTED_AUTO_COMPOSITION.stops_at.startsWith("the first new word"));
  const layer = judgementLayers().prohibitions.body;
  assert.equal(layer.prohibitions, PROHIBITIONS);
  assert.equal(layer.permitted_auto_composition, PERMITTED_AUTO_COMPOSITION);
});

test("R18 R29 the deployment sequence is run-rules' own, re-exported unchanged: check, investigate, extract, plan last, check first, unverified, enforced by the plane's C-109.1, holding no flag, predicate or decision; the gate is agent-worker's, at its address in agent-harness' files", () => {
  /** @type {readonly ("DEPLOYMENT_SEQUENCE" | "GATE_ADDRESS" | "SEQUENCING_SOURCE" | "SEQUENCING_ALSO_NAMED_IN")[]} */
  const reexported = ["DEPLOYMENT_SEQUENCE", "GATE_ADDRESS", "SEQUENCING_SOURCE", "SEQUENCING_ALSO_NAMED_IN"];
  for (const k of reexported)
    assert.equal(doctrine[k], deployment[k], `${k} is run-rules' own export, not a copy`);
  assert.deepEqual(DEPLOYMENT_SEQUENCE.order, ["check", "investigate", "extract", "plan"]);
  assert.equal(DEPLOYMENT_SEQUENCE.order.at(-1), "plan", "R29: the plan mode last (run-rules R14)");
  assert.equal(DEPLOYMENT_SEQUENCE.first_deployed_mode, DEPLOYMENT_SEQUENCE.order[0]);
  assert.equal(DEPLOYMENT_SEQUENCE.verification_recorded, null);
  assert.deepEqual(DEPLOYMENT_SEQUENCE.enforced_by, [AI_RUN_OPEN_CHECKS.AI_RUN_MODE_NOT_DEPLOYED.check]);
  assert.deepEqual(DEPLOYMENT_SEQUENCE.enforced_by, ["C-109.1"]);
  const layer = judgementLayers().deployment_sequence.body;
  assert.equal(layer.sequence, DEPLOYMENT_SEQUENCE, "the rendered layer carries run-rules' object");
  assert.equal(layer.gate, GATE_ADDRESS);
  /* No predicate anywhere, and no flag but run-rules' own for a mode that deploys apart (its R14), which the plane's
     open reads there (DEPLOYED_MODES) and nothing reads from this module. */
  const apartFlag = /^DEPLOYMENT_SEQUENCE\.deploys_apart\.([a-z]+)\.deployed$/;
  /** @param {unknown} v @param {string} path @returns {void} */
  const walk = (v, path) => {
    assert.notEqual(typeof v, "function", `${path} is a function`);
    if (typeof v === "boolean") {
      const m = apartFlag.exec(path);
      assert.ok(m && DEPLOYMENT_SEQUENCE.order.includes(m[1] ?? ""), `${path} is a flag`);
    }
    if (isFields(v)) for (const [k, x] of Object.entries(v)) walk(x, `${path}.${k}`);
  };
  walk(DEPLOYMENT_SEQUENCE, "DEPLOYMENT_SEQUENCE");
  walk(GATE_ADDRESS, "GATE_ADDRESS");
  /* The address names agent-harness' file, which holds the control-flow table agent-worker runs (N586, K1615): a
     string pinned here, never read, since agent-harness is later in the order (P4). */
  assert.equal(GATE_ADDRESS.file, "agent-harness/src/harness.mjs");
  assert.equal(GATE_ADDRESS.modes_export, "MODES");
  assert.equal(GATE_ADDRESS.table_export, "CONTROL_FLOW");
  assert.equal(GATE_ADDRESS.row, "gate-mode");
  assert.equal(DEPLOYMENT_SEQUENCE.gate, GATE_ADDRESS);
  assert.equal(DEPLOYMENT_SEQUENCE.enforced_by_row, 'agent-harness/src/harness.mjs:CONTROL_FLOW["gate-mode"]');
  assert.ok(foundIn(read(SEQUENCING_SOURCE), DEPLOYMENT_SEQUENCE.text), "§2's ruling, verbatim");
});

/* Converted from `test/skillsequencing.test.mjs` (T17 legacy-tests' CONVERT row, skills' share: ARM A5, C1, E2, F2, F3). */
test("R18 the re-exported record names who owns each later mode's enabling condition, what no gate reaches and that it holds no gate, none with control-flow authority; the rendered layer is authored instruction holding no flag", () => {
  const owned = DEPLOYMENT_SEQUENCE.enabling_condition_owned_by;
  assert.equal(typeof owned, "string");
  assert.ok(owned.trim().length > 0, "the enabling condition's owner is named");
  assert.equal(DEPLOYMENT_SEQUENCE.verification_recorded, null, "and no live run is recorded as verified");
  const reach = DEPLOYMENT_SEQUENCE.does_not_reach;
  assert.equal(typeof reach, "string");
  for (const c of DEPLOYMENT_SEQUENCE.enforced_by) assert.ok(reach.includes(c), `does_not_reach names ${c}, the refusal it qualifies`);
  assert.match(reach, /a DEPLOYMENT/, "and the one thing no gate reaches");
  assert.ok(reach.length > 400, "a partial fence states its residue in full");
  const holds = DEPLOYMENT_SEQUENCE.holds_no_gate;
  assert.equal(typeof holds, "string", "a sentence, never a flag");
  assert.match(holds, /refuses nothing/);
  /** @type {readonly ("text" | "role" | "because" | "satisfies" | "also_named_in" | "enabling_condition"
   *    | "enabling_condition_owned_by" | "enables_how" | "does_not_reach" | "holds_no_gate")[]} */
  const fields = ["text", "role", "because", "satisfies", "also_named_in", "enabling_condition",
                  "enabling_condition_owned_by", "enables_how", "does_not_reach", "holds_no_gate"];
  for (const f of fields)
    assert.deepEqual(controlFlowAuthority(String(DEPLOYMENT_SEQUENCE[f] ?? "")), [], f);
  assert.deepEqual(controlFlowAuthority(valuesOf(GATE_ADDRESS).map(String).join(" ")), [], "the gate's address");
  const layer = judgementLayers().deployment_sequence;
  assert.equal(layer.sourcing, "authored");
  assert.match(layer.body.note, /INSTRUCTION/);
  assert.match(layer.body.note, /holds no flag/);
  const rendered = pack.renderPack(published()).disclosed.deployment_sequence;
  assert.deepEqual(rendered, layer, "the pack carries the layer as the doctrine renders it");
});

/* T47 (N949, K2961): R18's wording since `plan`'s deployment (run-rules R14, T46): the order's four members, check and
   plan the deployed modes today, and this module stating the order and deploying none. */
test("R18 (T47) the order has four members with plan last; check and plan are the deployed modes today, read through run-rules, plan by its own flag; this module deploys none, and the layer's note says so and names who owns each later mode's enabling condition", () => {
  const { order, first_deployed_mode: first } = DEPLOYMENT_SEQUENCE;
  assert.equal(order.length, 4, "four members");
  assert.equal(order.at(-1), "plan");
  /* The deployed modes of the order are run-rules' DEPLOYED_MODES, read there and never here: the first, and plan by
     its own flag (deploys_apart). The chain's later members (investigate, extract) are not deployed. */
  assert.deepEqual(deployment.DEPLOYED_MODES.filter((m) => order.includes(m)), [first, "plan"]);
  assert.equal(DEPLOYMENT_SEQUENCE.deploys_apart.plan.deployed, true, "plan deploys by its own flag");
  for (const m of order.slice(1, -1)) assert.ok(!deployment.DEPLOYED_MODES.includes(m), `${m} is not deployed`);
  /* This module deploys none: no export of either file names a deployed set or holds a deploy flag but the
     re-exported order, which is run-rules' own object. */
  for (const ns of [doctrine, pack]) {
    assert.deepEqual(Object.keys(ns).filter((k) => /DEPLOY/i.test(k)).filter((k) => k !== "DEPLOYMENT_SEQUENCE"), [],
      "no deployed set or flag of this module's");
    if ("DEPLOYMENT_SEQUENCE" in ns) assert.equal(ns.DEPLOYMENT_SEQUENCE, deployment.DEPLOYMENT_SEQUENCE);
  }
  const layer = judgementLayers().deployment_sequence;
  const { sequence, ...rest } = layer.body;
  assert.equal(sequence, DEPLOYMENT_SEQUENCE);
  /** @param {unknown} v @param {string} path @returns {void} */
  const noFlag = (v, path) => {
    assert.notEqual(typeof v, "boolean", `${path} is a flag`);
    assert.notEqual(typeof v, "function", `${path} is a predicate`);
    if (isFields(v)) for (const [k, x] of Object.entries(v)) noFlag(x, `${path}.${k}`);
  };
  noFlag(rest, "deployment_sequence.body");
  const note = layer.body.note;
  assert.match(note, /holds no flag of its own, and this module deploys no mode/);
  assert.match(note, /any mode deployed apart from the chain by its own flag/);
  assert.match(note, /who owns each later mode's enabling condition/);
  assert.doesNotMatch(note, /second mode/, "no longer written for a two-step chain");
  for (const m of order) assert.doesNotMatch(note, new RegExp(`\\b${m}\\b`), `the note types no mode name (${m}): R23`);
  assert.match(layer.load_when, /which modes are deployed/);
  assert.deepEqual(controlFlowAuthority(note), []);
  assert.deepEqual(controlFlowAuthority(layer.load_when), []);
  /* The re-exported record states the owner of each later mode's condition: the chain's (its enabling_condition_owned_by)
     and plan's, its own flag set by a reviewed change (deploys_apart.plan.when). */
  assert.ok(DEPLOYMENT_SEQUENCE.enabling_condition_owned_by.trim().length > 0);
  assert.match(DEPLOYMENT_SEQUENCE.deploys_apart.plan.when, /reviewed change/);
});

test("R19 absenceByLevel: one entry per level in order, the level's fact, the next level, both spellings, and the states split by the definitive set", () => {
  const facts = new Map([["meaning", "nothing derived"], ["content", "nothing extracted"], ["document", "no document"],
                         ["internet", "nobody looked"]]);
  const levels = Object.keys(OBSERVATION_LEVELS);
  const out = absenceByLevel();
  /** Level `l`'s entry, which a level of the vocabulary has. @param {string} l */
  const at = (l) => { const e = out[l]; if (!e) throw new TypeError(`${l} has no entry`); return e; };
  assert.deepEqual(Object.keys(out), levels);
  const states = Object.keys(OBSERVATION_STATES);
  const yes = states.filter((s) => DEFINITIVE_STATES.has(s)), no = states.filter((s) => !DEFINITIVE_STATES.has(s));
  levels.forEach((level, i) => {
    const e = at(level);
    assert.equal(e.states_when_absent, facts.has(level) ? facts.get(level) : null, level);
    assert.equal(e.ask_next, i + 1 < levels.length ? levels[i + 1] : null);
    assert.equal(e.logged_as, level);
    assert.equal(e.reported_as, reportsAs(level));
    assert.deepEqual(e.states, states);
    assert.deepEqual(e.licenses_a_conclusion, yes);
    assert.deepEqual(e.licenses_nothing, no);
  });
  const stated = levels.map((l) => at(l).states_when_absent).filter((x) => x !== null);
  assert.equal(new Set(stated).size, stated.length, "the four facts are pairwise distinct");
  assert.deepEqual(LICENSES_A_CONCLUSION, yes);
  assert.deepEqual(LICENSES_NOTHING, no);
  const last = levels.at(-1);
  if (last === undefined) throw new TypeError("no level");
  assert.equal(at(last).ask_next, null);
});

test("R20 reportsAs is the SUGGEST_LEVELS member equal to the level or the level plus s, else null; never throws", () => {
  for (const level of Object.keys(OBSERVATION_LEVELS)) {
    const r = reportsAs(level);
    assert.ok(r !== null && SUGGEST_LEVELS.includes(r), `${level} reports as ${r}`);
    assert.ok(r === level || r === level + "s");
  }
  for (const s of SUGGEST_LEVELS) assert.equal(reportsAs(s), s);
  for (const odd of ["nowhere", "", undefined, null, 3, {}]) assert.equal(reportsAs(odd), null);
});

test("R21 every authored sentence is found in the canon document its source names; the four-level sentences and the four facts are §14.3's own, in its order", () => {
  const canon = canonDocuments();
  const sources = [...valuesOf(pack.AUTHORED_SOURCES).map(String), TABLE_SOURCE, FACTS_SOURCE, SEQUENCING_SOURCE];
  for (const s of sources) assert.ok(canon.has(s), `${s} is canon`);
  /* The authored texts by their export names, a fixed set; a name it lacks reads as no text, as the namespace does. */
  /** @type {readonly ("OBJECTIVE" | "BOUNDARY" | "FOUR_LEVEL_RULE" | "SEARCH_COMPLETENESS")[]} */
  const authored = ["OBJECTIVE", "BOUNDARY", "FOUR_LEVEL_RULE", "SEARCH_COMPLETENESS"];
  for (const [k, src] of entriesOf(pack.AUTHORED_SOURCES)) {
    const name = authored.find((n) => n === k);
    assert.ok(foundIn(read(String(src)), name === undefined ? undefined : pack[name]), `${k} is in ${src}`);
  }
  assert.equal(pack.AUTHORED_SOURCES.FOUR_LEVEL_RULE, FRAMEWORK);
  assert.equal(pack.AUTHORED_SOURCES.SEARCH_COMPLETENESS, FRAMEWORK);
  assert.equal(FACTS_SOURCE, FRAMEWORK);
  const s143 = section(read(FRAMEWORK), "14.3 ");
  assert.ok(s143.length > 0, "Part II §14.3 is where it was");
  assert.ok(foundIn(s143, pack.FOUR_LEVEL_RULE), "the four-level rule is §14.3's sentence");
  assert.ok(foundIn(s143, pack.SEARCH_COMPLETENESS), "the search-completeness rule is §14.3's sentence");
  const resident = pack.renderPack(published()).resident;
  assert.equal(resident.four_level.section, "Part II §14.3");
  const levels = Object.keys(OBSERVATION_LEVELS);
  const facts = levels.map((l) => absenceByLevel()[l]?.states_when_absent);
  const text = norm(s143).toLowerCase();
  let at = -1;
  for (const f of facts) {
    if (typeof f !== "string") throw new TypeError(`${f} is not a fact`);
    const i = text.indexOf(f.toLowerCase(), at + 1);
    assert.ok(i > at, `"${f}" is in §14.3, after the fact before it`);
    at = i;
  }
  const t = table();
  assert.ok(t.left.length === DEFERRED_ROWS.length, "§14b.4's table is canon's own");
});

test("R23 no member of an imported or driven vocabulary appears in the module's source as a string literal; the machine mode is its one published token", () => {
  const corpus = new Map(/** @type {[string, string][]} */ ([]));
  /** @param {string} name @param {readonly string[]} xs */
  const add = (name, xs) => { for (const x of xs) corpus.set(x, name); };
  add("OBSERVATION_LEVELS", Object.keys(OBSERVATION_LEVELS));
  add("OBSERVATION_STATES", Object.keys(OBSERVATION_STATES));
  add("DEFINITIVE_STATES", [...DEFINITIVE_STATES]);
  add("RUN_BOUNDS", Object.keys(RUN_BOUNDS));
  add("RUN_ENDINGS", Object.keys(RUN_ENDINGS));
  add("SUGGEST_LEVELS", SUGGEST_LEVELS);
  add("BASIS_ROLES", BASIS_ROLES);
  add("EARNED_GRADE_SOURCES", EARNED_GRADE_SOURCES);
  add("VERSION_STRENGTH_INERT_SOURCES", strength.VERSION_STRENGTH_INERT_SOURCES);
  add("AI_RUN_CHECKS", Object.keys(AI_RUN_CHECKS).filter((k) => !pack.SKILL_CHECK_KEYS.some((s) => s === k)));
  add("the published act modes", ["session", "admin-session"]);
  let machine = 0;
  for (const f of SRC) {
    const lits = stringLiterals(read(f));
    assert.ok(lits.length > 50, `${f} was read`);
    for (const l of lits) {
      assert.ok(!corpus.has(l), `${f} types ${corpus.get(l)}'s member "${l}"`);
      if (l === "machine") machine++;
    }
  }
  assert.equal(machine, 1, "the machine act mode is named once");
  /* The imported recommender prompt (N345) is not typed here either, whole or by its first line. */
  const firstLine = RECOMMEND_PROMPT.split("\n")[0] ?? "";
  assert.ok(firstLine.length > 20, "the prompt was read");
  for (const f of SRC) assert.ok(!stringLiterals(read(f)).some((l) => l.includes(firstLine)), `${f} types contradiction's prompt`);
  assert.deepEqual(pack.memberOnlyActs([{ id: "m", mode: "machine" }, { id: "s", mode: "session" }]).map((a) => a.id), ["s"],
    "and it is the spelling that excludes a machine act");
  /* The scanner can fail: the same function over a hand copy finds it. */
  assert.ok(stringLiterals('const x = "LOOKED_ABSENT"; /* "PRESENT" */').includes("LOOKED_ABSENT"));
  assert.ok(!stringLiterals('/* "PRESENT" */ // "partial"\n').length);
});

test("R24 it holds no gate: across every export and every input, the only refusal is C-22.7, and the rendered grants carry no control-flow authority", () => {
  /** @type {readonly unknown[]} */
  const inputs = [undefined, null, "", "3", "pack@1", 0, {}, [], published(), owners];
  /** @type {Set<unknown>} */
  const refusals = new Set();
  /** @param {unknown} v @param {number} [depth] @returns {void} */
  const collect = (v, depth = 0) => {
    if (!isFields(v) || depth > 12) return;
    if (v.ok === false) refusals.add(v.code);
    for (const x of Object.values(v)) collect(x, depth + 1);
  };
  for (const mod of [pack, doctrine])
    for (const [name, fn] of entriesOf(mod)) {
      if (!isCallable(fn)) continue;
      for (const a of inputs) for (const b of [undefined, owners]) {
        try { collect(fn(a, b)); } catch (e) { assert.ok(e instanceof Error, `${name} throws only Errors`); }
      }
    }
  assert.deepEqual([...refusals], ["AI_RUN_SKILL_VERSION_UNNAMED"]);
  const rendered = pack.renderPack(published());
  const all = valuesOf(rendered.disclosed).flatMap((l) => {
    const body = isFields(l) ? l.body : undefined;
    return isFields(body) && isList(body.clauses) ? body.clauses : [];
  });
  /** @type {AnyFields[]} */
  const clauses = all.filter(isFields).filter((c) => "decides" in c);
  assert.equal(clauses.length, CLAUSES.length, "every clause is rendered");
  for (const c of clauses) assert.deepEqual(controlFlowAuthority(c.decides), [], String(c.id));
  /* The quoted clauses of the other layers (R28–R35) carry none either. */
  /** A quoted clause's texts: itself if a string, else its text and sentences. @param {unknown} c @returns {unknown[]} */
  const textsOf = (c) => {
    if (typeof c === "string") return [c];
    if (!isFields(c)) throw new TypeError("a clause is an object");
    const sentences = c.sentences ?? [];
    if (!isList(sentences)) throw new TypeError("a clause's sentences are a list");
    return [c.text, ...sentences].filter(Boolean);
  };
  for (const c of all) for (const s of textsOf(c))
    assert.deepEqual(controlFlowAuthority(s), [], String(s));
  assert.deepEqual(controlFlowAuthority(RECOMMEND_PROMPT), [], "the recommender prompt the pack renders once measured (N345)");
  if (rendered.disclosed.contradiction.body.recommend_prompt !== undefined)
    assert.deepEqual(controlFlowAuthority(rendered.disclosed.contradiction.body.recommend_prompt), []);
  assert.equal(JUDGEMENT_VERSION, `${JUDGEMENT_ID}@${JUDGEMENT_EDITION}`);
});
