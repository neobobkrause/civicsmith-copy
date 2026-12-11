/* doctypes — the content types, split from docprofile by copy (T33-13; K617); eight since
 * T35-12 added `policy`.
 *
 * What kind of document a capture is, what is in it, and whether a change between two
 * readings of it is meaningful. Each type recognises a document by the vocabulary the
 * active jurisdiction profiles supply (`ctx.view`), through docprofile's shared helpers,
 * and holds no place's vocabulary itself (R3, R20).
 *
 * THE ORDER IS LOAD-BEARING (R1). docprofile's `doctypeFor` takes the first type that
 * matches at CERTAIN, so registration order decides a certain/certain tie. Minutes come
 * before the agenda (an agenda packet can be both; the rarer reading is offered first),
 * the substance types before the directory (a report carrying a contact block is a
 * report first), `policy` after `regulation` (an ordinance or code section is read as law and
 * a staff report citing a policy as a report, before either is read as a policy), and
 * `generic`, the one fallback, last. The reasons are recorded at each
 * type's own header and at docprofile's registry, where this order was first measured.
 *
 * This module does not register itself anywhere: `registerDoctypes(register)` is how a
 * composition root (the plane) wires the types into docprofile's registry (R2). */
/** @import { EntityFacts, TypeDetection, Connection } from "../docprofile/doctypes/index.mjs" */
/** @import { CatalogueEvent } from "../site-profiles/index.mjs" */
/** @import { ReferencesCut } from "./windows.mjs" */
/** @import { Section, Definition, Exception } from "./sections.mjs" */
/** @import { PolicyHeader } from "./policy-header.mjs" */
/** @import { PolicyApplicability, PolicyResponsibility, PolicyTableUnread, PolicyTimeframe, PolicyCounts } from "./policy.mjs" */
/** @import { CalendarDetection } from "./meeting-calendar.mjs" */
/**
 * Where in the document a reference was read (R7): docprofile's `ReadingSource` (what `ctx.locate` answered, IC-1's
 * element reference). This module only hands it on, unread, and never composes one (R7), so it names docprofile's own
 * kind rather than restating it.
 * @typedef {import("../docprofile/doctypes/index.mjs").ReadingSource} Source
 */
/**
 * The locator a reader is handed: docprofile's `Locate`, the source of the container part an offset into `ctx.text`
 * falls in, or null.
 * @typedef {import("../docprofile/doctypes/index.mjs").Locate} Locate
 */
/**
 * The work counter docprofile hands `detect` and `parse` (R40): a type adds the characters it examines.
 * @typedef {Object} WorkCount
 * @property {number} chars
 */
/**
 * What a type is handed (R3, R7, R8, R40): docprofile's reading context, named as docprofile's own `DoctypeContext` so
 * the two state it alike — the registry seam hands each type the whole `DoctypeContext`, and this module reads of it only
 * `text`, `view` (through docprofile's reader view), `locate`, `at`, `now`, `work` and `alsoSatisfies` (and `pages`,
 * `window` where it reads a large text by windows, R37, R40).
 * @typedef {import("../docprofile/doctypes/index.mjs").DoctypeContext} DoctypeCtx
 */
/**
 * An entity a type read in a document (docprofile's `entity`): a stable `key`, the `facts` whose change might mean
 * something (`F`, each type's own, a shape of `EntityFacts`; `EntityFacts` itself when the type reads no typed facts),
 * and where it was read (R7). A refinement of docprofile's own `Entity` (its `facts` are `EntityFacts`), so docprofile's
 * `entity`, `readAgain` and `diffEntities` take and hand back these.
 * @template {EntityFacts} [F=EntityFacts]
 * @typedef {Object} Entity
 * @property {string} key
 * @property {string} kind
 * @property {string} label
 * @property {F} facts
 * @property {Source} [source]
 * @property {Array<Source | null>} [occurrences]
 */
