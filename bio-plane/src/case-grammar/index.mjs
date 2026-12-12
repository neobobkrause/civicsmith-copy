/* case-grammar — the case document's grammar, one spelling for every module (requirements:
 * `build/requirements/case-grammar.md`; BIO_Publication_v0_1.md §3 rules 2, 7, 12, 16 and §7; MEMBER-KNOWLEDGE-DESIGN.md
 * §4; N345, N364; D-431, D-442). Text in, values out: the formats and their predicates (R1, `./formats.mjs`), the `/5`
 * blocks (R1, `./blocks.mjs`) and tension section (R1, `./tensions.mjs`), the attribution run's text (R2), the
 * sections a later act re-authors (R3), the citations a signed document carries (R4), the edge set a finding rests
 * on (R5), what changed in an edition and the lens it was produced under (R8, R9, `./edition.mjs`), and the project
 * reference a case carries (R10, `./reference.mjs`), the method and materials a `/6` case carries and the other
 * group's work it rests on (R11, R12, R16, `./materials.mjs`), each finding's signed grading facts and passages and the
 * one extracted text (R17, `./facts.mjs`), the case file's format (R13, `./casefile.mjs`), the
 * complete edition (R14, `./complete.mjs`), a finding's standing against the bar (R15, `./standing.mjs`), the
 * calculations a case rests on with their PROV-O rendering (R18, R19, `./calculations.mjs`), the published timeline
 * (R20, `./timeline.mjs`), the people a case names with its signers' ties (R21, `./people.mjs`) and a member's subject
 * (R22, `./subject.mjs`), the basis version a finding stood on (R34, `./basisversion.mjs`), the account, bias
 * applications, review comments and approvals a case carries (R23–R26, `./account.mjs`), the two blocks read as one and the sources that still hold (R27, R28, `./blocks.mjs`), and the
 * outcomes carried into an edition (R29, `./outcomes.mjs`). It reads no table,
 * holds no store and never throws.
 *
 * Split from `publication` by copy (K651, K624 (1)): the format block of `publication/checks.mjs`, and `fmSafe`,
 * `SECTIONS`, `REAUTHORABLE_SECTIONS`, `signedCitations`, the attribution renderers and `publishedGraphEdges` of
 * `publication/index.mjs`, with their comments. `publication`'s job deleted its copies and re-exports this module, so
 * its importers import what they imported before the split; a later importer imports this module directly. */

import { parseFrontmatter } from "../record-grammar/index.mjs";
import { caseDocumentRequiresV4Disclosures } from "./formats.mjs";
import { fmSafe } from "./blocks.mjs";
import { WHAT_CHANGED_HEAD } from "./edition.mjs";
import { wordsOfFormat } from "./words.mjs";
import { SENTENCES } from "./sentences.mjs";
import { isList, isObject, objectsOrLists } from "./kinds.mjs";
/** @import { FrontList, FrontMap, FrontValue } from "../record-grammar/frontmatter.mjs" */
/** @import { GradingFact } from "../strength/index.mjs" */

/* ── The module's kinds. Each is stated here, in its interface file, so every user names it where the module offers it
   (ARCH, "Further providers state their own code"); the files that compute them import them from here. ── */

/* From ./kinds.mjs — the JSON values and rows every block reads. */
/**
 * A value read back from its canonical JSON (`unexact`, `./facts.mjs`), as `JSON.parse` builds it.
 * @typedef {null | boolean | number | string | JsonList | JsonMap} JsonValue
 */
/** A JSON list. @typedef {JsonValue[]} JsonList */
/** A JSON object. @typedef {{[key: string]: JsonValue}} JsonMap */
/** A row of a block, or any object handed in, read member by member, each member unknown until it is checked.
 *  @typedef {{[key: string]: unknown}} Row */
/** A list handed in, its members not yet read. @typedef {readonly unknown[]} List */

/* From ./words.mjs — R33: the words a case document is spelled in. */
/**
 * R33: one set of the reader's words. A function's arguments are printed as they are handed.
 * @typedef {Object} CaseWords
 * @property {Readonly<{scrutiny: string, inference: string, pattern: string}>} lensKinds R9: each statement kind in plain words
 * @property {readonly string[]} lensClosing R9: the two closing sentences
 * @property {string} notRecorded R27, R28: how a source entry recorded without its value is stated
 * @property {Readonly<{group: string, project: string, cover: string, name: string}>} attributionSaid R2: the attribution section's words
 * @property {string} attributionMember
 * @property {string} noticeGroup R14: the complete edition's words, from here on
 * @property {string} titleGroup
 * @property {(program: unknown) => string} verify
 * @property {string} original
 * @property {string} notRecomputed
 * @property {(program: unknown, spec: unknown) => string} checkerStep
 * @property {string} anotherFinding
 * @property {string} accountIntro
 * @property {(approvers: unknown, setBy: unknown) => string} approvalRule
 * @property {(credit: unknown, at: unknown) => string} attestedMember
 * @property {(by: unknown) => string} vouched
 * @property {<T>(level: T) => T | "team"} levelWord the level as printed: itself, but the team's `group` level, which is "team"
 */

