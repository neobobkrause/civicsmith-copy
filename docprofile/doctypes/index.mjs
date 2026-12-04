/* Content types: WHAT a document is, as distinct from HOW it was built.
 *
 * A separate axis from the stack handler, and the separation is load-bearing. A
 * meeting calendar served by Legistar on ASP.NET and one served by Granicus on
 * something else are the SAME KIND OF THING built two ways: the questions "what
 * counts as a meaningful change here" and "what connections does this imply" have
 * one answer for both, while "which bytes are per-render machinery" has two. The
 * earlier version hung a kind() off the stack handler, which meant every new stack
 * re-answered every content question from scratch.
 *
 * A content type answers four things and nothing else:
 *
 *   detect   is this that kind of document?
 *   parse    what is IN it? entities, with stable keys and their own facts.
 *   assess   given two parses, did anything MEANINGFUL change, and how badly?
 *   connections  what referential and temporal links does this imply?
 *
 * THE STANDING RULE, inherited and it applies harder here than anywhere. A content
 * type that reports change when nothing meaningful happened costs a member some
 * attention. One that stays quiet when something did puts a false reassurance in
 * the record. So an unmeasured content type is NOT written: the generic fallback
 * reports any substantive difference without describing it, which is noisy and
 * honest, and the noise is the signal that the type is worth measuring.
 *
 * The types themselves are `doctypes`' and the other readers' (R36), registered through
 * `./registry.mjs`' seam; this file holds the helpers they share and nothing a place or a
 * type owns.
 */

/** @import { HeaderMap, StackHandler, Detection as RecogniserDetection, CatalogueEvent } from "../../site-profiles/index.mjs" */
/** @import { View, Spaces, SpaceForm, System, MixedHost, Crosswalk, Vocabulary, VocabularyEntry, Practice, SearchTerm, RecordsLaw, StandardSource, Counterparty, ActionKind, Deadline, LegalOrganisation, HolidayYear, Locale, TimeZone, Weekend, Computation, FiscalYear, LawRank, InstrumentKey, ProceedingKind, ProceedingFlow, IdentifierScheme, ClassificationScheme, LawfulDemand, Recurrence, LocalName, LegalFact, ProcedureGuide, Phrasing, Pointer, RecordsHelp, Forum } from "../../jurisdictions/types.mjs" */

/**
 * The sections of a jurisdictions view a reader reads, each optional (R30; jurisdictions R13): what a caller's view supplies,
 * or none of them, the empty view a reader falls back to where no profile combines.
 * @typedef {Object} ViewSections
 * @property {Spaces} [spaces]
 * @property {System[]} [systems]
 * @property {MixedHost[]} [mixed_hosts]
 * @property {Crosswalk[]} [crosswalks]
 * @property {Vocabulary} [vocabulary]
 * @property {Practice} [practice]
 * @property {SearchTerm[]} [search_terms]
 * @property {RecordsLaw[]} [records_laws]
 * @property {StandardSource[]} [standard_sources]
 * @property {Counterparty[]} [counterparties]
 * @property {ActionKind[]} [action_kinds]
 * @property {Deadline[]} [deadlines]
 * @property {LegalOrganisation[]} [legal_organisations]
 * @property {HolidayYear[]} [holidays]
 * @property {Locale} [locale]
 * @property {TimeZone} [time_zone]
 * @property {Weekend} [weekend]
 * @property {Computation[]} [computation]
 * @property {FiscalYear[]} [fiscal_year]
 * @property {LawRank[]} [law_ranks]
 * @property {InstrumentKey} [instrument_key]
 * @property {ProceedingKind[]} [proceeding_kinds]
 * @property {ProceedingFlow[]} [proceeding_flows]
 * @property {IdentifierScheme[]} [identifier_schemes]
 * @property {ClassificationScheme[]} [classification_schemes]
 * @property {LawfulDemand[]} [lawful_demands]
 * @property {Recurrence[]} [recurrences]
 * @property {LocalName[]} [local_names]
 * @property {LegalFact[]} [legal_facts]
 * @property {ProcedureGuide[]} [procedure_guides]
 * @property {Phrasing[]} [phrasings]
 * @property {Pointer[]} [pointers]
 * @property {RecordsHelp} [records_help]
 * @property {Forum[]} [forums]
 */
/**
 * The view a reader reads (R30): `jurisdictions.combine`'s view, or a view of only the sections it supplies.
 * @typedef {View | ViewSections} ReaderView
 */
/**
 * What a reader's view is read from: the context a content type is handed, of which only `view` is read here. `view` is
 * read-only, as `DoctypeContext` states it, so the two state it alike and a `DoctypeContext` is one of these — a reader
 * that takes a `ViewContext` (`vocabPatterns`, `vocabulary`, `readerView`) is handed the whole `DoctypeContext`
 * (roster-reader `lines.mjs:272`, `318`).
 * @typedef {{ readonly view?: ReaderView | null | undefined }} ViewContext
 */
/**
 * IC-1's `pdf-page` arm (R23, R34): the 0-based page index, its 1-based human form, and no rectangle.
 * @typedef {Object} PdfPageSource
 * @property {"pdf-page"} kind
 * @property {string} ref
 * @property {number} page
 * @property {null} rect
 */
/**
 * IC-1's `doc-para` arm (R23, R34): the 0-based paragraph index, the producer's own human form, and no run.
 * @typedef {Object} DocParaSource
 * @property {"doc-para"} kind
 * @property {string} ref
 * @property {number} para
 * @property {null} run
 */
/**
 * Where in the container a stretch of the flat text came from (R23, R25, R34): one IC-1 arm.
 * @typedef {PdfPageSource | DocParaSource} ReadingSource
 */
/**
 * The total locator a reader is handed (R20, R25): the source of the part `offset` falls in, else null.
 * @typedef {(offset: unknown) => ReadingSource | null} Locate
 */
