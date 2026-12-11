/* The stated kinds of the jurisdiction profiles and their services (requirements R1–R98). Types only: this file runs no
 * code. A profile is plain JSON data; every section is optional (an absent section supplies nothing, R27). The view
 * `combine` gives has the profile's shape (R13), and each fact in it carries `profile` and `bases` (R13, R14), which
 * the entry kinds below hold as optional members. */

/**
 * The tags `combine` adds to a fact in its view (R13, R14): the profile it came from and every giver's basis.
 * @typedef {Object} Giver
 * @property {string} profile
 * @property {string} basis
 */

/**
 * A pattern (R2): a JavaScript regular-expression source and its flags.
 * @typedef {Object} Pattern
 * @property {string} re
 * @property {string} [flags]
 * @bound flags: drawn from i and u, each at most once
 */

/**
 * A part of a form's normal form (R3): a literal string, or a capture group of the form's pattern.
 * @typedef {Object} NormalGroup
 * @property {number} group
 * @property {boolean} [unpad]
 * @property {boolean} [upper]
 * @property {string} [default]
 * @bound group: a capture group the pattern has, 1 or more
 */

/** @typedef {string | NormalGroup} NormalPart */

/**
 * The formatting removed before a form's pattern is tried (R3).
 * @typedef {Object} Clean
 * @property {Pattern[]} [strip]
 * @property {string} [spaces]
 * @property {boolean} [upper]
 * @bound spaces: remove or collapse
 * @bound upper: true when given
 */

/**
 * One form of an identifier space (R3).
 * @typedef {Object} SpaceForm
 * @property {string} form
 * @property {Pattern} pattern
 * @property {NormalPart[]} normal
 * @property {Clean} [clean]
 * @property {string} basis
 * @property {string} [profile]
 * @property {Giver[]} [bases]
 */

/**
 * The first number of an enactment kind that a system's record holds (R3).
 * @typedef {Object} Floor
 * @property {number} first
 * @property {string} system
 * @property {string} basis
 * @property {string} [profile]
 * @property {Giver[]} [bases]
 * @bound first: a positive integer
 */

/**
 * An enactment kind (R3).
 * @typedef {Object} EnactmentKind
 * @property {string} kind
 * @property {Pattern} prefix
 * @property {Floor} [floor]
 * @property {string} basis
 * @property {string} [profile]
 * @property {Giver[]} [bases]
 */

/**
 * An identifier space (R3); `kinds` for `enactment` only.
 * @typedef {Object} Space
 * @property {string} label
 * @property {SpaceForm[]} forms
 * @property {EnactmentKind[]} [kinds]
 */

/**
 * The identifier spaces a profile defines, each optional (R3).
 * @typedef {Object} Spaces
 * @property {Space} [enactment]
 * @property {Space} [project]
 * @property {Space} [fund]
 * @property {Space} [parcel]
 * @property {Space} [account]
 * @property {Space} [object]
 * @property {Space} [vendor]
 * @property {Space} [proceeding]
 * @property {Space} [person]
 * @property {Space} [body]
 * @property {Space} [office]
 * @property {Space} [institution]
 */

/**
 * A system's item and file link shapes (R38).
 * @typedef {Object} SystemLinks
 * @property {Pattern} item
 * @property {Pattern} file
 */

/**
 * A publishing system (R4, R38).
 * @typedef {Object} System
 * @property {string} origin
 * @property {string} name
 * @property {string[]} hosts
 * @property {Pattern} [path]
 * @property {SystemLinks} [links]
 * @property {boolean} [republishes]
 * @property {boolean} [provenance_stated]
 * @property {string} basis
 * @property {string} [profile]
 * @property {Giver[]} [bases]
 * @bound hosts: a non-empty list of lower-case host names
 */

/**
 * A host that serves many offices' publications (R4).
 * @typedef {Object} MixedHost
 * @property {string} host
 * @property {string} why
 * @property {string} basis
 * @property {string} [profile]
 * @property {Giver[]} [bases]
 */

