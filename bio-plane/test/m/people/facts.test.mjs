/* people's person facts and their removal at its interface: R9–R12, R33. */
import test from "node:test";
import assert from "node:assert/strict";
import { world, doc, ANN, OUT, BOSS, MACHINE } from "./fixture.mjs";
import { FACT_KINDS, EXPUNGE_GROUNDS, PEOPLE_TABLES, personFactRows } from "../../../src/people/index.mjs";
import { validAt } from "../../../src/civil-time/index.mjs";
/** @import { PersonFactArgs, PersonExpungeArgs } from '../../../src/people/index.mjs' */

/** The code a refusal answers, read off an answer of any shape. @param {object | null} r @returns {unknown} */
const reasonOf = (r) => (r && "reason" in r ? r.reason : undefined);

const valid = { from: "2020-01-01", to: "2030-12-31", precision: "day", zone: "America/Los_Angeles" };

test("R9 recordPersonFact records one PFA- fact (kind closed: name, birth, death, locality, address, contact; the value as the document states it; a validity; a citation), refusing in order NO_SUCH_ENTITY, NOT_A_PERSON, UNKNOWN_FACT_KIND, NO_VALUE, NO_CITATION, BAD_VALIDITY naming the bound", () => {
  const w = world();
  /** @type {string} */
  const p = w.person("Rita Moreno");
  /** @type {string} */
  const office = w.entity("office", "Port Warden");
  const c = w.capture("bio");
  /** @type {PersonFactArgs} */
  const base = { person: p, kind: "locality", value: "  Port Ellery ", valid, citation: doc(c), by: ANN };
  /** @type {Array<[PersonFactArgs, string]>} */
  const cases = [
    [{ ...base, person: "ENT-2026-9999", kind: "x" }, "NO_SUCH_ENTITY"], [{ ...base, person: "", kind: "x" }, "NO_SUCH_ENTITY"],
    [{ ...base, person: office, kind: "x" }, "NOT_A_PERSON"],
    [{ ...base, kind: "religion", value: "" }, "UNKNOWN_FACT_KIND"],
    [{ ...base, value: "  ", citation: null }, "NO_VALUE"],
    [{ ...base, citation: null, valid: null }, "NO_CITATION"],
    [{ ...base, citation: { captureSha: "f".repeat(64), extent: { kind: "pdf-page", page: 0 } } }, "NO_CITATION"],
    [{ ...base, valid: { from: "2026-02-31", to: null, precision: "day", zone: "UTC" } }, "BAD_VALIDITY"],
    [{ ...base, valid: { from: null, to: "2026-02-31", precision: "day", zone: "UTC" } }, "BAD_VALIDITY"],
    [{ ...base, valid: null }, "BAD_VALIDITY"],
  ];
  for (const [args, reason] of cases) assert.equal(reasonOf(w.p.recordPersonFact(args)), reason, JSON.stringify(args).slice(0, 100));
  const fromCase = cases[7], toCase = cases[8];
  assert.ok(fromCase && toCase);
  const fromBound = w.p.recordPersonFact(fromCase[0]);
  assert.ok(fromBound && "bound" in fromBound);
  assert.equal(fromBound.bound, "from");
  const toBound = w.p.recordPersonFact(toCase[0]);
  assert.ok(toBound && "bound" in toBound);
  assert.equal(toBound.bound, "to");
  const unknownKind = w.p.recordPersonFact({ ...base, kind: "x" });
  assert.ok(unknownKind && "detail" in unknownKind && typeof unknownKind.detail === "string");
  assert.match(unknownKind.detail, new RegExp(FACT_KINDS.join(", ")));
  assert.equal(reasonOf(w.p.recordPersonFact({ ...base, by: null })), "NO_BY", "every fact is recorded under its stamped author (N617)");
  assert.equal(w.one(`SELECT COUNT(*) AS n FROM person_facts`)?.n, 0);
  for (const kind of ["name", "birth", "death", "locality"]) {
    const r = w.p.recordPersonFact({ ...base, kind });
    assert.ok(r);
    assert.equal(r.ok, true, kind);
    assert.ok("value" in r && typeof r.fact_id === "string");
    assert.match(r.fact_id, /^PFA-2026-[a-z0-9]{16}$/);
    assert.equal(r.value, "Port Ellery", "the value as the document states it");
    assert.deepEqual(r.valid, valid);
  }
  const open = w.p.recordPersonFact({ ...base, valid: { ...valid, to: null } });
  assert.ok(open && "value" in open);
  const read = w.p.personAt({ entityId: p, at: "2024-05-05", viewer: ANN });
  assert.ok("facts" in read);
  assert.equal(read.facts.length, 4);
  assert.deepEqual(read.undetermined.map((f) => ("fact_id" in f ? f.fact_id : undefined)), [open.fact_id], "no end stated: undetermined, never current");
  const judged = validAt({ valid: { ...valid, to: null }, basis: null }, { value: "2024-05-05", precision: "day", zone: valid.zone });
  assert.deepEqual(read.undetermined[0]?.undetermined.why, typeof judged === "object" && "why" in judged ? judged.why : undefined, "R40: civil-time's reason passed on as it answers");
  for (const f of read.facts) { assert.deepEqual(f.citation, doc(c)); assert.ok("grade" in f); }
});

