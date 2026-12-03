/* entities' share of DEC-149 (T34-78, K1784, K1785): every member-facing string (a check's translation, a refusal's
   detail, a read's `why`) that called the group's Civicsmith "this instance" or "the instance" now says "your group's".
   Each changed string is named by a test at the interface that answers it, with the requirement that answers it. */
import test from "node:test";
import assert from "node:assert/strict";
import { world, sha, MACHINE } from "./fixture.mjs";
import { word } from "../../../src/setup-words/index.mjs";
import { IDSPACE_CHECKS, Entities } from "../../../src/entities/index.mjs";
/** @import { IdMatchAnswer } from "../../../src/entities/index.mjs" */

const PE = ["test-port-ellery"];
const NOTE = "a subject the test registers";
/* A test profile that names proceeding kinds and no `proceeding` space, so a proceeding's number has no form to be in. */
const NO_FORMS = { id: "test-no-forms", name: "A test profile with no spaces", covers: ["Nowhere"], test: true,
                   proceeding_kinds: [{ kind: "suit", label: "suit", forum_kind: "court", basis: "TEST" }] };
/* No held profile names proceeding kinds without a `proceeding` space, and record-core's setting holds ids only, so the
   record entities is given (its injected `record`) answers the active profiles as that profile; every other act is the
   real record's. */
function noForms() {
  const w = world();
  const record = new Proxy(w.record, { get(t, k) {
    if (k === "getSetting") return /** @param {string} n */ (n) => (n === "jurisdiction_profiles" ? [NO_FORMS] : t.getSetting(n));
    const v = t[k];
    return typeof v === "function" ? v.bind(t) : v;
  } });
  return new Entities(w.st, { record, membership: w.membership, provenance: w.prov });
}
const NAMED = /\b(?:this|the) instance\b|\binstance's\b|\bcopy\b|\bplane\b|\bserver\b/i;
/** The C-91 refusal the test asks for. @param {IdMatchAnswer} r */
const refused = (r) => { if (r.ok) assert.fail("expected a C-91 refusal"); return r; };
/** A member the test reads as text: a string, or the test fails here. @param {unknown} v @returns {string} */
const str = (v) => { if (typeof v !== "string") assert.fail(`not a string: ${typeof v}`); return v; };
/** Whether a value is a list. @param {unknown} v @returns {v is readonly unknown[]} */
const isList = (v) => Array.isArray(v);
/** A value's elements when it is a list; an empty list for anything else. @param {unknown} v @returns {readonly unknown[]} */
const listOf = (v) => (isList(v) ? v : []);

test("R20 R25 (DEC-149) C-91.1 IDSPACE_UNKNOWN's translation names your group's jurisdiction profiles, never this instance's", () => {
  const r = refused(world({ profiles: PE }).e.idMatch({ space: "nope" }));
  assert.equal(r.translation, word("refusal.IDSPACE_UNKNOWN"), "T50: the words of its key");
  assert.equal(r.translation, IDSPACE_CHECKS.IDSPACE_UNKNOWN.translation);
});

