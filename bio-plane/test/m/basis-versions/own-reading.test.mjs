/* basis-versions R51 (T50; N1109, N1173; DEC-254): a member's own reading is accepted and concluded on in one act.
   `conclude` takes `reading`, the member's own words, in place of `version`. Each test drives `conclude` and
   `basisVersions` at the interface, over the real record, promotion, content and membership. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, block, version, V, MACHINE } from "./fixture.mjs";
import { word } from "../../../src/setup-words/index.mjs";
import { parseFrontmatter } from "../../../src/record-grammar/index.mjs";
import { citationExtent } from "../../../src/content/index.mjs";
/** @import { BasisVersionsAnswer, PassageLeg, NarrowAnswer } from "../../../src/basis-versions/index.mjs" */
/** @import { ContentRowAnswer } from "../../../src/content/index.mjs" */
/** @import { ConcludeArgs, ConcludeAnswer } from "../../../src/basis-versions/conclude.mjs" */
/** @import { World, WorldOptions, BlockRow, BlockValue, BlockInput, ReadingFacts } from "./fixture.mjs" */
/** @import { FrontMap, FrontValue, FrontList } from "../../../src/record-grammar/frontmatter.mjs" */

/** A leg of the question as a member cites it: its target and its extent fields. @typedef {{target: string, [field: string]: BlockValue}} CitedLeg */

const DOC = "INFO-2026-0001-a", DOC2 = "INFO-2026-0002-b", Q = "INQ-2026-0001-q";
const NOW = "2026-09-28T01:00:00Z", ALICE = "member:alice";
const WORDS = "The council approved the transfer on the third reading.";

const GROUNDS = ["grounds:", `  - ground: "the minutes"`, `    asserted_by: "${ALICE}"`, `    at: "2026-09-27T00:00:00Z"`,
                 `  - ground: "the ledger"`, `    asserted_by: "${ALICE}"`, `    at: "2026-09-27T00:00:00Z"`];

/** A world holding question Q over `legs` (or written as `lines`), alice and bo members.
 *  @param {{lines?: string[] | null, legs?: string[], parts?: boolean, extraWorld?: WorldOptions}} [opts] @returns {World} */
function setup({ lines = null, legs = [DOC, DOC2], parts = false, extraWorld = {} } = {}) {
  const w = world(extraWorld);
  w.doc(DOC); w.doc(DOC2);
  w.member("alice"); w.member("bo");
  const basis = legs.map((t, i) => {
    /** @type {{ground?: string}} the part a leg is in, where the question has parts */
    const part = parts ? { ground: i === 0 ? "the minutes" : "the ledger" } : {};
    return { target: t, role: "supports", ...part };
  });
  const r = w.inquiry(Q, lines ?? [...block({ basis, refs: legs }), ...(parts ? GROUNDS : [])]);
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 400));
  return w;
}
/** @param {World} w @param {string} [owner] @returns {string} */
const project = (w, owner = "alice") => w.project("Team", owner, [Q]);
/** @param {World} w @param {ConcludeArgs} o @returns {ConcludeAnswer} */
const conclude = (w, o) => w.bv.conclude({ target: Q, author: ALICE, viewer: V("alice"), identity: ALICE, ...o });
/** The versions answer; a refusal fails here, where every caller's read of the answer failed before.
 *  @param {World} w @param {{id?: never, viewer?: never, project?: unknown}} [o] @returns {BasisVersionsAnswer} */
const read = (w, o = {}) => {
  const r = w.bv.basisVersions({ id: Q, viewer: V("alice"), ...o });
  if (!r.ok) assert.fail(`not a versions answer: ${JSON.stringify(r)}`);
  return r;
};
/** A held bundle's text; one not held fails here, where every caller's use of it failed before. @param {World} w @param {string} id @returns {string} */
const textOf = (w, id) => {
  const text = w.text(id);
  if (text === null) assert.fail(`${id} is not held`);
  return text;
};
/** A held bundle's front matter; none fails here, where every caller's read of a member of it failed before.
 *  @param {World} w @param {string} id @returns {FrontMap} */
const fmOf = (w, id) => {
  const data = parseFrontmatter(textOf(w, id)).data;
  if (!data) assert.fail(`${id} has no front matter`);
  return data;
};
/** `v[k]` as a property read gives it on front matter: a map's member, nothing on a scalar or a list (no key read here
 *  is one a string or an array carries), and a failure on null or undefined, where the read threw.
 *  @param {FrontValue | undefined} v @param {string} k @returns {FrontValue | undefined} */
