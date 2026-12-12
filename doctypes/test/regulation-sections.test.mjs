/* doctypes — the regulation reader's sections, definitions and exceptions (R9–R17, R19),
 * at the module's interface (`regulation` from `doctypes/index.mjs`). The real corpus is the
 * codifier captures in ./fixtures/codifier.json (time-law §4–§5: 53 sections of one code,
 * each its own document, and two charter articles holding 30 sections), read as a text
 * producer gives them (./codifier.mjs), and checked against ./fixtures/codifier-answers.json,
 * which comes from the codifier's markup and a reading of the printed text, not from this
 * reader. Every made-up check also runs under Port Alder, a profile that is not the first. */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { regulation, DOCTYPES } from "../index.mjs";
import { EVENTS } from "../../site-profiles/index.mjs";
import { flattenText, makeLocator } from "../../docprofile/readtext.mjs";
import { combine, list } from "../../jurisdictions/index.mjs";
import { PORT_ALDER, LAKEMONT, view, HELD, PA_BYLAW, PA_CODE, withCodeSections, PA_SECTIONS } from "./fixtures.mjs";
import { servedDocuments, textOf, CODIFIER } from "./codifier.mjs";
import { localize } from "../../bio-plane/src/setup-words/index.mjs";
/** @import { Locate } from "../index.mjs" */
/** @import { RegulationDetection } from "../regulation.mjs" */
/** @import { RegulationReading } from "../index.mjs" */
/** @import { Section, Exception } from "../sections.mjs" */
/** @import { SectionsByCode } from "./fixtures.mjs" */
/** @import { CodifierText } from "./codifier.mjs" */

/**
 * The file `fixtures/codifier-answers.json` (make-codifier-answers.mjs): what a member reads in each codifier capture,
 * by the served document's `Id`: its title, sections, subsections (`<section>|<path>`), definitions and exceptions.
 * @typedef {Object} CodifierAnswersFile
 * @property {string} note
 * @property {string[]} reviewed
 * @property {{[id: string]: {
 *   title: string,
 *   sections: Array<{number: string, heading: string, para: number}>,
 *   subsections: string[],
 *   definitions: Array<{term: string, section: string | null}>,
 *   exceptions: Array<{opens: string, section: string | null, cites: string[]}>,
 * }}} documents
 */
/**
 * The part of `fixtures/fw18-doctypes.json` read here: the proposed ordinance's and the staff report's text.
 * @typedef {Object} Fw18File
 * @property {{regulation: {text: CodifierText}, staff_report: {text: CodifierText}}} documents
 */

/** The value a check before this one already required: the test fails here where it failed on reading it before.
 * @template T
 * @param {T | null | undefined} x
 * @param {string} what
 * @returns {T} */
function present(x, what) {
  if (x === null || x === undefined) assert.fail(`${what} is absent`);
  return x;
}

const ANSWERS = /** @type {CodifierAnswersFile} */ (JSON.parse(fs.readFileSync(new URL("./fixtures/codifier-answers.json", import.meta.url), "utf8"))).documents;
const FW18 = /** @type {Fw18File} */ (JSON.parse(fs.readFileSync(new URL("./fixtures/fw18-doctypes.json", import.meta.url), "utf8"))).documents;
/** @type {object} */
const CODE_VIEW = HELD;
/* The held view with no code's section forms: what a reader knows without them. */
const NO_FORMS = (() => {
  const v = structuredClone(HELD);
  const voc = v.vocabulary;
  const codes = "codes" in voc ? voc.codes : undefined;
  for (const c of Array.isArray(codes) ? codes : []) delete c.sections;
  return v;
})();
/** @type {object} */
const PA = view(PORT_ALDER);
/** @type {object} */
const LK = view(LAKEMONT);
/** @param {{sections: Section[]}} p @returns {Section[]} */
const top = (p) => p.sections.filter((s) => s.heading !== null);

/** A capture read as the plane reads text: flattened, located, parsed.
 * @param {string | CodifierText} supplied
 * @param {object} v
 * @returns {{text: string, locate: Locate, detect: RegulationDetection, parsed: RegulationReading}} */
function read(supplied, v) {
  const flat = flattenText(supplied);
  /** @type {string} */
  const text = flat.text;
  /** @type {Locate} */
  const locate = makeLocator(flat.segments);
  return { text, locate, detect: regulation.detect({ text, view: v }),
           parsed: regulation.parse({ text, view: v, locate }) };
}
const CORPUS = servedDocuments().map(({ capture, doc }) => ({ capture, doc, want: ANSWERS[doc.Id], ...read(textOf(doc), CODE_VIEW) }));

