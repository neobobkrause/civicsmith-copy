/* capture-sources: the rendered capture's record (`render.mjs`), tested at the module's
 * interface (build/requirements/capture-sources.md R1–R18, R47–R50, R54). Each test names
 * the requirement id it checks in its title. No browser, no store: every renderer answer,
 * `put` and `sha256` below is this file's. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  RENDER_DEFAULTS, RENDER_NAVIGATION_TIMEOUT_MS, RENDERED_METHOD, NON_DATA_TYPES,
  RENDER_TICK_UNDETERMINED, RENDER_INCOMPLETE_READING, RENDER_DAILY_ALLOWANCE_MS_DEFAULT,
  RENDER_CONCURRENCY_CAP_DEFAULT, renderLocaleFor, waitFiredClass, completenessReading,
  renderAllowanceMs, renderConcurrencyCap, renderReserveMs, keepRenderBodies, originKey,
  renderBlock, renderedAuthority, rendererFor, isEmptyShell, RENDER_COPY_STATEMENT, KEEP_LANES,
} from "../../../src/render.mjs";
import { SUBRESOURCE_CAP, SUBRESOURCE_MAX, SUBRESOURCE_BUDGET } from "../../../src/subresources.mjs";
import { word, localize } from "../../../src/setup-words/index.mjs";
/** @import { ReadAnswer, ReadRequest, ReadWait, DigestEntry, KeepTools, RenderBlock, RenderBlockOptions, BlockRefusal, RenderEnv, LocaleView, CompletenessOf, RequestCounts, SubresourceEntry, DataEntry, RenderedAuthority, Renderer, ServiceRenderer } from "../../../src/render.mjs" */

const HOST = "portal.example.gov";
const PAGE = `https://${HOST}/agenda`;
const SHELL_SHA = "a".repeat(64);
const DOC = "<html><body><p>Agenda</p></body></html>";
const AT = "2026-09-27T02:00:00Z";
/** @param {Uint8Array | string} b */
const hex = (b) => createHash("sha256").update(b).digest("hex");
/** @param {string} s */
const enc = (s) => new TextEncoder().encode(s);
/** @param {string} s */
const b64 = (s) => Buffer.from(s).toString("base64");

/** A request as a test's renderer reports it: what `renderBlock` reads, and the status the browser gives.
 * @typedef {ReadRequest & {status?: number}} TestRequest */
/** A wait as a test's renderer reports it: what `renderBlock` reads, and the condition that was asked.
 * @typedef {ReadWait & {condition?: unknown}} TestWait */
/** A renderer's answer as the tests write it.
 * @typedef {ReadAnswer & {requests?: (TestRequest | null)[] | null, wait?: TestWait | null}} TestAnswer */
/** A view as `jurisdictions.combine` gives one: its id, and each fact with its basis and the profile that named it.
 * @typedef {LocaleView & {id?: string, locale?: {value?: unknown, basis?: string, profile?: string} | string | number | boolean | null}} CombinedView */
/** A value a test expects to be there, asserted so.
 * @template T @param {T | undefined | null} x @param {string} [what] @returns {T} */
function must(x, what) {
  assert.ok(x !== undefined && x !== null, what);
  return x;
}
/** The record of an answer `renderBlock` recorded, asserted so.
 * @param {{ok: true, render: RenderBlock} | BlockRefusal} b @returns {{ok: true, render: RenderBlock}} */
function recorded(b) {
  if (!b.ok) assert.fail(`not recorded: ${b.problem}`);
  return b;
}
/** The lists of a block whose renderer recorded its requests, asserted so.
 * @param {RenderBlock} r @returns {RenderBlock & {requests: RequestCounts, subresources: SubresourceEntry[], data: DataEntry[]}} */
function listed(r) {
  return { ...r, requests: must(r.requests, "requests"), subresources: must(r.subresources, "subresources"), data: must(r.data, "data") };
}
/** An authority left undetermined, asserted so.
 * @param {RenderedAuthority} a @returns {RenderedAuthority & {authority_state: "undetermined"}} */
function undeterminedAuthority(a) {
  if (a.authority_state !== "undetermined") assert.fail("determined");
  return a;
}
/** A renderer that is the service, asserted so.
 * @param {Renderer} r @returns {ServiceRenderer} */
function serviceOf(r) {
  if (r.kind !== "service") assert.fail(`not the service: ${r.kind}`);
  return r;
}
/** Throws, as a hostile getter does. @returns {never} */
function boom() { throw new Error("boom"); }
/** The refusal of an answer `renderBlock` refused, asserted so.
 * @param {{ok: true, render: RenderBlock} | BlockRefusal} b @returns {BlockRefusal} */
function refused(b) {
  if (b.ok) assert.fail("recorded, not refused");
  return b;
}

/* A full answer, every field reported; a test removes or changes what it is about. */
/** @param {TestAnswer} [over] @returns {TestAnswer} */
const answer = (over = {}) => ({
  ok: true, html: "<!DOCTYPE html>\n<html><body><main>Agenda</main></body></html>",
  engine: "HeadlessChrome", engine_version: "124.0.6367.207",
  viewport: { width: 1280, height: 800 }, dpr: 1, locale: "en-US", timezone: "UTC",
  wait: { condition: RENDER_DEFAULTS.wait, fired: "networkidle" },
  elapsed_ms: 2345, navigated_to: PAGE, status: 200,
  requests: [
    { url: PAGE, type: "document", outcome: "completed", status: 200 },
    { url: `https://${HOST}/app.js`, type: "script", outcome: "completed", status: 200 },
    { url: `https://${HOST}/app.css`, type: "stylesheet", outcome: "completed", status: 200 },
    { url: `https://${HOST}/api/items.json`, type: "xhr", outcome: "completed", status: 200 },
  ],
  scripts: [{ url: `https://${HOST}/app.js` }],
  ...over,
});
/** @param {TestAnswer | string | number | boolean | null | undefined} a @param {RenderBlockOptions} [opts] */
const block = (a, opts = {}) => renderBlock(a, { pageUrl: PAGE, shellSha: SHELL_SHA, at: AT, ...opts });
/** `block`, recorded. @param {TestAnswer | string | number | boolean | null | undefined} a @param {RenderBlockOptions} [opts] */
const rendered = (a, opts = {}) => recorded(block(a, opts));

