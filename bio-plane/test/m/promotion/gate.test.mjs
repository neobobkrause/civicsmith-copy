/* promotion's gate — requirement-named tests (build/requirements/promotion.md R27–R29, R33, R34). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { runGate, runCaseGate, CATALOG_VERSION, GATE_VERSION, ROW_CENSUS } from "../../../src/promotion/index.mjs";
import { checkBundle, parseFrontmatter } from "../../../src/record-grammar/index.mjs";
import { doc, T0, makePromotion } from "./fixtures.mjs";
/** @import { CapturePart, CaptureProbe, CaseCatalogue, CaseFinding, CaseGateArgs, CaseGateContext, GateArgs, GateGrammar, GateVerdict, RegisterRow } from '../../../src/gate.mjs' */
/** @import { HistoryImage } from '../../../src/promotion/history.mjs' */

/**
 * What a test changes of `base`'s gate arguments.
 * @typedef {Object} GateOver
 * @property {HistoryImage | null} [image]
 * @property {unknown} [releaseRegistry]
 * @property {unknown} [publishedRegistry]
 * @property {unknown} [publishedCaseRegistry]
 * @property {unknown} [earnedRegistry]
 * @property {ReadonlySet<string>} [knownIds]
 * @property {(captureSha: string) => Promise<CaptureProbe>} [hasCapture]
 * @property {RegisterRow[]} [registers]
 * @property {GateGrammar[]} [grammars]
 */

/**
 * A blob reference as these tests write one into an image: the held copy's digest and its size.
 * @typedef {Object} TestBlobRef
 * @property {string} blobSha
 * @property {number} bytes
 */

const ID = "INFO-2026-0001-report";
/** @param {string | Uint8Array} b @returns {string} */
const hex = (b) => createHash("sha256").update(b).digest("hex");
/** @param {Record<string, unknown>} [over] @returns {string} */
const md = (over = {}) => doc({ id: ID, object_type: "information", schema: "information@1", title: "A report",
  current_state: "collected", prior_state: null, created: T0, last_updated: T0, group: "test-group", ...over });
/** @param {HistoryImage} image @param {GateOver} [over] @returns {GateArgs} */
const base = (image, over = {}) => ({ bundleId: ID, image, knownIds: new Set([ID]), hasCapture: async () => ({ present: true }),
  registers: [], releaseRegistry: null, publishedRegistry: null, publishedCaseRegistry: null, earnedRegistry: null, ...over });

/** @param {string} blobSha @param {number} bytes @returns {TestBlobRef} */
const blobRef = (blobSha, bytes) => ({ blobSha, bytes });

/* What record-grammar's checkBundle says about the same image, as R27 defines the inputs (no grammars passed). */
/** @param {HistoryImage} image @param {ReadonlySet<string>} [knownIds] */
async function catalogue(image, knownIds = new Set([ID])) {
  /** @type {Map<string, string | Uint8Array>} */
  const files = new Map([]);
  /** @type {Set<string>} */
  const elided = new Set();
  for (const [p, v] of Object.entries(image)) {
    if (typeof v === "string") files.set(p, v);
    else elided.add(p);
  }
  const { findings } = await checkBundle({ folderName: ID, files, elidedPaths: elided,
    sha256: async (/** @type {string | Uint8Array} */ v) => hex(typeof v === "string" ? Buffer.from(v, "utf8") : Buffer.from(v)),
    sha512: async (/** @type {string | Uint8Array} */ b) => new Uint8Array(createHash("sha512").update(b).digest()),
    resolveTarget: (/** @type {string} */ id) => knownIds.has(id), releaseRegistry: null, publishedRegistry: null,
    publishedCaseRegistry: null, earnedRegistry: null });
  return findings;
}

