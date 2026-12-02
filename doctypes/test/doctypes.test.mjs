/* doctypes — requirement-named tests for the seven types (R1–R8, R18, R20–R24), at the
 * module's interface: `doctypes/index.mjs`. The types are read the way docprofile reads
 * them, through a registry `registerDoctypes` filled (./read.mjs), and every type is read
 * under made-up profiles that are not the first profile (R20): Port Alder and Lakemont in
 * ./fixtures.mjs. The regulation reader's sections, definitions and exceptions (R9–R19) are
 * in ./regulation-sections.test.mjs. */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import * as dt from "../index.mjs";
import { makeRegistry, CONFIDENCE, EVENTS, worstSignificance } from "../../site-profiles/index.mjs";
import { CONTRACT } from "../../docprofile/doctypes/index.mjs";
import { flattenText, makeLocator } from "../../docprofile/readtext.mjs";
import { combine, list } from "../../jurisdictions/index.mjs";
import {
  PORT_ALDER, LAKEMONT, view, EMPTY, HELD, PE, PE_POLICY, PA_AGENDA, PA_MINUTES, PA_REPORT, PA_BYLAW, PA_DIRECTORY, calendarHtml,
} from "./fixtures.mjs";
import { CASES, pairsOf } from "./golden-cases.mjs";
import { registryOf, readWith, typeFor } from "./read.mjs";
import { localize } from "../../bio-plane/src/setup-words/index.mjs";
/** @import { AnyDoctype, DoctypeCtx } from "../index.mjs" */
/** @import { CalendarConnection } from "../meeting-calendar.mjs" */
/** @import { ReadType, ReadReading, ReadAssessment, Also } from "./read.mjs" */
/** @import { TestProfile } from "./fixtures.mjs" */

/**
 * A reading kept for its pairs: the type that read it, the reading and its context.
 * @typedef {Object} Kept
 * @property {ReadType} t
 * @property {ReadReading} p
 * @property {DoctypeCtx} ctx
 */
/**
 * `fixtures/docprofile-verdicts.json` (make-golden.mjs), as these tests read it: each fixture's verdict by case id, and
 * each pair's assessment by `<a>|<b>`.
 * @typedef {Object} Verdicts
 * @property {{[id: string]: {type: string, confidence: string, signals: string[], also: Also[], parsed: unknown}}} readings
 * @property {{[pair: string]: {events: unknown[], meaningful: boolean | null}}} assess
 */
/**
 * A source as the R7 test's locator composes it.
 * @typedef {Object} Placed
 * @property {string} kind
 * @property {string} ref
 * @property {number} page
 * @property {null} rect
 */

const { DOCTYPES, registerDoctypes } = dt;
const PA = view(PORT_ALDER);
const LK = view(LAKEMONT);
const REG = (() => { const r = makeRegistry(); registerDoctypes(r.register); return r; })();
/** @param {string} key
 *  @returns {AnyDoctype} */
const typeOf = (key) => {
  const t = DOCTYPES.find((x) => x.key === key);
  if (!t) assert.fail(`DOCTYPES holds no ${key}`);
  return t;
};
/** @param {{entities: ReadonlyArray<{key: string}>}} r
 *  @returns {string[]} */
const keys = (r) => r.entities.map((e) => e.key);
/** The day a temporal connection is due by (a referential one carries none).
 *  @param {CalendarConnection} c
 *  @returns {string | null} */
const expectedBy = (c) => {
  if (!("expected_by" in c)) assert.fail(`${c.relation} carries no expected_by`);
  return c.expected_by;
};
const NOW = "2026-03-20T12:00:00Z";
const ORDER = ["meeting_calendar", "meeting_minutes", "meeting_agenda", "staff_report", "regulation", "policy", "staff_directory", "generic"];

/* ------------------------------------------------------------------ R1, R2 */

test("R1 DOCTYPES lists the eight types in registration order, generic alone the fallback", () => {
  assert.deepEqual(DOCTYPES.map((t) => t.key), ORDER);
  assert.deepEqual(DOCTYPES.filter((t) => t.fallback === true).map((t) => t.key), ["generic"]);
  for (const t of DOCTYPES) if (t.key !== "generic") assert.notEqual(t.fallback, true, t.key);
  assert.ok(Object.isFrozen(DOCTYPES), "the order is not a list a caller edits");
  // the order decides: minutes and an agenda both certain, the minutes (earlier) win
  const both = PA_MINUTES + "\n" + PA_AGENDA;
  assert.equal(typeFor(REG, { text: both, view: PA }).type.key, "meeting_minutes");
  for (const t of DOCTYPES) {
    assert.ok(t.key !== undefined, `${t.key}.key`);
    assert.ok(t.label !== undefined, `${t.key}.label`);
    assert.ok(t.version !== undefined, `${t.key}.version`);
    assert.ok(t.contract !== undefined, `${t.key}.contract`);
    assert.ok(t.detect !== undefined, `${t.key}.detect`);
    assert.ok(t.parse !== undefined, `${t.key}.parse`);
    assert.ok(t.assess !== undefined, `${t.key}.assess`);
  }
});

