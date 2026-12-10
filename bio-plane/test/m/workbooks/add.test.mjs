/* workbooks: holding a workbook (R1), reading it whole (R2), sight (R13) and its tables (R18). */
import test from "node:test";
import assert from "node:assert/strict";
import { world, seeded, xlsx, BASIC, V, MACHINE } from "./fixture.mjs";
import { WORKBOOKS_TABLES } from "../../../src/workbooks/index.mjs";
import { word } from "../../../src/setup-words/index.mjs";
import { recomputeNotEnabled } from "../../../../sheet-worker/test/fixtures.mjs";

/** @import { Workbooks } from "../../../src/workbooks/index.mjs" */
/** What `addWorkbook` takes. @typedef {{captureSha?: unknown, question?: unknown, period?: unknown, project?: unknown, by?: unknown}} AddArgs */
/** An answer, or a part of one, read member by member. @typedef {{readonly [member: string]: unknown}} Rec */

/* Every act and read answers an object of no stated kind; these read its members as values of no known kind. */
/** @param {unknown} v @returns {v is Rec} */
const isRec = (v) => typeof v === "object" && v !== null;
/** An object read member by member; anything else throws, as reading its member would. @param {unknown} v @returns {Rec} */
const rec = (v) => { if (!isRec(v)) throw new TypeError(`expected an object, got ${String(v)}`); return v; };
/** The member at `path` of an answer. @param {unknown} v @param {...string} path @returns {unknown} */
const at = (v, ...path) => path.reduce((/** @type {unknown} */ x, k) => rec(x)[k], v);
/** A list read element by element, its elements as values of no known kind; anything else throws, as iterating it
 *  would. @param {unknown} v @returns {unknown[]} */
const list = (v) => {
  const r = rec(v);
  if (!Array.isArray(v)) throw new TypeError(`expected a list, got ${String(v)}`);
  return Array.from({ length: Number(r.length) }, (_, i) => r[i]);
};
/** A text; anything else throws, as matching it would. @param {unknown} v @returns {string} */
const str = (v) => { if (typeof v !== "string") throw new TypeError(`expected a text, got ${String(v)}`); return v; };

/** @param {unknown} r @returns {unknown} */
const codeOf = (r) => (isRec(r) && r.ok === false ? r.reason : "ok");

async function ready() {
  const w = world();
  for (const m of ["alice", "bob", "carol", "dave"]) if (m === "alice") w.member(m, { role: "admin" }); else w.member(m);
  w.P = w.project("Rates", "bob", ["carol"]);
  return w;
}

