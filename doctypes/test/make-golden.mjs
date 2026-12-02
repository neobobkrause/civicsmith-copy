/* Writes `fixtures/docprofile-verdicts.json`: what docprofile's own copies of the seven
 * types gave on every existing fixture, BEFORE this module's regulation reader gained its
 * sections (R18). Run once, on `tranche/T33` before T33-12 deleted those copies:
 *   node doctypes/test/make-golden.mjs
 * It reads docprofile's registry as it stood; it cannot be re-run after the deletion, and
 * need not be: the file is the record of the verdicts the new readings must not change. */
import fs from "node:fs";
import * as dp from "../../docprofile/registry.mjs";
import { CASES, pairsOf } from "./golden-cases.mjs";
import { registryOf, readWith } from "./read.mjs";
/** @import { DoctypeCtx } from "../index.mjs" */
/** @import { ReadType, ReadReading, Also } from "./read.mjs" */

/**
 * One fixture's verdict as written: the type, how sure, why, the other types it satisfies, and the reading as JSON.
 * @typedef {Object} GoldenReading
 * @property {string} type
 * @property {string} confidence
 * @property {string[]} signals
 * @property {Also[]} also
 * @property {unknown} parsed
 */
/**
 * The file written: a note, when it was taken, each fixture's verdict by case id, and each pair's assessment by
 * `<a>|<b>`.
 * @typedef {Object} GoldenFile
 * @property {string} note
 * @property {string} taken_at
 * @property {{[id: string]: GoldenReading}} readings
 * @property {{[pair: string]: unknown}} assess
 */
/**
 * A fixture's reading kept for its pairs: the type that read it, the reading and its context.
 * @typedef {Object} Kept
 * @property {ReadType} type
 * @property {ReadReading} parsed
 * @property {DoctypeCtx} ctx
 */

const reg = registryOf(dp.doctypes());
/** @type {GoldenFile} */
const out = { note: "docprofile's seven types' verdicts on every existing fixture, taken by make-golden.mjs on tranche/T33 "
               + "before T33-12 (doctypes R18). `parsed` is the reading as JSON; `assess` the events of each pair of "
               + "readings of one type under one view.", taken_at: "2026-10-05", readings: {}, assess: {} };
/** @type {{[id: string]: Kept}} */
const parsed = {};
for (const c of CASES) {
  const r = readWith(reg, c.supplied, c.ctx);
  out.readings[c.id] = { type: r.doctype.type.key, confidence: r.doctype.confidence, signals: r.doctype.signals,
                         also: r.doctype.also, parsed: JSON.parse(JSON.stringify(r.parsed)) };
  parsed[c.id] = { type: r.doctype.type, parsed: r.parsed, ctx: c.ctx };
}
for (const [a, b] of pairsOf(out.readings)) {
  const ka = parsed[a];
  if (ka === undefined) throw new TypeError("Cannot read properties of undefined (reading 'type')");
  const t = ka.type;
  const kb = parsed[b];
  if (kb === undefined) throw new TypeError("Cannot read properties of undefined (reading 'parsed')");
  out.assess[`${a}|${b}`] = JSON.parse(JSON.stringify(t.assess(ka.parsed, kb.parsed, kb.ctx)));
}
fs.writeFileSync(new URL("./fixtures/docprofile-verdicts.json", import.meta.url), JSON.stringify(out, null, 1) + "\n");
console.log(`${Object.keys(out.readings).length} readings, ${Object.keys(out.assess).length} pairs`);
