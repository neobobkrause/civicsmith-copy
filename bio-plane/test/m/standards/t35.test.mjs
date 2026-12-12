/* standards: T35's policies and standards held (R1, R2, R9, R12, R14 amended; R33–R43, R45–R47; T35-31, N643, N659,
   N664, N698; K1713, K1722–K1724, K1739, K1740, K1902 (1); DEC-145, DEC-149, DEC-164). Driven at the module's interface
   over the test profile (`test-port-ellery`: the Harbour Standing Orders, Board Rules, the ferry company's code and the
   Harbour Safety Institute's standards carry series). */
import test from "node:test";
import { word as tableWord } from "../../../src/setup-words/index.mjs";
import assert from "node:assert/strict";
import { seeded, V, MACHINE, BYLAW, REASON, sha } from "./fixture.mjs";
import { WORD } from "./words.mjs";
import { STANDARDS_CHECKS, STANDARD_KINDS, STANDARDS_TABLES, COPY_STATES, ACCESS_STATES, HELD_STATES, FORCES, POLICY_FORCES,
         familyKey, standardsOps, IN_FORCE_STATES } from "../../../src/standards/index.mjs";
import { STANDARD_SOURCE_KINDS } from "../../../../jurisdictions/index.mjs";
import { LAW_RELATIONS_CHECKS } from "../../../src/law-relations/index.mjs";
import { proposalLabel } from "../../../src/record-grammar/labels.mjs";
/** @import { Standards, StandardDeclared, ForceDeclared, EditionInForceAnswer, BindsAnswer, Why, SourceAnswer } from "../../../src/standards/index.mjs" */

/** An answer's refusal code, or "ok" where it is no refusal. @param {object | null | undefined} r @returns {unknown} */
const codeOf = (r) => (r && "ok" in r && r.ok === false ? ("reason" in r ? r.reason : undefined) : "ok");
/** The instance the world built: `seeded()` always builds it. @param {{s: Standards | null}} w @returns {Standards} */
const built = (w) => w.s ?? assert.fail("seeded() builds the instance");
/** A declaration the test goes on to read as recorded: a refusal fails the test here. @param {StandardDeclared} r */
const recorded = (r) => {
  if (!r.ok) return assert.fail(`standardDeclare answers: ${JSON.stringify(r).slice(0, 300)}`);
  return r;
};
/** A force declared or confirmed, where the test reads it: a refusal fails the test here. @param {ForceDeclared} r */
const forced = (r) => {
  if (!r.ok) return assert.fail(`the force act answers: ${JSON.stringify(r).slice(0, 300)}`);
  return r;
};
/** R40's answer where the module answers: a refusal fails the test here. @param {EditionInForceAnswer} r */
const edition = (r) => {
  if (!r.ok) return assert.fail(`editionInForce answers: ${JSON.stringify(r).slice(0, 300)}`);
  return r;
};
/** R43's answer where the module answers: a refusal fails the test here. @param {BindsAnswer} r */
const binding = (r) => {
  if (!r.ok) return assert.fail(`bindsAt answers: ${JSON.stringify(r).slice(0, 300)}`);
  return r;
};
/** R43's answer with its words, where the module reads the standard: anything else fails the test here. @param {BindsAnswer} r */
const bindingSaid = (r) => {
  if (!r.ok || !("says" in r)) return assert.fail(`bindsAt answers: ${JSON.stringify(r).slice(0, 300)}`);
  return r;
};
/** R3's why as a standard records its source: none where the source matched. @param {SourceAnswer} source */
const sourceWhy = (source) => ("why" in source ? source.why : undefined);
/** A why the test matches as words: one that is not fails the test here. @param {Why} why @returns {string} */
const whyWords = (why) => (typeof why === "string" ? why : assert.fail(`why is not words: ${JSON.stringify(why)}`));
/** R20's answer where the module answers: a refusal fails the test here.
 *  @param {{s: Standards | null}} w @param {{standard?: string, key?: string | null, portion?: string, date: string, viewer?: string}} args */
const inForceAt = (w, args) => {
  const r = built(w).inForceAt(args);
  if (!r.ok) return assert.fail(`inForceAt answers ${JSON.stringify(args)}: ${JSON.stringify(r).slice(0, 300)}`);
  return r;
};
/** R7's answer where the module answers: a refusal fails the test here. @param {{s: Standards | null}} w @param {string} id @param {string} date */
const inForce = (w, id, date) => {
  const r = built(w).inForce(id, date);
  if (!r.ok) return assert.fail(`inForce answers ${id} on ${date}: ${JSON.stringify(r).slice(0, 300)}`);
  return r;
};
/** A standard as a viewer reads it, where it is answered: a refusal fails the test here.
 *  @param {{s: Standards | null}} w @param {string} id @param {string} viewer */
const readAs = (w, id, viewer) => {
  const r = built(w).standardRead({ id, viewer });
  if (!r.ok) return assert.fail(`standardRead answers ${id}: ${JSON.stringify(r).slice(0, 300)}`);
  return r;
};
const HSO = "HSO 4/21 para 3", MHS = "MHS 101-2020 edition";
/* a policy of the Harbour Master, declared by bob over fresh passages */
/** The policy these tests declare, before a test's own fields. @type {{readonly [field: string]: unknown}} */
const POLICY = { cite: HSO, kind: "policy", issuer: "Harbour Master" };
/** @template A @param {{declare: (fields: {readonly [field: string]: unknown}) => A}} w @param {{readonly [field: string]: unknown}} [extra] @returns {A} */
const policy = (w, extra = {}) => w.declare({ ...POLICY, ...extra });
/** The refusal codes these tests hold to their rows: standards' own, and law-relations' MACHINE_CANNOT_RELATE.
 *  @typedef {"ACCESS_UNKNOWN" | "STANDARD_TEXT_NOT_HELD_AS" | "ADOPTION_MODE_UNKNOWN" | "ADOPTION_NO_CITATION" | "ADOPTION_NO_EDITION" | "COPY_CLAIM_NOT_CITED" | "COPY_UNKNOWN" | "FAMILY_UNKNOWN" | "FORCE_ALREADY_CONFIRMED" | "FORCE_NO_CITATION" | "FORCE_NO_CRITERIA" | "FORCE_NO_HOLDER" | "FORCE_SOURCE_INVALID" | "FORCE_TEXT_NOT_HELD" | "FORCE_UNKNOWN" | "MACHINE_CANNOT_DECLARE_STANDARD" | "NOT_HELD_FROM_SOURCE" | "NO_SUCH_FORCE" | "OVERRIDE_INVALID" | "QUESTION_NOT_HELD" | "RELEASE_NOT_OWNER" | "STANDARD_CITED_BY_MISSING" | "STANDARD_KIND_UNKNOWN" | "STANDARD_NO_TEXT" | "STANDARD_SEARCH_MISSING" | "STANDARD_TEXT_UNRESOLVED" | "TARGET_INVALID" | "TEXT_NOT_MEMBER_CAPTURED" | "VERSION_BASIS_INVALID"} StandardsCode */
/** @param {object | null | undefined} r @param {StandardsCode | "MACHINE_CANNOT_RELATE"} code */
const refusalRow = (r, code) => {
  assert.equal(codeOf(r), code, JSON.stringify(r).slice(0, 300));
  const row = code === "MACHINE_CANNOT_RELATE" ? LAW_RELATIONS_CHECKS[code] : STANDARDS_CHECKS[code];
  assert.deepEqual([r && "check" in r ? r.check : undefined, r && "translation" in r ? r.translation : undefined], [row.check, row.translation], code);
};

test("R1 R12 the kinds are jurisdictions' seven STANDARD_SOURCE_KINDS (standard included), the same list and never a copy; STANDARD_KIND_UNKNOWN names the seven", () => {
  assert.equal(STANDARD_KINDS, STANDARD_SOURCE_KINDS, "the very list");
  assert.ok(STANDARD_KINDS.includes("standard"));
  const w = seeded();
  const r = w.declare({ kind: "guideline" });
  refusalRow(r, "STANDARD_KIND_UNKNOWN");
  assert.deepEqual("kinds" in r ? r.kinds : undefined, [...STANDARD_SOURCE_KINDS]);
  assert.match(STANDARDS_CHECKS.STANDARD_KIND_UNKNOWN.translation, /standards body, a profession, a regulator or an accreditor/);
  assert.equal(w.declare({ cite: MHS, kind: "standard", issuer: "Marlow Harbour Safety Institute" }).ok, true);
});

