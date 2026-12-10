/* plane R86 (proposed, fix round 6, G48; K4673, K4685; docprofile R5, R19, R38), THE COMPOSITION OF THE CLASSIFICATION: the one place that registers all 17 real types (`registerReaders()`) and reads every
   module's fixtures through them. (c1) The shared second pass and the bounded view change no answer for a text under the bound: `doctypeFor` and `readText` over every doctype, roster, budget and court fixture
   give, byte for byte, what the 17 types gave on the tip before G48 (`fixtures/g48-plane-answers.json`, recorded by `make-g48-plane-answers.mjs` on 713e63be2e), and `also` is `alsoFor`'s. (c2) A 3 MiB sheet of a
   roster's, a directory's, a chart's, a budget table's and a budget volume's rows is classified from a stated view and gets the type, confidence and `also` keys the whole text gets; a 1 MiB sheet is classified whole,
   stating nothing. (c3) The named limit: a block an absolute-count type needs (an enacting clause and recitals, a masthead and motions, file-number lines and item blocks, a report's lines, a directory) set wholly in a
   gap between the view's windows is not seen (generic, `classified_over` stated) while the whole text gives the type; the same block in a window gives the type. Each difference is pinned and fails loudly if it moves. */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { corpus } from "./g48-corpus.mjs";
import { flattenText, identify, doctypeFor, alsoFor, readText } from "../../../../docprofile/registry.mjs";
import { budgetVolumeText } from "../../../../roster-reader/test/shape-texts.mjs";
import { view as dtView, PORT_ALDER, PA_BYLAW, PA_MINUTES, PA_AGENDA, PA_REPORT, PA_DIRECTORY } from "../../../../doctypes/test/fixtures.mjs";
import { firstView as budgetView } from "../../../../budget-doctypes/test/helpers.mjs";
/** @import { DoctypeContext } from "../../../../docprofile/doctypes/index.mjs" */
/** @import { DoctypeAnswer, AlsoEntry } from "../../../../docprofile/doctypes/registry.mjs" */
/** @import { Reading } from "../../../../docprofile/readtext.mjs" */
/** @import { ClassifiedOver } from "../../../../docprofile/classify-view.mjs" */

/* A stand-in past a provider's stated kind, handed as it is: its kind left unstated until the provider takes what this
   file hands (ARCH, "A conversion leaves unstated what a provider cannot yet take"). Here: the corpus's context of each
   reading (`g48-corpus.mjs`' `corpus()` states none yet; it gathers other modules' fixtures), handed to docprofile as its
   `DoctypeContext`; and a supplied text's `pages`, read off a value of no stated kind and handed to docprofile, which states
   them as its own `SuppliedPage[]` (a guard to docprofile's kind would be a hand check on its data; it waits on docprofile). */
/** @param v */
const unstated = (v) => v;
/** A value read by member: a parsed value of the plane's own fixture, read by member (R2). @typedef {{readonly [member: string]: unknown}} Members */
/** Any value but undefined and null is read by member, as the language reads one. @param {unknown} v @returns {v is Members} */
const isThere = (v) => v !== undefined && v !== null;
/** A member read off a value as the language reads it: of undefined or null it throws a `TypeError`, as reading a member
 *  of either did; of any other value it is that member, or undefined. @param {unknown} v @param {...string} path @returns {unknown} */
const get = (v, ...path) => {
  let x = v;
  for (const k of path) {
    if (x === undefined || x === null) throw new TypeError(`Cannot read properties of ${x} (reading '${k}')`);
    x = isThere(x) ? x[k] : undefined;   /* past the line above there is a value, so its member is read */
  }
  return x;
};
/** A value's own keys, as `Object.keys` lists them: of undefined or null it throws the `TypeError` it threw.
 *  @param {unknown} v @returns {string[]} */
const keysOf = (v) => { if (v === undefined || v === null) throw new TypeError("Cannot convert undefined or null to object"); return Object.keys(v); };
/** A value the code below reads a member of: absent, it throws the `TypeError` reading a member of undefined threw.
 *  @template T @param {T | undefined} v @param {string} what @returns {T} */