/**
 * One content type (R3, R4): `D` is what its `detect` answers, `P` what its `parse` reads, `A` what its `assess` of two
 * parses answers.
 * @template D, P, A
 * @typedef {Object} Doctype
 * @property {string} key
 * @property {string} label
 * @property {number} version
 * @property {boolean} [fallback]
 * @property {string} contract
 * @property {(ctx: DoctypeCtx) => D} detect
 * @property {(ctx: DoctypeCtx) => P} parse
 * @property {(before: P, after: P, ctx?: DoctypeCtx) => A} assess
 */
/* Each type's readings, stated in this interface file (`public`): `DOCTYPES` and the eight type exports hand out
   `Doctype<D, P, A>` over these kinds, so a later module that takes a type from `DOCTYPES` names them here, never in a
   type's own file (S5). Their declarations only moved here from each type's file; no value and nothing at run time
   changed (ARCH, "Further providers state their own code"). */
/* generic.mjs's kinds. */
/**
 * The facts the generic type reads: none.
 * @typedef {Object} GenericFacts
 */
/**
 * What the generic type's `parse` reads: no entities and no facts.
 * @typedef {Object} GenericReading
 * @property {Entity[]} entities
 * @property {GenericFacts} facts
 */
/**
 * What the generic type's `assess` answers: one undescribed `substance_changed` event (a `CatalogueEvent`, R5).
 * @typedef {Object} GenericAssessment
 * @property {boolean | null} meaningful
 * @property {string | null} significance
 * @property {CatalogueEvent[]} events
 * @property {null} confirmed
 * @property {string} why
 */
/* meeting-agenda.mjs's kinds. */
/**
 * The facts of one item of legislation on an agenda (the entity keyed by its file number), each a fact of its `Entity`.
 * @typedef {Object} AgendaFacts
 * @property {string | null} subject the item's `Subject:` block
 * @property {string | null} from the item's `From:` block
 * @property {string | null} item the item number on the line before the file number
 */
/**
 * What the agenda's `parse` reads: one entity per item of legislation (its facts an `AgendaFacts`), and the meeting's own facts.
 * @typedef {Object} AgendaReading
 * @property {Entity[]} entities
 * @property {string | null} body the body that meets, as the agenda's head names it
 * @property {string | null} body_why why `body` is null, when it is
 * @property {string | null} date the meeting's date, `YYYY-MM-DD`
 * @property {string | null} references_why why no item was read, when no profile gives the file numbers' shape
 * @property {string[]} also_satisfies
 * @property {string | null} at
 */
/**
 * What was verified unchanged between two readings of an agenda (R16).
 * @typedef {Object} AgendaConfirmed
 * @property {number} entries
 * @property {number} intact
 */
/**
 * What the agenda's `assess` answers.
 * @typedef {Object} AgendaAssessment
 * @property {boolean | null} meaningful
 * @property {string | null} significance
 * @property {CatalogueEvent[]} events
 * @property {AgendaConfirmed | null} confirmed
 * @property {string} why
 */
/* meeting-minutes.mjs's kinds. */
/**
 * A recorded vote: each tally label the clerk wrote (lower-cased: `aye`, `noes`, `excused`, `no vote`, ...) with the
 * count that follows it.
 * @typedef {{[tally: string]: number}} MinutesVote
 */
/**
 * The attendance roster: each roster label (lower-cased: `present`, `excused`, ...) with the names on the line above it.
 * @typedef {{[label: string]: string}} MinutesAttendance
 */
/**
 * The facts of one matter in a set of minutes (keyed by its file number): its subject, who it is from, its item
 * number, the recorded outcome and result (`carried` or `failed`), who moved and seconded it, and the vote; each null
 * when not read.
 * @typedef {Object} MinutesFacts
 * @property {string | null} subject
 * @property {string | null} from
 * @property {string | null} item
 * @property {string | null} outcome
 * @property {string | null} result
 * @property {string | null} moved_by
 * @property {string | null} seconded_by
 * @property {MinutesVote | null} vote
 */