test("R2 registerDoctypes calls register once per type in R1's order, and registers nothing the second time", () => {
  /** @type {string[]} */
  const seen = [];
  /** @param {{key: string}} m */
  const reg = (m) => { seen.push(m.key); };
  const first = registerDoctypes(reg);
  assert.deepEqual(seen, ORDER);
  assert.equal(first.registered, 8);
  const again = registerDoctypes(reg);
  assert.equal(again.registered, 0);
  if (again.why === null) assert.fail("no reason given");
  assert.match(again.why, /already/);
  assert.deepEqual(seen, ORDER, "nothing more registered");
  // a real registry, by its register function and then whole: still eight, once each
  const r = makeRegistry();
  registerDoctypes(r.register);
  registerDoctypes(r);
  registerDoctypes(r.register);
  assert.deepEqual(r.all().map((m) => m.key), ORDER);
  // the registry whole first, then its function
  const r2 = makeRegistry();
  registerDoctypes(r2);
  registerDoctypes(r2.register);
  assert.deepEqual(r2.all().map((m) => m.key), ORDER);
  // a registry already holding some keeps them and gains the rest, still never twice
  const r3 = makeRegistry();
  r3.register(DOCTYPES[0]);
  assert.equal(registerDoctypes(r3).registered, 7);
  assert.deepEqual(r3.all().map((m) => m.key), ORDER);
  assert.throws(() => registerDoctypes(null), TypeError);
  // what docprofile's registry needs: the fallback answers when nothing is recognised
  assert.equal(REG.recognise({ text: "a letter about nothing", view: PA }).member.key, "generic");
});

/* ---------------------------------------------------------------------- R3 */

test("R3 every type takes its local facts from ctx.view, and with no view from every non-test held profile", () => {
  const lkAgenda = PA_AGENDA.replace(/PA-(\d{3})/g, "LK00$1").replace(/Harbor Commission/g, "Lakemont Council")
    .replace(/Town of Port Alder/g, "City of Lakemont");
  /** @param {string} t @param {object | undefined} v */
  const ag = (t, v) => {
    if (v === undefined) return typeOf("meeting_agenda").parse({ text: t });
    return typeOf("meeting_agenda").parse({ text: t, view: v });
  };
  assert.deepEqual(keys(ag(PA_AGENDA, PA)), ["PA-101", "PA-102", "PA-103"]);
  assert.deepEqual(keys(ag(PA_AGENDA, LK)), []);
  assert.deepEqual(keys(ag(lkAgenda, LK)), ["LK00101", "LK00102", "LK00103"]);
  const agPA = ag(PA_AGENDA, PA);
  if (!("body" in agPA)) assert.fail("an agenda reading names its body");
  assert.equal(agPA.body, "Harbor Commission");
  const agLK = ag(PA_AGENDA, LK);
  if (!("body" in agLK)) assert.fail("an agenda reading names its body");
  assert.equal(agLK.body, null);

  /** @param {object} v */
  const mins = (v) => typeOf("meeting_minutes").parse({ text: PA_MINUTES, view: v });
  assert.deepEqual(keys(mins(PA)), ["PA-101", "PA-103"]);
  assert.deepEqual(keys(mins(LK)), []);
  const minsLK = mins(LK);
  if (!("body" in minsLK)) assert.fail("a minutes reading names its body");
  assert.equal(minsLK.body, null);

  /** @param {string} t @param {object} v */
  const rep = (t, v) => typeOf("staff_report").parse({ text: t, view: v });
  assert.deepEqual(keys(rep(PA_REPORT, PA)).sort(), ["bylaw:2041", "file:PA-117", "order:1990", "pac:4.12"]);
  assert.deepEqual(keys(rep(PA_REPORT, LK)), []);
  assert.equal(typeOf("staff_report").detect({ text: PA_REPORT, view: LK }).match, false);

  /** @param {object} v */
  const reg = (v) => typeOf("regulation").parse({ text: PA_BYLAW, view: v });
  const regPA = reg(PA);
  if (!("instrument" in regPA)) assert.fail("a regulation reading names its instrument");
  assert.equal(regPA.instrument, "bylaw");
  assert.deepEqual(keys(reg(PA)).sort(), ["order:1990", "pac:4.12"]);
  const regLK = reg(LK);
  if (!("title" in regLK)) assert.fail("a regulation reading names its title");
  assert.equal(regLK.title, null);
  // the code's section forms too: Port Alder's code read under its own view only
  const pa = PA;
  const code = "4-12 Mooring fees.\n(a)\nFees are set by order.";
  const codePA = typeOf("regulation").parse({ text: code, view: pa });
  if (!("form" in codePA)) assert.fail("a regulation reading names its form");
  assert.equal(codePA.form, "code");
  const codeLK = typeOf("regulation").parse({ text: code, view: LK });
  if (!("form" in codeLK)) assert.fail("a regulation reading names its form");
  assert.equal(codeLK.form, null);

  // the calendar's practice threshold, the view's
  const cal = typeOf("meeting_calendar");
  if (!("connections" in cal)) assert.fail("the calendar has its connections");
  const parsed = cal.parse({ text: calendarHtml([["7", "Harbor Commission", "3/2/2026"]]) });
  /** @param {object} v */
  const due = (v) => {
    const c = cal.connections(parsed, parsed, { now: NOW, view: v }).find((x) => x.relation === "minutes_not_yet_published");
    if (!c) assert.fail("no minutes_not_yet_published connection");
    return expectedBy(c);
  };
  assert.equal(due(PA), "2026-03-12");
  assert.equal(due(LK), "2026-04-01");
  assert.equal(due(EMPTY), null);

  // the directory holds no local vocabulary at all
  /** @param {object} v */
  const d = (v) => keys(typeOf("staff_directory").parse({ text: PA_DIRECTORY, view: v }));
  assert.deepEqual(d(PA), d(LK));
  assert.deepEqual(d(PA), d(EMPTY));

  // no view: every NON-TEST held profile, combined; never a test profile
  const held = combine(list().filter((x) => !x.test).map((x) => x.id)).view;
  const legacy = PA_AGENDA.replace(/PA-(\d)(\d\d)/g, "26-0$1$2");
  assert.deepEqual(keys(ag(legacy, undefined)), keys(ag(legacy, held)));
  assert.deepEqual(keys(ag(legacy, undefined)), ["26-0101", "26-0102", "26-0103"]);
  assert.deepEqual(keys(ag(legacy, EMPTY)), []);
  assert.deepEqual(keys(ag(PA_AGENDA.replace(/PA-(\d{3})/g, "M$1/26"), undefined)), [], "a test profile is never the fallback");
});