/* From ./sentences.mjs — the sentences the module spells. */
/**
 * R14, R9: the sentences, by name. A function's arguments are printed as they are handed.
 * @typedef {Object} Sentences
 * @property {string} noMaterials
 * @property {string} notSearched
 * @property {string} noMethod
 * @property {(finding: unknown) => string} noGradingFacts
 * @property {(finding: unknown) => string} alreadyShown
 * @property {string} chainStops
 * @property {string} noAcceptance
 * @property {string} includedWhole
 * @property {string} reliesOn
 * @property {string} onlySupporting
 * @property {(sha: unknown) => string} textFingerprint
 * @property {string} recreating
 * @property {string} noCalculation
 * @property {string} noOutcome
 * @property {string} noAccount
 * @property {string} noReviewComment
 * @property {string} leftOutUnstated
 * @property {(n: unknown) => string} leftOut "1 reviewer's comment was", any other count "s were"
 * @property {string} noApprovalRule
 * @property {string} noApproval
 * @property {string} laneEmpty
 * @property {string} standingUnread
 * @property {string} noBar
 * @property {string} caseOwner
 * @property {(observation: unknown, why: unknown) => string} noLevel
 * @property {(text: unknown) => string} publisherDisclosure
 * @property {string} noLevelTail
 * @property {string} whoElse
 */

/* From ./blocks.mjs — R1, R27, R28: the captures and sources blocks. */
/**
 * R27: one signed account of a capture, read back: its bytes decoded exactly, null where undecodable.
 * @typedef {{by: FrontValue, at: FrontValue, text: string | null, signature: string | null}} CaptureAccount
 */
/**
 * R27: an acknowledged capture's acknowledgement, read back.
 * @typedef {{reason: FrontValue, acknowledged_by: FrontValue, at: FrontValue, sentence: FrontValue}} CaptureAcknowledgement
 */
/**
 * R27: one `captures:` row read back, every value as written (`"null"` and an absent field read null; the three flags
 * true, false or null).
 * @typedef {Object} CaptureRow
 * @property {FrontValue} capture
 * @property {FrontValue} member
 * @property {FrontValue} grade
 * @property {FrontValue} grade_basis
 * @property {boolean | null} co_attested
 * @property {FrontValue} timestamp_at
 * @property {FrontValue} co_archive
 * @property {boolean | null} late
 * @property {boolean | null} self_attested_only
 * @property {CaptureAccount[]} accounts
 * @property {CaptureAcknowledgement} [acknowledgement] only on an acknowledged capture
 */
/**
 * R27: one `sources:` row read back.
 * @typedef {{capture: FrontValue, stated: FrontValue, basis: FrontValue}} SourceRow
 */
/**
 * R27: the two blocks one case document states, and why one is null when one is.
 * @typedef {{captures: CaptureRow[] | null, sources: SourceRow[] | null, detail: string | null}} CaseDocumentBlocks
 */
/**
 * R28: a `sources:` row that no longer holds, as it was read.
 * @typedef {{capture: string | null, stated: string | null, basis: unknown}} FailedSourceRow
 */
/**
 * R28: what `publishable(capture)` answers: every entry `publishableAt` answers now over the sources behind the capture,
 * and the receipt's time; null when no source stands behind it.
 * @typedef {(capture: string) => unknown} Publishable
 */
/** R28: an answer of `publishable` that can hold a row: an object whose `entries` is a list.
 *  @typedef {{entries: List, [field: string]: unknown}} PublishableAnswer */

/* From ./tensions.mjs — R1: the tension section. */
/**
 * R10: the words of each state a disclosed contradiction is read as.
 * @typedef {{open: string, explained_not_shown: string, taken_up: string, irreconcilable: string}} TensionStateWords
 */
/**
 * R10: one side of a disclosed contradiction, every value as written.
 * @typedef {{kind: FrontValue, text: FrontValue, source: FrontValue, date: FrontValue, doctype: FrontValue,
 *   capture: FrontValue}} TensionSide
 */
/** R10: the owner's words on a contradiction, and whose they are. @typedef {{text: string, by: string}} OwnerWords */
/**
 * R10: what every disclosed contradiction states.
 * @typedef {Object} TensionCommon
 * @property {FrontValue} candidate
 * @property {FrontValue} finding
 * @property {string | null} state
 * @property {number} depth always 1
 * @property {string} depth_stated
 * @property {OwnerWords | null} owner_words
 * @property {FrontValue} acknowledged_by
 * @property {FrontValue} acknowledged_at
 */
/**
 * R10 (DEC-85): a contradiction with a side the publisher could not see: its seen side and the fixed sentence only.
 * @typedef {TensionCommon & {unseen_other_side: true, highlighted: true, side: TensionSide, sentence: string}} HighlightedTension
 */
/**
 * R10: a contradiction both of whose sides were seen.
 * @typedef {TensionCommon & {unseen_other_side: false, highlighted: false, kind: FrontValue,
 *   sides: {a: TensionSide, b: TensionSide}, explanation: FrontValue}} ShownTension
 */
/** R10: one disclosed contradiction. @typedef {HighlightedTension | ShownTension} Tension */
/**
 * R10: one sentence attributed to a member.
 * @typedef {{candidate: FrontValue, template: FrontValue, sentence: FrontValue, highlighted: boolean}} TensionSentence
 */
/** R10 (K499): a member's document legs the conflict read could not examine. @typedef {{member: string, legs: FrontValue}} TensionUnread */
/**
 * R10: the tensions one case document disclosed.
 * @typedef {Object} CaseTensions
 * @property {Tension[] | null} tensions
 * @property {number | null} highlighted
 * @property {string | null} depth
 * @property {{[member: string]: TensionSentence[]}} members
 * @property {TensionUnread[] | null} unread
 * @property {string | null} detail
 */

/* From ./edition.mjs — R8, R9: what changed and the lens. */
/** A front-matter value read back: as the document states it, `"null"` read as null.
 *  @typedef {string | number | boolean | FrontList | FrontMap | null} EditionValue */
/** A printed citation read back: any value but null.
 *  @typedef {string | number | boolean | FrontList | FrontMap} CitationValue */