test("R1 R2 R34 held is text (the default), cited or absent: STANDARD_NO_TEXT and STANDARD_TEXT_UNRESOLVED apply only to text; a cited or absent declaration naming text is refused STANDARD_TEXT_NOT_HELD_AS; cited needs cited_by (STANDARD_CITED_BY_MISSING), absent needs search (STANDARD_SEARCH_MISSING); each writes nothing", () => {
  const w = seeded();
  const citing = w.passage("ordinance", { page: 0 });
  assert.deepEqual(HELD_STATES, ["text", "cited", "absent"]);
  const before = w.snapshot();
  refusalRow(w.declare({ held: "cited", text: [citing.contentId], cited_by: { captureSha: citing.capSha, extent: { kind: "pdf-page", page: 0 } } }),
             "STANDARD_TEXT_NOT_HELD_AS");
  refusalRow(w.declare({ held: "cited", text: [] }), "STANDARD_CITED_BY_MISSING");
  refusalRow(w.declare({ held: "cited", text: [], cited_by: { captureSha: citing.capSha, extent: { kind: "pdf-page", page: 9 } } }), "STANDARD_CITED_BY_MISSING");
  refusalRow(w.declare({ held: "absent", text: [] }), "STANDARD_SEARCH_MISSING");
  for (const search of [{ places: [] }, { places: ["x".repeat(501)] }, { places: [7] }, { places: ["Portal"], request: 7 }, { places: ["Portal"], extra: 1 }])
    refusalRow(w.declare({ held: "absent", text: [], search }), "STANDARD_SEARCH_MISSING");
  assert.equal(codeOf(w.declare({ held: "hidden", text: [] })), "STANDARD_FIELD_INVALID");
  refusalRow(w.declare({ text: [] }), "STANDARD_NO_TEXT");
  assert.deepEqual(w.snapshot(), before, "nothing written");
  const cited = w.declare({ held: "cited", text: [], cited_by: { captureSha: citing.capSha, extent: { kind: "pdf-page", page: 0 } } });
  assert.equal(cited.ok, true, JSON.stringify(cited).slice(0, 300));
  assert.deepEqual([cited.held, cited.text, (cited.cited_by ?? assert.fail("a cited standard names who cited it")).content_id], ["cited", [], citing.contentId]);
  const absent = w.declare({ held: "absent", text: null, search: { places: ["the city's policy portal", { captureSha: citing.capSha, extent: { kind: "pdf-page", page: 0 } }],
                                                                  request: "PRR-2026-14" } });
  assert.equal(absent.ok, true, JSON.stringify(absent).slice(0, 300));
  const search = absent.search ?? assert.fail("an absent standard names its searches");
  assert.deepEqual([absent.held, (search.places ?? assert.fail("the searches name their places"))[0], search.request], ["absent", "the city's policy portal", "PRR-2026-14"]);
});

test("R34 isMeasure is true only for a standard held text the viewer may read; inForce and inForceAt answer a cited or absent entry undetermined (\"its text is not held, so it is not a measure\"), never in_force; a cited entry is read like any standard and superseded by one holding its text", () => {
  const w = seeded();
  const c = w.passage();
  const held = recorded(w.declare()).id;
  const cited = recorded(w.declare({ held: "cited", text: [], cited_by: { captureSha: c.capSha, extent: { kind: "pdf-page", page: 0 } } })).id;
  const absent = recorded(w.declare({ held: "absent", text: [], search: { places: ["the clerk's office"] } })).id;
  assert.equal(built(w).isMeasure(held, V("carol")), true);
  assert.equal(built(w).isMeasure(held, "nobody"), false, "a viewer that may not read it");
  for (const id of [cited, absent]) {
    assert.equal(built(w).isMeasure(id, V("carol")), false, id);
    const f = inForceAt(w, { standard: id, date: "2025-01-01" });
    assert.deepEqual([f.state, f.why], ["undetermined", tableWord("standards.why.text_held_measure")]);
    assert.equal(inForce(w, id, "2025-01-01").state, "undetermined");
    assert.equal(built(w).standardRead({ id, viewer: V("carol") }).ok, true, "read like any standard");
  }
  assert.equal(built(w).isMeasure("STD-2026-9999-x"), false);
  const found = w.declare({ supersedes: cited });
  assert.equal(found.ok, true);
  assert.equal(readAs(w, cited, V("carol")).superseded_by, found.id);
});

test("R9 a proposal with no text may be adopted held cited, naming who cited it and where; it is then never a measure until a standard holding its text supersedes it", () => {
  const w = seeded();
  const c = w.passage();
  const proposed = built(w).standardPropose({ cite: BYLAW, kind: "ordinance", issuer: "Port Ellery Selectboard", why: "Cited in the permit.", proposer: MACHINE });
  if (!proposed.ok || !("proposal" in proposed)) return assert.fail(JSON.stringify(proposed).slice(0, 300));
  const p = proposed.proposal;
  assert.equal(codeOf(built(w).standardAdopt({ proposal: p.id, author: V("bob"), reason: REASON })), "STANDARD_NO_TEXT");
  const a = built(w).standardAdopt({ proposal: p.id, author: V("bob"), viewer: V("bob"), reason: REASON, held: "cited",
                                cited_by: { captureSha: c.capSha, extent: { kind: "pdf-page", page: 0 } } });
  assert.equal(a.ok, true, JSON.stringify(a).slice(0, 300));
  assert.deepEqual([a.held, a.proposal, built(w).isMeasure(a.id)], ["cited", p.id, false]);
});

test("R33 family: read from the cite's series (id-spaces.recogniseSeries over the active view), a declared one kept with the difference stated, an unknown key/series pair refused FAMILY_UNKNOWN, none undetermined with why; familyKey is pure; standardsIn filters by it; every read answers family and owner", () => {
  const w = seeded();
  const r = recorded(policy(w));
  const family = r.family;
  if (!("series" in family)) return assert.fail(JSON.stringify(family));
  assert.deepEqual([family.state, family.key, family.series, family.number, family.family_key],
                   ["matched", "harbour-master", "hso", "HSO-4/21", "harbour-master/hso"]);
  assert.equal(familyKey({ key: "harbour-master", series: "hso", number: "x" }), "harbour-master/hso");
  assert.equal(familyKey({ key: "", series: "hso" }), null);
  assert.equal(familyKey(null), null);
  const d = recorded(policy(w, { family: { key: "harbour-master", series: "hso", number: "HSO-9/99" } }));
  const declared = d.family;
  if (!("number" in declared)) return assert.fail(JSON.stringify(declared));
  assert.deepEqual([declared.state, declared.number], ["declared", "HSO-9/99"]);
  assert.match((declared.differs ?? assert.fail("a declared family states the difference")).says, /recorded as declared/);
  refusalRow(policy(w, { family: { key: "harbour-master", series: "nope", number: "1" } }), "FAMILY_UNKNOWN");
  assert.equal(codeOf(policy(w, { family: { key: "x" } })), "STANDARD_FIELD_INVALID");
  const none = recorded(w.declare());
  assert.equal(none.family.state, "undetermined");
  assert.equal(typeof ("why" in none.family ? none.family.why : undefined), "string");
  const other = recorded(w.declare({ cite: "Board Rule A12", kind: "policy", issuer: "Marlow Schools Board" }));
  assert.equal(other.family.family_key, "marlow-schools/rule");
  const list = built(w).standardsIn({ viewer: V("carol"), family: "harbour-master/hso" });
  if (!list.ok) return assert.fail(JSON.stringify(list).slice(0, 300));
  assert.deepEqual(list.items.map(/** @param {{id: string}} x */ (x) => x.id), [r.id, d.id]);
  const byFamily = built(w).standardsIn({ viewer: V("carol"), family: { key: "marlow-schools", series: "rule" } });
  if (!byFamily.ok) return assert.fail(JSON.stringify(byFamily).slice(0, 300));
  assert.deepEqual(byFamily.items.map(/** @param {{id: string}} x */ (x) => x.id), [other.id]);
  const read = readAs(w, r.id, V("carol"));
  assert.deepEqual([read.family.family_key, read.owner.label], ["harbour-master/hso", "Harbour Master"]);
});

