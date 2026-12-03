/* format-registry: requirement-named tests for the registry's services and invariants
 * (build/requirements/format-registry.md R1-R13, R24-R27), at the module's interface.
 * Every test that changes the registry puts the built-in roster back exactly as it found it. */
import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { registerFormat, unregisterFormat, getFormat, listFormats, detectFormat } from "../../../src/formats.mjs";
import { localize } from "../../../src/setup-words/index.mjs";
import { now, entry as entryOf } from "./zipfix.mjs";
/** @import { Detection, FormatEntry } from '../../../src/formats.mjs' */

const BUILT_IN = ["jpeg", "png", "html", "pdf", "docx", "xlsx", "pptx", "odt", "ods", "odp", "csv", "zip"];
/** @param {string} s @returns {Uint8Array} */
const enc = (s) => new TextEncoder().encode(s);
const PDF = enc("%PDF-1.7\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n");
const HTML = enc("<!DOCTYPE html><html><body>x</body></html>");
const NOTHING = enc("plain words that no registered entry claims");

/** Runs `fn` with the registry emptied, then restores the roster in its original order.
 * @param {() => void} fn */
function withEmptyRegistry(fn) {
  const saved = listFormats().map((f) => unregisterFormat(f));
  try { return fn(); }
  finally {
    for (const f of listFormats()) unregisterFormat(f);
    for (const e of saved) if (e) registerFormat(e);
    assert.deepEqual(listFormats(), BUILT_IN);
  }
}

/** Re-registers the built-in entries in their original order (after a test moved one to the end). */
function restoreBuiltInOrder() {
  /** @type {Map<string, FormatEntry | null>} */
  const held = new Map(listFormats().map((f) => [f, unregisterFormat(f)]));
  for (const f of BUILT_IN) { const e = held.get(f); if (e) registerFormat(e); }
  assert.deepEqual(listFormats(), BUILT_IN);
}

/** @typedef {[string, unknown, unknown][]} SpyLog */
/** A detect spy: logs every call as [name, bytes, contentType] and answers `answer(bytes, ct)`.
 * @param {string} name
 * @param {SpyLog} log
 * @param {(bytes: unknown, ct: unknown) => Detection | null} [answer]
 * @returns {FormatEntry} */
function spy(name, log, answer = () => null) {
  return { format: name, detect(bytes, ct) { log.push([name, bytes, ct]); return answer(bytes, ct); } };
}

/** No signals: an empty list of reasons.
 * @returns {string[]} */
const noSignals = () => [];

/** A hit of the given format, as an entry's detect answers one.
 * @param {string} format @param {string} [confidence] @returns {Detection} */
const hitOf = (format, confidence = "certain") => ({ format, confidence, signals: noSignals() });

/** The slots of an entry that answers detection only. */
const NO_SLOTS = { parts: null, structure: null, text: null };

/** Takes the entry under `format` out of the registry; a missing one fails the test.
 * @param {string} format @returns {FormatEntry} */
const taken = (format) => {
  const e = unregisterFormat(format);
  assert.ok(e, `an entry is held under "${format}"`);
  return e;
};

test("R1: an entry must name its format — null, undefined, a non-object, a missing, empty or non-string format all throw", () => {
  const msg = { message: "a format entry must name its format" };
  const detect = () => null;
  for (const bad of [null, undefined, 0, 1, "", "x", true, Symbol("s"), 5n, {}, { detect },
    { format: "", detect }, { format: 5, detect }, { format: null, detect }, { format: ["x"], detect },
    { format: new String("x"), detect }]) {
    assert.throws(() => registerFormat(bad), msg);
  }
  assert.deepEqual(listFormats(), BUILT_IN);
});

test("R2: detect must be a function", () => {
  for (const detect of [undefined, null, 1, "detect", {}, [], true]) {
    const entry = detect === undefined ? { format: "r2-stub" } : { format: "r2-stub", detect };
    assert.throws(() => registerFormat(entry), { message: 'format "r2-stub": detect(bytes, contentType) is required' });
  }
  assert.equal(getFormat("r2-stub"), null);
  assert.deepEqual(listFormats(), BUILT_IN);
});

