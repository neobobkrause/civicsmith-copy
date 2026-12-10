/* people's undetermined answers by key at its interface: R40 (T51; N1226, K3742; screens-investigate R32 (2)), a reason is
   `{key, vars}` drawn through `word(key, vars)`, never English; a reason an owner answers is passed on as it answers it. */
import test from "node:test";
import assert from "node:assert/strict";
import { world, ANN, doc } from "./fixture.mjs";
import { sequenceUndetermined } from "../events/fixtures.mjs";
import { BOUNDS } from "../../../src/connection-grammar/index.mjs";
import { validAt } from "../../../src/civil-time/index.mjs";
import { hasWord, word } from "../../../src/setup-words/index.mjs";
/** @import { WordVars } from '../../../src/setup-words/index.mjs' */
/** @import { DutiesOfArgs } from '../../../src/duties/index.mjs' */
/** What lines' `linesOf` is asked (its stated argument). @typedef {{ entity?: unknown, kinds?: unknown, direction?: unknown,
 *  limit?: unknown, viewer?: unknown }} LinesOfArgs */

/** @param {string} from @param {string | null} to */
const day = (from, to) => ({ from, to, precision: "day", zone: "UTC" });
/** @param {string} k @param {WordVars} [vars] @returns {{ key: string, vars: WordVars }} */
const keyed = (k, vars = {}) => ({ key: k, vars });

/* Every `why` in an answer that is a string, by its path: none of this module's own reasons is one (R40). The answer is
   walked as JSON writes it out: each own key of each object and list, with the value it holds. */
/** @param {unknown} v @returns {string[]} */
function stringWhys(v) {
  /** @type {string[]} */
  const out = [];
  /** the path of each object and list met, the answer itself at the empty path */
  const paths = new Map([[v, ""]]);
  JSON.stringify(v, /** @this {unknown} @param {string} k @param {unknown} x @returns {unknown} */ function (k, x) {
    const holder = paths.get(this) ?? "";
    const at = k === "" ? "" : Array.isArray(this) ? `${holder}[${k}]` : `${holder}.${k}`;
    if (k === "why" && typeof x === "string") out.push(at);
    if (typeof x === "object" && x !== null) { paths.set(x, at); return x; }
    return null;
  });
  return out;
}
/** @param {{ readonly key: string, readonly vars?: WordVars }} why @returns {string} */
const draws = (why) => { assert.ok(hasWord(why.key), why.key); return word(why.key, why.vars); };
/** What a registry's read refuses with, or undefined when it refuses nothing. @param {object} r @returns {unknown} */
const refusedOf = (r) => ("refused" in r ? r.refused : undefined);

test("R40 a fact stating no validity answers {key: people.why.validity_stated, vars: {}} and word of it equals the key's words; control: a fact with a validity valid at the date is in no undetermined list", (t) => {
  /* a person's item whose owner states no validity: lines answers an item with none (the real lines, its linesOf
     mocked; its other reads are its own) */
  /** @type {string | undefined} the line the mock answers with no validity */
  let bareLine;
  const w = world();
  const linesOf = w.lines.linesOf.bind(w.lines);
  t.mock.method(w.lines, "linesOf", /** @param {LinesOfArgs} [a] */ (a) => { const r = linesOf(a); assert.ok("lines" in r); return { ...r, lines: r.lines.map((l) => (l.line_id === bareLine ? { ...l, valid: undefined } : l)) }; });
  /** @type {string} */
  const p = w.person("Una Vale");
  const c = w.capture("c");
  /** @type {string} */
  const quay = w.entity("office", "Quay Master");
  bareLine = w.line("holds", p, quay, day("2019-01-01", "2030-01-01"));
  /** @type {string} */
  const dock = w.entity("office", "Dock Master");
  const held = w.line("holds", p, dock, day("2019-01-01", "2030-01-01"));
  const fact = w.p.recordPersonFact({ person: p, kind: "locality", value: "Quay", valid: day("2019-01-01", "2030-01-01"), citation: doc(c), by: ANN });
  assert.ok(fact);
  assert.equal(fact.ok, true);
  const r = w.p.personAt({ entityId: p, at: "2024-06-01", viewer: ANN });
  assert.ok("undetermined" in r);
  const bare = r.undetermined.find((x) => "line_id" in x && x.line_id === bareLine);
  assert.ok(bare);
  assert.deepEqual(bare.undetermined.why, keyed("people.why.validity_stated"));
  assert.equal(draws(bare.undetermined.why), word("people.why.validity_stated"), "the screen draws the key's words");
  assert.deepEqual(r.posts.map((x) => x.line_id), [held], "control: a line valid at the date is held");
  assert.equal(r.facts.length, 1, "control: a fact valid at the date is a fact");
  assert.ok(!r.undetermined.some((x) => ("line_id" in x && x.line_id === held) || ("fact_id" in x && x.fact_id)), "control: neither is in the undetermined list");
  assert.deepEqual(stringWhys(r), [], "no answer's why is a string");
});

