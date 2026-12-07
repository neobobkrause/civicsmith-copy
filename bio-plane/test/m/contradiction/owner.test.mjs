/* contradiction R58 (the connection owner; connection-grammar R2, R6–R9; K1487) and R59 (the tables declared
   explicitly; record-core R21), driven at the module's interface and through connection-grammar's registry and
   battery. "In tension with" is undated (a candidate states no dates), so, per K1563 (2), the battery's only failure is
   its inapplicable `in` check, and R6's date rule is tested here directly. */
import test from "node:test";
import assert from "node:assert/strict";
import { word } from "../../../src/setup-words/index.mjs";
import { world, MACHINE, OUTSIDER } from "./fixture.mjs";
import { seeded, cand, RUN, PRINCIPAL, IQ, INFO, M1 } from "./seed.mjs";
import { defaultRegistry, ownerConformance, derivedId, LOWEST_GRADE, BOUNDS } from "../../../src/connection-grammar/index.mjs";
import { CONNECTION_OWNER, CONNECTION_KIND, CONNECTION_KINDS, OWNER_REGISTRATION, ownerNeighbours, CONTRADICTION_TABLES,
         Contradiction } from "../../../src/contradiction/index.mjs";
/** @import { Refused, PairsAnswer, Pair, TensionNeighbours } from "../../../src/contradiction/index.mjs" */
/** @import { World } from "./fixture.mjs" */
/** A value past the kind the module states for it, handed as it is: its kind left unstated, as the test hands what a
 *  caller may send outside the stated domain (ARCH: a conversion leaves unstated what a provider cannot yet take). @param v */
const unstated = (v) => v;

const AT = "2026-10-06";
/** @param {World} w @param {string} node @param {{kinds?: string[], page?: {after: string}, viewer?: unknown}} [extra]
 *  @returns {TensionNeighbours} */
const read = (w, node, extra = {}) => w.c.neighbours({ node, kinds: "kinds" in extra ? extra.kinds : null, at: AT,
  page: "page" in extra ? extra.page : null, viewer: "viewer" in extra ? extra.viewer : M1, scope: null });
/* The items of an answer the test relies on holding items (a refusal has none to read). */
/** @template I @param {{items: I[]} | {refused: string}} r @returns {I[]} */
function itemsOf(r) { if ("items" in r) return r.items; throw new Error(`no items: ${JSON.stringify(r).slice(0, 300)}`); }
/** What an answer refuses, read as a member (undefined where it refuses nothing). @param {object} r @returns {unknown} */
const refusedOf = (r) => ("refused" in r ? r.refused : undefined);
/** The pairs a pairing read formed, where the test relies on it forming them. @param {PairsAnswer | Refused} r @returns {Pair[]} */
const pairsOf = (r) => { if (r.ok === false) throw new Error(`pairs refused: ${JSON.stringify(r).slice(0, 300)}`); return r.pairs; };
/* An answer the test relies on not being a refusal of the module's catalogue. */
/** @template {object} T @param {T | Refused | undefined} r @returns {T} */
function answered(r) { if (r === undefined || "code" in r) throw new Error(`refused: ${JSON.stringify(r)?.slice(0, 300)}`); return r; }
/** The first of a list the test relies on being non-empty. @template T @param {readonly T[]} xs @returns {T} */
function first(xs) { const x = xs[0]; if (x === undefined) throw new Error("none"); return x; }
/** A value the test relies on being found. @template T @param {T | undefined} x @returns {T} */
function found(x) { if (x === undefined) throw new Error("not found"); return x; }

test("R58: registered once at load into the plane's registry, owner contradiction, one kind 'in tension with', class derived", () => {
  assert.deepEqual(OWNER_REGISTRATION, { ok: true, owner: "contradiction" });
  assert.deepEqual([CONNECTION_OWNER, CONNECTION_KIND], ["contradiction", "in_tension_with"]);
  assert.deepEqual(defaultRegistry.kindOf("in_tension_with"), { owner: "contradiction", word: word("contradiction.word.tension"), class: "derived" });
  assert.deepEqual(defaultRegistry.owners().find((o) => o.owner === "contradiction")?.kinds, CONNECTION_KINDS.map((k) => ({ ...k })));
  /* a second registration is the registry's to refuse */
  assert.equal(refusedOf(defaultRegistry.registerOwner({ owner: "contradiction", kinds: [...CONNECTION_KINDS], neighbours: ownerNeighbours })),
               "OWNER_DUPLICATE");
});