/**
 * What the minutes' `parse` reads: one entity per matter, the meeting's own facts (each null when not read, with why
 * for the body and the references), the attendance roster, what else the text satisfies, and the capture's time.
 * @typedef {Object} MinutesReading
 * @property {Entity[]} entities
 * @property {string | null} body
 * @property {string | null} body_why
 * @property {string | null} date
 * @property {string | null} convened
 * @property {string | null} adjourned
 * @property {string | null} status
 * @property {string | null} references_why
 * @property {MinutesAttendance | null} attendance
 * @property {string[]} also_satisfies
 * @property {string | null} at
 */
/**
 * What was verified unchanged in a set of minutes: the matters listed and how many are intact.
 * @typedef {Object} MinutesConfirmed
 * @property {number} entries
 * @property {number} intact
 */
/**
 * What the minutes' `assess` of two readings answers (null `meaningful` and `significance` when a reading found no
 * matters).
 * @typedef {Object} MinutesAssessment
 * @property {boolean | null} meaningful
 * @property {string | null} significance
 * @property {CatalogueEvent[]} events
 * @property {MinutesConfirmed | null} confirmed
 * @property {string} why
 */
/* staff-directory.mjs's kinds. */
/**
 * The facts of one directory entry (the entity keyed by its address).
 * @typedef {Object} DirectoryFacts
 * @property {string} address the address, case-folded
 * @property {boolean} organisation whether it is at the document's commonest domain
 * @property {string} line the line it stands on, white space collapsed (cut to `LINE_MAX` around the address when longer)
 * @property {string | null} phone the distinct phone numbers on that line, comma-joined
 * @property {true} [line_cut]
 * @property {number} [line_length] the line's full length, when it was cut
 */
/**
 * What the directory's `parse` reads: one entity per distinct address, the organisation's domain, and the document's
 * facts; with `DirectoryEntriesCut`'s members when the bound on addresses was reached.
 * @typedef {Object} DirectoryReadingOwn
 * @property {Entity[]} entities
 * @property {string | null} domain
 * @property {number} entries how many distinct addresses are at `domain`
 * @property {string | null} title
 * @property {string | null} title_why
 * @property {string[]} also_satisfies
 * @property {string | null} at
 */
/**
 * What a directory's reading says when the bound on addresses (`ENTRIES_MAX`) was reached: that it was, the bound, how far
 * the text was read, its length, and why; nothing when it was not.
 * @typedef {Object} DirectoryEntriesCut
 * @property {true} [entries_cut]
 * @property {number} [entries_limit]
 * @property {number} [read_to]
 * @property {number} [chars]
 * @property {string} [entries_why]
 */
/** @typedef {DirectoryReadingOwn & DirectoryEntriesCut} DirectoryReading */
/**
 * The entries verified unchanged between two readings (R16).
 * @typedef {Object} DirectoryConfirmed
 * @property {number} entries
 * @property {number} intact
 */
/**
 * What the directory's `assess` answers.
 * @typedef {Object} DirectoryAssessment
 * @property {boolean | null} meaningful
 * @property {string | null} significance
 * @property {CatalogueEvent[]} events
 * @property {DirectoryConfirmed | null} confirmed
 * @property {string} why
 */
/* staff-report.mjs's kinds. */
/**
 * The facts of an instrument the report cites (`instrument:<kind>:<number>`'s entity).
 * @typedef {Object} StaffReportInstrumentFacts
 * @property {string} instrument the instrument's kind, lower-cased
 * @property {string} number the instrument's number as the enactment space normalises it
 */
/**
 * The facts of a legislative record's file number the report cites (`file:<number>`'s entity).
 * @typedef {Object} StaffReportFileFacts
 * @property {string} file
 */
/**
 * The facts of a code section the report cites (`<code>:<section>`'s entity).
 * @typedef {Object} StaffReportCodeFacts
 * @property {string} code the code's key in the view
 * @property {string} section
 */
/**
 * The facts of one reference a staff report points at.
 * @typedef {StaffReportInstrumentFacts | StaffReportFileFacts | StaffReportCodeFacts} StaffReportFacts
 */
