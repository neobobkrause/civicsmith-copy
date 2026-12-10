/* screens-intake fix round 10, cause R33 (G6; walks E1c, E1d; R4; DEC-97 clause 1): the Held list was cut at 50 with a "more" sentence and no way on, and its release
 * ticked every project's rows. It is now per member and per project: it opens on the viewer's own captures ("mine", `member` sent) with a filter to everyone's, and pages by the
 * answer's `next` (`after`). The served `held` page over the REAL plane (`realplane.mjs`) with SIXTY documents held: each uploaded and filed as the screen files an upload. */
import { test, after, before } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { open, main, text, idle, press, btn, word, hasWord } from "./page.mjs";
import { realPlane } from "./realplane.mjs";
import { CAPTURE_SCREEN } from "../../../src/screens-intake/capture.mjs";
/** @import { Page, PageRequest } from "../interface-shell/harness.mjs" */
/** @import { Element } from "../interface-shell/dom.mjs" */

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
/** The query a call sends: `{ op, ...query }`, as the spread makes it, the op first and then each of the query's own
 *  members (one named `op` taking its value). @param {string} op @param {{readonly [name: string]: string}} query
 *  @returns {{[name: string]: string}} */
const withOp = (op, query) => {
  /** @type {{[name: string]: string}} */
  const out = { op };
  for (const [k, v] of Object.entries(query)) out[k] = v;
  return out;
};

/* A stand-in past a provider's stated kind, handed as it is: its kind left unstated until the provider takes what this
   file hands (ARCH, "A conversion leaves unstated what a provider cannot yet take"). The signed-in member the door
   answered is handed to the page as the `me` it takes, whose kind the page's opener infers from its default. */
/** @param v */
const unstated = (v) => v;

const plane = realPlane("r10held");
after(() => plane.dispose());
const N = 60;
/* the design's rows for the filter and the doors are owed (K4269); the nearest held rows stand in until they are held */
/** @param {string} key @param {string} held */
const said = (key, held) => word(hasWord(key) ? key : held);

/** The sixty held, the founder's session and who the founder is. @typedef {{auth: {authorization: string}, ids: unknown[], me: unknown}} Held */
/** @type {Promise<Held> | undefined} */
let world;
/** What the screen's kit sends with an op. @typedef {{query?: {[name: string]: string}, body?: unknown}} Ask */
/** @returns {Promise<Held>} */
const held = () => world ||= (async () => {
  const auth = await plane.founder();
  /* each request a literal handed straight to the door, so no value of an open kind is handed into it (R6) */
  const kit = { now: () => Date.now(), digest: async (/** @type {string} */ t) => createHash("sha256").update(t).digest("hex"),
    /** @param {string} op @param {Ask} [ask] @returns {Promise<unknown>} */
    call: async (op, { query = {}, body } = {}) => {
      const address = `/api/?${new URLSearchParams(withOp(op, query))}`, headers = { ...auth, "content-type": "application/json" };
      return (await (body === undefined ? plane.door(address, { method: "GET", headers })
                                        : plane.door(address, { method: "POST", headers, body: JSON.stringify(body) }))).json();
    } };
  /** @type {unknown[]} */
  const ids = [];
  for (let i = 0; i < N; i++) {
    const bytes = Buffer.from(`Held capture number ${i}, a line the plane reads.\n`);
    const up = await (await plane.door(`/api/?op=captureupload&statement=r10&name=${encodeURIComponent(`held-${String(i).padStart(2, "0")}.txt`)}&type=text%2Fplain`, { method: "POST", headers: { authorization: auth.authorization }, body: bytes })).json();
    assert.equal(get(up, "ok"), true, JSON.stringify(up).slice(0, 200));
    const made = await CAPTURE_SCREEN.parts.promoteDocument(kit, { doc: get(up, "result", "document"), title: `held-${String(i).padStart(2, "0")}`, locator: get(up, "result", "document", "locator"), project: "" });
    assert.equal(get(made, "refused"), undefined, JSON.stringify(made).slice(0, 200));
    ids.push(get(made, "bundleId"));
  }
  const me = get(await (await plane.door("/api/?op=whoami", { headers: { authorization: auth.authorization } })).json(), "result");
  return { auth, ids, me };
})();

