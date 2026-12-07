/* R59 (D13; K2479, K2480): a promotion that creates a question, or revises its question or subject, naming a person in no
   public role carries a warning, never an error, recorded with her choice; a machine's proposal carries it to the member
   who takes it up. Its test is the pure export `personWarning` (over `personsInNoPublicRole`), which `intent` R32 and
   `hypotheses` R19 ask too; the record's facts behind it (`personFacts`) read a public role from `lines` (an office held,
   responsible for or acted for; a government body belonged to or sat on). Driven through the real entities, lines and
   promotion. */
import test from "node:test";
import assert from "node:assert/strict";
import { world, inquiryMd, V, MACHINE } from "./fixture.mjs";
import { linesOf } from "../../../src/lines/index.mjs";
import { personWarning, personsInNoPublicRole, PUBLIC_ROLE_LINES, INQUIRY_WARNINGS } from "../../../src/inquiry/index.mjs";

/** @import {InquiryOpts} from "./fixture.mjs" */
/** @import {CreateEntityArgs} from "../../../src/entities/index.mjs" */
/** A provider's answer, or a value past its stated kind, read as it is: its kind left unstated until the provider takes what this file
 *  reads (ARCH, PR 2039: a conversion leaves unstated what a provider cannot yet take). @param v */
const unstated = (v) => v;
/** What `recordLine` takes, as lines states it. @typedef {{kind?: unknown, from?: unknown, to?: unknown, role?: unknown, capacity?: unknown,
 *    title?: unknown, valid?: unknown, basis?: unknown, by?: unknown}} LineArgs */
/** the value the test reads next, which it requires to be there @template T @param {T | undefined | null} v @returns {T} */
const present = (v) => { assert.ok(v !== undefined && v !== null, "the value read is there"); return v; };
/** A person as the facts name her. @typedef {{entity_id: string, kind: string, label: string, aliases: string[], public_role: boolean}} PersonFact */
/** The world's row reader. @typedef {{rows(q: string, id: string): {readonly [column: string]: unknown}[]}} RowsReader */

const ROW = INQUIRY_WARNINGS.PERSON_IN_NO_PUBLIC_ROLE;
const VALID = { from: null, to: null, zone: "America/Los_Angeles" };

function setup() {
  const w = world();
  w.member("alice");
  const lines = linesOf(w.host, unstated({ record: w.record, provenance: w.prov, content: w.content, entities: w.entities }));
  lines.migrate();
  /** @param {string} kind @param {string} label @param {CreateEntityArgs} [extra] @returns {string} */
  const ent = (kind, label, extra = {}) => {
    const r = w.entities.createEntity({ kind, label, note: `${label}, registered for the test`, declaredBy: V("alice"), ...extra });
    assert.equal(r.ok, true, JSON.stringify(r)); return present(r.entity_id);
  };
  /** @param {string} kind @param {string} from @param {string} to @param {LineArgs} [extra] @returns {string} */
  const line = (kind, from, to, extra = {}) => {
    const r = unstated(lines.recordLine({ kind, from, to, valid: VALID, basis: { statement: "as the clerk's roster says" }, by: V("alice"), ...extra }));
    assert.equal(r.ok, true, JSON.stringify(r)); return r.line_id;
  };
  return { w, lines, ent, line };
}
/** @param {unknown} w @param {string} id @param {string} q @param {InquiryOpts} [opts] */
const question = (w, id, q, opts = {}) => inquiryMd(id, { question: q, ...opts });
/* the module's own table, its `persons` column the JSON list it writes */
const rows = (/** @type {RowsReader} */ w, /** @type {string} */ id) => w.rows(`SELECT by, persons, choice FROM inquiry_person_warnings WHERE bundle_id=? ORDER BY warning_id`, id)
  .map((r) => [r.by, /** @type {{label: string}[]} */ (JSON.parse(/** @type {string} */ (r.persons))).map((p) => p.label), r.choice]);

