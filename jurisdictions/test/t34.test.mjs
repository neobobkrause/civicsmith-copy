/* jurisdictions, T34 (T34-2): the `body` and `office` spaces (R3), the vote-value and response-status vocabularies (R58),
 * a counterparty's identifiers (R59), the MemberType map (R60), the held profiles' schemes and Oakland's measured data
 * (R61) and the test profile (R62). Tested at the module's interface: validate, combine, get. Oakland's Legistar facts are
 * checked against legistar-reader's captured rows (2026-10-05), the measurement they rest on. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { get, validate, combine, SPACES, VOCABULARY } from "../index.mjs";
import { applyForm, walkFacts, loose } from "./helpers.mjs";
/** @import { Profile, View, Combination, Validation, Vocabulary, VocabularyEntry, Counterparty, Within, SchemeId, Space, SpaceForm, IdentifierScheme } from "../types.mjs" */
/** @typedef {"vote_values" | "response_statuses" | "member_types" | "body_variants"} VocabKey */
/** @typedef {"body" | "office" | "institution"} SpaceName */
/** @typedef {"ids" | "within" | "organisation"} CpKey */
/** @typedef {(p: Profile) => void} Edit */
/** A row of legistar-reader's captured Bodies (the fields read here). @typedef {{ BodyId: number, BodyName: string }} BodyRow */
/** A row of legistar-reader's captured OfficeRecords (the fields read here).
 *  @typedef {{ OfficeRecordId: number, OfficeRecordBodyId: number, OfficeRecordBodyName: string, OfficeRecordPersonId: number | null,
 *    OfficeRecordFullName: string, OfficeRecordMemberType: string | null }} OfficeRecordRow */
/** A row of legistar-reader's captured Persons (the fields read here). @typedef {{ PersonId: number }} PersonRow */

const FIRST = "oakland-alameda";
const TEST = "test-port-ellery";
/** @type {CpKey[]} */
const KEYS = ["ids", "within", "organisation"];
/** A value the test reads is there (it is, in the passing run).
 *  @template T @param {T | undefined | null} x @returns {T} */
const must = (x) => { assert.ok(x != null); return x; };
/** @param {string} id @returns {Profile} */
const held = (id) => { const p = get(id); assert.ok(p, id); return p; };
/** @param {Combination} c @returns {View} */
const viewOf = (c) => must(c.view);
/** @param {Profile} p @returns {Vocabulary} */
const vocabOf = (p) => must(p.vocabulary);
/** @param {Profile} p @param {VocabKey} key @returns {VocabularyEntry[]} */
const entries = (p, key) => must(vocabOf(p)[key]);
/** @param {Profile} p @param {VocabKey} key @param {number} i @returns {VocabularyEntry} */
const entryAt = (p, key, i) => must(entries(p, key)[i]);
/** @param {Profile} p @param {SpaceName} sp @returns {Space} */
const spaceOf = (p, sp) => must(must(p.spaces)[sp]);
/** @param {Profile} p @param {SpaceName} sp @param {number} i @returns {SpaceForm} */
const formAt = (p, sp, i) => must(spaceOf(p, sp).forms[i]);
/** The space a scheme names, by its name. @param {Profile} p @param {string} name @returns {Space | undefined} */
const spaceNamed = (p, name) => Object.entries(must(p.spaces)).find(([k]) => k === name)?.[1];
/** @param {Validation} r @param {string} code @param {string} [path] @returns {boolean} */
const hasError = (r, code, path) => r.errors.some((e) => e.code === code && (path == null || e.path === path));
/** @param {Edit} fn @returns {Validation} */
const breakT = (fn) => { const p = held(TEST); fn(p); return validate(p); };
/** @param {Edit} fn @returns {Validation} */
const breakF = (fn) => { const p = held(FIRST); fn(p); return validate(p); };
/** @param {Edit} fn @returns {Profile} */
const other = (fn) => { const p = held(TEST); p.id = "test-other"; p.name = "Other (test)"; p.covers = ["Other"]; fn(p); return p; };
/** @param {object} o @param {string} k @returns {boolean} */
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
/** @param {Profile} p @param {string} role @returns {Counterparty} */
const cp = (p, role) => { const c = must(p.counterparties).find((x) => x.role === role); assert.ok(c, role); return c; };
/** @param {string} name @returns {unknown} */
const capture = (name) => JSON.parse(readFileSync(new URL(`../../legistar-reader/test/fixtures/${name}`, import.meta.url), "utf8"));
const BODIES = /** @type {{ body: BodyRow[] }} */ (capture("bodies.json")).body;
const OFFICE_RECORDS = [...(/** @type {{ body: OfficeRecordRow[] }} */ (capture("officerecords-0.json"))).body,
  ...(/** @type {{ body: OfficeRecordRow[] }} */ (capture("officerecords-1.json"))).body];