test("R27: runGate runs checkBundle over the image: text entries are files, blob references are elided and never read, knownIds resolves references", async () => {
  /** @type {HistoryImage[]} */
  const images = [
    { "bundle.md": md() },
    { "bundle.md": md({ id: "INFO-2026-0009-other" }) },
    { "bundle.md": md({ current_state: "nonsense" }) },
    { "bundle.md": md(), "data/cap.pdf": blobRef("a".repeat(64), 10) },
    { "bundle.md": "no front matter" },
  ];
  for (const image of images) {
    const want = (await catalogue(image)).filter((f) => f.severity === "error").map((f) => [f.check, f.message]);
    const got = await runGate(base(image));
    assert.deepEqual(got.findings.map((f) => [f.check, f.detail]), want);
  }
  /* A blob entry counts for existence: its bytes are not fetched (the value is never read as bytes). */
  const blobProbe = {
    /** @returns {never} */
    get blobSha() { throw new Error("read"); },
  };
  const r = await runGate(base({ "bundle.md": md(), "data/cap.pdf": blobProbe }));
  assert.equal(typeof r.ok, "boolean");
  /* knownIds answers whether a reference resolves, exactly as the catalogue is asked it. */
  /** @type {HistoryImage} */
  const ref = { "bundle.md": md().replace("group: test-group", "group: test-group\nreferences:\n  - target: INFO-2026-0002-other\n    rel: cites\n    status: confirmed") };
  for (const known of [new Set([ID]), new Set([ID, "INFO-2026-0002-other"])]) {
    const want = (await catalogue(ref, known)).filter((f) => f.severity === "error").map((f) => [f.check, f.message]);
    assert.deepEqual((await runGate(base(ref, { knownIds: known }))).findings.map((f) => [f.check, f.detail]), want);
  }
  const unresolved = (await runGate(base(ref))).findings.length;
  const resolved = (await runGate(base(ref, { knownIds: new Set([ID, "INFO-2026-0002-other"]) }))).findings.length;
  assert.ok(unresolved > resolved, "an unresolved reference is a finding the resolved one is not");
});

test("R28: every registered capture must be present: missing, wrong size, parts missing or unverified are refused by name; a rejected probe rejects", async () => {
  /** @type {HistoryImage} */
  const image = { "bundle.md": md() };
  /** @type {RegisterRow[]} */
  const reg = [{ path: "data/cap.pdf", capture_sha: "c".repeat(64), bytes: 10 }];
  /** @param {CaptureProbe} probe */
  const run = (probe) => runGate(base(image, { registers: reg, hasCapture: async () => probe }));
  /** @param {CaptureProbe} probe */
  const codes = async (probe) => (await run(probe)).findings.map((f) => f.check).filter((c) => c.startsWith("PLANE_"));
  assert.deepEqual(await codes({ present: true, bytes: 10 }), []);
  assert.deepEqual(await codes({ present: false }), ["PLANE_MISSING_BYTES"]);
  assert.deepEqual(await codes({ present: true, bytes: 11 }), ["PLANE_SIZE"]);
  assert.deepEqual(await codes({ present: false, heldInParts: true }), ["PLANE_HELD_IN_PARTS"]);
  /** @param {string} file @param {number} bytes @returns {CapturePart} */
  const part = (file, bytes) => ({ file, sha256: hex(file), bytes });
  /** @type {[CapturePart, CapturePart]} */
  const named = [part("p1", 4), part("p2", 6)];
  assert.deepEqual(await codes({ present: false, parts: { named, missing: [], disagree: [], unverified: [] } }), []);
  assert.deepEqual(await codes({ present: false, parts: { named, missing: [named[1]], disagree: [], unverified: [] } }), ["PLANE_PART_MISSING"]);
  assert.deepEqual(await codes({ present: false, parts: { named, missing: [], disagree: [named[0]], unverified: [] } }), ["PLANE_PART_UNVERIFIED"]);
  assert.deepEqual(await codes({ present: false, parts: { named, missing: [], disagree: [], unverified: [named[0]] } }), ["PLANE_PART_UNVERIFIED"]);
  assert.deepEqual(await codes({ present: false, parts: { named: [part("p1", 4)], missing: [], disagree: [], unverified: [] } }), ["PLANE_PART_UNVERIFIED"]);
  assert.deepEqual(await codes({ present: false, parts: { named, missing: [], disagree: [], unverified: [], why: "no bucket" } }), ["PLANE_PART_UNVERIFIED"]);
  const missing = (await run({ present: false, parts: { named, missing: [named[1]], disagree: [], unverified: [] } })).findings.find((f) => f.check === "PLANE_PART_MISSING");
  assert.deepEqual(missing?.where?.missing_parts, [named[1]]);
  await assert.rejects(runGate(base(image, { registers: reg, hasCapture: async () => { throw new Error("probe failed"); } })));
});