test("R1 addWorkbook refuses in order NO_SHA, CAPTURE_NOT_HELD, NO_QUESTION, NO_PERIOD, NO_PROJECT, a repeat answering already, then the size and cell refusals (WORKBOOK_FILE_TOO_LARGE, NOT_A_WORKBOOK, WORKBOOK_TOO_LARGE), each writing nothing; then holds the workbook with its question, period, project, origin and author; a repeat answers already", async () => {
  const w = await ready();
  const cap = w.capture(BASIC()).capSha;
  const text = w.capture("plain words, not a workbook").capSha;
  const hiddenP = w.project("Private", "alice");
  const inHidden = w.capture(BASIC(), { project: hiddenP }).capSha;
  const good = { captureSha: cap, question: "What does it cost?", period: "FY2025", project: w.P, by: V("bob") };
  const before = w.snapshot();
  /** @type {Array<[AddArgs, string]>} */
  const order = [
    [{ ...good, captureSha: "xyz" }, "NO_SHA"],
    [{ ...good, captureSha: undefined }, "NO_SHA"],
    [{ ...good, captureSha: "f".repeat(64) }, "CAPTURE_NOT_HELD"],
    [{ ...good, captureSha: inHidden }, "CAPTURE_NOT_HELD"],          /* one the actor may not see, answered alike */
    [{ ...good, by: undefined }, "CAPTURE_NOT_HELD"],                 /* no actor: fail closed */
    [{ ...good, captureSha: text, question: "" }, "NO_QUESTION"],    /* NOT_A_WORKBOOK now follows the cheap refusals (R1 amended, G44) */
    [{ ...good, question: "  ", period: "" }, "NO_QUESTION"],
    [{ ...good, period: "", project: "nope" }, "NO_PERIOD"],
    [{ ...good, period: { from: " " } }, "NO_PERIOD"],
    [{ ...good, period: null }, "NO_PERIOD"],
    [{ ...good, project: "" }, "NO_PROJECT"],
    [{ ...good, project: cap }, "NO_PROJECT"],
    [{ ...good, project: hiddenP }, "NO_PROJECT"],                    /* a project the actor may not see */
  ];
  for (const [call, code] of order) {
    const r = await w.wb.addWorkbook(call);
    assert.equal(codeOf(r), code, JSON.stringify(call).slice(0, 120));
    assert.ok(rec(r).detail, "a refusal carries its detail");
  }
  const nw = await w.wb.addWorkbook({ ...good, captureSha: text });
  assert.equal(codeOf(nw), "NOT_A_WORKBOOK");
  assert.match(str(rec(nw).why), /./, "NOT_A_WORKBOOK carries office-readers' reason");
  assert.deepEqual(w.snapshot(), before, "a refused add writes nothing");
  /* the size gate: a capture stored above the bound is refused with its size, before its bytes load (G44) */
  const huge = w.capture(xlsx([{ name: "S", cells: { A1: { s: "x".repeat(21 * 1024 * 1024) } } }])).capSha;
  const g = await w.wb.addWorkbook({ ...good, captureSha: huge });
  assert.equal(codeOf(g), "WORKBOOK_FILE_TOO_LARGE");
  assert.equal(rec(g).condition, "stored_size");
  assert.ok(rec(g).detail);
  assert.deepEqual(w.snapshot(), before, "a refused add writes nothing");
  const r = await w.wb.addWorkbook({ ...good, captureSha: cap.toUpperCase() });
  assert.equal(rec(r).ok, true);
  assert.equal(rec(r).already, false);
  assert.equal(rec(r).capture_sha, cap);
  const read = await w.wb.readWorkbook({ captureSha: cap, project: w.P, viewer: V("bob") });
  assert.equal(at(read, "workbook", "question"), "What does it cost?");
  assert.equal(at(read, "workbook", "period"), "FY2025");
  assert.equal(at(read, "workbook", "project"), w.P);
  assert.equal(at(read, "workbook", "author"), V("bob"));
  const home = w.prov.homeOf(cap);
  if (!home) throw new TypeError("the capture has a home");
  assert.equal(at(read, "workbook", "origin", "bundle_id"), home.bundleId, "the origin as provenance states it");
  assert.equal(at(read, "workbook", "origin", "route"), w.prov.captureGrade(cap).route);
  assert.equal(rec(await w.wb.addWorkbook({ ...good, by: V("carol") })).already, true, "a repeat");
  assert.equal(w.count("workbooks"), 1);
  /* a period may be an interval */
  const cap2 = w.capture(BASIC()).capSha;
  const iv = await w.wb.addWorkbook({ ...good, captureSha: cap2, period: { from: "2024-07-01", to: "2025-06-30" } });
  assert.equal(rec(iv).ok, true);
  assert.deepEqual(at(await w.wb.readWorkbook({ captureSha: cap2, project: w.P, viewer: V("bob") }), "workbook", "period"), { from: "2024-07-01", to: "2025-06-30" });
});

test("R2 readWorkbook answers bindings, inputs, latest recompute, lint, method notes, checks, grade facts and the disclosure, and never recomputes", async () => {
  let calls = 0;
  const notEnabled = await recomputeNotEnabled();
  const w = await seeded({ recompute: async () => { calls++; return notEnabled; } });
  const r = await w.wb.readWorkbook({ ...w.at, viewer: V("bob") });
  for (const k of ["workbook", "bindings", "inputs", "recompute", "lint", "method_notes", "checks", "grade_facts", "disclosure"])
    assert.ok(k in r, k);
  assert.equal(rec(r).recompute, null);
  assert.match(str(at(r, "disclosure", "text")), /^not recomputed here/);
  await w.wb.recompute({ ...w.at, by: V("bob") });
  assert.equal(calls, 1);
  for (let i = 0; i < 3; i++) await w.wb.readWorkbook({ ...w.at, viewer: V("carol") });
  await w.wb.inputsOf({ ...w.at, viewer: V("bob") });
  await w.wb.lint({ ...w.at, viewer: V("bob") });
  assert.equal(calls, 1, "no read asks the engine");
  const again = await w.wb.readWorkbook({ ...w.at, viewer: V("bob") });
  assert.equal(at(again, "recompute", "status"), word("workbooks.recomputed"), "the latest recompute");
  assert.equal(w.count("workbook_recomputes"), 1, "reads write nothing");
  assert.equal(at(again, "inputs", "length"), 3);
  assert.equal(at(again, "lint", "length"), 1);
});