const PERSONS = /** @type {{ body: PersonRow[] }} */ (capture("persons.json")).body;
/* A value read in a scheme's form, as id-spaces reads it (helpers' independent R3). */
/** @param {Profile} p @param {string} scheme @param {string} value @returns {string | null} */
const reads = (p, scheme, value) => {
  const x = must(p.identifier_schemes).find((s) => s.scheme === scheme);
  assert.ok(x, scheme);
  const f = must(spaceNamed(p, x.space)).forms.find((y) => y.form === x.form);
  return applyForm(f, value);
};

/* ============================================================================================== */
/* R3: the body and office spaces.                                                                 */

test("R3 T34 spaces: body and office are known spaces, judged with R3's forms, carried in the view", () => {
  /** @type {SpaceName[]} */
  const BO = ["body", "office"];
  for (const sp of BO) {
    assert.ok(SPACES.includes(sp), sp);
    for (const id of [FIRST, TEST]) assert.ok(spaceOf(held(id), sp).forms.length, `${id} ${sp}`);
    assert.ok(hasError(breakT((p) => { formAt(p, sp, 0).pattern = { re: "(" }; }), "PATTERN_INVALID", `spaces.${sp}.forms[0].pattern`), sp);
    assert.ok(hasError(breakT((p) => { formAt(p, sp, 0).normal = [{ group: 3 }]; }), "NORMAL_INVALID", `spaces.${sp}.forms[0].normal[0]`), sp);
    assert.ok(hasError(breakT((p) => { spaceOf(p, sp).forms.push({ ...formAt(p, sp, 0) }); }), "DUPLICATE_FORM", `spaces.${sp}.forms[1].form`), sp);
    assert.ok(hasError(breakT((p) => { spaceOf(p, sp).kinds = []; }), "UNKNOWN_SECTION", `spaces.${sp}.kinds`), `${sp}: kinds are enactment's only`);
    assert.ok(hasError(breakT((p) => { delete loose(formAt(p, sp, 0)).basis; }), "BASIS_MISSING", `spaces.${sp}.forms[0].basis`), sp);
    assert.ok(spaceOf(viewOf(combine([FIRST])), sp).forms.every((f) => f.profile === FIRST), sp);
  }
  /* a crosswalk may join two forms of one of them, as of any space */
  assert.ok(breakT((p) => {
    spaceOf(p, "body").forms.push({ form: "harbour-body", pattern: { re: "^H(\\d)$" }, normal: ["H", { group: 1 }], basis: "TEST" });
    must(p.crosswalks).push({ space: "body", forms: ["minute-body", "harbour-body"], pairs: [["B-01", "H1"]], source: "1a".repeat(32), basis: "TEST" });
  }).ok);
  /* the first profile's forms read every captured BodyId and OfficeRecordId, and nothing that is not a number */
  const f = held(FIRST);
  const body = formAt(f, "body", 0), office = formAt(f, "office", 0);
  for (const b of BODIES) assert.equal(applyForm(body, String(b.BodyId)), String(b.BodyId));
  for (const r of OFFICE_RECORDS) assert.equal(applyForm(office, String(r.OfficeRecordId)), String(r.OfficeRecordId));
  for (const bad of ["", "B1", "1.5", "-1", "12345678"]) { assert.equal(applyForm(office, bad), null, bad); }
  for (const bad of ["", "x1", "1234567"]) assert.equal(applyForm(body, bad), null, bad);
});

/* ============================================================================================== */
/* R58: vote values and response statuses.                                                         */