const must = (v, what) => { if (v === undefined) throw new TypeError(`Cannot read properties of undefined (${what})`); return v; };
/** A list a value holds, its elements read member by member. @typedef {readonly unknown[]} Listed */
/** @param {unknown} v @returns {v is Listed} */
const isList = (v) => Array.isArray(v);
/** The type a reading's recognisers gave, or none where the reading was refused (a refusal holds no `doctype`).
 *  @param {Reading} rt @returns {DoctypeAnswer | undefined} */
const doctypeIn = (rt) => (rt.determined ? rt.doctype : undefined);
/** The type a reading's recognisers gave; of a refusal, which holds none, it throws the `TypeError` reading a member of none threw.
 *  @param {Reading} rt @returns {DoctypeAnswer} */
const doctypeOf = (rt) => must(doctypeIn(rt), "reading a member of rt.doctype");
/** The view a reading was classified from, or none (a refusal holds no `classified_over`).
 *  @param {Reading} rt @returns {ClassifiedOver | undefined} */
const overIn = (rt) => (rt.determined ? rt.classified_over : undefined);
/** The view a reading was classified from; absent, it throws the `TypeError` reading a member of none threw.
 *  @param {Reading} rt @returns {ClassifiedOver} */
const overOf = (rt) => must(overIn(rt), "reading a member of rt.classified_over");

const MiB = 1048576, NOW = "2026-03-20T12:00:00Z";
const recorded = get(JSON.parse(fs.readFileSync(new URL("./fixtures/g48-plane-answers.json", import.meta.url), "utf8")), "readings");
/** Each reading of the corpus by its id: the supplied text and the context it is read in.
 *  @type {Map<string, [unknown, DoctypeContext]>} */
const CORPUS = new Map(corpus().map(([id, s, c]) => {
  /** @type {[string, [unknown, DoctypeContext]]} */
  const entry = [String(id), [s, c]];
  return entry;
}));
/** @param {unknown} supplied @param {DoctypeContext} ctx */
const wholeOf = (supplied, ctx) => {
  const flat = flattenText(supplied), pages = supplied && typeof supplied === "object" && "pages" in supplied && isList(supplied.pages) ? unstated(supplied.pages) : [];
  const dctx = { ...ctx, text: flat.text, pages }, stack = identify(dctx), kctx = { ...dctx, handler: stack.handler, kind: stack.kind };
  return { flat, stack, kctx, d: doctypeFor(kctx) };
};
/** @param {AlsoEntry[] | null | undefined} also */
const keys = (also) => (also || []).map((x) => x.key);
/** `chars` characters made of whole lines of `text`, repeated (a row of the fixture is a row of the sheet)
 *  @param {string} text @param {number} chars @returns {string} */
function repeated(text, chars) {
  const lines = text.split("\n").filter((l) => l.trim());
  /** @type {string[]} */
  const out = []; let n = 0;
  for (let i = 0; n < chars; i++) { const l = must(lines[i % lines.length], "reading 'length' of a line of none"); out.push(l); n += l.length + 1; }
  return out.join("\n");
}
/** @param {string} t */
const sheetOf = (t) => ({ document: t, sheets: [{ name: "Sheet1", text: t }], container: "csv" });
/** The context of a CSV sheet. @type {DoctypeContext} */
const CSV = { content_type: "text/csv" };

test("R86 G48 (c1): doctypeFor and readText over every fixture of the doctype, roster, budget and court modules, through all 17 real types, give what the tip before G48 gave, and also is alsoFor's", () => {
  assert.deepEqual([...CORPUS.keys()], keysOf(recorded));
  let withAlso = 0;
  for (const [id, [supplied, ctx]] of CORPUS) {
    const { flat, kctx, d } = wholeOf(supplied, ctx), rt = readText(supplied, ctx), want = get(recorded, id);
    const dt = doctypeIn(rt), stack = rt.determined ? rt.stack : undefined;
    const got = JSON.parse(JSON.stringify({ chars: flat.text.length, type: d.type.key, confidence: d.confidence, signals: d.signals, considered: d.considered, also: d.also, why: d.why ?? null,
      read: { determined: rt.determined, type: dt && dt.type.key, confidence: dt && dt.confidence, also: dt && dt.also, parse_error: rt.determined ? rt.parse_error : undefined,
              stack: stack && { handler: stack.handler && stack.handler.key, kind: stack.kind } } }));
    assert.deepEqual(got, want, id);
    assert.equal("classified_over" in rt, false, `${id}: nothing here is a sheet over the bound`);
    assert.deepEqual(d.also, alsoFor(kctx, d.type.key), id);
    withAlso += d.also.length ? 1 : 0;
  }
  assert.ok(withAlso >= 1, "the corpus holds a reading with an also");
});

