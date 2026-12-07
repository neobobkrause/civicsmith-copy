/* workbooks: the ops map (R15). Each arm drives its service; a read takes the viewer from the URL, an act its fields
   (with the control plane's `by`) from the body, never a viewer from the body. */
import test from "node:test";
import assert from "node:assert/strict";
import { seeded, BASIC, V } from "./fixture.mjs";
import { workbooksOps, WORKBOOKS_OPS } from "../../../src/workbooks/index.mjs";
import { METHOD } from "../../../src/calc-grammar/index.mjs";
import { idPattern } from "../../../src/record-grammar/index.mjs";
import { word } from "../../../src/setup-words/index.mjs";

/** A read's query: the read's arguments and the control plane's stamps. @typedef {{calc?: string, capture?: string, project?: string, viewer?: string}} Query */
/* the query's members are written in the order every query here names them */
/** @param {Query} q @returns {URL} */
const url = (q) => {
  /** @type {Array<[string, string | undefined]>} */
  const named = [["calc", q.calc], ["capture", q.capture], ["project", q.project], ["viewer", q.viewer]];
  const params = new URLSearchParams();
  for (const [k, v] of named) if (v !== undefined) params.append(k, v);
  return new URL(`https://plane/x?${params}`);
};

/* an answer the service states only as an object, read member by member as the assertions read it */
/** @param {unknown} v @returns {v is {readonly [k: string]: unknown}} */
const isRec = (v) => typeof v === "object" && v !== null;
/** @param {unknown} v @returns {{readonly [k: string]: unknown}} */
const rec = (v) => { if (!isRec(v)) throw new TypeError(`not an object: ${String(v)}`); return v; };
/** A member along a path of names and positions. @param {unknown} v @param {...(string | number)} path @returns {unknown} */
const at = (v, ...path) => path.reduce((/** @type {unknown} */ x, k) => rec(x)[k], v);
/** @param {unknown} v @returns {string} */
const str = (v) => { if (typeof v !== "string") throw new TypeError(`not a string: ${String(v)}`); return v; };
/** @typedef {"workbookadd" | "workbookbind" | "workbookunbind" | "workbookrecompute" | "workbooklintexplain" | "workbookmethodnote" | "workbooksecondcheck"} ActOp */

test("R15 workbooksOps publishes one route arm per act and read, each answering what its service answers, stamped by the control plane", async () => {
  const w = await seeded();
  /** @type {Query} */
  const q = { capture: w.cap, project: w.P, viewer: V("carol") };
  const arms = workbooksOps(w.wb, url(q), {});
  assert.deepEqual(Object.keys(arms), [...WORKBOOKS_OPS]);
  assert.deepEqual(WORKBOOKS_OPS, ["workbookadd", "workbook", "workbookbind", "workbookunbind", "workbookinputs", "workbookrecompute",
    "workbooklint", "workbooklintexplain", "workbookmethodnote", "workbooksecondcheck", "workbookexport"]);
  /* reads: the viewer is the URL's stamp */
  assert.deepEqual(await arms.workbook(), await w.wb.readWorkbook({ ...w.at, viewer: V("carol") }));
  assert.deepEqual(await arms.workbookinputs(), await w.wb.inputsOf({ ...w.at, viewer: V("carol") }));
  assert.deepEqual(await arms.workbooklint(), await w.wb.lint({ ...w.at, viewer: V("carol") }));
  assert.equal(at(await workbooksOps(w.wb, url({ ...q, viewer: V("dave") }), { viewer: V("bob") }).workbook(), "reason"), "NO_SUCH_WORKBOOK",
               "a viewer in the body is never read");
  /* acts: the body, with `by` */
  /** @param {ActOp} op @param {object} body @returns {Promise<object>} */
  const act = (op, body) => workbooksOps(w.wb, url({}), body)[op]();
  const cap2 = w.capture(BASIC()).capSha;
  assert.equal(at(await act("workbookadd", { captureSha: cap2, question: "q", period: "p", project: w.P, by: V("bob") }), "ok"), true);
  const t = await w.table([["amount", "number"]], [["300"]]);
  const b = await act("workbookbind", { ...w.at, range: "Model!B3", input: { table: t, range: "A1" }, by: V("bob") });
  assert.equal(at(b, "binding", "agrees"), true);
  assert.equal(at(await act("workbookunbind", { bindingId: at(b, "binding", "binding_id"), reason: "test", by: V("bob") }), "binding", "state"), "unbound");
  assert.equal(at(await act("workbookrecompute", { ...w.at, by: V("bob") }), "recompute", "reason"), "NO_ENGINE");
  assert.equal(at(await act("workbooklintexplain", { ...w.at, finding: { kind: "constant_in_formula", cell: "Model!B6" }, note: "n", by: V("bob") }), "ok"), true);
  assert.equal(at(await act("workbookmethodnote", { ...w.at, purpose: "p", sources: ["s"], steps: "s", limitations: "l", by: V("bob") }), "ok"), true);
  assert.equal(at(await act("workbooksecondcheck", { ...w.at, outcome: "agrees", by: V("bob") }), "reason"), "SELF_CHECK");
  assert.equal(at(await act("workbooksecondcheck", { ...w.at, outcome: "agrees", by: V("carol") }), "ok"), true);
  const read = await w.wb.readWorkbook({ ...w.at, viewer: V("bob") });
  assert.deepEqual([at(read, "bindings", "length"), at(read, "method_notes", "length"), at(read, "checks", "length"), at(read, "recompute", "status")], [1, 1, 1, word("workbooks.recomputed")]);
  assert.equal(at(read, "lint", 0, "notes", 0, "by"), V("bob"));
  /* the export: bytes as base64 */
  const recipe = { method: METHOD, inputs: [{ name: "x", kind: "table" }], steps: [{ op: "sum", as: "s", from: "x", field: "amount" }], output: "s" };
  const calcId = await w.calc({ inputs: [{ name: "x", table: t }], recipe, kind: "total" });
  const ex = await workbooksOps(w.wb, url({ calc: calcId, viewer: V("bob") }), {}).workbookexport();
  assert.equal(at(ex, "found"), true);
  assert.equal(at(ex, "bytes"), undefined);
  /* the id is the one calculations minted, in its opaque form (record-grammar R46), never a sequential guess */
  const calcPattern = idPattern("CALC");
  if (!calcPattern) throw new TypeError("record-grammar has no pattern for CALC");
  assert.match(calcId, calcPattern);
  const exported = await w.wb.exportRecipe({ calcId, viewer: V("bob") });
  const direct = "bytes" in exported ? exported.bytes : undefined;
  assert.deepEqual(new Uint8Array(Buffer.from(str(at(ex, "bytes_base64")), "base64")), direct);
  assert.deepEqual(await workbooksOps(w.wb, url({ calc: calcId }), {}).workbookexport(), { ok: true, found: false }, "no viewer stamped");
});