/**
 * R8: what `whatChangedBlockLines` is handed; each member as handed, absent read as its default.
 * @typedef {Object} WhatChangedGiven
 * @property {unknown} [statement] absent is `""`
 * @property {unknown} [began_as] `member` or `machine_draft`
 * @property {unknown} [draft]
 * @property {unknown} [adopted_as_drafted]
 */
/**
 * R8: the statement and its block read back.
 * @typedef {Object} WhatChanged
 * @property {string | null} statement null when the block's `statement_sha` does not hash it
 * @property {EditionValue} began_as
 * @property {EditionValue} draft
 * @property {boolean | null} adopted_as_drafted
 */
/**
 * R9: a `lens_statements:` row as the writer writes it.
 * @typedef {Object} LensRow
 * @property {string | null} bundle
 * @property {string | null} id
 * @property {string | null} kind
 * @property {string | null} subject
 * @property {string | null} text
 * @property {string | null} justification
 * @property {number} withheld
 * @bound withheld: whole number, zero or more
 */
/**
 * R9: what `lensSectionLines` is handed; each member as handed, absent read as its default.
 * @typedef {Object} LensSectionGiven
 * @property {unknown} [acknowledgement] absent is null
 * @property {unknown} [statements] as `lensBlockLines` takes them; absent is none
 * @property {unknown} [inForce] true, false for no manifest, null for undetermined; absent is true
 * @property {unknown} [stated] what is undetermined, with `inForce` null
 * @property {unknown} [format] absent is the format in force
 */
/**
 * R9: a statement read back, with its printed citations.
 * @typedef {Object} LensStatement
 * @property {EditionValue} bundle
 * @property {EditionValue} id
 * @property {EditionValue} kind
 * @property {EditionValue} subject
 * @property {EditionValue} text
 * @property {EditionValue} justification
 * @property {number | null} withheld null when it is not a count
 * @property {CitationValue[]} citations
 * @bound withheld: whole number, zero or more
 */
/**
 * R9: the lens blocks read back.
 * @typedef {Object} Lens
 * @property {LensStatement[]} statements
 */
/**
 * R8, R9: both read back from a document's text.
 * @typedef {Object} EditionStatements
 * @property {WhatChanged | null} what_changed
 * @property {Lens | null} lens
 */

/* From ./materials.mjs — R11, R12, R16, R31: the method, the materials and another group's work. */
/** A front-matter value read back: as the document states it, `"null"` read as null.
 *  @typedef {string | number | boolean | FrontList | FrontMap | null} MaterialValue */
/**
 * R11: the versions a document states it was graded and checked under.
 * @typedef {Object} Method
 * @property {string | null} grading
 * @property {string | null} checks
 */
/**
 * R12 (T37, T40, T47): a `document` row's copy, read back.
 * @typedef {Object} ObscuredRead
 * @property {string | null} copy
 * @property {string | null} label
 * @property {boolean} marked
 * @property {string | null} kind one of `MATERIAL_OBSCURED_KINDS`
 */
/**
 * R12: a `materials:` row read back, each value as written.
 * @typedef {Object} MaterialRead
 * @property {MaterialValue} ref
 * @property {MaterialValue} kind
 * @property {MaterialValue} sha
 * @property {MaterialValue} text_sha
 * @property {MaterialValue} origin
 * @property {MaterialValue} archived_copy
 * @property {boolean} included true only when the bytes say true
 * @property {MaterialValue} rests_under
 * @property {string | null} title
 * @property {ObscuredRead | null} obscured
 */
/**
 * R12: a `material_attestations:` row read back, each value as written.
 * @typedef {Object} AttestationRead
 * @property {MaterialValue} ref
 * @property {MaterialValue} by_kind
 * @property {MaterialValue} by
 * @property {MaterialValue} level
 * @property {MaterialValue} at
 * @property {MaterialValue} signature
 * @property {MaterialValue} recorded_in
 * @property {string | null} sha
 */
/**
 * R12: the two blocks read back; a block the document does not carry is null.
 * @typedef {Object} Materials
 * @property {MaterialRead[] | null} materials
 * @property {AttestationRead[] | null} attestations
 */
/**
 * R16: one axis of a pair read back.
 * @typedef {Object} AxisState
 * @property {string} state `graded`, `unrated` or `undetermined`
 * @property {string | null} grade a grade letter, when graded
 */
/** R16: a pair read back, by axis: `capture` and `connection` always, `testimony` when written.
 *  @typedef {{[axis: string]: AxisState}} Pair */
/**
 * R16: an `accepted_work:` row read back, each value as written.
 * @typedef {Object} AcceptedWorkRow
 * @property {MaterialValue} member
 * @property {MaterialValue} leg_of
 * @property {MaterialValue} ref
 * @property {MaterialValue} group
 * @property {MaterialValue} case
 * @property {number | null} edition null when it is not a count
 * @property {MaterialValue} finding
 * @property {MaterialValue} manifest_sha
 * @property {Pair | null} pair
 * @property {MaterialValue} result
 * @property {MaterialValue} gaps
 * @property {MaterialValue} accepted_by
 * @property {MaterialValue} accepted_at
 * @property {MaterialValue} reason
 * @bound edition: whole number, zero or more
 */
/**
 * R16: an `accepted_work_flags:` row read back, each value as written.
 * @typedef {Object} AcceptedWorkFlag
 * @property {MaterialValue} ref
 * @property {number | null} edition null when it is not a count
 * @property {MaterialValue} flag
 * @property {MaterialValue} issue
 * @property {MaterialValue} flagged_at
 * @property {MaterialValue} words
 * @property {MaterialValue} acknowledged_by
 * @property {MaterialValue} acknowledged_at
 * @bound edition: whole number, zero or more
 */
