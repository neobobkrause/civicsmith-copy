/* case-checker: how a case uses the standards it measures against (R21; N648; K1723, K1739), at the interface
   `checkStandardsUse({text, criteria, materials, passages})`. The case document carries `case-grammar`'s `grading_facts:`
   lines (its R17, by its own writer) and `case_conclusions:` rows in the shape the publishing copy writes them. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import * as CC from "../../../src/case-checker/index.mjs";
import * as CG from "../../../src/case-grammar/index.mjs";
import { canonicalJson } from "../../../src/record-grammar/json.mjs";
/** @import { StandardsUse } from "../../../src/case-checker/standards.mjs" */

/** `v`, failing the test where it is null or undefined: where the old code read a member of it and threw a TypeError.
 *  @template T @param {T | null | undefined} v @returns {T} */
const present = (v) => { assert.ok(v !== null && v !== undefined, "a value is present"); return v; };

/** A departure's fields as these tests write them.
 *  @typedef {{field?: string | undefined, standard?: string | undefined, sha?: string | undefined,
 *    content?: string | undefined, finding?: string | undefined, word?: string | undefined}} DepartureFields */
/** A departure as these tests write it: its code and its fields. @typedef {DepartureFields & {code: string}} Departure */
/** A criteria row as these tests write it (`publication` R72's row; `stated` where not held; a test may drop `binds`).
 *  @typedef {{standard: string, portion: string | null, designation: string | null, edition: string | null,
 *    issuer: string | null, citation: string | null, access: string | null | undefined, body: string | null,
 *    binds?: boolean | null, passages: Array<{content: string, text: string}> | null, captures: string[] | null,
 *    label?: string | null, access_words?: string | null, stated?: string}} CriteriaRow */
/** A `materials:` row as these tests write it.
 *  @typedef {{ref: string, kind: string, sha: string, text_sha: string | null, origin: string, archived_copy: string | null,
 *    included: boolean, rests_under: string}} MaterialRow */
/** A signed passage as these tests write it; a test may leave its finding null, empty or unstated.
 *  @typedef {{finding: string | null | undefined, ord: number, content_id: string, capture_sha: string,
 *    extent: {kind: string, page?: number}, chain: null, quoted: string}} PassageRow */
/** A leg of the signed grading facts, as these tests write it (`case-grammar` R17's row).
 *  @typedef {{finding: string, ord: number, target: string, kind: string, role: string, grade: string, grade_axis: string,
 *    grade_source: string, ground: null}} LegRow */
/** What a test changes in the case document.
 *  @typedef {{claims?: {readonly [member: string]: string}, details?: {readonly [member: string]: string}, legs?: LegRow[],
 *    scope?: string, statement?: string, body?: string, members?: string[], subjects?: {readonly [member: string]: string},
 *    subjectsIn?: string}} DocOver */
/** What a test changes in the arguments.
 *  @typedef {{doc?: DocOver, criteria?: CriteriaRow[], materials?: MaterialRow[], passages?: PassageRow[]}} ArgsOver */

/* R26: a departure as the checker answers it: its fields, and `says` beside them (key `refusal.<code>`, vars its fields). */
/** @param {Departure} r @returns {Departure & {says: {key: string, vars: DepartureFields}}} */
const S = (r) => { const { code, ...vars } = r; return { ...r, says: { key: `refusal.${code}`, vars } }; };
/** @param {string} s @returns {string} */
const sha = (s) => createHash("sha256").update(s).digest("hex");
const A = "INQ-2026-0001-response";     // member, measured against a benchmark
const B = "INQ-2026-0002-permits";      // member, measured against a standard that binds the body
const R = "INQ-2026-0003-reached";      // reached from A's chain, not a member
const BENCH = "STD-2026-0001-peer-times";       // a benchmark (binds: false), paywalled
const CODE = "STD-2026-0002-permit-code";       // binds the body, free
const BOOK = "STD-2026-0003-practice-manual";   // a benchmark, free
const BENCH_CAP = sha("the paywalled standard, as a member captured it");
const CODE_CAP = sha("the permit code");
const RELIED = sha("passage relied on"), LOOSE = sha("passage no finding relies on");

