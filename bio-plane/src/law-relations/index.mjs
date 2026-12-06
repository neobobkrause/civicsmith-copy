/* law-relations — how one held standard bears on another, as members record it from the text: law relations, court
 * links and treatment rows held as data, the reads over them, the citation resolver and the connection owner's read
 * (requirements: `build/requirements/law-relations.md`, R1–R20; D192, D134; K1443, K1446, K1449, K1486; K1961).
 *
 * Split from `standards` by copy, with no change of meaning (K617, K1961): this file is `standards/law.mjs` as it
 * stood, over a host contract (R13) in place of `standards`' private reads. It holds no standard: what it knows of one
 * is what the host answers (`row`, `texts`, `readable`, `idsAtKey`, `idsOfKind`, `idsCovering`, …), and it never reads
 * or writes a `standards` table. The host is `standards`, a later module (P4): this module imports nothing of it.
 *
 * Everything here is a member's act or a read (R14, K1443): a relation, link or treatment is recorded only by a named
 * member, with the passage that makes it and the member's reason, and never edited or deleted (R15): it is withdrawn,
 * kept with who, when and why. A machine's suggestion of one is a proposal, stored apart, which moves no answer until a
 * member records the row naming it. Temporal and referential relations are two closed sets, never mixed in one list
 * or read (R1). Rows are keyed by ids of their own (`lrel-`, `clink-`, `ctreat-`, `lprop-` and 24 hex characters),
 * not record ids: they are rows of this module's tables, not record documents. A relation, link or treatment is
 * answered only to a viewer who may read its passage and both of its ends (R19). Nothing judges a law's merit (R18).
 *
 * REACHED as `new LawRecords(host)`; `standards` constructs it over its reads and delegates its law services to it. */
import { isMachineIdentity } from "../record-grammar/actors.mjs";
import { sha256HexSync, BASIS_GRADES } from "../record-grammar/index.mjs";
import { proposalLabel } from "../record-grammar/labels.mjs";
import { BOUNDS, LOWEST_GRADE, derivedId, isRecordId } from "../connection-grammar/index.mjs";
import { validAt } from "../civil-time/index.mjs";
import { LAW_RELATIONS_CHECKS, refusal } from "./checks.mjs";
import { LAW_SCHEMA, LAW_TABLES, migrateLaw } from "./schema.mjs";
import { word, localize } from "../setup-words/index.mjs";
/** @import { SqlValue } from "../record-core/index.mjs" */
/** @import { Reason, Refusal, Undetermined } from "../civil-time/kinds.mjs" */
/** @import { ProposalState } from "../record-grammar/labels.mjs" */
/** @import { LawRefusal } from "./checks.mjs" */

/* ---- the kinds this module accepts and hands back ---- */

/**
 * A plain object a caller hands an act or a read: its fields are checked here, each where it is read.
 * @typedef {{readonly [key: string]: unknown}} Fields
 */
/**
 * Who reads: the member the host names (membership's viewer), or none for an internal caller (R19).
 * @typedef {unknown} Viewer
 */
/**
 * A row of the host's storage as SQL answers it, read only where this module decodes its own tables (R15).
 * @typedef {{readonly [column: string]: SqlValue}} StoreRow
 */
/**
 * The host's SQL handle, the part this module uses: `exec` runs one statement with its bindings and answers its rows
 * (R13, R16).
 * @typedef {{readonly exec: (query: string, ...bindings: SqlValue[]) => Iterable<StoreRow, undefined, undefined>}} LawSql
 */
/**
 * What `record-core` answers a table declaration: `ok: true`, or its refusal naming the table and who holds it (R15).
 * @typedef {Object} DeclareAnswer
 * @property {boolean} ok
 * @property {string} [code]
 * @property {string} [reason]
 * @property {string | null} [table]
 * @property {string} [declaredBy]
 */
/**
 * The host's `record`: `record-core`'s services, the two this module calls (R13, R15): `transact` runs `fn` as one
 * transaction.
 * @typedef {{readonly transact: <T>(fn: () => T) => T,
 *   readonly declareTable: (module: string, tables: LawTableDeclaration[]) => DeclareAnswer}} LawRecordServices
 */
/**
 * One table as this module declares it to `record-core` (R15): `LAW_TABLES`' entry with its own copy of the keys.
 * @typedef {Object} LawTableDeclaration
 * @property {string} name
 * @property {string[]} keys
 * @property {"clear"} purge
 * @property {"none"} expunge
 * @property {"admin-only"} export
 * @property {"group"} sight
 * @property {"stored"} derive
 * @property {true} version_chain
 */
/**
 * The host's `membership`: whether a viewer may see a bundle (R11, R19).
 * @typedef {{readonly inSight: (bundleId: string, viewer: Viewer) => boolean}} LawMembership
 */
/**
 * A content row as the host's `content` answers it, the parts this module reads (R2, R4).
 * @typedef {Object} ContentRowView
 * @property {string} bundle_id
 * @property {string} capture_sha
 * @property {string} extent_kind
 * @property {unknown} extent
 */
/**
 * The host's `content()`: `content`'s services, the two this module reads (R2, R4).
 * @typedef {{readonly contentRow: (contentId: string) => ContentRowView | null | undefined,
 *   readonly passageText: (contentId: string) => unknown}} LawContent
 */
/**
 * A standard's row as the host answers it (R13), or null for none.
 * @typedef {Object} StandardRow
 * @property {string} kind
 * @property {string | null} [portion_path]
 * @property {string | null} [instrument]
 * @property {string | null} [period_from]
 * @property {string | null} [period_to]
 */
/**
 * A standard's stated period, as the host's `periodOf` reads it (R7).
 * @typedef {Object} Period
 * @property {string | null} [from]
 * @property {string | null} [to]
 */
/**
 * The host's in-force answer (`standards` R20), the parts this module reads and hands on (R7).
 * @typedef {Object} InForce
 * @property {boolean} [ok]
 * @property {string} [state]
 * @property {string | null} [why]
 */
/**
 * An event's day, as the host's `eventDay` and `eventWhen` answer it (R7).
 * @typedef {Object} EventDay
 * @property {string | null} [day]
 */
/**
 * A grade and why, as `weakestCeiling` answers it (R12) and the host's `gradeOf` hands it on.
 * @typedef {Object} Ceiling
 * @property {string} grade
 * @property {string | null} why
 */
/**
 * A court citation as `id-spaces` reads it (its R27), through the host's `recognise` (R4).
 * @typedef {Object} CitationRead
 * @property {number} volume
 * @property {string} reporter
 * @property {number} page
 * @property {number} start
 * @property {number} end
 */
/**
 * The host's `recognise`: the court citations a text states (R4).
 * @typedef {Object} Recognised
 * @property {CitationRead[]} [citations]
 */
/**
 * A match the keyed lookup's service named, as `acquisition.citationLookup` answers it (R4).
 * @typedef {Object} LookupMatch
 * @property {string | null} [case_name]
 * @property {string | null} [court]
 * @property {string | null} [date]
 * @property {string | null} [address]
 * @property {string} [basis]
 */
/**
 * A citation the keyed lookup's service found, as `acquisition.citationLookup` answers it (R4).
 * @typedef {Object} LookupCitation
 * @property {string | null} [citation]
 * @property {LookupMatch[]} [matches]
 * @property {boolean} [verified]
 */
/**
 * The host's `citationLookup` answer: the service's citations, or why there are none (R4).
 * @typedef {Object} LookupAnswer
 * @property {boolean} ok
 * @property {string} [reason]
 * @property {string | null} [service]
 * @property {LookupCitation[]} [citations]
 * @property {string} [label]
 */
/**
 * A refusal the host mints and this module hands back as the host gives it ("the host's" in the requirements).
 * @typedef {{readonly ok: false, readonly reason: string} & Fields} HostRefusal
 */
/**
 * R13: the reads `standards` passes at construction, every one required. Each is only read here, so each is
 * `readonly`; `when` is the clock, an instant to the second.
 * @typedef {{
 *   readonly sql: LawSql,
 *   readonly record: LawRecordServices,
 *   readonly membership: LawMembership,
 *   readonly rows: (query: string, ...bindings: SqlValue[]) => StoreRow[],
 *   readonly one: (query: string, ...bindings: SqlValue[]) => StoreRow | null | undefined,
 *   readonly row: (id: string) => StandardRow | null | undefined,
 *   readonly texts: (id: string) => readonly string[],
 *   readonly readable: (id: string, viewer: Viewer) => boolean,
 *   readonly content: () => LawContent,
 *   readonly when: () => string,
 *   readonly nonce: () => string,
 *   readonly inForceAt: (args: {standard: string, date: string, viewer: Viewer}) => InForce | null | undefined,
 *   readonly periodOf: (row: StandardRow | null | undefined) => Period,
 *   readonly eventDay: (event: string, edge: string | null, viewer: Viewer) => EventDay,
 *   readonly eventWhen: (event: string, viewer: Viewer) => EventDay | null | undefined,
 *   readonly gradeOf: (ids: readonly string[]) => Ceiling,
 *   readonly zone: () => string,
 *   readonly recognise: (text: string) => Recognised,
 *   readonly citationLookup: (args: {text: string, viewer: Viewer}) => Promise<LookupAnswer | null | undefined>,
 *   readonly idsAtKey: (key: string, portion: string | null) => readonly string[],
 *   readonly idsOfKind: (kind: string, limit: number) => readonly string[],
 *   readonly idsCovering: (day: string) => readonly string[],
 *   readonly noSuchStandard: (id: string | null, extra: {id: string | null, end: string}) => HostRefusal,
 *   readonly portionUnknown: (end: string, standard: string, portion: string) => HostRefusal,
 *   readonly refuseNoId: (op: string) => HostRefusal,
 *   readonly refuseDateInvalid: (date: unknown) => HostRefusal,
 *   readonly refuseFieldUnknown: (args: Fields, keys: readonly string[]) => HostRefusal | null | undefined,
 *   readonly refuseReason: (fault: string) => HostRefusal,
 *   readonly refuseNoSuchProposal: (id: string) => HostRefusal,
 *   readonly refuseProposalAdopted: (id: string, adoptedAs: string) => HostRefusal,
 *   readonly refuseProposerUnnamed: () => HostRefusal,
 *   readonly refuseWhyInvalid: () => HostRefusal
 * }} LawHost
 */