test("R1: RENDER_DEFAULTS, RENDERED_METHOD and NON_DATA_TYPES are exactly as stated, and frozen", () => {
  assert.equal(RENDER_NAVIGATION_TIMEOUT_MS, 10000);
  assert.deepEqual(RENDER_DEFAULTS, {
    navigation_timeout_ms: 10000, viewport: { width: 1280, height: 800 }, dpr: 1, locale: "en-US",
    timezone: "UTC", wait: { until: "networkidle", timeout_ms: 15000 },
  });
  assert.ok(Object.isFrozen(RENDER_DEFAULTS) && Object.isFrozen(RENDER_DEFAULTS.viewport) && Object.isFrozen(RENDER_DEFAULTS.wait));
  assert.equal(RENDERED_METHOD, "rendered");
  assert.deepEqual({ ...NON_DATA_TYPES }, { script: "code", stylesheet: "layout", font: "layout" });
  assert.ok(Object.isFrozen(NON_DATA_TYPES));
  /* Every other type is data, including one never seen and a capitalised spelling of a
     data type; the three listed types (in any case) never are. */
  const types = ["document", "xhr", "fetch", "image", "other", "never-seen-type", "Script", "FONT", "Stylesheet", "font"];
  const r = listed(rendered(answer({ requests: types.map((t, i) => ({ url: `https://${HOST}/r${i}`, type: t, outcome: "completed" })) })).render);
  assert.deepEqual(r.data.map((d) => d.type), ["document", "xhr", "fetch", "image", "other", "never-seen-type"]);
});

test("R2: the tick's sentence and the incomplete reading are the one copy of each", () => {
  assert.equal(RENDER_TICK_UNDETERMINED, word("render.content_undetermined_watched"));
  assert.equal(RENDER_INCOMPLETE_READING, word("render.render_incomplete_wait"));
  /* The record and the reading use this copy (R14, R4). */
  const r = rendered(answer({ wait: { fired: "timeout" } })).render;
  assert.equal(completenessReading(r), RENDER_INCOMPLETE_READING);
  assert.ok(r.undetermined.some((u) => u.includes(RENDER_INCOMPLETE_READING)));
});

test("R54: the render locale is the one the combined profiles name, else the fallback; never throws", () => {
  /* A view as `jurisdictions.combine` gives one: a one-value fact with its basis and profile. */
  /** @type {CombinedView[]} */
  const named = [{ id: "testland", locale: { value: "fr-CA", basis: "TEST", profile: "testland" } },
    { id: "a+b", locale: { value: "es", basis: "M-1", profile: "a" } }, { id: "x", locale: { value: "zh-Hant-TW", basis: "M-2" } }];
  const [testland, ab, x] = named;
  assert.equal(renderLocaleFor(testland), "fr-CA");
  assert.equal(renderLocaleFor(ab), "es");
  assert.equal(renderLocaleFor(x), "zh-Hant-TW");
  /* No profile names one, the fact was withheld as a conflict, or the value is not a tag. */
  /** @type {(CombinedView | string | number | null | undefined)[]} */
  const views = [undefined, null, 7, "fr-CA", {}, { id: "x" }, { locale: null }, { locale: "fr-CA" },
                   { locale: { value: "" } }, { locale: { value: "not a tag!" } }, { locale: { value: 42 } },
                   { locale: { value: "e" } }, { locale: { value: "en_US" } }];
  for (const v of views)
    assert.equal(renderLocaleFor(v), RENDER_DEFAULTS.locale, JSON.stringify(v));
  /** @type {LocaleView} */
  const hostile = { get locale() { return boom(); } };
  assert.equal(renderLocaleFor(hostile), "en-US");
});

test("R3: waitFiredClass reads the renderer's word into four classes; never throws", () => {
  const asked = { until: "networkidle", timeout_ms: 15000 };
  for (const w of ["timeout", "timed out", "Timed-Out", "time-out", "TIMEOUT", " wait timeout "])
    assert.equal(waitFiredClass(w, asked), "timeout", w);
  for (const w of ["quiet_excluding_long_lived", " Quiet_Excluding_Long_Lived "])
    assert.equal(waitFiredClass(w, asked), "settled", w);
  assert.equal(waitFiredClass("networkidle", asked), "condition");
  assert.equal(waitFiredClass(" NetworkIdle ", { until: " networkidle " }), "condition");
  assert.equal(waitFiredClass("load", { until: "load" }), "condition");
  /** @type {[unknown, {until?: unknown} | null][]} */
  const pairs = [["load", asked], ["", asked], [null, asked], [42, asked], [undefined, asked],
                        ["#selector", asked], ["networkidle", null], ["networkidle", {}], ["networkidle", { until: 5 }]];
  for (const [w, a] of pairs)
    assert.equal(waitFiredClass(w, a), "undetermined", JSON.stringify([w, a]));
});

test("R4: completenessReading answers each completeness its reading; never throws", () => {
  assert.equal(completenessReading({ completeness: "condition_met", wait: { fired_class: "condition" } }), null);
  assert.equal(completenessReading({ completeness: "undetermined", wait: { fired_class: "timeout" } }), RENDER_INCOMPLETE_READING);
  assert.equal(completenessReading({ completeness: "undetermined", wait: { fired_class: "undetermined" } }),
    word("render.render_completeness_undetermined"));
  assert.equal(completenessReading({ completeness: "undetermined" }),
    word("render.render_completeness_undetermined"));
  assert.equal(completenessReading({ completeness: "settled_with_open_requests", wait: { fired_class: "settled", long_lived: { count: 2 } } }),
    "settled; 2 long-lived request(s) still open were not waited for");
  assert.equal(completenessReading({ completeness: "settled_with_open_requests", wait: { fired_class: "settled" } }),
    "settled; an unstated number of long-lived request(s) still open were not waited for");
  /** @type {(CompletenessOf | number | string | null | undefined)[]} */
  const odd = [null, undefined, {}, 5, "x"];
  for (const v of odd) assert.equal(completenessReading(v), null);
});

test("R5: renderAllowanceMs is the setting floored when a finite number >= 0, else the default; never throws", () => {
  assert.equal(RENDER_DAILY_ALLOWANCE_MS_DEFAULT, 1200000);
  assert.equal(renderAllowanceMs({ RENDER_DAILY_ALLOWANCE_MS: "600000" }), 600000);
  assert.equal(renderAllowanceMs({ RENDER_DAILY_ALLOWANCE_MS: 1234.9 }), 1234);
  assert.equal(renderAllowanceMs({ RENDER_DAILY_ALLOWANCE_MS: "0" }), 0);
  for (const v of [undefined, null, "", " ", "abc", "-1", -5, Infinity, "Infinity", NaN, true, [], {}])
    assert.equal(renderAllowanceMs({ RENDER_DAILY_ALLOWANCE_MS: v }), 1200000, String(v));
  assert.equal(renderAllowanceMs(undefined), 1200000);
  assert.equal(renderAllowanceMs(null), 1200000);
});

test("R6: renderConcurrencyCap is a positive whole setting, else the default, never 'no renders' or 'no cap'", () => {
  assert.equal(RENDER_CONCURRENCY_CAP_DEFAULT, 10);
  assert.equal(renderConcurrencyCap({ RENDER_CONCURRENCY_CAP: "3" }), 3);
  assert.equal(renderConcurrencyCap({ RENDER_CONCURRENCY_CAP: 25 }), 25);
  for (const v of [undefined, null, "", " ", "0", 0, "-2", "2.5", 2.5, "x", Infinity, true, []])
    assert.equal(renderConcurrencyCap({ RENDER_CONCURRENCY_CAP: v }), 10, String(v));
  assert.equal(renderConcurrencyCap(null), 10);
});