/** @param {string} finding @param {number} ord @param {string} target @param {string} [kind] @returns {LegRow} */
const leg = (finding, ord, target, kind = "standard") => ({ finding, ord, target, kind, role: "supports", grade: "B",
  grade_axis: "capture", grade_source: "capture", ground: null });
/* One member's `case_conclusions:` row, field for field as the publishing copy writes it; null for a member with none. */
/** @param {string} m @param {string | null} claim @param {string} [detail] @returns {string[]} */
const conclusionRow = (m, claim, detail = "") => [`  - target: ${m}`, "    relationship: " + (claim === null ? "null" : "project"),
  "    project: " + (claim === null ? "null" : "PROJ-2026-0001-x"), "    version: null", "    claim_state: " + (claim === null ? "null" : "adopted"),
  `    claim: "${claim ?? ""}"`, `    claim_detail: "${detail}"`, '    falsifier: "a later count"', "    falsifier_override_by: null",
  '    falsifier_override_at: ""', "    concluded_by: alice", '    concluded_at: "2026-10-01T00:00:00Z"'];

/** A case document's text: `claims` per member, `legs` the signed grading facts, and the case's own statements.
 *  @param {DocOver} [over] @returns {string} */
function doc({ claims = { [A]: "Responses here were slower than the peer average.", [B]: "The permits violated the code." },
               details = {}, legs = [leg(A, 0, BENCH), leg(A, 1, R, "inquiry"), leg(B, 0, CODE), leg(R, 0, BOOK)],
               scope = "How quickly the office answers, and whether its permits follow the code.",
               statement = "the 2019 permits are not covered", body = "", members = [A, B], subjects = {}, subjectsIn = "case_roles" } = {}) {
  /** @param {string} m @param {string} where @returns {string[]} */
  const subj = (m, where) => (subjectsIn === where && subjects[m] ? [`    subject_entity: ${subjects[m]}`] : []);
  return ["---", "format: bio-case-document/7", "case_id: CASE-2026-0001", "case_edition: 1",
    `case_scope: "${scope}"`, `case_findings: [${members.join(", ")}]`,
    "case_roles:", ...members.flatMap((m) => [`  - target: ${m}`, "    role: load_bearing", `    version_sha: ${sha(m)}`, "    edition: 1", ...subj(m, "case_roles")]),
    "case_conclusions:", ...members.flatMap((m) => [...conclusionRow(m, claims[m] ?? null, details[m]), ...subj(m, "case_conclusions")]),
    ...CG.gradingFactsLines(legs),
    "completeness:", `  statement: "${statement}"`, "  author: alice",
    "---", "", "# Case", "", body, ""].join("\n");
}
/** @returns {[CriteriaRow, CriteriaRow, CriteriaRow]} */
const criteria = () => [
  { standard: BENCH, portion: null, designation: "Peer response times", edition: "2024", issuer: "an association", citation: "PRT 2024",
    access: "paywalled", body: "ENT-2026-0001", binds: false, passages: [{ content: RELIED, text: "within ten days" }], captures: [BENCH_CAP] },
  { standard: CODE, portion: "s. 4", designation: "Permit code", edition: "2023", issuer: "the council", citation: "PC s. 4",
    access: "free", body: "ENT-2026-0001", binds: true, passages: [], captures: [CODE_CAP] },
  { standard: BOOK, portion: null, designation: "Practice manual", edition: "3", issuer: "a profession", citation: "PM 3",
    access: "free", body: "ENT-2026-0001", binds: false, passages: [], captures: [sha("manual")] }];