test("R58 vote_values {value, label, citation, basis} and response_statuses {status, label, citation, basis}: known keys, none twice, VALUE_INVALID otherwise", () => {
  /** @type {["vote_values" | "response_statuses", "value" | "status"][]} */
  const DATA = [["vote_values", "value"], ["response_statuses", "status"]];
  /** @type {("label" | "citation")[]} */
  const TEXTS = ["label", "citation"];
  for (const [key, name] of DATA) {
    const at = `vocabulary.${key}[0]`;
    assert.ok(VOCABULARY.includes(key), key);
    assert.ok(!hasError(validate(held(TEST)), "UNKNOWN_VOCABULARY"), key);
    for (const good of ["aye", "no_vote", "a1"]) assert.ok(breakT((p) => { entryAt(p, key, 0)[name] = good; }).ok, `${key} ${good}`);
    for (const bad of ["Aye", "1st", "no vote", "", 3, null, undefined])
      assert.ok(hasError(breakT((p) => { loose(entryAt(p, key, 0))[name] = bad; }), "VALUE_INVALID", `${at}.${name}`), `${key} ${String(bad)}`);
    assert.ok(hasError(breakT((p) => { entryAt(p, key, 1)[name] = must(entryAt(p, key, 0)[name]); }), "VALUE_INVALID", `vocabulary.${key}[1].${name}`), `${key}: twice`);
    for (const f of TEXTS) for (const bad of ["", "  ", 3, undefined])
      assert.ok(hasError(breakT((p) => { loose(entryAt(p, key, 0))[f] = bad; }), "VALUE_INVALID", `${at}.${f}`), `${key} ${f} ${String(bad)}`);
    assert.ok(hasError(breakT((p) => { delete loose(entryAt(p, key, 0)).basis; }), "BASIS_MISSING", `${at}.basis`), key);
    assert.ok(hasError(breakT((p) => { entryAt(p, key, 0).pattern = { re: "x" }; }), "UNKNOWN_SECTION", `${at}.pattern`), `${key}: data, not a pattern`);
    assert.ok(hasError(breakT((p) => { loose(entries(p, key))[0] = "aye"; }), "VALUE_INVALID", at), key);
    assert.ok(hasError(breakT((p) => { loose(vocabOf(p))[key] = {}; }), "VALUE_INVALID", `vocabulary.${key}`), key);
    assert.ok(hasError(breakF((p) => { vocabOf(p)[key] = [{ [name]: "x", label: "X", citation: "C", basis: "TEST" }]; }), "BASIS_INVALID", `${at}.basis`), `${key}: TEST only in a test profile`);
    assert.ok(breakF((p) => { vocabOf(p)[key] = [{ [name]: "x", label: "X", citation: "C", basis: "M-1" }]; }).ok, `${key} in a real profile`);
    /* unioned in combine (R14, R55): order kept, an equal entry kept once with both bases, a new one added */
    const u = combine([TEST, other((b) => {
      entryAt(b, key, 0).basis = "TEST";
      entries(b, key).push({ [name]: "recused", label: "Recused", citation: "Other § 1", basis: "TEST" });
    })]);
    assert.deepEqual(u.conflicts, []);
    const v = entries(viewOf(u), key);
    assert.deepEqual(v.map((e) => e[name]), [...entries(held(TEST), key).map((e) => e[name]), "recused"], key);
    assert.deepEqual(must(must(v[0]).bases).map((b) => b.profile), [TEST, "test-other"], key);
    assert.equal(must(v.at(-1)).profile, "test-other");
    /* a different label under one value is a different entry: unioned, never chosen between */
    const l = combine([TEST, other((b) => { entryAt(b, key, 0).label = "Another label"; })]);
    assert.deepEqual(l.conflicts, []);
    assert.equal(entries(viewOf(l), key).filter((e) => e[name] === entryAt(held(TEST), key, 0)[name]).length, 2, key);
    /* no default: a profile that gives none supplies none, and the view has none */
    /* the first profile gives no vote values; its response statuses are Penal Code § 933.05's, for the grand jury (R85, T45) */
    if (key === "vote_values") assert.equal(vocabOf(viewOf(combine([FIRST])))[key], undefined, `${key}: the first profile gives none, so none`);
    else assert.ok(entries(viewOf(combine([FIRST])), key).every((e) => e.applies_to === "grand_jury" && /933\.05/.test(String(e.citation))), key);
    const none = held(TEST); delete vocabOf(none)[key]; none.id = "test-none";
    assert.ok(validate(none).ok);
    assert.equal(vocabOf(viewOf(combine([none])))[key], undefined, key);
    assert.equal(viewOf(combine([])).vocabulary, undefined);
  }
});

/* ============================================================================================== */
/* R59: a counterparty's identifiers, the organisation its body is part of, its body-variant key.  */

