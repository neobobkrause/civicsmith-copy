/* pdf-reader: requirement-named tests for the memory a very large page takes (R41, R22: "1,000 light pages and one 40 MiB page"
 * under a 128 MB heap; the page bound is 64 MiB), at the module's interface, in a process of its own whose V8 heap is held to
 * 128 MB, the object's. The content is text-dense: every line is its own `BT ... Tj ET`. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { deflateSync } from "node:zlib";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { doc } from "./pdf.mjs";

const CHILD = fileURLToPath(new URL("./memory-child.mjs", import.meta.url));
const SENTENCE = "the council adopted the budget for the year";
const LINE = `BT /F1 12 Tf 40 700 Td (${SENTENCE}) Tj ET\n`;

/** @typedef {{ code: number | null, signal: string | null, out: string, err: string }} ChildRun how a child process ended, and what it printed */
/** @typedef {{ ok: boolean, pages: number, first: string, last: string, said: number, marked: string[], notes: string[] }} BigPageOut memory-child's `bigpage` answer */

/** memory-child.mjs's `bigpage` reading of `file` in a heap of `heapMB`.
 * @param {string} file
 * @param {number} heapMB
 * @returns {Promise<ChildRun>} */
function child(file, heapMB) {
  return new Promise((resolve) => {
    const p = spawn(process.execPath, ["--expose-gc", `--max-old-space-size=${heapMB}`, CHILD, "bigpage", file, SENTENCE], { stdio: ["ignore", "pipe", "pipe"] });
    let out = "", err = "";
    p.stdout.on("data", (/** @type {Buffer} */ d) => (out += d));
    p.stderr.on("data", (/** @type {Buffer} */ d) => (err += d));
    p.on("close", (/** @type {number | null} */ code, /** @type {string | null} */ signal) => resolve({ code, signal, out, err }));
  });
}

/** A file of three pages whose second is `mb` MiB of text lines, read in a child whose heap is `heapMB`.
 * @param {number} mb
 * @param {number} heapMB
 * @returns {Promise<{ lines: number, r: ChildRun }>} the lines written, and the child's run */
async function readPage(mb, heapMB) {
  const lines = Math.ceil((mb * 1048576) / LINE.length);
  const z = new Uint8Array(deflateSync(Buffer.from(LINE.repeat(lines), "latin1"), { level: 6 }));
  const dir = mkdtempSync(join(tmpdir(), "pdf-bigpage-"));
  try {
    const file = join(dir, "page.pdf");
    writeFileSync(file, doc([{ content: "BT /F1 12 Tf 40 700 Td (first page) Tj ET" }, { content: { dict: "/Filter /FlateDecode", data: z } }, { content: "BT /F1 12 Tf 40 700 Td (last page) Tj ET" }]));
    const r = await child(file, heapMB);
    return { lines, r };
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

/** One page of `mb` MiB of text among light ones, read whole in a 128 MB heap: what it says is what was written.
 * @param {number} mb
 * @returns {Promise<void>} */
async function readsWhole(mb) {
  const { lines, r } = await readPage(mb, 128);
  assert.equal(r.code, 0, `the reading did not complete in a 128 MB heap: ${r.err.split("\n").find((l) => /FATAL|heap/.test(l)) ?? r.signal}`);
  const m = /** @type {BigPageOut} */ (JSON.parse(r.out));
  assert.equal(m.ok, true);
  assert.equal(m.pages, 3);
  assert.equal(m.first, "first page");
  assert.equal(m.last, "last page");
  assert.equal(m.said, lines, "every line of the page is in its text");
  assert.deepEqual(m.marked, [], "nothing on the pages is stated unread");
}
test("R41, R22: one 40 MiB page of text among light ones is read whole in a 128 MB heap, and says what it says", () => readsWhole(40));
test("R41, R22: one 60 MiB page of text among light ones is read whole in a 128 MB heap, and says what it says", () => readsWhole(60));
