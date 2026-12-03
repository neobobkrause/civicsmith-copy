/* text-chain: requirement-named tests for the module's invariants (build/requirements/text-chain.md
 * R82-R86), driven over every exported service with well-formed and malformed inputs. */
import { test, mock } from "node:test";
import assert from "node:assert/strict";
import * as tc from "../../../src/textchain.mjs";

const { TEXT_CHAIN_CHECKS } = tc;

/** @typedef {import("../../../src/textchain.mjs").CheckRow} CheckRow */
/** @typedef {(a: unknown, b: unknown, c: unknown) => {} | null | undefined} Service an exported function, called here with any three inputs */
/** @typedef {{code: unknown, check: unknown, translation: unknown, detail: unknown}} Said what a refusal an answer carries says */

/** @type {unknown[]} */
const JUNK = [undefined, null, 0, -1, 1.5, NaN, "", "x", "ocr", true, [], [null], [{}], {}, { page: -1 },
  { kind: "pages", pages: [] }, { step: "ocr" }, [{ step: "layer", extent: "x" }], Symbol("s"), () => 1,
  { __proto__: null }];
/** @type {unknown[]} */
const GOOD = [
  [{ step: "layer", cap: null, extent: { kind: "pages", pages: [0] } }, { step: "pixels", extent: { kind: "pages", pages: [1] } },
    { step: "ocr", engine: "e", cap: "C", extent: { kind: "pages", pages: [1] } }, { step: "attested", member: "m", at: "d", extent: { kind: "document" } }],
  { page: 1, rect: [0, 0, 1, 1] }, { kind: "pdf-page", ref: "r", page: 0, rect: [0, 0, 5, 5] },
  { document: "a", pages: [{ page: 0, text: "a", undetermined: [{ count: 1 }] }] }, { basis: "engine", value: 0.5 },
];
/** @type {[string, Service][]} every exported function, in the namespace's order */
const SERVICES = [];
for (const [name, v] of Object.entries(tc))
  if (typeof v === "function") SERVICES.push([name, /** @type {Service} the junk this test hands every service is what R83 is about */ (v)]);
const inputs = [...JUNK, ...GOOD];
/** @type {{readonly [code: string]: CheckRow}} */
const CHECK_ROWS = TEXT_CHAIN_CHECKS;
const ROW_OF = new Map(Object.entries(CHECK_ROWS));

/** Every service over every pair of inputs, plus a third drawn from the same set.
 * @returns {Generator<[string, Service, [unknown, unknown, unknown]], void, unknown>} */
function* calls() {
  for (const [name, fn] of SERVICES)
    for (const a of inputs) for (const b of inputs) yield [name, fn, [a, b, GOOD[0]]];
}

test("R82: pure — the same inputs always give the same answer, with no clock, network or store reached", () => {
  const realNow = Date.now, RealDate = globalThis.Date;
  /** @type {string[]} */
  const reached = [];
  Date.now = () => { reached.push("clock"); return 0; };
  mock.method(globalThis, "fetch", () => { reached.push("network"); return Promise.reject(new Error("no")); });
  globalThis.Date = new Proxy(RealDate, {
    construct: /** @param {DateConstructor} T @param {[]} a a `new Date(...)`'s arguments, handed on unread */ (T, a) => { reached.push("clock"); return new T(...a); },
  });
  try {
    for (const [name, fn, args] of calls()) {
      /** @type {unknown} */
      let one;
      /** @type {unknown} */
      let two;
      try { one = fn(...args); } catch { continue; } // R83 is asserted below
      try { two = fn(...args); } catch { continue; }
      assert.deepEqual(one, two, `${name} is not deterministic`);
    }
  } finally { Date.now = realNow; mock.restoreAll(); globalThis.Date = RealDate; }
  assert.deepEqual(reached, []);
});

test("R83: no service throws on any input, and a bad extent or position never reads as covering everything", () => {
  /** @type {string[]} */
  const thrown = [];
  for (const [name, fn, args] of calls()) {
    try { fn(...args); } catch (e) { thrown.push(`${name}(${args.map((a) => typeof a).join(",")}): ${e instanceof Error ? e.message : String(e)}`); }
  }
  assert.deepEqual(thrown, []);
  for (const bad of [{ kind: "pages", pages: [] }, { kind: "x" }, "all", 3])
    assert.equal(tc.derivationCap([{ step: "ocr", engine: "e", cap: "A", extent: bad }], { page: 0 }), null);
  for (const bad of JUNK) {
    assert.equal(tc.extentCovers(bad, { page: 0, rect: [0, 0, 1, 1] }), false);
    for (const k of ["pdf-page", "sheet-cell", "sheet-range", "doc-para", "slide-shape"])
      assert.equal(tc.readingPositionInExtent(bad, k, bad), false);
  }
});

