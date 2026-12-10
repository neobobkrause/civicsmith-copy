/* Writes `fixtures/g48-plane-answers.json`: `doctypeFor` over every reading of ./g48-corpus.mjs, all 17 real types registered, taken on the tranche tip BEFORE G48 changed
 * `doctypeFor` and `readText` (713e63be2e). Run once, on that tip, from the repository root:
 *   node bio-plane/test/m/plane/make-g48-plane-answers.mjs
 * The file is the record the change must reproduce; it is not regenerated afterwards. */
import fs from "node:fs";
import { corpus } from "./g48-corpus.mjs";
import { flattenText, identify, doctypeFor, readText } from "../../../../docprofile/registry.mjs";

/* A stand-in past a provider's stated kind, handed as it is: its kind left unstated until the provider takes what this
   file hands (ARCH, "A conversion leaves unstated what a provider cannot yet take"). Here a corpus row's context, of which
   ./g48-corpus.mjs states no kind yet: it is handed to docprofile's `identify` and `readText` as it comes. */
/** @param v */
const unstated = (v) => v;

/** The file this writes: its note, the tip it was taken on, each reading's answer by id, and the readings re-recorded.
 *  @typedef {{note?: string, taken_on?: string, readings: Record<string, unknown>, rerecorded?: Array<{id: string, why: string}>}} Answers */

/* `--update <reason>` (fix round 7, B69): re-records, from the real classifier, only the readings whose answer now differs from the file, and names them and the reason in
 * `rerecorded`; nothing is hand-written. Without it the whole file is taken afresh, as on 713e63be2e. */
const update = process.argv[2] === "--update" ? process.argv[3] || "unstated" : null;
const file = new URL("./fixtures/g48-plane-answers.json", import.meta.url);
/** @type {Answers} the answers, read back from this module's own fixture where they are updated (R2) */
const out = update ? /** @type {Answers} */ (JSON.parse(fs.readFileSync(file, "utf8"))) : { note: "doctypeFor and readText over each reading of g48-corpus.mjs, all 17 types registered, before G48 (docprofile R5, R19, R38)", taken_on: "713e63be2e", readings: {} };
for (const [rowId, supplied, rowCtx] of corpus()) {
  const id = String(rowId);   /* a reading's id, a text: it keys the readings as it did */
  const ctx = unstated(rowCtx);
  const flat = flattenText(supplied);
  const pages = supplied && typeof supplied === "object" && "pages" in supplied && Array.isArray(supplied.pages) ? supplied.pages : [];
  const dctx = { ...ctx, text: flat.text, pages };
  const stack = identify(dctx);
  const d = doctypeFor({ ...dctx, handler: stack.handler, kind: stack.kind });
  const rt = readText(supplied, ctx);
  /* a reading that was not determined has no doctype, parse_error or stack: each reads as absent, as before */
  const done = rt.determined ? rt : undefined;
  /** @type {unknown} */
  const now = JSON.parse(JSON.stringify({ chars: flat.text.length, type: d.type.key, confidence: d.confidence, signals: d.signals, considered: d.considered, also: d.also, why: d.why ?? null,
    read: { determined: rt.determined, type: done && done.doctype.type.key, confidence: done && done.doctype.confidence, also: done && done.doctype.also, parse_error: done && done.parse_error, stack: done && { handler: done.stack.handler && done.stack.handler.key, kind: done.stack.kind } } }));
  if (!update) out.readings[id] = now;
  else if (JSON.stringify(out.readings[id]) !== JSON.stringify(now)) { out.readings[id] = now; (out.rerecorded ||= []).push({ id, why: update }); }
}
fs.writeFileSync(file, JSON.stringify(out, null, 1) + "\n");
console.log(Object.keys(out.readings).length, "readings");