test("R35 forceDeclare records the force of one provision by a member, citing its own words: refusals in order (machine, NO_SUCH_STANDARD, FORCE_TEXT_NOT_HELD, PORTION_UNKNOWN, FORCE_UNKNOWN naming the kind's list, FORCE_NO_HOLDER, FORCE_NO_CRITERIA, FORCE_NO_CITATION, STANDARD_PORTION_NOT_IN_TEXT, then STANDARD_NO_REASON); at most one confirmed force a provision (FORCE_ALREADY_CONFIRMED), withdrawn with a reason before a new one; a discretionary force with criteria \"none\" reads \"no criteria stated\"", () => {
  const w = seeded();
  const words = "The Harbour Master may waive the fee at their discretion.";
  const t = w.passage("hso", { text: words });
  const holder = w.entity("Harbour Master");
  const p = recorded(policy(w, { text: [t.contentId], portion: { path: "3", content_id: t.contentId } })).id;
  const cited = recorded(policy(w, { held: "cited", text: [], cited_by: { captureSha: t.capSha, extent: { kind: "pdf-page", page: 0 } } })).id;
  /** The force these tests declare, before a test's own fields. @type {{readonly [field: string]: unknown}} */
  const good = { standard: p, portion: "3", force: "discretionary", holder, criteria: "none", citation: t.contentId, reason: REASON,
                 author: V("bob"), viewer: V("bob") };
  /** The force with a test's own fields over it. @param {{readonly [field: string]: unknown}} over */
  const goodWith = (over) => ({ ...good, ...over });
  const stranger = w.passage().contentId;
  const before = w.snapshot();
  refusalRow(built(w).forceDeclare(goodWith({ author: MACHINE })), "MACHINE_CANNOT_DECLARE_STANDARD");
  assert.equal(codeOf(built(w).forceDeclare(goodWith({ standard: "STD-2026-9999-x" }))), "NO_SUCH_STANDARD");
  refusalRow(built(w).forceDeclare(goodWith({ standard: cited })), "FORCE_TEXT_NOT_HELD");
  assert.equal(codeOf(built(w).forceDeclare(goodWith({ portion: "4" }))), "PORTION_UNKNOWN");
  const fu = built(w).forceDeclare(goodWith({ force: "forbids" }));
  refusalRow(fu, "FORCE_UNKNOWN");
  assert.deepEqual("forces" in fu ? fu.forces : undefined, [...FORCES, ...POLICY_FORCES]);
  refusalRow(built(w).forceDeclare(goodWith({ holder: null })), "FORCE_NO_HOLDER");
  refusalRow(built(w).forceDeclare(goodWith({ holder: "ENT-2026-9999" })), "FORCE_NO_HOLDER");
  refusalRow(built(w).forceDeclare(goodWith({ criteria: null })), "FORCE_NO_CRITERIA");
  refusalRow(built(w).forceDeclare(goodWith({ citation: "" })), "FORCE_NO_CITATION");
  assert.equal(codeOf(built(w).forceDeclare(goodWith({ citation: stranger }))), "STANDARD_PORTION_NOT_IN_TEXT");
  assert.equal(codeOf(built(w).forceDeclare(goodWith({ reason: " " }))), "STANDARD_NO_REASON");
  assert.equal(codeOf(built(w).forceDeclare(goodWith({ merit: 1 }))), "STANDARD_FIELD_UNKNOWN");
  assert.deepEqual(w.snapshot(), before, "a refused force writes nothing");
  /* a non-policy's provision takes only requires, recommends, allows */
  const ord = recorded(w.declare({ text: [t.contentId] })).id;
  const ordForce = built(w).forceDeclare(goodWith({ standard: ord, force: "mandatory", portion: "12" }));
  assert.deepEqual("forces" in ordForce ? ordForce.forces : undefined, [...FORCES]);
  const f = built(w).forceDeclare(good);
  assert.equal(f.ok, true, JSON.stringify(f).slice(0, 300));
  assert.deepEqual([f.force.force, f.force.holder, f.force.criteria, f.force.citation, f.force.by], ["discretionary", holder, "none", t.contentId, V("bob")]);
  assert.deepEqual(f.force.says, { force: WORD("label.standardforce.discretionary", { holder: "Harbour Master" }), beside: words,
    criteria: WORD("label.standardcriteria.none") });
  const again = built(w).forceDeclare(goodWith({ force: "mandatory" }));
  refusalRow(again, "FORCE_ALREADY_CONFIRMED");
  assert.equal("force_id" in again ? again.force_id : undefined, f.force.id);
  refusalRow(built(w).forceWithdraw({ force: "force-0", reason: "x", author: V("bob") }), "NO_SUCH_FORCE");
  assert.equal(codeOf(built(w).forceWithdraw({ force: f.force.id, reason: "", author: V("bob") })), "STANDARD_NO_REASON");
  const wd = built(w).forceWithdraw({ force: f.force.id, reason: "The clause was misread.", author: V("carol") });
  if (!wd.ok) return assert.fail(JSON.stringify(wd).slice(0, 300));
  assert.deepEqual([wd.ok, wd.withdrawn.by], [true, V("carol")]);
  const twice = built(w).forceWithdraw({ force: f.force.id, reason: "again", author: V("bob") });
  assert.equal("already" in twice ? twice.already : undefined, true);
  const m = built(w).forceDeclare(goodWith({ force: "mandatory" }));
  assert.equal(m.ok, true);
  assert.deepEqual(m.force.says, { force: "Required", beside: words });
  const of = built(w).forcesOf({ standard: p, viewer: V("carol") });
  if (!of.ok) return assert.fail(JSON.stringify(of).slice(0, 300));
  assert.deepEqual([of.forces.map(/** @param {{force: string}} x */ (x) => x.force), of.withdrawn.map(/** @param {{force: string}} x */ (x) => x.force)], [["mandatory"], ["discretionary"]]);
  assert.equal(of.says.owner, WORD("standard.policy.owner", { issuer: "Harbour Master" }));
  for (const [force, word] of FORCES.map(/** @param {string} f @returns {[string, unknown]} */ (f) => [f, WORD(`label.standardforce.${f}`)])) {
    const x = recorded(w.declare({ cite: `PEBL § ${force.length}`, text: [t.contentId] })).id;
    assert.equal(forced(built(w).forceDeclare(goodWith({ standard: x, portion: "12", force, holder: undefined, criteria: undefined }))).force.says.force, word);
  }
  /* criteria named: "criteria stated" */
  const crit = recorded(policy(w, { text: [t.contentId] })).id;
  assert.equal(forced(built(w).forceDeclare(goodWith({ standard: crit, criteria: t.contentId }))).force.says.criteria, WORD("label.standardcriteria.stated"));
});

test("R35 R9 a machine's force label is only a proposal, stored apart, labelled through proposalLabel(proposer, \"standard\"), moving nothing until a member confirms it (forceConfirm, refused as forceDeclare is)", () => {
  const w = seeded();
  const t = w.passage("hso", { text: "Every vessel shall report." });
  const p = recorded(policy(w, { text: [t.contentId] })).id;
  const prop = built(w).forcePropose({ standard: p, portion: "3", force: "mandatory", citation: t.contentId, why: "Reads 'shall'.", proposer: MACHINE });
  assert.equal(prop.ok, true, JSON.stringify(prop).slice(0, 300));
  const label = proposalLabel(MACHINE, "standard");
  assert.deepEqual([prop.proposal.state, prop.proposal.machine_work, prop.proposal.by, prop.force], [label.state, true, label.by, false]);
  assert.equal(w.count("standard_forces"), 0, "no force written");
  const proposedOf = built(w).forcesOf({ standard: p, viewer: V("carol") });
  if (!proposedOf.ok) return assert.fail(JSON.stringify(proposedOf).slice(0, 300));
  assert.deepEqual(proposedOf.forces, []);
  assert.equal(proposedOf.proposals.length, 1, "its proposals apart");
  assert.equal(codeOf(built(w).forceConfirm({ proposal: prop.proposal.id, reason: REASON, author: MACHINE })), "MACHINE_CANNOT_DECLARE_STANDARD");
  assert.equal(codeOf(built(w).forceConfirm({ proposal: "fprop-0", reason: REASON, author: V("bob") })), "STANDARD_NO_SUCH_PROPOSAL");
  assert.equal(codeOf(built(w).forceConfirm({ proposal: prop.proposal.id, reason: "", author: V("bob") })), "STANDARD_NO_REASON");
  const c = forced(built(w).forceConfirm({ proposal: prop.proposal.id, reason: REASON, author: V("bob"), viewer: V("bob") }));
  assert.deepEqual([c.ok, c.force.force, c.force.proposal], [true, "mandatory", prop.proposal.id]);
  assert.equal(codeOf(built(w).forceConfirm({ proposal: prop.proposal.id, reason: REASON, author: V("bob") })), "STANDARD_PROPOSAL_ADOPTED");
  assert.equal(codeOf(built(w).forcePropose({ standard: p, portion: "3", force: "x", citation: t.contentId, why: "w", proposer: MACHINE })), "FORCE_UNKNOWN");
  assert.equal(codeOf(built(w).forcePropose({ standard: p, portion: "3", force: "mandatory", citation: t.contentId, why: "", proposer: MACHINE })), "STANDARD_WHY_INVALID");
});