test("R21 R25 (DEC-149) C-91.2 IDSPACE_VALUE_NOT_IN_SPACE's translation names your group's jurisdiction profiles; with no form held, its detail says your group's active jurisdiction profiles give the space none", () => {
  const r = refused(world({ profiles: PE }).e.idMatch({ space: "project", a: "zzz" }));
  assert.equal(r.translation, word("refusal.IDSPACE_VALUE_NOT_IN_SPACE"), "T50: the words of its key");
  assert.equal(r.translation, IDSPACE_CHECKS.IDSPACE_VALUE_NOT_IN_SPACE.translation);
  assert.equal(r.detail, "a has the shape of no form of the works order number", "with forms held, the detail names none");
  const none = refused(world().e.idMatch({ space: "enactment", a: "12345" }));
  assert.match(str(none.detail), /; your team's active jurisdiction profiles give this space no form$/);
});

test("R43 (DEC-149) UNKNOWN_SCHEME's detail says an identifier is held in a scheme your group's active jurisdiction profiles name, listing them, or that they name none", () => {
  const w = world({ profiles: PE });
  const pat = w.e.createEntity({ note: NOTE, kind: "person", label: "Pat Quill" }).entity_id;
  const r = w.e.addIdentifier({ entityId: pat, scheme: "nope", id: "1", basis: "b", by: "member:ann" });
  if (r.ok) assert.fail("expected UNKNOWN_SCHEME");
  assert.equal(r.reason, "UNKNOWN_SCHEME");
  assert.equal(r.detail, `an identifier is held in a scheme your team's active jurisdiction profiles name: one of ${listOf("schemes" in r ? r.schemes : undefined).join(", ")}. Nothing was written.`);
  const bare = world();
  const lee = bare.e.createEntity({ note: NOTE, kind: "person", label: "Lee Quill" }).entity_id;
  const unnamed = bare.e.addIdentifier({ entityId: lee, scheme: "nope", id: "1", basis: "b" });
  if (unnamed.ok) assert.fail("expected UNKNOWN_SCHEME");
  assert.equal(unnamed.detail,
               "an identifier is held in a scheme your team's active jurisdiction profiles name; they name none. Nothing was written.");
});

test("R45 (DEC-149) PROCEEDING_KIND_UNKNOWN's detail says a proceeding's kind is one your group's active jurisdiction profiles name; IDENTIFIER_NOT_IN_SPACE's, with no form held, that they give the space none", () => {
  const w = world({ profiles: PE });
  const court = w.e.createEntity({ note: NOTE, kind: "institution", label: "Marlow County Court" }).entity_id;
  const k = w.e.createEntity({ note: NOTE, kind: "proceeding", proceeding: { forum: court, kind: "nope", number: "MC-26-0001" } });
  if (k.ok) assert.fail("expected PROCEEDING_KIND_UNKNOWN");
  assert.equal(k.reason, "PROCEEDING_KIND_UNKNOWN");
  assert.equal(k.detail, `a proceeding's kind is one your team's active jurisdiction profiles name: one of ${listOf(k.kinds).join(", ")}. Nothing was written.`);
  const bare = world();
  const forum = bare.e.createEntity({ note: NOTE, kind: "institution", label: "A Court" }).entity_id;
  const kindless = bare.e.createEntity({ note: NOTE, kind: "proceeding", proceeding: { forum, kind: "suit", number: "1" } });
  if (kindless.ok) assert.fail("expected PROCEEDING_KIND_UNKNOWN");
  assert.equal(kindless.detail,
               "a proceeding's kind is one your team's active jurisdiction profiles name; they name none. Nothing was written.");
  const nf = noForms();
  const f2 = nf.createEntity({ note: NOTE, kind: "institution", label: "A Court" }).entity_id;
  const n = nf.createEntity({ note: NOTE, kind: "proceeding", proceeding: { forum: f2, kind: "suit", number: "1" } });
  if (n.ok) assert.fail("expected IDENTIFIER_NOT_IN_SPACE");
  assert.deepEqual([n.reason, n.field, n.forms], ["IDENTIFIER_NOT_IN_SPACE", "number", []]);
  /* the space's label is id-spaces' (its R1); the rest of the sentence is this module's */
  assert.match(str(n.detail), /^the number has the shape of no form of the .+ space; your team's active jurisdiction profiles give it no form\. Nothing was written\.$/);
});

test("R19 (DEC-149) namingPlan with no terms and none held answers why: your group's active jurisdiction profiles hold no search terms", () => {
  const plan = world().e.namingPlan();
  assert.equal("why" in plan ? plan.why : undefined, word("entities.why.terms_given_group"), "T50: the words of its key");
});

test("R25 R31 (DEC-149) no member-facing string this module answers calls the group's Civicsmith the instance, a copy, the plane or a server", () => {
  /** @type {string[]} */
  const texts = [];
  /** @param {object | null} x */
  const keep = (x) => {
    if (x && typeof x === "object")
      for (const v of ["translation" in x ? x.translation : undefined, "detail" in x ? x.detail : undefined,
                       "why" in x ? x.why : undefined, "message" in x ? x.message : undefined]) if (typeof v === "string") texts.push(v);
  };
  for (const t of Object.values(IDSPACE_CHECKS)) texts.push(t.translation);
  /** @type {(string[] | null | "no forms")[]} */
  const sets = [PE, null, "no forms"];
  for (const profiles of sets) {
    const w = world({ profiles: profiles === "no forms" ? null : profiles });
    const e = profiles === "no forms" ? noForms() : w.e;
    const a = e.createEntity({ note: NOTE, kind: "person", label: "Pat" }).entity_id;
    const court = e.createEntity({ note: NOTE, kind: "institution", label: "A Court" }).entity_id;
    w.read("INFO-1", sha("d"), [{ kind: "x", key: "1", label: "Pat" }]);
    const held = w.held("INFO-2", sha("h"), ["https://minutes.port-ellery.example/a/1"]);
    [e.createEntity({}), e.createEntity({ kind: "theme", label: "x", note: NOTE }), e.createEntity({ kind: "office", note: NOTE }),
     e.createEntity({ kind: "office", label: "x" }), e.createEntity({ kind: "body", label: "x", note: NOTE, sector: "club" }),
     e.createEntity({ kind: "office", label: "x", note: NOTE, sector: "government" }),
     e.createEntity({ kind: "proceeding", note: NOTE, proceeding: {} }),
     e.createEntity({ kind: "proceeding", note: NOTE, proceeding: { forum: court, kind: "nope", number: "1" } }),
     e.createEntity({ kind: "proceeding", note: NOTE, proceeding: { forum: court, kind: "suit", number: "?" } }),
     e.addAlias({ entityId: a, alias: " " }), e.addAlias({ entityId: "ENT-2026-0404", alias: "x" }),
     e.declareRelation({ relation: "x" }), e.declareRelation({ relation: "overlaps", fromEntity: a, toEntity: court, justification: "j" }),
     e.addIdentifier({ entityId: a, scheme: "nope", id: "1", basis: "b" }), e.addIdentifier({ entityId: a, scheme: "marlow_bar", id: "?", basis: "b" }),
     e.addIdentifier({ entityId: a, scheme: "ellery_person", id: "P1", basis: "x", by: "class:daemon" }),
     e.setSector({ entityId: a, sector: "government", note: "n" }), e.withdrawIdentifier({ entityId: a, scheme: "x", id: "1", reason: "r" }),
     e.resolve({}), e.resolve({ captureSha: sha("d"), ref: "z:9" }), e.testify({ captureSha: sha("d"), ref: "x:1", entityId: a, basis: " " }),
     e.reportResolutionDefect({ captureSha: sha("d"), ref: "x:1", entityId: a, reason: "r" }),
     e.registerProceeding({ captureSha: sha("never"), extent: { kind: "document" }, forum: court, kind: "suit", number: "1" }),
     e.namingDocuments({}), e.namingPlan(), e.readEntity({}), e.concerns({}), e.resolutionsFor({}),
     e.idMatch({ space: "nope" }), e.idMatch({ space: "project", a: "zzz" }), e.idMatch({ space: "enactment", a: "1" }),
     e.idMatch({ space: "project", a: "WO-0001", b: "WO-0001", aCapture: held, bCapture: sha("no"), viewer: MACHINE }),
     e.neighbours({ node: a }),
    ].forEach(keep);
  }
  assert.ok(texts.length > 60, String(texts.length));
  for (const t of texts) assert.ok(!NAMED.test(t), t);
  assert.ok(texts.some((t) => /your team's/.test(t)), "the group is named where a sentence needs a name");
});