test("R10 an address or contact is recorded only by a member's act (a machine write is CONTACT_NOT_IMPORTED), held in a table of export class never, answered only to a viewer who may see the citing capture, and always publishable: false", () => {
  const w = world();
  /** @type {string} */
  const p = w.person("Tom Hale");
  const open = w.capture("open"), fenced = w.capture("fenced", { fenced: true });
  for (const kind of ["address", "contact"]) {
    const r = w.p.recordPersonFact({ person: p, kind, value: "1 Quay St", valid, citation: doc(open), by: MACHINE });
    assert.equal(reasonOf(r), "CONTACT_NOT_IMPORTED", kind);
  }
  assert.equal(reasonOf(w.p.recordPersonFact({ person: p, kind: "address", value: "1 Quay St", valid, citation: doc(open), by: null })), "CONTACT_NOT_IMPORTED");
  assert.equal(w.p.recordPersonFact({ person: p, kind: "name", value: "Tom Hale", valid, citation: doc(open), by: MACHINE })?.ok, true, "a machine may record other facts");
  const a = w.p.recordPersonFact({ person: p, kind: "address", value: "1 Quay St", valid, citation: doc(open), by: ANN });
  const h = w.p.recordPersonFact({ person: p, kind: "contact", value: "+1 555 0101", valid, citation: doc(fenced), by: ANN });
  assert.ok(a && "value" in a && h && "value" in h);
  assert.equal(a.publishable, false);
  assert.equal(w.one(`SELECT COUNT(*) AS n FROM person_contacts`)?.n, 2);
  assert.equal(w.one(`SELECT COUNT(*) AS n FROM person_facts WHERE kind IN ('address','contact')`)?.n, 0);
  const decl = w.record.declaredTables().find((d) => d.name === "person_contacts");
  assert.ok(decl);
  assert.equal(decl.export, "never");
  const annRead = w.p.personAt({ entityId: p, at: "2024-01-01", viewer: ANN });
  assert.ok("facts" in annRead);
  const forAnn = annRead.facts.filter((f) => ["address", "contact"].includes(f.kind));
  assert.deepEqual(forAnn.map((f) => f.fact_id).sort(), [a.fact_id, h.fact_id].sort());
  for (const f of forAnn) assert.equal(f.publishable, false);
  const outRead = w.p.personAt({ entityId: p, at: "2024-01-01", viewer: OUT });
  assert.ok("facts" in outRead);
  const forOut = outRead.facts.filter((f) => ["address", "contact"].includes(f.kind));
  assert.deepEqual(forOut.map((f) => f.fact_id), [a.fact_id], "the fenced capture's contact is not answered");
});

