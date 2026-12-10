/* actions' T45 entry at its interface (T45-27; N828, N855, N858, N879, N880, N883, N884, N892 (a); K2781 (4), K2845,
   K2848–K2850): the gate (R8 amended, R74–R76), addressing (R9 amended, R77–R79, R94), receipt, responses and outcomes
   (R81–R83, R85, R86, R95; R80, R87, R88 moved to `action-records` R4–R6 at T47, read here through it), the misuse guards and recognition (R92, R93), the
   registrations (R97), the view (R10), "what we did" (R66), the machine fence (R33) and the tables (R36).
   Success records are consequences' published `successRecordRead` (R20). Determinations are conformance's own, each made by
   its published fixture (conformance R9, R33) and read through its real `determinationRead`: the states this file reads
   are NC (a held check and another group's accepted finding), CO (compliant), VO (void), SU (superseded by NC's successor
   in the R9 fixture) and PUB (a published finding). Members, entities, events, standards and the jurisdiction view are the
   real modules on the fixture's host. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, V, MACHINE, actionMd, CP } from "./fixture.mjs";
import * as actions from "../../../src/actions/index.mjs";
import * as grammar from "../../../src/action-grammar/index.mjs";
import * as conformance from "../../../src/conformance/index.mjs";
import { combine } from "../../../../jurisdictions/index.mjs";
import { successRecordRead } from "../consequences/fixtures.mjs";
import { determinationBothBases, determinationVariants, determinationRead, voidDetermination } from "../conformance/fixtures.mjs";
/** @import { PromoteAnswer } from "../../../src/promotion/index.mjs" */
/** @import { FrontMap, FrontValue } from "../../../src/record-grammar/frontmatter.mjs" */
/** @import { Entities } from "../../../src/entities/index.mjs" */
/** @import { Membership } from "../../../src/membership/index.mjs" */
/** @import { ReceiptArgs } from "../../../src/action-records/index.mjs" */
/** @import { PromoteOpts, WorldOpts } from "./fixture.mjs" */

const A = "ACTN-2026-0001-a", B = "ACTN-2026-0002-b", C = "ACTN-2026-0003-c", D = "ACTN-2026-0004-d";
const M = V("alice");
/** @param {readonly object[]} list @returns {unknown[]} */
const reasons = (list) => list.map((r) => reasonOf(r));
/** Arguments as a test hands them to an act, read member by member. @typedef {{[member: string]: unknown}} Args */
/* What the write's refusal names beside promotion's own members: this module's step answer as promotion relays it, whose
   members promotion states no kind for; undefined where it names none. */
/** @param {PromoteAnswer} r @returns {unknown} */
const determinationOf = (r) => ("determination" in r ? r.determination : undefined);
/** @param {PromoteAnswer} r @returns {unknown} */
const groundsOf = (r) => ("grounds" in r ? r.grounds : undefined);
/** @param {PromoteAnswer} r @returns {unknown} */
const quickRouteOf = (r) => ("quick_route" in r ? r.quick_route : undefined);
/** @param {PromoteAnswer} r @returns {unknown} */
const entryOf = (r) => ("entry" in r ? r.entry : undefined);
/** The front matter's list `key`, its entry `i`, as the record holds it.
 *  @param {FrontMap | null | undefined} fm @param {string} key @param {number} i @returns {FrontMap} */
const entryAt = (fm, key, i) => {
  const list = fm ? fm[key] : undefined;
  const e = Array.isArray(list) ? list[i] : undefined;
  if (!e || typeof e !== "object" || Array.isArray(e)) assert.fail(`no ${key} entry ${i}`);
  return e;
};
/** A front-matter value's `length`, as the language reads it of that value. @param {FrontValue | undefined} v @returns {unknown} */
const lengthOf = (v) => (typeof v === "string" || Array.isArray(v) ? v.length : v && typeof v === "object" ? v.length : undefined);
/* A member of what an act answers, as the language reads it. actions states its answers as unions whose arms name different
   members, so the member is read where the answer holds it: undefined where it holds none; null or undefined throws the
   TypeError the read itself throws. No runtime change. */
/** @param {unknown} v @param {string} member the member the read names @returns {object} */
const holder = (v, member) => {
  if (v === null || v === undefined) throw new TypeError(`Cannot read properties of ${v} (reading '${member}')`);
  return typeof v === "object" ? v : {};
};
/** @param {unknown} v @returns {unknown} */
const reasonOf = (v) => { const o = holder(v, "reason"); return "reason" in o ? o.reason : undefined; };
/** @param {unknown} v @returns {unknown} */
const keyOf = (v) => { const o = holder(v, "key"); return "key" in o ? o.key : undefined; };
/** @param {unknown} v @returns {unknown} */
const checkOf = (v) => { const o = holder(v, "check"); return "check" in o ? o.check : undefined; };
/** @param {unknown} v @returns {unknown} */
const speakerOf = (v) => { const o = holder(v, "speaker"); return "speaker" in o ? o.speaker : undefined; };
/** @param {unknown} v @returns {unknown} */
const officeStatusOf = (v) => { const o = holder(v, "office_status"); return "office_status" in o ? o.office_status : undefined; };
/** @param {unknown} v @returns {unknown} */
const foundElsewhereOf = (v) => { const o = holder(v, "found_elsewhere"); return "found_elsewhere" in o ? o.found_elsewhere : undefined; };
/** @param {unknown} v @returns {unknown} */
const respondsToOf = (v) => { const o = holder(v, "responds_to"); return "responds_to" in o ? o.responds_to : undefined; };
/** @param {unknown} v @returns {unknown} */
const stagesOf = (v) => { const o = holder(v, "stages"); return "stages" in o ? o.stages : undefined; };
/** @param {unknown} v @returns {unknown} */
const successOf = (v) => { const o = holder(v, "success"); return "success" in o ? o.success : undefined; };
/** @param {unknown} v @returns {unknown} */
const liveOf = (v) => { const o = holder(v, "live"); return "live" in o ? o.live : undefined; };
/** @param {unknown} v @returns {unknown} */
const proposalOf = (v) => { const o = holder(v, "proposal"); return "proposal" in o ? o.proposal : undefined; };
/** @param {unknown} v @returns {unknown} */
const machineWorkOf = (v) => { const o = holder(v, "machine_work"); return "machine_work" in o ? o.machine_work : undefined; };
/** @param {unknown} v @returns {unknown} */
const groundOf = (v) => { const o = holder(v, "ground"); return "ground" in o ? o.ground : undefined; };
/** @param {unknown} v @returns {unknown} */
const groundNotStatedOf = (v) => { const o = holder(v, "ground_not_stated"); return "ground_not_stated" in o ? o.ground_not_stated : undefined; };
/** @param {unknown} v @returns {unknown} */
const owedOf = (v) => { const o = holder(v, "owed"); return "owed" in o ? o.owed : undefined; };
/** @param {unknown} v @returns {unknown} */
const recognitionBasisOf = (v) => { const o = holder(v, "recognition_basis"); return "recognition_basis" in o ? o.recognition_basis : undefined; };
/** @param {unknown} v @returns {unknown} */
const basisOf = (v) => { const o = holder(v, "basis"); return "basis" in o ? o.basis : undefined; };
const SUC_NONE = "SUC-2026-0404";
/* Each fixture numbers its determinations from 0001, so a world holds only determinations whose ids its fixtures do not share:
   VO (void) and PUB (noncompliant on a published finding, not void) from the void fixture; CO (compliant), SU (superseded by NC)
   and NC (noncompliant on a published finding) from the variants fixture. R75 grounds its own, both-basis NC (`both`). */
