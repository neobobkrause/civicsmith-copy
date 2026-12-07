/* basis-versions R48 (D59; T41-19): a project's conclusion may carry `bias_applied` in inquiry-grammar R18's shape with a
   conclusion's own effects (`inference_refused`, `scrutiny_raised`), recorded with the conclusion and read back by
   `conclusionRecordOf`; each statement is asked of bias's `statementInForce` (its R49) at the project's scope, the acting
   member as viewer, and one not in force (false or null) is refused through inquiry's `biasNotInForce` (its R61) with
   nothing written. bias's answer is a provider the test controls (as the fixture's inquiry provider), recording each
   call; the last test drives the factory's own wiring to the real bias on the same host. Every refusal has a negative
   control (K874). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, block, version, merge, V } from "./fixture.mjs";
import { basisVersionsOps, CONCLUSION_BIAS_EFFECTS } from "../../../src/basis-versions/index.mjs";
import { CONCLUDE_ACT_CHECKS } from "../../../src/basis-versions/checks.mjs";
import { readBiasApplied } from "../../../src/inquiry-grammar/index.mjs";
import { biasNotInForce } from "../../../src/inquiry/index.mjs";
import { biasOf } from "../../../src/bias/index.mjs";
/** @import { ConcludeArgs, ConcludeAnswer } from "../../../src/basis-versions/conclude.mjs" */
/** @import { ConclusionRecordEntry, BasisVersionsAnswer, BasisVersionsRefusal } from "../../../src/basis-versions/index.mjs" */
/** @import { StatementInForce, StatementInForceArgs, ScopeType, BiasHost } from "../../../src/bias/index.mjs" */
/** @import { World, BlockRow } from "./fixture.mjs" */

/** Each statement id's in_force answer. @typedef {{[statement: string]: boolean | null}} Lens */
/** bias R49 as the test controls it: its lens, the calls it was asked, and its answer.
 *  @typedef {{lens: Lens, calls: StatementInForceArgs[], statementInForce: (args?: StatementInForceArgs) => StatementInForce}} TestBias */
/** A value's members, read member by member. @typedef {{readonly [field: string]: unknown}} Fields */
/** What a primitive names of the members read here: none. @type {Fields} */
const NONE = {};
/** @param {unknown} v @returns {v is readonly unknown[]} */
const isList = (v) => Array.isArray(v);
/** @param {unknown} v @returns {v is Fields} */
const isFields = (v) => typeof v === "object" && v !== null;
/** A value that is there; a missing one fails the test here, as reading its member would.
 *  @template T @param {T | null | undefined} v @returns {T} */
const present = (v) => {
  if (v === null || v === undefined) throw new TypeError(`Cannot read properties of ${v}`);
  return v;
};
/** A value read member by member, as JavaScript reads one: null or undefined fails the test here; a primitive names
 *  none of the members read here. @param {unknown} v @returns {Fields} */
const fieldsOf = (v) => (isFields(v) ? v : (present(v), NONE));
/** A list to walk; anything else fails the test here, as calling a list's method on it would.
 *  @param {unknown} v @returns {readonly unknown[]} */
const listOf = (v) => {
  if (!isList(v)) throw new TypeError("is not a function");
  return v;
};
/** The `i`th item of a list; a missing one fails the test here, as reading its member would.
 *  @template T @param {readonly T[]} list @param {number} i @returns {T} */
const at = (list, i) => present(list[i]);
/** A sentence `assert.match` reads; any other value fails the test here, as `assert.match` would.
 *  @param {unknown} v @returns {string} */
const textOf = (v) => {
  if (typeof v !== "string") throw new TypeError('The "string" argument must be of type string');
  return v;
};
/** A member a conclusion's answer names, as reading it answers (undefined where it names none).
 *  @param {ConcludeAnswer} r
 *  @param {"bias_applied" | "bias_lens_sha" | "reason" | "code" | "check" | "translation" | "detail" | "statement"
 *          | "in_force" | "findings"} k
 *  @returns {unknown} */
