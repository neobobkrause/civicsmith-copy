/* run-productions' published fixtures (`fixtures.mjs`), each called here and its real answer checked. A user's test takes
   these answers from the fixture; this file is what keeps them run-productions' own. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { SUGGEST_CHECKS } from "../../../src/run-productions/index.mjs";
import { suggestRefusals } from "./fixtures.mjs";

test("R3: suggestRefusals answers SUGGEST_BOILERPLATE (C-27.12) for a placeholder description, with its catalogue check and translation", () => {
  const { boilerplate } = suggestRefusals();
  assert.ok(boilerplate.ok === false);
  assert.deepEqual([boilerplate.ok, boilerplate.code, boilerplate.check], [false, "SUGGEST_BOILERPLATE", "C-27.12"]);
  const row = SUGGEST_CHECKS.SUGGEST_BOILERPLATE;
  assert.ok(row);
  assert.equal(boilerplate.translation, row.translation);
  assert.equal(boilerplate.wrote, false, "a verdict of R3 is asked before anything is written");
});

test("R3: suggestRefusals answers SUGGEST_UNWRITABLE_STATE (C-27.13) for a body that carries a member's state, with its catalogue check and translation", () => {
  const { unwritableState } = suggestRefusals();
  assert.ok(unwritableState.ok === false);
  assert.deepEqual([unwritableState.ok, unwritableState.code, unwritableState.check], [false, "SUGGEST_UNWRITABLE_STATE", "C-27.13"]);
  const row = SUGGEST_CHECKS.SUGGEST_UNWRITABLE_STATE;
  assert.ok(row);
  assert.equal(unwritableState.translation, row.translation);
});

test("R3: the two fixture answers are different refusals of the same suggestion, each caused by its own fault alone", () => {
  const { boilerplate, unwritableState } = suggestRefusals();
  assert.notEqual("code" in boilerplate ? boilerplate.code : undefined, "code" in unwritableState ? unwritableState.code : undefined);
  assert.notEqual("check" in boilerplate ? boilerplate.check : undefined, "check" in unwritableState ? unwritableState.check : undefined);
});