const REAL = { both: determinationBothBases(), variants: determinationVariants(), voided: voidDetermination(), read: determinationRead() };
const VOIDS = REAL.voided, VARIANTS = REAL.variants;
const VO = VOIDS.voided, PUB = VOIDS.control;
const CO = VARIANTS.compliant, SU = VARIANTS.superseded, NC = VARIANTS.live;
const CAUSES = VOIDS.conformance.determinationRead({ id: VO, viewer: VOIDS.viewer }).void.causes;
const SEES = VOIDS.viewer;
/** A conformance fixture, as far as its module's read. @typedef {{conformance: {determinationRead: (args: {id: unknown, viewer: unknown}) => unknown}}} Home */
/* conformance's `determinationRead` as the participant who sees these reads it, for each id of the fixture it is made in */
/** @param {Map<unknown, Home>} homes */
const reader = (homes) => ({ determinationRead: (/** @type {{id: unknown}} */ { id }) => {
  const home = homes.get(id) || REAL.read;
  return home.conformance.determinationRead({ id, viewer: SEES });
} });
/** @type {[unknown, Home][]} */
const HOMES = [[VO, VOIDS], [PUB, VOIDS], [CO, VARIANTS], [SU, VARIANTS], [NC, VARIANTS]];
const conf = reader(new Map(HOMES));
/* consequences' published success record (its R20): its real read of a live record, and the real refusal for one no record
   holds. `registerOwnActReader` (its R19) is a registry double that keeps what actions registers. */
function consequencesStandIn() {
  const f = successRecordRead();
  /** @type {OwnActReader[]} */
  const readers = [];
  const c = { readers, id: f.id,
    successRecordRead: (/** @type {{id: unknown, viewer?: unknown}} */ { id }) => (id === f.id ? f.read : f.absent),
    registerOwnActReader: (/** @type {OwnActReader} */ fn) => (c.readers.push(fn), { ok: true }) };
  return c;
}
/** The reader of the group's own acts actions registers (consequences R19). @typedef {(args: Args) => unknown} OwnActReader */
/* each determination and success record named by a leg, held as the record's own history */
/** @param {{conf?: object, deps?: object, world?: WorldOpts, ids?: string[]}} [opts] */
function grounded(opts = {}) {
  const cons = consequencesStandIn();
  const w = world({ conformance: opts.conf || conf, deps: { consequences: cons, ...(opts.deps || {}) }, ...(opts.world || {}) });
  for (const id of opts.ids || [NC, CO, VO, SU, PUB])
    assert.equal(w.promote(id, ["---", `id: ${id}`, "object_type: determination", `title: ${id}`, "current_state: recorded",
      'created: "2026-09-01T00:00:00Z"', 'last_updated: "2026-09-01T00:00:00Z"', "---", "", "d", ""].join("\n"),
      { extra: { replay: true } }).ok, true);
  return { w, cons };
}
/** @param {...unknown} ids @returns {string[]} */
const legs = (...ids) => ["action_basis:", ...ids.flatMap((d) => [`  - target: ${d}`, "    kind: rests_on"])];
/** @param {string} id @param {...unknown} ids */
const breach = (id, ...ids) => actionMd(id, [...CP, "action_kind: other", "breach: true", ...legs(...ids)]);
const LEGAL = ["  ground_kind: legal_deadline", '  ground_citation: "Records Act s.6"', "  ground_date: 2026-10-30"];
const IRREVERSIBLE = ["  ground_kind: irreversible_act", '  ground_what: "the council votes to sell the land"', "  ground_when: 2026-10-14T19:00"];
/** @param {readonly string[]} ground @param {string} [reason] @returns {string[]} */
const override = (ground, reason = "the deadline falls first") => ["premise_override:", `  reason: "${reason}"`, ...ground];
/** @param {readonly string[]} [extra] @returns {string[]} */
const press = (extra = []) => ["counterparty:", "  state: named", "  kind: press", "  role: City desk reporter",
  "  organisation: Port Ellery Gazette", ...extra];
/** @param {{membership: Membership}} w @param {...string} ids */
async function members(w, ...ids) {
  for (const id of ids) assert.equal((await w.membership.memberAdd({ memberId: id, cover: id, role: "admin", by: MACHINE })).ok, true);
}
/** @param {{readonly a: {readonly entities: Entities}}} w the world, as far as entities' registry the instance reaches
 *  @param {string} kind @param {string} label @returns {string | undefined} the entity's id, as entities answers it */
function entity(w, kind, label) {
  const r = w.a.entities.createEntity({ kind, label, note: `${label}, registered by the test`, declaredBy: M });
  assert.equal(r.ok, true, JSON.stringify(r));
  if (!r.ok) assert.fail(JSON.stringify(r));
  return r.entity_id;
}

/* ================================================================ the gate: R8, R74, R75, R76 */

test("R8 (T45) (a) a breach action rests on a live determination noncompliant for a standard it names; (b) a void one is refused through conformance R33; asked superseded, void, not noncompliant, per leg", () => {
  const { w } = grounded();
  /** @param {string} id @param {...unknown} ids */
  const r = (id, ...ids) => w.promote(id, breach(id, ...ids));
  const nn = r(A, CO);
  assert.deepEqual([nn.ok, nn.reason, nn.code, determinationOf(nn)], [false, "DETERMINATION_NOT_NONCOMPLIANT", "DETERMINATION_NOT_NONCOMPLIANT", CO]);
  const v = r(A, VO);
  assert.equal(v.reason, "DETERMINATION_VOID");
  assert.deepEqual(v, conformance.determinationVoided(VO, CAUSES), "conformance's own answer (its R33)");
  /* the order: superseded, then void, then not noncompliant */
  assert.deepEqual(reasons([r(A, CO, VO, SU), r(A, CO, VO), r(A, CO)]),
    ["DETERMINATION_SUPERSEDED", "DETERMINATION_VOID", "DETERMINATION_NOT_NONCOMPLIANT"]);
  assert.equal(w.record.head(A), null, "nothing was written");
  /* controls: (a) the same leg on a noncompliant determination lands; (b) a determination not void lands */
  assert.equal(r(A, NC).ok, true);
  assert.equal(r(B, CO, VO, NC).ok, true, "any leg live, not void and noncompliant rests it");
});

test("R8 (T45) (e) a success record consequences reads superseded (live false, a successor named) is no basis: ACTION_BASIS_REFUSED, nothing written", () => {
  const { w, cons } = grounded();
  const read = cons.successRecordRead({ id: cons.id, viewer: M });
  assert.equal(liveOf(successOf(read)), true, "control: the published record reads live, and lands");
  if (!read.ok) return assert.fail(`the published record does not read: ${JSON.stringify(read)}`);
  assert.equal(w.promote(C, actionMd(C, [...CP, "action_kind: other", ...legs(cons.id)])).ok, true);
  /* consequences R20 answers a superseded record ok with `live` false and its successor named under `success` */
  cons.successRecordRead = () => ({ ok: true, success: { ...read.success, live: false, superseded_by: "SUC-2026-0002" } });
  const r = w.promote(D, actionMd(D, [...CP, "action_kind: other", ...legs(cons.id)]));
  assert.equal(r.reason, "ACTION_BASIS_REFUSED");
  assert.equal(w.record.head(D), null, "nothing was written");
});

test("R8 (T45) (d) an overridden action may later gain a leg on a live noncompliant determination: the override stays, the read answers both; (e) a rests_on leg may name a live success record", () => {
  const { w, cons } = grounded();
  assert.equal(w.promote(A, actionMd(A, [...CP, "action_kind: other", "breach: true", ...override(LEGAL)])).ok, true);
  const later = (w.text(A) ?? assert.fail(`${A} holds no text`)).replace("breach: true", `breach: true\n${legs(NC).join("\n")}`);
  assert.equal(w.promote(A, later).ok, true, "a member's revision adds the determination");
  const r = w.a.actionRead({ id: A, viewer: M });
  assert.deepEqual([reasonOf(r.premise_override), r.breach_rests_on], ["the deadline falls first", [NC]]);
  assert.equal(w.promote(A, (w.text(A) ?? assert.fail(`${A} holds no text`)).replace(/premise_override:\n(  .*\n)+/, "")).reason, "PREMISE_OVERRIDE_REWRITTEN",
    "the override stays");
  /* (e) a success record as a rests_on target; one the record does not hold is refused as any unheld target */
  assert.equal(w.promote(B, actionMd(B, [...CP, "action_kind: other", ...legs(cons.id)])).ok, true);
  assert.equal(w.promote(C, actionMd(C, [...CP, "action_kind: other", ...legs(SUC_NONE)])).reason, "ACTION_BASIS_REFUSED");
});