test("R40 an owner that states the validity undetermined with no reason is answered people.why.owner_settle_validity; one that gives a reason is passed on exactly as it answers it", (t) => {
  /** @type {string | undefined} the line the mock answers undetermined with no reason */
  let muteLine;
  /** @type {string | undefined} the line the mock answers undetermined with its own reason */
  let keyedLine;
  const w = world();
  const linesOf = w.lines.linesOf.bind(w.lines);
  t.mock.method(w.lines, "linesOf", /** @param {LinesOfArgs} [a] */ (a) => { const r = linesOf(a); assert.ok("lines" in r); return { ...r, lines: r.lines.map((l) => (l.line_id === muteLine ? { ...l, valid: { undetermined: true } }
      : l.line_id === keyedLine ? { ...l, valid: { undetermined: true, why: keyed("lines.why.entity_lines_kinds", { hub: 3 }) } } : l)) }; });
  /** @type {string} */
  const p = w.person("Una Vale");
  /** @type {string} */
  const quay = w.entity("office", "Quay Master");
  muteLine = w.line("holds", p, quay, day("2019-01-01", "2030-01-01"));
  /** @type {string} */
  const dock = w.entity("office", "Dock Master");
  keyedLine = w.line("holds", p, dock, day("2019-01-01", "2030-01-01"));
  const read = w.p.personAt({ entityId: p, at: "2024-06-01", viewer: ANN });
  assert.ok("undetermined" in read);
  const u = read.undetermined;
  const mute = u.find((x) => "line_id" in x && x.line_id === muteLine), owned = u.find((x) => "line_id" in x && x.line_id === keyedLine);
  assert.ok(mute && owned);
  assert.deepEqual(mute.undetermined.why, keyed("people.why.owner_settle_validity"));
  assert.deepEqual(owned.undetermined.why, keyed("lines.why.entity_lines_kinds", { hub: 3 }), "the owner's key and fills, not re-worded");
  assert.ok(hasWord("people.why.owner_settle_validity"));
});

test("R40 a holds line stated current through a day answers {key: lines.why.stated_current_through, vars: {why, day}} after that day", () => {
  const w = world();
  /** @type {string} */
  const p = w.person("Ora Penn");
  /** @type {string} */
  const clerk = w.entity("office", "Harbour Clerk");
  const open = w.line("holds", p, clerk, day("2018-01-01", null));
  const c = w.capture("current through");
  assert.equal(w.lines.recordCurrentThrough({ lineId: open, day: "2022-12-31", basis: { captureSha: c.captureSha, extent: { kind: "pdf-page", page: 0 } }, by: ANN }).ok, true);
  const read = w.p.personAt({ entityId: p, at: "2024-06-01", viewer: ANN });
  assert.ok("undetermined" in read);
  const item = read.undetermined[0];
  assert.ok(item);
  const after = item.undetermined.why;
  /* lines' reason as people passes it on: a key and its fills, which lines states */
  assert.ok(typeof after === "object");
  const vars = after.vars;
  assert.ok(typeof vars === "object" && vars !== null && "day" in vars && "why" in vars);
  assert.equal(after.key, "lines.why.stated_current_through");
  assert.equal(vars.day, "2022-12-31");
  assert.equal(typeof vars.why, "string", "the owner's reason, the key's {why}");
  assert.equal(draws({ key: after.key, vars }), `${vars.why}; ${word("lines.why.stated_current_through", { why: "", day: "2022-12-31" }).slice(2)}`);
  const on = w.p.personAt({ entityId: p, at: "2022-12-31", viewer: ANN });
  assert.ok("posts" in on);
  assert.deepEqual([on.posts.length, on.undetermined.length], [1, 0], "control: on the day itself it is held");
});