/** @returns {[MaterialRow, MaterialRow]} */
const materials = () => [
  { ref: "INFO-2026-0001-code", kind: "document", sha: CODE_CAP, text_sha: null, origin: "https://records.example/code", archived_copy: null, included: true, rests_under: "load_bearing" },
  { ref: "INFO-2026-0002-peer", kind: "document", sha: BENCH_CAP, text_sha: null, origin: "an association", archived_copy: null, included: false, rests_under: "load_bearing" }];
/** @returns {[PassageRow]} */
const passages = () => [{ finding: A, ord: 0, content_id: RELIED, capture_sha: BENCH_CAP, extent: { kind: "pdf-page", page: 3 }, chain: null, quoted: "within ten days" }];
/** @param {ArgsOver} [over] */
const args = (over = {}) => ({ text: doc(over.doc), criteria: over.criteria || criteria(), materials: over.materials || materials(), passages: over.passages || passages() });
/** @param {StandardsUse} r */
const codes = (r) => (r.refusals || []).map((x) => x.code);

test("R21: a case that quotes a paywalled standard only where a finding relies on it, carries a free one whole, says 'violated' only against a binding standard and 'slower than' against a benchmark, answers {ok: true}", () => {
  assert.deepEqual(CC.checkStandardsUse(args()), { ok: true });
  assert.deepEqual(CC.STANDARDS_USE_CODES, ["MALFORMED", "COPYRIGHTED_TEXT_CARRIED", "COPYRIGHTED_PASSAGE_UNRELIED", "BENCHMARK_CALLED_NONCONFORMING"]);
});

test("R21: COPYRIGHTED_TEXT_CARRIED names the standard and sha of every material listed included: true that is a capture of a standard whose access is not free (paywalled, reading room or unstated); a free standard, or one not included, is not refused", () => {
  for (const access of ["paywalled", "reading_room", "undetermined", null, undefined]) {
    const c = criteria(); c[0].access = access;
    const m = materials(); m[1].included = true;
    assert.deepEqual(CC.checkStandardsUse(args({ criteria: c, materials: m })),
      { ok: false, refusals: [S({ code: "COPYRIGHTED_TEXT_CARRIED", standard: BENCH, sha: BENCH_CAP })] }, String(access));
  }
  /* the free code travels whole, and the paywalled standard listed not included travels as its fingerprint only */
  assert.deepEqual(CC.checkStandardsUse(args()), { ok: true });
  const freeBench = criteria(); freeBench[0].access = "free";
  const m = materials(); m[1].included = true;
  assert.deepEqual(CC.checkStandardsUse(args({ criteria: freeBench, materials: m })), { ok: true });
  /* the capture is matched by its SHA-256 in any letter case */
  const upper = materials(); upper[1].included = true; upper[1].sha = BENCH_CAP.toUpperCase();
  assert.deepEqual(codes(CC.checkStandardsUse(args({ materials: upper }))), ["COPYRIGHTED_TEXT_CARRIED"]);
});

test("R21 (K1739): COPYRIGHTED_PASSAGE_UNRELIED names each passage of a copyrighted standard's capture that no finding relies on, whether the criteria row quotes it or the case's passages carry it; a relied-on passage and a free standard's passage are not refused", () => {
  /* the criteria row quotes a passage no finding relies on */
  const c = criteria(); present(c[0].passages).push({ content: LOOSE, text: "the whole chapter" });
  assert.deepEqual(CC.checkStandardsUse(args({ criteria: c })),
    { ok: false, refusals: [S({ code: "COPYRIGHTED_PASSAGE_UNRELIED", standard: BENCH, content: LOOSE })] });
  /* the case carries a passage of the capture with no finding relying on it */
  for (const finding of [null, "", undefined]) {
    const p = [...passages(), { finding, ord: 1, content_id: LOOSE, capture_sha: BENCH_CAP, extent: { kind: "pdf-page", page: 4 }, chain: null, quoted: "more" }];
    assert.deepEqual(CC.checkStandardsUse(args({ passages: p })),
      { ok: false, refusals: [S({ code: "COPYRIGHTED_PASSAGE_UNRELIED", standard: BENCH, content: LOOSE })] }, String(finding));
  }
  /* the relied-on passage is fine whichever finding relies on it; with no finding relying on it, it is refused */
  assert.deepEqual(CC.checkStandardsUse(args({ passages: [{ ...passages()[0], finding: B }] })), { ok: true });
  assert.deepEqual(CC.checkStandardsUse(args({ passages: [] })),
    { ok: false, refusals: [S({ code: "COPYRIGHTED_PASSAGE_UNRELIED", standard: BENCH, content: RELIED })] });
  /* a free standard's passages may be quoted freely */
  const free = criteria(); free[1].passages = [{ content: LOOSE, text: "s. 4 in full" }];
  const fp = [...passages(), { finding: null, ord: 2, content_id: sha("other"), capture_sha: CODE_CAP, extent: { kind: "document" }, chain: null, quoted: "all" }];
  assert.deepEqual(CC.checkStandardsUse(args({ criteria: free, passages: fp })), { ok: true });
});