/**
 * A captured crosswalk between two forms of a space (R5).
 * @typedef {Object} Crosswalk
 * @property {string} space
 * @property {string[]} forms
 * @property {string[][]} pairs
 * @property {string} source
 * @property {string} basis
 * @property {string} [profile]
 * @property {Giver[]} [bases]
 * @bound forms: two form names of the space; each pair: a value in each
 * @bound source: 64 hexadecimal characters
 */

/**
 * How a code's section numbers are written (R6, T33-2).
 * @typedef {Object} CodeSections
 * @property {Pattern} number
 * @property {string} separators
 * @property {string[]} markers
 * @bound markers: each one of SECTION_MARKERS
 */

/**
 * A vocabulary entry (R6, R58, R60, R69). Which members it holds depends on its key: `pattern` on every pattern key;
 * `key`, `label`, `copy` and `sections` on `codes`; `system` on `file_numbers`; `relation` on `amending`; `marker` on
 * `meeting_markers`; `organisation` on `body_variants` and `member_types`; `kind` on `roster_words`; `role` on
 * `roster_headers`; `field` on `policy_headers`; `column` on `budget_headers`; `value`, `label` and `citation` on
 * `vote_values`; `status`, `label`, `citation` and `applies_to` on `response_statuses`; `member_type` and `capacity`
 * on `member_types`.
 * @typedef {Object} VocabularyEntry
 * @property {Pattern} [pattern]
 * @property {string} [key]
 * @property {string} [label]
 * @property {string} [copy]
 * @property {CodeSections} [sections]
 * @property {string} [system]
 * @property {string} [relation]
 * @property {string} [marker]
 * @property {string} [organisation]
 * @property {string} [kind]
 * @property {string} [role]
 * @property {string} [field]
 * @property {string} [column]
 * @property {string} [value]
 * @property {string} [status]
 * @property {string} [citation]
 * @property {string} [applies_to]
 * @property {string} [member_type]
 * @property {string} [capacity]
 * @property {string} basis
 * @property {string} [profile]
 * @property {Giver[]} [bases]
 * @bound copy: one of CODE_COPIES; relation: one of AMENDING_RELATIONS; marker: one of MEETING_MARKERS
 * @bound kind (roster_words): one of ROSTER_KINDS; role: one of ROSTER_ROLES; field: one of POLICY_HEADER_FIELDS; column: one of BUDGET_COLUMNS
 * @bound capacity: one of MEMBER_CAPACITIES
 */

/**
 * The closed set of vocabulary keys (R6, R58, R60, R69), each a list of entries.
 * @typedef {Object} Vocabulary
 * @property {VocabularyEntry[]} [furniture]
 * @property {VocabularyEntry[]} [bodies]
 * @property {VocabularyEntry[]} [member_titles]
 * @property {VocabularyEntry[]} [enactment_markers]
 * @property {VocabularyEntry[]} [codes]
 * @property {VocabularyEntry[]} [file_numbers]
 * @property {VocabularyEntry[]} [report_titles]
 * @property {VocabularyEntry[]} [report_sections]
 * @property {VocabularyEntry[]} [recommendation_openers]
 * @property {VocabularyEntry[]} [template_blanks]
 * @property {VocabularyEntry[]} [amending]
 * @property {VocabularyEntry[]} [meeting_markers]
 * @property {VocabularyEntry[]} [body_variants]
 * @property {VocabularyEntry[]} [roster_words]
 * @property {VocabularyEntry[]} [staff_titles]
 * @property {VocabularyEntry[]} [roster_headers]
 * @property {VocabularyEntry[]} [financial_report_titles]
 * @property {VocabularyEntry[]} [budget_book_titles]
 * @property {VocabularyEntry[]} [financial_headings]
 * @property {VocabularyEntry[]} [fiscal_year_forms]
 * @property {VocabularyEntry[]} [budget_headers]
 * @property {VocabularyEntry[]} [vote_values]
 * @property {VocabularyEntry[]} [response_statuses]
 * @property {VocabularyEntry[]} [member_types]
 * @property {VocabularyEntry[]} [policy_headers]
 */

