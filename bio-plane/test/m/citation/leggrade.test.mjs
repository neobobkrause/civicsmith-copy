/* citation R24 (T51 fix round 10; DEC-439, DEC-440, DEC-441; K5303; D-M1, C-M4): `legGrade`, a member's capture-axis grade
   on a cited document leg, up to the ceiling the record earns for it. At the module's interface (the op as the door calls
   it, `citationOps` over an address) over the real `inquiry` booted on the host, whose `earned` registry (leg-earning R1) is
   the ceiling's one answer; the walker's case: a member cites a captured document into a question, then grades how well the
   team's copy shows it. Each refusal has a control. */
import test from "node:test";
import assert from "node:assert/strict";
import { world, V, STAMP, inqMd } from "./fixture.mjs";
import { Citation, citationOps, inquiryServices, DECLARED_OPS, CITE_LEG_GRADE_CHECKS } from "../../../src/citation/index.mjs";
/** @import { CitationWorld } from "./fixture.mjs" */
/** @import { LegGradeAnswer, InquiryInstance, InquiryServices } from "../../../src/citation/index.mjs" */
/** @import { FrontMap } from "../../../src/record-grammar/frontmatter.mjs" */

const Q = "INQ-2026-0001-q", DOC = "INFO-2026-0001-doc";
const ANN = { viewer: V("ann"), author: V("ann"), identity: V("ann") };

/** The fields a `leggrade` call carries in the address, as these tests write them. @typedef {{project?: string, target?: string,
 *  grade?: string | undefined, reason?: string | undefined, author?: string, viewer?: string, identity?: string, content_id?: string,
 *  extent_kind?: string, extent_page?: number}} GradeFields */

/* The booted inquiry (the world is made with `{inquiry: true}`). */
/** @param {CitationWorld} w */
function inquiryOf(w) {
  const inq = w.inquiryModule;
  if (!inq) return assert.fail("the world has no booted inquiry");
  return inq;
}
/* The booted inquiry as citation's services take it: its own `earned` and `restingOn`, each handed what citation hands
   (citation names no content ids, and its list of targets is handed as a list of inquiry's own). */
/** @param {CitationWorld} w @returns {InquiryInstance} */
function realInquiry(w) {
  const inq = inquiryOf(w);
  return { earned: (subject, targets) => inq.earned(subject, [...targets]), restingOn: (targetId) => inq.restingOn(targetId) };
}
/* The services citation builds from the real inquiry (`inquiryServices`), member by member as a Citation takes them. */
/** @param {CitationWorld} w @returns {InquiryServices} */
function servicesOf(w) {
  const wired = inquiryServices(realInquiry(w));
  return { earned: wired.earned, checkLegExtentGrammar: wired.checkLegExtentGrammar, BASIS_ROLES: wired.BASIS_ROLES, restingOn: wired.restingOn };
}
/* The entries of a list in `id`'s frontmatter (`references`, `basis`), each a map; a document without them fails. */
/** @param {CitationWorld} w @param {string} id @param {string} key @returns {FrontMap[]} */
function listIn(w, id, key) {
  const fm = w.fm(id);
  if (!fm) return assert.fail(`${id} has no frontmatter`);
  const list = fm[key];
  if (!Array.isArray(list)) return assert.fail(`${id}'s ${key} is not a list`);
  return list.map((e) => (e !== null && typeof e === "object" && !Array.isArray(e) ? e : assert.fail(`${id}'s ${key} holds a non-map`)));
}
/* `id`'s head; a bundle not held fails. */
/** @param {CitationWorld} w @param {string} id */
function headOf(w, id) {
  const head = w.record.head(id);
  if (!head) return assert.fail(`${id} is not held`);
  return head;
}
/* A grade the act wrote: a refusal fails here, with the answer. */
/** @param {LegGradeAnswer} r */
function graded(r) {
  if (!r.ok) return assert.fail(JSON.stringify(r).slice(0, 400));
  return r;
}
/* An answer's `reason`, as reading the member reads it (none where the answer carries none). */
/** @param {LegGradeAnswer} r */
const reasonOf = (r) => ("reason" in r ? r.reason : undefined);

/* The module over the real inquiry's services (its `earned` is leg-earning's answer, no stand-in). */
/** @param {CitationWorld} w */
function real(w) {
  return new Citation({ record: w.record, membership: w.membership, promotion: w.promotion, content: w.content,
                        retrieval: w.retrieval, provenance: w.prov, inquiry: servicesOf(w), now: () => Date.parse(STAMP) });
}
/** The fields `GradeFields` names, each written into the address when it has a value. @type {(keyof GradeFields)[]} */
const GRADE_FIELDS = ["project", "target", "grade", "reason", "author", "viewer", "identity", "content_id", "extent_kind", "extent_page"];
/** @param {Citation} c @param {"leggrade"} op @param {GradeFields} fields */
const call = (c, op, fields) => {
  const q = new URLSearchParams();
  for (const k of GRADE_FIELDS) { const v = fields[k]; if (v !== undefined && v !== null) q.append(k, String(v)); }
  return citationOps(c, new URL(`http://x/?${q}`))[op]();
};