/**
 * R16: both blocks read back.
 * @typedef {Object} AcceptedWork
 * @property {AcceptedWorkRow[]} rows
 * @property {AcceptedWorkFlag[]} flags
 */

/* From ./casefile.mjs — R13: the case file and its manifest. */
/**
 * R13: what a path spells (`caseFileEntryOf`): its kind, and the finding, ref, capture, attestation name, calculation,
 * input, archive or member it names.
 * @typedef {Object} CaseFileEntry
 * @property {string} kind
 * @property {string} [finding]
 * @property {string} [ref]
 * @property {string} [capture]
 * @property {string} [name]
 * @property {string} [calc]
 * @property {string} [input]
 * @property {true} [prov]
 * @property {string} [archive]
 * @property {string} [member]
 */
/** R13 (K1318): a part's fingerprint and size. @typedef {{sha256: string, bytes: number}} CasePartDigest */
/** R13 (G50): the key of a material row's files, `[ref, sha256]` under its capture, or the plain ref.
 *  @typedef {string | [string, string | null]} MaterialFileKey */
/** R13: one way a manifest departs from its format. @typedef {{at: string, rule: string, detail: string}} ManifestDeparture */
/** R13 (G50): the paths `caseFileFormatFor` reads, each as `caseFileEntryOf` reads it.
 *  @typedef {Iterable<unknown, unknown, unknown>} CaseFilePaths */
/** R13 (G50): the refs on several rows, as `refsOnSeveralRows` answers them, read only by `has`.
 *  @typedef {ReadonlySet<unknown>} SeveralRefs */

/* From ./facts.mjs — R17: the grading facts and passages. */
/** R17: a field of a `grading_facts:` row: `finding`, `ord`, then each member of strength's `GradingFact` (its R35) the row carries. @typedef {"finding" | "ord" | keyof GradingFact} GradingFactField */
/**
 * R17: a block read back, by finding: each finding's rows, every field a value as written (`unexact`).
 * @typedef {{[finding: string]: JsonMap[]}} RowsByFinding
 */

/* From ./standing.mjs — R15: a member's standing. */
/** R15: an axis a bar declares. @typedef {"capture" | "connection"} BarAxis */
/** R15: a role a member holds in a case. @typedef {"load_bearing" | "supporting"} StandingRole */
/** R15: how a line names each role. @typedef {{load_bearing: string, supporting: string}} StandingRoleWords */
/** R15: a bar, each axis the declared letter or null. @typedef {{capture: string | null, connection: string | null}} StandingBar */
/**
 * R15: one member's standing against the bar.
 * @typedef {Object} Standing
 * @property {StandingRole | null} role
 * @property {StandingBar} bar
 * @property {boolean | "not_asked" | "no_bar" | null} meets
 * @property {BarAxis[]} short
 * @property {string} line
 */

/* From ./calculations.mjs — R18: the calculations. */
/**
 * R18: a calculation's inputs, each name's SHA-256.
 * @typedef {{[name: string]: string}} CalculationInputs
 * @bound each value: 64 lowercase hex digits
 */
/**
 * R18: a `calculations:` row read back (`calculationsOf`); a value the writer could not have written reads null.
 * @typedef {Object} CalculationRow
 * @property {string | null} calc
 * @property {JsonMap | null} recipe
 * @property {CalculationInputs | null} inputs
 * @property {string | null} method_version
 * @property {JsonMap | null} results
 * @property {string | null} result_key 64 lowercase hex digits
 * @property {string | null} recompute one of `RECOMPUTE_STATUSES`
 * @property {string | null} disclosed
 */
/**
 * @typedef {Object} CalculationWritten
 * @property {string | null} calc
 * @property {Row | null} recipe
 * @property {CalculationInputs | null} inputs
 * @property {string | null} method_version
 * @property {Row | null} results
 * @property {string | null} result_key
 * @property {string | null} recompute
 * @property {string | null} disclosed
 */

/* From ./timeline.mjs — R20: the timeline. */
/**
 * R20: one timeline item read back, every value as written (`unexact`).
 * @typedef {{lane: JsonValue, ord: JsonValue, when: JsonValue, label: JsonValue, ref: JsonValue,
 *   source: JsonValue}} TimelineItem
 */
/** R20: the block read back, the lanes apart. @typedef {{they_did: TimelineItem[], we_did: TimelineItem[]}} Timeline */

/* From ./people.mjs — R21: the people and member ties. */
/**
 * R21: one `people:` row read back, each field a string or null.
 * @typedef {{person: string | null, places: string | null, basis: string | null, citation: string | null,
 *   words: string | null}} PersonRow
 */
/**
 * R21: one `member_ties:` row read back, each field a string or null.
 * @typedef {{row: string | null, signer: string | null, at: string | null, entity: string | null, kind: string | null,
 *   level: string | null, shown: string | null}} MemberTieRow
 */

/* From ./basisversion.mjs — R34: a member's basis version. */
/**
 * R34: what the document states for one member: whether it is recorded, and the version's name and identity (both null
 * when the project stated none, or when undetermined).
 * @typedef {{recorded: boolean, name: string | null, identity: string | null}} MemberBasisVersion
 */

/* From ./account.mjs — R23-R26: the account, bias applications, review comments and approvals. */
/**
 * R23: what a sentence cites, as read and written: `kind` one of `ACCOUNT_CITE_KINDS`, `ord` a leg's only.
 * @typedef {Object} Cite
 * @property {string | null} kind
 * @property {string | null} ref
 * @property {number | null} ord
 * @bound ord: whole number, zero or more
 */
