/* people's facts for organisations at its interface: R9 (An organisation's facts; T51 fix round 2, C7; K4303). */
import test from "node:test";
import assert from "node:assert/strict";
import { world, doc, ANN, MACHINE } from "./fixture.mjs";
/** @import { PersonFactArgs } from '../../../src/people/index.mjs' */

/** The code a refusal answers, read off an answer of any shape. @param {object | null} r @returns {unknown} */
const reasonOf = (r) => (r && "reason" in r ? r.reason : undefined);

const valid = { from: "2020-01-01", to: "2030-12-31", precision: "day", zone: "America/Los_Angeles" };

test("R9 an institution, body or movement records name, address and contact facts, read back by personAt and withdrawn as a person's; its birth, death and locality are refused NOT_A_PERSON writing nothing (control: a person's facts unchanged)", () => {
  const w = world();
  const c = w.capture("org-doc");
  for (const kind of ["institution", "body", "movement"]) {
    /** @type {string} */
    const org = w.entity(kind, `Org ${kind}`);
    for (const fk of ["name", "address", "contact"]) {
      const r = w.p.recordPersonFact({ person: org, kind: fk, value: ` ${fk} of ${kind} `, valid, citation: doc(c), by: ANN });
      assert.ok(r);
      assert.equal(r.ok, true, `${kind} ${fk}: ${JSON.stringify(r)}`);
      assert.ok("value" in r && typeof r.fact_id === "string");
      assert.match(r.fact_id, /^PFA-2026-[a-z0-9]{16}$/);
      assert.equal(r.value, `${fk} of ${kind}`);
      if (fk !== "name") assert.equal(r.publishable, false, "R10: address and contact are never publishable");
    }
    const read = w.p.personAt({ entityId: org, at: "2026-10-01", viewer: ANN });
    assert.equal(read.ok, true);
    assert.ok("facts" in read);
    assert.deepEqual(read.facts.map((f) => f.kind).sort(), ["address", "contact", "name"], kind);
    assert.equal(read.facts.every((f) => f.member === org), true);
    for (const fk of ["birth", "death", "locality"]) {
      const before = w.one(`SELECT COUNT(*) AS n FROM person_facts`)?.n;
      const r = w.p.recordPersonFact({ person: org, kind: fk, value: "x", valid, citation: doc(c), by: ANN });
      assert.ok(r && "reason" in r && "entity_id" in r);
      assert.equal(r.reason, "NOT_A_PERSON", `${kind} ${fk}`);
      assert.equal(r.entity_id, org);
      assert.equal(w.one(`SELECT COUNT(*) AS n FROM person_facts`)?.n, before, "a refusal writes nothing");
    }
    const addr = read.facts.find((f) => f.kind === "address");
    assert.ok(addr);
    assert.equal(w.p.withdrawPersonFact({ factId: addr.fact_id, reason: "wrong", by: ANN }).ok, true);
    const again = w.p.personAt({ entityId: org, at: "2026-10-01", viewer: ANN });
    assert.ok("facts" in again);
    assert.equal(again.facts.some((f) => f.kind === "address"), false);
  }
  /** @type {string} */
  const p = w.person("Rita Moreno");
  for (const fk of ["name", "birth", "death", "locality", "address", "contact"])
    assert.equal(w.p.recordPersonFact({ person: p, kind: fk, value: "v", valid, citation: doc(c), by: ANN })?.ok, true, `person ${fk}`);
});

test("R9 an organisation's other refusals are a person's: an unknown kind, no value, no citation, a machine's address (R10)", () => {
  const w = world();
  /** @type {string} */
  const org = w.entity("institution", "City Hall");
  /** @type {string} */
  const office = w.entity("office", "Port Warden");
  const c = w.capture("org-doc2");
  /** @type {PersonFactArgs} */
  const base = { person: org, kind: "address", value: "1 Frank Ogawa Plaza", valid, citation: doc(c), by: ANN };
  assert.equal(reasonOf(w.p.recordPersonFact({ ...base, kind: "religion" })), "UNKNOWN_FACT_KIND");
  assert.equal(reasonOf(w.p.recordPersonFact({ ...base, value: " " })), "NO_VALUE");
  assert.equal(reasonOf(w.p.recordPersonFact({ ...base, citation: null })), "NO_CITATION");
  assert.equal(reasonOf(w.p.recordPersonFact({ ...base, by: MACHINE })), "CONTACT_NOT_IMPORTED");
  assert.equal(reasonOf(w.p.recordPersonFact({ ...base, person: office, kind: "name" })), "NOT_A_PERSON", "an office is neither");
});