test("R74 the override is {ground, reason}: each ground lands; none, or another kind, is OVERRIDE_NO_GROUND with both grounds and the quick route; a malformed ground OVERRIDE_GROUND_REFUSED; a machine states none; one written before T45 reads ground null", () => {
  const { w } = grounded();
  /** @param {string} id @param {readonly string[]} ground @param {PromoteOpts} [opts] */
  const ov = (id, ground, opts) => w.promote(id, actionMd(id, [...CP, "action_kind: other", "breach: true", ...override(ground)]), opts);
  /* controls: each ground lands */
  assert.equal(ov(A, LEGAL).ok, true);
  assert.equal(ov(B, IRREVERSIBLE).ok, true);
  const none = ov(C, []);
  assert.deepEqual([none.ok, none.reason, none.code, groundsOf(none), quickRouteOf(none)],
    [false, "OVERRIDE_NO_GROUND", "OVERRIDE_NO_GROUND", ["legal_deadline", "irreversible_act"], { kind: "one_finding_case" }]);
  assert.equal(ov(C, ["  ground_kind: hunch"]).reason, "OVERRIDE_NO_GROUND", "another kind");
  assert.equal(ov(C, ["  ground_kind: legal_deadline", '  ground_citation: "Act"', "  ground_date: 2026-02-30"]).reason,
    "OVERRIDE_GROUND_REFUSED", "a date the calendar does not have");
  assert.equal(ov(C, LEGAL, { author: MACHINE }).reason, "MACHINE_CANNOT_OVERRIDE");
  assert.equal(w.record.head(C), null, "nothing was written");
  /* the read and the disclosure carry ground and reason */
  const r = w.a.actionRead({ id: B, viewer: M });
  if (!r.ok) return assert.fail(`the action does not read: ${JSON.stringify(r)}`);
  assert.deepEqual(groundOf(r.premise_override), { kind: "irreversible_act", what: "the council votes to sell the land", when: "2026-10-14T19:00" });
  assert.deepEqual(r.disclosures.map((x) => [x.kind, x.ground && (typeof x.ground === "object" && "kind" in x.ground ? x.ground.kind : undefined), x.reason]), [["override", "irreversible_act", "the deadline falls first"]]);
  /* an override written before T45 reads as written: ground null, the keyed sentence, never re-asked */
  w.promote(D, actionMd(D, [...CP, "action_kind: other", "breach: true", "premise_override:", '  reason: "old"']), { extra: { replay: true } });
  const old = w.a.actionRead({ id: D, viewer: M }).premise_override;
  assert.deepEqual([groundOf(old), keyOf(groundNotStatedOf(old))], [null, "actions.override.ground_not_stated"]);
  assert.equal(w.promote(D, (w.text(D) ?? assert.fail(`${D} holds no text`)).replace("An action.", "Revised.")).ok, true, "carried forward, never re-asked");
});

test("R75 the read answers disclosures: one per distinct held check and per distinct accepted source edition, and the override's; published findings carry none", () => {
  /* conformance's both-basis determination (a held check and another group's accepted finding), beside the published one */
  const BOTH = REAL.both.both;
  /** @type {[unknown, Home][]} */
  const homes = [[BOTH, REAL.both], [PUB, VOIDS]];
  const { w } = grounded({ conf: reader(new Map(homes)), ids: [BOTH, PUB] });
  assert.equal(w.promote(A, breach(A, BOTH)).ok, true);
  /* the values are conformance's own basis (its R9): this edition was imported without its identity or stake, so they read
     as unknown or undetermined, and the disclosure relays exactly that */
  assert.deepEqual(w.a.actionRead({ id: A, viewer: M }).disclosures, [
    { kind: "checked_held", checked_at: "2026-09-28T01:00:00Z" },
    { kind: "accepted", group: "Hayward Parents", edition_date: null, accepted_at: "2026-09-20T00:00:00Z",
      identity: null, stake: "undetermined", matter_stake: "undetermined" }]);
  /* control: an action resting only on published findings answers none */
  assert.equal(w.promote(B, breach(B, PUB)).ok, true);
  assert.deepEqual(w.a.actionRead({ id: B, viewer: M }).disclosures, []);
});

test("R76 the read and actionsFor (basis_void: true) answer basis_void for each void rests_on determination, derived on read; an action over one not void answers []", () => {
  const { w } = grounded();
  assert.equal(w.promote(A, actionMd(A, [...CP, "action_kind: other", ...legs(VO, NC)])).ok, true);
  assert.equal(w.promote(B, actionMd(B, [...CP, "action_kind: other", ...legs(NC)])).ok, true);
  assert.deepEqual(w.a.actionRead({ id: A, viewer: M }).basis_void, [{ determination: VO, causes: CAUSES }]);
  assert.deepEqual(w.a.actionRead({ id: B, viewer: M }).basis_void, [], "control: not void");
  const list = w.a.actionsFor({ viewer: M, basis_void: true });
  assert.deepEqual(list.items.map((/** @type {{id: unknown, basis_void?: unknown}} */ x) => [x.id, x.basis_void]), [[A, [{ determination: VO, causes: CAUSES }]]]);
  assert.equal(actions.actionsOps(w.a, new URL(`https://x/?viewer=${M}&basis_void=true`), null).actions().items.length, 1);
  assert.equal((w.rows(`SELECT COUNT(*) AS n FROM action_field_history WHERE field='basis_void'`)[0] ?? assert.fail("no count")).n, 0, "never written");
});

/* ================================================================ addressing: R9, R77, R78, R79, R94 */

test("R9 (T45) a press addressee may carry holder, kept inside the group: the read and actionsFor only; on another arm COUNTERPARTY_REFUSED; the venue's delivery point beside an office addressee", () => {
  const w = world();
  assert.equal(w.promote(A, actionMd(A, ["action_kind: other", ...press(['  holder: "Jo Reporter"'])])).ok, true);
  assert.deepEqual(w.a.actionRead({ id: A, viewer: M }).press_holder, { name: "Jo Reporter" });
  assert.deepEqual((w.a.actionsFor({ viewer: M }).items[0] ?? assert.fail("no action listed")).holder, { name: "Jo Reporter" });
  const off = w.promote(B, actionMd(B, ["action_kind: other", ...CP, '  holder: "Jo Reporter"']));
  assert.equal(off.reason, "COUNTERPARTY_REFUSED", "an office's holder is read from the lines, never stated");
  /* never in R66's items, whose label names the role and outlet alone */
  w.a.actionCorrespond({ target: A, direction: "sent", at: "2026-09-02", account: "asked", viewer: M, author: M });
  const items = w.a.eventSource({ set: [A], viewer: M });
  assert.ok(!JSON.stringify(items).includes("Jo Reporter"));
  /* the venue's delivery point beside an office addressee, labelled never the addressee */
  assert.equal(w.promote(C, actionMd(C, ["action_kind: bylaw_complaint", ...CP])).ok, true);
  const dp = w.a.actionRead({ id: C, viewer: M }).delivery_point;
  assert.deepEqual([dp.value, dp.citation], ["the front counter of Port Ellery Town Hall", "P.E.B.L. § 7(1)"]);
  assert.match(dp.says, /never the addressee/);
  assert.equal(w.a.actionRead({ id: A, viewer: M }).delivery_point, undefined, "a press addressee: none");
});