test("R36 copy is one of eight (COPY_UNKNOWN otherwise), R19's default from the source still applying; copy_claimed {says, extent} is held apart, its extent among the text (COPY_CLAIM_NOT_CITED), and a difference stated, never resolved", () => {
  const w = seeded();
  const t = w.passage().contentId, banner = w.passage().contentId;
  assert.deepEqual(COPY_STATES, ["official", "codifier", "in_force", "draft", "superseded", "production", "vendor_model", "undetermined"]);
  for (const copy of COPY_STATES) assert.equal(recorded(w.declare({ text: [t], copy })).copy.copy, copy, copy);
  refusalRow(w.declare({ copy: "photocopy" }), "COPY_UNKNOWN");
  refusalRow(w.declare({ text: [t, banner], copy_claimed: { says: "leaked", extent: banner } }), "COPY_UNKNOWN");
  refusalRow(w.declare({ text: [t], copy_claimed: { says: "draft", extent: banner } }), "COPY_CLAIM_NOT_CITED");
  refusalRow(w.declare({ text: [t], copy_claimed: { says: "draft" } }), "COPY_CLAIM_NOT_CITED");
  const r = recorded(w.declare({ text: [t, banner], copy: "production", copy_claimed: { says: "draft", extent: banner } }));
  assert.deepEqual([r.copy.copy, "claimed" in r.copy ? r.copy.claimed : undefined], ["production", { says: "draft", extent: banner }]);
  const differs = "claim_differs" in r.copy ? r.copy.claim_differs : undefined;
  assert.match(typeof differs === "string" ? differs : "", /says it is draft; it is recorded as production, and neither is resolved/);
  const same = recorded(w.declare({ text: [t, banner], copy: "draft", copy_claimed: { says: "draft", extent: banner } })).copy;
  assert.equal("claim_differs" in same ? same.claim_differs : undefined, undefined);
  assert.equal(recorded(w.declare({ text: [t] })).copy.copy, "official", "R19's default from the source");
});

test("R37 R14 a policy whose text is filed in a hidden project is held at that bundle's sight: every read answers it only to who may see it, to anyone else exactly as absent and counted nowhere; releaseStandard by an owner of that project (RELEASE_NOT_OWNER, NO_SUCH_STANDARD, STANDARD_NO_REASON, NOT_HELD_FROM_SOURCE) opens it to the group from then on, never undone; other kinds keep group sight", () => {
  const w = seeded();
  const P = w.project("Source material", "alice");
  const hidden = w.passage("leaked", { text: "Staff shall not discuss the waiver." });
  w.st.sql.exec(`UPDATE content SET bundle_id=? WHERE content_id=?`, P, hidden.contentId);
  w.st.sql.exec(`UPDATE bundles SET project=? WHERE bundle_id=?`, P, hidden.bundleId);
  const r = policy(w, { text: [hidden.contentId], portion: { path: "3", content_id: hidden.contentId }, author: V("alice"), viewer: V("alice") });
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 300));
  assert.deepEqual([r.sight.class, (r.not_public ?? assert.fail("a policy held at a bundle's sight is not public")).release_by, r.says.public], ["bundle", [{ project: P, owners: ["alice"] }], WORD("standard.notpublic")]);
  assert.deepEqual(r.says.release_by, [{ project: P, owners: ["alice"] }]);
  /* an outsider: absent, everywhere */
  const absent = built(w).standardRead({ id: "STD-2026-9999-policy", viewer: V("carol") });
  /** @param {object} x */
  const strip = (x) => ({ ...x, id: null, standard: null });
  assert.deepEqual(strip(built(w).standardRead({ id: r.id, viewer: V("carol") })), strip(absent));
  /** @param {string} viewer */
  const countFor = (viewer) => {
    const listed = built(w).standardsIn({ viewer });
    if (!listed.ok) return assert.fail(JSON.stringify(listed).slice(0, 300));
    return listed.count;
  };
  assert.equal(countFor(V("carol")), 0, "counted nowhere");
  assert.equal(codeOf(built(w).inForceAt({ standard: r.id, date: "2025-01-01", viewer: V("carol") })), "NO_SUCH_STANDARD");
  assert.equal(inForceAt(w, { key: r.instrument.key, date: "2025-01-01", viewer: V("carol") }).standard, null);
  assert.deepEqual(built(w).standardsAt({ key: r.instrument.key, viewer: V("carol") }).items, []);
  assert.deepEqual(built(w).standardsWithPortion({ contentId: hidden.contentId, viewer: V("carol") }).items, []);
  assert.equal(codeOf(built(w).forcesOf({ standard: r.id, viewer: V("carol") })), "NO_SUCH_STANDARD");
  assert.equal(codeOf(built(w).bindsAt({ standard: r.id, body: "x", date: "2025-01-01", viewer: V("carol") })), "NO_SUCH_STANDARD");
  assert.equal(codeOf(built(w).overridesOf({ standard: r.id, viewer: V("carol") })), "NO_SUCH_STANDARD");
  assert.equal(built(w).isMeasure(r.id, V("carol")), false);
  /* who may see the source sees it */
  assert.equal(built(w).standardRead({ id: r.id, viewer: V("alice") }).ok, true);
  assert.equal(countFor(V("alice")), 1);
  /* the release */
  refusalRow(built(w).releaseStandard({ standard: r.id, reason: "Public now.", author: V("bob"), viewer: V("alice") }), "RELEASE_NOT_OWNER");
  assert.equal(codeOf(built(w).releaseStandard({ standard: r.id, reason: "Public now.", author: V("carol") })), "NO_SUCH_STANDARD");
  assert.equal(codeOf(built(w).releaseStandard({ standard: r.id, reason: "", author: V("alice") })), "STANDARD_NO_REASON");
  assert.equal(codeOf(built(w).releaseStandard({ standard: r.id, reason: "x", author: MACHINE })), "MACHINE_CANNOT_DECLARE_STANDARD");
  const rel = built(w).releaseStandard({ standard: r.id, reason: "The source agreed.", author: V("alice") });
  if (!rel.ok) return assert.fail(JSON.stringify(rel).slice(0, 300));
  assert.deepEqual([rel.ok, rel.released.by], [true, V("alice")]);
  const after = built(w).standardRead({ id: r.id, viewer: V("carol") });
  if (!after.ok) return assert.fail(JSON.stringify(after).slice(0, 300));
  assert.deepEqual([after.ok, after.sight.class, after.not_public, after.says.public], [true, "group", undefined, undefined]);
  assert.equal(countFor(V("carol")), 1);
  refusalRow(built(w).releaseStandard({ standard: r.id, reason: "again", author: V("alice") }), "NOT_HELD_FROM_SOURCE");
  /* another kind with the same text keeps group sight */
  const ord = recorded(w.declare({ text: [hidden.contentId], author: V("alice"), viewer: V("alice") }));
  assert.equal(ord.sight.class, "group");
  refusalRow(built(w).releaseStandard({ standard: ord.id, reason: "x", author: V("alice") }), "NOT_HELD_FROM_SOURCE");
  assert.deepEqual(STANDARDS_TABLES.find((t) => t.name === "standard_releases")?.sight, "group");
});

test("R38 version_basis: two held captures of one address whose texts differ, naming the version superseded (VERSION_BASIS_INVALID otherwise): the period starts in the band between them, undetermined inside it, never an enactment date", () => {
  const w = seeded();
  const v1 = w.passage("p-v1", { address: "https://ex.org/policy", retrieved: "2025-01-10T12:00:00Z" });
  const v2 = w.passage("p-v2", { address: "https://ex.org/policy", retrieved: "2025-03-20T12:00:00Z" });
  const elsewhere = w.passage("p-x", { address: "https://ex.org/other", retrieved: "2025-02-01T12:00:00Z" });
  const old = recorded(policy(w, { text: [v1.contentId], period: { from: "2020-01-01", to: null } })).id;
  refusalRow(policy(w, { text: [v2.contentId], version_basis: { captures: [v1.capSha, v2.capSha] } }), "VERSION_BASIS_INVALID");
  for (const captures of [[v1.capSha], [v1.capSha, v1.capSha], [v1.capSha, elsewhere.capSha], [v2.capSha, v1.capSha], ["x", "y"]])
    refusalRow(policy(w, { text: [v2.contentId], supersedes: old, version_basis: { captures } }), "VERSION_BASIS_INVALID");
  const neu = policy(w, { text: [v2.contentId], supersedes: old, period: { from: null, to: null },
                          version_basis: { captures: [v1.capSha, v2.capSha] } });
  assert.equal(neu.ok, true, JSON.stringify(neu).slice(0, 300));
  const basis = neu.version_basis ?? assert.fail("a version read from two captures states its basis");
  assert.deepEqual([basis.address, basis.after, basis.through],
                   ["ex.org/policy", "2025-01-10T12:00:00Z", "2025-03-20T12:00:00Z"]);
  /** @param {string} date */
  const at = (date) => inForceAt(w, { standard: neu.id, date });
  assert.equal(at("2025-01-01").state, "not_in_force");
  assert.equal(at("2025-02-15").state, "undetermined");
  assert.match(whyWords(at("2025-02-15").why), /changed between the captures of 2025-01-10 and 2025-03-20/);
  assert.equal(at("2025-03-20").state, "undetermined", "no end stated");
});