/**
 * The memorandum header's fields, by label lower-cased (`to`, `from`, `subject`, `date`); a field read empty is null.
 * @typedef {{[field: string]: string | null}} StaffReportMemoFields
 */
/**
 * The memorandum header block `memoHeader` found: its fields, how many distinct labels, their span and where it begins.
 * @typedef {Object} StaffReportMemo
 * @property {StaffReportMemoFields} fields
 * @property {number} labels
 * @property {number} span
 * @property {number} at
 */
/**
 * What the staff report's `parse` reads: its references, the memorandum header, the recommendation, and the document's
 * facts; with `ReferencesCut`'s members when the reference bounds were reached.
 * @typedef {Object} StaffReportReadingOwn
 * @property {Entity[]} entities
 * @property {string | null} to
 * @property {string | null} from
 * @property {string | null} subject
 * @property {string | null} date
 * @property {string | null} recommendation
 * @property {true} [recommendation_cut]
 * @property {number | null} [recommendation_length]
 * @property {number} sections how many of the template's section headings appear
 * @property {boolean} signed_off
 * @property {string[]} also_satisfies
 * @property {string | null} at
 */
/** @typedef {StaffReportReadingOwn & ReferencesCut} StaffReportReading */
/**
 * What was verified unchanged between two readings of a report (R16).
 * @typedef {Object} StaffReportConfirmed
 * @property {number} entries
 * @property {number} intact
 * @property {boolean} recommendation_unchanged
 */
/**
 * What the staff report's `assess` answers.
 * @typedef {Object} StaffReportAssessment
 * @property {boolean | null} meaningful
 * @property {string | null} significance
 * @property {CatalogueEvent[]} events
 * @property {StaffReportConfirmed | null} confirmed
 * @property {string} why
 */
/* regulation.mjs's kinds. */
/**
 * An instrument this one acts on or cites: its kind (`ordinance`, `resolution`, ...) and its number as its form gives it.
 * @typedef {Object} InstrumentFacts
 * @property {string} instrument
 * @property {string} number
 */
/**
 * A code section this one acts on or cites: the code's key and the section's number.
 * @typedef {Object} CodeSectionFacts
 * @property {string} code
 * @property {string} section
 */
/**
 * The facts of a regulation's entity: an instrument's or a code section's.
 * @typedef {InstrumentFacts | CodeSectionFacts} RegulationFacts
 */
/**
 * How many of each structure reading were read, and how many could not be placed in a section (R19).
 * @typedef {Object} RegulationCounts
 * @property {number} sections
 * @property {number} definitions
 * @property {number} exceptions
 * @property {number} definitions_unplaced
 * @property {number} exceptions_unplaced
 */
/**
 * The structure readings of an instrument or a code section (R9-R14, R19): its sections (or none and why), each
 * section's text digest by its path joined with `/`, its definitions and exceptions, and their counts.
 * @typedef {Object} RegulationStructure
 * @property {Section[]} sections
 * @property {string | null} sections_why
 * @property {{[path: string]: string}} section_digests
 * @property {Definition[]} definitions
 * @property {Exception[]} exceptions
 * @property {RegulationCounts} counts
 */
/**
 * What `parse` reads: the references it names (`entities`, with what a cut adds, R40), the form of law (`instrument`,
 * `code` or null, and why), the structure readings, the instrument's kind, own number (or null and why), title and
 * number of recitals, the other types it also satisfies, and when it was read.
 * @typedef {ReferencesCut & RegulationStructure & {
 *   entities: Entity[],
 *   form: string | null,
 *   form_why: string | null,
 *   instrument: string | null,
 *   number: string | null,
 *   number_why: string | null,
 *   title: string | null,
 *   recitals: number,
 *   also_satisfies: string[],
 *   at: string | null,
 * }} RegulationReading
 */
/**
 * What was verified unchanged between two readings (R16): the references now named, how many of them were named before,
 * and which of the instrument's own facts agree.
 * @typedef {Object} RegulationConfirmed
 * @property {number} entries
 * @property {number} intact
 * @property {string[]} facts
 */