const said = (r, k) => {
  switch (k) {
    case "bias_applied": return "bias_applied" in r ? r.bias_applied : undefined;
    case "bias_lens_sha": return "bias_lens_sha" in r ? r.bias_lens_sha : undefined;
    case "reason": return "reason" in r ? r.reason : undefined;
    case "code": return "code" in r ? r.code : undefined;
    case "check": return "check" in r ? r.check : undefined;
    case "translation": return "translation" in r ? r.translation : undefined;
    case "detail": return "detail" in r ? r.detail : undefined;
    case "statement": return "statement" in r ? r.statement : undefined;
    case "in_force": return "in_force" in r ? r.in_force : undefined;
    case "findings": return "findings" in r ? r.findings : undefined;
  }
};
/** The bias applications a record's entry names, as reading them answers (a withdrawal names none).
 *  @param {ConclusionRecordEntry} e @returns {unknown} */
const appliedOf = (e) => ("bias_applied" in e ? e.bias_applied : undefined);
/** The lens SHA a record's entry names, as reading it answers. @param {ConclusionRecordEntry} e @returns {unknown} */
const lensShaOf = (e) => ("bias_lens_sha" in e ? e.bias_lens_sha : undefined);
/** `op=basisversions`' answer; a refusal holds no conclusion history to read, and fails the test here.
 *  @param {BasisVersionsAnswer | BasisVersionsRefusal} a @returns {BasisVersionsAnswer} */
const answered = (a) => {
  if (!a.ok) throw new TypeError("Cannot read properties of undefined (reading '0')");
  return a;
};
/** @param {unknown} v @returns {v is {type: ScopeType, id: string}} */
const isScope = (v) => isFields(v) && (v.type === "instance" || v.type === "project") && typeof v.id === "string";

const DOC = "INFO-2026-0001-ledger", Q = "INQ-2026-0001-transfers", T = "2026-09-27T00:00:00Z";
const RUTH = "member:ruth", CLAIM = "The transfer bypassed the council vote.";
/** @type {BlockRow} */
const ACC = { state: "accepted", state_by: RUTH, state_at: T, state_reason: "", claim: CLAIM };
const SHA = "f".repeat(64);
const STANDS = ["current_versions:", `  - inquiry: "${Q}"`, `    version: "first"`, `    at: "${T}"`, `    by: "${RUTH}"`];

/* bias R49 as the test controls it: `lens` maps a statement id to its in_force answer (absent: false) */
/** @returns {TestBias} */
function biasProvider() {
  /** @type {TestBias} */
  const p = { lens: {}, calls: [], statementInForce: (args) => {
    const a = present(args);
    p.calls.push(a);
    /* basis-versions asks by a statement id, at a project's scope (bias R49's own arguments) */
    const statement = a.statement, scope = a.scope;
    if (typeof statement !== "string") throw new TypeError("bias R49 is asked of a statement by its id");
    if (!isScope(scope)) throw new TypeError("bias R49 is asked at a lens's scope");
    const inForce = Object.hasOwn(p.lens, statement) ? p.lens[statement] ?? null : false;
    return { ok: true, statement, scope, in_force: inForce, kind: inForce ? "inference" : null,
             text: inForce ? "a statement" : null, bundle_id: null, level: inForce ? "project" : null, locked: false,
             statements_sha: SHA, stated: "" };
  } };
  return p;
}

/** @param {TestBias | null} bias @returns {{w: World, P: string, P2: string}} */
function setupWith(bias) {
  const w = world({ bias });
  w.doc(DOC);
  w.member("ruth");
  const q = w.inquiry(Q, block(merge(version("first", [DOC], ACC), { basis: [{ target: DOC, role: "supports" }], refs: [DOC] })),
                      { author: RUTH });
  assert.equal(q.ok, true, JSON.stringify(q).slice(0, 300));
  const P = w.project("Oversight", "ruth", [Q], { extra: STANDS });
  const P2 = w.project("Budget", "ruth", [Q], { extra: STANDS });
  return { w, P, P2 };
}
/** @returns {{w: World, bias: TestBias, P: string, P2: string}} */
function setup() {
  const bias = biasProvider();
  return { ...setupWith(bias), bias };
}
/** @param {World} w @param {ConcludeArgs} o @returns {ConcludeAnswer} */
const conclude = (w, o) => w.bv.conclude({ target: Q, falsifier: "a recorded council vote", author: RUTH, viewer: V("ruth"),
                                           identity: RUTH, ...o });
const BOTH = [{ statement: "p1", effect: "inference_refused" }, { statement: "s3", effect: "scrutiny_raised" }];