test("R7 R38 overrides: a portion of this standard displaces a held standard's portion until an event or its own next revision; R20 answers \"overridden\" naming the overriding standard, undetermined where the until event has no when; overridesOf answers both directions; force_source names a kind and its passage (FORCE_SOURCE_INVALID); OVERRIDE_INVALID names the field", () => {
  const w = seeded();
  const t = w.passage().contentId, o = w.passage().contentId;
  const base = recorded(w.declare({ text: [t], portion: { path: "12(a)", content_id: t }, period: { from: "2010-01-01", to: "2040-12-31" } })).id;
  const ends = w.event({ value: "2026-01-01" }), nowhen = w.event();
  /** @type {[{target: string, portion?: string, until?: string, x?: number}[], string][]} */
  const cases = [[[], "list"], [[{ target: base }], "until"], [[{ target: base, portion: "12(a)", until: "soon" }], "until"],
                 [[{ target: base, portion: "12(a)", until: ends, x: 1 }], "form"]];
  for (const [overrides, field] of cases) {
    const r = policy(w, { text: [o], overrides });
    if (field === "until" && !overrides[0]?.portion) { assert.equal(codeOf(r), "PORTION_UNKNOWN"); continue; }
    refusalRow(r, "OVERRIDE_INVALID");
    assert.equal("field" in r ? r.field : undefined, field);
  }
  assert.equal(codeOf(policy(w, { text: [o], overrides: [{ target: "STD-2026-9999-x", portion: "1", until: ends }] })), "NO_SUCH_STANDARD");
  assert.equal(codeOf(policy(w, { text: [o], overrides: [{ target: base, portion: "9", until: ends }] })), "PORTION_UNKNOWN");
  const ov = policy(w, { text: [o], portion: { path: "3", content_id: o }, period: { from: "2024-01-01", to: "2040-12-31" },
                         overrides: [{ target: base, portion: "12(a)", until: ends }],
                         force_source: { kind: "court_order", citation: o } });
  assert.equal(ov.ok, true, JSON.stringify(ov).slice(0, 300));
  assert.deepEqual(ov.force_source, { kind: "court_order", citation: o });
  const f = inForceAt(w, { standard: base, date: "2025-06-01" });
  assert.deepEqual([f.state, f.overridden_by], ["overridden", { standard: ov.id, portion: "3" }]);
  /* R7 (K1973): the alias answers exactly the same state, overridden included, one of the four IN_FORCE_STATES */
  assert.deepEqual([inForce(w, base, "2025-06-01").state, IN_FORCE_STATES.includes("overridden")], ["overridden", true]);
  assert.equal(inForceAt(w, { standard: base, date: "2026-01-02" }).state, "in_force", "after the until event");
  assert.equal(inForceAt(w, { standard: base, date: "2023-06-01" }).state, "in_force", "before the overriding policy");
  const overriddenBy = built(w).overridesOf({ standard: base, viewer: V("carol") });
  if (!overriddenBy.ok) return assert.fail(JSON.stringify(overriddenBy).slice(0, 300));
  assert.deepEqual(overriddenBy.overridden_by.map(/** @param {{by: string}} x */ (x) => x.by), [ov.id]);
  const makes = built(w).overridesOf({ standard: ov.id, viewer: V("carol") });
  if (!makes.ok) return assert.fail(JSON.stringify(makes).slice(0, 300));
  assert.deepEqual(makes.makes, [{ target: base, portion: "12(a)", until: { event: ends } }]);
  /* an until event with no when: undetermined, never in force */
  const base2 = recorded(w.declare({ cite: "PEBL § 50", text: [t], portion: { path: "50", content_id: t }, period: { from: "2010-01-01", to: "2040-12-31" } })).id;
  policy(w, { text: [o], period: { from: "2024-01-01", to: "2040-12-31" }, overrides: [{ target: base2, portion: "50", until: nowhen }] });
  const u = inForceAt(w, { standard: base2, date: "2025-06-01" });
  assert.equal(u.state, "undetermined");
  assert.match(whyWords(u.why), /no when the record can read/);
  for (const force_source of [{ kind: "edict", citation: o }, { kind: "contract", citation: t }, { kind: "contract" }])
    refusalRow(policy(w, { text: [o], force_source }), "FORCE_SOURCE_INVALID");
});

test("R39 designation and edition are read from the cite (recogniseSeries' number and edition), a declared one kept with the difference stated, an edition never defaulted; issuer may be a registered entity (NO_SUCH_ENTITY otherwise), read back with its label and sector", () => {
  const w = seeded();
  const r = recorded(w.declare({ cite: MHS, kind: "standard", issuer: "Marlow Harbour Safety Institute" }));
  assert.deepEqual([r.designation, r.edition, r.edition_read.read], ["MHSI Standard 101", "2020", "2020"]);
  const noEd = recorded(w.declare({ cite: "MHS 101", kind: "standard", issuer: "Marlow Harbour Safety Institute" }));
  assert.equal(noEd.edition, null, "never defaulted");
  assert.match(noEd.edition_read.why ?? "", /none is assumed/);
  const d = recorded(w.declare({ cite: MHS, kind: "standard", issuer: "MHSI", edition: "2018", designation: "MHS 101" }));
  assert.deepEqual([d.edition, d.designation], ["2018", "MHS 101"]);
  assert.match(d.edition_read.says ?? "", /recorded as declared; the citation reads 2020/);
  const longEdition = w.declare({ edition: "x".repeat(51) }), noDesignation = w.declare({ designation: "" });
  assert.deepEqual(["field" in longEdition ? longEdition.field : undefined, "field" in noDesignation ? noDesignation.field : undefined], ["edition", "designation"]);
  const ent = w.entity("Ellery Ferries Ltd", { sector: "company" });
  const c = recorded(w.declare({ cite: "EF Rule 3.2", kind: "policy", issuer: ent }));
  assert.deepEqual([c.owner.entity, c.owner.label, c.owner.sector, c.says.owner], [ent, "Ellery Ferries Ltd", "company", "Ellery Ferries Ltd policy"]);
  assert.equal(codeOf(w.declare({ issuer: "ENT-2026-9999" })), "NO_SUCH_ENTITY");
});

