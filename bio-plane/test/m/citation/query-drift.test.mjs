/* citation: a query selection whose answer swapped at a constant count (REC-55), at the module's interface: `cite`'s
   Session Log states the drift (R3) and `sever` and `reinstate` refuse it (R4, R7). Converted from the old battery's
   `refuse-gate` (legacy-tests T17): citation's share, the record statement; and legacy-store's share, the refuse gate
   over a real refuse-weight act, carried at citation's own refuse-weight acts (J1). The gate itself is `retrieval`'s
   (its R19, R20, R59). */
import test from "node:test";
import assert from "node:assert/strict";
import { world, V, docMd } from "./fixture.mjs";
import { localize } from "../../../src/setup-words/index.mjs";
/** @import { CitationWorld } from "./fixture.mjs" */
/** @import { MoveAnswer, CiteAnswer, MoveArgs } from "../../../src/citation/index.mjs" */
/** @import { Drift } from "../../../src/retrieval/index.mjs" */
/** @import { FrontMap } from "../../../src/record-grammar/frontmatter.mjs" */

const ANN = { viewer: V("ann"), owner: "o", author: "member:ann", identity: V("ann") };
const CLAUSE = localize("citation.index.set_had_moved_since", " (the set had moved since it was made; citing is report-weight and proceeded)");

/** The acts a call names by a value. @type {("sever" | "reinstate")[]} */
const ACTS = ["sever", "reinstate"];

/* The entries of a list in `id`'s frontmatter (`references`, `basis`), each a map; a document without them fails. */
/** @param {CitationWorld} w @param {string} id @param {string} key @returns {FrontMap[]} */
function listIn(w, id, key) {
  const fm = w.fm(id);
  if (!fm) return assert.fail(`${id} has no frontmatter`);
  const list = fm[key];
  if (!Array.isArray(list)) return assert.fail(`${id}'s ${key} is not a list`);
  return list.map((e) => (e !== null && typeof e === "object" && !Array.isArray(e) ? e : assert.fail(`${id}'s ${key} holds a non-map`)));
}
/* A cite that answered its members: a refusal fails here, with the answer. */
/** @param {CiteAnswer} r */
function citeDone(r) {
  if (!r.ok || !("cited" in r)) return assert.fail(JSON.stringify(r).slice(0, 300));
  return r;
}
/* An act that moved its edges or legs: a refusal fails here, with the answer. */
/** @param {MoveAnswer} r */
function moved(r) {
  if (!r.ok || !("why" in r)) return assert.fail(JSON.stringify(r).slice(0, 300));
  return r;
}
/* A drift's `digestChanged`, as reading it off the answer's `drift` reads it (none where the answer's drift is false). */
/** @param {Drift | false | undefined} d */
const digestChanged = (d) => (d ? d.digestChanged : undefined);

/* A document the criterion `word` finds, by its title. */
/** @param {CitationWorld} w @param {string} id @param {string} word */
const put = (w, id, word) => w.put(id, docMd(id, "information").replace(`"Document ${id}"`, `"${word} ${id}"`));
/** @param {CitationWorld} w @param {string} q */
const query = async (w, q) => {
  const s = await w.retrieval.selectionCreate({ owner: "o", viewer: V("ann"), q });
  if (!s.ok) return assert.fail(JSON.stringify(s));
  assert.equal(s.kind, "query", "the criterion is held, not the rows");
  return s;
};
/* The swap: one member of the answer purged and a fresh one of the same criterion written, so the count is the same on
   both sides and the membership is not. */
/** @param {CitationWorld} w @param {string} out @param {string} into @param {string} word */
const swap = (w, out, into, word) => { w.record.purge({ bundleId: out }); put(w, into, word); };
/** @param {CitationWorld} w @param {string} handle */
const drift = (w, handle) => {
  const r = w.retrieval.selectionResolve({ handle, viewer: V("ann"), owner: "o", weight: "report" });
  if (!("drift" in r)) return assert.fail(JSON.stringify(r));
  return r;
};
/** @param {CitationWorld} w @param {string} p */
const trigger = (w, p) => w.md(p).split("\n").filter((l) => l.startsWith("Trigger: selection "));

