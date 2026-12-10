/* affordances, T51 fix round 10 (R71; DEC-438 to DEC-441, U481 to U484, K5303): act help for the ops those decisions draw.
   The walker's case: Standard draws four acts in folds and Matter a fifth, each beside a line that says what it does, read from the
   answer of `op=affordances` with no target (R49), which is the one place a screen reads `act.<op>.does` from. */
import test from "node:test";
import assert from "node:assert/strict";
import * as A from "../../../src/affordances.mjs";
import { word, hasWord } from "../../../src/setup-words/index.mjs";
import { DECLARED_OPS as CITATION_OPS } from "../../../src/citation/index.mjs";
import { DECLARED_OPS as CREDENTIAL_OPS } from "../../../src/credentials/index.mjs";
import { T51_STANDARD_OPS, T51_STANDIN_OPS, T51_STANDIN_HELP } from "../../../src/affordances/act-help.mjs";
/** @import { Gate } from "../../../src/affordances.mjs" */

/**
 * A table by op as the module answers it (`ACT_HELP`, `ACT_HELP_KEYS`, the answer's `act_help`), its entries not yet read.
 * @typedef {{readonly [op: string]: unknown}} ByOp
 */
/** @param {unknown} v @returns {v is ByOp} */
const isByOp = (v) => typeof v === "object" && v !== null;
/** The table, read as one; a failure naming what was answered where it is not an object.
 *  @param {unknown} v @param {string} what @returns {ByOp} */
const byOp = (v, what) => {
  if (!isByOp(v)) assert.fail(`${what}: ${String(v)}`);
  return v;
};

/** @type {Gate} */
const gate = { needs: () => null, mode: () => "session" };
const answered = () => affordancesHelp();
/** @returns {ByOp} */
const affordancesHelp = () => byOp(A.affordancesAnswer({ kinds: [], gate }).act_help, "act_help");
/** `ACT_HELP_KEYS`, each held name's word key. @returns {ByOp} */
const helpKeys = () => byOp(A.ACT_HELP_KEYS, "ACT_HELP_KEYS");

const STANDARD_OPS = T51_STANDARD_OPS;
/** @param {string} op */
const key = (op) => `act.${op}.does`;
const LEG = "leggrade";
const SIGNER = "signerknown";

test("R71: the answer with no target explains each of the five Standard acts (DEC-438) by its `act.<op>.does` word, none empty", () => {
  const help = answered();
  assert.equal(STANDARD_OPS.length, 5);
  assert.ok(STANDARD_OPS.every((op) => op.startsWith("standard")));
  for (const op of STANDARD_OPS) {
    assert.ok(hasWord(`act.${op}.does`), `${op}: the word list holds its sentence`);
    assert.equal(helpKeys()[op], `act.${op}.does`, op);
    assert.equal(help[op], word(`act.${op}.does`), op);
    assert.ok(typeof help[op] === "string" && help[op].trim().length > 0, op);
  }
});

test("R71: `leggrade` (citation R24, merged) is explained under `act.leggrade.does`: the word list's sentence once it holds one, until then a plain default that names the grade, its ceiling and its reason", () => {
  const help = answered();
  assert.equal(helpKeys()[LEG], key(LEG));
  assert.ok(typeof help[LEG] === "string" && help[LEG].trim().length > 0);
  if (hasWord(key(LEG))) assert.equal(help[LEG], word(key(LEG)));
  else {
    assert.ok(T51_STANDIN_OPS.includes(LEG));
    assert.equal(help[LEG], T51_STANDIN_HELP[LEG]);
    for (const part of [/grade/i, /\bA to D\b/, /reason/i, /ceiling|no higher|cannot be higher/i]) assert.match(help[LEG], part);
  }
  /* the real op: declared, a member's act, and its help is the one answer a screen reads (R49) */
  assert.ok(Object.hasOwn(CITATION_OPS, LEG) && CITATION_OPS[LEG].classes.includes("member"), "citation declares op=leggrade, a member's act");
});

test("R71: `signerknown` (credentials R83, merged) is explained under `act.signerknown.does`: the word list's sentence once it holds one, until then a plain default naming the administrator, the self-registered key and that nothing else changes", () => {
  const help = answered();
  assert.ok(Object.hasOwn(CREDENTIAL_OPS, SIGNER), "credentials declares op=signerknown");
  assert.equal(helpKeys()[SIGNER], key(SIGNER));
  if (hasWord(key(SIGNER))) assert.equal(help[SIGNER], word(key(SIGNER)));
  else {
    assert.ok(T51_STANDIN_OPS.includes(SIGNER));
    assert.equal(help[SIGNER], T51_STANDIN_HELP[SIGNER]);
    for (const part of [/administrator/i, /key/i, /self|own|registered/i, /nothing else/i]) assert.match(help[SIGNER], part);
  }
});

test("R71 control: an op absent from the list answers none, and the table is one entry per op (no alias, no owed_ key)", () => {
  const help = answered();
  for (const op of ["strengthbar", "notanop", "standardinforcethroughx"]) assert.equal(Object.hasOwn(help, op), false, op);
  assert.deepEqual(Object.keys(help).filter((k) => k.startsWith("owed_")), []);
  assert.equal(new Set(Object.keys(help)).size, Object.keys(help).length);
  const table = byOp(A.ACT_HELP, "ACT_HELP");
  assert.ok(Object.isFrozen(table));
  assert.equal(help, table, "the very object (R49)");
});