/* ---------------------------------------------------------------------- R9 */

test("R9 form is instrument or code; a code section is CERTAIN only on a heading of a code the view names, then a title", () => {
  assert.equal(CORPUS.length, 55);
  for (const c of CORPUS) {
    assert.equal(c.parsed.form, "code", c.doc.Title);
    assert.equal(c.detect.match, true, c.doc.Title);
    assert.equal(c.detect.confidence, "certain", c.doc.Title);
    assert.ok(present(c.detect.signals, `${c.doc.Title}: signals`).some((s) => /section heading/.test(s)), c.doc.Title);
    // the same document under a view naming no section form: not a code section, not a regulation
    const bare = read(textOf(c.doc), NO_FORMS);
    assert.equal(bare.parsed.form === "code", false, `${c.doc.Title}: no form, no code`);
    assert.ok(!(bare.detect.signals || []).some((x) => /section heading/.test(x)), `${c.doc.Title}: no heading without the code's forms`);
  }
  // an instrument stays an instrument, as before
  assert.equal(regulation.parse({ text: PA_BYLAW, view: PA }).form, "instrument");
  assert.equal(regulation.parse({ text: FW18.regulation.text.document, view: CODE_VIEW }).form, "instrument");
  // a heading needs its title, and its stop; a number alone, or a number in prose, is no heading
  for (const t of ["4-12\n(a)\nText.", "4-12 mooring fees are set by order.", "4-12 Mooring fees\n(a)\nText."])
    assert.equal(regulation.detect({ text: t, view: PA }).match, false, t);
  // one cited heading inside another document is not the code: it must open it, or recur
  const cited = "Minutes of the Harbor Commission\nThe Commission discussed:\n4-12 Mooring fees.\nNo action.";
  assert.equal(regulation.detect({ text: cited, view: PA }).match, false);
  assert.equal(regulation.detect({ text: PA_CODE, view: PA }).confidence, "certain");
  assert.equal(regulation.parse({ text: PA_CODE, view: PA }).form, "code");
  // under a profile naming another code's forms, Port Alder's code is not read
  /** @type {SectionsByCode} */
  const lkForms = { lmc: { number: { re: "L\\d{2}\\.\\d{2}" }, separators: ".", markers: ["numeral"] } };
  assert.equal(regulation.detect({ text: PA_CODE, view: view(withCodeSections(LAKEMONT, lkForms)) }).match, false);
  assert.equal(regulation.detect({ text: "L09.01 Parking.\n1.\nNo parking.", view: view(withCodeSections(LAKEMONT, lkForms)) }).confidence, "certain");
  // neither: a stated null
  const none = regulation.parse({ text: "a letter", view: PA });
  assert.equal(none.form, null);
  assert.equal(none.form_why, localize("doctypes.regulation.no_form", "this text carries no enacting formula, no instrument caption under a body, and no section heading of a code the active jurisdiction profiles name, so it is read as neither an instrument nor a code section"));
});

/* --------------------------------------------------------------------- R10 */