/**
 * R23: an `account:` row as written and read back; a value outside its words is null.
 * @typedef {Object} AccountRow
 * @property {number | null} ord
 * @property {string | null} text
 * @property {Cite[]} cites
 * @property {string | null} kind one of `ACCOUNT_KINDS`
 * @property {string | null} bias_statement
 * @property {string | null} began_as one of `ACCOUNT_ORIGINS`
 * @property {string | null} draft null for a sentence that began with the member
 * @bound ord: whole number, zero or more
 */
/**
 * R24: a `bias_applications:` row as written and read back.
 * @typedef {Object} BiasApplicationRow
 * @property {string | null} finding
 * @property {number | null} ord a leg's only
 * @property {string | null} target one of `BIAS_APPLICATION_TARGETS`
 * @property {string | null} statement
 * @property {string | null} effect one of `BIAS_APPLICATION_EFFECTS`
 * @property {string | null} from a grade letter, for `grade_lowered` only
 * @property {string | null} to a grade letter, for `grade_lowered` only
 * @bound ord: whole number, zero or more
 */
/**
 * R25: a `review_comments:` row as written and read back.
 * @typedef {Object} ReviewCommentRow
 * @property {string | null} reviewer
 * @property {string | null} text
 * @property {string | null} at
 */
/**
 * R25: the comments and the count left out, read back.
 * @typedef {Object} ReviewComments
 * @property {ReviewCommentRow[]} comments
 * @property {number | null} left_out null when it is not a count
 * @bound left_out: whole number, zero or more
 */
/**
 * R26: the approval rule in force at signing.
 * @typedef {Object} ApprovalRule
 * @property {string[]} approvers each a non-empty sentence
 * @property {string | null} set_by
 * @property {string | null} set_at
 */
/**
 * R26: an `approvals:` row as written and read back.
 * @typedef {Object} ApprovalRow
 * @property {string | null} by
 * @property {string | null} at
 */
/**
 * R26: the rule and the approvals, read back.
 * @typedef {Object} Approvals
 * @property {ApprovalRule | null} rule null when none was in force
 * @property {ApprovalRow[]} approvals
 */

/* From ./outcomes.mjs — R29: the outcomes. */
/**
 * R29: an `outcomes:` row as written and read back; a value outside its words is null.
 * @typedef {Object} OutcomeRow
 * @property {string | null} outcome
 * @property {string | null} kind one of `OUTCOME_KINDS`
 * @property {string | null} text
 * @property {Cite[]} cites
 * @property {string | null} on
 * @property {string | null} carried_by
 * @property {string | null} carried_at
 */


export { CASE_DOCUMENT_FORMAT, CASE_DOCUMENT_FORMAT_V9, CASE_DOCUMENT_FORMAT_V7, CASE_DOCUMENT_FORMAT_V6, CASE_DOCUMENT_FORMAT_V5, CASE_DOCUMENT_FORMAT_V4, CASE_DOCUMENT_FORMAT_V3,
         CASE_DOCUMENT_FORMAT_V2, CASE_DOCUMENT_FORMAT_LEGACY, CASE_DOCUMENT_FORMATS_ACCEPTED,
         caseDocumentStatesMemberBlocks, caseDocumentRequiresDisclosures, caseDocumentRequiresV4Disclosures,
         caseDocumentRequiresTensionSection, caseDocumentRequiresMaterials, caseDocumentFormatFor } from "./formats.mjs";
export { caseDocumentBlocks, captureBlockLines, sourceBlockLines, sourceStatement, unnamedSourceStatement,
         withheldSourceStatement, sourceRowWithheld, WITHHELD_SOURCE_LABEL, WITHHELD_SOURCE_REASON,
         sourceRowsStanding, CAPTURE_FIELDS, ACKNOWLEDGEMENT_FIELDS, SOURCE_FIELDS, SOURCE_BASES,
         BLOCKS_PREDATE_SENTENCE, BLOCK_UNREADABLE_SENTENCE, NOT_RECORDED_STATED, fmSafe } from "./blocks.mjs";
export { caseTensionsOf, disclosedCandidates, TENSION_STATE_WORDS, TENSION_HIGHLIGHT_SENTENCE, TENSION_DEPTH_SENTENCE,
         TENSIONS_PREDATE_SENTENCE, TENSIONS_UNREADABLE_SENTENCE } from "./tensions.mjs";
export { WHAT_CHANGED_HEAD, WHAT_CHANGED_ORIGINS, whatChangedText, whatChangedBlockLines, whatChangedSectionLines,
         whatChangedOf, LENS_HEAD, LENS_STATEMENT_FIELDS, LENS_CITATION_FIELDS, LENS_KIND_WORDS, LENS_CLOSING_SENTENCES,
         lensClosingSentencesOf, LENS_NONE_SENTENCE, LENS_UNDETERMINED_SENTENCE, lensStatementKey, lensBlockLines, lensSectionLines, lensOf,
         editionStatementsOf } from "./edition.mjs";
export { WORDS, caseWordsOf } from "./words.mjs";
export { SENTENCES } from "./sentences.mjs";
export { WORKING_ON_KEY, NOTICE_REFERENCE_PATTERN, isNoticeReference, workingOnLines, workingOnOf } from "./reference.mjs";
export { METHOD_FIELDS, methodBlockLines, methodOf, MATERIAL_FIELDS, MATERIAL_TITLE_FIELD, MATERIAL_OBSCURED_FIELDS, MATERIAL_OBSCURED_MARKED_FIELD, MATERIAL_OBSCURED_KIND_FIELD,
         MATERIAL_OBSCURED_KINDS, MATERIAL_ATTESTATION_FIELDS, MATERIAL_ATTESTATION_SHA_FIELD, MATERIAL_KINDS,
         MATERIAL_RESTS_UNDER, ATTESTATION_BY_KINDS, ATTESTATION_LEVELS, ANONYMOUS_ATTESTATION_LEVELS,
         GROUP_ATTESTATION_SIGNATURE, materialsLines, materialAttestationLines, materialBlockLines, materialsOf, ACCEPTED_WORK_FIELDS, ACCEPTED_WORK_FLAG_FIELDS,
         PAIR_AXES, pairLine, pairOf, acceptedWorkBlockLines, acceptedWorkOf } from "./materials.mjs";