/**
 * A marker naming what a producer could not decode (R18, R24): how many regions, and why. A size refusal names
 * `over_size_bound` with the size and the limit, on itself or in its `guard`.
 * @typedef {Object} UndeterminedMarker
 * @property {number} [count]
 * @property {string} [reason]
 * @property {string} [why]
 * @property {number} [size]
 * @property {number} [bound]
 * @property {SizeGuard} [guard]
 * @property {number | null} [page]
 * @property {string} [part]
 * @property {string | null} [font]
 * @property {number[] | null} [codes]
 */
/**
 * A size guard's answer inside a marker (R18): the size and the limit.
 * @typedef {Object} SizeGuard
 * @property {number} [size]
 * @property {number} [bound]
 */
/**
 * One page of interface I2's text shape (R23, R37, R38): its 0-based index, its text and what on it could not be decoded.
 * @typedef {Object} SuppliedPage
 * @property {number | null} [page]
 * @property {string | null} [text]
 * @property {UndeterminedMarker[]} [undetermined]
 */
/**
 * One paragraph of interface I2's pageless text shape (R23): its 0-based index, the producer's own reference and its text.
 * @typedef {Object} SuppliedParagraph
 * @property {number | null} [para]
 * @property {string | null} [ref]
 * @property {string | null} [text]
 */
/**
 * One sheet of a sheet container's text (R39): its name and its text.
 * @typedef {Object} SuppliedSheet
 * @property {number} [sheet]
 * @property {string} [name]
 * @property {string | null} [text]
 */
/**
 * An image a producer found on a page (R37), handed to the reader unchanged.
 * @typedef {Object} SuppliedImage
 * @property {number} [page]
 * @property {number} [width]
 * @property {number} [height]
 */
/**
 * A producer's stated counts (R24).
 * @typedef {Object} SuppliedCounts
 * @property {number} [chars]
 * @property {number} [undetermined]
 * @property {number} [cells]
 */
/**
 * Interface I2's text shape as a producer emits it (R21 to R24, R37, R39): the document's text, its pages or paragraphs, what
 * could not be decoded, the counts, and a sheet container's sheets. The reader is handed the very object the caller gave
 * (R37), with whatever else it carries.
 * @typedef {Object} SuppliedText
 * @property {string | null} [document]
 * @property {SuppliedPage[]} [pages]
 * @property {SuppliedParagraph[]} [paragraphs]
 * @property {UndeterminedMarker[]} [undetermined]
 * @property {SuppliedCounts | null} [counts]
 * @property {SuppliedSheet[]} [sheets]
 * @property {SuppliedImage[]} [images]
 * @property {SuppliedOcr | null} [ocr]
 * @property {SuppliedCell[]} [cells]
 * @property {string} [container]
 */
/**
 * An OCR transcription a caller supplied (R37), handed to the reader unchanged: its pages and the engine that read them.
 * @typedef {Object} SuppliedOcr
 * @property {SuppliedPage[]} [pages]
 * @property {string} [engine]
 */
/**
 * A sheet's typed cell (R37; office-readers R30), handed to the reader unchanged.
 * @typedef {Object} SuppliedCell
 * @property {string} [sheet]
 * @property {string} [ref]
 * @property {string} [type]
 * @property {string | null} [value]
 * @property {string | null} [formula]
 * @property {string | null} [cached]
 */
/**
 * Which part of the text a content type's `detect` is handed (R40): characters `from` to `to` of a text of `of` characters.
 * @typedef {Object} ClassifyWindow
 * @property {number} from
 * @property {number} to
 * @property {number} of
 */
/**
 * The work budget one classification's detects share (R40): the characters they have examined, and the limit past which no
 * further type is asked. A `detect` adds to `chars`.
 * @typedef {Object} ClassifyWork
 * @property {number} chars
 * @property {number} limit
 */
/**
 * What a content type is handed (R19, R20, R37 to R40): what the caller knows about the document, with the text, and what this
 * module adds for the type (the locator, the other types the text satisfies, the supplied structure, the window and the work
 * budget). `headers`, `locator`, `content_type` and `charset` are what site-profiles reads of a fetch; `handler` and `kind`
 * are site-profiles' `identify`'s. `headers`, `locator` and `content_type` may each be null, as a caller that knows none of
 * them hands it (reading-pipeline hands `doctypeFor` a null locator and content_type; extraction's reread hands `readText`
 * null for all three, where null and undefined are not the same to a reader's destructuring default). `origin` is where the
 * capture came from, as its caller states it (doorbell, acquisition N615), read by a content type that cares.
 * @typedef {{ readonly text?: string, readonly headers?: HeaderMap | null | undefined, readonly locator?: string | null | undefined, readonly content_type?: string | null | undefined, readonly charset?: string | undefined, readonly origin?: JsonValue | undefined, readonly handler?: StackHandler | undefined, readonly kind?: string | undefined, readonly view?: ReaderView | null | undefined, readonly at?: string | null | undefined, readonly now?: string | undefined, readonly pages?: SuppliedPage[], readonly sheets?: SuppliedSheet[], readonly locate?: Locate, readonly alsoSatisfies?: (selfKey?: string) => string[], readonly supplied?: SuppliedText | null, readonly window?: ClassifyWindow, readonly work?: ClassifyWork, readonly events?: CatalogueEvent[] }} DoctypeContext
 */
/**
 * What a content type's `detect` answers (R4): site-profiles' recogniser answer, so a content type is a recogniser of the
 * content axis; a match carries its confidence on the one ladder.
 * @typedef {RecogniserDetection} TypeDetection
 */
/**
 * Plain JSON data: a fact of a document as a content type states it.
 * @typedef {null | boolean | number | string | JsonList | JsonObject} JsonValue
 */
/** @typedef {ReadonlyArray<JsonValue>} JsonList */
/** @typedef {{ readonly [key: string]: JsonValue }} JsonObject */
/**
 * What a content type's `parse` reads from a document (R19, R34): the entities it found, and the document's own facts.
 * `assess` and `connections` are handed two of these, as that type's `parse` gave them.
 * @typedef {Object} TypeReading
 * @property {Entity[]} [entities]
 * @property {JsonObject} [facts]
 */
