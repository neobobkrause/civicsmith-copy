/* people (layer 5; T33-36, K1452, K1455, K1483–K1493): the people the record is about, held fully and never judged.
   `build/requirements/people.md` R1–R39. Identity claims that LINK two person records and never merge them, with the
   derived identity cluster (R1–R8); dated person facts and their lawful removal (R9–R12); the reads that gather a
   person's positions, career, credentials, interests, statements and acts from their owning modules (R13–R17);
   staffing as of a date (R18–R19); members' own ties (R20); the protected link from a source to a person (R21) and its
   internal sight read (R34); the People directory (R37), its organisation rows naming who wrote the note (R38); the
   identity claims on a person's page, by id (R39); who recorded what from a passage, in events R49's shape (R36); the
   machine's interest checks, held in the hypothesis layer and shown only past their gate (R22–R25), with their arming
   notice (R35); the connection owner of the identity kinds (R26) and the ops map (R27).
   CORRECTED FORWARD (R4, R11; N617): every act is stamped (`by`, never null: `NO_BY`), and nothing is edited in place: a
   replaced source link or gate is kept beside the one that replaced it.
   ONE HOME PER FACT (R30): posts, memberships, credentials, interests and ties are `lines`'; statements and acts are
   `events`'; money is `money`'s; duties are `duties`'. This module reads them through the services it is handed
   (`peopleOf(ctx, deps)`, K61) and stores none of them. NO JUDGMENT ON A PERSON (R29): no score, rank or suspicion is
   stored or answered, and a match of a check is "Noticed", the machine's, in the hypothesis layer. */
import { recordOf } from "../record-core/index.mjs";
import { membershipOf, viewerPredicate, hiddenBundles, listenerRefusal, MODULE_ORDER, notAnAdmin, noSuchProject } from "../membership/index.mjs";
import { isMachineIdentity, BASIS_GRADES, sha256HexSync, canonicalJson } from "../record-grammar/index.mjs";
import { validAt, compare, isCalendarDate, bounds } from "../civil-time/index.mjs";
import { defaultRegistry, BOUNDS } from "../connection-grammar/index.mjs";
import { provenanceOf } from "../provenance/index.mjs";
import { contentOf, checkContentExtent, canonicalExtent, extentRelation, CONTENT_EXTENT_KINDS } from "../content/index.mjs";
import { sourcesOf } from "../sources/index.mjs";
import { noSuchEntity, noEntity, entitiesOf, ORGANISATION_KINDS, ENTITY_KINDS } from "../entities/index.mjs";
import { eventsOf } from "../events/index.mjs";
import { linesOf } from "../lines/index.mjs";
import { moneyOf } from "../money/index.mjs";
import { dutiesOf } from "../duties/index.mjs";
import { combine } from "../../../jurisdictions/index.mjs";
import { word, localize } from "../setup-words/index.mjs";
import { PEOPLE_SCHEMA, PEOPLE_TABLES, CLUSTER_TABLE, ADDITIVE_COLUMNS } from "./schema.mjs";
import { SHIPPED_CHECKS, CHECK_MACHINE, conditionError, hypothesisNamed, evaluatePerson } from "./checks.mjs";

export { PEOPLE_SCHEMA, PEOPLE_TABLES } from "./schema.mjs";
export { SHIPPED_CHECKS, HOP_KINDS, HOPS_MAX, conditionError, evaluatePerson } from "./checks.mjs";

/* ---- the kinds this module's interface states (S4) ---- */

/** @import { RecordCore, ExpungeArgs, MintExhausted, Tombstone, Refusal as RecordRefusal } from "../record-core/index.mjs" */
/** @import { Membership, NoSuchProjectRefusal, NotAnAdmin } from "../membership/index.mjs" */
/** @import { NoSuchEntityRefusal, NoEntityRefusal } from "../entities/index.mjs" */
/** @import { Lines } from "../lines/index.mjs" */
/** @import { Sources } from "../sources/index.mjs" */
/** @import { ProvenanceService } from "../provenance/index.mjs" */
/** @import { Registry } from "../connection-grammar/index.mjs" */
/** @import { Entities } from "../entities/index.mjs" */
/** @import { Events } from "../events/index.mjs" */
/** @import { Money } from "../money/index.mjs" */
/** @import { Duties } from "../duties/index.mjs" */
/** @import { Content } from "../content/index.mjs" */
/** @import { DateTime, Undetermined, Refusal as CivilRefusal } from "../civil-time/kinds.mjs" */
/** @import { LawfulDemand, IdentifierScheme } from "../../../jurisdictions/types.mjs" */
/** @import { Readers, Condition, Match, Derivation, RowRef } from "./checks.mjs" */

/** A value in one of this module's own SQL rows, as the store hands it over @typedef {string | number | bigint | null} SqlValue */
/** One row the store's SQL reads, column name to value. @typedef {{ readonly [column: string]: SqlValue }} SqlRow */
/** The store's SQL handle this module uses (`ctx.storage.sql`, or a test's stand-in); `databaseSize`, where the host
 *  gives it, is read by the modules made over the same host (duties, record-core), never by this one.
 *  @typedef {{ exec(query: string, ...bindings: unknown[]): Iterable<SqlRow, undefined, undefined>, readonly databaseSize?: number }} SqlHandle */
/** A Durable Object's storage: its SQL handle, and the transaction record-core runs its work in. `storage` reads
 *  undefined on it, telling it from a state.
 *  @typedef {{ sql: SqlHandle, transactionSync?: <T>(fn: () => T) => T, storage?: undefined }} PeopleStorage */
/** A Durable Object state. @typedef {{ storage: PeopleStorage }} PeopleState */
/** What a caller reaches this module over: a storage, or the state that holds one (K61). @typedef {PeopleStorage | PeopleState} PeopleCtx */
/** A provider's instance held directly, or made on first use by calling it. @template T @typedef {T | (() => T)} Lazy */
/**
 * The services `peopleOf` and the constructor read on the first call (K61, K1563 (1)): each used module's instance, or
 * a function answering it on first use; `registry` (connection-grammar's; the default one when absent) and `now`. Only
 * read.
 * @typedef {{ readonly record?: RecordCore, readonly membership?: Membership, readonly entities?: Lazy<Entities> | null,
 *   readonly provenance?: Lazy<ProvenanceService> | null, readonly content?: Lazy<Content> | null,
 *   readonly sources?: Lazy<Sources> | null, readonly events?: Lazy<Events> | null, readonly lines?: Lazy<Lines> | null,
 *   readonly money?: Lazy<Money> | null, readonly duties?: Lazy<Duties> | null, readonly registry?: Registry | null,
 *   readonly now?: (() => string) | null }} PeopleDeps
 */
/** An object read member by member. @typedef {{ readonly [member: string]: unknown }} Members */
/** A list read entry by entry. @typedef {ReadonlyArray<unknown>} List */

/**
 * A reason (R40): a word's key and its fills, drawn through `word(key, vars)`. @typedef {{ key: string, vars: WhyVars }} Why
 */
/** The fills of a reason this module words. @typedef {{ readonly [name: string]: string | number }} WhyVars */
/** A reason an owner answered as a key, with its fills as the owner gave them (R40). @typedef {{ readonly key: string, readonly vars?: unknown }} KeyedWhy */
/** A reason an owner answered and this module passes on as it answered it (R40): its sentence, or a keyed object.
 *  @typedef {string | KeyedWhy} OwnerWhy */
/** `{undetermined, why}` of a validity this module could not settle (R14, R40). @typedef {{ undetermined: true, why: Why | OwnerWhy }} Unsettled */
/** A validity judged at a date. @typedef {"in" | "out" | Unsettled} Judged */

/**
 * The extra fields a refusal carries beyond its code and detail.
 * @typedef {{ end?: string, entity_id?: string | null, kinds?: ReadonlyArray<string> | { a: unknown, b: unknown },
 *   bases?: ReadonlyArray<string>, condition?: string, basis?: string, cause?: string, code?: string, check?: unknown,
 *   translation?: unknown, claim_id?: unknown, question?: string | null, bound?: string, fact_id?: unknown,
 *   grounds?: ReadonlyArray<string>, correction?: string, demand_kinds?: ReadonlyArray<string>, id?: unknown,
 *   argument?: string, source?: unknown, hypothesis?: string, version?: unknown, levels?: ReadonlyArray<string>,
 *   tie_id?: unknown }} RefusalExtra
 */
/** What this module reads of the active jurisdiction profiles' combined view (jurisdictions R12–R16).
 *  @typedef {{ readonly lawful_demands?: ReadonlyArray<LawfulDemand>, readonly identifier_schemes?: ReadonlyArray<IdentifierScheme> }} ProfilesView */
/** A scheme identifier an entity holds (entities R44), as this module compares it.
 *  @typedef {{ scheme: string, id: unknown, normal: string, valid: Members | null }} Identifier */
/** A validity as this module stores it in `valid_json` (R9). @typedef {{ from: unknown, to: unknown, precision: string, zone: string }} StoredValidity */
/** Why a citation is refused (R9; R1's evidence): its code and detail, or content's own refusal of the extent.
 *  @typedef {Members & { reason: unknown, detail: unknown }} CitationRefusal */
/** A claim as the reads answer it (R1, R5). @typedef {{ claim_id: string, a: string, b: string, kind: string, basis: string,
 *  grade: string, why: string, evidence: unknown, note: string, project: string | null,
 *  valid: { from: string | null, to: string | null }, by: string | null, at: string,
 *  withdrawn: { by: string | null, at: string, reason: string | null } | null }} ClaimView */
/** The identity cluster as a viewer sees it (R5, R6). @typedef {{ state: "linked" | "undetermined", why?: Why,
 *  members: string[], links: ClaimView[], unsure: ClaimView[], not_same_as: ClaimView[], truncated: boolean }} Cluster */
/** What an act's withdrawal takes (R4, R11, R20). @typedef {{ reason?: unknown, by?: unknown }} WithdrawArgs */
/** What `claimIdentity` takes (R1–R3), each member as the caller hands it.
 *  @typedef {{ a?: unknown, b?: unknown, kind?: unknown, basis?: unknown, evidence?: unknown, project?: unknown,
 *    note?: unknown, by?: unknown }} ClaimArgs */
/** A birth or death fact a candidates comparison reads (R7). @typedef {{ fact_id: string, kind: string, value: string,
 *  capture_sha: string, question: string | null }} LifeFact */
/** What a person's record holds for a candidates comparison (R7). @typedef {{ names: unknown[], identifiers: Identifier[],
 *  posts: Array<{ line_id: unknown, to: unknown }>, life: LifeFact[] }} Profile */
/** What `recordPersonFact` takes (R9, R10), each member as the caller hands it.
 *  @typedef {{ person?: unknown, kind?: unknown, value?: unknown, valid?: unknown, citation?: unknown, question?: unknown,
 *    by?: unknown }} PersonFactArgs */
/** What `expunge` takes (R12), each member as the caller hands it.
 *  @typedef {{ id?: unknown, ground?: unknown, demandKind?: unknown, order?: unknown, reason?: unknown, by?: unknown }} PersonExpungeArgs */
/** The two tables a person fact is held in (R9, R10). @typedef {"person_facts" | "person_contacts"} FactTable */
/** A person fact as the reads answer it (R9, R10). @typedef {{ fact_id: string, member: string, kind: string, value: string,
 *  valid: unknown, question: string | null, citation: { captureSha: string, extent: unknown }, grade: string | null,
 *  by: string | null, at: string, withdrawn: { by: string | null, at: string, reason: string | null } | null,
 *  publishable?: false }} FactView */
/** The key of a row an expunge removes (R12). @typedef {{ source: string, person: string } | { fact_id: string }
 *  | { claim_id: string } | { tie_id: string }} ExpungeKey */
/** The row an expunge removes (R12), by its table and key. @typedef {{ table: "source_person_links", key: { source: string, person: string } }
 *  | { table: FactTable, key: { fact_id: string } } | { table: "identity_claims", key: { claim_id: string } }
 *  | { table: "member_ties", key: { tie_id: string } }} ExpungeTarget */
/** An item of `recordedBy`, with the canonical extent it is ordered by. @typedef {RecordedByItem & { canonical: string | undefined }} RecordedItem */
/** A line as a read answers it, naming the cluster member it is held on (R13, R15); each member as lines answered it.
 *  @typedef {{ member: string, line_id: unknown, kind: unknown, from: unknown, to: unknown, capacity: unknown,
 *    title: string | null, valid: unknown, grade: { assertion: unknown, ends: unknown }, citation: unknown,
 *    current_through?: string }} LineItem */
/** An issuer's scheme identifier as a credential answers it (R15). @typedef {{ scheme: string, id: unknown, valid: Members | null }} IssuerId */
/** A credential's issuer identifier (the first in the profile's scheme order, and all of them when more than one), or
 *  null with why (R15); it carries nothing of the line it is set beside (no `current_through`).
 *  @typedef {{ issuer_identifier: null, issuer_identifier_why: string, current_through?: never }
 *  | { issuer_identifier: IssuerId, issuer_identifiers?: IssuerId[], current_through?: never }} IssuerFields */
/** An item of `credentialsOf` (R15): a line, and a `credentialed_by` line with its issuer's identifier beside it.
 *  @typedef {LineItem | (LineItem & { issuer_identifier: null, issuer_identifier_why: string })
 *    | (LineItem & { issuer_identifier: IssuerId, issuer_identifiers?: IssuerId[] })} CredentialItem */
/** A statement or act of the cluster's (R16), each member as events answered it.
 *  @typedef {{ event_id: string, kind: unknown, when: unknown, members: string[], as: string[] }} StatementItem */
/** A money fact of an interest (R15), each member as money answered it. @typedef {{ member: string, side: "payee" | "payer",
 *  fact_id: unknown, kind: unknown, amount: unknown, as_read: unknown, currency: unknown, period: unknown, from: unknown,
 *  to: unknown, grade: unknown, source: unknown, citation: unknown }} MoneyItem */
/** What the directory counts of an entity's mentions (R37). @typedef {{ documents: Set<SqlValue | undefined>,
 *  questions: Set<SqlValue | undefined>, projects: Set<SqlValue | undefined>, newest: string | null }} Tally */
/** A directory row's order key, as its cursor carries it (R37). @typedef {{ mine: boolean, newest_added: string | null, entity: string }} DirectoryKey */
/** A person holding an office today (R41). @typedef {{ entity: string, label: unknown }} Holder */
/** A post a person holds today, with its office and body (R37). @typedef {{ line_id: unknown, title: string | null, capacity: unknown,
 *  office: { entity: unknown, label: unknown }, body: { entity: unknown, label: unknown } | null }} DirectoryPost */
/** Who a directory row is today (R37, R38): an organisation's kind, sector and note with who wrote it, or a person's
 *  posts. @typedef {{ kind: unknown, sector: unknown, note: unknown, note_by: string | null, machine: boolean }
 *  | { posts: DirectoryPost[] }} DirectoryToday */
/** A directory row's look (R37, R38, R41): its name, the words `q` matches, its posts and who it is today.
 *  @typedef {{ name: unknown, words: string[], posts: DirectoryPost[], today: DirectoryToday, holders?: Holder[] }} DirectoryLook */
/** A row the directory follows (R37). @typedef {DirectoryKey & { kind: SqlValue | undefined, t: Tally, look?: DirectoryLook }} DirectoryRow */
/** A post a staffing read answers (R18), each member as lines answered it. @typedef {{ unit: string, person: unknown,
 *  line_id: unknown, capacity: unknown, valid: unknown, grade: { assertion: unknown, ends: unknown }, citation: unknown }} StaffItem */
/** A check's result as `op=interestchecks` answers it and R25's listeners are told it (R24): the machine's, "Noticed".
 *  @typedef {{ result_id: string, check: string, version: number, name: string, project: string | null, derivation: StoredDerivation,
 *    denominator: { label: string, counted: number | null }, at: string, by: string, layer: string, label: string,
 *    mark: string, detail: string }} ResultView */
/** What a `neighbours` read is handed (connection-grammar R6–R8), each member as the walk hands it; `host` the state
 *  the default registry's entry reads through. @typedef {{ node?: unknown, kinds?: unknown, at?: unknown, page?: unknown,
 *  viewer?: unknown, scope?: unknown, host?: unknown }} NeighboursIn */
/** One hop in connection-grammar's shape (R26): a claim, evidentiary, its evidence and grade the claim's.
 *  @typedef {{ id: string, from: string, to: string, kind: string, owner: string, valid: { from: string | null, to: string | null,
 *    precision: string, zone: string }, evidence: Array<{ source: string, extent: unknown, end: string } | { source: string, statement: string }>,
 *    grade: { assertion: string, ends: string[] }, derived: null, why: string, undetermined?: { why: KeyedWhy | Why } }} Hop */
/** Who withdrew an act, when and why (R4, R11, R20). @typedef {{ by: string | null, at: string, reason: string | null }} Withdrawn */
/** A claim `claimIdentity` recorded (R1, R2): its id, kind, the grade its basis earned, the sentence why, and when.
 *  @typedef {{ ok: true, claim_id: string, kind: string, grade: "A" | "B" | "C" | "D", why: string, at: string }} ClaimRecorded */
/** R1's `NO_EVIDENCE` for an end whose citation is refused: the end, the citation refusal's detail as it gave it, and
 *  that refusal's code as `cause`. @typedef {{ ok: false, reason: "NO_EVIDENCE", detail: unknown, end: string, cause: unknown }} EvidenceRefusal */
/** What `claimIdentity` answers (R1–R3): the claim recorded, or a refusal that wrote nothing (record-core's
 *  `MINT_EXHAUSTED` among them). @typedef {ClaimRecorded | Refusal | EvidenceRefusal | NoSuchEntityRefusal
 *  | NoSuchProjectRefusal<string> | MintExhausted} ClaimAnswer */
/** A fact `recordPersonFact` recorded (R9, R10): as held, its question (R9) as asked, `publishable: false` on an
 *  address or contact. @typedef {{ ok: true, fact_id: string, person: string, kind: string, value: string,
 *  valid: StoredValidity, question: {} | null, at: string, publishable?: false }} FactRecorded */
/** R9's refusal of a citation: `NO_CITATION`, or content's own refusal of the extent as content gave it, with its
 *  catalogue row where it carries one. @typedef {{ ok: false, reason: unknown, detail: unknown, code?: {},
 *  check?: unknown, translation?: unknown }} CitationRefused */
/** What `recordPersonFact` answers (R9, R10): the fact recorded, or a refusal that wrote nothing.
 *  @typedef {FactRecorded | Refusal | CitationRefused | NoSuchEntityRefusal | MintExhausted} FactAnswer */
/** A value `expunge` removed (R12): the rows removed, record-core's tombstone, and the reason given.
 *  @typedef {{ ok: true, removed: number, tombstone: Tombstone, reason: string }} Expunged */
/** What `expunge` answers (R12): the value removed, or a refusal (this module's, membership's `NOT_AN_ADMIN`, or
 *  record-core's own) that removed nothing. @typedef {Expunged | Refusal | NotAnAdmin | RecordRefusal} ExpungeAnswer */
/** A tie `declareTie` recorded (R20). @typedef {{ ok: true, tie_id: string, member: string, entity: string, kind: string,
 *  attribution: string, at: string }} TieDeclared */
/** What `declareTie` answers (R20): the tie recorded, or a refusal that wrote nothing.
 *  @typedef {TieDeclared | Refusal | NoEntityRefusal | NoSuchEntityRefusal | MintExhausted} TieAnswer */
/** A person not registered, as a read answers it (R14). @typedef {{ ok: true, found: false, entity_id: string }} NotRegistered */
/** The identity cluster a read states (R13). @typedef {{ state: "linked" | "undetermined", why?: Why, members: string[],
 *  truncated: boolean }} ClusterStated */
/** An identity claim as the person read lists it (R39, R43), each column as the claims table holds it.
 *  @typedef {{ claim_id: SqlValue | undefined, a: SqlValue | undefined, b: SqlValue | undefined, kind: SqlValue | undefined,
 *  basis: SqlValue | undefined, grade: SqlValue | undefined, why: SqlValue | undefined, by: SqlValue | undefined,
 *  at: SqlValue | undefined }} ClaimOnPage */
/** A duty binding the person at the date (R14), as duties answered it, with the cluster member it is held on.
 *  @typedef {Members & { member: string }} DutyItem */
/** An item whose validity does not settle the date (R14, R40), with its reason.
 *  @typedef {(DutyItem | FactView | LineItem) & { undetermined: { why: Why | OwnerWhy } }} UnsettledItem */
/** A person as of a date (R13, R14, R39, R44, R12). `at` is the date as asked.
 *  @typedef {{ ok: true, found: true, entity_id: string, at: {}, cluster: ClusterStated, claims: ClaimOnPage[],
 *  claims_truncated: boolean, names: Array<{ member: string, name: unknown, from: string }>, facts: FactView[],
 *  withdrawn_facts: FactView[], posts: LineItem[], duties: DutyItem[], undetermined: UnsettledItem[],
 *  removed: Array<{ ground: string, at: string, by: string }>, truncated: { names: boolean, facts: boolean, posts: boolean,
 *  duties: boolean, undetermined: boolean, removed: boolean, withdrawn_facts: boolean }, limit: number, detail: string }} PersonRead */
/** What `personAt` answers (R13, R14): the person as of the date, one not registered, or a refusal.
 *  @typedef {PersonRead | NotRegistered | Refusal | NoEntityRefusal} PersonAnswer */
/** A `person_facts` row as `personFactRows` hands it (R33's `person_facts`, export `yes`): the fact's id, person, kind,
 *  value as the cited document states it, its citing capture, and the cited extent as this module stored it (JSON text).
 *  @typedef {{ fact_id: string, person: string, kind: string, value: string, capture_sha: string, extent_json: string }} PersonFactRead */
/** The SQL handle `personFactRows` reads over: a store holding this module's tables, its rows as the store hands them.
 *  @typedef {{ exec(query: string, ...bindings: unknown[]): Iterable<unknown> }} RowsHandle */
/** events R49's two own refusals (K2116): their code, and no catalogue row.
 *  @typedef {{ ok: false, refused: string, code: string, reason: string, why: string }} ShapeRefusal */
/** A result's derivation as `#recordResult` writes it to `derivation_json` and the read decodes it back (R23): the check,
 *  its version, the match's derivation and the rows it rests on. @typedef {Derivation & { check: string, version: number,
 *  rows: RowRef[] }} StoredDerivation */
/** An item `recordedBy` answers (R36; events R49's shape). @typedef {{ module: string, record: string, kind: string, field: string,
 *  extent: unknown, relation: string | null, by: string | null, at: string, withdrawn: boolean }} RecordedByItem */
/** What `peopleDirectory` takes (R37, R41), each member as the caller hands it; the read only reads them.
 *  @typedef {{ readonly q?: unknown, readonly show?: unknown, readonly office?: unknown, readonly namedIn?: unknown,
 *    readonly since?: unknown, readonly cursor?: unknown, readonly limit?: unknown, readonly viewer?: unknown }} DirectoryArgs */
/** A row of the directory's page (R37, R41). @typedef {{ entity: string, kind: SqlValue | undefined, name: unknown,
 *  today: DirectoryToday, documents: number, questions: number, projects: number, newest_added: string | null,
 *  mine: boolean, holders?: Holder[] | undefined }} DirectoryEntry */
/** A member's tie as its member and administrators read it (R20). @typedef {{ tie_id: string, member: string, entity: string,
 *  kind: string, note: string, attribution: string, at: string, withdrawn: Withdrawn | null }} TieView */
/** A check as `checkResults` answers it (R24): gated with why, or its open results.
 *  @typedef {{ check: string, version: number, name: string, machine: boolean, denominator: string }
 *    & ({ gated: true, reason: string } | { gated: false, results: ResultView[], count: number, truncated: boolean })} CheckResults */
/** What `defineCheck` takes (R22), each member as the caller hands it; the act only reads them.
 *  @typedef {{ readonly name?: unknown, readonly condition?: unknown, readonly denominator?: unknown, readonly project?: unknown,
 *    readonly check?: unknown, readonly by?: unknown }} CheckArgs */