test("R11 a wrong fact is corrected forward: withdrawPersonFact refuses NO_REASON and NO_SUCH_FACT, and NO_BY with no stamp, keeps the fact and marks it withdrawn with who, when and why; a repeat answers already", () => {
  const w = world();
  /** @type {string} */
  const p = w.person("Lea Ng");
  const c = w.capture("c");
  const f = w.p.recordPersonFact({ person: p, kind: "birth", value: "1970-01-01", valid, citation: doc(c), by: ANN });
  const k = w.p.recordPersonFact({ person: p, kind: "address", value: "2 Dock Rd", valid, citation: doc(c), by: ANN });
  assert.ok(f && "value" in f && k && "value" in k);
  assert.equal(reasonOf(w.p.withdrawPersonFact({ factId: f.fact_id, reason: "", by: ANN })), "NO_REASON");
  assert.equal(reasonOf(w.p.withdrawPersonFact({ factId: "PFA-2026-none", reason: "x", by: ANN })), "NO_SUCH_FACT");
  for (const by of [null, undefined, " "]) assert.equal(reasonOf(w.p.withdrawPersonFact({ factId: f.fact_id, reason: "x", by })), "NO_BY");
  assert.equal(w.one(`SELECT withdrawn_at FROM person_facts WHERE fact_id=?`, f.fact_id)?.withdrawn_at, null, "an unstamped withdrawal writes nothing");
  for (const id of [f.fact_id, k.fact_id]) {
    const r = w.p.withdrawPersonFact({ factId: id, reason: "misread the year", by: ANN });
    assert.ok("withdrawn" in r);
    assert.deepEqual([r.ok, r.withdrawn.by, r.withdrawn.reason], [true, ANN, "misread the year"]);
    const again = w.p.withdrawPersonFact({ factId: id, reason: "again", by: OUT });
    assert.ok("already" in again);
    assert.equal(again.already, true);
  }
  assert.equal(w.one(`SELECT value FROM person_facts WHERE fact_id=?`, f.fact_id)?.value, "1970-01-01", "kept");
  const current = w.p.personAt({ entityId: p, at: "2024-01-01", viewer: ANN });
  assert.ok("facts" in current);
  assert.equal(current.facts.length, 0, "a withdrawn fact is not current");
});

test("R12 expunge removes the value of a PFA-, IDC-, MTI- or source link and leaves a tombstone {id, ground, at, by}, only on unlawful, confidential, court_order (naming the order) or lawful_demand of a kind the active profiles list; another ground EXPUNGE_GROUND_REFUSED naming the grounds and the correction act; an unlisted kind DEMAND_KIND_UNLISTED; only an administrator; no read answers the removed value", () => {
  const w = world();
  /** @type {string} */
  const p = w.person("Ola Berg");
  /** @type {string} */
  const q = w.person("Ola Berg");
  const c = w.capture("c");
  const fact = w.p.recordPersonFact({ person: p, kind: "address", value: "9 Hill Rd", valid, citation: doc(c), by: ANN });
  const claim = w.p.claimIdentity({ a: p, b: q, kind: "same_as", basis: "testimony", note: "n", by: ANN });
  const tie = w.p.declareTie({ entity: p, kind: "relative", note: "my aunt", attribution: "group", by: ANN });
  assert.ok(fact && "value" in fact && "grade" in claim && typeof claim.claim_id === "string" && "tie_id" in tie && typeof tie.tie_id === "string");
  w.S.add("SRC-2026-0001x");
  w.p.linkSourceToPerson({ source: "SRC-2026-0001x", person: p, evidence: "she said so", sight: ["ann", "boss"], by: ANN });
  w.p.linkSourceToPerson({ source: "SRC-2026-0001x", person: p, evidence: "she said so", sight: ["ann"], by: ANN });
  /** @type {PersonExpungeArgs} */
  const ok = { ground: "unlawful", reason: "held unlawfully", by: BOSS };
  assert.equal(reasonOf(w.p.expunge({ ...ok, id: fact.fact_id, by: ANN })), "NOT_AN_ADMIN");
  assert.equal(reasonOf(w.p.expunge({ ...ok, id: fact.fact_id, by: MACHINE })), "NOT_AN_ADMIN");
  const g = w.p.expunge({ ...ok, id: fact.fact_id, ground: "the person asked" });
  assert.equal(g.reason, "EXPUNGE_GROUND_REFUSED");
  assert.ok("grounds" in g && g.grounds);
  for (const gr of EXPUNGE_GROUNDS) assert.ok(g.grounds.includes(gr));
  assert.match(g.detail, /withdraw/);
  assert.equal(reasonOf(w.p.expunge({ ...ok, id: fact.fact_id, ground: "court_order" })), "EXPUNGE_GROUND_REFUSED", "a court order names the order");
  const u = w.p.expunge({ ...ok, id: fact.fact_id, ground: "lawful_demand", demandKind: "official_home_contact" });
  assert.equal(u.reason, "DEMAND_KIND_UNLISTED");
  assert.ok("demand_kinds" in u);
  assert.deepEqual(u.demand_kinds, ["officer_privacy"]);
  assert.equal(reasonOf(w.p.expunge({ ...ok, id: "PFA-2026-none" })), "PERSON_ITEM_NOT_HELD");
  assert.equal(reasonOf(w.p.expunge({ ...ok, id: fact.fact_id, reason: "" })), "NO_REASON");
  const r1 = w.p.expunge({ ...ok, id: fact.fact_id, ground: "lawful_demand", demandKind: "officer_privacy" });
  assert.equal(r1.ok, true);
  assert.ok("tombstone" in r1);
  assert.deepEqual([r1.tombstone.ground, r1.tombstone.demandKind, r1.tombstone.by], ["lawful_demand", "officer_privacy", "boss"]);
  assert.ok(!JSON.stringify(r1.tombstone).includes("9 Hill Rd"), "the tombstone holds none of the removed content");
  const r2 = w.p.expunge({ ...ok, id: claim.claim_id, ground: "court_order", order: "Order 2026-77" });
  assert.ok(r2.ok && "tombstone" in r2);
  assert.equal(r2.tombstone.order, "Order 2026-77");
  assert.equal(w.p.expunge({ ...ok, id: tie.tie_id, ground: "confidential" }).ok, true);
  const link = w.p.expunge({ ...ok, id: { source: "SRC-2026-0001x", person: p } });
  assert.equal(link.ok, true);
  assert.ok("removed" in link);
  assert.equal(link.removed, 2, "the link and the version it replaced");
  assert.equal(w.one(`SELECT COUNT(*) AS n FROM source_person_link_history`)?.n, 0, "no replaced version keeps the removed value");
  const t = w.record.tombstones({});
  assert.equal(t.tombstones.length, 5);
  for (const s of t.tombstones) { assert.ok(s.ground && s.at && s.by && s.key); }
  const all = JSON.stringify([w.p.personAt({ entityId: p, at: "2024-01-01", viewer: BOSS }), w.p.identityOf({ entityId: p, viewer: BOSS }),
    w.p.tiesOf({ member: "ann", viewer: ANN }), w.p.sourceLinksOf({ person: p, viewer: ANN })]);
  for (const gone of ["9 Hill Rd", claim.claim_id, tie.tie_id, "SRC-2026-0001x"]) assert.ok(!all.includes(gone), gone);
  const cluster = w.p.identityOf({ entityId: p, viewer: BOSS });
  assert.ok("members" in cluster);
  assert.deepEqual(cluster.members, [p]);
  assert.deepEqual(w.record.rebuildAndCompare("people", "identity_cluster"), { same: true });
});