/**
 * A content type's judgement of two readings (R13 to R16): the graded events, whether it could say, why, and what it
 * confirmed unchanged.
 * @typedef {Object} TypeAssessment
 * @property {boolean | null} [meaningful]
 * @property {CatalogueEvent[]} [events]
 * @property {string} [why]
 * @property {object | null} [confirmed]
 */
/**
 * A content type registered through the seam (R4, R36; doctypes R1): its key, label and version, whether it is the fallback,
 * its watching contract (R29), and its four answers. A type's reading is its own, so a type is generic over that reading `R`:
 * `parse` answers an `R`, and `assess` and `connections` take two of them — a type whose reading is not `TypeReading`
 * (a roster's rows, an org chart's units, legistar's own rows) states its own (roster-reader staff_roster R2, org_chart R3).
 * `R` defaults to `TypeReading`, the reading the registry, the pipeline and `readText` treat every type's reading as; the
 * registry holds a type by `RegistrableType`, which states no reading, so a type of any reading registers, and a type's own
 * `parse`/`assess`/`connections` run only over its own reading (`doctypeFor`'s classification, then the pipeline and
 * `readText` for the type it picked), never across two types.
 * @template [R=TypeReading]
 * @typedef {Object} ContentType
 * @property {string} key
 * @property {string} [label]
 * @property {number} [version]
 * @property {boolean} [fallback]
 * @property {string} [contract]
 * @property {(ctx: DoctypeContext) => TypeDetection | null | undefined} detect
 * @property {((ctx: DoctypeContext) => R | null | undefined) | undefined} [parse]
 * @property {((before: R | null | undefined, after: R | null | undefined, ctx: DoctypeContext) => TypeAssessment | null | undefined) | undefined} [assess]
 * @property {((before: R | null | undefined, after: R | null | undefined, ctx: DoctypeContext) => Connection[] | null | undefined) | undefined} [connections]
 */
/**
 * A content type as the registry holds and recognises it (R4, R36): its key, metadata and `detect`, stating no reading. The
 * registry walks its members by `detect` alone, so it holds a type of ANY reading by this head; a type's `parse`, `assess`
 * and `connections`, each over that type's own reading, are called only by that type's own classification (the pipeline,
 * `readText`), never by the registry. Every `ContentType<R>` is one of these, so `registerDoctype` takes a type of any
 * reading (`registerDoctype(staffRoster)`, roster-reader seam.test.mjs:19).
 * @typedef {Object} RegistrableType
 * @property {string} key
 * @property {string} [label]
 * @property {number} [version]
 * @property {boolean} [fallback]
 * @property {string} [contract]
 * @property {(ctx: DoctypeContext) => TypeDetection | null | undefined} detect
 */
/**
 * A record of counts by label, as a fact of an entity: an item's vote tally as the clerk recorded it (`{ aye: 3, excused: 1 }`).
 * @typedef {{ readonly [label: string]: number }} FactCounts
 */
/**
 * One fact of an entity: a text, a number, a yes or no, a record of counts (a vote tally), or null.
 * @typedef {string | number | boolean | null | FactCounts} EntityFact
 */
/**
 * The facts of an entity whose change might mean something, by name.
 * @typedef {{ readonly [fact: string]: EntityFact }} EntityFacts
 */
/**
 * An entity a content type found in a document (R34): a stable key, its kind, its label, its facts, where it was first read
 * and, once read again, every place it was read.
 * @typedef {Object} Entity
 * @property {string} key
 * @property {string} kind
 * @property {string} label
 * @property {EntityFacts} facts
 * @property {ReadingSource} [source]
 * @property {Array<ReadingSource | null>} [occurrences]
 */
/**
 * A referential connection (R15): two documents about each other.
 * @typedef {Object} ReferentialConnection
 * @property {string} connection
 * @property {string} from
 * @property {string} to
 * @property {string} relation
 * @property {string} why
 */
/**
 * A temporal connection (R15): one thing after another, `expected_by` dating an absence.
 * @typedef {Object} TemporalConnection
 * @property {string} connection
 * @property {string} from
 * @property {string | null} to
 * @property {string} relation
 * @property {string | null} at
 * @property {string | null} expected_by
 * @property {string | undefined} why
 */
/**
 * A connection, referential or temporal, never collapsed into one shape (R15).
 * @typedef {ReferentialConnection | TemporalConnection} Connection
 */
/**
 * A temporal connection's time, due date and reason.
 * @typedef {Object} TemporalWhen
 * @property {string | null} [at]
 * @property {string | null} [expected_by]
 * @property {string} [why]
 */
/**
 * What `diffEntities` can diff (R34): a stable key, a label that may be absent, and facts that may be any JSON value, each
 * compared by `String()`. A content type's own `Entity` is one of these, and so is a caller's own row kind whose labels may
 * be null and whose facts may be objects or any other JSON value (a legislative item's rows, a roster row's;
 * legistar-reader R9, R12), which `diffEntities` hands back unchanged.
 * @typedef {Object} DiffableEntity
 * @property {string} key
 * @property {string | null} label
 * @property {{ readonly [fact: string]: JsonValue }} facts
 */
/**
 * One fact that moved between two readings of one entity. A fact may be any JSON value (`DiffableEntity`), compared by
 * `String()`, so `was` and `now` are any JSON value or absent.
 * @typedef {Object} MovedFact
 * @property {string} fact
 * @property {JsonValue | undefined} was
 * @property {JsonValue | undefined} now
 */
/**
 * An entity whose facts moved, with its reading before: the entity and its earlier reading are the caller's own kind `E`.
 * @template {DiffableEntity} [E=Entity]
 * @typedef {Object} AlteredEntity
 * @property {E} entity
 * @property {E} was
 * @property {MovedFact[]} moved
 */