test("R10 sections are one entry per section in document order, {path, number, heading, start, end, source}, nested extents", () => {
  for (const c of CORPUS) {
    const s = c.parsed.sections;
    assert.ok(s.length >= 1, c.doc.Title);
    let last = -1;
    for (const e of s) {
      assert.deepEqual(Object.keys(e).sort(), ["end", "heading", "number", "path", "source", "start"], c.doc.Title);
      assert.ok(Array.isArray(e.path) && e.path.length && e.path.every((p) => typeof p === "string" && p.length));
      assert.ok(e.start >= last, `${c.doc.Title}: in document order`);
      assert.ok(e.start < e.end && e.end <= c.text.length);
      last = e.start;
      assert.deepEqual(e.source, c.locate(e.start), "source is what locate says for the section's start");
      const source = present(e.source, `${c.doc.Title}: source`);
      assert.equal("kind" in source ? source.kind : undefined, "doc-para");
    }
    // a subsection lies inside its parent, and its path extends the parent's
    for (const e of s) if (e.heading === null) {
      const parent = s.find((p) => p.path.length === e.path.length - 1 && p.path.every((x, i) => x === e.path[i]) && p.start <= e.start);
      assert.ok(parent, `${c.doc.Title}: ${e.path.join(".")} has its parent`);
      assert.ok(e.start >= parent.start && e.end <= parent.end, `${c.doc.Title}: ${e.path.join(".")} inside ${parent.path.join(".")}`);
    }
    // the top-level sections tile the text from the first heading to its end
    const t = top(c.parsed);
    for (let i = 1; i < t.length; i++) assert.equal(present(t[i - 1], "the section before").end, present(t[i], "the section").start);
    assert.equal(present(t[t.length - 1], `${c.doc.Title}: the last section`).end, c.text.length);
  }
  // the code's parts: title, chapter, section, then the markers
  const s030 = present(CORPUS.find((c) => /^2\.20\.030/.test(c.doc.Title)), "2.20.030").parsed.sections;
  assert.deepEqual(present(s030[0], "2.20.030's first section").path, ["2", "20", "030"]);
  assert.ok(s030.some((x) => x.path.join(".") === "2.20.030.F.3.a"));
  // no locator: source is null, never composed
  for (const e of regulation.parse({ text: PA_CODE, view: PA }).sections) assert.equal(e.source, null);
});

/* --------------------------------------------------------------------- R11 */

test("R11 numbers, separators and marker order come from the view; SECTION n. is place-free; nothing divides to no sections, with why", () => {
  // the same code text under two marker orders reads two structures
  const p1 = regulation.parse({ text: PA_CODE, view: PA });
  assert.deepEqual(p1.sections.map((s) => s.path.join("/")), ["4/12", "4/12/a", "4/12/b", "4/12/b/i", "4/12/b/ii"]);
  /** @type {object} */
  const flatOrder = view(withCodeSections(PORT_ALDER, { pac: { ...PA_SECTIONS.pac, markers: ["paren_letter"] } }));
  assert.deepEqual(regulation.parse({ text: PA_CODE, view: flatOrder }).sections.map((s) => s.path.join("/")), ["4/12", "4/12/a", "4/12/b"]);
  /** @type {object} */
  const noSep = view(withCodeSections(PORT_ALDER, { pac: { ...PA_SECTIONS.pac, separators: "" } }));
  assert.deepEqual(present(regulation.parse({ text: PA_CODE, view: noSep }).sections[0], "the first section").path, ["4-12"]);
  // the first profile's numbers are not Port Alder's
  assert.equal(regulation.parse({ text: textOf(present(CORPUS[0], "the first capture").doc).document, view: PA }).sections.length, 0);
  // an instrument's own SECTION headings, in sequence from 1, under any view
  const inst = "HARBOR COMMISSION\nBYLAW NO. ____ T.B.S.\nNOW, THEREFORE, THE HARBOR COMMISSION DOES ORDAIN AS FOLLOWS:\n"
    + "SECTION 1. Fees. The fees are set.\nSECTION 4. Not next.\nSECTION 2. Effect. This bylaw takes effect at once.";
  for (const v of [PA, LK, view(withCodeSections(PORT_ALDER, { pac: null }))]) {
    const p = regulation.parse({ text: inst, view: v });
    assert.deepEqual(p.sections.map((s) => [s.number, s.heading]), [["1", "Fees"], ["2", "Effect"]]);
    assert.equal(present(p.sections[1], "the second section").end, inst.length);
  }
  // nothing divides: empty, with why, never one section standing for the whole
  /** @type {Array<[string, object, RegExp | string]>} */
  const cases = [["DOES ORDAIN that the harbor opens.", PA, /SECTION 1/],
                              [PA_CODE, LK, localize("doctypes.sections.neither_form_no_codes", "this text was read as neither an instrument nor a code section, so it is not divided into sections; and no active jurisdiction profile gives a section-number form for any code")],
                              ["a letter", PA, localize("doctypes.sections.neither_form", "this text was read as neither an instrument nor a code section, so it is not divided into sections")]];
  for (const [t, v, want] of cases) {
    const p = regulation.parse({ text: t, view: v });
    assert.deepEqual(p.sections, []);
    if (want instanceof RegExp) assert.match(present(p.sections_why, "sections_why"), want);
    else assert.equal(p.sections_why, want);
  }
});

/* --------------------------------------------------------------------- R12 */

