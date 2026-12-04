/* Fixtures for doctypes' requirement-named tests (copied from docprofile's, T33-13, with
 * Port Alder's code's section forms, which R9–R11 read).
 *
 * TWO MADE-UP JURISDICTIONS, neither of them Oakland (R30): Port Alder and Lakemont.
 * Each is a TEST profile in `jurisdictions`' shape (its R1–R7), every fact carrying
 * `basis: "TEST"`. They differ in every fact a content type reads, so a test can show
 * a reader following the view it is given and nothing else (R6).
 *
 * `view(...)` is `jurisdictions.combine` of the profiles given (its R12–R16): the
 * view a caller passes as `ctx.view`. Patterns are written the way the held profiles
 * write them, anchors and groups included.
 */
import { combine, validate, list } from "../../jurisdictions/index.mjs";
/** @import { ViewSource } from "../policy-header.mjs" */
/** @import { View } from "../../jurisdictions/types.mjs" */
/** @import { Locate } from "../index.mjs" */

/** A test locator: it wraps a function that returns an opaque placement marker as docprofile's `Locate`. A reader hands
 *  a `source` on unread (R7), so a test may mark placements with a shape of its own; this states that for the reader's
 *  type without changing the marker the reader stores.
 *  @param {(offset: number) => unknown} f @returns {Locate} */
export const asLocate = (f) => /** @type {Locate} */ (/** @type {unknown} */ (f));

/**
 * A pattern as a profile writes it (jurisdictions R1): its source and, where any, its flags.
 * @typedef {Object} Pattern
 * @property {string} re
 * @property {string} [flags]
 */
/**
 * A vocabulary fact of a test profile: its pattern and its basis.
 * @typedef {Object} Fact
 * @property {Pattern} pattern
 * @property {string} basis
 */
/**
 * A code's section forms (jurisdictions R6): its section numbers' pattern, the separators between their parts, and the
 * subsection markers in their order.
 * @typedef {Object} CodeSections
 * @property {Pattern} number
 * @property {string} separators
 * @property {string[]} markers
 */
/**
 * A code a test profile names, with its section forms where it gives them.
 * @typedef {Object} ProfileCode
 * @property {string} key
 * @property {string} label
 * @property {Pattern} pattern
 * @property {CodeSections} [sections]
 * @property {string} basis
 */
/**
 * The section forms `withCodeSections` puts in place, by code key: a code's forms, or null to remove them.
 * @typedef {Object} SectionsByCode
 * @property {CodeSections | null} [pac]
 * @property {CodeSections | null} [lmc]
 */
/**
 * A test profile's enactment space: its label, its number forms and its kinds.
 * @typedef {Object} EnactmentSpace
 * @property {string} label
 * @property {Array<{form: string, pattern: Pattern, normal: Array<{group: number, upper?: boolean}>, basis: string}>} forms
 * @property {Array<{kind: string, prefix: Pattern, basis: string}>} kinds
 */
/**
 * A test profile's vocabulary, as these fixtures write it.
 * @typedef {Object} TestVocabulary
 * @property {Fact[]} furniture
 * @property {Fact[]} bodies
 * @property {Fact[]} member_titles
 * @property {Fact[]} [enactment_markers]
 * @property {ProfileCode[]} codes
 * @property {Array<{pattern: Pattern, system: string, basis: string}>} file_numbers
 * @property {Fact[]} report_titles
 * @property {Fact[]} report_sections
 * @property {Fact[]} recommendation_openers
 * @property {Fact[]} [template_blanks]
 */
/**
 * A practice period of a test profile (jurisdictions' `practice.minutes_due_days`): its value and how it is counted.
 * @typedef {Object} TestPractice
 * @property {{value: number, count?: string, basis: string}} minutes_due_days
 */
/**
 * A made-up jurisdiction profile in `jurisdictions`' shape (its R1–R7), every fact carrying `basis: "TEST"`; the weekend
 * and holidays where a test gives them.
 * @typedef {Object} TestProfile
 * @property {string} id
 * @property {string} name
 * @property {string[]} covers
 * @property {boolean} test
 * @property {{enactment: EnactmentSpace}} spaces
 * @property {Array<{origin: string, name: string, hosts: string[], basis: string}>} systems
 * @property {TestVocabulary} vocabulary
 * @property {TestPractice} practice
 * @property {{days: string[], citation: string, status: string, basis: string}} [weekend]
 * @property {Array<{year: number, days: Array<{date: string, name: string}>, status: string, basis: string}>} [holidays]
 */