/**
 * Two entity sets diffed by key, handing back the caller's own entities of kind `E`.
 * @template {DiffableEntity} [E=Entity]
 * @typedef {Object} EntityDiff
 * @property {E[]} gone
 * @property {E[]} appeared
 * @property {AlteredEntity<E>[]} altered
 * @property {number} before_count
 * @property {number} after_count
 */
/**
 * A compiled pattern with what its entry says about it, for `allMatches`.
 * @template T
 * @typedef {Object} TaggedPattern
 * @property {RegExp | null} re
 * @property {T} tag
 */
/**
 * A match of `allMatches`: the match and its pattern's tag.
 * @template T
 * @typedef {Object} TaggedMatch
 * @property {RegExpExecArray} m
 * @property {T} tag
 */
/**
 * An enactment kind's recogniser tag: the kind in lower case, and the space's forms its number is normalised by.
 * @typedef {Object} EnactmentTag
 * @property {string} kind
 * @property {SpaceForm[]} forms
 */
/**
 * An enactment recogniser (`enactmentPatterns`), the number in its named group `num`.
 * @typedef {Object} EnactmentPattern
 * @property {RegExp} re
 * @property {EnactmentTag} tag
 */
/**
 * A code of law's citation recogniser's tag: the code's key and label.
 * @typedef {Object} CodeTag
 * @property {string} key
 * @property {string} label
 */
/**
 * A code citation recogniser (`codePatterns`), the part cited in its named group `sec`.
 * @typedef {Object} CodePattern
 * @property {RegExp} re
 * @property {CodeTag} tag
 */
/**
 * A pattern as a profile writes it (jurisdictions R2), or as a reader composes one: its source and flags.
 * @typedef {Object} PatternSource
 * @property {string} [re]
 * @property {string | undefined} [flags]
 */
/**
 * A practice value of the view (`practiceValue`): the value, its basis and the unit it is counted in.
 * @typedef {Object} PracticeValue
 * @property {number} value
 * @property {string | null} basis
 * @property {string | null} count
 */

/* The content-type axis uses the ONE confidence ladder, re-exported here so content
   types can pull it alongside entity/connection. TYPE_CONFIDENCE is gone: it was
   CONFIDENCE duplicated because this axis was split off after the stack axis already
   had a ladder (CONSTRUCTS Step 0 #1). A content type simply never returns `possible`;
   the ladder is still one ladder. */
export { CONFIDENCE } from "../../site-profiles/index.mjs";

/* What WATCHING this kind of document should do, DECLARED by the content type rather
   than derived from the stack handler (CONSTRUCTS Step 0 #4). The kind is the content
   type's business now, and so is the contract that follows from it. `unmonitorable`
   is the shell case, which the stack axis already settles at layer 1 of assess(); a
   content type declares SUBSTANCE (watch its own substance — the normal case) or
   MEMBERSHIP (watch which entries are present and whether each still says what it
   said — a list). */
export const CONTRACT = { SUBSTANCE: "substance", MEMBERSHIP: "membership", UNMONITORABLE: "unmonitorable" };

/* ------------------------------------------------------------------------- *
 * FW-18 — THE TWO THINGS M0-32's CENSUS MEASURED THAT CHANGE HOW A TYPE IS
 * WRITTEN. Both are properties of the corpus, not of any one reader, so the
 * apparatus for them lives here once rather than in each type.
 * ------------------------------------------------------------------------- */

/** Collapse a document's text to ONE LINE of single-spaced words, for matching a
 *  PHRASE.
 *
 *  MEASURED, and it is the reason this exists rather than a convenience. Tier-1
 *  text is not one shape across producers. Legistar's minutes and agendas arrive
 *  as clean lines, so a line-anchored test works on them. The same extractor over
 *  the City of Oakland's own published PDFs breaks words and phrases across line
 *  boundaries wherever the page laid them out that way — a real ordinance read in
 *  this item opens `R\nESOLUTION \nN\nO\n.` from a drop cap, and its enacting
 *  formula `NOW, THEREFORE, THE CITY COUNCIL ... DOES ORDAIN AS\nFOLLOWS` is split
 *  mid-sentence. A phrase test anchored to lines would have found neither, and
 *  would have looked like a document that is not an ordinance rather than like a
 *  matcher that cannot see one.
 *
 *  So: PHRASES are matched over this normalisation, and LINE ANCHORING is kept
 *  only where the principle is genuinely about a line (see `selfNaming`).
 *  @param {unknown} text the document's text; absent or empty is no text
 *  @returns {string} */
export function flatten(text) {
  return String(text || "").replace(/\s+/g, " ");
}

/** How many times a document NAMES ITSELF as a kind, on a line of its own.
 *
 *  THIS IS M0-32's DEFECT CLASS ANSWERED STRUCTURALLY. All five defects its
 *  recogniser made were ONE shape: a REFERENCE to a kind mistaken for MEMBERSHIP
 *  of it — a staff report that mentions an ordinance is not an ordinance. The
 *  same shape was measured in this item, twice and in both directions, on real
 *  documents:
 *
 *    - a set of Oakland minutes says `On The July 21, 2026 City Council Agenda On
 *      Consent` of nearly every item, and the registered `meeting_agenda` type
 *      read the whole document as an agenda at CERTAIN confidence because of it;
 *    - the same minutes carry two lines that are exactly `Agenda`, which are the
 *      wrapped tails of attachment titles (`Draft July 28, 2026 Cancelled Finance
 *      And Management Committee` / `Agenda`) — a reference that even survives
 *      line anchoring;
 *    - and the agenda of that same meeting says `There Are No Minutes To Be
 *      Approved`, which is a reference to minutes inside an agenda.
 *
 *  WHAT SEPARATES THEM IS NOT THE WORD, IT IS THE RATE. A document's self-naming
 *  sits in its masthead, and a masthead is PAGE FURNITURE: it recurs once per
 *  page. Measured on three real documents — 25 occurrences over 25 pages of one
 *  set of minutes, 37 over 37 pages of another, 33 over 33 pages of the agenda —
 *  against 2 for the reference and 0 the other way. A reference occurs once or
 *  twice wherever the prose happened to need it.
 *
 *  So a type asks for the COUNT and decides what the count entitles it to. That is
 *  a principle (furniture recurs, a mention does not) rather than a list of
 *  spellings, which is what WORKER.md means by inverting instead of lengthening.
 *
 *  WHAT IT CANNOT SEE, stated because the sentence is load-bearing: a genuinely
 *  ONE-PAGE document of any of these kinds names itself ONCE and is
 *  indistinguishable by this test from a one-line reference. Every type here
 *  therefore keeps a path that reaches `likely` on other evidence alone, and none
 *  of them refuses a document for naming itself only once.
 *  @param {unknown} text the document's text; absent or empty is no text
 *  @param {RegExp} re what a line naming the kind is, tested against each trimmed line
 *  @returns {number} */