/**
 * The days after a meeting at which absent minutes raise a question (R7).
 * @typedef {Object} MinutesDue
 * @property {number} value
 * @property {string} [count]
 * @property {string} [closures]
 * @property {string} basis
 * @property {string} [profile]
 * @property {Giver[]} [bases]
 * @bound value: a positive integer; count: calendar (when absent) or business
 */

/**
 * @typedef {Object} Practice
 * @property {MinutesDue} [minutes_due_days]
 */

/**
 * A search term (R7).
 * @typedef {Object} SearchTerm
 * @property {string} term
 * @property {string} basis
 * @property {string} [profile]
 * @property {Giver[]} [bases]
 */

/**
 * A stage a records law has, in the law's own term (R76).
 * @typedef {Object} LawStage
 * @property {string} stage
 * @property {string} label
 * @property {string} citation
 */

/**
 * A sourced text: who may request under a law (R76).
 * @typedef {Object} Requesters
 * @property {string} text
 * @property {string} citation
 * @property {string} status
 * @property {string} basis
 * @property {string} [profile]
 * @property {Giver[]} [bases]
 */

/**
 * A public-records law (R7, R76, R96).
 * @typedef {Object} RecordsLaw
 * @property {string} level
 * @property {string} name
 * @property {string} citation
 * @property {LawStage[]} [stages]
 * @property {Requesters} [requesters]
 * @property {string} [response]
 * @property {string} basis
 * @property {string} [profile]
 * @property {Giver[]} [bases]
 * @bound level: one of LAW_LEVELS
 */

/**
 * A family of documents an issuer publishes (R63).
 * @typedef {Object} Series
 * @property {string} key
 * @property {string} [label]
 */

/**
 * Where the standards an act is measured against come from (R23, R50, R63, R64).
 * @typedef {Object} StandardSource
 * @property {string} source
 * @property {string} kind
 * @property {string} issuer
 * @property {string} [sector]
 * @property {string} [level]
 * @property {Pattern} [cite]
 * @property {string} [code]
 * @property {string} [key]
 * @property {Series} [series]
 * @property {NormalPart[]} [normal]
 * @property {string} basis
 * @property {string} [profile]
 * @property {Giver[]} [bases]
 * @bound kind: one of STANDARD_SOURCE_KINDS; level: one of LAW_LEVELS; sector: one of SECTORS
 */

/**
 * One span of an office's weekly hours (R42).
 * @typedef {Object} HoursSpan
 * @property {string} day
 * @property {string} open
 * @property {string} close
 * @bound day: one of WEEKDAYS; open and close: HH:MM, 24-hour, open before close
 */

/**
 * An office's or venue's weekly hours (R42, R44).
 * @typedef {Object} Hours
 * @property {HoursSpan[]} weekly
 * @property {string} status
 * @property {string} basis
 * @property {string} [profile]
 * @property {Giver[]} [bases]
 */

/**
 * A time zone with its status (R41, R44, R74).
 * @typedef {Object} TimeZone
 * @property {string} value
 * @property {string} status
 * @property {string} basis
 * @property {string} [profile]
 * @property {Giver[]} [bases]
 * @bound value: an IANA time-zone name (Area/Location) or UTC
 */

/**
 * An identifier in one of the profile's schemes (R59).
 * @typedef {Object} SchemeId
 * @property {string} scheme
 * @property {string} id
 */

/**
 * @typedef {Object} CounterpartyIds
 * @property {SchemeId} [office]
 * @property {SchemeId} [body]
 */

/**
 * The organisation a counterparty's body is part of (R59).
 * @typedef {Object} Within
 * @property {string} label
 * @property {string} kind
 * @property {SchemeId[]} ids
 */

/**
 * An office an action is addressed to (R24, R42, R59, R74).
 * @typedef {Object} Counterparty
 * @property {string} role
 * @property {string} body
 * @property {string} level
 * @property {boolean} elected
 * @property {boolean} [oversight]
 * @property {Hours} [hours]
 * @property {TimeZone} [time_zone]
 * @property {CounterpartyIds} [ids]
 * @property {Within} [within]
 * @property {string} [organisation]
 * @property {string} basis
 * @property {string} [profile]
 * @property {Giver[]} [bases]
 * @bound level: one of COUNTERPARTY_LEVELS
 */