test("R7: renderReserveMs is ceil(wait + navigation timeout), each falling back to the default's own", () => {
  assert.equal(renderReserveMs(), 25000);
  assert.equal(renderReserveMs(RENDER_DEFAULTS), 25000);
  assert.equal(renderReserveMs({ navigation_timeout_ms: 2000, wait: { timeout_ms: 3000.2 } }), 5001);
  assert.equal(renderReserveMs({ navigation_timeout_ms: 0, wait: { timeout_ms: 0 } }), 0);
  assert.equal(renderReserveMs({ navigation_timeout_ms: -1, wait: { timeout_ms: 4000 } }), 14000);
  assert.equal(renderReserveMs({ navigation_timeout_ms: 1000, wait: { timeout_ms: null } }), 16000);
  assert.equal(renderReserveMs({ navigation_timeout_ms: "x", wait: {} }), 25000);
  assert.equal(renderReserveMs({}), 25000);
  assert.equal(renderReserveMs(null), 25000);
});

/* A store for R8–R9: `put` keeps, `sha256` hashes; either can be made to fail. */
/** A store a test hands `keepRenderBodies`, with what it kept by digest.
 * @typedef {KeepTools & {kept: Map<string, Uint8Array>}} TestStore */
/** @param {{failPut?: boolean, failHash?: boolean}} [opts] @returns {TestStore} */
const store = ({ failPut = false, failHash = false } = {}) => {
  /** @type {Map<string, Uint8Array>} */
  const kept = new Map([]);
  return { kept,
    put: async (d, b) => { if (failPut) throw new Error("bucket unavailable"); kept.set(d, b); },
    sha256: async (b) => { if (failHash) throw new Error("no digest"); return hex(b); } };
};

/** `keepRenderBodies` over a test's requests, its answer the list the test expects.
 * @param {{requests?: (TestRequest | null)[] | null}} a @param {KeepTools} tools @returns {Promise<(DigestEntry | null)[]>} */
const keep = async (a, tools) => must(await keepRenderBodies(a, tools), "a list aligned with the requests");
/** `keep`, every entry there. @param {{requests?: (TestRequest | null)[] | null}} a @param {KeepTools} tools @returns {Promise<DigestEntry[]>} */
const keepAll = async (a, tools) => (await keep(a, tools)).map((e, i) => must(e, `the entry for request ${i}`));

test("R8: keepRenderBodies keeps each completed load's bytes, hashed and stored before it answers", async () => {
  assert.equal(await keepRenderBodies({ requests: null }, store()), null);
  assert.equal(await keepRenderBodies(null, store()), null);
  const s = store();
  /** @type {(TestRequest | null)[]} */
  const reqs = [
    { url: `https://${HOST}/a.js`, outcome: "completed", body_base64: b64("let a = 1;") },
    { url: `https://${HOST}/b.css`, outcome: "completed", body_text: "b { color: red } /* café */" },
    { url: `https://${HOST}/c`, outcome: "failed" },
    { url: `https://${HOST}/d`, outcome: "blocked" },
    { url: `https://${HOST}/e`, outcome: "pending" },
    { outcome: "completed", body_text: "no url" },
    null,
  ];
  const out = await keep({ requests: reqs }, s);
  assert.equal(out.length, reqs.length);
  assert.deepEqual(out.slice(2), [null, null, null, null, null]);
  const a = enc("let a = 1;"), b = enc("b { color: red } /* café */");
  assert.deepEqual(out[0], { sha256: hex(a), bytes: a.length, body_as: "bytes", kept: true });
  assert.deepEqual(out[1], { sha256: hex(b), bytes: b.length, body_as: "decoded_text", kept: true });
  assert.deepEqual([...s.kept.keys()].sort(), [hex(a), hex(b)].sort());
  assert.deepEqual(s.kept.get(hex(b)), b);
});