export function selfNaming(text, re) {
  let n = 0;
  for (const line of String(text || "").split(/\r?\n/)) if (re.test(line.trim())) n++;
  return n;
}

/** The threshold `selfNaming` counts against: a masthead is furniture, and
 *  furniture recurs. Three is the smallest count that cannot be one wrapped title
 *  plus one prose mention, which is exactly the pair measured in the minutes
 *  above. Named once so the four types cannot drift apart on it. */
export const FURNITURE_RECURS = 3;

/** WHAT ELSE THIS DOCUMENT IS. M0-32 measured that 52 of 600 sampled documents —
 *  about one in twelve — satisfied MORE THAN ONE class, because Oakland publishes
 *  agenda packets that genuinely contain an agenda, its staff reports and its
 *  draft resolutions. §2's conclusion is that a content type which assumes one
 *  document is one kind will mis-describe one document in twelve.
 *
 *  THE ENGINE CANNOT SAY THIS AND IS NOT BEING CHANGED TO. `makeRegistry`'s
 *  `recognise` stops at the FIRST CERTAIN detection, so its `considered` list is
 *  truncated at whatever won and cannot report a second class. That break is the
 *  stack axis's behaviour too and is not FRAMEWORK's alone to move; the registry
 *  (`doctypes/registry.mjs`) instead asks every type INDEPENDENTLY, as an
 *  ADDITIVE second pass that changes no verdict, and a reader states what else
 *  its own text satisfies as a document FACT so the answer reaches the record
 *  rather than only the profile.
 *
 *  `alsoSatisfies(ctx, self)` returns the keys of the other registered types whose
 *  own `detect` matches this same text, so a reader's facts can carry it. It is
 *  wired by the registry, which is the only place that knows every type; a reader
 *  called directly gets an honest empty list rather than a TypeError.
 *  @param {DoctypeContext | null | undefined} ctx
 *  @param {string} [selfKey]
 *  @returns {string[]} */
export function alsoSatisfies(ctx, selfKey) {
  const f = ctx && typeof ctx.alsoSatisfies === "function" ? ctx.alsoSatisfies : null;
  if (!f) return [];
  try { return f(selfKey) || []; } catch { return []; }
}

import { combine as jurisdictionsCombine, list as jurisdictionsList } from "../../jurisdictions/index.mjs";

/* ------------------------------------------------------------------------- *
 * N3 — LOCAL VOCABULARY COMES FROM THE JURISDICTION VIEW, never from here.
 *
 * `ctx.view` is the combined view of the instance's active jurisdiction profiles
 * (`jurisdictions.combine`, its R13): the profile shape, each fact a
 * `{pattern: {re, flags}, basis, profile}` entry. Everything a content type knows
 * about ONE jurisdiction's clerks, offices, codes and record systems is read from
 * it through the helpers below. What stays in code is what any jurisdiction's
 * documents share: the words of the kind (minutes, agenda, ordain, WHEREAS),
 * the publishing vendor's own page shapes, and the measured structural floors.
 *
 * A VIEW WITHOUT THE FACT MEANS NO LOCAL RECOGNITION — never a default. An absent
 * section supplies nothing (jurisdictions R1, R16), so a type reads fewer references
 * and says so; it never falls back to one place's words.
 *
 * NO VIEW AT ALL is a legacy caller (K39): `legacy-index` does not pass one yet.
 * Until it does (plan entry N21), such a caller reads with `jurisdictions.combine` of
 * every NON-TEST profile `jurisdictions` holds, so the instance keeps recognising the
 * documents it recognised before N3. A caller that wants no local recognition passes
 * an empty view (`combine([]).view`), which is a view.
 *
 * A pattern is used AS ITS PROFILE WROTE IT, anchors and all, wherever it names a
 * whole thing a line may be (furniture, a member's title, a report's title or
 * section); a reader wraps it only where the reader supplies the position (a file
 * number alone on its line, or bounded inside prose; a code's name before the part
 * cited). A pattern that does not compile is skipped, not thrown: `validate` refuses
 * such a profile upstream, and a reader must not fail on one that slipped through.
 * ------------------------------------------------------------------------- */

/** @type {ReaderView | null} */
let LEGACY_VIEW = null;
/** The view a reader uses: the caller's, or for a caller that gives none (K39), the
 *  combination of every non-test held profile, computed once.
 *  @param {ViewContext | null | undefined} ctx
 *  @returns {ReaderView} */
export function readerView(ctx) {
  const v = ctx && ctx.view;
  if (v && typeof v === "object") return v;
  if (LEGACY_VIEW === null) {
    LEGACY_VIEW = {};
    try {
      /* `typeof`, because the UI's flattened copy of this package carries no
         `jurisdictions`, and there the fallback is an empty view, not a crash. */
      if (typeof jurisdictionsCombine === "function" && typeof jurisdictionsList === "function") {
        const r = jurisdictionsCombine(jurisdictionsList().filter((x) => !x.test).map((x) => x.id));
        if (r && r.ok && r.view) LEGACY_VIEW = r.view;
      }
    } catch { LEGACY_VIEW = {}; }
  }
  return LEGACY_VIEW;
}