test("R58: each candidate on a side's node — an inquiry or a document (a money fact once K6 is shown) — is one derived connection between its sides' nodes, its id derivedId, its candidate named, labelled machine work, graded the lowest grade, undetermined at any date", () => {
  const w = seeded();
  const k2 = cand(w, "K2", "record");
  const k4 = cand(w, "K4", "world");
  const k1 = cand(w, "K1", "undetermined");
  /* K2: two claims, presented at their inquiries */
  const a = itemsOf(read(w, IQ.a));
  assert.equal(a.length, 1);
  const c = first(a);
  assert.deepEqual([c.from, c.to, c.kind, c.owner, c.candidate, c.key, c.weight, c.state], [IQ.a, IQ.b, CONNECTION_KIND, CONNECTION_OWNER, k2, "K2", "duty", "open"]);
  assert.deepEqual(defaultRegistry.checkConnection(c), { ok: true });
  const at = w.one(`SELECT at FROM contradiction_candidates WHERE candidate=?`, k2)?.at;
  if (typeof at !== "string") throw new Error(`no stored instant for ${k2}`);
  assert.equal(c.id, derivedId({ kind: CONNECTION_KIND, from: IQ.a, to: IQ.b, as_of: at, method: `contradiction K2: candidate ${k2}` }));
  assert.deepEqual(c.derived.inputs[0].candidate, k2);
  assert.deepEqual(c.grade, { assertion: LOWEST_GRADE, ends: [LOWEST_GRADE, LOWEST_GRADE] });
  assert.deepEqual([c.evidence, c.machine_work, c.judgement.origin, c.judgement.label], [[], true, "machine", "record"]);
  assert.equal("label" in c ? c.label : undefined, undefined);
  assert.deepEqual(c.undetermined.why, { key: "contradiction.undated_why", vars: {} });
  assert.deepEqual(c.valid, { from: null, to: null, precision: "day", zone: "UTC" });
  /* K4 and K1: passages, presented at the documents they are filed in */
  const doc = itemsOf(read(w, INFO.a));
  assert.deepEqual(doc.map((i) => i.candidate).sort(), [k1, k4].sort());
  assert.ok(doc.every((i) => [i.from, i.to].sort().join() === [INFO.a, INFO.b].sort().join()));
  for (const i of doc) assert.deepEqual(defaultRegistry.checkConnection(i), { ok: true });
  /* nothing on a node no candidate reaches; a kind not asked answers none */
  assert.deepEqual(read(w, IQ.c), { items: [] });
  assert.deepEqual(read(w, IQ.a, { kinds: ["mentioned_together"] }), { items: [] });
  /* K6: two money facts; a K6 candidate is withheld until its prompt arm is measured (K1601), so it is no connection */
  const m = world();
  m.runs.set(RUN, { status: "running", principal: PRINCIPAL });
  const MA = "MNY-2026-aaaaaaaaaaaaaaaa", MB = "MNY-2026-bbbbbbbbbbbbbbbb";
  m.fact(MA); m.fact(MB, { amount: "150" });
  const p = first(pairsOf(m.c.pairs({ key: "K6", viewer: MACHINE })));
  const id = first(answered(m.c.propose({ run: RUN, proposedBy: "class:ai/t", viewer: MACHINE, caller: PRINCIPAL,
                           proposals: [{ key: "K6", a: p.a, b: p.b, label: "world", reason: "r" }] })).candidates).candidate;
  assert.match(found(id), /^[0-9a-f]{64}$/);
  assert.deepEqual([read(m, MA), read(m, MB)], [{ items: [] }, { items: [] }]);
});

test("R58, R24, R26: a not_shown candidate and a dismissed one are not connections; a resolved one still is, with its state", () => {
  const w = seeded();
  cand(w, "K2", "precision");
  assert.deepEqual(read(w, IQ.a), { items: [] });
  const lead = cand(w, "K4", "world");
  assert.equal(itemsOf(read(w, INFO.a)).length, 1);
  assert.equal(w.c.dismiss({ candidate: lead, reason: "not_same_matter", viewer: M1, author: M1 }).ok, true);
  assert.deepEqual(read(w, INFO.a), { items: [] });
  const w2 = seeded();
  const duty = cand(w2, "K2", "record");
  w2.c.clarify({ candidate: duty, choice: "one_wrong", wrongSide: "a", reason: "misread", viewer: M1, author: M1 });
  assert.deepEqual(itemsOf(read(w2, IQ.a)).map((i) => i.state), ["resolved"]);
});