test("R77 copied offices: a list lands; the addressee copied is COPIED_IS_ADDRESSEE; a person COUNTERPARTY_REFUSED; a machine MACHINE_CANNOT_SET_COPIED; copied offices are never addressees (R67)", () => {
  const w = world();
  /** @param {...[string, string]} entries */
  const copied = (...entries) => ["copied:", ...entries.flatMap(([role, body]) => ["  - state: named", `    role: ${role}`, `    body: ${body}`])];
  /** @param {string} id @param {readonly string[]} lines */
  const md = (id, lines) => actionMd(id, [...CP, "action_kind: records_request", ...lines]);
  assert.equal(w.promote(A, md(A, copied(["Selectboard", "Port Ellery Selectboard"]))).ok, true, "control: another office");
  assert.deepEqual(w.a.actionRead({ id: A, viewer: M }).copied.map((/** @type {{role: unknown}} */ x) => x.role), ["Selectboard"]);
  assert.equal(w.promote(B, md(B, copied(["Town Clerk", "Town of Port Ellery"]))).reason, "COPIED_IS_ADDRESSEE");
  const person = entity(w, "person", "A private resident");
  assert.equal(w.promote(B, md(B, ["copied:", "  - state: named", "    role: Clerk", "    body: Town", `    entity_id: ${person}`])).reason,
    "COUNTERPARTY_REFUSED");
  const m = w.promote(B, md(B, copied(["Selectboard", "Port Ellery Selectboard"])), { author: MACHINE });
  assert.equal(m.reason, "MACHINE_CANNOT_SET_COPIED");
  /* R67 reads the counterparty only: a duty of a copied office is not triggered by the sending */
  const sb = entity(w, "office", "Selectboard");
  assert.equal(w.promote(C, md(C, ["copied:", "  - state: named", "    role: Selectboard", "    body: Port Ellery Selectboard",
    `    entity_id: ${sb}`])).ok, true);
  w.a.actionCorrespond({ target: C, direction: "sent", at: "2026-09-02", account: "asked", viewer: M, author: M });
  assert.deepEqual(w.a.triggerSource({ duty: { obligor: sb, trigger: {} }, viewer: M }), []);
});

test("R78 partners: organisations by role, stated by a member; an entity naming a person or no organisation PARTNERS_REFUSED; shown in the read; a machine MACHINE_CANNOT_SET_PARTNERS", () => {
  const w = world();
  const org = entity(w, "institution", "Harbour Tenants Union"), person = entity(w, "person", "A private resident");
  /** @param {string} id @param {string | null | undefined} eid */
  const md = (id, eid) => actionMd(id, [...CP, "action_kind: other", "partners:", "  - role: Coordinator",
    "    organisation: Harbour Tenants Union", ...(eid ? [`    entity_id: ${eid}`] : [])]);
  assert.equal(w.promote(A, md(A, org)).ok, true, "control: an organisation entry lands");
  assert.deepEqual(w.a.actionRead({ id: A, viewer: M }).partners, [{ role: "Coordinator", organisation: "Harbour Tenants Union", entity_id: org }]);
  const p = w.promote(B, md(B, person));
  assert.deepEqual([p.reason, entryOf(p)], ["PARTNERS_REFUSED", 0]);
  assert.equal(w.promote(B, md(B, "ENT-2026-9999")).reason, "PARTNERS_REFUSED", "no entity");
  assert.equal(w.promote(B, md(B, null), { author: MACHINE }).reason, "MACHINE_CANNOT_SET_PARTNERS");
  assert.equal(w.record.head(B), null);
});

test("R79 press terms on a press action, stated by a member; each change appended to press_terms_history; on another arm PRESS_TERMS_NOT_PRESS; a machine MACHINE_CANNOT_SET_PRESS_TERMS", () => {
  const w = world();
  /** @param {string} rec */
  const terms = (rec) => ["press_terms:", `  on_record: ${rec}`, "  embargo_until: 2026-10-01T09:00"];
  assert.equal(w.promote(A, actionMd(A, ["action_kind: other", ...press(), ...terms("background")])).ok, true, "control");
  w.clock.ms += 60000;
  assert.equal(w.promote(A, (w.text(A) ?? assert.fail(`${A} holds no text`)).replace("on_record: background", "on_record: on_record")).ok, true);
  const r = w.a.actionRead({ id: A, viewer: M });
  if (!r.ok) return assert.fail(`the action does not read: ${JSON.stringify(r)}`);
  assert.deepEqual(r.press_terms, { on_record: "on_record", embargo_until: "2026-10-01T09:00" });
  assert.deepEqual(r.press_terms_history.map((/** @type {{seq: unknown, value: {on_record: unknown}, by: unknown, at: unknown}} */ h) => [h.seq, h.value.on_record, h.by, h.at]),
    [[1, "background", M, "2026-09-28T12:00:00Z"], [2, "on_record", M, "2026-09-28T12:01:00Z"]]);
  assert.equal(w.promote(B, actionMd(B, ["action_kind: other", ...CP, ...terms("background")])).reason, "PRESS_TERMS_NOT_PRESS");
  assert.equal(w.promote(B, actionMd(B, ["action_kind: other", ...press(), ...terms("background")]), { author: MACHINE }).reason,
    "MACHINE_CANNOT_SET_PRESS_TERMS");
  assert.equal(w.promote(A, (w.text(A) ?? assert.fail(`${A} holds no text`)).replace("An action.", "Revised.")).ok, true, "carried forward");
  const after = w.a.actionRead({ id: A, viewer: M });
  if (!after.ok) return assert.fail(`the action does not read: ${JSON.stringify(after)}`);
  assert.equal(after.press_terms_history.length, 2, "an unchanged revision appends nothing");
});

test("R94 a sent entry may state its speaker, a member, stated by a member; several speakers on one action land; a non-member CONTACT_NOT_A_MEMBER; never in R66's items", async () => {
  const w = world();
  await members(w, "alice", "carol");
  w.action(A);
  /** the act itself, its arguments beside the ones every call here gives @type {typeof w.a.actionCorrespond} */
  const c = (x) => w.a.actionCorrespond({ target: A, direction: "sent", at: "2026-09-02", account: "spoke at the sitting", viewer: M, author: M, ...x });
  const one = c({ speaker: "member:alice" }), two = c({ speaker: "carol" });
  assert.deepEqual([one.ok, speakerOf(one), two.ok, speakerOf(two)], [true, "member:alice", true, "carol"], "control: two speakers");
  assert.deepEqual(w.a.actionRead({ id: A, viewer: M }).entries.map((/** @type {{ord: unknown, speaker: unknown}} */ e) => [e.ord, e.speaker]), [[0, "member:alice"], [1, "carol"]]);
  const no = c({ speaker: "member:nobody" });
  assert.deepEqual([reasonOf(no), checkOf(no)], ["CONTACT_NOT_A_MEMBER", actions.contactNotAMember().check]);
  assert.equal(reasonOf(c({ speaker: "a b" })), "SPEAKER_REFUSED");
  assert.equal(lengthOf((w.fm(A) ?? assert.fail(`${A} holds no front matter`)).correspondence), 2, "nothing written by a refusal");
  /* at the write, a machine revision setting a speaker is refused as a contact is */
  const text = (w.text(A) ?? assert.fail(`${A} holds no text`)).replace("    speaker: carol", "    speaker: member:alice");
  assert.equal(w.promote(A, text, { author: MACHINE }).reason, "MACHINE_CANNOT_SET_CONTACT");
});

/* ================================================================ receipt, responses and outcomes: R80–R83, R85, R86, R95 */

test("R25 the read answers the receipts action-records records (its R4, was R80), oldest first (K2845), and the entry is never rewritten; its op is served by action-records' map (R103)", async () => {
  const w = world();
  const s = w.doc("INFO-2026-0001-d");
  w.action(A);
  w.a.actionCorrespond({ target: A, direction: "sent", at: "2026-09-02", account: "asked", viewer: M, author: M });
  /** @type {ReceiptArgs} */
  const receipt = { target: A, ord: 0, at: "2026-09-03", how: "stamped by the clerk", account: "I saw the stamp", viewer: M, author: M };
  /** @param {ReceiptArgs} x */
  const R = (x) => w.a.records.actionReceipt({ ...receipt, ...x });
  /* the control: none recorded answers none */
  assert.deepEqual(w.a.actionRead({ id: A, viewer: M }).receipts, []);
  const text = w.text(A);
  assert.equal(R({ at: "2026-09-03T10:15" }).ok, true);
  w.clock.ms += 60000;
  assert.equal(R({ kind: "service", party: "the Town Clerk", account: "", artifactSha: s }).ok, true);
  const read = w.a.actionRead({ id: A, viewer: M });
  if (!read.ok) return assert.fail(`the action does not read: ${JSON.stringify(read)}`);
  assert.deepEqual(read.receipts, w.a.records.receiptsOf(A), "read through action-records, unchanged");
  assert.deepEqual(read.receipts.map((/** @type {{ord: unknown, seq: unknown, kind: unknown}} */ x) => [x.ord, x.seq, x.kind]), [[0, 1, "receipt"], [0, 2, "service"]]);
  assert.equal(w.text(A), text, "the entry is never rewritten");
  const op = (await import("../../../src/action-records/index.mjs")).actionRecordsOps(w.a.records, new URL(`https://x/?target=${A}&ord=0&at=2026-09-05&how=post&account=x&viewer=${M}&author=${M}`), null).actionreceipt();
  assert.equal(op.ok, true);
  const after = w.a.actionRead({ id: A, viewer: M });
  if (!after.ok) return assert.fail(`the action does not read: ${JSON.stringify(after)}`);
  assert.equal(after.receipts.length, 3);
});