/** A check as `listChecks` answers it (R22). @typedef {{ check: string, version: number, name: string, condition: unknown,
 *  denominator: string, project: string | null, machine: boolean, by: string | null, at: string, open: boolean }} CheckView */
/* The rows of this module's own tables (schema.mjs), as its statements read them back. */
/** An `identity_claims` row (R1–R4). @typedef {{ claim_id: string, a: string, b: string, kind: string, basis: string,
 *  grade: string, why: string, evidence_json: string | null, note: string, project: string | null, valid_from: string | null,
 *  valid_to: string | null, by_actor: string | null, at: string, withdrawn_by: string | null, withdrawn_at: string | null,
 *  withdrawn_reason: string | null }} ClaimRow */
/** A `person_facts` or `person_contacts` row (R9). @typedef {{ fact_id: string, person: string, kind: string, value: string,
 *  valid_json: string, capture_sha: string, extent_json: string, by_actor: string | null, at: string,
 *  withdrawn_by: string | null, withdrawn_at: string | null, withdrawn_reason: string | null, question: string | null }} FactRow */
/** A `member_ties` row (R20). @typedef {{ tie_id: string, member: string, entity: string, kind: string, note: string,
 *  attribution: string, at: string, withdrawn_by: string | null, withdrawn_at: string | null, withdrawn_reason: string | null }} TieRow */
/** A `source_person_links` row (R21). @typedef {{ source: string, person: string, evidence: string, sight_json: string,
 *  by_actor: string | null, at: string }} LinkRow */
/** An `interest_checks` row (R22). @typedef {{ check_id: string, version: number, name: string, condition_json: string,
 *  denominator: string, project: string | null, machine: number, by_actor: string | null, at: string }} CheckRow */
/** An `interest_check_gates` row (R24). @typedef {{ check_id: string, version: number, gold_set: string,
 *  false_alarm_rate: number, by_actor: string | null, at: string }} GateRow */
/** An `interest_check_results` row (R23). @typedef {{ result_id: string, check_id: string, version: number,
 *  project: string | null, derivation_json: string, denominator: string, told: number, at: string }} ResultRow */
/** A statement's one-column `SELECT 1 AS x` row: something is held. @typedef {{ x: number }} HeldRow */
/** A refusal this module answers: a false `ok`, its code, a detail sentence, and the extras.
 *  @typedef {{ ok: false, reason: string, detail: string } & RefusalExtra} Refusal */

const MODULE = "people";

/* The closed vocabularies (R1, R9, R20, R12). */
/** A claim's basis (R2). @typedef {"identifier" | "corroborated_name" | "name" | "testimony"} ClaimBasis */
/** @type {ReadonlyArray<string>} */
export const CLAIM_KINDS = Object.freeze(["same_as", "not_same_as", "unsure"]);
/** @type {ReadonlyArray<ClaimBasis>} */
export const CLAIM_BASES = Object.freeze(["identifier", "corroborated_name", "name", "testimony"]);
/* R2 (K1488): each basis earns exactly one grade. */
/** @type {Readonly<{ identifier: "A", corroborated_name: "B", name: "C", testimony: "D" }>} */
export const BASIS_GRADE = Object.freeze({ identifier: "A", corroborated_name: "B", name: "C", testimony: "D" });
/* R1, R7 (I-32, DEC-384): the entity kinds an identity claim can join: persons and the organisation kinds, two of one kind. */
/** @type {ReadonlyArray<string>} */
export const CLAIM_ENTITY_KINDS = Object.freeze(["person", ...ORGANISATION_KINDS]);
/** @type {ReadonlyArray<string>} */
export const FACT_KINDS = Object.freeze(["name", "birth", "death", "locality", "address", "contact"]);
/** @type {ReadonlyArray<string>} */
export const CONTACT_KINDS = Object.freeze(["address", "contact"]);
/* R9 (C7, K4303): the fact kinds an organisation (institution, body, movement) takes; birth, death and locality are a person's. */
/** @type {ReadonlyArray<string>} */
export const ORGANISATION_FACT_KINDS = Object.freeze(["name", "address", "contact"]);
/** @type {ReadonlyArray<string>} */
export const TIE_KINDS = Object.freeze(["employer", "relative", "business", "other"]);
/* R20 (K1490; case-disclosures R27): the attribution levels a member chooses for a tie's disclosure. */
/** @type {ReadonlyArray<string>} */
export const ATTRIBUTION_LEVELS = Object.freeze(["group", "project", "cover", "name"]);
/** @type {ReadonlyArray<string>} */
export const EXPUNGE_GROUNDS = Object.freeze(["unlawful", "confidential", "court_order", "lawful_demand"]);
/* R26 (K1486): the members' words for the identity kinds. */
/** @type {ReadonlyArray<{ kind: string, word: string, class: string }>} */
export const IDENTITY_KIND_WORDS = Object.freeze([
  { kind: "same_as", word: "same person?", class: "evidentiary" },
  { kind: "not_same_as", word: word("label.identityclaimkinds.not_same_as"), class: "evidentiary" },
  { kind: "unsure", word: word("label.identityclaimkinds.unsure"), class: "evidentiary" },
]);
/* R29 (K1471, K1473, K1486): words no outward text of this module uses. */
/** @type {ReadonlyArray<string>} */
export const FORBIDDEN_WORDS = Object.freeze(["knows", "conflict", "suspicious", "most connected"]);

/* The bounds. R5: a cluster's members and claims; R17: every list a read answers; R7: candidates. */
export const CLUSTER_MEMBERS_MAX = 500;
export const CLUSTER_CLAIMS_MAX = 1000;
export const READ_LIST_MAX = 500;
export const CANDIDATES_DEFAULT = 50;
export const CANDIDATES_MAX = 200;
/* R36 (events R49): a read by capture and extent answers 1–500 items, 100 when no limit is given. */
export const RECORDED_BY_DEFAULT = 100;
export const RECORDED_BY_MAX = 500;
/* R37 (DEC-203): the directory's page, its filters and the kinds it lists (entities' person and organisation kinds). */
export const DIRECTORY_DEFAULT = 50;
export const DIRECTORY_MAX = 200;
export const DIRECTORY_Q_MAX = 200;
/* R41 (DEC-330 A50): `show` also lists the record's other kinds; `everything` is every kind of entities R1 but `proceeding`, which
   has its screen of its own. `both` (people and organisations) stays the default. */
/** What a directory shows (R37, R41). @typedef {"both" | "people" | "organisations" | "offices" | "ordinances" | "contracts" | "funds" | "sources" | "everything"} DirectoryShow */
/** @type {ReadonlyArray<DirectoryShow>} */
export const DIRECTORY_SHOW = Object.freeze(["both", "people", "organisations", "offices", "ordinances", "contracts", "funds", "sources", "everything"]);
export const DIRECTORY_HOLDERS_MAX = 5;
/** @type {ReadonlyArray<number>} */
export const DIRECTORY_SINCE = Object.freeze([30, 90, 365]);
/** @type {ReadonlyArray<string>} */
const ORG_KINDS = ORGANISATION_KINDS;
/** @type {Readonly<{ people: ReadonlyArray<string>, organisations: ReadonlyArray<string>, both: ReadonlyArray<string>,
 *  offices: ReadonlyArray<string>, ordinances: ReadonlyArray<string>, contracts: ReadonlyArray<string>, funds: ReadonlyArray<string>,
 *  sources: ReadonlyArray<string>, everything: ReadonlyArray<string> }>} */
const SHOW_KINDS = Object.freeze({
  people: ["person"], organisations: [...ORG_KINDS], both: ["person", ...ORG_KINDS], offices: ["office"], ordinances: ["ordinance"],
  contracts: ["contract"], funds: ["fund", "program"], sources: ["source"], everything: ENTITY_KINDS.filter((k) => k !== "proceeding"),
});
/* R24 (K1504, M-C8): a machine check's results are shown only at a measured false-alarm rate at most this. */
export const GATE_RATE_MAX = 0.2;
/* R24 (DEC-131; N694, K1863): the mark every answered check result carries where it reaches a member, DEC-131's words
   exactly, and the member-facing sentence that begins with it. */
export const HINT_MARK = word("mark.hint.label");
export const HINT_DETAIL = word("people.check_noticed_hint", { hint_mark: String(HINT_MARK) });
/* R2 (K1488): the people line kinds a name match is corroborated by. */
/** @type {ReadonlyArray<string>} */
const STATEMENT_ROLES = Object.freeze(["decider", "signatory", "implementer", "author"]);
const TEXT_MAX = 2000;
/** @type {ReadonlyArray<string>} */
const RELATIONS = ["same", "narrower", "wider"];
/** @type {ReadonlyArray<FactTable>} */
const FACT_TABLES = ["person_facts", "person_contacts"];
/** @type {ReadonlyArray<string>} */
const PRECISIONS = ["day", "minute", "second", "edtf"];
/** @type {ReadonlyArray<string>} */
const EDGES = ["start", "end"];
/* The machine's reading viewer: a machine credential sees every row (membership R43), for evaluating checks. */
const MACHINE_VIEWER = "class:daemon";

/* Whether `v` is a string with something written in it; where its kind is needed, `typeof` narrows it beside. */
/** @param {unknown} v @returns {boolean} */
const filled = (v) => typeof v === "string" && v.trim() !== "";
/** @param {unknown} v @returns {v is Members} */
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
/** @param {unknown} v @returns {v is List} */
const isList = (v) => Array.isArray(v);
/* Whether `v` is one of `list` (`includes`, which never matches a value of another type). */
/** @template {string | number} T @param {ReadonlyArray<T>} list @param {unknown} v @returns {v is T} */
const oneOf = (list, v) => list.some((x) => x === v);
/* A condition `conditionError` accepts (R22). */
/** @param {unknown} c @returns {c is Condition} */
const isCondition = (c) => !conditionError(c);
/** @param {unknown} v @param {number} [max] @returns {string} */
const clean = (v, max = TEXT_MAX) => (typeof v === "string" ? v.trim().slice(0, max) : "");
/** @param {string} reason @param {string} detail @param {RefusalExtra} [extra] @returns {Refusal} */
const refuse = (reason, detail, extra = {}) => ({ ok: false, reason, detail, ...extra });
/* R40 (N1226): an undetermined answer's reason is a key with its fills, `{key, vars}`, drawn through `word(key, vars)`;
   never English. A reason an owner answers (civil-time, lines, events, duties) is passed on as that owner answers it. */
/** @param {string} key @param {WhyVars} [vars] @returns {Why} */
const why = (key, vars = {}) => ({ key, vars });
/** @param {unknown} w @returns {w is KeyedWhy} */
const isKeyed = (w) => isObj(w) && filled(w.key);
/** @param {unknown} w @returns {w is OwnerWhy} */
const answered = (w) => filled(w) || isKeyed(w);
/* R40 (K3865): the sentence a reason reads as, through `word`, for a composed key's `{why}` fill (lines R21 takes its
   owner's reason as text); an owner's sentence is itself, and a key `word` cannot read is null. */
/** @param {unknown} w @returns {string | null} */
const sentenceOf = (w) => {
  if (typeof w === "string" && filled(w)) return w;
  try { return isKeyed(w) ? word(w.key, isObj(w.vars) ? w.vars : {}) : null; } catch { return null; }
};
/* R40 (connection-grammar R6): a hop's undetermined reason is a `{key, vars}`; an owner's reason that is no key is the
   owner's failure to say why, answered with `key` instead. */
/** @param {unknown} w @param {string} key @returns {KeyedWhy | Why} */
const keyedReason = (w, key) => (isKeyed(w) ? w : why(key));
/* N617: every act is recorded under the control plane's stamp; a row never carries a null `by`. */
/** @param {string} what @returns {Refusal} */
const noBy = (what) => refuse("NO_BY", `${what} is recorded under the act's stamped author (by); with none, nothing was written`);
/* This module's own JSON columns, read back (a NULL column reads as JSON's null, as `JSON.parse` reads it). */
/** @param {string | null | undefined} v @returns {unknown} */
const json = (v) => { try { return JSON.parse(String(v)); } catch { return null; } };
/* An owner's list answer: its items, or none for a refusal. Each item is an object its owner answered. */
/** @param {unknown} r @returns {ReadonlyArray<Members>} */
const listOf = (r) => {
  if (!r || (isObj(r) && r.ok === false)) return [];
  if (isObj(r)) for (const k of ["items", "lines", "events", "facts", "duties", "statements", "identifiers"]) { const v = r[k]; if (isList(v)) return v.filter(isObj); }
  return isList(r) ? r.filter(isObj) : [];
};
/** @param {Members} l @returns {unknown} */
const lineId = (l) => l.line_id ?? l.id ?? null;
/** @param {Members} l @returns {unknown} */
const lineFrom = (l) => l.from ?? l.from_entity ?? null;
/** @param {Members} l @returns {unknown} */
const lineTo = (l) => l.to ?? l.to_entity ?? null;
/** @param {Members} e @returns {unknown} */
const eventId = (e) => e.event_id ?? e.id ?? null;
/** @param {Members} f @returns {unknown} */
const factIdOf = (f) => f.fact_id ?? f.id ?? null;
/** @param {unknown} p @returns {unknown} */
const partyEntity = (p) => (isObj(p) ? p.entity ?? null : typeof p === "string" ? p : null);
/** @param {unknown} roles @returns {string[]} */
const roleNames = (roles) => (isList(roles) ? roles.map((r) => (isObj(r) ? r.role : r)).filter((v) => typeof v === "string").filter(filled) : []);
/* The `by` of an act as a member id: a machine stamp names no member. */
/** @param {unknown} by @returns {string | null} */
const memberOf = (by) => (typeof by !== "string" || !by.trim() || isMachineIdentity(by) ? null
  : by.startsWith("member:") ? by.slice(7) || null : by.trim());
/* The member a viewer names: the founder's two spellings, `member:<id>`, or none (a machine, or no viewer). */
/** @param {unknown} viewer @returns {string | null} */
const viewerMember = (viewer) => (viewer === "admin" ? "admin"
  : typeof viewer === "string" && viewer.startsWith("member:") && viewer.length > 7 ? viewer.slice(7) : null);
/* A bound of one list (R17): at most `max`, `truncated` when one more was there. */
/** @template T @param {ReadonlyArray<T>} items @param {number} [max] @param {boolean} [truncated] @returns {{ items: T[], truncated: boolean }} */
const bounded = (items, max = READ_LIST_MAX, truncated = false) =>
  ({ items: items.slice(0, max), truncated: truncated || items.length > max });

/** @type {WeakMap<object, People>} */
const instances = new WeakMap();
/** @type {Set<WeakRef<People>>} */
const live = new Set();           /* R26 (K1563 (1)): every instance made in this isolate, weakly held */

/** K61, K1563 (1): the one People for a Durable Object's storage. `deps` is read on the first call only: `record`,
 *  `membership`, `entities`, `provenance`, `content`, `sources`, `events`, `lines`, `money`, `duties` (each the real
 *  module on the same host when not given, reached on first use; a dep given as a function is called once, then), and
 *  `registry` (connection-grammar's; the default one when absent), `now`.
 *  @param {PeopleCtx} ctx a Durable Object state (`{storage}`) or its storage
 *  @param {PeopleDeps | null} [deps]
 *  @returns {People} the same instance for every caller over one storage */
export function peopleOf(ctx, deps = {}) {
  const storage = ctx && ctx.storage ? ctx.storage : ctx;
  let p = instances.get(storage);
  if (!p) {
    const d = deps || {};
    const record = d.record ?? recordOf(ctx);
    const membership = d.membership ?? membershipOf(ctx, { record });
    /* provenance, content and duties state a state as their host; a bare storage handed here reaches them as it always
       has (reported to ARCH) */
    const real = {
      /** @type {() => Entities} */
      entities: () => entitiesOf(ctx, { record, membership }),
      /** @type {() => ProvenanceService} */
      provenance: () => provenanceOf(/** @type {PeopleState} as provenance states its host */ (ctx)),
      /** @type {() => Content} */
      content: () => contentOf(/** @type {PeopleState} as content states its host */ (ctx), { record, membership }),
      /** @type {() => Sources} */
      sources: () => sourcesOf(ctx, { record, membership }),
      /** @type {() => Events} */
      events: () => eventsOf(ctx, { record, membership }),
      /** @type {() => Lines} */
      lines: () => linesOf(ctx, { record }),
      /** @type {() => Money} */
      money: () => moneyOf(ctx, { record, membership }),
      /** @type {() => Duties} */
      duties: () => dutiesOf(/** @type {PeopleState} as duties states its host */ (ctx), { record, membership }),
    };
    p = new People(storage, { ...d, record, membership,
                              entities: d.entities !== undefined && d.entities !== null ? d.entities : real.entities,
                              provenance: d.provenance !== undefined && d.provenance !== null ? d.provenance : real.provenance,
                              content: d.content !== undefined && d.content !== null ? d.content : real.content,
                              sources: d.sources !== undefined && d.sources !== null ? d.sources : real.sources,
                              events: d.events !== undefined && d.events !== null ? d.events : real.events,
                              lines: d.lines !== undefined && d.lines !== null ? d.lines : real.lines,
                              money: d.money !== undefined && d.money !== null ? d.money : real.money,
                              duties: d.duties !== undefined && d.duties !== null ? d.duties : real.duties });
    instances.set(storage, p);
  }
  return p;
}

/** R33 (`person_facts`, export `yes`; R9, R11): the person facts held of `persons`, of `kinds`, not withdrawn, in fact
 *  id order, as this module's own table holds them, read over a store's SQL handle for a module that renders the record
 *  from that store (corpus-export). The contact table (R10, export `never`) is never read. It judges no sight: the caller
 *  judges each fact's citing capture. Writes nothing; empty `persons` or `kinds` reads nothing.
 *  @param {RowsHandle} sql a store holding this module's tables
 *  @param {{ persons: ReadonlyArray<string>, kinds: ReadonlyArray<string> }} args
 *  @returns {PersonFactRead[]}
 *  @throws {Error} as the store throws, where it holds no `person_facts` table */
export function personFactRows(sql, { persons, kinds }) {
  /** @type {PersonFactRead[]} */
  const out = [];
  if (!persons.length || !kinds.length) return out;
  for (const row of sql.exec(`SELECT fact_id, person, kind, value, capture_sha, extent_json FROM person_facts
                              WHERE withdrawn_at IS NULL AND person IN (SELECT value FROM json_each(?))
                                AND kind IN (SELECT value FROM json_each(?)) ORDER BY fact_id`,
                             JSON.stringify(persons), JSON.stringify(kinds))) {
    /* this module's own table (its own channel, R2): every column read is NOT NULL text (schema.mjs) */
    if (!isObj(row)) continue;
    const { fact_id, person, kind, value, capture_sha, extent_json } = row;
    if (typeof fact_id === "string" && typeof person === "string" && typeof kind === "string" && typeof value === "string"
        && typeof capture_sha === "string" && typeof extent_json === "string")
      out.push({ fact_id, person, kind, value, capture_sha, extent_json });
  }
  return out;
}

/** The options the constructor reads (`peopleOf` makes each when absent): `record`, `membership`, and the `entities`,
 *  `events` and `lines` services this module always reads through, always given.
 *  @typedef {PeopleDeps & { readonly record: RecordCore, readonly membership: Membership, readonly entities: Lazy<Entities>,
 *    readonly events: Lazy<Events>, readonly lines: Lazy<Lines>, readonly money: Lazy<Money> }} PeopleOpts */
/** A registration of R19's, R25's or R35's: the module, its function and the order it came in. @template F
 *  @typedef {{ module: string, fn: F, seq: number }} Listening */
/** A roster source (R19): asked with the organisation, date and viewer of a staffing read.
 *  @typedef {(args: { organisation: string, at: unknown, viewer: unknown }) => unknown} RosterSource */
/** A result listener (R25). @typedef {(notice: { result: ResultView }) => unknown} ResultListener */
/** A checks-changed listener (R35). @typedef {(notice: { check: string, project: string | null }) => unknown} ChangedListener */
/* The registrations' own checks, written so the checker sees them: `listenerRefusal` answers null only for a function,
   so these restate what it has already checked; any function may be asked as a source or a listener. */
/** @param {unknown} v @returns {v is RosterSource} */
const isRosterSource = (v) => typeof v === "function";
/** @param {unknown} v @returns {v is ChangedListener} */
const isChangedListener = (v) => typeof v === "function";

export class People {
  /** @type {SqlHandle} */ #sql;
  /** @type {RecordCore} */ #record;
  /** @type {Membership} */ #membership;
  /* the used modules' services, each an instance or a function answering it on first use */
  /** @type {Lazy<Entities>} */ #entitiesDep;
  /** @type {Lazy<ProvenanceService> | null} */ #provenanceDep;
  /** @type {Lazy<Content> | null} */ #contentDep;
  /** @type {Lazy<Sources> | null} */ #sourcesDep;
  /** @type {Lazy<Events>} */ #eventsDep;
  /** @type {Lazy<Lines>} */ #linesDep;
  /** @type {Lazy<Money>} */ #moneyDep;
  /** @type {Lazy<Duties> | null} */ #dutiesDep;
  /** @type {Registry} */ #registry;
  /** @type {() => string} */ #now;
  #declared = false;
  /** @type {Listening<RosterSource>[]} */
  #roster = [];          /* R19: {module, fn, seq} in the modules' order */
  /** @type {Listening<ResultListener>[]} */
  #onResult = [];        /* R25: {module, fn, seq} */
  /** @type {Listening<ChangedListener>[]} */
  #onChanged = [];       /* R35: {module, fn, seq} */

  /** @param {PeopleStorage} storage @param {PeopleOpts} [opts] */
  constructor(storage, { record, membership, entities, provenance = null, content = null, sources = null, events,
                         lines, money, duties = null, registry = null, now = null } = /** @type {PeopleOpts} */ ({})) {
    this.#sql = storage.sql;
    this.#record = record;
    this.#membership = membership;
    /* an absent `events`, `lines` or `money` reads as none (null), as an absent `entities` does */
    this.#entitiesDep = entities; this.#provenanceDep = provenance; this.#contentDep = content; this.#sourcesDep = sources;
    this.#eventsDep = events; this.#linesDep = lines; this.#moneyDep = money; this.#dutiesDep = duties;
    this.#now = typeof now === "function" ? now : () => new Date().toISOString();
    this.#registry = registry || defaultRegistry;
    this.#registerOwner(!registry);
  }

  /* Each used module's service: a function given is called once, on first use, and its answer kept. */
  get #entities() { const d = this.#entitiesDep; return typeof d === "function" ? (this.#entitiesDep = d()) : d ?? null; }
  get #provenance() { const d = this.#provenanceDep; return typeof d === "function" ? (this.#provenanceDep = d()) : d ?? null; }
  get #content() { const d = this.#contentDep; return typeof d === "function" ? (this.#contentDep = d()) : d ?? null; }
  get #sources() { const d = this.#sourcesDep; return typeof d === "function" ? (this.#sourcesDep = d()) : d ?? null; }
  get #events() { const d = this.#eventsDep; return typeof d === "function" ? (this.#eventsDep = d()) : d ?? null; }
  get #lines() { const d = this.#linesDep; return typeof d === "function" ? (this.#linesDep = d()) : d ?? null; }
  get #money() { const d = this.#moneyDep; return typeof d === "function" ? (this.#moneyDep = d()) : d ?? null; }
  get #duties() { const d = this.#dutiesDep; return typeof d === "function" ? (this.#dutiesDep = d()) : d ?? null; }