/** @type {Map<string, RegExp | null>} */
const VOCAB_REGEX_CACHE = new Map(/** @type {Array<[string, RegExp | null]>} */ ([]));

/** Compile one profile pattern `{re, flags}`, `wrap` turning its source into the
 *  expression a reader needs (anchored to a line, bounded by words) and `extra`
 *  adding reader-side flags (`g`, `m`). The profile's own flags are kept and only
 *  `i`/`u` are honoured (jurisdictions R2). Returns null when it cannot compile.
 *  @param {PatternSource | null | undefined} p
 *  @param {((source: string) => string) | null} [wrap]
 *  @param {string} [extra]
 *  @returns {RegExp | null} */
export function vocabRegex(p, wrap, extra) {
  if (!p || typeof p.re !== "string" || !p.re.length) return null;
  const own = String(p.flags || "").replace(/[^iu]/g, "");
  const flags = [...new Set((own + (extra || "")).split(""))].join("");
  const src = typeof wrap === "function" ? wrap(p.re) : p.re;
  const k = src + "\u0000" + flags;
  /* The cache holds a RegExp or null for each key it has, never undefined. */
  const held = VOCAB_REGEX_CACHE.get(k);
  if (held !== undefined) return held;
  /** @type {RegExp | null} */
  let re = null;
  try { re = new RegExp(src, flags); } catch { re = null; }
  VOCAB_REGEX_CACHE.set(k, re);
  return re;
}

/** The entries of one `vocabulary` key in the view, or an empty list.
 *  @param {ViewContext | null | undefined} ctx
 *  @param {keyof Vocabulary} key
 *  @returns {VocabularyEntry[]} */
export function vocabulary(ctx, key) {
  const v = readerView(ctx).vocabulary;
  const list = v && typeof v === "object" ? v[key] : null;
  return Array.isArray(list) ? list.filter((e) => e && typeof e === "object") : [];
}

/** The compiled patterns of one vocabulary key, each wrapped the same way.
 *  @param {ViewContext | null | undefined} ctx
 *  @param {keyof Vocabulary} key
 *  @param {((source: string) => string) | null} [wrap]
 *  @param {string} [extra]
 *  @returns {RegExp[]} */
export function vocabPatterns(ctx, key, wrap, extra) {
  /** @type {RegExp[]} */
  const out = [];
  for (const e of vocabulary(ctx, key)) {
    const re = vocabRegex(e.pattern, wrap, extra);
    if (re) out.push(re);
  }
  return out;
}

/** Wrappers for the positions a reader supplies: a body's name ending a line, or a
 *  reference bounded by non-letters inside prose. */
export const LINE_END = /** @param {string} re @returns {string} */ (re) => `(?:${re})\\s*$`;
export const IN_PROSE = /** @param {string} re @returns {string} */ (re) => `(?<![A-Za-z0-9])(${re})(?![A-Za-z0-9])`;

/** Does any of these compiled patterns match this string?
 *  @param {RegExp[]} patterns
 *  @param {string} s
 *  @returns {boolean} */
export function anyMatch(patterns, s) {
  for (const re of patterns) { re.lastIndex = 0; if (re.test(s)) return true; }
  return false;
}

/** Every match of several global patterns over one string, merged in reading
 *  order, overlaps dropped (the earlier, then longer, match is kept). `tag` is
 *  carried from the pattern's own entry so a reader knows WHICH fact matched.
 *  @template T
 *  @param {TaggedPattern<T>[]} tagged
 *  @param {string} s
 *  @returns {TaggedMatch<T>[]} */
export function allMatches(tagged, s) {
  /** @type {TaggedMatch<T>[]} */
  const hits = [];
  for (const { re, tag } of tagged) {
    if (!re || !re.global) continue;
    re.lastIndex = 0;
    for (const m of s.matchAll(re)) if (m[0].length) hits.push({ m, tag });
  }
  hits.sort((a, b) => a.m.index - b.m.index || b.m[0].length - a.m[0].length);
  /** @type {TaggedMatch<T>[]} */
  const out = [];
  let end = -1;
  for (const h of hits) {
    if (h.m.index < end) continue;
    out.push(h);
    end = h.m.index + h.m[0].length;
  }
  return out;
}

/** A pattern's source as a piece of a larger expression: its own `^`/`$` anchors
 *  removed, since a form written to match a whole value is embedded here in prose.
 *  @param {string} re
 *  @returns {string} */
function vocabPiece(re) {
  return String(re).replace(/^\^/, "").replace(/(?<!\\)\$$/, "");
}

/** The enactment space's recognisers (jurisdictions R3, `spaces.enactment`): one
 *  per KIND of instrument, matching the kind's words, an optional `No.`, and a
 *  number in one of the space's forms, followed by any series marker the view's
 *  `enactment_markers` hold. `number` is optional when `blankNumber` is set, for a
 *  proposed instrument's own caption (`ORDINANCE NO. ____`). Each result is
 *  `{re, tag: {kind}}` with the number in the named group `num`.
 *  @param {ViewContext | null | undefined} ctx
 *  @param {{ blankNumber?: boolean }} [opts]
 *  @returns {EnactmentPattern[]} */
