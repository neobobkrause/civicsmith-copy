/* case-grammar — the published timeline a case carries (requirements: `build/requirements/case-grammar.md` R20, with R6;
 * C11, K1494: "a published case carries the timeline of its findings, frozen at signing, each item showing its source, the
 * two lanes ('what they did', 'what we did') never mixed, people appearing as Design Requirement 6 (K1483) allows").
 * `case-authoring`'s `publishCase` writes the block (its R56) with `timelineLines`, from the items `publication` freezes at
 * signing (its R63) after `case-disclosures` has passed the people in them (DR6); `timelineOf` is the one reading of it,
 * for `public-read` (which shows it) and the complete edition (R14). Pure; nothing here throws.
 *
 * THE BLOCK (flat rows, K549), as `/7` states it (it joins the format written, as R1's blocks did, so no `/8`):
 *   timeline:  one row per item: `lane` (`they_did`, the world's events concerning the case's findings, or `we_did`, the
 *              group's own acts), `ord` (its place in its lane), `when` (the item's when as held: with its precision, or
 *              `undetermined` with its bounds, or `nowhere`), `label`, `ref` (the record it is) and `source` (the capture,
 *              extent or record entry it rests on).
 *
 * TWO LANES, NEVER MIXED: the writer writes every `they_did` row, in its lane's order, then every `we_did` row, in its,
 * so no reader can take the block for one interleaved list; and the reader answers the lanes apart whatever order the
 * bytes hold. AN ITEM WITHOUT A SOURCE IS NOT WRITTEN, and not read: a timeline item shows its source, or it is not one.
 * PEOPLE: this module writes the label it is handed; which people an item may name is `case-disclosures`' (DR6), never
 * decided here. Every value is written as R17's are (`./facts.mjs`), so a `when` reads back with its precision. */

import { caseDocumentRequiresMaterials } from "./formats.mjs";
import { unexact, exactRowsBlock } from "./facts.mjs";
import { isList, isRow, objects } from "./kinds.mjs";
/** @import { JsonValue, Row } from "./kinds.mjs" */

/**
 * R20: one timeline item read back, every value as written (`unexact`).
 * @typedef {{lane: JsonValue, ord: JsonValue, when: JsonValue, label: JsonValue, ref: JsonValue,
 *   source: JsonValue}} TimelineItem
 */
/** R20: the block read back, the lanes apart. @typedef {{they_did: TimelineItem[], we_did: TimelineItem[]}} Timeline */

/** R20: the fields of a `timeline:` row, in the order they are written.
 *  @type {readonly string[]} */
export const TIMELINE_FIELDS = Object.freeze(["lane", "ord", "when", "label", "ref", "source"]);
/** R20: the two lanes, in the order they are written.
 *  @type {readonly string[]} */
export const TIMELINE_LANES = Object.freeze(["they_did", "we_did"]);

/* A source is present: a non-empty string, or a non-empty list or map (a capture with its extent, a record entry). */
/** @param {unknown} s @returns {boolean} */
const sourced = (s) => (typeof s === "string" ? s.trim().length > 0
  : isList(s) ? s.length > 0 : isRow(s) ? Object.keys(s).length > 0 : false);
/** @param {{ord?: unknown}} r @returns {number} */
const ordOf = (r) => (typeof r.ord === "number" && Number.isSafeInteger(r.ord) ? r.ord : Number.POSITIVE_INFINITY);
/** @param {unknown} lane @returns {boolean} */
const inALane = (lane) => typeof lane === "string" && TIMELINE_LANES.includes(lane);
/* The rows of a lane in its own order: by `ord`, ties (and rows with no `ord`) kept in the order given. */
/**
 * @template {{lane?: unknown, ord?: unknown}} T
 * @param {T[]} rows
 * @param {string} lane
 * @returns {T[]}
 */
const laneOf = (rows, lane) => rows.map((r, i) => ({ r, i })).filter(({ r }) => r.lane === lane)
  .sort((a, b) => ordOf(a.r) - ordOf(b.r) || a.i - b.i).map(({ r }) => r);
/** @param {Row} r @returns {Row} */
const pick = (r) => {
  /** @type {Row} */
  const out = {};
  for (const f of TIMELINE_FIELDS) out[f] = r[f] ?? null;
  return out;
};

/** R20: the `timeline:` block's lines, from items `{lane, ord, when, label, ref, source}`: the `they_did` lane, then the
 *  `we_did` lane, each in its own order. An item in no lane, or without a source, is not written. `timeline: []` when
 *  none is.
 *  @param {unknown} rows
 *  @returns {string[]} */
export function timelineLines(rows) {
  const items = objects(rows).filter((r) => inALane(r.lane) && sourced(r.source)).map(pick);
  return exactRowsBlock("timeline", TIMELINE_LANES.flatMap((lane) => laneOf(items, lane)), TIMELINE_FIELDS);
}

/** R20: the block read back from a `/6` or later document's front matter, the lanes apart: `{they_did: [item],
 *  we_did: [item]}`, each lane in its own order, every value as written. An item in no lane, or without a source, is
 *  not read. A document without the block, and any other format, answers both lanes empty. Pure; never throws.
 *  @param {unknown} fm a case document's parsed front matter
 *  @returns {Timeline} */
export function timelineOf(fm) {
  /** @returns {Timeline} */
  const none = () => ({ they_did: [], we_did: [] });
  try {
    const d = isRow(fm) ? fm : null;
    if (!caseDocumentRequiresMaterials(d) || d === null || !isList(d.timeline)) return none();
    /** @type {TimelineItem[]} */
    const items = objects(d.timeline).map((r) => ({ lane: unexact(r.lane), ord: unexact(r.ord), when: unexact(r.when),
                                                    label: unexact(r.label), ref: unexact(r.ref),
                                                    source: unexact(r.source) }))
      .filter((r) => inALane(r.lane) && sourced(r.source));
    return { they_did: laneOf(items, "they_did"), we_did: laneOf(items, "we_did") };
  } catch {
    return none();
  }
}