test("R28 (K5130): a register row whose path in the image holds bytes hashing to its capture_sha, of its registered size, is present though the bucket answers absent", async () => {
  const text = "an observation the member testified, with é";
  const path = `snapshots/observation-${hex(text).slice(0, 16)}.txt`;
  const bytes = Buffer.byteLength(text, "utf8");
  /** @param {string} held @param {{bytes?: number}} [over] */
  const run = (held, over = {}) => runGate(base({ "bundle.md": md(), [path]: held },
    { registers: [{ path, capture_sha: hex(text), bytes, ...over }], hasCapture: async () => ({ present: false }) }));
  /** @param {Promise<GateVerdict>} p */
  const codes = async (p) => (await p).findings.map((f) => f.check).filter((c) => c.startsWith("PLANE_"));
  assert.deepEqual(await codes(run(text)), []);
  assert.equal((await run(text)).ok, (await runGate(base({ "bundle.md": md(), [path]: text }))).ok);
  /* one byte changed, same length: the hash differs, so the bucket's absence stands */
  assert.deepEqual(await codes(run(text.replace("an", "AN"))), ["PLANE_MISSING_BYTES"]);
  /* bytes that hash right but are not of the registered size are refused by size */
  assert.deepEqual(await codes(run(text, { bytes: bytes + 1 })), ["PLANE_SIZE"]);
  /* a blob reference in the image is never read: absent stays absent */
  assert.deepEqual(await codes(runGate(base({ "bundle.md": md(), [path]: blobRef(hex(text), bytes) },
    { registers: [{ path, capture_sha: hex(text), bytes }], hasCapture: async () => ({ present: false }) }))), ["PLANE_MISSING_BYTES"]);
  /* a row naming a path the image does not hold is the bucket's alone */
  assert.deepEqual(await codes(runGate(base({ "bundle.md": md() },
    { registers: [{ path, capture_sha: hex(text), bytes }], hasCapture: async () => ({ present: false }) }))), ["PLANE_MISSING_BYTES"]);
  /* an unanswered probe still rejects, whatever the image holds */
  await assert.rejects(runGate(base({ "bundle.md": md(), [path]: text },
    { registers: [{ path, capture_sha: hex(text), bytes }], hasCapture: async () => { throw new Error("probe failed"); } })));
});

test("R29: ok is false exactly when an error finding exists; findings hold only errors, shaped {check, detail, repairs?, where?}; warnings counts the rest", async () => {
  /** @type {HistoryImage[]} */
  const images = [{ "bundle.md": md() }, { "bundle.md": md({ id: "INFO-2026-0009-other" }) }];
  for (const image of images) {
    const all = await catalogue(image);
    const r = await runGate(base(image));
    const errors = all.filter((f) => f.severity === "error");
    assert.equal(r.ok, errors.length === 0);
    assert.equal(r.findings.length, errors.length);
    assert.equal(r.warnings, all.length - errors.length);
    assert.equal(r.gateVersion, GATE_VERSION);
    for (const f of r.findings) {
      assert.deepEqual(Object.keys(f).filter((k) => !["check", "detail", "repairs", "where"].includes(k)), []);
      assert.equal(typeof f.check, "string");
    }
  }
  const missing = await runGate(base({ "bundle.md": md() }, { registers: [{ path: "x", capture_sha: "d".repeat(64) }],
    hasCapture: async () => ({ present: false }) }));
  assert.equal(missing.ok, false);
});