const field = (v, k) => {
  if (v === null || v === undefined) assert.fail(`no ${k} on ${v}`);
  return typeof v === "object" && !Array.isArray(v) ? v[k] : undefined;
};
/** A front-matter list, read with `.find`, `.map`, `.length` or `[i]`; anything else fails here, where those reads
 *  threw or the test's next read failed. @param {FrontValue | undefined} v @returns {FrontList} */
const listOf = (v) => {
  if (!Array.isArray(v)) assert.fail(`not a list: ${JSON.stringify(v)}`);
  return v;
};
/** `r.reason`, read as the property read gave it. @param {ConcludeAnswer} r */
const reasonOf = (r) => ("reason" in r ? r.reason : undefined);
/** `r.detail` as `assert.match` takes it: a string; anything else fails here, as `assert.match` threw on it.
 *  @param {ConcludeAnswer} r @returns {string} */
const detailOf = (r) => {
  const d = "detail" in r ? r.detail : undefined;
  if (typeof d !== "string") assert.fail(`no detail: ${JSON.stringify(r)}`);
  return d;
};

test("R51: a member's own words with a project write one accepted version authored by her carrying the question's two legs, make it the project's CURRENT, append one concluded row adopting her words, and change the question's bytes only by the version", () => {
  const w = setup();
  const p = project(w);
  const before = fmOf(w, Q);
  const r = conclude(w, { project: p, reading: WORDS, falsifier: "the minutes say otherwise" });
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 400));
  /* the receipt the deepEqual below wants is a project's own-reading receipt; any other answer fails it as before */
  if (!("own_reading" in r) || r.relationship !== "project") assert.fail(`not a project own-reading receipt: ${JSON.stringify(r)}`);
  assert.deepEqual([r.own_reading, r.version, r.relationship, r.inquiry_moved, r.author, r.history_length],
    [true, "reading-1", "project", false, ALICE, 1]);
  assert.deepEqual(r.claim, { state: "adopted", text: WORDS, version: "reading-1" });
  const read1 = read(w, { project: p });
  assert.equal(read1.total, 1);
  const [v] = read1.versions;
  if (!v) assert.fail("no version");
  assert.deepEqual([v.name, v.state, v.author, v.kind, v.run, v.derived_from, v.claim, v.description, v.relationship, v.hidden],
    ["reading-1", "accepted", ALICE, null, null, null, WORDS, WORDS, "and", false]);
  assert.deepEqual(v.moved, { by: ALICE, at: NOW, reason: "" });
  assert.equal(v.affirmed, null, "one part: nothing is asked");
  assert.deepEqual(v.parts.length, 1);
  assert.deepEqual(v.legs.map((l) => l.target_id), [DOC, DOC2], "the question's live legs, in order");
  assert.deepEqual(read1.current, { project: p, version: "reading-1", at: NOW, by: ALICE }, "R15: the project's CURRENT");
  assert.equal(read1.conclusion?.claim, WORDS);
  assert.deepEqual(read1.conclusion_history?.map((h) => [h.act, h.version, h.claim, "falsifier" in h ? h.falsifier : undefined]),
    [["concluded", "reading-1", WORDS, "the minutes say otherwise"]]);
  const after = fmOf(w, Q);
  assert.equal(after.current_state, "open", "the question is not moved");
  assert.deepEqual(after.basis, before.basis, "its own legs are as they were");
  assert.equal(after.conclusion, undefined);
  assert.equal(listOf(after.basis_versions).length, 1);
  assert.equal(field(listOf(after.basis_versions)[0], "state_by"), ALICE);
  assert.equal(w.count("inquiry_basis_versions"), 1);
  assert.match(textOf(w, p), /current_versions:\n  - inquiry: "INQ-2026-0001-q"\n    version: "reading-1"/);
  assert.match(textOf(w, p), /conclusions:\n  - inquiry: "INQ-2026-0001-q"\n    act: "concluded"\n    version: "reading-1"\n    claim: "The council/);
});