/* A question resting on one captured document (cited as `supports`), and the module that grades it. */
/** @param {{extra?: string[]}} [opts] */
async function cited(opts = {}) {
  const w = world({ inquiry: true });
  w.info(DOC);
  w.inquiry(Q, opts.extra ?? []);
  const h = await w.select([DOC]);
  const r = w.cit.cite({ project: Q, handle: h, viewer: V("ann"), owner: "o", author: V("ann"), identity: V("ann"), role: "supports", note: "it says so" });
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 300));
  return { w, c: real(w) };
}
/** @param {Citation} c @param {GradeFields} [more] */
const grade = (c, more = {}) => call(c, "leggrade", { project: Q, target: DOC, grade: "B", reason: "a clean scan", viewer: ANN.viewer, author: ANN.author, identity: ANN.identity, ...more });
/** @param {CitationWorld} w */
const sessionLog = (w) => w.md(Q).slice(w.md(Q).indexOf("## Session Log"));

/* A question whose document holds a leg of a kind the record derives (the document is the test's own input; no write is
   reached: the refusal comes first). */
/** @param {string} target @param {string[]} [extra] */
function derivedLeg(target, extra = []) {
  const w = world({ inquiry: true });
  w.info(DOC);
  w.inquiry(Q);
  const text = inqMd(Q, ["basis:", `  - target: ${target}`, "    role: supports", ...extra]);
  return { w, c: new Citation({ record: new Proxy(w.record, { get(t, k) {
    if (k === "readFile") return (/** @type {string} */ b, /** @type {string} */ p) => (b === Q && p === "bundle.md" ? { text, sha256: "x" } : t.readFile(b, p));
    const v = Reflect.get(t, k); return typeof v === "function" ? v.bind(t) : v;
  } }), membership: w.membership, promotion: w.promotion, content: w.content, retrieval: w.retrieval, provenance: w.prov,
    inquiry: servicesOf(w), now: () => Date.parse(STAMP) }),
    before: w.snapshot() };
}

test("R24: a grade at the ceiling is written on the cited leg (capture axis) and read back by basisFor; the answer carries the leg and the ceiling; one Session Log entry names the author, the grade and the reason", async () => {
  const { w, c } = await cited();
  const r = graded(grade(c));
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 400));
  const leg = listIn(w, Q, "basis")[0];
  assert.ok(leg, "the question has a leg");
  assert.deepEqual([leg.target, leg.role, leg.grade, leg.grade_axis, leg.grade_source], [DOC, "supports", "B", "capture", "capture"]);
  assert.equal(leg.note, "it says so", "the leg keeps everything else it had");
  const basis = inquiryOf(w).basisFor(Q);
  if (!("legs" in basis)) assert.fail(JSON.stringify(basis));
  const read = basis.legs.find((l) => l.target_id === DOC);
  assert.deepEqual([read.grade, read.grade_axis, read.grade_source], ["B", "capture", "capture"]);
  assert.deepEqual([r.target, r.grade, r.ceiling, r.role], [DOC, "B", "B", "supports"]);
  assert.equal(r.bundleSha, headOf(w, Q).bundleSha);
  assert.equal(w.fm(Q)?.last_updated, STAMP);
  const entries = sessionLog(w).split("\n").filter((l) => /^### Session .*\| Graded /.test(l));
  assert.equal(entries.length, 1, "one entry");
  const log = sessionLog(w).slice(sessionLog(w).indexOf(entries[0] ?? assert.fail("no entry")));
  for (const fact of [DOC, "B", "a clean scan", V("ann")]) assert.ok(log.includes(fact), `the entry names ${fact}: ${log}`);
});