test("R3: parts, structure and text are each optional; present and not a function throws naming the slot", () => {
  const detect = () => null;
  for (const slot of ["parts", "structure", "text"]) {
    for (const bad of [1, 0, "", "fn", {}, [], true, false]) {
      assert.throws(() => registerFormat({ format: "r3-stub", detect, [slot]: bad }),
        { message: `format "r3-stub": ${slot} must be a function or null` });
      assert.equal(getFormat("r3-stub"), null);
    }
  }
  const variants = [
    {},
    { parts: null, structure: null, text: null },
    { parts: undefined, structure: undefined, text: undefined },
    { parts: () => ({ n: 1 }), structure: () => ({ n: 2 }), text: () => ({ n: 3 }) },
    { parts: null, structure: () => ({ n: 2 }) },
  ];
  for (const v of variants) {
    const e = { format: "r3-stub", detect, ...v };
    assert.equal(registerFormat(e), e);
    assert.equal(unregisterFormat("r3-stub"), e);
  }
  assert.deepEqual(listFormats(), BUILT_IN);
});

test("R4: a second registration under a held format throws, and the existing entry stays in place", () => {
  const first = { format: "r4-stub", detect: () => null, ...NO_SLOTS };
  registerFormat(first);
  try {
    const second = { format: "r4-stub", detect: () => hitOf("r4-stub") };
    assert.throws(() => registerFormat(second), { message: 'format "r4-stub" is already registered; unregister it first' });
    assert.equal(getFormat("r4-stub"), first);
    assert.deepEqual(listFormats(), [...BUILT_IN, "r4-stub"]);
    for (const f of BUILT_IN) {
      const held = getFormat(f);
      assert.throws(() => registerFormat({ format: f, detect: () => null }),
        { message: `format "${f}" is already registered; unregister it first` });
      assert.equal(getFormat(f), held);
    }
  } finally { unregisterFormat("r4-stub"); }
  assert.deepEqual(listFormats(), BUILT_IN);
});

test("R5: the entry is stored and returned unchanged — not cloned, no default filled — and reachable from getFormat and detectFormat", () => {
  const MAGIC = "#R5-STUB";
  const entry = {
    format: "r5-stub",
    detect: (/** @type {unknown} */ b, /** @type {unknown} */ ct) => (b instanceof Uint8Array && new TextDecoder("latin1").decode(b).startsWith(MAGIC) ? { format: "r5-stub", confidence: "certain", signals: noSignals() } : null),
  };
  Object.freeze(entry);
  assert.equal(now(detectFormat(enc(MAGIC), null)).format, "undetermined");
  try {
    const got = registerFormat(entry);
    assert.equal(got, entry);
    assert.deepEqual(Object.keys(got), ["format", "detect"]);
    assert.equal("parts" in got, false);
    assert.equal(getFormat("r5-stub"), entry);
    assert.equal(now(detectFormat(enc(MAGIC), null)).format, "r5-stub");
  } finally { unregisterFormat("r5-stub"); }
});

test("R6: unregisterFormat removes and returns the entry; an unknown key answers null, changes nothing, never throws", () => {
  const e = { format: "r6-stub", detect: () => null, ...NO_SLOTS };
  registerFormat(e);
  assert.equal(unregisterFormat("r6-stub"), e);
  assert.equal(getFormat("r6-stub"), null);
  assert.deepEqual(listFormats(), BUILT_IN);
  for (const k of ["r6-stub", "", "HTML", "Pdf", undefined, null, 0, NaN, {}, [], Symbol("k"), () => 1]) {
    assert.equal(unregisterFormat(k), null);
    assert.deepEqual(listFormats(), BUILT_IN);
  }
  const pdf = taken("pdf");
  assert.equal(pdf.format, "pdf");
  assert.equal(getFormat("pdf"), null);
  assert.deepEqual(listFormats(), BUILT_IN.filter((f) => f !== "pdf"));
  assert.equal(unregisterFormat("pdf"), null);
  registerFormat(pdf);
  restoreBuiltInOrder();
});