test("R40 adoptionRecord records a body's adoption of an edition by a member's act (MACHINE_CANNOT_RELATE, NO_SUCH_STANDARD naming the end, ADOPTION_MODE_UNKNOWN, ADOPTION_NO_EDITION, ADOPTION_NO_CITATION, STANDARD_NO_REASON, in order, each writing nothing); editionInForce answers the edition the body's adoptions put in force on a date, with the adoption and its lag, undetermined where none or two decide it", () => {
  const w = seeded();
  const std = recorded(w.declare({ cite: MHS, kind: "standard", issuer: "MHSI", period: { from: "2020-01-01", to: null } })).id;
  const std2 = recorded(w.declare({ cite: "MHS 101-2023 edition", kind: "standard", issuer: "MHSI", period: { from: "2023-01-01", to: null } })).id;
  const at = w.passage().contentId;
  const ord = recorded(w.declare({ text: [at], issuer: "Port Ellery Selectboard" })).id;
  /** The adoption these tests record, before a test's own fields. @type {{readonly [field: string]: unknown}} */
  const good = { standard: std, act: ord, edition: "2020", from: "2021-07-01", mode: "by_reference", citation: at, reason: REASON,
                 author: V("bob"), viewer: V("bob") };
  /** The adoption with a test's own fields over it. @param {{readonly [field: string]: unknown}} over */
  const goodWith = (over) => ({ ...good, ...over });
  const stranger = w.passage().contentId;
  const before = w.snapshot();
  refusalRow(built(w).adoptionRecord(goodWith({ author: MACHINE })), "MACHINE_CANNOT_RELATE");
  const noStandard = built(w).adoptionRecord(goodWith({ standard: "STD-2026-9999-x" })), noAct = built(w).adoptionRecord(goodWith({ act: "STD-2026-9999-x" }));
  assert.equal("end" in noStandard ? noStandard.end : undefined, "standard");
  assert.equal("end" in noAct ? noAct.end : undefined, "act");
  refusalRow(built(w).adoptionRecord(goodWith({ mode: "by_osmosis" })), "ADOPTION_MODE_UNKNOWN");
  refusalRow(built(w).adoptionRecord(goodWith({ edition: "" })), "ADOPTION_NO_EDITION");
  refusalRow(built(w).adoptionRecord(goodWith({ citation: stranger })), "ADOPTION_NO_CITATION");
  assert.equal(codeOf(built(w).adoptionRecord(goodWith({ reason: "" }))), "STANDARD_NO_REASON");
  assert.equal(codeOf(built(w).adoptionRecord(goodWith({ from: "July 2021" }))), "STANDARD_FIELD_INVALID");
  assert.deepEqual(w.snapshot(), before);
  const a = built(w).adoptionRecord(good);
  assert.equal(a.ok, true, JSON.stringify(a).slice(0, 300));
  assert.deepEqual([a.adoption.body, a.adoption.edition, a.adoption.mode], ["Port Ellery Selectboard", "2020", "by_reference"]);
  const body = "Port Ellery Selectboard";
  const e = edition(built(w).editionInForce({ standard: std, body, date: "2022-01-01" }));
  if (!("adoption" in e)) return assert.fail(JSON.stringify(e).slice(0, 300));
  assert.deepEqual([e.state, e.edition, e.adoption.id, e.lag.days], ["in_force", "2020", a.adoption.id, 547]);
  assert.equal(edition(built(w).editionInForce({ standard: std, body, date: "2021-01-01" })).state, "undetermined", "before any adoption");
  assert.equal(built(w).adoptionRecord(goodWith({ standard: std2, edition: "2023", from: "2024-03-01" })).ok, true);
  const later = edition(built(w).editionInForce({ designation: "MHSI Standard 101", body, date: "2025-01-01" }));
  assert.deepEqual([later.state, "edition" in later ? later.edition : undefined], ["in_force", "2023"], "across the adoptions of one designation");
  const earlier = edition(built(w).editionInForce({ designation: "MHSI Standard 101", body, date: "2023-01-01" }));
  assert.equal("edition" in earlier ? earlier.edition : undefined, "2020");
  /* two adoptions on one day, differing: undetermined naming them */
  assert.equal(built(w).adoptionRecord(goodWith({ edition: "2019", from: "2024-03-01" })).ok, true);
  const two = edition(built(w).editionInForce({ designation: "MHSI Standard 101", body, date: "2025-01-01" }));
  assert.equal(two.state, "undetermined");
  if (two.state !== "undetermined" || !("adoptions" in two)) return assert.fail(JSON.stringify(two).slice(0, 300));
  assert.equal(two.adoptions.length, 2);
  /* an event start with no when */
  const nowhen = w.event();
  built(w).adoptionRecord(goodWith({ standard: std2, edition: "2023", from: { event: nowhen, edge: "start" }, citation: at }));
  assert.equal(edition(built(w).editionInForce({ standard: std2, body, date: "2025-01-01" })).state, "undetermined");
});

test("R41 access is free, reading_room or paywalled (ACCESS_UNKNOWN), a standard kind with none reading undetermined; a reading-room or paywalled standard takes text only from a capture a member made (TEXT_NOT_MEMBER_CAPTURED), and no read answers its words to a caller that is not a member viewer", () => {
  const w = seeded();
  const own = w.passage("bought", { text: "Section 4: inspect the hull yearly." }), machine = w.passage("crawled");
  w.actors[own.capSha] = [V("bob")];
  w.actors[machine.capSha] = [MACHINE];
  assert.deepEqual(ACCESS_STATES, ["free", "reading_room", "paywalled"]);
  refusalRow(w.declare({ access: "members_only" }), "ACCESS_UNKNOWN");
  refusalRow(w.declare({ cite: MHS, kind: "standard", access: "paywalled", text: [machine.contentId] }), "TEXT_NOT_MEMBER_CAPTURED");
  refusalRow(w.declare({ cite: MHS, kind: "standard", access: "paywalled", text: [w.passage().contentId] }), "TEXT_NOT_MEMBER_CAPTURED");
  assert.equal(w.declare({ cite: MHS, kind: "standard", access: "free", text: [machine.contentId] }).ok, true, "free text from any capture");
  const pay = w.declare({ cite: MHS, kind: "standard", access: "paywalled", text: [own.contentId], requires: [own.contentId] });
  assert.equal(pay.ok, true, JSON.stringify(pay).slice(0, 300));
  assert.deepEqual([pay.access, pay.says.access], ["paywalled", WORD("label.standardaccess.paywalled")]);
  assert.equal((readAs(w, pay.id, V("carol")).requires_quoted[0] ?? assert.fail("the requirement is quoted")).text, "Section 4: inspect the hull yearly.");
  const m = readAs(w, pay.id, MACHINE);
  assert.deepEqual([(m.requires_quoted[0] ?? assert.fail("the requirement is quoted")).text, typeof m.text_withheld], [null, "string"], "a machine viewer reads no words");
  assert.equal(recorded(w.declare({ cite: MHS, kind: "standard" })).access, "undetermined");
  assert.equal(recorded(w.declare({ access: "reading_room", text: [own.contentId] })).says.access, WORD("label.standardaccess.reading_room"));
  assert.equal(recorded(w.declare({ access: "free" })).says.access, WORD("label.standardaccess.free"));
  assert.equal(recorded(w.declare()).access, null, "not a standard kind: none stated");
});

test("R41 K5148 a capture's actor names a member whether spelled member:<id> or as the bare id capture records (capture R69); a machine identity never does", () => {
  const w = seeded();
  const bare = w.passage("bare", { text: "Section 5: keep the log." }), stamped = w.passage("stamped"), machine = w.passage("machine"), empty = w.passage("empty");
  w.actors[bare.capSha] = ["bob"];
  w.actors[stamped.capSha] = [V("bob")];
  w.actors[machine.capSha] = ["system", "token:ingest"];
  w.actors[empty.capSha] = ["member:", ""];
  for (const access of ["paywalled", "reading_room"]) {
    assert.equal(w.declare({ cite: MHS, kind: "standard", access, text: [bare.contentId] }).ok, true, `${access}: a bare member id is a member`);
    assert.equal(w.declare({ cite: MHS, kind: "standard", access, text: [stamped.contentId] }).ok, true, `${access}: member:<id> is a member`);
    refusalRow(w.declare({ cite: MHS, kind: "standard", access, text: [machine.contentId] }), "TEXT_NOT_MEMBER_CAPTURED");
    refusalRow(w.declare({ cite: MHS, kind: "standard", access, text: [empty.contentId] }), "TEXT_NOT_MEMBER_CAPTURED");
  }
});

test("R42 a commitment, policy or standard may carry a target {metric, threshold, period, definition}: comparator at_least, at_most or within, an exact decimal value read by calc-grammar, the unit as the text states it, a period or a stated recurrence, a definition passage or \"none\"; TARGET_INVALID names the field; nothing is computed", () => {
  const w = seeded();
  const t = w.passage().contentId, def = w.passage().contentId;
  const good = { metric: { words: "response time", content_id: t }, threshold: { comparator: "at_most", value: "48", unit: "hours" },
                 period: { from: "2025-01-01", to: "2025-12-31" }, definition: def };
  const c = w.declare({ cite: "MCBC 2024-7", kind: "commitment", issuer: "Marlow County Commission", text: [t], target: good });
  assert.equal(c.ok, true, JSON.stringify(c).slice(0, 300));
  const target = c.target ?? assert.fail("the commitment carries its target");
  assert.deepEqual(target.threshold, { comparator: "at_most", value: "48", unit: "hours", as_read: "48" });
  assert.equal("met" in target ? target.met : undefined, undefined, "never computed here");
  const none = recorded(w.declare({ cite: "MCBC 2024-8", kind: "commitment", text: [t], target: { ...good, definition: "none", period: { recurrence: "each quarter", content_id: t } } }));
  const noneTarget = none.target ?? assert.fail("the commitment carries its target");
  assert.deepEqual([noneTarget.definition, noneTarget.definition_says, "recurrence" in noneTarget.period ? noneTarget.period.recurrence : undefined], ["none", tableWord("standards.definition_stated"), "each quarter"]);
  for (const [target, field, kind] of [[good, "kind", "ordinance"], [{ ...good, metric: { words: "x" } }, "metric"],
         [{ ...good, threshold: { ...good.threshold, comparator: "about" } }, "threshold"], [{ ...good, threshold: { ...good.threshold, value: "about 48" } }, "threshold"],
         [{ ...good, threshold: { ...good.threshold, value: "40-50" } }, "threshold"], [{ ...good, threshold: { ...good.threshold, unit: "" } }, "threshold"],
         [{ ...good, period: "2025" }, "period"], [{ ...good, definition: null }, "definition"], [{ ...good, extra: 1 }, "form"]]) {
    const r = w.declare({ cite: "MCBC 2024-9", kind: kind ?? "commitment", text: [t], target });
    refusalRow(r, "TARGET_INVALID");
    assert.equal("field" in r ? r.field : undefined, field, JSON.stringify(target).slice(0, 80));
  }
});

