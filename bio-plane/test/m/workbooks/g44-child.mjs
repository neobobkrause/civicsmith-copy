/* A child process for g44-large.test.mjs: the real workbooks module over the fixture's world, run under the old-space
   limit its parent sets. Reads a package from a file, then does one job and prints one JSON line a step. Not a test.
     node --import <platform-sqlite> --expose-gc --max-old-space-size=N g44-child.mjs <file> add|lifecycle|x20|old [cells]
   `x20` is `lifecycle` with a binding of the first three constants to a captured table between the add and the reads. */
import { readFileSync } from "node:fs";
import { world, BASIC, V } from "./fixture.mjs";
import { workbooksOps } from "../../../src/workbooks/index.mjs";
/** @import { Row } from "./fixture.mjs" */

/** An answer of workbooks', read member by member. @typedef {{readonly [member: string]: unknown}} Answer */
/** The collector `--expose-gc` gives. @typedef {() => void} Collect */
/** @param {unknown} v @returns {v is Answer} */
const isAnswer = (v) => !!v && typeof v === "object";
/** @param {unknown} v @returns {Answer} */
const answer = (v) => { if (!isAnswer(v)) throw new TypeError(`not an answer: ${String(v)}`); return v; };
/** @param {unknown} f @returns {f is Collect} */
const isCollect = (f) => typeof f === "function";

const [file, job, extra] = process.argv.slice(2);
if (file === undefined) throw new TypeError("g44-child: no file named");
const bytes = file === "-" ? null : new Uint8Array(readFileSync(file));
/* the stub engine answers every formula cell, as the real engine's answer does (workbooks pairs it with every cell) */
/** The world the engine reads, once it is made. @type {{rows: (q: string, ...a: unknown[]) => Row[]} | undefined} */
let made;
const engine = async () => {
  if (!made) throw new TypeError("g44-child: the engine is asked before the world is made");
  return { ok: true, engine: "stub", engine_version: "0",
    cells: made.rows(`SELECT sheet, cell, type, cached FROM workbook_cells WHERE formula IS NOT NULL`)
      .map((c) => ({ source: { ref: `${c.sheet}!${c.cell}` }, type: "number", value: c.cached })) };
};
const w = world({ recompute: engine });
made = w;
for (const m of ["alice", "bob", "carol"]) if (m === "alice") w.member(m, { role: "admin" }); else w.member(m);
const P = w.project("Rates", "bob", ["carol"]);
w.P = P;
const cap = w.capture(bytes || BASIC()).capSha;
/** @type {unknown} */
const global = globalThis;
const gc = global && typeof global === "object" && "gc" in global ? global.gc : undefined;
if (!isCollect(gc)) throw new TypeError("g44-child: run with --expose-gc");
gc(); gc();
const idleMB = process.memoryUsage().heapUsed / 1e6;
const url = () => new URL(`https://x/?${new URLSearchParams({ capture: cap, project: P, viewer: V("bob") })}`);
const body = { captureSha: cap, question: "What does it cost?", period: "FY2025", project: P, by: V("bob") };
/** @param {URL} [u] @param {unknown} [b] */
const ops = (u = url(), b = body) => workbooksOps(w.wb, u, b);
/** @param {unknown} r */
const brief = (r) => { const s = JSON.stringify(r), a = answer(r); return { ok: a.ok === true, reason: a.reason ?? null, cells: a.cells ?? null, bound_cells: a.bound_cells ?? null,
  condition: a.condition ?? null, size: a.size ?? null, bound: a.bound ?? null, already: a.already ?? null, limit: a.limit ?? null,
  dropped: a.dropped ?? null, answerBytes: s.length }; };
/* each step prints its line as it ends, so a child that dies leaves the steps it passed */
const out = new Map(/** @type {Array<[string, unknown]>} */ ([]));
/** @param {string} k @param {unknown} v */
const emit = (k, v) => { out.set(k, v); process.stdout.write(JSON.stringify(Object.fromEntries([[k, v]])) + "\n"); };
emit("idleMB", idleMB);
const before = JSON.stringify(w.snapshot());

if (job === "old") {
  /* a workbook stored by the old code: a small one, then rows inserted past the bound as the old add would have */
  emit("setup", brief(await ops().workbookadd()));
  const n = Number(extra);
  w.st.transactionSync(() => {
    for (let i = 0; i < n; i++)
      w.st.sql.exec(`INSERT OR IGNORE INTO workbook_cells (capture_sha, project, sheet, cell, r, c, type, value, formula, cached) VALUES (?,?,?,?,?,?,?,?,?,?)`,
                    cap, P, "Model", `A${100 + i}`, 100 + i, 1, "number", String(i), null, null);
  });
  emit("stored", w.count("workbook_cells"));
} else {
  const added = brief(await ops().workbookadd());
  emit("add", added);
  emit("changed", JSON.stringify(w.snapshot()) !== before);
  emit("cells", w.count("workbook_cells"));
}
if (job !== "add" && (job === "old" || answer(out.get("add")).ok)) {
  if (job === "x20") {
    const t = await w.table([["amount", "number"]], [["1"], ["1"], ["1"]]);
    const b = answer(await w.wb.bind({ captureSha: cap, project: P, range: "Big!A1:A3", input: { table: t, range: "A1:A3" }, by: V("bob") }));
    const binding = isAnswer(b.binding) ? b.binding : undefined;
    emit("bind", { ok: b.ok === true, reason: b.reason ?? null, agrees: binding?.agrees ?? null, compared: binding?.compared ?? null });
  }
  emit("read", brief(await ops().workbook()));
  emit("lint", brief(await ops().workbooklint()));
  emit("inputs", brief(await ops().workbookinputs()));
  const lint = answer(await w.wb.lint({ captureSha: cap, project: P, viewer: V("bob") }));
  const findings = lint.findings;
  const f = lint.ok && (isAnswer(findings) ? findings[0] : undefined);
  emit("explain", brief(await ops(url(), { ...body, finding: isAnswer(f) ? { kind: f.kind, cell: f.cell } : { kind: "constant_in_formula", cell: "Model!B6" }, note: "a note" }).workbooklintexplain()));
  const re = await ops().workbookrecompute();
  const recompute = isAnswer(re) && isAnswer(re.recompute) ? re.recompute : undefined;
  const counts = recompute && isAnswer(recompute.counts) ? recompute.counts : undefined;
  emit("recompute", { ...brief(re), status: recompute?.status ?? null, compared: counts?.compared ?? null });
}
emit("endMB", process.memoryUsage().heapUsed / 1e6);