test("R13 a workbook whose project, capture or any bound source the viewer may not see is withheld whole: every read and act answers it exactly as an absent one", async () => {
  const w = await seeded();
  const t = await w.table([["amount", "number"]], [["1200.50"], ["300"], ["99.5"]]);
  assert.equal(rec(await w.wb.bind({ ...w.at, range: "Model!B2:B4", input: { table: t, range: "A1:A3" }, by: V("bob") })).ok, true);
  /** @param {unknown} r @returns {Rec} */
  const absentOf = (r) => { const { capture_sha, project, ...rest } = rec(r); return rest; };
  const absent = absentOf(await w.wb.readWorkbook({ captureSha: "a".repeat(64), project: w.P, viewer: V("bob") }));
  /** @param {string | undefined} viewer @returns {Promise<object[]>} */
  const reads = async (viewer) => [
    await w.wb.readWorkbook({ ...w.at, viewer }), await w.wb.inputsOf({ ...w.at, viewer }), await w.wb.lint({ ...w.at, viewer }),
    await w.wb.bind({ ...w.at, range: "Model!B2:B2", input: { table: t, range: "A1:A1" }, by: viewer }),
    await w.wb.explainLint({ ...w.at, finding: { kind: "constant_in_formula", cell: "Model!B6" }, note: "n", by: viewer }),
    await w.wb.recordMethodNote({ ...w.at, purpose: "p", sources: ["s"], steps: "s", limitations: "l", by: viewer }),
    await w.wb.recordCheck({ ...w.at, outcome: "agrees", by: viewer }),
  ];
  /** @param {string | undefined} viewer @param {string} why */
  const absentAll = async (viewer, why) => {
    for (const r of await reads(viewer)) assert.deepEqual(absentOf(r), absent, `${why}: ${JSON.stringify(r).slice(0, 100)}`);
    assert.deepEqual(absentOf(await w.wb.recompute({ ...w.at, by: viewer })), absent, why);
  };
  /* the project: dave has not joined it */
  await absentAll(V("dave"), "a project out of sight");
  await absentAll(undefined, "no viewer");
  await absentAll("", "an empty viewer");
  /* a bound source out of sight: carol may see the project, not a table filed in bob's own project */
  for (const r of (await reads(V("carol"))).slice(0, 3)) assert.equal(rec(r).ok, true, "carol sees it while she sees every bound table");
  const own = w.project("Bob's own", "bob");
  const t2 = await w.table([["amount", "number"]], [["300"]], { project: own });
  const b2 = await w.wb.bind({ ...w.at, range: "Model!B3", input: { table: t2, range: "A1" }, by: V("bob") });
  assert.equal(rec(b2).ok, true);
  await absentAll(V("carol"), "a bound table out of sight");
  assert.equal(rec(await w.wb.readWorkbook({ ...w.at, viewer: V("bob") })).ok, true, "bob still sees it");
  /* an unbound binding's source is still shown, so it still withholds */
  assert.equal(rec(await w.wb.unbind({ bindingId: at(b2, "binding", "binding_id"), reason: "wrong table", by: V("bob") })).ok, true);
  await absentAll(V("carol"), "an unbound binding's source out of sight");
  /* an extent out of sight. D54: alice, an administrator neither invited nor joined to the hidden project P, sees it at
     EXISTENCE only, so the workbook is absent to her until bob invites her; invited, she sees P and binds */
  const w2 = await seeded();
  const hiddenP = w2.project("Private", "alice");
  const fig = w2.figure("$1,200.50", { project: hiddenP });
  const bindFig = () => w2.wb.bind({ ...w2.at, range: "Model!B2", input: { extent: fig.contentId }, by: V("alice") });
  assert.deepEqual(absentOf(await bindFig()), absent, "D54: an administrator not invited to the hidden project");
  assert.equal(w2.count("workbook_bindings"), 0, "and nothing is bound");
  assert.equal(w2.membership.projectInvite({ projectId: w2.P, handle: "h_alice", by: "bob" }).ok, true);
  assert.equal(rec(await bindFig()).ok, true, "an invited administrator sees P and the extent");
  for (const r of [await w2.wb.readWorkbook({ ...w2.at, viewer: V("bob") }), await w2.wb.inputsOf({ ...w2.at, viewer: V("bob") })])
    assert.deepEqual(absentOf(r), absent, "bob may not see the bound extent");
  /* the capture: its home moved into a project bob may not see */
  const w3 = await seeded();
  const home3 = w3.prov.homeOf(w3.cap);
  if (!home3) throw new TypeError("the capture has a home");
  w3.st.sql.exec(`UPDATE bundles SET project=? WHERE bundle_id=?`, w3.project("Private", "alice"), home3.bundleId);
  w3.membership.reindexProjectSight();
  assert.deepEqual(absentOf(await w3.wb.readWorkbook({ ...w3.at, viewer: V("carol") })), absent, "a capture out of sight");
  /* a machine viewer sees it */
  assert.equal(rec(await w.wb.readWorkbook({ ...w.at, viewer: MACHINE })).ok, true);
  /* D54: an administrator, the founder included, neither invited nor joined to a hidden project never sees its
     contents: P's workbook is withheld from each exactly as an absent one, and every act on it writes nothing */
  const w4 = await seeded();
  const before = w4.snapshot();
  for (const viewer of [V("alice"), "admin", V("admin")]) {
    for (const r of [await w4.wb.readWorkbook({ ...w4.at, viewer }), await w4.wb.inputsOf({ ...w4.at, viewer }), await w4.wb.lint({ ...w4.at, viewer }),
                     await w4.wb.recordCheck({ ...w4.at, outcome: "agrees", by: viewer }), await w4.wb.recompute({ ...w4.at, by: viewer })])
      assert.deepEqual(absentOf(r), absent, `D54, ${viewer}: ${JSON.stringify(r).slice(0, 100)}`);
  }
  assert.deepEqual(w4.snapshot(), before, "D54: no act of an uninvited administrator wrote");
  /* the negative control: P set discoverable by its owner, administrators and the founder see it whole again; a member
     outside it still does not (a discoverable project's EXISTENCE never shows its contents) */
  assert.equal(w4.membership.projectVisibilitySet({ projectId: w4.P, setting: "discoverable", by: "bob" }).ok, true);
  for (const viewer of [V("alice"), "admin", V("admin")])
    assert.equal(rec(await w4.wb.readWorkbook({ ...w4.at, viewer })).ok, true, `${viewer} sees a discoverable project's workbook`);
  assert.deepEqual(absentOf(await w4.wb.readWorkbook({ ...w4.at, viewer: V("dave") })), absent, "dave, a member outside it, still does not");
});