export function enactmentPatterns(ctx, { blankNumber = false } = {}) {
  const v = readerView(ctx);
  const sp = v.spaces && v.spaces.enactment;
  if (!sp || typeof sp !== "object") return [];
  const formList = (Array.isArray(sp.forms) ? sp.forms : [])
    .filter((f) => f && f.pattern && typeof f.pattern.re === "string" && vocabRegex(f.pattern));
  const forms = formList.map((f) => vocabPiece(f.pattern.re));
  const markers = vocabulary(ctx, "enactment_markers")
    .map((e) => e.pattern && typeof e.pattern.re === "string" ? e.pattern.re : null)
    .filter((s) => s && vocabRegex({ re: s }));
  if (!forms.length && !blankNumber) return [];
  const num = forms.length ? `(?<num>${forms.map((s) => `(?:${s})`).join("|")})` : "(?<num>(?!))";
  const tail = markers.length ? `(?:\\s*(?:${markers.map((s) => `(?:${s})`).join("|")}))?` : "";
  /** @type {EnactmentPattern[]} */
  const out = [];
  for (const k of Array.isArray(sp.kinds) ? sp.kinds : []) {
    if (!k || typeof k.kind !== "string" || !k.prefix || typeof k.prefix.re !== "string") continue;
    const body = blankNumber
      /* A caption, not the kind's word in a sentence: after the kind's words comes
         `No.`, the form's blank, or the number itself. */
      ? `(?<![A-Za-z0-9])(?:${vocabPiece(k.prefix.re)})(?=\\s*(?:[Nn][Oo](?![A-Za-z])|_|\\d))\\s*(?:[Nn][Oo]\\.?\\s*)?[_\\s]*${num}?\\s*[_\\s]*${tail}`
      : `(?<![A-Za-z0-9])(?:${vocabPiece(k.prefix.re)})\\s*(?:[Nn][Oo]\\.?\\s*)?${num}(?![0-9])${tail}`;
    /* Case follows the kind's own words: the prefix's flags decide, so a profile
       that wrote its kinds case-insensitively matches a capitalised caption. */
    const re = vocabRegex({ re: body, flags: k.prefix.flags }, null, "g");
    if (re) out.push({ re, tag: { kind: k.kind.toLowerCase(), forms: formList } });
  }
  return out;
}

/** An instrument's number as the space's own form normalises it (jurisdictions R3):
 *  the matched text is cleaned as the form says, matched by the form AS WRITTEN, and
 *  composed from its `normal` parts. A form never changes a digit; a text no form
 *  recognises gives null, and the reference is not read rather than read wrongly.
 *  @param {SpaceForm[] | null | undefined} forms
 *  @param {unknown} text
 *  @returns {string | null} */
export function enactmentNumber(forms, text) {
  if (typeof text !== "string" || !text.trim()) return null;
  for (const f of forms || []) {
    let t = text.trim();
    const c = f.clean || {};
    for (const s of Array.isArray(c.strip) ? c.strip : []) {
      const re = vocabRegex(s, (x) => `^(?:${x})`);
      if (re) t = t.replace(re, "");
    }
    if (c.spaces === "remove") t = t.replace(/\s+/g, "");
    else if (c.spaces === "collapse") t = t.replace(/\s+/g, " ");
    if (c.upper === true) t = t.toUpperCase();
    const re = vocabRegex(f.pattern);
    const m = re && re.exec(t);
    if (!m) continue;
    let out = "";
    for (const part of Array.isArray(f.normal) ? f.normal : []) {
      if (typeof part === "string") { out += part; continue; }
      if (!part || !Number.isInteger(part.group)) continue;
      let g = m[part.group];
      if (g == null) g = typeof part.default === "string" ? part.default : "";
      if (part.unpad) g = g.replace(/^0+(?=.)/, "");
      if (part.upper) g = g.toUpperCase();
      out += g;
    }
    if (out) return out;
  }
  return null;
}

/** The codes of law the view names (jurisdictions R6 `codes`), each as a recogniser
 *  for a citation of one of its parts: the code's name or abbreviation, then the
 *  words any code is cited by (`Section`, `Chapter`), then the part's number in
 *  the named group `sec`. The tag carries the code's own `key` and `label`, which
 *  prefix the reference's key and show it.
 *  @param {ViewContext | null | undefined} ctx
 *  @returns {CodePattern[]} */
export function codePatterns(ctx) {
  /** @type {CodePattern[]} */
  const out = [];
  for (const c of vocabulary(ctx, "codes")) {
    if (typeof c.key !== "string" || !c.key) continue;
    const re = vocabRegex(c.pattern,
      (s) => `(?<![A-Za-z0-9])(?:${vocabPiece(s)})\\s+(?:Section|Chapter|Sec\\.)\\s+(?<sec>\\d[\\d.]*[\\w.]*)`, "g");
    if (re) out.push({ re, tag: { key: c.key, label: typeof c.label === "string" && c.label ? c.label : c.key } });
  }
  return out;
}

/** The view's `practice` value for `name`, or null when no profile supplies it (or
 *  profiles disagreed and it was withheld, jurisdictions R15). `count` is the unit the
 *  profile counts it in (`business`, `calendar`) when it states one, else null: a reader
 *  must never count business days as calendar days (OMC 2.20.160; K1519).
 *  @param {ViewContext | null | undefined} ctx
 *  @param {keyof Practice} name
 *  @returns {PracticeValue | null} */
export function practiceValue(ctx, name) {
  const p = readerView(ctx).practice;
  const v = p && p[name];
  return v && Number.isInteger(v.value) && v.value > 0
    ? { value: v.value, basis: v.basis || null, count: typeof v.count === "string" && v.count ? v.count : null }
    : null;
}

