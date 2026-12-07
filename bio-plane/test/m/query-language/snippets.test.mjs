/* R33 (T50; N1166): the page's `snippet` and `snippet_from`; R34 (fix round 9): `snippet_unit`. A text snippet is cut from the record's body or title and
   never from `meta`; a hit found through `passage:` carries the words of the first matching unit of its captures. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world } from "./fixture.mjs";
import { compile, textOf } from "../../../src/query.mjs";
/** @import { CompileArgs } from "../../../src/query.mjs" */
/** @import { World } from "./fixture.mjs" */

const V = "class:member";
/** @param {World} w @param {string} bundle @param {string} sha @param {number} seq @param {string} text */
const unit = (w, bundle, sha, seq, text) => w.insert("capture_text", { capture_sha: sha, bundle_id: bundle,
  extent_kind: "pdf-page", extent: `{"page":${seq}}`, ref: `page ${seq + 1}`, seq, text, truncated: 0, chain_kind: "layer" });
/** The page's hits, by bundle id (a key is the id as text, as `Object.fromEntries` makes it).
 *  @param {World} w @param {CompileArgs} opts */
const hitsOf = (w, opts) => {
  const { rows } = w.run({ viewer: V, ...opts });
  if (rows === null) assert.fail("the page answers rows");
  return Object.fromEntries(rows.map((r) => [String(r.bundle_id), r]));
};
/** A hit the test goes on to read. @param {Readonly<Record<string, Readonly<Record<string, unknown>>>>} h @param {string} id */
const hit = (h, id) => {
  const r = h[id];
  if (r === undefined) assert.fail(`no hit ${id}`);
  return r;
};
/** A value the test goes on to read as text. @param {unknown} v @returns {string} */
const asText = (v) => {
  if (typeof v !== "string") assert.fail("a text value");
  return v;
};
/** @param {unknown} snippet */
const words = (snippet) => String(snippet).replace(/[\u0001\u0002…]/g, " ").split(/\s+/).filter(Boolean);

function scene() {
  const w = world();
  w.bundle("Q-1", { title: "Pothole repair question", body: "Who approved the budget for the crosswalk repair on Grand Avenue", meta: "status open owner MEM-7" });
  w.bundle("Q-2", { title: "Culvert", body: "nothing about it here", meta: "zebrafish steward MEM-9" });
  w.bundle("DOC-1", { title: "Council packet", body: "our notes on the packet" });
  w.bundle("DOC-2", { title: "Second packet", body: "more notes" });
  unit(w, "DOC-1", "sha-b", 0, "item 420 on the consent calendar was pulled for discussion");
  unit(w, "DOC-1", "sha-a", 3, "a later page that also mentions 420 in its last paragraph");
  unit(w, "DOC-1", "sha-a", 1, "an earlier page of the first capture where 420 is the council file number");
  unit(w, "DOC-2", "sha-c", 0, "zebrafish habitat survey appendix and the appropriation 420");
  return w;
}

test("R33 a bundle matched only by passage:420 answers the words of its first matching unit (capture sha, then reading order) with snippet_from passage", () => {
  const w = scene();
  const h = hitsOf(w, { q: "passage:420" });
  assert.deepEqual(Object.keys(h).sort(), ["DOC-1", "DOC-2"]);
  assert.equal(hit(h, "DOC-1").snippet_from, "passage");
  assert.match(asText(hit(h, "DOC-1").snippet), /\u0001420\u0002/, "the matched words of the passage, in the page's marks (MARK_OPEN, MARK_CLOSE)");
  assert.match(asText(hit(h, "DOC-1").snippet), /earlier page of the first capture/, "sha-a before sha-b, and seq 1 before seq 3");
  assert.doesNotMatch(asText(hit(h, "DOC-1").snippet), /consent calendar|later page/);
  assert.equal(hit(h, "DOC-2").snippet_from, "passage");
  assert.match(asText(hit(h, "DOC-2").snippet), /\u0001420\u0002/);
  for (const r of Object.values(h)) assert.ok(Object.keys(r).includes("snippet") && Object.keys(r).includes("snippet_from"));
});

test("R33 a passage snippet is cut as R12 cuts: the same marks and clamp, and a longer budget gives more words", () => {
  const w = world();
  w.bundle("D", { title: "Long unit" });
  unit(w, "D", "s", 0, `${"alpha beta gamma delta epsilon zeta eta theta iota kappa ".repeat(8)} needle ${"lambda mu nu xi omicron pi rho sigma tau upsilon ".repeat(8)}`);
  /** @param {number} n */
  const at = (n) => hit(hitsOf(w, { q: "passage:needle", snippetChars: n }), "D").snippet;
  assert.match(asText(at(12)), /\u0001needle\u0002/);
  assert.ok(words(at(4)).length <= 5 && words(at(4)).length < words(at(12)).length, "4 tokens is shorter than the default 12");
  assert.ok(words(at(64)).length > words(at(12)).length, "64 is longer");
  assert.deepEqual(at(1), at(4), "clamped up to 4");
  assert.deepEqual(at(500), at(64), "clamped down to 64");
  assert.match(asText(at(4)), /…/, "the ellipsis");
});