test("R12 a per-section document gives its one section with exact boundaries; a charter article gives each of its sections", () => {
  let perSection = 0, article = 0;
  for (const c of CORPUS) {
    const t = top(c.parsed);
    const want = present(c.want, `${c.doc.Title}: its answers`).sections;
    assert.deepEqual(t.map((s) => [s.number, s.heading]), want.map((s) => [s.number, s.heading]), c.doc.Title);
    const paras = textOf(c.doc).paragraphs;
    /** @param {number} i @returns {number} */
    const offsetOf = (i) => paras.slice(0, i).reduce((n, p) => n + p.text.length + 1, 0);
    t.forEach((s, i) => {
      assert.equal(s.start, offsetOf(present(want[i], "the answer's section").para), `${c.doc.Title} ${s.number}: starts where the codifier's section starts`);
      assert.equal(s.end, i + 1 < want.length ? offsetOf(present(want[i + 1], "the answer's next section").para) - 0 : c.text.length,
        `${c.doc.Title} ${s.number}: ends where the next starts, or at the document's end`);
    });
    if (/^ARTICLE/.test(c.doc.Title)) article += t.length;
    else { perSection++; assert.equal(t.length, 1); assert.equal(present(t[0], "the section").start, 0); assert.equal(present(t[0], "the section").end, c.text.length); }
  }
  assert.equal(perSection, 53);
  assert.equal(article, 30);
});

/* --------------------------------------------------------------------- R13 */

test("R13 definitions: each passage in the definitional voice, {term, start, end, source, section}, a term defined twice twice", () => {
  for (const c of CORPUS) {
    const got = c.parsed.definitions;
    assert.deepEqual(got.map((d) => ({ term: d.term, section: d.section && d.section.join(".") })), present(c.want, `${c.doc.Title}: its answers`).definitions, c.doc.Title);
    for (const d of got) {
      assert.ok(["end", "section", "source", "start", "term"].every((k) => k in d));
      assert.ok(c.text.slice(d.start, d.end).includes(d.term), `${d.term} is in its own passage`);
      assert.deepEqual(d.source, c.locate(d.start));
    }
  }
  const all = CORPUS.flatMap((c) => c.parsed.definitions.map((d) => d.term));
  assert.equal(all.filter((t) => t === "Covered Unit").length, 2, "defined twice, read twice");
  assert.ok(all.includes("Board") && all.includes("Residential Rent Adjustment Board"), "two terms of one passage");
  // the forms of the voice, under a profile that is not the first
  const t = "4-12 Mooring fees.\n(a)\nAs used in this chapter, \"float\" is a town dock.\n(b)\n\"Vessel\" includes a raft. "
    + "'Season' shall mean April to October.\n\"Season\" means the summer.";
  const p = regulation.parse({ text: t, view: PA });
  assert.deepEqual(p.definitions.map((d) => [d.term, present(d.section, d.term).join("/")]),
    [["float", "4/12/a"], ["Vessel", "4/12/b"], ["Season", "4/12/b"], ["Season", "4/12/b"]]);
  // a definition introducing a list runs over the list
  const e = present(CORPUS.find((c) => /^2\.20\.030/.test(c.doc.Title)), "2.20.030");
  const lb = present(e.parsed.definitions.find((d) => d.term === "Local body"), "Local body");
  assert.match(e.text.slice(lb.start, lb.end), /means:\n1\.\n[\s\S]*\n4\.\n/);
});

/* --------------------------------------------------------------------- R14 */

test("R14 exceptions: each passage that excepts, {start, end, source, section, cites}, cites read by the view's forms", () => {
  for (const c of CORPUS) {
    const got = c.parsed.exceptions;
    /** @param {Exception} x */
    const opens = (x) => c.text.slice(x.start, x.end).split(/\s+/).slice(0, 6).join(" ");
    assert.deepEqual(got.map((x) => ({ opens: opens(x), section: x.section && x.section.join("."), cites: x.cites })), present(c.want, `${c.doc.Title}: its answers`).exceptions, c.doc.Title);
    for (const x of got) {
      assert.ok(["cites", "end", "section", "source", "start"].every((k) => k in x));
      assert.match(c.text.slice(x.start, x.end), /except\s+as|notwithstanding|not\s+apply/i);
      assert.deepEqual(x.source, c.locate(x.start));
    }
  }
  assert.equal(CORPUS.reduce((n, c) => n + c.parsed.exceptions.length, 0), 26);
  // the phrases, and cites in the view's own forms only
  const t = "4-12 Mooring fees.\n(a)\nExcept as provided in 4-14, fees apply. Notwithstanding 2.20.030, they are due.\n"
    + "(b)\nThis section does not apply to town vessels. The rules shall not apply in winter.";
  const p = regulation.parse({ text: t, view: PA });
  assert.deepEqual(p.exceptions.map((x) => [present(x.section, "its section").join("/"), x.cites]),
    [["4/12/a", ["4-14"]], ["4/12/a", []], ["4/12/b", []], ["4/12/b", []]]);
  assert.deepEqual(regulation.parse({ text: t, view: view(withCodeSections(PORT_ALDER, { pac: null })) }).exceptions.map((x) => x.cites), [[], [], [], []]);
});