export { CASE_FILE_FORMAT, CASE_FILE_FORMAT_V4, CASE_FILE_FORMAT_V2, CASE_FILE_FORMAT_V1, CASE_FILE_FORMATS_ACCEPTED, CASE_FILE_MANIFEST_PATH, CASE_FILE_PROV_PATH,
         CASE_FILE_KINDS, CASE_FILE_V2_KINDS, CASE_FILE_V3_KINDS, CASE_FILE_ORIGINAL_KINDS, CASE_FILE_SINGLE_KINDS, CASE_FILE_OPTIONAL_SINGLE_KINDS, CASE_FILE_MANIFEST_FIELDS,
         CASE_FILE_KEY_FIELDS, CASE_FILE_PART_FIELDS, CASE_FILE_FILE_FIELDS, caseFilePath, caseFileEntryOf,
         caseFileFormatFor, refsOnSeveralRows, materialFileKey, casePartDigest, caseFileManifestCheck } from "./casefile.mjs";
export { GRADING_FACT_FIELDS, PASSAGE_FIELDS, gradingFactsLines, passagesLines, gradingFactsOf, passagesOf,
         extractedTextOf } from "./facts.mjs";
export { BAR_AXES, STANDING_ROLE_WORDS, standingOf } from "./standing.mjs";
export { CALCULATION_FIELDS, RECOMPUTE_STATUSES, calculationsLines, calculationsOf, PROV_NAMESPACE, provIds, provOf,
         calculationFileText } from "./calculations.mjs";
export { TIMELINE_FIELDS, TIMELINE_LANES, timelineLines, timelineOf } from "./timeline.mjs";
export { PEOPLE_FIELDS, MEMBER_TIE_FIELDS, peopleLines, memberTieLines, peopleOf, memberTiesOf } from "./people.mjs";
export { memberSubjectOf } from "./subject.mjs";
export { memberBasisVersionLines, memberBasisVersionOf } from "./basisversion.mjs";
export { ACCOUNT_FIELDS, ACCOUNT_KINDS, ACCOUNT_ORIGINS, ACCOUNT_CITE_KINDS, ACCOUNT_HEAD, accountBiasMark, accountLines,
         accountOf, accountSectionLines, BIAS_APPLICATION_FIELDS, BIAS_APPLICATION_TARGETS, BIAS_APPLICATION_EFFECTS,
         biasApplicationsLines, biasApplicationsOf, REVIEW_COMMENT_FIELDS, REVIEW_COMMENTS_LEFT_OUT_KEY, reviewCommentsLines,
         reviewCommentsOf, APPROVAL_RULE_KEY, APPROVAL_RULE_FIELDS, APPROVAL_FIELDS, approvalsLines, approvalsOf,
         approvalSubjectSha } from "./account.mjs";
export { OUTCOME_FIELDS, OUTCOME_KINDS, OUTCOMES_HEAD, OUTCOME_KIND_WORDS, outcomesLines, outcomesOf, outcomeCitesWords,
         outcomeWords, outcomesSectionLines } from "./outcomes.mjs";
export { COMPLETE_EDITION_HEADINGS, TIMELINE_HEADING, CALCULATIONS_HEADING, ACCOUNT_HEADING, REVIEW_COMMENTS_HEADING, APPROVALS_HEADING, OUTCOMES_HEADING, TIMELINE_LANE_WORDS, RECOMPUTE_WORDS, TWO_STRENGTHS_SENTENCE, GRADE_MEANINGS, PRODUCT_NAMES, editionProductOf,
         madeWithLine, CHECKER_READS, OBSCURED_WORDS, completeEditionOf } from "./complete.mjs";


/** MK-7 — THE ATTRIBUTION LEVELS (MEMBER-KNOWLEDGE-DESIGN.md §4, §4.6), MOST PROTECTIVE FIRST (R2).
 *  `group` is the floor every level shares (§4.3): every published case is the group's. `name`
 *  publishes the member's HANDLE — §4.6's reading of "to the member by name", which is a PROVISIONAL
 *  carried to Bob (the record holds no legal name and must not start to). The member id is never
 *  published at any level. */
/** @type {readonly string[]} */
export const ATTRIBUTION_LEVELS = Object.freeze(["group", "project", "cover", "name"]);

/* MK-7 — THE TWO RENDERINGS OF THE STATEMENTS, ONE SPELLING EACH (R2): written when op=publish authors a document
   reaching an observation, and spliced when the author's act lands on one authored and unsigned. The frontmatter
   run starts at `observation_attributions:` and ends at the next top-level key; the prose starts at
   `ATTRIBUTION_PROSE_HEAD` and ends before the next `## ` heading. A document reaching NO observation
   carries neither, so every other case document's bytes are exactly what they were. */
export const ATTRIBUTION_PROSE_HEAD = "## Whose Words These Are";
/* The rows a renderer writes: each object of an array; anything else writes none, so neither renderer throws. */
const rowsOf = objectsOrLists;
/** R2: the front matter run, `observation_attributions:` and its rows.
 *  @param {unknown} rows the attribution rows; each object of a list is a row, anything else writes none
 *  @returns {string[]} */