/**
 * A combined view (`jurisdictions.combine`'s), as these tests read it: the view a caller passes as `ctx.view`, which is
 * jurisdictions' own `View`.
 * @typedef {View} TestView
 */
/**
 * The practice of a held view, as these tests read it: the minutes-due period and the closure list it counts on.
 * @typedef {Object} HeldPractice
 * @property {{value: number, count?: string, closures?: string}} minutes_due_days
 */
/**
 * The combined view of held profiles (the non-test ones, or `jurisdictions`' own test profile): jurisdictions' own
 * `View`, carrying a vocabulary, a practice and standard sources.
 * @typedef {View} HeldView
 */

/** @param {string} re @param {string} [flags] @returns {Pattern} */
const p = (re, flags) => {
  if (flags) return { re, flags };
  return { re };
};
/** @param {Pattern} pattern @param {object} [extra] @returns {Fact} */
const fact = (pattern, extra) => ({ pattern, basis: "TEST", ...(extra || {}) });

/** Port Alder's code's section form, unlike the first profile's: `<chapter>-<section>`
 *  numbers, `(a)` then `(i)` subsections.
 *  @type {{pac: CodeSections}} */
export const PA_SECTIONS = { pac: { number: p("\\d{1,2}-\\d{2}"), separators: "-", markers: ["paren_letter", "roman"] } };

/** @type {TestProfile} */
export const PORT_ALDER = {
  id: "port-alder-test", name: "Port Alder (test)", covers: ["Town of Port Alder"], test: true,
  spaces: {
    enactment: {
      label: "Port Alder bylaws and orders",
      forms: [{ form: "serial", pattern: p("^0*(\\d{3,4})$"), normal: [{ group: 1 }], basis: "TEST" }],
      kinds: [
        { kind: "bylaw", prefix: p("bylaw\\s+(?:no\\.?\\s*)?", "i"), basis: "TEST" },
        { kind: "order", prefix: p("order\\s+(?:no\\.?\\s*)?", "i"), basis: "TEST" },
      ],
    },
  },
  systems: [{ origin: "pa-records", name: "Port Alder records", hosts: ["records.portalder.test"], basis: "TEST" }],
  vocabulary: {
    furniture: [fact(p("^Town of Port Alder$")), fact(p("^Office of the Town Recorder$")), fact(p("^View Record$"))],
    bodies: [fact(p("(Harbor Commission|Select Board|Committee)\\s*$", "i"))],
    member_titles: [fact(p("^Selectperson"))],
    enactment_markers: [fact(p("T\\.B\\.S\\."))],
    codes: [{ key: "pac", label: "P.A.C.", pattern: p("P\\.A\\.C\\.|Port Alder Code"), sections: PA_SECTIONS.pac, basis: "TEST" }],
    file_numbers: [{ pattern: p("PA-\\d{3}"), system: "pa-records", basis: "TEST" }],
    report_titles: [fact(p("^MEMO TO THE (?:BOARD|COMMISSION)\\b"))],
    report_sections: [fact(p("^RECOMMENDATION\\b")), fact(p("^SUMMARY\\b")), fact(p("^COST\\b")),
                      fact(p("^HISTORY\\b")), fact(p("^NEXT STEPS\\b"))],
    recommendation_openers: [fact(p("The Manager advises that", "i"))],
    template_blanks: [fact(p("SPONSOR: \\[NAME\\]"))],
  },
  practice: { minutes_due_days: { value: 10, basis: "TEST" } },
};