const C2 = [
  ["a staff roster's rows", () => repeated(flattenText(must(CORPUS.get("roster:roster_committee"), "reading '0'")[0]).text, 0), "roster:roster_committee", "staff_roster"],
  ["a staff directory's rows", null, "doctypes:fw20:directory_nss@held", "staff_directory"],
  ["an org chart's rows", null, "roster:chart_opd", "org_chart"],
];
/** One (c2) case: what the sheet is of, its text at a size, the context it is read in and the type it is of.
 *  @typedef {{what: string, text: (n: number) => string, ctx: DoctypeContext, type: string}} SheetCase */
/** @returns {SheetCase[]} */
function sheetsC2() {
  /** @param {string} id */
  const base = (id) => flattenText(must(CORPUS.get(id), "reading '0'")[0]).text, ctxOf = (/** @type {string} */ id) => ({ ...must(CORPUS.get(id), "reading '1'")[1], ...CSV });
  const budgetRows = base("budget:fy2019-21-adopted.csv").split("\n").slice(1).map((l) => l.replaceAll(",", "\t")).join("\n");
  return [
    { what: "a staff roster's rows", text: (n) => repeated(base("roster:roster_committee"), n), ctx: ctxOf("roster:roster_committee"), type: "staff_roster" },
    { what: "a staff directory's rows", text: (n) => repeated(base("doctypes:fw20:directory_nss@held"), n), ctx: ctxOf("doctypes:fw20:directory_nss@held"), type: "staff_directory" },
    { what: "an org chart's rows", text: (n) => repeated(base("roster:chart_opd"), n), ctx: ctxOf("roster:chart_opd"), type: "org_chart" },
    { what: "a budget table (a fund and an amount header)", text: (n) => repeated("Fund\tDepartment\tAmount\n" + budgetRows, n), ctx: { view: budgetView(), now: NOW, ...CSV }, type: "budget_table" },
    { what: "a budget volume's text", text: (n) => budgetVolumeText(n), ctx: { view: budgetView(), now: NOW, ...CSV }, type: "generic" },
  ];
}
const SHEETS_C2 = sheetsC2();
/** The (c2) case of the sheet `what` is of. @param {string} what @returns {SheetCase} */
const sheetC2 = (what) => must(SHEETS_C2.find((c) => c.what === what), what);
/** The (c2) test over case `c`. @param {SheetCase} c */
const c2 = (c) => () => {
    for (const [chars, sampled] of /** @type {const} */ ([[3 * MiB, true], [1 * MiB, false]])) {
      const text = c.text(chars), rt = readText(sheetOf(text), c.ctx), w = wholeOf(text, c.ctx);
      assert.equal(w.d.type.key, c.type, "the whole text gives the type the sheet is of");
      assert.equal(doctypeOf(rt).type.key, w.d.type.key); assert.equal(doctypeOf(rt).confidence, w.d.confidence);
      assert.deepEqual(keys(doctypeOf(rt).also), keys(w.d.also));
      assert.deepEqual(rt.determined ? rt.stack : undefined, w.stack, "the stack is identify's over the whole text");
      assert.equal(!!overIn(rt), sampled, `classified_over is ${sampled ? "stated" : "absent"} at ${chars} characters`);
      if (sampled) assert.ok(overOf(rt).chars < overOf(rt).of && /judged from/.test(rt.why || ""), "the view is stated in why");
    }
  };