/**
 * A channel's cutoff (R48).
 * @typedef {Object} Cutoff
 * @property {string} time
 * @property {string} citation
 * @property {string} status
 * @property {string} basis
 * @property {string} [profile]
 * @property {Giver[]} [bases]
 */

/**
 * An instant a channel was down (R48).
 * @typedef {Object} Outage
 * @property {string} from
 * @property {string} to
 * @property {string} status
 * @property {string} basis
 * @property {string} [profile]
 * @property {Giver[]} [bases]
 */

/**
 * A channel's receipt rule (R48).
 * @typedef {Object} Receipt
 * @property {string} rule
 * @property {string} citation
 * @property {string} status
 * @property {string} basis
 * @property {string} [profile]
 * @property {Giver[]} [bases]
 * @bound rule: one of RECEIPT_RULES
 */

/**
 * An amount in R26's units (R53, R82).
 * @typedef {Object} Amount
 * @property {number} amount
 * @property {string} units
 * @bound amount: a positive integer; units: one of UNITS
 */

/**
 * A fact a venue states (R82, R87 (e)).
 * @typedef {Object} VenueFact
 * @property {string} fact
 * @property {string} value
 * @property {Amount} [amount]
 * @property {string} citation
 * @property {string} status
 * @property {string} basis
 * @property {string} [profile]
 * @property {Giver[]} [bases]
 * @bound fact: one of VENUE_FACTS; value: at most 500 characters
 */

/**
 * Where and by what means a kind is filed (R25, R42, R48, R74, R82).
 * @typedef {Object} Venue
 * @property {string} name
 * @property {string} how
 * @property {Hours} [hours]
 * @property {TimeZone} [time_zone]
 * @property {Cutoff} [cutoff]
 * @property {Outage[]} [outages]
 * @property {Receipt} [receipt]
 * @property {VenueFact[]} [facts]
 * @property {string} basis
 * @property {string} [profile]
 * @property {Giver[]} [bases]
 * @bound how: one of VENUE_HOW
 */

/**
 * A review of a template (R40).
 * @typedef {Object} TemplateReview
 * @property {string} reviewer
 * @property {string} kind
 * @property {string} [organisation]
 * @property {string} [credential]
 * @property {string} scope
 * @property {string} outcome
 * @property {string} at
 * @bound kind: one of REVIEW_KINDS; outcome: one of REVIEW_OUTCOMES
 */

/**
 * A public source a template was written from (R87 (b)).
 * @typedef {Object} TemplateSource
 * @property {string} citation
 */

/**
 * A profile template with its attribution (R40, R81, R87 (b)).
 * @typedef {Object} Template
 * @property {string} id
 * @property {number} version
 * @property {string} use
 * @property {string} text
 * @property {string} notes
 * @property {string} authored_by
 * @property {string[]} contributors
 * @property {TemplateReview[]} reviews
 * @property {string} approved_by
 * @property {string} approved_at
 * @property {string} [name]
 * @property {TemplateSource[]} [sources]
 * @property {string} [purpose]
 * @property {string} basis
 * @property {string} [profile]
 * @property {Giver[]} [bases]
 * @bound id: matches ^TPL-[a-z0-9][a-z0-9-]*$; version: a positive integer; use: one of TEMPLATE_USES
 */

/**
 * A grade a venue admits (R39).
 * @typedef {Object} EvidenceGrade
 * @property {string} grade
 * @property {boolean} [coattested]
 */

/**
 * A venue's evidence standard (R39).
 * @typedef {Object} Evidence
 * @property {string} standard
 * @property {EvidenceGrade[]} accepts
 * @property {EvidenceGrade[]} [contestable]
 * @property {string} basis
 * @property {string} [profile]
 * @property {Giver[]} [bases]
 * @bound standard: at most 200 characters; grade: a letter of record-grammar's BASIS_GRADES
 */