test("R51: the same act without a project writes the accepted version and moves the question to concluded on it (R19)", () => {
  const w = setup();
  const r = conclude(w, { reading: WORDS, falsifier: "the minutes say otherwise" });
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 400));
  /* the receipt the deepEqual below wants is a no-project own-reading receipt; any other answer fails it as before */
  if (!("own_reading" in r) || r.relationship !== "no_project") assert.fail(`not a no-project own-reading receipt: ${JSON.stringify(r)}`);
  assert.deepEqual([r.own_reading, r.relationship, r.from, r.to, r.version, r.conclusion, r.project],
    [true, "no_project", "open", "concluded", "reading-1", WORDS, null]);
  const f = fmOf(w, Q);
  assert.deepEqual([f.current_state, f.prior_state, f.conclusion_version, f.conclusion_claim, f.conclusion],
    ["concluded", "open", "reading-1", WORDS, WORDS]);
  assert.equal(read(w).versions[0]?.state, "accepted");
  assert.deepEqual(read(w).no_project_conclusion?.claim, { state: "adopted", text: WORDS, version: "reading-1" });
  const w2 = setup();
  const r2 = conclude(w2, { reading: WORDS, conclusion: "A summary beside it", noFalsifier: "1" });
  assert.equal(r2.ok, true);
  assert.deepEqual([fmOf(w2, Q).conclusion, fmOf(w2, Q).conclusion_claim], ["A summary beside it", WORDS], "a conclusion text stays beside her words");
});

test("R51: reading is made frontmatter-safe as a claim is, and a repeat mints a new unique name", () => {
  const w = setup();
  const p = project(w);
  const a = conclude(w, { project: p, reading: '  Said "yes" \\ and\nmore  ', falsifier: "f" });
  assert.equal(a.ok, true, JSON.stringify(a).slice(0, 300));
  if (!("claim" in a)) assert.fail(`no claim: ${JSON.stringify(a)}`);
  assert.equal(a.claim.text, "Said 'yes' ' and more");
  const b = conclude(w, { project: p, reading: "A second reading of it", falsifier: "f" });
  /* the receipt the deepEqual below wants carries a version and a history; any other answer fails it as before */
  if (!b.ok || !("version" in b) || !("history_length" in b)) assert.fail(`not a project receipt: ${JSON.stringify(b)}`);
  assert.deepEqual([b.ok, b.version, b.history_length], [true, "reading-2", 2]);
  assert.deepEqual(read(w).versions.map((v) => v.name), ["reading-1", "reading-2"]);
  assert.equal(read(w, { project: p }).current?.version, "reading-2", "the later reading is what the project stands on");
  assert.equal(conclude(w, { reading: "x".repeat(500), falsifier: "f" }).ok, true, "500 characters land");
});

test("R51 control: every refusal of a conclusion stands and writes nothing (NO_FALSIFIER, FALSIFIER_AND_NONE_STATED, MACHINE_CANNOT_CONCLUDE, NO_BASIS, NO_CLAIM)", () => {
  const w = setup();
  const p = project(w);
  const state = () => [w.sha(Q), w.sha(p), w.count("inquiry_basis_versions")];
  const base = state();
  const nf = conclude(w, { project: p, reading: WORDS });
  if (nf.ok) assert.fail(`not a refusal: ${JSON.stringify(nf)}`);
  assert.deepEqual([nf.ok, nf.reason, nf.code, nf.check], [false, "NO_FALSIFIER", "NO_FALSIFIER", "C-33.2"]);
  assert.equal(reasonOf(conclude(w, { project: p, reading: WORDS, falsifier: "f", noFalsifier: "1" })), "FALSIFIER_AND_NONE_STATED");
  assert.equal(reasonOf(conclude(w, { author: MACHINE, project: p, reading: WORDS, falsifier: "f" })), "MACHINE_CANNOT_CONCLUDE");
  assert.equal(reasonOf(conclude(w, { author: "", reading: WORDS, falsifier: "f" })), "MACHINE_CANNOT_CONCLUDE");
  assert.deepEqual(state(), base, "nothing written by any of them");
  assert.equal(conclude(w, { project: p, reading: WORDS, noFalsifier: "1" }).ok, true, "control: the stated absence of a falsifier lands");
  assert.notDeepEqual(state(), base);
  /* NO_BASIS: a question with no live leg, through inquiry's one site (its R45) */
  const bare = setup({ legs: [] });
  const bp = project(bare);
  const bareBase = [bare.sha(Q), bare.sha(bp)];
  const nb = conclude(bare, { project: bp, reading: WORDS, falsifier: "f" });
  if (nb.ok) assert.fail(`not a refusal: ${JSON.stringify(nb)}`);
  assert.deepEqual([nb.ok, nb.reason, nb.check], [false, "NO_BASIS", "C-33.40"]);
  assert.equal(reasonOf(conclude(bare, { reading: WORDS, falsifier: "f" })), "NO_BASIS", "without a project too");
  assert.deepEqual([bare.sha(Q), bare.sha(bp), bare.count("inquiry_basis_versions")], [...bareBase, 0]);
  /* NO_CLAIM: a project that does not draw on the question, its words by key */
  const elsewhere = w.project("Elsewhere", "alice", []);
  const before = state();
  const nc = conclude(w, { project: elsewhere, reading: WORDS, falsifier: "f" });
  if (nc.ok) assert.fail(`not a refusal: ${JSON.stringify(nc)}`);
  assert.deepEqual([nc.ok, nc.reason, nc.check, nc.translation], [false, "NO_CLAIM", "C-33.34", word("refusal.NO_CLAIM")]);
  assert.deepEqual(state(), before);
});