test("R59 a counterparty's ids {office?, body?}, within {label, kind, ids} and organisation: SCHEME_INVALID for an identifier, VALUE_INVALID otherwise", () => {
  const t = held(TEST);
  const i = must(t.counterparties).findIndex((c) => c.ids);
  const C = `counterparties[${i}]`;
  /** @param {Profile} p @returns {Counterparty} */
  const c = (p) => must(must(p.counterparties)[i]);
  /** @param {Profile} p @param {"office" | "body"} field @returns {SchemeId} */
  const idOf = (p, field) => must(must(c(p).ids)[field]);
  /** @param {Profile} p @returns {Within} */
  const within = (p) => must(c(p).within);
  /** @type {["office" | "body", string][]} */
  const FIELDS = [["office", "office"], ["body", "body"]];
  assert.ok(i >= 0 && validate(t).ok);
  /* each identifier: a scheme of the profile whose entity_kinds include what it identifies, and a non-empty id */
  for (const [field, kind] of FIELDS) {
    const at = `${C}.ids.${field}`;
    assert.ok(hasError(breakT((p) => { idOf(p, field).scheme = "nowhere"; }), "SCHEME_INVALID", `${at}.scheme`), `${field} unknown scheme`);
    const wrongKind = kind === "office" ? "ellery_body" : "ellery_seat";
    assert.ok(hasError(breakT((p) => { idOf(p, field).scheme = wrongKind; }), "SCHEME_INVALID", `${at}.scheme`), `${field} scheme of another kind`);
    assert.ok(hasError(breakT((p) => { idOf(p, field).scheme = "ellery_person"; }), "SCHEME_INVALID", `${at}.scheme`), `${field} a person scheme`);
    for (const bad of ["", "  ", 1, null, undefined]) assert.ok(hasError(breakT((p) => { loose(idOf(p, field)).id = bad; }), "SCHEME_INVALID", `${at}.id`), `${field} id ${String(bad)}`);
    for (const bad of ["B-01", null, [], 3]) assert.ok(hasError(breakT((p) => { loose(must(c(p).ids))[field] = bad; }), "SCHEME_INVALID", at), `${field} ${JSON.stringify(bad)}`);
    assert.ok(hasError(breakT((p) => { loose(idOf(p, field)).valid = "2026"; }), "UNKNOWN_SECTION", `${at}.valid`));
    assert.ok(breakT((p) => { delete must(c(p).ids)[field]; }).ok, `${field} alone is optional`);
  }
  /* a scheme naming several kinds serves each */
  assert.ok(breakT((p) => { must(must(p.identifier_schemes).find((x) => x.scheme === "ellery_body")).entity_kinds = ["office", "body"]; idOf(p, "office").scheme = "ellery_body"; }).ok);
  /* the scheme is the profile's, wherever it is listed */
  assert.ok(hasError(breakT((p) => { p.identifier_schemes = must(p.identifier_schemes).filter((x) => x.scheme !== "ellery_seat"); }), "SCHEME_INVALID", `${C}.ids.office.scheme`));
  for (const bad of [{}, "B-01", [], null]) assert.ok(hasError(breakT((p) => { loose(c(p)).ids = bad; }), "VALUE_INVALID", `${C}.ids`), JSON.stringify(bad));
  assert.ok(hasError(breakT((p) => { loose(must(c(p).ids)).seat = { scheme: "ellery_seat", id: "SEAT-001" }; }), "UNKNOWN_SECTION", `${C}.ids.seat`));
  /* within: its label, its entity kind, and identifiers in schemes for that kind */
  const W = `${C}.within`;
  for (const bad of ["", 3, undefined]) assert.ok(hasError(breakT((p) => { loose(within(p)).label = bad; }), "VALUE_INVALID", `${W}.label`), String(bad));
  for (const bad of ["Institution", "", undefined, 3]) assert.ok(hasError(breakT((p) => { loose(within(p)).kind = bad; }), "VALUE_INVALID", `${W}.kind`), String(bad));
  assert.ok(hasError(breakT((p) => { within(p).kind = "body"; }), "SCHEME_INVALID", `${W}.ids[0].scheme`), "the institution scheme identifies no body");
  assert.ok(hasError(breakT((p) => { must(within(p).ids[0]).scheme = "nowhere"; }), "SCHEME_INVALID", `${W}.ids[0].scheme`));
  assert.ok(hasError(breakT((p) => { must(within(p).ids[0]).id = ""; }), "SCHEME_INVALID", `${W}.ids[0].id`));
  assert.ok(hasError(breakT((p) => { loose(within(p)).ids = { scheme: "marlow_registry", id: "MR0001" }; }), "VALUE_INVALID", `${W}.ids`));
  assert.ok(breakT((p) => { within(p).ids = []; }).ok, "named with no identifier held");
  for (const bad of ["City of Port Ellery", null, []]) assert.ok(hasError(breakT((p) => { loose(c(p)).within = bad; }), "VALUE_INVALID", W), JSON.stringify(bad));
  assert.ok(hasError(breakT((p) => { loose(within(p)).sector = "government"; }), "UNKNOWN_SECTION", `${W}.sector`));
  /* organisation: a key the body-variant map names */
  for (const bad of ["Selectboard", "", 3, "1x"]) assert.ok(hasError(breakT((p) => { loose(c(p)).organisation = bad; }), "VALUE_INVALID", `${C}.organisation`), String(bad));
  assert.ok(hasError(breakT((p) => { c(p).organisation = "town_meeting"; }), "VALUE_INVALID", `${C}.organisation`), "a key no body variant names");
  assert.ok(breakT((p) => { c(p).organisation = "harbour_commission"; }).ok);
  assert.ok(breakT((p) => { delete c(p).ids; delete c(p).within; delete c(p).organisation; }).ok, "all three optional");
  /* every fault is reported */
  const all = breakT((p) => { must(c(p).ids).body = { scheme: "nowhere", id: "" }; c(p).organisation = "nobody"; });
  assert.deepEqual(all.errors.map((e) => [e.path, e.code]), [[`${C}.ids.body.scheme`, "SCHEME_INVALID"], [`${C}.ids.body.id`, "SCHEME_INVALID"],
    [`${C}.organisation`, "VALUE_INVALID"]]);
});