test("R86 G48 (c2): a 3 MiB sheet of a staff roster's rows is classified from a stated view and gets the type, confidence and also keys the whole text gets; a 1 MiB sheet is classified whole and states nothing", { timeout: 600_000 }, c2(sheetC2("a staff roster's rows")));
test("R86 G48 (c2): a 3 MiB sheet of a staff directory's rows is classified from a stated view and gets the type, confidence and also keys the whole text gets; a 1 MiB sheet is classified whole and states nothing", { timeout: 600_000 }, c2(sheetC2("a staff directory's rows")));
test("R86 G48 (c2): a 3 MiB sheet of an org chart's rows is classified from a stated view and gets the type, confidence and also keys the whole text gets; a 1 MiB sheet is classified whole and states nothing", { timeout: 600_000 }, c2(sheetC2("an org chart's rows")));
test("R86 G48 (c2): a 3 MiB sheet of a budget table (a fund and an amount header) is classified from a stated view and gets the type, confidence and also keys the whole text gets; a 1 MiB sheet is classified whole and states nothing", { timeout: 600_000 }, c2(sheetC2("a budget table (a fund and an amount header)")));
test("R86 G48 (c2): a 3 MiB sheet of a budget volume's text is classified from a stated view and gets the type, confidence and also keys the whole text gets; a 1 MiB sheet is classified whole and states nothing", { timeout: 600_000 }, c2(sheetC2("a budget volume's text")));

/* (c3) the named limit: the blocks are the fixtures' own whole documents, set in a table of rows, in the gap between two windows of the result's own `classified_over`, and in a window */
/** @type {DoctypeContext} */
const PA = { view: dtView(PORT_ALDER), now: NOW, ...CSV };
/** @param {number} chars */
const rowsTable = (chars) => repeated(Array.from({ length: 200 }, (_, i) => `row ${i}\tvalue ${i * 7}\tPA-${100 + (i % 50)}`).join("\n"), chars).split("\n").map((l, i) => l + i).join("\n");
/** @param {string} t @param {number} at */
const lineAt = (t, at) => { const nl = t.indexOf("\n", at); return nl < 0 ? t.length : nl + 1; };
const DECIDERS = [["a regulation's enacting clause and recitals", PA_BYLAW, "regulation"], ["minutes' masthead and motions", PA_MINUTES, "meeting_minutes"],
                  ["an agenda's file-number lines and item blocks", PA_AGENDA, "meeting_agenda"], ["a staff report's lines", PA_REPORT, "staff_report"], ["a staff directory", PA_DIRECTORY, "staff_directory"]];
/** The (c3) test of the decider `what` names: its block and the type it gives.
 *  @param {string} what */
const c3 = (what) => {
  const [, block, type] = must(DECIDERS.find(([w]) => w === what), what);
  return () => {
    const b = isList(block) ? block.join("\n") : String(block), base = rowsTable(3 * MiB);
    const co = overIn(readText(sheetOf(base), PA));
    assert.ok(co && co.windows.length >= 2);
    const at = { gap: Math.floor((must(co.windows[4], "reading 'to'").to + must(co.windows[5], "reading 'from'").from) / 2), window: Math.floor((must(co.windows[3], "reading 'from'").from + must(co.windows[3], "reading 'to'").to) / 2) };
    for (const where of /** @type {const} */ (["gap", "window"])) {
      const p = lineAt(base, at[where]), t = base.slice(0, p) + b + "\n" + base.slice(p);
      /* the control is the block in a table read whole: a text over docprofile's CLASSIFY_WHOLE_MAX_CHARS is classified from its view (R39), so the 3 MiB text itself is no "whole" control (K4889) */
      const small = rowsTable(MiB), q = lineAt(small, small.length >> 1);
      const rt = readText(sheetOf(t), PA), w = wholeOf(small.slice(0, q) + b + "\n" + small.slice(q), PA);
      const inView = overOf(rt).windows.some((x) => p >= x.from && p + b.length <= x.to) || p + b.length <= overOf(rt).head_chars;
      assert.equal(inView, where === "window", `the block lies ${where === "window" ? "inside a window" : "in a gap"} of the result's own view`);
      assert.equal(w.d.type.key, type, "the whole text gives the type");
      assert.ok(overIn(rt), "classified_over is stated");
      assert.equal(doctypeOf(rt).type.key, where === "gap" ? "generic" : type, `${where}: the sampled answer`);
    }
  };
};
test("R86 G48 (c3): a regulation's enacting clause and recitals set wholly in a gap between the windows of a 3 MiB sheet is not seen (generic, classified_over stated) while the whole text is regulation; set inside a window it is regulation", { timeout: 600_000 }, c3("a regulation's enacting clause and recitals"));
test("R86 G48 (c3): minutes' masthead and motions set wholly in a gap between the windows of a 3 MiB sheet is not seen (generic, classified_over stated) while the whole text is meeting_minutes; set inside a window it is meeting_minutes", { timeout: 600_000 }, c3("minutes' masthead and motions"));
test("R86 G48 (c3): an agenda's file-number lines and item blocks set wholly in a gap between the windows of a 3 MiB sheet is not seen (generic, classified_over stated) while the whole text is meeting_agenda; set inside a window it is meeting_agenda", { timeout: 600_000 }, c3("an agenda's file-number lines and item blocks"));
test("R86 G48 (c3): a staff report's lines set wholly in a gap between the windows of a 3 MiB sheet is not seen (generic, classified_over stated) while the whole text is staff_report; set inside a window it is staff_report", { timeout: 600_000 }, c3("a staff report's lines"));
test("R86 G48 (c3): a staff directory set wholly in a gap between the windows of a 3 MiB sheet is not seen (generic, classified_over stated) while the whole text is staff_directory; set inside a window it is staff_directory", { timeout: 600_000 }, c3("a staff directory"));