test("R7: getFormat returns the stored entry exactly as received, or null; never throws", () => {
  const e = { format: "r7-stub", detect: () => null, ...NO_SLOTS, extra: { a: 1 } };
  registerFormat(e);
  try { assert.equal(getFormat("r7-stub"), e); } finally { unregisterFormat("r7-stub"); }
  for (const f of BUILT_IN) assert.equal(getFormat(f)?.format, f);
  for (const k of ["r7-stub", "", "HTML", undefined, null, 0, NaN, {}, [], Symbol("k")]) assert.equal(getFormat(k), null);
});

test("R8: listFormats returns every key in registration order; a re-registered format moves to the end", () => {
  assert.deepEqual(listFormats(), BUILT_IN);
  const a = { format: "r8-a", detect: () => null, ...NO_SLOTS }, b = { format: "r8-b", detect: () => null, ...NO_SLOTS };
  registerFormat(a); registerFormat(b);
  try {
    assert.deepEqual(listFormats(), [...BUILT_IN, "r8-a", "r8-b"]);
    registerFormat(taken("r8-a"));
    assert.deepEqual(listFormats(), [...BUILT_IN, "r8-b", "r8-a"]);
    const html = taken("html");
    registerFormat(html);
    assert.deepEqual(listFormats(), ["jpeg", "png", "pdf", "docx", "xlsx", "pptx", "odt", "ods", "odp", "csv", "zip", "r8-b", "r8-a", "html"]);
    const list = listFormats();
    list.push("mutated");
    assert.equal(listFormats().includes("mutated"), false);
  } finally {
    unregisterFormat("r8-a"); unregisterFormat("r8-b");
    restoreBuiltInOrder();
  }
  assert.deepEqual(listFormats(), BUILT_IN);
  withEmptyRegistry(() => assert.deepEqual(listFormats(), []));
});

test("R9: bytes count only as a non-empty Uint8Array; a content type only as a non-empty string", () => {
  withEmptyRegistry(() => {
    /** @type {SpyLog} */
    const log = [];
    registerFormat(spy("s", log));
    const u8 = new Uint8Array([1, 2, 3]);
    const buf = Buffer.from([1, 2, 3]);
    for (const bytes of [undefined, null, new Uint8Array(0), Buffer.alloc(0), [1, 2, 3], new ArrayBuffer(3),
      new Uint16Array([1]), new Int8Array([1]), new DataView(new ArrayBuffer(2)), "abc", 7, {}]) {
      for (const ct of [undefined, null, "", 0, 1, {}, ["text/html"], new String("text/html"), true]) {
        log.splice(0);
        const r = now(detectFormat(bytes, ct));
        assert.deepEqual(log, [], "neither pass runs when nothing counts as provided");
        assert.deepEqual(r.signals, [localize("format-registry.formats.no_bytes_to_sniff", "no bytes were available to sniff"),
          localize("format-registry.formats.no_content_type_declared", "no content type was declared")]);
      }
    }
    for (const bytes of [u8, buf, new Uint8Array(new ArrayBuffer(8), 2, 1)]) {
      log.splice(0);
      now(detectFormat(bytes, ""));
      assert.deepEqual(log, [["s", bytes, null]]);
      assert.equal(log[0]?.[1], bytes);
    }
    log.splice(0);
    now(detectFormat(null, "x"));
    assert.deepEqual(log, [["s", null, "x"]]);
  });
});

test("R10: pass 1 asks every entry detect(bytes, null) in registration order and returns the first truthy result carrying .format, verbatim", () => {
  withEmptyRegistry(() => {
    /** @type {SpyLog} */
    const log = [];
    const hit = { format: "c", confidence: "certain", signals: ["s"], extra: { k: 1 } };
    // a truthy answer whose format is empty, and no answer: neither is a hit
    registerFormat(spy("a", log, () => hitOf("")));
    registerFormat(spy("b", log, () => null));
    registerFormat(spy("c", log, (b) => (b ? hit : null)));
    registerFormat(spy("d", log, (b) => (b ? hitOf("d") : null)));
    const bytes = enc("x");
    const r = now(detectFormat(bytes, "text/plain"));
    assert.equal(r, hit);
    assert.deepEqual(log.map(([n, b, ct]) => [n, b === bytes, ct]), [["a", true, null], ["b", true, null], ["c", true, null]]);
    for (const nothing of [null, hitOf(""), hitOf("", "likely")]) {
      unregisterFormat("c"); unregisterFormat("d");
      registerFormat(spy("c", log, () => nothing));
      registerFormat(spy("d", log, (b) => (b ? hitOf("d") : null)));
      log.splice(0);
      const r2 = now(detectFormat(bytes, null));
      assert.deepEqual(r2, hitOf("d"));
      assert.deepEqual(log.map(([n]) => n), ["a", "b", "c", "d"]);
    }
  });
  // with the built-in roster: the answer is the matching entry's own detect result, verbatim
  assert.deepEqual(now(detectFormat(PDF, "text/html")), entryOf("pdf").detect(PDF, null));
  assert.deepEqual(now(detectFormat(HTML, "application/pdf")), entryOf("html").detect(HTML, null));
});

