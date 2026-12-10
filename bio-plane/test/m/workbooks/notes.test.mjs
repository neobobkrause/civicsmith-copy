/* workbooks: the method note (R10), the second member's check (R11), not a gate (R16), and what is computed and stored
   (R17). */
import test from "node:test";
import assert from "node:assert/strict";
import { seeded, xlsx, V, MACHINE } from "./fixture.mjs";
import { xlsxEntry } from "../../../src/formats-xlsx.mjs";
import { zipStored } from "../../../src/workbooks/xlsxwrite.mjs";

/** What `recordMethodNote` takes. @typedef {{captureSha?: unknown, project?: unknown, purpose?: unknown, sources?: unknown, steps?: unknown, limitations?: unknown, by?: unknown}} NoteArgs */
/** A field of a method note. @typedef {"purpose" | "sources" | "steps" | "limitations"} NoteField */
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
const NOTE = { purpose: "The cost of the service per resident.", sources: ["the FY2025 adopted budget", "the census"],
               steps: "Sum the three lines; divide by residents.", limitations: "One year; the census is a 2020 count." };

test("R10 recordMethodNote requires each field (NO_PURPOSE, NO_SOURCES, NO_STEPS, NO_LIMITATIONS); a new note supersedes the last and every note is kept with who and when", async () => {
  const w = await seeded();
  const before = w.snapshot();
  /** @type {Array<[NoteField, string]>} */
  const order = [["purpose", "NO_PURPOSE"], ["sources", "NO_SOURCES"], ["steps", "NO_STEPS"], ["limitations", "NO_LIMITATIONS"]];
  /** @type {NoteArgs} */
  const call = { ...w.at, purpose: " ", sources: [], steps: "", limitations: null, by: V("bob") };
  for (const [field, code] of order) {
    assert.equal(codeOf(await w.wb.recordMethodNote(call)), code, field);
    call[field] = NOTE[field];
  }
  for (const sources of [undefined, "", [" "], [null]]) assert.equal(codeOf(await w.wb.recordMethodNote({ ...w.at, purpose: NOTE.purpose, sources, steps: NOTE.steps, limitations: NOTE.limitations, by: V("bob") })), "NO_SOURCES");
  assert.deepEqual(w.snapshot(), before, "a refused note writes nothing");
  w.clock.now = "2026-10-06T08:00:00.000Z";
  assert.equal(rec(await w.wb.recordMethodNote({ ...w.at, purpose: NOTE.purpose, sources: NOTE.sources, steps: NOTE.steps, limitations: NOTE.limitations, by: V("bob") })).ok, true);
  w.clock.now = "2026-10-06T09:00:00.000Z";
  assert.equal(rec(await w.wb.recordMethodNote({ ...w.at, purpose: NOTE.purpose, sources: "the FY2026 budget", steps: NOTE.steps, limitations: "Two years.", by: V("carol") })).ok, true);
  const notes = at(await w.wb.readWorkbook({ ...w.at, viewer: V("bob") }), "method_notes");
  assert.equal(at(notes, "length"), 2, "every note kept");
  assert.deepEqual(list(notes).map((n) => [rec(n).by, rec(n).at, rec(n).current]), [[V("bob"), "2026-10-06T08:00:00.000Z", false], [V("carol"), "2026-10-06T09:00:00.000Z", true]]);
  assert.deepEqual(at(notes, "0", "sources"), NOTE.sources);
  assert.deepEqual(at(notes, "1", "sources"), ["the FY2026 budget"]);
  assert.equal(at(notes, "1", "limitations"), "Two years.");
});