/**
 * What `assess` answers for two readings of one address.
 * @typedef {Object} RegulationAssessment
 * @property {boolean | null} meaningful
 * @property {string | null} significance
 * @property {CatalogueEvent[]} events
 * @property {RegulationConfirmed | null} confirmed
 * @property {boolean} sections_compared
 * @property {string | null} sections_why
 * @property {string} why
 */
/* policy.mjs's kinds. */
/**
 * The policy readings of a text (R26–R31, R33).
 * @typedef {Object} PolicyReading
 * @property {PolicyHeader | null} header
 * @property {string | null} header_why
 * @property {Section[]} sections
 * @property {string | null} sections_why
 * @property {{[path: string]: string}} section_digests
 * @property {Definition[]} definitions
 * @property {PolicyApplicability[]} applicability
 * @property {PolicyResponsibility[]} responsibilities
 * @property {PolicyTableUnread[]} responsibilities_unread
 * @property {PolicyTimeframe[]} timeframes
 * @property {PolicyCounts} counts
 */
/**
 * What `policy.parse` answers: the readings, no entities, the other types the document also satisfies, and when.
 * @typedef {PolicyReading & {entities: never[], also_satisfies: string[], at: string | null}} PolicyParse
 */
/**
 * What `policy.detect` answers (R25): a recogniser answer on the one confidence ladder (docprofile's `TypeDetection`,
 * R4), with the reason it carries on no match (R24).
 * @typedef {TypeDetection & { why?: string }} PolicyDetection
 */
/**
 * What `policy.assess` answers (R34, R23): the changes between two readings, or, where neither side's header nor
 * sections could be compared, nothing claimed and why.
 * @typedef {Object} PolicyAssessment
 * @property {boolean | null} meaningful
 * @property {string | null} significance
 * @property {CatalogueEvent[]} events
 * @property {null} confirmed
 * @property {boolean} [header_compared]
 * @property {string | null} header_why
 * @property {boolean} [sections_compared]
 * @property {string | null} sections_why
 * @property {string} why
 */
/* meeting-calendar.mjs's kinds. */
/**
 * The facts of one meeting on a calendar: the body holding it, its day (`YYYY-MM-DD`, or null when the row names
 * none), its status (`scheduled`, `cancelled` or `rescheduled`) and the ids of its agenda and minutes, or null.
 * @typedef {Object} CalendarFacts
 * @property {string} body
 * @property {string | null} date
 * @property {string} status
 * @property {string | null} agenda
 * @property {string | null} minutes
 */
/**
 * The range of dates a calendar shows: the range control's own value (or null), whether the range moves with now,
 * and the first and last dates on the page as UTC milliseconds (null with no dates, NaN when a date is not a number).
 * @typedef {Object} CalendarWindow
 * @property {string | null} named
 * @property {boolean} relative
 * @property {number | null} from
 * @property {number | null} to
 */
/**
 * What the calendar's `parse` reads: one entity per meeting, the window shown, and the capture's time.
 * @typedef {Object} CalendarReading
 * @property {Entity<CalendarFacts>[]} entities
 * @property {CalendarWindow} window
 * @property {string | null} at
 */
/**
 * What was verified unchanged on a calendar: the meetings listed, how many are intact, the named range, and how
 * many scrolled out of it.
 * @typedef {Object} CalendarConfirmed
 * @property {number} entries
 * @property {number} intact
 * @property {string | null} window
 * @property {number} scrolled_out
 */
/**
 * What the calendar's `assess` of two readings answers (null `meaningful` and `significance` when a reading found
 * no meetings).
 * @typedef {Object} CalendarAssessment
 * @property {boolean | null} meaningful
 * @property {string | null} significance
 * @property {CatalogueEvent[]} events
 * @property {CalendarConfirmed | null} confirmed
 * @property {string} why
 */