test("R51 control: BAD_READING — blank, 501 characters, beside a version, or beside commentary with no project; its words by key", () => {
  const w = setup();
  const p = project(w);
  const base = [w.sha(Q), w.sha(p)];
  /** @param {ConcludeArgs} o */
  const bad = (o) => conclude(w, { falsifier: "f", ...o });
  /** @type {[string, ConcludeArgs][]} */
  const cases = [["blank", { project: p, reading: "   " }], ["empty", { project: p, reading: "" }],
                            ["501 characters", { project: p, reading: "x".repeat(501) }],
                            ["beside a version", { project: p, reading: WORDS, version: "first" }],
                            ["commentary with no project", { reading: WORDS, commentary: "more" }],
                            ["blank, no project", { reading: "" }]];
  for (const [label, o] of cases) {
    const r = bad(o);
    if (r.ok) assert.fail(`${label}: not a refusal: ${JSON.stringify(r)}`);
    assert.deepEqual([r.ok, r.reason, r.code, r.translation], [false, "BAD_READING", "BAD_READING", word("refusal.BAD_READING")], label);
  }
  assert.match(detailOf(bad({ project: p, reading: WORDS, version: "first" })), /reading[\s\S]*version/, "names both");
  assert.match(detailOf(bad({ reading: WORDS, commentary: "more" })), /reading[\s\S]*commentary/, "names both");
  assert.deepEqual([w.sha(Q), w.sha(p)], base, "nothing written");
  assert.equal(bad({ project: p, reading: WORDS, commentary: "beside her words" }).ok, true, "commentary with a project stays allowed");
});

test("R51: the floor is 12 characters — an 11-character reading is BAD_READING and writes nothing, 12 are accepted", () => {
  const w = setup();
  const p = project(w);
  const base = [w.sha(Q), w.sha(p), w.count("inquiry_basis_versions")];
  const r = conclude(w, { project: p, reading: "x".repeat(11), falsifier: "f" });
  if (r.ok) assert.fail(`not a refusal: ${JSON.stringify(r)}`);
  assert.deepEqual([r.ok, r.reason], [false, "BAD_READING"]);
  assert.deepEqual([w.sha(Q), w.sha(p), w.count("inquiry_basis_versions")], base);
  assert.equal(conclude(w, { project: p, reading: "x".repeat(12), falsifier: "f" }).ok, true);
});

test("R51: preview answers the receipt with wrote: false and writes nothing; a refusal the act would give is the preview's", () => {
  const w = setup();
  const p = project(w);
  const base = [w.sha(Q), w.sha(p), w.count("inquiry_basis_versions")];
  const pv = conclude(w, { project: p, reading: WORDS, falsifier: "f", preview: "1" });
  /* the answer the deepEqual below wants is a preview; any other answer fails it as before */
  if (!pv.ok || !("preview" in pv)) assert.fail(`not a preview: ${JSON.stringify(pv)}`);
  assert.deepEqual([pv.ok, pv.preview, pv.wrote, pv.version, pv.own_reading], [true, true, false, "reading-1", true]);
  assert.deepEqual([w.sha(Q), w.sha(p), w.count("inquiry_basis_versions")], base);
  const npv = conclude(w, { reading: WORDS, falsifier: "f", preview: true });
  if (!npv.ok || !("wrote" in npv)) assert.fail(`not a preview: ${JSON.stringify(npv)}`);
  assert.deepEqual([npv.ok, npv.wrote, w.sha(Q)], [true, false, base[0]]);
  assert.equal(reasonOf(conclude(w, { project: p, reading: WORDS, preview: true })), "NO_FALSIFIER");
  assert.equal(conclude(w, { project: p, reading: WORDS, falsifier: "f" }).ok, true, "the act then lands as the preview said");
});