/* --------------------------------------------------------------------- R15 */

test("R15 definitions and exceptions are readings, never law relations: nothing records defines or excepts", () => {
  for (const c of CORPUS) {
    const json = JSON.stringify(c.parsed);
    assert.ok(!/"(?:relation|connection)"\s*:\s*"(?:defines|excepts)"/.test(json), c.doc.Title);
    assert.ok(!c.parsed.entities.some((e) => /defin|except/i.test(e.kind)));
  }
  assert.equal("connections" in regulation ? typeof regulation.connections : "undefined", "undefined", "regulation emits no connections at all");
  for (const t of DOCTYPES) assert.ok(!/defines|excepts/.test(String(("connections" in t && t.connections) || "")), t.key);
});

/* --------------------------------------------------------------------- R16 */

test("R16 a section whose heading, text, definitions or exceptions moved, or present on one side, gives instrument_changed naming it", () => {
  const c = present(CORPUS.find((x) => /^2\.20\.030/.test(x.doc.Title)), "2.20.030");
  const a = c.parsed;
  /** @param {string} t */
  const reread = (t) => regulation.parse({ text: t, view: CODE_VIEW });
  /** @param {RegulationReading} b */
  const evs = (b) => regulation.assess(a, b, { view: CODE_VIEW }).events.filter((e) => e.key === "section");
  assert.deepEqual(evs(reread(c.text)), [], "the same text: nothing about sections");
  // a word of D's text changes
  const t1 = c.text.replace("\"City\" means the city of Oakland.", "\"City\" means the city and its port.");
  const e1 = evs(reread(t1));
  assert.deepEqual(e1.map((e) => [present(e.section, "its section").join("."), e.moved]), [["2.20.030", ["text"]], ["2.20.030.D", ["text"]]]);
  assert.equal(present(e1[0], "the first event").type, "instrument_changed");
  assert.equal(EVENTS.instrument_changed.significance, "event");
  // a definition's term changes
  const e2 = evs(reread(c.text.replace("\"On-line\" means", "\"Online\" means")));
  assert.ok(e2.some((e) => present(e.section, "its section").join(".") === "2.20.030.H" && present(e.moved, "what moved").includes("definitions")));
  // an exception added
  const e3 = evs(reread(c.text.replace("\"City\" means the city of Oakland.", "\"City\" means the city of Oakland, except as provided in 2.20.180.")));
  assert.ok(e3.some((e) => present(e.section, "its section").join(".") === "2.20.030.D" && present(e.moved, "what moved").includes("exceptions")));
  // the heading changes
  const e4 = evs(reread(c.text.replace("2.20.030 - Definitions.", "2.20.030 - Terms.")));
  assert.ok(e4.some((e) => present(e.section, "its section").join(".") === "2.20.030" && present(e.moved, "what moved").includes("heading")));
  // a subsection gone, and one new: each named, which side
  const e5 = evs(reread(c.text.replace(/\nJ\.\n[^\n]*/, "")));
  assert.ok(e5.some((e) => present(e.section, "its section").join(".") === "2.20.030.J" && e.now === null && /not read now/.test(String(e.why))));
  const e6 = regulation.assess(reread(c.text.replace(/\nJ\.\n[^\n]*/, "")), a, { view: CODE_VIEW }).events.filter((e) => e.key === "section");
  assert.ok(e6.some((e) => present(e.section, "its section").join(".") === "2.20.030.J" && e.was === null && e.why === localize("doctypes.regulation.section_added", "section {number} is read now and was not read before", { number: e.now })));
  for (const e of [...e1, ...e2, ...e3, ...e4, ...e5, ...e6]) assert.equal(e.type, "instrument_changed");
  // no sections on either side: nothing about sections, and why
  const i = regulation.parse({ text: PA_BYLAW.replace("SECTION 1. ", ""), view: PA });
  assert.equal(i.instrument, "bylaw");
  const r = regulation.assess(i, structuredClone(i), { view: PA });
  assert.equal(r.sections_compared, false);
  assert.equal(r.sections_why, localize("doctypes.regulation.sections_none_read", "no section was read from either reading, so nothing is said about sections: {why}", { why: String(i.sections_why) }));
  assert.ok(!r.events.some((e) => e.key === "section"));
  // the article: one section of thirty changed, one event
  const art = present(CORPUS.find((x) => /ARTICLE II/.test(x.doc.Title)), "ARTICLE II");
  const changed = reread(art.text.replace("Section 209. Quorum.", "Section 209. A quorum."));
  const ae = regulation.assess(art.parsed, changed, { view: CODE_VIEW }).events.filter((e) => e.key === "section");
  assert.deepEqual(ae.map((e) => present(e.section, "its section").join(".")), ["209"]);
  assert.equal(regulation.assess(art.parsed, changed, { view: CODE_VIEW }).meaningful, true);
});