test("R33 every table is declared explicitly through record-core's declareTable with the classes the requirement names: person_facts export yes, its contact table never, identity_claims yes with sight by project, member_ties never (K1490), source_person_links never, the checks and their results admin-only, N617's histories source_person_link_history never and interest_check_gate_history admin-only, the cluster derived-rebuildable; rows naming a bundle are keyed to it", () => {
  const w = world();
  const d = Object.fromEntries(w.record.declaredTables().filter((x) => x.module === "people").map((x) => [x.name, x]));
  /** @type {{ readonly [table: string]: string }} */
  const want = { person_facts: "yes", person_contacts: "never", identity_claims: "yes", member_ties: "never",
                 source_person_links: "never", source_person_link_history: "never", interest_checks: "admin-only",
                 interest_check_gates: "admin-only", interest_check_gate_history: "admin-only", interest_check_results: "admin-only" };
  for (const [t, ex] of Object.entries(want)) assert.equal(d[t]?.export, ex, t);
  assert.equal(d.identity_claims?.sight, "bundle");
  assert.deepEqual(d.identity_claims?.keys, ["project"]);
  assert.equal(d.identity_cluster?.derive, "derived-rebuildable");
  for (const t of ["person_facts", "person_contacts", "identity_claims", "member_ties", "source_person_links", "source_person_link_history"])
    assert.equal(d[t]?.expunge, "tombstone", t);
  assert.deepEqual(Object.keys(d).sort(), [...PEOPLE_TABLES.map((t) => t.name), "identity_cluster"].sort());
  /* a project's purge clears what is keyed to it and nothing else */
  /** @type {string} */
  const p = w.person("Zed");
  /** @type {string} */
  const q = w.person("Zed");
  w.p.claimIdentity({ a: p, b: q, kind: "same_as", basis: "testimony", note: "n", by: ANN, project: w.project() });
  w.p.claimIdentity({ a: p, b: q, kind: "unsure", basis: "testimony", note: "n", by: ANN });
  w.record.purge({ bundleId: w.project() });
  assert.equal(w.one(`SELECT COUNT(*) AS n FROM identity_claims`)?.n, 1);
});