/* ---------------------------------------------------------------------- R4 */

test("R4 each type declares a contract, SUBSTANCE or MEMBERSHIP, generic SUBSTANCE", () => {
  const want = new Map([["meeting_calendar", "membership"], ["meeting_agenda", "membership"], ["meeting_minutes", "membership"],
                         ["staff_directory", "membership"], ["staff_report", "substance"], ["regulation", "substance"], ["policy", "substance"],
                         ["generic", "substance"]]);
  for (const t of DOCTYPES) {
    assert.ok([CONTRACT.SUBSTANCE, CONTRACT.MEMBERSHIP].includes(t.contract), t.key);
    assert.equal(t.contract, want.get(t.key), t.key);
    assert.ok(Number.isInteger(t.version), t.key);
  }
});

/* ---------------------------------------------------------------------- R5 */

test("R5 every event a type's assess emits is the catalogue's, and meaningful is isMeaningful(events)", () => {
  const golden = /** @type {Verdicts} */ (JSON.parse(fs.readFileSync(new URL("./fixtures/docprofile-verdicts.json", import.meta.url), "utf8")));
  const parsed = new Map(/** @type {Array<[string, Kept]>} */ ([]));
  for (const c of CASES) { const r = readWith(REG, c.supplied, c.ctx); parsed.set(c.id, { t: r.doctype.type, p: r.parsed, ctx: c.ctx }); }
  /** @type {{[id: string]: {type: string}}} */
  const reads = {};
  for (const [k, v] of parsed) reads[k] = { type: v.t.key };
  // every pair of readings of one type, and each reading against a changed copy of itself
  /** @param {ReadReading} p @returns {ReadReading} */
  const mutate = (p) => { const b = structuredClone(p);
    if (b.entities && b.entities.length) {
      const e0 = b.entities[0];
      if (e0 === undefined) assert.fail("an entity list with a length has its first entity");
      e0.facts = { ...e0.facts, outcome: "Rejected", subject: "x" }; b.entities.pop();
    }
    if ("title" in b && b.title) b.title = `${b.title} (changed)`;
    if ("recommendation" in b && b.recommendation) b.recommendation = `${b.recommendation} (changed)`;
    if ("number" in b && b.number) b.number = `${b.number} (changed)`;
    return b; };
  const catalogue = new Map(Object.entries(EVENTS));
  let n = 0;
  for (const [a, b] of pairsOf(reads)) {
    const pa = parsed.get(a), pb = parsed.get(b);
    if (!pa || !pb) assert.fail(`${a}|${b}: a pair of readings not read`);
    /** @type {Array<[ReadReading, ReadReading]>} */
    const both = [[pa.p, pb.p], [pa.p, mutate(pa.p)]];
    for (const [x, y] of both) {
    const r = pa.t.assess(x, y, pb.ctx);
    for (const e of r.events) {
      assert.ok(Object.hasOwn(EVENTS, e.type), `${a}: ${e.type} is in the catalogue`);
      const entry = catalogue.get(e.type);
      if (!entry) assert.fail(`${e.type} is not in the catalogue`);
      assert.equal(e.significance, entry.significance);
    }
    if (r.meaningful !== null) assert.equal(r.meaningful, worstSignificance(r.events) === "event", `${a}|${b}`);
    else assert.deepEqual(r.events, []);
    n++;
    }
  }
  assert.ok(n >= 100 && Object.keys(golden.assess).length > 0);
});

