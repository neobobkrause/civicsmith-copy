/* case-import: DEC-149's voice, now N1160's: the team's Civicsmith, never "this copy" (T34-87; plan rule 6, T50-15). Each
   member-facing string that names the team's Civicsmith is the word list's sentence for its key, so a change of the
   list's English reaches an answer with no edit here: three refusal rows (R14), the note beside a publisher of null
   (R19), and two of R21's reasons a carried calculation was not recreated. Each is read at the module's interface, as a
   member receives it. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { rowOk, refusedThenAccepted, seeded, imp, caseFile, V, sha, bytes } from "./fixture.mjs";
import { CASE_IMPORT_CHECKS, NO_MOVE_SEEN, CALC_INPUT_MAX } from "../../../src/case-import/index.mjs";
import { METHOD } from "../../../src/calc-grammar/index.mjs";
import { hasWord, word } from "../../../src/setup-words/index.mjs";
/** @import { ImportAnswer, Imported, ImportedCaseAnswer } from "../../../src/case-import/index.mjs" */

/** @param {unknown} v @returns {v is Readonly<Record<string, unknown>>} */
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
/** A value the test reads a member of: present, else the test fails.
 *  @template T @param {T | null | undefined} v @returns {T} */
const must = (v) => { assert.ok(v !== null && v !== undefined); return v; };
/** An imported case read, else the test fails on its refusal. @param {ImportedCaseAnswer} r */
const inFull = (r) => { if (r.ok !== true) assert.fail(JSON.stringify(r)); return r; };
/** An edition imported now, with its recreation, else the test fails. @param {ImportAnswer} r @returns {Imported} */
const fresh = (r) => { if (r.ok !== true || r.existed !== false) assert.fail(JSON.stringify(r)); return r; };

const OLD_NAMES = /\b(this|the) (copy|plane|instance)\b/i;
const GROUP_VOICE = /\bgroup's Civicsmith\b/;