test("R33 person_facts, export yes, is read for a module rendering the record from the store (personFactRows): the facts of the persons and kinds asked, as held, in fact id order; a withdrawn fact (R11) and the contact table, export never (R10), are never read; nothing asked reads nothing", () => {
  const w = world();
  const p = w.person("Ines Calder"), q = w.person("Ari Lund"), other = w.person("Not Asked");
  const c = w.capture("bio");
  /** @param {string} person @param {string} kind @param {string} value @returns {string} */
  const fact = (person, kind, value) => {
    const r = w.p.recordPersonFact({ person, kind, value, valid, citation: doc(c), by: ANN });
    assert.ok(r.ok === true, JSON.stringify(r));
    return r.fact_id;
  };
  const name = fact(p, "name", "Ines Calder-Voss"), birth = fact(q, "birth", "1970-03-04");
  fact(p, "locality", "Port Ellery");
  fact(other, "name", "Not Asked");
  fact(p, "address", "1 Harbour Road");
  const gone = fact(q, "name", "Ari Lunde");
  assert.equal(w.p.withdrawPersonFact({ factId: gone, reason: "misread", by: ANN }).ok, true);
  const got = personFactRows(w.store.sql, { persons: [p, q], kinds: ["name", "birth", "death", "address"] });
  assert.deepEqual(got.map((f) => f.fact_id), [name, birth].sort());
  const named = got.find((f) => f.fact_id === name);
  assert.deepEqual(named && { ...named, extent: JSON.parse(named.extent_json), extent_json: undefined },
                   { fact_id: name, person: p, kind: "name", value: "Ines Calder-Voss", capture_sha: c.captureSha,
                     extent: { kind: "pdf-page", page: 0 }, extent_json: undefined });
  assert.deepEqual(personFactRows(w.store.sql, { persons: [], kinds: ["name"] }), []);
  assert.deepEqual(personFactRows(w.store.sql, { persons: [p], kinds: [] }), []);
});

/* retrieval R73's match: what a find answers, a recording act taking its capture and extent as the citation. */
/** @param {{ readonly captureSha: string }} c @param {string} [kind] */
const found = (c, kind = "person") => ({ kind, words: "Rita Moreno, Port Warden, of Port Ellery", capture_sha: c.captureSha,
                                         extent: { kind: "pdf-page", page: 0 }, origin: "search" });