test("R33 a question matched by a word in its body answers that body's words with snippet_from text; a title-only match answers the title", () => {
  const w = scene();
  const h = hitsOf(w, { q: "crosswalk" });
  assert.deepEqual(Object.keys(h), ["Q-1"]);
  assert.equal(hit(h, "Q-1").snippet_from, "text");
  assert.match(asText(hit(h, "Q-1").snippet), /\u0001crosswalk\u0002/);
  assert.match(asText(hit(h, "Q-1").snippet), /budget|repair/);
  const t = hit(hitsOf(w, { q: "pothole" }), "Q-1");
  assert.equal(t.snippet_from, "text");
  assert.match(asText(t.snippet), /\u0001Pothole\u0002/i);
});

test("R33 control: a question whose id and frontmatter alone hold the word answers no snippet and no frontmatter", () => {
  const w = scene();
  for (const q of ["zebrafish", "MEM-9", "steward"]) {
    const h = hitsOf(w, { q });
    const q2 = h["Q-2"];
    assert.ok(q2, `${q}: still a hit, its meta holds the word`);
    assert.equal(q2.snippet, null, `${q}: no snippet`);
    assert.equal(q2.snippet_from, null);
  }
  /* The locator and the authority are not the record's title or body either. */
  const l = world();
  l.bundle("L", { title: "Plain", body: "plain words", locator: "https://example.org/agendas", authority: "clerkoffice" });
  const lh = hit(hitsOf(l, { q: "clerkoffice" }), "L");
  assert.deepEqual([lh.snippet, lh.snippet_from], [null, null]);
});

test("R33 a text term that matches only meta falls to the matching passage; text wins when both match", () => {
  const w = scene();
  const z = hitsOf(w, { q: "zebrafish" });
  assert.deepEqual([hit(z, "Q-2").snippet, hit(z, "Q-2").snippet_from], [null, null], "meta only, no passage of its own");
  assert.equal(z["DOC-2"], undefined, "a text term does not reach a passage");
  const both = hitsOf(w, { q: "zebrafish OR passage:zebrafish" });
  assert.equal(hit(both, "DOC-2").snippet_from, "passage");
  assert.match(asText(hit(both, "DOC-2").snippet), /\u0001zebrafish\u0002/);
  assert.deepEqual([hit(both, "Q-2").snippet, hit(both, "Q-2").snippet_from], [null, null]);
  const w2 = world();
  w2.bundle("B", { title: "Notes", body: "the hydrant inspection notes", meta: "x" });
  unit(w2, "B", "s", 0, "hydrant inspection passage text");
  const b = hit(hitsOf(w2, { q: "hydrant passage:hydrant" }), "B");
  assert.equal(b.snippet_from, "text");
  assert.match(asText(b.snippet), /\u0001hydrant\u0002/);
  assert.doesNotMatch(asText(b.snippet), /passage text/);
  const m = hit(hitsOf(w2, { q: "x passage:hydrant" }), "B");
  assert.equal(m.snippet_from, "passage", "the text term hits only meta, so the passage supplies the snippet");
});

test("R33 with no term the snippet and snippet_from are null; so are presence, a metadata term and a negated passage term", () => {
  const w = scene();
  for (const q of ["", "passage:*", "id:Q-1", "type:information", "has:title", "-passage:420", "id:DOC-1 -passage:420"]) {
    const rows = w.run({ q, viewer: V }).rows;
    if (rows === null) assert.fail("the page answers rows");
    assert.ok(rows.length > 0 || q.startsWith("-") || q.includes("DOC-1"), `${q} answers rows`);
    for (const r of rows) assert.deepEqual([r.snippet, r.snippet_from], [null, null], `${q}: ${r.bundle_id}`);
  }
});

test("R35 T52-19 a body holding brackets, a literal [placed nowhere] or [object Object] is plain text: no match, and a match is marked by the marks only", () => {
  const w = world();
  w.bundle("M", { title: "Marked", body: "text with [brackets] and [placed nowhere] and [object Object] and a control mark and …", meta: "onlymeta" });
  const h = hit(hitsOf(w, { q: "onlymeta" }), "M");
  assert.deepEqual([h.snippet, h.snippet_from], [null, null]);
  const t = hit(hitsOf(w, { q: "control" }), "M");
  assert.equal(t.snippet_from, "text");
  assert.match(asText(t.snippet), /\u0001control\u0002/);
  assert.ok(!asText(t.snippet).replace(/\u0001control\u0002/, "").match(/[\u0001\u0002]/), "only the match is marked");
  const lit = hit(hitsOf(w, { q: "placed" }), "M");
  assert.match(asText(lit.snippet), /\[\u0001placed\u0002 nowhere\]/, "the literal brackets stay text; the match is the marked word");
  const obj = hit(hitsOf(w, { q: "object" }), "M");
  assert.match(asText(obj.snippet), /\[\u0001object\u0002 \u0001Object\u0002\]/);
});

