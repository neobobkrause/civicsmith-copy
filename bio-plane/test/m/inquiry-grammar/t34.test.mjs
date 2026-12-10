/* inquiry-grammar's T34 requirements at the module's interface (T34-28; N582, N583; K1607, K1608): R13's portion path
   and R15's occurrence key judged by the forms `standards` (its R31) and `duties` (its R24) state (duties' imported from its
   `vocab.mjs`, which imports nothing of the record, since T35: N675, K1799);
   R17's derived-connection leg kind with its five `derivation_*` fields, checked against `connection-grammar`'s
   `derivedId` (its R11); and R16's row for it. New at T34, so findings are stated by hand. Pure functions, driven with
   documents and legs. */
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import * as IG from "../../../src/inquiry-grammar/index.mjs";
import { isPortionPath, PORTION_PATH_MAX } from "../../../src/standards/index.mjs";
import { OCCURRENCE_KEY_RE } from "../../../src/duties/index.mjs";
import { OCCURRENCE_KEY_RE as VOCAB_OCCURRENCE_KEY_RE } from "../../../src/duties/vocab.mjs";
import { derivedId } from "../../../src/connection-grammar/index.mjs";
import { INFO, LEG_CASES, REGISTRY_VARIANTS, PUBLISHED, EARNED, legFm, frontMap, merge } from "./corpus.mjs";
import { GOLDEN, run, plain, recorded } from "./fixture.mjs";
/** @import { Finding, FrontList, FrontMap, FrontValue } from "../../../src/record-grammar/frontmatter.mjs" */
/** @import { Fields } from "./corpus.mjs" */
/** @param {string} m */
const fieldKey = (m) => (m.replace(/'[^']*'/g, "").split(/ is | names | must | has | states | carries | cannot | lowers | requires | rests | holds | applies | are |[(:,]/)[0] ?? "").trim();
/** The finding at `i`, which the test has already shown is there. @param {readonly Finding[]} xs @param {number} i @returns {Finding} */
const nth = (xs, i) => {
  const x = xs[i];
  if (x === undefined) assert.fail(`no finding ${i}`);
  return x;
};
/** The repairs a finding offers, which the test goes on to count. @param {Finding} x @returns {string[]} */
const repairsOf = (x) => {
  if (x.repairs === undefined) assert.fail(`no repairs: ${x.message}`);
  return x.repairs;
};
/** A value read member by member. @typedef {{readonly [key: string]: unknown}} Members */
/** @param {unknown} v @returns {v is Members} */
const isMembers = (v) => typeof v === "object" && v !== null;
/** derivedId's five fields. @typedef {{kind: string, from: string, to: string, as_of: string, method: string}} Five */

const { checkInquiryBasis, INQUIRY_GRAMMARS, INQUIRY_GRAMMAR_CHECKS, occurrenceRef, parseOccurrenceRef, OCCURRENCE_REF_RE,
        occurrenceLegFindings, DERIVED_CONNECTION_ID_RE, DERIVATION_FIELDS, derivedConnectionLegFindings } = IG;
const STD = "STD-2026-0007-meetings-law", DUT = "DUT-2026-0004", CALC = "CALC-2026-0003";
const KEY = `OCC-${"0123456789abcdef".repeat(2)}`, OCC = `occurrence:${DUT}/${KEY}`;
/** @type {Five} */
const FIVE = { kind: "acts-for", from: "ENT-2026-0001", to: "ENT-2026-0002", as_of: "2026-10-01", method: "line-walk/1" };
const DER = derivedId(FIVE);
/** The five as a leg's `derivation_*` fields, in derivedId's order. @param {Five} [five] @returns {FrontMap} */
const fields = (five = FIVE) => ({ derivation_kind: five.kind, derivation_from: five.from, derivation_to: five.to, derivation_as_of: five.as_of,
  derivation_method: five.method });
/** @type {FrontMap} */
const LEG = { target: DER, role: "supports", derivation_kind: FIVE.kind, derivation_from: FIVE.from, derivation_to: FIVE.to,
  derivation_as_of: FIVE.as_of, derivation_method: FIVE.method };
/** @param {FrontList} legs @param {string[]} refs @param {unknown} [pub] @param {unknown} [earned] @param {FrontMap} [extra] */
const ofLegs = (legs, refs, pub = PUBLISHED, earned = EARNED, extra = {}) => plain(run((f) => checkInquiryBasis(
  merge({ object_type: "inquiry", references: refs.map(/** @param {string} target @returns {FrontValue} */ (target) => ({ target, rel: "cites" })), basis: legs }, extra), f, pub, earned)).findings);
/** @param {readonly Finding[]} xs */
const shape = (xs) => xs.map((x) => [x.check, x.code ?? null, fieldKey(x.message)]);

/* ---- R13: the portion path is standards' form ---- */

test("R13 a target_portion is refused exactly when standards.isPortionPath (its R31) refuses it, over values at and around its bound, astral characters counted as standards counts them; the sentence names standards' bound", () => {
  /** @type {FrontValue[]} */
  const values = ["s. 3", "art. 2 § 54953(a)", "x".repeat(PORTION_PATH_MAX), "x".repeat(PORTION_PATH_MAX + 1),
    "\u{1F4DC}".repeat(PORTION_PATH_MAX), "\u{1F4DC}".repeat(PORTION_PATH_MAX + 1), " ", "\t\n", " a ", 5, true, ["a"], { path: "a" }];
  for (const p of values) {
    const got = ofLegs([{ target: STD, role: "supports", target_portion: p }], [STD]);
    if (isPortionPath(p)) assert.deepEqual(got, [], JSON.stringify(p));
    else {
      assert.deepEqual(shape(got), [["C-2.8", null, "the target portion on basis leg 0"]], JSON.stringify(p));
      assert.match(nth(got, 0).message, new RegExp(`is not a portion path: .* at most ${PORTION_PATH_MAX} characters$`));
    }
  }
  /* the astral case is where a copy counting UTF-16 units would part from standards: 200 scrolls are 400 units */
  assert.equal(isPortionPath("\u{1F4DC}".repeat(PORTION_PATH_MAX)), true);
  for (const p of [undefined, null, ""]) assert.deepEqual(ofLegs([frontMap({ target: STD, role: "supports", target_portion: p })], [STD]), []);
});

/* ---- R15: the occurrence key is duties' form ---- */

test("R15 the occurrence key form is duties' own (its R24), imported and not held: this module's OCCURRENCE_KEY_RE is the very value duties' vocab.mjs and its index.mjs export (===), frozen, so no copy exists to drift (N675, K1799)", () => {
  assert.equal(IG.OCCURRENCE_KEY_RE, VOCAB_OCCURRENCE_KEY_RE);
  assert.equal(IG.OCCURRENCE_KEY_RE, OCCURRENCE_KEY_RE);
  assert.ok(Object.isFrozen(IG.OCCURRENCE_KEY_RE));
});

test("R15 R9 loading this module loads nothing of the record from duties: of duties' files only vocab.mjs is resolved, and no store, record-core or duties/index.mjs file, so the case checker that bundles this grammar carries no store code (K1799)", () => {
  /* a fresh process, so every module this face loads is resolved again and seen */
  const probe = `import { registerHooks } from "node:module"; const seen = [];
    registerHooks({ resolve(s, c, next) { const r = next(s, c); seen.push(r.url); return r; } });
    await import(${JSON.stringify(new URL("../../../src/inquiry-grammar/index.mjs", import.meta.url).href)});
    process.stdout.write(seen.join("\\n"));`;
  /** The URLs a probe resolved, as it wrote them: one a line. @param {string} out */
  const urlsOf = (out) => out.split("\n");
  const seen = urlsOf(execFileSync(process.execPath, ["--input-type=module", "-e", probe], { encoding: "utf8" }))
    .map((u) => u.replace(/^.*\/src\//, ""));
  assert.ok(seen.includes("inquiry-grammar/grammar.mjs"), "the probe saw the module load");
  assert.deepEqual([...new Set(seen.filter((u) => u.startsWith("duties/")))], ["duties/vocab.mjs"]);
  for (const u of seen) assert.ok(!/^(record-core|store|duties\/index)/.test(u) && !/store\.mjs$/.test(u), u);
  /* negative control: duties' index face does load the record */
  const viaIndex = probe.replace(/inquiry-grammar\/index\.mjs/, "duties/index.mjs");
  const loaded = urlsOf(execFileSync(process.execPath, ["--input-type=module", "-e", viaIndex], { encoding: "utf8" }));
  assert.ok(loaded.some((u) => /\/src\/(record-core|store)/.test(u) || /store\.mjs$/.test(u)), "duties/index.mjs loads record code");
});

test("R15 an occurrence ref spells and parses exactly when duties.OCCURRENCE_KEY_RE (its R24) admits the key: occurrenceRef, parseOccurrenceRef, OCCURRENCE_REF_RE and the leg arm (over the trimmed ref) agree with it on every key tried", () => {
  const keys = [KEY, `OCC-${"a".repeat(32)}`, `OCC-${"a".repeat(31)}`, `OCC-${"a".repeat(33)}`, KEY.toUpperCase(), `occ-${"a".repeat(32)}`,
    `OCC-${"g".repeat(32)}`, `OCC-${"a".repeat(32)}\n`, ` ${KEY}`, `OCC${"a".repeat(32)}`, "OCC-", "", `OCC-${"0".repeat(32)}/x`];
  let admitted = 0;
  for (const k of keys) {
    const ok = OCCURRENCE_KEY_RE.test(k);
    admitted += ok ? 1 : 0;
    const s = `occurrence:${DUT}/${k}`;
    assert.equal(occurrenceRef(DUT, k), ok ? s : null, JSON.stringify(k));
    assert.deepEqual(parseOccurrenceRef(s), ok ? { duty: DUT, key: k } : null, JSON.stringify(k));
    assert.equal(OCCURRENCE_REF_RE.test(s), ok, JSON.stringify(k));
    /* the leg arm reads its target trimmed (R15), so it agrees with the pattern over the trimmed ref */
    assert.equal(run((f) => occurrenceLegFindings("x", { target: s }, f)).answer, OCCURRENCE_REF_RE.test(s.trim()), JSON.stringify(k));
  }
  assert.equal(admitted, 2, "the corpus holds keys on both sides");
});

/* ---- R17: a derived connection ---- */

test("R17 DERIVED_CONNECTION_ID_RE is 64 lowercase hex digits, the form connection-grammar's derivedId answers; DERIVATION_FIELDS are the five derivation_* fields in derivedId's order", () => {
  assert.ok(DERIVED_CONNECTION_ID_RE.test(DER));
  for (const five of [FIVE, { ...FIVE, method: "other" }, { kind: "k", from: "a", to: "b", as_of: "c", method: "d" }])
    assert.ok(DERIVED_CONNECTION_ID_RE.test(derivedId(five)));
  for (const no of [DER.toUpperCase(), DER.slice(1), `${DER}0`, ` ${DER}`, `${DER} `, "g".repeat(64), INFO, ""])
    assert.ok(!DERIVED_CONNECTION_ID_RE.test(no), no);
  assert.deepEqual([...DERIVATION_FIELDS], ["derivation_kind", "derivation_from", "derivation_to", "derivation_as_of", "derivation_method"]);
  assert.ok(Object.isFrozen(DERIVATION_FIELDS));
});

test("R17 R16 derivedConnectionLegFindings: a leg on a derived connection whose target is derivedId of its five fields is clean; each missing or empty derivation field, a target not equal to the id, a grade field, a content id, an extent or an extent capture is one C-2.8 DERIVED_LEG_MALFORMED error naming the field; the answer is true", () => {
  /** @param {Fields} over @param {readonly string[]} [drop] */
  const judgeLeg = (over, drop = []) => {
    const leg = merge(LEG, over);
    for (const k of drop) delete leg[k];
    const r = run((f) => derivedConnectionLegFindings("basis leg 3", frontMap(leg), f));
    assert.equal(r.answer, true);
    return plain(r.findings);
  };
  assert.deepEqual(judgeLeg({}), []);
  assert.deepEqual(judgeLeg({ grade: null, grade_axis: "", grade_source: undefined, content_id: "", extent_capture: null, note: "n" }), []);
  /* each derivation field: absent, empty, blank, not a string */
  /** @type {(FrontValue | undefined)[]} */
  const bads = [undefined, "", "  ", 7, null, ["x"]];
  for (const k of DERIVATION_FIELDS) for (const bad of bads) {
    const got = bad === undefined ? judgeLeg({}, [k]) : judgeLeg({ [k]: bad });
    assert.deepEqual(got.map((x) => [x.check, x.severity, x.code]), [["C-2.8", "error", "DERIVED_LEG_MALFORMED"]], `${k} ${JSON.stringify(bad)}`);
    const first = nth(got, 0);
    assert.ok(first.message.startsWith(`the ${k.replace(/_/g, " ")} on basis leg 3 is missing or empty`), first.message);
    assert.equal(repairsOf(first).length, 1);
  }
  /* all five gone: five departures in the fields' order, and the id is not asked */
  assert.deepEqual(judgeLeg({}, DERIVATION_FIELDS).map((x) => fieldKey(x.message)), DERIVATION_FIELDS.map((k) => `the ${k.replace(/_/g, " ")} on basis leg 3`));
  /* each field changed: the target no longer is its id, one departure naming the id the fields give */
  /** @type {["kind", "from", "to", "as_of", "method"]} */
  const keys = ["kind", "from", "to", "as_of", "method"];
  for (const k of keys) {
    const changed = { ...FIVE };
    changed[k] = `${FIVE[k]}x`;
    const got = judgeLeg(merge(fields(changed)));
    assert.deepEqual(shape(got), [["C-2.8", "DERIVED_LEG_MALFORMED", "the target on basis leg 3"]], k);
    const first = nth(got, 0);
    assert.ok(first.message.includes(`(${derivedId(changed)})`), first.message);
    assert.equal(repairsOf(first).length, 2);
    assert.deepEqual(judgeLeg(merge({ target: derivedId(changed) }, fields(changed))), [], `${k}: the matching id is clean`);
  }
  /* the fields are compared as stated, not trimmed: a padded value is a different derivation */
  assert.deepEqual(shape(judgeLeg({ derivation_kind: ` ${FIVE.kind}` })), [["C-2.8", "DERIVED_LEG_MALFORMED", "the target on basis leg 3"]]);
  /** @type {[Fields, string][]} */
  const departures = [[{ grade: "B" }, ".grade"], [{ grade_axis: "connection" }, ".grade_axis"], [{ grade_source: "resolution" }, ".grade_source"],
                               [{ grade: 0 }, ".grade"], [{ content_id: "a".repeat(64) }, ".content_id"], [{ extent_kind: "pdf-page" }, " names an extent"],
                               [{ extent_page: 3 }, " names an extent"], [{ extent_capture: "b".repeat(64) }, ".extent_capture"]];
  for (const [over, field] of departures) {
    const got = judgeLeg(over);
    assert.deepEqual(got.map((x) => [x.check, x.severity, x.code]), [["C-2.8", "error", "DERIVED_LEG_MALFORMED"]], JSON.stringify(over));
    const first = nth(got, 0);
    assert.ok(first.message.startsWith((field.startsWith(" ") ? `basis leg 3${field}` : `the ${field.slice(1).replace(/_/g, " ")} on basis leg 3`)), first.message);
  }
  const all = judgeLeg({ derivation_to: "", grade: "A", grade_axis: "capture", grade_source: "capture", content_id: "c".repeat(64),
                         extent_kind: "pdf-page", extent_page: 1, extent_capture: "d".repeat(64) });
  assert.deepEqual(all.map((x) => fieldKey(x.message)), ["the derivation to on basis leg 3", "the grade on basis leg 3", "the grade axis on basis leg 3",
    "the grade source on basis leg 3", "the content id on basis leg 3", "basis leg 3", "the extent capture on basis leg 3"]);
  const rows = new Map(Object.entries(INQUIRY_GRAMMAR_CHECKS));
  assert.ok(all.every((x) => x.check === rows.get(x.code ?? "")?.check));
  /* any other leg: nothing, and false */
  /** @type {(FrontValue | undefined)[]} */
  const others = [{ target: INFO }, { target: CALC }, { target: OCC }, merge({ target: DER.toUpperCase() }, fields()), { target: ` ${DER}` },
                  { content_id: DER }, fields(), {}, null, DER, 5];
  for (const leg of others)
    assert.deepEqual(run((f) => derivedConnectionLegFindings("x", leg, f)), { findings: [], answer: false }, JSON.stringify(leg));
});

test("R17 in checkInquiryBasis a derived-connection leg is admitted in place of the target arm, no longer refused as an unknown target: not a reference (no C-6.3), role, note and grounds as any leg, lead and theme first, the grade arms silent and no registry asked", () => {
  for (const [v, [pub, earned]] of Object.entries(REGISTRY_VARIANTS)) {
    assert.deepEqual(ofLegs([LEG, { target: INFO, role: "supports" }], [INFO], pub, earned), [], v);
    /* malformed, under every variant: only its own departures, never an earned or inherited complaint */
    assert.deepEqual(shape(ofLegs([merge(LEG, { grade: "B", grade_axis: "connection", grade_source: "resolution" })], [], pub, earned)), [
      ["C-2.8", "DERIVED_LEG_MALFORMED", "the grade on basis leg 0"], ["C-2.8", "DERIVED_LEG_MALFORMED", "the grade axis on basis leg 0"],
      ["C-2.8", "DERIVED_LEG_MALFORMED", "the grade source on basis leg 0"]], v);
  }
  assert.deepEqual(shape(ofLegs([merge(LEG, { role: "maybe", note: 5 })], [])), [["C-2.8", null, "the role of basis leg 0"], ["C-2.8", null, "the note on basis leg 0"]]);
  assert.deepEqual(shape(ofLegs([merge(LEG, { content_id: "LEAD-2026-0101-abc" })], [])), [["C-54.1", "LEAD_NOT_EVIDENCE", "the content id on basis leg 0"]]);
  assert.deepEqual(ofLegs([merge(LEG, { theme: "x" })], []).map((x) => x.check), ["C-81.1"]);
  const AT = "2026-07-01T00:00:00Z";
  assert.deepEqual(ofLegs([merge(LEG, { ground: "a" })], [], PUBLISHED, EARNED, { grounds: [{ ground: "a", asserted_by: "member:a", at: AT }] }), []);
  assert.match(nth(ofLegs([merge(LEG, { ground: "a" })], []), 0).message, /names a ground, but there is no grounds section/);
  /* negative control: a near miss is no derived connection, and the target arm answers as it always did */
  for (const t of [DER.toUpperCase(), DER.slice(1), ` ${DER}`])
    assert.deepEqual(shape(ofLegs([merge(LEG, { target: t })], [])), [["C-2.8", null, "basis leg 0"]], t);
});

test("R17 R13 R15 through this module's three slot arms (INQUIRY_GRAMMARS): a concluded inquiry resting on a derived connection, a standard and an occurrence has no finding; a malformed derived leg answers exactly its code", () => {
  /** @param {FrontList} basis @param {string[]} references @returns {FrontMap} */
  const doc = (basis, references) => ({ object_type: "inquiry", current_state: "concluded", conclusion: "it is", falsifier: "a ledger",
    surfaced_by: "human", recheck_triggers: [{ text: "x", description: "y", date: "2026-10-06" }],
    references: references.map(/** @param {string} target @returns {FrontValue} */ (target) => ({ target, rel: "cites", status: "confirmed" })), basis });
  /** @param {FrontMap} fm */
  const mine = (fm) => shape(plain(run((f) => { for (const g of INQUIRY_GRAMMARS) g.arm({ fm, publishedRegistry: PUBLISHED, earnedRegistry: EARNED }, f); }).findings));
  assert.deepEqual(mine(doc([LEG, { target: STD, role: "supports", target_portion: "s. 3" }, { target: OCC, role: "cuts_against" }], [STD])), []);
  assert.deepEqual(mine(doc([merge(LEG, { derivation_method: "line-walk/2" }), { target: STD, role: "supports" }], [STD])),
    [["C-2.8", "DERIVED_LEG_MALFORMED", "the target on basis leg 0"]]);
});

/* ---- R16: the row, and nothing else moved ---- */

test("R16 DERIVED_LEG_MALFORMED: {check: C-2.8, where, translation}, the where naming the one site that mints it, the translation member text naming no place", () => {
  const row = INQUIRY_GRAMMAR_CHECKS.DERIVED_LEG_MALFORMED;
  assert.deepEqual(Object.keys(row), ["check", "where", "translation"]);
  assert.equal(row.check, "C-2.8");
  assert.equal(row.where, "src/inquiry-grammar/grammar.mjs derivedLegRefusal > is-derived-leg-form");
  assert.ok(row.translation.length > 80 && /Nothing was written\.$/.test(row.translation));
  assert.ok(!/\b(oakland|alameda|berkeley|california|san francisco|bay area|sacramento|los angeles|new york)\b/i.test(row.translation));
});

test("R16 every other finding is unchanged for a document holding no new leg kind: every leg case under every registry variant answers the catalogue's findings, in content and order", () => {
  for (const [name, legs] of Object.entries(LEG_CASES)) for (const [v, [pub, earned]] of Object.entries(REGISTRY_VARIANTS)) {
    assert.deepEqual(plain(run((f) => checkInquiryBasis(legFm(name, legs), f, pub, earned)).findings), recorded(recorded(GOLDEN.legs[name], name)[v], `${name} (${v})`), `${name} (${v})`);
  }
});

test("R17 R9 the derived arm is pure: the same leg gives the same findings, nothing handed in is changed, no clock or network is read, and nothing throws", (t) => {
  t.mock.method(Date, "now", () => { throw new Error("the clock was read"); });
  t.mock.method(globalThis, "fetch", () => { throw new Error("the network was used"); });
  try {
    /** @template T @param {T} o @returns {T} */
    const freeze = (o) => { if (isMembers(o)) { for (const v of Object.values(o)) freeze(v); Object.freeze(o); } return o; };
    /** @type {FrontMap} */
    const fm = { object_type: "inquiry", references: [], basis: [LEG, merge(LEG, { derivation_as_of: "2026-10-02", grade: "B" })] };
    freeze(fm);
    const a = plain(run((f) => checkInquiryBasis(fm, f, PUBLISHED, EARNED)).findings);
    assert.deepEqual(a, plain(run((f) => checkInquiryBasis(fm, f, PUBLISHED, EARNED)).findings));
    assert.deepEqual(shape(a), [["C-2.8", "DERIVED_LEG_MALFORMED", "the target on basis leg 1"], ["C-2.8", "DERIVED_LEG_MALFORMED", "the grade on basis leg 1"]]);
    /** @type {unknown[]} */
    const weirds = [undefined, null, 0, "x", Symbol.iterator, () => 1, { target: Symbol.iterator },
                    { target: DER, derivation_kind: Symbol.iterator }, { target: DER, ...fields(), derivation_to: { toString: () => "x" } }];
    for (const weird of weirds)
      assert.doesNotThrow(() => derivedConnectionLegFindings("x", weird, []));
  } finally { t.mock.restoreAll(); }
});