test("R51: a reading of several parts needs each in affirmed (R12), the version carries them; the question's live legs only — a leg whose edge the question severed is left out", () => {
  const w = setup({ parts: true });
  const p = project(w);
  const incomplete = conclude(w, { project: p, reading: WORDS, falsifier: "f", affirmed: "the minutes" });
  if (incomplete.ok) assert.fail(`not a refusal: ${JSON.stringify(incomplete)}`);
  assert.deepEqual([incomplete.ok, incomplete.reason, incomplete.check, incomplete.missing, incomplete.part],
    [false, "VERSION_AFFIRMATION_INCOMPLETE", "C-25.33", ["the ledger"], "the ledger"]);
  assert.equal(w.count("inquiry_basis_versions"), 0);
  const ok = conclude(w, { project: p, reading: WORDS, falsifier: "f", affirmed: "the minutes,the ledger" });
  assert.equal(ok.ok, true, JSON.stringify(ok).slice(0, 400));
  if (!("affirmed" in ok)) assert.fail(`no affirmed: ${JSON.stringify(ok)}`);
  assert.deepEqual(ok.affirmed, ["the minutes", "the ledger"]);
  const [v] = read(w).versions;
  if (!v) assert.fail("no version");
  assert.deepEqual([v.relationship, v.affirmed, v.parts], ["or", ["the minutes", "the ledger"], ["the minutes", "the ledger"]]);
  assert.deepEqual(listOf(fmOf(w, Q).basis_version_grounds).map((g) => [field(g, "ground"), field(g, "asserted_by")]), [["the minutes", ALICE], ["the ledger", ALICE]],
    "the grounds as the document holds them");
  /* a severed leg is not live */
  const lines = block({ basis: [{ target: DOC, role: "supports" }, { target: DOC2, role: "supports" }] });
  lines.splice(0, 1, "references:", `  - rel: cites`, `    target: ${DOC}`, `    status: confirmed`, `    note: ""`,
    `  - rel: cites`, `    target: ${DOC2}`, `    status: severed`, `    note: ""`);
  const s = setup({ lines });
  const r = conclude(s, { reading: WORDS, falsifier: "f" });
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 400));
  assert.deepEqual(read(s).versions[0]?.legs.map((l) => l.target_id), [DOC]);
});

test("R51, R49: the machine-passage read is asked once over the legs the version copies, the acting member as author", () => {
  const w = setup();
  const p = project(w);
  /** @type {{legs: PassageLeg[], author: string, viewer: string}[]} */
  const calls = [];
  w.bv.onMachinePassage("run-productions", (a) => { calls.push(a); return null; });
  const r = conclude(w, { project: p, reading: WORDS, falsifier: "f" });
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 300));
  assert.equal(calls.length, 1);
  assert.deepEqual([calls[0]?.author, calls[0]?.legs.map((l) => [l.version, l.target])], [ALICE, [["reading-1", DOC], ["reading-1", DOC2]]]);
  /* control: a refusal from the read refuses the act and writes nothing */
  const w2 = setup();
  const p2 = project(w2);
  w2.bv.onMachinePassage("run-productions", () => ({ ok: false, reason: "MACHINE_PASSAGE_NOT_TAKEN_UP" }));
  const base = [w2.sha(Q), w2.sha(p2)];
  const refused = conclude(w2, { project: p2, reading: WORDS, falsifier: "f" });
  if (refused.ok) assert.fail(`not a refusal: ${JSON.stringify(refused)}`);
  assert.deepEqual([refused.ok, refused.reason], [false, "MACHINE_PASSAGE_NOT_TAKEN_UP"]);
  assert.deepEqual([w2.sha(Q), w2.sha(p2)], base);
  const pv = conclude(w2, { project: p2, reading: WORDS, falsifier: "f", preview: true });
  assert.equal(reasonOf(pv), "MACHINE_PASSAGE_NOT_TAKEN_UP", "a preview asks the read directly");
});