test("R48: a project's conclusion records bias_applied (both conclusion effects), each statement asked of bias R49 at the project's scope as the acting member; conclusionRecordOf and op=basisversions read it back with the lens checked; the question's bytes do not move; a conclusion with none reads [] (control)", () => {
  const { w, bias, P, P2 } = setup();
  bias.lens = { p1: true, s3: true };
  const qSha = w.sha(Q), qText = w.text(Q);
  const r = conclude(w, { project: P, biasApplied: BOTH });
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 300));
  assert.deepEqual([said(r, "bias_applied"), said(r, "bias_lens_sha")], [BOTH, SHA]);
  assert.deepEqual(bias.calls, BOTH.map((e) => ({ statement: e.statement, scope: { type: "project", id: P }, viewer: V("ruth") })),
    "each statement asked once, at the project's scope, the acting member as viewer");
  /* written in inquiry-grammar R18's one encoding (K2479): its reader reads the row back as the list */
  const row = present(w.text(P)).split("\n").slice(present(w.text(P)).split("\n").indexOf("conclusions:") + 1);
  const keys = Object.fromEntries(row.filter((l) => /^    bias_/.test(l))
    .map((l) => { const m = present(/^    (\w+): "(.*)"$/.exec(l)); return [present(m[1]), present(m[2])]; }));
  assert.deepEqual(keys, { bias_1_statement: "p1", bias_1_effect: "inference_refused", bias_2_statement: "s3",
                           bias_2_effect: "scrutiny_raised", bias_statements_sha: SHA });
  assert.deepEqual(readBiasApplied(keys), BOTH);
  const rec = w.bv.conclusionRecordOf(P, Q, V("ruth"));
  const stance = present(rec.stance);
  assert.deepEqual([rec.history.length, stance.act, appliedOf(stance), lensShaOf(stance)],
    [1, "concluded", BOTH, SHA], "recorded with the conclusion and read back, in order");
  assert.deepEqual(present(w.bv.conclusionOf(P, Q, V("ruth"))).bias_applied, BOTH);
  assert.deepEqual(appliedOf(at(present(answered(w.bv.basisVersions({ id: Q, project: P, viewer: V("ruth") })).conclusion_history), 0)), BOTH);
  assert.ok(present(w.text(P)).includes("Bias applied: p1 (inference_refused); s3 (scrutiny_raised)"), "the Session Log names them");
  assert.deepEqual([w.sha(Q), w.text(Q)], [qSha, qText], "the question's bytes do not move");
  /* control: a conclusion with no bias applications asks bias nothing and reads an empty list */
  bias.calls.length = 0;
  const c = conclude(w, { project: P2 });
  assert.deepEqual([c.ok, said(c, "bias_applied"), said(c, "bias_lens_sha"), bias.calls.length], [true, [], null, 0]);
  const rc = present(w.bv.conclusionRecordOf(P2, Q, V("ruth")).stance);
  assert.deepEqual([appliedOf(rc), lensShaOf(rc)], [[], null]);
  assert.equal(present(w.text(P2)).includes("bias_"), false);
  /* a withdrawal and a re-conclusion keep the earlier row's applications readable (append-only, R32) */
  assert.equal(w.bv.conclude({ withdraw: true, target: Q, project: P, reason: "we got it wrong", author: RUTH,
                               viewer: V("ruth"), identity: RUTH }).ok, true);
  const h = w.bv.conclusionRecordOf(P, Q, V("ruth")).history;
  assert.deepEqual([h.length, appliedOf(at(h, 0)), at(h, 1).act, "bias_applied" in at(h, 1)], [2, BOTH, "withdrawn", false]);
});