/** @type {TestProfile} */
export const LAKEMONT = {
  id: "lakemont-test", name: "Lakemont (test)", covers: ["City of Lakemont"], test: true,
  spaces: {
    enactment: {
      label: "Lakemont ordinances",
      forms: [{ form: "serial", pattern: p("^(L\\d{3})$", "i"), normal: [{ group: 1, upper: true }], basis: "TEST" }],
      kinds: [{ kind: "ordinance", prefix: p("ordinance\\s+(?:no\\.?\\s*)?", "i"), basis: "TEST" }],
    },
  },
  systems: [{ origin: "lk-records", name: "Lakemont records", hosts: ["records.lakemont.test"], basis: "TEST" }],
  vocabulary: {
    furniture: [fact(p("^City of Lakemont$"))],
    bodies: [fact(p("Lakemont Council\\s*$", "i"))],
    member_titles: [fact(p("^Alderman"))],
    codes: [{ key: "lmc", label: "L.M.C.", pattern: p("L\\.M\\.C\\."), basis: "TEST" }],
    file_numbers: [{ pattern: p("LK\\d{5}"), system: "lk-records", basis: "TEST" }],
    report_titles: [fact(p("^COUNCIL BRIEFING\\b"))],
    report_sections: [fact(p("^RECOMMENDATION\\b")), fact(p("^CONTEXT\\b")), fact(p("^BUDGET\\b")), fact(p("^RISKS\\b"))],
    recommendation_openers: [fact(p("Officers propose that", "i"))],
  },
  practice: { minutes_due_days: { value: 30, basis: "TEST" } },
};

/** `jurisdictions.combine` of these profiles, as a caller would pass it. Every
 *  fixture profile must validate, or the tests are not testing what they claim.
 *  @param {...TestProfile} profiles
 *  @returns {TestView} */
export function view(...profiles) {
  for (const pr of profiles) {
    const v = validate(pr);
    if (!v.ok) throw new Error(`fixture profile ${pr.id} is invalid: ${JSON.stringify(v.errors)}`);
  }
  const r = combine(profiles);
  if (!r.ok || !r.view) throw new Error(`fixture views do not combine: ${JSON.stringify(r.errors)}`);
  return r.view;
}

/** A made-up profile with its codes' section forms (jurisdictions R6) replaced: `null`
 *  removes a code's forms. The result goes through `view`, so it is validated and combined
 *  as any profile is.
 *  @param {TestProfile} profile
 *  @param {SectionsByCode} sections
 *  @returns {TestProfile} */
export function withCodeSections(profile, sections) {
  const out = structuredClone(profile);
  out.vocabulary.codes = out.vocabulary.codes.map((c) => {
    if (!Object.hasOwn(sections, c.key)) return c;
    const s = sectionsGiven(sections, c.key);
    if (s) return { key: c.key, label: c.label, pattern: c.pattern, basis: c.basis, sections: s };
    return { key: c.key, label: c.label, pattern: c.pattern, basis: c.basis };
  });
  return out;
}

/** The forms `sections` gives the code `key`, or null, or undefined when it names that code not at all.
 *  @param {SectionsByCode} sections
 *  @param {string} key
 *  @returns {CodeSections | null | undefined} */
function sectionsGiven(sections, key) {
  if (key === "pac") return sections.pac;
  if (key === "lmc") return sections.lmc;
  return undefined;
}

/** A view with no profile in it: nothing local is known.
 *  @type {TestView} */
export const EMPTY = view();

/** The view of every NON-TEST profile `jurisdictions` holds, PASSED EXPLICITLY: the real
 *  documents the converted suites read were published where the held profile describes, and
 *  this is the view an instance using that profile hands its readers. Where a document came
 *  from is provenance, not a place in the product (layers.md, "No jurisdiction in the
 *  product", rule 6); the test names no place, it asks `jurisdictions` for what it holds.
 *  @type {HeldView} */
export const HELD = (() => {
  const r = combine(list().filter((x) => !x.test).map((x) => x.id));
  if (!r.ok || !r.view) throw new Error(`the held profiles do not combine: ${JSON.stringify(r.errors)}`);
  return r.view;
})();

/* ---- documents written in Port Alder's vocabulary ---- */

/** An agenda: file numbers alone on their lines, item blocks, a masthead on every
 *  page, the jurisdiction's furniture between pages. */