test("R24: a weaker grade is the member's account of a poorer copy and is written; grading again replaces the grade, never adds a leg", async () => {
  const { w, c } = await cited();
  assert.equal(grade(c, { grade: "C", reason: "pages skewed" }).ok, true);
  assert.deepEqual(listIn(w, Q, "basis").map((l) => [l.target, l.grade]), [[DOC, "C"]]);
  assert.equal(grade(c, { grade: "B", reason: "re-read it, it is fine" }).ok, true);
  assert.deepEqual(listIn(w, Q, "basis").map((l) => [l.target, l.grade, l.grade_axis, l.grade_source]), [[DOC, "B", "capture", "capture"]]);
  assert.equal(sessionLog(w).split("\n").filter((l) => /^### Session .*\| Graded /.test(l)).length, 2, "each act has its entry");
});

test("R24: a grade above the ceiling is GRADE_OVER_CEILING naming the ceiling, writing nothing (R8: no leg is given a grade the record did not earn); control: the ceiling itself lands", async () => {
  const { w, c } = await cited();
  const before = w.md(Q), snap = w.snapshot();
  const r = grade(c, { grade: "A" });
  assert.ok(!r.ok && "ceiling" in r, JSON.stringify(r).slice(0, 400));
  assert.deepEqual([r.ok, r.reason, r.ceiling, r.grade], [false, "GRADE_OVER_CEILING", "B", "A"]);
  assert.equal(r.check, CITE_LEG_GRADE_CHECKS.GRADE_OVER_CEILING.check);
  assert.ok(typeof r.detail === "string" && r.detail.includes("B"), "the sentence names the ceiling");
  assert.equal(w.md(Q), before);
  assert.deepEqual(w.snapshot(), snap);
  assert.equal(grade(c, { grade: "B" }).ok, true, "control: the ceiling lands");
});

test("R24: refusals in order, each writing nothing: a machine, the citing object (absent, unseen, not a question), a grade outside A to D, a missing or unwritable reason, a leg that is not there", async () => {
  const { w, c } = await cited();
  const before = w.md(Q);
  const machine = grade(c, { author: "token:bot" });
  assert.ok("check" in machine, JSON.stringify(machine).slice(0, 400));
  assert.deepEqual([machine.ok, machine.reason], [false, "MACHINE_CANNOT_GRADE_LEG"]);
  assert.equal(machine.check, CITE_LEG_GRADE_CHECKS.MACHINE_CANNOT_GRADE_LEG.check);
  assert.equal(reasonOf(grade(c, { author: "" })), "MACHINE_CANNOT_GRADE_LEG", "an unnamed author");
  const absent = grade(c, { project: "INQ-2026-9999-none" });
  assert.equal(absent.ok, false);
  assert.deepEqual(absent, structuredClone(grade(c, { project: "INQ-2026-9999-none" })), "an absent one answers as membership says");
  const proj = w.project();
  assert.equal(reasonOf(grade(c, { project: proj })), "NOT_AN_INQUIRY");
  for (const bad of ["E", "a", "", "AB", undefined]) {
    const r = grade(c, { grade: bad });
    assert.ok("grades" in r, JSON.stringify(r).slice(0, 400));
    assert.deepEqual([r.ok, r.reason], [false, "LEG_BAD_GRADE"], `grade ${JSON.stringify(bad)}`);
    assert.deepEqual(r.grades, ["A", "B", "C", "D"]);
  }
  assert.equal(reasonOf(grade(c, { reason: "  " })), "NO_REASON");
  assert.equal(reasonOf(grade(c, { reason: undefined })), "NO_REASON");
  assert.equal(reasonOf(grade(c, { reason: 'say "this"' })), "BAD_REASON");
  assert.equal(reasonOf(grade(c, { reason: "x".repeat(161) })), "BAD_REASON");
  assert.equal(reasonOf(grade(c, { target: "INFO-2026-0002-other" })), "NOT_CITED");
  assert.equal(reasonOf(grade(c, { content_id: "a".repeat(64) })), "NOT_CITED", "another part of the document is another leg (R22)");
  assert.equal(w.md(Q), before, "nothing written");
  assert.equal(grade(c).ok, true, "control: the same call with a named member, a grade and a reason lands");
});

test("R24: a leg of a kind the record derives (calculation, duty occurrence, derived connection) or another team's finding is refused LEG_NOT_GRADABLE, writing nothing; control: a document leg is graded", async () => {
  const IMP = `imported:${"c".repeat(64)}/INFO-2026-0007-x`;
  /** @type {[string, string, string[]][]} */
  const cases = [
    ["calculation", "CALC-2026-0003", []],
    ["occurrence", `occurrence:DUT-2026-0004/OCC-${"0123456789abcdef".repeat(2)}`, []],
    ["derived_connection", "d".repeat(64), []],
    ["imported", IMP, ["    target_edition: 3"]],
  ];
  for (const [kind, target, extra] of cases) {
    const { w, c, before } = derivedLeg(target, extra);
    const r = grade(c, { target });
    assert.ok("kind" in r, JSON.stringify(r).slice(0, 400));
    assert.deepEqual([r.ok, r.reason, r.kind], [false, "LEG_NOT_GRADABLE", kind], kind);
    assert.equal(r.check, CITE_LEG_GRADE_CHECKS.LEG_NOT_GRADABLE.check);
    assert.deepEqual(w.snapshot(), before, `${kind}: nothing written`);
  }
  const { w, c } = await cited();
  assert.equal(grade(c).ok, true);
  assert.equal(listIn(w, Q, "basis")[0]?.grade, "B");
});

test("R24: a document the record holds no capture of has no ceiling to grade under: GRADE_OVER_CEILING with a null ceiling, writing nothing", async () => {
  /* an uncaptured document: the record holds no bytes whose arrival a grade could measure */
  const w = world({ inquiry: true });
  w.info(DOC, { captured: false });
  w.inquiry(Q);
  const h = await w.select([DOC]);
  assert.equal(w.cit.cite({ project: Q, handle: h, viewer: V("ann"), owner: "o", author: V("ann"), identity: V("ann"), role: "supports" }).ok, true);
  const c = real(w), before = w.md(Q);
  const r = grade(c);
  assert.ok(!r.ok && "ceiling" in r, JSON.stringify(r).slice(0, 400));
  assert.deepEqual([r.ok, r.reason, r.ceiling], [false, "GRADE_OVER_CEILING", null]);
  assert.equal(w.md(Q), before);
});

test("R24: a leg that already carries another axis's grade is not overwritten: LEG_GRADE_OTHER_AXIS names the axis, writing nothing", () => {
  const { w, c, before } = derivedLeg(DOC, ["    grade: C", "    grade_axis: testimony", "    grade_source: testimony"]);
  const r = grade(c);
  assert.ok("axis" in r, JSON.stringify(r).slice(0, 400));
  assert.deepEqual([r.ok, r.reason, r.axis], [false, "LEG_GRADE_OTHER_AXIS", "testimony"]);
  assert.deepEqual(w.snapshot(), before);
});

test("R24: the leg is found by its target and its part: the whole-document leg and a named-part leg of the same document are two legs, and the grade lands on the one named", async () => {
  const { w, c } = await cited();
  const h = await w.select([DOC]);
  const part = w.cit.cite({ project: Q, handle: h, viewer: V("ann"), owner: "o", author: V("ann"), identity: V("ann"), role: "supports",
                            extent: { extent_kind: "pdf-page", extent_page: "2" } });
  assert.equal(part.ok, true, JSON.stringify(part).slice(0, 300));
  assert.equal(listIn(w, Q, "basis").length, 2);
  const r = grade(c, { reason: "page 2 is crisp", extent_kind: "pdf-page", extent_page: 2 });
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 300));
  const [whole, named] = listIn(w, Q, "basis");
  assert.ok(whole && named, "two legs");
  assert.equal(whole.grade, undefined, "the whole-document leg is untouched");
  assert.deepEqual([named.grade, named.extent_page], ["B", 2]);
  assert.equal(grade(c, { reason: "all of it is crisp" }).ok, true);
  assert.deepEqual(listIn(w, Q, "basis").map((l) => l.grade), ["B", "B"]);
});