/* --------------------------------------------------------------------- R17 */

test("R17 tested on the captured codifier sections and charter articles, with their provenance, every boundary exact", () => {
  assert.equal(CODIFIER.captures.length, 3);
  for (const cap of CODIFIER.captures) {
    assert.match(cap.source, /^https:\/\/api\.municode\.com\/CodesContent\?/, "source URL");
    assert.match(cap.sha256, /^[0-9a-f]{64}$/);
    assert.ok(cap.bytes > 0 && cap.status === 200 && !Number.isNaN(Date.parse(cap.fetched)));
  }
  const codeSections = CORPUS.filter((c) => !/^ARTICLE/.test(c.doc.Title)).length;
  const charterSections = CORPUS.filter((c) => /^ARTICLE/.test(c.doc.Title)).reduce((n, c) => n + top(c.parsed).length, 0);
  assert.ok(codeSections >= 50, `about 50 sections of one code (${codeSections})`);
  assert.ok(charterSections >= 10, `about 10 charter sections (${charterSections})`);
  // every section and subsection boundary, against the codifier's markup as a member reads it
  for (const c of CORPUS) {
    const t = top(c.parsed);
    const got = c.parsed.sections.filter((s) => s.heading === null).map((s) => {
      const h = [...t].reverse().find((x) => x.start <= s.start);
      if (!h) assert.fail(`${c.doc.Title}: ${s.number} has a section above it`);
      return `${h.number}|${s.path.slice(h.path.length).join(".")}`;
    });
    assert.deepEqual(got, present(c.want, `${c.doc.Title}: its answers`).subsections, c.doc.Title);
    for (const s of c.parsed.sections.filter((x) => x.heading === null)) {
      const line = c.text.slice(s.start, c.text.indexOf("\n", s.start) < 0 ? c.text.length : c.text.indexOf("\n", s.start));
      assert.match(line, /^\(?[A-Za-z0-9]{1,4}[.)]$/, `${c.doc.Title}: ${s.number} starts at its own marker`);
    }
  }
  // the two measured instruments
  const A = regulation.parse({ text: FW18.regulation.text.document, view: CODE_VIEW });
  assert.deepEqual(A.sections.map((s) => [s.number, s.heading]), [["1", "Amendment of Oakland Municipal Code"]]);
  assert.equal(present(A.sections[0], "the ordinance's section").start, FW18.regulation.text.document.indexOf("SECTION 1."));
  assert.equal(present(A.sections[0], "the ordinance's section").end, FW18.regulation.text.document.length);
  assert.deepEqual([A.definitions, A.exceptions], [[], []], "the proposed ordinance's text read here defines and excepts nothing");
  const B = regulation.parse({ text: FW18.staff_report.text.document, view: CODE_VIEW });
  assert.equal(B.form, "instrument");
  assert.deepEqual(B.sections, []);
  assert.match(present(B.sections_why, "sections_why"), /SECTION 1/);
  assert.deepEqual([B.definitions, B.exceptions], [[], []]);
  // the test profile's code (jurisdictions R22, R57): it names section forms, and its code is read by them
  const tp = present(list().find(/** @param {{test?: boolean}} x */ (x) => x.test), "the test profile");
  const tv = combine([tp.id]).view;
  if (!tv) assert.fail(`the test profile ${tp.id} does not combine`);
  const codes = ((tv.vocabulary || {}).codes || []).filter(/** @param {{sections?: object}} x */ (x) => x.sections);
  assert.ok(codes.length >= 1, `the test profile ${tp.id} names a code with section forms (jurisdictions T33-2)`);
  /* A section of the test profile's code, written in its forms (`<n>-<n>` numbers, `(1)`,
     `(a)`, `(i)` subsections; jurisdictions T33-2), read by them and nothing else. */
  const ellery = ["12-3 Harbour dues.", "(1)", "\"Berth\" means a mooring at a public quay.", "(2)",
    "Dues are payable monthly, except as provided in 12-5.", "(a)", "A fishing vessel pays half.", "(i)",
    "This paragraph does not apply to a vessel over forty feet.", "12-4 Collection.", "The Harbourmaster collects dues."].join("\n");
  const pe = read(ellery, tv);
  assert.equal(pe.parsed.form, "code");
  assert.equal(pe.detect.confidence, "certain");
  assert.deepEqual(pe.parsed.sections.map((x) => x.path.join("-")), ["12-3", "12-3-1", "12-3-2", "12-3-2-a", "12-3-2-a-i", "12-4"]);
  assert.deepEqual(pe.parsed.sections.map((x) => [x.start, x.end]), [[0, ellery.indexOf("12-4")],
    [ellery.indexOf("(1)"), ellery.indexOf("(2)")], [ellery.indexOf("(2)"), ellery.indexOf("12-4")],
    [ellery.indexOf("(a)"), ellery.indexOf("12-4")], [ellery.indexOf("(i)"), ellery.indexOf("12-4")], [ellery.indexOf("12-4"), ellery.length]]);
  assert.deepEqual(pe.parsed.definitions.map((x) => [x.term, present(x.section, x.term).join("-")]), [["Berth", "12-3-1"]]);
  assert.deepEqual(pe.parsed.exceptions.map((x) => [present(x.section, "its section").join("-"), x.cites]), [["12-3-2", ["12-5"]], ["12-3-2-a-i", []]]);
});

