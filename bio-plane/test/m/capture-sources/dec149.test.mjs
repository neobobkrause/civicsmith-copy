/* capture-sources: the DEC-149 wording of plan entry T35-20 (N691; `build/plan/draft-T35-dec149-l1-l7.md`), tested at
 * the module's interface. Each of the entry's nineteen strings is reached through the service that answers it and
 * named here by its source line on `tranche/T34`; member-facing text says "your group's Civicsmith" (or "your group")
 * and never "the plane", "this plane", "this instance" or "the instance". The five rows of
 * `capture-sources/credentials.mjs` are tested beside the credentials' world, in `credentials.test.mjs`. The wording
 * changes no requirement (plan rule 4); each test names the requirement whose answer carries the string. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readDriveAddress, driveHop, classifyDriveBaseline } from "../../../src/drive.mjs";
import { keepRenderBodies, renderBlock } from "../../../src/render.mjs";
import { mementoHop, readMementoAnswer, mementoRow } from "../../../src/capture-sources/memento.mjs";
import { selectCapture } from "../../../src/cdx.mjs";
import { word, localize } from "../../../src/setup-words/index.mjs";
/** @import { DriveVerdict, DriveExport, DriveNamed, DriveFile, DriveProfile, DriveRegisterRow, DriveRetrieval } from "../../../src/drive.mjs" */
/** @import { ReadAnswer, ReadRequest, ReadWait, RenderBlock, BlockRefusal } from "../../../src/render.mjs" */
/** @import { MementoAnswer, MementoRead } from "../../../src/capture-sources/memento.mjs" */
/** @import { CdxSelection, CdxChoice } from "../../../src/cdx.mjs" */

/** A value a test expects to be there, asserted so.
 * @template T @param {T | undefined | null} x @param {string} [what] @returns {T} */
function must(x, what) {
  assert.ok(x !== undefined && x !== null, what);
  return x;
}
/** A Drive verdict that names the address and does not harvest it, asserted so.
 * @param {DriveVerdict | null} v @returns {DriveNamed | DriveFile} */
function notHarvested(v) {
  const x = must(v, "a Drive verdict");
  if (x.harvestable) assert.fail("harvestable");
  return x;
}
/** A Drive verdict that harvests the export, asserted so.
 * @param {DriveVerdict | null} v @returns {DriveExport} */
function harvested(v) {
  const x = must(v, "a Drive verdict");
  if (!x.harvestable) assert.fail(`not harvestable: ${x.why}`);
  return x;
}
/** The record of an answer `renderBlock` recorded, asserted so.
 * @param {{ok: true, render: RenderBlock} | BlockRefusal} b @returns {{ok: true, render: RenderBlock}} */
function recorded(b) {
  if (!b.ok) assert.fail(`not recorded: ${b.problem}`);
  return b;
}
/** The capture a selection chose, asserted so. @param {CdxSelection} sel @returns {CdxChoice} */
function chosenOf(sel) {
  if (!sel.ok) assert.fail(`nothing chosen: ${sel.reason}`);
  return sel.chosen;
}
/** A memento read from an archive's answer, asserted so. @param {MementoAnswer} a @returns {MementoRead} */
function mementoOf(a) {
  if (!("kind" in a) || a.kind !== "memento") assert.fail(`not a memento: ${JSON.stringify(a)}`);
  return a;
}
/** A request as a test's renderer reports it: what `renderBlock` reads, and how its body is given.
 * @typedef {ReadRequest & {body_as?: string}} TestRequest */
/** A wait as a test's renderer reports it: what `renderBlock` reads, and the condition that was asked.
 * @typedef {ReadWait & {condition?: unknown}} TestWait */
/** A renderer's answer as the tests write it.
 * @typedef {ReadAnswer & {requests?: (TestRequest | null)[] | null, wait?: TestWait | null}} TestAnswer */

const OLD = /\b(?:the|this) (?:plane|instance)\b/i;
const CIVICSMITH = word("queue.capture-completed-unattended.who");
const ID = "1AbCdEfGhIjKlMnOpQrStUvWxYz_-0123456789";
const DOC = `https://docs.google.com/document/d/${ID}/edit`;
const EXPORT = `https://docs.google.com/document/d/${ID}/export?format=odt`;
const drive = harvested(readDriveAddress(DOC));
/** @param {string} locator @param {DriveProfile} [profile] @returns {DriveRegisterRow} */
const row = (locator, profile = {}) => ({ locator, profile, capture: { sha256: "b".repeat(64) }, retrieved: "2026-09-01T00:00:00Z" });
/** @type {DriveRetrieval[]} */
const fromExport = [{ address: DOC, via: "direct", retrieval_locator: EXPORT }];
/** @type {DriveRetrieval[]} */
const fromPage = [{ address: DOC, via: "direct", retrieval_locator: null }];
/** @type {DriveProfile} */
const html = { format: { format: "html" } };
/** @type {DriveProfile} */
const odt = { format: { format: "odt" } };

test("R40 (DEC-149, drive.mjs:216): an unread Drive shape is not a document your group's Civicsmith can promise to have captured", () => {
  const v = notHarvested(readDriveAddress("https://drive.google.com/some/new/shape"));
  assert.equal(v.shape, "unknown");
  assert.equal(v.why, localize("capture-sources.drive.this_is_a_drive_host", "this is a Drive host ({host}) with a path shape this recogniser does not read, so it is named rather than harvested. A Drive address whose shape is unread is not a document your team's Civicsmith can promise to have captured.", { host: v.host }));
  assert.doesNotMatch(v.why, OLD);
});