/**
 * A connection the calendar implies: docprofile's `Connection` (a `referential` — a document is a meeting's agenda or
 * minutes, or a meeting is held by a body — or a `temporal`, whose `to` is null for a document expected and not yet
 * there, `at` the meeting's day and `expected_by` the day it is due by, or null when not known).
 * @typedef {Connection} CalendarConnection
 */
/**
 * The calendar's `connections` of two readings, with the reading context.
 * @typedef {(a: CalendarReading, b: CalendarReading, ctx: DoctypeCtx) => CalendarConnection[]} CalendarConnections
 */
/**
 * The meeting-calendar type: a `Doctype` with its `connections`.
 * @typedef {Doctype<CalendarDetection, CalendarReading, CalendarAssessment> & {connections: CalendarConnections}} CalendarType
 */
import meetingCalendar from "./meeting-calendar.mjs";
import meetingMinutes from "./meeting-minutes.mjs";
import meetingAgenda from "./meeting-agenda.mjs";
import staffReport from "./staff-report.mjs";
import regulation from "./regulation.mjs";
import policy from "./policy.mjs";
import staffDirectory from "./staff-directory.mjs";
import generic from "./generic.mjs";

/** @typedef {typeof meetingCalendar | typeof meetingMinutes | typeof meetingAgenda | typeof staffReport | typeof regulation | typeof policy | typeof staffDirectory | typeof generic} AnyDoctype */
/**
 * A registry's `register` function (R2).
 * @typedef {(type: AnyDoctype) => void} RegisterFn
 */
/**
 * A registry passed whole (`makeRegistry()`'s): its `register`, and `all`, the types it already holds, where it has one.
 * @typedef {Object} RegistryLike
 * @property {RegisterFn} register
 * @property {() => Array<{key: string} | null | undefined>} [all]
 */
/**
 * What `registerDoctypes` did: how many types it added, and why none, when none.
 * @typedef {Object} Registered
 * @property {number} registered
 * @property {string | null} why
 */

/** The eight types in their registration order (R1). Frozen: the order is a fact other
 *  modules rest on, not a list a caller may edit. */
/** @type {ReadonlyArray<AnyDoctype>} */
export const DOCTYPES = Object.freeze([meetingCalendar, meetingMinutes, meetingAgenda, staffReport, regulation, policy,
                                       staffDirectory, generic]);

/* Which registrations have already received the types. A `register` function is
   remembered by identity; a registry object (`makeRegistry()`'s, passed whole) also by
   the members it already holds, so a second call, through either, adds nothing. */
/** @type {WeakSet<object>} */
const REGISTERED = new WeakSet();

/** Register every type, once each, in R1's order (R2). `register` is a registry's
 *  `register` function, or the registry itself (anything with a `register` method).
 *  Called again on the same registry it registers nothing, and says how many it added.
 *  @param {RegisterFn | RegistryLike} register
 *  @returns {Registered}
 *  @throws {TypeError} when `register` is neither a function nor anything with a `register` method */
export function registerDoctypes(register) {
  const target = register && typeof register === "object" && typeof register.register === "function" ? register : null;
  const fn = target ? /** @param {AnyDoctype} m */ (m) => target.register(m) : register;
  if (typeof fn !== "function")
    throw new TypeError("registerDoctypes needs a registry's register function, or the registry itself");
  const key = target || register;
  if (REGISTERED.has(key)) return { registered: 0, why: "the types are already registered here" };
  /** @type {Set<string | null | undefined>} */
  const held = target && typeof target.all === "function" ? new Set(target.all().map((m) => m && m.key)) : new Set();
  let n = 0;
  for (const t of DOCTYPES) {
    if (held.has(t.key)) continue;
    fn(t);
    n++;
  }
  REGISTERED.add(key);
  if (target && typeof target.register === "function") REGISTERED.add(target.register);
  return { registered: n, why: n ? null : "every type was already held by this registry" };
}

export { meetingCalendar, meetingMinutes, meetingAgenda, staffReport, regulation, policy, staffDirectory, generic };