test("R21 (K1723): BENCHMARK_CALLED_NONCONFORMING names the member finding, the benchmark and each word of the list it uses, as whole words in any letter case, in its claim, its claim's detail, or the case's statement", () => {
  for (const word of CC.NONCONFORMING_WORDS) {
    for (const cased of [word, word.toUpperCase(), present(word[0]).toUpperCase() + word.slice(1)]) {
      const r = CC.checkStandardsUse(args({ doc: { claims: { [A]: `Responses were ${cased} against the peer average.`, [B]: "Fine." } } }));
      assert.deepEqual(r, { ok: false, refusals: [S({ code: "BENCHMARK_CALLED_NONCONFORMING", finding: A, standard: BENCH, word })] }, cased);
    }
  }
  assert.deepEqual(CC.NONCONFORMING_WORDS, ["violated", "violates", "violation", "nonconforming", "non-conforming", "nonconformity", "nonconformance"]);
  /** @param {DocOver} over */
  const one = (over) => CC.checkStandardsUse(args({ doc: over }));
  const refusedA = { ok: false, refusals: [S({ code: "BENCHMARK_CALLED_NONCONFORMING", finding: A, standard: BENCH, word: "violation" })] };
  assert.deepEqual(one({ claims: { [A]: "Slower than peers.", [B]: "Fine." }, details: { [A]: "a violation of good practice" } }), refusedA);
  /* the case's statement: its scope and its completeness statement count for every benchmark-only member */
  assert.deepEqual(one({ claims: { [A]: "Slower.", [B]: "Fine." }, scope: "Each violation the office committed." }), refusedA);
  assert.deepEqual(one({ claims: { [A]: "Slower.", [B]: "Fine." }, statement: "the 2019 violation is not covered" }), refusedA);
  /* not whole words: no refusal */
  for (const near of ["violations", "inviolate", "nonviolation", "violatedness", "the_violated"])
    assert.deepEqual(one({ claims: { [A]: `Responses: ${near}.`, [B]: "Fine." } }), { ok: true }, near);
  /* every word it uses is named, in the list's order */
  assert.deepEqual(present(one({ claims: { [A]: "Nonconforming: the office violated it.", [B]: "Fine." } }).refusals).map((x) => x.word), ["violated", "nonconforming"]);
});