test("R11 recordCheck is refused SELF_CHECK for the workbook's author and UNKNOWN_OUTCOME outside agrees, disagrees, could_not_check; a check is disclosed on every read with who and when; nothing refuses, waits or warns for want of one", async () => {
  const w = await seeded();
  const plain = await w.wb.readWorkbook({ ...w.at, viewer: V("bob") });
  assert.deepEqual(rec(plain).checks, [], "no check: the read answers as fully");
  assert.ok(!/check/i.test(JSON.stringify({ ...plain, checks: undefined, grade_facts: undefined })), "no warning for want of one");
  assert.equal(codeOf(await w.wb.recordCheck({ ...w.at, outcome: "agrees", by: V("bob") })), "SELF_CHECK");
  for (const outcome of ["ok", "", undefined, "AGREES"]) assert.equal(codeOf(await w.wb.recordCheck({ ...w.at, outcome, by: V("carol") })), "UNKNOWN_OUTCOME");
  w.clock.now = "2026-10-06T10:00:00.000Z";
  for (const outcome of ["agrees", "disagrees", "could_not_check"])
    assert.equal(rec(await w.wb.recordCheck({ ...w.at, outcome, note: outcome === "disagrees" ? "B4 should be 99.95" : undefined, by: V("carol") })).ok, true);
  /* D54: alice, an administrator neither invited nor joined to the hidden project P, is answered as for an absent
     workbook and records nothing; invited by its owner, she is a second member like any other */
  assert.equal(codeOf(await w.wb.recordCheck({ ...w.at, outcome: "agrees", by: V("alice") })), "NO_SUCH_WORKBOOK", "D54: an uninvited administrator");
  assert.equal(w.membership.projectInvite({ projectId: w.P, handle: "h_alice", by: "bob" }).ok, true);
  assert.equal(rec(await w.wb.recordCheck({ ...w.at, outcome: "agrees", by: V("alice") })).ok, true, "an invited administrator who is not the author");
  for (const viewer of [V("bob"), V("carol"), MACHINE]) {
    const checks = at(await w.wb.readWorkbook({ ...w.at, viewer }), "checks");
    assert.deepEqual(list(checks).map((c) => [rec(c).outcome, rec(c).by, rec(c).at]), [["agrees", V("carol"), "2026-10-06T10:00:00.000Z"],
      ["disagrees", V("carol"), "2026-10-06T10:00:00.000Z"], ["could_not_check", V("carol"), "2026-10-06T10:00:00.000Z"],
      ["agrees", V("alice"), "2026-10-06T10:00:00.000Z"]]);
    assert.equal(at(checks, "1", "note"), "B4 should be 99.95");
  }
});

test("R16 not a gate: with a differing recompute, lint findings, unbound inputs and no second check, every act of this module and of others still answers as it would without them", async () => {
  const w = await seeded({ recompute: async () => ({ ok: true, engine: "ironcalc", engine_version: "x", cells: [
    { source: { ref: "Model!B5" }, value: 1599, type: "number", volatile: false },
    { source: { ref: "Model!B6" }, value: 1, type: "number", volatile: false }] }) });
  const t = await w.table([["amount", "number"]], [["1"]]);
  assert.equal(at(await w.wb.recompute({ ...w.at, by: V("bob") }), "recompute", "status"), "differs");
  assert.ok(list(at(await w.wb.lint({ ...w.at, viewer: V("bob") }), "findings")).length > 0);
  assert.equal(at(await w.wb.bind({ ...w.at, range: "Model!B2", input: { table: t, range: "A1" }, by: V("bob") }), "binding", "agrees"), false);
  /* this module's own acts and reads proceed */
  assert.equal(rec(await w.wb.recordMethodNote({ ...w.at, purpose: NOTE.purpose, sources: NOTE.sources, steps: NOTE.steps, limitations: NOTE.limitations, by: V("bob") })).ok, true);
  assert.equal(rec(await w.wb.readWorkbook({ ...w.at, viewer: V("carol") })).ok, true);
  assert.equal(rec(await w.wb.recompute({ ...w.at, by: V("bob") })).ok, true);
  /* other modules' acts proceed: a capture promoted into the project, a passage minted, a project made, a workbook added */
  const doc = w.capture("another document", { project: w.P });
  const m = w.content.mint({ bundleId: doc.bundleId, captureSha: doc.capSha, extent: { kind: "pdf-page", page: 0 }, mintedBy: V("bob") });
  assert.equal(m.ok, true);
  assert.ok(w.project("Next", "carol"));
  const cap = w.capture(xlsx([{ name: "S", cells: { A1: { n: "1" }, Z9: { s: `${Math.random()}` } } }])).capSha;
  assert.equal(rec(await w.wb.addWorkbook({ captureSha: cap, question: "q", period: "p", project: w.P, by: V("bob") })).ok, true);
  /* no answer of this module states a gate */
  const read = JSON.stringify(await w.wb.readWorkbook({ ...w.at, viewer: V("bob") }));
  assert.ok(!/"(blocked|gate|refuse[sd]?|warning)"/i.test(read));
  /* it registers no step, listener or store gate with record-core: its declarations are its tables alone */
  for (const table of ["workbooks", "workbook_cells", "workbook_bindings", "workbook_recomputes"])
    assert.equal(w.record.storeGate("workbooks", table, {}, "insert"), null);
});