test("R33: runCaseGate runs the case catalogue it is given with the facts supplied, R29's shape, and never throws", () => {
  const parsed = parseFrontmatter(md()).data;
  assert.ok(parsed, "the document has front matter");
  /** @type {object[]} */
  const fms = [{}, { schema: "bio-case-document/5", case_id: "CASE-2026-0001" }, parsed];
  /* A catalogue answering errors with and without repairs, and warnings; the gate reports only the errors. */
  /** @type {CaseCatalogue} */
  const catalogue = (fm, c) => {
    assert.ok(fm, "the catalogue is asked over front matter");
    /** @type {CaseFinding[]} */
    const out = [];
    if (!("case_id" in fm && fm.case_id)) out.push({ check: "C-41.1", severity: "error", message: "no case_id", repairs: ["state it"] });
    if (c.body === null) out.push({ check: "C-3.1", severity: "error", message: "no body" });
    if (c.priorCase) out.push({ check: "C-21.1", severity: "warn", message: "prior asserted" });
    out.push({ check: "C-41.2", severity: "info", message: "read" });
    return out;
  };
  /** @type {CaseGateArgs[]} */
  const factSets = [{}, { priorCase: null, body: "x", memberBasis: null }, { priorCase: { assertions: [] }, memberBasis: { A: [] } }];
  for (const fm of fms) {
    for (const facts of factSets) {
      /** @type {CaseGateArgs} */
      const ctx = { caseId: "CASE-2026-0001", edition: 1, fm, ...facts };
      /** @type {[object | undefined, CaseGateContext][]} */
      const calls = [];
      const r = runCaseGate(ctx, (f, c) => { calls.push([f, c]); return catalogue(f, c); });
      /* Asked once, over the front matter, with the facts the document cannot carry about itself (null when absent). */
      assert.deepEqual(calls, [[fm, { caseId: ctx.caseId, edition: ctx.edition, priorCase: ctx.priorCase || null,
                                      body: ctx.body ?? null, memberBasis: ctx.memberBasis ?? null }]]);
      const asked = calls[0];
      assert.ok(asked);
      const all = catalogue(fm, asked[1]);
      const errors = all.filter((f) => f.severity === "error");
      assert.deepEqual(r, { gateVersion: GATE_VERSION, ok: errors.length === 0,
        findings: errors.map((f) => ({ check: f.check, detail: f.message, ...(f.repairs ? { repairs: f.repairs } : null) })),
        warnings: all.length - errors.length });
    }
  }
});

test("R33 (K529): with no catalogue registered, runCaseGate runs no fallback and answers C-102.9 CASE_CATALOGUE_FAILED as R29's verdict, fail closed", () => {
  /* A document every catalogue would pass is not passed when nothing judges it. */
  /** @type {(CaseGateArgs | undefined)[]} */
  const argSets = [{ caseId: "CASE-2026-0001", edition: 1, fm: { schema: "bio-case-document/5", case_id: "CASE-2026-0001" },
                     priorCase: null }, {}, undefined];
  for (const args of argSets) {
    for (const none of [undefined, null, "checkCaseDocument", {}]) {
      const r = runCaseGate(args, none);
      /* R29's shape, whole (K534): a verdict, its one finding naming C-102.9's code; no warnings; the one GATE_VERSION. */
      assert.deepEqual(Object.keys(r), ["gateVersion", "ok", "findings", "warnings"]);
      assert.deepEqual([r.ok, r.gateVersion, r.warnings], [false, GATE_VERSION, 0]);
      assert.deepEqual(r.findings.map((f) => [Object.keys(f), f.check]), [[["check", "detail"], "CASE_CATALOGUE_FAILED"]]);
      const [only] = r.findings;
      assert.ok(only);
      assert.match(only.detail, /no case-document catalogue is registered/);
    }
  }
});

test("R34: GATE_VERSION contains CATALOG_VERSION and both gates report the same GATE_VERSION", async () => {
  assert.match(CATALOG_VERSION, /^\d+\.\d+\.\d+$/);
  assert.ok(GATE_VERSION.includes(CATALOG_VERSION));
  const a = await runGate(base({ "bundle.md": md() }));
  const b = runCaseGate({ caseId: "CASE-2026-0001", edition: 1, fm: {}, priorCase: null });
  assert.equal(a.gateVersion, b.gateVersion);
  assert.equal(a.gateVersion, GATE_VERSION);
  /* The promotion instance's case gate, before and after a catalogue is registered with it (R47), reports it too. */
  const { p } = makePromotion();
  /** @type {CaseGateArgs} */
  const args = { caseId: "CASE-2026-0001", edition: 1, fm: {}, priorCase: null };
  assert.equal(p.runCaseGate(args).gateVersion, GATE_VERSION);
  p.registerCaseCatalogue("ratification", () => []);
  assert.equal(p.runCaseGate(args).gateVersion, GATE_VERSION);
  /* The census moves with the stamp: it names the version it was stamped with (R50). */
  assert.equal(ROW_CENSUS.version, CATALOG_VERSION);
});

test("R50: ROW_CENSUS is a frozen {version, rows, digest}: the stamp's CATALOG_VERSION, a count of rows and a lowercase SHA-256", () => {
  assert.ok(Object.isFrozen(ROW_CENSUS));
  assert.deepEqual(Object.keys(ROW_CENSUS).sort(), ["digest", "rows", "version"]);
  assert.equal(ROW_CENSUS.version, CATALOG_VERSION);
  assert.ok(Number.isSafeInteger(ROW_CENSUS.rows) && ROW_CENSUS.rows > 0, String(ROW_CENSUS.rows));
  assert.match(ROW_CENSUS.digest, /^[0-9a-f]{64}$/);
  /* A frozen pin: no caller can move it. */
  assert.throws(() => { ROW_CENSUS.rows = 0; }, TypeError);
  assert.equal(Object.getOwnPropertyDescriptor(ROW_CENSUS, "rows")?.writable, false);
});