test("R43 bindsAt: binds when the body issued it, adopted it, an incorporating standard binding it, or an imposition puts it in force on the date; otherwise a policy, standard or commitment is a labelled benchmark and a law undetermined, never benchmark by default; impositionRecord and benchmarkDeclare are a member's acts; a declaration never makes a standard bind", () => {
  const w = seeded();
  const body = w.entity("Port Ellery Selectboard"), other = w.entity("Marlow Schools Board");
  const lawText = w.passage().contentId;
  const own = recorded(w.declare({ issuer: body, period: { from: "2020-01-01", to: "2040-12-31" } })).id;
  const pol = recorded(w.declare({ cite: "Board Rule A12", kind: "policy", issuer: other, period: { from: "2020-01-01", to: null } })).id;
  const std = recorded(w.declare({ cite: MHS, kind: "standard", issuer: "MHSI", period: { from: "2020-01-01", to: null } })).id;
  const statute = recorded(w.declare({ cite: "Some Code § 4", kind: "statute", issuer: "State", period: { from: "2020-01-01", to: "2040-12-31" } })).id;
  const law = recorded(w.declare({ cite: "PEBL § 70", text: [lawText], issuer: "State", period: { from: "2022-01-01", to: "2040-01-01" } })).id;
  /** @param {string} standard @param {string} [date] */
  const b = (standard, date = "2025-01-01") => binding(built(w).bindsAt({ standard, body, date, viewer: V("carol") }));
  assert.deepEqual([b(own).state, bindingSaid(b(own)).says.binding], ["binds", WORD("standard.binding.binds", { body: "Port Ellery Selectboard" })]);
  assert.equal(b(own, "2019-01-01").state, "undetermined", "an ordinance not yet in force: a law is never a benchmark by default");
  const bench = bindingSaid(b(pol));
  assert.deepEqual([bench.state, bench.says.binding], ["benchmark", WORD("standard.binding.benchmark", { body: "Port Ellery Selectboard" })]);
  assert.deepEqual([b(statute).state, b(statute).why], ["undetermined", tableWord("standards.whether_law_binds")]);
  /* a member's declaration of a benchmark never makes it bind */
  assert.equal(codeOf(built(w).benchmarkDeclare({ standard: pol, body, reason: "", author: V("bob") })), "STANDARD_NO_REASON");
  assert.equal(codeOf(built(w).benchmarkDeclare({ standard: pol, body, reason: REASON, author: MACHINE })), "MACHINE_CANNOT_DECLARE_STANDARD");
  assert.equal(built(w).benchmarkDeclare({ standard: pol, body, reason: "We compare against it.", author: V("bob") }).ok, true);
  assert.equal(b(pol).state, "benchmark");
  /* an adoption binds from its start */
  const at = w.passage().contentId;
  const act = recorded(w.declare({ cite: "PEBL § 80", text: [at], issuer: body })).id;
  assert.equal(built(w).adoptionRecord({ standard: std, act, edition: "2020", from: "2024-01-01", mode: "by_reference", citation: at, reason: REASON,
                                   author: V("bob") }).ok, true);
  assert.equal(binding(built(w).bindsAt({ standard: std, body: body, date: "2023-06-01" })).state, "benchmark");
  /* the adopting body is the act's issuer (an entity id here); the adopted version states no end and nothing records it
     in force through the date, so whether it binds is undetermined, never binding by default (R20, R51; T37-35) */
  const adopted = binding(built(w).bindsAt({ standard: std, body, date: "2024-06-01" }));
  assert.equal(adopted.state, "undetermined");
  assert.ok(adopted.rests_on.some((x) => "adoption" in x && x.adoption), "names the adoption it rests on");
  /* an imposition by a held law binds from the law's own in-force date */
  /** @type {[{readonly [field: string]: unknown}, string][]} */
  const refusals = [[{ author: MACHINE }, "MACHINE_CANNOT_RELATE"], [{ standard: "STD-2026-9999-x" }, "NO_SUCH_STANDARD"],
                    [{ law: "STD-2026-9999-x" }, "NO_SUCH_STANDARD"], [{ body: "ENT-2026-9999" }, "NO_SUCH_ENTITY"],
                    [{ citation: w.passage().contentId }, "LAW_RELATION_NO_CITATION"], [{ reason: "" }, "STANDARD_NO_REASON"]];
  /** The imposition these rows record, before a row's own fields. @type {{readonly [field: string]: unknown}} */
  const imposed = { standard: statute, body, law, citation: lawText, reason: REASON, author: V("bob"), viewer: V("bob") };
  for (const [args, code] of refusals)
    assert.equal(codeOf(built(w).impositionRecord({ ...imposed, ...args })), code, code);
  assert.equal(built(w).impositionRecord({ standard: statute, body, law, citation: lawText, reason: REASON, author: V("bob") }).ok, true);
  assert.deepEqual(["2021-06-01", "2023-06-01"].map((date) => b(statute, date).state), ["undetermined", "binds"]);
  assert.ok(b(statute, "2023-06-01").rests_on.some((x) => "law" in x && x.law === law), "names what it rests on");
  /* never throws; refusals */
  assert.equal(codeOf(built(w).bindsAt({ standard: "", body, date: "2025-01-01" })), "STANDARD_NO_ID");
  assert.equal(codeOf(built(w).bindsAt({ standard: own, body, date: "x" })), "STANDARD_DATE_INVALID");
  for (const a of [undefined, null, { standard: 7 }]) assert.doesNotThrow(() => built(w).bindsAt(a ?? undefined));
});

test("R45 every read carries says, the members' words of DEC-145 composed from the record: force words beside the provision's own words, binding or benchmark, \"Cited, not seen\" with who and where, \"Looked for, not found\" with the searches, \"Not public\" with whose to release, access, and a policy with its owner; no served sentence calls the text a practice, and none says confidential", () => {
  const w = seeded();
  const c = w.passage();
  const cited = recorded(w.declare({ held: "cited", text: [], cited_by: { captureSha: c.capSha, extent: { kind: "pdf-page", page: 0 } } }));
  assert.equal("held" in cited.says ? cited.says.held : undefined, WORD("label.standardheld.cited"));
  const citedBy = "cited_by" in cited.says ? cited.says.cited_by : undefined;
  assert.equal((citedBy ?? assert.fail("the words name who cited it")).content_id, c.contentId);
  const absent = recorded(w.declare({ held: "absent", text: [], search: { places: ["the clerk"] } }));
  const searched = "searched" in absent.says ? absent.says.searched : undefined;
  assert.deepEqual(["held" in absent.says ? absent.says.held : undefined, (searched ?? assert.fail("the words name the searches")).places], [WORD("label.standardheld.absent"), ["the clerk"]]);
  assert.equal(recorded(policy(w)).says.owner, WORD("standard.policy.owner", { issuer: "Harbour Master" }));
  assert.equal(recorded(w.declare()).says.owner, undefined, "an ordinance carries no policy owner phrase");
  const inList = built(w).standardsIn({ viewer: V("carol") });
  if (!inList.ok) return assert.fail(JSON.stringify(inList).slice(0, 300));
  const listed = inList.items;
  assert.ok(listed.every(/** @param {{says?: unknown}} x */ (x) => x.says && typeof x.says === "object"), "R8 items carry says");
  assert.ok(built(w).standardsAt({ key: "/eli/xx-port-ellery/selectboard/12", viewer: V("carol") }).items.every(/** @param {{says?: unknown}} x */ (x) => x.says), "R32 items carry says");
  const all = JSON.stringify([listed, Object.values(STANDARDS_CHECKS).map((r) => r.translation)]);
  assert.ok(!/practice/i.test(all), "never a practice");
  assert.ok(!/confidential/i.test(all), "never confidential");
});

test("R46 where no active profile is held or the profiles cannot be combined, R3's why names your group's Civicsmith, never the instance", () => {
  const none = recorded(seeded({ profiles: null }).declare());
  assert.equal(sourceWhy(none.source), tableWord("standards.why.group_civicsmith_active"));
  const bad = recorded(seeded({ profiles: ["no-such-profile"] }).declare());
  assert.equal(sourceWhy(bad.source), "the active jurisdiction profiles of your team's Civicsmith could not be combined (UNKNOWN_PROFILE), so no source of standards is known");
  assert.ok(![sourceWhy(none.source), sourceWhy(bad.source)].some((s) => /instance/.test(String(s))));
});