export const PA_AGENDA = [
  "Tuesday, March 3, 2026",
  "Harbor Commission",
  "Agenda - FINAL",
  "Roll Call",
  "1",
  "Call To Order And Welcome",
  "PA-101",
  "Subject:",
  "Dock Fee Schedule",
  "From:",
  "Harbor Master",
  "Recommendation: Adopt the dock fee schedule for the season",
  "2.1",
  "PA-102",
  "Page 1",
  "Town of Port Alder",
  "Tuesday, March 3, 2026",
  "Agenda - FINAL",
  "Subject:",
  "Mooring Permits",
  "From:",
  "Selectperson Reyes",
  "Recommendation: Receive the report",
  "2.2",
  "PA-103",
  "Page 2",
  "Town of Port Alder",
  "Agenda - FINAL",
  "PA-101",
].join("\n");

/** Minutes: masthead at page rate, a motion with its vote, a roster, the frame. */
export const PA_MINUTES = [
  "Wednesday, March 4, 2026",
  "Harbor Commission",
  "Meeting Minutes - DRAFT",
  "The Harbor Commission Convened At 6:30 P.M.",
  "Ana Reyes, Bo Chen, and Cy Diaz",
  "Present",
  "3 -",
  "Dee Park",
  "Excused",
  "1 -",
  "3.1",
  "Subject:",
  "Dock Fee Schedule",
  "From:",
  "Harbor Master",
  "PA-101",
  "A motion was made by Ana Reyes, seconded by Bo Chen, that this matter be Approved. The motion carried by the following vote:",
  "Aye:",
  "Ana Reyes, Bo Chen, and Cy Diaz",
  "3 -",
  "Excused:",
  "Dee Park",
  "1 -",
  "Page 1",
  "Town of Port Alder",
  "Wednesday, March 4, 2026",
  "Harbor Commission",
  "Meeting Minutes - DRAFT",
  "3.2",
  "Subject:",
  "Mooring Permits",
  "PA-103",
  "This Informational Report be Received and Filed.",
  "Page 2",
  "Town of Port Alder",
  "Wednesday, March 4, 2026",
  "Harbor Commission",
  "Meeting Minutes - DRAFT",
  "There Being No Further Business, The Harbor Commission Adjourned The Meeting At 7:02 P.M.",
].join("\n");

/** A staff memo in the Port Alder template, citing a bylaw, the code and a file. */
export const PA_REPORT = [
  "MEMO TO THE BOARD",
  "TO: Select Board FROM: Town Manager SUBJECT: Mooring Fees DATE: March 1, 2026",
  "RECOMMENDATION",
  "Adopt Bylaw No. 2041 T.B.S. amending P.A.C. Section 4.12 to set mooring fees.",
  "SUMMARY",
  "The fees were last set by Order No. 1990, under file PA-117.",
  "COST",
  "None to the general fund.",
  "HISTORY",
  "See P.A.C. Section 4.12 and Bylaw No. 2041.",
  "Respectfully submitted,",
  "Town Manager",
].join("\n");

/** A bylaw: body above its own blank caption, recitals, the operative voice. */
export const PA_BYLAW = [
  "HARBOR COMMISSION",
  "BYLAW NO. ____ T.B.S.",
  "SPONSOR: [NAME]",
  "A BYLAW AMENDING THE TOWN CODE CHAPTER 4 TO SET MOORING FEES FOR THE TOWN HARBOR.",
  "WHEREAS, Order No. 1990 set the mooring fees; and",
  "WHEREAS, the fees no longer cover the harbor's costs; and",
  "NOW, THEREFORE, THE HARBOR COMMISSION DOES ORDAIN AS FOLLOWS:",
  "SECTION 1. P.A.C. Section 4.12 is hereby amended to read as set out below.",
].join("\n");

/** A directory: six addresses at one domain, a title line naming it. */
export const PA_DIRECTORY = [
  "Harbor Staff Directory",
  "Ana Reyes, Harbor Master  areyes@portalder.test  555-201-0001",
  "Bo Chen, Deputy  bchen@portalder.test  555-201-0002",
  "Cy Diaz, Clerk  cdiaz@portalder.test  555-201-0003",
  "Dee Park, Warden  dpark@portalder.test  555-201-0004",
  "Eli Moss, Ranger  emoss@portalder.test  555-201-0005",
  "Fay Lin, Engineer  flin@portalder.test  555-201-0006",
].join("\n");