test("R59 the pure test: a person in no public role the text names (by label or alias as whole words, by id, or found named) warns; anything else answers null", () => {
  /** @type {PersonFact} */
  const roe = { entity_id: "ENT-2026-0001", kind: "person", label: "Jane Roe", aliases: ["J. Roe"], public_role: false };
  const w = personWarning({ text: "Did Jane Roe sign the contract?", entities: [roe], viewer: V("alice") });
  assert.deepEqual(w, { code: "PERSON_IN_NO_PUBLIC_ROLE", key: "question.warning.person", translation: ROW.translation,
                        persons: [{ entity_id: "ENT-2026-0001", label: "Jane Roe" }], viewer: V("alice") });
  for (const text of ["did jane  roe sign?", "Was it J. Roe?", "Is ENT-2026-0001 the signer?"])
    assert.deepEqual(personsInNoPublicRole({ text, entities: [roe] }).map((p) => p.entity_id), ["ENT-2026-0001"], text);
  assert.deepEqual(personsInNoPublicRole({ text: "Was the budget cut?", entities: [{ ...roe, named: true }] }).length, 1, "named by the caller");
  /* negative controls */
  /** @type {Array<[string, PersonFact[], string]>} */
  const negatives = [
    ["Did Janet Roesler sign?", [roe], "not the name as whole words"],
    ["Did Jane Roe sign?", [{ ...roe, public_role: true }], "the public_role flag set"],
    ["Did Jane Roe sign?", [{ ...roe, kind: "body" }], "not a person"],
    ["Was the budget cut?", [roe], "named nowhere"],
    ["Did Jane Roe sign?", [], "no facts"]];
  for (const [text, entities, why] of negatives)
    assert.equal(personWarning({ text, entities }), null, why);
  for (const a of [undefined, null, {}, { text: 7, entities: "x" }, { entities: [null, 7, { kind: "person" }] }])
    assert.doesNotThrow(() => personWarning(a));
  assert.deepEqual(personsInNoPublicRole({ text: "Jane Roe, Jane Roe", entities: [roe, roe] }).length, 1, "each once");
});

test("R59 the public role is read from lines: an office held, responsible for or acted for, a government body belonged to or sat on; a withdrawn line, a company or no line is no public role", () => {
  const { w, lines, ent, line } = setup();
  assert.deepEqual(PUBLIC_ROLE_LINES, { office: ["holds", "responsible_for", "acts_for"], government_body: ["belongs_to", "seat_on"] });
  const office = ent("office", "City Clerk"), council = ent("body", "City Council", { sector: "government" }),
        firm = ent("body", "Acme Paving", { sector: "company" });
  /** @type {Array<[string, (p: string) => unknown, boolean]>} */
  const cases = [
    ["Ann Held", (/** @type {string} */ p) => line("holds", p, office, { capacity: "elected" }), true],
    ["Ben Responsible", (/** @type {string} */ p) => line("responsible_for", p, office), true],
    ["Cy Acting", (/** @type {string} */ p) => line("acts_for", p, office), true],
    ["Di Member", (/** @type {string} */ p) => line("belongs_to", p, council), true],
    ["Ed Employee", (/** @type {string} */ p) => line("belongs_to", p, firm), false],
    ["Flo Withdrawn", (/** @type {string} */ p) => { const id = line("holds", p, office, { capacity: "appointed" });
                               assert.equal(lines.withdrawLine({ lineId: id, reason: "entered in error", by: V("alice") }).ok, true); }, false],
    ["Gus Nobody", () => {}, false]];
  for (const [label, make, expected] of cases) {
    const p = ent("person", label);
    make(p);
    const facts = w.k.personFacts({ text: `What did ${label} decide?` });
    assert.deepEqual(facts, [{ entity_id: p, kind: "person", label, public_role: expected, named: true }], label);
    assert.equal(personWarning({ text: `What did ${label} decide?`, entities: facts }) === null, expected, label);
  }
  /* an entity that is no person is never a fact here; the subject and an id written in the text are found too */
  assert.deepEqual(w.k.personFacts({ text: "What did the City Clerk decide?" }), []);
  const p = ent("person", "Hal Subject");
  assert.deepEqual(w.k.personFacts({ text: "Was it signed?", subject: p }).map((/** @type {{entity_id: string}} */ f) => f.entity_id), [p]);
  assert.deepEqual(w.k.personFacts({ text: `Did ${p} sign?` }).map((/** @type {{entity_id: string}} */ f) => f.entity_id), [p]);
});