/**
 * What a group can file or send (R25, R39, R40, R81, R87).
 * @typedef {Object} ActionKind
 * @property {string} kind
 * @property {string} label
 * @property {number} [tier]
 * @property {string[]} [laws]
 * @property {Venue} [venue]
 * @property {Template} [template]
 * @property {Template[]} [templates]
 * @property {string} [advisory]
 * @property {Evidence} [evidence]
 * @property {string} [shape]
 * @property {string} basis
 * @property {string} [profile]
 * @property {Giver[]} [bases]
 * @bound kind: matches ^[a-z][a-z0-9_]*$; tier: 1, 2 or 3; shape: one of KIND_SHAPES
 */

/**
 * A deadline's extension (R26).
 * @typedef {Object} Extension
 * @property {number} days
 * @property {string} [count]
 * @property {string} when
 * @property {string} [citation]
 */

/**
 * A condition the law suspends a count on (R26).
 * @typedef {Object} Tolling
 * @property {string} when
 * @property {string} citation
 */

/**
 * The closure list a body is observed to use (R47).
 * @typedef {Object} Observed
 * @property {string} closures
 * @property {string} status
 * @property {string} basis
 * @property {string} [profile]
 * @property {Giver[]} [bases]
 */

/**
 * The counterparty whose act starts a third party's count (R75).
 * @typedef {Object} Starter
 * @property {string} role
 * @property {string} body
 */

/**
 * The law's stated consequence of a deadline (R75).
 * @typedef {Object} Consequence
 * @property {string} text
 * @property {string} citation
 */

/**
 * A period the law sets, held as data (R26, R75, R87 (c), R97). `days` is the form before T33; the view gives it beside
 * `units` and `amount` for a day period. In a view, a field the active profiles disagree on is withheld (R29, R55), so
 * there even `starts` and `status` may be absent. A deadline never carries `level` (R26 names no such field, and `validate`
 * refuses one): the law level a deadline is tied to is the `level` of the `records_laws` entry its `citation` names.
 * @typedef {Object} Deadline
 * @property {string} rule
 * @property {string} applies_to
 * @property {string} [units]
 * @property {number} [amount]
 * @property {number} [days]
 * @property {string} [count]
 * @property {string} [direction]
 * @property {string} [starts]
 * @property {Starter} [starter]
 * @property {boolean} [roll]
 * @property {string} [closures]
 * @property {string} [computation]
 * @property {Extension} [extension]
 * @property {Tolling[]} [tolling]
 * @property {Observed} [observed]
 * @property {string[]} [applies_on]
 * @property {string} [due_at]
 * @property {string} [owed_by]
 * @property {Consequence} [consequence]
 * @property {boolean} [defends]
 * @property {string} citation
 * @property {string} [status]
 * @property {string} [label]
 * @property {undefined} [level]
 * @property {string} basis
 * @property {string} [profile]
 * @property {Giver[]} [bases]
 * @bound units: one of UNITS; amount: a positive integer; count: one of COUNTS, with units days only
 * @bound direction: one of DIRECTIONS; starts: one of STARTS; owed_by: one of OWED_BY; due_at: close_of_business or HH:MM
 */

/**
 * A means of contact (R32, R89).
 * @typedef {Object} Contact
 * @property {string} how
 * @property {string} value
 * @bound how: one of CONTACT_HOW (and address, for a pointer)
 */

/**
 * A legal organisation (R32, R78).
 * @typedef {Object} LegalOrganisation
 * @property {string} name
 * @property {string[]} evaluates
 * @property {boolean} [defends]
 * @property {Contact[]} contacts
 * @property {string} basis
 * @property {string} [profile]
 * @property {Giver[]} [bases]
 */

/**
 * A closed day (R33).
 * @typedef {Object} HolidayDay
 * @property {string} date
 * @property {string} name
 */

/**
 * An office a holiday entry closes: a counterparty's role, or a kind's venue (R43).
 * @typedef {Object} VenueOffice
 * @property {string} venue
 */

/**
 * A year's closed days (R33, R43, R44, R47).
 * @typedef {Object} HolidayYear
 * @property {number} year
 * @property {string} [list]
 * @property {string} [citation]
 * @property {(string | VenueOffice)[]} [offices]
 * @property {HolidayDay[]} days
 * @property {string} status
 * @property {string} basis
 * @property {string} [profile]
 * @property {Giver[]} [bases]
 * @bound year: four digits; each date: YYYY-MM-DD in that year, none twice
 */