/* --------------------------------------------------------------------- R19 */

test("R19 sections, definitions and exceptions each carry a stated count, and an unplaced passage is listed with section null and why", () => {
  for (const c of [...CORPUS.map((x) => x.parsed), regulation.parse({ text: PA_BYLAW, view: PA }), regulation.parse({ text: "x", view: PA })]) {
    assert.equal(c.counts.sections, c.sections.length);
    assert.equal(c.counts.definitions, c.definitions.length);
    assert.equal(c.counts.exceptions, c.exceptions.length);
    assert.equal(c.counts.definitions_unplaced, c.definitions.filter((d) => d.section === null).length);
    assert.equal(c.counts.exceptions_unplaced, c.exceptions.filter((d) => d.section === null).length);
  }
  // before the first heading: listed, section null, why
  const t = "\"Harbor\" means the town harbor. This chapter does not apply to rivers.\n" + PA_CODE + "\n4-14 Exemptions.\nNone.";
  const p = regulation.parse({ text: t, view: PA });
  assert.equal(p.form, "code");
  const d = present(p.definitions.find((x) => x.term === "Harbor"), "Harbor");
  assert.equal(d.section, null);
  assert.match(present(d.why, "why"), /before the first heading/);
  const e = present(p.exceptions.find((x) => x.start === 0 || t.slice(x.start).startsWith("This chapter")), "the exception before the first heading");
  assert.equal(e.section, null);
  assert.match(present(e.why, "why"), /before the first heading/);
  assert.equal(p.counts.definitions_unplaced, 1);
  assert.equal(p.counts.exceptions_unplaced, 1);
  // undivided text: every passage listed, none dropped, each saying why
  const u = regulation.parse({ text: "NOW, THEREFORE, THE HARBOR COMMISSION DOES ORDAIN: \"Dock\" means a float. Fees shall not apply to rafts.", view: PA });
  assert.deepEqual(u.sections, []);
  assert.equal(u.definitions.length, 1);
  assert.equal(u.exceptions.length, 1);
  for (const x of [...u.definitions, ...u.exceptions]) { assert.equal(x.section, null); assert.match(present(x.why, "why"), /not divided into sections/); }
});