/* the page over the real plane; the first page's answer is kept so the test can name its `next` */
/** @param {string} [path] @returns {Promise<{p: Page, seen: unknown[], me: unknown}>} */
async function heldPage(path = "/app/held") {
  const { auth, me } = await held();
  /** @type {unknown[]} */
  const seen = [];
  const via = plane.viaDoor(auth, { heldcaptures: (json) => { seen.push(json); return json; } });
  const p = await open(path, { plane: via, me: unstated(me) });
  await idle(p, 3000);
  return { p, seen, me };
}
/** @param {Page} p @returns {string[]} */
const rows = (p) => main(p).querySelectorAll('[id^="pick-held-"]').map((/** @type {Element} */ e) => e.id.replace("pick-held-", ""));
/** @param {Page} p @returns {PageRequest[]} */
const pageReads = (p) => p.byOp("heldcaptures").filter((r) => !r.query.bundle_ids && !r.query.state);
/** @param {Page} p @returns {unknown} */
const moreLine = (p) => main(p).querySelector("[data-more]");

test("R4 (cause 33; the real plane) sixty held: the first page names fifty of the viewer's own, the sentence that more are waiting comes with its door, and the door reads from the answer's `next`", async () => {
  const { p, seen, me } = await heldPage();
  assert.equal(pageReads(p).length, 1);
  assert.equal(get(pageReads(p)[0], "query", "member"), get(me, "member"), "mine: the viewer's own captures, sent as `member`");
  assert.equal(get(pageReads(p)[0], "query", "limit"), "50");
  const first = rows(p);
  assert.equal(first.length, 50, "the page names fifty");
  const answer = seen.find((a) => get(a, "result") && Array.isArray(get(a, "result", "held")) && get(a, "result", "held", "length") === 50);
  assert.ok(answer && get(answer, "result", "truncated") === true && typeof get(answer, "result", "next") === "string" && get(answer, "result", "next"), "the plane says there are more and where: " + JSON.stringify(answer && get(answer, "result", "next")));
  assert.ok(moreLine(p), "the sentence that more are waiting");
  /** @type {unknown} */
  const door = btn(p, "heldcaptures", `[data-after]`);
  assert.ok(door, "and its door to the next page");
  assert.ok(text(p).includes(said("screen.held.next", "document.read.next")));
  await press(p, "heldcaptures", { sel: `[data-after]` });
  await idle(p, 3000);
  const after = pageReads(p).filter((r) => r.query.after);
  assert.ok(after.length >= 1 && after.every((r) => r.query.after === get(answer, "result", "next")), "the door sends `after` equal to the answer's `next`");
  assert.ok(after.every((r) => r.query.member === get(me, "member")), "and stays on the viewer's own");
  const second = rows(p);
  assert.equal(second.length, 10, "page two shows the other ten (rows 51 to 60)");
  assert.equal(new Set([...first, ...second]).size, N, "all sixty, none twice");
  assert.equal(moreLine(p), null, "no sentence that more are waiting on the last page");
  assert.ok(btn(p, "heldcaptures", `[data-back]`), "a way back");
});

test("R4 (cause 33; the real plane) 'Everyone's' is a filter between the viewer's own and the team's: the page is read again with no `member`, from the first page", async () => {
  const { p, me } = await heldPage();
  const choice = p.doc.getElementById("ch-who");
  assert.ok(choice, "the filter is drawn");
  assert.equal(choice.value || "mine", "mine", "it opens on mine");
  choice.value = "all";
  await p.fire(choice, "change");
  await idle(p, 3000);
  const reads = pageReads(p);
  const last = reads[reads.length - 1];
  assert.equal(get(last, "query", "member"), undefined, "everyone's: no `member`");
  assert.equal(get(last, "query", "after"), undefined, "and from the first page");
  assert.equal(rows(p).length, 50);
  assert.ok(text(p).includes(said("screen.held.who.all", "ai.whose.group")));
  const again = p.doc.getElementById("ch-who");
  assert.equal(again.value, "all", "the choice stays where the member put it");
  again.value = "mine";
  await p.fire(again, "change");
  await idle(p, 3000);
  const back = pageReads(p);
  assert.equal(get(back[back.length - 1], "query", "member"), get(me, "member"));
});

test("R4 (cause 33; the real plane) a project's page carries the project with the filter, and a list that fits one page draws no sentence and no door", async () => {
  const { p, me } = await heldPage("/app/held/PROJ-2026-0001-pothole-repairs-at");
  const r = pageReads(p)[0];
  assert.equal(get(r, "query", "project"), "PROJ-2026-0001-pothole-repairs-at");
  assert.equal(get(r, "query", "member"), get(me, "member"));
  assert.equal(moreLine(p), null);
  assert.equal(btn(p, "heldcaptures", "[data-after]"), null);
});