/**
 * The language and region of the jurisdiction's publications (R37).
 * @typedef {Object} Locale
 * @property {string} value
 * @property {string} basis
 * @property {string} [profile]
 * @property {Giver[]} [bases]
 * @bound value: one well-formed BCP 47 tag
 */

/**
 * The days offices do not open (R46).
 * @typedef {Object} Weekend
 * @property {string[]} days
 * @property {string} citation
 * @property {string} status
 * @property {string} basis
 * @property {string} [profile]
 * @property {Giver[]} [bases]
 */

/**
 * How a day period is computed (R46).
 * @typedef {Object} Computation
 * @property {string} key
 * @property {string} rule
 * @property {string} citation
 * @property {string} status
 * @property {string} basis
 * @property {string} [profile]
 * @property {Giver[]} [bases]
 * @bound rule: one of COMPUTATION_RULES
 */

/**
 * A body's fiscal year (R49).
 * @typedef {Object} FiscalYear
 * @property {string} body
 * @property {string} start
 * @property {string} named_by
 * @property {string} label
 * @property {string} status
 * @property {string} basis
 * @property {string} [profile]
 * @property {Giver[]} [bases]
 * @bound start: MM-DD; named_by: one of FISCAL_NAMED_BY
 */

/**
 * The rank of a source kind at a law level (R50).
 * @typedef {Object} LawRank
 * @property {string} kind
 * @property {string} level
 * @property {number} rank
 * @property {string} basis
 * @property {string} [profile]
 * @property {Giver[]} [bases]
 */

/**
 * The segment an instrument's work key begins with (R50).
 * @typedef {Object} InstrumentKey
 * @property {string} jurisdiction
 * @property {string} basis
 * @property {string} [profile]
 * @property {Giver[]} [bases]
 */

/**
 * A kind of proceeding (R51).
 * @typedef {Object} ProceedingKind
 * @property {string} kind
 * @property {string} label
 * @property {string} forum_kind
 * @property {string} basis
 * @property {string} [profile]
 * @property {Giver[]} [bases]
 * @bound forum_kind: one of FORUM_KINDS
 */

/**
 * A stage of a proceeding's flow (R51).
 * @typedef {Object} FlowStage
 * @property {string} stage
 * @property {string} label
 * @property {string[]} reached_by
 */

/**
 * The ordered stages of a kind of proceeding (R51).
 * @typedef {Object} ProceedingFlow
 * @property {string} kind
 * @property {FlowStage[]} stages
 * @property {string} citation
 * @property {string} basis
 * @property {string} [profile]
 * @property {Giver[]} [bases]
 */

/**
 * A registry identifier's scheme (R52).
 * @typedef {Object} IdentifierScheme
 * @property {string} scheme
 * @property {string} label
 * @property {string[]} entity_kinds
 * @property {string} space
 * @property {string} [form]
 * @property {string[]} [systems]
 * @property {string} basis
 * @property {string} [profile]
 * @property {Giver[]} [bases]
 */

/**
 * A code of a classification scheme (R52).
 * @typedef {Object} ClassificationCode
 * @property {string} code
 * @property {string} label
 */

/**
 * The codes a budget or ledger classifies by (R52).
 * @typedef {Object} ClassificationScheme
 * @property {string} scheme
 * @property {string} label
 * @property {string} kind
 * @property {ClassificationCode[]} [codes]
 * @property {Pattern[]} [forms]
 * @property {string} basis
 * @property {string} [profile]
 * @property {Giver[]} [bases]
 * @bound kind: one of CLASSIFICATION_KINDS
 */

/**
 * A lawful demand to remove a personal fact (R53).
 * @typedef {Object} LawfulDemand
 * @property {string} kind
 * @property {string} label
 * @property {string[]} covers
 * @property {Amount} within
 * @property {string} citation
 * @property {string} status
 * @property {string} basis
 * @property {string} [profile]
 * @property {Giver[]} [bases]
 * @bound covers: each one of DEMAND_COVERS
 */