test("R48: a statement not in force (false) or undetermined (null) is refused BIAS_APPLICATION_NOT_IN_FORCE through inquiry's biasNotInForce, naming the statement, and nothing is written — one bad statement refuses the whole list; the same list in force is recorded (control)", () => {
  const { w, bias, P } = setup();
  /** @type {[string, Lens, string][]} */
  const lenses = [["not in force", { p1: true, s3: false }, "s3"], ["undetermined", { p1: null, s3: true }, "p1"],
                  ["never held", { p1: true }, "s3"]];
  for (const [label, lens, bad] of lenses) {
    bias.lens = lens;
    const before = [w.sha(P), w.sha(Q)];
    const r = conclude(w, { project: P, biasApplied: BOTH });
    assert.deepEqual([r.ok, said(r, "reason"), said(r, "code"), said(r, "statement"), r.project, r.target], [false, "BIAS_APPLICATION_NOT_IN_FORCE",
      "BIAS_APPLICATION_NOT_IN_FORCE", bad, P, Q], label);
    assert.equal(said(r, "in_force"), Object.hasOwn(lens, bad) ? lens[bad] : false, label);
    /* inquiry R61's one spelling, carried whole as the refusal's finding */
    assert.deepEqual(said(r, "findings"), [biasNotInForce({ statement: bad, where: `the conclusion of ${P} on ${Q}`, inForce: /** @type {boolean | null} */ (said(r, "in_force")), /* inquiry R61 states its in-force reading so */
                                                   scope: { type: "project", id: P } })], label);
    const first = fieldsOf(at(listOf(said(r, "findings")), 0));
    assert.deepEqual([said(r, "check"), said(r, "translation"), said(r, "detail")], [first.check, first.translation, first.detail], label);
    assert.deepEqual([w.sha(P), w.sha(Q)], before, `${label}: nothing written`);
    assert.deepEqual(w.bv.conclusionRecordOf(P, Q, V("ruth")).history, [], `${label}: no conclusion recorded`);
  }
  bias.lens = { p1: true, s3: true };
  const ok = conclude(w, { project: P, biasApplied: BOTH });
  assert.deepEqual([ok.ok, said(ok, "bias_applied")], [true, BOTH], "control: in force, recorded");
});