test("R40 a cluster with a not_same_as claim answers people.why.claim_joins_two with {apart} the claim id, in identityOf and in each read's cluster; a cache stale or differing answers its own key; no answer's why is a string", () => {
  const w = world();
  /** @type {[string, string, string]} */
  const [x, y, z] = [w.person("Kay Roe"), w.person("Kay Roe"), w.person("Kay Roe")];
  /** @param {string} a @param {string} b @param {string} kind */
  const t = (a, b, kind) => { const r = w.p.claimIdentity({ a, b, kind, basis: "testimony", note: "said so", by: ANN }); assert.equal(r.ok, true); return r; };
  t(x, y, "same_as"); t(y, z, "same_as");
  const apart = t(x, z, "not_same_as");
  assert.ok("grade" in apart && typeof apart.claim_id === "string");
  const id = w.p.identityOf({ entityId: y, viewer: ANN });
  assert.ok("state" in id);
  assert.equal(id.state, "undetermined");
  assert.deepEqual(id.why, keyed("people.why.claim_joins_two", { apart: apart.claim_id }));
  assert.ok(draws(id.why).includes(apart.claim_id), "word of it names the claim");
  for (const r of [w.p.personAt({ entityId: y, at: "2024-01-01", viewer: ANN }), w.p.careerOf({ entityId: y, viewer: ANN }),
                   w.p.credentialsOf({ entityId: y, viewer: ANN }), w.p.interestsOf({ entityId: y, viewer: ANN }), w.p.statementsOf({ entityId: y, viewer: ANN })]) {
    assert.ok("cluster" in r);
    assert.deepEqual(r.cluster.why, keyed("people.why.claim_joins_two", { apart: apart.claim_id }));
  }
  w.st.sql.exec(`UPDATE identity_cluster SET component=? WHERE entity_id=?`, z, z);
  const differs = w.p.identityOf({ entityId: z, viewer: ANN });
  assert.ok("state" in differs);
  assert.deepEqual(differs.why, keyed("people.identity_cluster_cache_differs"));
  w.record.rebuildDerived("people", "identity_cluster");
  w.record.transact(() => w.record.markStale("people", "identity_cluster", y));
  const stale = w.p.identityOf({ entityId: y, viewer: ANN });
  assert.ok("state" in stale);
  assert.deepEqual(stale.why, keyed("people.identity_cluster_cache"));
  for (const k of ["people.identity_cluster_cache", "people.identity_cluster_cache_differs", "people.why.claim_joins_two"]) assert.ok(hasWord(k), k);
  assert.deepEqual(stringWhys(w.p.identityOf({ entityId: y, viewer: ANN })), []);
  /* control: no not_same_as, no why */
  const q = world();
  /** @type {[string, string]} */
  const [a, b] = [q.person("Lou Ames"), q.person("Lou Ames")];
  assert.equal(q.p.claimIdentity({ a, b, kind: "same_as", basis: "testimony", note: "said so", by: ANN }).ok, true);
  assert.equal("why" in q.p.identityOf({ entityId: a, viewer: ANN }), false);
});

test("R40 a duty whose in-force answer is unsettled with no reason is answered people.why.whether_source_force; a pair statementsOf cannot order is answered people.why.record_settle_order, or the owner's reason exactly when it gives one", (t) => {
  const seq = sequenceUndetermined();
  /** @type {{ why: { key: string, vars: WordVars } | undefined }} the reason the events mock gives, when it gives one */
  const owner = { why: undefined };
  const w = world();
  /* the real duties and events, their dutiesOf and sequence mocked; their other reads are their own */
  const dutiesOf = w.duties.dutiesOf.bind(w.duties);
  t.mock.method(w.duties, "dutiesOf", /** @param {DutiesOfArgs} [a] */ (a) => { const r = dutiesOf(a); return { ...r, duties: ("duties" in r ? r.duties : []).map((d) => ({ ...d, in_force: { state: "unsettled" } })) }; });
  assert.ok(w.ev, "duties' world holds events");
  t.mock.method(w.ev, "sequence", () => (owner.why ? { ...seq.withoutWhy, why: owner.why } : seq.withoutWhy));
  /** @type {string} */
  const p = w.person("Una Vale");
  w.duty(p);
  const read = w.p.personAt({ entityId: p, at: "2024-06-01", viewer: ANN });
  assert.ok("undetermined" in read);
  const du = read.undetermined.find((x) => "duty_id" in x && x.duty_id);
  assert.ok(du);
  assert.deepEqual(du.undetermined.why, keyed("people.why.whether_source_force"));
  assert.equal(draws(du.undetermined.why), word("people.why.whether_source_force"));
  w.event("statement", { start: "2020-01-05" }, [{ entity: p, role: "speaker" }]);
  w.event("order", { start: "2020-03-01" }, [{ entity: p, role: "signatory" }]);
  const s = w.p.statementsOf({ entityId: p, viewer: ANN });
  assert.ok("order_undetermined" in s);
  assert.equal(s.order_undetermined.length, 1);
  const pair = s.order_undetermined[0];
  assert.ok(pair);
  assert.deepEqual(pair.why, keyed("people.why.record_settle_order"));
  assert.equal(draws(pair.why), word("people.why.record_settle_order"));
  owner.why = keyed("events.why.precision_held_settle");
  const again = w.p.statementsOf({ entityId: p, viewer: ANN });
  assert.ok("order_undetermined" in again);
  const ownerPair = again.order_undetermined[0];
  assert.ok(ownerPair);
  assert.deepEqual(ownerPair.why, keyed("events.why.precision_held_settle"), "the owner's key, exactly");
  assert.deepEqual(stringWhys(du), []);
});