/* ---------------------------------------------------------------------- R6 */

test("R6 every connection is referential or temporal, each in its own shape", () => {
  const cal = typeOf("meeting_calendar");
  if (!("connections" in cal)) assert.fail("the calendar has its connections");
  const a = cal.parse({ text: calendarHtml([["1", "Harbor Commission", "3/2/2026", null, "11"]]) });
  const b = cal.parse({ text: calendarHtml([["1", "Harbor Commission", "3/2/2026", null, "11"],
    ["2", "Select Board", "3/4/2026", null, "21", "22"], ["3", "Harbor Commission", "4/2/2026"]]) });
  const conns = cal.connections(a, b, { now: NOW, view: PA });
  assert.ok(conns.length >= 5);
  for (const c of conns) {
    if (c.connection === "referential") assert.deepEqual(Object.keys(c).sort(), ["connection", "from", "relation", "to", "why"]);
    else {
      assert.equal(c.connection, "temporal");
      assert.deepEqual(Object.keys(c).sort(), ["at", "connection", "expected_by", "from", "relation", "to", "why"]);
    }
  }
  const rel = new Set(conns.map((c) => `${c.connection}:${c.relation}`));
  for (const x of ["referential:is_the_agenda_for", "referential:is_the_minutes_of", "referential:held_by",
                   "temporal:minutes_published_after", "temporal:minutes_not_yet_published", "temporal:agenda_not_yet_published"])
    assert.ok(rel.has(x), x);
  // no other type emits a connection of a third shape
  for (const t of DOCTYPES) if ("connections" in t && typeof t.connections === "function" && t !== cal)
    for (const c of t.connections(t.parse({ text: "", view: PA }), t.parse({ text: "", view: PA }), { view: PA }) || [])
      assert.ok(["referential", "temporal"].includes(c.connection));
});

/* ---------------------------------------------------------------------- R7 */

/** @param {string[]} texts */
const pagesOf = (texts) => ({ pages: texts.map((text, page) => ({ page, text, undetermined: [] })), document: texts.filter(Boolean).join("\n") });

test("R7 a type places a reference only where locate says, once per reference with every occurrence, and no source without a locator", () => {
  /** @type {Array<[string, string]>} */
  const texts = [["meeting_agenda", PA_AGENDA], ["staff_report", PA_REPORT], ["regulation", PA_BYLAW], ["staff_directory", PA_DIRECTORY],
                 ["meeting_minutes", PA_MINUTES]];
  for (const [key, text] of texts) {
    const bare = typeOf(key).parse({ text, view: PA });
    for (const e of bare.entities) { assert.ok(!("source" in e), key); for (const o of e.occurrences || []) assert.equal(o, null); }
    const nul = typeOf(key).parse({ text, view: PA, locate: () => null });
    for (const e of nul.entities) assert.ok(!("source" in e), `${key}: a null answer composes nothing`);
    const given = new Map(/** @type {Array<[string, Placed]>} */ ([]));
    /** @param {number} off @returns {Placed} */
    const locate = (off) => { const s = { kind: "pdf-page", ref: `p.${off}`, page: off, rect: null }; given.set(s.ref, s); return s; };
    const placed = typeOf(key).parse({ text, view: PA, locate });
    assert.ok(placed.entities.length, key);
    for (const e of placed.entities) {
      const source = e.source;
      if (!source || !("ref" in source) || typeof source.ref !== "string") assert.fail(`${key}: ${e.key} carries no source`);
      assert.equal(given.get(source.ref), source, `${key}: ${e.key} carries what locate gave`);
      const f = e.facts;
      const needle = String(("number" in f && f.number) || ("section" in f && f.section) || ("file" in f && f.file)
                            || ("address" in f && f.address) || e.key).toLowerCase();
      if (!("page" in source) || typeof source.page !== "number") assert.fail(`${key}: ${e.key} carries no page`);
      const page = source.page;
      assert.ok(text.slice(page, page + 80).toLowerCase().includes(needle), `${key}: ${e.key} at ${page}`);
      for (const o of e.occurrences || []) {
        if (!o || !("ref" in o) || typeof o.ref !== "string") assert.fail(`${key}: ${e.key} has an occurrence with no source`);
        assert.equal(given.get(o.ref), o);
      }
      if (e.occurrences) assert.equal(e.occurrences[0], e.source, "the first occurrence is the source");
    }
    assert.equal(new Set(placed.entities.map((e) => e.key)).size, placed.entities.length, `${key}: one entity per reference`);
  }
  // read on two pages: one entity, its first sighting the source, every occurrence in reading order
  const flat = flattenText(pagesOf(PA_AGENDA.split("Page 1")));
  const r = typeOf("meeting_agenda").parse({ text: flat.text, view: PA, locate: makeLocator(flat.segments) });
  const first = r.entities.find((e) => e.key === "PA-101");
  if (!first) assert.fail("PA-101 is not read");
  assert.deepEqual(first.source, { kind: "pdf-page", ref: "p.1", page: 0, rect: null });
  if (!first.occurrences) assert.fail("PA-101 has no occurrences");
  assert.deepEqual(first.occurrences.map((s) => s && ("ref" in s ? s.ref : undefined)), ["p.1", "p.2"]);
  const once = r.entities.find((e) => e.key === "PA-102");
  if (!once) assert.fail("PA-102 is not read");
  assert.ok(!("occurrences" in once), "read once: no occurrences");
});