test("R58, connection-grammar R7: a candidate whose side the viewer may not see is neither returned nor counted; a missing viewer is refused", () => {
  const w = seeded();
  w.inquiry("PROJ-2026-0009-h", { subject: "E1", project: true });
  w.version("PROJ-2026-0009-h", "v1", { claim: "the fee held" });
  const pairs = pairsOf(w.c.pairs({ key: "K2", viewer: MACHINE }));
  for (const p of pairs) w.c.propose({ run: RUN, proposedBy: "class:ai/t", viewer: MACHINE, caller: PRINCIPAL,
                                       proposals: [{ key: "K2", a: p.a, b: p.b, label: "record", reason: "r" }] });
  assert.equal(itemsOf(read(w, IQ.a, { viewer: M1 })).length, 2);
  assert.equal(itemsOf(read(w, IQ.a, { viewer: OUTSIDER })).length, 1);
  assert.deepEqual(read(w, "PROJ-2026-0009-h", { viewer: OUTSIDER }), { items: [] });
  for (const viewer of [undefined, null, ""]) assert.equal(refusedOf(read(w, IQ.a, { viewer })), "VIEWER_MISSING");
  /* an unrecognised viewer sees nothing */
  assert.deepEqual(read(w, IQ.a, { viewer: "somebody" }), { items: [] });
});

test("R58: through the registry — the host is passed through to its instance; with none, the isolate's one instance, else OWNER_HOST_AMBIGUOUS; every answer conforms", () => {
  const w = seeded();
  cand(w, "K2", "record");
  const r = defaultRegistry.neighbours(unstated({ owner: "contradiction", node: IQ.a, at: AT, viewer: M1, scope: null, host: w.host }));
  assert.equal(itemsOf(r).length, 1, JSON.stringify(r).slice(0, 300));
  assert.equal(itemsOf(ownerNeighbours({ node: IQ.a, at: AT, viewer: M1, scope: null, host: w.host.storage })).length, 1);
  /* several records are open in this test isolate, so a read naming no host cannot say whose it reads */
  assert.equal(refusedOf(ownerNeighbours({ node: IQ.a, at: AT, viewer: M1, scope: null })), "OWNER_HOST_AMBIGUOUS");
  assert.equal(refusedOf(ownerNeighbours({ node: IQ.a, at: AT, viewer: M1, scope: null, host: unstated({ storage: {} }) })), "OWNER_HOST_AMBIGUOUS");
});

test("R58, connection-grammar R6: paging is stable and complete, and a node over the hub bound is named by its size with no items", () => {
  const w = seeded();
  /* many K4 candidates on one document: each a passage of capA against a passage of another capture on E1 */
  for (let i = 0; i < 5; i++) {
    const info = `INFO-2026-01${String(i).padStart(2, "0")}-x`;
    w.content(`cx${i}`, `capX${i}`, info);
    w.leg(IQ.c, 10 + i, "supports", { content: `cx${i}`, target: info });
    w.resolution(`capX${i}`, info, "E1");
    w.reading(`capX${i}`, info, { contentType: `kind${i}` });
  }
  for (const p of pairsOf(w.c.pairs({ key: "K4", viewer: MACHINE })))
    w.c.propose({ run: RUN, proposedBy: "class:ai/t", viewer: MACHINE, caller: PRINCIPAL, proposals: [{ key: "K4", a: p.a, b: p.b, label: "world", reason: "r" }] });
  const all = itemsOf(read(w, INFO.a));
  assert.ok(all.length >= 5);
  assert.deepEqual(all.map((i) => i.id), [...all.map((i) => i.id)].sort());
  const firstPage = itemsOf(read(w, INFO.a, { page: { after: first(all.slice(1)).id } }));
  assert.deepEqual(firstPage.map((i) => i.id), all.slice(2).map((i) => i.id));
  assert.equal(BOUNDS.fanout, 1000);
  /* two identical calls give identical answers */
  assert.deepEqual(read(w, INFO.a), read(w, INFO.a));
});

