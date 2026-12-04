/* roster-reader through docprofile's real registry seam, as `plane` wires it: doctypes' seven types
 * first (docprofile registers none by default, its R36; K1737), then `registerRosterTypes`, both given
 * docprofile's `registerDoctype`, then a captured document read with `readText`, the entry the reading
 * pipeline calls. Its own file because the registration is process-wide. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { registerDoctype, readText, doctypeFor, doctypes, CONFIDENCE } from "../../docprofile/registry.mjs";
import { registerDoctypes } from "../../doctypes/index.mjs";
import { registerRosterTypes } from "../index.mjs";
import { ROSTER_DOCS, FW18, FIRST } from "./fixtures.mjs";
/** @import { LineRow } from "../staff-roster.mjs" */

const D = ROSTER_DOCS.documents;

test("R1 R3 through docprofile's seam: both types register, and readText recognises and reads the measured documents", () => {
  registerDoctypes(registerDoctype);
  /** @type {{ok: unknown, key?: unknown}[]} */
  const results = [];
  registerRosterTypes((t) => { const r = registerDoctype(t); results.push(r); return r; });
  assert.deepEqual(results.map((r) => [r.ok, r.key]), [[true, "staff_roster"], [true, "org_chart"]]);
  const keys = doctypes().map((t) => t.key);
  for (const k of ["staff_roster", "org_chart", "staff_directory", "generic"]) assert.ok(keys.includes(k), k);

  const rc = D.roster_committee;
  assert.ok(rc);
  const roster = readText(rc.text, { view: FIRST });
  assert.equal(roster.determined, true);
  assert.ok("doctype" in roster && "parsed" in roster);
  const rp = roster.parsed;
  assert.ok(rp && "rows" in rp && Array.isArray(rp.rows));
  assert.equal(roster.doctype.type.key, "staff_roster");
  assert.equal(roster.doctype.confidence, CONFIDENCE.CERTAIN);
  assert.ok(rp.rows.some(/** @param {LineRow} r */ (r) => r.name === "Zac Unger" && r.title === "Chair" && r.unit === "Public Works"));
  for (const r of rp.rows) assert.equal(r.source.kind, "pdf-page");

  const co = D.chart_opd;
  assert.ok(co);
  const chart = readText(co.text, { view: FIRST });
  assert.ok("doctype" in chart && "parsed" in chart);
  assert.equal(chart.doctype.type.key, "org_chart");
  const cp = chart.parsed;
  assert.ok(cp && "units" in cp && Array.isArray(cp.units));
  assert.ok(cp.units.length > 0);

  /* The substance documents keep their own types: registering these takes nothing from them. */
  for (const [k, d] of Object.entries(FW18.documents)) {
    const t = doctypeFor({ text: typeof d.text === "string" ? d.text : d.text.document, view: FIRST });
    assert.ok(!["staff_roster", "org_chart"].includes(t.type.key), k);
    assert.ok(!(t.also || []).some(/** @param {{key: string}} x */ (x) => ["staff_roster", "org_chart"].includes(x.key)), k);
  }
});