test("R21 (K1723): a finding resting on any standard that binds its body, a finding resting on no standard, a reached finding that is not a member, and the body's quoted text are not judged a benchmark's", () => {
  const bad = "The office violated the standard.";
  /* B rests only on the binding code: 'violated' is its to say */
  assert.deepEqual(CC.checkStandardsUse(args({ doc: { claims: { [A]: "Slower.", [B]: bad } } })), { ok: true });
  /* A rests on the benchmark and also on the binding code: not every row is binds: false */
  assert.deepEqual(CC.checkStandardsUse(args({ doc: { claims: { [A]: bad, [B]: "Fine." }, legs: [leg(A, 0, BENCH), leg(A, 1, CODE), leg(B, 0, CODE)] } })), { ok: true });
  /* a binds value that is not false (unknown) is not a benchmark's */
  const unk = criteria(); delete unk[0].binds;
  assert.deepEqual(CC.checkStandardsUse(args({ criteria: unk, doc: { claims: { [A]: bad, [B]: "Fine." } } })), { ok: true });
  /* A rests on no standard at all */
  assert.deepEqual(CC.checkStandardsUse(args({ doc: { claims: { [A]: bad, [B]: "Fine." }, legs: [leg(B, 0, CODE)] } })), { ok: true });
  /* R is reached through A, measured against the manual (a benchmark), but is no member: its rows are not a member's */
  assert.deepEqual(CC.checkStandardsUse(args({ doc: { claims: { [A]: "Slower.", [B]: "Fine." }, legs: [leg(A, 0, CODE), leg(B, 0, CODE), leg(R, 0, BOOK)], scope: bad } })), { ok: true });
  /* the body prints quoted passages, whose own words may say 'violation': it is not read */
  assert.deepEqual(CC.checkStandardsUse(args({ doc: { body: "> A violation of this section is nonconforming." } })), { ok: true });
  /* a member measured against two benchmarks is named once per benchmark */
  const r = CC.checkStandardsUse(args({ doc: { claims: { [A]: bad, [B]: "Fine." }, legs: [leg(A, 0, BENCH), leg(A, 1, BOOK), leg(B, 0, CODE)] } }));
  assert.deepEqual(r.refusals, [S({ code: "BENCHMARK_CALLED_NONCONFORMING", finding: A, standard: BENCH, word: "violated" }),
                                S({ code: "BENCHMARK_CALLED_NONCONFORMING", finding: A, standard: BOOK, word: "violated" })]);
});

test("R21 (K2002): a criteria row is keyed by its body: a member's rows are those of its standards whose body is its subject entity as the document states it, and every row of the standard when it states none", () => {
  /* one benchmark, two bodies: it binds the second, not the first */
  const two = () => { const c = criteria(); c.push({ ...c[0], body: "ENT-2026-0002", binds: true }); return c; };
  /** @type {{readonly [member: string]: string}} */
  const bad = { [A]: "Responses violated the standard.", [B]: "Fine." };
  const refused = { ok: false, refusals: [S({ code: "BENCHMARK_CALLED_NONCONFORMING", finding: A, standard: BENCH, word: "violated" })] };
  for (const subjectsIn of ["case_roles", "case_conclusions"]) {
    assert.deepEqual(CC.checkStandardsUse(args({ criteria: two(), doc: { claims: bad, subjects: { [A]: "ENT-2026-0001" }, subjectsIn } })), refused, subjectsIn);
    assert.deepEqual(CC.checkStandardsUse(args({ criteria: two(), doc: { claims: bad, subjects: { [A]: "ENT-2026-0002" }, subjectsIn } })), { ok: true }, subjectsIn);
  }
  /* the document states no subject: every row of the standard is the member's, and one binds */
  assert.deepEqual(CC.checkStandardsUse(args({ criteria: two(), doc: { claims: bad } })), { ok: true });
  /* only the benchmark row for its body: refused as before */
  assert.deepEqual(CC.checkStandardsUse(args({ doc: { claims: bad, subjects: { [A]: "ENT-2026-0001" } } })), refused);
  /* a subject no row of its standards names leaves it no row, so it is not judged a benchmark's */
  assert.deepEqual(CC.checkStandardsUse(args({ doc: { claims: bad, subjects: { [A]: "ENT-2026-0009" } } })), { ok: true });
});

