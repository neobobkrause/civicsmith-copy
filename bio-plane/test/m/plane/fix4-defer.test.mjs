/* plane R75 (as B23 amends it: K4440; fix round 4, C5a/P8; control-plane R120; extraction R80): THE PLANE'S HALF OF A READING THAT WILL NOT FIT THE BOUND.
   control-plane's door hands `gatedOp` a `deferReading(document)` for an `acquire`; when it answers true the read step is skipped and
   the filed document is answered with `reading_pending: true` and no reading, the reading following by `readHeld` and the object's
   alarm (R75). Driven through the real door's hook (`gatedOp`) and the real object over a scripted network; the filed document is the
   one acquisition files. Controls: no hook, and a hook answering false, read as before. */
import "../../../src/store-assembly/register.mjs";   /* R68: the start's registration before any op table is read */
import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { store } from "./fixture.mjs";
import { bucketStandIn } from "../case-carriage/fixture.mjs";
import { extractionOf } from "../../../src/extraction/index.mjs";
import { gatedOp } from "../../../src/plane/door.mjs";
/** @import { PlaneHost } from "../../../src/plane/store.mjs" */

/* A stand-in past a provider's stated kind, handed as it is: its kind left unstated until the provider takes what this
   file hands (ARCH, "A conversion leaves unstated what a provider cannot yet take"). Here: the gated hook's arguments as
   this test hands them to the plane's `gatedOp`, which states every stamp of an authenticated caller (`GatedHookArgs`)
   where the test hands only those an `acquire` by an administrator names (filling the rest would change what the door
   is handed). */
/** @param v */
const unstated = (v) => v;
/** The fixture's state, a stand-in over node:sqlite, as the Store takes it and hands it to each module's `…Of` (plane's
 *  `PlaneHost`, which store-assembly leaves unstated). @param {PlaneHost} ctx @returns {PlaneHost} */
const host = (ctx) => ctx;
/** A value read by member: the plane's own door's answer and what its hook was handed, read by member (R2). @typedef {{readonly [member: string]: unknown}} Members */
/** Any value but undefined and null is read by member, as the language reads one. @param {unknown} v @returns {v is Members} */
const isThere = (v) => v !== undefined && v !== null;
/** A member read off a value as the language reads it: of undefined or null it throws a `TypeError`, as reading a member
 *  of either did; of any other value it is that member, or undefined. @param {unknown} v @param {...string} path @returns {unknown} */
const at = (v, ...path) => {
  let x = v;
  for (const k of path) {
    if (!isThere(x)) throw new TypeError(`Cannot read properties of ${x} (reading '${k}')`);
    x = x[k];
  }
  return x;
};
/** The plane's own door's answer, read as the member used. @typedef {{json(): Promise<unknown>}} DoorAnswer */
/** What `gatedOp` answers here, a Response of the plane's own door, read as one (R2: the module's own answer).
 *  @param {unknown} v @returns {DoorAnswer} */
const answered = (v) => /** @type {DoorAnswer} the plane's own door's answer (R2) */ (v);

/** The fixture's object, as `press` reads it: the Store's own door and the bindings. @typedef {{s: {fetch(req: Request): Promise<Response>},
 *  env: {readonly [binding: string]: unknown}}} Pressed */
/** The door's further stamp a case hands: `acquire`'s deferral, or none. @typedef {{readonly deferReading?: unknown}} Extra */
/** @param {Pressed} x @param {string} locator @param {Extra} [extra] the door's further stamps */
async function press(x, locator, extra = {}) {
  const stub = { fetch: (/** @type {string | URL | Request} */ r, /** @type {{method?: string, headers?: Headers | {[name: string]: string}, body?: NodeBodyInit, signal?: AbortSignal, redirect?: string} | undefined} the request's options, as the fixture's own door takes them */ init) => x.s.fetch(r instanceof Request ? r : new Request(r, init)) };
  const env = { ...x.env, STORE: { idFromName: () => "bio", get: () => stub } };
  const u = new URL("http://w/acquire");
  /* the scripted network, in place of `fetch` until the door has answered (the read's spy, which only counts, goes with it) */
  mock.method(globalThis, "fetch", async () => new Response("<html><head><title>Notice 2026-118</title></head><body><p>The board approved the minutes.</p></body></html>",
    { headers: { "content-type": "text/html" } }));
  try {
    const res = answered(await gatedOp(unstated({ req: new Request(u, { method: "POST", body: JSON.stringify({ locator }) }), url: u, env, op: "acquire", cls: "admin",
      viaSession: false, storeName: "bio", stub, trace: "T-76", timings: {}, ...extra })));
    return await res.json();
  } finally { mock.restoreAll(); }
}
/** The readings the object's extraction is asked for while the door is pressed: `length` counts them.
 *  @param {{readonly ctx: unknown}} x the fixture's object @returns {{readonly length: number}} */
