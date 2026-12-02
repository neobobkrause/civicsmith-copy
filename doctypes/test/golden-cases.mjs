/* The existing fixtures every type was tested on in docprofile, each read under every view
 * that decides something (R18): the real documents (FW-18, FW-20) under the held profiles'
 * view, and the made-up Port Alder and Lakemont documents under their own, each other's and
 * the empty view. `now` is fixed, so the calendar's forward-looking reading is repeatable. */
import fs from "node:fs";
import { PORT_ALDER, LAKEMONT, view, EMPTY, HELD, PA_AGENDA, PA_MINUTES, PA_REPORT, PA_BYLAW, PA_DIRECTORY,
         calendarHtml } from "./fixtures.mjs";
/** @import { DoctypeCtx } from "../index.mjs" */

/**
 * A page of a real document's text, in I2's text shape.
 * @typedef {Object} SuppliedPage
 * @property {number} page
 * @property {string} text
 */
/**
 * The text a case supplies: a bare string, or I2's text shape (the whole document and its pages).
 * @typedef {string | {document: string, pages: SuppliedPage[]}} Supplied
 */
/**
 * A real fixture file (`fixtures/fw18-doctypes.json`, `fixtures/fw20-staff-directory.json`), as these cases read it:
 * its documents by name, each with its text.
 * @typedef {Object} FixtureFile
 * @property {{[name: string]: {text: Supplied}}} documents
 */
/**
 * One case: its id, the name of the view it is read under, the text it supplies and the context it is read under (its
 * view, a fixed `now`, and for the made-up documents the calendar's locator).
 * @typedef {Object} GoldenCase
 * @property {string} id
 * @property {string} view
 * @property {Supplied} supplied
 * @property {DoctypeCtx} ctx
 */

const FW18_FILE = /** @type {FixtureFile} */ (JSON.parse(fs.readFileSync(new URL("./fixtures/fw18-doctypes.json", import.meta.url), "utf8")));
const FW20_FILE = /** @type {FixtureFile} */ (JSON.parse(fs.readFileSync(new URL("./fixtures/fw20-staff-directory.json", import.meta.url), "utf8")));
const FW18 = FW18_FILE.documents;
const FW20 = FW20_FILE.documents;
const NOW = "2026-03-20T12:00:00Z";
/** @type {{[name: string]: object}} */
const VIEWS = { held: HELD, pa: view(PORT_ALDER), lk: view(LAKEMONT), empty: EMPTY };

/** @type {GoldenCase[]} */
export const CASES = [];
for (const [k, d] of Object.entries(FW18)) CASES.push({ id: `fw18:${k}@held`, view: "held", supplied: d.text, ctx: { view: HELD, now: NOW } });
for (const [k, d] of Object.entries(FW20)) CASES.push({ id: `fw20:${k}@held`, view: "held", supplied: d.text, ctx: { view: HELD, now: NOW } });
/** @type {{[name: string]: string}} */
const MADE = { agenda: PA_AGENDA, minutes: PA_MINUTES, report: PA_REPORT, bylaw: PA_BYLAW, directory: PA_DIRECTORY,
  calendar: calendarHtml([["1", "Harbor Commission", "3/2/2026", null, "11"], ["2", "Select Board", "3/4/2026", null, "21", "22"],
                          ["3", "Harbor Commission", "4/2/2026"]]),
  calendar_cancelled: calendarHtml([["1", "Harbor Commission", "3/2/2026", "CANCELLED", "11"], ["2", "Select Board", "3/4/2026", null, "21", "22"]]) };
for (const [v, vw] of Object.entries(VIEWS)) {
  if (v === "held") continue;
  for (const [k, t] of Object.entries(MADE))
    CASES.push({ id: `pa:${k}@${v}`, view: v, supplied: t, ctx: { view: vw, now: NOW, locator: "https://r.test/Calendar.aspx" } });
}

/** Every ordered pair of readings of one type under one view, each with itself too.
 *  @param {{readonly [id: string]: {readonly type: string}}} readings
 *  @returns {Array<[string, string]>} */
export function pairsOf(readings) {
  const byCase = new Map(CASES.map((c) => [c.id, c]));
  /** @type {Array<[string, string]>} */
  const out = [];
  for (const a of CASES) for (const b of CASES) {
    if (a.view !== b.view) continue;
    const ra = readings[a.id];
    if (ra === undefined) throw new TypeError(`Cannot read properties of undefined (reading 'type')`);
    const rb = readings[b.id];
    if (rb === undefined) throw new TypeError(`Cannot read properties of undefined (reading 'type')`);
    if (ra.type !== rb.type) continue;
    if (!byCase.has(a.id) || !byCase.has(b.id)) continue;
    out.push([a.id, b.id]);
  }
  return out;
}