/* ---- this module's own rows, as its tables hold them (R15; `schema.mjs`) ---- */

/**
 * A `law_relations` row (R2, R9, R10).
 * @storedrows law_relations
 * @typedef {Object} RelationRow
 * @property {string} relation_id
 * @property {string} type
 * @property {string} class
 * @property {string} from_standard
 * @property {string | null} from_portion
 * @property {string} to_standard
 * @property {string | null} to_portion
 * @property {string} citation
 * @property {string | null} effective_date
 * @property {string | null} effective_event
 * @property {string | null} effective_edge
 * @property {string | null} proposal_id
 * @property {string} reason
 * @property {string} author
 * @property {string} at
 * @property {string | null} edition
 */
/**
 * A `court_links` row (R5, R8).
 * @storedrows court_links
 * @typedef {Object} LinkRow
 * @property {string} link_id
 * @property {string} type
 * @property {string} from_standard
 * @property {string} to_standard
 * @property {string | null} to_portion
 * @property {string} citation
 * @property {string | null} proposal_id
 * @property {string} reason
 * @property {string} author
 * @property {string} at
 */
/**
 * A `court_treatments` row (R6).
 * @storedrows court_treatments
 * @typedef {Object} TreatmentRow
 * @property {string} treatment_id
 * @property {string} decision
 * @property {string} treatment
 * @property {string} by_decision
 * @property {string} citation
 * @property {string | null} proposal_id
 * @property {string} reason
 * @property {string} author
 * @property {string} at
 */
/**
 * A `law_withdrawals` row (R2, R15).
 * @storedrows law_withdrawals
 * @typedef {Object} WithdrawalRow
 * @property {string} item_id
 * @property {string} reason
 * @property {string} withdrawn_by
 * @property {string} withdrawn_at
 */
/**
 * A `law_proposals` row (R2, R20).
 * @storedrows law_proposals
 * @typedef {Object} ProposalRow
 * @property {string} proposal_id
 * @property {string} what
 * @property {string} fields_json
 * @property {string} why
 * @property {string} proposed_by
 * @property {string} proposed_at
 */

/* ---- what the services hand back ---- */

/**
 * An end as recorded: a standard id and the portion, or null for the whole standard.
 * @typedef {Object} LawEnd
 * @property {string} standard
 * @property {string | null} portion
 */
/**
 * A temporal relation's effective date, or its enactment event and edge, as answered (R2, R3).
 * @typedef {{date: string | null} | {event: string, edge: string | null}} EffectiveAnswer
 */
/**
 * A withdrawal: who, when and why (R2, R15).
 * @typedef {Object} Withdrawn
 * @property {string} by
 * @property {string} at
 * @property {string} reason
 */
/**
 * A law relation, as R2 answers it; `direction` where `lawRelationsOf` reads it (R11).
 * @typedef {Object} RelationAnswer
 * @property {string} id
 * @property {string} type
 * @property {string} class
 * @property {LawEnd} from
 * @property {LawEnd} to
 * @property {string} citation
 * @property {EffectiveAnswer | null} effective
 * @property {string | null} [edition] only on an `incorporates` relation (R9)
 * @property {string} reason
 * @property {string} by
 * @property {string} at
 * @property {string | null} proposal
 * @property {Withdrawn | null} withdrawn
 * @property {"out" | "in"} [direction]
 */
/**
 * A court link, as R5 answers it.
 * @typedef {Object} LinkAnswer
 * @property {string} id
 * @property {string} type
 * @property {{standard: string}} from
 * @property {LawEnd} to
 * @property {string} citation
 * @property {string} reason
 * @property {string} by
 * @property {string} at
 * @property {string | null} proposal
 * @property {Withdrawn | null} withdrawn
 */
/**
 * A treatment row, as R6 answers it; `effective` where `stillStanding` reads it (R20).
 * @typedef {Object} TreatmentAnswer
 * @property {string} id
 * @property {string} decision
 * @property {string} treatment
 * @property {string} by_decision
 * @property {string} citation
 * @property {string} reason
 * @property {string} by
 * @property {string} at
 * @property {string | null} proposal
 * @property {Withdrawn | null} withdrawn
 * @property {string | null} [effective]
 */
/**
 * The proposal a member's act adopted, and the fields it took from it (R20).
 * @typedef {Object} Adopted
 * @property {string} proposal
 * @property {string[]} from_proposal
 */
/**
 * R2: a recorded relation.
 * @typedef {{ok: true, relation: RelationAnswer, adopted?: Adopted}} Related
 */
/**
 * R5: a recorded court link.
 * @typedef {{ok: true, link: LinkAnswer, adopted?: Adopted}} Linked
 */
/**
 * R6: a recorded treatment.
 * @typedef {{ok: true, treatment: TreatmentAnswer, adopted?: Adopted}} Treated
 */
/**
 * R1, R11: the relations a standard is an end of, temporal and referential in two lists.
 * @typedef {Object} RelationsOf
 * @property {true} ok
 * @property {string} standard
 * @property {RelationAnswer[]} temporal
 * @property {RelationAnswer[]} referential
 * @property {boolean} truncated
 * @property {string} says
 */
/**
 * R2, R20: a withdrawal recorded, or the one already held (`already`).
 * @typedef {Object} WithdrawAnswer
 * @property {true} ok
 * @property {true} [already]
 * @property {string} relation
 * @property {Withdrawn} withdrawn
 * @property {string} [says]
 */
/**
 * R2, R20: a proposal stored apart, labelled through record-grammar's `law_relation` subject.
 * @typedef {Object} ProposalAnswer
 * @property {string} id
 * @property {string} what
 * @property {Fields} fields
 * @property {string} why
 * @property {string} at
 * @property {string | null} by
 * @property {ProposalState} state
 * @property {boolean} machine_work
 * @property {string} label
 * @property {null} adopted_as
 */
/**
 * R2, R20: what `lawPropose` answers.
 * @typedef {{ok: true, proposal: ProposalAnswer, recorded: false, says: string}} Proposed
 */
/**
 * R6, R20: whether a decision still stood on a date.
 * @typedef {Object} Standing
 * @property {true} ok
 * @property {string} decision
 * @property {string} date
 * @property {TreatmentAnswer[]} treatments
 * @property {"standing" | "not_standing" | "undetermined"} state
 * @property {string[]} by
 * @property {string} why
 */
/**
 * R3: one address a provision has been held under, and the relation that moved it.
 * @typedef {Object} Address
 * @property {string} standard
 * @property {string | null} key
 * @property {string | null} portion
 * @property {{relation: string, type: string, effective: EffectiveAnswer}} via
 * @property {number} depth
 */
/**
 * R3: every key and portion a provision has been held under.
 * @typedef {Object} Addresses
 * @property {true} ok
 * @property {string} key
 * @property {string | null} portion
 * @property {string[]} [held_under]
 * @property {Address[]} addresses
 * @property {boolean} truncated
 * @property {string} [why]
 */
/**
 * R4: a court citation as read: its volume, reporter and page.
 * @typedef {Object} CourtCitation
 * @property {number} volume
 * @property {string} reporter
 * @property {number} page
 */
/**
 * R4: a held capture that states the citation, with its extent and where in the passage.
 * @typedef {Object} StatedIn
 * @property {string} standard
 * @property {string} content_id
 * @property {string} capture_sha
 * @property {string} bundle_id
 * @property {Fields & {kind: string}} extent
 * @property {{start: number, end: number}} at
 */
/**
 * R4: the keyed lookup's part of the answer: switched off (`on: false`, with why) or the service's matches, never
 * verified.
 * @typedef {Object} LookupPart
 * @property {boolean} on
 * @property {string | null} [reason]
 * @property {string} [says]
 * @property {string | null} [service]
 * @property {LookupCitation[]} [citations]
 * @property {false} [verified]
 * @property {string} [label]
 */
/**
 * R4: what `resolveCourtCitation` answers.
 * @typedef {Object} CitationResolved
 * @property {true} ok
 * @property {CourtCitation | null} citation
 * @property {unknown} as_given the citation as given, a text cut to 400 characters
 * @property {"verified" | "not verified"} state
 * @property {boolean} verified
 * @property {StatedIn[]} held
 * @property {string} why
 * @property {LookupPart | null} lookup
 */
/**
 * R7: a connection item's validity: its period, to the day, in the host's zone.
 * @typedef {Object} ItemValidity
 * @property {string | null} from
 * @property {string | null} to
 * @property {"day"} precision
 * @property {string} zone
 */
/**
 * R7: an item's grade: its assertion's and each end's (`connection-grammar`'s shape).
 * @typedef {Object} ItemGrade
 * @property {string} assertion
 * @property {string[]} ends
 */
/**
 * R7: why an item's validity at the date asked is undetermined (`civil-time.validAt`'s why).
 * @typedef {Object} UndeterminedWhy
 * @property {string | Reason} why
 */
/**
 * R7: a connection item this module owns: a relation or link (evidentiary), or "in force at an event's date" (derived).
 * @typedef {Object} ConnectionItem
 * @property {string} id
 * @property {string} from
 * @property {string} to
 * @property {string} kind
 * @property {string} owner
 * @property {ItemValidity} valid
 * @property {{source: string, content_id: string}[]} evidence
 * @property {ItemGrade} grade
 * @property {string | null} grade_why
 * @property {{method: string, inputs: string[], as_of: string} | null} derived
 * @property {{state: string | undefined, why: string | null | undefined}} [in_force]
 * @property {string} [from_portion]
 * @property {string} [to_portion]
 * @property {UndeterminedWhy} [undetermined]
 */