test("R9 (T35) the citation may be an extent a find answered (retrieval R73's match: its capture_sha and extent), taken exactly as any other extent: the same refusals, the grade of its capture, and the sight of its capture", () => {
  const w = world();
  /** @type {string} */
  const p = w.person("Rita Moreno");
  const open = w.capture("roster"), fenced = w.capture("fenced roster", { fenced: true });
  /** @type {PersonFactArgs} */
  const base = { person: p, kind: "locality", value: "Port Ellery", valid, by: ANN };
  /* found, for each kind a find answers people and offices by */
  const viaFind = w.p.recordPersonFact({ ...base, citation: found(open) });
  const viaDoc = w.p.recordPersonFact({ ...base, citation: doc(open) });
  assert.ok(viaFind);
  assert.equal(viaFind.ok, true);
  assert.ok("value" in viaFind && viaDoc && "value" in viaDoc);
  assert.equal(w.p.recordPersonFact({ ...base, citation: found(open, "office") })?.ok, true);
  const annRead = w.p.personAt({ entityId: p, at: "2024-01-01", viewer: ANN });
  assert.ok("facts" in annRead);
  const read = annRead.facts;
  const a = read.find((f) => f.fact_id === viaFind.fact_id), b = read.find((f) => f.fact_id === viaDoc.fact_id);
  assert.ok(a && b);
  assert.deepEqual(a.citation, doc(open), "held as its capture and extent, nothing of the find kept");
  assert.equal(a.grade, b.grade, "being found changes no grade");
  assert.equal(a.grade, w.prov.captureGrade(open.captureSha).grade, "the grade of its capture");
  assert.ok(!JSON.stringify(w.rows(`SELECT * FROM person_facts WHERE fact_id=?`, viaFind.fact_id)).includes("search"), "the find's words and origin are not stored");
  /* the same refusals as any other extent */
  const gone = { ...found(open), capture_sha: "f".repeat(64) };
  assert.deepEqual([reasonOf(w.p.recordPersonFact({ ...base, citation: gone })), reasonOf(w.p.recordPersonFact({ ...base, citation: { captureSha: "f".repeat(64), extent: found(open).extent } }))],
                   ["NO_CITATION", "NO_CITATION"]);
  assert.equal(reasonOf(w.p.recordPersonFact({ ...base, citation: { ...found(open), extent: null } })), "NO_CITATION");
  const badExtent = w.p.recordPersonFact({ ...base, citation: { ...found(open), extent: { kind: "pdf-page", page: -1 } } });
  const badDoc = w.p.recordPersonFact({ ...base, citation: { captureSha: open.captureSha, extent: { kind: "pdf-page", page: -1 } } });
  assert.equal(badExtent?.ok, false);
  assert.equal(reasonOf(badExtent), reasonOf(badDoc), "content's extent refusal, as for any other extent");
  assert.equal(reasonOf(w.p.recordPersonFact({ ...base, citation: found(open), valid: null })), "BAD_VALIDITY");
  /* the sight of its capture: a fact found in a fenced document is answered only to who may see that document */
  const hid = w.p.recordPersonFact({ ...base, value: "Marlow", citation: found(fenced) });
  assert.ok(hid && "value" in hid);
  const seenByAnn = w.p.personAt({ entityId: p, at: "2024-01-01", viewer: ANN });
  assert.ok("facts" in seenByAnn);
  assert.ok(seenByAnn.facts.some((f) => f.fact_id === hid.fact_id));
  const seenByOut = w.p.personAt({ entityId: p, at: "2024-01-01", viewer: OUT });
  assert.ok("facts" in seenByOut);
  assert.ok(!seenByOut.facts.some((f) => f.fact_id === hid.fact_id));
});