test("R18 the tables are declared through record-core.declareTable, export yes, keyed to their project for purge; a purge of the project clears them", async () => {
  const w = await seeded();
  const decl = w.record.declaredTables().filter((d) => d.module === "workbooks");
  assert.deepEqual(decl.map((d) => d.name), WORKBOOKS_TABLES.map((t) => t.name));
  assert.deepEqual(decl.map((d) => d.name).sort(), ["workbook_bindings", "workbook_cells", "workbook_checks", "workbook_lint_notes",
    "workbook_method_notes", "workbook_recomputes", "workbooks"]);
  for (const d of decl) {
    assert.equal(d.export, "yes", d.name);
    assert.deepEqual(d.keys, ["project"], d.name);
    assert.equal(d.purge, "clear", d.name);
  }
  const t = await w.table([["amount", "number"]], [["1"]]);
  await w.wb.bind({ ...w.at, range: "Model!B3", input: { table: t, range: "A1" }, by: V("bob") });
  await w.wb.recordMethodNote({ ...w.at, purpose: "p", sources: ["s"], steps: "s", limitations: "l", by: V("bob") });
  await w.wb.recordCheck({ ...w.at, outcome: "agrees", by: V("carol") });
  await w.wb.recompute({ ...w.at, by: V("bob") });
  await w.wb.explainLint({ ...w.at, finding: { kind: "constant_in_formula", cell: "Model!B6" }, note: "a markup", by: V("bob") });
  const other = w.project("Other", "bob");
  const cap2 = w.capture(BASIC()).capSha;
  await w.wb.addWorkbook({ captureSha: cap2, question: "q", period: "p", project: other, by: V("bob") });
  for (const d of decl) assert.ok(w.count(d.name) > 0, `${d.name} holds rows`);
  w.record.transact(() => w.record.purge({ bundleId: w.P }));
  for (const d of decl) assert.equal(w.rows(`SELECT COUNT(*) AS n FROM ${d.name} WHERE project=?`, w.P)[0].n, 0, `${d.name} cleared`);
  assert.equal(w.rows(`SELECT COUNT(*) AS n FROM workbooks WHERE project=?`, other)[0].n, 1, "another project's workbook stays");
});
