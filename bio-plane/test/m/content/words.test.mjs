/* content: the words members read (DEC-149; T35-26). Each of the sweep's six rows (`build/plan/draft-T35-dec149-l1-l7.md`:
   `extent-core.mjs`:281, :291; `index.mjs`:758, :989, :1404, :1405) is driven to its answer at this module's interface,
   and the answer is held to its new wording: the group's own Civicsmith is never "plane", "instance", "copy" or "server";
   a sentence about what the software cannot yet do names no one, and one about this installation says "your group's
   Civicsmith". Codes, checks and translations are unchanged (R1, R21, R23, R32). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, V, LAYER } from "./fixture.mjs";
import { checkContentExtent, CONTENT_EXTENT_CHECKS, TRANSCRIBE_CHECKS } from "../../../src/content/index.mjs";
import { word, localize } from "../../../src/setup-words/index.mjs";

/** @import { Refusal } from "../../../src/content/extent.mjs" */
/** @import { MintAnswer } from "../../../src/content/index.mjs" */
/** @import { FurtherContentExtentKinds } from "../../../src/textchain.mjs" */

const DOC = "INFO-2026-0001-a";
const OLD = /\b(plane|instance|copy|server)\b/i;
/** @param {{readonly detail: unknown, readonly translation: unknown}} r @returns {string} */
const said = (r) => [r.detail, "why" in r ? r.why : undefined, r.translation].filter((x) => typeof x === "string").join(" ");
/** @param {Refusal | null} r @returns {Refusal} */
const refused = (r) => {
  if (!r) assert.fail("expected an extent refusal, got null");
  return r;
};
/** @param {MintAnswer} r @returns {string} */
const mintedId = (r) => {
  if (!("content_id" in r)) assert.fail(`expected a mint, got ${JSON.stringify(r)}`);
  return r.content_id;
};

test("R1 (DEC-149, extent-core.mjs:281): the dom refusal's detail says nothing produces a dom address yet, naming no plane; C-45.4 unchanged", () => {
  const r = refused(checkContentExtent({ kind: "dom", selector: "p" }, { chain: [...LAYER], pageCount: null, container: {} }));
  assert.deepEqual([r.code, r.check, r.translation], ["CONTENT_EXTENT_NO_PRODUCER", "C-45.4",
    CONTENT_EXTENT_CHECKS.CONTENT_EXTENT_NO_PRODUCER.translation]);
  assert.equal(r.detail, localize("content.extent-core.dom_names_a_region", "extent kind 'dom' names a region of an HTML document. Nothing produces a dom address yet (CONTENT-HTML), so a row minted against one would be an address into a grammar no producer writes and no reader can evaluate"));
  assert.doesNotMatch(said(r), OLD);
});

test("R1 (DEC-149, extent-core.mjs:291): an unlanded kind's detail says what it covers cannot yet be evaluated, naming no plane; C-45.3 unchanged", () => {
  /* Every kind text-chain's algebra holds has landed (its R92), so the arm is reached with one unlanded kind put
     beside them for this question, through text-chain's `further` seam; its table is never written. */
  /** @type {FurtherContentExtentKinds} */
  const further = { "test-unlanded": { landed: false, human: "a kind under test" } };
  const r = refused(checkContentExtent({ kind: "test-unlanded" }, { chain: [...LAYER], pageCount: null, container: {} }, further));
  assert.deepEqual([r.code, r.check, r.translation], ["CONTENT_EXTENT_UNREADABLE", "C-45.3",
    CONTENT_EXTENT_CHECKS.CONTENT_EXTENT_UNREADABLE.translation]);
  assert.equal(r.detail, localize("content.extent-core.extent_kind_kind_human_is", "extent kind '{kind}' ({human}) is named in the grammar and what it covers cannot yet be evaluated, so it mints nothing. The pdf-page and document arms landed with REC-82 and the other three follow with REC-85", { kind: "test-unlanded", human: "a kind under test" }));
  assert.doesNotMatch(said(r), OLD);
  /* control: without the kind beside them, the same name is no kind at all */
  assert.match(String(refused(checkContentExtent({ kind: "test-unlanded" }, { chain: [...LAYER], pageCount: null, container: {} })).detail), /is not one of/);
});

test("R21 (DEC-149, index.mjs:758): a row whose extent kind cannot be evaluated says so on its transcription axis, naming no plane", () => {
  const w = world();
  const a = w.cap("a"); w.doc(DOC, [a]); w.read(a.sha, { chain: LAYER, pageCount: 1 });
  const id = mintedId(w.content.mint({ bundleId: DOC, captureSha: a.sha, extent: { kind: "doc-para", para: 0 }, mintedBy: V("bo") }));
  const standing = w.content.standings([id])[id];
  if (!standing) assert.fail(`expected a standing for ${id}`);
  const why = standing.transcription.why;
  assert.equal(why, word("content.why.extent_covers_evaluated", { extent_kind: "doc-para" }));
  assert.doesNotMatch(why, OLD);
  const read = w.content.contentRead({ id, viewer: V("bo") });
  if (!("transcription" in read)) assert.fail(`expected a content read, got ${JSON.stringify(read)}`);
  assert.equal(read.transcription.why, why, "the same sentence at the fixed-key read");
});

test("R23 (DEC-149, index.mjs:989): C-52.5's detail says the part is one no typing can be checked against, naming no plane; its row unchanged", () => {
  const w = world();
  const a = w.cap("a"); w.doc(DOC, [a]); w.read(a.sha, { chain: LAYER, pageCount: 1 });
  const r = w.content.transcribe({ bundleId: DOC, extent: { kind: "doc-para", para: 0 }, text: "x", transcriber: V("ty"), viewer: V("ty") });
  if (!("code" in r)) assert.fail(`expected a refusal, got ${JSON.stringify(r)}`);
  assert.deepEqual([r.code, r.check, r.translation], ["TRANSCRIBE_PORTION_UNREADABLE", "C-52.5",
    TRANSCRIBE_CHECKS.TRANSCRIBE_PORTION_UNREADABLE.translation]);
  assert.equal(r.detail, localize("content.index.describeextent_is_a_part_no", "{describeExtent} is a part no typing can be checked against — a second member's attestation needs a document, a page or a region of a page to scope to, and a transcription nobody could ever attest would stand undetermined for good", { describeExtent: "¶1" }));
  assert.doesNotMatch(said(r), OLD);
});

test("R32 (DEC-149, index.mjs:1404, :1405): a crop with no evidence store says your group's Civicsmith has none set up, a fact about how it is set up", async () => {
  const w = world();
  w.doc(DOC, [w.cap("a")]);
  w.read("e".repeat(64), { pageCount: 1 });
  const cid = mintedId(w.content.mint({ bundleId: DOC, captureSha: "e".repeat(64), extent: { kind: "image", page: 0, rect: [0, 0, 3, 2] }, mintedBy: V("bo") }));
  const r = await w.content.cropOf({ contentId: cid, viewer: V("bo") });
  assert.equal(r.reason, "CROP_NO_EVIDENCE_STORE");
  assert.equal(r.detail, localize("content.index.no_evidence_store_set_up", "your team's Civicsmith has no evidence store set up, so the capture's bytes cannot be read and no crop was made. That is a fact about how your team's Civicsmith is set up, not about the image"));
  assert.doesNotMatch(r.detail, OLD);
});