/**
 * A body's stated meeting schedule (R54).
 * @typedef {Object} Recurrence
 * @property {string} body
 * @property {string} rrule
 * @property {string} dtstart
 * @property {string} citation
 * @property {string} status
 * @property {string} basis
 * @property {string} [profile]
 * @property {Giver[]} [bases]
 * @bound rrule: within civil-time's RFC 5545 subset (RRULE_PARTS)
 */

/**
 * An explanation or an official translation of a local name (R70).
 * @typedef {Object} LocalNameText
 * @property {string} locale
 * @property {string} text
 * @property {string} [source]
 * @property {string} basis
 * @property {string} [profile]
 * @property {Giver[]} [bases]
 */

/**
 * An official local name (R70, R72).
 * @typedef {Object} LocalName
 * @property {string} name
 * @property {string} kind
 * @property {LocalNameText[]} [explanations]
 * @property {LocalNameText[]} [translations]
 * @property {string} basis
 * @property {string} [profile]
 * @property {Giver[]} [bases]
 * @bound kind: one of LOCAL_NAME_KINDS
 */

/**
 * A threshold a legal fact names (R79).
 * @typedef {Object} Threshold
 * @property {number} amount
 * @property {string} unit
 */

/**
 * A legal fact shown at the moment it matters (R79).
 * @typedef {Object} LegalFact
 * @property {string} key
 * @property {string} trigger
 * @property {string} statement
 * @property {string} citation
 * @property {Threshold} [threshold]
 * @property {string[]} [applies_to]
 * @property {string} status
 * @property {string} basis
 * @property {string} [profile]
 * @property {Giver[]} [bases]
 * @bound trigger: one of LEGAL_FACT_TRIGGERS
 */

/**
 * One route of a procedure guide (R80, R87 (d)).
 * @typedef {Object} GuideItem
 * @property {string} route
 * @property {string} [expect]
 * @property {string} citation
 * @property {string[]} [after]
 */

/**
 * A kind's sourced procedure guide (R80).
 * @typedef {Object} ProcedureGuide
 * @property {string} kind
 * @property {GuideItem[]} items
 * @property {string} status
 * @property {string} basis
 * @property {string} [profile]
 * @property {Giver[]} [bases]
 */

/**
 * A phrasing a profile adds (R86).
 * @typedef {Object} Phrasing
 * @property {string} locale
 * @property {string} kind
 * @property {string} phrase
 * @property {string} basis
 * @property {string} [profile]
 * @property {Giver[]} [bases]
 * @bound kind: one of PHRASING_KINDS; phrase: 2 to 100 characters on one line
 */

/**
 * A place outside Civicsmith a member is sent to (R89).
 * @typedef {Object} Pointer
 * @property {string} kind
 * @property {string} name
 * @property {string} does
 * @property {Contact[]} contacts
 * @property {Hours} [hours]
 * @property {string[]} [languages]
 * @property {string} source
 * @property {string} status
 * @property {string} basis
 * @property {string} [profile]
 * @property {Giver[]} [bases]
 * @bound kind: one of POINTER_KINDS; name: 1 to 200 characters; does: 1 to 500 characters
 */

/**
 * A reason the records law allows an extension (R93).
 * @typedef {Object} ExtensionReason
 * @property {string} reason
 * @property {string} citation
 */

/**
 * The place's own request portal (R93).
 * @typedef {Object} Portal
 * @property {string} name
 * @property {string} url
 */

/**
 * A local ordinance's faster window (R93).
 * @typedef {Object} FasterWindow
 * @property {string} ordinance
 * @property {string} window
 * @property {string} request
 * @property {string} citation
 */

/**
 * One citation for each sentence of the records-request help (R93).
 * @typedef {Object} RecordsHelpCitations
 * @property {string} answer
 * @property {string} extend
 * @property {string} assist
 * @property {string} segregate
 * @property {string} refuse_in_writing
 * @property {string} electronic
 * @property {string} cost
 * @property {string} cost_electronic
 * @property {string} inspect_photograph
 * @property {string} purpose
 */

