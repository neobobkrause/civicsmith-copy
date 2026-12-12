/* store-services R101 (store-assembly R95, for the files this module owns; T49; K3366; setup-words R11): the ask and draft paths hold no
   member-facing English. Every refusal or detail sentence `ask.mjs` answers is read through setup-words' `word(key, vars)`, and the file
   holds only the keys. Each test here holds keys, never a sentence's English (K3366 (3)). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { word, hasWord } from "../../../src/setup-words/index.mjs";
import { READ_PASSAGE_MAX } from "../../../src/store-assembly/ask.mjs";

/* the keys `ask.mjs` reads through `word`: the details of its own refusals and of the answers it makes when a read fails */
const ANSWER_KEYS = [
  "ai.draft.planunread", "ai.draft.recordsunread", "ai.keepaway.unread", "refusal.AGENT_WORKER_UNBOUND",
  "refusal.AGENT_WORKER_SILENT", "refusal.ASK_NOT_A_MEMBER", "refusal.NO_SUCH_NOTE", "refusal.PASSAGE_TOO_LONG",
  "translate.undetermined.language",
];

/** Whether `e` is an error carrying `code`, as setup-words throws it. @param {unknown} e @param {string} code @returns {boolean} */
const coded = (e, code) => e instanceof Error && (("code" in e && e.code === code) || e.message.includes(code));

test("R101: every key the ask and draft paths read is one the words list holds (`hasWord`); control: a key no list holds is not", () => {
  for (const k of ANSWER_KEYS) assert.equal(hasWord(k), true, `${k} is held by the words list`);
  assert.equal(hasWord("zz.no.such.key"), false, "negative control: an unknown key is not held");
});

test("R101: each key that takes no variable answers its words through `word` as the ask path calls it, with none left unfilled", () => {
  for (const k of ANSWER_KEYS.filter((key) => key !== "refusal.PASSAGE_TOO_LONG")) {
    const said = word(k);
    assert.equal(typeof said, "string", `${k} answers words`);
    assert.ok(said.length > 0, `${k} answers words that are not empty`);
    assert.ok(!/\{[a-z_]+\}/.test(said), `${k} leaves no placeholder unfilled`);
  }
});

test("R101 (R53): the passage limit's words are filled with its maximum; controls: a missing placeholder throws WORD_VAR_MISSING and an unknown key throws UNKNOWN_WORD", () => {
  /* R53 (4): the limit `ask.mjs` fills these words with, its own `READ_PASSAGE_MAX` */
  const said = word("refusal.PASSAGE_TOO_LONG", { max: READ_PASSAGE_MAX });
  assert.equal(typeof said, "string", "filled with its maximum");
  assert.ok(!said.includes("{max}"), "the placeholder is filled");
  assert.throws(() => word("refusal.PASSAGE_TOO_LONG", {}), (/** @type {unknown} */ e) => coded(e, "WORD_VAR_MISSING"));
  assert.throws(() => word("zz.no.such.key", {}), (/** @type {unknown} */ e) => coded(e, "UNKNOWN_WORD"));
});