test("R59 combine: a counterparty's ids, within and organisation under one role and body are one value per key", () => {
  const t = held(TEST);
  /** @param {Profile} p @returns {Counterparty} */
  const sb = (p) => cp(p, "Selectboard");
  /* agreement keeps each; the office is kept once, with every giver's basis */
  const same = combine([TEST, other(() => {})]);
  assert.deepEqual(same.conflicts, []);
  const s = must(viewOf(same).counterparties).filter((x) => x.role === "Selectboard");
  assert.equal(s.length, 1);
  assert.deepEqual([must(s[0]).ids, must(s[0]).within, must(s[0]).organisation], [sb(t).ids, sb(t).within, sb(t).organisation]);
  assert.deepEqual(must(must(s[0]).bases).map((b) => b.profile), [TEST, "test-other"]);
  /* disagreement withholds that fact only */
  /** @type {{ ids: Edit, within: Edit, organisation: Edit }} */
  const changes = {
    ids: (b) => { must(must(sb(b).ids).body).id = "B-02"; },
    within: (b) => { must(sb(b).within).label = "Port Ellery Borough"; },
    organisation: (b) => { sb(b).organisation = "harbour_commission"; },
  };
  for (const f of KEYS) {
    const fn = changes[f];
    const c = combine([TEST, other(fn)]);
    assert.ok(c.ok, f);
    assert.deepEqual(must(c.conflicts).map((x) => x.at), [`counterparties[Selectboard/Port Ellery Selectboard].${f}`], f);
    const x = must(must(c.conflicts)[0]);
    assert.ok(x.values.length === 2 && x.values.every((v) => v.profile && v.basis && "value" in v) && /undetermined/.test(x.says), f);
    const k = must(viewOf(c).counterparties).filter((y) => y.role === "Selectboard");
    assert.equal(k.length, 1, `${f}: the office is kept once`);
    assert.equal(must(k[0])[f], undefined, `${f}: withheld, never chosen`);
    for (const g of KEYS.filter((y) => y !== f)) assert.deepEqual(must(k[0])[g], sb(t)[g], `${f}: ${g} stands`);
  }
  /* one giver only: kept as given */
  const one = combine([TEST, other((b) => { delete sb(b).ids; delete sb(b).within; delete sb(b).organisation; })]);
  assert.deepEqual(one.conflicts, []);
  assert.deepEqual(must(must(viewOf(one).counterparties).find((y) => y.role === "Selectboard")).ids, sb(t).ids);
  /* an office without them carries none in the view */
  assert.equal(must(must(viewOf(combine([TEST])).counterparties).find((y) => y.role === "Town Clerk")).ids, undefined);
});

/* ============================================================================================== */
/* R60: the MemberType map.                                                                        */