test("R11: pass 2 runs only when pass 1 had no hit and a content type is provided; asks detect(null, contentType) in order; first hit verbatim", () => {
  withEmptyRegistry(() => {
    /** @type {SpyLog} */
    const log = [];
    const hit = { format: "b", confidence: "likely", signals: noSignals(), more: true };
    registerFormat(spy("a", log));
    registerFormat(spy("b", log, (b, ct) => (ct === "x/b" ? hit : null)));
    registerFormat(spy("c", log, (b, ct) => (ct ? hitOf("c") : null)));
    const bytes = enc("zzz");
    const r = now(detectFormat(bytes, "x/b"));
    assert.equal(r, hit);
    assert.deepEqual(log.map(([n, b, ct]) => [n, b === bytes ? "bytes" : b, ct]),
      [["a", "bytes", null], ["b", "bytes", null], ["c", "bytes", null], ["a", null, "x/b"], ["b", null, "x/b"]]);
    log.splice(0);
    assert.equal(now(detectFormat(null, "x/b")), hit);
    assert.deepEqual(log.map(([n, b, ct]) => [n, b, ct]), [["a", null, "x/b"], ["b", null, "x/b"]]);
    log.splice(0);
    assert.deepEqual(now(detectFormat(null, "x/other")), hitOf("c"));
    // pass 1 hit: pass 2 never runs
    unregisterFormat("a");
    registerFormat(spy("a", log, (b) => (b ? hitOf("a") : null)));
    log.splice(0);
    assert.deepEqual(now(detectFormat(bytes, "x/b")), hitOf("a"));
    assert.equal(log.some(([, b]) => b === null), false);
    // no content type provided: pass 2 never runs
    unregisterFormat("a"); registerFormat(spy("a", log));
    log.splice(0);
    now(detectFormat(bytes, ""));
    assert.equal(log.some(([, b]) => b === null), false);
  });
  assert.deepEqual(now(detectFormat(null, "text/csv")), entryOf("csv").detect(null, "text/csv"));
  assert.deepEqual(now(detectFormat(NOTHING, "application/pdf")), entryOf("pdf").detect(null, "application/pdf"));
});

test("R12: no hit in either pass returns the stated undetermined with both reasons", () => {
  /** @param {string} a @param {string} b @returns {Detection} */
  const und = (a, b) => ({ format: "undetermined", confidence: "none", signals: [a, b] });
  const NO_SIG = localize("format-registry.formats.no_magic_byte_match", "no registered magic-byte signature matched");
  const NO_BYTES = localize("format-registry.formats.no_bytes_to_sniff", "no bytes were available to sniff");
  const NO_CT = localize("format-registry.formats.no_content_type_declared", "no content type was declared");
  /** @param {string} c @returns {string} */
  const ct = (c) => localize("format-registry.formats.content_type_ct_matched_no", 'content type "{ct}" matched no registered format', { ct: c });
  for (const emptied of [false, true]) {
    const check = () => {
      assert.deepEqual(now(detectFormat(NOTHING, "x/none")), und(NO_SIG, ct("x/none")));
      assert.deepEqual(now(detectFormat(NOTHING, null)), und(NO_SIG, NO_CT));
      assert.deepEqual(now(detectFormat(NOTHING, "")), und(NO_SIG, NO_CT));
      assert.deepEqual(now(detectFormat(null, "x/none")), und(NO_BYTES, ct("x/none")));
      assert.deepEqual(now(detectFormat(new Uint8Array(0), 'a "quoted" type')), und(NO_BYTES, ct('a "quoted" type')));
      assert.deepEqual(now(detectFormat(undefined, undefined)), und(NO_BYTES, NO_CT));
      assert.deepEqual(now(detectFormat()), und(NO_BYTES, NO_CT));
    };
    if (emptied) {
      withEmptyRegistry(check);
      withEmptyRegistry(() => assert.deepEqual(now(detectFormat(PDF, "application/pdf")), und(NO_SIG, ct("application/pdf"))));
    } else check();
  }
  const a = now(detectFormat(null, null)), b = now(detectFormat(null, null));
  assert.notEqual(a, b, "each undetermined is a fresh object a caller may keep");
});