  /* The rows of a statement over this module's own tables, decoded as the row kind it reads (its own channel, R2). */
  /** @template [T=never] @param {string} q @param {unknown[]} a @returns {T[]} */
  #rows(q, ...a) {
    /** @type {unknown[]} the rows as the store hands them back, before they are decoded */
    const held = [...this.#sql.exec(q, ...a)];
    return /** @type {T[]} */ (held);
  }
  /** @template [T=never] @param {string} q @param {unknown[]} a @returns {T | null} */
  #one(q, ...a) { /** @type {T[]} */ const r = this.#rows(q, ...a); return r.length ? r[0] ?? null : null; }
  /* Whether a statement over this module's own tables reads any row (`#one` answers a row, or null). */
  /** @param {string} q @param {unknown[]} a @returns {boolean} */
  #has(q, ...a) { return this.#rows(q, ...a).length > 0; }
  /* The rows of a statement reading another module's tables by their read contracts (entities', record-core's,
     provenance's), each read member by member. */
  /** @param {string} q @param {unknown[]} a @returns {SqlRow[]} */
  #foreignRows(q, ...a) { return [...this.#sql.exec(q, ...a)]; }

  /* ===================================================================== *
   * BOOT (R33, R6, R22)
   * ===================================================================== */

  /** This module's tables at every boot, idempotent; the declarations (R33) once; the shipped checks (R22) once.
   *  @returns {void} @throws {Error} when record-core refuses its tables (`declare`) */
  migrate() {
    const bare = PEOPLE_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
    for (const st of bare.split(";")) { const t = st.trim(); if (t) this.#sql.exec(t); }
    /* a store made before a column was added gains it in place (R9's question, T35) */
    for (const [table, column, decl] of ADDITIVE_COLUMNS)
    {
      /** @type {Array<{ name: string }>} */
      const columns = this.#rows(`PRAGMA table_info(${table})`);
      if (!columns.some((r) => r.name === column)) this.#sql.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${decl}`);
    }
    this.declare();
    this.#installShipped();
  }

  /** R33: every table declared explicitly through record-core's `declareTable`, the cluster cache derived-rebuildable
   *  with its rebuild (R6; record-core R77). Once per instance; a refusal is a wiring defect and throws.
   *  @returns {{ ok: true, already: true } | { ok: true }} @throws {Error} when record-core refuses them */
  declare() {
    if (this.#declared) return { ok: true, already: true };
    const r = this.#record.declareTable(MODULE, [...PEOPLE_TABLES.map((t) => ({ ...t })),
      { name: CLUSTER_TABLE, keys: [], purge: "clear", expunge: "none", export: "admin-only", sight: "group",
        derive: "derived-rebuildable", version_chain: false, key: ["entity_id"], rebuild: () => this.#clusterRows() }]);
    if (r && r.ok === false) throw new Error(`people: record-core refused its tables: ${r.reason}${r.table ? ` (${r.table})` : ""}`);
    this.#declared = true;
    return r;
  }

  /* R22 (K1491): the machine's shipped checks, held once each as version 1 by the machine's stamp. */
  #installShipped() {
    for (const c of SHIPPED_CHECKS) {
      if (this.#has(`SELECT 1 AS x FROM interest_checks WHERE name=? AND machine=1`, c.name)) continue;
      const at = this.#now();
      this.#record.transact(() => {
        const minted = this.#record.allocId("CHK", at.slice(0, 4));
        /* record-core R1, R76: an id handed out, or MINT_EXHAUSTED, which names none (written as none, as it always was) */
        const id = "id" in minted ? minted.id : undefined;
        this.#sql.exec(`INSERT INTO interest_checks (check_id,version,name,condition_json,denominator,project,machine,by_actor,at)
                        VALUES (?,1,?,?,?,NULL,1,?,?)`, id, c.name, JSON.stringify(c.condition), c.denominator, CHECK_MACHINE, at);
        return { ok: true };
      });
    }
  }

  /* ===================================================================== *
   * SIGHT (R31; K1489). The registry of people is group-wide; a fact from a document follows that document; a claim,
   * a check or its result made inside a project follows the project; ties and source links take their own narrowest
   * sight. Every withheld item answers exactly as an absent one.
   * ===================================================================== */

  /** @param {unknown} viewer @returns {boolean} */
  #denied(viewer) { return viewerPredicate(viewer).scope === "DENY"; }
  /** @returns {Refusal} */
  static #noViewer() {
    return refuse("NO_VIEWER", "a read names the member reading, stamped by the control plane; with none, nothing is answered");
  }
  /** @param {unknown} project @param {unknown} viewer @returns {boolean} */
  #seesProject(project, viewer) {
    if (!filled(project)) return !this.#denied(viewer);
    return this.#membership.inSight(project, viewer) === true;
  }
  /** @param {unknown} captureSha */
  #homeOf(captureSha) {
    try { return this.#provenance && typeof this.#provenance.homeOf === "function" ? this.#provenance.homeOf(captureSha) : null; }
    catch { return null; }
  }
  /** @param {unknown} captureSha @param {unknown} viewer @returns {boolean} */
  #seesCapture(captureSha, viewer) {
    if (this.#denied(viewer)) return false;
    const home = this.#homeOf(captureSha);
    return !!home && this.#membership.inSight(home.bundleId, viewer) === true;
  }
  /** @param {unknown} memberId @returns {boolean} */
  #isAdmin(memberId) {
    return filled(memberId) && typeof this.#membership.isAdministrator === "function" && this.#membership.isAdministrator(memberId) === true;
  }
  /* R25: a row of another module the viewer may read, asked of its owner (absent answers alike); an owner not given
     answers as none. */
  /** @param {unknown} row @param {unknown} viewer @returns {boolean} */
  #rowVisible(row, viewer) {
    if (!isObj(row)) return false;   /* reading a member of a row that is no object answers false, as a failed read does */
    try {
      /** @type {unknown} */
      let r;
      if (row.module === "lines") { r = this.#lines.readLine({ lineId: row.id, viewer }); return !!r && !(isObj(r) && (r.ok === false || r.found === false)); }
      if (row.module === "events") { r = this.#events.readEvent({ eventId: row.id, viewer }); return !!r && !(isObj(r) && (r.ok === false || r.found === false)); }
      if (row.module === "money") { r = this.#money?.readFact({ factId: row.id, viewer }); return !!r && !(isObj(r) && (r.ok === false || r.found === false)); }
    } catch { return false; }
    return false;
  }

  /* ===================================================================== *
   * PERSONS (entities' registry; K1452)
   * ===================================================================== */

  /* The registered entity, or null. */
  /** @param {unknown} id @returns {Members | null} */
  #entity(id) {
    try {
      /** @type {unknown} */
      const r = this.#entities.readEntity({ entityId: id });
      return isObj(r) && r.found && isObj(r.entity) ? r.entity : null;
    } catch { return null; }
  }
  /* R1, R9: a person's refusals: NO_SUCH_ENTITY then NOT_A_PERSON, each naming the end when `end` is given. */
  /** @param {unknown} id @param {string | null} [end] */
  #personRefusal(id, end = null) {
    const extra = end ? { end } : {};
    if (typeof id !== "string" || !filled(id) || !this.#entities.has(id)) return noSuchEntity(id ?? null, extra);
    const e = this.#entity(id);
    if (!e || e.kind !== "person") {
      const detail = `${id} is registered as ${e ? `a ${e.kind}` : "something"}, not a person`;
      return end ? refuse("NOT_A_PERSON", detail, { entity_id: id, end }) : refuse("NOT_A_PERSON", detail, { entity_id: id });
    }
    return null;
  }
  /* R1, R7 (I-32): the refusals for an end of a claim or a candidates read: NO_SUCH_ENTITY, then NOT_A_PERSON for a kind no
     claim joins (the code is kept); the entity's kind answers `kind` on success. */
  /** @param {unknown} id @param {string | null} [end] */
  #claimableRefusal(id, end = null) {
    const extra = end ? { end } : {};
    if (typeof id !== "string" || !filled(id) || !this.#entities.has(id)) return noSuchEntity(id ?? null, extra);
    const e = this.#entity(id);
    if (!e || !oneOf(CLAIM_ENTITY_KINDS, e.kind)) {
      const detail = localize("people.index.registered_no_claim_joins", "{id} is registered as {what}, which no identity claim joins (a person or an organisation)", { id: String(id), what: String(e ? `a ${e.kind}` : "something") });
      return end ? refuse("NOT_A_PERSON", detail, { entity_id: id, end }) : refuse("NOT_A_PERSON", detail, { entity_id: id });
    }
    return null;
  }
  /* The live names of a person, as their aliases stand in the registry. */
  /** @param {unknown} id @returns {unknown[]} */
  #names(id) {
    const e = this.#entity(id);
    return e && isList(e.aliases) ? e.aliases.filter((a) => !(isObj(a) && a.withdrawn)).map((a) => (isObj(a) ? a.alias : undefined)) : [];
  }
  /* The other entities of the same kind holding a fold of one of `id`'s names (entities R6), with the name each shares. */
  /** @param {unknown} id @param {unknown} [kind] @returns {Map<unknown, unknown>} */
  #sharingName(id, kind = "person") {
    const out = new Map(/** @type {Array<[unknown, unknown]>} */ ([]));
    for (const name of this.#names(id)) {
      /** @type {unknown} */
      let r;
      try { r = this.#entities.entitiesByAlias({ alias: name }); } catch { r = null; }
      for (const e of isObj(r) && isList(r.entities) ? r.entities : []) {
        if (isObj(e) && e.entity_id !== id && e.kind === kind && !out.has(e.entity_id)) out.set(e.entity_id, name);
      }
    }
    return out;
  }
  /* The scheme identifiers an entity holds (entities R44), not withdrawn, each {scheme, id, normal, valid}. */
  /** @param {unknown} id @returns {Identifier[]} */
  #identifiers(id) {
    /** @type {unknown} */
    let r;
    try { r = typeof this.#entities.identifiersOf === "function" ? this.#entities.identifiersOf(id) : null; } catch { r = null; }
    /** @type {Identifier[]} */
    const out = [];
    for (const x of listOf(r)) {
      const scheme = x.scheme;
      if (!x.withdrawn && typeof scheme === "string" && filled(scheme) && (filled(x.id) || filled(x.normal)))
        out.push({ scheme, id: x.id ?? x.normal, normal: String(x.normal ?? x.id).trim().toLowerCase(), valid: isObj(x.valid) ? x.valid : null });
    }
    return out;
  }
  /** @returns {ProfilesView} */
  #view() {
    const ids = typeof this.#record.getSetting === "function" ? this.#record.getSetting("jurisdiction_profiles") : null;
    const c = combine(Array.isArray(ids) ? ids : []);
    /** @type {ProfilesView} none: the profiles name nothing */
    const none = {};
    return c && c.ok && c.view ? c.view : none;
  }

  /* A date asked as a day, a minute, an instant or a date-time value, as civil-time reads it. */
  /** @param {unknown} at @param {unknown} [zone] */
  static #dateOf(at, zone = "UTC") {
    if (isObj(at)) return at;
    if (typeof at !== "string") return null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(at)) return { value: at, precision: "day", zone };
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(at)) return { value: at, precision: "minute", zone };
    return at;
  }
  /* `in`, `out` or `{undetermined, why}` of a validity at a date (civil-time R22); a validity civil-time cannot read
     answers undetermined with its reason, never in. A validity its owner answers undetermined (a stale bound cache,
     lines R7) stays so. `currentThrough` is the day an open-ended `holds` line is stated current through (lines R21): at
     a date no later than it the line is `in`, and after it stays undetermined. Event bounds are read as their owner
     answers them, with the resolved edge as their `at`. */
  /** @param {unknown} valid @param {unknown} at @param {unknown} [currentThrough] @returns {Judged} */
  static #judge(valid, at, currentThrough = null) {
    if (!isObj(valid)) return { undetermined: true, why: why("people.why.validity_stated") };
    if (valid.undetermined) return { undetermined: true, why: answered(valid.why) ? valid.why : why("people.why.owner_settle_validity") };
    const v = { from: valid.from ?? null, to: valid.to ?? null, precision: valid.precision || "day", zone: valid.zone || "UTC" };
    /** @param {{ from: unknown, to: unknown, precision: unknown, zone: unknown }} x @returns {Judged} */
    const judge = (x) => {
      try {
        const r = validAt({ valid: x, basis: null }, People.#dateOf(at, x.zone));
        if (r === "in" || r === "out") return r;
        if (r && "refused" in r && r.refused) return { undetermined: true, why: answered(r.why) ? r.why : why("people.why.owner_settle_validity") };
        return { undetermined: true, why: r && answered(r.why) ? r.why : why("people.why.owner_settle_validity") };
      } catch { return { undetermined: true, why: why("people.why.owner_settle_validity") }; }
    };
    const r = judge(v);
    if (r === "in" || r === "out" || typeof currentThrough !== "string" || !filled(currentThrough) || v.to !== null) return r;
    if (judge({ ...v, to: currentThrough, precision: "day" }) === "in") return "in";
    /* lines R21's composed reason takes its owner's as text; an owner's key is passed on as it answered (R40) */
    const owner = sentenceOf(r.why);
    return { undetermined: true, why: owner !== null ? why("lines.why.stated_current_through", { why: owner, day: currentThrough }) : r.why };
  }
  /* R9: a validity as civil-time's value, or the bound it refuses. */
  /** @param {unknown} valid @returns {{ refused: "valid" | "precision" | "from" | "to", why: string } | { refused?: undefined, valid: StoredValidity }} */
  static #validity(valid) {
    if (!isObj(valid)) return { refused: "valid", why: "a validity is {from, to, precision, zone}" };
    const precision = valid.precision || "day";
    if (!oneOf(PRECISIONS, precision)) return { refused: "precision", why: word("people.why.precision", { precision: String(precision) }) };
    const zone = typeof valid.zone === "string" && filled(valid.zone) ? valid.zone : "UTC";
    /** @type {ReadonlyArray<"from" | "to">} */
    const sides = ["from", "to"];
    for (const side of sides) {
      const b = valid[side];
      if (b === null || b === undefined) continue;
      if (isObj(b)) {
        if (b.value !== undefined && b.event !== undefined) return { refused: side, why: word("people.why.bound_gives_value") };
        if (filled(b.event) && oneOf(EDGES, b.edge)) continue;
        if (b.value === undefined) return { refused: side, why: word("people.why.event_bound_names") };
      }
      const value = isObj(b) ? b.value : b;
      if (typeof value !== "string") return { refused: side, why: word("people.why.bound_date_value") };
      /** @type {{ earliest: string | null, latest: string | null } | CivilRefusal} */
      let r;
      /* the caller's bound, handed to civil-time as the caller gave it (its own argument, R2 case 4): civil-time states
         its precision and zone as text, and refuses one it cannot read */
      try { r = bounds(/** @type {DateTime} */ ({ value, precision: isObj(b) && b.precision ? b.precision : precision, zone: isObj(b) && b.zone ? b.zone : zone })); }
      catch (e) { r = { refused: "DATE_INVALID", why: String((isObj(e) && e.message) || e) }; }
      if (r && "refused" in r && r.refused) return { refused: side, why: r.why };
    }
    return { valid: { from: valid.from ?? null, to: valid.to ?? null, precision, zone } };
  }

  /* R9 (T35; N698, DEC-164 (4), K1941): a citation as `{captureSha, extent}`, or a match a find answered (retrieval
     R73: `{kind, words, capture_sha, extent, origin}`), read as its capture and extent and nothing else, so being found
     changes no refusal, no grade and no sight. Anything else answers as given, for the refusal to name. */
  /** @param {unknown} c @returns {unknown} */
  static #cited(c) {
    if (!isObj(c)) return c;
    if (filled(c.captureSha)) return { captureSha: c.captureSha, extent: c.extent };
    if (filled(c.capture_sha)) return { captureSha: c.capture_sha, extent: c.extent };
    return c;
  }
  /* A citation `{captureSha, extent}`: a capture the record holds, and an extent content judges (R9; R1's evidence). */
  /** @param {unknown} c @param {string} what @returns {CitationRefusal | null} */
  #citationRefusal(c, what) {
    if (!isObj(c) || typeof c.captureSha !== "string" || !filled(c.captureSha) || !isObj(c.extent))
      return { reason: "NO_CITATION", detail: `${what} cites a captured document and a part of it: {captureSha, extent}` };
    if (!this.#homeOf(c.captureSha))
      return { reason: "NO_CITATION", detail: `${what} names no captured document the record holds` };
    /* content's own judgment of the extent against that capture (content R-extent checks), as lines reads a passage */
    /** @type {unknown} */
    let bad;
    try {
      canonicalExtent(c.extent);
      /* no context read: content's own default one */
      const ctx = this.#content && typeof this.#content.contentContextFor === "function" ? this.#content.contentContextFor(c.captureSha) : undefined;
      bad = checkContentExtent(c.extent, ctx);
    } catch (e) { bad = { reason: "CONTENT_EXTENT_UNREADABLE", detail: String((isObj(e) && e.message) || e) }; }
    if (isObj(bad)) return { ...bad, reason: bad.reason || bad.code || "NO_CITATION", detail: bad.detail || `${what}'s extent is not a part of that capture` };
    return null;
  }
  /* The capture axis of a cited fact (provenance R24–R27): its letter, or null where it is not determined. */
  /** @param {unknown} captureSha @returns {string | null} */
  #captureGrade(captureSha) {
    try {
      const g = this.#provenance && typeof this.#provenance.captureGrade === "function" ? this.#provenance.captureGrade(captureSha) : null;
      return g && oneOf(BASIS_GRADES, g.grade) ? g.grade : null;
    } catch { return null; }
  }

  /* ===================================================================== *
   * IDENTITY CLAIMS (R1–R4; K1488). Linked, never merged (R28).
   * ===================================================================== */

  /** R1–R3. A claim between two registered entities of one kind, its grade earned from its basis.
   *  @param {ClaimArgs} [args] @returns {ClaimAnswer} */
  claimIdentity({ a, b, kind, basis, evidence = null, project = null, note, by = null } = {}) {
    if (typeof a !== "string" || !filled(a) || typeof b !== "string" || !filled(b)) return refuse("NO_ENDS", "a claim names two person records by id: a and b");
    if (a === b) return refuse("SELF_CLAIM", "a claim is between two distinct person records");
    /** @type {Array<[string, string]>} */
    const ends = [[a, "a"], [b, "b"]];
    for (const [id, end] of ends) { const r = this.#claimableRefusal(id, end); if (r) return r; }
    /* I-32: a claim joins two entities of one kind; a person and an organisation, or two kinds of organisation, are not one thing */
    const kindA = this.#entity(a)?.kind, kindB = this.#entity(b)?.kind;
    if (kindA !== kindB)
      return refuse("KIND_MISMATCH", localize("people.index.claim_joins_one_kind", "a claim joins two entities of one kind; {a} is a {kind_a} and {b} is a {kind_b}. Nothing was written", { a: String(a), kind_a: String(kindA), b: String(b), kind_b: String(kindB) }), { kinds: { a: kindA, b: kindB } });
    if (!oneOf(CLAIM_KINDS, kind))
      return refuse("UNKNOWN_CLAIM_KIND", `a claim's kind is one of ${CLAIM_KINDS.join(", ")}`, { kinds: [...CLAIM_KINDS] });
    if (!oneOf(CLAIM_BASES, basis))
      return refuse("UNKNOWN_BASIS", `a claim's basis is one of ${CLAIM_BASES.join(", ")}; its grade is earned from it`, { bases: [...CLAIM_BASES] });
    const machine = isMachineIdentity(by);
    /* R3 (K1443, K1470): the machine records only an identifier claim from source-native data at both ends. */
    if (machine && (basis !== "identifier" || !isObj(evidence) || !isObj(evidence.a) || !isObj(evidence.b)
                    || !filled(evidence.a.captureSha) || !filled(evidence.b.captureSha)))
      return refuse("MACHINE_CLAIM_REFUSED", "the machine records only an identifier claim from source-native data with "
        + "identifiers at both ends; any other claim is a member's act");
    const given = isObj(evidence) ? evidence : null;
    const hasEvidence = given !== null && Object.keys(given).length > 0;
    if (basis !== "testimony" && !hasEvidence)
      return refuse("NO_EVIDENCE", `a ${basis} claim carries its evidence: each end's cited record and what it rests on`);
    const why = clean(note);
    if (!why) return refuse("NO_NOTE", "a claim carries a note in the claimant's own words");
    if (typeof project === "string" && filled(project) && !(this.#record.bundleInfo(project) && this.#record.bundleInfo(project)?.type === "project"))
      return noSuchProject(project);
    for (const end of ["a", "b"]) {
      if (!given || !hasEvidence || given[end] === undefined) continue;
      const cited = given[end];
      const bad = this.#citationRefusal(cited, `the evidence for ${end}`);
      if (bad) return { ok: false, reason: "NO_EVIDENCE", detail: bad.detail || `the evidence for ${end} is not a citation the record holds`, end, cause: bad.reason };
      /* a citation the record holds is an object (#citationRefusal) */
      if (isObj(cited) && cited.date !== undefined && !isCalendarDate(cited.date))
        return refuse("NO_EVIDENCE", `the evidence for ${end} states a date that is not a calendar day`, { end });
    }
    const earned = this.#earn(basis, a, b, given && hasEvidence ? given : {});
    if (earned.failed)
      return refuse("IDENTITY_GRADE_UNEARNED", `a ${basis} claim earns grade ${BASIS_GRADE[basis]} only when ${earned.failed}; nothing was written`,
                    { condition: earned.failed, basis });
    if (!filled(by)) return noBy("a claim");
    const grade = BASIS_GRADE[basis];
    const dates = given && hasEvidence ? [isObj(given.a) ? given.a.date : undefined, isObj(given.b) ? given.b.date : undefined].filter((d) => isCalendarDate(d)).sort() : [];
    const [vf, vt] = dates.length === 2 ? dates : [null, null];
    const sentence = People.#why(kind, grade, earned.because);
    const at = this.#now();
    const stamp = String(by);
    const out = this.#record.transact(() => {
      const r = this.#record.allocId("IDC", at.slice(0, 4));
      /* record-core R1, R76: only its MINT_EXHAUSTED carries `ok` (false); an id handed out carries none */
      if (!r || "ok" in r) return r;
      /* allocId's id, text whenever it is not a refusal (record-core R62) */
      const id = String(r.id);
      this.#sql.exec(`INSERT INTO identity_claims (claim_id,a,b,kind,basis,grade,why,evidence_json,note,project,valid_from,valid_to,by_actor,at)
                      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`, id, a, b, kind, basis, grade, sentence,
                     hasEvidence ? JSON.stringify(evidence) : null, why, filled(project) ? project : null, vf, vt, stamp, at);
      this.#rebuildCluster();
      /** @type {ClaimRecorded} */
      const recorded = { ok: true, claim_id: id, kind, grade, why: sentence, at };
      return recorded;
    });
    return out;
  }

  /* R2 (K1488): Civicsmith's sentence, "claimed the same person, grade B, because ...", never "is the same person". */
  /** @param {string} kind @param {string} grade @param {string | undefined} because @returns {string} */
  static #why(kind, grade, because) {
    const said = kind === "same_as" ? word("label.identityclaimkinds.same_as") : kind === "not_same_as" ? word("label.identityclaimkinds.not_same_as")
      : word("people.claimed_unsure_whether");
    return localize("people.index.said_grade_grade_because_because", "{said}, grade {grade}, because {because}", { said: String(said), grade: String(grade), because: String(because) });
  }

  /* R2: the grade's condition, met (`because`) or failed (`failed`, naming the condition). */
  /** @param {ClaimBasis} basis @param {string} a @param {string} b @param {Members} ev
   *  @returns {{ because: string, failed?: undefined } | { failed: string, because?: undefined }} */
  #earn(basis, a, b, ev) {
    if (basis === "testimony") return { because: word("people.member_testified_words") };
    const shared = this.#sharingName(a, this.#entity(a)?.kind).get(b);
    if (basis === "name") {
      if (!shared) return { failed: word("people.two_records_share") };
      return { because: word("people.records_carry_name", { shared: String(shared) }) };
    }
    /* an end's date, as `ev.a && ev.a.date` reads it: a falsy end is itself, any other end that is no object has none */
    const dA = isObj(ev.a) ? ev.a.date : ev.a && undefined, dB = isObj(ev.b) ? ev.b.date : ev.b && undefined;
    if (!isCalendarDate(dA)) return { failed: word("people.evidence_states_date") };
    if (!isCalendarDate(dB)) return { failed: word("people.evidence_states_date_cited") };
    if (basis === "identifier") {
      const want = isObj(ev.identifier) && filled(ev.identifier.scheme) && filled(ev.identifier.id) ? ev.identifier : null;
      if (!want) return { failed: word("people.evidence_names_scheme") };
      const norm = String(want.id).trim().toLowerCase();
      /** @type {Array<[string, string, unknown]>} */
      const ends = [[a, "a", dA], [b, "b", dB]];
      for (const [id, end, day] of ends) {
        const held = this.#identifiers(id).find((x) => x.scheme === want.scheme && x.normal === norm);
        if (!held) return { failed: word("people.holds_scheme_identifier", { end: String(end), scheme: String(want.scheme), id: String(want.id) }) };
        if (held.valid && People.#judge(held.valid, day) !== "in")
          return { failed: word("people.identifier_valid_record", { scheme: String(want.scheme), id: String(want.id), end: String(end), day: String(day) }) };
      }
      return { because: word("people.records_hold_identifier", { scheme: String(want.scheme), id: String(want.id), d_a: String(dA), d_b: String(dB) }) };
    }
    /* corroborated_name: a shared name and the same cited line (the same post, licence, filer or credential) held by
       each, valid at its record's date (civil-time.validAt). */
    if (!shared) return { failed: word("people.two_records_share") };
    const ls = isObj(ev.lines) ? ev.lines : null;
    if (!ls || typeof ls.a !== "string" || !filled(ls.a) || typeof ls.b !== "string" || !filled(ls.b)) return { failed: localize("people.index.evidence_names_cited_line", "the evidence names the cited line held by each record (lines: {a, b})") };
    /** @param {string} id @returns {Members | null} */
    const read = (id) => {
      try {
        /** @type {unknown} */
        const r = this.#lines.readLine({ lineId: id, viewer: MACHINE_VIEWER });
        const l = isObj(r) && r.found ? r.line ?? r : null;
        return isObj(l) ? l : null;
      } catch { return null; }
    };
    const la = read(ls.a), lb = read(ls.b);
    if (!la || la.withdrawn) return { failed: word("people.line_held_withdrawn", { first: String(ls.a) }) };
    if (!lb || lb.withdrawn) return { failed: word("people.line_held_withdrawn", { first: String(ls.b) }) };
    /** @param {Members} l @param {string} p @returns {unknown} */
    const otherOf = (l, p) => (lineFrom(l) === p ? lineTo(l) : lineTo(l) === p ? lineFrom(l) : undefined);
    const oa = otherOf(la, a), ob = otherOf(lb, b);
    if (oa === undefined) return { failed: word("people.line_end", { first: String(ls.a) }) };
    if (ob === undefined) return { failed: word("people.the_line_has_b_at", { second: String(ls.b) }) };
    if (la.kind !== lb.kind || oa !== ob) return { failed: word("people.two_lines_fact") };
    if (People.#judge(la.valid, dA, People.#through(la)) !== "in") return { failed: word("people.line_valid_record", { first: String(ls.a), d_a: String(dA) }) };
    if (People.#judge(lb.valid, dB, People.#through(lb)) !== "in") return { failed: word("people.line_valid_record_date", { second: String(ls.b), d_b: String(dB) }) };
    return { because: word("people.records_carry_name_holds", { shared: String(shared), kind: String(la.kind), oa: String(oa), d_a: String(dA), d_b: String(dB) }) };
  }

  /** R4: a claim withdrawn, never edited or deleted; it links nothing after. No entities row moves (R28).
   *  @param {WithdrawArgs & { claimId?: unknown }} [args]
   *  @returns {Refusal | { ok: true, already: true, claim_id: string, withdrawn: Withdrawn } | { ok: true, claim_id: string, withdrawn: Withdrawn }} */
  withdrawIdentityClaim({ claimId, reason, by = null } = {}) {
    const why = clean(reason);
    if (!why) return refuse("NO_REASON", "a withdrawal says why the claim was wrong; it is kept beside the claim");
    /** @type {{ claim_id: string, withdrawn_by: string | null, withdrawn_at: string | null, withdrawn_reason: string | null } | null} */
    const c = filled(claimId) ? this.#one(`SELECT claim_id, withdrawn_by, withdrawn_at, withdrawn_reason FROM identity_claims WHERE claim_id=?`, claimId) : null;
    if (!c) return refuse("NO_SUCH_CLAIM", "no identity claim with that id is held", { claim_id: claimId ?? null });
    if (c.withdrawn_at)
      return { ok: true, already: true, claim_id: c.claim_id, withdrawn: { by: c.withdrawn_by, at: c.withdrawn_at, reason: c.withdrawn_reason } };
    if (!filled(by)) return noBy("a withdrawal");
    const at = this.#now(), stamp = String(by);
    return this.#record.transact(() => {
      this.#sql.exec(`UPDATE identity_claims SET withdrawn_by=?, withdrawn_at=?, withdrawn_reason=? WHERE claim_id=?`, stamp, at, why, claimId);
      this.#rebuildCluster();
      return { ok: true, claim_id: c.claim_id, withdrawn: { by: stamp, at, reason: why } };
    });
  }

  /* ===================================================================== *
   * THE IDENTITY CLUSTER (R5, R6). Derived from the unwithdrawn same_as claims, cached under record-core's
   * derived-cache convention, read fail-closed.
   * ===================================================================== */

  /* R6: the cache's rows from the claims they derive from: every person an unwithdrawn claim names, with the least id
     of its same_as component. */
  /** @returns {Array<{ entity_id: string, component: string }>} */
  #clusterRows() {
    const parent = new Map(/** @type {Array<[string, string]>} */ ([]));
    /** @param {string} x @returns {string} */
    const find = (x) => {
      /* every id met is a key, and every parent a key, so each `get` here finds its entry */
      for (let p = parent.get(x); p !== undefined && p !== x; p = parent.get(x)) { const g = parent.get(p) ?? p; parent.set(x, g); x = g; }
      return x;
    };
    /** @param {string} x */
    const add = (x) => { if (!parent.has(x)) parent.set(x, x); };
    /** @type {Array<{ a: string, b: string, kind: string }>} */
    const claims = this.#rows(`SELECT a, b, kind FROM identity_claims WHERE withdrawn_at IS NULL`);
    for (const c of claims) {
      add(c.a); add(c.b);
      if (c.kind === "same_as") {
        const ra = find(c.a), rb = find(c.b);
        if (ra !== rb) { if (ra < rb) parent.set(rb, ra); else parent.set(ra, rb); }
      }
    }
    /* Roots are joined smaller-first, so each component's root is its least id. */
    return [...parent.keys()].sort().map((x) => ({ entity_id: x, component: find(x) }));
  }
  /** @returns {{ ok: true, rows: number }} */
  #rebuildCluster() { return this.#record.rebuildDerived(MODULE, CLUSTER_TABLE, null); }

  /* R5, R6: the cluster `entityId` sits in, as `viewer` sees it. Fail-closed: a stale or missing cache row, or one whose
     component differs from the claims' own, answers `undetermined` with why, never a stale cluster. */
  /** @param {string} entityId @param {unknown} viewer @returns {Cluster} */
  #cluster(entityId, viewer) {
    /** @param {"linked" | "undetermined"} state @param {Why | null} [why] @returns {Cluster} */
    const alone = (state, why = null) => ({ state, ...(why ? { why } : undefined), members: [entityId], links: [], unsure: [],
                                            not_same_as: [], truncated: false });
    if (!this.#has(`SELECT 1 AS x FROM identity_claims WHERE (a=? OR b=?) AND withdrawn_at IS NULL LIMIT 1`, entityId, entityId))
      return alone("linked");
    const held = this.#record.readDerived(MODULE, CLUSTER_TABLE, entityId);
    if (!held || held.stale) return alone("undetermined", why("people.identity_cluster_cache"));
    /** @type {Array<{ entity_id: string }>} */
    const inCache = this.#rows(`SELECT entity_id FROM identity_cluster WHERE component=?`, held.row.component);
    const cached = new Set(inCache.map((r) => r.entity_id));
    const live = new Set([entityId]);
    for (let frontier = [entityId]; frontier.length;) {
      /** @type {string[]} */
      const next = [];
      for (const x of frontier) {
        /** @type {Array<{ a: string, b: string }>} */
        const joined = this.#rows(`SELECT a, b FROM identity_claims WHERE (a=? OR b=?) AND kind='same_as' AND withdrawn_at IS NULL`, x, x);
        for (const c of joined)
          for (const y of [c.a, c.b]) if (!live.has(y)) { live.add(y); next.push(y); }
      }
      frontier = next;
    }
    const sameAs = cached.size === live.size && [...live].every((x) => cached.has(x));
    if (!sameAs) return alone("undetermined", why("people.identity_cluster_cache_differs"));
    /* The viewer's own component: only the claims it may see join (R31), bounded (R5). */
    /** @param {ClaimRow} c @returns {boolean} */
    const seen = (c) => this.#seesProject(c.project, viewer);
    /** @type {ClaimView[]} */
    const links = [];
    const members = new Set([entityId]);
    /** @type {Set<string>} */
    const claimIds = new Set();
    let truncated = false;
    for (let frontier = [entityId]; frontier.length && !truncated;) {
      /** @type {string[]} */
      const next = [];
      for (const x of frontier) {
        /** @type {ClaimRow[]} */
        const held = this.#rows(`SELECT * FROM identity_claims WHERE (a=? OR b=?) AND kind='same_as' AND withdrawn_at IS NULL
                                 ORDER BY claim_id`, x, x);
        const rows = held.filter(seen);
        for (const c of rows) {
          if (claimIds.has(c.claim_id)) continue;
          if (claimIds.size >= CLUSTER_CLAIMS_MAX) { truncated = true; break; }
          claimIds.add(c.claim_id);
          links.push(People.#claimView(c));
          for (const y of [c.a, c.b]) {
            if (members.has(y)) continue;
            if (members.size >= CLUSTER_MEMBERS_MAX) { truncated = true; continue; }
            members.add(y); next.push(y);
          }
        }
        if (truncated) break;
      }
      frontier = next;
    }
    const ids = [...members].sort();
    /** @param {ClaimRow} c @returns {boolean} */
    const inside = (c) => members.has(c.a) && members.has(c.b);
    /** @param {string} kind @returns {ClaimRow[]} */
    const touching = (kind) => {
      /** @type {ClaimRow[]} */
      const out = [];
      for (const x of ids) {
        /** @type {ClaimRow[]} */
        const held = this.#rows(`SELECT * FROM identity_claims WHERE (a=? OR b=?) AND kind=? AND withdrawn_at IS NULL ORDER BY claim_id`, x, x, kind);
        for (const c of held)
          if (seen(c) && !out.some((o) => o.claim_id === c.claim_id)) out.push(c);
      }
      return out;
    };
    const apart = touching("not_same_as").filter(inside).map(People.#claimView);
    const unsure = touching("unsure").map(People.#claimView);
    return { state: apart.length ? "undetermined" : "linked",
             ...(apart.length ? { why: why("people.why.claim_joins_two", { apart: apart.map((c) => c.claim_id).join(", ") }) } : undefined),
             members: ids, links, unsure, not_same_as: apart, truncated };
  }

  /** @param {ClaimRow} c @returns {ClaimView} */
  static #claimView(c) {
    return { claim_id: c.claim_id, a: c.a, b: c.b, kind: c.kind, basis: c.basis, grade: c.grade, why: c.why,
             evidence: c.evidence_json == null ? null : json(c.evidence_json), note: c.note, project: c.project ?? null,
             valid: { from: c.valid_from ?? null, to: c.valid_to ?? null }, by: c.by_actor, at: c.at,
             withdrawn: c.withdrawn_at ? { by: c.withdrawn_by, at: c.withdrawn_at, reason: c.withdrawn_reason } : null };
  }

  /** R5: the identity cluster of a person as the viewer sees it, every link a recorded claim.
   *  @param {{ entityId?: unknown, viewer?: unknown }} [args] */
  identityOf({ entityId, viewer = null } = {}) {
    if (typeof entityId !== "string" || !filled(entityId)) return noEntity("an identity cluster is read for one person, by its entity id");
    if (this.#denied(viewer)) return People.#noViewer();
    if (!this.#entities.has(entityId)) return { ok: true, found: false, entity_id: entityId };
    const c = this.#cluster(entityId, viewer);
    return { ok: true, found: true, entity_id: entityId, state: c.state, ...(c.why ? { why: c.why } : undefined),
             members: c.members, links: c.links, unsure: c.unsure, not_same_as: c.not_same_as, truncated: c.truncated,
             limits: { members: CLUSTER_MEMBERS_MAX, claims: CLUSTER_CLAIMS_MAX },
             detail: "each link is a recorded claim with its grade and why; two records stay two ids, linked and never merged" };
  }

  /* R13: the members a read gathers over, as the viewer sees the cluster; an undetermined cluster joins nothing. */
  /** @param {string} entityId @param {unknown} viewer */
  #over(entityId, viewer) {
    const c = this.#cluster(entityId, viewer);
    const members = c.state === "linked" ? c.members : [entityId];
    return { cluster: { state: c.state, ...(c.why ? { why: c.why } : undefined), members: c.members, truncated: c.truncated }, members };
  }

  /* ===================================================================== *
   * CANDIDATES (R7, R8; D167). Explained field by field; no probability, score or rank.
   * ===================================================================== */

  /** R7: the records that share a name or an identifier with a person's, compared field by field; nothing scored.
   *  @param {{ entityId?: unknown, limit?: unknown, viewer?: unknown }} [args] */
  samePersonCandidates({ entityId, limit = CANDIDATES_DEFAULT, viewer = null } = {}) {
    if (!filled(entityId)) return noEntity("candidates are read for one person, by its entity id");
    if (this.#denied(viewer)) return People.#noViewer();
    const bad = this.#claimableRefusal(entityId);
    if (bad) return bad;
    const kind = this.#entity(entityId)?.kind;
    const cap = Math.max(1, Math.min(Math.floor(Number(limit)) || CANDIDATES_DEFAULT, CANDIDATES_MAX));
    const found = new Set(this.#sharingName(entityId, kind).keys());
    for (const idf of this.#identifiers(entityId)) {
      /** @type {unknown} */
      let r;
      try { r = typeof this.#entities.entityByIdentifier === "function" ? this.#entities.entityByIdentifier({ scheme: idf.scheme, id: idf.id }) : null; }
      catch { r = null; }
      /* entities R44: one holder, or `undetermined` with every candidate holding it; each is a candidate here */
      const others = isObj(r) && isList(r.candidates) ? r.candidates
        : [isObj(r) ? r.entity_id ?? (isObj(r.entity) ? r.entity.entity_id : null) : typeof r === "string" ? r : null];
      for (const other of others)
        if (filled(other) && other !== entityId) { const e = this.#entity(other); if (e && e.kind === kind) found.add(other); }
    }
    const ids = [...found].sort();
    const mine = this.#profile(entityId, viewer);
    const candidates = ids.slice(0, cap).map((id) => ({ entity_id: id, fields: People.#compareProfiles(mine, this.#profile(id, viewer)) }));
    return { ok: true, entity_id: entityId, count: candidates.length, candidates, limit: cap, truncated: ids.length > cap,
             detail: "candidates are not claims: each shares a name or an identifier with this person, and each field is "
               + "compared as the record holds it (agrees, differs or absent), with the rows compared. Nothing is scored, "
               + "ranked or written; a claim is a member's act (op=identityclaim)." };
  }

  /* R7: what a person's record holds for the comparison: names, identifiers, posts and life facts. */
  /** @param {unknown} id @param {unknown} viewer @returns {Profile} */
  #profile(id, viewer) {
    /** @type {unknown} */
    const held = this.#lines ? this.#lines.linesOf({ entity: id, kinds: ["holds"], direction: "from", limit: READ_LIST_MAX, viewer }) : null;
    const posts = listOf(held).filter((l) => !l.withdrawn).map((l) => ({ line_id: lineId(l), to: lineTo(l) }));
    /** @type {LifeFact[]} */
    const facts = this.#rows(`SELECT fact_id, kind, value, capture_sha, question FROM person_facts WHERE person=? AND kind IN ('birth','death')
                             AND withdrawn_at IS NULL ORDER BY fact_id`, id);
    const life = facts.filter((f) => this.#seesCapture(f.capture_sha, viewer))
      .map((f) => ({ ...f, question: this.#questionFor(f, viewer) }));
    return { names: this.#names(id), identifiers: this.#identifiers(id), posts, life };
  }
  /** @param {Profile} p @param {Profile} q */
  static #compareProfiles(p, q) {
    /** @param {unknown} s @returns {string} */
    const fold = (s) => String(s).trim().replace(/\s+/g, " ").toLowerCase();
    /** @template T @param {unknown} agree @param {unknown} differ @param {unknown} any @param {T} rows
     *  @returns {{ state: "absent" | "differs" | "agrees", rows: T }} */
    const field = (agree, differ, any, rows) => ({ state: !any ? "absent" : differ ? "differs" : agree ? "agrees" : "differs", rows });
    const pn = new Set(p.names.map(fold)), qn = q.names.map(fold);
    const names = field(qn.some((n) => pn.has(n)), false, p.names.length && q.names.length, { this: p.names, candidate: q.names });
    const common = p.identifiers.filter((x) => q.identifiers.some((y) => y.scheme === x.scheme));
    const idAgree = common.some((x) => q.identifiers.some((y) => y.scheme === x.scheme && y.normal === x.normal));
    const idDiffer = common.some((x) => !q.identifiers.some((y) => y.scheme === x.scheme && y.normal === x.normal));
    const identifiers = field(idAgree, idDiffer, common.length > 0, { this: p.identifiers, candidate: q.identifiers });
    const pTo = new Set(p.posts.map((l) => l.to));
    const posts = field(q.posts.some((l) => pTo.has(l.to)), false, p.posts.length && q.posts.length, { this: p.posts, candidate: q.posts });
    /** @param {string} kind */
    const lifeOf = (kind) => {
      const a = p.life.filter((f) => f.kind === kind), b = q.life.filter((f) => f.kind === kind);
      const agree = a.some((x) => b.some((y) => fold(y.value) === fold(x.value)));
      return { agree, differ: a.length && b.length && !agree, any: a.length && b.length };
    };
    const lb = lifeOf("birth"), ld = lifeOf("death");
    const life = field(lb.agree || ld.agree, lb.differ || ld.differ, lb.any || ld.any, { this: p.life, candidate: q.life });
    return { names, identifiers, posts, life };
  }

  /** R8: whether every compared field of a candidate agrees (the M-P6 measure's numerator and denominator).
   *  @param {unknown} candidate one of `samePersonCandidates`' candidates @returns {boolean}
   *  @throws {TypeError} when a field of the candidate is null or undefined, as reading its state does */
  static agreesEverywhere(candidate) {
    return isObj(candidate) && isObj(candidate.fields) && Object.values(candidate.fields).every((f) => {
      if (f === null || f === undefined) throw new TypeError(`Cannot read properties of ${f} (reading 'state')`);
      return isObj(f) && f.state === "agrees";
    });
  }

  /* ===================================================================== *
   * PERSON FACTS (R9–R12)
   * ===================================================================== */

  /** R9, R10. The citation may be an extent a find answered (R73's match); `question`, optional, is an inquiry bundle
   *  the actor may see, kept beside the fact (DEC-164 (5)).
   *  @param {PersonFactArgs} [args] @returns {FactAnswer} */
  recordPersonFact({ person, kind, value, valid, citation: given, question = null, by = null } = {}) {
    const citation = People.#cited(given);
    if (typeof person !== "string" || !filled(person)) return noSuchEntity(person ?? null);
    /* R9: a person or an organisation; an organisation takes only ORGANISATION_FACT_KINDS (C7, K4303) */
    const bad = this.#claimableRefusal(person);
    /* a claimable refusal of NOT_A_PERSON is of an entity no claim joins, which `#personRefusal` refuses too */
    if (bad) return bad.reason === "NOT_A_PERSON" ? this.#personRefusal(person) ?? bad : bad;
    if (!oneOf(FACT_KINDS, kind)) return refuse("UNKNOWN_FACT_KIND", `a person fact is one of ${FACT_KINDS.join(", ")}`, { kinds: [...FACT_KINDS] });
    if (this.#entity(person)?.kind !== "person" && !oneOf(ORGANISATION_FACT_KINDS, kind))
      return refuse("NOT_A_PERSON", localize("people.index.org_fact_kinds", "{id} is an organisation, which takes a name, address or contact fact; a {kind} fact is a person's", { id: String(person), kind: String(kind) }), { entity_id: person });
    const contact = oneOf(CONTACT_KINDS, kind);
    /* R10 (K1485 row 9, K1493): an address or contact enters only by a member's act, never an import. */
    if (contact && (isMachineIdentity(by) || !memberOf(by)))
      return refuse("CONTACT_NOT_IMPORTED", "an address or contact is recorded only by a member's own act from a cited document; "
        + "the machine never imports one");
    const v = clean(value, 400);
    if (!v) return refuse("NO_VALUE", "a person fact carries its value as the cited document states it");
    const cite = this.#citationRefusal(citation, "a person fact");
    if (cite) return { ok: false, reason: cite.reason, detail: cite.detail, ...(cite.code ? { code: cite.code, check: cite.check, translation: cite.translation } : undefined) };
    /* a citation #citationRefusal accepts is an object */
    const cited = isObj(citation) ? citation : {};
    const vv = People.#validity(valid);
    if (vv.refused) return refuse("BAD_VALIDITY", `the validity's ${vv.refused} is refused: ${vv.why}`, { bound: vv.refused });
    const asked = question === null || question === undefined || question === "" ? null : question;
    if (asked !== null && !this.#questionSeen(asked, People.#actorViewer(by)))
      return refuse("QUESTION_NOT_HELD", "the question names no inquiry the record holds that you may see; the fact can be "
        + "recorded without one", { question: typeof asked === "string" ? asked : null });
    if (!filled(by)) return noBy("a person fact");
    const at = this.#now(), stamp = String(by);
    const table = contact ? "person_contacts" : "person_facts";
    return this.#record.transact(() => {
      const r = this.#record.allocId("PFA", at.slice(0, 4));
      /* record-core R1, R76: only its MINT_EXHAUSTED carries `ok` (false); an id handed out carries none */
      if (!r || "ok" in r) return r;
      /* allocId's id, text whenever it is not a refusal (record-core R62) */
      const id = String(r.id);
      this.#sql.exec(`INSERT INTO ${table} (fact_id,person,kind,value,valid_json,capture_sha,extent_json,by_actor,at,question)
                      VALUES (?,?,?,?,?,?,?,?,?,?)`, id, person, kind, v, JSON.stringify(vv.valid), cited.captureSha,
                     JSON.stringify(cited.extent), stamp, at, asked);
      return { ok: true, fact_id: id, person, kind, value: v, valid: vv.valid, question: asked, at, ...(contact ? { publishable: false } : undefined) };
    });
  }

  /** R11 (DEC-19): a wrong fact corrected forward: kept, marked withdrawn with who, when and why.
   *  @param {WithdrawArgs & { factId?: unknown }} [args]
   *  @returns {Refusal | { ok: true, already: true, fact_id: string, withdrawn: Withdrawn } | { ok: true, fact_id: string, withdrawn: Withdrawn }} */
  withdrawPersonFact({ factId, reason, by = null } = {}) {
    const why = clean(reason);
    if (!why) return refuse("NO_REASON", "a withdrawal says why the fact was wrong; it is kept beside the fact");
    const table = this.#factTable(factId);
    /* `#factTable` answers a table only for a filled id */
    if (!table || typeof factId !== "string" || !filled(factId)) return refuse("NO_SUCH_FACT", "no person fact with that id is held", { fact_id: factId ?? null });
    /** @type {FactRow | null} */
    const f = this.#one(`SELECT * FROM ${table} WHERE fact_id=?`, factId);
    if (f?.withdrawn_at)
      return { ok: true, already: true, fact_id: factId, withdrawn: { by: f.withdrawn_by, at: f.withdrawn_at, reason: f.withdrawn_reason } };
    if (!filled(by)) return noBy("a withdrawal");
    const at = this.#now(), stamp = String(by);
    this.#sql.exec(`UPDATE ${table} SET withdrawn_by=?, withdrawn_at=?, withdrawn_reason=? WHERE fact_id=?`, stamp, at, why, factId);
    return { ok: true, fact_id: factId, withdrawn: { by: stamp, at, reason: why } };
  }
  /* R9: the viewer an act's stamp reads as: a member's session, or the machine's own credential. */
  /** @param {unknown} by @returns {string | null} */
  static #actorViewer(by) {
    if (typeof by !== "string" || !filled(by)) return null;
    if (isMachineIdentity(by)) return by;
    const m = memberOf(by);
    return m ? `member:${m}` : null;
  }
  /* R9 (record-core R37): a bundle the record holds whose object_type is inquiry, which `viewer` may see; an absent and
     an unseen one answer alike. */
  /** @param {unknown} id @param {unknown} viewer @returns {boolean} */
  #questionSeen(id, viewer) {
    if (typeof id !== "string" || !filled(id) || this.#denied(viewer)) return false;
    const b = this.#record.bundleInfo(id);
    return !!b && b.type === "inquiry" && this.#membership.inSight(id, viewer) === true;
  }
  /* R9: a fact's question as `viewer` may read it: withheld as absent (null) from a viewer who may not see it. */
  /** @param {{ question: string | null }} f @param {unknown} viewer @returns {string | null} */
  #questionFor(f, viewer) { return filled(f.question) && this.#questionSeen(f.question, viewer) ? f.question : null; }
  /** @param {unknown} factId @returns {FactTable | null} */
  #factTable(factId) {
    if (!filled(factId)) return null;
    for (const t of FACT_TABLES) if (this.#has(`SELECT 1 AS x FROM ${t} WHERE fact_id=?`, factId)) return t;
    return null;
  }
  /** @param {FactRow} f @param {boolean} contact @param {unknown} viewer @returns {FactView} */
  #factView(f, contact, viewer) {
    return { fact_id: f.fact_id, member: f.person, kind: f.kind, value: f.value, valid: json(f.valid_json), question: this.#questionFor(f, viewer),
             citation: { captureSha: f.capture_sha, extent: json(f.extent_json) }, grade: this.#captureGrade(f.capture_sha),
             by: f.by_actor, at: f.at, withdrawn: f.withdrawn_at ? { by: f.withdrawn_by, at: f.withdrawn_at, reason: f.withdrawn_reason } : null,
             ...(contact ? { publishable: false } : undefined) };
  }
  /* R9, R10, R31 (R44: `withdrawn` asks for the withdrawn ones instead): a person's unwithdrawn facts the viewer may see (each follows its citing capture). */
  /** @param {unknown} person @param {unknown} viewer @param {boolean} [withdrawn] @returns {FactView[]} */
  #factsOf(person, viewer, withdrawn = false) {
    /** @type {FactView[]} */
    const out = [];
    /** @type {Array<[FactTable, boolean]>} */
    const tables = [["person_facts", false], ["person_contacts", true]];
    for (const [table, contact] of tables) {
      /** @type {FactRow[]} */
      const facts = this.#rows(`SELECT * FROM ${table} WHERE person=? AND withdrawn_at IS ${withdrawn ? "NOT " : ""}NULL ORDER BY at, fact_id`, person);
      for (const f of facts)
        if (this.#seesCapture(f.capture_sha, viewer)) out.push(this.#factView(f, contact, viewer));
    }
    return out;
  }

  /** R12 (K1493; record-core R79): a value removed, leaving a tombstone, only on the grounds K1493 lists and only by an
   *  administrator. Any other wish to correct is a withdrawal (R11).
   *  @param {PersonExpungeArgs} [args] @returns {ExpungeAnswer} */
  expunge({ id, ground, demandKind = null, order = null, reason, by = null } = {}) {
    const who = memberOf(by);
    if (!who || !this.#isAdmin(who)) return notAnAdmin(by ?? null, "removing a person fact, claim, tie or source link");
    if (!oneOf(EXPUNGE_GROUNDS, ground) || (ground === "court_order" && !filled(order)))
      return refuse("EXPUNGE_GROUND_REFUSED", `a value is removed only as unlawful to hold, confidential, under a recorded court `
        + `order (naming it) or under a lawful demand the jurisdiction lists; anything else is corrected forward by withdrawing it `
        + `(op=personfactwithdraw, op=identitywithdraw, op=membertiewithdraw)`, { grounds: [...EXPUNGE_GROUNDS], correction: "withdraw" });
    if (ground === "lawful_demand") {
      const listed = this.#view().lawful_demands;
      const kinds = (isList(listed) ? this.#view().lawful_demands ?? [] : []).map((d) => d && d.kind).filter(filled);
      if (!oneOf(kinds, demandKind))
        return refuse("DEMAND_KIND_UNLISTED", `the active jurisdiction profiles list no lawful demand of that kind; they list `
          + `${kinds.length ? kinds.join(", ") : "none"}`, { demand_kinds: kinds });
    }
    const why = clean(reason);
    if (!why) return refuse("NO_REASON", "a removal states its reason");
    const target = this.#expungeTarget(id);
    if (!target) return refuse("PERSON_ITEM_NOT_HELD", localize("people.index.person_item_not_held", "No person fact, identity claim, member tie or source link here answers to that id. Nothing was removed."), { id: id ?? null });
    return this.#record.transact(() => {
      /* R12 (K5148): the person a removed fact was on, kept apart from its value so the person read can show the marker */
      const factKey = target.table === "person_facts" || target.table === "person_contacts" ? target.key : null;
      /** @type {{ person: string } | null} */
      const onPerson = factKey ? this.#one(`SELECT person FROM ${target.table} WHERE fact_id=?`, factKey.fact_id) : null;
      const r = this.#record.expunge(People.#expungeArgs(target.table, target.key, ground, order, demandKind, who));
      if (!r || r.ok === false) return r;
      if (target.table === "identity_claims") this.#rebuildCluster();
      if (onPerson && factKey) this.#sql.exec(`INSERT OR REPLACE INTO person_removals (fact_id, person, tbl) VALUES (?,?,?)`, factKey.fact_id, onPerson.person, target.table);
      /* N617: the link's replaced versions hold the same value, so they go with it, under the same ground */
      let removed = r.removed;
      if (target.table === "source_person_links"
          && this.#has(`SELECT 1 AS x FROM source_person_link_history WHERE source=? AND person=?`, target.key.source, target.key.person)) {
        const h = this.#record.expunge(People.#expungeArgs("source_person_link_history", target.key, ground, order, demandKind, who));
        if (!h || h.ok === false) throw new Error(`people: record-core refused the link's history: ${h && h.reason}`);
        removed += h.removed;
      }
      return { ok: true, removed, tombstone: r.tombstone, reason: why };
    });
  }
  /* R12 (record-core R79): what record-core's expunge is handed: the order only on a court order, the demand's kind only
     on a lawful demand, each in that place among the rest. */
  /** @param {string} table @param {ExpungeKey} key @param {string} ground @param {unknown} order
   *  @param {unknown} demandKind @param {string} by @returns {ExpungeArgs} */
  static #expungeArgs(table, key, ground, order, demandKind, by) {
    /** @type {ExpungeArgs} */
    const args = { module: MODULE, table, key, ground };
    if (ground === "court_order") args.order = order;
    if (ground === "lawful_demand") args.demandKind = demandKind;
    args.by = by;
    return args;
  }
  /* R12 (K5148): a tombstone {ground, at, by} for each fact removed from any of `members`, never the value, in the order
     removed. The tombstones are record-core's (R79); `person_removals` says whose they were. */
  /** @param {string[]} members @returns {{ items: Array<{ ground: string, at: string, by: string }>, truncated: boolean }} */
  #removedOn(members) {
    const ids = JSON.stringify(members);
    /** @type {Array<{ fact_id: string, tbl: string }>} */
    const removals = this.#rows(`SELECT fact_id, tbl FROM person_removals WHERE person IN (SELECT value FROM json_each(?))`, ids);
    /** @type {Array<[unknown, string]>} */
    const pairs = removals.map((r) => [r.fact_id, r.tbl]);
    const own = new Map(pairs);
    /** @type {Array<{ ground: string, at: string, by: string, seq: number, table: string }>} */
    const out = [];
    if (!own.size) return { items: out, truncated: false };
    for (const table of FACT_TABLES) {
      for (let after = 0; ;) {
        const page = this.#record.tombstones({ table, after, limit: 200 });
        for (const t of page.tombstones) if (t.key && own.get(t.key.fact_id) === table) out.push({ ground: t.ground, at: t.at, by: t.by, seq: t.seq, table });
        if (!page.cursor || page.tombstones.length < 200) break;
        after = page.cursor;
      }
    }
    out.sort((x, y) => (x.at < y.at ? -1 : x.at > y.at ? 1 : x.table.localeCompare(y.table) || x.seq - y.seq));
    const r = bounded(out.map(({ ground, at, by }) => ({ ground, at, by })));
    return { items: r.items, truncated: r.truncated };
  }
  /** @param {unknown} id @returns {ExpungeTarget | null} */
  #expungeTarget(id) {
    if (isObj(id) && typeof id.source === "string" && filled(id.source) && typeof id.person === "string" && filled(id.person)) {
      return this.#has(`SELECT 1 AS x FROM source_person_links WHERE source=? AND person=?`, id.source, id.person)
        ? { table: "source_person_links", key: { source: id.source, person: id.person } } : null;
    }
    if (typeof id !== "string" || !filled(id)) return null;
    const t = this.#factTable(id);
    if (t) return { table: t, key: { fact_id: id } };
    if (this.#has(`SELECT 1 AS x FROM identity_claims WHERE claim_id=?`, id)) return { table: "identity_claims", key: { claim_id: id } };
    if (this.#has(`SELECT 1 AS x FROM member_ties WHERE tie_id=?`, id)) return { table: "member_ties", key: { tie_id: id } };
    return null;
  }

  /* ===================================================================== *
   * WHO RECORDED WHAT FROM A PASSAGE (R36; N715, DEC-164 (4)), in events R49's one shape.
   * ===================================================================== */

  /** R36: the rows of this module citing an extent of `captureSha`, each naming who recorded it: person facts by their
   *  citation (R9, the contact table's among them, carrying no value as no item does) and identity claims by each end
   *  of their evidence (R1). With `extent`, only rows whose extent stands `same`, `narrower` or `wider` to it
   *  (`content.extentRelation`). Sight is R31's: a capture the viewer may not see answers `items: []` as an absent one,
   *  and a claim made inside a project the viewer may not see is neither answered nor counted. An expunged row (R12) is
   *  gone; a member's tie, the protected source link and a check's result cite no capture and are never items, so a
   *  held link answers exactly as none. Writes nothing; never throws; an in-process read, not an op. */
  /* events R49 (K2116, K231): the shape's two own refusals, carrying their code and no catalogue row. */
  /** @param {string} code @param {string} why @returns {ShapeRefusal} */
  static #shapeRefusal(code, why) { return { ok: false, refused: code, code, reason: code, why }; }

  /** @param {{ captureSha?: unknown, extent?: unknown, limit?: unknown, viewer?: unknown }} [args]
   *  @returns {ShapeRefusal | Refusal | { ok: true, module: string, capture_sha: string, items: ReadonlyArray<RecordedByItem>, truncated: boolean }} */
  recordedBy({ captureSha, extent = null, limit = null, viewer = null } = {}) {
    if (viewer === undefined || viewer === null || (typeof viewer === "string" && viewer.trim() === ""))
      return People.#shapeRefusal("VIEWER_MISSING", "a read names the member reading, stamped by the control plane; with none, nothing is answered");
    if (typeof captureSha !== "string" || !filled(captureSha)) return refuse("NO_SHA", "the read names the capture whose passages were cited (captureSha)");
    const want = extent === undefined || extent === null ? null : extent;
    if (want !== null && !(isObj(want) && typeof want.kind === "string" && Object.prototype.hasOwnProperty.call(CONTENT_EXTENT_KINDS, want.kind)))
      return People.#shapeRefusal("EXTENT_MALFORMED", `an extent is one of content's kinds (${Object.keys(CONTENT_EXTENT_KINDS).join(", ")}) with its fields`);
    const n = Number(limit);
    const cap = limit === null || limit === undefined || limit === "" || !Number.isFinite(n) ? RECORDED_BY_DEFAULT
      : Math.max(1, Math.min(Math.floor(n), RECORDED_BY_MAX));
    /** @type {{ ok: true, module: string, capture_sha: string }} */
    const head = { ok: true, module: MODULE, capture_sha: captureSha };
    try {
      if (!this.#seesCapture(captureSha, viewer)) return { ...head, items: [], truncated: false };
      /** @type {RecordedItem[]} */
      const items = [];
      /** @param {string} record @param {string} kind @param {string} field @param {unknown} given @param {string | null} by
       *  @param {string} at @param {unknown} withdrawn */
      const put = (record, kind, field, given, by, at, withdrawn) => {
        const cited = isObj(given) ? given : { kind: "document" };   /* a citation naming no part is the document (content R5) */
        /** @type {string | null} */
        let relation = null;
        if (want !== null) {
          const related = extentRelation(want, cited);
          if (!oneOf(RELATIONS, related)) return;
          relation = related;
        }
        const canonical = canonicalExtent(cited);
        items.push({ module: MODULE, record, kind, field, extent: json(canonical), relation, by: by ?? null, at,
                     withdrawn: !!withdrawn, canonical });
      };
      for (const table of FACT_TABLES) {
        /** @type {Array<{ fact_id: string, extent_json: string, by_actor: string | null, at: string, withdrawn_at: string | null }>} */
        const facts = this.#rows(`SELECT fact_id, extent_json, by_actor, at, withdrawn_at FROM ${table} WHERE capture_sha=?`, captureSha);
        for (const f of facts)
          put(f.fact_id, "person_fact", "citation", json(f.extent_json), f.by_actor, f.at, f.withdrawn_at);
      }
      /** @type {Array<{ claim_id: string, evidence_json: string | null, project: string | null, by_actor: string | null, at: string, withdrawn_at: string | null }>} */
      const claims = this.#rows(`SELECT claim_id, evidence_json, project, by_actor, at, withdrawn_at FROM identity_claims
                                  WHERE instr(evidence_json, ?) > 0`, captureSha);
      for (const c of claims) {
        if (!this.#seesProject(c.project, viewer)) continue;
        const ev = json(c.evidence_json);
        for (const end of ["a", "b"]) {
          const cited = isObj(ev) ? ev[end] : undefined;
          if (isObj(ev) && isObj(cited) && cited.captureSha === captureSha)
            put(c.claim_id, "identity_claim", "evidence", cited.extent, c.by_actor, c.at, c.withdrawn_at);
        }
      }
      /** @param {RecordedItem} x @returns {Array<string | undefined>} */
      const key = (x) => [x.canonical, x.record, x.field];
      /* `<` as the language reads it: an absent side is less than nothing */
      /** @param {string | undefined} p @param {string | undefined} q @returns {boolean} */
      const lt = (p, q) => p !== undefined && q !== undefined && p < q;
      items.sort((x, y) => {
        const a = key(x), b = key(y);
        for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return lt(a[i], b[i]) ? -1 : 1;
        return 0;
      });
      return { ...head, items: items.slice(0, cap).map(({ canonical: _c, ...item }) => item), truncated: items.length > cap };
    } catch {
      return { ...head, items: [], truncated: false };
    }
  }

  /* ===================================================================== *
   * THE READS (R13–R17), over the identity cluster, every list bounded.
   * ===================================================================== */

  /* The common opening of a read: the entity named, the viewer stamped, the person registered. */
  /** @param {unknown} entityId @param {unknown} viewer @param {string} what */
  #readOpen(entityId, viewer, what) {
    if (typeof entityId !== "string" || !filled(entityId)) return { refusal: noEntity(`${what} is read for one person, by its entity id`) };
    if (this.#denied(viewer)) return { refusal: People.#noViewer() };
    /** @type {{ ok: true, found: false, entity_id: string }} the person not registered */
    const absent = { ok: true, found: false, entity_id: entityId };
    if (!this.#entities.has(entityId)) return { refusal: absent };
    return { refusal: null, entityId };
  }
  /* A line as a read answers it, naming the cluster member it is held on (R13). */
  /** @param {Members} l @param {string} member @returns {LineItem} */
  static #lineItem(l, member) {
    const through = People.#through(l);
    return { member, line_id: lineId(l), kind: l.kind, from: lineFrom(l), to: lineTo(l), capacity: l.capacity ?? null,
             title: People.#title(l), valid: l.valid ?? null, grade: { assertion: l.assertion ?? null, ends: l.ends ?? null },
             citation: l.basis ?? null, ...(through ? { current_through: through } : undefined) };
  }
  /* R15 (N573): a holds line's title as its basis words it (lines' `title`), or null, "not stated"; never one composed
     from the office or the capacity. */
  /** @param {Members} l @returns {string | null} */
  static #title(l) { return l.kind === "holds" && typeof l.title === "string" && filled(l.title) ? l.title : null; }
  /* lines R21: the day an open-ended holds line is stated current through, as its owner answers it to this viewer. */
  /** @param {unknown} l @returns {string | null} */
  static #through(l) { return isObj(l) && isObj(l.current_through) && typeof l.current_through.day === "string" && filled(l.current_through.day) ? l.current_through.day : null; }
  /* Every unwithdrawn line of the members, of these kinds, from the member's end; `truncated` when an owner's list was cut. */
  /** @param {ReadonlyArray<string>} members @param {ReadonlyArray<string>} kinds @param {unknown} viewer
   *  @returns {{ items: LineItem[], truncated: boolean }} */
  #linesOver(members, kinds, viewer) {
    /** @type {LineItem[]} */
    const items = [];
    let truncated = false;
    for (const m of members) {
      /** @type {unknown} */
      const r = this.#lines.linesOf({ entity: m, kinds, direction: "from", limit: READ_LIST_MAX, viewer });
      if (isObj(r) && r.truncated) truncated = true;
      for (const l of listOf(r)) if (!l.withdrawn && oneOf(kinds, l.kind)) items.push(People.#lineItem(l, m));
    }
    return { items, truncated };
  }
  /* Items split by their validity at `at`: `in` answered, `undetermined` apart with why, `out` left out (R14). */
  /** @template {{ valid?: unknown, current_through?: unknown }} T
   *  @param {ReadonlyArray<T>} items @param {unknown} at @param {(x: T) => unknown} [validOf]
   *  @returns {{ held: T[], undetermined: Array<T & { undetermined: { why: Why | OwnerWhy } }> }} */
  static #atDate(items, at, validOf = (x) => x.valid) {
    /** @type {T[]} */
    const held = [];
    /** @type {Array<T & { undetermined: { why: Why | OwnerWhy } }>} */
    const undetermined = [];
    for (const x of items) {
      const j = People.#judge(validOf(x), at, x.current_through ?? null);
      if (j === "in") held.push(x);
      else if (j !== "out") undetermined.push({ ...x, undetermined: { why: j.why } });
    }
    return { held, undetermined };
  }
  /* R15: validity order, earliest `from` first (civil-time.compare), unstated or unsettled last, then by id. */
  /** @template {{ valid?: unknown, line_id?: unknown, fact_id?: unknown }} T @param {ReadonlyArray<T>} items @returns {T[]} */
  static #byValidity(items) {
    /* the `from` of a validity as its owner states it, handed to civil-time as stated: a precision or zone it cannot
       read is its refusal, ordered last */
    /** @param {T} x @returns {DateTime | null} */
    const fromOf = (x) => (isObj(x.valid) && typeof x.valid.from === "string" ? /** @type {DateTime} */ ({ value: x.valid.from, precision: x.valid.precision || "day", zone: x.valid.zone || "UTC" }) : null);
    return [...items].sort((x, y) => {
      const a = fromOf(x), b = fromOf(y);
      if (a && b) {
        /** @type {"before" | "after" | Undetermined | CivilRefusal | null} */
        let c;
        try { c = compare(a, b); } catch { c = null; }
        if (c === "before") return -1;
        if (c === "after") return 1;
      }
      else if (a) return -1;
      else if (b) return 1;
      return String(x.line_id ?? x.fact_id ?? "").localeCompare(String(y.line_id ?? y.fact_id ?? ""));
    });
  }

  /** R13, R14: a person as of a date, over the identity cluster: names, facts, posts held, duties, claims.
   *  @param {{ entityId?: unknown, at?: unknown, viewer?: unknown }} [args] @returns {PersonAnswer} */
  personAt({ entityId, at, viewer = null } = {}) {
    const o = this.#readOpen(entityId, viewer, "a person as of a date");
    if (o.refusal) return o.refusal;
    if (at === undefined || at === null || at === "") return refuse("NO_DATE", "a person is read as of a date (at)");
    const { cluster, members } = this.#over(o.entityId, viewer);
    const names = members.flatMap((m) => this.#names(m).map((name) => ({ member: m, name, from: "registry" })));
    const facts = People.#atDate(members.flatMap((m) => this.#factsOf(m, viewer)), at);
    const posts = this.#linesOver(members, ["holds"], viewer);
    const postsAt = People.#atDate(posts.items, at);
    /* duties R7, R8: the person's duties as obligor, each with `in_force` at the date; a withdrawn duty or one not in
       force then binds nothing, and one whose in-force answer is not settled is listed undetermined with its reason */
    /** @type {Array<Members & { member: string }>} */
    const duties = [];
    /** @type {Array<Members & { member: string, undetermined: { why: Why | OwnerWhy } }>} */
    const dutiesUnsettled = [];
    let dutiesTruncated = false;
    const day = typeof at === "string" ? at : isObj(at) && typeof at.value === "string" ? at.value : null;
    /* #readOpen refused every viewer membership denies, and it denies every one that is not a string */
    const stamp = typeof viewer === "string" ? viewer : null;
    for (const m of members) {
      /** @type {unknown} */
      const r = this.#duties ? this.#duties.dutiesOf({ entity: m, as: "obligor", at: day, limit: READ_LIST_MAX, viewer: stamp }) : null;
      if (isObj(r) && r.truncated) dutiesTruncated = true;
      for (const x of listOf(r)) {
        if (x.withdrawn) continue;
        const state = isObj(x.in_force) ? x.in_force.state : null;
        if (state === "not_in_force") continue;
        if (state === "in_force") duties.push({ member: m, ...x });
        else dutiesUnsettled.push({ member: m, ...x, undetermined: { why: isObj(x.in_force) && answered(x.in_force.why) ? x.in_force.why
          : why("people.why.whether_source_force") } });
      }
    }
    const n = bounded(names), f = bounded(facts.held), p = bounded(postsAt.held, READ_LIST_MAX, posts.truncated);
    const d = bounded(duties, READ_LIST_MAX, dutiesTruncated);
    const u = bounded([...facts.undetermined, ...postsAt.undetermined, ...dutiesUnsettled]);
    const claims = this.#claimsOn(cluster.members, viewer);
    const gone = this.#removedOn(members);
    /* R44 (K5186): the withdrawn facts the viewer may see, kept apart from the standing ones, each marked `withdrawn` (R11) */
    const w = bounded(members.flatMap((m) => this.#factsOf(m, viewer, true)));
    return { ok: true, found: true, entity_id: o.entityId, at, cluster, claims: claims.items, claims_truncated: claims.truncated,
             names: n.items, facts: f.items, withdrawn_facts: w.items, posts: p.items, duties: d.items, undetermined: u.items, removed: gone.items,
             truncated: { names: n.truncated, facts: f.truncated, posts: p.truncated, duties: d.truncated, undetermined: u.truncated, removed: gone.truncated, withdrawn_facts: w.truncated },
             limit: READ_LIST_MAX,
             detail: "each item is cited, dated and graded, and names the cluster member it is held on; an item whose validity does "
               + "not settle the date is listed as undetermined, never as current; each identity claim on the cluster is listed "
               + "with its id, so it can be withdrawn by it" };
  }

  /* R39 (N1032, K3145): every unwithdrawn identity claim the viewer may see (R31) with an end among `members` (the
     cluster the read states, R13), same_as, not_same_as and unsure alike, in R1's and R2's words, ordered by `at` then
     `claim_id`, at most R5's 1,000, `truncated` by reading one past. A claim inside a project the viewer may not see is
     skipped before it is counted. Writes nothing. */
  /** @param {string[]} members @param {unknown} viewer */
  #claimsOn(members, viewer) {
    const ids = JSON.stringify(members);
    /** @type {Array<{ claim_id: SqlValue | undefined, a: SqlValue | undefined, b: SqlValue | undefined, kind: SqlValue | undefined,
     *    basis: SqlValue | undefined, grade: SqlValue | undefined, why: SqlValue | undefined, by: SqlValue | undefined,
     *    at: SqlValue | undefined }>} */
    const items = [];
    let truncated = false;
    for (const c of this.#sql.exec(`SELECT claim_id, a, b, kind, basis, grade, why, project, by_actor, at FROM identity_claims
                                    WHERE withdrawn_at IS NULL AND (a IN (SELECT value FROM json_each(?)) OR b IN (SELECT value FROM json_each(?)))
                                    ORDER BY at, claim_id`, ids, ids)) {
      if (!this.#seesProject(c.project, viewer)) continue;
      if (items.length >= CLUSTER_CLAIMS_MAX) { truncated = true; break; }
      items.push({ claim_id: c.claim_id, a: c.a, b: c.b, kind: c.kind, basis: c.basis, grade: c.grade, why: c.why, by: c.by_actor, at: c.at });
    }
    return { items, truncated };
  }

  /** R13, R15: every holds line of the cluster, in and out of government, in validity order.
   *  @param {{ entityId?: unknown, viewer?: unknown }} [args] */
  careerOf({ entityId, viewer = null } = {}) {
    const o = this.#readOpen(entityId, viewer, "a career");
    if (o.refusal) return o.refusal;
    const { cluster, members } = this.#over(o.entityId, viewer);
    const r = this.#linesOver(members, ["holds"], viewer);
    const c = bounded(People.#byValidity(r.items), READ_LIST_MAX, r.truncated);
    return { ok: true, found: true, entity_id: o.entityId, cluster, career: c.items, truncated: c.truncated, limit: READ_LIST_MAX };
  }

  /** R13, R15: education and credentials, each credential with its issuer's scheme identifier.
   *  @param {{ entityId?: unknown, at?: unknown, viewer?: unknown }} [args] */
  credentialsOf({ entityId, at = null, viewer = null } = {}) {
    const o = this.#readOpen(entityId, viewer, "a person's credentials");
    if (o.refusal) return o.refusal;
    const { cluster, members } = this.#over(o.entityId, viewer);
    const r = this.#linesOver(members, ["educated_at", "credentialed_by"], viewer);
    const schemes = this.#view().identifier_schemes;
    /** @type {CredentialItem[]} */
    const all = r.items.map((l) => (l.kind === "credentialed_by" ? { ...l, ...this.#issuerIdentifier(l.to, schemes) } : l));
    const s = at !== null && at !== undefined && at !== "" ? People.#atDate(all, at) : null;
    const items = s ? s.held : all, undetermined = s ? s.undetermined : [];
    const c = bounded(People.#byValidity(items), READ_LIST_MAX, r.truncated), u = bounded(undetermined);
    return { ok: true, found: true, entity_id: o.entityId, cluster, credentials: c.items, undetermined: u.items,
             truncated: { credentials: c.truncated, undetermined: u.truncated }, limit: READ_LIST_MAX };
  }

  /* R15 (N574): the issuer's scheme identifier as entities holds it (its R43), under a scheme the active profiles name
     for the issuer's kind (jurisdictions R52, R61), the profile's scheme order first; null with why where the profiles
     name none or the issuer holds none, never a guess. */
  /** @param {unknown} issuer @param {ReadonlyArray<IdentifierScheme> | undefined} schemes @returns {IssuerFields} */
  #issuerIdentifier(issuer, schemes) {
    const e = filled(issuer) ? this.#entity(issuer) : null;
    if (!e) return { issuer_identifier: null, issuer_identifier_why: word("people.issuer_registered_entity") };
    /** @type {string[]} */
    const named = [];
    for (const s of isList(schemes) ? schemes : [])
      if (isObj(s) && filled(s.scheme) && isList(s.entity_kinds) && oneOf(s.entity_kinds, e.kind)) named.push(s.scheme);
    if (!named.length)
      return { issuer_identifier: null, issuer_identifier_why: word("people.active_jurisdiction_profiles", { kind: String(e.kind) }) };
    const held = this.#identifiers(issuer).filter((x) => named.includes(x.scheme))
      .sort((x, y) => (named.indexOf(x.scheme) - named.indexOf(y.scheme)) || x.normal.localeCompare(y.normal));
    const first = held[0];
    if (!held.length || !first)
      return { issuer_identifier: null, issuer_identifier_why: word("people.issuer_holds_identifier", { named: String(named.join(", ")), plural: String(named.length > 1 ? "s" : "") }) };
    /** @param {Identifier} x @returns {IssuerId} */
    const one = ({ scheme, id, valid }) => ({ scheme, id, valid });
    return { issuer_identifier: one(first), ...(held.length > 1 ? { issuer_identifiers: held.map(one) } : undefined) };
  }

  /** R13, R15: interests held as lines, and the money where the person is payee of income or a gift, or payer of a
   *  contribution. Facts, never a total.
   *  @param {{ entityId?: unknown, at?: unknown, viewer?: unknown }} [args] */
  interestsOf({ entityId, at = null, viewer = null } = {}) {
    const o = this.#readOpen(entityId, viewer, "a person's interests");
    if (o.refusal) return o.refusal;
    const { cluster, members } = this.#over(o.entityId, viewer);
    const r = this.#linesOver(members, ["owns_interest_in"], viewer);
    let lines = r.items;
    /** @type {Array<LineItem & { undetermined: { why: Why | OwnerWhy } }>} */
    let undetermined = [];
    if (at !== null && at !== undefined && at !== "") { const s = People.#atDate(lines, at); lines = s.held; undetermined = s.undetermined; }
    /** @type {MoneyItem[]} */
    const money = [];
    let moneyTruncated = false;
    for (const m of members) {
      /** @type {unknown} */
      const q = this.#money ? this.#money.moneyOf({ entity: m, kinds: ["income", "gift", "contribution"], limit: READ_LIST_MAX, viewer }) : null;
      if (isObj(q) && q.truncated) moneyTruncated = true;
      for (const f of listOf(q)) {
        if (f.withdrawn) continue;
        const payee = partyEntity(f.to), payer = partyEntity(f.from);
        const side = (f.kind === "income" || f.kind === "gift") && payee === m ? "payee" : f.kind === "contribution" && payer === m ? "payer" : null;
        if (side) money.push({ member: m, side, fact_id: factIdOf(f), kind: f.kind, amount: f.amount ?? null, as_read: f.as_read ?? null,
                               currency: f.currency ?? null, period: f.period ?? null, from: f.from ?? null, to: f.to ?? null,
                               grade: f.grade ?? null, source: f.source ?? null, citation: f.citation ?? null });
      }
    }
    const l = bounded(People.#byValidity(lines), READ_LIST_MAX, r.truncated), mm = bounded(money, READ_LIST_MAX, moneyTruncated);
    const u = bounded(undetermined);
    return { ok: true, found: true, entity_id: o.entityId, cluster, interests: l.items, money: mm.items, undetermined: u.items,
             truncated: { interests: l.truncated, money: mm.truncated, undetermined: u.truncated }, limit: READ_LIST_MAX,
             detail: "facts as held, each cited; no total is computed" };
  }

  /** R13, R16: statements and acts (decider, signatory, implementer, author; K1465), merged in events' order,
   *  three-valued: two events whose order the record does not settle are answered as such, never placed. */
  /** @param {{ entityId?: unknown, from?: unknown, to?: unknown, viewer?: unknown }} [args] */
  statementsOf({ entityId, from = null, to = null, viewer = null } = {}) {
    const o = this.#readOpen(entityId, viewer, "a person's statements and acts");
    if (o.refusal) return o.refusal;
    const { cluster, members } = this.#over(o.entityId, viewer);
    const byId = new Map(/** @type {Array<[string, StatementItem]>} */ ([]));
    let truncated = false;
    /** @param {Members} e @param {string} m @param {ReadonlyArray<string>} as */
    const put = (e, m, as) => {
      const id = eventId(e);
      if (typeof id !== "string" || !filled(id)) return;
      const held = byId.get(id) || { event_id: id, kind: e.kind ?? null, when: e.when ?? null, members: [], as: [] };
      if (!held.members.includes(m)) held.members.push(m);
      for (const r of as) if (!held.as.includes(r)) held.as.push(r);
      byId.set(id, held);
    };
    /* events R27, R33: placed events, and apart those placed nowhere (no `when`); both are the member's */
    /** @param {unknown} r @returns {Members[]} */
    const all = (r) => [...listOf(r), ...(isObj(r) && isList(r.placed_nowhere) ? r.placed_nowhere.filter(isObj) : [])];
    for (const m of members) {
      /** @type {unknown} */
      const s = this.#events.statementsOf({ entity: m, from, to, limit: READ_LIST_MAX, viewer });
      if (isObj(s) && s.truncated) truncated = true;
      for (const e of all(s)) put(e, m, ["statement"]);
      /** @type {unknown} */
      const acts = this.#events.eventsFor({ entity: m, from, to, limit: READ_LIST_MAX, viewer });
      if (isObj(acts) && acts.truncated) truncated = true;
      for (const e of all(acts)) {
        const roles = roleNames(e.roles).filter((r) => STATEMENT_ROLES.includes(r));
        if (roles.length) put(e, m, roles);
      }
    }
    const items = [...byId.values()];
    /** @param {StatementItem} a @param {StatementItem} b @returns {unknown} */
    const seq = (a, b) => { try { return this.#events.sequence({ a: a.event_id, b: b.event_id }); } catch { return { undetermined: true, why: why("people.why.record_settle_order") }; } };
    const memo = new Map(/** @type {Array<[string, unknown]>} */ ([]));
    /** @param {StatementItem} a @param {StatementItem} b @returns {unknown} */
    const order = (a, b) => {
      const k = `${a.event_id}\u0000${b.event_id}`;
      if (!memo.has(k)) memo.set(k, seq(a, b));
      return memo.get(k);
    };
    items.sort((a, b) => {
      const s = order(a, b);
      const v = typeof s === "string" ? s : isObj(s) ? s.order ?? s.answer ?? null : null;
      if (v === "before") return -1;
      if (v === "after") return 1;
      return a.event_id.localeCompare(b.event_id);
    });
    /** @type {Array<{ a: string, b: string, why: Why | OwnerWhy }>} */
    const unsettled = [];
    for (let i = 1; i < items.length; i++) {
      const before = items[i - 1], after = items[i];
      if (!before || !after) continue;   /* never: both are within the list */
      const s = order(before, after);
      const v = typeof s === "string" ? s : isObj(s) ? s.order ?? s.answer ?? null : null;
      if (v !== "before" && v !== "after")
        unsettled.push({ a: before.event_id, b: after.event_id, why: isObj(s) && answered(s.why) ? s.why : why("people.why.record_settle_order") });
    }
    const b = bounded(items, READ_LIST_MAX, truncated);
    return { ok: true, found: true, entity_id: o.entityId, cluster, items: b.items, order_undetermined: unsettled.filter((u) =>
               b.items.some((x) => x.event_id === u.b)), truncated: b.truncated, limit: READ_LIST_MAX,
             detail: "listed in events' order where the record settles it; each pair in order_undetermined is not placed against the other" };
  }

  /* ===================================================================== *
   * THE PEOPLE DIRECTORY (R37; DEC-203 (1)–(4), K3061 D8, K3104). The people and organisations the record follows, each
   * counted by the documents, questions and projects naming it through entities' resolutions (its R35) that the viewer
   * may see. Reads only: entities' and record-core's tables by their read contracts, provenance's register (its R48).
   * ===================================================================== */

  /** R37: the directory a member scans before knowing a name. Writes nothing; a malformed argument is refused naming
   *  it; a project the viewer may not see counts as nothing and is never named. */
  /** @param {DirectoryArgs} [args]
   *  @returns {Refusal | { ok: true, following: number, in_your_projects: number, rows: DirectoryEntry[], limit: number,
   *    truncated: boolean, cursor: string | null, detail: string }} */
  peopleDirectory({ q = null, show = null, office = null, namedIn = null, since = null, cursor = null, limit = null, viewer = null } = {}) {
    if (this.#denied(viewer)) return People.#noViewer();
    /** @param {unknown} v @returns {boolean} */
    const absent = (v) => v === null || v === undefined || v === "";
    /** @param {string} argument @param {string} why @returns {Refusal} */
    const bad = (argument, why) => refuse("BAD_ARGUMENT", `${argument}: ${why}; nothing was read`, { argument });
    if (!absent(q) && (typeof q !== "string" || q.length > DIRECTORY_Q_MAX)) return bad("q", `a name or office, at most ${DIRECTORY_Q_MAX} characters`);
    const shown = absent(show) ? "both" : show;
    if (!oneOf(DIRECTORY_SHOW, shown)) return bad("show", `one of ${DIRECTORY_SHOW.join(", ")}`);
    if (!absent(office) && !(filled(office) && oneOf(ORG_KINDS, this.#entity(office)?.kind)))
      return bad("office", "the entity id of a body the record follows (an organisation)");
    const named = absent(namedIn) ? "any" : namedIn;
    if (typeof named !== "string" || !filled(named)) return bad("namedIn", "any, mine, or a project's id");
    const days = absent(since) ? null : Number(since);
    if (days !== null && !oneOf(DIRECTORY_SINCE, days)) return bad("since", `one of ${DIRECTORY_SINCE.join(", ")} days`);
    const cap = absent(limit) ? DIRECTORY_DEFAULT : Number(limit);
    if (!Number.isInteger(cap) || cap < 1 || cap > DIRECTORY_MAX) return bad("limit", `a whole number from 1 to ${DIRECTORY_MAX}`);
    const after = absent(cursor) ? null : People.#cursorKey(cursor);
    if (after === false) return bad("cursor", "the cursor a page of this read answered");

    const nowIso = this.#now();
    const today = nowIso.slice(0, 10);
    const member = viewerPredicate(viewer).member;
    const kinds = SHOW_KINDS[shown];
    const marks = kinds.map(() => "?").join(",");
    const followed = this.#foreignRows(`SELECT entity_id, kind FROM entities WHERE kind IN (${marks}) ORDER BY entity_id`, ...kinds);
    /* The mentions the viewer may see (membership R88: one rule), each with its bundle's type and project and its
       capture's registration (provenance R48). */
    const hid = hiddenBundles(viewer);
    const mentions = this.#foreignRows(`SELECT r.entity_id, r.capture_sha, r.bundle_id, b.object_type, b.project, g.registered
        FROM resolutions r JOIN entities e ON e.entity_id = r.entity_id
        LEFT JOIN bundles b ON b.bundle_id = r.bundle_id LEFT JOIN register g ON g.capture_sha = r.capture_sha
        WHERE e.kind IN (${marks})${hid ? ` AND r.bundle_id NOT IN ${hid.sql}` : ""}`, ...kinds, ...(hid ? hid.args : []));
    const seen = new Map(/** @type {Array<[unknown, boolean]>} */ ([]));
    const works = new Map(/** @type {Array<[SqlValue | undefined, boolean]>} */ ([]));
    /** @param {unknown} p @returns {boolean | undefined} */
    const projectSeen = (p) => { if (!seen.has(p)) seen.set(p, this.#membership.inSight(p, viewer) === true); return seen.get(p); };
    /** @param {SqlValue | undefined} p @returns {boolean | undefined} */
    const worksOn = (p) => {
      if (!works.has(p)) {
        /** @type {{ state: unknown } | null} */
        let s = null;
        try { s = member && typeof this.#membership.participation === "function" ? this.#membership.participation(p, member) : null; } catch { s = null; }
        works.set(p, !!s && s.state === "joined");
      }
      return works.get(p);
    };
    const tally = new Map(/** @type {Array<[SqlValue | undefined, Tally]>} */ ([]));
    for (const m of mentions) {
      let t = tally.get(m.entity_id);
      if (!t) tally.set(m.entity_id, t = { documents: new Set(), questions: new Set(), projects: new Set(), newest: null });
      t.documents.add(m.capture_sha);
      if (m.object_type === "inquiry") t.questions.add(m.bundle_id);
      const project = m.object_type === "project" ? m.bundle_id : filled(m.project) ? m.project : null;
      if (project && projectSeen(project)) t.projects.add(project);
      const ms = typeof m.registered === "string" && filled(m.registered) ? Date.parse(m.registered) : NaN;
      const at = Number.isNaN(ms) ? null : new Date(ms).toISOString();
      if (at && (t.newest === null || at > t.newest)) t.newest = at;
    }
    const cutoff = days === null ? null : new Date(Date.parse(nowIso) - days * 86400000).toISOString();
    const wantProject = named !== "any" && named !== "mine" ? (projectSeen(named) ? named : null) : undefined;
    const qn = absent(q) || typeof q !== "string" ? null : q.trim().replace(/\s+/g, " ").toLowerCase();
    /** @type {DirectoryRow[]} */
    const rows = [];
    for (const e of followed) {
      const entity = e.entity_id;
      if (typeof entity !== "string") continue;   /* entities' ids are text (its R1): never */
      /** @type {Tally} */
      const t = tally.get(entity) || { documents: new Set(), questions: new Set(), projects: new Set(), newest: null };
      const mine = [...t.projects].some(worksOn);
      if (named === "mine" && !mine) continue;
      if (wantProject !== undefined && !(wantProject && t.projects.has(wantProject))) continue;
      if (cutoff !== null && !(t.newest && t.newest >= cutoff)) continue;
      /** @type {DirectoryRow} */
      const row = { entity, kind: e.kind, mine, newest_added: t.newest, t };
      if (qn !== null || office !== null) {
        const look = this.#directoryLook({ entity_id: entity, kind: e.kind }, today, viewer);
        if (office !== null && !look.posts.some((x) => x.office.entity === office || x.body?.entity === office)) continue;
        if (qn !== null && !look.words.some((w) => w.includes(qn))) continue;
        row.look = look;
      }
      rows.push(row);
    }
    rows.sort(People.#directoryOrder);
    const start = after ? rows.findIndex((r) => People.#directoryOrder(r, after) > 0) : 0;
    const rest = start === -1 ? [] : rows.slice(start);
    const page = rest.slice(0, cap).map((r) => {
      const look = r.look || this.#directoryLook({ entity_id: r.entity, kind: r.kind }, today, viewer);
      return { entity: r.entity, kind: r.kind, name: look.name, today: look.today, documents: r.t.documents.size,
               questions: r.t.questions.size, projects: r.t.projects.size, newest_added: r.newest_added, mine: r.mine,
               ...(r.kind === "office" ? { holders: look.holders } : undefined) };
    });
    const last = page.length ? rest[page.length - 1] : null;
    const truncated = rest.length > cap;
    return { ok: true, following: rows.length, in_your_projects: rows.filter((r) => r.mine).length, rows: page, limit: cap,
             truncated, cursor: truncated && last ? People.#cursorOf(last) : null,
             detail: localize("people.index.directory_follows", "the people and organisations the record follows, never the team's own members; each row counts the documents, questions and projects naming it among those you may see, and when the newest was added") };
  }

  /* R37: the order: named in the viewer's projects first, then the newest added first (never added last), then by id. */
  /** @param {DirectoryKey} a @param {DirectoryKey} b @returns {number} */
  static #directoryOrder(a, b) {
    if (a.mine !== b.mine) return a.mine ? -1 : 1;
    if (a.newest_added !== b.newest_added) {
      if (a.newest_added === null) return 1;
      if (b.newest_added === null) return -1;
      return a.newest_added > b.newest_added ? -1 : 1;
    }
    return a.entity < b.entity ? -1 : a.entity > b.entity ? 1 : 0;
  }
  /** @param {DirectoryKey} r @returns {string} */
  static #cursorOf(r) { return Buffer.from(JSON.stringify([r.mine ? 1 : 0, r.newest_added, r.entity])).toString("base64url"); }
  /* A cursor's order key, or false when it is not one this read answered. */
  /** @param {unknown} c @returns {DirectoryKey | false} */
  static #cursorKey(c) {
    if (typeof c !== "string" || c.length > 400) return false;
    /** @type {unknown} the cursor this read answered, decoded (its own channel) */
    let k;
    try { k = JSON.parse(Buffer.from(c, "base64url").toString("utf8")); } catch { return false; }
    if (!isList(k) || k.length !== 3) return false;
    const [mine, newest, entity] = k;
    if (!oneOf([0, 1], mine) || !(newest === null || typeof newest === "string") || typeof entity !== "string" || !filled(entity)) return false;
    return { mine: mine === 1, newest_added: newest, entity };
  }

  /* R37: who a row is today: a person's posts held on `today` (lines' holds, with the body each office is a post in or
     part of), an organisation's kind, sector and the registry's note; with its name and the words `q` matches. */
  /** @param {{ entity_id: string, kind: unknown }} e @param {string} today @param {unknown} viewer @returns {DirectoryLook} */
  #directoryLook(e, today, viewer) {
    /** @type {Members} */
    const ent = this.#entity(e.entity_id) || {};
    const name = ent.label ?? null;
    const words = [name, ...(isList(ent.aliases) ? ent.aliases.filter((a) => !(isObj(a) && a.withdrawn)).map((a) => (isObj(a) ? a.alias : undefined)) : [])]
      .filter((v) => typeof v === "string").filter(filled).map((s) => s.trim().replace(/\s+/g, " ").toLowerCase());
    /* R38 (N1050): beside the note, who wrote it (entities' declared_by) and whether that author is a machine identity,
       so a screen tells setup's seeding from a member's words without reading the note's text */
    if (e.kind !== "person") {
      const noteBy = typeof ent.declared_by === "string" && filled(ent.declared_by) ? ent.declared_by : null;
      return { name, words, posts: [], today: { kind: e.kind, sector: ent.sector ?? null, note: ent.note ?? null, note_by: noteBy,
                                                machine: isMachineIdentity(noteBy) === true },
               ...(e.kind === "office" ? { holders: this.#holdersOf(e.entity_id, today, viewer) } : undefined) };
    }
    /** @param {unknown} id @returns {{ entity: unknown, label: unknown } | null} */
    const label = (id) => { const x = filled(id) ? this.#entity(id) : null; return x ? { entity: id, label: x.label ?? null } : null; };
    /** @param {Members} l @returns {boolean} */
    const heldOn = (l) => !l.withdrawn && People.#judge(l.valid, today, People.#through(l)) === "in";
    /** @type {DirectoryPost[]} */
    const posts = [];
    /** @type {unknown} */
    const held = this.#lines ? this.#lines.linesOf({ entity: e.entity_id, kinds: ["holds"], direction: "from", limit: READ_LIST_MAX, viewer }) : null;
    for (const l of listOf(held)) {
      if (l.kind !== "holds" || lineFrom(l) !== e.entity_id || !heldOn(l)) continue;
      const office = label(lineTo(l)) || { entity: lineTo(l), label: null };
      /** @type {{ entity: unknown, label: unknown } | null} */
      let body = null;
      /** @type {unknown} */
      const above = this.#lines.linesOf({ entity: office.entity, kinds: ["post_in", "part_of"], direction: "from", limit: READ_LIST_MAX, viewer });
      for (const u of listOf(above))
        if (lineFrom(u) === office.entity && heldOn(u)) { body = label(lineTo(u)); if (body) break; }
      posts.push({ line_id: lineId(l), title: People.#title(l), capacity: l.capacity ?? null, office, body });
    }
    for (const x of posts) for (const s of [x.office.label, x.body?.label, x.title]) if (typeof s === "string" && filled(s)) words.push(s.trim().replace(/\s+/g, " ").toLowerCase());
    return { name, words, posts, today: { posts } };
  }

  /* R41: the persons holding an office today, at most DIRECTORY_HOLDERS_MAX, by entity id: a `holds` line to it whose
     validity civil-time does not rule `out` at `today` (an open end is not out), as the viewer sees the line. */
  /** @param {string} office @param {string} today @param {unknown} viewer @returns {Holder[]} */
  #holdersOf(office, today, viewer) {
    const found = new Map(/** @type {Array<[string, Holder]>} */ ([]));
    /** @type {unknown} */
    const held = this.#lines ? this.#lines.linesOf({ entity: office, kinds: ["holds"], direction: "to", limit: READ_LIST_MAX, viewer }) : null;
    for (const l of listOf(held)) {
      const who = lineFrom(l);
      if (l.withdrawn || l.kind !== "holds" || lineTo(l) !== office || typeof who !== "string" || !filled(who) || found.has(who)) continue;
      if (People.#judge(l.valid, today, People.#through(l)) === "out") continue;
      const e = this.#entity(who);
      if (e && e.kind === "person") found.set(who, { entity: who, label: e.label ?? null });
    }
    return [...found.values()].sort((a, b) => (a.entity < b.entity ? -1 : a.entity > b.entity ? 1 : 0)).slice(0, DIRECTORY_HOLDERS_MAX);
  }

  /* ===================================================================== *
   * STAFFING (R18, R19)
   * ===================================================================== */

  /** R19: one roster source per module, asked in the modules' total order. Any value is taken; one that is not a
   *  function is refused as malformed (membership's listenerRefusal).
   *  @param {string} module the registering module @param {unknown} source a RosterSource */
  registerRosterSource(module, source) {
    const refused = listenerRefusal(this.#roster, module, source);
    if (refused) return refused;
    /* Unreachable: `listenerRefusal` answers null only for a non-empty string `module` and a function `source`. */
    if (!isRosterSource(source)) throw new TypeError("people: a registration listenerRefusal passed is malformed");
    return People.#listen(this.#roster, module, source);
  }
  /** R25: told of each new gated-open result, once.
   *  @param {string} module the registering module @param {ResultListener} fn */
  onCheckResult(module, fn) {
    const refused = listenerRefusal(this.#onResult, module, fn);
    if (refused) return refused;
    return People.#listen(this.#onResult, module, fn);
  }
  /* A registration membership's listenerRefusal passed (a malformed or second one is its refusal), recorded in order. */
  /** @template F @param {Listening<F>[]} list @param {string} module @param {F} fn */
  static #listen(list, module, fn) {
    list.push({ module, fn, seq: list.length });
    /** @param {string} m @returns {number} */
    const rank = (m) => { const i = MODULE_ORDER.indexOf(m); return i === -1 ? Infinity : i; };
    list.sort((a, b) => (rank(a.module) - rank(b.module)) || (a.seq - b.seq));
    return { ok: true };
  }

  /** R18: the persons holding a holds line to the organisation or its parts at `at`, and beside them each roster source's
   *  answer with its level. Roster rows are never copied into lines.
   *  @param {{ organisation?: unknown, at?: unknown, viewer?: unknown }} [args] */
  staffingAt({ organisation, at, viewer = null } = {}) {
    if (typeof organisation !== "string" || !filled(organisation)) return noEntity("staffing is read for one organisation, by its entity id");
    if (this.#denied(viewer)) return People.#noViewer();
    if (!this.#entities.has(organisation)) return noSuchEntity(organisation);
    if (at === undefined || at === null || at === "") return refuse("NO_DATE", "staffing is read as of a date (at)");
    const units = [organisation];
    /** @type {unknown} */
    const s = this.#lines.structureAt({ entity: organisation, at, kinds: ["part_of"], viewer });
    const parts = isObj(s) ? (isList(s.held) ? s.held.filter(isObj) : listOf(s)) : [];
    for (const l of parts) { const from = lineFrom(l); if (l.kind === "part_of" && lineTo(l) === organisation && typeof from === "string" && filled(from) && !units.includes(from)) units.push(from); }
    /** @type {StaffItem[]} */
    const held = [];
    /** @type {Array<StaffItem & { undetermined: { why: Why | OwnerWhy } }>} */
    const undetermined = [];
    let truncated = false;
    for (const u of units) {
      /** @type {unknown} */
      const r = this.#lines.linesOf({ entity: u, kinds: ["holds"], direction: "to", limit: READ_LIST_MAX, viewer });
      if (isObj(r) && r.truncated) truncated = true;
      for (const l of listOf(r)) {
        if (l.withdrawn || l.kind !== "holds" || lineTo(l) !== u) continue;
        const j = People.#judge(l.valid, at, People.#through(l));
        /** @type {StaffItem} */
        const item = { unit: u, person: lineFrom(l), line_id: lineId(l), capacity: l.capacity ?? null, valid: l.valid ?? null,
                       grade: { assertion: l.assertion ?? null, ends: l.ends ?? null }, citation: l.basis ?? null };
        if (j === "in") held.push(item); else if (j !== "out") undetermined.push({ ...item, undetermined: { why: j.why } });
      }
    }
    const rosters = this.#roster.length ? this.#roster.map(({ module, fn }) => {
      try { return { source: module, level: word("people.held_table_read", { module: String(module) }), answer: fn({ organisation, at, viewer }) }; }
      catch (e) { return { source: module, failed: true, level: word("people.held_table_read", { module: String(module) }), error: String((isObj(e) && e.message) || e).slice(0, 200) }; }
    }) : [{ source: null, level: word("people.held_as_a_table_not") }];
    const h = bounded(held, READ_LIST_MAX, truncated), u = bounded(undetermined);
    return { ok: true, organisation, at, units, staff: h.items, undetermined: u.items, rosters,
             truncated: { staff: h.truncated, undetermined: u.truncated }, limit: READ_LIST_MAX };
  }

  /* ===================================================================== *
   * MEMBERS' TIES (R20; K1490)
   * ===================================================================== */

  /** R20: a member's own tie, by their own act; there is no field naming another member.
   *  @param {{ entity?: unknown, kind?: unknown, note?: unknown, attribution?: unknown, by?: unknown }} [args]
   *  @returns {TieAnswer} */
  declareTie({ entity, kind, note, attribution, by = null } = {}) {
    const member = memberOf(by);
    if (!member) return refuse("MEMBER_ACT_ONLY", "a tie is declared by the member it is theirs, stamped from their session; the machine declares none");
    if (typeof entity !== "string" || !filled(entity)) return noEntity("a tie names the registered entity it is to, by its id");
    if (!this.#entities.has(entity)) return noSuchEntity(entity);
    if (!oneOf(TIE_KINDS, kind)) return refuse("UNKNOWN_TIE_KIND", `a tie is one of ${TIE_KINDS.join(", ")}`, { kinds: [...TIE_KINDS] });
    const n = clean(note);
    if (!n) return refuse("NO_NOTE", "a tie carries a note in the member's own words");
    if (!oneOf(ATTRIBUTION_LEVELS, attribution))
      return refuse("UNKNOWN_ATTRIBUTION", `a tie's disclosure is at one of ${ATTRIBUTION_LEVELS.join(", ")}`, { levels: [...ATTRIBUTION_LEVELS] });
    const at = this.#now();
    return this.#record.transact(() => {
      const r = this.#record.allocId("MTI", at.slice(0, 4));
      /* record-core R1, R76: only its MINT_EXHAUSTED carries `ok` (false); an id handed out carries none */
      if (!r || "ok" in r) return r;
      /* allocId's id, text whenever it is not a refusal (record-core R62) */
      const id = String(r.id);
      this.#sql.exec(`INSERT INTO member_ties (tie_id,member,entity,kind,note,attribution,at) VALUES (?,?,?,?,?,?,?)`,
                     id, member, entity, kind, n, attribution, at);
      return { ok: true, tie_id: id, member, entity, kind, attribution, at };
    });
  }

  /** R20: a tie withdrawn by its member (or an administrator); kept, marked withdrawn. Another's tie answers as absent.
   *  @param {WithdrawArgs & { tieId?: unknown }} [args]
   *  @returns {Refusal | { ok: true, already: true, tie_id: string, withdrawn: Withdrawn } | { ok: true, tie_id: string, withdrawn: Withdrawn }} */
  withdrawTie({ tieId, reason, by = null } = {}) {
    const why = clean(reason);
    if (!why) return refuse("NO_REASON", "a withdrawal says why; it is kept beside the tie");
    /** @type {TieRow | null} */
    const t = filled(tieId) ? this.#one(`SELECT * FROM member_ties WHERE tie_id=?`, tieId) : null;
    const who = memberOf(by);
    if (!t || !who || (t.member !== who && !this.#isAdmin(who))) return refuse("NO_SUCH_TIE", "no tie of yours answers to that id", { tie_id: tieId ?? null });
    if (t.withdrawn_at) return { ok: true, already: true, tie_id: t.tie_id, withdrawn: { by: t.withdrawn_by, at: t.withdrawn_at, reason: t.withdrawn_reason } };
    const at = this.#now();
    this.#sql.exec(`UPDATE member_ties SET withdrawn_by=?, withdrawn_at=?, withdrawn_reason=? WHERE tie_id=?`, String(by), at, why, tieId);
    return { ok: true, tie_id: t.tie_id, withdrawn: { by: String(by), at, reason: why } };
  }

  /* R20: may this viewer read `member`'s ties: that member, or an administrator. */
  /** @param {string} member @param {unknown} viewer @returns {boolean} */
  #seesTies(member, viewer) {
    const v = viewerMember(viewer);
    return !!v && (v === member || this.#isAdmin(v));
  }
  /** @param {TieRow} t @returns {TieView} */
  static #tieView(t) {
    return { tie_id: t.tie_id, member: t.member, entity: t.entity, kind: t.kind, note: t.note, attribution: t.attribution, at: t.at,
             withdrawn: t.withdrawn_at ? { by: t.withdrawn_by, at: t.withdrawn_at, reason: t.withdrawn_reason } : null };
  }

  /** R20: a member's ties, to them and administrators; any other viewer is answered exactly as for no tie.
   *  @param {{ member?: unknown, viewer?: unknown }} [args]
   *  @returns {{ ok: true, member: string | null, count: number, ties: TieView[], truncated?: boolean }} */
  tiesOf({ member, viewer = null } = {}) {
    const m = typeof member === "string" && filled(member) ? (member.startsWith("member:") ? member.slice(7) : member) : viewerMember(viewer);
    if (typeof m !== "string" || !filled(m) || !this.#seesTies(m, viewer)) return { ok: true, member: m ?? null, count: 0, ties: [] };
    /** @type {TieRow[]} */
    const rows = this.#rows(`SELECT * FROM member_ties WHERE member=? ORDER BY at, tie_id LIMIT ?`, m, READ_LIST_MAX + 1);
    return { ok: true, member: m, count: Math.min(rows.length, READ_LIST_MAX), ties: rows.slice(0, READ_LIST_MAX).map(People.#tieView),
             truncated: rows.length > READ_LIST_MAX };
  }

  /** R20: for `case-disclosures`, the member's unwithdrawn ties to any of the entities, each with its attribution level.
   *  @param {{ entities?: unknown, member?: unknown, viewer?: unknown }} [args]
   *  @returns {{ ok: true, member: string | null, ties: TieView[] }} */
  tiesConcerning({ entities, member, viewer = null } = {}) {
    const m = typeof member === "string" && filled(member) ? (member.startsWith("member:") ? member.slice(7) : member) : null;
    const want = isList(entities) ? entities.filter(filled) : [];
    if (!m || !this.#seesTies(m, viewer) || !want.length) return { ok: true, member: m, ties: [] };
    /** @type {TieRow[]} */
    const rows = this.#rows(`SELECT * FROM member_ties WHERE member=? AND withdrawn_at IS NULL ORDER BY at, tie_id`, m);
    const ties = rows.filter((t) => want.includes(t.entity)).map(People.#tieView);
    return { ok: true, member: m, ties };
  }

  /* ===================================================================== *
   * THE PROTECTED SOURCE LINK (R21; DEC-78 item 5, K1484 row 18)
   * ===================================================================== */

  /** R21: a link from a source to a person, read only by the members it lists.
   *  @param {{ source?: unknown, person?: unknown, evidence?: unknown, sight?: unknown, by?: unknown }} [args] */
  linkSourceToPerson({ source, person, evidence, sight, by = null } = {}) {
    if (!memberOf(by)) return refuse("MEMBER_ACT_ONLY", "a source is linked to a person only by a member's own act");
    if (typeof source !== "string" || !filled(source) || !this.#sourceHeld(source, by)) return refuse("NO_SUCH_SOURCE", "no source with that id is held", { source: source ?? null });
    if (!filled(person)) return noSuchEntity(person ?? null);
    const bad = this.#personRefusal(person);
    if (bad) return bad;
    const ev = clean(evidence);
    if (!ev) return refuse("NO_EVIDENCE", "a link from a source to a person carries its evidence");
    const list = isList(sight) ? [...new Set(sight.filter((v) => typeof v === "string").filter(filled).map((s) => (s.startsWith("member:") ? s.slice(7) : s)))] : [];
    if (!list.length) return refuse("NO_SIGHT_LIST", "a link from a source to a person names the members who may read it");
    const at = this.#now(), stamp = String(by);
    /* N617: a later link of the same pair governs; the one it replaces is kept, with who replaced it and when */
    return this.#record.transact(() => {
      /** @type {LinkRow | null} */
      const prior = this.#one(`SELECT * FROM source_person_links WHERE source=? AND person=?`, source, person);
      if (prior) {
        this.#sql.exec(`INSERT INTO source_person_link_history (source,person,evidence,sight_json,by_actor,at,replaced_by,replaced_at)
                        VALUES (?,?,?,?,?,?,?,?)`, prior.source, prior.person, prior.evidence, prior.sight_json, prior.by_actor, prior.at, stamp, at);
        this.#sql.exec(`DELETE FROM source_person_links WHERE source=? AND person=?`, source, person);
      }
      this.#sql.exec(`INSERT INTO source_person_links (source,person,evidence,sight_json,by_actor,at) VALUES (?,?,?,?,?,?)`,
                     source, person, ev, JSON.stringify(list), stamp, at);
      return { ok: true, source, person, sight: list, at, ...(prior ? { replaced: { by: prior.by_actor, at: prior.at } } : undefined) };
    });
  }
  /* sources R9: a source the linking member may read (its own refusal answers alike for an absent one). */
  /** @param {string} id @param {unknown} by @returns {boolean} */
  #sourceHeld(id, by) {
    try {
      if (!this.#sources || typeof this.#sources.rungOf !== "function") return false;
      /** @type {unknown} */
      const r = this.#sources.rungOf({ source: id, viewer: `member:${memberOf(by)}` });
      return !!r && !(isObj(r) && (r.ok === false || r.reason === "NO_SUCH_SOURCE"));
    } catch { return false; }
  }

  /** R21: the links on a source or a person, to a listed member only; to anyone else exactly as if none were held.
   *  @param {{ source?: unknown, person?: unknown, viewer?: unknown }} [args]
   *  @returns {Refusal | { ok: true, count: number, links: Array<{ source: string, person: string, evidence: string,
   *    sight: unknown, by: string | null, at: string }> }} */
  sourceLinksOf({ source = null, person = null, viewer = null } = {}) {
    if (!filled(source) && !filled(person))
      return refuse("NO_LINK_SUBJECT", localize("people.index.link_read_names_source_or_person", "A source link is read for one source (source_id) or one person (person); this read names neither."));
    const v = viewerMember(viewer);
    /** @type {LinkRow[]} */
    const rows = filled(source) ? this.#rows(`SELECT * FROM source_person_links WHERE source=? ORDER BY person`, source)
      : filled(person) ? this.#rows(`SELECT * FROM source_person_links WHERE person=? ORDER BY source`, person) : [];
    const links = rows.filter((r) => { if (!v) return false; const l = json(r.sight_json) || []; return isList(l) && l.includes(v); })
      .map((r) => ({ source: r.source, person: r.person, evidence: r.evidence, sight: json(r.sight_json), by: r.by_actor, at: r.at }));
    return { ok: true, count: links.length, links };
  }
  /** R34 (N600): for other modules' code only, never an op and never answered to a viewer: null when no source link to
   *  `person` is held, else the members every held link to that person admits (the intersection of their sight lists).
   *  Synchronous; writes nothing; never throws; an unregistered or malformed id answers null. A store it cannot read
   *  answers [], a link admitting no one: fail closed, never "no link".
   *  @param {unknown} person @returns {string[] | null} */
  sourceLinkSight(person) {
    if (!filled(person)) return null;
    try {
      /** @type {Array<{ sight_json: string }>} */
      const rows = this.#rows(`SELECT sight_json FROM source_person_links WHERE person=? ORDER BY source`, person);
      if (!rows.length) return null;
      /** @type {string[] | null} */
      let admitted = null;
      for (const r of rows) {
        const l = json(r.sight_json);
        const list = (isList(l) ? l : []).filter((v) => typeof v === "string").filter(filled);
        admitted = admitted === null ? [...new Set(list)] : admitted.filter((m) => list.includes(m));
      }
      return admitted === null ? [] : admitted.sort();
    } catch { return []; }
  }

  /* ===================================================================== *
   * INTEREST CHECKS (R22–R25; K1491, K1473). The hypothesis layer: never a fact, never stored on a person.
   * ===================================================================== */

  /** R22: a member's own check, a new check or a new version of one.
   *  @param {CheckArgs} [args] */
  defineCheck({ name, condition, denominator, project = null, check = null, by = null } = {}) {
    const n = clean(name, 200);
    if (!n) return refuse("NO_NAME", "a check carries a name");
    const hyp = hypothesisNamed(name, condition, denominator);
    if (hyp) return refuse("HYPOTHESIS_NOT_A_FACT", `a check rests on held facts, never on a hypothesis (${hyp} is one)`, { hypothesis: hyp });
    const err = conditionError(condition);
    if (err) return refuse("BAD_CONDITION", err);
    const den = clean(denominator, 400);
    if (!den) return refuse("NO_DENOMINATOR", "a check names the set it counts against");
    if (typeof project === "string" && filled(project) && !(this.#record.bundleInfo(project) && this.#record.bundleInfo(project)?.type === "project")) return noSuchProject(project);
    if (!filled(by)) return noBy("a check");
    const machine = isMachineIdentity(by) ? 1 : 0;
    const at = this.#now(), stamp = String(by);
    const proj = typeof project === "string" && filled(project) ? project : null;
    if (typeof check === "string" && filled(check)) {
      /** @type {{ v: number | null, m: number | null } | null} */
      const prior = this.#one(`SELECT MAX(version) AS v, MAX(machine) AS m FROM interest_checks WHERE check_id=?`, check);
      if (!prior || prior.v == null) return refuse("NO_SUCH_CHECK", "no check with that id is held", { check });
      const v = Number(prior.v) + 1;
      this.#sql.exec(`INSERT INTO interest_checks (check_id,version,name,condition_json,denominator,project,machine,by_actor,at)
                      VALUES (?,?,?,?,?,?,?,?,?)`, check, v, n, JSON.stringify(condition), den, typeof project === "string" && filled(project) ? project : null,
                     Number(prior.m) ? 1 : machine, stamp, at);
      this.#changed(check, proj);
      return { ok: true, check, version: v, at };
    }
    const out = this.#record.transact(() => {
      const r = this.#record.allocId("CHK", at.slice(0, 4));
      /* record-core R1, R76: only its MINT_EXHAUSTED carries `ok` (false); an id handed out carries none */
      if (!r || "ok" in r) return r;
      /* allocId's id, text whenever it is not a refusal (record-core R62) */
      const id = String(r.id);
      this.#sql.exec(`INSERT INTO interest_checks (check_id,version,name,condition_json,denominator,project,machine,by_actor,at)
                      VALUES (?,1,?,?,?,?,?,?,?)`, id, n, JSON.stringify(condition), den, proj, machine, stamp, at);
      return { ok: true, check: id, version: 1, at };
    });
    if (out && out.ok) this.#changed(String(out.check), proj);
    return out;
  }

  /** R35 (N605): told once, after the act, that a check was defined, given a new version, or switched in a project, so
   *  `scheduler` re-arms its wake for R23's consumer.
   *  Any value is taken; one that is not a function is refused as malformed (membership's listenerRefusal).
   *  @param {string} module the registering module @param {unknown} fn a ChangedListener */
  onChecksChanged(module, fn) {
    const refused = listenerRefusal(this.#onChanged, module, fn);
    if (refused) return refused;
    /* Unreachable: `listenerRefusal` answers null only for a non-empty string `module` and a function `fn`. */
    if (!isChangedListener(fn)) throw new TypeError("people: a registration listenerRefusal passed is malformed");
    return People.#listen(this.#onChanged, module, fn);
  }
  /* R35: each listener called with {check, project} once the act has committed (record-core's `afterCommit`: at once
     outside a transaction, after the outermost one inside it, never when it rolls back); a throwing one never undoes the
     act, and the notice writes nothing. */
  /** @param {string} check @param {string | null} project */
  #changed(check, project) {
    if (!this.#onChanged.length) return;
    const notice = { check, project: project ?? null };
    const tell = () => { for (const l of this.#onChanged) { try { l.fn({ ...notice }); } catch { /* the act stands */ } } };
    if (typeof this.#record.afterCommit === "function") this.#record.afterCommit(tell); else tell();
  }

  /** R22: any check switched off (or on again) in one project by a member of that project.
   *  @param {{ check?: unknown, project?: unknown, on?: unknown, by?: unknown }} [args]
   *  @returns {Refusal | NoSuchProjectRefusal<unknown> | { ok: true, check: string, project: string, on: boolean, at: string }} */
  switchCheck({ check, project, on, by = null } = {}) {
    if (typeof check !== "string" || !filled(check) || !this.#has(`SELECT 1 AS x FROM interest_checks WHERE check_id=?`, check))
      return refuse("NO_SUCH_CHECK", "no check with that id is held", { check: check ?? null });
    const who = memberOf(by);
    if (typeof project !== "string" || !filled(project) || !who || !this.#membership.inSight(project, `member:${who}`)) return noSuchProject(project ?? null);
    if (typeof on !== "boolean") return refuse("NO_SWITCH", "a switch says on: true or on: false");
    const at = this.#now();
    this.#sql.exec(`INSERT INTO interest_check_switches (check_id,project,is_on,by_actor,at) VALUES (?,?,?,?,?)`, check, project, on ? 1 : 0, String(by), at);
    this.#changed(check, project);
    return { ok: true, check, project, on, at };
  }
  /** @param {string} check @param {unknown} project @returns {boolean} */
  #onIn(check, project) {
    if (!filled(project)) return true;
    /** @type {{ is_on: number } | null} */
    const r = this.#one(`SELECT is_on FROM interest_check_switches WHERE check_id=? AND project=? ORDER BY seq DESC LIMIT 1`, check, project);
    return !r || Number(r.is_on) === 1;
  }
  /* A check's latest version, the one evaluated. */
  /** @returns {CheckRow[]} */
  #latest() {
    return this.#rows(`SELECT c.* FROM interest_checks c JOIN (SELECT check_id, MAX(version) AS v FROM interest_checks GROUP BY check_id) l
                        ON l.check_id = c.check_id AND l.v = c.version ORDER BY c.check_id`);
  }
  /* Switched on: off only where every project that has switched it has switched it off and it belongs to none. */
  /** @param {CheckRow} c @returns {boolean} */
  #switchedOn(c) {
    if (filled(c.project)) return this.#onIn(c.check_id, c.project);
    /** @type {Array<{ project: string }>} */
    const switched = this.#rows(`SELECT DISTINCT project FROM interest_check_switches WHERE check_id=?`, c.check_id);
    const projects = switched.map((r) => r.project);
    return !projects.length || projects.some((p) => this.#onIn(c.check_id, p));
  }
  /* R24 (K1504; K1505 (8)): a machine check's version is open only past its gate; a member's check shows at once. */
  /** @param {CheckRow} c @returns {boolean} */
  #gateOpen(c) {
    if (!Number(c.machine)) return true;
    /** @type {{ false_alarm_rate: number } | null} */
    const g = this.#one(`SELECT false_alarm_rate FROM interest_check_gates WHERE check_id=? AND version=?`, c.check_id, c.version);
    return !!g && Number(g.false_alarm_rate) <= GATE_RATE_MAX;
  }

  /* The readers a check's evaluation reads through. */
  /** @returns {Readers} */
  #readers() {
    return { lines: this.#lines, events: this.#events, money: this.#money,
             sectorIs: (id, sector) => {
               const e = this.#entity(id);
               if (!e) return false;
               if (sector === "government" && e.kind === "office") return true;
               return e.sector === sector;
             } };
  }

  /** R23: every switched-on check over the held persons, within the budget, resuming where it stopped. A pass ends at
   *  the last person and records its denominator (the persons holding a fact of the first end); the next call starts a
   *  fresh pass, so a changed fact is evaluated again. A computation, never a model run; matches go to the checks' own
   *  result table with their derivation and denominator.
   *  @param {{ budgetMs?: unknown }} [args] @returns {{ ok: true, evaluated: number, remaining: boolean }} */
  evaluateChecks({ budgetMs = 1000 } = {}) {
    const started = Date.now();
    const budget = Math.max(0, Number(budgetMs) || 0);
    const readers = this.#readers();
    let evaluated = 0, remaining = false;
    for (const c of this.#latest()) {
      if (!this.#switchedOn(c)) continue;
      const condition = json(c.condition_json);
      if (!isCondition(condition)) continue;
      /** @type {{ after: string, base: number, done_base: number | null } | null} */
      const cur = this.#one(`SELECT after, base, done_base FROM interest_check_cursor WHERE check_id=? AND version=?`, c.check_id, c.version);
      let after = cur ? cur.after : "", base = cur ? Number(cur.base) : 0;
      const doneBase = cur && cur.done_base != null ? Number(cur.done_base) : null;
      /** @param {string} a @param {number} b @param {number | null} done */
      const save = (a, b, done) => this.#sql.exec(`INSERT INTO interest_check_cursor (check_id,version,after,base,done_base) VALUES (?,?,?,?,?)
                        ON CONFLICT(check_id, version) DO UPDATE SET after=excluded.after, base=excluded.base, done_base=excluded.done_base`,
                        c.check_id, c.version, a, b, done);
      for (;;) {
        if (evaluated > 0 && Date.now() - started >= budget) { remaining = true; break; }
        const next = this.#foreignRows(`SELECT entity_id FROM entities WHERE entity_id > ? ORDER BY entity_id LIMIT 1`, after)[0] ?? null;
        if (!next) { save("", 0, base); break; }
        /* entities' ids are text (its R1), and a NULL id is never greater than `after` */
        after = String(next.entity_id);
        const e = this.#entity(after);
        if (e && e.kind === "person") {
          const r = evaluatePerson(readers, after, condition, MACHINE_VIEWER);
          if (r.has) base++;
          for (const m of r.matches) this.#recordResult(c, m);
          evaluated++;
        }
        save(after, base, doneBase);
      }
      if (remaining) break;
    }
    return { ok: true, evaluated, remaining };
  }

  /** @param {CheckRow} c @param {Match} m */
  #recordResult(c, m) {
    const derivation = { check: c.check_id, version: Number(c.version), ...m.derivation, rows: m.rows };
    const id = sha256HexSync(canonicalJson({ check: c.check_id, version: Number(c.version), rows: m.rows }));
    if (this.#has(`SELECT 1 AS x FROM interest_check_results WHERE result_id=?`, id)) return;
    this.#sql.exec(`INSERT INTO interest_check_results (result_id,check_id,version,project,derivation_json,denominator,told,at)
                    VALUES (?,?,?,?,?,?,0,?)`, id, c.check_id, Number(c.version), c.project ?? null, JSON.stringify(derivation), c.denominator, this.#now());
    if (this.#gateOpen(c)) this.#tell(c, id);
  }
  /* R23: a result's denominator: the set it counts against, and its size over the last completed pass (null before one
     completes, never a partial count shown as whole). */
  /** @param {ResultRow} r @returns {{ label: string, counted: number | null }} */
  #denominator(r) {
    /** @type {{ done_base: number | null } | null} */
    const cur = this.#one(`SELECT done_base FROM interest_check_cursor WHERE check_id=? AND version=?`, r.check_id, Number(r.version));
    return { label: r.denominator, counted: cur && cur.done_base != null ? Number(cur.done_base) : null };
  }
  /* R25: each listener told once of a gated-open result. */
  /** @param {CheckRow} c @param {string} resultId */
  #tell(c, resultId) {
    /** @type {ResultRow | null} */
    const r = this.#one(`SELECT * FROM interest_check_results WHERE result_id=? AND told=0`, resultId);
    if (!r) return;
    this.#sql.exec(`UPDATE interest_check_results SET told=1 WHERE result_id=?`, resultId);
    const result = this.#resultView(r, c);
    for (const l of this.#onResult) { try { l.fn({ result }); } catch { /* a listener's failure never undoes the result */ } }
  }
  /* R24 (DEC-131): the one view of a result, answered by `op=interestchecks` and told to R25's listeners alike, so the
     mark reaches a member wherever the result does. */
  /** @param {ResultRow} r @param {CheckRow} c @returns {ResultView} */
  #resultView(r, c) {
    return { result_id: r.result_id, check: r.check_id, version: Number(r.version), name: c.name, project: r.project ?? null,
             derivation: /** @type {StoredDerivation} its own column, written by `#recordResult` */ (json(r.derivation_json)),
             denominator: this.#denominator(r), at: r.at,
             by: "the machine's", layer: "hypothesis", label: "Noticed", mark: HINT_MARK, detail: HINT_DETAIL };
  }

  /** R24: a machine check version's gate, by an administrator: its gold set and measured false-alarm rate.
   *  @param {{ check?: unknown, version?: unknown, goldSet?: unknown, falseAlarmRate?: unknown, by?: unknown }} [args] */
  recordCheckGate({ check, version, goldSet, falseAlarmRate, by = null } = {}) {
    const who = memberOf(by);
    if (!who || !this.#isAdmin(who)) return notAnAdmin(by ?? null, "recording a check's measured gate");
    /** @type {CheckRow | null} */
    const c = filled(check) ? this.#one(`SELECT * FROM interest_checks WHERE check_id=? AND version=?`, check, Number(version)) : null;
    if (!c) return refuse("NO_SUCH_CHECK", "no check version with that id is held", { check: check ?? null, version: version ?? null });
    const gold = clean(goldSet);
    if (!gold) return refuse("NO_GOLD_SET", "a gate names the gold set the false-alarm rate was measured on");
    const rate = Number(falseAlarmRate);
    if (falseAlarmRate === null || falseAlarmRate === "" || !Number.isFinite(rate) || rate < 0 || rate > 1)
      return refuse("BAD_RATE", "a false-alarm rate is a number from 0 to 1");
    const at = this.#now(), stamp = String(by), v = Number(version);
    /* N617: a later measurement governs; the one it replaces is kept, with who replaced it and when */
    this.#record.transact(() => {
      /** @type {GateRow | null} */
      const prior = this.#one(`SELECT * FROM interest_check_gates WHERE check_id=? AND version=?`, check, v);
      if (prior) {
        this.#sql.exec(`INSERT INTO interest_check_gate_history (check_id,version,gold_set,false_alarm_rate,by_actor,at,replaced_by,replaced_at)
                        VALUES (?,?,?,?,?,?,?,?)`, check, v, prior.gold_set, prior.false_alarm_rate, prior.by_actor, prior.at, stamp, at);
        this.#sql.exec(`DELETE FROM interest_check_gates WHERE check_id=? AND version=?`, check, v);
      }
      this.#sql.exec(`INSERT INTO interest_check_gates (check_id,version,gold_set,false_alarm_rate,by_actor,at) VALUES (?,?,?,?,?,?)`,
                     check, v, gold, rate, stamp, at);
      return { ok: true };
    });
    const open = this.#gateOpen(c);
    if (open) {
      /** @type {Array<{ result_id: string }>} */
      const untold = this.#rows(`SELECT result_id FROM interest_check_results WHERE check_id=? AND version=? AND told=0`, check, Number(version));
      for (const r of untold) this.#tell(c, r.result_id);
    }
    return { ok: true, check: c.check_id, version: Number(version), false_alarm_rate: rate, open, at };
  }

  /** R24, R25: a check version's results once open, each the machine's, "Noticed", in the hypothesis layer. A result
   *  resting on any row the viewer may not see is withheld whole and not counted.
   *  @param {{ project?: unknown, check?: unknown, viewer?: unknown }} [args]
   *  @returns {Refusal | { ok: true, checks: CheckResults[] }} */
  checkResults({ project = null, check = null, viewer = null } = {}) {
    if (this.#denied(viewer)) return People.#noViewer();
    if (filled(project) && !this.#seesProject(project, viewer)) return { ok: true, checks: [] };
    const checks = this.#latest().filter((c) => (!filled(check) || c.check_id === check) && this.#seesProject(c.project, viewer)
      && (!filled(project) || this.#onIn(c.check_id, project)));
    const out = checks.map(/** @returns {CheckResults} */ (c) => {
      const head = { check: c.check_id, version: Number(c.version), name: c.name, machine: !!Number(c.machine), denominator: c.denominator };
      if (!this.#gateOpen(c)) return { ...head, gated: true, reason: word("people.check_false_alarm", { gate_rate_max: String(GATE_RATE_MAX * 100) }) };
      /** @type {ResultView[]} */
      const results = [];
      let truncated = false;
      /** @type {ResultRow[]} */
      const held = this.#rows(`SELECT * FROM interest_check_results WHERE check_id=? AND version=? ORDER BY result_id`, c.check_id, Number(c.version));
      for (const r of held) {
        if (!this.#seesProject(r.project, viewer)) continue;
        const d = json(r.derivation_json);
        const rows = isObj(d) && isList(d.rows) ? d.rows : [];
        if (!rows.every((row) => this.#rowVisible(row, viewer))) continue;
        if (results.length >= READ_LIST_MAX) { truncated = true; break; }
        results.push(this.#resultView(r, c));
      }
      return { ...head, gated: false, results, count: results.length, truncated };
    });
    return { ok: true, checks: out };
  }

  /** R22: the checks with their versions, for the switch and the gate.
   *  @param {{ viewer?: unknown }} [args]
   *  @returns {Refusal | { ok: true, checks: CheckView[] }} */
  listChecks({ viewer = null } = {}) {
    if (this.#denied(viewer)) return People.#noViewer();
    /** @type {CheckRow[]} */
    const all = this.#rows(`SELECT * FROM interest_checks ORDER BY check_id, version`);
    return { ok: true, checks: all.filter((c) => this.#seesProject(c.project, viewer))
      .map((c) => ({ check: c.check_id, version: Number(c.version), name: c.name, condition: json(c.condition_json), denominator: c.denominator,
                     project: c.project ?? null, machine: !!Number(c.machine), by: c.by_actor, at: c.at, open: this.#gateOpen(c) })) };
  }

  /* ===================================================================== *
   * THE CONNECTION OWNER (R26; connection-grammar R2, R6–R9)
   * ===================================================================== */

  /* R26: a registry the caller hands in (a test's own) takes this instance directly; the default registry's entry is
     made once at load (below) and reads through `host`. */
  /** @param {boolean} isDefault */
  #registerOwner(isDefault) {
    live.add(new WeakRef(this));
    if (isDefault) return;
    this.#registry.registerOwner({ owner: MODULE, kinds: IDENTITY_KIND_WORDS.map((k) => ({ ...k })),
                                   neighbours: (/** @type {NeighboursIn} */ args) => this.neighbours(args) });
  }

  /** R26 (K1563 (1)): the instance a load-time registration reads through: the one for `host` when the walk passes it,
   *  else the isolate's one instance, else none (`OWNER_HOST_AMBIGUOUS`).
   *  @param {unknown} host a Durable Object state or its storage, as the walk passes it @returns {People | null} */
  static forHost(host) {
    if (host) {
      const storage = isObj(host) && host.storage ? host.storage : host;
      /* only an object is a storage this isolate made an instance for */
      return (typeof storage === "object" && storage !== null ? instances.get(storage) : undefined) || null;
    }
    /** @type {People[]} */
    const alive = [];
    for (const r of live) { const p = r.deref(); if (p) alive.push(p); else live.delete(r); }
    return alive.length === 1 ? alive[0] ?? null : null;
  }

  /** R26: each visible, unwithdrawn claim on `node` as one hop in connection-grammar's shape, evidentiary, its evidence
   *  and grade the claim's.
   *  @param {NeighboursIn} [args]
   *  @returns {{ refused: string, why: string } | { items: Hop[], hub?: undefined, next?: number }
   *    | { items: Hop[], hub: { set_size: number, why: string, why_key: Why } }} */
  neighbours({ node, kinds = null, at, page = null, viewer, scope = null, host: _host = null } = {}) {
    if (viewer === undefined || viewer === null || viewer === "")
      return { refused: "VIEWER_MISSING", why: localize("people.index.read_names_member", "a read names the member reading; an absent viewer is neither an administrator nor the public") };
    /** @type {string[]} */
    const want = isList(kinds) ? kinds.filter((k) => oneOf(CLAIM_KINDS, k)).map(String) : [...CLAIM_KINDS];
    if (!filled(node) || this.#denied(viewer) || !want.length) return { items: [] };
    /** @type {ClaimRow[]} */
    const held = this.#rows(`SELECT * FROM identity_claims WHERE (a=? OR b=?) AND withdrawn_at IS NULL ORDER BY claim_id`, node, node);
    const rows = held.filter((c) => want.includes(c.kind) && this.#seesProject(c.project, viewer));
    /** @type {Hop[]} */
    const items = [];
    for (const c of rows) {
      const valid = { from: c.valid_from ?? null, to: c.valid_to ?? null, precision: "day", zone: "UTC" };
      const j = People.#judge(valid, at);
      if (j === "out") continue;
      const evidenceOf = json(c.evidence_json) || {};
      /* a claim's evidence is the object it was written as (`claimIdentity`) */
      const ev = isObj(evidenceOf) ? evidenceOf : {};
      /** @type {Array<{ source: string, extent: unknown, end: string }>} */
      const cited = [];
      for (const e of ["a", "b"]) { const x = ev[e]; if (isObj(x) && typeof x.captureSha === "string" && filled(x.captureSha)) cited.push({ source: x.captureSha, extent: x.extent ?? null, end: e }); }
      const evidence = cited.length ? cited : [{ source: `testimony:${c.by_actor ?? "a member"}`, statement: c.note }];
      /* R40 (N1226; connection-grammar R6): an undetermined hop's reason is its `{key, vars}`, passed on as civil-time answers it */
      items.push({ id: c.claim_id, from: c.a, to: c.b, kind: c.kind, owner: MODULE, valid, evidence,
                   grade: { assertion: c.grade, ends: [c.grade, c.grade] }, derived: null, why: c.why,
                   ...(j === "in" ? undefined : { undetermined: { why: keyedReason(j.why, "people.why.owner_settle_validity") } }) });
    }
    if (items.length > BOUNDS.hub)
      return { items: [], hub: { set_size: items.length, why: word("people.why.person_end_identity", { hub: BOUNDS.hub }),
             why_key: why("people.why.person_end_identity", { hub: BOUNDS.hub }) } };
    const start = typeof page === "number" && Number.isInteger(page) && page > 0 ? page : 0;
    const slice = items.slice(start, start + BOUNDS.fanout);
    return { items: slice, ...(start + BOUNDS.fanout < items.length ? { next: start + BOUNDS.fanout } : undefined) };
  }
}

/* R26 (K1563 (1)): registered once at load with connection-grammar's default registry, the plane's. */
defaultRegistry.registerOwner({ owner: MODULE, kinds: IDENTITY_KIND_WORDS.map((k) => ({ ...k })), neighbours: (/** @type {NeighboursIn} */ args) => {
  const p = People.forHost(args && args.host);
  if (!p) return { refused: "OWNER_HOST_AMBIGUOUS",
                   why: word("people.why.people_neighbors_needs") };
  return p.neighbours(args);
} });

/** The route arms `peopleOps` answers (R27), by op name: each is stated as the method it calls, whose answer it answers
 *  exactly; the route calls it with no argument.
 *  @typedef {{
 *   readonly identityclaim: typeof People.prototype.claimIdentity,
 *   readonly identitywithdraw: typeof People.prototype.withdrawIdentityClaim,
 *   readonly identity: typeof People.prototype.identityOf,
 *   readonly samepersoncandidates: typeof People.prototype.samePersonCandidates,
 *   readonly personfact: typeof People.prototype.recordPersonFact,
 *   readonly personfactwithdraw: typeof People.prototype.withdrawPersonFact,
 *   readonly personexpunge: typeof People.prototype.expunge,
 *   readonly person: typeof People.prototype.personAt,
 *   readonly career: typeof People.prototype.careerOf,
 *   readonly personcredentials: typeof People.prototype.credentialsOf,
 *   readonly personinterests: typeof People.prototype.interestsOf,
 *   readonly personstatements: typeof People.prototype.statementsOf,
 *   readonly peopledirectory: typeof People.prototype.peopleDirectory,
 *   readonly staffing: typeof People.prototype.staffingAt,
 *   readonly membertie: typeof People.prototype.declareTie,
 *   readonly membertiewithdraw: typeof People.prototype.withdrawTie,
 *   readonly memberties: typeof People.prototype.tiesOf,
 *   readonly sourcepersonlink: typeof People.prototype.linkSourceToPerson,
 *   readonly sourcepersonlinks: typeof People.prototype.sourceLinksOf,
 *   readonly interestcheckdefine: typeof People.prototype.defineCheck,
 *   readonly interestcheckswitch: typeof People.prototype.switchCheck,
 *   readonly interestchecks: typeof People.prototype.checkResults,
 *   readonly interestcheckgate: typeof People.prototype.recordCheckGate
 * }} PeopleOpsArms */
/** R27: the route arms, keyed by op name, each a function of no arguments answering what its service answers; the
 *  stamps (`viewer` in the query, `by` in the body) are the control plane's. Which credential reaches each op is
 *  `op-declarations`'.
 *  @param {People} p @param {URL} url the request's address, its query read by name @param {unknown} body the request's body
 *  @returns {PeopleOpsArms} each arm called with no argument, as the route calls it */
export function peopleOps(p, url, body) {
  /** @param {string} k */
  const q = (k) => url.searchParams.get(k);
  /* the op's request body (its own channel, R2): an object, each member read as the act's argument reads it */
  /** @returns {object} */
  const b = () => (body && typeof body === "object" ? body : {});
  return {
    identityclaim: () => p.claimIdentity(b()),
    identitywithdraw: () => p.withdrawIdentityClaim(b()),
    identity: () => p.identityOf({ entityId: q("id"), viewer: q("viewer") }),
    samepersoncandidates: () => p.samePersonCandidates({ entityId: q("id"), limit: q("limit"), viewer: q("viewer") }),
    personfact: () => p.recordPersonFact(b()),
    personfactwithdraw: () => p.withdrawPersonFact(b()),
    personexpunge: () => p.expunge(b()),
    person: () => p.personAt({ entityId: q("id"), at: q("at"), viewer: q("viewer") }),
    career: () => p.careerOf({ entityId: q("id"), viewer: q("viewer") }),
    personcredentials: () => p.credentialsOf({ entityId: q("id"), at: q("at"), viewer: q("viewer") }),
    personinterests: () => p.interestsOf({ entityId: q("id"), at: q("at"), viewer: q("viewer") }),
    personstatements: () => p.statementsOf({ entityId: q("id"), from: q("from"), to: q("to"), viewer: q("viewer") }),
    peopledirectory: () => p.peopleDirectory({ q: q("q"), show: q("show"), office: q("office"), namedIn: q("namedIn"), since: q("since"),
                                                cursor: q("cursor"), limit: q("limit"), viewer: q("viewer") }),
    staffing: () => p.staffingAt({ organisation: q("id"), at: q("at"), viewer: q("viewer") }),
    membertie: () => p.declareTie(b()),
    membertiewithdraw: () => p.withdrawTie(b()),
    memberties: () => p.tiesOf({ member: q("member"), viewer: q("viewer") }),
    sourcepersonlink: () => p.linkSourceToPerson(b()),
    sourcepersonlinks: () => p.sourceLinksOf({ source: q("source_id"), person: q("person"), viewer: q("viewer") }),
    interestcheckdefine: () => p.defineCheck(b()),
    interestcheckswitch: () => p.switchCheck(b()),
    interestchecks: () => p.checkResults({ project: q("project"), check: q("check"), viewer: q("viewer") }),
    interestcheckgate: () => p.recordCheckGate(b()),
  };
}

/* R42 (T51; K4168; op-declarations R80, op-grades R49): the ops this module serves that the screens send, declared by their owner beside
   the ops map: each row's class, weight and description are the op's existing rows', its fields are what the arm reads. */
export const DECLARED_OPS = Object.freeze({
  identityclaim: { classes: ["admin","member","probe"], mutating: true, weight: "reasoned", description: localize("people.declared.identityclaim", "person-directed: keyed by a new IDC- id between two persons; a claim that links and never merges"),
    fields: { accepts: ["a","b","kind","basis","evidence","project","note"], requires: ["a","b","kind","basis","note"] } },
  withdrawidentityclaim: { classes: ["admin","member","probe"], mutating: true, weight: "reasoned", description: localize("people.declared.withdrawidentityclaim", "person-directed: keyed by claim; keeps it, shown withdrawn, and links nothing"),
    fields: { accepts: ["claimId","reason"], requires: ["claimId","reason"] } },
  recordpersonfact: { classes: ["admin","member","probe"], mutating: true, weight: "reversible", description: localize("people.declared.recordpersonfact", "person-directed: keyed by a new PFA- id on a person; holds one cited fact and moves no bundle"),
    fields: { accepts: ["person","kind","value","valid","citation","question"], requires: ["person","kind","value","valid","citation"] } },
  personexpunge: { classes: ["admin","member"], machineClasses: [], mutating: true, weight: "reasoned", description: localize("people.declared.personexpunge", "person-directed: keyed by a person fact, claim, tie or source link; an administrator removes its value on a listed ground and leaves a tombstone"),
    fields: { accepts: ["id","ground","demandKind","order","reason"], requires: ["id","ground","reason"] } },
  declaretie: { classes: ["admin","member"], machineClasses: [], mutating: true, weight: "reversible", description: localize("people.declared.declaretie", "member-directed: keyed by a new MTI- id; the member's own declared tie, seen by them and administrators only"),
    fields: { accepts: ["entity","kind","note","attribution"], requires: ["entity","kind","note","attribution"] } },
  withdrawtie: { classes: ["admin","member"], machineClasses: [], mutating: true, weight: "reasoned", description: localize("people.declared.withdrawtie", "member-directed: keyed by tie; keeps it, shown withdrawn"),
    fields: { accepts: ["tieId","reason"], requires: ["tieId","reason"] } },
  sourcepersonlink: { classes: ["admin","member"], machineClasses: [], mutating: true, weight: "reasoned", description: localize("people.declared.sourcepersonlink", "source-directed: keyed by (source, person); a protected link seen only by its listed members"),
    fields: { accepts: ["source","person","evidence","sight"], requires: ["source","person","evidence","sight"] } },
});