test("R9 (T35) recordPersonFact takes an optional question, an inquiry the record holds and the actor may see, refused QUESTION_NOT_HELD after BAD_VALIDITY (absent and unseen alike); kept beside the fact unchanged and answered with it by every read that answers the fact to a viewer who may see that inquiry, withheld as absent (null) from any other; a fact recorded without one answers question: null", () => {
  const w = world();
  /** @type {string} */
  const p = w.person("Sam Ortiz");
  /** @type {string} */
  const twin = w.person("Sam Ortiz");
  const c = w.capture("minutes");
  const q = w.question(), hidden = w.question({ fenced: true });
  /** @type {PersonFactArgs} */
  const base = { person: p, kind: "birth", value: "1961-03-03", valid, citation: found(c), by: ANN };
  /* refusals: after BAD_VALIDITY, absent and unseen alike, writing nothing */
  assert.equal(reasonOf(w.p.recordPersonFact({ ...base, valid: null, question: "INQ-2026-9999" })), "BAD_VALIDITY");
  const absent = w.p.recordPersonFact({ ...base, question: "INQ-2026-9999" });
  const unseen = w.p.recordPersonFact({ ...base, question: hidden, by: OUT });
  const notInquiry = w.p.recordPersonFact({ ...base, question: c.bundle });
  const project = w.p.recordPersonFact({ ...base, question: w.project() });
  for (const r of [absent, unseen, notInquiry, project, w.p.recordPersonFact({ ...base, question: 7 })]) assert.equal(reasonOf(r), "QUESTION_NOT_HELD");
  assert.ok(absent && "detail" in absent && unseen && "detail" in unseen);
  assert.equal(absent.detail, unseen.detail, "an absent and an unseen question answer alike");
  assert.equal(w.p.recordPersonFact({ ...base, question: q, by: null })?.ok, false, "an unstamped act writes nothing");
  assert.equal(w.one(`SELECT COUNT(*) AS n FROM person_facts`)?.n, 0);
  /* recorded with it, and without one */
  const withQ = w.p.recordPersonFact({ ...base, question: q });
  assert.ok(withQ && "value" in withQ && typeof withQ.fact_id === "string");
  assert.deepEqual([withQ.ok, withQ.question], [true, q]);
  const fencedQ = w.p.recordPersonFact({ ...base, kind: "locality", value: "Port Ellery", question: hidden });
  assert.ok(fencedQ && "value" in fencedQ && typeof fencedQ.fact_id === "string");
  assert.equal(fencedQ.question, hidden, "a participant may name the fenced inquiry");
  const contact = w.p.recordPersonFact({ ...base, kind: "address", value: "4 Quay St", question: q });
  const none = w.p.recordPersonFact({ ...base, kind: "name", value: "Sam Ortiz" });
  assert.ok(contact && "value" in contact && typeof contact.fact_id === "string" && none && "value" in none && typeof none.fact_id === "string");
  assert.equal(none.question, null);
  const empty = w.p.recordPersonFact({ ...base, kind: "name", value: "S. Ortiz", question: "" });
  assert.ok(empty && "value" in empty);
  assert.equal(empty.question, null, "an empty question is none");
  /* every read that answers the fact: personAt, and candidates' life rows */
  const annRead = w.p.personAt({ entityId: p, at: "2024-01-01", viewer: ANN });
  assert.ok("facts" in annRead);
  const ofAnn = Object.fromEntries(annRead.facts.map((f) => [f.fact_id, f.question]));
  assert.deepEqual([ofAnn[withQ.fact_id], ofAnn[fencedQ.fact_id], ofAnn[contact.fact_id], ofAnn[none.fact_id]], [q, hidden, q, null]);
  const outRead = w.p.personAt({ entityId: p, at: "2024-01-01", viewer: OUT });
  assert.ok("facts" in outRead);
  const ofOut = Object.fromEntries(outRead.facts.map((f) => [f.fact_id, f.question]));
  assert.deepEqual([ofOut[withQ.fact_id], ofOut[fencedQ.fact_id], ofOut[none.fact_id]], [q, null, null], "withheld as absent from a viewer outside its project");
  assert.ok(!JSON.stringify(w.p.personAt({ entityId: p, at: "2024-01-01", viewer: OUT })).includes(hidden));
  w.p.recordPersonFact({ person: twin, kind: "birth", value: "1961-03-03", valid, citation: doc(c), by: ANN });
  /** @param {string} viewer */
  const life = (viewer) => {
    const r = w.p.samePersonCandidates({ entityId: twin, viewer });
    assert.equal(r.ok, true);
    assert.ok("candidates" in r);
    const first = r.candidates[0];
    assert.ok(first);
    return first.fields.life.rows.candidate;
  };
  assert.deepEqual(life(ANN).map((f) => f.question), [q]);
  const w2 = world();
  /** @type {string} */
  const p2 = w2.person("Ida Vos");
  /** @type {string} */
  const t2 = w2.person("Ida Vos");
  const c2 = w2.capture("open"), h2 = w2.question({ fenced: true });
  w2.p.recordPersonFact({ person: p2, kind: "birth", value: "1970-01-01", valid, citation: doc(c2), question: h2, by: ANN });
  w2.p.recordPersonFact({ person: t2, kind: "birth", value: "1970-01-01", valid, citation: doc(c2), by: ANN });
  /** @param {string} viewer */
  const lifeOf = (viewer) => {
    const r = w2.p.samePersonCandidates({ entityId: t2, viewer });
    assert.equal(r.ok, true);
    assert.ok("candidates" in r);
    const first = r.candidates[0];
    assert.ok(first);
    return first.fields.life.rows.candidate[0]?.question;
  };
  assert.deepEqual([lifeOf(ANN), lifeOf(OUT)], [h2, null]);
  /* unchanged by any later act */
  w.p.withdrawPersonFact({ factId: withQ.fact_id, reason: "a later reading", by: OUT });
  w.p.recordPersonFact({ ...base, question: hidden });
  assert.equal(w.one(`SELECT question FROM person_facts WHERE fact_id=?`, withQ.fact_id)?.question, q);
  /* a store made before the column gains it in place */
  w.st.sql.exec(`ALTER TABLE person_contacts DROP COLUMN question`);
  w.p.migrate();
  const added = w.p.recordPersonFact({ ...base, kind: "contact", value: "+1 555 0102", question: q });
  assert.ok(added && "value" in added);
  assert.equal(added.question, q);
});

