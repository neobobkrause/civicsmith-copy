/* affordances: `op=affordancefacts` as this module's op map (`affordancesOps`, N13's share of `legacy-store`'s map §4.1),
   the route the composition root spreads into the durable object's one map. Driven in-process over `contradiction`'s
   fixture (its real record, membership, promotion, inquiry and contradiction modules), with the stand-ins
   `contradiction.test.mjs` uses for the providers that fixture does not build. Measured: the route answers exactly
   `affordanceFacts` for the query's target and stamps (R13–R15), an absent stamp reads null (R15), and asking writes
   nothing (R22). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { seeded, IQ, INFO, M1, M2 } from "../contradiction/seed.mjs";
import { affordancesOf, affordancesOps } from "../../../src/affordances.mjs";
/** @import { AffordanceFactsService } from "../../../src/affordances.mjs" */

const NONE = { confirmed: [], severed: [] };
const world = () => {
  const w = seeded();
  const a = affordancesOf(w.host, {
    record: w.record, membership: w.membership, sql: w.st.sql, inquiry: w.k, basisVersions: w.bv, contradiction: w.c,
    connections: { citesInto: () => NONE },
    citation: { retiredNotCitable: () => false },
    caseTensions: { caseRelation: () => ({ member: false }) },
    ratification: { caseConclusionFor: () => ({ state: "none" }), editionsRecordingConclusion: () => ({ same: [] }) },
  });
  return { w, a };
};
/** What a test asks the route: the query's target and stamps, each written out or absent.
 *  @typedef {{target?: string, viewer?: string, identity?: string, author?: string, by?: string}} FactsAsk */
/** @type {readonly ("target" | "viewer" | "identity" | "author" | "by")[]} the query's fields, in the order the asks write them */
const ASK_FIELDS = ["target", "viewer", "identity", "author", "by"];
/** @param {AffordanceFactsService} a @param {FactsAsk} query */
const route = (a, query) => {
  const params = new URLSearchParams();
  for (const k of ASK_FIELDS) { const v = query[k]; if (v !== undefined) params.append(k, v); }
  return affordancesOps(a, new URL(`http://do/affordancefacts?${params}`));
};

test("R13 R14 R15 R37: the op map holds exactly `affordancefacts`, `affordancescreens` and (R67, R68) `affordancevocab`, and `affordancefacts` it answers affordanceFacts for the query's target, viewer, identity, author and by", () => {
  const { a } = world();
  assert.deepEqual(Object.keys(route(a, {})), ["affordancefacts", "affordancescreens", "affordancevocab"]);
  /** @type {FactsAsk[]} */
  const asks = [
    { target: IQ.a, viewer: M1, identity: M1, author: M1, by: "m1" },
    { target: IQ.a, viewer: M2, identity: M1, author: "class:ai", by: "class:ai" },
    { target: INFO.a, viewer: M1, identity: M2, author: M2, by: "m2" },
    { target: "INQ-2026-9999-nowhere", viewer: M1, identity: M1, author: M1, by: "m1" },
  ];
  for (const q of asks) assert.deepEqual(route(a, q).affordancefacts(), a.affordanceFacts(q), JSON.stringify(q));
  const known = route(a, asks[1] ?? assert.fail("the second ask")).affordancefacts();
  assert.equal(known.ok, true, JSON.stringify(known).slice(0, 300));
  assert.equal(known.actor_is_machine, true, "author reaches the facts");
});

test("R13 R15: an absent stamp reads null — no target is NO_TARGET, and with no author actor_is_machine is null and with no `by` the roster is null", () => {
  const { a } = world();
  const none = route(a, { viewer: M1 }).affordancefacts();
  assert.equal(none.reason, "NO_TARGET");
  /* K899 (1): the detail a member reads names a record id, never a bundle */
  assert.equal(none.detail, "affordances are asked of an object: pass target=<record id>");
  const f = route(a, { target: IQ.a, viewer: M1 }).affordancefacts();
  assert.equal(f.ok, true, JSON.stringify(f).slice(0, 300));
  assert.deepEqual(f, a.affordanceFacts({ target: IQ.a, viewer: M1, identity: null, author: null, by: null }));
  assert.equal(f.actor_is_machine, null);
  assert.equal(route(a, { target: INFO.a }).affordancefacts().reason, "NO_SUCH_BUNDLE", "an absent viewer sees nothing");
});

test("R22: answering the route writes nothing — every table's rows are unchanged by repeated asks", () => {
  const { w, a } = world();
  const tables = () => [...w.st.sql.exec("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")].map((r) => r.name);
  const snapshot = () => JSON.stringify(tables().map((t) => [t, [...w.st.sql.exec(`SELECT * FROM "${t}"`)]]));
  const before = snapshot();
  for (let i = 0; i < 5; i++)
    for (const target of [IQ.a, INFO.a, "INQ-2026-9999-nowhere", ""])
      route(a, { target, viewer: M1, identity: M1, author: M1, by: "m1" }).affordancefacts();
  assert.equal(snapshot(), before);
});

/* N597 (K1643): the case relation is asked of `case-tensions.caseRelation` (its R1), the predicate the refusals run since
   the split, never through publication's delegate: what case-tensions answers is what `case_member` says, both ways. */
test("R14: case_member is case-tensions' caseRelation for the target, asked of it and of no other provider", () => {
  for (const member of [true, false]) {
    const w = seeded();
    /** @type {string[]} */
    const asked = [];
    const a = affordancesOf(w.host, {
      record: w.record, membership: w.membership, sql: w.st.sql, inquiry: w.k, basisVersions: w.bv, contradiction: w.c,
      connections: { citesInto: () => NONE },
      citation: { retiredNotCitable: () => false },
      caseTensions: { caseRelation: (/** @type {string} */ id) => { asked.push(id); return { member: member ? ["CASE-1"] : null }; } },
      publication: { caseRelation: () => { throw new Error("publication's delegate was asked"); } },
      ratification: { caseConclusionFor: () => ({ state: "none" }), editionsRecordingConclusion: () => ({ same: [] }) },
    });
    const f = a.affordanceFacts({ target: IQ.a, viewer: M1, identity: M1, author: M1, by: "m1" });
    assert.equal(f.ok, true, JSON.stringify(f).slice(0, 300));
    assert.equal(f.case_member, member);
    assert.ok(asked.length > 0 && asked.every((id) => id === IQ.a), JSON.stringify(asked));
    /* a target that is not an inquiry is no case member, and case-tensions is not asked of it */
    asked.splice(0);
    const info = a.affordanceFacts({ target: INFO.a, viewer: M1, identity: M1, author: M1, by: "m1" });
    assert.equal(info.case_member, false);
    assert.deepEqual(asked, []);
  }
});