test("R51: a project not joined by the actor, and a project the actor cannot see, are refused as a conclusion is; nothing is written", () => {
  const w = setup();
  const bos = w.project("Bo", "bo", [Q]);
  const base = [w.sha(Q), w.sha(bos)];
  assert.equal(reasonOf(conclude(w, { project: bos, reading: WORDS, falsifier: "f", viewer: "class:admin" })), "PROJECT_ACT_NOT_A_PARTICIPANT");
  assert.equal(reasonOf(conclude(w, { project: "PROJ-2026-0404-none", reading: WORDS, falsifier: "f" })), "NOT_A_PROJECT");
  assert.deepEqual([w.sha(Q), w.sha(bos)], base);
});

test("R51, R3: a question with a supporting leg in a part and a leg cutting against with no ground concludes on its own reading, the cutting leg carried and placed in no part", () => {
  const w = setup({ lines: [...block({ basis: [{ target: DOC, role: "supports", ground: "the minutes" }, { target: DOC2, role: "cuts_against" }],
                                       refs: [DOC, DOC2] }), ...GROUNDS.slice(0, 4)] });
  const r = conclude(w, { reading: WORDS, falsifier: "the minutes say otherwise" });
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 500));
  const [v] = read(w).versions;
  if (!v) assert.fail("no version");
  assert.deepEqual(v.legs.map((l) => [l.target_id, l.role, l.ground]), [[DOC, "supports", "the minutes"], [DOC2, "cuts_against", ""]]);
  assert.equal(v.parts.length, 1);
  assert.equal(fmOf(w, Q).current_state, "concluded");
});

test("R51, R3: a question whose legs carry no ground and one of them cuts against concludes on one part holding the supporting leg only", () => {
  const w = setup({ lines: block({ basis: [{ target: DOC, role: "supports" }, { target: DOC2, role: "cuts_against" }], refs: [DOC, DOC2] }) });
  const r = conclude(w, { reading: WORDS, falsifier: "the minutes say otherwise" });
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 500));
  const [v] = read(w).versions;
  if (!v) assert.fail("no version");
  assert.deepEqual(v.legs.map((l) => [l.target_id, l.role, l.ground]), [[DOC, "supports", "g1"], [DOC2, "cuts_against", ""]]);
});

/* R58 (fix round 10, cause 23; K5056): a version's leg keeps every extent field its citation carries. Each case is a leg
   of the question as a member cites it; the extent's own fields reach `basis_version_legs` and `basisVersions`. */
const BOOK = "INFO-2026-0003-book", TBL = "INFO-2026-0004-tbl", PRT = "INFO-2026-0005-part", IMG = "INFO-2026-0006-img";
const SHEET = "INFO-2026-0007-sheet", PNG = "a".repeat(64);
/** @type {[string, CitedLeg][]} */
const R58_CASES = [
  ["sheet-range", { target: BOOK, extent_kind: "sheet-range", extent_sheet: "csv", extent_range: "A2:E2" }],
  ["doc-table", { target: TBL, extent_kind: "doc-table", extent_table: 0, extent_cell: "A1" }],
  ["doc-part", { target: PRT, extent_kind: "doc-part", extent_part: "word/footnotes.xml" }],
  ["cited_as", { target: IMG, extent_kind: "image", extent_part: PNG, extent_cited_as: "bytes" }],
];
/** Each case's leg by its kind, as R58_CASES holds it. @param {string} kind @returns {CitedLeg} */
const r58Leg = (kind) => {
  const found = R58_CASES.find(([k]) => k === kind);
  if (!found) throw new Error(`no R58 case ${kind}`);
  return found[1];
};
/** A world holding question Q over `legs`, or over the version block `held`, its captures' readings stated.
 *  @param {CitedLeg[]} legs @param {{held?: {versions: BlockRow[], grounds: BlockRow[], legs: CitedLeg[]} | null}} [opts] @returns {World} */