test("R27 (§1b): the gate passes the registered grammars to the catalogue: a grammar claiming an arm runs in its place, one claiming none runs after, and the findings are the catalogue's own with the same grammars", async () => {
  /** @type {HistoryImage} */
  const image = { "bundle.md": md({ source_status: "nonsense" }) };
  /** @type {GateGrammar} */
  const claim = { module: "capture", ids: ["C-2.7"],
                  arm: (ctx, findings) => { findings.push({ check: "C-2.7", severity: "error", message: "from capture's grammar" }); } };
  /** @type {GateGrammar} */
  const extra = { module: "later", ids: ["C-999.1"],
                  arm: (ctx, findings) => { findings.push({ check: "C-999.1", severity: "error", message: `after, over ${"folderName" in ctx ? ctx.folderName : undefined}` }); } };
  /** @param {GateGrammar[]} grammars */
  const catalogueWith = async (grammars) => {
    /** @type {Map<string, string | Uint8Array>} */
    const files = new Map([]);
    for (const [p, v] of Object.entries(image)) if (typeof v === "string") files.set(p, v);
    const { findings } = await checkBundle({ folderName: ID, files, elidedPaths: new Set([]),
      sha256: async (/** @type {string | Uint8Array} */ v) => hex(typeof v === "string" ? Buffer.from(v, "utf8") : Buffer.from(v)),
      sha512: async (/** @type {string | Uint8Array} */ b) => new Uint8Array(createHash("sha512").update(b).digest()),
      resolveTarget: (/** @type {string} */ id) => id === ID, releaseRegistry: null, publishedRegistry: null, publishedCaseRegistry: null,
      earnedRegistry: null }, { grammars });
    return findings.filter((f) => f.severity === "error").map((f) => [f.check, f.message]);
  };
  /* C-2.7's slot is capture's grammar, which every product caller registers (K767): the test registers a grammar in
     that slot, as capture does, and never leans on the catalogue's held copy, which fills the slot only for a caller
     registering none. (This module's tests cannot import capture, a later layer, so `claim` stands in for it.) */
  const builtIn = (await runGate(base(image))).findings.map((f) => [f.check, f.detail]);
  /* Through promotion's instance: the record's registrations, and no caller's. */
  const { p, record } = makePromotion();
  record.grammarList = [claim, extra];
  const got = (await p.runGate(base(image, { grammars: [] }))).findings.map((f) => [f.check, f.detail]);
  assert.deepEqual(got, (await catalogueWith([claim, extra])).concat(
    (await runGate(base(image))).findings.filter((f) => !f.check.startsWith("C-")).map((f) => [f.check, f.detail])));
  const c27 = got.filter(([c]) => c === "C-2.7");
  assert.deepEqual(c27, [["C-2.7", "from capture's grammar"]], "the built-in arm is skipped, never run twice");
  assert.deepEqual(got.filter(([c]) => c === "C-999.1"), [["C-999.1", `after, over ${ID}`]]);
  /* With none registered, the instance's gate is the built-in catalogue's. */
  record.grammarList = [];
  assert.deepEqual((await p.runGate(base(image))).findings.map((f) => [f.check, f.detail]), builtIn);
  /* A grammar that throws judged nothing: one error naming its module, ok false, never a pass or a throw out (R37). */
  record.grammarList = [{ module: "capture", ids: ["C-2.7"], arm: () => { throw new Error("arm broke"); } }];
  const broke = await p.runGate(base(image));
  assert.equal(broke.ok, false);
  assert.deepEqual(broke.findings.filter((f) => f.check === "capture").map((f) => /capture's grammar threw on .*arm broke/.test(f.detail)), [true]);
  assert.equal(broke.findings.some((f) => f.check === "C-2.7"), false, "the built-in arm does not run in its place");
  /* A record that cannot answer its registrations rejects the gate: an unread list is never read as empty (R37). */
  record.grammars = () => { throw new Error("registrations unreadable"); };
  await assert.rejects(p.runGate(base(image)), /registrations unreadable/);
});
