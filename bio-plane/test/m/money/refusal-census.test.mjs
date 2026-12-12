/* money R29 (fix round 4, C8-words; K4429; K4438; K4444): a census of money's refusal codes. No money act answers
   BAD_PERIOD: that code belongs to following and civil-time; money's own period refusal is MONEY_BAD_PERIOD. Generic codes
   that name the same condition in every module stay shared (K4444). The census reads money's own source files, named
   here, for the literal codes passed to `refusal(` and `refuse(`; it reads no other module's files (that no other
   module's family holds money's codes is proved across every family at the last module). */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const RX = /\brefus(?:al|e)\("([A-Z][A-Z_]+)"/g;

/** The codes money's own source passes to a refusal: its whole folder `bio-plane/src/money/`, each file named.
 *  @returns {Set<string | undefined>} */
function moneyCodes() {
  const texts = [
    readFileSync(new URL("../../../src/money/index.mjs", import.meta.url), "utf8"),
    readFileSync(new URL("../../../src/money/schema.mjs", import.meta.url), "utf8"),
    readFileSync(new URL("../../../src/money/vocab.mjs", import.meta.url), "utf8"),
  ];
  /** @type {Set<string | undefined>} */
  const out = new Set();
  for (const t of texts) for (const x of t.matchAll(RX)) out.add(x[1]);
  return out;
}

test("R29 the census finds no BAD_PERIOD answered by any money act", () => {
  assert.equal(moneyCodes().has("BAD_PERIOD"), false);
});

test("R29 control: the census sees money's own codes, the fiscal period code MONEY_BAD_PERIOD among them", () => {
  const codes = moneyCodes();
  assert.ok(codes.has("MONEY_BAD_PERIOD"));
  assert.ok(codes.has("NO_SUCH_FACT") || codes.has("NO_REASON"), "the census reads money's acts");
});