function setup58(legs, { held = null } = {}) {
  const w = world();
  w.member("alice");
  /** @type {{[id: string]: ReadingFacts}} */
  const facts = { [BOOK]: { captureFormat: "xlsx", containerExtent: { container: "xlsx", levels: ["sheets"], images: [], sheets: [{ name: "csv", rows: 99, cols: 9 }] } },
                  [TBL]: { captureFormat: "docx", containerExtent: { container: "docx", levels: ["paragraphs", "tables"], paragraphs: 3, tables: [{ rows: 2, cols: 3 }], images: [] } },
                  [PRT]: { captureFormat: "docx", containerExtent: { container: "docx", levels: ["paragraphs"], paragraphs: 3, images: [] } },
                  [IMG]: { captureFormat: "docx", containerExtent: { container: "docx", levels: ["images"], images: [{ part: PNG, mime: "image/png" }] } },
                  [SHEET]: { captureFormat: "xlsx", containerExtent: { container: "xlsx", levels: ["sheets"], images: [], sheets: [{ name: "csv", rows: 99, cols: 9 }] } },
                  [DOC]: {} };
  for (const [id, f] of Object.entries(facts)) {
    const cap = w.doc(id);
    const held = w.readings[cap];
    if (!held) assert.fail(`${id}'s capture has no reading`);
    Object.assign(held, f);
  }
  const basis = legs.map((l) => ({ role: "supports", ...l }));
  /** @type {BlockInput} */
  const b = held ? { versions: held.versions, grounds: held.grounds, legs: held.legs, refs: held.legs.map((l) => l.target) }
    : { basis, refs: legs.map((l) => l.target) };
  const r = w.inquiry(Q, block(b));
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 400));
  return w;
}
/** @param {CitedLeg} l */
const extentOf = (l) => Object.fromEntries(Object.entries(l).filter(([k]) => k.startsWith("extent_") && k !== "extent_capture"));

/* the document's version leg keeps each field; the answer's leg names its part by `content_id` (R38 has no extent
   columns), the row of exactly the extent the citation carries */
/** @param {World} w @param {CitedLeg} leg */
function keepsExtent(w, leg) {
  const held = listOf(fmOf(w, Q).basis_version_legs).find((l) => field(l, "target") === leg.target);
  for (const [k, val] of Object.entries(extentOf(leg))) assert.equal(String(field(held, k)), String(val), `${k} in basis_version_legs`);
  const [v] = read(w).versions;
  if (!v) assert.fail("no version");
  const got = v.legs.find((l) => l.target_id === leg.target);
  if (!got) assert.fail(`no leg on ${leg.target}`);
  /* content states a row's `extent` as unknown (its stored JSON); it is the extent object, read field by field */
  const row = /** @type {{readonly [field: string]: unknown}} */ (w.content.contentRow(got.content_id)?.extent);
  for (const [k, val] of Object.entries(citationExtent(leg))) assert.equal(row[k], val, `${k} of the part the answer's leg names`);
}

/** The body of each R58 case's test: `leg` beside a whole-document one, concluded on. @param {CitedLeg} leg */
const keepsThroughConclude = (leg) => () => {
  const w = setup58([leg, { target: DOC }]);
  const r = conclude(w, { reading: WORDS, falsifier: "the minutes say otherwise" });
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 600));
  keepsExtent(w, leg);
  assert.equal(w.count("inquiry_basis_version_legs"), 2);
};
test("R58: a sheet-range leg of the question keeps every extent field its citation carries through conclude, in basis_version_legs and in the basisVersions answer",
  keepsThroughConclude(r58Leg("sheet-range")));
test("R58: a doc-table leg of the question keeps every extent field its citation carries through conclude, in basis_version_legs and in the basisVersions answer",
  keepsThroughConclude(r58Leg("doc-table")));
test("R58: a doc-part leg of the question keeps every extent field its citation carries through conclude, in basis_version_legs and in the basisVersions answer",
  keepsThroughConclude(r58Leg("doc-part")));
test("R58: a cited_as leg of the question keeps every extent field its citation carries through conclude, in basis_version_legs and in the basisVersions answer",
  keepsThroughConclude(r58Leg("cited_as")));

test("R58 control: a doc-para leg concludes as before and keeps its paragraph and run", () => {
  /** @type {CitedLeg} */
  const leg = { target: DOC, extent_kind: "doc-para", extent_para: 1, extent_run: 0 };
  const w = setup58([leg]);
  const r = conclude(w, { reading: WORDS, falsifier: "the minutes say otherwise" });
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 600));
  keepsExtent(w, leg);
});

const R58_LEGS = R58_CASES.map(([, l]) => l);