/* ---------------------------------------------------------------------- R8 */

test("R8 the calendar's forward-looking connection reads ctx.now when given, the wall clock only when not", () => {
  const cal = typeOf("meeting_calendar");
  if (!("connections" in cal)) assert.fail("the calendar has its connections");
  const html = calendarHtml([["7", "Harbor Commission", "3/2/2026"]]);
  const p = cal.parse({ text: html });
  /** @param {string | undefined} now */
  const at = (now) => {
    if (now === undefined) return cal.connections(p, p, { view: PA }).filter((c) => c.relation === "minutes_not_yet_published");
    return cal.connections(p, p, { now, view: PA }).filter((c) => c.relation === "minutes_not_yet_published");
  };
  assert.equal(at("2026-03-20T12:00:00Z").length, 1, "after the meeting, by the given now");
  assert.equal(at("2026-03-01T12:00:00Z").length, 0, "before it, by the given now");
  // with no now, the wall clock: today is long after March 2026
  assert.equal(at(undefined).length, 1);
  assert.deepEqual(at("2026-03-20T12:00:00Z"), at("2026-03-20T12:00:00Z"));
});

test("R3 R8 the minutes-due date is the profile's practice counted by civil-time: business days on the profile's own closures", () => {
  const cal = typeOf("meeting_calendar");
  if (!("connections" in cal)) assert.fail("the calendar has its connections");
  /** @param {string} date @param {object} v @param {string} [now] */
  const due = (date, v, now = "2026-12-20T12:00:00Z") => {
    const p = cal.parse({ text: calendarHtml([["7", "Harbor Commission", date]]) });
    const c = cal.connections(p, p, { now, view: v }).find((x) => x.relation === "minutes_not_yet_published");
    if (!c) assert.fail("no minutes_not_yet_published connection");
    return c;
  };
  // a made-up profile counting business days on its own weekend and office calendar (no Port Alder holiday is Oakland's)
  /** @type {TestProfile} */
  const BUSINESS = { ...structuredClone(PORT_ALDER), id: "port-alder-business-test",
    practice: { minutes_due_days: { value: 10, count: "business", basis: "TEST" } },
    weekend: { days: ["sat", "sun"], citation: "Port Alder Code § 1-01", status: "researched", basis: "TEST" },
    holidays: [{ year: 2026, days: [{ date: "2026-03-09", name: "Harbor Day" }], status: "researched", basis: "TEST" }] };
  const bv = view(BUSINESS);
  // Monday 2 March: ten business days, skipping two weekends and Harbor Day, end Tuesday 17 March
  const b = due("3/2/2026", bv);
  assert.equal(expectedBy(b), "2026-03-17");
  assert.match(b.why, /more than 10 business days ago/);
  assert.equal(due("3/2/2026", bv, "2026-03-17T12:00:00Z").why, localize("doctypes.meeting-calendar.taken_place", "this meeting has taken place and no minutes are offered yet"),
    "on the due day itself, not yet late");
  // the same period in calendar days is not the same date
  assert.equal(expectedBy(due("3/2/2026", PA)), "2026-03-12");
  // a year the profile's closures do not cover: not counted, and why, never counted as though it had no holidays
  const late = due("12/28/2026", bv, "2027-02-01T12:00:00Z");
  assert.equal(expectedBy(late), null);
  assert.match(late.why, /could not be counted.*2027/);
  // no weekend stated: a business count is not made (the weekend is never assumed)
  /** @type {TestProfile} */
  const noWeekend = { ...structuredClone(BUSINESS), id: "port-alder-noweekend-test" };
  delete noWeekend.weekend;
  assert.equal(expectedBy(due("3/2/2026", view(noWeekend))), null);
  assert.match(due("3/2/2026", view(noWeekend)).why, /weekend/);
  // the held first profile: 10 business days (OMC 2.20.160) on the City's holiday list (K1504 (5)), as its practice names.
  // Tuesday 13 October 2026 gives 27 October; 19 November gives 7 December (Thanksgiving and the day after skipped)
  assert.equal(expectedBy(due("10/13/2026", HELD)), "2026-10-27");
  assert.match(due("10/13/2026", HELD).why, /more than 10 business days ago/);
  assert.equal(expectedBy(due("11/19/2026", HELD)), "2026-12-07");
  // the same practice naming no closure list, in a view holding its closures only as named lists: not counted, and why
  const unnamed = structuredClone(HELD);
  delete unnamed.practice.minutes_due_days.closures;
  assert.equal(expectedBy(due("10/13/2026", unnamed)), null);
  assert.match(due("10/13/2026", unnamed).why, /10 business days could not be counted/);
});