test("R14 C-130.3, C-130.5 and C-130.7 are the list's words for their keys, call the team's Civicsmith \"your team's Civicsmith\", and each refusal carries its row", async () => {
  assert.equal(CASE_IMPORT_CHECKS.IMPORT_NOT_A_CASE_FILE.translation, word("refusal.IMPORT_NOT_A_CASE_FILE"));
  assert.equal(CASE_IMPORT_CHECKS.IMPORT_EDITION_DIFFERS.translation, word("refusal.IMPORT_EDITION_DIFFERS"));
  assert.equal(CASE_IMPORT_CHECKS.IMPORT_NO_SUCH_EDITION.translation, word("refusal.IMPORT_NO_SUCH_EDITION"));
  assert.deepEqual([CASE_IMPORT_CHECKS.IMPORT_NOT_A_CASE_FILE.check, CASE_IMPORT_CHECKS.IMPORT_EDITION_DIFFERS.check,
                    CASE_IMPORT_CHECKS.IMPORT_NO_SUCH_EDITION.check], ["C-130.3", "C-130.5", "C-130.7"]);
  /* no row of this module calls the team's Civicsmith by an old name, or "group" */
  for (const [code, row] of Object.entries(CASE_IMPORT_CHECKS)) {
    assert.doesNotMatch(row.translation, OLD_NAMES, code);
    assert.doesNotMatch(row.translation, GROUP_VOICE, code);
    /* the rows of T51's rerun (C-130.17 on) are written once by `localize`: the design stream's list holds no key for them */
    if (hasWord(`refusal.${code}`)) assert.equal(row.translation, word(`refusal.${code}`), code);
    else assert.ok(Number(row.check.split(".")[1]) >= 17 && row.translation.length > 20, code);
  }
  assert.match(CASE_IMPORT_CHECKS.IMPORT_NOT_A_CASE_FILE.translation, /your team's Civicsmith can read/);
  /* as a member receives each one, with its negative control */
  const w = seeded();
  const r = await refusedThenAccepted(w, () => w.ci.importCaseFile({ parts: [bytes("not a case file")], by: V("alice"), viewer: V("alice") }),
                                      () => imp(w), "IMPORT_NOT_A_CASE_FILE");
  assert.ok(isObj(r) && typeof r.translation === "string");
  assert.match(r.translation, /your team's Civicsmith can read/);
  const held = await imp(w, caseFile({ edition: 2 }));
  const differs = await refusedThenAccepted(w, () => imp(w, caseFile({ edition: 2, note: "changed" })),
                                            () => imp(w, caseFile({ edition: 3, note: "changed" })), "IMPORT_EDITION_DIFFERS");
  assert.ok(isObj(differs) && typeof differs.translation === "string");
  assert.match(differs.translation, /^Your team's Civicsmith already holds this edition/);
  const none = w.ci.importedCase({ import: held.import, edition: 9, viewer: V("alice") });
  rowOk(none, "IMPORT_NO_SUCH_EDITION");
  if (none.ok !== false) assert.fail(JSON.stringify(none));
  assert.match(must(none.translation), /^Your team's Civicsmith holds no imported edition/);
  assert.equal(w.ci.importedCase({ import: held.import, edition: 2, viewer: V("alice") }).ok, true, "the control");
});

test("R19 a publisher of null says what your team's Civicsmith has seen in its reads, never that nothing changed", async () => {
  assert.equal(NO_MOVE_SEEN, word("case-import.no_move_seen"));
  assert.doesNotMatch(NO_MOVE_SEEN, OLD_NAMES);
  assert.doesNotMatch(NO_MOVE_SEEN, GROUP_VOICE);
  const w = seeded();
  const a = await imp(w);
  const e = inFull(w.ci.importedCase({ import: a.import, viewer: V("bob") })).edition;
  assert.deepEqual([e.publisher, e.publisher_note], [null, NO_MOVE_SEEN]);
  assert.equal(must(must(w.ci.importedCases({ viewer: V("bob") }).imports[0]).editions[0]).publisher_note, NO_MOVE_SEEN);
});

test("R21 a method version not held, and an input over the bound, are each named as more than your team's Civicsmith holds or reads", async () => {
  /* a row as a publishing team states one; its input's bytes travel under their hash */
  /** @param {{sha?: string, row?: Readonly<Record<string, unknown>>}} [over] */
  const row = (over = {}) => ({ calc: "CALC-2026-0007", recipe: { method: METHOD, inputs: [{ name: "t", kind: "table" }],
                                 steps: [{ op: "count", from: "t", as: "n" }], output: "n" },
                                inputs: [{ name: "t", sha256: over.sha ?? "0".repeat(64) }], method_version: METHOD,
                                results: { output: { value: "1" } }, result_key: null, recompute: "agrees", disclosed: null, ...over.row });
  const w = seeded();
  const r = fresh(await imp(w, caseFile({ calcs: [row({ row: { method_version: "ironcalc/0.3" } })] })));
  const m = must(must(r.recreation).calculations[0]).missing.find((x) => isObj(x) && x.what === "method_version");
  assert.ok(isObj(m));
  assert.equal(m.why, word("case-import.why.group_civicsmith_hold", { method: "ironcalc/0.3", calc_method: METHOD }));
  /* an input one byte over the bound, carried at its hash */
  const big = new Uint8Array(CALC_INPUT_MAX + 1).fill(0x20);
  const w2 = seeded();
  const r2 = fresh(await imp(w2, caseFile({ calcs: [row({ sha: sha(big) })], calcInputs: [{ bytes: big }] })));
  const over = must(must(r2.recreation).calculations[0]);
  assert.equal(over.result, "not_recreated");
  assert.deepEqual(over.missing, [{ input: "t", sha: sha(big), why: word("case-import.why.input_over_bytes", { calc_input_max: CALC_INPUT_MAX }) }]);
  /* the control: at the bound, the input is read (and, not being JSON, named for that instead) */
  const atBound = new Uint8Array(CALC_INPUT_MAX).fill(0x20);
  const w3 = seeded();
  const r3 = fresh(await imp(w3, caseFile({ calcs: [row({ sha: sha(atBound) })], calcInputs: [{ bytes: atBound }] })));
  const m3 = must(must(r3.recreation).calculations[0]).missing[0];
  assert.ok(isObj(m3));
  assert.equal(m3.why, word("case-import.why.input_bytes_canonical"));
  for (const c of [r, r2, r3]) {
    assert.doesNotMatch(JSON.stringify(must(c.recreation).calculations), OLD_NAMES);
    assert.doesNotMatch(JSON.stringify(must(c.recreation).calculations), GROUP_VOICE);
  }
});
