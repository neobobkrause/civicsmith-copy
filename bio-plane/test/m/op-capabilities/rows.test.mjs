/* op-capabilities: the hand-written rows (R1). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { needsRows } from "../../../src/op-capabilities/index.mjs";

/** the golden copy of the 323 rows, this module's own test file, compared whole */
const golden = JSON.parse(readFileSync(new URL("./golden-rows.json", import.meta.url), "utf8"));
const CAPS = ["contribute", "publish", "create_projects", null];

test("R1: needsRows answers the 323 hand-written rows exactly as op-declarations held them at T49's opening — the same names and values, no more and no fewer, each value a capability or a present null", () => {
  const rows = needsRows();
  assert.deepEqual(rows, golden);
  assert.equal(Object.keys(rows).length, 323);
  for (const [op, cap] of Object.entries(rows)) assert.ok(CAPS.includes(cap), `${op}: ${cap}`);
  assert.deepEqual(Object.keys(rows).sort(), Object.keys(rows).filter((k, i, a) => a.indexOf(k) === i).sort());
});

test("R1: the count by value — contribute 185, publish 7 (ratify, caseratify, publishat, publish, reviewgrant, reviewrevoke, strengthbar), create_projects 1 (projectfork), a present null 130", () => {
  const entries = Object.entries(needsRows());
  /** @type {{ [value: string]: number }} */
  const by = {};
  for (const [, v] of entries) by[String(v)] = (by[String(v)] ?? 0) + 1;
  assert.deepEqual(by, { contribute: 185, publish: 7, create_projects: 1, null: 130 });
  const pub = entries.filter(([, v]) => v === "publish").map(([k]) => k).sort();
  assert.deepEqual(pub, ["caseratify", "publish", "publishat", "ratify", "reviewgrant", "reviewrevoke", "strengthbar"]);
  assert.deepEqual(entries.filter(([, v]) => v === "create_projects").map(([k]) => k), ["projectfork"]);
});

test("R1 (control): an op with no row answers undefined, not null; a stated null is present", () => {
  const rows = needsRows();
  assert.equal(rows.nosuchop, undefined);
  assert.equal(Object.hasOwn(rows, "nosuchop"), false);
  assert.equal(rows.moneydetectorsrun, null);
  assert.equal(Object.hasOwn(rows, "moneydetectorsrun"), true);
  /* no alias or family row is held here: the names equal the golden copy of the pre-split hand rows (the first test),
     and that the hand rows share no key with the family rows or the aliases is op-declarations' composition test */
});