export function attributionFrontmatterLines(rows) {
  return ["observation_attributions:",
    ...rowsOf(rows).flatMap((r) => [
      /* K1315 (publication R60): an off-the-record capture's attesting member is keyed by the capture's SHA-256. */
      r.observation == null && r.capture != null ? `  - capture: ${r.capture}` : `  - observation: ${r.observation}`,
      `    level: ${r.level ?? "null"}`,
      `    shown: ${r.shown == null ? "null" : `"${fmSafe(r.shown)}"`}`,
      `    chosen_at_edition: ${r.chosen_at_edition ?? "null"}`])];
}
/* R33: the section is spelled in the words of the version `format` names (the format in force when none is given), so a
   prepared `/7` document re-authored later keeps its `/7` words and a `/8` one says "team". */
/** R2, R33: the prose run, `ATTRIBUTION_PROSE_HEAD` and a line for each row.
 *  @param {unknown} given the attribution rows, as `attributionFrontmatterLines` reads them
 *  @param {unknown} [format] the format whose words are spoken; absent is the format in force
 *  @returns {string[]} */
export function attributionBodyLines(given, format) {
  const rows = rowsOf(given);
  const words = wordsOfFormat(format);
  const { group, project, cover, name } = words.attributionSaid;
  /** @type {{readonly [level: string]: string}} each level's words (the four `attributionSaid` holds), read by the row's
   *  level as a member name */
  const said = { group, project, cover, name };
  return [ATTRIBUTION_PROSE_HEAD, "",
    `This case rests, directly or through another finding, on ${rows.length} firsthand observation`
    + `${rows.length === 1 ? "" : "s"} recorded by ${words.attributionMember}. What it shows of who SAID each one is `
    + "that member's own choice, made for this edition and never filled in for them (MEMBER-KNOWLEDGE-DESIGN.md "
    + "§4). An observation names no person in its own bytes; the words below are the whole of the attribution.",
    "",
    ...rows.map((r) => {
      /* the row's own members, its observation (or, when it names none, its capture) in its place */
      /** @type {[string, unknown][]} */
      const members = Object.entries(r);
      members.push(["observation", r.observation == null && r.capture != null ? r.capture : r.observation]);
      return Object.fromEntries(members);
    }).map((r) => !r.level
      ? SENTENCES.noLevel(r.observation, r.why)
      : `- **${r.observation}** — attributed to ${said[String(r.level)]}${r.shown == null ? " (this record names no "
        + "producing group, so none is printed)" : `: ${r.shown}`} — level \`${r.level}\`, chosen at edition `
        + `${r.chosen_at_edition}.`),
    ""];
}

/* R3 (publication R21's locators): the sections of a case document a module other than the one that authored it may
   re-author, each a front matter run and a prose run. Each locator takes the document's lines and answers the run's
   half-open line range `{f0, f1, b0, b1}`, or null when the document carries no such run (it was authored before the
   section existed, or `lines` is not an array of lines); `reauthorSection` then leaves the document as it is. */
/**
 * R3: a section's half-open line ranges, its front matter run `[f0, f1)` and its prose run `[b0, b1)`.
 * @typedef {{f0: number, f1: number, b0: number, b1: number}} SectionRange
 */
/** R3: a section's locator: the document's lines in, its runs out, or null. @typedef {(lines: unknown) => SectionRange | null} SectionLocator */
/** R3: the sections a later act re-authors, each by its locator.
 *  @typedef {{attribution: SectionLocator, acknowledgements: SectionLocator, attestations: SectionLocator}} Sections */
/** A locator over the document's lines, read as text; anything but a list, or a locate that throws, is null.
 *  @param {(lines: string[]) => SectionRange | null} locate
 *  @returns {SectionLocator} */
const located = (locate) => (lines) => {
  try { return isList(lines) ? locate(lines.map((l) => String(l))) : null; } catch { return null; }
};
/** The line at `i`. A hole (a sparse list's) throws, as reading its member did; the locator then answers null.
 *  @param {readonly string[]} lines
 *  @param {number} i
 *  @returns {string} */