test("R9: a completed load not kept reads undetermined with its reason; a reported digest is renderer_sha256 only", async () => {
  const claim = "f".repeat(64);
  const big = "A".repeat(Math.ceil((SUBRESOURCE_MAX + 3) / 3) * 4);
  const out = await keepAll({ requests: [
    { url: "https://x.example/1", outcome: "completed", body_unavailable: "evicted by the browser", sha256: claim },
    { url: "https://x.example/2", outcome: "completed", body_base64: "not*base64" },
    { url: "https://x.example/3", outcome: "completed", body_base64: big },
    { url: "https://x.example/4", outcome: "completed", sha256: claim },
  ] }, store());
  assert.equal(out[0]?.sha256, "undetermined");
  assert.match(must(out[0]?.digest_reason), /did not deliver this response's bytes \(evicted by the browser\)/);
  assert.equal(out[0]?.renderer_sha256, claim);
  assert.match(must(out[1]?.digest_reason), /not valid base64/);
  assert.equal(out[2]?.digest_reason, word("render.body_bytes_byte", { bytes: String(Math.ceil((SUBRESOURCE_MAX + 3) / 3) * 3), subresource_max: String(SUBRESOURCE_MAX) }));
  assert.deepEqual([out[3]?.sha256, out[3]?.renderer_sha256], ["undetermined", claim]);
  assert.ok(out.every((o) => o.kept !== true && !("bytes" in o)));
  /* A hex digest a renderer reported beside kept bytes is its claim, never the digest. */
  const kept = await keep({ requests: [{ url: "https://x.example/5", outcome: "completed", body_text: "x", sha256: claim }] }, store());
  assert.deepEqual(kept[0], { sha256: hex(enc("x")), bytes: 1, body_as: "decoded_text", kept: true, renderer_sha256: claim });

  /* Past the count ceiling, past the byte budget. */
  /** @type {TestRequest[]} */
  const many = Array.from({ length: SUBRESOURCE_CAP + 2 }, (_, i) => ({ url: `https://x.example/n${i}`, outcome: "completed", body_text: `n${i}` }));
  const capped = await keepAll({ requests: many }, store());
  assert.equal(capped.filter((o) => o.kept).length, SUBRESOURCE_CAP);
  assert.equal(must(capped.at(-1)).digest_reason, word("render.past_body_per", { subresource_cap: String(SUBRESOURCE_CAP) }));
  /** @param {number} i */
  const body = (i) => "B".repeat(SUBRESOURCE_MAX - 4) + String(i).padStart(4, "0");
  const n = Math.floor(SUBRESOURCE_BUDGET / SUBRESOURCE_MAX) + 1;
  const budget = await keepAll({ requests: Array.from({ length: n }, (_, i) => ({ url: `https://x.example/b${i}`, outcome: "completed", body_text: body(i) })) }, store());
  assert.equal(budget.filter((o) => o.kept).length, n - 1);
  assert.equal(must(budget.at(-1)).digest_reason, word("render.capture_byte_subresource", { subresource_budget: String(SUBRESOURCE_BUDGET) }));

  /* A failing put or sha256 becomes the entry; it never throws. */
  for (const s of [store({ failPut: true }), store({ failHash: true })]) {
    const o = await keepAll({ requests: [{ url: "https://x.example/f", outcome: "completed", body_text: "x" }] }, s);
    assert.equal(o[0]?.sha256, "undetermined");
    assert.match(must(o[0]?.digest_reason), /could not keep the bytes \((bucket unavailable|no digest)\)/);
    assert.equal(s.kept.size, 0);
  }
});

/* R8, R9 (fix round 4, C13a, P7): the store charges what it really costs. A trip to the evidence store is ~0.27 s (measured on the live
   copy, lane-performance P7); `put` below is acquisition's own (`head` before `put`: two trips a body). */
const TRIP_MS = 270;
/** @param {number} ms @returns {Promise<void>} */
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
/** A store that costs a trip a call, with what it held, each call made, and the most trips at once.
 * @typedef {KeepTools & {held: Map<string, Uint8Array>, calls: [string, string][], peak: () => number}} SlowStore */
/** @param {{failOn?: ((b: Uint8Array) => boolean) | null}} [opts] @returns {SlowStore} */
const slowStore = ({ failOn = null } = {}) => {
  /** @type {Map<string, Uint8Array>} */
  const held = new Map([]);
  /** @type {[string, string][]} */
  const calls = [];
  let live = 0, peak = 0;
  const trip = async () => { live++; peak = Math.max(peak, live); await pause(TRIP_MS); live--; };
  return { held, calls, peak: () => peak,
    sha256: async (b) => hex(b),
    put: async (d, b) => {
      calls.push(["head", d]); await trip();
      if (held.has(d)) return;
      calls.push(["put", d]); await trip();
      if (failOn && failOn(b)) throw new Error("bucket unavailable");
      held.set(d, b);
    } };
};
/** @param {number} n @param {string} [label] @returns {(TestRequest & {body_text: string})[]} */
const bodies = (n, label = "r") => Array.from({ length: n }, (_, i) => ({ url: `https://${HOST}/${label}${i}.js`, outcome: "completed", body_text: `${label}-${i}`.padEnd(1000, "x") }));

test("R8 (C13a, P7): thirty-three bodies kept against a store that costs 0.27 s a trip are kept several at a time, in under 6 s, each digest in its request's place", async () => {
  const s = slowStore();
  const reqs = bodies(33);
  const t0 = Date.now();
  const out = await keepAll({ requests: reqs }, s);
  const took = Date.now() - t0;
  assert.ok(took < 6000, `${took} ms for 33 bodies (sequentially 33 x 2 trips x 270 ms = ${33 * 2 * TRIP_MS} ms)`);
  assert.equal(out.length, 33);
  reqs.forEach((r, i) => {
    const b = enc(r.body_text);
    assert.deepEqual(out[i], { sha256: hex(b), bytes: b.length, body_as: "decoded_text", kept: true }, `the entry for request ${i} is that request's`);
    assert.ok(s.held.has(hex(b)));
  });
  assert.ok(s.peak() > 1 && s.peak() <= 8, `several at a time, never past eight lanes (${s.peak()})`);
});

test("R8 R9 (C13a, P7): results stay in the requests' order whichever body finishes first; a body that fails frees its place for a later one; a failing body does not touch the others", async () => {
  /* the first body is the slowest to hash, the last the fastest */
  const reqs = bodies(12, "o");
  /** @type {string[]} */
  const order = [];
  const out = await keepAll({ requests: reqs }, {
    sha256: async (b) => { await pause(300 - 20 * Number(must(String.fromCharCode(...b).match(/o-(\d+)/))[1])); return hex(b); },
    put: async (d) => { order.push(d); } });
  assert.equal(out.length, 12);
  reqs.forEach((r, i) => assert.equal(out[i]?.sha256, hex(enc(r.body_text)), `request ${i}`));
  assert.notDeepEqual(order, out.map((o) => o.sha256), "the bodies did finish out of order");

  /* one put fails: its entry is undetermined with the store's words, the rest are kept, and nothing is thrown */
  const s = slowStore({ failOn: (b) => String.fromCharCode(...b).startsWith("r-3") });
  const o2 = await keepAll({ requests: bodies(8) }, s);
  assert.equal(o2[3]?.sha256, "undetermined");
  assert.match(must(o2[3]?.digest_reason), /could not keep the bytes \(bucket unavailable\)/);
  assert.deepEqual(o2.filter((_, i) => i !== 3).map((o) => o.kept), Array.from({ length: 7 }, () => true));

  /* the count ceiling is held in the requests' order, and a body whose put failed does not count: the first body past the ceiling
     takes its place, as it did when the bodies were kept one at a time */
  const many = bodies(SUBRESOURCE_CAP + 2, "c");
  const capped = await keepAll({ requests: many }, { sha256: async (b) => hex(b), put: async (d, b) => { if (String.fromCharCode(...b).startsWith("c-1x")) throw new Error("bucket unavailable"); } });
  assert.equal(capped[1]?.sha256, "undetermined");
  assert.equal(capped.filter((o) => o.kept).length, SUBRESOURCE_CAP);
  assert.equal(capped.at(-2)?.kept, true, "the slot the failed body left is taken by the first body past the ceiling");
  assert.equal(capped[SUBRESOURCE_CAP - 1]?.kept, true);
  assert.equal(capped.at(-1)?.digest_reason, word("render.past_body_per", { subresource_cap: String(SUBRESOURCE_CAP) }), "and the next one is past it");
});

test("R8 control (C13a, P7): the same bytes asked for twice in one render are put to the store once, and both entries are answered", async () => {
  const s = slowStore();
  const same = [0, 1, 2].map((i) => ({ url: `https://${HOST}/same${i}.png`, outcome: "completed", body_text: "pixel" }));
  const out = await keepAll({ requests: same }, s);
  assert.equal(s.calls.filter((c) => c[0] === "put").length, 1);
  assert.deepEqual(out.map((o) => o.sha256), Array.from({ length: 3 }, () => hex(enc("pixel"))));
  assert.deepEqual(out.map((o) => o.kept), [true, true, true]);
});

test("R10: originKey is scheme//host, or null when unparseable", () => {
  assert.equal(originKey("https://Cdn.Example.com:8443/a/b?c#d"), "https://cdn.example.com:8443");
  assert.equal(originKey("http://example.org/x"), "http://example.org");
  for (const v of ["not a url", "", null, undefined, 5]) assert.equal(originKey(v), null);
});

test("R11: renderBlock refuses an answer that is not ok, has no document, answered a status of 400 or more, ended on a chrome-error:// page or holds an empty shell; anything short of that is recorded", () => {
  assert.match(refused(block({ ok: false, error: "browser crashed" })).problem, /did not answer ok \(browser crashed\)/);
  assert.match(refused(block(null)).problem, /no answer/);
  assert.equal(block(answer({ html: "" })).ok, false);
  assert.match(refused(block(answer({ html: 5 }))).problem, /no rendered document/);
  /* the page did not render (R69: permanent), each for its own reason, none of them a document */
  /** @param {TestAnswer} a @param {RegExp} re */
  const notRendered = (a, re) => { const r = refused(block(a)); assert.equal(r.ok, false); assert.match(r.problem, /^the page did not render/); assert.match(r.problem, re); assert.equal(r.failure_class, "permanent"); };
  for (const status of [400, 403, 404, 429, 500, 503]) notRendered(answer({ status }), new RegExp(`status ${status}`));
  notRendered(answer({ navigated_to: "chrome-error://chromewebdata/" }), /error page/);
  notRendered(answer({ navigated_to: " CHROME-ERROR://chromewebdata/" }), /error page/);
  notRendered(answer({ html: "<html><head><title>x</title></head><body><div id=\"root\"></div></body></html>" }), /empty shell/);
  /* Anything short of that is recorded with its gaps named. */
  for (const status of [200, 204, 301, 399, null]) assert.equal(block(answer({ status })).ok, true, String(status));
  assert.equal(block(answer({ navigated_to: "https://portal.example.gov/chrome-error://" })).ok, true);
  const r = recorded(block({ ok: true, html: DOC }));
  assert.equal(r.ok, true);
  assert.ok(r.render.undetermined.length >= 8);
  /* a renderer's own failure keeps its class, an unclassed one is permanent */
  assert.equal(refused(block({ ok: false, error: "no session", failure_class: "transient" })).failure_class, "transient");
  assert.equal(refused(block({ ok: false, error: "no" })).failure_class, "permanent");
  /* the empty shell: a body that holds no content */
  for (const html of ["", "<html></html>", "<html><body></body></html>", "<body>\n  <div id=root></div>\n</body>", "<html><body><!-- x --><script>render()</script><style>a{}</style><noscript>You need JavaScript.</noscript></body></html>",
    "<html><body><div><span>&nbsp;</span></div></body></html>", "<div id=app></div>", 5])
    assert.equal(isEmptyShell(html), true, String(html));
  for (const html of ["<html><body><p>Agenda</p></body></html>", "<body>text</body>", "<body><img src=\"/big.jpg\"></body>", "<body><svg></svg></body>", "<body><iframe src=\"/a\"></iframe></body>",
    "<body><div id=root><ul><li>Item</li></ul></div></body>", "just words, no tags", "<body><video src=x></video></body>", "<body><table><tr><td></td></tr></table></body>"])
    assert.equal(isEmptyShell(html), false, html);
});

test("R12: requests counted by outcome; subresources and data carry the plane's digests and origins", async () => {
  /** @type {TestRequest[]} */
  const reqs = [
    { url: PAGE, type: "document", outcome: "completed", body_text: "<html>" },
    { url: `https://${HOST}/app.js`, type: "script", outcome: "completed", body_base64: b64("x()") },
    { url: `https://cdn.example.net/lib.css`, type: "Stylesheet", outcome: "completed" },
    { url: `https://data.example.gov/items.json`, type: "xhr", outcome: "completed", body_text: "[]" },
    { url: `https://api.other.org/q`, type: "fetch", outcome: "completed", body_text: "{}" },
    { url: `https://ads.example/p.gif`, type: "image", outcome: "blocked", blocked_by: "inspector" },
    { url: `https://ads.example/q.gif`, type: "image", outcome: "blocked" },
    { url: `https://${HOST}/missing`, type: "xhr", outcome: "failed" },
    { url: `https://${HOST}/slow`, type: "xhr", outcome: "pending" },
    { url: "", type: "xhr", outcome: "completed" },
    { type: "xhr", outcome: "completed" },
  ];
  const a = answer({ requests: reqs });
  const digests = await keepRenderBodies(a, store());
  const r = listed(rendered(a, { digests }).render);
  assert.deepEqual(r.requests, { made: 9, completed: 5, failed: 1, blocked: 2, blocked_by: { inspector: 1, unstated: 1 }, outcome_unstated: 1 });
  assert.deepEqual(r.subresources.map((x) => x.address), reqs.slice(0, 5).map((q) => q.url));
  const js = r.subresources[1];
  assert.deepEqual(js, { address: `https://${HOST}/app.js`, type: "script", sha256: hex(enc("x()")), bytes: 3, body_as: "bytes", digest_by: "plane" });
  assert.equal(r.subresources[2]?.sha256, "undetermined");
  assert.match(must(r.subresources[2]?.digest_reason), /did not deliver/);
  /* data: the non-code, non-layout completed loads, origin against the page's host. */
  assert.deepEqual(r.data.map((d) => [d.address, d.origin, d.host, d.approximate === true, d.reported_by]), [
    [PAGE, "same_host", HOST, false, "renderer"],
    ["https://data.example.gov/items.json", "same_site", "data.example.gov", true, "renderer"],
    ["https://api.other.org/q", "third_party", "api.other.org", false, "renderer"],
  ]);
  assert.equal(r.data[1]?.sha256, hex(enc("[]")));
  /* No digests passed: every load reads undetermined saying so, a reported digest kept as its claim. */
  const claim = "e".repeat(64);
  const n = listed(rendered(answer({ requests: [{ url: PAGE, type: "document", outcome: "completed", sha256: claim }] })).render);
  assert.deepEqual(n.subresources[0], { address: PAGE, type: "document", sha256: "undetermined",
    digest_reason: word("render.group_civicsmith_keep_render"), renderer_sha256: claim });
  assert.equal(n.data[0]?.sha256, "undetermined");
  /* The page host is navigated_to's, else pageUrl's. */
  const moved = listed(rendered(answer({ navigated_to: "https://moved.example.org/p",
    requests: [{ url: "https://moved.example.org/d", type: "xhr", outcome: "completed" }] })).render);
  assert.equal(moved.data[0]?.origin, "same_host");
  const unparsed = listed(rendered(answer({ navigated_to: "::not a url::",
    requests: [{ url: `https://${HOST}/d`, type: "xhr", outcome: "completed" }] })).render);
  assert.equal(unparsed.data[0]?.origin, "same_host");
  /* No requests recorded: all three null, and said. */
  const none = rendered(answer({ requests: null })).render;
  assert.deepEqual([none.requests, none.subresources, none.data], [null, null, null]);
  assert.ok(none.undetermined.some((u) => /did not record the page's requests/.test(u)));
});

test("R13: scripts_executed and third_party_executed are sorted origins, or 'undetermined', never []", () => {
  const r = rendered(answer({ scripts: [
    { url: `https://${HOST}/b.js` }, { url: `https://${HOST}/a.js` }, { url: "https://cdn.example.gov/x.js" },
    { url: "https://zz.analytics.net/t.js" }, { url: "https://aa.analytics.net/t.js" }, { url: "" }, { url: "::bad::" }, null,
  ] })).render;
  assert.deepEqual(r.scripts_executed, ["https://aa.analytics.net", "https://cdn.example.gov", `https://${HOST}`, "https://zz.analytics.net"]);
  /* same_site (cdn.example.gov beside portal.example.gov) counts as another origin. */
  assert.deepEqual(r.third_party_executed, ["https://aa.analytics.net", "https://cdn.example.gov", "https://zz.analytics.net"]);
  const e = rendered(answer({ scripts: [] })).render;
  assert.deepEqual([e.scripts_executed, e.third_party_executed], [[], []]);
  const u = rendered(answer({ scripts: null })).render;
  assert.deepEqual([u.scripts_executed, u.third_party_executed], ["undetermined", "undetermined"]);
  assert.ok(u.undetermined.some((x) => /could not record which scripts executed/.test(x)));
});

test("R14: render.wait and render.completeness follow R3's class, each gap stated", () => {
  const asked = { ...RENDER_DEFAULTS, wait: { until: "networkidle", timeout_ms: 12000 } };
  const met = rendered(answer(), { asked }).render;
  assert.deepEqual(met.wait, { asked: asked.wait, fired: "networkidle", fired_class: "condition" });
  assert.equal(met.completeness, "condition_met");
  assert.ok(!met.undetermined.some((u) => u.startsWith("completeness")));

  const to = rendered(answer({ wait: { fired: "timeout" } }), { asked }).render;
  assert.deepEqual([to.wait.fired_class, to.completeness], ["timeout", "undetermined"]);
  const s = must(to.undetermined.find((u) => u.startsWith("completeness")));
  for (const part of [RENDER_INCOMPLETE_READING, "12000 ms asked", "`networkidle` condition", "grade and its method"])
    assert.ok(s.includes(part), part);

  const settled = rendered(answer({ wait: { fired: "quiet_excluding_long_lived",
    long_lived: { older_than_s: 6, count: 1, urls: ["https://stream.example.com/ev"] } } }), { asked }).render;
  assert.deepEqual([settled.wait.fired_class, settled.completeness], ["settled", "settled_with_open_requests"]);
  assert.ok(settled.undetermined.some((u) => u.includes("settled; 1 long-lived request(s) still open were not waited for")));

  const odd = rendered(answer({ wait: { fired: "#root" } }), { asked }).render;
  assert.deepEqual([odd.wait.fired_class, odd.completeness], ["undetermined", "undetermined"]);
  assert.ok(odd.undetermined.some((u) => /fired on `#root`, which is neither/.test(u)));
  const silent = rendered(answer({ wait: null }), { asked }).render;
  assert.deepEqual([silent.wait.fired, silent.wait.fired_class, silent.completeness], [null, "undetermined", "undetermined"]);
  assert.ok(silent.undetermined.includes("wait.fired: not reported by the renderer"));
  assert.ok(silent.undetermined.some((u) => /did not report which wait ended the render/.test(u)));
});

test("R15: the render's facts are the renderer's or null with their absence stated; nothing defaulted", () => {
  const asked = { ...RENDER_DEFAULTS, locale: "fr-CA" };
  const r = rendered(answer(), { asked }).render;
  assert.equal(r.of, SHELL_SHA);
  assert.deepEqual([r.engine, r.engine_version, r.viewport, r.dpr, r.locale, r.timezone, r.elapsed_ms, r.navigated_to, r.status, r.at],
    ["HeadlessChrome", "124.0.6367.207", { width: 1280, height: 800 }, 1, "en-US", "UTC", 2345, PAGE, 200, AT]);
  assert.deepEqual(r.asked, { viewport: RENDER_DEFAULTS.viewport, dpr: 1, locale: "fr-CA", timezone: "UTC" });
  const bare = rendered({ ok: true, html: DOC, viewport: { width: "1280", height: 800 }, dpr: "1", elapsed_ms: NaN }, { at: undefined }).render;
  /** @type {("engine" | "engine_version" | "viewport" | "dpr" | "locale" | "timezone" | "elapsed_ms")[]} */
  const unreported = ["engine", "engine_version", "viewport", "dpr", "locale", "timezone", "elapsed_ms"];
  for (const k of unreported) {
    assert.equal(bare[k], null, k);
    assert.ok(bare.undetermined.includes(word("render.reported_renderer", { key: String(k) })), k);
  }
  assert.deepEqual([bare.navigated_to, bare.status, bare.at], [null, null, null]);
});

test("R16: authority is determined only when asserted, all data same_host and no other origin ran code", () => {
  const r = rendered(answer()).render;
  const a = renderedAuthority({ asserted: "Example Council", render: r, at: AT });
  assert.equal(a.authority_state, "determined");
  assert.equal(a.authority, "Example Council");
  assert.match(a.authority_basis, new RegExp(`only from the page's own host.*${AT}`));
  assert.ok(!("authority_other_origins" in a));
});

test("R17: otherwise undetermined, the dated basis naming every reason and the other origins", () => {
  const r = rendered(answer({
    requests: [
      { url: PAGE, type: "document", outcome: "completed" },
      { url: "https://data.example.gov/x.json", type: "xhr", outcome: "completed" },
      { url: "https://api.vendor.net/y", type: "fetch", outcome: "completed" },
    ],
    scripts: [{ url: `https://${HOST}/a.js` }, { url: "https://cdn.vendor.net/b.js" }],
  })).render;
  const a = renderedAuthority({ asserted: null, render: r, at: AT });
  assert.equal(a.authority_state, "undetermined");
  assert.ok(!("authority" in a));
  for (const part of [`rendered capture, ${AT}`, word("render.served_shell_authority"),
    "https://data.example.gov supplied data (same_site, which approximates and is not the host)",
    "https://api.vendor.net supplied data (third_party)", "https://cdn.vendor.net ran code"])
    assert.ok(a.authority_basis.includes(part), part);
  assert.equal(a.authority_basis, localize("capture-sources.render.rendered_capture_at_reasons_a", "rendered capture, {at}: {reasons}. A person resolves this by an assertion carrying its basis (CLIENT-RENDERED.md, DESIGNED 2026-09-21 item 3).", { at: AT, reasons: [word("render.served_shell_authority"), "https://api.vendor.net supplied data (third_party)", "https://data.example.gov supplied data (same_site, which approximates and is not the host)", "https://cdn.vendor.net ran code"].join("; ") }));
  assert.deepEqual(a.authority_other_origins, ["https://api.vendor.net", "https://cdn.vendor.net", "https://data.example.gov"]);

  /* Neither list known: the origins are undetermined, and both unknowns are named. */
  const u = undeterminedAuthority(renderedAuthority({ asserted: "Example Council", render: rendered(answer({ requests: null, scripts: null })).render, at: AT }));
  assert.equal(u.authority_other_origins, "undetermined");
  assert.match(u.authority_basis, /which origins supplied data is undetermined.*which scripts executed is undetermined/);
  /* One list known: the union of what is known. */
  const half = undeterminedAuthority(renderedAuthority({ asserted: "Example Council", render: rendered(answer({ scripts: null })).render, at: AT }));
  assert.deepEqual(half.authority_other_origins, []);
  assert.equal(half.authority_state, "undetermined");
});

test("R18: rendererFor chooses the service, then a browser binding, then names what is missing", async () => {
  /** @type {[string, string, unknown][]} */
  const sent = [];
  const svc = rendererFor({ RENDERER: { fetch: async (u, init) => { sent.push([u, init.method, JSON.parse(init.body)]); return new Response(JSON.stringify({ ok: true, html: "<p>" })); } },
                            BROWSER: { fetch: async () => { throw new Error("not reached"); } } });
  assert.equal(svc.kind, "service");
  assert.deepEqual(await svc.render({ url: PAGE }), { ok: true, html: "<p>" });
  assert.deepEqual(sent, [["http://renderer/render", "POST", { url: PAGE }]]);
  const notJson = serviceOf(rendererFor({ RENDERER: { fetch: async () => new Response("oops", { status: 502 }) } }));
  assert.deepEqual(await notJson.render({}), { ok: false, error: "the renderer answered HTTP 502 with no JSON" });
  const down = serviceOf(rendererFor({ RENDERER: { fetch: async () => { throw new Error("connection refused"); } } }));
  const d = await down.render({});
  assert.equal(d.ok, false);
  assert.match(d.error, /could not be reached: connection refused/);

  const br = rendererFor({ BROWSER: { fetch: async () => new Response("no", { status: 503 }) } });
  assert.equal(br.kind, "browser-binding");
  const fails = await br.render({ url: PAGE, navigation_timeout_ms: 1000, wait: { timeout_ms: 1000 } });
  assert.equal(fails.ok, false);
  assert.match(fails.error, /refused a session: HTTP 503/);
  assert.deepEqual(rendererFor({ BROWSER: "not-a-fetcher" }), { kind: "browser-binding-without-driver", render: null });
  assert.deepEqual(rendererFor({ RENDERER: {} }), { kind: "none", render: null });
  assert.deepEqual(rendererFor({}), { kind: "none", render: null });
  assert.deepEqual(rendererFor(undefined), { kind: "none", render: null });
});

test("R47: pure, with no store or binding of its own: the same inputs give the same record", async () => {
  const a = answer();
  const one = JSON.stringify(block(a)), two = JSON.stringify(block(structuredClone(a)));
  assert.equal(one, two);
  const s1 = store(), s2 = store();
  assert.deepEqual(await keepRenderBodies({ requests: [{ url: PAGE, outcome: "completed", body_text: "x" }] }, s1),
                   await keepRenderBodies({ requests: [{ url: PAGE, outcome: "completed", body_text: "x" }] }, s2));
  /* Every byte kept went through the caller's own put. */
  assert.equal(s1.kept.size, 1);
});

test("R48: every hex digest on a rendered capture is the plane's over bytes it kept", async () => {
  const claim = "c".repeat(64);
  /** @type {TestRequest[]} */
  const reqs = [
    { url: `https://${HOST}/k`, type: "xhr", outcome: "completed", body_text: "kept", sha256: claim },
    { url: `https://${HOST}/r`, type: "xhr", outcome: "completed", sha256: claim },
  ];
  const s = store();
  const a = answer({ requests: reqs });
  const r = listed(rendered(a, { digests: await keepRenderBodies(a, s) }).render);
  for (const x of [...r.subresources, ...r.data]) {
    if (/^[0-9a-f]{64}$/.test(x.sha256)) { assert.ok(s.kept.has(x.sha256)); assert.notEqual(x.sha256, claim); }
    else assert.equal(x.sha256, "undetermined");
  }
  assert.equal(r.subresources[1]?.renderer_sha256, claim);
  /* A digest a caller passes that is neither hex nor undetermined is not taken. */
  const forged = listed(rendered(a, { digests: [{ sha256: "forged" }, null] }).render);
  assert.deepEqual(forged.subresources.map((x) => x.sha256), ["undetermined", "undetermined"]);
});

test("R49: what could not be observed is undetermined or null with its reason, never [] or a default", () => {
  const r = rendered({ ok: true, html: DOC }).render;
  assert.deepEqual([r.requests, r.data, r.subresources], [null, null, null]);
  assert.deepEqual([r.scripts_executed, r.third_party_executed], ["undetermined", "undetermined"]);
  assert.deepEqual([r.locale, r.viewport, r.engine], [null, null, null]);
  assert.equal(r.completeness, "undetermined");
  for (const re of [/requests/, /scripts/, /locale/, /completeness/]) assert.ok(r.undetermined.some((u) => re.test(u)), String(re));
});

test("R50: completeness and authority are separate axes: a timed-out same-host render is still determined", () => {
  const to = rendered(answer({ wait: { fired: "timeout" } })).render;
  assert.equal(to.completeness, "undetermined");
  assert.equal(renderedAuthority({ asserted: "Example Council", render: to, at: AT }).authority_state, "determined");
  /* and a complete render with a vendor's data is never determined as the host */
  const vendor = rendered(answer({ requests: [{ url: "https://vendor.example.com/d.json", type: "xhr", outcome: "completed" }] })).render;
  assert.equal(vendor.completeness, "condition_met");
  assert.equal(renderedAuthority({ asserted: "Example Council", render: vendor, at: AT }).authority_state, "undetermined");
  /* The record never carries a grade or method of its own to lower. */
  assert.ok(!("grade" in to) && !("method" in to));
  assert.ok(to.undetermined.some((u) => /keeps its grade and its method/.test(u)));
});

test("R69: the render block states what the copy is among its gaps (the first load, not scrolled, banners and dialogs not dismissed, no frames or shadow content), once", () => {
  assert.ok(RENDER_COPY_STATEMENT.includes("first load") && RENDER_COPY_STATEMENT.includes("not scrolled"));
  for (const a of [answer(), answer({ wait: { fired: "timeout" } }), answer({ requests: null, scripts: null })]) {
    const r = rendered(a).render;
    assert.equal(r.undetermined.filter((u) => u === RENDER_COPY_STATEMENT).length, 1);
  }
  /* control: nothing else about a complete render's gaps changed */
  const met = rendered(answer(), { asked: { ...RENDER_DEFAULTS, wait: { until: "networkidle", timeout_ms: 15000 } } }).render;
  assert.ok(!met.undetermined.some((u) => u.startsWith("completeness")));
});

test("R71: a page whose document is over the render-DOM bound the caller gives is not rendered, stated with the size and the bound; a page under it is recorded as R12 states", () => {
  const bound = 25 * 1024 * 1024;
  const over = refused(block(answer(), { domBound: { size: bound + 1, bound } }));
  assert.equal(over.ok, false);
  assert.match(over.problem, /^the page did not render/);
  assert.ok(over.problem.includes(String(bound + 1)) && over.problem.includes(String(bound)), over.problem);
  assert.equal(over.failure_class, "permanent");
  /* at the bound, and under it, and with no bound given: recorded */
  for (const domBound of [{ size: bound, bound }, { size: 10, bound }, null, undefined, { size: 10 }, {}])
    assert.equal(block(answer(), { domBound }).ok, true, JSON.stringify(domBound));
  assert.deepEqual(rendered(answer(), { domBound: { size: 10, bound } }).render.requests, rendered(answer()).render.requests);
  /* the stated limits are not claimed as features: the copy's statement is among the gaps of the block that is recorded */
  assert.ok(rendered(answer(), { domBound: { size: 10, bound } }).render.undetermined.includes(RENDER_COPY_STATEMENT));
});

test("R70 (G138, S15; SCAN E8, DOCS V4): 40 bodies are decoded one turn at a time: the decoded bytes resident at any instant are those of the bodies in flight, never all of them, and the same bodies are kept", async () => {
  /* The test counts the bytes decoded and not yet released, not the process's size: a body is resident from the moment it is
     decoded (base64 by atob, text by TextEncoder) until the store has taken it. */
  const SIZE = 150_000, N = 40;
  /** @type {TestRequest[]} */
  const reqs = Array.from({ length: N }, /** @returns {TestRequest} */ (_, i) => {
    const raw = Buffer.alloc(SIZE - i, i + 1);                                  /* each body a distinct length, so none is the same bytes twice */
    return i % 2 ? { url: `https://${HOST}/p${i}.png`, outcome: "completed", body_base64: raw.toString("base64") }
                 : { url: `https://${HOST}/t${i}.js`, outcome: "completed", body_text: String.fromCharCode(97 + (i % 26)).repeat(SIZE - i) };
  });
  const realAtob = globalThis.atob, realEncode = TextEncoder.prototype.encode;
  let resident = 0, peak = 0, decoded = 0;
  /** @param {number} n */
  const grow = (n) => { resident += n; decoded += n; peak = Math.max(peak, resident); };
  globalThis.atob = (x) => { const out = realAtob(x); grow(out.length); return out; };
  TextEncoder.prototype.encode = /** @this {TextEncoder} @param {string} [x] */ function (x) { const out = realEncode.call(this, x); grow(out.length); return out; };
  /** @type {DigestEntry[]} */
  let out = [];
  /** @type {Map<string, number>} */
  let kept = new Map([]);
  try {
    out = await keepAll({ requests: reqs }, {
      sha256: async (b) => { await pause(2); return hex(b); },
      put: async (d, b) => { await pause(5); kept.set(d, b.length); resident -= b.length; } });
  } finally { globalThis.atob = realAtob; TextEncoder.prototype.encode = realEncode; }
  /* the same bodies are kept, each in its request's place */
  assert.equal(out.length, N);
  reqs.forEach((r, i) => {
    const b = r.body_base64 !== undefined ? Buffer.from(String(r.body_base64), "base64") : enc(String(r.body_text));
    assert.deepEqual(out[i], { sha256: hex(b), bytes: b.length, body_as: r.body_base64 !== undefined ? "bytes" : "decoded_text", kept: true }, `request ${i}`);
    assert.equal(kept.get(must(out[i]).sha256), b.length);
  });
  assert.equal(resident, 0, "every decoded body was let go");
  assert.ok(decoded >= N * (SIZE - N), "every body was decoded");
  /* never more than the bodies in flight at the keep's concurrency */
  assert.ok(peak <= KEEP_LANES * SIZE, `peak ${peak} bytes resident against ${KEEP_LANES} x ${SIZE}`);
  assert.ok(peak < decoded / 3, `peak ${peak} against ${decoded} decoded in all`);
  /* control: a page with one body keeps it as before */
  const s = store();
  const one = await keepRenderBodies({ requests: [{ url: `https://${HOST}/one.js`, outcome: "completed", body_base64: b64("only") }] }, s);
  assert.deepEqual(one, [{ sha256: hex(enc("only")), bytes: 4, body_as: "bytes", kept: true }]);
  assert.deepEqual([...s.kept.keys()], [hex(enc("only"))]);
});

test("R70: the ceilings are read off the string and not the decoded bytes: the size ceiling, the budget and a body that is not base64 are answered as before, with nothing decoded", async () => {
  const realAtob = globalThis.atob, realEncode = TextEncoder.prototype.encode;
  let decodes = 0;
  globalThis.atob = (x) => { decodes++; return realAtob(x); };
  TextEncoder.prototype.encode = /** @this {TextEncoder} @param {string} [x] */ function (x) { decodes++; return realEncode.call(this, x); };
  try {
    const big = "A".repeat(Math.ceil((SUBRESOURCE_MAX + 3) / 3) * 4);
    const out = await keepAll({ requests: [
      { url: "https://x.example/1", outcome: "completed", body_base64: "not*base64" },
      { url: "https://x.example/2", outcome: "completed", body_base64: big },
      { url: "https://x.example/3", outcome: "completed", body_base64: "QUJD=" },
      { url: "https://x.example/4", outcome: "completed", body_text: "x".repeat(SUBRESOURCE_MAX + 1) },
      { url: "https://x.example/5", outcome: "completed", body_text: "é".repeat(SUBRESOURCE_MAX / 2 + 1) },
    ] }, store());
    assert.deepEqual(out.map((o) => o.sha256), Array.from({ length: 5 }, () => "undetermined"));
    assert.match(must(out[0]?.digest_reason), /not valid base64/);
    assert.equal(out[1]?.digest_reason, word("render.body_bytes_byte", { bytes: String(Math.ceil((SUBRESOURCE_MAX + 3) / 3) * 3), subresource_max: String(SUBRESOURCE_MAX) }));
    assert.equal(out[3]?.digest_reason, word("render.body_bytes_byte", { bytes: String(SUBRESOURCE_MAX + 1), subresource_max: String(SUBRESOURCE_MAX) }));
    assert.equal(out[4]?.digest_reason, word("render.body_bytes_byte", { bytes: String(SUBRESOURCE_MAX + 2), subresource_max: String(SUBRESOURCE_MAX) }));
    assert.equal(decodes, 0, "nothing past a ceiling was decoded");
  } finally { globalThis.atob = realAtob; TextEncoder.prototype.encode = realEncode; }
});