test("R81 a received entry with an outcome may carry office_status, its status of the view's response statuses for the kind; OFFICE_STATUS_UNKNOWN, OFFICE_STATUS_WITHOUT_OUTCOME; the fixed outcome is never replaced", () => {
  const w = world();
  w.promote(A, actionMd(A, [...CP, "action_kind: bylaw_complaint"]));
  w.a.actionCorrespond({ target: A, direction: "sent", at: "2026-09-02", account: "filed", viewer: M, author: M });
  /** the act itself, its arguments beside the ones every call here gives @type {typeof w.a.actionCorrespond} */
  const r = (x) => w.a.actionCorrespond({ target: A, direction: "received", at: "2026-09-10", account: "the decision", viewer: M, author: M, ...x });
  const ok = r({ stage: "denial", follows: "0", outcome: "denied", officeStatus: { words: "Not upheld after review", status: "not_upheld" } });
  assert.equal(ok.ok, true, JSON.stringify(ok));
  assert.deepEqual(officeStatusOf(ok), { words: "Not upheld after review", status: "not_upheld" });
  const e = w.a.actionRead({ id: A, viewer: M }).entries.find((/** @type {{ord: unknown}} */ x) => x.ord === 1);
  assert.deepEqual(e.office_status, { words: "Not upheld after review", status: "not_upheld" });
  assert.equal(entryAt(w.fm(A), "correspondence", 1).outcome, "denied", "the fixed outcome stands");
  assert.equal(reasonOf(r({ stage: "denial", follows: "0", outcome: "denied", officeStatus: { words: "x", status: "rubber_stamped" } })),
    "OFFICE_STATUS_UNKNOWN");
  assert.equal(reasonOf(r({ officeStatus: { words: "Under review" } })), "OFFICE_STATUS_WITHOUT_OUTCOME");
});

test("R82 reply_owed: false, set by a member with a reason, each change in its history; while false a no_response is NO_REPLY_OWED and the read says so; absent reads owed", () => {
  const w = world();
  /** @param {string} id */
  const no = (id) => w.a.actionCorrespond({ target: id, direction: "no_response", at: "2026-09-20", account: "the window closed", viewer: M, author: M });
  w.action(B);
  assert.equal(no(B).ok, true, "control: absent reads owed");
  assert.equal(w.promote(A, actionMd(A, [...CP, "action_kind: other", "reply_owed: false"])).reason, "REPLY_OWED_REFUSED", "no reason");
  assert.equal(w.promote(A, actionMd(A, [...CP, "action_kind: other", "reply_owed: false", 'reply_owed_reason: "a press statement"']),
    { author: MACHINE }).reason, "MACHINE_CANNOT_SET_REPLY_OWED");
  assert.equal(w.promote(A, actionMd(A, [...CP, "action_kind: other", "reply_owed: no", 'reply_owed_reason: "x"'])).reason, "REPLY_OWED_REFUSED");
  assert.equal(w.promote(A, actionMd(A, [...CP, "action_kind: other", "reply_owed: false", 'reply_owed_reason: "a public statement"'])).ok, true);
  const refused = no(A);
  assert.deepEqual([reasonOf(refused), keyOf(refused)], ["NO_REPLY_OWED", "actions.reply.not_owed"]);
  const read = w.a.actionRead({ id: A, viewer: M });
  if (!read.ok) return assert.fail(`the action does not read: ${JSON.stringify(read)}`);
  const r = read.reply_owed;
  assert.deepEqual([owedOf(r), keyOf(r), r.history.map((/** @type {{value: unknown, reason?: unknown, by: unknown}} */ h) => [h.value, h.reason, h.by])], [false, "actions.reply.not_owed",
    [[false, "a public statement", M]]]);
  assert.equal(owedOf(w.a.actionRead({ id: B, viewer: M }).reply_owed), true);
});

test("R83 a received entry may state found_elsewhere, held as a capture: no responds_to edge is added; without one FOUND_ELSEWHERE_NEEDS_CAPTURE; the same entry without it adds the edge", () => {
  const w = world();
  const s = w.doc("INFO-2026-0001-d"), s2 = w.doc("INFO-2026-0002-e");
  w.action(A);
  /** the act itself, its arguments beside the ones every call here gives @type {typeof w.a.actionCorrespond} */
  const r = (x) => w.a.actionCorrespond({ target: A, direction: "received", at: "2026-09-10", viewer: M, author: M, ...x });
  const fe = r({ artifactSha: s, foundElsewhere: { kind: "press", note: "quoted in the Gazette" } });
  assert.deepEqual([fe.ok, foundElsewhereOf(fe), respondsToOf(fe)], [true, { kind: "press", note: "quoted in the Gazette" }, undefined]);
  assert.equal(lengthOf((w.fm("INFO-2026-0001-d") ?? assert.fail("INFO-2026-0001-d holds no front matter")).references || []), 0, "no edge");
  assert.equal(reasonOf(r({ account: "I read it", foundElsewhere: { kind: "press" } })), "FOUND_ELSEWHERE_NEEDS_CAPTURE");
  assert.equal(reasonOf(r({ artifactSha: s2, foundElsewhere: { kind: "rumour" } })), "FOUND_ELSEWHERE_REFUSED");
  assert.deepEqual(respondsToOf(r({ artifactSha: s2 })), { bundle_id: "INFO-2026-0002-e", already: false }, "control: a direct reply");
});

test("R85 a records request's stage not in its law's listed stages is STAGE_NOT_IN_LAW; a listed stage lands; with no list it lands and reads undetermined", () => {
  const w = world();
  w.action(A, ['law: "Test Stat. § 1.100"']);
  w.action(B, ['law: "Port Ellery Open Government Bylaw"']);
  /** @param {string} id @param {Args} x */
  const c = (id, x) => w.a.actionCorrespond({ target: id, direction: "sent", at: "2026-09-02", account: "asked", viewer: M, author: M, ...x });
  assert.equal(c(A, { stage: "request" }).ok, true, "control: a listed stage");
  const out = c(A, { stage: "fee_waiver_request", follows: "0" });
  assert.deepEqual([reasonOf(out), stagesOf(out)], ["STAGE_NOT_IN_LAW", ["request", "denial", "appeal", "appeal_decision"]]);
  assert.equal(c(B, { stage: "request" }).ok, true);
  assert.equal(c(B, { stage: "fee_waiver_request", follows: "0" }).ok, true, "no stages listed");
  assert.deepEqual(w.a.actionRead({ id: B, viewer: M }).entries.map((/** @type {{stage_in_law: unknown}} */ e) => e.stage_in_law), ["undetermined", "undetermined"]);
  assert.deepEqual(w.a.actionRead({ id: A, viewer: M }).entries.map((/** @type {{stage_in_law: unknown}} */ e) => e.stage_in_law), ["in_law"]);
});