test("R58: the same legs composed by appendVersion keep every extent field, in basis_version_legs and in the part each names", () => {
  const w = setup58(R58_LEGS);
  const r = w.bv.appendVersion({ target: Q, author: MACHINE, at: NOW,
    version: { name: "composed", description: "a machine run proposes this", relationship: "and", author: MACHINE },
    grounds: [{ ground: "main", asserted_by: ALICE, at: NOW }], legs: R58_LEGS.map((l) => ({ ...l, role: "supports", ground: "main" })) });
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 600));
  for (const leg of R58_LEGS) {
    const held = listOf(fmOf(w, Q).basis_version_legs).find((l) => field(l, "version") === "composed" && field(l, "target") === leg.target);
    for (const [k, val] of Object.entries(extentOf(leg))) assert.equal(String(field(held, k)), String(val), `${k} of ${leg.extent_kind}`);
    const got = read(w).versions.find((v) => v.name === "composed")?.legs.find((l) => l.target_id === leg.target);
    if (!got) assert.fail(`no leg on ${leg.target}`);
    /* content states a row's `extent` as unknown (its stored JSON); it is the extent object, read field by field */
    const row = /** @type {{readonly [field: string]: unknown}} */ (w.content.contentRow(got.content_id)?.extent);
    for (const [k, val] of Object.entries(citationExtent(leg))) assert.equal(row[k], val, `${k} of the part ${leg.extent_kind} names`);
  }
});

test("R58: narrow copies every other leg with all of its extent fields and takes a sheet-range part as the narrowing", () => {
  /** @type {CitedLeg[]} */
  const legs = [...R58_LEGS.map(/** @returns {CitedLeg} */ (l) => ({ version: "first", ...l, role: "supports", ground: "main" })),
                { version: "first", target: SHEET, role: "supports", ground: "main", extent_kind: "document" }];
  const v = version("first", []);
  const w = setup58(R58_LEGS, { held: { versions: v.versions, grounds: [{ version: "first", ground: "main", asserted_by: ALICE, at: "2026-09-27T00:00:00Z" }], legs } });
  const r = w.bv.narrow({ target: Q, version: "first", ord: 4, author: ALICE, viewer: V("alice"), name: "narrowed",
    description: "points at the one row, where the vote is recorded",
    extent: { extent_kind: "sheet-range", extent_sheet: "csv", extent_range: "A2:E2" } });
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 600));
  for (const leg of R58_LEGS) {
    const held = listOf(fmOf(w, Q).basis_version_legs).find((l) => field(l, "version") === "narrowed" && field(l, "target") === leg.target);
    for (const [k, val] of Object.entries(extentOf(leg))) assert.equal(String(field(held, k)), String(val), `${k} of ${leg.extent_kind} kept by narrow`);
  }
  const narrowedLeg = listOf(fmOf(w, Q).basis_version_legs).find((l) => field(l, "version") === "narrowed" && field(l, "target") === SHEET);
  assert.deepEqual([field(narrowedLeg, "extent_kind"), field(narrowedLeg, "extent_sheet"), field(narrowedLeg, "extent_range")], ["sheet-range", "csv", "A2:E2"]);
  /* the answer asserted ok above is narrow's own (NarrowAnswer); the part it names is held, so content answers its row,
     whose `extent` (stated unknown: its stored JSON) is the extent object */
  const narrowedRow = /** @type {ContentRowAnswer} */ (w.content.contentRow(/** @type {NarrowAnswer} */ (r).narrowed.to.content_id));
  assert.deepEqual(/** @type {{readonly range?: unknown}} */ (narrowedRow.extent).range, "A2:E2");
});

test("R51, R3 (K5077): a question of one labelled ground and one unlabelled supporting leg concludes on its own reading — the unlabelled leg is a necessary leg of the version, copied as it stands, and no part is left incomplete", () => {
  const w = setup({ lines: [...block({ basis: [{ target: DOC, role: "supports", ground: "the minutes" }, { target: DOC2, role: "supports" }],
                                       refs: [DOC, DOC2] }), ...GROUNDS.slice(0, 4)] });
  const p = project(w);
  const r = conclude(w, { project: p, reading: WORDS, falsifier: "the minutes say otherwise" });
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 500));
  const [v] = read(w, { project: p }).versions;
  if (!v) assert.fail("no version");
  assert.deepEqual(v.legs.map((l) => [l.target_id, l.role, l.ground]), [[DOC, "supports", "the minutes"], [DOC2, "supports", ""]]);
  assert.deepEqual([v.state, v.parts, v.relationship], ["accepted", ["the minutes"], "and"]);
  assert.equal(w.count("inquiry_basis_version_legs"), 2);
});
