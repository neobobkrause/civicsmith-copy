/* citation R22 (K5157; walk-T51-final 06 §3): a question already resting on a document is cited again only under a
   different part; the same part (or the whole document again) is alreadyCited, whatever the role. At the module's
   interface, over a passage the real `retrieval.findIn` found and a part named beside a selection. */
import test from "node:test";
import assert from "node:assert/strict";
import { world, V } from "./fixture.mjs";
/** @import { CiteArgs, CiteAnswer } from "../../../src/citation/index.mjs" */
/** @import { CitationWorld } from "./fixture.mjs" */
/** @import { FrontMap, FrontValue } from "../../../src/record-grammar/frontmatter.mjs" */

/** @type {CiteArgs} */
const ANN = { viewer: V("ann"), owner: "o", author: "member:ann", identity: V("ann") };
const DOC = "INFO-2026-0001", Q = "INQ-2026-0001";

function setup() {
  const w = world();
  const cap = w.info(DOC);
  if (cap === null) assert.fail("the document holds a capture");
  const [match] = w.find(DOC, "budget", { pages: { [cap]: ["Nothing here.", "The budget line is set."] } });
  w.inquiry(Q);
  return { w, match };
}
/** @param {CitationWorld} w @param {string} id @returns {FrontMap} `id`'s frontmatter; a document without one fails the test */
const fmOf = (w, id) => w.fm(id) ?? assert.fail(`${id} has no frontmatter`);
/** @param {FrontValue | undefined} v @returns {FrontValue[]} the list `v` is; anything else fails the test */
const listOf = (v) => (Array.isArray(v) ? v : assert.fail(`not a list: ${JSON.stringify(v)}`));
/** @param {FrontValue} v @returns {FrontMap} the entry `v` is, or no members where it is not one */
const entryOf = (v) => (v !== null && typeof v === "object" && !Array.isArray(v) ? v : {});
/** @param {CiteAnswer} r @returns {unknown} the answer's `cited`, undefined where it names none */
const citedOf = (r) => ("cited" in r ? r.cited : undefined);
/** @param {CitationWorld} w */
const legs = (w) => listOf(fmOf(w, Q).basis ?? []).map(entryOf).map((l) => [l.target, l.role, l.extent_page ?? null]);
/** @param {CitationWorld} w @param {number} n @param {CiteArgs} [more] @returns {Promise<CiteAnswer>} */
const page = (w, n, more = {}) => w.select([DOC]).then((handle) =>
  w.cit.cite({ project: Q, handle, ...ANN, role: "supports", extent: { extent_kind: "pdf-page", extent_page: String(n) }, ...more }));

test("R22: a different part of a document the question rests on is a new leg, found beside named; the same part again is alreadyCited", async () => {
  const { w, match } = setup();
  const first = w.cit.cite({ project: Q, found: match, ...ANN, role: "supports" });
  assert.ok("cited" in first, JSON.stringify(first));
  assert.deepEqual([first.ok, first.cited], [true, [DOC]]);
  const second = await page(w, 7);
  assert.ok("cited" in second, JSON.stringify(second));
  assert.deepEqual([second.ok, second.cited, second.alreadyCited], [true, [DOC], []], JSON.stringify(second).slice(0, 300));
  assert.deepEqual(legs(w), [[DOC, "supports", 1], [DOC, "supports", 7]]);
  assert.equal(listOf(fmOf(w, Q).references).filter((r) => entryOf(r).target === DOC).length, 1, "the document is referenced once");
  /* controls: the same page again, in either door, writes nothing */
  const before = w.md(Q);
  const again = await page(w, 7);
  assert.ok("cited" in again, JSON.stringify(again));
  assert.deepEqual([again.ok, again.cited, again.alreadyCited], [true, [], [DOC]]);
  const foundAgain = w.cit.cite({ project: Q, found: match, ...ANN, role: "supports" });
  assert.ok("cited" in foundAgain, JSON.stringify(foundAgain));
  assert.deepEqual([foundAgain.cited, foundAgain.alreadyCited], [[], [DOC]]);
  assert.equal(w.md(Q), before);
});

test("R22, controls: a differing role on the same part is alreadyCited; the whole document twice is alreadyCited", async () => {
  const { w } = setup();
  assert.equal((await page(w, 3)).ok, true);
  const role = await page(w, 3, { role: "cuts_against" });
  assert.ok("cited" in role, JSON.stringify(role));
  assert.deepEqual([role.cited, role.alreadyCited], [[], [DOC]]);
  const h = () => w.select([DOC]);
  assert.deepEqual(citedOf(w.cit.cite({ project: Q, handle: await h(), ...ANN, role: "supports" })), [DOC], "the whole document is a part of its own");
  const whole = w.cit.cite({ project: Q, handle: await h(), ...ANN, role: "supports" });
  assert.ok("cited" in whole, JSON.stringify(whole));
  assert.deepEqual([whole.cited, whole.alreadyCited], [[], [DOC]]);
  assert.equal(legs(w).length, 2);
});