test("R86 follows_action: stated on creation, naming a visible action other than itself; never changed; the read answers follows_action and followed_by; actionsFor takes follows", () => {
  const w = world();
  w.action(A);
  /** @param {string} id @param {string} f */
  const md = (id, f) => actionMd(id, [...CP, "action_kind: other", "follows_action:", `  action: ${f}`, "  ord: 0"]);
  assert.equal(w.promote(B, md(B, A)).ok, true, "control: a visible earlier action");
  assert.deepEqual(w.a.actionRead({ id: B, viewer: M }).follows_action, { action: A, ord: 0 });
  assert.deepEqual(w.a.actionRead({ id: A, viewer: M }).followed_by, [{ action: B, ord: 0 }]);
  assert.deepEqual(w.a.actionsFor({ viewer: M, follows: A }).items.map((/** @type {{id: unknown}} */ x) => x.id), [B]);
  assert.equal(w.promote(C, md(C, C)).reason, "FOLLOWS_ACTION_SELF");
  const hidden = w.promote(C, md(C, "ACTN-2026-0404-x"));
  assert.deepEqual(hidden, { ...actions.noSuchAction("ACTN-2026-0404-x") });
  assert.equal(w.promote(B, (w.text(B) ?? assert.fail(`${B} holds no text`)).replace(`action: ${A}`, `action: ${C}`)).reason, "FOLLOWS_ACTION_REWRITTEN");
  assert.equal(w.promote(D, actionMd(D, [...CP, "action_kind: other"])).ok, true);
  assert.equal(w.promote(D, (w.text(D) ?? assert.fail(`${D} holds no text`)).replace("action_kind: other", `action_kind: other\nfollows_action:\n  action: ${A}`)).reason,
    "FOLLOWS_ACTION_REWRITTEN", "never added by a revision");
});

test("R95 registerResponseListener: one per module; each listener called once after a received entry is promoted, with the action, entry, project, recorder and date; a throw never undoes it; a sent entry or a refused write calls none", () => {
  const w = world();
  w.action(A);
  /** @type {unknown[]} */
  const heard = [];
  assert.deepEqual(w.a.registerResponseListener("plan-work", (/** @type {unknown} */ x) => heard.push(x)), { ok: true, module: "plan-work" });
  assert.equal(reasonOf(w.a.registerResponseListener("plan-work", () => {})), "LISTENER_DECLARED");
  assert.equal(reasonOf(w.a.registerResponseListener("", () => {})), "LISTENER_MALFORMED");
  assert.equal(w.a.registerResponseListener("other", () => { throw new Error("boom"); }).ok, true);
  /** the act itself, its arguments beside the ones every call here gives @type {typeof w.a.actionCorrespond} */
  const c = (x) => w.a.actionCorrespond({ target: A, at: "2026-09-02", account: "x", viewer: M, author: M, ...x });
  assert.equal(c({ direction: "sent" }).ok, true);
  assert.deepEqual(heard, [], "control: a sent entry calls no listener");
  const got = c({ direction: "received", at: "2026-09-04" });
  assert.equal(got.ok, true, "a listener that throws never refuses the entry");
  assert.deepEqual(heard, [{ action: A, ord: 1, project: null, recorder: M, at: "2026-09-04" }]);
  assert.equal(reasonOf(c({ direction: "received", at: "2026-02-31" })), "BAD_DATE");
  assert.equal(heard.length, 1, "a refused write calls nothing");
});

/* ================================================================ scopes and promises: R87, R88 */

test("R66 R25 R30 (T47) confidential is read through action-records.confidential (its R5, was R87): a confidential action is not answered by R66, is answered again once removed, and the read and actionsFor answer it", () => {
  const w = world();
  const office = entity(w, "office", "Town Clerk");
  w.promote(B, actionMd(B, ["counterparty:", "  state: named", "  role: Town Clerk", "  body: Town of Port Ellery", `  entity_id: ${office}`,
    "action_kind: other"]));
  w.a.actionCorrespond({ target: B, direction: "sent", at: "2026-09-02", account: "asked", viewer: M, author: M });
  /** the act itself, its arguments beside the ones every call here gives @type {typeof w.a.records.actionScope} */
  const S = (x) => w.a.records.actionScope({ target: B, confidential: true, reason: "a source's safety", viewer: M, author: M, ...x });
  const src = () => w.a.eventSource({ set: [office], viewer: M });
  assert.equal(src().length, 1, "control: answered while not confidential");
  assert.equal(w.a.actionRead({ id: B, viewer: M }).confidential, false);
  assert.equal(S({}).ok, true);
  assert.equal(w.a.records.confidential(B), true);
  assert.deepEqual(src(), [], "a confidential action is not answered");
  assert.equal(w.a.actionRead({ id: B, viewer: M }).confidential, true, "seen inside the group as before");
  assert.equal((w.a.actionsFor({ viewer: M }).items.find((/** @type {{id: unknown}} */ x) => x.id === B) ?? assert.fail(`${B} is not listed`)).confidential, true);
  assert.equal(S({ confidential: "false", reason: "the source has gone public" }).ok, true);
  assert.equal(src().length, 1, "answered again once removed");
  const read = w.a.actionRead({ id: B, viewer: M });
  assert.deepEqual(read.scope, w.a.records.scopeOf(B), "read through action-records, unchanged");
  assert.deepEqual(read.scope.statements.map((/** @type {{confidential: unknown}} */ x) => x.confidential), [true, false]);
  assert.equal((w.a.actionsFor({ viewer: M }).items.find((/** @type {{id: unknown}} */ x) => x.id === B) ?? assert.fail(`${B} is not listed`)).confidential, false);
});

test("R25 every viewer who sees the action reads the promises action-records records (its R6, was R88), standing apart from ended", () => {
  const w = world();
  w.action(A);
  /** the act itself, its arguments beside the ones every call here gives @type {typeof w.a.records.actionPromise} */
  const P = (x) => w.a.records.actionPromise({ target: A, kind: "anonymity", text: "we will not name the source", viewer: M, author: M, ...x });
  /* the control: none recorded answers none standing and none ended */
  assert.deepEqual(w.a.actionRead({ id: A, viewer: V("bob") }).promises, { standing: [], ended: [] });
  assert.equal(P({}).ok, true);
  P({ kind: "embargo", text: "nothing before the 9th" });
  assert.equal(P({ kind: "anonymity", text: "the source asked to be named", ends: 1 }).ok, true);
  const r = w.a.actionRead({ id: A, viewer: V("bob") }).promises;
  assert.deepEqual(r, w.a.records.promisesOf(A), "read through action-records, unchanged");
  assert.deepEqual(r.standing.map((/** @type {{seq: unknown}} */ p) => p.seq), [2]);
  assert.deepEqual(r.ended.map((/** @type {{seq: unknown, ended_by: {seq: unknown, text: unknown} | undefined}} */ p) => {
    const e = p.ended_by ?? assert.fail(`promise ${String(p.seq)} names no ending`);
    return [p.seq, e.seq, e.text];
  }), [[1, 3, "the source asked to be named"]]);
});

/* ================================================================ guards and recognition: R92, R93 */

test("R92 openItemsWith: the visible open actions to the same office (entity id, else role and body), each with its first sent date and overdue reply, and their count; a non-office answers none with its sentence; an action to another office is not listed", () => {
  const w = world();
  const other = ["counterparty:", "  state: named", "  role: Selectboard", "  body: Port Ellery Selectboard"];
  const clock = ["clock:", '  - text: "reply"', '    description: "d"', "    date: 2026-09-10", "    basis: Act s.2", "    status: pending"];
  w.action(A, clock);
  w.action(B);
  w.promote(C, actionMd(C, [...other, "action_kind: other"]));
  w.action(D);
  w.a.actionCorrespond({ target: A, direction: "sent", at: "2026-09-02", account: "asked", viewer: M, author: M });
  w.a.actionMove({ target: D, to: "abandoned", reason: "dropped", viewer: M, author: M });
  const r = w.a.openItemsWith({ counterparty: { state: "named", role: "Town Clerk", body: "Town of Port Ellery" }, viewer: M });
  assert.deepEqual((r.items ?? assert.fail("no items")).map((/** @type {{action: unknown, first_sent: unknown, clock_overdue: unknown}} */ x) => [x.action, x.first_sent, x.clock_overdue]), [[A, "2026-09-02", true], [B, null, false]],
    "control: C (another office) and D (abandoned) are not listed");
  assert.equal(r.overdue_replies, 1);
  assert.deepEqual((w.a.openItemsWith({ action: A, viewer: M }).items ?? assert.fail("no items")).map((/** @type {{action: unknown}} */ x) => x.action), [B], "by an action: the others");
  const aud = w.a.openItemsWith({ counterparty: { state: "audience", description: "readers" }, viewer: M });
  assert.deepEqual([aud.items, keyOf(aud)], [[], "actions.openitems.not_office"]);
  assert.deepEqual(w.a.openItemsWith({ action: A, viewer: "nobody" }).reason, "NO_SUCH_BUNDLE");
  const op = actions.actionsOps(w.a, new URL(`https://x/?action=${C}&viewer=${M}`), null).openitemswith();
  assert.deepEqual(op.items, []);
});