test("R60 member_types [{member_type, capacity, organisation?, basis}]: as written, once per body and once for all, capacity elected or appointed; one value per type and body in combine", () => {
  const at = "vocabulary.member_types[0]";
  assert.ok(VOCABULARY.includes("member_types"));
  for (const capacity of ["elected", "appointed"]) assert.ok(breakT((p) => { entryAt(p, "member_types", 0).capacity = capacity; }).ok, capacity);
  for (const bad of ["undetermined", "Elected", "", null, undefined])
    assert.ok(hasError(breakT((p) => { loose(entryAt(p, "member_types", 0)).capacity = bad; }), "VALUE_INVALID", `${at}.capacity`), String(bad));
  for (const good of ["Member", "Vice Chair", "Ex-Officio (non-voting)"]) assert.ok(breakT((p) => { entryAt(p, "member_types", 0).member_type = good; }).ok, good);
  for (const bad of ["", "  ", 3, null, undefined])
    assert.ok(hasError(breakT((p) => { loose(entryAt(p, "member_types", 0)).member_type = bad; }), "VALUE_INVALID", `${at}.member_type`), String(bad));
  assert.ok(hasError(breakT((p) => { entryAt(p, "member_types", 1).member_type = must(entryAt(p, "member_types", 0).member_type); }), "VALUE_INVALID",
    "vocabulary.member_types[1].member_type"), "a type twice");
  assert.ok(hasError(breakT((p) => { entryAt(p, "member_types", 0).label = "x"; }), "UNKNOWN_SECTION", `${at}.label`));
  assert.ok(hasError(breakT((p) => { delete loose(entryAt(p, "member_types", 0)).basis; }), "BASIS_MISSING", `${at}.basis`));
  /* a type the profile does not list maps to no capacity: the view holds only what is given */
  const v = entries(viewOf(combine([TEST])), "member_types");
  assert.deepEqual(v.map((e) => [e.member_type, e.capacity]), entries(held(TEST), "member_types").map((e) => [e.member_type, e.capacity]));
  assert.equal(v.find((e) => e.member_type === "Chair"), undefined);
  /* one value per type: agreement kept with both bases; disagreement withheld and reported, the other types stand */
  const same = combine([TEST, other(() => {})]);
  assert.deepEqual(same.conflicts, []);
  assert.deepEqual(must(entryAt(viewOf(same), "member_types", 0).bases).map((b) => b.profile), [TEST, "test-other"]);
  const c = combine([TEST, other((b) => { entryAt(b, "member_types", 0).capacity = "appointed"; })]);
  const type = entryAt(held(TEST), "member_types", 0).member_type;
  assert.deepEqual(must(c.conflicts).map((x) => x.at), [`vocabulary.member_types[${type}]`]);
  assert.deepEqual(must(must(c.conflicts)[0]).values.map((x) => [x.profile, x.value]), [[TEST, "elected"], ["test-other", "appointed"]]);
  assert.ok(/undetermined/.test(must(must(c.conflicts)[0]).says));
  assert.equal(entries(viewOf(c), "member_types").find((e) => e.member_type === type), undefined, "withheld, never chosen");
  assert.equal(entries(viewOf(c), "member_types").length, entries(held(TEST), "member_types").length - 1);
  /* (K1729) an entry may be for one body, a body-variant key; a type once per body and once for all bodies */
  /** @param {Profile} p @returns {number} */
  const O = (p) => entries(p, "member_types").findIndex((e) => e.organisation);
  const oi = O(held(TEST));
  assert.ok(oi >= 0, "the test profile maps a type for one body");
  assert.ok(breakT((p) => { entryAt(p, "member_types", oi).organisation = "selectboard"; }).ok);
  for (const bad of ["Harbour Commission", "town_meeting", "", 3, null])
    assert.ok(hasError(breakT((p) => { loose(entryAt(p, "member_types", oi)).organisation = bad; }), "VALUE_INVALID", `vocabulary.member_types[${oi}].organisation`), String(bad));
  assert.ok(hasError(breakT((p) => { entries(p, "member_types").push({ ...entryAt(p, "member_types", oi), capacity: "appointed" }); }), "VALUE_INVALID",
    `vocabulary.member_types[${entries(held(TEST), "member_types").length}].member_type`), "a type twice for one body");
  const tt = entryAt(held(TEST), "member_types", oi).member_type;
  assert.ok(entries(held(TEST), "member_types").some((e) => e.member_type === tt && !e.organisation), "the same type for all bodies stands beside it");
  const ob = combine([TEST, other((b) => { entryAt(b, "member_types", oi).capacity = "appointed"; })]);
  assert.deepEqual(must(ob.conflicts).map((x) => x.at), [`vocabulary.member_types[${tt}/harbour_commission]`], "keyed by type and body");
  assert.ok(entries(viewOf(ob), "member_types").some((e) => e.member_type === tt && !e.organisation), "the all-bodies entry stands");
  /* a type only one profile gives is kept */
  const add = combine([TEST, other((b) => { entries(b, "member_types").push({ member_type: "Alternate", capacity: "appointed", basis: "TEST" }); })]);
  assert.deepEqual(add.conflicts, []);
  assert.equal(must(entries(viewOf(add), "member_types").at(-1)).member_type, "Alternate");
});

/* ============================================================================================== */
/* R61: the held profiles' schemes and Oakland's measured data.                                    */

test("R61 the first profile's Legistar schemes: PersonId, BodyId and OfficeRecordId, each in its space and form, issued by the legislative record", () => {
  const f = held(FIRST);
  const by = Object.fromEntries(must(f.identifier_schemes).map(/** @param {IdentifierScheme} x @returns {[string, IdentifierScheme]} */ (x) => [x.scheme, x]));
  /** @type {[string, string, "person" | SpaceName][]} */
  const SCHEMES = [["legistar_person_id", "person", "person"], ["legistar_body_id", "body", "body"],
    ["legistar_office_record_id", "office", "office"]];
  for (const [scheme, kind, space] of SCHEMES) {
    const x = by[scheme];
    assert.ok(x, scheme);
    assert.deepEqual([x.entity_kinds, x.space, x.systems, x.basis], [[kind], space, ["oakland.legistar"], "2026-10-05 legistar-events"], scheme);
    assert.ok(must(must(f.spaces)[space]).forms.some((y) => y.form === x.form), scheme);
  }
  /* every captured row's id reads in its scheme's form, as itself (a normal form never changes a digit) */
  for (const b of BODIES) assert.equal(reads(f, "legistar_body_id", ` ${b.BodyId} `), String(b.BodyId));
  for (const r of OFFICE_RECORDS) {
    assert.equal(reads(f, "legistar_office_record_id", String(r.OfficeRecordId)), String(r.OfficeRecordId));
    assert.equal(reads(f, "legistar_body_id", String(r.OfficeRecordBodyId)), String(r.OfficeRecordBodyId));
    if (r.OfficeRecordPersonId != null) assert.equal(reads(f, "legistar_person_id", String(r.OfficeRecordPersonId)), String(r.OfficeRecordPersonId));
  }
  for (const p of PERSONS) assert.equal(reads(f, "legistar_person_id", String(p.PersonId)), String(p.PersonId));
  /* the view carries them, so a deployed copy resolves the rows it reads (events R22, instance-setup R50–R52) */
  const v = viewOf(combine([FIRST]));
  assert.deepEqual(must(v.identifier_schemes).map((x) => x.scheme).slice(0, 3), ["legistar_person_id", "legistar_body_id", "legistar_office_record_id"]);
  assert.ok(must(v.spaces).body && must(v.spaces).office);
});

