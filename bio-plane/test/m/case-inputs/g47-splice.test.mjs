/* case-inputs, G47 (K4666, K4669): a refused re-author of a document's acknowledgement list is answered as refused. The
   splice is publication's (R21); when its result would pass the case-document byte bound and grow the stored text it
   answers `reauthored: false` with `too_large` and `why`, and this module's answer carries both, never `reauthored`
   alone. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, V, WORDS, STATEMENT } from "./fixture.mjs";
import * as publicationModule from "../../../src/publication/index.mjs";
/** @import { World } from "./fixture.mjs" */
/** @import { AckArgs, AckAnswer, AckReauthored, UnsignedDocRow } from "../../../src/case-inputs/index.mjs" */

function setup() {
  const w = world();
  for (const m of ["alice", "bo"]) w.member(m);
  const P = w.project("Team", "alice");
  w.join(P, "bo");
  return { w, P };
}
/** @param {World} w @param {AckArgs} a */
const ack = (w, a) => w.ci.acknowledgeStatement({ reason: WORDS, ...a });
/** R2: the act recorded, and the first document it re-authored (or left); any other answer fails the test.
 *  @param {AckAnswer} r @returns {AckReauthored} */
const firstDoc = (r) => ("acknowledgement" in r && r.case_documents[0]) || assert.fail(`no document answered: ${JSON.stringify(r).slice(0, 300)}`);

test("R2 G47: a splice publication refuses as too large is answered refused, with its `why` and `too_large`; control: a splice that works answers neither", () => {
  const { w, P } = setup();
  const pub = w.prepare(P, "alice");
  const held = /** @type {UnsignedDocRow} */ (w.docOf(pub.caseId, 1));
  const splice = w.publication.reauthorSection;
  const refusal = { ok: true, case_id: pub.caseId, edition: 1, doc_sha: held.doc_sha, reauthored: false,
                    too_large: { bytes: 1572900, bound: 1572864 }, why: "a stand-in reason the splice states" };
  w.publication.reauthorSection = () => refusal;
  const refused = firstDoc(ack(w, { viewer: V("bo"), caseId: pub.caseId, edition: 1 }));
  w.publication.reauthorSection = splice;
  assert.deepEqual([refused.reauthored, "doc_sha" in refused ? refused.doc_sha : undefined,
                    "too_large" in refused ? refused.too_large : undefined, "why" in refused ? refused.why : undefined],
    [false, held.doc_sha, refusal.too_large, refusal.why], "refused, the hash unmoved, the refusal's own facts");
  assert.equal("read" in refused ? refused.read : undefined, undefined, "no read of a re-authored document is offered");
  assert.equal(/** @type {UnsignedDocRow} */ (w.docOf(pub.caseId, 1)).text, held.text, "the stored text is unchanged");

  const ok = firstDoc(ack(w, { viewer: V("bo"), caseId: pub.caseId, edition: 1 }));
  assert.equal(ok.reauthored, true);
  assert.equal("too_large" in ok || "why" in ok, false, "a splice that worked states no refusal");
});

test("R2 G47 (seam, publication R21's bound): through the real publication, an acknowledgement that would push a document past the bound is answered `reauthored: false` with `too_large` and `why`, the stored text unchanged; control: the same act on a small document re-authors", () => {
  const bound = publicationModule.CASE_DOCUMENT_BYTES_MAX;
  assert.equal(typeof bound, "number", "publication exports CASE_DOCUMENT_BYTES_MAX");
  const { w, P } = setup();
  /* the document sized to sit a few bytes under the bound: the statement is printed twice, front matter and body */
  const probe = Buffer.byteLength(/** @type {UnsignedDocRow} */ (w.docOf(w.prepare(P, "alice", { statement: "x" }).caseId, 1)).text);
  const statement = "x".repeat(1 + Math.floor((bound - probe - 16) / 2));
  const big = w.prepare(P, "alice", { statement });
  const held = /** @type {UnsignedDocRow} */ (w.docOf(big.caseId, 1));
  assert.ok(Buffer.byteLength(held.text) <= bound && bound - Buffer.byteLength(held.text) < 64, "the stored document sits at the bound");
  const refused = firstDoc(ack(w, { viewer: V("bo"), caseId: big.caseId, edition: 1 }));
  assert.equal(refused.reauthored, false);
  assert.equal(typeof ("why" in refused ? refused.why : undefined), "string");
  const tooLarge = "too_large" in refused ? refused.too_large : undefined;
  assert.equal(typeof tooLarge?.bytes, "number");
  assert.equal(tooLarge?.bound, bound);
  assert.equal(/** @type {UnsignedDocRow} */ (w.docOf(big.caseId, 1)).text, held.text, "the stored text is unchanged");

  const small = w.prepare(P, "alice", { statement: STATEMENT });
  assert.equal(firstDoc(ack(w, { viewer: V("bo"), caseId: small.caseId, edition: 1 })).reauthored, true);
});