/**
 * R7: what `neighbours` answers: a page of items, a hub named and never expanded, or a refused read.
 * @typedef {Object} NeighboursPage
 * @property {ConnectionItem[]} [items]
 * @property {{set_size: number, why: string}} [hub]
 * @property {{after: string}} [next]
 * @property {true} [truncated]
 * @property {"VIEWER_MISSING"} [refused]
 * @property {string} [why]
 */
/**
 * A list a caller hands, its elements checked where read.
 * @typedef {readonly unknown[]} List
 */
/**
 * R7: what an evidentiary item is made from: a relation's or link's row, its effective date or enactment event's day.
 * @typedef {Object} ItemArgs
 * @property {string} id
 * @property {string} kind
 * @property {string} from
 * @property {string} to
 * @property {string} citation
 * @property {EventDay | string | null} effective
 * @property {string} [from_portion]
 * @property {string} [to_portion]
 */
/**
 * R2, R9: a relation's fields as checked, ready to record.
 * @typedef {Object} RelateFields
 * @property {string} type
 * @property {"temporal" | "referential"} cls
 * @property {LawEnd} from
 * @property {LawEnd} to
 * @property {string} citation
 * @property {Effective | null} effective
 * @property {string | null} edition
 * @property {string} reason
 */
/**
 * R2: an effective date or enactment event as checked: a day, or an event's id and edge.
 * @typedef {{date: string, event: null, edge: null} | {date: null, event: string, edge: "start" | "end"}} Effective
 */

export { LAW_RELATIONS_CHECKS } from "./checks.mjs";
export { LAW_SCHEMA, LAW_TABLES, migrateLaw };

/** The module name its tables are declared under (R15). */
export const MODULE = "law-relations";

/** R1, R9: the two closed sets of relation types, kept apart.
 *  @type {Readonly<{temporal: readonly string[], referential: readonly string[]}>} */
export const LAW_RELATIONS = Object.freeze({
  temporal: Object.freeze(["amends", "repeals", "renumbers", "recodifies"]),
  referential: Object.freeze(["refers_to", "defines", "excepts", "implements", "incorporates"]),
});
/** R5, R8: the court links; R6: the treatments, and those that end a decision's standing. @type {readonly string[]} */
export const COURT_LINKS = Object.freeze(["interprets", "applies", "holds_invalid", "requires"]);
/** @type {readonly string[]} */
export const TREATMENTS = Object.freeze(["reversed", "vacated", "depublished", "overruled", "affirmed"]);
const ENDING = Object.freeze(["reversed", "vacated", "depublished", "overruled"]);
/** R3: the temporal relations that move a provision to another address. */
const MOVES = Object.freeze(["renumbers", "recodifies"]);
/** R5, R8, R20: the kinds a court link ends at. @type {readonly string[]} */
export const LINK_TARGET_KINDS = Object.freeze(["statute", "regulation", "ordinance", "policy"]);
/** R9: an incorporated edition's bound, in characters (as `standards` R39 writes an edition). */
export const EDITION_MAX = 50;

/** @type {Readonly<{[type: string]: string}>} */
const WORDS = Object.freeze({
  amends: "amends", repeals: "repeals", renumbers: "renumbers", recodifies: "recodifies",
  refers_to: "refers to", defines: word("label.connectionkinds.law_defines"), excepts: word("label.connectionkinds.law_excepts"), implements: "implements",
  incorporates: "incorporates",
  interprets: "interprets", applies: "applies", holds_invalid: "holds invalid", requires: "requires",
});

/** R7: a connection kind this module owns: its name, its members' word and its class.
 *  @typedef {{readonly kind: string, readonly word: string | undefined, readonly class: string}} ConnectionKind */
/** R7: the connection kinds this module owns, each with its members' word (K1486). Names of their own, because
 *  `events` holds `amends` (KIND_TAKEN; K1521).
 *  @type {readonly ConnectionKind[]} */
export const CONNECTION_KINDS = Object.freeze([
  ...LAW_RELATIONS.temporal.map((t) => ({ kind: `law_${t}`, word: WORDS[t], class: "evidentiary" })),
  ...LAW_RELATIONS.referential.map((t) => ({ kind: `law_${t}`, word: WORDS[t], class: "evidentiary" })),
  ...COURT_LINKS.map((t) => ({ kind: `court_${t}`, word: WORDS[t], class: "evidentiary" })),
  { kind: "in_force_at_event", word: word("label.connectionkinds.in_force_at_event"), class: "derived" },
].map((k) => Object.freeze(k)));
/** R7: the owner name `standards` registers these kinds under, unchanged by the split. */
export const CONNECTION_OWNER = "standards";
/** R7: the method a derived "in force at an event's date" item names: `standards` R20's read, through the host. */
export const IN_FORCE_METHOD = "standards.inForceAt (R20): civil-time.validAt over the version's period at the event's date";

/** R13: the reads the host supplies at construction, every one required. @type {readonly (keyof LawHost)[]} */
export const HOST_READS = Object.freeze([
  "sql", "record", "membership", "rows", "one", "row", "texts", "readable", "content", "when", "nonce",
  "inForceAt", "periodOf", "eventDay", "eventWhen", "gradeOf", "zone", "recognise", "citationLookup",
  "idsAtKey", "idsOfKind", "idsCovering",
  "noSuchStandard", "portionUnknown", "refuseNoId", "refuseDateInvalid", "refuseFieldUnknown", "refuseReason",
  "refuseNoSuchProposal", "refuseProposalAdopted", "refuseProposerUnnamed", "refuseWhyInvalid",
]);

const REASON_MAX = 2000, WHY_MAX = 240, SCAN_MAX = 2000;
const RELATE_KEYS = Object.freeze(["type", "from", "to", "citation", "effective", "edition", "reason", "author", "viewer",
                                   "proposal"]);
const LINK_KEYS = Object.freeze(["type", "from", "to", "citation", "reason", "author", "viewer", "proposal"]);
const TREAT_KEYS = Object.freeze(["decision", "treatment", "by_decision", "citation", "reason", "author", "viewer", "proposal"]);
/** @type {Readonly<{[what: string]: readonly string[]}>} */
const PROPOSAL_FIELDS = Object.freeze({ relation: RELATE_KEYS, link: LINK_KEYS, treatment: TREAT_KEYS });

/** @param {unknown} v @returns {string} */
const str = (v) => (typeof v === "string" ? v.trim() : "");
/** @param {unknown} v @returns {v is Fields} */
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
/** @param {unknown} v @returns {v is List} */
const isList = (v) => Array.isArray(v);
/** @param {unknown} v @returns {boolean} */
const isDay = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)
  && new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v;
/* JSON.parse reads its argument as text, so `String(s)` is the text it reads. */
/** @param {unknown} s @returns {unknown} */
const safeJson = (s) => { try { return s == null ? null : JSON.parse(String(s)); } catch { return null; } };
/* A list of strings holds `v`: `includes`, for a value of any kind. */
/** @param {readonly string[]} list @param {unknown} v @returns {boolean} */
const isIn = (list, v) => typeof v === "string" && list.includes(v);
/** @param {string} g */
const rankOf = (g) => BASIS_GRADES.indexOf(g);
/* connection-grammar's lowest grade: the last of BASIS_GRADES, a letter */
const lowest = String(LOWEST_GRADE);
/* The weaker of two grade letters (BASIS_GRADES is strongest first). */
/** @param {string} a @param {string} b */
const weaker = (a, b) => (rankOf(a) >= rankOf(b) ? a : b);

/* The reason, as R2, R5 and R6 ask it (DEC-88): a string with something in it, at most 2,000 characters. */
/** @param {unknown} r @returns {string | null} */
const reasonFault = (r) => (typeof r !== "string" || !r.trim() ? word("law-relations.carries_reason") : [...r].length > REASON_MAX
  ? word("law-relations.carries_reason_characters", { reason_max: String(REASON_MAX) }) : null);

/**
 * The rows one statement reads back from `table`, one of this module's own tables (R15), each as stored, through the
 * host's `rows`: its reader decodes them (R2). `table` names the table the statement reads.
 * @carriestable
 * @param {string} table @param {LawHost} host @param {string} query @param {...SqlValue} bindings
 * @returns {unknown[]}
 */
function storedRows(table, host, query, ...bindings) { return host.rows(query, ...bindings); }
/**
 * The row one statement reads back from `table`, one of this module's own tables (R15), as stored, through the host's
 * `one`, or what `one` answers for none.
 * @carriestable
 * @param {string} table @param {LawHost} host @param {string} query @param {...SqlValue} bindings
 * @returns {unknown}
 */
function storedRow(table, host, query, ...bindings) { return host.one(query, ...bindings); }

/* ---- the refusals several acts answer, each minted at one site (DEC-49) ---- */

/** R14, R21: null for a named member; else MACHINE_CANNOT_RELATE through its row, exactly as `lawRelate` answers it. A
 *  host answering the same code (`standards` R40, R43) mints it here, never from the row itself.
 *  @param {unknown} author @returns {LawRefusal | null} */
export function machineRelate(author) {
  /* DEC-49 REGION is-law-member */
  if (str(author) && !isMachineIdentity(str(author))) return null;
  return refusal("MACHINE_CANNOT_RELATE", "recording a law relation, court link or treatment is a named member's act; a "
                 + "machine proposes one (lawPropose). Nothing was written.");
  /* END DEC-49 REGION is-law-member */
}

/** @param {unknown} type @param {readonly string[]} allowed @returns {LawRefusal} */
function refuseRelationUnknown(type, allowed) {
  /* DEC-49 REGION is-law-relation-type */
  return refusal("LAW_RELATION_UNKNOWN", `the types this act records are ${allowed.join(", ")}. Nothing was written.`,
                 { type: typeof type === "string" ? type.slice(0, 40) : null, types: [...allowed] });
  /* END DEC-49 REGION is-law-relation-type */
}