/** An entity a content type found in a document. `key` must be stable across
 *  fetches: a position in a list is not a key, an id in a URL is. `facts` are the
 *  fields whose change might mean something, named so assess() can say WHICH
 *  moved rather than that the entity differs.
 *
 *  FW-17 / IC-86 — `source`: WHERE IN THE DOCUMENT this reference was read, in
 *  IC-1's element-reference union and no other vocabulary
 *  (`pdf-page`/`sheet-cell`/`slide-shape`/`doc-para`; `dom` has no producer and
 *  is not emitted). It is OPTIONAL and `null` is both legal and meaningful.
 *
 *  THE ONLY LEGITIMATE SOURCE OF THIS VALUE IS `ctx.locate(offset)`, which
 *  `readtext.mjs` puts on the reader's context: the reader knows which OFFSET
 *  of the text it read the reference at, and only the producer knows which page
 *  or paragraph of the container that offset is in. A reader that composes a
 *  `source` itself is inventing an address, which is the one thing an address
 *  may never be.
 *
 *  AND A NULL IS NOT A DOCUMENT-GRAIN CLAIM. An absent position means THIS
 *  READING CANNOT SAY WHERE — never "the whole document was meant". Bob's
 *  ruling of 2026-09-14 (5.3) is that a citation naming no part means the whole
 *  document, and that is a MEMBER'S act of citation; it is not a reader's
 *  silence. Collapsing the two would let a reader's shortcoming read as a
 *  member's choice, which is the record claiming more than it holds.
 *  @param {unknown} key
 *  @param {string} kind
 *  @param {string} label
 *  @param {EntityFacts | null} [facts]
 *  @param {ReadingSource | null} [source]
 *  @returns {Entity} */
export function entity(key, kind, label, facts, source) {
  /** @type {Entity} */
  const e = { key: String(key), kind, label, facts: facts || {} };
  /* Carried only when the locator actually answered — an explicit `source: null`
     and an absent `source` mean the same thing and the shape says so once. */
  if (source) e.source = source;
  return e;
}

/** D-454 — A REFERENCE READ AGAIN IS ANOTHER OCCURRENCE, NOT NOTHING. A reader keeps ONE
 *  entity per key (its facts and label come from the first sighting, and `diffEntities`
 *  diffs by key), and until this every later sighting was dropped whole — so a file
 *  number listed on pages 3, 9 and 14 was recorded as read on page 3 alone, and a member
 *  choosing which mention a connection rests on could not choose page 9. `occurrences`
 *  is EVERY place the reference was read, in reading order, the first included; an entry
 *  is null where the locator could not say. It is carried only once a second sighting
 *  exists, so a reference read once has the shape it always had. `source` stays the first
 *  sighting's, unchanged. The same rule as `source` binds each entry: only `ctx.locate`
 *  may produce it.
 *  @template {Entity | null | undefined} E
 *  @param {E} e
 *  @param {ReadingSource | null} [source]
 *  @returns {E} */
export function readAgain(e, source) {
  if (!e) return e;
  if (!Array.isArray(e.occurrences)) e.occurrences = [e.source || null];
  e.occurrences.push(source || null);
  return e;
}

/** Referential and temporal connections are different things and must not be
 *  collapsed into one edge type.
 *
 *  REFERENTIAL says two documents are ABOUT each other: this agenda item cites that
 *  ordinance; these minutes belong to that meeting; this staff member sits in that
 *  department. It is a claim about meaning, it is symmetric in interest if not in
 *  direction, and a reader follows it to understand SCOPE.
 *
 *  TEMPORAL says one thing happened AFTER another and the sequence matters: minutes
 *  were published after the meeting they record; a title changed on a date; an item
 *  was withdrawn before it was heard. It is a claim about a sequence, it is
 *  strictly directional, and a reader follows it to understand a STORY. Its most
 *  valuable form is often an ABSENCE with a due date attached: minutes that have not
 *  appeared three weeks after a meeting are a fact about the body, not a gap in the
 *  record.
 *
 *  People reason about these differently and so do their assistants, so they are
 *  emitted as different kinds and the UI shows them apart. */
export const CONNECTION = { REFERENTIAL: "referential", TEMPORAL: "temporal" };

/** @param {string} from @param {string} to @param {string} relation @param {string} why @returns {ReferentialConnection} */
export function referential(from, to, relation, why) {
  return { connection: CONNECTION.REFERENTIAL, from, to, relation, why };
}
/** `expected_by` turns an absence into a fact with a date on it.
 *  @param {string} from
 *  @param {string | null} to
 *  @param {string} relation
 *  @param {TemporalWhen} [when]
 *  @returns {TemporalConnection} */
export function temporal(from, to, relation, { at, expected_by, why } = {}) {
  return { connection: CONNECTION.TEMPORAL, from, to, relation, at: at || null,
           expected_by: expected_by || null, why };
}

/** Diff two entity sets by key, reporting which FACTS moved rather than that the
 *  entity differs. A content type decides what each moved fact means; this only
 *  finds them.
 *
 *  It takes the caller's own entities of kind `E` — a content type's `Entity`, or a reader's own row kind whose labels may
 *  be null and whose facts may be any JSON value (legistar-reader R9, R12) — compares each fact by `String()` as it always
 *  has, and hands the caller's own entities back (`gone`, `appeared` and each altered `entity`/`was` are `E`). It reads only
 *  each entity's `key` and `facts`.
 *  @template {DiffableEntity} E
 *  @param {E[]} before
 *  @param {E[]} after
 *  @returns {EntityDiff<E>} */
export function diffEntities(before, after) {
  /** @type {Map<string, E>} */
  const b = new Map(before.map(/** @param {E} e @returns {[string, E]} */ (e) => [e.key, e]));
  /** @type {Map<string, E>} */
  const a = new Map(after.map(/** @param {E} e @returns {[string, E]} */ (e) => [e.key, e]));
  /** @type {E[]} */
  const gone = [];
  /** @type {E[]} */
  const appeared = [];
  /** @type {AlteredEntity<E>[]} */
  const altered = [];
  for (const [k, was] of b) {
    const now = a.get(k);
    if (!now) { gone.push(was); continue; }
    /** @type {MovedFact[]} */
    const moved = [];
    for (const f of new Set([...Object.keys(was.facts), ...Object.keys(now.facts)]))
      if (String(was.facts[f]) !== String(now.facts[f]))
        moved.push({ fact: f, was: was.facts[f], now: now.facts[f] });
    if (moved.length) altered.push({ entity: now, was, moved });
  }
  for (const [k, now] of a) if (!b.has(k)) appeared.push(now);
  return { gone, appeared, altered, before_count: b.size, after_count: a.size };
}