test("R42 (DEC-149, drive.mjs:254): the export address was COMPOSED BY YOUR GROUP'S CIVICSMITH", () => {
  const h = driveHop(drive, { retrieved: "2026-09-27T01:00:00Z" });
  const composed = localize("capture-sources.drive.the_export_address_was_composed", "the export address was COMPOSED BY YOUR TEAM'S CIVICSMITH from the file id and the kind carried in {address}, and no part of it was read from the request (D-112)", { address: DOC });
  assert.ok(h.evidence.split("; ").includes(composed), h.evidence);
  assert.doesNotMatch(h.evidence, OLD);
});

test("R46 (DEC-149, drive.mjs:444, :445, :448, :449, :451, :454, :456, :458): every basis names your group's Civicsmith", () => {
  const said = { html: word("drive.register_profile_says"), odt: "the register's profile says odt", none: word("drive.register_profile_names") };
  /** @type {[string, Array<DriveRegisterRow | null | undefined>, DriveRetrieval[], string][]} */
  const cases = [
    [":444", [row(EXPORT, html)], fromExport,
      word("drive.why.group_civicsmith_recorded", { said: said.html })],
    [":445", [row(EXPORT, odt)], fromExport, localize("capture-sources.drive.your_teams_civicsmith_recorded_fetching", "your team's Civicsmith recorded fetching the export address {exportAddress} (CAP-8), and {said}", { exportAddress: EXPORT, said: said.odt })],
    [":448", [row(DOC, odt)], fromPage,
      word("drive.why.group_civicsmith_recorded_fetching", { fetched_address: DOC, said: said.odt })],
    [":449", [row(DOC)], fromPage,
      word("drive.why.group_civicsmith_recorded_fetching_export", { fetched_address: DOC, said: said.none })],
    [":451", [row(DOC)], [...fromExport, { address: DOC, via: "direct", retrieval_locator: DOC }],
      word("drive.why.group_civicsmith_recorded_bytes", { fetched_address: EXPORT })],
    [":454", [row(EXPORT, odt)], [], word("drive.why.register_row_names", { said: said.odt })],
    [":456", [row(DOC, html)], [],
      word("drive.why.row_document_address", { said: said.html })],
    [":458", [row(DOC)], [], word("drive.why.group_civicsmith_holds", { said: said.none })],
  ];
  for (const [line, rows, retrievals, basis] of cases) {
    const v = classifyDriveBaseline({ drive, locator: DOC, rows, retrievals });
    assert.equal(v.basis, basis, line);
    assert.doesNotMatch(v.basis, OLD, line);
  }
});

/** @type {TestAnswer} */
const ANSWER = { ok: true, html: "<html><body><p>Agenda</p></body></html>", navigated_to: "https://portal.example.gov/a", status: 200,
  requests: [{ url: "https://portal.example.gov/a.json", type: "xhr", outcome: "completed", body_text: "{}", body_as: "decoded_text" }],
  scripts: [], wait: { condition: { until: "networkidle", timeout_ms: 15000 }, fired: "networkidle" } };

test("R9 (DEC-149, render.mjs:343): bytes that could not be kept say your group's Civicsmith could not keep them", async () => {
  const entry = must(must(await keepRenderBodies(ANSWER, { put: async () => { throw new Error("store full"); }, sha256: async () => "c".repeat(64) }))[0]);
  assert.equal(entry.sha256, "undetermined");
  assert.equal(entry.digest_reason, `${CIVICSMITH} could not keep the bytes (store full)`);
  assert.doesNotMatch(entry.digest_reason, OLD);
});

test("R12 (DEC-149, render.mjs:384): with no digests passed, your group's Civicsmith did not keep this render's subresource bytes", () => {
  const b = recorded(renderBlock(ANSWER, { pageUrl: "https://portal.example.gov/a", shellSha: "0".repeat(64), at: "2026-10-07T00:00:00Z" }));
  assert.equal(must(b.render.subresources)[0]?.sha256, "undetermined");
  assert.equal(must(b.render.subresources)[0]?.digest_reason, word("render.group_civicsmith_keep_render"));
  assert.doesNotMatch(JSON.stringify(b.render), OLD);
});

test("R14 (DEC-149, render.mjs:480): a wait word never seen is neither the condition your group's Civicsmith asked for nor a timeout", () => {
  const b = recorded(renderBlock({ ...ANSWER, wait: { fired: "dom_settled" } },
    { pageUrl: "https://portal.example.gov/a", shellSha: "0".repeat(64), at: "2026-10-07T00:00:00Z" }));
  assert.equal(b.render.completeness, "undetermined");
  const said = must(b.render.undetermined.find((u) => u.startsWith("completeness:")));
  assert.ok(said.includes("the renderer reported the wait fired on `dom_settled`, which is neither the `networkidle` condition "
    + `${CIVICSMITH} asked for nor a timeout`), said);
  assert.doesNotMatch(said, OLD);
});

test("R37 (DEC-149, memento.mjs:256): the memento's digest is computed by your group's Civicsmith over the bytes it received", () => {
  const SHA = "a".repeat(64), ORIG = "https://records.example.gov/m.pdf";
  const answer = mementoOf(readMementoAnswer({ url: `https://web.archive.org/web/20260303120000id_/${ORIG}`, status: 200,
    headers: { "Memento-Datetime": "Tue, 03 Mar 2026 12:00:00 GMT", Link: `<${ORIG}>; rel="original"` } }));
  const chosen = chosenOf(selectCapture([mementoRow(answer, { sha256: SHA, bytes: 10 })]));
  const h = mementoHop(chosen, answer.memento_uri, { answer });
  assert.ok(h.evidence.includes(localize("capture-sources.memento.sha_256_digest_computed_by", "SHA-256 {digest}, computed by your team's Civicsmith over the bytes it received, not a digest the archive stated", { digest: SHA })), h.evidence);
  assert.doesNotMatch(h.evidence, OLD);
});