/** A section of Port Alder's code, as its codifier would serve it. */
export const PA_CODE = [
  "4-12 Mooring fees.",
  "(a)",
  "\"Mooring\" means the berthing of a vessel at a town float.",
  "(b)",
  "Fees are set by order of the Harbor Commission, except as provided in 4-14.",
  "(i)",
  "A vessel under ten feet pays no fee.",
  "(ii)",
  "This section does not apply to town vessels.",
  "(Bylaw 2041, 2026)",
].join("\n");

/* ---- HTML captures, for the layered pipeline ---- */

/** @param {string} v @returns {string} */
const vs = (v) => `<input type="hidden" name="__VIEWSTATE" id="__VIEWSTATE" value="${v}" />`;

/**
 * One meeting row of a calendar page: id, body, `M/D/YYYY` date, and the status, agenda id and minutes id where given.
 * @typedef {[string, string, string, (string | null)?, string?, string?]} CalendarRow
 */

/** A meeting calendar served by ASP.NET WebForms (CERTAIN), in the record vendor's
 *  page shape; `rows` are [id, body, "M/D/YYYY", status?, agendaId?, minutesId?].
 *  @param {CalendarRow[]} rows
 *  @param {{state?: string, range?: string}} [opts]
 *  @returns {string} */
export function calendarHtml(rows, { state = "abc", range = "This Month" } = {}) {
  const tr = rows.map(([id, body, date, status, ag, mi]) =>
    `<tr><td><a href="MeetingDetail.aspx?ID=${id}&amp;GUID=x">${body}${status ? " - " + status : ""}</a></td>`
    + `<td>${date}</td>`
    + `<td>${ag ? `<a href="View.ashx?M=A&amp;ID=${ag}">Agenda</a>` : "Not available"}</td>`
    + `<td>${mi ? `<a href="View.ashx?M=M&amp;ID=${mi}">Minutes</a>` : "Not available"}</td></tr>`).join("\n");
  return `<html><head><title>Calendar</title></head><body><form id="aspnetForm">${vs(state)}
<div id="ctl00_divTop">site header</div>
<main id="mainContent" role="main">
<input id="ctl00_lstYears_Input" value="${range}" />
<table>${tr}</table>
</main></form></body></html>`;
}

/** A client-rendered shell: an empty mount point, a framework marker, no prose.
 *  @param {string} [stamp]
 *  @returns {string} */
export function shellHtml(stamp = "1") {
  return `<html><head><script src="/app.${stamp}.js"></script></head><body>`
    + `<div id="root"></div><script>window.__INITIAL_STATE__={}</script>`
    + "<!--" + "x".repeat(2400) + "-->" + `</body></html>`;
}

/* ---- a policy in the test profile's series (jurisdictions R68: Port Ellery, not the first profile) ---- */

/** `jurisdictions`' own test profile, whose policy series and header labels differ from the first profile's in every
 *  field: a Harbour Standing Order numbered `7/24`, its header printed under Port Ellery's labels.
 *  @type {HeldView} */
export const PE = (() => {
  const r = combine(list().filter((x) => x.test).map((x) => x.id));
  if (!r.ok || !r.view) throw new Error(`the test profile does not combine: ${JSON.stringify(r.errors)}`);
  return r.view;
})();

export const PE_POLICY = [
  "PORT ELLERY HARBOUR AUTHORITY",
  "HARBOUR STANDING ORDER",
  "Order No. 07/24",
  "Concerning: Mooring in the Inner Basin",
  "In force from: 3 March 2025",
  "Replaces: HSO 4/19",
  "Authority: Harbour Act s. 12",
  "Owner: Deputy Harbour Master",
  "Review by: XX March 26",
  "Reviewed every: 1 year",
  "Page 1 of 2",
  "I. PURPOSE",
  "This order sets out how vessels moor in the inner basin.",
  "II. APPLICABILITY",
  "This order applies to all vessels over 12 metres and to their masters.",
  "III. DEFINITIONS",
  "A. Inner Basin – the water inside the north breakwater.",
  "B. Master – the person in command of a vessel.",
  "IV. PROCEDURES",
  "Responsible Party Action",
  "Master 1. Request a berth no later than 24 hours before arrival.",
  "2. Report any damage within three (3) business days.",
  "Harbour Office 1. Confirm the berth.",
  "2. Inspect moorings annually.",
  "V. RECORDS",
  "A. The Harbour Office keeps each request for two years.",
].join("\n");
