/* What a reading must be, asserted: shared by the shape-runner cases of G124f and G128i (plane's corpus R set). A refusal passes only with a numeric `size` equal to the file's figure, a `bound` equal to the table's, and a
   sentence (the reading's `why`/`basis`) holding both figures and not the word "undecodable" (S-8). */
import assert from "node:assert/strict";
/** @import { ShapeRun } from "./harness.mjs" */

/** A run's end, where there is one; none throws the TypeError reading its member did.
 *  @template T @param {T | null} v @param {string} what @returns {T} */
const must = (v, what) => { if (v === null) throw new TypeError(`Cannot read properties of null (reading '${what}')`); return v; };

/** @param {unknown} s @returns {string} */
export const digits = (s) => String(s || "").replace(/[,\s_]/g, "");
/** the reading is whole: the child lived, completeness `whole`, nothing owed
 *  @param {ShapeRun} r @param {string | number} label the case, as the report names it @returns {void} */
export function whole(r, label) {
  assert.equal(r.died, false, `${label}: ${r.error || r.stderr}`);
  const g = r.reading; assert.ok(g, `${label}: no reading was made`);
  assert.equal(g.refusal, null, `${label}: refused ${JSON.stringify(g.refusal)}: ${g.completeness && g.completeness.why}`);
  assert.equal(g.completeness && g.completeness.state, "whole", `${label}: ${JSON.stringify(g.completeness)}`);
  assert.deepEqual(must(r.done, "left").left, [], `${label}: work still owed`);
}
/** the reading is refused with the size and the limit it was judged against
 *  @param {ShapeRun} r @param {string | number} label the case, as the report names it @param {number} size @param {number} bound @returns {void} */
export function refused(r, label, size, bound) {
  assert.equal(r.died, false, `${label}: ${r.error || r.stderr}`);
  const g = r.reading; assert.ok(g, `${label}: no reading was made`);
  const said = `${g.completeness && g.completeness.why} | ${g.basis}`;
  assert.ok(g.refusal, `${label}: not refused; it said: ${said} (state ${g.completeness && g.completeness.state}, read_through ${g.read_through}/${g.total})`);
  assert.equal(Number(g.refusal.size), size, `${label}: the refusal's size ${g.refusal.size}, the file's figure ${size}`);
  assert.equal(Number(g.refusal.bound), bound, `${label}: the refusal's limit ${g.refusal.bound}, the table's ${bound}`);
  assert.ok(digits(said).includes(String(size)) && digits(said).includes(String(bound)), `${label}: the sentence holds neither or only one of the figures ${size} and ${bound}: ${said}`);
  assert.ok(!/undecodable/i.test(said), `${label}: worded as an undecodable region (S-8): ${said}`);
}