test("R40 a hub answer of the identity kinds, at connection-grammar's string contract, is the sentence word reads for people.why.person_end_identity with {hub}, and why_key stands beside it", () => {
  const w = world();
  /** @type {string} */
  const node = w.person("Hub Person");
  /** @type {string[]} */
  const others = Array.from({ length: BOUNDS.hub + 1 }, (_, i) => w.person(`Other ${i}`));
  for (const o of others) assert.equal(w.p.claimIdentity({ a: node, b: o, kind: "unsure", basis: "testimony", note: "said so", by: ANN }).ok, true);
  const n = w.p.neighbours({ node, at: "2024-01-01", viewer: ANN });
  assert.ok("items" in n);
  assert.deepEqual(n.items, []);
  assert.ok(n.hub);
  assert.equal(n.hub.set_size, others.length);
  assert.deepEqual(n.hub.why_key, keyed("people.why.person_end_identity", { hub: BOUNDS.hub }), "the key a screen draws");
  assert.equal(n.hub.why, word("people.why.person_end_identity", { hub: BOUNDS.hub }), "the sentence connection-grammar's contract judges, read by key");
  assert.equal(draws(n.hub.why_key), n.hub.why);
  /* the registry accepts it: control, the answer conforms to the neighbours contract */
  /* no working inquiry: scope as the call left it, undefined (connection-grammar's call states it) */
  const walked = w.registry.neighbours({ owner: "people", node, at: "2024-01-01", viewer: ANN, scope: undefined });
  assert.equal(refusedOf(walked), undefined, JSON.stringify(walked).slice(0, 200));
  assert.ok("items" in walked && walked.hub);
  assert.equal(walked.hub.why, n.hub.why);
});

test("R40 a claim whose validity does not settle the date is a hop marked undetermined, its why the owner's {key, vars} as civil-time answers it, which connection-grammar's contract judges (R6); the registry accepts it", () => {
  const w = world();
  /** @type {[string, string]} */
  const [a, b] = [w.person("Kay Roe"), w.person("Kay Roe")];
  assert.equal(w.p.claimIdentity({ a, b, kind: "same_as", basis: "testimony", note: "said so", by: ANN }).ok, true);
  /* no working inquiry: scope as the call left it, undefined (connection-grammar's call states it) */
  const n = w.registry.neighbours({ owner: "people", node: a, at: "2024-01-01", viewer: ANN, scope: undefined });
  assert.equal(refusedOf(n), undefined, JSON.stringify(n).slice(0, 200));
  assert.ok("items" in n);
  const hop = n.items[0];
  assert.ok(hop);
  const u = hop.undetermined;
  assert.ok(u);
  /* no start nor end is stated: civil-time answers its reason as a key, and it is passed on as it answers it (R40) */
  const settled = validAt({ valid: { from: null, to: null, precision: "day", zone: "UTC" }, basis: null }, { value: "2024-01-01", precision: "day", zone: "UTC" });
  assert.deepEqual(u.why, typeof settled === "object" && "why" in settled ? settled.why : undefined);
  assert.deepEqual(Object.keys(u), ["why"], "no sentence and no key beside it: the hop's reason is the one key");
});