test("R17 no macro is run, no external link followed, no formula evaluated here: the cells held are the file's own, every number recorded by a recompute is the engine's or the file's, and nothing is fetched", async () => {
  /* a workbook carrying a VBA project and an external reference */
  const base = xlsx([{ name: "S", cells: { A1: { n: "2" }, A2: { f: "A1*3", v: "7" }, A3: { f: "[1]Other!A1", v: "5" }, Z9: { s: `${Math.random()}` } } }]);
  const entries = await unzip(base);
  entries.push(["xl/vbaProject.bin", new Uint8Array([1, 2, 3])]);
  const bytes = zipStored(entries);
  /** @type {string[]} */
  const fetched = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (/** @type {unknown} */ u) => { fetched.push(String(u)); throw new Error("no network in this module"); };
  try {
    const w = await seeded({ recompute: async () => ({ ok: true, engine: "ironcalc", engine_version: "x", macros_present: true, cells: [
      { source: { ref: "S!A2" }, value: 6, type: "number", volatile: false }] }) }, bytes);
    /* the cells held are exactly office-readers' cells */
    const t = await xlsxEntry.text(bytes);
    if (!t.ok) throw new TypeError(`expected the reading, got ${JSON.stringify(t)}`);
    const want = t.sheets.flatMap((s) => { const cells = s.cells; if (!cells) throw new TypeError(`sheet ${s.name} without its cells`); return cells.map((c) => [s.name, at(c, "source", "cell"), c.type, c.value, c.formula, c.cached]); });
    const held = w.rows(`SELECT sheet, cell, type, value, formula, cached FROM workbook_cells ORDER BY r, c`).map((/** @type {object} */ r) => Object.values(r));
    assert.deepEqual(held.sort(), want.sort());
    assert.equal(w.rows(`SELECT cached FROM workbook_cells WHERE cell='A2'`)[0].cached, "7", "the file's cached 7 kept, never recomputed to 6 here");
    const r = at(await w.wb.recompute({ ...w.at, by: V("bob") }), "recompute");
    assert.deepEqual(rec(r).differing, [{ cell: "S!A2", cached: "7", cached_type: "number", engine_value: 6, engine_type: "number" }]);
    assert.equal(at(r, "counts", "not_recomputed"), 1, "the external reference is the engine's to refuse, never followed here");
    const read = await w.wb.readWorkbook({ ...w.at, viewer: V("bob") });
    assert.equal(at(read, "recompute", "differing", "0", "engine_value"), 6);
    assert.deepEqual(fetched, [], "nothing fetched");
  } finally { globalThis.fetch = realFetch; }
});

/* The entries of a stored zip (the fixture's own), as [name, bytes]. */
/** @param {Uint8Array} bytes @returns {Promise<Array<[string, Uint8Array]>>} */
async function unzip(bytes) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  /** @type {Array<[string, Uint8Array]>} */
  const out = [];
  let at = 0;
  while (dv.getUint32(at, true) === 0x04034b50) {
    const size = dv.getUint32(at + 18, true), nameLen = dv.getUint16(at + 26, true), extra = dv.getUint16(at + 28, true);
    const name = new TextDecoder().decode(bytes.subarray(at + 30, at + 30 + nameLen));
    const start = at + 30 + nameLen + extra;
    out.push([name, bytes.slice(start, start + size)]);
    at = start + size;
  }
  return out;
}
