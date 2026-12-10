/* screens-intake fix round 10, cause R5 (G1; walks A6b, A7, C9; R65): a reading that ended with a FINAL statement is drawn as that statement, never as "unread, check again
 * soon". The page is the served `capture` screen over the REAL plane (`realplane.mjs`), so `op=reading` answers its real shape: the stored reading beside `job`, the job
 * row's state (`{state: null}` once no row is left). The named edits to a real answer are the upload's (a deferred reading, `realplane.mjs`) and, where a test says so,
 * the reading answer's `job`. */
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { main, text, says, idle } from "./page.mjs";
import { realPlane } from "./realplane.mjs";
/** @import { Page } from "../interface-shell/harness.mjs" */
/** @import { Edits } from "./realplane.mjs" */

/* ------------------------------------------------------------------ reading what the door answers
 *
 * The door's answers are this module's own (R2, case 6): read member by member, as the plain reads they replace read
 * them. */
/** A value read by member. @typedef {{readonly [member: string]: unknown}} Members */
/** @param {unknown} v @returns {v is Members} */
const isMembers = (v) => v !== null && typeof v === "object";
/** `v.a.b`: a step from null or undefined throws a TypeError, as that read would; a step from a value that is no object
 *  reads undefined. @param {unknown} v @param {...string} path @returns {unknown} */
const get = (v, ...path) => {
  let at = v;
  for (const k of path) {
    if (at === null || at === undefined) throw new TypeError(`Cannot read properties of ${at} (reading '${k}')`);
    at = isMembers(at) ? at[k] : undefined;
  }
  return at;
};
/** `{ ...v }`, as spread takes it: an object's own members, a text's characters, nothing of null, undefined, a number
 *  or a boolean. @param {unknown} v @returns {Members} */
const spread = (v) => {
  if (isMembers(v)) return { ...v };
  /** @type {{[member: string]: unknown}} */
  const out = {};
  if (typeof v === "string") for (let i = 0; i < v.length; i++) out[String(i)] = v[i];
  return out;
};
/** `/"([a-z]+)"/.exec(m)[1]`: no match throws the TypeError reading its member did. @param {string} m
 *  @returns {string | undefined} */
const quoted = (m) => {
  const found = /"([a-z]+)"/.exec(m);
  if (found === null) throw new TypeError("Cannot read properties of null (reading '1')");
  return found[1];
};

const plane = realPlane("r10pend");
after(() => plane.dispose());
const { founder, uploaded } = plane;

/* the sentence of the unread line, by key: it must not stand once the reading has said what became of it */
/** @param {Page} p @returns {unknown} */
const unread = (p) => says(p, "screen.document.text.unread.next");
/** @param {Page} p @returns {(string | undefined)[]} */
const drawn = (p) => (main(p).innerHTML.match(/data-reading="([a-z]+)"/g) || []).map((/** @type {string} */ m) => quoted(m));
/* what the stored reading says of itself (its `basis`), taken from the real `op=reading` answer as it passes, never copied here */
let basis = "";
/** @param {unknown} json @returns {unknown} */
const noting = (json) => {
  if (json && get(json, "result") && get(json, "result", "reading")) {
    const said = get(json, "result", "reading", "basis");
    if (typeof said === "string") basis = said;
  }
  return json;
};

/** @param {Edits} edit @param {(p: Page) => unknown} [ready] @returns {Promise<Page>} */
async function ticked(edit, ready = (p) => p.byOp("reading").length >= 1 && !unread(p)) {
  const auth = await founder();
  const p = await uploaded(auth, { kind: "png", seed: "r10-pending-png", size: { lines: 3 } }, "scan.png", edit);
  /* the first ask is at twenty seconds; the plane's own jobs run on its alarm, so the clock is ticked on, by counts, until the page has drawn what the reading answered */
  await plane.ticksUntil(p, () => ready(p));
  return p;
}

test("R65 (G1; the real plane) a picture whose reading ended with a final statement is drawn as the reading's own line at the first tick, never as the unread sentence: the job row as the real op=reading answers it", async () => {
  const p = await ticked({ reading: noting });
  assert.ok(p.byOp("reading").length >= 1, "the page asked op=reading for the capture");
  assert.ok(!unread(p), "not the unread sentence: " + text(p).slice(-400));
  assert.ok(drawn(p).length > 0 && !drawn(p).includes("pending"), "a reading line, not the pending one: " + drawn(p));
  assert.ok(basis && text(p).includes(basis), "it says what the reading itself said (its `basis`)");
  await p.clock.tick(30000);
  await idle(p, 3000);
  assert.ok(!unread(p) && text(p).includes(basis), "and at every further tick");
});

test("R65 (G1; the real plane) the same when the job row is gone (`job: {state: null}`, the row removed once the reading ended): the stored reading's own line at every tick, not the unread sentence", async () => {
  /* THE ONE NAMED EDIT to the real `op=reading` answer: its `job` is what the owner answers once no row is left for the digest (control-plane R135) */
  /** @param {unknown} json @returns {unknown} */
  const gone = (json) => (noting(json), isMembers(json) && json.result ? { ...json, result: { ...spread(json.result), job: { state: null } } } : json);
  const p = await ticked({ reading: gone });
  assert.ok(p.byOp("reading").length >= 1);
  assert.ok(!unread(p), "not the unread sentence: " + text(p).slice(-400));
  assert.ok(drawn(p).length > 0 && !drawn(p).includes("pending"), "the stored reading's own line, not the pending one: " + drawn(p));
  assert.ok(basis && text(p).includes(basis));
  await p.clock.tick(30000);
  await idle(p, 3000);
  assert.ok(!unread(p) && !drawn(p).includes("pending") && text(p).includes(basis), "at every further tick");
});

test("R65 control (the real plane): a reading the plane has not stored yet keeps the unread sentence, and a pending row draws its state", async () => {
  /* named edits: the stored reading is absent (`found: false`, `reading: null`), the row says it is being read */
  /** @param {unknown} json @returns {unknown} */
  const absent = (json) => (isMembers(json) && json.result ? { ...json, result: { ...spread(json.result), found: false, reading: null, job: { state: null } } } : json);
  const p = await ticked({ reading: absent }, (x) => x.byOp("reading").length >= 1);
  assert.ok(unread(p), "no reading stored, no row: the static line");
  /** @param {unknown} json @returns {unknown} */
  const reading = (json) => (isMembers(json) && json.result ? { ...json, result: { ...spread(json.result), found: false, reading: null, job: { state: "reading", written: 3, skipped: 0, owed: 7, failed: 0, failed_why: {}, cursor: null, last_progress_at: null, priority: null } } } : json);
  const q = await ticked({ reading }, (x) => x.byOp("reading").length >= 1);
  assert.ok(main(q).querySelector('[data-job-state="reading"]'), "a pending row draws its state: " + drawn(q));
});