test("R93 a recognition (the view's shape: recognition) answers recognition_basis: compliant, success or promise_only with its sentence; nothing is refused for it", () => {
  const { w, cons } = grounded();
  /** @param {string} id @param {...unknown} ids */
  const rec = (id, ...ids) => w.promote(id, actionMd(id, [...CP, "action_kind: recognition_letter", ...(ids.length ? legs(...ids) : [])]));
  assert.equal(rec(A, CO).ok, true);
  assert.equal(rec(B, cons.id).ok, true);
  assert.equal(rec(C).ok, true, "nothing is refused for its basis");
  /** @param {string} id */
  const basis = (id) => recognitionBasisOf(w.a.actionRead({ id, viewer: M }));
  assert.deepEqual(basis(A), { basis: "compliant" });
  assert.deepEqual(basis(B), { basis: "success" }, "control: a success-record leg");
  assert.deepEqual([basisOf(basis(C)), keyOf(basis(C))], ["promise_only", "actions.recognition.promise_only"]);
  w.action(D);
  assert.equal(recognitionBasisOf(w.a.actionRead({ id: D, viewer: M })), undefined, "another kind: not asked");
});

/* ================================================================ registrations, view, events, machine fence, tables */

test("R97 at start actions registers once with consequences.registerOwnActReader and standards.registerOwnSendingCheck; each answers the group's own acts and sendings, names back only what it was given; an id of no action is not answered", () => {
  /* the composition root's environment: actions reaches the real standards on its host, as the plane does */
  const { w, cons } = grounded({ deps: { env: {} } });
  const s = w.doc("INFO-2026-0001-d"), other = w.doc("INFO-2026-0002-e");
  w.action(A);
  w.a.actionCorrespond({ target: A, direction: "sent", at: "2026-09-02", artifactSha: s, viewer: M, author: M });
  w.a.actionCorrespond({ target: A, direction: "received", at: "2026-09-04", artifactSha: other, viewer: M, author: M });
  assert.equal(cons.readers.length, 1, "registered once");
  assert.deepEqual((cons.readers[0] ?? assert.fail("no reader registered"))({ ids: [A, s, other, "INFO-2026-0001-d", "ACTN-2026-0404-x"], viewer: "nobody" }), [A, s],
    "whatever the viewer; a received capture and an id of no action are not answered");
  /* the real standards: actions holds its check */
  const std = w.a.standards;
  if (!std) return assert.fail("actions reaches no standards");
  if (typeof std.registerOwnSendingCheck !== "function") return assert.fail("standards states no registerOwnSendingCheck");
  assert.equal(reasonOf(std.registerOwnSendingCheck("monitoring", () => false)), "LISTENER_DECLARED");
  assert.deepEqual([w.a.ownSending({ captureSha: s }), w.a.ownSending({ captureSha: other })], [true, false]);
  assert.equal(actions.actionsOf(w.host), w.a);
  assert.equal(cons.readers.length, 1, "a second actionsOf registers nothing");
  /* a host given neither, and no environment, registers with neither (its composer makes them) */
  const bare = world({ deps: { consequences: undefined } });
  const bareStd = bare.a.standards;
  if (!bareStd) return assert.fail("the bare host's actions reaches no standards");
  if (typeof bareStd.registerOwnSendingCheck !== "function") return assert.fail("the bare host's standards states no registerOwnSendingCheck");
  const registered = bareStd.registerOwnSendingCheck("monitoring", () => false);
  if (typeof registered !== "object" || registered === null || !("ok" in registered))
    return assert.fail(`the registration answers no ok: ${JSON.stringify(registered)}`);
  assert.equal(registered.ok, true);
});

test("R10 the kinds read the group's governing view (local-facts R12): with no group rule, byte-identical to combine's; with no profile, the product's alone", () => {
  const w = world();
  assert.equal(JSON.stringify(w.a.kinds()), JSON.stringify(grammar.actionKinds(combine(["test-port-ellery"]).view)));
  assert.deepEqual(world({ profiles: null }).a.kinds(), [...grammar.PRODUCT_KINDS]);
});

test("R66 (T45) the event source never answers a confidential act, a counsel matter, an action never sent or a move before its first sending, for any caller; under audience public only the outward acts, each marked public", () => {
  const P = "PROJ-2026-0001-counsel";
  const roster = { projectScope: (/** @type {unknown} */ p) => ({ scope: p === P ? "counsel_matter" : "none", since: null, by: null }) };
  const w = world({ deps: { projectRoster: roster } });
  const office = entity(w, "office", "Town Clerk");
  const cp = ["counterparty:", "  state: named", "  role: Town Clerk", "  body: Town of Port Ellery", `  entity_id: ${office}`];
  for (const id of [A, B, C]) assert.equal(w.promote(id, actionMd(id, [...cp, "action_kind: other"])).ok, true);
  w.record.bundleInfo = ((orig) => (/** @type {string} */ id) => (id === C ? { ...(orig(id) ?? assert.fail(`${C} is held`)), project: P } : orig(id)))(w.record.bundleInfo.bind(w.record));
  w.a.actionMove({ target: A, to: "active", reason: "planned", viewer: M, author: M });
  w.clock.ms = Date.parse("2026-10-01T12:00:00Z");
  for (const [id, d] of [[A, "2026-09-30"], [C, "2026-09-30"]])
    w.a.actionCorrespond({ target: id, direction: "sent", at: d, account: "asked", viewer: M, author: M });
  w.a.actionCorrespond({ target: A, direction: "received", at: "2026-10-01", account: "reply", viewer: M, author: M });
  w.a.actionMove({ target: A, to: "awaiting_response", reason: "sent", viewer: M, author: M });
  /** the source itself, its ask beside the set and viewer every call here gives @type {typeof w.a.eventSource} */
  const src = (x) => w.a.eventSource({ set: [office], viewer: M, ...x });
  assert.deepEqual(src().map((i) => [i.ref, i.kind]), [[`${A}#correspondence/0`, "correspondence_sent"],
    [`${A}#correspondence/1`, "correspondence_received"], [`${A}#move/1`, "move"]],
    "B was never sent; C is a counsel matter's; A's move before its sending is left out");
  assert.ok(src().every((i) => !("public" in i)));
  assert.deepEqual(src({ audience: "public" }).map((i) => [i.ref, i.public]), [[`${A}#correspondence/0`, true], [`${A}#move/1`, true]],
    "a received entry is not an outward act");
  /* control: the same counsel action in a project of scope none is answered */
  roster.projectScope = () => ({ scope: "none", since: null, by: null });
  assert.ok(src().some((i) => i.ref.startsWith(C)));
  /* through the real events module, as case-authoring asks it */
  const events = w.a.events;
  if (!events) return assert.fail("actions reaches no events module");
  const lane = events.timeline({ set: [office], viewer: M, audience: "public" }).ours.sources.find((/** @type {{source: unknown}} */ x) => x.source === "actions");
  assert.ok(lane.items.length && lane.items.every((/** @type {{public: unknown}} */ i) => i.public === true), JSON.stringify(lane));
});

test("R33 (T45) a machine credential states no override ground, partners, copied offices, press terms, reply_owed or speaker", () => {
  const { w } = grounded();
  w.action(A);
  w.a.actionCorrespond({ target: A, direction: "sent", at: "2026-09-02", account: "asked", viewer: M, author: M });
  /** @param {readonly string[]} lines */
  const mach = (lines) => w.promote(B, actionMd(B, [...CP, "action_kind: other", ...lines]), { author: MACHINE }).reason;
  assert.deepEqual([mach(["breach: true", ...override(LEGAL)]),
    mach(["partners:", "  - role: Chair", "    organisation: Union"]),
    mach(["copied:", "  - state: named", "    role: Selectboard", "    body: Port Ellery Selectboard"]),
    mach(["reply_owed: false", 'reply_owed_reason: "x"']),
    reasonOf(w.a.actionCorrespond({ target: A, direction: "sent", at: "2026-09-03", account: "a", speaker: "alice", viewer: MACHINE, author: MACHINE }))],
    ["MACHINE_CANNOT_OVERRIDE", "MACHINE_CANNOT_SET_PARTNERS", "MACHINE_CANNOT_SET_COPIED", "MACHINE_CANNOT_SET_REPLY_OWED",
     "MACHINE_CANNOT_CORRESPOND"]);
  assert.equal(w.promote(C, actionMd(C, ["action_kind: other", ...press(), "press_terms:", "  on_record: background"]), { author: MACHINE }).reason,
    "MACHINE_CANNOT_SET_PRESS_TERMS");
  assert.equal(w.record.head(B), null);
});