test("R3: citing over a query selection swapped at a constant count says the set had moved, while the published `moved` stays per-row (false); an unchanged one says nothing", async () => {
  const w = world();
  for (const id of ["INFO-2026-0001", "INFO-2026-0002"]) put(w, id, "citefixture");
  const quiet = w.project("Quiet");
  const q1 = await query(w, "citefixture");
  const a = citeDone(w.cit.cite({ project: quiet, handle: q1.handle, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity }));
  assert.deepEqual([a.ok, a.moved, digestChanged(a.drift)], [true, false, undefined]);
  assert.deepEqual(trigger(w, quiet), [`Trigger: selection ${q1.handle}`], "no clause when nothing moved");

  for (const id of ["INFO-2026-0003", "INFO-2026-0004"]) put(w, id, "swapcite");
  const swapped = w.project("Swapped");
  const q2 = await query(w, "swapcite");
  assert.equal(q2.n, 2);
  swap(w, "INFO-2026-0003", "INFO-2026-0005", "swapcite");
  const rep = drift(w, q2.handle);
  assert.deepEqual([rep.n, rep.moved, rep.drift.added, rep.drift.removed, rep.drift.digestChanged], [2, false, 0, 0, true]);
  const c = citeDone(w.cit.cite({ project: swapped, handle: q2.handle, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity }));
  assert.deepEqual([c.ok, c.weight, c.moved, digestChanged(c.drift), c.cited], [true, "report", false, true, ["INFO-2026-0004", "INFO-2026-0005"]]);
  assert.deepEqual(trigger(w, swapped), [`Trigger: selection ${q2.handle}${CLAUSE}`]);
  /* The same on a question's basis. */
  const q = w.inquiry("INQ-2026-0001");
  const onQ = w.cit.cite({ project: q, handle: q2.handle, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, role: "supports" });
  assert.equal(onQ.ok, true);
  assert.deepEqual(trigger(w, q), [`Trigger: selection ${q2.handle}${CLAUSE}`]);
});

test("R4, R7: sever and reinstate over a query selection swapped at a constant count are SET_MOVED, handing over nothing and moving no edge; an unchanged one and a fresh one over the same criterion act", async () => {
  const w = world();
  for (const id of ["INFO-2026-0001", "INFO-2026-0002"]) put(w, id, "swapfixture");
  const p = w.project();
  /* The unchanged query selection passes the refuse gate: a gate that stopped everything would pass every arm below. */
  const held = await query(w, "swapfixture");
  const all = await w.select(["INFO-2026-0001", "INFO-2026-0002"]);
  assert.equal(w.cit.cite({ project: p, handle: all, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity }).ok, true);
  const s = moved(w.cit.sever({ project: p, handle: held.handle, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, reason: "cut" }));
  assert.deepEqual([s.ok, s.weight, s.severed, s.moved], [true, "refuse", ["INFO-2026-0001", "INFO-2026-0002"], false]);
  const r = moved(w.cit.reinstate({ project: p, handle: held.handle, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, reason: "back" }));
  assert.deepEqual([r.ok, r.reinstated], [true, ["INFO-2026-0001", "INFO-2026-0002"]]);

  /* The swap; the new member is cited too, so every member of the swapped answer has an edge to move. */
  swap(w, "INFO-2026-0001", "INFO-2026-0003", "swapfixture");
  assert.equal(w.cit.cite({ project: p, handle: await w.select(["INFO-2026-0003"]), viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity }).ok, true);
  const rep = drift(w, held.handle);
  assert.deepEqual([rep.n, rep.moved, rep.drift.digestChanged], [2, false, true]);
  const before = w.md(p);
  /* A caller asking for report weight, which sever and reinstate do not take. */
  /** @type {MoveArgs & {weight: string}} */
  const asked = { project: p, handle: held.handle, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, reason: "over the swapped set", weight: "report" };
  for (const act of ACTS) {
    const x = w.cit[act](asked);
    assert.ok("members" in x && x.reason === "SET_MOVED", JSON.stringify(x).slice(0, 300));
    assert.deepEqual([x.ok, x.reason, x.members, digestChanged(x.drift)], [false, "SET_MOVED", [], true], act);
  }
  assert.equal(w.md(p), before, "no edge moved");
  assert.deepEqual(listIn(w, p, "references").filter((e) => e.target !== "INFO-2026-0001").map((e) => [e.target, e.status]),
                   [["INFO-2026-0002", "confirmed"], ["INFO-2026-0003", "confirmed"]]);

  /* The acts are not broken: a selection made now, over the set as it stands, severs and reinstates. */
  const fresh = await query(w, "swapfixture");
  const s2 = moved(w.cit.sever({ project: p, handle: fresh.handle, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, reason: "cut" }));
  assert.deepEqual([s2.ok, s2.severed], [true, ["INFO-2026-0002", "INFO-2026-0003"]]);
  const r2 = moved(w.cit.reinstate({ project: p, handle: fresh.handle, viewer: ANN.viewer, owner: ANN.owner, author: ANN.author, identity: ANN.identity, reason: "back" }));
  assert.deepEqual([r2.ok, r2.reinstated], [true, ["INFO-2026-0002", "INFO-2026-0003"]]);
});