test("R59 at the promotion: a creation or a revision of the question naming a person in no public role carries the warning, recorded with her choice; nothing is refused", () => {
  const { w, ent, line } = setup();
  const roe = ent("person", "Jane Roe"), clerk = ent("person", "Kim Clerk"), office = ent("office", "City Clerk");
  line("holds", clerk, office, { capacity: "appointed" });
  const Q = "INQ-2026-5901-q", R = "INQ-2026-5902-r";
  const made = w.promote(Q, question(w, Q, "Did Jane Roe sign the paving contract?"), null, { author: V("alice") });
  assert.equal(made.ok, true);
  assert.deepEqual(made.warning, { code: "PERSON_IN_NO_PUBLIC_ROLE", key: ROW.key, translation: ROW.translation,
    persons: [{ entity_id: roe, label: "Jane Roe" }], viewer: V("alice"), choice: "warned_at_act" });
  assert.equal(w.record.head(Q) !== null, true, "the question landed");
  /* a revision that leaves the question and subject alone asks nothing and records nothing */
  const same = w.promote(Q, question(w, Q, "Did Jane Roe sign the paving contract?", { extra: ["criticality: supporting"] }));
  assert.equal(same.ok, true); assert.equal(same.warning, undefined);
  /* re-worded, still naming her, seen before the act: she went on */
  const seen = w.promote(Q, question(w, Q, "When did Jane Roe sign the paving contract?"), undefined, { personWarningSeen: true });
  assert.equal(present(seen.warning).choice, "went_on");
  assert.deepEqual(rows(w, Q), [[V("alice"), ["Jane Roe"], "warned_at_act"], [V("alice"), ["Jane Roe"], "went_on"]]);
  /* negative controls: a person in a public role, and a question naming nobody, carry none */
  /** @type {Array<[string, string]>} */
  const nobody = [[R, "Did Kim Clerk sign the paving contract?"], ["INQ-2026-5903-s", "Was the paving contract signed?"]];
  for (const [id, q] of nobody) {
    const r = w.promote(id, question(w, id, q), null, { author: V("alice") });
    assert.equal(r.ok, true); assert.equal(r.warning, undefined, q); assert.deepEqual(rows(w, id), []);
  }
  /* the subject entity is a named entity: a revision naming her as subject warns */
  const subj = w.promote(R, question(w, R, "Did Kim Clerk sign the paving contract?", { subject: roe }));
  assert.deepEqual(present(subj.warning).persons.map((p) => p.label), ["Jane Roe"]);
  assert.deepEqual(subj.findings ?? [], [], "a warning, never a finding");
  /* purged with its question */
  w.record.purge({ bundleId: Q });
  assert.deepEqual(rows(w, Q), []);
});

test("R59 a machine's proposal records the warning pending, and carries it to the member who takes the question up, once", () => {
  const { w, ent } = setup();
  ent("person", "Jane Roe");
  const Q = "INQ-2026-5911-m";
  const proposed = w.promote(Q, question(w, Q, "Did Jane Roe sign the paving contract?"), null, { author: MACHINE });
  assert.equal(proposed.ok, true);
  assert.deepEqual([present(proposed.warning).choice, present(proposed.warning).viewer], ["pending", undefined]);
  /* alice takes it up with a revision that leaves the question alone: the machine's warning is hers now */
  const taken = w.promote(Q, question(w, Q, "Did Jane Roe sign the paving contract?", { extra: ["criticality: supporting"] }),
    undefined, { author: V("alice") });
  assert.deepEqual([present(taken.warning).choice, present(taken.warning).proposed_by_machine, present(taken.warning).viewer], ["warned_at_act", true, V("alice")]);
  assert.deepEqual(rows(w, Q), [[MACHINE, ["Jane Roe"], "pending"], [V("alice"), ["Jane Roe"], "warned_at_act"]]);
  /* negative control: told once, her next revision carries none */
  const later = w.promote(Q, question(w, Q, "Did Jane Roe sign the paving contract?", { extra: ["criticality: central"] }),
    undefined, { author: V("alice") });
  assert.equal(later.warning, undefined);
  assert.equal(rows(w, Q).length, 2);
});