test("R84: no place is named in anything the module answers", () => {
  const PLACES = /oakland|alameda|california|berkeley|san francisco/i;
  /** @type {string[]} */
  const said = [];
  /** @param {unknown} v @param {number} [depth] @returns {void} */
  const collect = (v, depth = 0) => {
    if (typeof v === "string") said.push(v);
    else if (v && typeof v === "object" && depth < 6) for (const x of Object.values(/** @type {{readonly [member: string]: unknown}} an answer read member by member */ (v))) collect(x, depth + 1);
  };
  collect(tc.STEP_KINDS); collect(tc.TIER_RULE);
  for (const [, fn, args] of calls()) { try { collect(fn(...args)); } catch { /* R83 */ } }
  for (const [code, row] of Object.entries(CHECK_ROWS)) said.push(code, row.check, row.where, row.translation);
  assert.ok(said.length > 1000);
  assert.deepEqual(said.filter((s) => PLACES.test(s)), []);
});

test("R85: rule 2 is computed from the chain, never taken from a caller's claim", () => {
  const chain = [{ step: "ocr", engine: "e", cap: "C" }];
  /* A caller-supplied claim anywhere on the chain or the step changes nothing. */
  /** @type {{readonly [claim: string]: string | boolean}} */
  const claims = { derivation_cap: "A", chainCap: "A", strengthens: false, allow: true, verified: true };
  const r = tc.appendStep(Object.assign([...chain], claims), { step: "ai", engine: "m", cap: "A", ...claims });
  if (!("code" in r)) assert.fail("a stronger step after a weaker one is refused");
  assert.equal(r.code, "TEXT_CHAIN_STRENGTHENS");
  const c = tc.convertedChain({ step: "convert", engine: "h", format: "odt", cap: "D", calibration: "k", ...claims }, [{ step: "layer", cap: "B", ...claims }]);
  if (!("code" in c)) assert.fail("a stronger conversion over a weaker chain is refused");
  assert.equal(c.code, "TEXT_CHAIN_STRENGTHENS");
  /* The cap is the chain's weakest link, whatever a step says of itself beyond its own cap. */
  assert.equal(tc.derivationCap([{ step: "ocr", engine: "e", cap: "C" }, { step: "ai", engine: "m", cap: "D", chain_cap: "A" }]), "D");
});

test("R86: every refusal says which kind of no, with its catalogue check and translation", () => {
  /** @type {Said[]} */
  const refusals = [];
  for (const [, fn, args] of calls()) {
    /** @type {{} | null | undefined} */
    let r; try { r = fn(...args); } catch { continue; }
    if (r && typeof r === "object" && "ok" in r && r.ok === false && "code" in r && r.code)
      refusals.push({ code: r.code, check: "check" in r ? r.check : undefined,
        translation: "translation" in r ? r.translation : undefined, detail: "detail" in r ? r.detail : undefined });
  }
  const codes = new Set(refusals.map((r) => r.code));
  for (const code of ["TEXT_CHAIN_COLLAPSED", "TEXT_CHAIN_EMPTY", "TEXT_CHAIN_STEP_SHAPE", "TEXT_CHAIN_STEP_UNNAMED",
    "TEXT_CONFIDENCE_SHAPE", "TEXT_ANCHOR_MISSING", "TEXT_ATTEST_MACHINE"]) assert.ok(codes.has(code), code);
  for (const r of refusals) {
    const row = typeof r.code === "string" ? ROW_OF.get(r.code) : undefined;
    assert.ok(row, String(r.code));
    assert.equal(r.check, row.check);
    assert.match(r.check, /^C-35\.\d+$/);
    assert.equal(r.translation, row.translation);
    assert.ok(typeof r.detail === "string" && r.detail.trim().length > 0);
  }
  /* The undetermined region says why; the tier-2 refusal says why. */
  const fl = tc.applyConfidenceFloor([{ confidence: { basis: "engine", value: 0 } }], 0.5).regions[0];
  assert.ok(fl);
  assert.ok(fl.undetermined === true && typeof fl.why === "string" && fl.why.length > 0);
  const m = tc.mergeTier2Text({ document: "held" }, {});
  assert.ok(m.ok === false && typeof m.why === "string" && m.why.length > 0);
});