const BUDGET_SHEET = "Fund\tDepartment\tAmount\n" + Array.from({ length: 20 }, (_, i) => `100${i}\tPolice ${i}\t${i * 1000}`).join("\n");
/** @type {DoctypeContext} */
const BOOK_CTX = { view: budgetView(), now: NOW, content_type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" };
/** @param {Array<{name: string, text: string}>} parts */
const bookOf = (parts) => ({ document: parts.map((x) => x.text).join("\n"), sheets: parts, container: "xlsx" });

test("R86 G48 (c3): a small budget sheet (a fund and an amount header, no cells) that lies in a gap of a large workbook is read through the sheet heads: budget_table, where the whole text gives generic (stated as a difference)", { timeout: 600_000 }, () => {
  const base = rowsTable(3 * MiB), co = overIn(readText(sheetOf(base), BOOK_CTX));
  const p = lineAt(base, Math.floor((must(must(co, "reading 'windows'").windows[4], "reading 'to'").to + must(must(co, "reading 'windows'").windows[5], "reading 'from'").from) / 2));
  const supplied = bookOf([{ name: "Rows", text: base.slice(0, p - 1) }, { name: "Budget", text: BUDGET_SHEET }, { name: "More rows", text: base.slice(p) }]);
  const rt = readText(supplied, BOOK_CTX), w = wholeOf(supplied.document, BOOK_CTX);
  assert.equal(w.d.type.key, "generic", "today's whole-text answer: only the first 20 lines of the text are read for the header row");
  assert.equal(doctypeOf(rt).type.key, "budget_table", "the sampled answer reads the budget sheet's head");
  assert.ok(overOf(rt).heads_used === true && overOf(rt).sheet_heads.length >= 1, `the head used is stated: ${JSON.stringify([overOf(rt).heads_used, overOf(rt).sheet_heads])}`);
});

test("R86 G48 (c3): a small budget sheet that is the LAST sheet of a large workbook lies in the view's last window, after the rows, so its header is not among the first 20 lines the type reads: generic, as the whole text gives (pinned)", { timeout: 600_000 }, () => {
  const supplied = bookOf([{ name: "Rows", text: rowsTable(3 * MiB) }, { name: "Budget", text: BUDGET_SHEET }]);
  const rt = readText(supplied, BOOK_CTX), w = wholeOf(supplied.document, BOOK_CTX);
  assert.equal(w.d.type.key, "generic");
  assert.equal(doctypeOf(rt).type.key, "generic");
  const over = overIn(rt);
  assert.ok(over && over.sheet_heads.length === 0);
});
