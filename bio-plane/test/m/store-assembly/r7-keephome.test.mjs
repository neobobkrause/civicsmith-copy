/* store-assembly's copy of plane's test. plane R77 -> R64 (fix round 7, G79's plane half; BOB's ruling on CAPTURE #51 J28): a keep that ends before the document is filed owes no reading (`NO_HOME`: the filing's
   promotion owes it through control-plane's `unreadDocuments`); a keep whose document is filed still owes its reading. Through the real keep owner and the
   real `readHeld`; the end-to-end case is control-plane's G7. */
import "../../../src/store-assembly/register.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { store } from "./fixture.mjs";
import { extractionOf } from "../../../src/extraction/index.mjs";
/* extraction's published answers, made by its real code */
const { readHeldAnswer: { noHome, read: readDone } } = await import("../extraction/fixtures.mjs");
import { recordOf } from "../../../src/record-core/index.mjs";
import { pendingOf } from "../../../src/store-assembly/pending.mjs";

/* A stand-in past a provider's stated kind, handed as it is: its kind left unstated until the provider takes what this
   file hands (ARCH, "A conversion leaves unstated what a provider cannot yet take"). Here the stand-in
   evidence store answers `putFromParts` alone (no `head`, `get` or `put`), and with a bare `{ok: true}`, no `size` and no
   `already` as record-core states its answer. */
/** @param v */
const unstated = (v) => v;

/** @param {string} b */
const sha = (b) => createHash("sha256").update(b).digest("hex");
/** A store whose keep ends in `home`'s reading; the digests the reading was asked for (`read`), held beside the store.
 *  @param {boolean} home */
async function world(home) {
  const x = await store({});
  const parts = [sha("part one"), sha("part two")], whole = sha("the whole");
  recordOf(x.ctx).evidenceStore = () => unstated({ putFromParts: async () => ({ ok: true }) });
  /** @type {unknown[]} */
  const read = [];
  extractionOf(x.ctx).readHeld = async (a) => {
    assert.ok(a, "the reading is asked with its arguments");
    read.push(a.sha);
    return home ? readDone() : noHome();
  };
  await pendingOf(x.ctx).keepLater({ sha: whole, parts });
  await pendingOf(x.ctx).consumer().tick(Date.now() + 1000);
  /** @type {unknown} the rows the ledger still holds */
  const rows = pendingOf(x.ctx).list();
  return { x, read, whole, rows };
}
test("R64 R73 (G79): a keep that ends before the document is filed (no home) ends owing nothing: no keep row, no reading row", async () => {
  const { read, rows, whole } = await world(false);
  assert.deepEqual(read, [whole], "the reading was asked once, in the keep's tick");
  assert.deepEqual(rows, []);
});
test("R64 R73 (G79) control: a keep whose document is filed (a home) still reads at once and ends", async () => {
  const { read, rows, whole } = await world(true);
  assert.deepEqual(read, [whole]);
  assert.deepEqual(rows, []);
});
test("R64 R73 (G79) control: a transient failure of the reading after a keep still leaves the reading owed", async () => {
  const x = await store({});
  recordOf(x.ctx).evidenceStore = () => unstated({ putFromParts: async () => ({ ok: true }) });
  // fixtures-generic: STORE_DOWN   (an outage no module gives: the ledger must keep the reading owed for a refusal it holds no word for)
  extractionOf(x.ctx).readHeld = async () => ({ ok: false, reason: "STORE_DOWN" });
  await pendingOf(x.ctx).keepLater({ sha: sha("w2"), parts: [sha("p")] });
  await pendingOf(x.ctx).consumer().tick(Date.now() + 1000);
  assert.deepEqual(pendingOf(x.ctx).list().map((/** @type {{readonly kind?: unknown, readonly state?: unknown}} */ r) => [r.kind, r.state]), [["reading", "owed"]]);
});