/* R63 (T42; N837; K2526): `personFacts({text, subject?, viewer})`, R59's read, named in Provides with its own id. */
test("R63 personFacts: the persons the subject, an ENT- id in the text and a live alias run of the text's words name, each answered once by id as {entity_id, kind, label, public_role, named}", () => {
  const { w, ent, line } = setup();
  const office = ent("office", "Harbor Master");
  const subj = ent("person", "Sal Subject"), byId = ent("person", "Ida Written"), byAlias = ent("person", "Al Alias",
    { aliases: ["the old harbor master's deputy"] }), official = ent("person", "Opal Official");
  line("holds", official, office, { capacity: "appointed" });
  const text = `Did ${byId} meet the old harbor master's deputy and Opal Official, and did ${byId} sign?`;
  const before = w.count("entities");
  const facts = w.k.personFacts({ text, subject: subj, viewer: V("alice") });
  /** @type {Array<[string, string, boolean]>} */
  const sources = [[subj, "Sal Subject", false], [byId, "Ida Written", false], [byAlias, "Al Alias", false],
                [official, "Opal Official", true]];
  const want = sources
    .map(([entity_id, label, public_role]) => ({ entity_id, kind: "person", label, public_role, named: true }))
    .sort((a, b) => (a.entity_id < b.entity_id ? -1 : 1));
  assert.deepEqual(facts, want, "each source, each once, by id");
  assert.equal(w.count("entities"), before, "writes nothing");
  /* negative controls: each source removed, its person is not answered */
  assert.deepEqual(w.k.personFacts({ text: "Was it signed?" }), [], "no source names anyone");
  assert.deepEqual(w.k.personFacts({ text: "Did the old harbor master sign?" }), [], "a part of an alias is not the alias");
});

test("R63 the run bounds: an alias is a run of at most PERSON_NAME_WORDS_MAX (8) words over the text's first PERSON_TEXT_WORDS_MAX (120) words", async () => {
  const { PERSON_NAME_WORDS_MAX, PERSON_TEXT_WORDS_MAX } = await import("../../../src/inquiry/index.mjs");
  assert.deepEqual([PERSON_NAME_WORDS_MAX, PERSON_TEXT_WORDS_MAX], [8, 120]);
  const { w, ent } = setup();
  const eight = "one two three four five six seven eight", nine = "alpha beta gamma delta epsilon zeta eta theta iota";
  const p8 = ent("person", "Ezra Eight", { aliases: [eight] }), p9 = ent("person", "Nina Nine", { aliases: [nine] });
  const late = ent("person", "Lola Late", { aliases: ["lola late"] });
  assert.deepEqual(w.k.personFacts({ text: `Did ${eight} sign?` }).map((/** @type {{entity_id: string}} */ f) => f.entity_id), [p8], "an 8-word alias is read");
  assert.deepEqual(w.k.personFacts({ text: `Did ${nine} sign?` }), [], "a 9-word alias is past the run");
  const pad = (/** @type {number} */ n) => Array.from({ length: n }, () => "word").join(" ");
  assert.deepEqual(w.k.personFacts({ text: `${pad(118)} lola late` }).map((/** @type {{entity_id: string}} */ f) => f.entity_id), [late], "words 119–120 are read");
  assert.deepEqual(w.k.personFacts({ text: `${pad(119)} lola late` }), [], "an alias past word 120 is not read");
  assert.ok(p9);
});

test("R63 an id the record does not hold, or not a person, is left out; a read that fails leaves what was found standing; it never throws", () => {
  const { w, ent } = setup();
  const p = ent("person", "Pia Person"), body = ent("body", "Pier Board", { sector: "government" });
  ent("person", "Rex Alias", { aliases: ["rex alias"] });
  assert.deepEqual(w.k.personFacts({ text: `Did ${body} or ENT-2026-999999 act?`, subject: "ENT-2026-888888" }), [],
    "not a person, and ids the record does not hold");
  /* the alias read fails: the subject and the id in the text still stand */
  const real = w.entities.entitiesByAlias;
  w.entities.entitiesByAlias = () => { throw new Error("boom"); };
  try {
    assert.deepEqual(w.k.personFacts({ text: `Did ${p} or rex alias act?`, subject: p }).map((/** @type {{entity_id: string}} */ f) => f.entity_id), [p]);
  } finally { w.entities.entitiesByAlias = real; }
  /* negative control: with the read restored the alias is found */
  assert.equal(w.k.personFacts({ text: "Did rex alias act?" }).length, 1);
  for (const a of [undefined, null, 7, {}, { text: 9, subject: {} }, { text: null, subject: 3 }])
    assert.doesNotThrow(() => w.k.personFacts(a));
});