test("R24: leggrade is declared beside the module's other ops: a mutating member act, reversible, no machine class, accepting the project, the leg, the grade and the reason", () => {
  const d = DECLARED_OPS.leggrade;
  assert.ok(d, "declared");
  assert.deepEqual([d.mutating, d.weight, d.needs, d.machineClasses], [true, "reversible", "contribute", []]);
  assert.ok(d.classes.includes("member") && d.classes.includes("admin") && !d.classes.includes("probe"));
  for (const f of ["project", "target", "content_id", "grade", "reason"]) assert.ok(d.fields.accepts.includes(f), f);
  assert.deepEqual(d.fields.requires, ["project", "target", "grade", "reason"]);
  assert.deepEqual(d.stamps, ["author", "viewer"]);
});

test("R24: the op reads its fields from the body as cite does (R20), the address where the body is silent, the body winning where both differ; the door's stamps stay in the address", async () => {
  const { w, c } = await cited();
  /** @param {{readonly [field: string]: string | undefined}} fields */
  const url = (fields) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(fields)) if (v !== undefined) q.append(k, v);
    return new URL(`http://x/?${q}`);
  };
  const stamps = { viewer: V("ann"), author: V("ann"), identity: V("ann") };
  const r = citationOps(c, url({ project: Q, target: DOC, grade: "C", reason: "from the address", viewer: stamps.viewer, author: stamps.author, identity: stamps.identity }), { grade: "B", reason: "from the body" }).leggrade();
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 300));
  assert.equal(listIn(w, Q, "basis")[0]?.grade, "B", "the body wins");
  assert.ok(w.md(Q).includes("from the body") && !w.md(Q).includes("from the address"));
  /** @type {{readonly [field: string]: string}} */
  const body = { project: Q, target: DOC, grade: "D", reason: "all in the body" };
  const bodyOnly = citationOps(c, url({ viewer: stamps.viewer, author: stamps.author, identity: stamps.identity }), body).leggrade();
  assert.equal(bodyOnly.ok, true, JSON.stringify(bodyOnly).slice(0, 300));
  assert.equal(listIn(w, Q, "basis")[0]?.grade, "D");
});