/** R2, R21: LAW_RELATION_NO_CITATION through its row, naming the standard whose text the citation must be among, exactly
 *  as `lawRelate` answers it; the one site that mints it (a host answering the code mints it here).
 *  @param {string} of @param {unknown} citation @returns {LawRefusal} */
export function refuseNoCitation(of, citation) {
  /* DEC-49 REGION is-law-relation-cited */
  return refusal("LAW_RELATION_NO_CITATION", `the citation is a content id among the text of ${of}, the passage that makes `
                 + "this row, which you may read. Nothing was written.",
                 { standard: of, citation: typeof citation === "string" ? citation.slice(0, 80) : null });
  /* END DEC-49 REGION is-law-relation-cited */
}

/** @param {string} end @param {string} standard @param {string} kind @returns {LawRefusal} */
function refuseNotCourt(end, standard, kind) {
  /* DEC-49 REGION is-court-standard */
  return refusal("NOT_A_COURT_STANDARD", `${standard} is a ${kind} standard, not a court decision or order. Nothing was `
                 + "written.", { end, standard, kind });
  /* END DEC-49 REGION is-court-standard */
}

/** @param {string} standard @param {string | null} portion @param {string} detail @returns {LawRefusal} */
function refuseSelf(standard, portion, detail) {
  /* DEC-49 REGION is-relation-two-ends */
  return refusal("LAW_RELATION_SELF", detail, { standard, portion });
  /* END DEC-49 REGION is-relation-two-ends */
}

/* An end as given: a standard id, or `{standard, portion?}`. */
/** @param {unknown} v @returns {LawEnd} */
function endOf(v) {
  if (typeof v === "string") return { standard: v.trim(), portion: null };
  if (isObj(v)) return { standard: str(v.standard), portion: v.portion == null || v.portion === "" ? null : String(v.portion) };
  return { standard: "", portion: null };
}

/* R2: a temporal relation's effective date or enactment event: `YYYY-MM-DD`, `{date}` or `{event, edge}`. An event is
   checked for form only here; whether it exists and has a `when` is the host's `eventDay`. */
/** @param {unknown} v @returns {Effective | null} */
function effectiveOf(v) {
  if (typeof v === "string" && isDay(v)) return { date: v, event: null, edge: null };
  if (isObj(v) && typeof v.date === "string" && isDay(v.date) && v.event == null) return { date: v.date, event: null, edge: null };
  if (isObj(v) && v.date == null && typeof v.event === "string" && /^EVT-/.test(v.event) && isRecordId(v.event)
      && (v.edge === "start" || v.edge === "end")) return { date: null, event: v.event, edge: v.edge };
  return null;
}

export class LawRecords {
  /** R13: `host`, the reads `standards` passes. Every read is required: one missing throws a `TypeError` naming every
   *  read missing, and nothing is written. Construction creates the five tables where absent (R16) and declares them
   *  to `record-core` under `law-relations` (R15).
   *  @param {LawHost} host */
  constructor(host) {
    /* a host that is no object supplies none of the reads */
    const missing = HOST_READS.filter((k) => !isObj(host) || host[k] === undefined || host[k] === null);
    if (missing.length)
      throw new TypeError(`LawRecords: the host does not supply ${missing.join(", ")} (law-relations R13)`);
    /** @type {LawHost} the host's reads (R13) */
    this.k = host;
    migrateLaw(host.sql);
    /* a refusal (another module holding one of the five, or a second construction over one record) is a defect of the
       wiring, as content's is, and throws */
    const declared = host.record.declareTable(MODULE, LAW_TABLES.map((t) => ({ name: t.name, keys: [...t.keys], purge: t.purge, expunge: t.expunge,
                                                                  export: t.export, sight: t.sight, derive: t.derive,
                                                                  version_chain: t.version_chain })));
    if (declared && declared.ok === false)
      throw new Error(`law-relations: record-core refused its tables: ${declared.code || declared.reason}`
                      + `${declared.table ? ` (${declared.table}, held by ${declared.declaredBy ?? "?"})` : ""}`);
  }