test("R47 R2 a found extent ({capture_sha, extent}, a find's match) is taken as text exactly as its content id (STANDARD_TEXT_UNRESOLVED when content refuses the extent, nothing minted; a row content holds none for is R60's); the optional question is an inquiry the author may see (QUESTION_NOT_HELD otherwise, an unseen one alike), kept beside the standard through supersession, answered only to a viewer who may see it", () => {
  const w = seeded();
  const p = w.passage("found", { text: "Fees are set yearly." });
  const match = { kind: "standard", words: "Fees are set yearly.", capture_sha: p.capSha, extent: { kind: "pdf-page", page: 0 } };
  const r = w.declare({ text: [match] });
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 300));
  assert.deepEqual(r.text, [p.contentId], "the same content id as named directly");
  const rows = w.count("content");
  refusalRow(w.declare({ text: [{ ...match, extent: { kind: "pdf-page", page: 7 } }] }), "STANDARD_TEXT_UNRESOLVED");
  assert.equal(w.count("content"), rows, "an extent content refuses mints nothing (R60)");
  /* the question */
  const q = w.inquiry();
  const P = w.project("Private", "alice");
  const hidden = w.inquiry(P);
  refusalRow(w.declare({ question: "INQ-2026-9999" }), "QUESTION_NOT_HELD");
  refusalRow(w.declare({ question: hidden }), "QUESTION_NOT_HELD");
  refusalRow(w.declare({ question: p.bundleId }), "QUESTION_NOT_HELD");
  const withQ = recorded(w.declare({ question: q }));
  assert.equal(withQ.question, q);
  assert.equal(readAs(w, withQ.id, V("carol")).question, q);
  const alices = w.declare({ question: hidden, author: V("alice"), viewer: V("alice") });
  assert.equal(alices.ok, true);
  assert.equal(readAs(w, alices.id, V("carol")).question, null, "withheld from who may not see it");
  assert.equal(readAs(w, alices.id, V("alice")).question, hidden);
  assert.equal(recorded(w.declare()).question, null);
  const next = recorded(w.declare({ supersedes: withQ.id }));
  assert.equal(readAs(w, withQ.id, V("carol")).question, q, "unchanged by a supersession");
  assert.equal(next.question, null);
});

test("R14 R16 the T35 tables (forces, their withdrawals and proposals, overrides, releases, adoptions, impositions, benchmarks) exist once constructed, are declared explicitly like the others (version_chain, group sight) and are append-only", () => {
  const w = seeded();
  const declared = w.record.declaredTables().filter((d) => d.module === "standards").map((d) => d.name);
  for (const t of ["standard_forces", "standard_force_withdrawals", "standard_force_proposals", "standard_overrides", "standard_releases",
                   "standard_body_adoptions", "standard_impositions", "standard_benchmarks"]) {
    assert.ok(declared.includes(t), t);
    const d = STANDARDS_TABLES.find((x) => x.name === t);
    assert.deepEqual([d?.version_chain, d?.sight], [true, "group"]);
  }
  const t = w.passage("x", { text: "Shall." });
  const p = recorded(policy(w, { text: [t.contentId] })).id;
  const f = forced(built(w).forceDeclare({ standard: p, portion: "3", force: "mandatory", citation: t.contentId, reason: REASON, author: V("bob") }));
  const snap = w.rows(`SELECT * FROM standard_forces`);
  built(w).forceWithdraw({ force: f.force.id, reason: "misread", author: V("bob") });
  assert.deepEqual(w.rows(`SELECT * FROM standard_forces`), snap, "the force row stays as written");
});

test("R35 R37 R38 R40 R43 the ops map holds the T35 acts and reads, stamps from the URL", () => {
  const w = seeded();
  const t = w.passage("x", { text: "Shall." });
  const p = recorded(policy(w, { text: [t.contentId] })).id;
  /** @param {string} q */
  const url = (q) => new URL(`https://plane.test/?viewer=${encodeURIComponent(V("bob"))}&${q}`);
  /** @param {string} q @param {{readonly [field: string]: unknown}} [body] */
  const ops = (q, body = {}) => standardsOps(built(w), url(q), body);
  assert.equal(ops("", { standard: p, portion: "3", force: "mandatory", citation: t.contentId, reason: REASON, author: V("bob") }).standardforce().ok, true);
  const forces = ops(`id=${p}`).forcesof();
  assert.equal("forces" in forces ? forces.forces.length : undefined, 1);
  assert.equal(ops(`id=${p}`).overridesof().ok, true);
  const binds = ops(`id=${p}&body=x&date=2025-01-01`).bindsat();
  assert.equal("state" in binds ? binds.state : undefined, "benchmark");
  const edition = ops(`id=${p}&body=x&date=2025-01-01`).editioninforce();
  assert.equal("state" in edition ? edition.state : undefined, "undetermined");
  const release = ops("", { standard: p, reason: "x", author: V("bob") }).standardrelease();
  assert.equal("reason" in release ? release.reason : undefined, "NOT_HELD_FROM_SOURCE");
  const adoption = ops("", { standard: p, act: p, edition: "1", from: "2020-01-01", mode: "x", citation: t.contentId, reason: REASON, author: V("bob") }).standardadoption();
  assert.equal("reason" in adoption ? adoption.reason : undefined, "ADOPTION_MODE_UNKNOWN");
  assert.deepEqual(IN_FORCE_STATES, ["in_force", "not_in_force", "undetermined", "overridden"]);
  assert.equal(sha("x").length, 64);
});

test("R48 the law services are law-relations' LawRecords, delegated: LAW_RELATIONS, COURT_LINKS, TREATMENTS, CONNECTION_KINDS, CONNECTION_OWNER and IN_FORCE_METHOD are re-exported as the same objects, each law service answers what that module answers, the ops are kept, and law.mjs is gone", async () => {
  const S = await import("../../../src/standards/index.mjs");
  const L = await import("../../../src/law-relations/index.mjs");
  /** @type {("LAW_RELATIONS" | "COURT_LINKS" | "TREATMENTS" | "CONNECTION_KINDS" | "CONNECTION_OWNER" | "IN_FORCE_METHOD")[]} */
  const names = ["LAW_RELATIONS", "COURT_LINKS", "TREATMENTS", "CONNECTION_KINDS", "CONNECTION_OWNER", "IN_FORCE_METHOD"];
  for (const n of names)
    assert.equal(S[n], L[n], n);
  const { existsSync } = await import("node:fs");
  assert.equal(existsSync(new URL("../../../src/standards/law.mjs", import.meta.url)), false);
  const w = seeded();
  const at = w.passage().contentId, bt = w.passage().contentId;
  const a = recorded(w.declare({ cite: "PEBL § 10", text: [at] })).id, b = recorded(w.declare({ cite: "PEBL § 20", text: [bt] })).id;
  const r = built(w).lawRelate({ type: "incorporates", from: a, to: b, citation: at, edition: "2020", reason: REASON, author: V("bob"), viewer: V("bob") });
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 300));
  const relations = built(w).lawRelationsOf({ standard: b, viewer: V("carol") });
  if (!relations.ok) assert.fail(JSON.stringify(relations).slice(0, 300));
  assert.equal(relations.referential[0]?.type, "incorporates");
  assert.equal(codeOf(built(w).lawRelate({ type: "x", from: a, to: b, citation: at, reason: REASON, author: V("bob") })), "LAW_RELATION_UNKNOWN");
  assert.deepEqual(Object.keys(standardsOps(built(w), new URL("https://p.test/"), {})).filter((k) => /^(law|court|stillstanding|citationresolve)/.test(k)).sort(),
                   ["citationresolve", "courtlink", "courttreat", "lawaddresses", "lawpropose", "lawrelate", "lawrelations", "lawwithdraw", "stillstanding"]);
  /* R43 reads the adopted incorporates relation: a standard incorporated by one that binds the body binds it */
  const body = w.entity("Port Ellery Selectboard");
  const own = recorded(w.declare({ cite: "PEBL § 30", text: [bt], issuer: body, period: { from: "2020-01-01", to: "2040-12-31" } })).id;
  const inc = recorded(w.declare({ cite: MHS, kind: "standard", issuer: "MHSI", period: { from: "2020-01-01", to: "2040-12-31" } })).id;
  assert.equal(binding(built(w).bindsAt({ standard: inc, body, date: "2025-01-01" })).state, "benchmark");
  assert.equal(built(w).lawRelate({ type: "incorporates", from: own, to: inc, citation: bt, edition: "2020", reason: REASON, author: V("bob") }).ok, true);
  const bound = binding(built(w).bindsAt({ standard: inc, body, date: "2025-01-01" }));
  assert.equal(bound.state, "binds");
  assert.ok(bound.rests_on.some((x) => "incorporated_by" in x && x.incorporated_by === own));
});