test("R12, R17: the reasons the registry states are read by their word keys", () => {
  const [bytesReason, typeReason] = now(detectFormat(NOTHING, null)).signals;
  assert.equal(bytesReason, localize("format-registry.formats.no_magic_byte_match", "no registered magic-byte signature matched"));
  assert.equal(typeReason, localize("format-registry.formats.no_content_type_declared", "no content type was declared"));
  assert.equal(now(detectFormat(HTML, null)).signals[0], localize("format-registry.formats.magic_doctype_root_tag", "magic: doctype/root tag in the first 1024 bytes"));
  assert.equal(now(detectFormat(null, null)).signals[0], localize("format-registry.formats.no_bytes_to_sniff", "no bytes were available to sniff"));
});

test("R13: the only answers are an entry's verbatim result or the stated undetermined; an entry's detect error propagates", () => {
  withEmptyRegistry(() => {
    const boom = new Error("entry detect failed");
    registerFormat({ format: "thrower", detect: () => { throw boom; } });
    assert.throws(() => now(detectFormat(enc("x"), null)), (/** @type {unknown} */ e) => e === boom);
    assert.throws(() => now(detectFormat(null, "x/y")), (/** @type {unknown} */ e) => e === boom);
    assert.deepEqual(now(detectFormat(null, null)).format, "undetermined", "no provided input calls no entry");
    unregisterFormat("thrower");
    /** @type {string[]} */
    const answers = [];
    registerFormat({ format: "sometimes", detect: (b, ct) => (ct === "x/s" ? { format: "sometimes", confidence: "likely", signals: noSignals() } : null) });
    /** @type {[Uint8Array | null, string | null][]} */
    const asked = [[enc("q"), null], [enc("q"), "x/s"], [null, "x/s"], [null, "x/t"], [enc("q"), "x/t"]];
    for (const [b, c] of asked) answers.push(now(detectFormat(b, c)).format);
    assert.deepEqual(answers, ["undetermined", "sometimes", "sometimes", "undetermined", "undetermined"]);
  });
  // the built-in roster: every answer is some registered entry's own detect result or the undetermined
  /** @type {[Uint8Array | null, string | null][]} */
  const inputs = [[PDF, null], [HTML, null], [NOTHING, null], [null, "text/html"], [null, "application/pdf"],
    [null, "text/csv"], [NOTHING, "application/octet-stream"], [enc("PK\x03\x04junk"), null]];
  for (const [b, c] of inputs) {
    const r = now(detectFormat(b, c));
    if (r.format === "undetermined") { assert.equal(r.confidence, "none"); continue; }
    const own = b ? entryOf(r.format).detect(b, null) : entryOf(r.format).detect(null, c);
    assert.deepEqual(r, own);
  }
});

test("R24: one entry per format key, and registration order is the order listFormats and both detect passes iterate", () => {
  withEmptyRegistry(() => {
    /** @type {SpyLog} */
    const log = [];
    /** @param {string} n */
    const both = (n) => spy(n, log, () => hitOf(n));
    registerFormat(both("x")); registerFormat(both("y"));
    assert.throws(() => registerFormat(both("x")));
    assert.deepEqual(listFormats(), ["x", "y"]);
    assert.deepEqual(now(detectFormat(enc("b"), null)), hitOf("x"));
    assert.deepEqual(now(detectFormat(null, "t")), hitOf("x"));
    registerFormat(taken("x"));
    assert.deepEqual(listFormats(), ["y", "x"]);
    assert.deepEqual(now(detectFormat(enc("b"), null)), hitOf("y"));
    assert.deepEqual(now(detectFormat(null, "t")), hitOf("y"));
  });
});