test("R61 the first profile's counterparties: Legistar BodyIds, the Auditor and Finance as Legistar names them, the Council's organisation, within the City", () => {
  const f = held(FIRST);
  /** @param {string} id @returns {string | undefined} */
  const name = (id) => BODIES.find((b) => String(b.BodyId) === id)?.BodyName;
  /** @param {VocabularyEntry} e @returns {RegExp} */
  const rx = (e) => new RegExp(must(e.pattern).re, must(e.pattern).flags || "");
  /** @param {string | undefined} bodyName @returns {string | undefined} */
  const variant = (bodyName) => entries(f, "body_variants").find((e) => rx(e).test(String(bodyName)))?.organisation;
  /** @type {[string, string, string][]} */
  const GIVEN = [["City Auditor", "Office Of The City Auditor", "16"], ["Controller", "Finance Department", "171"]];
  /* K1690: the Auditor's and Finance's entries in the form Legistar gives them, each with that body's BodyId */
  for (const [role, body, id] of GIVEN) {
    const c = cp(f, role);
    assert.equal(c.body, body, role);
    assert.deepEqual(c.ids, { body: { scheme: "legistar_body_id", id } }, role);
    assert.equal(name(id), body, `${role}: the captured body ${id} is named as the profile names it`);
  }
  /* the Council: its own body, and the organisation its Legistar variants are mapped to */
  const council = cp(f, "City Council");
  assert.deepEqual(council.ids, { body: { scheme: "legistar_body_id", id: "1" } });
  assert.equal(council.organisation, "city_council");
  assert.equal(variant(name("1")), "city_council", "BodyId 1 is a variant of city_council");
  for (const b of BODIES.filter((x) => variant(x.BodyName) === "city_council")) assert.match(b.BodyName, /Oakland City Council/, b.BodyName);
  /* each identifier names a body the capture holds; each counterparty with one rests on that read too */
  for (const c of must(f.counterparties).filter((x) => x.ids)) {
    assert.ok(name(must(must(c.ids).body).id), c.role);
    assert.match(c.basis, /2026-10-05 legistar-events/, c.role);
  }
  /* the City's three offices are within the City of Oakland, named with no identifier: none is measured (R61) */
  for (const role of ["Controller", "City Council", "City Auditor"])
    assert.deepEqual(cp(f, role).within, { label: "City of Oakland", kind: "institution", ids: [] }, role);
  /* the offices no Legistar body names carry none: absent, never invented */
  for (const role of ["Civil Grand Jury", "State Controller"]) for (const k of KEYS)
    assert.equal(cp(f, role)[k], undefined, `${role} ${k}`);
  /* the view carries them on each office */
  const v = viewOf(combine([FIRST]));
  assert.deepEqual(must(must(must(must(v.counterparties).find((c) => c.role === "City Council")).ids).body).id, "1");
});

test("R61 the first profile's member_types: Member and Chair on city_council, elected, and nothing for any other body (K1729)", () => {
  const f = held(FIRST);
  /** @param {VocabularyEntry} e @returns {RegExp} */
  const rx = (e) => new RegExp(must(e.pattern).re, must(e.pattern).flags || "");
  /** @param {string} bodyName @returns {string | undefined} */
  const orgOf = (bodyName) => entries(f, "body_variants").find((e) => rx(e).test(bodyName))?.organisation;
  /* the captured office records' MemberTypes (2026-10-05) */
  const types = new Set(OFFICE_RECORDS.map((r) => r.OfficeRecordMemberType).filter((t) => t != null));
  assert.deepEqual([...types].sort(), ["Chair", "Member"]);
  assert.deepEqual(entries(f, "member_types").map((e) => [e.member_type, e.organisation, e.capacity]),
    [["Member", "city_council", "elected"], ["Chair", "city_council", "elected"]]);
  for (const e of entries(f, "member_types")) assert.match(e.basis, /2026-10-05 legistar-events/);
  /* on the Council's bodies every holder is a councilmember, seated on the Council's own body (BodyId 1; Charter §200) */
  const council = new Set(OFFICE_RECORDS.filter((r) => r.OfficeRecordBodyId === 1).map((r) => r.OfficeRecordPersonId));
  const onCouncil = OFFICE_RECORDS.filter((r) => orgOf(r.OfficeRecordBodyName) === "city_council");
  assert.ok(onCouncil.length > 0);
  for (const r of onCouncil) {
    assert.ok(council.has(r.OfficeRecordPersonId), `${r.OfficeRecordFullName} on ${r.OfficeRecordBodyName}`);
    assert.ok(entries(f, "member_types").some((e) => e.member_type === r.OfficeRecordMemberType && e.organisation === "city_council"),
      `${r.OfficeRecordMemberType} on the Council maps`);
  }
  /* elsewhere the same types carry people the Council's records never list, so no entry for all bodies or any other */
  for (const t of types)
    assert.ok(OFFICE_RECORDS.some((r) => r.OfficeRecordMemberType === t && !council.has(r.OfficeRecordPersonId)), `${t} is recorded for non-councilmembers`);
  assert.ok(entries(f, "member_types").every((e) => e.organisation === "city_council"), "no entry for all bodies");
  assert.deepEqual(entries(viewOf(combine([FIRST])), "member_types").map((e) => [e.member_type, e.organisation]),
    [["Member", "city_council"], ["Chair", "city_council"]]);
});