const counting = (x) => {
  const spy = mock.method(extractionOf(host(x.ctx)), "read");
  return { get length() { return spy.mock.callCount(); } };
};

test("R75 (control-plane R120): an `acquire` the door defers is answered with the filed document, `reading_pending: true` and no reading, and nothing is read; the hook is asked once, of the document filed", async () => {
  const x = await store({ env: { CAPTURES: bucketStandIn() } });
  const reads = counting(x);
  /** @type {unknown[]} the documents the hook was asked of */
  const asked = [];
  const body = await press(x, "https://example.org/notice-2026-118.html", { deferReading: (/** @type {unknown} */ d) => { asked.push(d); return true; } });
  assert.equal(at(body, "ok"), true, JSON.stringify(body).slice(0, 300));
  assert.equal(at(body, "reading_pending"), true);
  assert.equal(at(body, "document", "reading"), undefined, "no reading");
  assert.equal(at(body, "document", "text_units"), undefined, "no text units");
  assert.match(String(at(body, "document", "capture", "sha256")), /^[0-9a-f]{64}$/, "the capture is filed");   /* none would fail the match, as before */
  assert.equal(typeof at(body, "note"), "string", "the grade note is still added");
  assert.equal(asked.length, 1);
  assert.equal(at(asked[0], "capture", "sha256"), at(body, "document", "capture", "sha256"), "asked of the document filed");
  assert.equal(reads.length, 0, "the reading was not run");
});

test("R75 (control): with no hook, and with a hook answering false, the reading is made as before and the answer states no `reading_pending`", async () => {
  /** @type {Extra[]} */
  const extras = [{}, { deferReading: () => false }, { deferReading: undefined }];
  for (const extra of extras) {
    const x = await store({ env: { CAPTURES: bucketStandIn() } });
    const reads = counting(x);
    const body = await press(x, "https://example.org/notice-2026-118.html", extra);
    assert.equal(at(body, "ok"), true, JSON.stringify(body).slice(0, 300));
    assert.equal(at(body, "reading_pending"), undefined);
    assert.ok(at(body, "document", "reading") && typeof at(body, "document", "reading") === "object", "the reading is on the document");
    assert.equal(reads.length, 1);
  }
});

test("R75 (control): a hook that throws leaves the reading to be made, as before (the door never fails a kept capture for it)", async () => {
  const x = await store({ env: { CAPTURES: bucketStandIn() } });
  const body = await press(x, "https://example.org/notice-2026-118.html", { deferReading: () => { throw new Error("boom"); } });
  assert.equal(at(body, "ok"), true, JSON.stringify(body).slice(0, 300));
  assert.equal(at(body, "reading_pending"), undefined);
  assert.ok(at(body, "document", "reading"));
});

test("R76 (amended, K4916): the door awaits `deferReading`'s answer: a promise of `true` defers the acquire (`reading_pending: true`, no reading); a promise of `false` and a rejection read as before", async () => {
  const x = await store({ env: { CAPTURES: bucketStandIn() } });
  const deferred = await press(x, "https://example.org/notice-2026-118.html", { deferReading: async () => true });
  assert.equal(at(deferred, "ok"), true, JSON.stringify(deferred).slice(0, 300));
  assert.equal(at(deferred, "reading_pending"), true, "a promise of true defers");
  assert.equal(at(deferred, "document", "reading"), undefined, "no reading made");
  /** @type {Array<[string, () => Promise<boolean>]>} */
  const cases = [["a promise of false", async () => false], ["a rejection", () => Promise.reject(new Error("no answer"))]];
  for (const [what, deferReading] of cases) {
    const y = await store({ env: { CAPTURES: bucketStandIn() } });
    const body = await press(y, "https://example.org/notice-2026-118.html", { deferReading });
    assert.equal(at(body, "ok"), true, what);
    assert.equal(at(body, "reading_pending"), undefined, `${what}: not deferred`);
    assert.ok(at(body, "document", "reading"), `${what}: read as before`);

  }
});