  /** @param {string} prefix @param {object} fields @returns {string} */
  #id(prefix, fields) {
    return `${prefix}-${sha256HexSync(JSON.stringify({ ...fields, nonce: this.k.nonce() })).slice(0, 24)}`;
  }

  /* NO_SUCH_STANDARD (`standards` R17, the host's) for an end the viewer may not read, else the row. A viewer never
     sent is an internal caller, which sight does not ask (membership's terms); a viewer the record admits to nothing
     reads nothing. */
  /** @param {string} id @param {Viewer} viewer @param {string} end
   *  @returns {{refused: HostRefusal, row?: undefined} | {row: StandardRow, refused?: undefined}} */
  #held(id, viewer, end) {
    const row = this.k.row(id);
    if (!row || (viewer != null && !this.k.readable(id, viewer))) return { refused: this.k.noSuchStandard(id || null, { id: id || null, end }) };
    return { row };
  }

  /* A citation that is one of `standardId`'s text passages and that the viewer may read. */
  /** @param {string} standardId @param {unknown} citation @param {Viewer} viewer @returns {boolean} */
  #cited(standardId, citation, viewer) {
    if (typeof citation !== "string" || !citation.trim()) return false;
    if (!this.k.texts(standardId).includes(citation.trim())) return false;
    const c = this.k.content().contentRow(citation.trim());
    return !!c && (viewer == null || this.k.membership.inSight(c.bundle_id, viewer));
  }

  /* R11, R20: a passage the viewer may read (an internal caller, none sent, reads every one). */
  /** @param {string} contentId @param {Viewer} viewer @returns {boolean} */
  #sees(contentId, viewer) {
    const c = this.k.content().contentRow(contentId);
    return !!c && (viewer == null || this.k.membership.inSight(c.bundle_id, viewer));
  }

  /* R19: both ends of a relation, link or treatment are standards the viewer may read (an internal caller, none sent,
     reads every one); otherwise the item is neither answered nor counted. */
  /** @param {string} a @param {string} b @param {Viewer} viewer @returns {boolean} */
  #endsSeen(a, b, viewer) {
    return viewer == null || (this.k.readable(a, viewer) && this.k.readable(b, viewer));
  }

  /* A proposal named by an adoption: held, of this kind, not yet adopted; its fields, or a refusal. */
  /** @param {unknown} id @param {string} what
   *  @returns {{refused: HostRefusal} | {fields: Fields, id: string | null, refused?: undefined}} */
  #proposalFor(id, what) {
    if (id == null || id === "") return { fields: {}, id: null };
    const p = /** @type {ProposalRow | null | undefined} decodes its own table */ (
      storedRow("law_proposals", this.k, `SELECT * FROM law_proposals WHERE proposal_id=? AND what=?`, String(id), what));
    if (!p) return { refused: this.k.refuseNoSuchProposal(String(id).slice(0, 80)) };
    const held = this.#adoption(p.proposal_id);
    if (held) return { refused: this.k.refuseProposalAdopted(p.proposal_id, held) };
    return { fields: /** @type {Fields} decodes its own column, an object as `lawPropose` wrote it */ (safeJson(p.fields_json) || {}),
             id: p.proposal_id };
  }

  /** @param {string} proposalId @returns {string | null} */
  #adoption(proposalId) {
    /* the three tables a proposal is adopted into, in this order */
    const r = /** @type {{id: string} | null | undefined} decodes its own table */ (
      storedRow("law_relations", this.k, `SELECT relation_id AS id FROM law_relations WHERE proposal_id=?`, proposalId));
    if (r) return r.id;
    const l = /** @type {{id: string} | null | undefined} decodes its own table */ (
      storedRow("court_links", this.k, `SELECT link_id AS id FROM court_links WHERE proposal_id=?`, proposalId));
    if (l) return l.id;
    const t = /** @type {{id: string} | null | undefined} decodes its own table */ (
      storedRow("court_treatments", this.k, `SELECT treatment_id AS id FROM court_treatments WHERE proposal_id=?`, proposalId));
    if (t) return t.id;
    return null;
  }

  /* A member's act over a proposal's fields: each field the member does not state is the proposal's. */
  /** @param {Fields} a @param {string} what
   *  @returns {{refused: HostRefusal} | {args: Fields, proposal: string | null, taken: string[], refused?: undefined}} */
  #merge(a, what) {
    const p = this.#proposalFor(a.proposal, what);
    if (p.refused) return p;
    /** @type {{[field: string]: unknown}} */
    const out = { ...a };
    /** @type {string[]} */
    const taken = [];
    for (const [f, v] of Object.entries(p.fields)) if (out[f] == null || out[f] === "") { out[f] = v; taken.push(f); }
    return { args: out, proposal: p.id, taken };
  }

  /* ===================================================================== *
   * R2, R9: A LAW RELATION, BY A MEMBER'S ACT
   * ===================================================================== */

  /** @param {unknown} [args] @returns {LawRefusal | HostRefusal | Related} */
  lawRelate(args = {}) {
    /** @type {Fields} */
    const a0 = isObj(args) ? args : {};
    const byMachine = machineRelate(a0.author);
    if (byMachine) return byMachine;
    const unknown = this.k.refuseFieldUnknown(a0, RELATE_KEYS);
    if (unknown) return unknown;
    const m = this.#merge(a0, "relation");
    if (m.refused) return m.refused;
    const r = this.#relateRefusal(m.args);
    if (r.ok === false) return r;
    return this.k.record.transact(/** @returns {Related} */ () => {
      const at = this.k.when();
      const f = r.fields;
      const id = this.#id("lrel", { ...f, at });
      this.k.sql.exec(`INSERT INTO law_relations (relation_id, type, class, from_standard, from_portion, to_standard,
                         to_portion, citation, effective_date, effective_event, effective_edge, proposal_id, reason, author, at,
                         edition)
                       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
                      id, f.type, f.cls, f.from.standard, f.from.portion, f.to.standard, f.to.portion, f.citation,
                      f.effective ? f.effective.date : null, f.effective ? f.effective.event : null,
                      f.effective ? f.effective.edge : null, m.proposal, f.reason, str(a0.author), at, f.edition);
      const row = /** @type {RelationRow} decodes its own table, the row just written */ (
        storedRow("law_relations", this.k, `SELECT * FROM law_relations WHERE relation_id=?`, id));
      const relation = this.#relationAnswer(row);
      if (m.proposal) return { ok: true, relation, adopted: { proposal: m.proposal, from_proposal: m.taken } };
      return { ok: true, relation };
    });
  }

  /* R2's refusals after the author and the fields, in order, with R9's after the citation; `{ok: true, fields}` when
     none applies. */
  /** @param {Fields} a @returns {LawRefusal | HostRefusal | {ok: true, fields: RelateFields}} */
  #relateRefusal(a) {
    const type = a.type;
    const cls = isIn(LAW_RELATIONS.temporal, type) ? "temporal" : isIn(LAW_RELATIONS.referential, type) ? "referential" : null;
    /* a type of either set is a string */
    if (!cls || typeof type !== "string") return refuseRelationUnknown(type, [...LAW_RELATIONS.temporal, ...LAW_RELATIONS.referential]);
    const viewer = a.viewer ?? null;
    const from = endOf(a.from), to = endOf(a.to);
    const f = this.#held(from.standard, viewer, "from");
    if (f.refused) return f.refused;
    const t = this.#held(to.standard, viewer, "to");
    if (t.refused) return t.refused;
    /** @type {[string, LawEnd, StandardRow][]} */
    const ends = [["from", from, f.row], ["to", to, t.row]];
    for (const [end, e, row] of ends)
      if (e.portion !== null && e.portion !== row.portion_path) return this.k.portionUnknown(end, e.standard, e.portion);
    if (from.standard === to.standard && from.portion === to.portion)
      return refuseSelf(from.standard, from.portion, "both ends name the same standard and portion. Nothing was written.");
    if (!this.#cited(from.standard, a.citation, viewer)) return refuseNoCitation(from.standard, a.citation);
    const given = a.edition !== undefined && a.edition !== null;
    /* DEC-49 REGION is-incorporation-edition */
    if (type === "incorporates" ? typeof a.edition !== "string" || !a.edition.trim() || [...a.edition.trim()].length > EDITION_MAX
                                : given)
      return refusal("LAW_RELATION_NO_EDITION", type === "incorporates"
        ? `an incorporation by reference names the edition incorporated, in 1 to ${EDITION_MAX} characters. Nothing was written.`
        : `only an incorporation carries an edition, and this relation is ${type}. Nothing was written.`,
        { type, max_chars: EDITION_MAX });
    /* END DEC-49 REGION is-incorporation-edition */
    /** @type {Effective | null} */
    let effective = null;
    if (cls === "temporal") {
      effective = effectiveOf(a.effective);
      /* DEC-49 REGION is-temporal-effective */
      if (!effective)
        return refusal("LAW_RELATION_NO_EFFECTIVE", localize("law-relations.index.no_effective_detail", "a temporal relation takes effect on a date (YYYY-MM-DD) or at an enactment event ({event: EVT-…, edge: start or end}). Nothing was written."));
      /* END DEC-49 REGION is-temporal-effective */
    }
    const fault = reasonFault(a.reason);
    if (fault) return this.k.refuseReason(fault);
    /* past the checks, the citation, an incorporation's edition and the reason are strings */
    return { ok: true, fields: { type, cls, from, to, citation: str(a.citation), effective,
                                 edition: type === "incorporates" ? str(a.edition) : null, reason: String(a.reason) } };
  }

  /** @param {RelationRow} r @returns {RelationAnswer} */
  #relationAnswer(r) {
    const w = this.#withdrawal(r.relation_id);
    const from = { standard: r.from_standard, portion: r.from_portion ?? null };
    const to = { standard: r.to_standard, portion: r.to_portion ?? null };
    /** @type {EffectiveAnswer | null} */
    const effective = r.class === "temporal" ? (r.effective_event ? { event: r.effective_event, edge: r.effective_edge }
                                                                  : { date: r.effective_date }) : null;
    const withdrawn = w ? { by: w.withdrawn_by, at: w.withdrawn_at, reason: w.reason } : null;
    /* an incorporation carries its edition, in its place among the fields (R9) */
    if (r.type === "incorporates")
      return { id: r.relation_id, type: r.type, class: r.class, from, to, citation: r.citation, effective,
               edition: r.edition ?? null, reason: r.reason, by: r.author, at: r.at, proposal: r.proposal_id ?? null, withdrawn };
    return { id: r.relation_id, type: r.type, class: r.class, from, to, citation: r.citation, effective,
             reason: r.reason, by: r.author, at: r.at, proposal: r.proposal_id ?? null, withdrawn };
  }

  /** @param {string} id @returns {WithdrawalRow | null | undefined} */
  #withdrawal(id) {
    return /** @type {WithdrawalRow | null | undefined} decodes its own table */ (
      storedRow("law_withdrawals", this.k, `SELECT * FROM law_withdrawals WHERE item_id=?`, id));
  }

  /** R1, R11, R19: the relations a standard is an end of, temporal and referential in two lists, never mixed; a
   *  relation whose passage, or either end, the viewer may not read is neither answered nor counted. Withdrawn ones are
   *  answered, marked. Writes nothing. */
  /** @param {{standard?: unknown, viewer?: Viewer}} [args] @returns {RelationsOf | HostRefusal} */
  lawRelationsOf({ standard = null, viewer = null } = {}) {
    const id = str(standard);
    if (!id) return this.k.refuseNoId("lawrelations");
    const h = this.#held(id, viewer, "standard");
    if (h.refused) return h.refused;
    const rows = /** @type {RelationRow[]} decodes its own table */ (
      storedRows("law_relations", this.k, `SELECT * FROM law_relations WHERE from_standard=? OR to_standard=? ORDER BY relation_id
                   LIMIT ?`, id, id, SCAN_MAX + 1));
    /** @type {RelationAnswer[]} */
    const seen = rows.slice(0, SCAN_MAX)
      .filter((r) => this.#sees(r.citation, viewer) && this.#endsSeen(r.from_standard, r.to_standard, viewer))
      .map((r) => ({ ...this.#relationAnswer(r), direction: r.from_standard === id ? "out" : "in" }));
    return { ok: true, standard: id, temporal: seen.filter((r) => r.class === "temporal"),
             referential: seen.filter((r) => r.class === "referential"), truncated: rows.length > SCAN_MAX,
             says: localize("law-relations.index.says_kept_apart", "temporal relations (amends, repeals, renumbers, recodifies) and referential ones (refers to, defines, excepts, implements, incorporates) are kept apart and never read as one list (D192)") };
  }

  /** R2, R5, R6, R20: withdraw a relation, link or treatment, kept with who, when and why.
   *  @param {{relation?: unknown, reason?: unknown, author?: unknown}} [args]
   *  @returns {LawRefusal | HostRefusal | WithdrawAnswer} */
  lawWithdraw({ relation = null, reason = null, author = null } = {}) {
    const byMachine = machineRelate(author);
    if (byMachine) return byMachine;
    const id = str(relation);
    const table = id.startsWith("lrel-") ? ["law_relations", "relation_id"] : id.startsWith("clink-") ? ["court_links", "link_id"]
      : id.startsWith("ctreat-") ? ["court_treatments", "treatment_id"] : null;
    const held = table ? this.k.one(`SELECT 1 AS x FROM ${table[0]} WHERE ${table[1]}=?`, id) : null;
    /* DEC-49 REGION is-law-item-held */
    if (!held)
      return refusal("NO_SUCH_LAW_ITEM", "no law relation, court link or treatment answers to that id here. Nothing was "
                     + "written.", { relation: id || null });
    /* END DEC-49 REGION is-law-item-held */
    const fault = reasonFault(reason);
    if (fault) return this.k.refuseReason(fault);
    /* past the check the reason is a string */
    const why = String(reason);
    const w = this.#withdrawal(id);
    if (w) return { ok: true, already: true, relation: id, withdrawn: { by: w.withdrawn_by, at: w.withdrawn_at, reason: w.reason } };
    return this.k.record.transact(/** @returns {WithdrawAnswer} */ () => {
      const at = this.k.when();
      this.k.sql.exec(`INSERT INTO law_withdrawals (item_id, reason, withdrawn_by, withdrawn_at) VALUES (?,?,?,?)`,
                      id, why, str(author), at);
      return { ok: true, relation: id, withdrawn: { by: str(author), at, reason: why },
               says: word("law-relations.says.withdrawn_deleted_row") };
    });
  }

  /** R2, R5, R6, R14, R20: a suggestion of a relation, link or treatment, stored apart, labelled with who proposed it
   *  and whether it is machine work, through record-grammar's `law_relation` subject (its R49), never `standard`. It
   *  moves no answer: only a member's act naming it (`proposal`) records a row.
   *  @param {unknown} [args] @returns {LawRefusal | HostRefusal | Proposed} */
  lawPropose(args = {}) {
    /** @type {Fields} */
    const a = isObj(args) ? args : {};
    const given = a.what;
    /* the key as `hasOwn` and indexing read it: the given value as text */
    const what = String(given ?? "");
    if (!Object.hasOwn(PROPOSAL_FIELDS, what)) return refuseRelationUnknown(given, Object.keys(PROPOSAL_FIELDS));
    const keys = [...(PROPOSAL_FIELDS[what] ?? []).filter((k) => !["author", "viewer", "proposal", "reason"].includes(k)), "what",
                  "why", "proposer", "viewer"];
    const unknown = this.k.refuseFieldUnknown(a, keys);
    if (unknown) return unknown;
    const who = str(a.proposer);
    if (!who) return this.k.refuseProposerUnnamed();
    const why = str(a.why);
    if (!why || why.length > WHY_MAX) return this.k.refuseWhyInvalid();
    const fields = Object.fromEntries(Object.entries(a).filter(([k]) => !["what", "why", "proposer", "viewer"].includes(k)));
    return this.k.record.transact(/** @returns {Proposed} */ () => {
      const at = this.k.when();
      const id = this.#id("lprop", { what, fields, at });
      this.k.sql.exec(`INSERT INTO law_proposals (proposal_id, what, fields_json, why, proposed_by, proposed_at)
                       VALUES (?,?,?,?,?,?)`, id, what, JSON.stringify(fields), why, who, at);
      const label = proposalLabel(who, "law_relation");
      return { ok: true, proposal: { id, what, fields, why, at, by: label.by, state: label.state,
                                     machine_work: label.machine_work, label: label.says, adopted_as: null },
               recorded: false,
               says: word("law-relations.says.proposal_moves_answer", { what: String(what) }) };
    });
  }

  /* ===================================================================== *
   * R5, R6, R8: COURT LINKS AND TREATMENT ROWS
   * ===================================================================== */

  /** @param {unknown} [args] @returns {LawRefusal | HostRefusal | Linked} */
  courtLink(args = {}) {
    /** @type {Fields} */
    const a0 = isObj(args) ? args : {};
    const byMachine = machineRelate(a0.author);
    if (byMachine) return byMachine;
    const unknown = this.k.refuseFieldUnknown(a0, LINK_KEYS);
    if (unknown) return unknown;
    const m = this.#merge(a0, "link");
    if (m.refused) return m.refused;
    const r = this.#linkRefusal(m.args);
    if (r.ok === false) return r;
    return this.k.record.transact(/** @returns {Linked} */ () => {
      const at = this.k.when();
      const f = r.fields;
      const id = this.#id("clink", { ...f, at });
      this.k.sql.exec(`INSERT INTO court_links (link_id, type, from_standard, to_standard, to_portion, citation, proposal_id,
                         reason, author, at) VALUES (?,?,?,?,?,?,?,?,?,?)`,
                      id, f.type, f.from, f.to.standard, f.to.portion, f.citation, m.proposal, f.reason, str(a0.author), at);
      const row = /** @type {LinkRow} decodes its own table, the row just written */ (
        storedRow("court_links", this.k, `SELECT * FROM court_links WHERE link_id=?`, id));
      const link = this.#linkAnswer(row);
      if (m.proposal) return { ok: true, link, adopted: { proposal: m.proposal, from_proposal: m.taken } };
      return { ok: true, link };
    });
  }

  /** @param {Fields} a
   *  @returns {LawRefusal | HostRefusal | {ok: true, fields: {type: string, from: string, to: LawEnd, citation: string, reason: string}}} */
  #linkRefusal(a) {
    const type = a.type;
    /* a link's type is a string */
    if (!isIn(COURT_LINKS, type) || typeof type !== "string") return refuseRelationUnknown(type, COURT_LINKS);
    const viewer = a.viewer ?? null;
    const from = endOf(a.from), to = endOf(a.to);
    const f = this.#held(from.standard, viewer, "from");
    if (f.refused) return f.refused;
    const t = this.#held(to.standard, viewer, "to");
    if (t.refused) return t.refused;
    if (f.row.kind !== "court") return refuseNotCourt("from", from.standard, f.row.kind);
    /* DEC-49 REGION is-link-target-law */
    if (!LINK_TARGET_KINDS.includes(t.row.kind))
      return refusal("COURT_LINK_TARGET_NOT_LAW", `${to.standard} is a ${t.row.kind} standard; a court link ends at a `
                     + `${LINK_TARGET_KINDS.join(", ")}. Nothing was written.`, { standard: to.standard, kind: t.row.kind });
    /* END DEC-49 REGION is-link-target-law */
    if (to.portion !== null && to.portion !== t.row.portion_path) return this.k.portionUnknown("to", to.standard, to.portion);
    if (!this.#cited(from.standard, a.citation, viewer)) return refuseNoCitation(from.standard, a.citation);
    const fault = reasonFault(a.reason);
    if (fault) return this.k.refuseReason(fault);
    /* past the checks the citation and the reason are strings */
    return { ok: true, fields: { type, from: from.standard, to, citation: str(a.citation), reason: String(a.reason) } };
  }

  /** @param {LinkRow} r @returns {LinkAnswer} */
  #linkAnswer(r) {
    const w = this.#withdrawal(r.link_id);
    return { id: r.link_id, type: r.type, from: { standard: r.from_standard },
             to: { standard: r.to_standard, portion: r.to_portion ?? null }, citation: r.citation, reason: r.reason,
             by: r.author, at: r.at, proposal: r.proposal_id ?? null,
             withdrawn: w ? { by: w.withdrawn_by, at: w.withdrawn_at, reason: w.reason } : null };
  }

  /** @param {unknown} [args] @returns {LawRefusal | HostRefusal | Treated} */
  courtTreat(args = {}) {
    /** @type {Fields} */
    const a0 = isObj(args) ? args : {};
    const byMachine = machineRelate(a0.author);
    if (byMachine) return byMachine;
    const unknown = this.k.refuseFieldUnknown(a0, TREAT_KEYS);
    if (unknown) return unknown;
    const m = this.#merge(a0, "treatment");
    if (m.refused) return m.refused;
    const r = this.#treatRefusal(m.args);
    if (r.ok === false) return r;
    return this.k.record.transact(/** @returns {Treated} */ () => {
      const at = this.k.when();
      const f = r.fields;
      const id = this.#id("ctreat", { ...f, at });
      this.k.sql.exec(`INSERT INTO court_treatments (treatment_id, decision, treatment, by_decision, citation, proposal_id,
                         reason, author, at) VALUES (?,?,?,?,?,?,?,?,?)`,
                      id, f.decision, f.treatment, f.by, f.citation, m.proposal, f.reason, str(a0.author), at);
      const row = /** @type {TreatmentRow} decodes its own table, the row just written */ (
        storedRow("court_treatments", this.k, `SELECT * FROM court_treatments WHERE treatment_id=?`, id));
      const treatment = this.#treatAnswer(row);
      if (m.proposal) return { ok: true, treatment, adopted: { proposal: m.proposal, from_proposal: m.taken } };
      return { ok: true, treatment };
    });
  }

  /** @param {Fields} a
   *  @returns {LawRefusal | HostRefusal
   *    | {ok: true, fields: {decision: string, treatment: string, by: string, citation: string, reason: string}}} */
  #treatRefusal(a) {
    const treatment = a.treatment;
    /* DEC-49 REGION is-treatment-known */
    /* a treatment is a string */
    if (!isIn(TREATMENTS, treatment) || typeof treatment !== "string")
      return refusal("TREATMENT_UNKNOWN", `a treatment is one of ${TREATMENTS.join(", ")}. Nothing was written.`,
                     { treatment: typeof a.treatment === "string" ? a.treatment.slice(0, 40) : null,
                       treatments: [...TREATMENTS] });
    /* END DEC-49 REGION is-treatment-known */
    const viewer = a.viewer ?? null;
    const decision = str(a.decision), by = str(a.by_decision);
    const d = this.#held(decision, viewer, "decision");
    if (d.refused) return d.refused;
    const b = this.#held(by, viewer, "by_decision");
    if (b.refused) return b.refused;
    if (d.row.kind !== "court") return refuseNotCourt("decision", decision, d.row.kind);
    if (b.row.kind !== "court") return refuseNotCourt("by_decision", by, b.row.kind);
    if (decision === by)
      return refuseSelf(decision, null, "a decision is treated by a later decision, and both named are the same. Nothing "
                        + "was written.");
    if (!this.#cited(by, a.citation, viewer)) return refuseNoCitation(by, a.citation);
    const fault = reasonFault(a.reason);
    if (fault) return this.k.refuseReason(fault);
    /* past the checks the citation and the reason are strings */
    return { ok: true, fields: { decision, treatment, by, citation: str(a.citation), reason: String(a.reason) } };
  }

  /** @param {TreatmentRow} r @returns {TreatmentAnswer} */
  #treatAnswer(r) {
    const w = this.#withdrawal(r.treatment_id);
    return { id: r.treatment_id, decision: r.decision, treatment: r.treatment, by_decision: r.by_decision,
             citation: r.citation, reason: r.reason, by: r.author, at: r.at, proposal: r.proposal_id ?? null,
             withdrawn: w ? { by: w.withdrawn_by, at: w.withdrawn_at, reason: w.reason } : null };
  }

  /** R6, R19, R20: whether a decision still stood on a date: `not_standing` on a held ending treatment effective (the
   *  later decision's stated start) on or before `date`; `standing` on a held affirmance so effective and no ending
   *  one; otherwise `undetermined`, saying the later history is not read. Never a default of standing. A withdrawn
   *  treatment, or one whose passage or later decision the viewer may not read, is not read. Writes nothing.
   *  @param {{decision?: unknown, date?: unknown, viewer?: Viewer}} [args] @returns {Standing | LawRefusal | HostRefusal} */
  stillStanding({ decision = null, date = null, viewer = null } = {}) {
    const id = str(decision);
    if (!id) return this.k.refuseNoId("stillstanding");
    /* a day is a string */
    if (typeof date !== "string" || !isDay(date)) return this.k.refuseDateInvalid(date);
    const h = this.#held(id, viewer, "decision");
    if (h.refused) return h.refused;
    if (h.row.kind !== "court") return refuseNotCourt("decision", id, h.row.kind);
    const rows = /** @type {TreatmentRow[]} decodes its own table */ (
      storedRows("court_treatments", this.k, `SELECT t.* FROM court_treatments t WHERE t.decision=? AND NOT EXISTS
                     (SELECT 1 FROM law_withdrawals w WHERE w.item_id=t.treatment_id) ORDER BY t.treatment_id`, id))
      .filter((t) => this.#sees(t.citation, viewer) && this.#endsSeen(t.decision, t.by_decision, viewer));
    /** @param {TreatmentRow} t @returns {string | null} */
    const eff = (t) => { const b = this.k.row(t.by_decision); return b ? b.period_from ?? null : null; };
    /** @param {TreatmentRow} t @returns {boolean} */
    const effectiveBy = (t) => { const e = eff(t); return e !== null && e <= date; };
    const ending = rows.filter((t) => ENDING.includes(t.treatment));
    const ended = ending.filter(effectiveBy);
    /** @type {{ok: true, decision: string, date: string, treatments: TreatmentAnswer[]}} */
    const base = { ok: true, decision: id, date, treatments: rows.map((t) => ({ ...this.#treatAnswer(t), effective: eff(t) })) };
    if (ended.length)
      return { ...base, state: "not_standing", by: ended.map((t) => t.treatment_id),
               why: ended.map((t) => `${t.by_decision} ${t.treatment} it, effective ${eff(t)}`).join("; ") };
    const unsure = ending.filter((t) => eff(t) === null);
    if (unsure.length)
      return { ...base, state: "undetermined", by: unsure.map((t) => t.treatment_id),
               why: unsure.map((t) => word("law-relations.why.record_state", { by_decision: String(t.by_decision), treatment: String(t.treatment) })).join("; ") };
    const affirmed = rows.filter((t) => t.treatment === "affirmed" && effectiveBy(t));
    if (affirmed.length)
      return { ...base, state: "standing", by: affirmed.map((t) => t.treatment_id),
               why: word("law-relations.why.affirmed_reversal_vacatur", { affirmed: String(affirmed.map((t) => t.by_decision).join(", ")), date: String(date) }) };
    /** @type {string[]} */
    const none = [];
    return { ...base, state: "undetermined", by: none,
             why: word("law-relations.why.record_holds_treatment", { id: String(id), date: String(date) }) };
  }

  /* ===================================================================== *
   * R10: THE RELATION BOUND; R3: RECODIFICATION ACROSS ADDRESSES
   * ===================================================================== */

  /** R10: the temporal relations whose `to` is `standardId` and which are not withdrawn, in relation id order, each a
   *  row with its type and its effective date, or its enactment event and edge. It reads no viewer: it is the host's
   *  internal read, and the host's R20 answers the bound. Writes nothing. */
  /** @param {string} standardId @returns {RelationRow[]} */
  boundsOn(standardId) {
    return /** @type {RelationRow[]} decodes its own table */ (storedRows("law_relations", this.k, `SELECT r.* FROM law_relations r WHERE r.to_standard=? AND r.class='temporal' AND NOT EXISTS
                          (SELECT 1 FROM law_withdrawals w WHERE w.item_id=r.relation_id) ORDER BY r.relation_id`, standardId));
  }

  /** R3, R19, R20: every key and portion the provision has been held under, following adopted `renumbers` and
   *  `recodifies` relations both ways, bounded by connection-grammar's default depth. A relation whose passage, or
   *  either end, the viewer may not read is not followed. Never throws.
   *  @param {{key?: unknown, portion?: string | null, viewer?: Viewer}} [args] @returns {Addresses | HostRefusal} */
  addressesOf({ key = null, portion = null, viewer = null } = {}) {
    try {
      const k = str(key);
      if (!k) return this.k.refuseNoId("addresses");
      const p = portion == null || portion === "" ? null : String(portion);
      const start = [...this.k.idsAtKey(k, p)];
      const seen = new Set(start);
      /** @type {Address[]} */
      const out = [];
      let frontier = start, depth = 0, truncated = false;
      while (frontier.length) {
        if (depth >= BOUNDS.depth_default) { truncated = true; break; }
        depth++;
        /** @type {string[]} */
        const next = [];
        for (const id of frontier) {
          const rels = /** @type {RelationRow[]} decodes its own table */ (storedRows("law_relations", this.k, `SELECT r.* FROM law_relations r WHERE (r.from_standard=? OR r.to_standard=?) AND r.type IN
                                      ('${MOVES.join("','")}') AND NOT EXISTS (SELECT 1 FROM law_withdrawals w
                                      WHERE w.item_id=r.relation_id) ORDER BY r.relation_id`, id, id));
          for (const r of rels) {
            if (viewer != null && (!this.#sees(r.citation, viewer) || !this.#endsSeen(r.from_standard, r.to_standard, viewer))) continue;
            const other = r.from_standard === id ? r.to_standard : r.from_standard;
            if (seen.has(other)) continue;
            seen.add(other);
            next.push(other);
            const o = this.k.row(other);
            out.push({ standard: other, key: o ? o.instrument ?? null : null, portion: o ? o.portion_path ?? null : null,
                       via: { relation: r.relation_id, type: r.type,
                              effective: r.effective_event ? { event: r.effective_event, edge: r.effective_edge }
                                                           : { date: r.effective_date } }, depth });
          }
        }
        frontier = next;
      }
      /** @type {Addresses} */
      const answer = { ok: true, key: k, portion: p, held_under: start, addresses: out, truncated };
      if (truncated) answer.why = word("law-relations.why.chain_renumberings_recodifications", { depth_default: String(BOUNDS.depth_default) });
      return answer;
    } catch {
      return { ok: true, key: str(key), portion: portion ?? null, addresses: [], truncated: true,
               why: word("law-relations.why.addresses_read") };
    }
  }

  /* ===================================================================== *
   * R4: THE CITATION RESOLVER (COURTS C1; K1449)
   * ===================================================================== */

  /** R4, R20: `verified` only when a held capture the viewer may see states the citation (volume, reporter and page): a
   *  passage of a `court` standard's text. Otherwise `not verified`, refusing nothing (D88). With `lookup: true` the
   *  keyed lookup's matches are added, labelled as the service's and never as verified; switched off, it says so. It
   *  reads at most 2,000 court standards, saying so past it, and writes nothing.
   *  @param {{citation?: unknown, viewer?: Viewer, lookup?: unknown}} [args] @returns {Promise<CitationResolved>} */
  async resolveCourtCitation({ citation = null, viewer = null, lookup = false } = {}) {
    /** @type {CitationRead | Fields | null} */
    const read = typeof citation === "string" ? (this.k.recognise(citation).citations || [])[0] || null
      : isObj(citation) ? citation : null;
    const reporter = read ? read.reporter : null;
    /** @type {CourtCitation | null} */
    const c = read && Number.isInteger(Number(read.volume)) && typeof reporter === "string"
      && Number.isInteger(Number(read.page)) ? { volume: Number(read.volume), reporter, page: Number(read.page) }
      : null;
    /** @type {{ok: true, citation: CourtCitation | null, as_given: unknown}} */
    const base = { ok: true, citation: c, as_given: typeof citation === "string" ? citation.slice(0, 400) : citation ?? null };
    /** @type {StatedIn[]} */
    const noneHeld = [];
    /** @type {CitationResolved} */
    let answer;
    if (!c) {
      answer = { ...base, state: "not verified", verified: false, held: noneHeld,
                 why: word("law-relations.why.court_citation_volume"), lookup: null };
    } else {
      const held = this.#statedIn(c, viewer);
      answer = held.found.length
        ? { ...base, state: "verified", verified: true, held: held.found,
            why: word("law-relations.why.held_capture_states", { volume: String(c.volume), reporter: String(c.reporter), page: String(c.page), found: String(held.found.map((h) => h.standard).join(", ")) }), lookup: null }
        : { ...base, state: "not verified", verified: false, held: noneHeld,
            why: word("law-relations.why.held_capture_see", { volume: String(c.volume), reporter: String(c.reporter), page: String(c.page), truncated: held.truncated
              ? word("law-relations.why.first_court_standards", { scan_max: String(SCAN_MAX) }) : "" }), lookup: null };
    }
    if (!lookup) return { ...answer, lookup: null };
    const text = typeof citation === "string" ? citation : c ? `${c.volume} ${c.reporter} ${c.page}` : null;
    /** @type {LookupAnswer | null | undefined} */
    let l;
    try { l = text ? await this.k.citationLookup({ text, viewer }) : null; } catch { l = { ok: false, reason: "LOOKUP_FAILED" }; }
    if (!l || l.ok !== true)
      return { ...answer, lookup: { on: false, reason: l ? l.reason ?? null : "NO_TEXT",
                                    says: word("law-relations.says.keyed_citation_lookup") } };
    return { ...answer, lookup: { on: true, service: l.service ?? null, citations: l.citations ?? [], verified: false,
                                  label: l.label ?? word("law-relations.label.service_answer_verified") } };
  }

  /* The court standards whose text passages state the citation, each with the capture and extent. */
  /** @param {CourtCitation} c @param {Viewer} viewer @returns {{found: StatedIn[], truncated: boolean}} */
  #statedIn(c, viewer) {
    const courts = [...this.k.idsOfKind("court", SCAN_MAX + 1)];
    /** @type {StatedIn[]} */
    const found = [];
    for (const sid of courts.slice(0, SCAN_MAX)) {
      for (const cid of this.k.texts(sid)) {
        const row = this.k.content().contentRow(cid);
        if (!row || !this.k.membership.inSight(row.bundle_id, viewer)) continue;
        const text = this.k.content().passageText(cid);
        if (typeof text !== "string") continue;
        const hit = (this.k.recognise(text).citations || []).find((x) => x.volume === c.volume && x.reporter === c.reporter
                                                                      && x.page === c.page);
        if (hit) found.push({ standard: sid, content_id: cid, capture_sha: row.capture_sha, bundle_id: row.bundle_id,
                              extent: { kind: row.extent_kind,
                                        ...(/** @type {Fields} JSON.parse's object, spread as the language spreads any value */ (
                                          safeJson(row.extent) || {})) },
                              at: { start: hit.start, end: hit.end } });
      }
    }
    return { found, truncated: courts.length > SCAN_MAX };
  }

  /* ===================================================================== *
   * R7: THE CONNECTION OWNER'S READ
   * ===================================================================== */

  /** R7, R19, R20 (`connection-grammar` R6–R8): for a standard node, its relations and links valid at `at`; for an
   *  event node, the held standards in force at the event's `when` (`standards` R20, through the host), each a derived
   *  item. Sight: an evidentiary item is answered only when the viewer may read its passage and both its ends; a
   *  derived one only when the viewer may read the event.
   *  @param {{node?: unknown, kinds?: unknown, at?: unknown, page?: unknown, viewer?: Viewer, scope?: unknown}} [args]
   *  @returns {NeighboursPage} */
  neighbours({ node = null, kinds = null, at = null, page = null, viewer, scope = null } = {}) {
    if (viewer === undefined || viewer === null || viewer === "")
      return { refused: "VIEWER_MISSING", why: localize("law-relations.index.read_names_member", "a read names the member reading; an absent viewer is neither an administrator nor the public") };
    const own = CONNECTION_KINDS.map((k) => k.kind);
    /* the kinds asked that this module owns, in the order asked (`filter`, kept as a list of strings) */
    const asked = isList(kinds) ? kinds.flatMap((k) => (typeof k === "string" && own.includes(k) ? [k] : [])) : own;
    const id = typeof node === "string" ? node : "";
    const all = /^EVT-/.test(id) ? this.#eventItems(id, asked, viewer) : this.#standardItems(id, asked, viewer);
    /** @type {ConnectionItem[]} */
    const live = [];
    for (const item of all) {
      /** @type {"in" | "out" | Undetermined | Refusal | {undetermined: true}} */
      let v;
      try { v = validAt({ valid: item.valid }, at); } catch { v = { undetermined: true }; }
      if (v === "out" || (typeof v === "object" && "refused" in v && v.refused)) continue;
      if (v === "in") live.push(item);
      else live.push({ ...item, undetermined: { why: ("why" in v && v.why) || { key: "law-relations.why.undetermined_date_asked", vars: {} } } });
    }
    live.sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0));
    if (live.length > BOUNDS.hub)
      return { items: [], hub: { set_size: live.length, why: word("law-relations.why.node_connections_hub", { live: String(live.length), hub: String(BOUNDS.hub) }) } };
    const after = isObj(page) && typeof page.after === "string" ? page.after : null;
    const rest = after ? live.filter((i) => i.id > after) : live;
    const items = rest.slice(0, BOUNDS.fanout);
    /* past the fan-out the page is full, so its last item is there */
    const last = items[items.length - 1];
    if (rest.length > BOUNDS.fanout) return { items, next: { after: last ? last.id : "" }, truncated: true };
    return { items };
  }

  /* The relations and links with `id` at one end, not withdrawn, whose passage and ends the viewer may read. */
  /** @param {string} id @param {readonly string[]} asked @param {Viewer} viewer @returns {ConnectionItem[]} */
  #standardItems(id, asked, viewer) {
    if (!this.k.row(id)) return [];
    /** @type {ConnectionItem[]} */
    const out = [];
    const rels = /** @type {RelationRow[]} decodes its own table */ (
      storedRows("law_relations", this.k, `SELECT r.* FROM law_relations r WHERE (r.from_standard=? OR r.to_standard=?) AND NOT EXISTS
                     (SELECT 1 FROM law_withdrawals w WHERE w.item_id=r.relation_id)`, id, id));
    for (const r of rels) {
      if (!asked.includes(`law_${r.type}`) || !this.#sees(r.citation, viewer)
          || !this.#endsSeen(r.from_standard, r.to_standard, viewer)) continue;
      /** @type {ItemArgs} */
      const item = { id: r.relation_id, kind: `law_${r.type}`, from: r.from_standard, to: r.to_standard,
        citation: r.citation, effective: r.effective_event ? this.k.eventDay(r.effective_event, r.effective_edge, viewer)
                                                           : r.effective_date };
      if (r.from_portion) item.from_portion = r.from_portion;
      if (r.to_portion) item.to_portion = r.to_portion;
      out.push(this.#item(item));
    }
    const links = /** @type {LinkRow[]} decodes its own table */ (
      storedRows("court_links", this.k, `SELECT l.* FROM court_links l WHERE (l.from_standard=? OR l.to_standard=?) AND NOT EXISTS
                     (SELECT 1 FROM law_withdrawals w WHERE w.item_id=l.link_id)`, id, id));
    for (const l of links) {
      if (!asked.includes(`court_${l.type}`) || !this.#sees(l.citation, viewer)
          || !this.#endsSeen(l.from_standard, l.to_standard, viewer)) continue;
      /** @type {ItemArgs} */
      const item = { id: l.link_id, kind: `court_${l.type}`, from: l.from_standard, to: l.to_standard,
                     citation: l.citation, effective: null };
      if (l.to_portion) item.to_portion = l.to_portion;
      out.push(this.#item(item));
    }
    return out;
  }

  /* An evidentiary item: valid over its `from` standard's period, starting at the relation's effective date when it
     has one; graded by the passage's transcription ceiling and each end's text (R12, through the host's `gradeOf`). */
  /** @param {ItemArgs} args @returns {ConnectionItem} */
  #item({ id, kind, from, to, citation, effective, from_portion, to_portion }) {
    const f = this.k.row(from);
    const p = this.k.periodOf(f);
    const start = typeof effective === "string" ? effective : effective && effective.day ? effective.day : p.from;
    const assertion = this.k.gradeOf([citation]);
    /** @type {ConnectionItem} */
    const item = { id, from, to, kind, owner: CONNECTION_OWNER,
                   valid: { from: start ?? null, to: p.to ?? null, precision: "day", zone: this.k.zone() },
                   evidence: [{ source: citation, content_id: citation }],
                   grade: { assertion: assertion.grade, ends: [this.k.gradeOf(this.k.texts(from)).grade, this.k.gradeOf(this.k.texts(to)).grade] },
                   grade_why: assertion.why, derived: null };
    /* a portion the row names, after the rest, as given */
    if (from_portion !== undefined) item.from_portion = from_portion;
    if (to_portion !== undefined) item.to_portion = to_portion;
    return item;
  }

  /* The held standards in force at the event's `when` (`standards` R20, the host's), each a derived item; nothing for
     an event the viewer may not read or with no `when` (each said in the item's absence, never a guess). */
  /** @param {string} eventId @param {readonly string[]} asked @param {Viewer} viewer @returns {ConnectionItem[]} */
  #eventItems(eventId, asked, viewer) {
    if (!asked.includes("in_force_at_event")) return [];
    const ev = this.k.eventWhen(eventId, viewer);
    if (!ev || !ev.day) return [];
    const day = ev.day;
    const ids = [...this.k.idsCovering(day)];
    /* every candidate is asked, so the hub bound (neighbours) is judged on the whole set, never a cut one */
    /** @type {ConnectionItem[]} */
    const out = [];
    for (const sid of ids) {
      const f = this.k.inForceAt({ standard: sid, date: day, viewer });
      if (!f || f.ok === false || f.state === "not_in_force") continue;
      const p = this.k.periodOf(this.k.row(sid));
      const derived = { method: IN_FORCE_METHOD, inputs: [eventId, sid], as_of: day };
      out.push({ id: derivedId({ kind: "in_force_at_event", from: eventId, to: sid, as_of: day, method: IN_FORCE_METHOD }),
                 from: eventId, to: sid, kind: "in_force_at_event", owner: CONNECTION_OWNER,
                 valid: { from: p.from ?? null, to: p.to ?? null, precision: "day", zone: this.k.zone() },
                 evidence: [], grade: { assertion: lowest, ends: [lowest, this.k.gradeOf(this.k.texts(sid)).grade] },
                 grade_why: word("law-relations.derived_read_event"),
                 derived, in_force: { state: f.state, why: f.why } });
    }
    return out;
  }
}

/** R12: the grade a set of passages earns on the transcription axis: the weakest ceiling among them (`content.standings`'
 *  shape, BASIS_GRADES strongest first), the lowest grade with why when any is undetermined or not held, and the lowest
 *  grade when none is named. Pure; never throws. */
/** @param {unknown} standings @param {unknown} ids @returns {Ceiling} */
export function weakestCeiling(standings, ids) {
  /** @type {string | null} */
  let grade = null;
  /** @type {string[]} */
  const whys = [];
  /** @type {unknown[]} */
  let list;
  try { list = isList(ids) ? [...ids] : []; } catch { list = []; }
  for (const id of list) {
    /** @type {unknown} */
    let s = null;
    try { s = isObj(standings) ? standings[String(id)] ?? null : null; } catch { s = null; }
    const t = isObj(s) && isObj(s.transcription) ? s.transcription : null;
    const g = t ? t.ceiling : null;
    if (typeof g !== "string" || !BASIS_GRADES.includes(g)) {
      /** @type {string} */
      let name;
      try { name = String(id).slice(0, 12); } catch { name = "a passage"; }
      whys.push(`${name}…: ${t ? (typeof t.why === "string" && t.why) || "undetermined" : "not held"}`);
      grade = lowest; continue;
    }
    grade = grade === null ? g : weaker(grade, g);
  }
  return { grade: grade ?? lowest, why: whys.length ? word("law-relations.why.lowest_grade", { whys: String(whys.join("; ")) }) : null };
}

/** Row census helper for tests: the codes this module mints. */
/** @type {readonly string[]} */
export const LAW_CODES = Object.freeze(Object.keys(LAW_RELATIONS_CHECKS));