test("R33 (T47) that a machine never records a receipt, sets a scope or records a promise, and may propose laws, a tier and what a request seeks stored apart, is action-records' (its R12), reached on this module's instance", () => {
  const w = world();
  w.action(A, ["risk_tier: 1"]);
  w.a.actionCorrespond({ target: A, direction: "sent", at: "2026-09-02", account: "asked", viewer: M, author: M });
  const r = w.a.records;
  assert.deepEqual(reasons([r.actionScope({ target: A, confidential: true, reason: "r", viewer: MACHINE, author: MACHINE }),
    r.actionPromise({ target: A, kind: "other", text: "t", viewer: MACHINE, author: MACHINE }),
    r.actionReceipt({ target: A, ord: 0, at: "2026-09-03", how: "h", account: "a", viewer: MACHINE, author: MACHINE })]),
    ["MACHINE_CANNOT_SET_SCOPE", "MACHINE_CANNOT_RECORD_PROMISE", "MACHINE_CANNOT_CORRESPOND"]);
  const text = w.text(A);
  const tier = r.actionRiskPropose({ target: A, tier: 3, basis: "b", proposer: MACHINE, viewer: MACHINE });
  assert.deepEqual([tier.ok, machineWorkOf(proposalOf(tier)), w.a.actionRead({ id: A, viewer: M }).risk_tier], [true, true, 1], "stored apart");
  assert.equal(w.text(A), text, "a proposal writes nothing of the action");
  /* the control: a member records each */
  assert.ok([r.actionScope({ target: A, confidential: true, reason: "r", viewer: M, author: M }),
    r.actionPromise({ target: A, kind: "other", text: "t", viewer: M, author: M }),
    r.actionReceipt({ target: A, ord: 0, at: "2026-09-03", how: "h", account: "a", viewer: M, author: M })].every((/** @type {{ok: unknown}} */ x) => x.ok));
});

test("R36 (T47) this module's tables are action_basis, correspondence, action_quotes, action_overrides and action_field_history; the seven moved are action-records' (T50: action_stakes, its R17), created and declared at this module's creation; each purges with the action", async () => {
  const { ACTION_RECORDS_TABLES } = await import("../../../src/action-records/index.mjs");
  assert.deepEqual([...actions.ACTIONS_TABLES], ["action_basis", "correspondence", "action_quotes", "action_overrides", "action_field_history"]);
  const moved = ["action_law_proposals", "action_risk_proposals", "action_seeks_proposals", "action_receipts", "action_scopes", "action_promises", "action_stakes"];
  assert.deepEqual([...ACTION_RECORDS_TABLES].sort(), [...moved].sort());
  for (const t of moved) assert.ok(!actions.ACTIONS_TABLES.includes(t), t);
  const w = world();
  w.action(A, ["reply_owed: false", 'reply_owed_reason: "a statement"']);
  w.a.actionCorrespond({ target: A, direction: "sent", at: "2026-09-02", account: "asked", viewer: M, author: M });
  w.a.records.actionReceipt({ target: A, ord: 0, at: "2026-09-03", how: "by hand", account: "handed over", viewer: M, author: M });
  w.a.records.actionScope({ target: A, confidential: true, reason: "r", viewer: M, author: M });
  w.a.records.actionPromise({ target: A, kind: "other", text: "t", viewer: M, author: M });
  const tables = ["action_receipts", "action_scopes", "action_promises", "action_field_history", "correspondence"];
  for (const t of tables) assert.equal((w.rows(`SELECT COUNT(*) AS n FROM ${t} WHERE bundle_id=?`, A)[0] ?? assert.fail(`${t}: no count`)).n, 1, t);
  w.record.purge({ bundleId: A });
  for (const t of tables) assert.equal((w.rows(`SELECT COUNT(*) AS n FROM ${t} WHERE bundle_id=?`, A)[0] ?? assert.fail(`${t}: no count`)).n, 0, t);
});

/** @template R @param {string} code @param {R} row @returns {[string, R]} */
const pair = (code, row) => [code, row];

test("R8 R74 R77 R78 R79 R82 R85 R86 (T45) each code this module mints has its row in action-grammar's C-117 (R9), and each row naming this module names a region its source holds", async () => {
  const { readFileSync } = await import("node:fs");
  const src = readFileSync(new URL("../../../src/actions/index.mjs", import.meta.url), "utf8");
  /* a row naming this file whose code this source no longer mints: its act moved (to action-holds, T45, K2781 (1); entities,
     T48, R104; action-records, T50, R107), and action-grammar re-points the row, reported at this job's COMPLETE. Read from the
     source of the modules it went to, so every row this module still mints is held to its region. */
  const { readdirSync } = await import("node:fs");
  const elsewhere = ["action-holds", "entities", "action-records"].map((dir) => {
    const at = new URL(`../../../src/${dir}/`, import.meta.url);
    return readdirSync(at).filter((f) => f.endsWith(".mjs")).map((f) => readFileSync(new URL(f, at), "utf8")).join("\n");
  }).join("\n");
  const MOVED = { has: (/** @type {string} */ code) => !src.includes(`"${code}"`) && elsewhere.includes(`"${code}"`) };
  /* K3128 (T48): the rows are read through the census (`test/system/row-census.mjs`, promotion R50), as every module's are,
     not through a table this test names; the regions are then looked up in the file each row's `where` names. */
  const { censusRows } = await import("../../system/row-census.mjs");
  const root = new URL("../../../../", import.meta.url).pathname;
  const rows = (await censusRows(root)).rows
    .filter((r) => typeof r.where === "string" && r.where.startsWith("src/actions/index.mjs ") && !MOVED.has(r.code))
    .map((r) => pair(r.code, r));
  assert.ok(rows.length > 0, "the census holds rows naming this module");
  for (const [code, r] of rows) {
    const [fn, region] = (r.where ?? assert.fail(`${code}: its row names no where`)).slice("src/actions/index.mjs ".length).split(" > ");
    assert.ok(src.includes(`DEC-49 REGION ${region} `) || src.includes(`DEC-49 REGION ${region}\n`) || src.includes(`DEC-49 REGION ${region} */`), `${code}: ${region}`);
    assert.ok(src.includes(`END DEC-49 REGION ${region}`), `${code}: its region ends`);
    assert.ok(new RegExp(`(^|\\s)${(fn ?? assert.fail(`${code}: its where names no function`)).replace(/[#$]/g, "\\$&")}\\(`, "m").test(src), `${code}: ${fn}`);
  }
  for (const code of ["DETERMINATION_NOT_NONCOMPLIANT", "OVERRIDE_NO_GROUND", "MACHINE_CANNOT_SET_COPIED", "MACHINE_CANNOT_SET_PARTNERS",
                      "PARTNERS_REFUSED", "MACHINE_CANNOT_SET_PRESS_TERMS", "MACHINE_CANNOT_SET_REPLY_OWED",
                      "NO_REPLY_OWED", "STAGE_NOT_IN_LAW", "FOLLOWS_ACTION_REWRITTEN"])
    assert.ok(rows.some(([c]) => c === code), `${code} has its row`);
});

test("R97 over the real consequences (its R19): actions' reader is the one registered; a second registration is refused naming actions", () => {
  const w = world({ deps: { env: {} } });
  const again = (w.a.consequences ?? assert.fail("no consequences")).registerOwnActReader(() => [], "monitoring");
  assert.deepEqual([again.ok, reasonOf(again), again.module], [false, "LISTENER_DECLARED", "actions"]);
  w.action(A);
  assert.deepEqual(w.a.ownActIds({ ids: [A, "ACTN-2026-0404-x"] }), [A], "control: an id of no action is not answered");
});