/**
 * What the place's public-records law obliges an office to do (R93).
 * @typedef {Object} RecordsHelp
 * @property {string} law
 * @property {number} days
 * @property {number} extra_days
 * @property {ExtensionReason[]} extension_reasons
 * @property {Portal} [portal]
 * @property {FasterWindow} [faster]
 * @property {RecordsHelpCitations} citations
 * @property {string} status
 * @property {string} basis
 * @property {string} [profile]
 * @property {Giver[]} [bases]
 * @bound days, extra_days: positive integers
 */

/**
 * A court or other forum of the place (R94).
 * @typedef {Object} Forum
 * @property {string} label
 * @property {string} forum_kind
 * @property {SchemeId[]} [ids]
 * @property {string} basis
 * @property {string} [profile]
 * @property {Giver[]} [bases]
 * @bound forum_kind: one of FORUM_KINDS
 */

/**
 * A jurisdiction profile (R1–R98): plain, JSON-serialisable data, every section optional.
 * @typedef {Object} Profile
 * @property {string} id
 * @property {string} name
 * @property {string[]} covers
 * @property {boolean} [test]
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
 * @bound id: matches ^[a-z0-9][a-z0-9-]*$; covers: a non-empty list of names; test: true only for made-up facts
 * @bound every basis: M-<n>, YYYY-MM-DD, D-<n>, DEC-<n> or K<n>, each optionally qualified by one word, joined by ", " or "; "; or UNMEASURED; TEST only in a test profile
 */

/**
 * The view `combine` gives (R13): the profile shape, with the ids combined. Its `id` is those ids joined by `+`, its
 * `test` whether any is a test profile.
 * @typedef {Profile & ViewIds} View
 */

/**
 * @typedef {Object} ViewIds
 * @property {string[]} profiles
 * @property {boolean} test
 */

/**
 * A held profile as `list` names it (R8).
 * @typedef {Object} ProfileSummary
 * @property {string} id
 * @property {string} name
 * @property {string[]} covers
 * @property {boolean} test
 */

/**
 * One fault `validate` finds (R10, R11).
 * @typedef {Object} ValidationError
 * @property {string} path
 * @property {string} code
 * @property {string} detail
 */

/**
 * What `validate` answers (R10): `ok` exactly when `errors` is empty.
 * @typedef {Object} Validation
 * @property {boolean} ok
 * @property {ValidationError[]} errors
 */

/**
 * Plain JSON data: a value one profile gives in a conflict.
 * @typedef {null | boolean | number | string | JsonList | JsonObject} Json
 */
/** @typedef {Json[]} JsonList */
/** @typedef {{ [key: string]: Json }} JsonObject */

/**
 * One profile's value in a conflict (R15). `count`, `closures` and `status` are given where the fact holds them.
 * @typedef {Object} ConflictValue
 * @property {string} profile
 * @property {Json} value
 * @property {Json} [basis]
 * @property {Json} [count]
 * @property {Json} [closures]
 * @property {Json} [status]
 */

/**
 * A fact withheld because the active profiles disagree on it (R15).
 * @typedef {Object} Conflict
 * @property {string} at
 * @property {ConflictValue[]} values
 * @property {string} says
 */

/**
 * A profile `combine` refuses (R12): `at` is its place in the list, or null for the list itself.
 * @typedef {Object} CombineError
 * @property {number | null} at
 * @property {string} code
 * @property {string} detail
 * @property {ValidationError[]} [errors]
 */

/**
 * What `combine` answers (R12–R16): when `ok` is true, `view` and `conflicts`; when it is false, `errors`.
 * @typedef {Combined | NotCombined} Combination
 */

/**
 * `combine`'s answer when every profile in the list combines (R13–R16): the view and what it withholds.
 * @typedef {Object} Combined
 * @property {true} ok
 * @property {View} view
 * @property {Conflict[]} conflicts
 * @property {undefined} [errors]
 */

/**
 * `combine`'s answer when the list or a profile in it is refused (R12): every refusal found.
 * @typedef {Object} NotCombined
 * @property {false} ok
 * @property {CombineError[]} [errors]
 * @property {undefined} [view]
 * @property {undefined} [conflicts]
 */

export {};