test("R12 (K5148) the person read answers removed: [{ground, at, by}], one per tombstone of the person's facts, never the value, to every viewer who may read the person; a withdrawn fact is not removed", () => {
  const w = world();
  /** @type {string} */
  const p = w.person("Ines Calder");
  /** @type {string} */
  const other = w.person("Ines Calder");
  const c = w.capture("c");
  const name = w.p.recordPersonFact({ person: p, kind: "name", value: "Ines Calder-Voss", valid, citation: doc(c), by: ANN });
  const address = w.p.recordPersonFact({ person: p, kind: "address", value: "4 Quay Lane", valid, citation: doc(c), by: ANN });
  const kept = w.p.recordPersonFact({ person: p, kind: "locality", value: "Port Ellery", valid, citation: doc(c), by: ANN });
  const elsewhere = w.p.recordPersonFact({ person: other, kind: "name", value: "Another Name", valid, citation: doc(c), by: ANN });
  assert.ok(name && "value" in name && address && "value" in address && kept && "value" in kept);
  /** @param {string} viewer @param {string} [e] */
  const read = (viewer, e = p) => {
    const r = w.p.personAt({ entityId: e, at: "2024-05-05", viewer });
    assert.ok("removed" in r);
    return r;
  };
  assert.deepEqual(read(BOSS).removed, [], "nothing is removed yet");
  assert.equal(w.p.withdrawPersonFact({ factId: kept.fact_id, reason: "wrong", by: ANN }).ok, true);
  assert.deepEqual(read(BOSS).removed, [], "control: a withdrawn fact is kept, not removed");
  const a = w.p.expunge({ id: name.fact_id, ground: "court_order", order: "Order 2026-12", reason: "ordered removed", by: BOSS });
  const b = w.p.expunge({ id: address.fact_id, ground: "unlawful", reason: "held unlawfully", by: BOSS });
  assert.ok(a.ok && b.ok);
  assert.ok("tombstone" in a);
  for (const viewer of [ANN, OUT, BOSS]) {
    const removed = read(viewer).removed;
    assert.deepEqual(removed.map((r) => r.ground).sort(), ["court_order", "unlawful"], String(viewer));
    for (const r of removed) { assert.deepEqual(Object.keys(r).sort(), ["at", "by", "ground"]); assert.equal(r.by, "boss"); assert.ok(r.at); }
  }
  assert.deepEqual(read(BOSS).removed.find((r) => r.ground === "court_order")?.at, a.tombstone.at);
  assert.ok(!JSON.stringify(read(BOSS)).includes("Calder-Voss") && !JSON.stringify(read(BOSS)).includes("4 Quay Lane"), "never the value");
  assert.ok(!JSON.stringify(read(BOSS).removed).includes("Order 2026-12"), "nor the order");
  assert.deepEqual(read(BOSS, other).removed, [], "control: another person's page carries none of this person's");
  assert.equal(elsewhere?.ok, true);
  const none = w.p.personAt({ entityId: p, at: "2024-05-05", viewer: null });
  assert.equal(none.ok, false);
  assert.equal("removed" in none ? none.removed : undefined, undefined, "a viewer who may not read the person gets none");
});

test("R12 (K5148) expunge of an id that answers no person fact, claim, tie or link is refused PERSON_ITEM_NOT_HELD, this module's own code and its own sentence, not plan-work's NO_SUCH_ITEM", async () => {
  const { word } = await import("../../../src/setup-words/index.mjs");
  const w = world();
  const r = w.p.expunge({ id: "PFA-2026-none", ground: "unlawful", reason: "held unlawfully", by: BOSS });
  assert.equal(r.ok, false);
  assert.ok("reason" in r && "detail" in r);
  assert.equal(r.reason, "PERSON_ITEM_NOT_HELD");
  assert.notEqual(r.reason, "NO_SUCH_ITEM");
  assert.ok(typeof r.detail === "string" && r.detail.length > 0);
  assert.notEqual(r.detail, word("refusal.NO_SUCH_ITEM"), "the sentence is this module's, not plan-work's");
  assert.equal(reasonOf(w.p.expunge({ id: { source: "SRC-2026-0001x", person: "ENT-2026-0001" }, ground: "unlawful", reason: "x", by: BOSS })), "PERSON_ITEM_NOT_HELD");
});