test("R25: detectFormat's answer for one registry state and one pair of inputs never changes; nothing here reads the clock or the network", () => {
  /** @type {[Uint8Array | null, string | null][]} */
  const inputs = [[PDF, null], [HTML, "text/plain"], [NOTHING, "x/none"], [null, "text/csv"], [null, null], [enc("PK\x03\x04"), null]];
  const first = inputs.map(([b, c]) => now(detectFormat(b, c)));
  /** @param {string} what @returns {() => never} */
  const trap = (what) => () => { throw new Error(`format-registry touched ${what}`); };
  mock.method(globalThis, "fetch", trap("fetch"));
  mock.method(Date, "now", trap("Date.now"));
  mock.method(performance, "now", trap("performance.now"));
  mock.method(Math, "random", trap("Math.random"));
  mock.method(globalThis, "Date", new Proxy(Date, { construct: trap("new Date"), apply: trap("Date()") }));
  try {
    for (let i = 0; i < 3; i++) assert.deepEqual(inputs.map(([b, c]) => now(detectFormat(b, c))), first);
    const e = { format: "r25-stub", detect: () => null, ...NO_SLOTS };
    registerFormat(e); getFormat("r25-stub"); listFormats(); unregisterFormat("r25-stub");
  } finally { mock.restoreAll(); }
  // registerFormat/unregisterFormat are the mutators: the same state gives the same answers again
  const pdf = taken("pdf");
  assert.equal(now(detectFormat(PDF, null)).format, "undetermined");
  registerFormat(pdf);
  restoreBuiltInOrder();
  assert.deepEqual(inputs.map(([b, c]) => now(detectFormat(b, c))), first);
});

test("R26: bytes always outrank a declared content type — every entry has pass 1 before any entry sees pass 2", () => {
  withEmptyRegistry(() => {
    /** @type {SpyLog} */
    const log = [];
    // a content-type-only claimer registered FIRST, a bytes claimer registered LAST
    registerFormat(spy("ct-first", log, (b, ct) => (ct ? hitOf("ct-first", "likely") : null)));
    registerFormat(spy("mid", log));
    registerFormat(spy("bytes-last", log, (b) => (b ? hitOf("bytes-last") : null)));
    const r = now(detectFormat(enc("x"), "x/any"));
    assert.equal(r.format, "bytes-last");
    assert.deepEqual(log.map(([n, b, ct]) => [n, b === null, ct]),
      [["ct-first", false, null], ["mid", false, null], ["bytes-last", false, null]]);
    // an entry that would answer on both at once is only ever asked one at a time
    log.splice(0);
    unregisterFormat("bytes-last");
    now(detectFormat(enc("x"), "x/any"));
    for (const [, b, ct] of log) assert.ok((b === null) !== (ct === null), "each call carries exactly one input");
    const firstPass2 = log.findIndex(([, b]) => b === null);
    assert.equal(log.slice(0, firstPass2).length, 2);
    assert.ok(log.slice(0, firstPass2).every(([, , ct]) => ct === null));
  });
  // the built-in roster: a PDF served as text/html, and HTML served as application/pdf
  assert.equal(now(detectFormat(PDF, "text/html")).format, "pdf");
  assert.equal(now(detectFormat(HTML, "application/pdf")).format, "html");
  assert.equal(now(detectFormat(PDF, "text/csv")).format, "pdf");
});

test("R27: an unmatched input is a stated undetermined with why; an unknown key is null from getFormat and unregisterFormat, never a throw", () => {
  const r = now(detectFormat(NOTHING, "x/unknown"));
  assert.equal(r.format, "undetermined");
  assert.equal(r.confidence, "none");
  assert.equal(r.signals.length, 2);
  assert.ok(r.signals.every((s) => typeof s === "string" && s.length > 0));
  for (const k of ["nope", "", undefined, null, 42]) {
    assert.equal(getFormat(k), null);
    assert.equal(unregisterFormat(k), null);
  }
  assert.deepEqual(listFormats(), BUILT_IN);
});