test("R61 N574 the test profile holds an institution scheme in the institution space; the first holds none until a registry is measured (N632, K1729)", () => {
  assert.ok(SPACES.includes("institution"));
  const t = held(TEST);
  const x = must(t.identifier_schemes).find((s) => s.entity_kinds.includes("institution"));
  assert.ok(x);
  assert.deepEqual([x.scheme, x.space], ["port_ellery_registry", "institution"]);
  assert.ok(x.form && spaceOf(t, "institution").forms.some((f) => f.form === x.form));
  assert.equal(applyForm(spaceOf(t, "institution").forms.find((f) => f.form === x.form), "mr 0001"), "MR0001");
  assert.ok(hasError(breakT((p) => { formAt(p, "institution", 0).pattern = { re: "(" }; }), "PATTERN_INVALID", "spaces.institution.forms[0].pattern"));
  /* the view carries it, so entities R43 can hold an issuer's identifier in it */
  const v = viewOf(combine([TEST]));
  assert.ok(must(v.spaces).institution && must(v.identifier_schemes).some((s) => s.scheme === "port_ellery_registry"));
  const f = held(FIRST);
  assert.equal(must(f.spaces).institution, undefined);
  assert.ok(!must(f.identifier_schemes).some((s) => s.entity_kinds.includes("institution")), "absent, never invented");
});

/* ============================================================================================== */
/* R62: the test profile.                                                                          */

test("R62 the test profile supplies R58–R61's keys and fields, unlike the first profile's", () => {
  const t = held(TEST), f = held(FIRST);
  /** @type {VocabKey[]} */
  const ADDED = ["vote_values", "response_statuses", "member_types"];
  for (const key of ADDED) {
    assert.ok(vocabOf(t)[key]?.length, key);
    assert.notDeepEqual(vocabOf(t)[key], vocabOf(f)[key], key);
  }
  const c = must(t.counterparties).find((x) => x.ids && x.within && x.organisation);
  assert.ok(c, "a counterparty carrying ids, within and organisation");
  assert.ok(must(c.ids).office && must(c.ids).body, "an office's and a body's identifier");
  assert.ok(must(c.within).ids.length, "within with an identifier");
  /** @param {string} k @returns {IdentifierScheme[]} */
  const kinds = (k) => must(t.identifier_schemes).filter((x) => x.entity_kinds.includes(k));
  assert.ok(kinds("body").some((x) => x.space === "body"), "a body scheme in the body space");
  assert.ok(kinds("office").some((x) => x.space === "office"), "an office scheme in the office space");
  assert.ok(kinds("institution").some((x) => spaceNamed(t, x.space)), "an institution scheme in a space of its own");
  /** @type {SpaceName[]} */
  const BO = ["body", "office"];
  for (const sp of BO) {
    assert.notEqual(spaceOf(t, sp).label, spaceOf(f, sp).label, sp);
    for (const form of spaceOf(t, sp).forms) assert.ok(!spaceOf(f, sp).forms.some((x) => x.form === form.form || x.pattern.re === form.pattern.re), sp);
  }
  const fs = new Set(must(f.identifier_schemes).map((x) => x.scheme));
  for (const x of must(t.identifier_schemes)) assert.ok(!fs.has(x.scheme), x.scheme);
  assert.ok(validate(t).ok);
  walkFacts(t, /** @param {{ basis: string }} fact @param {string} path */ (fact, path) => assert.equal(fact.basis, "TEST", path));
  for (const key of ADDED) for (const e of entries(t, key)) assert.equal(e.basis, "TEST", key);
  /* the two held profiles combine with no conflict in what T34 adds */
  const both = combine([FIRST, TEST]);
  assert.ok(!must(both.conflicts).some((x) => /vocabulary\.|counterparties\[|identifier_schemes/.test(x.at)), must(both.conflicts).map((x) => x.at).join());
  const bv = vocabOf(viewOf(both));
  assert.ok(own(bv, "vote_values") && must(bv.vote_values).every((e) => e.profile === TEST));
});