test("R21: every departure is named, never only the first, in the order the arms are listed and each once", () => {
  const c = criteria(); present(c[0].passages).push({ content: LOOSE, text: "the chapter" });
  const m = materials(); m[1].included = true;
  const r = CC.checkStandardsUse(args({ criteria: c, materials: [...m, m[1]], doc: { claims: { [A]: "It violated the peer average.", [B]: "Fine." } } }));
  assert.deepEqual(r, { ok: false, refusals: [
    S({ code: "COPYRIGHTED_TEXT_CARRIED", standard: BENCH, sha: BENCH_CAP }),
    S({ code: "COPYRIGHTED_PASSAGE_UNRELIED", standard: BENCH, content: LOOSE }),
    S({ code: "BENCHMARK_CALLED_NONCONFORMING", finding: A, standard: BENCH, word: "violated" })] });
});

test("R21: a criteria row stated 'not held' is not judged, by any arm, and is named in unjudged", () => {
  const c = criteria(); c[0].stated = "not held"; present(c[0].passages).push({ content: LOOSE, text: "x" });
  const m = materials(); m[1].included = true;
  const r = CC.checkStandardsUse(args({ criteria: c, materials: m, doc: { claims: { [A]: "It violated the peer average.", [B]: "Fine." } } }));
  assert.deepEqual(r, { ok: true, unjudged: [{ standard: BENCH, portion: null, body: "ENT-2026-0001" }] });
  /* the other rows are still judged beside it */
  const c2 = criteria(); c2[1].stated = "not held"; present(c2[0].passages).push({ content: LOOSE, text: "x" });
  assert.deepEqual(CC.checkStandardsUse(args({ criteria: c2 })),
    { ok: false, refusals: [S({ code: "COPYRIGHTED_PASSAGE_UNRELIED", standard: BENCH, content: LOOSE })], unjudged: [{ standard: CODE, portion: "s. 4", body: "ENT-2026-0001" }] });
  /* a standard no longer held is recorded with every other field null (publication R72): named with a null body */
  const c3 = criteria(); c3[0] = { standard: BENCH, portion: null, designation: null, edition: null, issuer: null, citation: null, access: null,
    body: null, binds: null, passages: null, captures: null, label: null, access_words: null, stated: "not held" };
  assert.deepEqual(CC.checkStandardsUse(args({ criteria: c3, doc: { claims: { [A]: "It violated the peer average.", [B]: "Fine." } } })),
    { ok: true, unjudged: [{ standard: BENCH, portion: null, body: null }] });
});

test("R21: pure: it reads only its arguments and leaves them unchanged, the same arguments give the same answer, and it never throws, malformed arguments naming each field", () => {
  const a = args({ doc: { claims: { [A]: "It violated the peer average.", [B]: "Fine." } } });
  const before = canonicalJson(a);
  const one = CC.checkStandardsUse(a);
  assert.equal(canonicalJson(a), before);
  assert.equal(canonicalJson(CC.checkStandardsUse(structuredClone(a))), canonicalJson(one));
  assert.equal(CC.checkStandardsUse.length <= 1, true);
  /** @param {...string} fields */
  const M = (...fields) => ({ ok: false, refusals: fields.map((field) => (S({ code: "MALFORMED", field }))) });
  for (const bad of [undefined, null, 7, "x", []]) assert.deepEqual(CC.checkStandardsUse(bad), M("arguments"));
  assert.deepEqual(CC.checkStandardsUse({}), M("text", "criteria", "materials", "passages"));
  assert.deepEqual(CC.checkStandardsUse({ ...a, text: 5 }), M("text"));
  assert.deepEqual(CC.checkStandardsUse({ ...a, text: "no front matter" }), M("text"));
  assert.deepEqual(CC.checkStandardsUse({ ...a, criteria: "x", materials: [null], passages: [1] }), M("criteria", "materials[0]", "passages[0]"));
  assert.deepEqual(CC.checkStandardsUse({ ...a, criteria: [{ access: "free" }, { standard: BENCH, captures: "x", passages: 3 }] }),
    M("criteria[0].standard", "criteria[1].captures", "criteria[1].passages"));
  /* a getter that throws is still answered, not thrown */
  const hostile = { get text() { throw new Error("boom"); } };
  assert.deepEqual(CC.checkStandardsUse(hostile), M("arguments"));
});