const lineAt = (lines, i) => {
  const l = lines[i];
  if (l === undefined) throw new TypeError("no line at " + i);
  return l;
};
/** @type {Readonly<Sections>} */
export const SECTIONS = Object.freeze({
  /* MK-7: `observation_attributions:` to the next top-level key; `## Whose Words These Are` to the next `## `. */
  attribution: located((lines) => {
    const f0 = lines.indexOf("observation_attributions:");
    let f1 = f0 + 1;
    while (f0 >= 0 && f1 < lines.length && lineAt(lines, f1).startsWith("  ")) f1++;
    const b0 = lines.indexOf(ATTRIBUTION_PROSE_HEAD);
    let b1 = b0 + 1;
    while (b0 >= 0 && b1 < lines.length && !lineAt(lines, b1).startsWith("## ")) b1++;
    return f0 < 0 || b0 < 0 || b1 >= lines.length ? null : { f0, f1, b0, b1 };
  }),
  /* D-150 / REC-212: the statement's acknowledgement list — from `  statement_sha: ` to `completeness_excluded:`,
     and from `**Who else read this statement.**` to the blank line before `## What Was Searched`. R8's runs are never
     this one's: its `what_changed:` block has a `  statement_sha: ` line of its own, and its section holds a member's
     words, which may begin a line `**Who else read this statement.**`; lines inside either are skipped, so a document
     without them locates exactly as before. */
  acknowledgements: located((lines) => {
    /** @type {(head: string, inside: (l: string) => boolean) => [number, number]} */
    const runOf = (head, inside) => {
      const a = lines.indexOf(head);
      let b = a + 1;
      while (a >= 0 && b < lines.length && inside(lineAt(lines, b))) b++;
      return [a, b];
    };
    const runs = [runOf("what_changed:", (l) => l.startsWith("  ")),
                  runOf(WHAT_CHANGED_HEAD, (l) => !l.startsWith("## "))];
    /** @type {(i: number) => boolean} */
    const ours = (i) => runs.every(([a, b]) => a < 0 || i < a || i >= b);
    const f0 = lines.findIndex((l, i) => l.startsWith("  statement_sha: ") && ours(i));
    const f1 = lines.indexOf("completeness_excluded:");
    const b0 = lines.findIndex((l, i) => l.startsWith(SENTENCES.whoElse) && ours(i));
    const b1 = lines.indexOf("## What Was Searched");
    return f0 < 0 || f1 < f0 || b0 < 0 || b1 < b0 + 1 ? null : { f0, f1, b0, b1: b1 - 1 };
  }),
  /* K1317 (case-authoring R48, publication R60): the material attestations, re-authored when an attesting member
     chooses a level — from `material_attestations:` to the next top-level key, with no prose run. Its prose run is
     answered empty at the document's end (`b0 === b1 === lines.length`), so a splice with no body lines leaves every
     other line as it was. */
  attestations: located((lines) => {
    const f0 = lines.indexOf("material_attestations:") >= 0 ? lines.indexOf("material_attestations:")
      : lines.indexOf("material_attestations: []");
    let f1 = f0 + 1;
    while (f0 >= 0 && f1 < lines.length && lineAt(lines, f1).startsWith("  ")) f1++;
    return f0 < 0 ? null : { f0, f1, b0: lines.length, b1: lines.length };
  }),
});
/** R3: the names of `SECTIONS`. @type {readonly string[]} */
export const REAUTHORABLE_SECTIONS = Object.freeze(Object.keys(SECTIONS));

/* R4, R6: the citations a signed case document carries. A `/4`, `/5` or `/6` document carrying `case_citations` answers them
   as signed; every other document states that its citation versions are undetermined, never filled. */
export const CITATIONS_UNDETERMINED_SENTENCE = "version undetermined (signed before capture pins): this document was "
  + "signed before a case's citation edges were pinned to the capture they were made against, and it carries neither";
/**
 * R4, R6: a document's citations: signed, with the rows its `case_citations` carries, or undetermined, with the sentence.
 * @typedef {{state: "signed", rows: FrontList} | {state: "undetermined", rows: null, stated: string}} SignedCitations
 */
/** @param {unknown} text a case document's text; anything unreadable is undetermined
 *  @returns {SignedCitations} */
export function signedCitations(text) {
  try {
    const fm = parseFrontmatter(String(text || "")).data || {};
    if (caseDocumentRequiresV4Disclosures(fm) && Array.isArray(fm.case_citations))
      return { state: "signed", rows: fm.case_citations };
  } catch { /* an unreadable document signed nothing this module can read: undetermined, below */ }
  return { state: "undetermined", rows: null, stated: CITATIONS_UNDETERMINED_SENTENCE };
}

/* ===== D-431 — WHAT A FINDING "RESTS ON", NAMED ONCE, AND READ BY BOTH THE SERVING AND THE REFUSAL (R5) =====
   BIO_Publication_v0_1.md §3 rule 2, the second note (BOB #16, 2026-09-19): *"Rests on is the edge set the
   published graph already uses to decide it may serve an edge, named by the builder from the code and proved
   identical at both sites."* NAMED FROM THE CODE: the published graph is written by `publishEdges` from the
   edges `op=ratify` reads out of the RATIFIED BYTES, and it SERVES an edge only when the edge is of the
   `serve` class and its target is itself published. The `serve` class is every `references[]` entry (its
   `rel` as the kind, `cites` when none is authored); the two division disclosures are NAME-ONLY by kind and
   are never served. So a finding RESTS ON exactly the targets of its `serve`-class edges.
   This one function IS that edge set: `ratification` builds the graph it hands `publishEdges` from it, and
   `publication`'s `ratifiedFindingsRestingOn` asks it of each pinned finding's bytes — one function, two readers,
   so the refusal and the serving cannot come to read different quantities. A second spelling of this list
   anywhere is the defect it exists to prevent. */
/**
 * R5: an edge a finding's front matter states: its target, its kind, and whether the published graph serves it
 * (`serve`) or names it only (`name`).
 * @typedef {{to: string, kind: string, disclosure: "serve" | "name"}} GraphEdge
 */
/** @type {(to: string, kind: string, disclosure: "serve" | "name") => GraphEdge} */
const edge = (to, kind, disclosure) => ({ to, kind, disclosure });
/** @param {unknown} fm a finding's front matter; anything but an object states no edge
 *  @returns {GraphEdge[]} */
export function publishedGraphEdges(fm) {
  try {
    /** @type {Row} */
    const d = isObject(fm) ? fm : {};
    const refs = isList(d.references) ? d.references : [];
    return [
      ...refs.flatMap((r) => {
        if (!isObject(r)) return [];
        const to = r.target;
        if (typeof to !== "string") return [];
        const rel = r.rel;
        return [edge(to, typeof rel === "string" && rel ? rel : "cites", "serve")];
      }),
      ...(typeof d.division_parent === "string" && d.division_parent !== "null"
        ? [edge(d.division_parent, "division_parent", "name")] : []),
      ...(isList(d.division_siblings) ? d.division_siblings : [])
        .flatMap((s) => (typeof s === "string" && s ? [edge(s, "division_sibling", "name")] : [])),
    ];
  } catch {
    return [];
  }
}