test("R48: a malformed bias_applied is refused BAD_BIAS_APPLIED before bias is asked and writes nothing — not a list, not JSON, an unknown field or a leg's from/to, an empty, unholdable or overlong statement, a leg's effect, a repeat, too many, or any at all without a project; a well-formed list is recorded (control)", () => {
  const { w, bias, P } = setup();
  bias.lens = { p1: true, s3: true };
  const many = Array.from({ length: 33 }, (_, i) => ({ statement: `s${i}`, effect: "scrutiny_raised" }));
  /** @type {[string, unknown][]} */
  const cases = [
    ["not a list", { statement: "p1", effect: "inference_refused" }],
    ["not JSON", "[{statement: p1}"],
    ["an entry not an object", ["p1"]],
    ["an unknown field", [{ statement: "p1", effect: "inference_refused", why: "x" }]],
    ["a leg's from and to", [{ statement: "p1", effect: "inference_refused", from: "A", to: "B" }]],
    ["no statement", [{ effect: "inference_refused" }]],
    ["an empty statement", [{ statement: "  ", effect: "inference_refused" }]],
    ["a statement with a quote", [{ statement: 'p"1', effect: "inference_refused" }]],
    ["a statement with a comment mark", [{ statement: "p#1", effect: "inference_refused" }]],
    ["a statement with an apostrophe", [{ statement: "p'1", effect: "inference_refused" }]],
    ["an overlong statement", [{ statement: "p".repeat(201), effect: "inference_refused" }]],
    ["a leg's effect grade_lowered", [{ statement: "p1", effect: "grade_lowered" }]],
    ["a leg's effect leg_excluded", [{ statement: "p1", effect: "leg_excluded" }]],
    ["no effect", [{ statement: "p1" }]],
    ["a repeat", [BOTH[0], BOTH[0]]],
    ["too many", many],
  ];
  const before = [w.sha(P), w.sha(Q)];
  for (const [label, biasApplied] of cases) {
    const r = conclude(w, { project: P, biasApplied });
    assert.deepEqual([r.ok, said(r, "reason"), said(r, "code"), said(r, "check"), said(r, "translation"), typeof said(r, "detail")],
      [false, "BAD_BIAS_APPLIED", "BAD_BIAS_APPLIED", "C-25.35", CONCLUDE_ACT_CHECKS.BAD_BIAS_APPLIED.translation, "string"], label);
    /* past the list's own form, the departures are inquiry-grammar R18's shape check's, under this module's C-25.35 */
    if (Array.isArray(biasApplied))
      assert.ok(listOf(said(r, "findings")).length > 0 && listOf(said(r, "findings")).every((f) => fieldsOf(f).check === "C-25.35" && fieldsOf(f).code === "BIAS_APPLICATION_MALFORMED"),
        `${label}: ${JSON.stringify(said(r, "findings")).slice(0, 200)}`);
  }
  assert.deepEqual([...CONCLUSION_BIAS_EFFECTS], ["inference_refused", "scrutiny_raised"]);
  /* without a project: refused, even where every statement would be in force */
  const np = w.bv.conclude({ target: Q, conclusion: "It was bypassed.", falsifier: "a vote", version: "first",
                             biasApplied: BOTH, author: RUTH, viewer: V("ruth") });
  assert.deepEqual([np.ok, said(np, "reason")], [false, "BAD_BIAS_APPLIED"]);
  assert.match(textOf(said(np, "detail")), /PROJECT's conclusion/);
  assert.equal(bias.calls.length, 0, "bias is never asked about a malformed list");
  assert.deepEqual([w.sha(P), w.sha(Q)], before, "nothing written");
  /* controls: the same no-project conclusion without bias_applied, and a well-formed list (also as JSON), are recorded */
  const npOk = w.bv.conclude({ target: Q, conclusion: "It was bypassed.", falsifier: "a vote", version: "first",
                               author: RUTH, viewer: V("ruth") });
  assert.equal(npOk.ok, true, JSON.stringify(npOk).slice(0, 300));
  for (const empty of [null, "", []]) assert.equal(conclude(w, { project: P, biasApplied: empty }).ok, true);
  const json = conclude(w, { project: P, biasApplied: JSON.stringify([{ statement: " p1 ", effect: "inference_refused" }]) });
  assert.deepEqual([json.ok, said(json, "bias_applied")], [true, [{ statement: "p1", effect: "inference_refused" }]], "trimmed, as asked");
});

test("R48: op=conclude carries bias_applied from the body (a list) or the query (its JSON), the stamps from the query only", () => {
  const { w, bias, P, P2 } = setup();
  bias.lens = { p1: true, s3: true };
  /** @param {string} [extra] */
  const url = (extra = "") => new URL(`http://x/?op=conclude&target=${Q}&falsifier=a+vote&author=${RUTH}`
    + `&viewer=${encodeURIComponent(V("ruth"))}&identity=${RUTH}${extra}`);
  const viaBody = basisVersionsOps(w.bv, url(`&project=${P}`), { bias_applied: BOTH }).conclude();
  assert.deepEqual([viaBody.ok, said(viaBody, "bias_applied")], [true, BOTH]);
  const viaQuery = basisVersionsOps(w.bv, url(`&project=${P2}&bias_applied=${encodeURIComponent(JSON.stringify([BOTH[1]]))}`),
                                    null).conclude();
  assert.deepEqual([viaQuery.ok, said(viaQuery, "bias_applied")], [true, [BOTH[1]]]);
  assert.deepEqual(appliedOf(present(w.bv.conclusionRecordOf(P2, Q, V("ruth")).stance)), [BOTH[1]]);
  const refused = basisVersionsOps(w.bv, url(`&project=${P}`), { bias_applied: [{ statement: "zz", effect: "scrutiny_raised" }] })
    .conclude();
  assert.deepEqual([refused.ok, said(refused, "reason"), said(refused, "statement")], [false, "BIAS_APPLICATION_NOT_IN_FORCE", "zz"]);
});

test("R48: wired by the factory to the real bias on the same host — with no lens in force a statement is refused and nothing written; a conclusion with none is recorded (control)", () => {
  const { w, P } = setupWith(null);
  /* the fixture's host (its SQL answers record-core's rows) stated as bias's BiasHost, as the fixture states it per provider */
  biasOf(/** @type {BiasHost} */ (w.host), { record: w.record, membership: w.membership, promotion: w.promotion }).migrate();
  const before = w.sha(P);
  const r = conclude(w, { project: P, biasApplied: [BOTH[0]] });
  assert.deepEqual([r.ok, said(r, "reason"), said(r, "statement"), said(r, "in_force")], [false, "BIAS_APPLICATION_NOT_IN_FORCE", "p1", false]);
  assert.equal(w.sha(P), before, "nothing written");
  assert.equal(conclude(w, { project: P }).ok, true);
});
