/* R46 (fix round 9, G155; K4958): the PASSWORD_REQUIRED / ENCRYPTED statement holds for a whole read as for a range: an encrypted PDF
   read whole (no cursor) ends stated with the code, never with prose from the text layer. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { generate } from "../../../test/pdfgen.mjs";
import { fresh, hold, doc, member, evidenceStore } from "./fixture.mjs";
import { read } from "../../../src/reading-pipeline/index.mjs";
/** @import { Env, ReadAnswer, Reading } from "../../../src/reading-pipeline/index.mjs" */
/** @import { PdfEncryption, PdfRecipe } from "../../../test/pdfgen.mjs" */

/** The reading of a whole read. @param {ReadAnswer} a @returns {Reading} */
const readingOf = (a) => { if (!a.reading || !("found" in a.reading)) throw new Error("the answer has no reading"); return a.reading; };
const locked = () => member(() => {
  const marker = { page: null, reason: "password_required", font: null, codes: "", count: 0 };
  return { ok: true, tier: 1, text: { document: "", pages: [], undetermined: [marker], counts: { chars: 0, undetermined: 1 } } };
});

/** @param {string} seed @param {PdfEncryption | undefined} encryption @param {Env} env @returns {Promise<ReadAnswer>} */
async function whole(seed, encryption, env) {
  /** @type {PdfRecipe} */
  const recipe = { kind: "pdf", seed, size: { pages: 6, lines: 3 } };
  if (encryption) recipe.encryption = encryption;   /* a plain file names no encryption */
  const f = generate(recipe);
  const bytes = await f.bytes();
  const w = fresh({ env });
  const d = await hold(w.evidence, bytes);
  return read(doc({ digest: d, bytes: bytes.length, ct: "application/pdf", format: "pdf" }), { evidence: evidenceStore(w.evidence), env });
}

test("R46 (G155, PDF C14): an AES-128 user-password file read whole ends final, PASSWORD_REQUIRED, with its refusal sentence, never text-layer prose", async () => {
  const out = await whole("C14w", { method: "aes", user: "pw" }, { PDF_WORKER: locked() });
  assert.equal(out.more, undefined, "a whole read has no pieces");
  const reading = readingOf(out);
  assert.equal(reading.failure, "final");
  assert.equal(reading.reason, "PASSWORD_REQUIRED");
  /* `why` is no member `Reading` lists: undefined unless the reading carries one */
  assert.doesNotMatch(String(("why" in reading ? reading.why : undefined) || ""), /undecodable region|password_required/);
});

test("R46 (G155): an encrypted file tier 2 could not open, read whole, ends final, ENCRYPTED", async () => {
  const out = await whole("C14x", { method: "aes", user: "pw" }, {});
  const reading = readingOf(out);
  assert.equal(reading.failure, "final");
  assert.equal(reading.reason, "ENCRYPTED");
});

test("R46 (G155) control: an unencrypted PDF read whole has no refusal reason", async () => {
  const out = await whole("C14y", undefined, {});
  assert.ok(!readingOf(out).reason, "no reason on a plain file");
});