test("R58, connection-grammar R9: the owner-conformance battery over this module's fixture fails only its inapplicable `in` check (an undated kind; K1563 (2))", () => {
  const w = seeded();
  const shown = cand(w, "K4", "world");
  cand(w, "K1", "undetermined");
  /* a fenced candidate: a K4 pair whose other passage is filed in a project the outsider does not take part in */
  w.inquiry("PROJ-2026-0009-h", { project: true });
  w.content("ch", "capH", "PROJ-2026-0009-h");
  w.leg(IQ.c, 5, "supports", { content: "ch", target: "PROJ-2026-0009-h" });
  w.resolution("capH", "PROJ-2026-0009-h", "E1");
  w.reading("capH", "PROJ-2026-0009-h", { contentType: "memo" });
  const fencedPair = found(pairsOf(w.c.pairs({ key: "K4", viewer: MACHINE })).find((p) => [p.a.capture_sha, p.b.capture_sha].includes("capH")
                                                                            && [p.a.capture_sha, p.b.capture_sha].includes("capA")));
  const fenced = found(first(answered(w.c.propose({ run: RUN, proposedBy: "class:ai/t", viewer: MACHINE, caller: PRINCIPAL,
    proposals: [{ key: "K4", a: fencedPair.a, b: fencedPair.b, label: "world", reason: "r" }] })).candidates).candidate);
  const items = itemsOf(read(w, INFO.a, { viewer: M1 }));
  /** @param {string} cid */
  const idOf = (cid) => found(items.find((i) => i.candidate === cid)).id;
  const fixture = { node: INFO.a, at: AT, viewers: { sees: M1, blind: OUTSIDER },
                    in: idOf(shown), out: "no-item-is-out-at-any-date", undetermined: idOf(shown),
                    fenced: idOf(fenced), expected: items.map((i) => i.id) };
  /** @param {{node?: unknown, kinds?: unknown, at?: unknown, page?: unknown, viewer?: unknown, scope?: unknown}} a */
  const neighbours = (a) => w.c.neighbours(a);
  const r = ownerConformance({ owner: "contradiction", kinds: CONNECTION_KINDS.map((k) => ({ ...k })), neighbours, fixture });
  assert.deepEqual(r.failures.map((f) => f.check), ["at"], JSON.stringify(r.failures));
  assert.match(first(r.failures).why, /in at the date/);
  /* R6 directly: every item is undetermined at any date asked, never out, and none is dropped for its date */
  for (const at of ["1999-01-01", AT, "2100-12-31"]) {
    const got = itemsOf(w.c.neighbours({ node: INFO.a, at, viewer: M1, scope: null }));
    assert.deepEqual(got.map((i) => i.id), items.map((i) => i.id), at);
    assert.ok(got.every((i) => i.undetermined.why.key === "contradiction.undated_why" && Object.keys(i.undetermined.why.vars).length === 0), at);
  }
  /* R7 directly: the fenced candidate reaches the participant and not the outsider, and is not counted for them */
  const blind = w.c.neighbours({ node: INFO.a, at: AT, viewer: OUTSIDER, scope: null });
  assert.deepEqual(itemsOf(blind).map((i) => i.id), items.filter((i) => i.candidate !== fenced).map((i) => i.id));
  assert.equal(JSON.stringify(blind).includes(fenced), false);
});

test("R59: every table declared explicitly through declareTable — purge clear by both sides' bundles (opt-ins and responses by their project too), sight of the bundle, append-only, the rest declarePurge's defaults", () => {
  const w = seeded();
  const held = w.record.declaredTables().filter((d) => d.module === "contradiction");
  assert.deepEqual(held.map((d) => d.name), [...CONTRADICTION_TABLES]);
  for (const d of held) {
    const name = d.name;
    const keys = name === "contradiction_optins" || name === "contradiction_responses"
      ? ["a_bundle_id", "b_bundle_id", "project_id"] : ["a_bundle_id", "b_bundle_id"];
    assert.deepEqual([d.purge, d.expunge, d.export, d.sight, d.derive, d.version_chain], ["clear", "none", "admin-only", "bundle", "stored", true], name);
    assert.deepEqual(d.keys, keys, name);
  }
  /* once per instance; a second module's declaration of the tables is refused */
  assert.deepEqual(w.c.declareTables(), { ok: true, already: true });
  const second = new Contradiction(w.st, { record: w.record }).declareTables();
  assert.equal("reason" in second ? second.reason : undefined, "TABLE_DECLARED");
});