/* --------------------------------------------------------------------- R18 */

test("R18 the existing fixtures of every type give the verdicts docprofile gave, apart from the added readings", () => {
  const golden = /** @type {Verdicts} */ (JSON.parse(fs.readFileSync(new URL("./fixtures/docprofile-verdicts.json", import.meta.url), "utf8")));
  const ADDED = new Set(["form", "form_why", "sections", "sections_why", "section_digests", "definitions", "exceptions", "counts"]);
  /** @param {ReadReading} p */
  const strip = (p) => Object.fromEntries(Object.entries(p).filter(([k]) => !ADDED.has(k)));
  /** @param {ReadAssessment} r */
  const noSection = (r) => ({ ...r, events: r.events.filter((e) => e.key !== "section" && e.key !== "form"),
                              sections_compared: undefined, sections_why: undefined });
  /* The views as they are: the held profiles and Port Alder name their codes' section
     forms (jurisdictions T33-2), so the new readings are shown to move no verdict. */
  {
    const parsed = new Map(/** @type {Array<[string, Kept]>} */ ([]));
    const readings = new Map(Object.entries(golden.readings));
    for (const c of CASES) {
      const ctx = c.ctx;
      const r = readWith(REG, c.supplied, ctx);
      const g = readings.get(c.id);
      if (!g) assert.fail(`${c.id}: no verdict recorded`);
      assert.equal(r.doctype.type.key, g.type, `${c.id}: type`);
      assert.equal(r.doctype.confidence, g.confidence, `${c.id}: confidence`);
      assert.deepEqual(r.doctype.signals, g.signals, `${c.id}: signals`);
      assert.deepEqual(r.doctype.also, g.also, `${c.id}: also`);
      const own = r.doctype.type.key === "regulation" ? strip(r.parsed) : r.parsed;
      assert.deepEqual(JSON.parse(JSON.stringify(own)), g.parsed, `${c.id}: the reading, entities included`);
      parsed.set(c.id, { t: r.doctype.type, p: r.parsed, ctx });
    }
    for (const [pair, want] of Object.entries(golden.assess)) {
      const [a, b] = pair.split("|");
      const pa = a === undefined ? undefined : parsed.get(a), pb = b === undefined ? undefined : parsed.get(b);
      if (!pa || !pb) assert.fail(`${pair}: a pair of readings not read`);
      const got = pa.t.assess(pa.p, pb.p, pb.ctx);
      const g = noSection(got);
      assert.deepEqual(JSON.parse(JSON.stringify(g.events)), want.events, `${pair}: events`);
      assert.equal(JSON.parse(JSON.stringify(g.meaningful)), want.meaningful, `${pair}: meaningful`);
    }
  }
  assert.equal(Object.keys(golden.readings).length, CASES.length);
});

/* ---------------------------------------------------------------- invariants */