test("R35 T52-19 a stored text that itself holds a mark character is cut with no mark and no stray mark character", () => {
  const w = world();
  w.bundle("N", { title: "Stray", body: "a \u0001stray\u0002 word and a needle here", meta: "m" });
  const s = hit(hitsOf(w, { q: "needle" }), "N").snippet;
  assert.match(asText(s), /needle/);
  assert.doesNotMatch(asText(s), /[\u0001\u0002]/);
});

test("R35 T52-19 textOf removes the mark characters from what the index holds", () => {
  const t = textOf("B-1", [{ path: "bundle.md", text: "---\ntitle: A\u0001B\n---\nbody \u0002here" }]);
  assert.doesNotMatch(t.title + t.body + t.meta, /[\u0001\u0002]/);
});

test("R33 R8 the snippet cuts nothing for a hit the gate withholds, and an absent viewer answers no hit", () => {
  const w = scene();
  assert.deepEqual(w.run({ q: "passage:420", viewer: null }).rows, []);
  assert.deepEqual(w.run({ q: "crosswalk", viewer: undefined }).rows, []);
});

test("R33 R7 the snippet arguments move and the statement text does not, for every term a member can type", () => {
  /** @param {string} q */
  const sql = (q) => compile({ q, viewer: V }).statements.page().sql;
  assert.equal(sql("passage:alpha"), sql(`passage:"x'); DROP TABLE bundles; --"`));
  assert.equal(sql("alpha"), sql(`"x'); DROP TABLE bundles; --"`));
  assert.equal(sql("alpha passage:beta"), sql(`"x' OR 1=1" passage:"y*/"`));
  const args = compile({ q: "alpha passage:beta", viewer: V }).statements.page().args;
  assert.ok(args.includes('"alpha"') && args.includes('"beta"'));
});

/* R34: the unit a passage snippet came from, found by the unit's own text, never by the snippet's words alone. */
/** @param {World} w @param {unknown} rowid */
const unitText = (w, rowid) => {
  /* the rowid as the page answers it: a number (R34) */
  if (typeof rowid !== "number") assert.fail("a unit's rowid is a number");
  return w.all({ sql: "SELECT text FROM capture_text WHERE rowid = ?", args: [rowid] })[0]?.text;
};

test("R34 a passage hit's snippet_unit is the row whose text holds the snippet's words, the first of two matching units by the R33 order", () => {
  const w = scene();
  const h = hitsOf(w, { q: "passage:420" });
  assert.equal(hit(h, "DOC-1").snippet_from, "passage");
  assert.equal(typeof hit(h, "DOC-1").snippet_unit, "number");
  const text = asText(unitText(w, hit(h, "DOC-1").snippet_unit));
  assert.match(text, /earlier page of the first capture/, "sha-a, seq 1 comes before sha-a seq 3 and sha-b");
  for (const word of words(hit(h, "DOC-1").snippet)) assert.ok(text.includes(word), `${word} is in the unit the snippet names`);
  assert.match(asText(unitText(w, hit(h, "DOC-2").snippet_unit)), /zebrafish habitat survey/);
  const tie = world();
  tie.bundle("T", { title: "Tie" });
  tie.insert("capture_text", { capture_sha: "s", bundle_id: "T", extent_kind: "pdf-page", extent: '{"page":9}', ref: "p", seq: 0, text: "second extent holds needle", truncated: 0, chain_kind: "layer" });
  tie.insert("capture_text", { capture_sha: "s", bundle_id: "T", extent_kind: "pdf-page", extent: '{"page":1}', ref: "p", seq: 0, text: "first extent holds needle", truncated: 0, chain_kind: "layer" });
  assert.match(asText(unitText(tie, hit(hitsOf(tie, { q: "passage:needle" }), "T").snippet_unit)), /first extent/, "extent breaks a tie of capture and seq");
});

test("R34 control: a text hit, a text hit that also matches a passage, and an unmatched hit carry snippet_unit null; the key is always present", () => {
  const w = world();
  w.bundle("B", { title: "Notes", body: "the hydrant inspection notes", meta: "x" });
  w.bundle("N", { title: "Other", body: "plain", meta: "y" });
  unit(w, "B", "s", 0, "hydrant inspection passage text");
  const text = hit(hitsOf(w, { q: "hydrant passage:hydrant" }), "B");
  assert.deepEqual([text.snippet_from, text.snippet_unit], ["text", null]);
  assert.equal(typeof hit(hitsOf(w, { q: "x passage:hydrant" }), "B").snippet_unit, "number", "the passage supplies it when text matches only meta");
  for (const q of ["", "id:N", "passage:hydrant", "plain"]) {
    const rows = w.run({ q, viewer: V }).rows;
    if (rows === null) assert.fail("the page answers rows");
    for (const r of rows) {
      assert.ok(Object.keys(r).includes("snippet_unit"), `${q}: ${r.bundle_id} carries the key`);
      if (r.snippet_from !== "passage") assert.equal(r.snippet_unit, null, `${q}: ${r.bundle_id}`);
    }
  }
  const first = w.run({ q: "", viewer: V }).rows?.[0];
  if (first === undefined) assert.fail("the page answers a row");
  assert.deepEqual(Object.keys(first).slice(-3), ["snippet", "snippet_from", "snippet_unit"]);
});