test("R20 no place is named in this module's code, and every type is read under a profile that is not the first", () => {
  /** @param {string} key @param {string} text @param {object} [extra] */
  const read = (key, text, extra) => typeOf(key).parse({ text, view: PA, ...(extra || {}) });
  assert.deepEqual(keys(read("meeting_agenda", PA_AGENDA)), ["PA-101", "PA-102", "PA-103"]);
  const motion = read("meeting_minutes", PA_MINUTES).entities[0];
  if (!motion) assert.fail("no motion read");
  const motionFacts = motion.facts;
  if (!("outcome" in motionFacts)) assert.fail("a motion's facts carry its outcome");
  assert.equal(motionFacts.outcome, "Approved");
  const report = read("staff_report", PA_REPORT);
  if (!("recommendation" in report) || typeof report.recommendation !== "string") assert.fail("a report's recommendation is read");
  assert.match(report.recommendation, /^Adopt Bylaw No\. 2041/);
  const bylaw = read("regulation", PA_BYLAW);
  if (!("instrument" in bylaw)) assert.fail("a regulation reading names its instrument");
  assert.equal(bylaw.instrument, "bylaw");
  assert.equal(read("staff_directory", PA_DIRECTORY).entities.length, 6);
  const meeting = read("meeting_calendar", calendarHtml([["5", "Harbor Commission", "3/3/2026"]])).entities[0];
  if (!meeting) assert.fail("no meeting read");
  const meetingFacts = meeting.facts;
  if (!("body" in meetingFacts)) assert.fail("a meeting's facts carry its body");
  assert.equal(meetingFacts.body, "Harbor Commission");
  assert.deepEqual(read("generic", "x"), { entities: [], facts: {} });
  for (const t of DOCTYPES) {
    const text = new Map([["meeting_agenda", PA_AGENDA], ["meeting_minutes", PA_MINUTES],
      ["staff_report", PA_REPORT], ["regulation", PA_BYLAW], ["staff_directory", PA_DIRECTORY], ["generic", "x"],
      ["meeting_calendar", calendarHtml([["5", "B", "3/3/2026", null, "9"]])], ["policy", PE_POLICY]]).get(t.key);
    if (text === undefined) assert.fail(`no text for ${t.key}`);
    assert.ok(typeFor(REG, { text, view: t.key === "policy" ? PE : PA,
      locator: "https://r.test/Calendar.aspx" }).type.key === t.key, t.key);
  }
  // the first profile's shapes are not recognised when no active profile supplies them
  const oaklandShaped = PA_AGENDA.replace(/PA-(\d)(\d\d)/g, "26-0$1$2");
  for (const v of [PA, EMPTY]) assert.deepEqual(keys(typeOf("meeting_agenda").parse({ text: oaklandShaped, view: v })), []);
  const cites = "Staff recommends amending O.M.C. Section 8.28 per Ordinance No. 13314 C.M.S. and file 26-0910.";
  assert.deepEqual(keys(typeOf("staff_report").parse({ text: cites, view: PA })), []);
  assert.deepEqual(keys(typeOf("regulation").parse({ text: cites + " DOES ORDAIN", view: EMPTY })), []);
  const unnamedCode = typeOf("regulation").parse({ text: "2.20.030 - Definitions.\nA.\nText.", view: PA });
  if (!("form" in unnamedCode)) assert.fail("a regulation reading names its form");
  assert.equal(unnamedCode.form, null,
    "a code number no active profile names is no code section");
  // and the code itself names no place: every name the held profiles cover, searched in the source
  const places = new Set(/** @type {string[]} */ ([]));
  for (const p of list()) for (const c of p.covers || []) for (const w of String(c).split(/\W+/)) if (w.length > 4 && /^[A-Z]/.test(w)) places.add(w);
  for (const f of fs.readdirSync(new URL("..", import.meta.url)).filter((x) => x.endsWith(".mjs"))) {
    const src = fs.readFileSync(new URL(`../${f}`, import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, "");
    for (const w of places) if (!["County", "Cities"].includes(w)) assert.ok(!new RegExp(`\\b${w}\\b`).test(src), `${f} names ${w} outside a comment`);
  }
});

test("R21 deterministic over its inputs apart from R8, and nothing reads a store or the network", () => {
  for (const c of CASES) {
    const v = c.ctx.view;
    if (v === undefined) assert.fail(`${c.id} is read under no view`);
    const ctx = { ...c.ctx, view: v };
    assert.equal(JSON.stringify(readWith(REG, c.supplied, ctx).parsed), JSON.stringify(readWith(REG, c.supplied, ctx).parsed), c.id);
  }
  for (const f of fs.readdirSync(new URL("..", import.meta.url)).filter((x) => x.endsWith(".mjs"))) {
    const src = fs.readFileSync(new URL(`../${f}`, import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, "");
    assert.ok(!/\bfetch\s*\(|node:(?:fs|net|http)|\bD1\b|\.prepare\s*\(|indexedDB|localStorage/.test(src), `${f} reads no store or network`);
    for (const m of src.matchAll(/from\s+"([^"]+)"/g))
      assert.ok(/^\.\/|^\.\.\/(?:docprofile|site-profiles|jurisdictions|bio-plane\/src\/civil-time|bio-plane\/src\/setup-words)\//.test(String(m[1])), `${f} imports only its declared uses: ${m[1]}`);
  }
});

test("R22 an unrecognised document is never assumed decorated, and a type without CERTAIN never asserts unchanged", () => {
  /** @type {ReadType} */
  const g = typeOf("generic");
  const nothing = { entities: [], facts: {} };
  const nothingToo = { entities: [], facts: {} };
  const r = g.assess(nothing, nothingToo, { view: PA });
  assert.notEqual(r.meaningful, false, "generic never says nothing changed by itself");
  const likely = typeFor(REG, { text: "The Select Board DOES HEREBY RESOLVE that the harbor opens.", view: PA });
  assert.equal(likely.type.key, "regulation");
  assert.equal(likely.confidence, CONFIDENCE.LIKELY);
  const none = typeFor(REG, { text: "a letter about nothing in particular", view: PA });
  assert.equal(none.type.key, "generic");
  assert.equal(none.confidence, CONFIDENCE.NONE);
  for (const t of DOCTYPES) assert.ok(!("unchanged" in t), `${t.key} holds no verdict of its own`);
});

test("R23 a reading or a diff that found nothing is a failed reader, and a mass removal is never reported from one", () => {
  /** @type {Array<[string, string]>} */
  const cases = [["meeting_agenda", PA_AGENDA], ["meeting_minutes", PA_MINUTES], ["staff_report", PA_REPORT],
                 ["regulation", PA_BYLAW], ["staff_directory", PA_DIRECTORY]];
  for (const [key, good] of cases) {
    /** @type {ReadType} */
    const t = typeOf(key);
    const a = t.parse({ text: good, view: PA });
    const b = t.parse({ text: "nothing", view: PA });
    /** @type {Array<[ReadReading, ReadReading]>} */
    const pairs = [[a, b], [b, a], [b, b]];
    for (const [x, y] of pairs) {
      const m = t.assess(x, y, { view: PA });
      assert.equal(m.meaningful, null, key);
      assert.deepEqual(m.events, [], key);
      assert.match(m.why, /./);
    }
  }
  const cal = typeOf("meeting_calendar");
  if (!("connections" in cal)) assert.fail("the calendar has its connections");
  const full = cal.parse({ text: calendarHtml([["1", "B", "3/3/2026"], ["2", "C", "3/4/2026"]]) });
  const empty = cal.parse({ text: calendarHtml([]) });
  const m = cal.assess(full, empty, { view: PA, now: NOW });
  assert.equal(m.meaningful, null);
  assert.ok(!m.events.some((e) => e.type === "item_pulled"), "no mass removal from a failed read");
});

test("R24 every no says which no and why", () => {
  const ordain = typeOf("regulation").parse({ text: "DOES ORDAIN", view: PA });
  if (!("number_why" in ordain) || typeof ordain.number_why !== "string") assert.fail("no number_why");
  assert.match(ordain.number_why, /no caption/);
  const unnumbered = typeOf("regulation").parse({ text: PA_BYLAW, view: PA });
  if (!("number_why" in unnumbered) || typeof unnumbered.number_why !== "string") assert.fail("no number_why");
  assert.match(unnumbered.number_why, /carries no number/);
  const nothing = typeOf("regulation").parse({ text: "nothing", view: PA });
  if (!("form_why" in nothing)) assert.fail("no form_why");
  assert.equal(nothing.form_why, localize("doctypes.regulation.no_form", "this text carries no enacting formula, no instrument caption under a body, and no section heading of a code the active jurisdiction profiles name, so it is read as neither an instrument nor a code section"));
  const ordainSections = typeOf("regulation").parse({ text: "DOES ORDAIN", view: PA });
  if (!("sections_why" in ordainSections) || typeof ordainSections.sections_why !== "string") assert.fail("no sections_why");
  assert.match(ordainSections.sections_why, /SECTION 1/);
  const agendaEmpty = typeOf("meeting_agenda").parse({ text: PA_AGENDA, view: EMPTY });
  if (!("references_why" in agendaEmpty)) assert.fail("no references_why");
  assert.equal(agendaEmpty.references_why, localize("doctypes.meeting-agenda.no_file_shape", "no active jurisdiction profile gives the shape of its legislative record's file numbers, so no item was read"));
  const minutesEmpty = typeOf("meeting_minutes").parse({ text: PA_MINUTES, view: EMPTY });
  if (!("body_why" in minutesEmpty)) assert.fail("no body_why");
  assert.equal(minutesEmpty.body_why, localize("doctypes.meeting-minutes.no_body_profile", "no active jurisdiction profile says how a body is named, so which body met is not read"));
  const untitled = typeOf("staff_directory").parse({ text: PA_DIRECTORY.replace("Harbor Staff Directory", "Harbor"), view: PA });
  if (!("title_why" in untitled) || typeof untitled.title_why !== "string") assert.fail("no title_why");
  assert.match(untitled.title_why, /./);
  assert.match(typeFor(REG, { text: "plain", view: PA }).type.key, /generic/);
  const cal = typeOf("meeting_calendar");
  if (!("connections" in cal)) assert.fail("the calendar has its connections");
  const p = cal.parse({ text: calendarHtml([["7", "Harbor Commission", "3/2/2026"]]) });
  const notYet = cal.connections(p, p, { now: NOW, view: EMPTY }).find((x) => x.relation === "minutes_not_yet_published");
  if (!notYet) assert.fail("no minutes_not_yet_published connection");
  assert.match(notYet.why, /not known/);
  /** @type {ReadType} */
  const reg = typeOf("regulation");
  const a = reg.parse({ text: PA_BYLAW, view: PA });
  assert.match(reg.assess(a, a, { view: PA }).why, /./);
});

test("R4 R5 R1 a registry filled by registerDoctypes answers as docprofile's did: first CERTAIN, else best, else generic", () => {
  /** @type {Array<[string, string]>} */
  const made = [[PA_AGENDA, "meeting_agenda"], [PA_MINUTES, "meeting_minutes"], [PA_REPORT, "staff_report"],
                [PA_BYLAW, "regulation"], [PA_DIRECTORY, "staff_directory"]];
  for (const [t, key] of made) {
    const r = typeFor(REG, { text: t, view: PA });
    assert.equal(r.type.key, key);
    assert.equal(r.confidence, CONFIDENCE.CERTAIN);
  }
  const both = typeFor(REG, { text: PA_MINUTES + "\n" + PA_AGENDA, view: PA });
  assert.ok(both.also.some((x) => x.key === "meeting_agenda"));
  assert.ok(registryOf(DOCTYPES).all().length === 8);
});
