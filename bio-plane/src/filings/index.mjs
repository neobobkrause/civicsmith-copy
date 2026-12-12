/* filings — what the group sends, prepared from the record (requirements: `build/requirements/filings.md`; Design
 * Requirement 8 as amended 2026-09-26, K13, K102; the Action layer, K608; filing templates, K921, K922, K924). For an
 * action whose governing tier is 1 or 2, a draft pre-filled from the record into an offered version of a template
 * (`filing-templates`; the profile's `file` template for the kind by default) or into the member's own words, every
 * filled blank naming its source, the template and version recorded (R1–R5, R28, R29); a member approves it and records
 * that it was sent (R6, R7), and may start a template draft from it (R32). At any tier, a counsel packet (a briefing) for
 * counsel the group names (required at Tier 3) or for the group's own review, marked as prepared for review, never
 * published and never fileable, with a `briefing` section filled from a `brief` template when one is named (R8–R12,
 * R31); its chronology is `events`' timeline, the world's lane and the group's own acts apart (R33; K1494). A
 * communication to anyone is drafted without a template and goes the same way (R23). Approved bytes and
 * exports carry the in-band quartet (R22); whatever is prepared from an action resting on a premise override says so
 * first (R24); exhibits show their grades beside the venue's standard (R25); deadlines state the calendar's
 * confirmation (R30), read by `action-clocks.factReader` (its R12; N474). Candidate theories are proposals, stored
 * apart and labelled (R14). The evidence package's available-actions block is registered with `public-read` (R15)
 * and answered on its own for `escalation` (R21). The AI prepares; a member approves, files and records it. (T48) A Tier 2
 * filing offers a counsel packet beside its advisory (R58); `filingRead` answers a prepared draft as it was stored, so a
 * reload loses nothing (R59); R40's quoting check is `filing-templates`' (R57, its R33). (T50) The matter's stake: the
 * action's own, else its project's, else none (R60), stands in the stamp's `group` beside the team's stake and in the
 * in-band block's words (R61), after an accepted source's identity and stake on its line (R63); `stakeAtPreparation`
 * tells the preparation screen whether to ask (R62: a prompt, never a gate). (T51) It registers once with `case-inputs`
 * (its R19) the source of the minutes beside the group's public comment (R64: `minutesComparisonsOn`), and
 * `templatesForAction` also answers the templates a kind holds that are not offered, with what each lacks, and a court-filed
 * kind (R65). Every sentence it writes is read by key through setup-words (`./words.mjs`; R51, R52; N1116, N1132), the
 * ones written first here by `localize` (setup-words R14), and an undetermined reason another module answers as
 * `{key, vars}` is said in words with `said` (K3997).
 *
 * A NEW MODULE (T8, layer 9): nothing moved into it and it writes no legacy file. Its tables are `./schema.mjs`; a
 * deadline's date is `./dates.mjs`, counted by `action-clocks`' rule. Its R26 library moved to `filing-templates` (T21,
 * K921, K922); its table `filing_templates` stays, written by nothing, as that module's migration's read contract (K986).
 *
 * REACHED as `filingsOf(host, deps)` (K61): one instance per host, created on the first call with `deps`. At creation it
 * creates its tables, declares them to record-core's purge (K23, R19) and registers the available-actions block with
 * `public-read` (its R8; R15 here). `deps` (each module is reached through its factory on the same host unless given):
 *   record, publication, provenance, content   `getSetting`, `allocId`, `transact`, `textAtSha`, `declarePurge`;
 *                                   `publishedEditionsOf`; `captureGrade` (R25); `contentRow`, `captureFor`, `sees`, `passageText` (R8).
 *   attestation    `attestationsOf` (its R7; R9's exhibits and R25's co-attestation), from `attestationOf` (N512: split
 *                  from `provenance`, whose R49 it was).
 *   publicRead     `registerEvidenceBlock` (its R8; R15), from `publicReadOf` (K651).
 *   strength       `projectBar` (its R14): the floors of R22's quartet.
 *   membership     `inSight` (its R80): the sight of the project a draft, packet or template draws on (R11, R13, K316).
 *   actions        `actionRead` (its R29), `actionCorrespond` (R15, R16), from `actionsOf` (K253); and its module-level
 *                  `noSuchAction` (R43), through which every missing action is answered (N217).
 *   actionClocks   `clockPropose` (its R2, was actions R32; K617), from `actionClocksOf`.
 *   filingTemplates  `offeredVersion` (its R25; R28, R31), `templatesFor`, `templateRead` (its R14; R28, R29),
 *                  `templateDraft` (its R3; R32), from `filingTemplatesOf` (K921, K922).
 *   localFacts     `factStatus` (its R2; R30): each holiday year a packet's business-day deadline reads, as action-clocks
 *                  R10 reads it, from `localFactsOf`.
 *   conformance    `determinationRead` (its R9), `determinationsFor` (R11), from `conformanceOf` (K252).
 *   standards      `standardRead` (its R5), `inForce` (R7), from `standardsOf(host, deps)` (K251); (T35) its `access`,
 *                  `designation`, `edition` (R39, R41) and `editionInForce` (R40), R8's carriage of a standard not free.
 *   consequences   `consequencesOf` (its R7), from `consequencesModule(host, deps)` (K171 (17), K250).
 *   promotion      `fact("producingGroup")` (its R40; R3's `group`, N331), from `promotionOf` on the same host unless given.
 *   caseInputs     `registerMinutesComparisons` (its R19; R64), from `caseInputsOf` when this module is handed one or the
 *                  composition root's environment (`env`), as `action-replies` registers its open requests (R3).
 *   events         `timeline` (its R28–R30; R33's chronology) and `readEvent` (its R26; the captures R9's exhibits take from
 *                  the events the chronology lists), from `eventsOf` (T33-75, K1494).
 *   producingGroup a function answering the instance's producing group, or null when none is recorded (R3's `group`),
 *                  or answering promotion's fact as `fact` answers it. No caller hands one in since the legacy store's
 *                  retirement (a test may); absent, the group is read through `promotion.fact("producingGroup")`.
 *   profiles       a function answering the active profiles (ids or profile objects) to combine; default record-core's
 *                  setting `jurisdiction_profiles` (its R26).
 *   now            the clock for the instants it writes, an ISO string (default: `env`'s `BIO_NOW_MS`, else the wall clock).
 *   env            the store's environment (K5202, K5132's rule): `BIO_NOW_MS` is the instance clock when no `now` is handed.
 *
 * READ CONTRACTS it joins in its own SQL: publication's `cases` and `published_cases` (`case_id`, `edition`,
 * `project_id`, `ratified_at`, its R40); provenance's `register` and `captured_locators` (its R48).
 *
 * No place, law, venue, template or legal organisation is named here (R20): every one comes from the active
 * jurisdiction profiles' combined view (`jurisdictions.combine` over record-core's `jurisdiction_profiles`), or from
 * the group's own templates (`filing-templates`). */

import { recordOf, stampInstant } from "../record-core/index.mjs";
import { membershipOf } from "../membership/index.mjs";
import { provenanceOf } from "../provenance/index.mjs";
import { attestationOf } from "../attestation/index.mjs";
import { contentOf } from "../content/index.mjs";
import { publicationOf } from "../publication/index.mjs";
import { publicReadOf } from "../public-read/index.mjs";
import { promotionOf } from "../promotion/index.mjs";
import { strengthOf } from "../strength/index.mjs";
import { inbandQuartet } from "../inband.mjs";
import { standardsOf } from "../standards/index.mjs";
import { conformanceOf } from "../conformance/index.mjs";
import { consequencesModule } from "../consequences/index.mjs";
import { actionsOf, noSuchAction } from "../actions/index.mjs";
import { actionClocksOf, factReader } from "../action-clocks/index.mjs";
import { localFactsOf } from "../local-facts/index.mjs";
import { eventsOf } from "../events/index.mjs";
import { filingTemplatesOf, FILING_BLANKS, FILING_TEXT_MAX, blanksOf, blankUnknownRefusal, withRow as templatesRow,
         RFC_QUOTING_SENTENCE, rfcQuotingRefusal } from "../filing-templates/index.mjs";
import { docketOf } from "../docket/index.mjs";
import { caseInputsOf } from "../case-inputs/index.mjs";
import { caseCheckOf } from "../case-check/index.mjs";
import { acceptedWorkOf } from "../accepted-work/index.mjs";
import { actionHoldsOf, holdNotInPlace } from "../action-holds/index.mjs";
import { projectRosterOf } from "../project-roster/index.mjs";
/* action-grammar's T45 reads (`pointOut`, its R18; `assertionResolutionFindings`, `assertionsUnresolved`, its R19) are
   read off its namespace, so a read it does not answer yet is undetermined here, never a failed link (K248). */
import * as actionGrammar from "../action-grammar/index.mjs";
import { checkAccount } from "../case-checker/account.mjs";
import { combine } from "../../../jurisdictions/index.mjs";
import { word } from "./words.mjs";
import { isMachineIdentity, MACHINE_CLASS_PREFIX } from "../record-grammar/actors.mjs";
import { proposalLabel } from "../record-grammar/labels.mjs";
import { parseFrontmatter } from "../record-grammar/frontmatter.mjs";
import { BASIS_GRADES } from "../record-grammar/grades.mjs";
import { sha256HexSync } from "../record-grammar/sha256.mjs";
import { FILINGS_TABLES, migrateFilings } from "./schema.mjs";
import { rowOf } from "./checks.mjs";
import { deadlineDate, realDate, COUNTED_FROM } from "./dates.mjs";
import { keyed, sentencesOf, isQuestion, verdictsOf, asks, askAllowed, disclosureLines, OVERRIDE_HEAD,
         overrideDisclosure, matterWords } from "./outward.mjs";
import { localize } from "../setup-words/index.mjs";
/** @import { RecordCore, RecordContext, SqlHandle, Row, SqlValue } from '../record-core/index.mjs' */
/** @import { Membership, StoreContext } from '../membership/index.mjs' */
/** @import { Publication, PublicationHost } from '../publication/index.mjs' */
/** @import { PublicRead, PublicReadHost } from '../public-read/index.mjs' */
/** @import { InbandQuartet } from '../inband.mjs' */
/** @import { ProvenanceService } from '../provenance/index.mjs' */
/** @import { Attestation, AttestationHost } from '../attestation/index.mjs' */
/** @import { Content, ContentHost } from '../content/index.mjs' */
/** @import { FactAnswer, PromoteAnswer } from '../promotion/index.mjs' */
/** @import { Strength } from '../strength/index.mjs' */
/** @import { Standards } from '../standards/index.mjs' */
/** @import { Conformance, ConformanceHost } from '../conformance/index.mjs' */
/** @import { Consequences, ConsequencesHost } from '../consequences/index.mjs' */
/** @import { Actions, ActionsHost } from '../actions/index.mjs' */
/** @import { ActionClocks, ActionClocksHost } from '../action-clocks/index.mjs' */
/** @import { LocalFacts } from '../local-facts/index.mjs' */
/** @import { Events } from '../events/index.mjs' */
/** @import { FilingTemplates, TemplatesHost } from '../filing-templates/index.mjs' */
/** @import { MatterStake, OverrideGround } from './outward.mjs' */
/** @import { Docket, DocketHost } from '../docket/index.mjs' */
/** @import { CaseInputs, CaseInputsHost } from '../case-inputs/index.mjs' */
/** @import { CaseCheck, CheckHost } from '../case-check/index.mjs' */
/** @import { AcceptedWorkService } from '../accepted-work/index.mjs' */
/** @import { ActionHolds, ActionHoldsHost } from '../action-holds/index.mjs' */
/** @import { ProjectRoster } from '../project-roster/index.mjs' */

/* ------------------------------------------------------------------ the module's shared kinds */

/**
 * The host an instance is reached on (K61): a Durable Object's state, whose `storage` holds the SQL handle, stated as
 * the host every provider this module makes on it accepts (ARCH: a user states the host its providers accept). It is
 * also the key of the one instance per host.
 * @typedef {RecordContext & StoreContext & PublicationHost & PublicReadHost & AttestationHost & ContentHost
 *   & ConformanceHost & ConsequencesHost & ActionsHost & ActionClocksHost & DocketHost & CaseInputsHost & CheckHost
 *   & ActionHoldsHost & TemplatesHost} FilingsHost
 */
/** The storage this module reads its own tables through (`storage.sql`), handed in or the host's own.
 *  @typedef {{ readonly sql: SqlHandle }} FilingsStorage */
/** The store's environment as this module reads it: `BIO_NOW_MS`, the instance clock in milliseconds (or its digits),
 *  when no clock is handed in (`#when`). @typedef {{ readonly BIO_NOW_MS?: string | number | null | undefined }} FilingsEnv */
/** What this module asks of promotion (its class is not exported): the fact `producingGroup` (its R40; R3) and the one
 *  write path (its R39; R43's breach revision).
 *  @typedef {{ fact: (name: unknown, ...args: unknown[]) => FactAnswer, promote: (pkg: unknown) => PromoteAnswer }} FilingsPromotion */
/** R3 (N331): a producing group handed in: a function answering the group, null when none is recorded, or promotion's
 *  fact as `fact` answers it. @typedef {() => unknown} ProducingGroup */
/** R20: the active profiles handed in: a function answering the ids or profile objects to combine.
 *  @typedef {() => unknown} ProfilesReader */
/** The clock handed in: an ISO instant, or anything else for none (`#when`). @typedef {() => unknown} FilingsClock */
/** R38, R39, R43: action-grammar's pure reads (its R18, R19), its module unless a test hands in its own.
 *  @typedef {typeof actionGrammar} FilingsGrammar */
/** R34: the sentence judgment, `case-checker.checkAccount` (its R24) unless handed in. @typedef {typeof checkAccount} FilingsAccountCheck */
/**
 * The modules this one reaches beyond record-core, each handed in or made on the host at first use (the getters); null
 * where none was handed and none is made yet.
 * @typedef {Object} FilingsProviders
 * @property {FilingsHost | null} host
 * @property {Membership | null} membership
 * @property {Publication | null} publication
 * @property {PublicRead | null} publicRead
 * @property {ProvenanceService | null} provenance
 * @property {Attestation | null} attestation
 * @property {Content | null} content
 * @property {Actions | null} actions
 * @property {Conformance | null} conformance
 * @property {Standards | null} standards
 * @property {Consequences | null} consequences
 * @property {FilingsPromotion | null} promotion
 * @property {Strength | null} strength
 * @property {ActionClocks | null} actionClocks
 * @property {LocalFacts | null} localFacts
 * @property {FilingTemplates | null} filingTemplates
 * @property {Events | null} events
 * @property {Docket | null} docket
 * @property {ProjectRoster | null} projectRoster
 * @property {ActionHolds | null} actionHolds
 * @property {CaseCheck | null} caseCheck
 * @property {AcceptedWorkService | null} acceptedWork
 */
/**
 * What `filingsOf` is handed on its first call (K61): each module it uses, else that module's factory on the same
 * host. `caseInputs: null` registers no minutes source; with no `caseInputs` and no `env`, none is made here (R64).
 * Each module handed in is that module's instance (`Membership`, `Publication`, ... as `FilingsProviders` holds it) or,
 * in a test, a seam answering only the reads this module makes of it, which it checks are functions before most reads;
 * so each is stated as an object, and held as its module's kind (`#deps`).
 * @typedef {Object} FilingsDeps
 * @property {FilingsStorage} [storage]
 * @property {RecordCore} [record]
 * @property {object | null} [membership]
 * @property {object | null} [publication]
 * @property {object | null} [publicRead]
 * @property {object | null} [provenance]
 * @property {object | null} [attestation]
 * @property {object | null} [content]
 * @property {object | null} [actions]
 * @property {object | null} [conformance]
 * @property {object | null} [standards]
 * @property {object | null} [consequences]
 * @property {object | null} [promotion]
 * @property {object | null} [strength]
 * @property {object | null} [actionClocks]
 * @property {object | null} [localFacts]
 * @property {object | null} [filingTemplates]
 * @property {object | null} [events]
 * @property {object | null} [docket]
 * @property {object | null} [projectRoster]
 * @property {object | null} [actionHolds]
 * @property {object | null} [caseCheck]
 * @property {object | null} [acceptedWork]
 * @property {object | null} [caseInputs]
 * @property {FilingsGrammar | null} [grammar]
 * @property {FilingsAccountCheck | null} [accountCheck]
 * @property {ProducingGroup | null} [producingGroup]
 * @property {ProfilesReader | null} [profiles]
 * @property {FilingsClock | null} [now]
 * @property {FilingsEnv | null} [env]
 */
/**
 * What the class is built from: `FilingsDeps` with the storage and record-core every instance holds, and its host.
 * @typedef {Object} FilingsPartsOwn
 * @property {FilingsStorage} storage
 * @property {RecordCore} record
 * @property {FilingsHost | null} [host]
 */
/** @typedef {FilingsDeps & FilingsPartsOwn} FilingsParts */
/** A JSON object as this module reads one, member by member. @typedef {{ readonly [key: string]: unknown }} JsonObject */
/** R22 (T45): the group's fields the in-band block states: its public identity, the team's stake and the matter's.
 *  @typedef {{ readonly name?: unknown, readonly domain?: unknown, readonly stake?: unknown, readonly matter_stake?: MatterStake | string | null }} GroupLineFields */
/** A counsel as R8 names one, as `counselMarking` reads it. @typedef {{ readonly name?: unknown, readonly organisation?: unknown }} CounselNamed */

/* The rows of this module's own tables (`./schema.mjs`), as SQLite hands them back: TEXT a string, INTEGER a number, a
   nullable column (and every column added after its table was first created, `FILINGS_COLUMNS`) null where unset. A
   JSON column is its text, decoded by `parse`. `#rows` and `#one` answer the row kind their caller names (R2: its own
   channel), as a `@type` on the const that receives the answer or a `@type` cast around the call; a
   statement that selects only some columns, or joins, names a kind of just those columns. */
/** R5 (R24, R25, R29, T45): a row of `filing_drafts`, one preparation of a draft.
 *  @typedef {{ filing_id: string, action_id: string, kind: string, tier: number, governing: string, text: string,
 *    blanks: string, unfilled: string, advisory: string | null, venue: string | null, preparer: string,
 *    prepared_at: string, basis: string, exhibits: string | null, venue_standard: string | null,
 *    disclosure: string | null, template: string | null, outward: string | null, marks: string | null }} DraftRow */
/** R6 (R22, T45): a row of `filing_approvals`, a member's approval of a draft's text.
 *  @typedef {{ filing_id: string, action_id: string, text: string, sha: string, approved_by: string, at: string,
 *    inband: string | null, outward: string | null, body_sha: string | null }} ApprovalRow */
/** R7 (T45, R54): a row of `filing_sendings`, the sending a member recorded.
 *  @typedef {{ filing_id: string, action_id: string, ord: number | null, sent_on: string, medium: string | null,
 *    artifact_sha: string | null, account: string | null, recorded_by: string, recorded_at: string,
 *    review_copy: string | null, reference: string | null }} SendingRow */
/** R8–R12 (R24, R31, T45): a row of `counsel_packets`, one version of a counsel packet.
 *  @typedef {{ packet_id: string, version: number, action_id: string, counsel: string, author: string, at: string,
 *    sections: string, basis: string, disclosure: string | null, template: string | null, reason: string | null,
 *    purpose: string | null }} PacketRow */
/** R11 (R22): a row of `counsel_packet_exports`, who exported which version.
 *  @typedef {{ export_id: number, packet_id: string, version: number, action_id: string, author: string, at: string,
 *    counsel: string, sha: string, inband: string | null }} PacketExportRow */
/** R14: a row of `theory_proposals`, a candidate theory and remedy.
 *  @typedef {{ theory_id: string, action_id: string, packet_id: string | null, theory: string, remedy: string | null,
 *    standards: string, why: string, proposer: string, at: string }} TheoryRow */
/** R23 (T45): a row of `communication_drafts`, a communication prepared from no template.
 *  @typedef {{ filing_id: string, action_id: string, text: string, purpose: string, disclosure: string | null,
 *    preparer: string, prepared_at: string, basis: string, outward: string | null, marks: string | null }} CommunicationRow */
/** R26 (retired, K986): a row of `filing_templates`, written by nothing now.
 *  @typedef {{ template_id: string, name: string, kind: string | null, text: string, from_filing: string,
 *    action_id: string, basis: string, author: string, at: string }} TemplateRow */
/** R36: a row of `joint_signatories`, a partner's signature on a joint text.
 *  @typedef {{ filing_id: string, action_id: string, organisation: string, role: string | null, body_sha: string,
 *    account: string, recorded_by: string, at: string }} SignatoryRow */
/** R42: a row of `filing_second_approvals`, a second member's approval.
 *  @typedef {{ filing_id: string, action_id: string, approved_by: string, at: string }} SecondApprovalRow */
/** R47: a row of `filing_hold_notices`, a hold notice's text.
 *  @typedef {{ notice_id: string, action_id: string | null, place: string, text: string, sources: string,
 *    preparer: string, prepared_at: string }} HoldNoticeRow */
/** `SELECT 1 AS x`: a row that says only that one is held. @typedef {{ x: number }} HeldMark */
/** R13: a draft or communication as `filingsFor` lists it, joined with its approval, sending and second approval (each
 *  null where none is held); a communication's `tier` and `template` are null, a filing's `purpose` null.
 *  @typedef {{ filing_id: string, tier: number | null, preparer: string, prepared_at: string, basis: string,
 *    form: string, purpose: string | null, template: string | null, marks: string | null, approved_by: string | null,
 *    approved_at: string | null, sha: string | null, ord: number | null, sent_on: string | null,
 *    recorded_by: string | null, recorded_at: string | null, review_copy: string | null, reference: string | null,
 *    second_by: string | null, second_at: string | null }} DraftListed */
/** R53: an approval nobody has recorded sent, with the basis of its draft or communication (null where neither is held).
 *  @typedef {{ filing_id: string, action_id: string, approved_by: string, at: string, basis: string | null }} UnsentRow */

/* The answers of the services (DEC-49). A refusal is `ok: false` with its code in `reason` and its words in `detail`;
   `withRowNow` adds the code's C-115 row (`code`, `check`, `translation`) to one of this module's own. A refusal with
   members of its own states them beside it: `FilingsRefusal & { filing: string | null }`. An answer that is not a
   refusal is `ok: true` with its members beside it: `FilingsOk & { ... }`, or `FilingsAnswer<{ ... }>` for either. */
/**
 * A refusal a service answers (DEC-49): its code, its words, and, once `withRowNow` has read the code's row, the code
 * again, its C-115 check and the member's translation. One another module answered passes through as it came.
 * @typedef {Object} FilingsRefusal
 * @property {false} ok
 * @property {string} reason the code, as `FILINGS_CHECKS` keys it, or the other module's
 * @property {string} [detail] the words the member reads
 * @property {string} [code] DEC-49: the code again, added by `withRowNow`
 * @property {string} [check] DEC-49: the code's C-115 check
 * @property {string} [translation] DEC-49: the member's translation
 */
/** An answer that is not a refusal: `ok: true`, its members beside it. @typedef {{ ok: true }} FilingsOk */
/** @template T A service's answer: its members beside `ok: true`, or a refusal. @typedef {(FilingsOk & T) | FilingsRefusal} FilingsAnswer */
/** Any answer a service hands `withRowNow`: a refusal, or another answer, whose `ok` is not false and whose `reason`
 *  and `check`, if any, are its own. @typedef {FilingsRefusal | { readonly ok?: true, readonly reason?: unknown, readonly check?: unknown }} FilingsServed */

export { FILINGS_SCHEMA, FILINGS_TABLES } from "./schema.mjs";
export { FILINGS_CHECKS } from "./checks.mjs";
export { deadlineDate, COUNTED_FROM } from "./dates.mjs";
export { keyed, sentencesOf, OVERRIDE_HEAD, overrideDisclosure, matterWords } from "./outward.mjs";
export { wordsRead, WORDS_OWED } from "./words.mjs";

/* R3, R28 (K922 (1)): the blanks, the longest text and `blanksOf` are `filing-templates`' (its R19), read there; this
   module holds no copy. */
export { FILING_BLANKS, FILING_TEXT_MAX } from "../filing-templates/index.mjs";
/** R3: the marker a blank the record cannot fill leaves in the text. @param {string} name the blank @returns {string} */
export const unfilledMarker = (name) => `[UNFILLED: ${name}]`;
export const UNFILLED_RE = /\[UNFILLED: [^\]\n]*\]/;
const BLANK_RE = /\{\{\s*([a-z][a-z0-9_]*)\s*\}\}/g;
/** R14: the longest `why`; and the longest theory and remedy, in characters. */
export const THEORY_WHY_MAX = 1000;
export const THEORY_TEXT_MAX = 2000;
/** R8: the longest counsel name, organisation or contact. */
export const COUNSEL_FIELD_MAX = 200;
/** R8 (DEC-88): the longest reason a packet's author gives, in characters (code points). */
export const PACKET_REASON_MAX = 2000;
/** R33: the most items the chronology reads in each lane (events' own bound, its R27, R29). */
export const CHRONOLOGY_MAX = 500;
/** R33: the words that head each lane, as `events` R28 names them (`screen.timeline.lane.world`, `.ours`). */
export const LANE_WORDS = Object.freeze({ world: word("screen.timeline.lane.world"), ours: word("screen.timeline.lane.ours") });
/** R38: what a notice or demand may ask for, as `#allowedAsks` names each kind (`filings.standard_requirement`,
 *  `filings.remedy_recorded_consequence`, `filings.route_profile_names`). */
const ASK_WHAT = Object.freeze({ requirement: word("filings.standard_requirement"), consequence: word("filings.remedy_recorded_consequence"),
                                 route: word("filings.route_profile_names") });
/** R54 (T47): the longest venue reference for a sending, in characters (code points). */
export const SENT_REFERENCE_MAX = 100;
/** R13: the drafts and the packet versions one `filingsFor` read lists, each; R53: the most `approvedUnsent` lists. */
export const FILINGS_FOR_MAX = 200;
/** R10: the marking every section, the packet's head and every export carry; with no counsel named (Tier 1 or 2, K924),
 *  the group's own. @param {CounselNamed | null | undefined} counsel @returns {string} */
export const counselMarking = (counsel) => (counsel && counsel.name
  ? word("filings.prepared_review_legal", { name: counsel.name, organization: counsel.organisation })
  : word("filings.prepared_group_review"));
/** R23: the longest purpose, in characters. */
export const COMMUNICATION_PURPOSE_MAX = 500;
/** R23, R37, R38: the purposes a communication may state by name (any other is the member's own words, R23). */
export const COMMUNICATION_PURPOSES = Object.freeze(["document_infraction", "chance_to_fix"]);
/** R37: the audiences a documenting version may be written for. */
export const AUDIENCES = Object.freeze(["violating_party", "members", "oversight", "public", "broad"]);
const PUBLIC_COMMENT = "public_comment";
/** R44: whose act a public comment or testimony is. */
export const VOICES = Object.freeze(["group", "self"]);
/** R8: what a counsel packet is assembled for. */
export const PACKET_PURPOSES = Object.freeze(["claim", "defence"]);
/** R23: the most findings and inquiries a communication is drafted from; R9: the most challenged statements. */
export const FROM_MAX = 50;
export const CHALLENGED_MAX = 50;
/** R34: the longest reason given for releasing a contradicted sentence; R36: the longest account of a partner's act. */
export const RELEASE_REASON_MAX = 2000;
export const ACCOUNT_MAX = 2000;
/** R9: the most pressure items and docket marks a defence packet reads. */
export const PRESSURE_MAX = 500;
/** R28: the most offered `file` templates `TEMPLATE_NOT_NAMED` lists. */
export const TEMPLATES_NAMED_MAX = 20;
/** R22: the line that opens the in-band block below the text of approved or exported bytes. */
export const INBAND_RULE = "---- in-band ----";
/** R22: the in-band block appended to bytes leaving the instance: the quartet's hash, date, author, both floors and
 *  (T45) the group's public identity and declared stake,
 *  in words and as JSON, so a reader holding only the bytes can re-hash the text above the rule.
 *  @param {InbandQuartet<GroupLineFields>} q @returns {string} */
export function inbandBlock(q) {
  const f = q.floors || {};
  const matter = q.group ? matterWords(q.group.matter_stake, { source: true }) : null;
  return [INBAND_RULE, word("filings.format", { format: q.format }),
          word("filings.hash_sha_bytes", { sha256: q.hash.sha256, over: q.hash.over, bytes: q.hash.bytes, canonical: q.hash.canonical }),
          word("filings.date_author", { date: q.date ?? localize("filings.index.undetermined", "undetermined"), author: q.author ?? localize("filings.index.undetermined", "undetermined") }),
          word("filings.floors_capture_connection", { capture: f.capture ?? localize("filings.index.none", "none"), connection: f.connection ?? localize("filings.index.none", "none"), detail: f.detail ?? "" }).trimEnd(),
          ...(q.group ? [groupLine(q.group), ...(matter ? [`${matter}.`] : [])] : []),
          JSON.stringify(q), ""].join("\n");
}
/** R22 (T45): the group's public identity and declared stake in words, as the in-band block states them.
 *  @param {GroupLineFields} g @returns {string} */
export function groupLine(g) {
  const who = [g.name, g.domain].filter(Boolean).join(", ");
  return word("filings.group_declared_stake", { who: who || word("filings.public_identity_undetermined"),
                                                stake: g.stake == null ? localize("filings.index.none_declared", "none declared") : g.stake });
}
/** R15: the sentence a Tier 3 kind carries in the evidence package. */
export const COUNSEL_SENTENCE = word("filings.action_requires_competent");
/** R15: each tier's words, as the package states them beside the kind. */
export const TIER_WORDS = Object.freeze({
  1: word("filings.tier_member_prepare"),
  2: word("filings.tier_member_prepare_record"),
  3: word("filings.tier_requires_competent"),
  undetermined: word("filings.risk_tier_undetermined"),
});
/** R58: what a Tier 2 filing offers beside its advisory: a counsel packet (R8), offered and never required. */
export const COUNSEL_OFFER = Object.freeze(["counsel_packet"]);
const CLOSED = Object.freeze(["resolved", "abandoned"]);
const MACHINE_READER = `${MACHINE_CLASS_PREFIX}admin`;
const DRAFT_SAYS = word("filings.draft_prepared_record");

/** @param {unknown} v @returns {string | null} */
const str = (v) => (typeof v === "string" && v.trim() ? v.trim() : null);
/** @param {unknown} v @returns {string} */
const json = (v) => JSON.stringify(v ?? null);
/* Decodes one of this module's own JSON columns (R2): its value, or null where the column is null or its text is not
   JSON. Its answer is `JSON.parse`'s, of no kind, and is left unstated: a read of it states its column's kind where it
   reads it, by a `@type` cast around the call (its own channel decoded, R2), since stating it here
   would refuse each read whose narrowing only a run-time check could give. */
/** @param {string | null} s the column's text */
const parse = (s) => { try { return JSON.parse(/** @type {string} JSON.parse reads null as the text "null" */ (s)); } catch { return null; } };
/** A JSON object of this module's own reading (R3): not null, not an array. @param {unknown} v @returns {v is JsonObject} */
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
/** The same check, giving its value no shape: for a value of a provider's kind (R3), or one of kind unknown another
 *  module answered that is read on through `unstated` (R2), each left as it was. @type {(v: unknown) => boolean} */
const isObjUnshaped = isObj;
/** @param {string} s @returns {number} */
const utf8 = (s) => new TextEncoder().encode(s).length;
const WELL_FORMED = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
/* A value handed on or read as it is, its kind left unstated where stating it would refuse what only a provider or a
   run-time change can clear (ARCH, "A conversion leaves unstated what a provider cannot yet take"): `publicationOf`,
   `publicReadOf`, `provenanceOf` and `contentOf` are handed the host as this module holds it, null where none was
   handed, as before; a provider reached lazily is called where the run-time context, not a check in that expression,
   makes one reachable (in a closure, or with no check at all); and an answer whose members are read without the
   run-time check that would tell a union's members apart (record-core's `readFile`, record-grammar's front matter,
   actions' `actionCorrespond`) is read as before. */
const unstated = (v) => v;
/** DEC-49: a refusal of this module's own carries its code, its C-115 row and the member's translation; one another
 *  module answered (actions' correspondence refusals, R7), or one already carrying its check, passes through as it came.
 *  @template {FilingsServed | null | undefined} T @param {T} r a service's answer @returns {T | (T & FilingsRefusal)} */
const withRowNow = (r) => {
  const row = r && r.ok === false && !r.check ? rowOf(r.reason) : null;
  return row ? { ...r, code: r.reason, check: row.check, translation: row.translation } : r;
};
/* R22: an approval and an export answer a promise (the in-band quartet's hash is crypto.subtle's); the row is added
   when it settles. Its answer is `withRowNow`'s, or a promise of it. Its argument is left unstated: it tells a promise
   from an answer by reading `then`, which a refusal does not have, and only a run-time check (`"then" in r`) could
   state that (ARCH, "A conversion leaves unstated what a provider cannot yet take"). */
const withRow = (r) => (r && typeof r.then === "function" ? r.then(withRowNow) : withRowNow(r));
/** The services answered with DEC-49's rows. */
const SERVICES = Object.freeze(["filingPrepare", "filingApprove", "filingRecordSent", "counselPacket", "counselPacketRead",
                                "counselPacketExport", "filingsFor", "theoryPropose", "availableActions",
                                "communicationPrepare", "templateSave", "jointSignatory", "filingSecondApprove",
                                "holdNoticePrepare", "templatesForAction", "approvedUnsent", "filingRead", "stakeAtPreparation"]);

export class Filings {
  /** @type {FilingsProviders} */
  #deps;
  #profilesGiven = false;

  /* `filingsOf` always hands the parts with their storage and record. The default below is the class's from before its
     kinds were stated: with no parts, `storage.sql` throws, and it stays so that such a call fails as it always has. */
  /** @param {FilingsParts} [parts] */
  constructor({ storage, record, host = null, membership = null, publication = null, publicRead = null, provenance = null,
                attestation = null, content = null,
                actions = null, conformance = null, standards = null, consequences = null, promotion = null, strength = null, actionClocks = null,
                localFacts = null, filingTemplates = null, events = null, docket = null, projectRoster = null,
                actionHolds = null, caseCheck = null, acceptedWork = null, grammar = null, accountCheck = null,
                producingGroup = null, profiles = null, now = null, env = null }
                = /** @type {FilingsParts} none handed */ (/** @type {unknown} */ ({}))) {
    /** @type {SqlHandle} the handle this module's own tables are read and written through (`FilingsStorage`'s `sql`) */
    this.sql = storage.sql;
    /** @type {RecordCore} */
    this.record = record;
    /* each module handed in, held as its module's kind: a test's seam is held as it came (`FilingsDeps`) */
    this.#deps = unstated({ host, membership, publication, publicRead, provenance, attestation, content, actions, conformance, standards, consequences, promotion, strength, actionClocks, localFacts, filingTemplates, events, docket, projectRoster, actionHolds, caseCheck, acceptedWork });
    /* R38, R39, R43: action-grammar's pure reads (its R18, R19), its module unless a test hands in its own; R34: the
       sentence judgment, `case-checker.checkAccount` (its R24) unless handed in. */
    /** @type {FilingsGrammar} */
    this.grammar = grammar && typeof grammar === "object" ? grammar : actionGrammar;
    /** @type {FilingsAccountCheck} */
    this.accountCheck = typeof accountCheck === "function" ? accountCheck : checkAccount;
    /* R3 (N331): the producing group is promotion's fact `producingGroup` (its R40), read as `fact` answers it; a
       function handed in (as the retired legacy store's was) is kept and may answer a value, null, or the fact's answer.
       Absent, `#group` asks promotion itself, and says so when no promotion module is reachable (N355: no refusal code
       of promotion's is spelled here). */
    /** @type {ProducingGroup | null} */
    this.producingGroup = typeof producingGroup === "function" ? producingGroup : null;
    this.#profilesGiven = typeof profiles === "function";
    /** @type {ProfilesReader} */
    this.profiles = typeof profiles === "function" ? profiles : () => this.record.getSetting("jurisdiction_profiles");
    /* K5202 (K5132's rule): the clock handed in, else the store's environment (`env.BIO_NOW_MS`, read by `#when`), else the wall clock */
    /** @type {FilingsClock | null} */
    this.now = typeof now === "function" ? now : null;
    /** @type {FilingsEnv | null} */
    this.env = env && typeof env === "object" ? env : null;
    for (const m of SERVICES) { const fn = this[m].bind(this); this[m] = (...a) => withRow(fn(...a)); }
  }

  /* The earlier modules reached lazily: each is created on the same host on first use, unless a test passed its own. */
  /** @returns {Membership | null} */
  get membership() { return this.#deps.membership ||= (this.#deps.host ? membershipOf(this.#deps.host, { record: this.record }) : null); }
  /** @returns {Publication} */
  get publication() { return this.#deps.publication ||= publicationOf(unstated(this.#deps.host)); }
  /** @returns {PublicRead} */
  get publicRead() { return this.#deps.publicRead ||= publicReadOf(unstated(this.#deps.host), { publication: this.publication }); }
  /** @returns {ProvenanceService} */
  get provenance() { return this.#deps.provenance ||= provenanceOf(unstated(this.#deps.host)); }
  /* R9, R25: the attestations a capture holds (attestation R7); with no host and none given, absent, and every exhibit's
     attestations are undetermined, said so. */
  /** @returns {Attestation | null} */
  get attestation() {
    return this.#deps.attestation ||= (this.#deps.host
      ? attestationOf(this.#deps.host, { record: this.record, provenance: this.provenance }) : null);
  }
  /** @returns {Content} */
  get content() { return this.#deps.content ||= contentOf(unstated(this.#deps.host)); }
  /** @returns {FilingsPromotion | null} */
  get promotion() { return this.#deps.promotion ||= (this.#deps.host ? promotionOf(this.#deps.host) : null); }
  /** @returns {Strength | null} */
  get strength() { return this.#deps.strength ||= (this.#deps.host ? strengthOf(this.#deps.host) : null); }
  /* The layer-9 modules, each its own factory on the same host unless given (K253); with no host, absent, and every
     service that needs one refuses (K248). */
  /** @returns {Standards | null} */
  get standards() { return this.#deps.standards ||= (this.#deps.host ? standardsOf(this.#deps.host, undefined) : null); }
  /* `conformance`, `actions` and `actionClocks` hand back their module's instance (`Conformance`, `Actions`,
     `ActionClocks`, as `#deps` holds it) through `unstated`, its kind left unstated here: written out through those
     providers' own kinds, this class's stated kind passes what the tool can write, and `p4 listing filings` fails (ARCH,
     "A listing the tool cannot write"). */
  get conformance() { return unstated(this.#deps.conformance ||= (this.#deps.host ? conformanceOf(this.#deps.host) : null)); }
  /** @returns {Consequences | null} */
  get consequences() { return this.#deps.consequences ||= (this.#deps.host ? consequencesModule(this.#deps.host) : null); }
  get actions() { return unstated(this.#deps.actions ||= (this.#deps.host ? actionsOf(this.#deps.host) : null)); }
  get actionClocks() { return unstated(this.#deps.actionClocks ||= (this.#deps.host ? actionClocksOf(this.#deps.host) : null)); }
  /* R30: local-facts' `factStatus` (its R2), the confirmation of each holiday year a business count reads; with no host
     and none given, absent, and a business count states its calendar `not_read`. */
  /** @returns {LocalFacts | null} */
  get localFacts() { return this.#deps.localFacts ||= (this.#deps.host ? localFactsOf(this.#deps.host) : null); }
  /* R33: events' timeline (its R28–R30); with no host and none given, absent, and the chronology says it is unread. */
  /** @returns {Events | null} */
  get events() { return this.#deps.events ||= (this.#deps.host ? eventsOf(this.#deps.host) : null); }
  /* R9 (T45): docket's `legal` marks (its R27), a defence packet's pressure received. */
  /** @returns {Docket | null} */
  get docket() { return this.#deps.docket ||= (this.#deps.host ? docketOf(this.#deps.host) : null); }
  /* R10, R42 (T45): project-roster's scope (its R23) and second-approval setting (its R24). */
  /** @returns {ProjectRoster | null} */
  get projectRoster() {
    return this.#deps.projectRoster ||= (this.#deps.host ? projectRosterOf(this.#deps.host, { record: this.record }) : null);
  }
  /* R9, R47 (T45): action-holds' `pressureFor` (its R12) and the hold at a place (its R2), from `actionHoldsOf` on the
     same host unless given; with none, a defence packet's pressure and a hold notice are undetermined, said so (K248). */
  /** @returns {ActionHolds | null} */
  get actionHolds() { return this.#deps.actionHolds ||= (this.#deps.host ? actionHoldsOf(this.#deps.host) : null); }
  /* R9 (T45; K2858): an unpublished finding's kind read alone: checked for publication and held (`case-check`'s
     `heldFindingVersions`, its R3), or another group's accepted (`accepted-work`'s `acceptedFinding`, its R2). */
  /** @returns {CaseCheck | null} */
  get caseCheck() { return this.#deps.caseCheck ||= (this.#deps.host ? caseCheckOf(this.#deps.host) : null); }
  /** @returns {AcceptedWorkService | null} */
  get acceptedWork() { return this.#deps.acceptedWork ||= (this.#deps.host ? acceptedWorkOf(this.#deps.host) : null); }

  /** Creates the tables; idempotent. @returns {void} */
  migrate() { migrateFilings(this.sql); }

  /* This module's own rows (and the read contracts it joins), as its own SQL answers them: each of the row kind its
     caller names for its statement (`DraftRow`, ... above; R2, its own channel decoded). */
  /** @template {Row} T @param {string} q the statement @param {...unknown} a its bindings
   *  @returns {T[]} every row, of the kind the caller names */
  #rows(q, ...a) { return /** @type {T[]} the rows of the caller's statement (R2) */ ([...this.sql.exec(q, ...a)]); }
  /** @template {Row} T @param {string} q the statement @param {...unknown} a its bindings
   *  @returns {T | null} the first row, of the kind the caller names, or null where none */
  #one(q, ...a) { for (const r of this.sql.exec(q, ...a)) return /** @type {T} a row of the caller's statement (R2) */ (r); return null; }
  /* K5202 (K5132's rule, as credentials' `#nowMs`): every instant this module records. A handed `now` answers first, then the
     store's `BIO_NOW_MS` (a string or a number of milliseconds), else the wall clock, to the second. */
  /** @returns {string} */
  #when() {
    const w = this.now ? this.now() : null;
    if (typeof w === "string" && w) return w;
    const raw = this.env ? this.env.BIO_NOW_MS : undefined;
    const v = raw === undefined || raw === null || raw === "" ? NaN : Number(raw);
    return Number.isFinite(v) && v >= 0 ? stampInstant("second", v) : stampInstant("second");
  }
  /* A provider's answer, or null where it throws. Where its readers here read members its provider does not state, or
     read a union or a value that may be null without the run-time check that would tell them apart, the call is held
     through `unstated` (ARCH, "A conversion leaves unstated what a provider cannot yet take"), since stating that
     answer would refuse what only a provider or a run-time change can clear. */
  /** @template T @param {() => T} fn the read @returns {T | null} its answer, or null where it threw */
  #call(fn) { try { return fn(); } catch { return null; } }

  /* ---------------------------------------------------------------- the reads of the modules it uses */

  /* R20: the active profiles' combined view (record-core R26, jurisdictions R12–R16), or none, with why. (T45; R9, R39,
     R49) The view that governs on this instance is `local-facts.governingView` (its R12: the profiles' view with the
     group's confirmed rules); a caller that hands in its own active profiles (`profiles`) is answered their combined
     view, as before. */
  #view() {
    const ids = this.#call(() => this.profiles());
    if (!Array.isArray(ids) || !ids.length)
      return { view: null, conflicts: [], why: word("filings.why.group_civicsmith_active") };
    const lf = this.#profilesGiven ? null : this.localFacts;
    const c = lf && typeof lf.governingView === "function" ? unstated(this.#call(() => lf.governingView())) : combine(ids);
    if (!c || !c.ok) return { view: null, conflicts: [], why: word("filings.why.active_jurisdiction_profiles") };
    return { view: c.view, conflicts: c.conflicts || [], why: null };
  }

  /* ---- The kinds of the reads below, `#action` to `#recordCheck`: an action, a stake, a blank's value, the marks a
     member states, a documenting part and the record check. The profiles' view is jurisdictions' (`#view`). */
  /** jurisdictions' combined view (its R13). @typedef {import('../../../jurisdictions/types.mjs').View} ProfileView */
  /** A kind the view gives (jurisdictions R25). @typedef {import('../../../jurisdictions/types.mjs').ActionKind} ViewActionKind */
  /** A disagreement of the active profiles (jurisdictions R14). @typedef {import('../../../jurisdictions/types.mjs').Conflict} ViewConflict */
  /** The profiles' view as `#view` reads it, or none with why. @typedef {{ readonly view: ProfileView | null, readonly conflicts: readonly ViewConflict[], readonly why: string | null }} ViewRead */
  /** An action's own stake as its read answers it (`actions` R105), each member as it came, or "undetermined".
   *  @typedef {{ stake: unknown, set_by: unknown, set_at: unknown }} ActionOwnStake */
  /** conformance R3, R25, R26: a determination's act as its day is read, member by member.
   *  @typedef {{ readonly when?: unknown, readonly at?: unknown, readonly period?: unknown }} ActRead */
  /** R24: the premise override an action carries, `{reason, by, at, ground}`.
   *  @typedef {{ reason: string | null, by: string | null, at: string | null, ground: OverrideGround | null }} PremiseOverride */
  /**
   * An action as `#action` reads actions' read (its R29): each member checked here; an object, or a list of objects,
   * read member by member where it is used.
   * @typedef {Object} ActionSeen
   * @property {string} id
   * @property {string | null} kind
   * @property {number | "undetermined"} risk_tier 1, 2 or 3, else undetermined
   * @property {string | null} current_state
   * @property {JsonObject | null} counterparty
   * @property {JsonObject[]} clock
   * @property {JsonObject[]} legs
   * @property {JsonObject[]} correspondence
   * @property {JsonObject[] | null} state_history
   * @property {JsonObject | null} governing_laws
   * @property {string | null} law
   * @property {PremiseOverride | null} premise_override
   * @property {JsonObject[] | null} disclosures
   * @property {JsonObject[]} partners
   * @property {JsonObject | null} press_terms
   * @property {boolean} breach
   * @property {string | null} project
   * @property {ActionOwnStake | undefined} own_stake undefined while the read answers none
   */
  /** R60: the stake shown for an action, and whose it is. @typedef {{ stake: string, set_by: unknown, set_at: unknown, source: "action" | "project" }} StakeShown */
  /** R3: a blank's value and the source it names (`label`: a member's own fill, R55). @typedef {{ value: unknown, source: unknown, label?: undefined } | { value: unknown, source: unknown, label: unknown }} BlankValue */
  /** R3: why a blank has no value; it has none (`value` absent). @typedef {{ why: unknown, value?: undefined, source?: undefined, label?: undefined }} BlankUnread */
  /** R55: the member's fills read, or refused naming the blank. @typedef {(FilingsRefusal & { max_bytes?: number, blank?: unknown,
   *  blanks?: (string | undefined)[] }) | (FilingsOk & { fills: MemberFills | null })} FillsAnswer */
  /** R34: one sentence's place in the record check: its verdict, the cites that support it and its pointer (R52).
   *  @typedef {{ index: number, verdict?: string, by?: string[], pointer?: { key: string, text: string } }} CheckedSentence */
  /** R3: a blank's value, or why it has none. @typedef {BlankValue | BlankUnread} BlankRead */
  /** R3: each blank's value or why, by name. @typedef {{ [blank: string]: BlankRead }} BlankValues */
  /** R55: the member's own values for blanks, the source each names and its label. @typedef {{ values: Map<string, unknown>, source: string,
   *  label: { kind: string, by: string, machine_work: boolean, says: string } }} MemberFills */
  /** R43, R48: one sentence of the assistant's `textcheck` answer. @typedef {{ quote: string, reads_as: string, why?: string }} TextcheckSentence */
  /** T45: the marks a member states at preparation. @typedef {{ voice: unknown, audience: unknown, language: unknown, own_doing: number[], names_pending: boolean }} MarksStated */
  /** T45: the marks a member hands in, each as handed. @typedef {{ voice?: unknown, audience?: unknown, language?: unknown,
   *  own_doing?: unknown, names_pending?: unknown, textcheck?: unknown }} MarksAsked */
  /** T45: the marks read, or refused whole naming the field. @typedef {(FilingsRefusal & { field: string })
   *  | (FilingsOk & { marks: MarksStated, textcheck: TextcheckSentence[] | null })} MarksAnswer */
  /** R1–R5: what `filingPrepare` is handed. @typedef {MarksAsked & { action?: unknown, template?: unknown, text?: unknown,
   *  preparer?: unknown, viewer?: unknown, fills?: unknown }} FilingPrepareArgs */
  /** R23: what `communicationPrepare` is handed. @typedef {MarksAsked & { action?: unknown, text?: unknown, purpose?: unknown,
   *  from?: unknown, fills?: unknown, preparer?: unknown, viewer?: unknown }} CommunicationPrepareArgs */
  /** R37, R38: one part of an assembled communication, naming its source. @typedef {{ part: string, text: string, source: unknown }
   *  | { part: string, text: string, source: unknown, undetermined: true }} AssembledPart */

  /* An action the viewer may see, as actions' read answers it (its R29), or null: absent, invisible and not an action
     are one answer (R1, R19). */
  /** @param {unknown} id @param {unknown} viewer @returns {ActionSeen | null} */
  #action(id, viewer) {
    const target = str(id);
    if (!target || !this.actions || typeof this.actions.actionRead !== "function") return null;
    const actions = this.actions;
    const a = unstated(this.#call(() => actions.actionRead({ id: target, viewer })));
    if (!a || a.ok === false) return null;
    const cp = isObj(a.counterparty) ? a.counterparty : null;
    return {
      id: str(a.id) || target, kind: str(a.kind), risk_tier: [1, 2, 3].includes(Number(a.risk_tier)) ? Number(a.risk_tier) : "undetermined",
      current_state: str(a.current_state), counterparty: cp,
      clock: Array.isArray(a.clock) ? a.clock.filter(isObj) : [],
      legs: Array.isArray(a.legs) ? a.legs.filter(isObj) : [],
      correspondence: Array.isArray(a.correspondence) ? a.correspondence.filter(isObj)
        : Array.isArray(a.ledger) ? a.ledger.filter(isObj) : [],
      state_history: Array.isArray(a.state_history) ? a.state_history.filter(isObj) : null,
      governing_laws: isObj(a.governing_laws) ? a.governing_laws : null,
      law: str(a.law),
      premise_override: Filings.#override(a.premise_override),
      /* T45: R24, R35 (`actions` R75's disclosures, in its order; null for a read that answers none), R36 (R78's
         partners), R46 (R79's press terms), R43 (R8's breach), R10 and R42 (the action's project) */
      disclosures: Array.isArray(a.disclosures) ? a.disclosures.filter(isObj) : null,
      partners: Array.isArray(a.partners) ? a.partners.filter(isObj) : [],
      press_terms: isObj(a.press_terms) ? a.press_terms : null,
      breach: a.breach === true,
      project: this.#bundleProject(target),
      /* T50 (R60): the action's own stake as its read answers it (`actions` R105: `{stake, set_by, set_at, history}`);
         undefined while its read answers none, "undetermined" in a form it cannot read */
      own_stake: a.own_stake == null ? undefined : isObj(a.own_stake)
        ? { stake: a.own_stake.stake === undefined ? null : a.own_stake.stake, set_by: a.own_stake.set_by ?? null, set_at: a.own_stake.set_at ?? null }
        : { stake: "undetermined", set_by: null, set_at: null },
    };
  }

  /** R60 (T50; N933): the stake shown for an action: its own (`own_stake`) when one is set, otherwise its project's
   *  (`public-read.groupFields({project})`'s `matter_stake`, its R36), otherwise none. Answers `{stake, set_by, set_at,
   *  source: "action" | "project"}` or null. A source that cannot be read answers `{stake: "undetermined", ...}` with its
   *  own `source`, never the other source and never null: an unread stake is not none. `project` is the project the
   *  action's record names, else the one given (the determination's it rests on). This is the only site of the rule. */
  /** @param {ActionSeen} a @param {unknown} [project] @returns {StakeShown | null} */
  #matterStake(a, project = null) {
    const own = a.own_stake;
    if (own && own.stake !== null) {
      const s = typeof own.stake === "string" ? own.stake.trim() : null;
      return s && own.stake !== "undetermined" ? { stake: s, set_by: own.set_by ?? null, set_at: own.set_at ?? null, source: "action" }
        : { stake: "undetermined", set_by: null, set_at: null, source: "action" };
    }
    const id = str(a.project) || str(project);
    if (!id) return null;
    /** @type {StakeShown} */
    const unread = { stake: "undetermined", set_by: null, set_at: null, source: "project" };
    const p = this.publicRead;
    const g = p && typeof p.groupFields === "function" ? unstated(this.#call(() => p.groupFields({ project: id }))) : null;
    if (!isObj(g)) return unread;
    const m = g.matter_stake;
    if (m == null) return null;
    if (!isObj(m) || typeof m.stake !== "string" || !m.stake.trim() || m.stake === "undetermined") return unread;
    return { stake: m.stake, set_by: m.set_by ?? null, set_at: m.set_at ?? null, source: "project" };
  }

  /* R10, R42 (T45): the project the action belongs to, as record-core holds it for its bundle (its R34); null when it
     names none, and the project of the determination it rests on is read in its place (`#projectOf`). */
  /** @param {string} id the action's bundle @returns {string | null} */
  #bundleProject(id) {
    const b = this.#call(() => this.record.bundleInfo(id));
    return b ? str(b.project) : null;
  }

  /* R1, R6, R7, R8, R23, R36, R42, R47 (K4557; E9): a project's weighty filing acts need a member who has joined the project:
     a member invited and not yet joined has view rights only (membership §7.5). The one question every such act asks, after
     its sight check and before any write, of the stamped member: `membership.projectAuthority(project, identity, "joined",
     act)`, whose refusal (PROJECT_ACT_NOT_A_PARTICIPANT, which tells the member to join) is relayed as it came. A machine
     credential or an absent identity is not asked (membership's rule); a filing with no project is untouched, and so is
     any act where no membership module answers (nothing else in this module could have read the project's sight either). */
  /** @param {unknown} project @param {unknown} identity the stamped member @param {string} act the act's op name */
  #joinedBar(project, identity, act) {
    const p = str(project);
    const m = p ? this.membership : null;
    return m && typeof m.projectAuthority === "function" ? m.projectAuthority(p, identity, "joined", act) : null;
  }

  /* The project of a filing about to be prepared: the action's own, else the project of the determination it rests on, as
     the preparer reads it: the one the draft's basis will record (`#basisOf`), so a preparer who may not see the
     determination prepares a draft that names no project, and the draft is not associated with one. */
  /** @param {ActionSeen} a @param {unknown} viewer @returns {unknown} */
  #prepProject(a, viewer) {
    return a.project || (this.#restsOn(a, viewer).det || {}).project || null;
  }

  /* The project of a draft: the action's, else the one its basis records (as R42 reads it). */
  /** @param {DraftRow | CommunicationRow} d a draft's row @returns {unknown} */
  #draftProject(d) {
    return this.#bundleProject(d.action_id) || (/** @type {JsonObject | null} its own column, `basis` (R2) */ (parse(d.basis)) || {}).project || null;
  }

  /* R24: the premise override an action carries (actions R8, shown in its read, R25: `{reason, by, at}`; R74 (T45): its
     `ground`); null when it carries none. */
  /* `o` is left unstated: it is read member by member once `isObj` holds, which the checker cannot see (ARCH, "A
     conversion leaves unstated what a provider cannot yet take"). */
  /** @returns {PremiseOverride | null} */
  static #override(o) {
    if (!isObj(o) || !str(o.reason)) return null;
    return { reason: str(o.reason), by: str(o.by), at: str(o.at), ground: isObj(o.ground) ? o.ground : null };
  }

  /* R24, R35: what is printed first on everything prepared from the action: every disclosure its read answers, in its
     order, else its override alone; null when there is none. */
  /** @param {ActionSeen} a @returns {string | null} */
  static #disclosure(a) {
    const lines = disclosureLines(a.disclosures, a.premise_override);
    return lines.length ? lines.map((l) => l.text).join("\n") : null;
  }

  /* R1, R8, R13, R14: the one answer for an action that is absent, invisible, not an action, or unreadable because no
     module answers actions' read (K248: refused, never passed). The code is actions' (its R43; N217, K275): its row, its
     fixed sentence; where no module answers the read, `why` says so as an extra field (K351). */
  /** @param {unknown} id */
  #noAction(id) {
    return noSuchAction(str(id), this.actions && typeof this.actions.actionRead === "function" ? undefined
      : { why: word("filings.why.module_answers_action") });
  }

  /* R6, R7, R19: the one answer for a draft that is absent or whose action the viewer may not see. */
  /** @param {unknown} id @returns {FilingsRefusal & { filing: string | null }} */
  #noFiling(id) {
    /* DEC-49 REGION is-no-such-filing */
    return { ok: false, reason: "NO_SUCH_FILING", filing: str(id),
             detail: localize("filings.index.no_draft_by_that_id", "no draft by that id is readable here; one you may not see answers the same") };
    /* END DEC-49 REGION is-no-such-filing */
  }

  /* R11, R14, R19: the one answer for a packet (or version) that is absent or whose action the viewer may not see. */
  /** @param {unknown} id @returns {FilingsRefusal & { id: string | null }} */
  #noPacket(id) {
    /* DEC-49 REGION is-no-such-packet */
    return { ok: false, reason: "NO_SUCH_PACKET", id: str(id),
             detail: localize("filings.index.no_counsel_packet_by_that_id", "no counsel packet by that id and version is readable here; one you may not see answers the same") };
    /* END DEC-49 REGION is-no-such-packet */
  }

  /* R11, R13 (K316): whether `viewer` may see the project of every determination and consequence a draft's or a packet
     version's `basis` draws on. A basis draws on at most its one determination, and a consequence is a part of that
     determination (consequences R1), so in its project: the project stored on the basis, else the determination's as
     the plane reads it. A draft that drew on no determination draws on no project. Fails closed: a project not readable,
     or no membership module to ask, is not seen. membership's `inSight` is the sight conformance R15 and consequences
     R13 withhold by. */
  /* `basis` is left unstated, as `#override`'s `o` is. */
  /** @param {unknown} viewer @returns {boolean} */
  #sees(basis, viewer) {
    const det = isObj(basis) ? str(basis.determination) : null;
    if (!det) return true;
    const project = str(basis.project) || (this.#det(det, MACHINE_READER) || {}).project || null;
    return this.#inSight(project, viewer);
  }

  /** @param {unknown} id @param {unknown} viewer @returns {boolean} */
  #inSight(id, viewer) {
    const m = this.membership;
    return !!str(id) && !!m && typeof m.inSight === "function" && this.#call(() => m.inSight(id, viewer)) === true;
  }

  /* A determination as conformance's read answers it (its R9), or null. R27 (DEC-36): what conformance withholds from
     `viewer` (its R24: left out, `out_of_view: true`) is carried as `withheld`, and nothing stands in for it; an item
     answered without an id (a placeholder) is read the same way, left out. */
  /** @param {unknown} id @param {unknown} viewer */
  #det(id, viewer) {
    if (!str(id) || !this.conformance || typeof this.conformance.determinationRead !== "function") return null;
    const conformance = this.conformance;
    const d = this.#call(() => conformance.determinationRead({ id: str(id), viewer }));
    if (!d || d.ok === false) return null;
    /* K252: conformance names a finding `finding` and a standard `standard`; each is read here under `id`. */
    const named = (key) => (Array.isArray(d[key]) ? d[key] : [])
      .map((x) => (isObjUnshaped(x) ? { ...x, id: str(key === "findings" ? x.finding : x.standard) || str(x.id) } : null));
    const findings = named("findings"), standards = named("standards");
    const seen = (/** @type {{ readonly id?: unknown } | null} */ x) => !!(x && x.id);
    return {
      id: str(d.id) || str(id), project: str(d.project), act: isObjUnshaped(d.act) ? d.act : {},
      /* conformance R25: the act's event as the viewer reads it (null when withheld or when a pre-T33 act names none) */
      event: isObjUnshaped(d.event) ? d.event : null,
      findings: findings.filter(seen), standards: standards.filter(seen),
      withheld: d.out_of_view === true || !findings.every(seen) || !standards.every(seen),
      live: d.live !== false && !str(d.superseded_by), superseded_by: str(d.superseded_by),
      basis_changed: isObjUnshaped(d.basis_changed) ? d.basis_changed : /** @type {unknown} a flag conformance may answer bare */ (d.basis_changed) === true ? { causes: [] } : null,
    };
  }

  /* The act's day (conformance R3, R25): its event's `when` read as one local day (a value at day precision or finer),
     or a pre-T33 act's stated date (R26); null for a band, an undetermined `when` or an event placed nowhere. */
  /** @param {ActRead} act @returns {string | null} */
  static #actDay(act) {
    const w = isObj(act.when) ? act.when : null;
    return realDate(act.at) || (w && str(w.value) ? realDate(str(w.value).slice(0, 10)) : null);
  }

  /* Why the act has no single day, in words (R3's `act_date`, R9's deadlines). */
  /** @param {ActRead} act @returns {string} */
  static #actDayWhy(act) {
    const w = act.when;
    if (isObj(act.period)) return word("filings.determination_states_act");
    if (!w || w === "undetermined")
      return word("filings.act_event", { words: word(w === "undetermined" ? "filings.undetermined_date" : "filings.placed_nowhere_record") });
    return word("filings.act_event_dated");
  }

  /** R3, R8: the live determination the action rests on (its `rests_on` legs, in leg order), with `hidden` true when one
   *  exists that the viewer may not see. */
  /** @param {ActionSeen} action @param {unknown} viewer */
  #restsOn(action, viewer) {
    let hidden = false;
    for (const l of action.legs) {
      if (l.kind && l.kind !== "rests_on") continue;
      const d = this.#det(l.target, viewer);
      if (d) { if (d.live) return { det: d, hidden: false }; continue; }
      const m = this.#det(l.target, MACHINE_READER);
      if (m && m.live) hidden = true;
    }
    return { det: null, hidden };
  }

  /** @param {unknown} id @param {unknown} viewer */
  #standard(id, viewer) {
    if (!str(id) || !this.standards || typeof this.standards.standardRead !== "function") return null;
    const standards = this.standards;
    const s = this.#call(() => standards.standardRead({ id: str(id), viewer }));
    return s && s.ok !== false ? s : null;
  }

  /* standards R7, read as `{state, why}` whatever its spelling. */
  /** @param {unknown} id @param {string | null} date the act's day @returns {{ state: string, why: unknown }} */
  #inForce(id, date) {
    if (!date) return { state: "undetermined", why: word("filings.why.act_date_single") };
    if (!this.standards || typeof this.standards.inForce !== "function")
      return { state: "undetermined", why: word("filings.why.module_answers_whether") };
    const standards = this.standards;
    const r = unstated(this.#call(() => standards.inForce(id, date)));
    if (typeof r === "string") return { state: r, why: null };
    if (isObjUnshaped(r) && str(r.state)) return { state: r.state, why: r.why ?? null };
    return { state: "undetermined", why: word("filings.why.whether_standard_force") };
  }

  /** The governing tier (Terms, R2; K102): the stricter of the kind's tier in the profile and the action's own;
   *  `undetermined` when the action's is; the action's alone when the profile gives the kind none, stated so. */
  /* `v` is left as `#view` answers it: stating jurisdictions' view here would refuse the reading of a kind's optional
     `tier` through `[1, 2, 3].includes`, which only a run-time check could narrow (ARCH, "A conversion leaves unstated
     what a provider cannot yet take"). */
  /** @param {ActionSeen} action */
  governingTier(action, v = this.#view()) {
    const entry = v.view && Array.isArray(v.view.action_kinds) ? v.view.action_kinds.find((/** @type {ViewActionKind} */ k) => k.kind === action.kind) : null;
    const kindTier = entry && [1, 2, 3].includes(entry.tier) ? entry.tier : null;
    const withheld = v.conflicts.some((/** @type {ViewConflict} */ c) => c.at === `action_kinds[${action.kind}].tier`);
    const base = { action_tier: action.risk_tier, kind_tier: kindTier };
    if (action.risk_tier === "undetermined")
      return { tier: "undetermined", ...base, says: word("filings.says.action_risk_tier") };
    if (kindTier === null)
      return { tier: action.risk_tier, ...base,
               says: word("filings.says.action_tier_alone", {
                 withheld: withheld ? word("filings.says.active_profiles_disagree") : v.view ? word("filings.says.profile_gives_kind") : v.why }) };
    const tier = Math.max(kindTier, action.risk_tier);
    return { tier, ...base, says: word("filings.says.stricter_kind_tier", { kind_tier: kindTier, risk_tier: action.risk_tier }) };
  }

  /* ---------------------------------------------------------------- R1–R5: filingPrepare */

  /* R3: every blank's value and source, or why it has none. `det` the determination (null), `hidden` whether one the
     viewer may not see exists. */
  /* `det` is left as `#det` answers it: conformance's read is not stated (its conversion's ARCH rule), and its findings
     and standards are told from a placeholder only by a run-time check. */
  /* `entry`, the kind the view gives, is left unstated too: its `profile` is read where only `venue`, read from it,
     shows it is there. */
  /** @param {ActionSeen} action @param {boolean} hidden @param {unknown} viewer @param {string} when @returns {BlankValues} */
  #values(action, det, hidden, entry, viewer, when) {
    /** @type {BlankValues} */
    const out = {};
    /** @param {unknown} why @returns {BlankUnread} */
    const none = (why) => ({ why });
    /* actions R9: the addressee's arm decides which blanks it holds: an office its role and body, a reporter, an
       organisation or another group its role and organisation, an audience its description. A blank its arm does not
       hold is left unfilled, saying which arm the addressee is. */
    const cp = action.counterparty;
    const arm = !cp ? null : cp.state === "named" ? (str(cp.kind) || "office") : str(cp.state);
    const cpWhy = !cp ? word("filings.action_states_counterparty") : cp.state === "undetermined"
      ? word("filings.action_counterparty_undetermined") : word("filings.action_counterparty_names");
    const notHeld = (/** @type {string} */ part) => none(arm === "audience" ? word("filings.action_addressed_audience", { part })
      : arm === "office" ? word("filings.action_addressed_office", { part })
      : cp && cp.state === "named" ? word("filings.action_addressed_arm", { arm, part }) : cpWhy);
    /** @param {unknown} v @param {string} part @returns {BlankRead} */
    const held = (v, part) => (str(v) ? { value: str(v), source: action.id } : none(word("filings.action_addressee_states", { part })));
    const named = cp && cp.state === "named";
    out.counterparty_role = named ? held(str(cp.role) || str(cp.name), "role") : arm === "audience" ? notHeld("role") : none(cpWhy);
    out.counterparty_body = arm === "office" ? held(cp.body, "body") : named || arm === "audience" ? notHeld("body") : none(cpWhy);
    out.counterparty_organisation = named && arm !== "office" ? held(cp.organisation, "organisation")
      : named || arm === "audience" ? notHeld("organisation") : none(cpWhy);
    out.counterparty_description = arm === "audience" ? held(cp.description, "description")
      : named ? notHeld("description") : none(cpWhy);
    const detWhy = hidden ? word("filings.determination_action_rests")
      : !this.conformance ? word("filings.module_answers_determinations")
      : word("filings.action_rests_live");
    if (det) {
      const act = det.act || {};
      /* conformance R25: a T33 act is its event (named by its kind and id); a pre-T33 act keeps its description (R26) */
      const evId = str(act.event);
      const ev = det.event;
      out.act = str(act.description) ? { value: str(act.description), source: det.id }
        : evId && ev && str(ev.kind) ? { value: word("filings.recorded", { kind: ev.kind, ev_id: evId }), source: evId }
        : evId ? none(word("filings.act_event_see"))
        : none(word("filings.the_determination_states_no_act"));
      const period = isObj(act.period) ? act.period : null;
      const day = Filings.#actDay(act);
      out.act_date = day ? { value: day, source: str(act.at) ? det.id : evId }
        : period && (str(period.from) || str(period.to))
          ? { value: localize("filings.index.from_to_to", "{from} to {to}", { from: str(period.from) || localize("filings.index.undetermined", "undetermined"), to: str(period.to) || localize("filings.index.undetermined", "undetermined") }), source: det.id }
          : none(word("filings.act_date_undetermined", { act: Filings.#actDayWhy(act) }));
      /* R27: conformance states only that something was withheld (`det.withheld`), never which list it left, so neither
         list is given as though whole; the why names nothing of what was withheld. */
      const cut = word("filings.finding_standard_determination");
      const cites = [], srcs = [];
      let withheld = false;
      for (const s of det.standards) {
        const r = this.#standard(s.id, viewer);
        if (!r || !str(r.cite)) { withheld = true; continue; }
        cites.push(str(r.cite)); srcs.push(s.id);
      }
      out.standards = withheld ? none(word("filings.standard_determination_names"))
        : det.withheld ? none(cut)
        : cites.length ? { value: cites.join("; "), source: srcs.join(", ") } : none(word("filings.determination_names_standard"));
      const fs = det.findings;
      out.findings = det.withheld ? none(cut)
        : fs.length ? { value: fs.map((f) => localize("filings.index.id_case_v1_edition_v2", "{id} (case {v1}, edition {v2})", { id: String(f.id), v1: String(f.case ?? localize("filings.index.undetermined", "undetermined")), v2: String(f.edition ?? localize("filings.index.undetermined", "undetermined")) })).join("; "),
                        source: fs.map((f) => `${f.id}@${f.case ?? "?"}/${f.edition ?? "?"}`).join(", ") }
          : none(word("filings.determination_names_finding"));
    } else for (const k of ["act", "act_date", "standards", "findings"]) out[k] = none(detWhy);
    const gl = action.governing_laws;
    const laws = gl && gl.state === "stated" && Array.isArray(gl.laws) ? gl.laws.map((l) => str(isObj(l) ? l.citation : l)).filter(Boolean) : [];
    out.governing_laws = laws.length ? { value: laws.join("; "), source: action.id }
      : none(word("filings.member_stated_action"));
    out.law = action.law ? { value: action.law, source: action.id }
      : none(word("filings.action_states_law"));
    const clock = action.clock.filter((c) => str(c.date) && str(c.basis));
    out.clock = clock.length
      ? { value: clock.map((c) => `${c.date}: ${str(c.text) || str(c.description) || localize("filings.index.a_deadline", "a deadline")} (${c.basis})`).join("; "), source: action.id }
      : none(word("filings.action_holds_clock"));
    const venue = entry && isObj(entry.venue) ? entry.venue : null;
    const vsrc = venue ? `profile:${venue.profile || entry.profile}/action_kinds/${entry.kind}/venue` : null;
    out.venue = venue && str(venue.name) ? { value: str(venue.name), source: vsrc }
      : none(word("filings.profile_gives_kind"));
    out.venue_how = venue && str(venue.how) ? { value: str(venue.how), source: vsrc } : none(word("filings.profile_gives_means"));
    out.group = this.#group();
    out.date = { value: when.slice(0, 10), source: `clock:${when}` };
    return out;
  }

  /* R3's `group` (N331): promotion's fact `producingGroup` (its R40). While no provider answers (promotion's refusal,
     no promotion module reachable, or a reader that throws) the group is undetermined, never unrecorded; a provider
     answering no value says none is recorded. */
  /** @returns {BlankRead} */
  #group() {
    const SOURCE = "fact:producingGroup";
    const read = this.producingGroup
      || (this.promotion && typeof this.promotion.fact === "function" ? () => this.promotion.fact("producingGroup") : null);
    if (!read) return { why: word("filings.why.promotion_module_reachable") };
    let g;
    try { g = read(); }
    catch { return { why: word("filings.why.producing_group_read") }; }
    if (isObj(g) && "ok" in g) {
      if (g.ok !== true)
        return { why: word("filings.why.module_answers_fact", {
          reason: word(g.reason === "FACT_FAILED" ? "filings.why.provider_failed" : "filings.why.provider_registered") }) };
      g = g.value;
    }
    const v = str(g);
    return v ? { value: v, source: SOURCE } : { why: word("filings.why.producing_group_recorded") };
  }

  /* R1, R8, R23: the one answer for an action that is resolved or abandoned: nothing is prepared for it. */
  /** @param {ActionSeen} a */
  #closed(a) {
    /* DEC-49 REGION is-action-closed */
    if (/** @type {readonly (string | null)[]} */ (CLOSED).includes(a.current_state))
      return { ok: /** @type {false} */ (false), reason: "ACTION_CLOSED", action: a.id, state: a.current_state,
               detail: localize("filings.index.the_action_is_state_nothing_is", "the action is {state}; nothing is prepared for a closed action", { state: String(a.current_state) }) };
    /* END DEC-49 REGION is-action-closed */
    return null;
  }

  /* R3, R31: `text`'s blanks filled from the record, each naming its source, or left as a visible marker listed with
     why. A name outside `FILING_BLANKS` (a profile's text `filing-templates` would not offer) is left unfilled too.
     R55 (T47; DEC-209 (3)): a blank the member filled (`fills`, read by `#fills`) takes the member's own value, labelled
     the member's, in place of the record's. */
  /** @param {string} text @param {BlankValues} values @param {MemberFills | null} [fills] */
  #fill(text, values, fills = null) {
    const names = blanksOf(text).blanks;
    const blanks = [], unfilled = [];
    for (const n of names) {
      const own = fills && fills.values.has(n) ? { value: fills.values.get(n), source: fills.source, label: fills.label } : null;
      /* a blank of `FILING_BLANKS` the record never fills (a member-filled one, filing-templates R31: records, period,
         form, cost_limit) is left unfilled until the member fills it, never read as a value */
      const val = own || (!Object.prototype.hasOwnProperty.call(FILING_BLANKS, n)
        ? { why: word("filings.why.filings_fills_blank") }
        : values[n] || { why: word("filings.why.record_holds_value") });
      if (val && "value" in val) blanks.push({ name: n, value: val.value, source: val.source, ...(val.label ? { label: val.label } : {}) });
      else unfilled.push({ name: n, why: val.why });
    }
    const filled = new Map(blanks.map((b) => [b.name, b.value]));
    return { text: text.replace(BLANK_RE, (_, n) => (filled.has(n) ? filled.get(n) : unfilledMarker(n))), blanks, unfilled };
  }

  /* R55 (T47; DEC-209 (3)): the member's own values for blanks `text` names, `fills: {<blank>: text}`, read whole before
     anything is written: a name `text` does not name (or `fills` not a map of names) is refused `FILL_UNKNOWN_BLANK`,
     naming it; a value that is not non-empty UTF-8 text of at most `FILING_TEXT_MAX` bytes `TEXT_UNWRITABLE`, naming its
     blank. Answers `{ok: true, fills}`, `fills` null when none is given: its values by name, the source each filled blank
     names (`fills:<preparer>`: the preparer's own word, never a record id) and its label, the member's own value. */
  /* `text` and the answer are left unstated (`FillsAnswer` is what it answers): a communication hands its words checked
     only by a run-time test the checker does not carry in, and reads `fills` in closures (ARCH, "A conversion leaves
     unstated what a provider cannot yet take"). */
  /** @param {unknown} fills as the member hands it @param {string} who the preparer
   *  @param {JsonObject} [extra] the refusal's own members */
  static #fills(fills, text, who, extra = {}) {
    if (fills == null || (isObj(fills) && !Object.keys(fills).length)) return { ok: /** @type {true} */ (true), fills: null };
    const named = new Set(blanksOf(text).blanks);
    const unknown = !isObj(fills) ? null : Object.keys(fills).find((n) => !named.has(n));
    /* DEC-49 REGION is-fill-unknown-blank */
    if (!isObj(fills) || unknown !== undefined)
      return { ok: /** @type {false} */ (false), reason: "FILL_UNKNOWN_BLANK", ...extra, blank: isObj(fills) ? unknown : null, blanks: [...named],
               detail: isObj(fills) ? localize("filings.index.the_text_names_no_blank", "the text names no blank '{blank}': a member fills only the blanks the text names", { blank: String(unknown) })
                 : localize("filings.index.fills_is_a_map_of_blank_names", "fills is a map of the text's blank names to your own words for each") };
    /* END DEC-49 REGION is-fill-unknown-blank */
    for (const [n, v] of Object.entries(fills)) {
      const bad = Filings.#unwritable(v, { ...extra, blank: n });
      if (bad) return bad;
    }
    return { ok: /** @type {true} */ (true), fills: {
      values: new Map(Object.entries(fills)), source: `fills:${who}`,
      label: { kind: "member_fill", by: who, machine_work: isMachineIdentity(who),
               says: word("filings.says.preparer_value_blank") } } };
  }

  /* The module that holds the group's templates (`filing-templates`), on the same host unless given; null with none. */
  /** @returns {FilingTemplates | null} */
  get filingTemplates() { return this.#deps.filingTemplates ||= (this.#deps.host ? filingTemplatesOf(this.#deps.host) : null); }

  /* R28, R31: the version of a named template a filing or briefing may use (`filing-templates.offeredVersion`, its R25),
     its refusals passed through as that module's; `asked` is `{id, version?}` or a bare id. */
  /* `asked` is left unstated, as `#override`'s `o` is. */
  /** @param {unknown} viewer */
  #offered(asked, viewer) {
    const t = this.filingTemplates;
    const id = isObj(asked) ? str(asked.id) : str(asked);
    const version = isObjUnshaped(asked) && asked.version != null && asked.version !== "" ? asked.version : null;
    if (!t || typeof t.offeredVersion !== "function")
      return templatesRow({ ok: false, reason: "NO_SUCH_TEMPLATE", template: id,
                            detail: localize("filings.index.no_module_answers_the_templates_readable", "no module answers the team's templates here, so none is readable") });
    return t.offeredVersion({ template: id, version, viewer });
  }

  /* R28, R31: a template of another kind than the action's. */
  /** @param {{ readonly kind?: unknown, readonly template?: unknown }} v the version offered @param {ActionSeen} a */
  static #kindMismatch(v, a) {
    /* DEC-49 REGION is-template-kind-mismatch */
    if (v.kind && v.kind !== a.kind)
      return { ok: /** @type {false} */ (false), reason: "TEMPLATE_KIND_MISMATCH", template: v.template, template_kind: v.kind, kind: a.kind,
               detail: localize("filings.index.the_template_is_written_for_kind", "the template is written for {template_kind}, and this action is {kind}", { template_kind: String(v.kind), kind: String(a.kind) }) };
    /* END DEC-49 REGION is-template-kind-mismatch */
    return null;
  }

  /* R6, R28: a text that is empty, over `FILING_TEXT_MAX` or not UTF-8 text. */
  /** @param {unknown} body @param {JsonObject} [extra] the refusal's own members
   *  @returns {(FilingsRefusal & { max_bytes: number }) | null} */
  static #unwritable(body, extra = {}) {
    /* DEC-49 REGION is-text-unwritable */
    if (typeof body !== "string" || !body.trim() || WELL_FORMED.test(body) || utf8(body) > FILING_TEXT_MAX)
      return { ok: false, reason: "TEXT_UNWRITABLE", ...extra, max_bytes: FILING_TEXT_MAX,
               detail: localize("filings.index.the_text_must_be_non_empty_utf8", "the text must be non-empty UTF-8 text of at most {max} bytes", { max: FILING_TEXT_MAX }) };
    /* END DEC-49 REGION is-text-unwritable */
    return null;
  }

  /* R29: what a draft or packet records of the template it was filled from: `{id, version, sha, origin}`. */
  /** @param {{ readonly template?: unknown, readonly number?: unknown, readonly sha?: unknown, readonly origin?: unknown }} v the version used */
  static #templateOf(v) { return { id: v.template, version: v.number, sha: v.sha, origin: v.origin }; }

  /* R29: the statement a draft or packet carries first (after any advisory) when its template names profiles none of
     which gave the action's kind (its `profile` tag, jurisdictions R13); null for a `general` template or one written
     for the kind's profile. */
  /* `v` is left unstated: its `profiles` is read in a closure after `Array.isArray`, which the checker does not carry in. */
  /** @param {ViewActionKind | null} entry @returns {string | null} */
  static #notWrittenFor(v, entry) {
    if (!Array.isArray(v.profiles)) return null;
    const givers = entry ? [entry.profile, ...(Array.isArray(entry.bases) ? entry.bases.map((b) => b.profile) : [])].filter(Boolean) : [];
    if (givers.some((p) => v.profiles.includes(p))) return null;
    return givers.length
      ? word("filings.template_written_jurisdiction", { givers: givers[0], profiles: v.profiles.join(", ") })
      : word("filings.template_written_action", { profiles: v.profiles.join(", ") });
  }

  /** R1–R5, R24, R25, R28, R29: a draft pre-filled from the record into an offered version of a template the preparer
   *  names (`filing-templates`, the latest approved by default), into the member's own words (`text`), or, naming
   *  neither, into the latest approved version of the profile's `file` template for the action's kind. */
  /** @param {FilingPrepareArgs} [args] the action, a template or the member's words, the preparer's stamp, the
   *  viewer, the marks (T45) and the member's own fills (R55), each as the caller hands it */
  filingPrepare({ action = null, template = null, text = undefined, preparer = null, viewer = null, voice = null, audience = null,
                  language = null, own_doing = null, names_pending = null, textcheck = null, fills = null } = {}) {
    const who = str(preparer);
    /* DEC-49 REGION is-filing-prepare */
    if (!who) return { ok: /** @type {false} */ (false), reason: "FILING_NO_PREPARER", detail: localize("filings.index.no_stamped_preparer_a_draft_names", "no stamped preparer: a draft names who prepared it") };
    const a = this.#action(action, viewer);
    if (!a) return this.#noAction(action);
    const bar = this.#joinedBar(this.#prepProject(a, viewer), who, "filingprepare");
    if (bar) return bar;
    const closed = this.#closed(a);
    if (closed) return closed;
    const v = this.#view();
    const gov = this.governingTier(a, v);
    if (gov.tier === "undetermined")
      return { ok: /** @type {false} */ (false), reason: "FILING_TIER_UNDETERMINED", action: a.id, governing: gov,
               detail: localize("filings.index.the_actions_risk_tier_is_undetermined", "the action's risk tier is undetermined and is never read as 1: a member states it first (op=actionrisktier)") };
    if (gov.tier === 3)
      return { ok: /** @type {false} */ (false), reason: "TIER3_COUNSEL_PACKET", action: a.id, governing: gov,
               detail: localize("filings.index.the_governing_tier_is_3_no", "the governing tier is 3: no filing is prepared; a member names counsel and assembles a counsel packet") };
    const named = isObj(template) ? !!str(template.id) || Object.keys(template).length > 0 : template != null && template !== "";
    const own = text !== undefined && text !== null;
    if (named && own)
      return { ok: /** @type {false} */ (false), reason: "TEMPLATE_AND_TEXT", action: a.id,
               detail: localize("filings.index.name_a_template_or_write_the", "name a template or write the words, not both") };
    /* END DEC-49 REGION is-filing-prepare */
    const entry = v.view && Array.isArray(v.view.action_kinds) ? v.view.action_kinds.find((/** @type {ViewActionKind} */ k) => k.kind === a.kind) || null : null;
    let used = null;
    if (own) {
      const bad = Filings.#unwritable(text, { action: a.id });
      if (bad) return bad;
      /* R56 (T47; K3124): a blank outside `FILING_BLANKS` is refused through filing-templates' one site (its R32),
         answered as it gives it; this module never spells its code */
      const unknown = blankUnknownRefusal(text, { blanks: Object.keys(FILING_BLANKS) });
      if (unknown) return unknown;
    } else {
      const profileTpl = entry && isObj(entry.template) && entry.template.use === "file" && str(entry.template.id) ? entry.template : null;
      if (!named && !profileTpl) {
        const t = this.filingTemplates;
        const list = t && typeof t.templatesFor === "function" ? unstated(this.#call(() => t.templatesFor({ kind: a.kind, use: "file", viewer }))) : null;
        const offered = list && list.ok ? list.templates.slice(0, TEMPLATES_NAMED_MAX).map((x) => {
          const d = (x.versions || []).find((y) => y.default) || (x.versions || [])[0] || {};
          return { template: x.id, name: x.name, origin: x.origin, profiles: x.profiles, version: d.version ?? null };
        }) : [];
        const conflicted = v.conflicts.some((/** @type {ViewConflict} */ c) => c.at === `action_kinds[${a.kind}].template`);
        /* DEC-49 REGION is-template-not-named */
        return { ok: /** @type {false} */ (false), reason: "TEMPLATE_NOT_NAMED", action: a.id, kind: a.kind, templates: offered,
                 ...(list && list.ok && list.templates.length > TEMPLATES_NAMED_MAX ? { truncated: true } : {}),
                 detail: localize("filings.index.reason_name_a_template_or_write", "{reason}: name a template{listed} or write the words", {
                   reason: conflicted ? localize("filings.index.the_active_profiles_give_different_templates", "the active profiles give different templates for this kind, so none is given")
                     : !v.view ? v.why : localize("filings.index.the_profile_holds_no_file_template", "the profile holds no file template for this kind"),
                   listed: offered.length ? localize("filings.index.the_offered_ones_are_listed", " (the offered ones are listed)") : "" }) };
        /* END DEC-49 REGION is-template-not-named */
      }
      used = this.#offered(named ? template : { id: profileTpl.id }, viewer);
      if (!used || used.ok === false) return used;
      /* DEC-49 REGION is-template-use-brief */
      if (used.use === "brief")
        return { ok: /** @type {false} */ (false), reason: "TEMPLATE_USE_BRIEF", template: used.template, version: used.version,
                 detail: localize("filings.index.this_template_is_a_briefing_to", "this template is a briefing to counsel: it serves a counsel packet (op=counselpacket), never a filing") };
      /* END DEC-49 REGION is-template-use-brief */
      const mismatch = Filings.#kindMismatch(used, a);
      if (mismatch) return mismatch;
    }
    /* R55 (T47): the member's own values for the blanks the template or the words name */
    const mf = Filings.#fills(fills, own ? text : unstated(used).text, who, { action: a.id });
    if (!mf.ok) return mf;
    /* T45: the marks the member states (R34, R39, R43, R44, R48), refused whole when malformed */
    const mk = Filings.#marks({ voice: Filings.#voiceOf(voice, a), audience, language, own_doing, names_pending, textcheck });
    if (!mk.ok) return mk;
    const when = this.#when();
    const { det, hidden } = this.#restsOn(a, viewer);
    const values = this.#values(a, det, hidden, entry, viewer, when);
    const filled = this.#fill(own ? text : unstated(used).text, values, mf.fills);
    const { blanks, unfilled } = filled;
    /* R40, R57: a request for comment carries the sentence that the reply may be quoted unless it says otherwise,
       `filing-templates`' (its R33) */
    const rfc = Filings.#isRfc(a, mk.marks, null);
    const content = rfc && !filled.text.includes(RFC_QUOTING_SENTENCE) ? `${filled.text}\n\n${RFC_QUOTING_SENTENCE}` : filled.text;
    /* R46: a press action's review copy carries its embargo and release times on its face */
    const review = Filings.#reviewCopy(a);
    let body = review ? `${review.text}\n\n${content}` : content;
    /* R29: a template not written for the kind's jurisdiction says so first, after any advisory */
    const notFor = used ? Filings.#notWrittenFor(used, entry) : null;
    if (notFor) body = `${notFor}\n\n${body}`;
    let advisory = null;
    if (gov.tier === 2) {
      advisory = entry ? str(entry.advisory) : null;
      if (advisory) body = `${advisory}\n\n${body}`;
      else {
        body = `${unfilledMarker("advisory")}\n\n${body}`;
        unfilled.unshift({ name: "advisory", why: word("filings.why.profile_gives_advisory") });
      }
    }
    /* R24: the override's disclosure, first on the face. */
    const disclosure = Filings.#disclosure(a);
    if (disclosure) body = `${disclosure}\n\n${body}`;
    const venue = entry && isObj(entry.venue) ? { name: entry.venue.name ?? null, how: entry.venue.how ?? null,
                                                  source: `profile:${entry.venue.profile || entry.profile}/action_kinds/${entry.kind}/venue` }
      : { state: "undetermined", why: word("filings.why.profile_gives_kind") };
    /* R25: the exhibits the draft rests on, each with its grade and co-attestation, read against the venue's standard. */
    const standard = this.#venueStandard(v, a.kind);
    const facts = det ? det.findings.map((f) => this.#fact(f)) : [];
    const exhibits = this.#exhibits(this.#citesOf(a, det, facts), standard);
    const basis = this.#basisOf(a, det, gov);
    /* T45: R34's record check and R38, R39, R43, R48's pointers over the text the template or the member wrote (what
       this module printed first is not judged), and R39, R45, R49's notices */
    const outward = this.#outward(content, { a, facts: this.#matterFacts(a, det, viewer).facts, det, view: v.view, marks: mk.marks,
                                             textcheck: mk.textcheck, form: "filing", viewer });
    const notices = Filings.#notices(a, v.view, mk.marks);
    const marks = { ...mk.marks, textcheck: mk.textcheck, printed: [disclosure, advisory && gov.tier === 2 ? advisory : null, notFor, review ? review.text : null].filter(Boolean),
                    ...(review ? { review_copy: review } : {}), rfc };
    /* R29: the template and version, or null for the member's own words */
    const tpl = used ? Filings.#templateOf(used) : null;
    const year = when.slice(0, 4);
    return this.record.transact(() => {
      const minted = this.record.allocId("FIL", year);
      /* record-core's answer is an id, or its `MintExhausted`, which alone carries `ok` (R62); a sequential prefix never exhausts. */
      if ("ok" in minted) return minted;
      const { id } = minted;
      this.sql.exec(`INSERT INTO filing_drafts (filing_id, action_id, kind, tier, governing, text, blanks, unfilled,
                       advisory, venue, preparer, prepared_at, basis, exhibits, venue_standard, disclosure, template, outward, marks)
                     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        id, a.id, a.kind, gov.tier, json(gov), body, json(blanks), json(unfilled), advisory, json(venue), who, when, json(basis),
        json(exhibits), json(standard), disclosure, json(tpl), json({ ...outward, notices }), json(marks));
      return { ok: /** @type {true} */ (true), id, action: a.id, tier: gov.tier, governing: gov, text: body, blanks, unfilled,
               ...(gov.tier === 2 ? { advisory, offers: COUNSEL_OFFER } : {}), venue, template: tpl,
               ...(used ? { template_version: { name: used.name, state: used.state, profiles: used.profiles,
                                                  ...(used.default ? { default: true } : {}),
                                                  ...(used.updated_by ? { updated_by: used.updated_by,
                                                    says: word("filings.says.version_updated", { number: used.number, updated_by: used.updated_by }) } : {}) } } : {}),
               ...(notFor ? { not_written_for: notFor } : {}), disclosure,
               exhibits, venue_standard: standard, label: proposalLabel(who, "filing_draft"),
               outward, notices, marks: mk.marks, ...(review ? { review_copy: review } : {}),
               ...Filings.#voiceSays(mk.marks.voice),
               prepared_by: who, at: when, evidence: false, says: DRAFT_SAYS };
    });
  }

  /* ---------------------------------------------------------------- R23: communicationPrepare */

  /** R23, R24, R37, R38 (T45): a draft message, briefing or statement for an action whose addressee is anyone, from no
   *  template, drafted from the findings and inquiries the member chooses (`from`, published or not); a documenting
   *  version (`purpose: "document_infraction"`, for an `audience`) or a chance-to-fix notice (`"chance_to_fix"`) is
   *  assembled from the record when no words are given. Stored apart, labelled as R5's drafts are; R6's approval and
   *  R7's sending apply to it unchanged. */
  /* Its argument is left unstated (`CommunicationPrepareArgs` is what it takes): `text` is read as text, and the fills
     in closures, where only the run-time checks before them, which the checker does not carry in, tell (ARCH, "A
     conversion leaves unstated what a provider cannot yet take"). */
  communicationPrepare({ action = null, text = null, purpose = null, from = null, audience = null, voice = null, language = null,
                         own_doing = null, names_pending = null, textcheck = null, fills = null, preparer = null, viewer = null } = {}) {
    const who = str(preparer);
    const named = typeof purpose === "string" ? purpose.trim() : "";
    const assembled = COMMUNICATION_PURPOSES.includes(named) && (text === null || text === undefined);
    /* DEC-49 REGION is-communication-prepare */
    if (!who) return { ok: /** @type {false} */ (false), reason: "COMMUNICATION_NO_PREPARER", detail: localize("filings.index.no_stamped_preparer_a_draft_names", "no stamped preparer: a draft names who prepared it") };
    const a = this.#action(action, viewer);
    if (!a) return this.#noAction(action);
    const bar = this.#joinedBar(this.#prepProject(a, viewer), who, "communicationprepare");
    if (bar) return bar;
    const closed = this.#closed(a);
    if (closed) return closed;
    if (!assembled && (typeof text !== "string" || !text.trim() || WELL_FORMED.test(text) || utf8(text) > FILING_TEXT_MAX))
      return { ok: /** @type {false} */ (false), reason: "COMMUNICATION_TEXT_REFUSED", max_bytes: FILING_TEXT_MAX,
               detail: localize("filings.index.the_communications_words_must_be_non_empty", "the communication's words must be non-empty UTF-8 text of at most {max} bytes", { max: FILING_TEXT_MAX }) };
    const why = named;
    if (!why || why.length > COMMUNICATION_PURPOSE_MAX || WELL_FORMED.test(why))
      return { ok: /** @type {false} */ (false), reason: "COMMUNICATION_PURPOSE_REFUSED", max: COMMUNICATION_PURPOSE_MAX,
               detail: localize("filings.index.say_what_the_communication_is_for", "say what the communication is for, in at most {max} characters", { max: COMMUNICATION_PURPOSE_MAX }) };
    /* END DEC-49 REGION is-communication-prepare */
    const mk = Filings.#marks({ voice: Filings.#voiceOf(voice, a), audience, language, own_doing, names_pending, textcheck });
    if (!mk.ok) return mk;
    if (why === "document_infraction" && !mk.marks.audience)
      return { ok: /** @type {false} */ (false), reason: "FILING_MARK_REFUSED", field: "audience",
               detail: localize("filings.index.a_documenting_version_names_its_audience", "a documenting version names its audience: one of {audiences}", { audiences: AUDIENCES.join(", ") }) };
    /* R23: the findings and inquiries chosen, each the preparer may see; one not seen answers as one absent */
    const chosen = from == null ? [] : Array.isArray(from) ? from : null;
    if (chosen === null || chosen.length > FROM_MAX || !chosen.every((x) => typeof x === "string" && x.trim()))
      return { ok: /** @type {false} */ (false), reason: "FILING_MARK_REFUSED", field: "from", detail: localize("filings.index.from_lists_at_most_n_finding", "from lists at most {max} finding or inquiry ids", { max: FROM_MAX }) };
    const fromFacts = [];
    for (const id of [...new Set(chosen.map((x) => x.trim()))]) {
      const f = this.#findingRead(id, viewer);
      /* DEC-49 REGION is-communication-from */
      if (!f) return { ok: /** @type {false} */ (false), reason: "NO_SUCH_BUNDLE", target: id,
                       detail: localize("filings.index.no_finding_or_inquiry_by_that_id", "no finding or inquiry by that id is readable here; one you may not see answers the same") };
      /* END DEC-49 REGION is-communication-from */
      fromFacts.push(f);
    }
    /* R55 (T47; DEC-209 (3)): the member's own values for the blanks the member's words name; a communication reads no
       template and fills nothing from the record (R23), so a blank no fill names stays as written */
    const mf = Filings.#fills(fills, assembled ? "" : text, who, { action: a.id });
    if (!mf.ok) return mf;
    const own = mf.fills ? [...new Set(blanksOf(text).blanks)].filter((n) => mf.fills.values.has(n))
      .map((n) => ({ name: n, value: mf.fills.values.get(n), source: mf.fills.source, label: mf.fills.label })) : [];
    const words = mf.fills ? text.replace(BLANK_RE, (/** @type {string} */ m, /** @type {string} */ n) => (mf.fills.values.has(n) ? mf.fills.values.get(n) : m)) : text;
    const when = this.#when();
    const { det, hidden } = this.#restsOn(a, viewer);
    const v = this.#view();
    const basis = this.#basisOf(a, det, this.governingTier(a, v));
    const disclosure = Filings.#disclosure(a);
    const matters = this.#matterFacts(a, det, viewer).facts;
    const facts = [...matters, ...fromFacts.filter((f) => !matters.some((x) => x.finding === f.finding))];
    const rfc = Filings.#isRfc(a, mk.marks, why);
    /* R37, R38: assembled from the record without AI, each part naming its source */
    const parts = assembled ? this.#assembled(why, a, det, hidden, v, facts, mk.marks, viewer, when) : null;
    let content = parts ? parts.map((x) => x.text).join("\n") : words;
    if (rfc && !content.includes(RFC_QUOTING_SENTENCE)) content = `${content}\n\n${RFC_QUOTING_SENTENCE}`;
    const review = Filings.#reviewCopy(a);
    let body = review ? `${review.text}\n\n${content}` : content;
    if (disclosure) body = `${disclosure}\n\n${body}`;
    /* R23: a request for comment's claims, from the chosen findings: a sourced list, machine work */
    const claims = rfc && fromFacts.length ? {
      items: fromFacts.map((f) => ({ finding: f.finding, kind: f.kind, claim: f.claim && (f.claim.conclusion || f.claim.question) || null,
                                     source: f.source })),
      label: { kind: "machine", machine_work: true, says: word("filings.says.claims_assembled_machine") } } : null;
    const outward = this.#outward(content, { a, facts, det, view: v.view, marks: mk.marks, textcheck: mk.textcheck, purpose: why,
                                             form: "communication", viewer });
    const notices = Filings.#notices(a, v.view, mk.marks);
    const marks = { ...mk.marks, textcheck: mk.textcheck, from: fromFacts.map((f) => f.finding), printed: [disclosure, review ? review.text : null].filter(Boolean),
                    ...(review ? { review_copy: review } : {}), rfc, ...(parts ? { parts } : {}), ...(claims ? { claims } : {}),
                    ...(own.length ? { blanks: own } : {}) };
    return this.record.transact(() => {
      const minted = this.record.allocId("FIL", when.slice(0, 4));
      /* record-core's answer is an id, or its `MintExhausted`, which alone carries `ok` (R62); a sequential prefix never exhausts. */
      if ("ok" in minted) return minted;
      const { id } = minted;
      this.sql.exec(`INSERT INTO communication_drafts (filing_id, action_id, text, purpose, disclosure, preparer, prepared_at, basis,
                       outward, marks) VALUES (?,?,?,?,?,?,?,?,?,?)`, id, a.id, body, why, disclosure, who, when, json(basis),
                    json({ ...outward, notices }), json(marks));
      return { ok: /** @type {true} */ (true), id, action: a.id, form: "communication", text: body, purpose: why, disclosure,
               addressee: a.counterparty ?? null, label: proposalLabel(who, "communication"), prepared_by: who, at: when,
               from: marks.from, ...(parts ? { parts } : {}), ...(claims ? { claims } : {}), ...(own.length ? { blanks: own } : {}),
               outward, notices, marks: mk.marks,
               ...(review ? { review_copy: review } : {}),
               ...Filings.#voiceSays(mk.marks.voice),
               evidence: false, says: word("filings.says.draft_communication_nobody") };
    });
  }

  /* R37 (Actions v0.2 rule 19): a documenting version assembled from the record, without AI: the act and its office,
     the standard it is measured against, the evidence for each point with its grade, and what is still uncertain, each
     part naming its source and an undetermined part said so; for the violating party, a time for review and response
     (the action's own clock entry, its date and basis). R38 (rules 19, 21): a chance-to-fix notice: what correcting the
     act and remedying its harm would look like under the standard, and a time: the law's period (a profile deadline for
     the kind, cited) or the group's window (a clock entry whose basis is the group's own). */
  /* `det` and `facts` are left as `#det` and the fact reads answer them (see `#values`). */
  /** @param {string} purpose @param {ActionSeen} a @param {boolean} hidden @param {ViewRead} v @param {MarksStated} marks
   *  @param {unknown} viewer @param {string} when @returns {AssembledPart[]} */
  #assembled(purpose, a, det, hidden, v, facts, marks, viewer, when) {
    const entry = v.view && Array.isArray(v.view.action_kinds) ? v.view.action_kinds.find((k) => k.kind === a.kind) || null : null;
    const val = this.#values(a, det, hidden, entry, viewer, when);
    /* R37: a part the record cannot give is told in `state.undetermined`'s words, inside the sentence it would have filled */
    /** @param {BlankUnread} x @returns {string} */
    const unread = (x) => word("state.undetermined", { reason: x.why });
    /** @param {string} name @param {BlankRead} x @param {(w: unknown, none: boolean) => string} words @returns {AssembledPart} */
    const part = (name, x, words) => ("value" in x ? { part: name, text: words(x.value, false), source: x.source }
      : { part: name, text: words(unread(x), true), source: null, undetermined: true });
    const office = [val.counterparty_role.value, val.counterparty_body.value].filter(Boolean).join(", ");
    /** @type {AssembledPart[]} */
    const out = [];
    out.push(part(localize("filings.index.the_act", "the act"), val.act, (w, none) => word("filings.act", { words: w, office: office && !none ? localize("filings.index.by_office", ", by {office}", { office }) : "" })));
    out.push(part(localize("filings.index.the_standard", "the standard"), val.standards, (w) => word("filings.standard_measured_against", { words: w })));
    if (purpose === "document_infraction") {
      const standard = this.#venueStandard(v, a.kind);
      const exhibits = this.#exhibits(this.#citesOf(a, det, facts), standard);
      for (const f of facts) {
        const g = f.grade && f.grade.pair ? Object.entries(f.grade.pair).map(([k, x]) => `${k} ${x && x.grade ? x.grade : localize("filings.index.undetermined", "undetermined")}`).join(", ") : localize("filings.index.undetermined", "undetermined");
        out.push({ part: localize("filings.index.a_point", "a point"), text: word("filings.point_finding_grade", { claim: f.claim && (f.claim.conclusion || f.claim.question) || f.finding, finding: f.finding, kind: f.kind, grade: g }), source: f.source });
      }
      for (const e of exhibits)
        out.push({ part: localize("filings.index.evidence", "evidence"), text: word("filings.evidence_capture_grade", { locator: e.locator ?? e.sha256, grade: e.grade && e.grade.grade ? e.grade.grade : localize("filings.index.undetermined", "undetermined") }),
                   source: e.sha256 });
      const unsure = [...facts.filter((f) => f.kind === "unpublished").map((f) => word("filings.finding_published", { finding: f.finding })),
                      ...exhibits.filter((e) => !(e.grade && e.grade.grade)).map((e) => word("filings.grade", { locator: e.locator ?? e.sha256 }))];
      out.push({ part: localize("filings.index.still_uncertain", "still uncertain"), text: unsure.length ? word("filings.uncertain", { unsure: unsure.join("; ") }) : word("filings.uncertain_nothing_record"),
                 source: null });
      if (marks.audience === "violating_party") {
        const c = a.clock.find((x) => realDate(x.date) && str(x.basis) && (x.status ?? "pending") === "pending");
        out.push(c ? { part: localize("filings.time_review_response", "a time for review and response"), text: word("filings.invite_review_response", { date: c.date, basis: c.basis }), source: `${a.id}/clock` }
          : { part: localize("filings.time_review_response", "a time for review and response"), text: word("filings.time_review_response_undetermined"),
              source: null, undetermined: true });
      }
      return out;
    }
    /* chance_to_fix */
    const asks = this.#allowedAsks(det, v.view, viewer).filter((x) => x.what !== ASK_WHAT.route);
    const requires = asks.filter((x) => x.what === ASK_WHAT.requirement);
    out.push(requires.length ? { part: localize("filings.correcting_act", "correcting the act"), text: word("filings.correcting_act_look", { requires: requires.map((r) => r.words).join("; ") }),
                                 source: requires.map((r) => r.source).join(", ") }
      : { part: localize("filings.correcting_act", "correcting the act"), text: word("filings.correcting_act_undetermined"), source: null, undetermined: true });
    const harm = asks.filter((x) => x.what === ASK_WHAT.consequence);
    out.push(harm.length ? { part: localize("filings.remedying_harm", "remedying the harm"), text: word("filings.remedying_harm_look", { harm: harm.map((r) => r.words).join("; ") }),
                             source: harm.map((r) => r.source).join(", ") }
      : { part: localize("filings.remedying_harm", "remedying the harm"), text: word("filings.remedying_harm_consequence"), source: null });
    const law = v.view && Array.isArray(v.view.deadlines) ? v.view.deadlines.find((d) => d.applies_to === a.kind && !d.defends) : null;
    const window = a.clock.find((x) => realDate(x.date) && (x.basis_kind === "window"));
    out.push(law ? { part: localize("filings.index.a_time", "a time"), text: word("filings.time_law_allows", { days: law.days ?? law.amount ?? localize("filings.index.a_period", "a period"), count: law.count ?? law.units ?? localize("filings.index.days", "days"),
                                                                             citation: law.citation ?? word("filings.citation_stated") }),
                     source: `profile:${law.profile}/deadlines/${law.rule}` }
      : window ? { part: localize("filings.index.a_time", "a time"), text: word("filings.time_set", { date: window.date, basis: window.basis ?? word("filings.stated") }), source: `${a.id}/clock` }
      : { part: localize("filings.index.a_time", "a time"), text: word("filings.time_undetermined_profile"), source: null, undetermined: true });
    return out;
  }

  /* ---------------------------------------------------------------- T45: what an outward text is checked for */

  /* R44: a public comment prepared with no voice is the group's act. Another kind states none, as the member leaves it. */
  /** @param {unknown} voice @param {ActionSeen} a @returns {unknown} */
  static #voiceOf(voice, a) {
    return voice == null && a.kind === PUBLIC_COMMENT ? "group" : voice;
  }

  /* R34, R37, R39, R43, R44, R48: the marks a member states at preparation, read and refused whole when malformed
     (`FILING_MARK_REFUSED`, naming the field): `voice` (R44), `audience` (R37, R42), `language` (R43, a BCP 47 tag the
     member states; never defaulted), `own_doing` (R34, sentence indexes the member marks as about the group's own
     doing), `names_pending` (R39, the text names a pending measure or a candidate), `textcheck` (R43, R48: the
     assistant's `textcheck` answer, handed in by the caller where enabled). */
  /** @param {MarksAsked} [asked] @returns {MarksAnswer} */
  static #marks({ voice, audience, language, own_doing: ownDoing, names_pending: pending, textcheck } = {}) {
    /** @param {string} field @param {string} detail @returns {MarksAnswer} */
    const bad = (field, detail) => {
      /* DEC-49 REGION is-filing-mark-refused */
      return { ok: false, reason: "FILING_MARK_REFUSED", field, detail };
      /* END DEC-49 REGION is-filing-mark-refused */
    };
    if (voice != null && !/** @type {readonly unknown[]} */ (VOICES).includes(voice)) return bad("voice", localize("filings.index.voice_is_one_of", "voice is one of {voices}", { voices: VOICES.join(", ") }));
    if (audience != null && !/** @type {readonly unknown[]} */ (AUDIENCES).includes(audience)) return bad("audience", localize("filings.index.audience_is_one_of", "audience is one of {audiences}", { audiences: AUDIENCES.join(", ") }));
    if (language != null && (typeof language !== "string" || !/^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{1,8})*$/.test(language)))
      return bad("language", localize("filings.index.language_is_a_language_tag_such", "language is a language tag, such as en or en-GB"));
    if (ownDoing != null && (!Array.isArray(ownDoing) || ownDoing.length > 5000 || !ownDoing.every((i) => Number.isInteger(i) && i >= 0)))
      return bad("own_doing", localize("filings.index.own_doing_lists_the_indexes_of", "own_doing lists the indexes of sentences about the team's own doing"));
    if (pending != null && typeof pending !== "boolean") return bad("names_pending", localize("filings.index.names_pending_is_true_or_false", "names_pending is true or false"));
    let tc = null;
    if (textcheck != null) {
      const items = isObj(textcheck) && Array.isArray(textcheck.sentences) ? textcheck.sentences : null;
      if (!items || items.length > 5000 || !items.every((x) => isObj(x) && typeof x.quote === "string" && x.quote.trim() && typeof x.reads_as === "string"))
        return bad("textcheck", localize("filings.index.textcheck_is_the_assistants_answer", "textcheck is the assistant's answer: sentences, each with its quote, what it reads as and why"));
      tc = items.map((x) => ({ quote: x.quote, reads_as: x.reads_as, ...(typeof x.why === "string" ? { why: x.why } : {}) }));
    }
    return { ok: true, marks: { voice: voice ?? null, audience: audience ?? null, language: language ?? null,
                                own_doing: [...new Set(/** @type {number[] | null | undefined} the caller's indexes, checked above (R2) */ (ownDoing) || [])].sort((x, y) => x - y), names_pending: pending === true },
             textcheck: tc };
  }

  /* R34: what each sentence is judged against: the findings of R35's three kinds the text rests on (`facts`, each read
     at its pinned bytes by `#fact`, its question and conclusion) and the group's own dated correspondence on the action,
     each a cite as `case-grammar` R23 spells one (a finding, or a material: the entry). */
  /* `facts` is left as the fact reads answer it (see `#values`), and `a` unstated: an entry's `quote` is read once
     `isObj` holds, which the checker cannot see. */
  static #recordCited(a, facts) {
    const cited = [], conclusions = [];
    for (const f of facts) {
      if (!f || !f.finding || f.kind === "unpublished") continue;
      const claim = f.claim && str(f.claim.conclusion);
      cited.push({ kind: "finding", ref: f.finding, text: [f.claim && f.claim.question, claim].filter(Boolean).join(" ") });
      if (claim) conclusions.push({ finding: f.finding, claim, claim_state: "adopted", legs: [] });
    }
    for (const [i, e] of a.correspondence.entries()) {
      const at = realDate(String(e.at ?? "").slice(0, 10));
      if (!at) continue;
      const ord = Number.isInteger(e.ord) ? e.ord : i;
      cited.push({ kind: "material", ref: `${a.id}#${ord}`,
                   text: [at, e.direction, str(e.account), str(e.medium), str(e.party), isObj(e.quote) ? str(e.quote.text) : str(e.quote)]
                     .filter(Boolean).join(" ") });
    }
    return { cited, conclusions };
  }

  /* R34 (Actions v0.2 rule 3): the record check, sentence by sentence over `sentences` (R34's one split): a question and
     a sentence the member marks about the group's own doing are classed here and never judged; every other sentence is
     judged by `case-checker.checkAccount` (its R24) against `#recordCited`'s cites: `supported` naming them,
     `unsupported`, or `contradicted` naming what contradicts it. A judgment that throws reads every judged sentence
     undetermined, never supported. */
  /** @param {string[]} sentences @param {ActionSeen} a @param {number[]} ownDoing the indexes marked the group's own doing */
  #recordCheck(sentences, a, facts, ownDoing) {
    const { cited, conclusions } = Filings.#recordCited(a, facts);
    /** @type {number[]} */
    const judged = [];
    /** @type {CheckedSentence[]} */
    const items = sentences.map((text, index) => {
      if (isQuestion(text)) return { index, verdict: "question" };
      if (ownDoing.includes(index)) return { index, verdict: "own_doing" };
      judged.push(index);
      return { index };
    });
    const refs = cited.map((c) => ({ kind: c.kind, ref: c.ref }));
    let answer = null;
    if (judged.length) {
      try {
        answer = this.accountCheck({ account: judged.map((i) => ({ ord: i, text: sentences[i], cites: refs, kind: "claim" })),
                                     cited, printed: [], conclusions });
      } catch { answer = null; }
    }
    const v = verdictsOf(judged, answer, refs.map((c) => c.ref));
    for (const it of items) if (!it.verdict) Object.assign(it, v.get(it.index));
    /* R52 (T46): each judged sentence answers its pointer in `words.json`'s words, read by key; a question, the group's
       own doing and a sentence not judged answer none */
    for (const it of items) {
      if (it.verdict === "supported")
        it.pointer = { key: "pointer.record.supported",
                       text: keyed("pointer.record.supported", { findings: (it.by || []).join(", ") || word("filings.nothing_names") }) };
      else if (it.verdict === "unsupported" || it.verdict === "contradicted")
        it.pointer = { key: `pointer.record.${it.verdict}`, text: keyed(`pointer.record.${it.verdict}`) };
    }
    const count = (/** @type {string} */ k) => items.filter((i) => i.verdict === k).length;
    return { state: judged.length && (!answer || answer.ok !== true) ? "undetermined" : "read", items, cites: refs.map((c) => c.ref),
             says: word("filings.says.supported_supported_record", {
               supported: count("supported"), unsupported: count("unsupported"), contradicted: count("contradicted"),
               count: count("undetermined") ? localize("filings.index.n_not_judged", ", {n} not judged", { n: count("undetermined") }) : "" }) };
  }

  /* R39, R43, R38: action-grammar's `pointOut` (its R18) for one phrasing kind over the sentences, in the member's
     language, with the view's phrasings; a read it does not answer, or a language not stated, is undetermined, never
     "nothing found". */
  /* The kinds of the outward check and the approval (R34, R38, R39, R43, R48), of the draft as `#draft` answers it and
     of its JSON columns as this module wrote them, decoded where read (R2: its own channel). A provider's answer read
     member by member without the run-time check that would tell a union's members apart is read through `unstated`
     (ARCH, "A conversion leaves unstated what a provider cannot yet take"). */
  /** R52: the pointer a sentence a reading points out answers: its key in `words.json` and its words.
   *  @typedef {{ key: string, text: string }} SentencePointer */
  /** R43, R48: a sentence the assistant pointed out, matched to R34's split by its quote (`#machine`), labelled machine work.
   *  @typedef {{ index?: number, quote: string, why?: string, label: { kind: string, machine_work: boolean, says: string } }} MachinePointed */
  /** R43, R48: the assistant's sentences of one reading: those matched, and those no sentence holds.
   *  @typedef {{ items: MachinePointed[], unmatched: MachinePointed[] }} MachineReading */
  /** R39, R43, R38: a phrasing kind pointed out over the sentences (action-grammar's `pointOut`, its R18), or undetermined
   *  with why (and what it says, for a language not stated).
   *  @typedef {{ state: "read", language: string, kind: string, pointed: { readonly index: number }[] } | { state: "undetermined", why: string }
   *    | { state: "undetermined", why: string, says: string }} PhrasingReading */
  /** R48: the staff the assistant names where its check did not run. @typedef {{ items: never[], ran: false, key: string, says: string }} StaffNotRun */
  /** R38: what a notice or demand may ask for, and where it comes from. @typedef {{ what: string, words: string | null, source: unknown }} AllowedAsk */
  /** R39, R45, R49: a notice shown once with a draft.
   *  @typedef {{ kind: string, key: string, text: string, fact: unknown, citation: unknown, statement: unknown, source: string }
   *    | { kind: string, key: string, text: string, citation: null, says: string } | { kind: string, key: string, text: string }
   *    | { kind: string, key: unknown, citation: unknown, statement: unknown, source: string }} DraftNotice */
  /** The determination an action rests on (`#restsOn`), in the members read here. @typedef {{ readonly id: string | null, readonly project?: unknown }} DetHeld */
  /** R34: a sentence's verdict in the record check, as `#recordCheck` answers it.
   *  @typedef {{ readonly index: number, readonly verdict?: unknown, readonly contradicted_by?: unknown }} RecordCheckItem */
  /** R34: the record check, as `#recordCheck` answers it. @typedef {{ readonly items: readonly RecordCheckItem[] }} RecordCheckRead */
  /** R38: a sentence of a chance-to-fix notice that asks: what allows it, or pointed out.
   *  @typedef {{ index: number, allowed: unknown } | { index: number, pointed: boolean, says: string }} OutwardAsk */
  /** R43: the phrasing list stated by none (`phrasing.no_list`). @typedef {{ key: string, text: string, why: string | null }} NoList */
  /** R38, R39, R43, R48: what the readings point out in an outward text.
   *  @typedef {{ assertion: PhrasingReading, assertion_machine: MachineReading, own_benefit_ask: PhrasingReading,
   *    position?: PhrasingReading, staff_named: MachineReading | StaffNotRun }} OutwardPointed */
  /** R34, R38, R39, R43, R48: an outward text's check (`#outward`): its sentences and record check, and, but for a
   *  briefing, what the readings point out, the asks of a chance-to-fix notice and the phrasing list stated by none.
   *  @typedef {{ sentences: string[], record_check: RecordCheckRead, pointed?: OutwardPointed, asks?: OutwardAsk[],
   *    no_list?: NoList }} OutwardCheck */
  /** R43: the pointed sentences R19 reads, the phrasing list's and the assistant's.
   *  @typedef {{ state: string, language: unknown, kind: string, pointed: unknown[] }} AssertionPointed */
  /** R34, R38, R43: a sentence a refusal of the approved text names, and what contradicts it (R34).
   *  @typedef {{ index: number, text: string | undefined } | { index: number, text: string | undefined, contradicted_by: unknown }} SentenceNamed */
  /** R34, R38, R43: the approval's refusal over the check of the approved text, with the findings or the sentences.
   *  @typedef {FilingsRefusal & ({ filing: string, findings: unknown[] } | { filing: string, sentences: SentenceNamed[] })} TextRefusal */
  /** R34, R43: the approval's refusal, or the sentences released, the resolutions recorded and whether they claim a breach.
   *  @typedef {{ refusal: TextRefusal } | { released: { ord: unknown, reason: string }[], resolutions: unknown[] | null,
   *    breach: boolean }} OutwardGate */
  /** R46: a press action's review-copy line, its times as actions' terms state them (`#reviewCopy`).
   *  @typedef {{ embargo_until: string | null, release_at: string | null, key: string, text: string }} ReviewCopyLine */
  /** R6, R7, R19, R23: a draft or a communication the viewer may see, its row with its form (`#draft`).
   *  @typedef {(DraftRow & { form: "filing" }) | (CommunicationRow & { form: "communication" })} DraftHeld */
  /** T45: a draft's `marks` column as the preparation wrote it: the marks stated, the assistant's sentences, the findings
   *  drawn from, what was printed first, the review copy, whether it is a request for comment and the member's own blanks.
   *  @typedef {{ voice?: unknown, audience?: string | null, language?: unknown, own_doing?: number[], names_pending?: unknown,
   *    textcheck?: TextcheckSentence[] | null, from?: unknown[], printed?: unknown[], review_copy?: ReviewCopyLine, rfc?: unknown,
   *    blanks?: unknown[] }} MarksColumn */
  /** R34: a draft's `outward` column as the preparation wrote it: its check and its notices, each read as stored.
   *  @typedef {{ notices?: unknown, sentences?: unknown, record_check?: unknown, pointed?: unknown, asks?: unknown,
   *    no_list?: unknown }} OutwardColumn */
  /** R6: a draft's `basis` column, what it read (`#basisOf`). @typedef {{ tier?: unknown, counterparty?: unknown,
   *    determination?: string | null, project?: string | null, governing_laws?: unknown, premise_override?: unknown }} BasisColumn */
  /** A deadline the view gives (jurisdictions R27). @typedef {import('../../../jurisdictions/types.mjs').Deadline} ViewDeadline */
  /** R41: a version of a template, as `filing-templates.templatesFor` lists it, in the members read here.
   *  @typedef {{ readonly version?: unknown, readonly number?: unknown, readonly state?: unknown,
   *    readonly approved?: { readonly at?: unknown } | null, readonly approved_at?: unknown, readonly default?: unknown }} TemplateVersionListed */
  /** R41: a template, as `filing-templates.templatesFor` lists it, in the members read here.
   *  @typedef {{ readonly id: unknown, readonly name?: unknown, readonly origin?: unknown, readonly profiles?: unknown,
   *    readonly use?: unknown, readonly versions?: readonly TemplateVersionListed[] }} TemplateListed */
  /** R41: an offered version, as `templatesForAction` lists it, in the members its order reads.
   *  @typedef {{ readonly approved_at: unknown, readonly number: unknown }} TemplateOffered */
  /** What `#outward` checks the text against: the action, the findings it rests on, the determination and view, the marks,
   *  the assistant's sentences, the purpose, the form and the reader.
   *  @typedef {{ a: ActionSeen, facts: unknown[], det?: DetHeld | null, view?: ProfileView | null, marks: MarksStated,
   *    textcheck?: readonly TextcheckSentence[] | null, purpose?: unknown, form: string, viewer: unknown }} OutwardArgs */
  /**
   * @param {string[]} sentences R34's split
   * @param {string} kind the phrasing kind
   * @param {unknown} language the member's language, as stated
   * @param {ProfileView | null} view the governing view, whose phrasings apply
   * @returns {PhrasingReading}
   */
  #pointOut(sentences, kind, language, view) {
    const fn = this.grammar && this.grammar.pointOut;
    if (typeof fn !== "function") return { state: "undetermined", why: word("filings.why.module_answers_phrasing") };
    if (!language) return { state: "undetermined", why: "no_list", says: word("filings.says.language_stated_draft") };
    const r = unstated(this.#call(() => fn({ sentences, language, kind, ...(view ? { view } : {}) })));
    return isObjUnshaped(r) && str(r.state) ? r : { state: "undetermined", why: word("filings.why.phrasing_lists_read") };
  }

  /* R43, R48: the assistant's `textcheck` sentences of one reading, each matched to a sentence of R34's split by its
     verbatim `quote` (K2824), never by its index, and labelled machine work; a quote no sentence holds is listed apart. */
  /** @param {string[]} sentences @param {readonly TextcheckSentence[] | null} textcheck @param {string} readsAs
   *  @returns {MachineReading} */
  static #machine(sentences, textcheck, readsAs) {
    /** @type {MachinePointed[]} */
    const items = [];
    /** @type {MachinePointed[]} */
    const unmatched = [];
    for (const x of textcheck || []) {
      if (x.reads_as !== readsAs) continue;
      const index = sentences.findIndex((s) => s.includes(x.quote));
      (index >= 0 ? items : unmatched).push({ ...(index >= 0 ? { index } : {}), quote: x.quote, ...(x.why ? { why: x.why } : {}),
                                             label: { kind: "machine", machine_work: true, says: word("filings.says.pointed_assistant_machine") } });
    }
    return { items, unmatched };
  }

  /* R38: what a notice or demand may ask for: what a standard requires (the determination's comparison rows), remedy of
     a recorded consequence (its affected part) and a route the profile names (a kind's label). */
  /** @param {DetHeld | null} det the determination the action rests on @param {ProfileView | null} view
   *  @param {unknown} viewer @returns {AllowedAsk[]} */
  #allowedAsks(det, view, viewer) {
    /** @type {AllowedAsk[]} */
    const out = [];
    const cdet = det && this.conformance ? this.#call(() => unstated(this.conformance).determinationRead({ id: det.id, viewer })) : null;
    for (const s of cdet && Array.isArray(cdet.standards) ? cdet.standards : [])
      for (const r of Array.isArray(s.rows) ? s.rows : [])
        if (isObj(r) && str(r.requires)) out.push({ what: ASK_WHAT.requirement, words: str(r.requires), source: str(s.standard) });
    const cons = det && this.consequences && typeof this.consequences.consequencesOf === "function"
      ? this.#call(() => unstated(this.consequences).consequencesOf({ determination: det.id, viewer })) : null;
    for (const p of cons && Array.isArray(cons.parts) ? cons.parts : [])
      if (isObj(p.affected) && str(p.affected.description)) out.push({ what: ASK_WHAT.consequence, words: str(p.affected.description), source: p.id });
    for (const k of view && Array.isArray(view.action_kinds) ? view.action_kinds : [])
      if (str(k.label)) out.push({ what: ASK_WHAT.route, words: str(k.label), source: `profile:${k.profile}/action_kinds/${k.kind}` });
    return out;
  }

  /* R39, R45, R49: the notices shown once with a draft, never refusing: the election notice (a pending measure or a
     candidate the member marks; the governing view's `legal_facts` of trigger `pending_measure_or_candidate`, its
     citation), the recognition reminder (a kind the view marks `shape: recognition`), and each legal fact whose
     `applies_to` names the kind. */
  /** @param {ActionSeen} a @param {ProfileView | null} view @param {MarksStated} marks @returns {DraftNotice[]} */
  static #notices(a, view, marks) {
    /** @type {DraftNotice[]} */
    const out = [];
    const facts = view && Array.isArray(view.legal_facts) ? view.legal_facts.filter(isObj) : [];
    if (marks.names_pending) {
      const election = facts.filter((f) => f.trigger === "pending_measure_or_candidate");
      /* R52 (T46): `words.json`'s words, read by key, `{fact}` and `{citation}` filled from the legal fact */
      for (const f of election)
        out.push({ kind: "election", key: "filings.election.notice",
                   text: keyed("filings.election.notice", { fact: str(f.statement) || str(f.key) || word("filings.governing_view_states"),
                                                            citation: str(f.citation) || word("filings.citation_stated") }),
                   fact: f.key ?? null, citation: f.citation ?? null, statement: f.statement ?? null, source: `profile:${f.profile}/legal_facts/${f.key}` });
      if (!election.length)
        out.push({ kind: "election", key: "filings.election.notice",
                   text: keyed("filings.election.notice", { fact: word("filings.governing_view_holds"), citation: word("filings.citation_undetermined") }),
                   citation: null, says: word("filings.says.governing_view_holds") });
    }
    const entry = view && Array.isArray(view.action_kinds) ? view.action_kinds.find((k) => k.kind === a.kind) : null;
    if (entry && entry.shape === "recognition")
      out.push({ kind: "reminder", key: "recognition.staff_public", text: keyed("recognition.staff_public") });
    for (const f of facts)
      if (Array.isArray(f.applies_to) && f.applies_to.includes(unstated(a.kind)))
        out.push({ kind: "legal_fact", key: f.key ?? null, citation: f.citation ?? null, statement: f.statement ?? null,
                   source: `profile:${f.profile}/legal_facts/${f.key}` });
    return out;
  }

  /* R34, R38, R39, R43, R48: everything an outward text is checked for, over R34's one split of `body` (the text
     without what this module printed first): the record check; the assertion phrasings (R43, the assistant's unioned,
     labelled), own-benefit asks (R38: every text; a chance-to-fix notice's other asks too), position sentences (R39: a
     text prepared as the group's comment or testimony), the staff the assistant names (R48, or that its check did not
     run); `asks` only for a chance-to-fix notice. `form` is `filing`, `communication` or `briefing` (R34 alone). */
  /** @param {string} body the text, without what this module printed first @param {OutwardArgs} args
   *  @returns {OutwardCheck} */
  #outward(body, { a, facts, det = null, view = null, marks, textcheck = null, purpose = null, form, viewer }) {
    const sentences = sentencesOf(body);
    /** @type {OutwardCheck} */
    const out = { sentences, record_check: this.#recordCheck(sentences, a, facts, marks.own_doing) };
    if (form === "briefing") return out;
    const lang = marks.language;
    const assertion = this.#pointOut(sentences, "assertion", lang, view);
    const ownBenefit = this.#pointOut(sentences, "own_benefit_ask", lang, view);
    out.pointed = {
      assertion, assertion_machine: Filings.#machine(sentences, textcheck, "assertion"),
      own_benefit_ask: Filings.#pointer(ownBenefit, "pointer.selfbenefit"),
      ...(marks.voice === "group" ? { position: Filings.#pointer(this.#pointOut(sentences, "position", lang, view), "pointer.position") } : {}),
      staff_named: textcheck ? Filings.#pointer(Filings.#machine(sentences, textcheck, "staff_named"), "pointer.staff", "items")
        : { items: [], ran: false, key: "pointer.staff.notrun", says: keyed("pointer.staff.notrun") },
    };
    if (purpose === "chance_to_fix") {
      const allowed = this.#allowedAsks(det, view, viewer);
      out.asks = sentences.flatMap(/** @param {string} s @param {number} index @returns {OutwardAsk[]} */ (s, index) => {
        if (!asks(s)) return [];
        const ok = askAllowed(s, allowed);
        return [ok ? { index, allowed: ok } : { index, pointed: true, says: word("filings.says.sentence_asks_something") }];
      });
    }
    if (assertion.state !== "read") out.no_list = { key: "phrasing.no_list", text: keyed("phrasing.no_list"), why: assertion.why ?? null };
    return out;
  }

  /* R38, R39, R48, R52 (T46): each sentence a reading points out answers its pointer, `words.json`'s words read by key
     (`pointer.selfbenefit`, `pointer.position`, `pointer.staff`), beside what the reading answered of it; a reading not
     read (undetermined) is answered as it came. */
  /** @template {PhrasingReading | MachineReading} T @param {T} r the reading @param {string} key its pointer's key
   *  @param {"pointed" | "items"} [list] the member listing its sentences @returns {T} */
  static #pointer(r, key, list = "pointed") {
    if (!isObj(r) || !Array.isArray(unstated(r)[list])) return r;
    return { ...r, [list]: unstated(r)[list].map((/** @type {unknown} */ p) => (isObjUnshaped(p) ? { ...unstated(p), pointer: { key, text: keyed(key) } } : p)) };
  }

  /* R43: the pointed sentences R19 reads: the phrasing list's and the assistant's, unioned by sentence. */
  /** @param {OutwardCheck} o @returns {AssertionPointed | null} */
  static #assertionPointed(o) {
    const list = o.pointed && o.pointed.assertion;
    const machine = (o.pointed && o.pointed.assertion_machine && o.pointed.assertion_machine.items) || [];
    if ((!list || list.state !== "read") && !machine.length) return null;
    const pointed = [...(list && list.state === "read" ? list.pointed || [] : []),
                     ...machine.map((m) => ({ index: m.index, phrase: m.quote, origin: "machine" }))];
    return { state: "read", language: list && unstated(list).language, kind: "assertion", pointed };
  }

  /* R34, R38, R40, R43: the approval's refusals over the check of the approved text, in order after R6's own:
     `ASSERTION_RESOLUTION_REFUSED`, `ASSERTION_UNRESOLVED` (R43), `CONTRADICTED_HELD` unless released (R34),
     `SELF_BENEFIT_ASK` (R38), `RFC_QUOTING_MISSING` (R40, R57: `filing-templates`'). Answers `{refusal}` or `{released, resolutions, breach}`. */
  /** @param {OutwardCheck} o the check of the approved text
   *  @param {{ filing: string, release: unknown, resolutions: unknown, rfc: boolean, body: string }} args the draft, the
   *  member's releases and resolutions, whether it is a request for comment, and the approved text
   *  @returns {OutwardGate} */
  #outwardRefusal(o, { filing, release, resolutions, rfc, body }) {
    const sentences = o.sentences;
    const pointed = Filings.#assertionPointed(o);
    let breach = false;
    /** @type {unknown[] | null} */
    let recorded = [];
    if (pointed) {
      /** @type {(import('../record-grammar/frontmatter.mjs').Finding | { detail: string })[]} */
      const findings = [];
      const res = Array.isArray(resolutions) ? resolutions : resolutions == null ? [] : null;
      const g = this.grammar;
      if (res === null) findings.push({ detail: localize("filings.index.resolutions_is_a_list", "resolutions is a list") });
      else if (typeof g.assertionResolutionFindings === "function")
        this.#call(() => g.assertionResolutionFindings({ sentences, pointed, resolutions: res }, unstated(findings)));
      /* DEC-49 REGION is-assertion-resolution-refused */
      if (findings.length)
        return { refusal: { ok: /** @type {false} */ (false), reason: "ASSERTION_RESOLUTION_REFUSED", filing, findings,
                            detail: localize("filings.index.a_resolution_names_no_pointed_sentence", "a resolution names no pointed sentence, names one twice, or is malformed") } };
      /* END DEC-49 REGION is-assertion-resolution-refused */
      const u = typeof g.assertionsUnresolved === "function" ? unstated(this.#call(() => g.assertionsUnresolved({ sentences, pointed, resolutions: res }))) : null;
      /* DEC-49 REGION is-assertion-unresolved */
      if (u && Array.isArray(u.unresolved) && u.unresolved.length)
        return { refusal: { ok: /** @type {false} */ (false), reason: "ASSERTION_UNRESOLVED", filing,
                            sentences: u.unresolved.map((/** @type {number} */ i) => ({ index: i, text: sentences[i] })),
                            detail: localize("filings.index.each_sentence_pointed_out_as_asserting", "each sentence pointed out as asserting a breach is resolved: rewritten, said to only ask, or the act treated as a breach claim") } };
      /* END DEC-49 REGION is-assertion-unresolved */
      breach = !!(u && u.breach_claim);
      recorded = res;
    }
    const held = o.record_check.items.filter((i) => i.verdict === "contradicted");
    const rel = Array.isArray(release) ? release : [];
    const released = held.map((h) => rel.find((r) => isObj(r) && r.ord === h.index && typeof r.reason === "string" && r.reason.trim()
                                                    && r.reason.trim().length <= RELEASE_REASON_MAX))
      .filter(Boolean).map((r) => ({ ord: r.ord, reason: r.reason.trim() }));
    /* DEC-49 REGION is-contradicted-held */
    if (released.length < held.length)
      return { refusal: { ok: /** @type {false} */ (false), reason: "CONTRADICTED_HELD", filing,
                          sentences: held.filter((h) => !released.some((r) => r.ord === h.index))
                            .map((h) => ({ index: h.index, text: sentences[h.index], contradicted_by: h.contradicted_by ?? null })),
                          detail: localize("filings.index.a_contradicted_sentence_is_held_back", "a contradicted sentence is held back unless the approval names it with a reason (release: the sentence's number and the reason)") } };
    /* END DEC-49 REGION is-contradicted-held */
    const own = o.pointed && o.pointed.own_benefit_ask && o.pointed.own_benefit_ask.state === "read" ? o.pointed.own_benefit_ask.pointed || [] : [];
    /* DEC-49 REGION is-self-benefit-ask */
    if (own.length)
      return { refusal: { ok: /** @type {false} */ (false), reason: "SELF_BENEFIT_ASK", filing,
                          sentences: [...new Set(own.map((p) => p.index))].map((i) => ({ index: i, text: sentences[i] })),
                          detail: localize("filings.index.rewrite_each_sentence_that_asks_for", "rewrite each sentence that asks for the benefit of the team or its members; there is no override") } };
    /* END DEC-49 REGION is-self-benefit-ask */
    /* R57: the check is `filing-templates`' one (its R33), asked on the approved text and answered with its row */
    const unquoted = rfc ? rfcQuotingRefusal(String(body ?? ""), unstated({ filing })) : null;
    if (unquoted) return { refusal: unquoted };
    return { released, resolutions: recorded, breach };
  }

  /* R43: a `breach_claim` resolution makes the action a breach action through `actions`' revision: its `bundle.md`
     promoted with `breach: true` under a short lease, so `actions`' step judges it (its R1, R8's gate) and its refusals
     pass through as they came. An action already a breach action is left as it is. */
  /** @param {string} id the action @param {string} who the approving member @param {unknown} viewer
   *  @param {string} when the approval's instant @returns {FilingsOk | (FilingsRefusal & { target: string })} */
  #breachRevision(id, who, viewer, when) {
    const lease = this.record.acquireLease(id, who, 30000);
    if (!lease || !lease.ok)
      return { ok: /** @type {false} */ (false), reason: "LEASE_HELD", target: id, detail: localize("filings.index.another_member_is_writing_to_this", "another member is writing to this action right now; nothing was approved") };
    try {
      const f = unstated(this.record).readFile(id, "bundle.md");
      if (!f || typeof f.text !== "string") return { ok: /** @type {false} */ (false), reason: "NO_DOCUMENT", target: id, detail: localize("filings.index.the_action_has_no_readable_document", "the action has no readable bundle.md") };
      const lines = f.text.split("\n");
      const end = lines[0] === "---" ? lines.indexOf("---", 1) : -1;
      if (end === -1) return { ok: /** @type {false} */ (false), reason: "NO_DOCUMENT", target: id, detail: localize("filings.index.the_actions_document_has_no_front_matter", "the action's bundle.md has no front matter") };
      const at = lines.findIndex((/** @type {string} */ l, /** @type {number} */ i) => i > 0 && i < end && /^breach:/.test(l));
      if (at >= 0) lines[at] = "breach: true"; else lines.splice(end, 0, "breach: true");
      const li = lines.findIndex((/** @type {string} */ l, /** @type {number} */ i) => i > 0 && i < lines.indexOf("---", 1) && /^last_updated:/.test(l));
      if (li >= 0) lines[li] = `last_updated: "${when}"`;
      const text = lines.join("\n");
      /** @type {import('../record-grammar/frontmatter.mjs').FrontMap} */
      let fm = {};
      try { fm = parseFrontmatter(text).data || {}; } catch { fm = {}; }
      const carried = [];
      for (const path of this.record.livePaths(id) || []) {
        if (path === "bundle.md") continue;
        const c = unstated(this.record).readFile(id, path);
        if (c) carried.push(typeof c.text === "string" ? { path, text: c.text } : { path, blobSha: c.blobSha, sha256: c.sha256, bytes: c.bytes });
      }
      const head = this.record.head(id);
      const p = unstated(this.promotion).promote({ bundleId: id, base: head ? head.bundleSha : null,
        snapKey: `${when.replace(/[-:]/g, "")}_breach`, author: who, viewer: viewer ?? who,
        files: [{ path: "bundle.md", text }, ...carried],
        meta: { object_type: fm.object_type ?? "action", title: fm.title, current_state: head ? head.currentState : fm.current_state,
                prior_state: fm.prior_state ?? null, created: fm.created, last_updated: when } });
      return p && p.ok ? { ok: /** @type {true} */ (true) } : { ...(p || { ok: /** @type {false} */ (false), reason: "PROMOTION_FAILED" }), target: id };
    } finally {
      try { this.record.releaseLease(id, who); } catch { /* record-core never throws here */ }
    }
  }

  /* R44: a text prepared as the member's own notes is not the group's act: never approved or recorded as sent. */
  /** @param {DraftHeld} d @returns {(FilingsRefusal & { filing: string, voice: string }) | null} */
  static #notTheGroups(d) {
    const marks = /** @type {MarksColumn | null} its own column (R2) */ (parse(d.marks)) || {};
    /* DEC-49 REGION is-not-the-groups-act */
    if (marks.voice === "self")
      return { ok: /** @type {false} */ (false), reason: "NOT_THE_GROUPS_ACT", filing: d.filing_id, voice: "self",
               detail: localize("filings.index.prepared_as_yourself_your_own_notes", "prepared as yourself: your own notes are never approved, stamped or recorded as the team's act") };
    /* END DEC-49 REGION is-not-the-groups-act */
    return null;
  }

  /* R44, R52 (T46): whose act a text is, in `words.json`'s words read by key: the voice's name (`voice.group`,
     `voice.self`) and what it means (`voice.group.means`; `voice.self.means`, in place of T45's `filings.voice.self`),
     answered for a text whose voice the member stated; none for a text stating none. */
  /** @param {unknown} voice the voice the member stated */
  static #voiceSays(voice) {
    if (voice !== "group" && voice !== "self") return {};
    return { voice_says: { key: `voice.${voice}.means`, text: keyed(`voice.${voice}.means`),
                           voice: { key: `voice.${voice}`, text: keyed(`voice.${voice}`) } } };
  }

  /* R40, R37: whether a text is a request for comment: an action of the product kind `request_for_comment`, or a
     documenting version for the violating party. */
  /** @param {ActionSeen} a @param {{ readonly audience: unknown }} marks @param {unknown} purpose @returns {boolean} */
  static #isRfc(a, marks, purpose) {
    return a.kind === "request_for_comment" || (purpose === "document_infraction" && marks.audience === "violating_party");
  }

  /* R46: a press action's review-copy line (actions R79's terms, as its read answers them), or null for an action that
     is not a press action. */
  /** @param {ActionSeen} a @returns {ReviewCopyLine | null} */
  static #reviewCopy(a) {
    const press = isObj(a.counterparty) && unstated(a.counterparty).kind === "press";
    if (!press) return null;
    const t = a.press_terms;
    const embargo = t && str(t.embargo_until), release = t && str(t.release_at);
    if (!embargo && !release) return { embargo_until: null, release_at: null, key: "filings.review_copy.no_embargo", text: keyed("filings.review_copy.no_embargo") };
    return { embargo_until: embargo, release_at: release, key: "filings.review_copy.terms",
             text: keyed("filings.review_copy.terms", { embargo: embargo ?? word("filings.time_stated"), release: release ?? word("filings.time_stated") }) };
  }

  /* R6: what a draft read, so its staleness is stated by name. */
  /** @param {ActionSeen} a @param {DetHeld | null} det the determination it rests on @param {{ readonly tier: unknown }} gov
   *  its governing tier */
  #basisOf(a, det, gov) {
    return { tier: gov.tier, counterparty: a.counterparty ?? null, determination: det ? det.id : null,
             project: det ? det.project : null,
             governing_laws: a.governing_laws && a.governing_laws.state === "stated" ? a.governing_laws.laws ?? [] : null,
             ...(a.premise_override ? { premise_override: a.premise_override } : {}) };
  }

  /* R6: what changed since the draft, by name; [] when nothing did. Read as the plane reads it, so a change the
     approving member cannot see is still named. */
  /** @param {DraftHeld} draft @returns {string[]} what changed, by name */
  #staleness(draft) {
    const was = /** @type {BasisColumn | null} its own column (R2) */ (parse(draft.basis)) || {};
    const a = this.#action(draft.action_id, MACHINE_READER);
    if (!a) return [word("filings.action_longer_held")];
    const changed = [];
    const gov = this.governingTier(a);
    if (gov.tier !== was.tier) changed.push(word("filings.governing_tier", { tier: was.tier, tier_2: gov.tier }));
    if (json(a.counterparty ?? null) !== json(was.counterparty ?? null)) changed.push(localize("filings.index.the_counterparty", "the counterparty"));
    const then = was.determination ? this.#det(was.determination, MACHINE_READER) : null;
    const now = this.#restsOn(a, MACHINE_READER).det;
    if (was.determination && (!then || !then.live))
      changed.push(word("filings.determination_superseded", { determination: was.determination,
                                                              then: then && then.superseded_by ? localize("filings.index.by_who", " by {who}", { who: then.superseded_by }) : "" }));
    else if ((now ? now.id : null) !== (was.determination ?? null)) changed.push(word("filings.the_determination_the_action_rests"));
    const laws = a.governing_laws && a.governing_laws.state === "stated" ? a.governing_laws.laws ?? [] : null;
    if (json(laws) !== json(was.governing_laws ?? null)) changed.push(word("filings.governing_laws"));
    return changed;
  }

  /* A draft the viewer may see (through its action and the project it draws on), or null (R6, R7, R19; K316). A
     communication (R23) is a draft of the same id space, `form` telling them apart. */
  /** @param {unknown} id the draft @param {unknown} viewer @returns {DraftHeld | null} */
  #draft(id, viewer) {
    const f = str(id);
    const filing = f ? /** @type {DraftRow | null} */ (this.#one(`SELECT * FROM filing_drafts WHERE filing_id=?`, f)) : null;
    /** @type {DraftHeld | null} */
    const d = filing ? { ...filing, form: "filing" }
      : f ? ((/** @param {CommunicationRow | null} c @returns {DraftHeld | null} */ (c) => (c ? { ...c, form: "communication" } : null))(/** @type {CommunicationRow | null} */ (this.#one(`SELECT * FROM communication_drafts WHERE filing_id=?`, f))))
      : null;
    return d && this.#action(d.action_id, viewer) && this.#sees(parse(d.basis), viewer) ? d : null;
  }

  /* R6: a draft is approved at most once; asked before the approval and again as it is written, since computing the
     in-band quartet yields (R22). */
  /** @param {string} id the draft @returns {(FilingsRefusal & { filing: string, approved_by: string, at: string }) | null} */
  #alreadyApproved(id) {
    /** @type {{ approved_by: string, at: string } | null} */
    const held = this.#one(`SELECT approved_by, at FROM filing_approvals WHERE filing_id=?`, id);
    /* DEC-49 REGION is-already-approved */
    if (held) return { ok: /** @type {false} */ (false), reason: "ALREADY_APPROVED", filing: id, approved_by: held.approved_by, at: held.at,
                       detail: localize("filings.index.a_draft_is_approved_at_most", "a draft is approved at most once; prepare a new draft to approve another text") };
    /* END DEC-49 REGION is-already-approved */
    return null;
  }

  /* ---------------------------------------------------------------- R6: filingApprove */

  /* R34, R43: the approved text without what this module printed first on the draft (a disclosure, an advisory, the
     not-written-for statement, a review copy's line), each removed only where it still opens the text as printed. */
  /** @param {string} body the approved text @param {unknown[] | undefined} printed what was printed first
   *  @returns {string} */
  static #content(body, printed) {
    let t = body;
    for (const p of Array.isArray(printed) ? printed : []) {
      if (typeof p === "string" && p && t.startsWith(p)) t = t.slice(p.length).replace(/^\n+/, "");
    }
    return t;
  }

  /** R6, R22, R24, R34, R36, R38, R40, R43, R44, R46: a member approves the draft's text or an edited text, at most once;
   *  the approved text is the member's. Its check is run again on the approved text: an assertion pointed out is
   *  resolved (`resolutions`), a contradicted sentence released by name with a reason (`release`), an own-benefit ask
   *  rewritten, a request for comment keeps its quoting sentence. The approved bytes carry R24's disclosure first where
   *  the draft did, and the in-band quartet with the group's public fields (R22), a press review copy's times in its
   *  subject (R46). A `breach_claim` resolution makes the action a breach action (R43).
   *  @param {{ filing?: unknown, text?: unknown, release?: unknown, resolutions?: unknown, textcheck?: unknown,
   *    author?: unknown, viewer?: unknown }} [args] the draft, the approved text (absent: the draft's), the contradicted
   *  sentences released and the assertions resolved, the assistant's sentences, the approving member and the reader */
  async filingApprove({ filing = null, text = undefined, release = null, resolutions = null, textcheck = null, author = null,
                        viewer = null } = {}) {
    const who = str(author);
    /* DEC-49 REGION is-filing-approve */
    if (!who || isMachineIdentity(who))
      return { ok: /** @type {false} */ (false), reason: "MACHINE_CANNOT_APPROVE",
               detail: who ? localize("filings.index.who_is_a_machine_identity_a_machine", "'{who}' is a machine identity: a machine prepares, and a member approves", { who: who.slice(0, 60) })
                           : localize("filings.index.no_member_is_named_as_the_one", "no member is named as the one approving") };
    const d = this.#draft(filing, viewer);
    if (!d) return this.#noFiling(filing);
    const bar = this.#joinedBar(this.#draftProject(d), who, "filingapprove");
    if (bar) return bar;
    const self = Filings.#notTheGroups(d);
    if (self) return self;
    const held = this.#alreadyApproved(d.filing_id);
    if (held) return held;
    const changed = this.#staleness(d);
    if (changed.length)
      return { ok: /** @type {false} */ (false), reason: "FILING_STALE", filing: d.filing_id, changed,
               detail: localize("filings.index.since_the_draft_was_prepared_changed", "since the draft was prepared: {changed} changed. Prepare it again.", { changed: changed.join("; ") }) };
    const body = /** @type {string} the text handed in, refused below unless a text (`#unwritable`; R2, its own item's argument) */ (
      text === undefined || text === null ? d.text : text);
    if (typeof body === "string" && UNFILLED_RE.test(body))
      return { ok: /** @type {false} */ (false), reason: "STILL_UNFILLED", filing: d.filing_id, unfilled: [...body.matchAll(/\[UNFILLED: ([^\]\n]*)\]/g)].map((m) => m[1]),
               detail: localize("filings.index.the_text_still_holds_a_blank", "the text still holds a blank the record could not fill; a member writes it in first") };
    const unwritable = Filings.#unwritable(body, { filing: d.filing_id });
    if (unwritable) return unwritable;
    /* END DEC-49 REGION is-filing-approve */
    /* T45: the check of the approved text (R34, R38, R39, R43, R48), the marks stated at preparation, and the
       assistant's sentences handed in now (or those handed in at preparation) */
    const marks = /** @type {MarksColumn | null} its own column (R2) */ (parse(d.marks)) || {};
    const tc = textcheck != null ? Filings.#marks({ textcheck }) : { ok: /** @type {true} */ (true), textcheck: marks.textcheck ?? null };
    if (!tc.ok) return tc;
    /* the action `#draft` read for this viewer, read again: held as it is, since only the run-time context, not a check
       here, tells it is not null */
    const a = unstated(this.#action(d.action_id, viewer));
    const { det } = this.#restsOn(a, viewer);
    const v = this.#view();
    const fromFacts = (Array.isArray(marks.from) ? marks.from : []).map((/** @type {unknown} */ id) => this.#findingRead(id, viewer)).filter(Boolean);
    const matters = this.#matterFacts(a, det, viewer).facts;
    const content = Filings.#content(body, marks.printed);
    const checked = this.#outward(content, { a, facts: [...matters, ...fromFacts], det, view: v.view,
      marks: { voice: marks.voice ?? null, audience: marks.audience ?? null, language: marks.language ?? null,
               own_doing: Array.isArray(marks.own_doing) ? marks.own_doing : [], names_pending: marks.names_pending === true },
      textcheck: tc.textcheck, purpose: unstated(d).purpose ?? null, form: d.form, viewer });
    const gate = unstated(this.#outwardRefusal(checked, { filing: d.filing_id, release, resolutions, rfc: marks.rfc === true, body }));
    if (gate.refusal) return gate.refusal;
    const at = this.#when();
    if (gate.breach && !a.breach) {
      const r = this.#breachRevision(a.id, who, viewer, at);
      if (!r.ok) return r;
    }
    const sha = sha256HexSync(body);
    const face = d.disclosure && !body.startsWith(d.disclosure) ? `${d.disclosure}\n\n${body}` : body;
    const review = isObj(marks.review_copy) ? marks.review_copy : null;
    /* R61: the stamp's team fields are read now, at approval, with the matter's stake (R60) beside the team's */
    const project = str(a.project) || (/** @type {BasisColumn | null} its own column (R2) */ (parse(d.basis)) || {}).project || null;
    const { bytes, inband } = await this.#stamped(face, {
      what: `the approved ${d.form === "communication" ? "communication" : "filing"} ${d.filing_id}`, date: at, author: who,
      project: (/** @type {BasisColumn | null} its own column (R2) */ (parse(d.basis)) || {}).project ?? null, review, stake: { project, matter: this.#matterStake(a, project) } });
    const again = this.#alreadyApproved(d.filing_id);
    if (again) return again;
    const record = { check: checked, released: gate.released, resolutions: gate.resolutions, breach_claim: gate.breach };
    this.sql.exec(`INSERT INTO filing_approvals (filing_id, action_id, text, sha, approved_by, at, inband, outward, body_sha)
                   VALUES (?,?,?,?,?,?,?,?,?)`, d.filing_id, d.action_id, body, sha, who, at, json(inband), json(record), sha);
    return { ok: /** @type {true} */ (true), filing: d.filing_id, action: d.action_id, form: d.form, approved_by: who, at, sha, body_sha: sha,
             edited: body !== d.text, bytes, inband, disclosure: d.disclosure ?? null,
             check: checked, released: gate.released, resolutions: gate.resolutions, ...(gate.breach ? { breach_claim: true } : {}),
             ...(checked.no_list ? { no_list: checked.no_list } : {}),
             says: word("filings.says.approved_member_named") };
  }

  /* ---------------------------------------------------------------- R59: filingRead */

  /** R59 (T48; N1034, K3145): one prepared draft or communication as it was stored, so a reload between preparing and
   *  approving loses nothing: its text, blanks with their sources, unfilled blanks with why, the member's own fills
   *  (R55, each labelled the member's), template (R29), exhibits and venue standard (R25), advisory and offers (R4, R58),
   *  notices, label (R5) and action, beside its approval (R6), second approval (R42) and sending (R7) when recorded. Nothing is filled again from the
   *  record and nothing is written; a draft that is absent, or whose action or basis the viewer may not see (R13, R27),
   *  is `NO_SUCH_FILING`, one answer.
   *  @param {{ filing?: unknown, viewer?: unknown }} [args] the draft and the reader */
  filingRead({ filing = null, viewer = null } = {}) {
    const d = this.#draft(filing, viewer);
    if (!d) return this.#noFiling(filing);
    const comm = d.form === "communication";
    const marks = /** @type {MarksColumn | null} its own column (R2) */ (parse(d.marks)) || {};
    const { notices = [], ...checked } = /** @type {OutwardColumn | null} its own column (R2) */ (parse(d.outward)) || {};
    const blanks = comm ? (Array.isArray(marks.blanks) ? marks.blanks : []) : /** @type {unknown[] | null} its own column (R2) */ (parse(d.blanks)) || [];
    const own = (/** @type {unknown} */ b) => isObjUnshaped(b) && isObj(unstated(b).label) && unstated(b).label.kind === "member_fill";
    /** @type {{ approved_by: string, at: string, sha: string, text: string } | null} */
    const ap = this.#one(`SELECT approved_by, at, sha, text FROM filing_approvals WHERE filing_id=?`, d.filing_id);
    /** @type {{ approved_by: string, at: string } | null} */
    const second = this.#one(`SELECT approved_by, at FROM filing_second_approvals WHERE filing_id=?`, d.filing_id);
    /** @type {{ ord: number | null, sent_on: string, recorded_by: string, recorded_at: string, review_copy: string | null, reference: string | null } | null} */
    const sent = this.#one(`SELECT ord, sent_on, recorded_by, recorded_at, review_copy, reference FROM filing_sendings WHERE filing_id=?`, d.filing_id);
    const review = isObj(marks.review_copy) ? marks.review_copy : null;
    return {
      ok: /** @type {true} */ (true), id: d.filing_id, filing: d.filing_id, action: d.action_id, form: d.form,
      ...(comm ? { purpose: d.purpose } : { tier: d.tier, venue: parse(d.venue) }),
      text: d.text, blanks, unfilled: comm ? [] : (parse(d.unfilled) || []), fills: blanks.filter(own),
      template: comm ? null : parse(d.template),
      exhibits: comm ? [] : (parse(d.exhibits) ?? []), venue_standard: comm ? null : (parse(d.venue_standard) ?? null),
      ...(!comm && d.tier === 2 ? { advisory: d.advisory ?? null, offers: COUNSEL_OFFER } : {}),
      disclosure: d.disclosure ?? null, notices,
      outward: checked,
      marks: { voice: marks.voice ?? null, audience: marks.audience ?? null, language: marks.language ?? null,
               own_doing: Array.isArray(marks.own_doing) ? marks.own_doing : [], names_pending: marks.names_pending === true },
      ...(review ? { review_copy: review } : {}),
      ...Filings.#voiceSays(marks.voice ?? null),
      label: proposalLabel(d.preparer, comm ? "communication" : "filing_draft"), prepared_by: d.preparer, at: d.prepared_at,
      approval: ap ? { approved_by: ap.approved_by, at: ap.at, sha: ap.sha, text: ap.text } : null,
      second_approval: second ? { approved_by: second.approved_by, at: second.at, given: Filings.#secondGiven(second.approved_by, second.at) } : null,
      sending: sent ? { ord: sent.ord, sent_on: sent.sent_on, recorded_by: sent.recorded_by, at: sent.recorded_at, reference: sent.reference ?? null,
                        ...(sent.review_copy ? { review_copy: parse(sent.review_copy) } : {}) } : null,
      evidence: false,
      ...(ap ? {} : { says: DRAFT_SAYS }),
    };
  }

  /* ---------------------------------------------------------------- R7: filingRecordSent */

  /** R7: records the sending as one `sent` correspondence entry on the action (actions R15, R16), linked to the draft
   *  both ways. It moves no action state and writes no clock entry: `proposed` carries what a member may choose.
   *  @param {{ filing?: unknown, at?: unknown, medium?: unknown, artifactSha?: unknown, account?: unknown, reference?: unknown,
   *    author?: unknown, viewer?: unknown }} [args] the draft; the day it was sent, how, the capture's fingerprint and the
   *  account it was sent from, as actions' correspondence takes them; the venue's reference (R54); the member and the reader */
  filingRecordSent({ filing = null, at = null, medium = null, artifactSha = null, account = null, reference = null, author = null,
                     viewer = null } = {}) {
    const who = str(author);
    /* DEC-49 REGION is-filing-sent */
    if (!who || isMachineIdentity(who))
      return { ok: /** @type {false} */ (false), reason: "MACHINE_CANNOT_FILE",
               detail: who ? localize("filings.index.who_is_a_machine_identity_only_a", "'{who}' is a machine identity: only a member files and records it", { who: who.slice(0, 60) })
                           : localize("filings.index.no_member_is_named_as_the_one_who_sent", "no member is named as the one who sent it") };
    const d = this.#draft(filing, viewer);
    if (!d) return this.#noFiling(filing);
    const bar = this.#joinedBar(this.#draftProject(d), who, "filingsent");
    if (bar) return bar;
    const self = Filings.#notTheGroups(d);
    if (self) return self;
    if (!/** @type {HeldMark | null} */ (this.#one(`SELECT 1 AS x FROM filing_approvals WHERE filing_id=?`, d.filing_id)))
      return { ok: /** @type {false} */ (false), reason: "NOT_APPROVED", filing: d.filing_id, detail: localize("filings.index.a_member_approves_the_draft_before", "a member approves the draft before it is recorded as sent") };
    /** @type {{ ord: number | null, sent_on: string, recorded_by: string } | null} */
    const sent = this.#one(`SELECT ord, sent_on, recorded_by FROM filing_sendings WHERE filing_id=?`, d.filing_id);
    if (sent) return { ok: /** @type {false} */ (false), reason: "ALREADY_SENT", filing: d.filing_id, ord: sent.ord, at: sent.sent_on,
                       recorded_by: sent.recorded_by, detail: localize("filings.index.this_draft_is_already_recorded_as_sent", "this draft is already recorded as sent") };
    /* R42: where the project names this act as needing a second member's approval, it is sent only once one is recorded */
    const second = this.#secondNeeded(d, viewer);
    if (second.needed && !/** @type {HeldMark | null} */ (this.#one(`SELECT 1 AS x FROM filing_second_approvals WHERE filing_id=?`, d.filing_id)))
      return { ok: /** @type {false} */ (false), reason: "SECOND_APPROVAL_NEEDED", filing: d.filing_id, matched: second.matched,
               detail: localize("filings.index.your_project_asks_a_second_member", "your project asks a second member to approve this act (op=filingsecondapprove) before it is sent") };
    /* END DEC-49 REGION is-filing-sent */
    /* R54 (T47; DEC-209 (4)): the venue's own number for the sending (a portal's request number), as the member gives it:
       one line of 1 to 100 characters (code points), kept as written; asked before actions is written to */
    const ref = reference == null ? null : reference;
    /* DEC-49 REGION is-sent-reference-malformed */
    if (ref !== null && (typeof ref !== "string" || !ref.trim() || [...ref].length > SENT_REFERENCE_MAX || /[\r\n\u2028\u2029]/.test(ref)
                         || WELL_FORMED.test(ref)))
      return { ok: /** @type {false} */ (false), reason: "SENT_REFERENCE_MALFORMED", filing: d.filing_id, max: SENT_REFERENCE_MAX,
               detail: localize("filings.index.the_venues_reference_is_one_line", "the venue's reference is one line of 1 to {max} characters, as the venue gave it", { max: SENT_REFERENCE_MAX }) };
    /* END DEC-49 REGION is-sent-reference-malformed */
    if (!this.actions || typeof this.actions.actionCorrespond !== "function")
      return this.#noAction(d.action_id);
    const now = this.#when();
    /* R46: a press review copy recorded sent before its release time is recorded as the review copy, saying so */
    const review = isObj((/** @type {MarksColumn | null} its own column (R2) */ (parse(d.marks)) || {}).review_copy) ? unstated(parse(d.marks)).review_copy : null;
    const asReview = review && str(review.release_at) && String(at ?? "") < unstated(str(review.release_at))
      ? { review_copy: true, release_at: review.release_at, says: word("filings.says.recorded_review_copy", { release_at: review.release_at }) } : null;
    const out = this.record.transact(() => {
      const c = unstated(this.actions).actionCorrespond({ target: d.action_id, direction: "sent", at,
        ...(medium != null ? { medium } : {}), ...(artifactSha != null ? { artifactSha } : {}),
        ...(account != null ? { account } : {}), viewer, author: who });
      if (!c || c.ok === false) return c || this.#noAction(d.action_id);
      const ord = Number.isInteger(Number(c.ord)) ? Number(c.ord) : null;
      this.sql.exec(`INSERT INTO filing_sendings (filing_id, action_id, ord, sent_on, medium, artifact_sha, account,
                       recorded_by, recorded_at, review_copy, reference) VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
        d.filing_id, d.action_id, ord, String(at ?? ""), medium, artifactSha, account, who, now, asReview ? json(asReview) : null, ref);
      return { ok: /** @type {true} */ (true), ord, entry: c };
    });
    if (!out || out.ok === false) return out;
    return { ok: /** @type {true} */ (true), filing: d.filing_id, action: d.action_id, ord: out.ord, recorded_by: who, at: now,
             held_as: out.entry.held_as ?? (artifactSha ? "capture" : "testimony"),
             reference: ref, proposed: this.#proposed(d, who, viewer), ...(asReview ? { review_copy: asReview } : {}),
             says: word("filings.says.recorded_sent_member") };
  }

  /* R7: the next state a member may choose, and the clock entries action-clocks offers for the kind's deadlines that
     start at filing or receipt (its R2, moved from actions R32 by K617), each stored apart there, none written into the
     clock. */
  /** @param {DraftHeld} d the draft recorded sent @param {string} who the member @param {unknown} viewer */
  #proposed(d, who, viewer) {
    const a = this.#action(d.action_id, viewer);
    const state = a ? a.current_state : null;
    const next = state === "planned" ? "active" : state === "active" ? "awaiting_response" : null;
    const v = this.#view();
    const rules = v.view && Array.isArray(v.view.deadlines)
      ? v.view.deadlines.filter((/** @type {ViewDeadline} */ r) => a && r.applies_to === a.kind && (r.starts === "filed" || r.starts === "received")) : [];
    const clocks = rules.map((/** @type {ViewDeadline} */ r) => {
      const c = this.actionClocks;
      const p = c && typeof c.clockPropose === "function"
        ? this.#call(() => c.clockPropose({ target: d.action_id, rule: r.rule, proposer: who, viewer })) : null;
      return { rule: r.rule, starts: r.starts, citation: r.citation ?? null,
               offered: p ?? { ok: /** @type {false} */ (false), reason: "UNAVAILABLE", detail: localize("filings.index.no_module_offers_a_clock_entry", "no module offers a clock entry") } };
    });
    return {
      next_state: next
        ? { to: next, from: state, says: word("filings.says.member_move_action", { state, next }) }
        : { to: null, from: state, says: word("filings.says.next_state_follows") },
      clocks,
      clocks_says: clocks.length ? word("filings.clock_entries_offered") : word("filings.profile_gives_kind_deadline"),
    };
  }

  /* ---------------------------------------------------------------- T45: R36, R41, R42, R47 */

  /* R42: whether the action's project names this act as needing a second member's approval
     (`project-roster.secondApprovalNeeded`, its R24): by the action's kind, the draft's governing tier, and whether it
     is public (a text for the public or broadly, or the group's own comment or testimony). With no project or no module
     answering, one approval sends. `read` is the action as the plane reads it, when the caller has read it already
     (R50: `filingsFor` reads it once for every draft it lists). */
  /** @param {DraftHeld | DraftListed & { action_id: string }} d the draft, or a draft as `filingsFor` lists it
   *  @param {unknown} viewer @param {ActionSeen | null} [read] the action as the plane reads it, read already
   *  @returns {{ needed: boolean, matched: readonly unknown[] }} */
  #secondNeeded(d, viewer, read = undefined) {
    const roster = this.projectRoster;
    const a = read !== undefined ? read : this.#action(d.action_id, MACHINE_READER);
    const project = (a && a.project) || (/** @type {BasisColumn | null} its own column (R2) */ (parse(d.basis)) || {}).project || null;
    if (!a || !project || !roster || typeof roster.secondApprovalNeeded !== "function") return { needed: false, matched: [] };
    const marks = /** @type {MarksColumn | null} its own column (R2) */ (parse(d.marks)) || {};
    const tier = Number.isInteger(unstated(d).tier) ? unstated(d).tier : this.governingTier(a).tier;
    const r = unstated(this.#call(() => roster.secondApprovalNeeded({ projectId: project, kind: a.kind, tier,
      public: ["public", "broad"].includes(unstated(marks.audience)) || marks.voice === "group" })));
    return isObj(r) && r.needed === true ? { needed: true, matched: Array.isArray(r.matched) ? r.matched : [] } : { needed: false, matched: [] };
  }

  /** R42: a second member's approval of an approved draft, by a member other than the approver; at most one.
   *  @param {{ filing?: unknown, author?: unknown, viewer?: unknown }} [args] the draft, the second member and the reader */
  filingSecondApprove({ filing = null, author = null, viewer = null } = {}) {
    const who = str(author);
    /* DEC-49 REGION is-second-approve */
    if (!who || isMachineIdentity(who))
      return { ok: /** @type {false} */ (false), reason: "MACHINE_CANNOT_APPROVE",
               detail: who ? localize("filings.index.who_is_a_machine_identity_a_member", "'{who}' is a machine identity: a member approves", { who: who.slice(0, 60) }) : localize("filings.index.no_member_is_named_as_the_one", "no member is named as the one approving") };
    const d = this.#draft(filing, viewer);
    if (!d) return this.#noFiling(filing);
    const bar = this.#joinedBar(this.#draftProject(d), who, "filingsecondapprove");
    if (bar) return bar;
    /** @type {{ approved_by: string } | null} */
    const ap = this.#one(`SELECT approved_by FROM filing_approvals WHERE filing_id=?`, d.filing_id);
    if (!ap) return { ok: /** @type {false} */ (false), reason: "NOT_APPROVED", filing: d.filing_id, detail: localize("filings.index.a_member_approves_the_draft_before_a_second", "a member approves the draft before a second member does") };
    if (ap.approved_by === who)
      return { ok: /** @type {false} */ (false), reason: "SAME_APPROVER", filing: d.filing_id, approved_by: who,
               detail: localize("filings.index.the_second_approval_is_made_by", "the second approval is made by a member other than the one who approved the text") };
    /* END DEC-49 REGION is-second-approve */
    /** @type {{ approved_by: string, at: string } | null} */
    const held = this.#one(`SELECT approved_by, at FROM filing_second_approvals WHERE filing_id=?`, d.filing_id);
    if (held) return { ok: /** @type {false} */ (false), reason: "ALREADY_APPROVED", filing: d.filing_id, approved_by: held.approved_by, at: held.at,
                       detail: localize("filings.index.a_second_member_has_already_approved_this", "a second member has already approved this draft, and that approval stands") };
    const at = this.#when();
    this.sql.exec(`INSERT INTO filing_second_approvals (filing_id, action_id, approved_by, at) VALUES (?,?,?,?)`, d.filing_id, d.action_id, who, at);
    return { ok: /** @type {true} */ (true), filing: d.filing_id, action: d.action_id, second_approved_by: who, at, approved_by: ap.approved_by,
             given: Filings.#secondGiven(who, at),
             says: word("filings.says.approved_second_time") };
  }

  /* R42, R52 (T46): the sentence a recorded second approval answers, `words.json`'s `filings.secondapproval.given` read by
     key, `{member}` and `{date}` (the day of its instant) filled from the record. */
  /** @param {string} member the second member @param {string | null} at the instant, if recorded
   *  @returns {{ key: string, text: string }} */
  static #secondGiven(member, at) {
    return { key: "filings.secondapproval.given",
             text: keyed("filings.secondapproval.given", { member, date: String(at ?? "").slice(0, 10) || word("filings.date_stated") }) };
  }

  /** R36: a member records that a partner organisation approved the same text in its own copy, by its own act:
   *  `body_sha` the approved text's fingerprint (SHA-256 over the text without the per-group fields, R22).
   *  @param {{ filing?: unknown, organisation?: unknown, body_sha?: unknown, account?: unknown, author?: unknown,
   *    viewer?: unknown }} [args] the draft, the partner, the fingerprint of its text, how its act is known, the member
   *  recording it and the reader */
  jointSignatory({ filing = null, organisation = null, body_sha = null, account = null, author = null, viewer = null } = {}) {
    const who = str(author);
    /* DEC-49 REGION is-joint-signatory */
    if (!who || isMachineIdentity(who))
      return { ok: /** @type {false} */ (false), reason: "MACHINE_CANNOT_APPROVE",
               detail: who ? localize("filings.index.who_is_a_machine_identity_a_member_records", "'{who}' is a machine identity: a member records a partner's signature", { who: who.slice(0, 60) }) : localize("filings.index.no_member_is_named", "no member is named") };
    const d = this.#draft(filing, viewer);
    if (!d) return this.#noFiling(filing);
    const bar = this.#joinedBar(this.#draftProject(d), who, "jointsignatory");
    if (bar) return bar;
    /** @type {{ sha: string, body_sha: string | null } | null} */
    const ap = this.#one(`SELECT sha, body_sha FROM filing_approvals WHERE filing_id=?`, d.filing_id);
    if (!ap) return { ok: /** @type {false} */ (false), reason: "NOT_APPROVED", filing: d.filing_id, detail: localize("filings.index.a_joint_text_is_approved_here_before", "a joint text is approved here before a partner's signature is recorded") };
    const a = this.#action(d.action_id, viewer);
    const org = str(organisation);
    const partner = a && org ? a.partners.find((p) => str(p.organisation) === org) : null;
    if (!partner)
      return { ok: /** @type {false} */ (false), reason: "NOT_A_PARTNER", filing: d.filing_id, organisation: org,
               partners: a ? a.partners.map((p) => p.organisation) : [], detail: localize("filings.index.the_organisation_is_not_among_the_actions", "the organisation is not among the action's partners") };
    const fp = ap.body_sha || ap.sha;
    if (str(body_sha) !== fp)
      return { ok: /** @type {false} */ (false), reason: "JOINT_FINGERPRINT_MISMATCH", filing: d.filing_id, organisation: org, body_sha: fp,
               detail: localize("filings.index.the_partners_text_has_another_fingerprint", "the partner's text has another fingerprint: the same text was not approved") };
    /* END DEC-49 REGION is-joint-signatory */
    const how = typeof account === "string" ? account.trim() : "";
    if (!how || how.length > ACCOUNT_MAX || /[\r\n]/.test(how))
      return { ok: /** @type {false} */ (false), reason: "FILING_MARK_REFUSED", field: "account", detail: localize("filings.index.say_how_the_partners_act_is_known", "say how the partner's act is known, on one line of at most {max} characters", { max: ACCOUNT_MAX }) };
    if (/** @type {HeldMark | null} */ (this.#one(`SELECT 1 AS x FROM joint_signatories WHERE filing_id=? AND organisation=?`, d.filing_id, org)))
      return { ok: /** @type {false} */ (false), reason: "ALREADY_APPROVED", filing: d.filing_id, organisation: org, detail: localize("filings.index.this_partners_signature_is_already_recorded", "this partner's signature is already recorded") };
    const at = this.#when();
    this.sql.exec(`INSERT INTO joint_signatories (filing_id, action_id, organisation, role, body_sha, account, recorded_by, at)
                   VALUES (?,?,?,?,?,?,?,?)`, d.filing_id, d.action_id, org, str(partner.role), fp, how, who, at);
    return { ok: /** @type {true} */ (true), filing: d.filing_id, action: d.action_id, organisation: org, role: str(partner.role), body_sha: fp, account: how,
             recorded_by: who, at, says: word("filings.says.partner_approved_text") };
  }

  /** R47 (Actions v0.2 rule 12): for a hold in place (`action-holds` R2, at an action, an entry or a project), a plain
   *  notice telling members what to keep outside Civicsmith: the place, the reason as stated, the date and what kinds
   *  of material to keep, assembled from the record and labelled as R5's drafts. It names no member as a recipient and
   *  records nothing of any member's compliance; a member sends it by their own hand and records it (`action-holds`
   *  R11). `HOLD_NOT_IN_PLACE` passed through.
   *  @param {{ place?: unknown, preparer?: unknown, viewer?: unknown }} [args] the hold's place (`{target, ord?}` or
   *  `{project}`), the stamped preparer and the reader */
  holdNoticePrepare({ place = null, preparer = null, viewer = null } = {}) {
    const who = str(preparer);
    /* DEC-49 REGION is-hold-notice-prepare */
    if (!who) return { ok: /** @type {false} */ (false), reason: "FILING_NO_PREPARER", detail: localize("filings.index.no_stamped_preparer_a_notice_names", "no stamped preparer: a notice names who prepared it") };
    /* END DEC-49 REGION is-hold-notice-prepare */
    const h = this.actionHolds;
    /* `place` is the caller's, read member by member once `isObj` has found an object (R2, its own item's argument) */
    const p = isObj(place) ? { ...(str(/** @type {JsonObject} */ (place).target) ? { target: str(/** @type {JsonObject} */ (place).target) } : {}),
                               ...(Number.isInteger(/** @type {JsonObject} */ (place).ord) ? { ord: /** @type {JsonObject} */ (place).ord } : {}),
                               ...(str(/** @type {JsonObject} */ (place).project) ? { project: str(/** @type {JsonObject} */ (place).project) } : {}) } : {};
    if (!h || typeof h.holdsOf !== "function")
      return { ...holdNotInPlace(p), why: word("filings.why.module_answers_holds") };
    const r = unstated(this.#call(() => h.holdsOf(unstated({ ...p, viewer }))));
    if (!r || r.ok === false) return r || { ...holdNotInPlace(p), why: word("filings.why.hold_read") };
    /* K4557: the notice speaks for the team, so it is the project's: the place's own, else its target's (an action's) */
    const bar = this.#joinedBar(p.project || this.#bundleProject(unstated(p.target)), who, "holdnoticeprepare");
    if (bar) return bar;
    const list = Array.isArray(r.statements) ? r.statements : Array.isArray(r.holds) ? r.holds : Array.isArray(r.items) ? r.items : [];
    const latest = list.length ? list[list.length - 1] : null;
    if (!latest || latest.hold !== "in_place")
      return holdNotInPlace(p);
    const where = p.project ? localize("filings.index.the_project_p", "the project {project}", { project: p.project }) : Number.isInteger(p.ord) ? word("filings.entry_action", { ord: p.ord, target: p.target ?? word("filings.stated") }) : localize("filings.index.the_action_a", "the action {action}", { action: String(p.target) });
    const lines = [
      word("filings.litigation_hold_notice"),
      word("filings.hold_place", { where, at: latest.at ?? word("filings.date_record_state") }),
      word("filings.reason_stated", { reason: latest.reason ?? word("filings.reason_recorded") }),
      word("filings.keep_outside_civicsmith", { kinds: word("filings.documents_letters_emails") }),
    ];
    const sources = [{ part: localize("filings.index.the_place", "the place"), source: p.project || p.target }, { part: localize("filings.reason_date", "the reason and the date"), source: `hold:${p.project || p.target}${Number.isInteger(p.ord) ? `#${p.ord}` : ""}` }];
    const at = this.#when();
    const text = lines.join("\n");
    return this.record.transact(() => {
      const minted = this.record.allocId("HLN", at.slice(0, 4));
      /* record-core's answer is an id, or its `MintExhausted`, which alone carries `ok` (R62); a sequential prefix never exhausts. */
      if ("ok" in minted) return minted;
      const { id } = minted;
      this.sql.exec(`INSERT INTO filing_hold_notices (notice_id, action_id, place, text, sources, preparer, prepared_at) VALUES (?,?,?,?,?,?,?)`,
                    id, p.target ?? null, json(p), text, json(sources), who, at);
      return { ok: /** @type {true} */ (true), id, place: p, text, sources, label: proposalLabel(who, "communication"), prepared_by: who, at, evidence: false,
               says: word("filings.says.notice_prepared_record") };
    });
  }

  /** R62 (T50; N933, K3230; Action v0.2 rule 13; D28's guards inform and never block): what the preparation screen's
   *  question reads, `{higher_stakes, governing_tier, group_stake, matter_stake, project}`. `higher_stakes` is true when
   *  the governing tier (Terms) is 2 or 3, or is undetermined (never read as Tier 1); `group_stake` is `groupFields()`'s
   *  `stake`; `matter_stake` is R60's answer. It writes nothing and refuses, delays or changes nothing: no preparation,
   *  approval or sending depends on its answer. `NO_SUCH_ACTION` as R1.
   *  @param {{ action?: unknown, viewer?: unknown }} [args] the action and the reader */
  stakeAtPreparation({ action = null, viewer = null } = {}) {
    const a = this.#action(action, viewer);
    if (!a) return this.#noAction(action);
    const gov = this.governingTier(a);
    const p = this.publicRead;
    const g = p && typeof p.groupFields === "function" ? unstated(this.#call(() => p.groupFields())) : null;
    /* the project is the action's own record's, else the one of the determination it rests on (as R10 and R42 read it) */
    const project = str(a.project) || (this.#restsOn(a, viewer).det || {}).project || null;
    return { ok: /** @type {true} */ (true), action: a.id, higher_stakes: gov.tier !== 1, governing_tier: gov.tier,
             group_stake: isObj(g) ? g.stake ?? null : "undetermined", matter_stake: this.#matterStake(a, project), project: str(project) };
  }

  /** R41 (Actions v0.2 rule 11): templates are offered only after the act is chosen: the offered `file` versions
   *  (`filing-templates` R14, R25) for this action's kind at a governing tier of 1 or 2, latest first. It takes an
   *  action, never a kind alone, and lists no kind or template as a suggestion of what to do.
   *  @param {{ action?: unknown, viewer?: unknown }} [args] the action and the reader */
  templatesForAction({ action = null, viewer = null } = {}) {
    const a = this.#action(action, viewer);
    if (!a) return this.#noAction(action);
    const gov = this.governingTier(a);
    if (gov.tier !== 1 && gov.tier !== 2)
      return { ok: /** @type {true} */ (true), action: a.id, kind: a.kind, governing: gov, versions: [],
               says: gov.tier === 3 ? word("filings.says.governing_tier_file") : word("filings.says.governing_tier_undetermined") };
    const t = this.filingTemplates;
    /* R65 (T51; N858 D8; DEC-340): a kind whose venue is filed with a court is offered and lists no template (`filing-templates`
       R28); every other kind also answers the templates it holds that are not offered, with what each lacks (its R35) */
    const entry = (this.#view().view?.action_kinds || []).find((/** @type {ViewActionKind} */ k) => k.kind === a.kind) || null;
    const court = !!(entry && isObj(entry.venue) && entry.venue.how === "court");
    if (court)
      return { ok: /** @type {true} */ (true), action: a.id, kind: a.kind, governing: gov, versions: [], not_offered: [], court_petition: true,
               says: word("filings.says.file_templates_offered") };
    /* filing-templates states no kind for what `templatesFor` and `unofferedFor` take or answer: handed and read as before */
    const list = t && typeof t.templatesFor === "function" ? unstated(this.#call(() => t.templatesFor(unstated({ kind: a.kind, use: "file", viewer })))) : null;
    if (!list || list.ok === false)
      return { ok: /** @type {true} */ (true), action: a.id, kind: a.kind, governing: gov, versions: [], not_offered: [], court_petition: false, read: false,
               says: word("filings.says.group_templates_read") };
    const un = t && typeof t.unofferedFor === "function" ? unstated(this.#call(() => t.unofferedFor(unstated({ kind: a.kind, viewer })))) : null;
    const unRows = Array.isArray(un) ? un : isObj(un) && un.ok !== false && Array.isArray(un.templates) ? un.templates : null;
    const notOffered = (unRows || []).filter(isObj).map((/** @type {JsonObject} */ x) => ({ handle: x.handle ?? null, name: x.name ?? null,
                                                                  lacks: Array.isArray(x.lacks) ? x.lacks : [] }));
    const versions = list.templates.filter((/** @type {TemplateListed} */ x) => (x.use ?? "file") === "file")
      .flatMap((/** @type {TemplateListed} */ x) => (x.versions || []).map((y) => ({ template: x.id, name: x.name ?? null, origin: x.origin ?? null, profiles: x.profiles ?? null,
                                                       version: y.version ?? null, number: y.number ?? null, state: y.state ?? null,
                                                       approved_at: y.approved ? y.approved.at ?? null : y.approved_at ?? null,
                                                       ...(y.default ? { default: true } : {}) })))
      .sort((/** @type {TemplateOffered} */ p, /** @type {TemplateOffered} */ q) => String(q.approved_at ?? "").localeCompare(String(p.approved_at ?? "")) || Number(q.number ?? 0) - Number(p.number ?? 0));
    return { ok: /** @type {true} */ (true), action: a.id, kind: a.kind, governing: gov, versions, not_offered: notOffered, court_petition: false,
             ...(unRows === null ? { not_offered_read: false } : {}), ...(list.truncated ? { truncated: true } : {}),
             says: word("filings.says.file_templates_offered") };
  }

  /* ---------------------------------------------------------------- R64: the minutes beside the group's public comment */

  /** R64 (T51; N880 (U4); DEC-340, U366; K3935; `case-inputs` R19; `actions` R108): the source this module registers once
   *  with `case-inputs.registerMinutesComparisons`, for the signing view. For each action the viewer may see whose kind is
   *  `public_comment`, whose `advances` or `rests_on` legs name a bundle among `members` (as `action-replies` R3 derives
   *  it), and that holds a `received` entry with `minutes` (`actions` R108), one row `{meeting, date, minutes, filed,
   *  same}`: `minutes` the text of the entry's passage (`content`'s read of the extent), `filed` the approved text of the
   *  action's latest draft or communication recorded sent (R7), `same` true exactly when the two are equal after
   *  whitespace is folded (`case-inputs` R19). An action with no recorded sending or no minutes entry gives no row, and
   *  one whose passage the viewer may not see is left out as absent. It asks no reason, refuses nothing and writes
   *  nothing; it throws when it cannot read, so `case-inputs` answers `undetermined`.
   *  @param {{ case?: unknown, members?: unknown, viewer?: unknown }} [args] the case, its member bundles (ids, or
   *  `{bundle_id}`) and the reader
   *  @returns {import('../case-inputs/index.mjs').MinutesRow[]} */
  minutesComparisonsOn({ case: caseId = null, members = [], viewer = null } = {}) {
    void caseId;
    const ids = new Set((Array.isArray(members) ? members : [])
      .map((m) => (typeof m === "string" ? m : isObj(m) ? m.bundle_id : null)).filter((x) => typeof x === "string" && x));
    if (!ids.size) return [];
    const acts = this.actions;
    if (!acts || typeof acts.actionsFor !== "function")
      throw new Error(localize("filings.index.no_module_answers_the_actions_minutes", "no module answers the actions here, so the minutes cannot be compared"));
    const fold = (/** @type {string} */ t) => String(t).replace(/\s+/g, " ").trim();
    /** @type {import('../case-inputs/index.mjs').MinutesRow[]} */
    const out = [];
    let after = null;
    for (;;) {
      const page = acts.actionsFor({ kind: "public_comment", after, limit: FILINGS_FOR_MAX, viewer });
      if (!page || page.ok === false || !Array.isArray(page.items))
        throw new Error(localize("filings.index.the_public_comments_could_not_be_read", "the public comments could not be read"));
      for (const it of page.items) {
        const a = this.#action(isObjUnshaped(it) ? it.id : it, viewer);
        if (!a || !a.legs.some((l) => (!l.kind || ["rests_on", "advances"].includes(unstated(l.kind))) && ids.has(l.target))) continue;
        const entries = a.correspondence.map((e, i) => ({ ...e, ord: Number.isInteger(e.ord) ? e.ord : i }))
          .filter((e) => unstated(e).direction === "received" && isObj(unstated(e).minutes));
        const entry = entries.length ? entries.reduce((p, q) => (unstated(q.ord) >= unstated(p.ord) ? q : p)) : null;
        if (!entry) continue;
        /** @type {{ text: string } | null} */
        const sent = this.#one(`SELECT ap.text FROM filing_sendings s JOIN filing_approvals ap ON ap.filing_id=s.filing_id
                                 WHERE s.action_id=? ORDER BY COALESCE(s.ord, -1) DESC, s.recorded_at DESC, s.filing_id DESC LIMIT 1`, a.id);
        if (!sent) continue;
        const m = unstated(entry).minutes, p = isObj(m.passage) ? m.passage : {};
        const cid = str(p.content_id) || str(p.contentId);
        const c = this.content;
        const row = cid && c && typeof c.contentRow === "function" ? c.contentRow(cid) : null;
        if (row && str(row.bundle_id) && typeof c.sees === "function" && !c.sees(unstated(row.bundle_id), viewer)) continue;
        const text = row && typeof c.passageText === "function" ? c.passageText(cid) : null;
        if (typeof text !== "string")
          throw new Error(localize("filings.index.the_minutes_passage_could_not_be_read", "the passage of the minutes could not be read"));
        const meeting = str(m.meeting), date = str(m.date);
        if (!meeting || !date) continue;
        out.push({ meeting, date, minutes: text, filed: sent.text, same: fold(text) === fold(sent.text) });
      }
      if (!page.truncated || !page.cursor) break;
      after = page.cursor;
    }
    return out;
  }

  /* ---------------------------------------------------------------- R8–R12: the counsel packet */

  /* The kinds of the counsel packet's assembly (R8–R12), R13's lists and R15's block. A value another module answers is
     held as that module states it; where it states none, or its members are read without the run-time check that would
     tell a union's members apart, it is read through `unstated` (ARCH, "A conversion leaves unstated what a provider
     cannot yet take"). */
  /** R9, R25: a fact's grade: the pair and where it was read, or undetermined with why.
   *  @typedef {{ pair: unknown, source: string } | { state: string, why: string }} FactGrade */
  /** R9 (T45): a finding as `#fact` reads it: one a determination pins, or one `#findingRead` builds with its kind and
   *  grade. `basis` is conformance's per-finding basis, read member by member.
   *  @typedef {{ readonly id: string, readonly case?: unknown, readonly edition?: unknown,
   *    readonly version_sha?: string | null | undefined, readonly kind?: string | undefined, readonly basis?: unknown,
   *    readonly grade?: FactGrade | undefined }} FactSource */
  /** R9, R25: what cites a capture: a content id, a bundle, or the capture itself, with the source that cites it.
   *  @typedef {{ readonly content_id?: string | null | undefined, readonly target?: string | null | undefined,
   *    readonly capture_sha?: string | null | undefined, readonly source: string | null | undefined }} PacketCite */
  /** R9: a capture's attestations as `#attestations` answers them, undetermined with why where they cannot be read.
   *  @typedef {{ items: readonly { readonly kind?: unknown }[], undetermined?: unknown, note?: unknown }} PacketAttestations */
  /** R25: a capture's grade as `#grade` answers provenance's: the letter, null where none is determined.
   *  @typedef {{ grade: string | null, route?: unknown, determined: boolean, basis?: unknown, why?: unknown }} PacketGrade */
  /** R25: one accepted or contestable grade of the venue's standard. @typedef {{ grade: string, coattested?: boolean }} VenueGrade */
  /** R25: the venue's standard of evidence for a kind, or undetermined with why (`#venueStandard`).
   *  @typedef {{ state: "undetermined", why: string } | { state: "stated", standard: string, accepts: VenueGrade[],
   *    contestable: VenueGrade[], source: string }} VenueStandard */
  /** R10 (T45): a counsel matter's privilege marking and its warning on sharing outside.
   *  @typedef {{ key: string, text: string, warning: { key: string, text: string } }} PacketPrivileged */
  /** R33: one lane of the chronology as a packet's `sections` column holds it (its own column, R2), as `render` reads it.
   *  @typedef {{ readonly label?: unknown, readonly items?: readonly JsonObject[], readonly placed_nowhere?: readonly JsonObject[],
   *    readonly sources?: readonly { readonly source?: unknown, readonly error?: unknown, readonly items?: readonly JsonObject[] }[] }} LaneColumn */
  /** R9, R10, R33: one section of a packet as its `sections` column holds it (its own column, R2), as `render` reads it.
   *  @typedef {{ readonly title?: unknown, readonly marking: string, readonly privileged?: PacketPrivileged | null,
   *    readonly says?: string, readonly text?: unknown, readonly items?: readonly JsonObject[], readonly undated?: readonly JsonObject[],
   *    readonly lanes?: { readonly world?: LaneColumn, readonly ours?: LaneColumn } }} SectionColumn */
  /** R9: a packet's `sections` column decoded: each section by its name, the exhibits (R9, R25) with their items.
   *  @typedef {{ readonly [name: string]: SectionColumn } & { readonly exhibits?: SectionColumn & { readonly items: readonly JsonObject[] } }} SectionsColumn */
  /** conformance R3, R25: a determination's act as `#det` answers it, member by member.
   *  @typedef {ActRead & { readonly evidence?: unknown, readonly event?: unknown, readonly actor?: unknown }} DetAct */
  /** R8 (K252): a standard a determination names, read under `id`, with its outcome and comparison rows.
   *  @typedef {{ readonly id: string | null, readonly outcome?: unknown, readonly rows?: unknown }} DetStandard */
  /** R8, R9, R15: a determination as `#det` answers it, in the members read here: its act member by member, its
   *  findings as `#fact` reads them, its standards under `id`.
   *  @typedef {{ readonly id: string | null, readonly project: string | null, readonly act: DetAct,
   *    readonly findings: readonly FactSource[], readonly standards: readonly DetStandard[], readonly withheld: boolean,
   *    readonly live: boolean }} DetSeen */
  /** R9: a fact's citation as `#fact` lists it. @typedef {{ readonly target?: string | null, readonly content_id?: string | null, readonly edition?: unknown }} FactCite */
  /** R9: a fact as `#matterFacts` lists it, in the members read here.
   *  @typedef {{ readonly finding: string | null, readonly case?: unknown, readonly source: string,
   *    readonly subject_entity?: string | null, readonly citations: readonly FactCite[] }} PacketFact */
  /** R9, R33: an event of the chronology and the captures attesting it.
   *  @typedef {{ readonly event_id: string, readonly captures: readonly (string | null)[] }} ChronologyEvent */
  /** R8: a standard as `standards.standardRead` answers it, in the members `#heldBack` reads, each as it came.
   *  @typedef {{ readonly id?: unknown, readonly text?: unknown, readonly access?: unknown, readonly says?: unknown,
   *    readonly designation?: unknown, readonly edition?: unknown }} StandardHeld */
  /** R9 (T45): a challenged statement as the member names it, checked by `counselPacket`.
   *  @typedef {{ readonly statement: string, readonly findings: readonly string[] }} Challenged */
  /** R9: one section of the packet, its title, marking and items. @typedef {(title: string, items: readonly unknown[], extra?: object) => object} PacketSection */
  /** R8, R9 (T45): what `#assemble` is asked beside the action: the packet's purpose as the member gave it, its
   *  challenged statements and the privilege marking. @typedef {{ purpose?: unknown, challenged?: readonly Challenged[],
   *    privileged?: PacketPrivileged | null }} AssembleAsk */
  /** R8 (DEC-88): what `counselPacket` is handed, each member as the member gave it (R10 checks each).
   *  @typedef {{ action?: unknown, counsel?: unknown, template?: unknown, reason?: unknown, purpose?: unknown,
   *    challenged?: unknown, author?: unknown, viewer?: unknown }} CounselPacketArgs */
  /** R11: what `counselPacketRead` is handed. @typedef {{ id?: unknown, version?: unknown, viewer?: unknown }} CounselPacketReadArgs */
  /** R11, R22: what `counselPacketExport` is handed. @typedef {{ id?: unknown, version?: unknown, author?: unknown, viewer?: unknown }} CounselPacketExportArgs */
  /** R13: what `filingsFor` is handed. @typedef {{ action?: unknown, viewer?: unknown }} FilingsForArgs */
  /** R53: what `approvedUnsent` is handed: the reader's identity as the door stamped it, read as `membership` reads a
   *  viewer (absent or null sees nothing a project withholds). @typedef {{ viewer?: unknown }} ApprovedUnsentArgs */
  /** R53: one filing approved and not recorded sent; `project` the action's, else the one its draft drew on, else null.
   *  @typedef {{ filing: string, action: string, project: string | null, approved_by: string, approved_at: string }} ApprovedUnsentItem */
  /** R53: `approvedUnsent`'s answer: the items, oldest approval first, `truncated` where more are held than listed, and
   *  the sentence that says what the list is. It refuses nothing.
   *  @typedef {{ ok: true, items: ApprovedUnsentItem[], truncated: boolean, says: string }} ApprovedUnsentAnswer */
  /** R13 (T45): what `theoryPropose` is handed. @typedef {{ packet?: unknown, action?: unknown, theory?: unknown, remedy?: unknown,
   *    standards?: unknown, why?: unknown, proposer?: unknown, viewer?: unknown }} TheoryProposeArgs */
  /** R32: what `templateSave` is handed. @typedef {{ filing?: unknown, template?: unknown, project?: unknown, name?: unknown,
   *    kind?: unknown, use?: unknown, profiles?: unknown, notes?: unknown, author?: unknown, viewer?: unknown }} TemplateSaveArgs */
  /** R21: what `availableActions` is handed. @typedef {{ determination?: unknown, viewer?: unknown }} AvailableActionsArgs */
  /** R15: what `evidenceBlock` is handed. @typedef {{ caseId?: unknown, edition?: unknown, findings?: unknown }} EvidenceBlockArgs */
  /** R22, R46, R61: how `#stamped` names and stamps its bytes. @typedef {{ what: string, date: string | null, author: string | null,
   *    project: unknown, review?: ReviewCopyLine | null | undefined,
   *    stake?: GroupStake | null }} StampAsk */
  /** R61: the action's project and the matter's stake (R60). @typedef {{ readonly project: unknown, readonly matter: StakeShown | null }} GroupStake */
  /* R9's facts: the finding at its pinned bytes (record-core R60): its question, its conclusion and its citations, and
     the entity it concerns (its own `subject_entity`, R33's set). Only a finding `#det` kept is asked (R27: one withheld
     is no item). */
  /**
   * @param {FactSource} f the finding as a determination pins it, or as `#findingRead` builds it
   * @param {string | null | undefined} [live] its bytes, read by the caller; undefined reads them at `version_sha`
   */
  #fact(f, live = undefined) {
    const source = f.case ? `${f.id}@${f.case ?? "?"}/${f.edition ?? "?"}` : f.id;
    const text = live !== undefined ? live : f.version_sha ? this.#call(() => this.record.textAtSha(f.id, f.version_sha)) : null;
    /* T45 (R9, R34, R35): the kind of finding it is, as conformance's per-finding `basis` holds it (its R9, R31, R32):
       published, checked for publication and held, or accepted from another group; a finding a determination holds
       before T45 is published (conformance R2 admitted no other) */
    const kind = f.kind ?? (isObjUnshaped(f.basis) && ["checked_held", "accepted"].includes(unstated(f.basis).kind) ? unstated(f.basis).kind : "published");
    const base = { finding: f.id, case: f.case ?? null, edition: f.edition ?? null, version_sha: f.version_sha ?? null, kind,
                   ...(isObjUnshaped(f.basis) && unstated(f.basis).kind === "accepted" ? { accepted: { group: unstated(f.basis).group ?? null, edition_date: unstated(f.basis).edition_date ?? null,
                                                                                     accepted_at: unstated(f.basis).accepted_at ?? null } } : {}),
                   ...(f.grade ? { grade: f.grade } : {}), source };
    if (typeof text !== "string")
      return { ...base, claim: { state: "undetermined", why: word("filings.why.finding_published_bytes") }, citations: [] };
    let fm = null;
    try { fm = unstated(parseFrontmatter(text)).data; } catch { fm = null; }
    const m = /\n## Conclusion\s*\n([\s\S]*?)(?=\n## |\s*$)/.exec(text);
    const conclusion = m && m[1].trim() ? m[1].trim() : null;
    const legs = fm && Array.isArray(fm.basis) ? fm.basis.filter(isObj) : [];
    return { ...base, ...(str(fm && fm.subject_entity) ? { subject_entity: str(fm.subject_entity) } : {}),
             claim: { question: str(fm && fm.title), conclusion,
                      ...(conclusion ? {} : { conclusion_why: word("filings.published_finding_states") }) },
             citations: legs.map((l) => ({ target: str(l.target), ...(str(l.content_id) ? { content_id: str(l.content_id) } : {}),
                                           ...(l.target_edition != null ? { edition: l.target_edition } : {}),
                                           ...(str(l.role) ? { role: str(l.role) } : {}), source })) };
  }

  /* R9 (T45), R23, R34: one finding or inquiry as it stands, read only when `viewer` may see it (`content.sees`, its
     R37; null otherwise): at its latest published edition (case, edition, pinned bytes, the pair that edition froze) as
     `publication.publishedEditionsOf` answers it (its R37), or, never published, at its live bytes with the grade
     `strength.inquiryStrength` answers (its R6), its kind `unpublished`, or `checked_held` when a held check names it
     (case-check R3; K2858), read at the version that check pins. */
  /** @param {unknown} id the finding or inquiry @param {unknown} viewer who reads */
  #findingRead(id, viewer) {
    const c = this.content;
    const target = str(id);
    if (!target || !c || typeof c.sees !== "function" || this.#call(() => c.sees(target, viewer)) !== true) return null;
    const info = this.#call(() => this.record.bundleInfo(target));
    if (!info || info.type !== "inquiry") return null;
    const e = this.publication && typeof this.publication.publishedEditionsOf === "function"
      ? unstated(this.#call(() => this.publication.publishedEditionsOf({ finding: target }))) : null;
    const last = e && e.ok && e.items.length ? e.items[e.items.length - 1] : null;
    if (last)
      return this.#fact({ id: target, case: last.case, edition: last.edition, version_sha: last.version_sha, kind: "published",
                          grade: last.strength ? { pair: last.strength, source: `${target}@${last.case}/${last.edition}` }
                            : { state: "undetermined", why: word("filings.why.edition_states_frozen") } });
    /* checked for publication and held (case-check R3): read at the version the latest held check pins */
    const cc = this.caseCheck;
    const held = cc && typeof cc.heldFindingVersions === "function" ? this.#call(() => cc.heldFindingVersions({ finding: target })) : null;
    const h = held && held.ok !== false && Array.isArray(held.items) && held.items.length ? held.items[held.items.length - 1] : null;
    const f = unstated(this.#call(() => this.record.readFile(target, "bundle.md")));
    const s = this.strength && typeof this.strength.inquiryStrength === "function"
      ? this.#call(() => unstated(this.strength).inquiryStrength({ id: target, viewer })) : null;
    const grade = s && s.ok !== false && (s.capture || s.connection)
      ? { pair: { capture: s.capture ?? null, connection: s.connection ?? null }, source: `strength:${target}` }
      : { state: "undetermined", why: word("filings.why.finding_grade_read") };
    if (h) {
      const pinned = h.version_sha ? this.#call(() => this.record.textAtSha(target, h.version_sha)) : null;
      return { ...this.#fact({ id: target, kind: "checked_held", version_sha: h.version_sha ?? null, grade },
                             typeof pinned === "string" ? pinned : f && typeof f.text === "string" ? f.text : null),
               held: { case: h.case, edition: h.edition, check: h.check, checked_at: h.checked_at, source: `check:${h.check}` } };
    }
    return this.#fact({ id: target, kind: "unpublished", grade }, f && typeof f.text === "string" ? f.text : null);
  }

  /* R9 (T45; K2858): another group's finding a leg names, accepted by this group (`accepted-work.acceptedFinding`, its
     R2, as `viewer` may see it, with an acceptance in force), its kind `accepted`, its grade the pair the source edition
     publishes; null otherwise. */
  /** @param {unknown} ref the leg's target @param {unknown} edition the edition it names @param {unknown} viewer */
  #acceptedRead(ref, edition, viewer) {
    const w = this.acceptedWork;
    if (!str(ref) || !w || typeof w.acceptedFinding !== "function") return null;
    const r = unstated(this.#call(() => w.acceptedFinding({ ref: str(ref), edition, viewer })));
    if (!isObj(r) || r.absent || r.unreadable || !isObj(r.acceptance)) return null;
    return { finding: str(ref), case: r.case ?? null, edition: r.edition ?? edition ?? null, version_sha: null, kind: "accepted",
             accepted: { group: r.group ?? null, import: r.import ?? null, accepted_at: r.acceptance.at ?? null, accepted_by: r.acceptance.by ?? null },
             grade: r.pair ? { pair: r.pair, source: `accepted:${r.import ?? ref}` } : { state: "undetermined", why: word("filings.why.source_edition_states") },
             claim: { question: null, conclusion: str(r.result) || null }, citations: [], source: `accepted:${str(ref)}${r.edition != null ? `@${r.edition}` : ""}` };
  }

  /* R9 (T45; Actions D9, v0.2 rule 12): each matter the action rests on, its support as it stands: with a live
     determination, its findings (as R9 had them), each with its kind; with none, each inquiry an `action_basis` leg
     names (rests on or advances), with the findings its own legs name, each with its kind and grade, stated as not
     determined. What the viewer may not see is left out (R27). */
  /** @param {ActionSeen} a @param {DetSeen | null} det the live determination it rests on @param {unknown} viewer */
  #matterFacts(a, det, viewer) {
    if (det) return { facts: det.findings.map((f) => this.#fact(f)), determined: true };
    const facts = [];
    for (const l of a.legs) {
      if (l.kind && !["rests_on", "advances"].includes(unstated(l.kind))) continue;
      const inq = this.#findingRead(l.target, viewer);
      if (!inq) continue;
      facts.push({ ...inq, matter: inq.finding, determined: false, says: word("filings.says.determined_member_made") });
      for (const c of inq.citations || []) {
        const f = c.target && c.target !== inq.finding
          ? this.#findingRead(c.target, viewer) || this.#acceptedRead(c.target, c.edition ?? null, viewer) : null;
        if (f && !facts.some((x) => x.finding === f.finding))
          facts.push({ ...f, matter: inq.finding, determined: false, says: word("filings.says.finding_inquiry_holds") });
      }
    }
    return { facts, determined: false };
  }

  /* R9, R25: the captures a draft or packet rests on: each a fact's citation cites, each piece of evidence the act
     names, each artifact the action's correspondence holds and each capture attesting an event of R33's chronology
     (as `events.readEvent` answers it to the reader, its R26), with the source that cites it. */
  /** @param {ActionSeen} a @param {DetSeen | null} det @param {readonly PacketFact[]} facts
   *  @param {readonly ChronologyEvent[]} [events] @returns {PacketCite[]} */
  #citesOf(a, det, facts, events = []) {
    const cites = [];
    for (const f of facts) for (const c of f.citations || []) cites.push({ content_id: c.content_id, target: c.content_id ? null : c.target, source: f.source });
    const act = det ? det.act || {} : {};
    for (const cid of Array.isArray(act.evidence) ? act.evidence : []) cites.push({ content_id: str(cid), source: unstated(det).id });
    for (const [i, e] of a.correspondence.entries())
      if (str(e.artifact_sha)) cites.push({ capture_sha: str(e.artifact_sha), source: `${a.id}#${Number.isInteger(e.ord) ? e.ord : i}` });
    for (const ev of events) for (const sha of ev.captures) cites.push({ capture_sha: sha, source: ev.event_id });
    return cites;
  }

  /* R9's exhibits: each capture a fact or event cites, with its digest, locator, capture time and attestations; R25:
     its capture grade (provenance's `captureGrade`), whether it is co-attested, and how it reads against `standard`,
     the venue's (`#venueStandard`). */
  /** @param {readonly PacketCite[]} cites @param {VenueStandard} standard the venue's */
  #exhibits(cites, standard) {
    /** @type {Map<string, (string | null | undefined)[]>} each capture and the sources citing it */
    const byCapture = new Map();
    for (const c of cites) {
      let sha = str(c.capture_sha);
      if (!sha && str(c.content_id)) { const row = this.#call(() => this.content.contentRow(c.content_id)); sha = row ? str(row.capture_sha) : null; }
      if (!sha && str(c.target)) sha = str(this.#call(() => this.content.captureFor(unstated(c.target))));
      if (!sha) continue;
      if (!byCapture.has(sha)) byCapture.set(sha, []);
      unstated(byCapture.get(sha)).push(c.source);
    }
    return [...byCapture.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([sha, from]) => {
      /* provenance's `register` and `captured_locators` (its R48), read contracts joined here: their rows as record-core
         answers any row, read column by column */
      /** @type {Row | null} */
      const reg = this.#one(`SELECT bundle_id, path, registered FROM register WHERE capture_sha=?`, sha);
      /** @type {Row | null} */
      const loc = this.#one(`SELECT address, retrieval_locator, first_retrieved FROM captured_locators WHERE capture_sha=?
                              ORDER BY first_retrieved LIMIT 1`, sha);
      const attestations = this.#attestations(sha);
      const grade = this.#grade(sha);
      const co = Filings.#coattested(attestations);
      return { sha256: sha, cited_by: [...new Set(from)].sort(),
               locator: loc ? (loc.retrieval_locator || loc.address)
                 : reg ? `${reg.bundle_id}/${reg.path}` : null,
               ...(loc || reg ? {} : { locator_why: word("filings.record_holds_address") }),
               captured_at: loc ? loc.first_retrieved : reg ? reg.registered : null,
               home: reg ? reg.bundle_id : null,
               attestations, grade, ...co, venue: Filings.#venueReading(grade, co.coattested, standard) };
    });
  }

  /* R9: every attestation the record holds for one capture, as `attestation.attestationsOf` answers it (its R7), never
     read from the bundle document here; undetermined, with why, when no module answers it or its read fails. */
  /** @param {string} sha the capture @returns {PacketAttestations} */
  #attestations(sha) {
    const a = this.attestation;
    if (!a || typeof a.attestationsOf !== "function")
      return { items: [], undetermined: word("filings.module_answers_capture") };
    const att = this.#call(() => a.attestationsOf(sha));
    return att && att.ok ? { items: att.attestations, ...(att.undetermined ? { undetermined: att.undetermined } : {}), note: att.note }
      : { items: [], undetermined: word("filings.attestations_read") };
  }

  /* R25: the capture axis for one capture, as provenance answers it (its R24–R27, R51), never computed here. */
  /** @param {string} sha the capture @returns {PacketGrade} */
  #grade(sha) {
    const g = this.provenance && typeof this.provenance.captureGrade === "function" ? unstated(this.#call(() => this.provenance.captureGrade(sha))) : null;
    if (!isObjUnshaped(g)) return { grade: null, determined: false, why: word("filings.why.capture_grade_read") };
    return { grade: g.grade ?? null, route: g.route ?? null, determined: g.determined === true, basis: g.basis ?? null,
             ...(g.why ? { why: g.why } : {}) };
  }

  /* R25 (`jurisdictions` R39): a capture is co-attested when the record holds both its trusted timestamp (an RFC 3161
     token, or the daemon era's `timestamp`) and its co-archive; undetermined when its attestations cannot be read. */
  /** @param {PacketAttestations} att @returns {{ coattested: boolean | null, coattested_why?: string }} */
  static #coattested(att) {
    if (att.undetermined) return { coattested: null, coattested_why: word("filings.whether_attested_undetermined", { undetermined: att.undetermined }) };
    const kinds = new Set(att.items.map((x) => x && x.kind));
    const stamp = kinds.has("rfc3161") || kinds.has("timestamp"), archive = kinds.has("co_archive");
    return { coattested: stamp && archive,
             ...(stamp && archive ? {} : { coattested_why: word("filings.record_holds", {
               stamp: word(stamp ? "filings.trusted_timestamp_archive" : archive ? "filings.archive_trusted_timestamp" : "filings.neither_a_trusted_timestamp_nor") }) }) };
  }

  /* R25: the venue's standard of evidence for a kind (`jurisdictions` R39), or undetermined with why. */
  /** @param {ViewRead} v @param {string | null} kind the action's @returns {VenueStandard} */
  #venueStandard(v, kind) {
    /** @type {(why: string | null) => VenueStandard} */
    const none = (why) => ({ state: "undetermined", why: word("filings.why.venue_standard_undetermined", { why }) });
    if (!v.view) return none(v.why);
    if (v.conflicts.some((c) => c.at === `action_kinds[${kind}].evidence`)) return none(word("filings.active_profiles_give"));
    const entry = Array.isArray(v.view.action_kinds) ? v.view.action_kinds.find((k) => k.kind === kind) : null;
    if (!entry || !isObjUnshaped(entry.evidence)) return none(word("filings.profile_states_standard"));
    const ev = unstated(entry.evidence);
    const list = (/** @type {unknown} */ l) => (Array.isArray(l) ? l.filter(isObjUnshaped).map((x) => ({ grade: x.grade, ...(x.coattested ? { coattested: true } : {}) })) : []);
    return { state: "stated", standard: ev.standard, accepts: list(ev.accepts), contestable: list(ev.contestable),
             source: `profile:${ev.profile || entry.profile}/action_kinds/${kind}/evidence` };
  }

  /* R25: how one exhibit reads against the venue's standard. Never a refusal: `flagged` marks an exhibit below every
     grade the venue accepts, or at a grade the profile marks contestable, so counsel and members can prepare. */
  /** @param {PacketGrade} grade @param {boolean | null} coattested @param {VenueStandard} standard */
  static #venueReading(grade, coattested, standard) {
    if (standard.state !== "stated") return { state: "undetermined", flagged: false, why: standard.why };
    const letter = unstated(grade.grade);
    if (!BASIS_GRADES.includes(letter))
      return { state: "undetermined", flagged: false, why: word("filings.why.exhibit_capture_grade") };
    const rank = (/** @type {string} */ g) => BASIS_GRADES.indexOf(g);
    const co = (/** @type {VenueGrade} */ e) => (!e.coattested ? true : coattested === true ? true : coattested === null ? null : false);
    const contest = standard.contestable.find((e) => e.grade === letter && co(e) === true);
    if (contest) return { state: "contestable", flagged: true, at: contest,
                          says: word("filings.says.venue_admits_grade", { letter }) };
    const fits = standard.accepts.filter((e) => BASIS_GRADES.includes(e.grade) && rank(letter) <= rank(e.grade));
    if (fits.some((e) => co(e) === true)) return { state: "accepted", flagged: false, says: word("filings.says.within_grades_venue") };
    if (fits.some((e) => co(e) === null))
      return { state: "undetermined", flagged: false, why: word("filings.why.venue_accepts_grade") };
    return { state: "below", flagged: true,
             says: fits.length ? word("filings.says.venue_accepts_grade") : word("filings.says.below_grade_venue") };
  }

  /* R9's deadlines: every claim deadline of the view, its date from a recorded start event only. */
  /** @param {ViewRead} v @param {ActionSeen} a @param {DetSeen | null} det @param {unknown} viewer @param {boolean} [defence] */
  #deadlines(v, a, det, viewer, defence = false) {
    /* T45 (R9; jurisdictions R87 (c)): a deadline marked `defends: true` is a defence deadline, set out only in a defence
       packet's own section; every other deadline applying to `claim` is a claim deadline */
    const rules = v.view && Array.isArray(v.view.deadlines)
      ? v.view.deadlines.filter((r) => (defence ? r.defends === true : r.applies_to === "claim" && r.defends !== true)) : [];
    const entries = unstated(a.correspondence).map((/** @type {JsonObject} */ e, /** @type {number} */ i) => ({ ...e, ord: Number.isInteger(e.ord) ? e.ord : i }));
    const first = (/** @type {string} */ dir) => entries.filter((e) => e.direction === dir && realDate(String(e.at ?? "").slice(0, 10)))
      .sort((x, y) => (String(x.at) < String(y.at) ? -1 : String(x.at) > String(y.at) ? 1 : x.ord - y.ord))[0] || null;
    return rules.map((r) => {
      let start;
      const act = det ? det.act || {} : {};
      if (r.starts === "act")
        start = Filings.#actDay(act) ? { event: "act", date: Filings.#actDay(act), source: str(act.at) ? unstated(det).id : str(act.event) }
          : { event: "act", state: "undetermined", why: det ? word("filings.why.single_day_starts", { act: Filings.#actDayWhy(act) }) : word("filings.why.live_determination_states") };
      else if (r.starts === "received" || r.starts === "filed") {
        const e = first(r.starts === "received" ? "received" : "sent");
        start = e ? { event: r.starts, date: String(e.at).slice(0, 10), source: `${a.id}#${e.ord}` }
          : { event: r.starts, state: "undetermined", why: word("filings.why.action_correspondence_holds", { starts: r.starts === "received" ? "received" : "sent" }) };
      } else start = { event: r.starts ?? null, state: "undetermined",
                       why: r.starts === "known" ? word("filings.why.record_holds_date") : word("filings.why.rule_names_start") };
      /* R30: counted as action-clocks R10 counts, on the entries for the action's office, each read through local-facts
         by action-clocks' own reader (its R12), this module holding no copy (N474) */
      const date = deadlineDate({ start: start.date ?? null, days: r.days, count: r.count, rule: r, view: v.view,
                                  counterparty: unstated(a.counterparty), kind: a.kind, factOf: factReader(this.localFacts, viewer) });
      return { rule: r.rule, days: r.days ?? null, count: r.count ?? null, starts: r.starts ?? null,
               ...(r.extension ? { extension: r.extension } : {}), citation: r.citation ?? null,
               basis: r.basis ?? null, profile: r.profile ?? null, source: `profile:${r.profile}/deadlines/${r.rule}`,
               start, date: date.state === "determined" ? { ...date, start_source: start.source } : date };
    });
  }

  /* R33 (EVENTS 2a; K1494): the chronology as `events.timeline` (its R28–R30) over the set of the determination's act
     event (conformance R25), the counterparty office entity (the action's addressee, actions R9, else the act's actor)
     and the entities the findings concern (each finding's `subject_entity`, from its published bytes), from the act's
     date (or, with none, the earliest `when` among them) to the packet's assembly. The world's lane ("what they did")
     and the registered sources' lane ("what we did") are kept apart, each in events' order, never interleaved; an item
     whose order is undetermined carries events' `order` with its bounds. An item placed nowhere has no `when` to fall
     within the dates, and events' dated read lists it apart all the same (its R29; N602), so one read answers both.
     Each item names its record source (R18). R27: an event of the set the reader may not see is left out, never stood in for, and the lane states
     `out_of_view: true`, read against the plane's own read. */
  /** @param {ActionSeen} a @param {DetSeen | null} det @param {readonly PacketFact[]} facts @param {unknown} viewer
   *  @param {string} at the packet's assembly @param {string} marking */
  #chronology(a, det, facts, viewer, at, marking) {
    const act = det ? det.act || {} : {};
    /** @type {{ id: string, is: string, source: unknown }[]} R33's set: each event or entity and why it is in it */
    const set = [];
    /** @type {(id: string | null | undefined, is: string, source: unknown) => void} */
    const add = (id, is, source) => { if (id && !set.some((x) => x.id === id)) set.push({ id, is, source }); };
    add(isObjUnshaped(act.event) ? str(unstated(act.event).event_id) || str(unstated(act.event).id) : str(act.event), word("filings.the_act_s_event"), det && det.id);
    const cp = isObj(a.counterparty) ? str(unstated(a.counterparty).entity_id) : null;
    const actor = isObjUnshaped(act.actor) ? str(unstated(act.actor).entity_id) : null;
    add(cp || actor, word("filings.counterparty_office"), cp ? a.id : det && det.id);
    for (const f of facts) add(f.subject_entity, word("filings.entity_finding_concerns"), f.source);
    const from = Filings.#actDay(act) || (isObjUnshaped(act.period) ? realDate(unstated(act.period).from) : null);
    const to = at.slice(0, 10);
    const base = { title: localize("filings.index.chronology", "Chronology"), marking, set, from, to,
                   ...(from ? {} : { from_says: word("filings.act_states_date") }) };
    const empty = (/** @type {string} */ says) => ({ ...base, lanes: { world: { label: LANE_WORDS.world, items: [], placed_nowhere: [], truncated: false },
                                                 ours: { label: LANE_WORDS.ours, sources: [] } }, events: [], says });
    if (!set.length)
      return empty(word("filings.record_names_act"));
    const t = this.events;
    if (!t || typeof t.timeline !== "function")
      return { ...empty(word("filings.module_answers_timeline")), unread: true };
    const ids = set.map((x) => x.id);
    const read = (who, o) => this.#call(() => t.timeline({ set: ids, limit: CHRONOLOGY_MAX, viewer: who, ...o }));
    const dated = read(viewer, { from, to });
    if (!dated || dated.ok === false || !dated.world)
      return { ...empty(word("filings.timeline_read_chronology", { dated: dated && dated.ok === false && dated.reason ? ` (${dated.reason})` : "" })),
               unread: true };
    const lane = (r) => [...(r.world.items || []), ...(r.world.placed_nowhere || [])];
    const seen = new Set(lane(dated).map((i) => i.event_id));
    const plane = read(MACHINE_READER, { from, to, lanes: ["world"] });
    const hidden = !plane || plane.ok === false || !plane.world || lane(plane).some((i) => !seen.has(i.event_id));
    const world = { label: LANE_WORDS.world,
                    items: (dated.world.items || []).map((i) => ({ ...i, source: i.event_id })),
                    placed_nowhere: (dated.world.placed_nowhere || []).map((i) => ({ ...i, placed_nowhere: true, source: i.event_id })),
                    truncated: !!dated.world.truncated,
                    ...(hidden ? { out_of_view: true } : {}) };
    if (world.truncated) world.says = word("filings.says.events_lane_lists", { chronology_max: CHRONOLOGY_MAX });
    const ours = { label: LANE_WORDS.ours, sources: (dated.ours && Array.isArray(dated.ours.sources) ? dated.ours.sources : []).map((s) => {
      /* events' lane is a source's items, or the error it threw (its `SourceLane`) */
      if ("error" in s && s.error) return { source: s.source, error: s.error, says: word("filings.says.source_read_acts") };
      const items = "items" in s ? s.items || [] : [];
      const truncated = "truncated" in s && !!s.truncated;
      return { source: s.source, items: items.map((x) => ({ ...x, source: `${s.source}:${x.ref}` })), truncated,
               ...(truncated ? { says: word("filings.says.acts_source_lists", { chronology_max: CHRONOLOGY_MAX }) } : {}) };
    }) };
    /* R9's exhibits: the captures attesting each event listed, as the reader may see them */
    const events = [...world.items, ...world.placed_nowhere].map((i) => {
      const r = typeof t.readEvent === "function" ? this.#call(() => t.readEvent({ eventId: i.event_id, viewer })) : null;
      const atts = r && r.ok !== false && "event" in r && r.event && Array.isArray(r.event.attestations) ? r.event.attestations : [];
      return { event_id: i.event_id, captures: [...new Set(atts.map((x) => str(x.capture_sha)).filter(Boolean))] };
    });
    return { ...base, lanes: { world, ours }, events,
             says: word("filings.says.world_events_group") };
  }

  /* R8 (T35, N653; K1739, K2019): a standard whose access, as `standards` holds it (its R41), is not `free` (for kind
     `standard`, an access it does not state included; a law kind stating none is free) is carried by its designation, edition, issuer, citation, adoption and access, and only the
     passages relied on: those the determination's comparison rows for it quote as what it requires (conformance's
     `requires`, with each of the row's content ids that is a passage of the standard's text) and those the findings'
     legs target among its text, each with its content id, quoted. Its other text content ids are not listed. A passage
     whose extent is the whole document is named but never quoted: quoting it would carry the whole text. */
  /** @param {StandardHeld} r the standard as read @param {DetStandard} s as the determination names it @param {DetAct} act
   *  @param {readonly PacketFact[]} facts @param {unknown} viewer */
  #heldBack(r, s, act, facts, viewer) {
    const textIds = new Set(Array.isArray(r.text) ? r.text.map(str).filter(Boolean) : []);
    const relied = new Map();
    const rely = (cid, by) => { if (!relied.has(cid)) relied.set(cid, []); relied.get(cid).push(by); };
    const requires = (Array.isArray(s.rows) ? s.rows : []).filter(isObj).map((row, i) => {
      const ids = [...new Set((Array.isArray(row.content) ? row.content : []).map(str).filter((c) => c && textIds.has(c)))];
      for (const c of ids) rely(c, { comparison_row: i, source: s.id });
      return { requires: str(row.requires), content_ids: ids, row: i, source: s.id };
    });
    for (const f of facts) for (const c of f.citations || [])
      if (str(c.content_id) && textIds.has(str(c.content_id))) rely(str(c.content_id), { finding_leg: c.target ?? null, source: f.source });
    const passages = [...relied.entries()].map(([cid, by]) => ({ content_id: cid, ...this.#quote(cid, viewer), relied_on_by: by }));
    const access = str(r.access) || "undetermined";
    const words = isObjUnshaped(r.says) && str(unstated(r.says).access);
    return {
      designation: str(r.designation), edition: str(r.edition),
      ...(str(r.edition) ? {} : { edition_says: word("filings.record_states_edition") }),
      adoption: this.#adoption(r.id ?? s.id, act, viewer), access,
      access_says: words ? word("filings.passages_relied_carried", { words }) : word("filings.standard_text_read"),
      requires, passages,
      says: passages.length ? word("filings.says.passages_determination_comparison") : word("filings.says.passage_text_relied"),
    };
  }

  /* R8: one relied-on passage's words (`content.passageText`, its R46), or null with why; a passage whose document the
     reader may not see is answered as unquoted, naming nothing of it. */
  /** @param {string} cid the passage's content id @param {unknown} viewer */
  #quote(cid, viewer) {
    const c = this.content;
    const row = c && typeof c.contentRow === "function" ? unstated(this.#call(() => c.contentRow(cid))) : null;
    if (!row) return { text: null, text_why: word("filings.record_holds_passage") };
    if (str(row.bundle_id) && typeof c.sees === "function" && !this.#call(() => c.sees(row.bundle_id, viewer)))
      return { text: null, text_why: word("filings.passage_see") };
    if (row.extent_kind === "document")
      return { text: null, text_why: word("filings.passage_cited_whole") };
    const t = typeof c.passageText === "function" ? this.#call(() => c.passageText(cid)) : null;
    return typeof t === "string" ? { text: t } : { text: null, text_why: word("filings.passage_words_held") };
  }

  /* R8: the edition the act's body had adopted on the act's day (`standards.editionInForce`, its R40), or undetermined
     with why. */
  /** @param {unknown} id the standard @param {DetAct} act @param {unknown} viewer */
  #adoption(id, act, viewer) {
    const day = Filings.#actDay(act);
    const body = isObjUnshaped(act.actor) ? str(unstated(act.actor).body) : null;
    if (!day) return { state: "undetermined", why: word("filings.why.act_single_day") };
    if (!body) return { state: "undetermined", why: word("filings.why.determination_names_body") };
    const s = this.standards;
    if (!s || typeof s.editionInForce !== "function") return { state: "undetermined", why: word("filings.why.module_answers_standard") };
    const e = unstated(this.#call(() => s.editionInForce({ standard: id, body, date: day, viewer })));
    if (!isObj(e) || e.ok === false) return { state: "undetermined", why: word("filings.why.adoptions_read") };
    const a = isObj(e.adoption) ? e.adoption : null;
    return { state: e.state ?? "undetermined", body, date: day, edition: e.edition ?? null,
             ...(a ? { adoption: { id: a.id, mode: a.mode ?? null, from: a.from ?? null, citation: a.citation ?? null } } : {}),
             why: e.why ?? null, source: a ? a.id : id };
  }

  /* R9: the six sections and the consequences, each item naming its source. R8, R24: for an action resting on a
     premise override and no live determination, `det` is null: the facts section says in words that no determination
     is held, and nothing is drawn from one. R25: each exhibit read against the venue's standard. R33: the chronology. */
  /** @param {ActionSeen} a @param {DetSeen | null} det @param {unknown} viewer @param {string} marking
   *  @param {string} at the packet's assembly @param {AssembleAsk} [ask] */
  #assemble(a, det, viewer, marking, at, { purpose = "claim", challenged = [], privileged = null } = {}) {
    const v = this.#view();
    /** @type {PacketSection} */
    const section = (title, items, extra = {}) => ({ title, marking, ...(privileged ? { privileged } : {}), items, ...extra });
    /* R9 (T45): with no determination, each matter's support as it stands, not determined */
    const matters = this.#matterFacts(a, det, viewer);
    const facts = matters.facts;
    /** @type {DetAct} */
    const act = det ? det.act || {} : {};
    const { events, ...chronology } = this.#chronology(a, det, facts, viewer, at, marking);
    const standard = this.#venueStandard(v, a.kind);
    /* R27 (DEC-36): a standard conformance withheld, or one standards' read refuses here, is no item; the section
       states only that something was withheld. */
    let refused = false;
    const standards = (det ? det.standards : []).flatMap(/** @returns {object[]} */ (s) => {
      const r = this.#standard(s.id, viewer);
      if (!r) { refused = true; return []; }
      const base = { standard: s.id, cite: r.cite ?? null, kind: r.kind ?? null, issuer: r.issuer ?? null };
      const tail = { outcome: s.outcome ?? null, in_force: this.#inForce(s.id, Filings.#actDay(act)), source: s.id };
      /* R8 (K2019): a law kind stating no access is public law, free to read; kind `standard` only when stated free */
      if (r.access === "free" || (r.access == null && r.kind !== "standard"))
        return [{ ...base, text: Array.isArray(r.text) ? r.text : [], access: r.access ?? null, ...tail }];
      return [{ ...base, ...this.#heldBack(r, s, act, facts, viewer), ...tail }];
    });
    const unseen = { out_of_view: true };
    const theories = /** @type {TheoryRow[]} */ (this.#rows(`SELECT * FROM theory_proposals WHERE action_id=? ORDER BY theory_id`, a.id)).map((t) => ({
      theory_id: t.theory_id, candidate: true, theory: t.theory, remedy: t.remedy, standards: parse(t.standards) || [],
      why: t.why, label: proposalLabel(t.proposer, "theory"), at: t.at, source: t.theory_id }));
    const cons = det && this.consequences && typeof this.consequences.consequencesOf === "function"
      ? this.#call(() => unstated(this.consequences).consequencesOf({ determination: det.id, viewer })) : null;
    return {
      facts: section(localize("filings.index.facts", "Facts"), facts, det ? (det.withheld ? unseen : {}) : { says: facts.length
        ? word("filings.says.determination_held_matter") : word("filings.says.determination_held_action") }),
      chronology: privileged ? { ...chronology, privileged } : chronology,
      exhibits: section(localize("filings.index.exhibits", "Exhibits"), this.#exhibits(this.#citesOf(a, det, facts, events), standard), {
        venue_standard: standard,
        says: standard.state === "stated" ? word("filings.says.exhibit_capture_grade") : word("filings.says.exhibit_capture_grade_attestation") }),
      standards: section(localize("filings.index.standards", "Standards"), standards, det ? (det.withheld || refused ? unseen : {})
        : { says: word("filings.says.determination_held_standard") }),
      theories: section(word("filings.candidate_theories_remedies"), theories,
        { says: theories.length ? word("filings.says.candidate_counsel_weigh") : word("filings.says.candidate_theory_remedy") }),
      deadlines: section(localize("filings.index.deadlines", "Deadlines"), this.#deadlines(v, a, det, viewer),
        { says: v.view ? word("filings.says.date_computed_recorded", { counted_from: COUNTED_FROM })
                       : word("filings.says.claim_deadline_known", { why: v.why }) }),
      consequences: section(word("filings.consequences_breach"),
        cons && cons.ok !== false ? [{ recorded: cons, source: unstated(det).id }] : [],
        { says: !det ? word("filings.says.determination_held_breach")
            : cons && cons.ok !== false ? word("filings.says.recorded_part_state")
            : word("filings.says.consequences_read_undetermined") }),
      /* R9 (T45): a defence packet's three sections */
      ...(purpose === "defence" ? this.#defenceSections(a, det, facts, v, viewer, section, challenged) : {}),
    };
  }

  /* R9 (T45; Actions D9, v0.2 rule 12): a defence packet's three sections. **Challenged statements**: each statement of
     the group the opposition challenges, as the member names it, with the findings it rests on (each read as the reader
     may see it, its sources its own legs) and its sources. **Pressure received**: each pressure mark and record on the
     action and its project (`action-holds.pressureFor`, its R12) and each `legal` mark on the case's docket
     (`docket.docketPressureMarks`, its R27, read as the plane and kept to the action's cases and project, and to the
     projects the reader may see), with its date. **Defence deadlines**: each deadline marked `defends: true`
     (jurisdictions R87 (c)), dated by R9's rule. No sentence here states that the group has a claim, or whether a
     protection applies. */
  /** @param {ActionSeen} a @param {DetSeen | null} det @param {readonly PacketFact[]} facts @param {ViewRead} v
   *  @param {unknown} viewer @param {PacketSection} section @param {readonly Challenged[]} challenged */
  #defenceSections(a, det, facts, v, viewer, section, challenged) {
    let hidden = false;
    const statements = challenged.map((c, i) => {
      const fs = unstated((c.findings || []).map((id) => { const f = this.#findingRead(id, viewer); if (!f) hidden = true; return f; }).filter(Boolean));
      return { statement: c.statement, findings: fs.map((f) => ({ finding: f.finding, kind: f.kind, claim: f.claim, source: f.source })),
               sources: fs.flatMap((f) => (f.citations || []).map((x) => ({ target: x.target, ...(x.content_id ? { content_id: x.content_id } : {}), source: f.source }))),
               named_by: localize("filings.index.the_member", "the member"), source: `challenged#${i}` };
    });
    /** @type {JsonObject[]} each pressure item, naming where it came from */
    const pressure = [];
    let pressureSays = null;
    const h = this.actionHolds;
    if (h && typeof h.pressureFor === "function") {
      for (const q of [{ action: a.id }, ...(a.project ? [{ project: a.project }] : [])]) {
        const r = unstated(this.#call(() => h.pressureFor({ ...q, limit: PRESSURE_MAX, viewer })));
        if (!r || r.ok === false) { pressureSays = word("filings.pressure_recorded_read"); continue; }
        for (const x of Array.isArray(r.items) ? r.items : []) {
          const where = isObj(x.arrived) ? x.arrived : {};
          if (!pressure.some((p) => json(p.item) === json(x))) pressure.push({ from: "action-holds", item: x, at: x.at ?? null,
            source: str(where.pressure) ?? (str(where.action) ? `${where.action}#${where.ord ?? "?"}` : a.id) });
        }
        if (r.truncated) pressureSays = word("filings.pressure_items_read", { pressure_max: PRESSURE_MAX });
      }
    } else pressureSays = word("filings.module_answers_pressure");
    const cases = new Set(facts.map((f) => f.case).filter(Boolean));
    const dk = this.docket;
    if (dk && typeof dk.docketPressureMarks === "function") {
      /** @type {unknown} docket's cursor, as it answered it */
      let after = null;
      for (let n = 0; n < 20; n++) {
        const r = this.#call(() => dk.docketPressureMarks({ kind: "legal", ...(after ? { after } : {}) }));
        if (!r || r.ok === false) { pressureSays = word("filings.docket_legal_marks"); break; }
        for (const m of r.marks || []) {
          if (!(cases.has(m.case) || (a.project && m.project === a.project))) continue;
          if (m.project && !this.#inSight(m.project, viewer)) { hidden = true; continue; }
          pressure.push({ from: "docket", kind: m.kind, note: m.note ?? null, case: m.case, entry: m.entry, at: m.at ?? null, source: `docket:${m.entry}` });
        }
        if (!r.cursor) break;
        after = r.cursor;
      }
    } else pressureSays = pressureSays || word("filings.module_answers_docket");
    return {
      challenged: section(word("filings.challenged_statements"), statements, {
        says: statements.length ? word("filings.says.statement_group_challenged")
          : word("filings.says.member_named_challenged"), ...(hidden ? { out_of_view: true } : {}) }),
      pressure: section(word("filings.pressure_received"), pressure, {
        says: pressureSays || (pressure.length ? word("filings.says.pressure_mark_record")
          : word("filings.says.pressure_recorded_action")) }),
      defence_deadlines: section(word("filings.defense_deadlines"), this.#deadlines(v, a, det, viewer, true),
        { says: v.view ? word("filings.says.deadline_applies_defense", { counted_from: COUNTED_FROM })
                       : word("filings.says.defense_deadline_known", { why: v.why }) }),
    };
  }

  /* R12: what a version drew on. */
  /** @param {DetSeen | null} det @param {ActionSeen} a */
  #packetBasis(det, a) {
    const over = a.premise_override ? { premise_override: a.premise_override } : {};
    if (!det) return { determination: null, project: null, findings: [], standards: [], ...over };
    return { determination: det.id, project: det.project,
             findings: det.findings.map((f) => ({ id: f.id, case: f.case ?? null, edition: f.edition ?? null })),
             standards: det.standards.map((s) => s.id), ...over };
  }

  /** R12: each cause a version's basis changed since it was assembled, read now; nothing in the version changes. Asked
   *  only for a version `viewer` may see (R11, R13). R27 (DEC-36): whether the determination was superseded is read as
   *  the plane reads it, so a superseded one is named, and its successor only when `viewer` may read it; its flag's
   *  causes are the ones conformance answers `viewer` (its R24), never read as the machine; a superseding standard
   *  `viewer` may not see is left out of its cause, which states `out_of_view: true`.
   *  @param {{ readonly determination?: string | null, readonly project?: string | null,
   *    readonly findings?: readonly { readonly id: string, readonly case: unknown, readonly edition: unknown }[],
   *    readonly standards?: readonly (string | null)[] }} basis its own `basis` column, as `#packetBasis` wrote it (R2)
   *  @param {unknown} viewer */
  #basisChanged(basis, viewer) {
    const causes = [];
    const d = basis.determination ? this.#det(basis.determination, MACHINE_READER) : null;
    if (!basis.determination) { /* R8: an overridden premise drew on no determination, so none can change */ }
    else if (!d || !d.live) {
      const by = d && d.superseded_by;
      causes.push({ cause: "determination_superseded", determination: basis.determination,
                    ...(!by ? {} : this.#det(by, viewer) ? { by } : { out_of_view: true }) });
    } else {
      const seen = this.#det(basis.determination, viewer);
      if (seen && seen.basis_changed)
        causes.push({ cause: "determination_flagged", determination: basis.determination, causes: seen.basis_changed.causes ?? [] });
    }
    for (const f of basis.findings || []) {
      const e = this.#call(() => this.publication.publishedEditionsOf({ finding: f.id, project: basis.project || null }));
      const later = e && e.ok && e.items ? e.items.filter((i) => i.case === f.case && Number(i.edition) > Number(f.edition)) : [];
      if (later.length) causes.push({ cause: "finding_later_edition", finding: f.id, case: f.case, edition: f.edition,
                                      later: Math.max(...later.map((i) => Number(i.edition))) });
    }
    for (const s of basis.standards || []) {
      const r = this.#standard(s, MACHINE_READER);
      const by = r && str(r.superseded_by);
      if (by) causes.push({ cause: "standard_superseded", standard: s, ...(this.#inSight(by, viewer) ? { by } : { out_of_view: true }) });
    }
    return causes;
  }

  /** R8: the counsel a member names, each field one line of at most `COUNSEL_FIELD_MAX`, or null. Its fields are read
   *  as the member handed them, each checked a string by `ok` (unstated: only a run-time check could state it).
   *  @param {unknown} c @returns {{ name: string, organisation: string, contact?: string } | null} */
  #counsel(c) {
    if (!isObj(c)) return null;
    const ok = (/** @type {unknown} */ v) => typeof v === "string" && v.trim() && v.trim().length <= COUNSEL_FIELD_MAX && !/[\n\r]/.test(v);
    if (!ok(unstated(c).name) || !ok(unstated(c).organisation)) return null;
    if (unstated(c).contact != null && !ok(unstated(c).contact)) return null;
    return { name: unstated(c).name.trim(), organisation: unstated(c).organisation.trim(), ...(unstated(c).contact != null ? { contact: unstated(c).contact.trim() } : {}) };
  }

  /** R8–R10, R12, R31: a counsel packet, for the counsel a member names or (below Tier 3) for the group's own review,
   *  with a `briefing` section filled from a `brief` template when one is named; assembling again makes a new version.
   *  `reason` is the author's words on why it is assembled, recorded with the version (DEC-88). */
  /** @param {CounselPacketArgs} [args] */
  counselPacket({ action = null, counsel = null, template = null, reason = undefined, purpose = null, challenged = null,
                  author = null, viewer = null } = {}) {
    const who = str(author);
    /* DEC-49 REGION is-counsel-packet */
    if (!who || isMachineIdentity(who))
      return { ok: /** @type {false} */ (false), reason: "MACHINE_CANNOT_NAME_COUNSEL",
               detail: who ? localize("filings.index.who_is_a_machine_identity", "'{who}' is a machine identity: the team names its counsel", { who: String(who.slice(0, 60)) })
                           : localize("filings.index.no_member_is_named_as_the_one_naming", "no member is named as the one naming counsel") };
    /* R8 (DEC-88, C-115.44): the author's words on why, kept as written. Blank is empty after trim; the bound counts
       code points, as publication's attribution reason does (K1030). Asked before the action, so nothing is read or
       written for a packet with no reason. */
    const why = typeof reason === "string" ? reason : null;
    const chars = why == null ? 0 : [...why].length;
    if (why == null || !why.trim() || chars > PACKET_REASON_MAX)
      return { ok: /** @type {false} */ (false), reason: "PACKET_NO_REASON", max: PACKET_REASON_MAX,
               detail: why == null
                 ? (reason === undefined || reason === null ? localize("filings.index.say_in_your_own_words_why_this", "say in your own words why this packet is assembled (reason)")
                   : localize("filings.index.the_reason_must_be_your_words_as", "the reason must be your words, as text; a {sent} was sent", { sent: typeof reason }))
                 : !why.trim() ? localize("filings.index.the_reason_is_blank_say_in", "the reason is blank: say in your own words why this packet is assembled")
                 : localize("filings.index.the_reason_is_n_characters_over", "the reason is {chars} characters, over the {max} a packet's reason is kept to; refused rather than cut", { chars, max: PACKET_REASON_MAX }) };
    const a = this.#action(action, viewer);
    if (!a) return this.#noAction(action);
    const bar = this.#joinedBar(this.#prepProject(a, viewer), who, "counselpacket");
    if (bar) return bar;
    /* R8 (K924): a packet at every governing tier; counsel is required at Tier 3 or an undetermined tier (never read as
       1, D-182), optional below it, and one given is named by both a name and an organisation. */
    const gov = this.governingTier(a);
    const needed = gov.tier === 3 || gov.tier === "undetermined";
    const c = counsel == null && !needed ? null : this.#counsel(counsel);
    if (counsel == null ? needed : !c)
      return { ok: /** @type {false} */ (false), reason: "NO_COUNSEL", max: COUNSEL_FIELD_MAX, action: a.id, governing: gov,
               detail: localize("filings.index.who_by_a_name_and_an_organisation", "{who} by a name and an organisation (contact optional), each one line of at most {max} characters", {
                   who: needed ? localize("filings.index.at_a_governing_tier_of_tier_counsel", "at a governing tier of {tier} counsel is named", { tier: gov.tier === 3 ? "3" : localize("filings.index.undetermined", "undetermined") })
                     : localize("filings.index.counsel_when_named", "counsel, when named,"), max: COUNSEL_FIELD_MAX }) };
    /* END DEC-49 REGION is-counsel-packet */
    /* R31: a `brief` template, its version and refusals as R28's */
    let used = null;
    if (template != null && template !== "") {
      used = this.#offered(template, viewer);
      if (!used || used.ok === false) return used;
      /* DEC-49 REGION is-template-use-file */
      if (used.use !== "brief")
        return { ok: /** @type {false} */ (false), reason: "TEMPLATE_USE_FILE", template: used.template, version: used.version,
                 detail: localize("filings.index.this_template_is_wording_the_team_files", "this template is wording the team files in its own name: a briefing takes a brief template") };
      /* END DEC-49 REGION is-template-use-file */
      const mismatch = Filings.#kindMismatch(used, a);
      if (mismatch) return mismatch;
    }
    /* R8 (T45): what the packet is for, `claim` (the default) or `defence`; a defence packet's challenged statements as
       the member names them. `NO_DETERMINATION` is retired: a packet needs no determination and no override. */
    const goal = purpose == null ? "claim" : purpose;
    if (!PACKET_PURPOSES.includes(unstated(goal)))
      return { ok: /** @type {false} */ (false), reason: "FILING_MARK_REFUSED", field: "purpose", detail: localize("filings.index.purpose_is_one_of", "purpose is one of {purposes}", { purposes: PACKET_PURPOSES.join(", ") }) };
    const named = challenged == null ? [] : Array.isArray(challenged) ? challenged : null;
    const okStatement = (x) => isObj(x) && typeof x.statement === "string" && x.statement.trim() && x.statement.length <= 2000
      && (x.findings == null || (Array.isArray(x.findings) && x.findings.length <= FROM_MAX && x.findings.every((f) => typeof f === "string" && f.trim())));
    if (named === null || named.length > CHALLENGED_MAX || !named.every(okStatement) || (named.length && goal !== "defence"))
      return { ok: /** @type {false} */ (false), reason: "FILING_MARK_REFUSED", field: "challenged",
               detail: localize("filings.index.a_defence_packet_names_at_most_n", "a defence packet names at most {max} challenged statements, each with its words and, if you have them, the findings it rests on", { max: CHALLENGED_MAX }) };
    const { det, hidden } = this.#restsOn(a, viewer);
    const marking = counselMarking(c);
    /* R10 (T45; v0.2 rule 15): a packet for an action of a counsel-matter project carries the privilege marking and a
       warning on sharing outside, beside the marking */
    const project = a.project || (det ? det.project : null);
    const privileged = this.#counselMatter(project)
      ? { key: "packet.privileged", text: keyed("packet.privileged"), warning: { key: "packet.privileged.warning", text: keyed("packet.privileged.warning") } }
      : null;
    const at = this.#when();
    const sections = this.#assemble(a, det, viewer, marking, at, { purpose: goal,
      challenged: named.map((x) => ({ statement: x.statement.trim(), findings: [...new Set((x.findings || []).map((f) => f.trim()))] })), privileged });
    if (used) sections.briefing = this.#briefing(used, a, det, hidden, viewer, at, marking, privileged);
    const tpl = used ? Filings.#templateOf(used) : null;
    const basis = this.#packetBasis(det, a);
    const disclosure = Filings.#disclosure(a);
    return this.record.transact(() => {
      /** @type {{ packet_id: string, v: number | null } | null} */
      const held = this.#one(`SELECT packet_id, MAX(version) AS v FROM counsel_packets WHERE action_id=? GROUP BY packet_id
                               ORDER BY packet_id LIMIT 1`, a.id);
      const minted = held ? null : this.record.allocId("CPK", at.slice(0, 4));
      /* record-core's answer is an id, or its `MintExhausted`, which alone carries `ok` (R62); a sequential prefix never exhausts. */
      if (minted && "ok" in minted) return minted;
      const id = held ? held.packet_id : minted ? minted.id : "";
      const version = held ? Number(held.v) + 1 : 1;
      this.sql.exec(`INSERT INTO counsel_packets (packet_id, version, action_id, counsel, author, at, sections, basis, disclosure,
                       template, reason, purpose) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
                    id, version, a.id, json(c), who, at, json(sections), json(basis), disclosure, json(tpl), why, goal);
      return { ok: /** @type {true} */ (true), id, version, action: a.id, head: this.#head(id, version, a.id, c, who, at, marking, disclosure, privileged, goal),
               sections, marking, ...(privileged ? { privileged } : {}), purpose: goal, disclosure, fileable: false, template: tpl,
               reason: why, basis_changed: null };
    });
  }

  /* R31: the packet's seventh section: a `brief` template's text filled from the record as R3 fills a filing, each filled
     blank naming its source, carrying R10's marking and, as R29's draft does, the statement that the template was not
     written for the kind's jurisdiction. */
  /** @param {{ readonly text: string, readonly kind?: unknown, readonly template?: unknown, readonly number?: unknown,
   *    readonly sha?: unknown, readonly origin?: unknown }} used the brief template's version offered
   *  @param {ActionSeen} a @param {DetSeen | null} det @param {boolean} hidden @param {unknown} viewer
   *  @param {string} at @param {string} marking @param {PacketPrivileged | null} [privileged] */
  #briefing(used, a, det, hidden, viewer, at, marking, privileged = null) {
    const v = this.#view();
    const entry = v.view && Array.isArray(v.view.action_kinds) ? v.view.action_kinds.find((k) => k.kind === a.kind) || null : null;
    const filled = this.#fill(used.text, this.#values(a, det, hidden, entry, viewer, at));
    const notFor = Filings.#notWrittenFor(used, entry);
    /* R34 (T45): the briefing is checked sentence by sentence against the record, its unsupported sentences pointed out */
    const check = this.#outward(filled.text, { a, facts: this.#matterFacts(a, det, viewer).facts, det, view: v.view,
      marks: { own_doing: [], voice: null, language: null, audience: null, names_pending: false }, form: "briefing", viewer });
    return { title: localize("filings.index.briefing", "Briefing"), marking, ...(privileged ? { privileged } : {}), text: notFor ? `${notFor}\n\n${filled.text}` : filled.text,
             items: filled.blanks, unfilled: filled.unfilled, template: Filings.#templateOf(used), record_check: check.record_check,
             ...(notFor ? { not_written_for: notFor } : {}),
             says: word("filings.says.group_briefing_counsel") };
  }

  /* R10 (T45): whether a project is a counsel matter (`project-roster.projectScope`, its R23); with no project or no
     module answering, it is not read as one. */
  /** @param {unknown} project @returns {boolean} */
  #counselMatter(project) {
    const r = this.projectRoster;
    if (!str(project) || !r || typeof r.projectScope !== "function") return false;
    const s = unstated(this.#call(() => r.projectScope(str(project))));
    return isObj(s) && s.scope === "counsel_matter";
  }

  /** R8–R10: a version's head.
   *  @param {unknown} id the packet, as held or as record-core's `allocId` answers it @param {number} version
   *  @param {string} action @param {CounselNamed | null} counsel
   *  @param {string} author @param {string} at @param {string} marking @param {string | null} [disclosure]
   *  @param {PacketPrivileged | null} [privileged] @param {unknown} [purpose] as the member gave it, one of `PACKET_PURPOSES` */
  #head(id, version, action, counsel, author, at, marking, disclosure = null, privileged = null, purpose = null) {
    return { packet: id, version, action, counsel: counsel && counsel.name ? counsel : null, assembled_by: author, at,
             ...(disclosure ? { disclosure } : {}), marking, ...(privileged ? { privileged } : {}),
             ...(purpose ? { purpose } : {}), fileable: false,
             says: word("filings.says.prepared_record_published", {
               counsel: word(counsel && counsel.name ? "filings.says.counsel_review" : "filings.says.group_review_counsel") }) };
  }

  /* A packet's versions the viewer may see, through its action and the project each version draws on (R11, R19;
     K316): its rows, or null when it may see none. */
  /** @param {unknown} id the packet @param {unknown} viewer @returns {PacketRow[] | null} */
  #packet(id, viewer) {
    const p = str(id);
    const rows = p ? /** @type {PacketRow[]} */ (this.#rows(`SELECT * FROM counsel_packets WHERE packet_id=? ORDER BY version`, p)) : [];
    if (!rows.length || !this.#action(rows[0].action_id, viewer)) return null;
    const seen = rows.filter((r) => this.#sees(parse(r.basis), viewer));
    return seen.length ? seen : null;
  }

  /* R29, R31: the template a draft or packet version recorded, shown with the version's state, approver and reviews as
     `filing-templates` reads it now (`templateRead`, its R14), and flagged when that version was since updated or its
     template retired. Nothing in the draft or packet changes, and no approval is refused for it. A draft filled from
     the member's own words recorded `template: null`; one stored before T21 recorded no version, and is shown as stored. */
  /* `stored` and `viewer` are left unstated: `stored` is its own `template` column, read after `isObj`, which only a
     run-time guard could narrow, and both are handed on to `filing-templates`' unstated `templateRead` (ARCH, "A
     conversion leaves unstated what a provider cannot yet take"). */
  #templateShown(stored, viewer) {
    if (!isObjUnshaped(stored) || !str(stored.id) || stored.version == null) return stored ?? null;
    const t = this.filingTemplates;
    const r = t && typeof t.templateRead === "function"
      ? this.#call(() => t.templateRead({ template: stored.id, version: stored.version, viewer })) : null;
    if (!r || r.ok === false) return { ...stored, read: false, says: word("filings.says.template_readable") };
    const ver = r.version || {};
    const retired = r.template && r.template.retired ? r.template.retired : null;
    const flags = [
      ...(ver.updated_by ? [{ flag: "updated", by: ver.updated_by,
                              says: word("filings.says.prepared_version_updated", { version: stored.version, updated_by: String(ver.updated_by).split("@").pop() }) }] : []),
      ...(retired ? [{ flag: "retired", reason: retired.reason ?? null, at: retired.at ?? null,
                       says: word("filings.says.prepared_template_retired", { reason: retired.reason ?? word("filings.says.reason_stated") }) }] : []),
    ];
    return { ...stored, name: r.template ? r.template.name : null, state: ver.state ?? null,
             approved: ver.approved ? { by: ver.approved.by, at: ver.approved.at } : null,
             reviews: ver.reviews_summary ?? null, ...(flags.length ? { flags } : {}) };
  }

  /** @param {PacketRow} r the version read @param {readonly PacketRow[]} rows the versions the viewer may see @param {unknown} viewer */
  #version(r, rows, viewer) {
    const counsel = parse(r.counsel);
    const marking = counselMarking(counsel);
    const causes = this.#basisChanged(parse(r.basis) || {}, viewer);
    const sections = /** @type {SectionsColumn | null} its own column (R2) */ (parse(r.sections));
    /* R10: the privilege marking, as the version was assembled with it (every section carries it) */
    const privileged = Object.values(sections || {}).map((x) => x && x.privileged).find(Boolean) || null;
    return { ok: /** @type {true} */ (true), id: r.packet_id, version: Number(r.version), action: r.action_id,
             head: this.#head(r.packet_id, Number(r.version), r.action_id, counsel, r.author, r.at, marking, r.disclosure ?? null,
                              privileged, r.purpose ?? null),
             sections, marking, ...(privileged ? { privileged } : {}), purpose: r.purpose ?? "claim",
             disclosure: r.disclosure ?? null, fileable: false,
             template: this.#templateShown(parse(r.template), viewer), reason: r.reason ?? null,
             basis_changed: causes.length ? { causes } : null,
             versions: rows.map((x) => Number(x.version)) };
  }

  /** R11, R12: a packet's version (the latest the viewer may see unless one is named), read only by a member who may see
   *  the action and the project of every determination and consequence it draws on (K316). */
  /** @param {CounselPacketReadArgs} [args] */
  counselPacketRead({ id = null, version = null, viewer = null } = {}) {
    const rows = this.#packet(id, viewer);
    const r = rows ? (version == null || version === "" ? rows[rows.length - 1] : rows.find((x) => Number(x.version) === Number(version))) : null;
    if (!r) return this.#noPacket(id);
    const exports = /** @type {{ author: string, at: string, counsel: string, sha: string }[]} */ (this.#rows(`SELECT author, at, counsel, sha FROM counsel_packet_exports WHERE packet_id=? AND version=?
                                 ORDER BY export_id`, r.packet_id, r.version))
      .map((e) => ({ exported_by: e.author, at: e.at, counsel: parse(e.counsel), sha: e.sha }));
    return { ...this.#version(r, unstated(rows), viewer), exports };
  }

  /** R10: the packet's bytes: one Markdown document, the marking on its head, every section and its manifest.
   *  @param {{ readonly disclosure?: string | null, readonly id: string, readonly version: number, readonly marking: string,
   *    readonly privileged?: PacketPrivileged | null, readonly action: string,
   *    readonly head: { readonly assembled_by: string, readonly at: string }, readonly sections: SectionsColumn | null }} v
   *    a version as `counselPacketRead` answers it @returns {string} */
  static render(v) {
    /* R24: the override's disclosure is the first line of the face. */
    /* R10 (T45): a counsel matter's privilege marking and warning beside the marking, on the head and every section */
    const priv = (/** @type {PacketPrivileged | null | undefined} */ p) => (p ? [p.text, p.warning ? p.warning.text : null].filter(Boolean).flatMap((t) => [t, ""]) : []);
    const lines = [...(v.disclosure ? [v.disclosure, ""] : []), word("filings.counsel_packet_version", { id: v.id, version: v.version }), "", v.marking, "",
                   ...priv(v.privileged), word("filings.action_assembled", { action: v.action, assembled_by: v.head.assembled_by, at: v.head.at }), ""];
    const item = (/** @type {unknown} */ x) => `- ${JSON.stringify(x)}`;
    for (const s of Object.values(v.sections || {})) {
      lines.push(`## ${s.title}`, "", s.marking, "", ...priv(s.privileged));
      if (s.says) lines.push(s.says, "");
      if (typeof s.text === "string") lines.push(s.text, "");
      for (const x of s.items || []) lines.push(item(x));
      for (const x of s.undated || []) lines.push(item({ undated: true, ...x }));
      /* R33: the chronology's two lanes, each apart and in its own order */
      if (isObj(s.lanes)) {
        const w = s.lanes.world || {}, o = s.lanes.ours || {};
        for (const x of w.items || []) lines.push(item({ lane: w.label, ...x }));
        for (const x of w.placed_nowhere || []) lines.push(item({ lane: w.label, ...x }));
        for (const src of o.sources || []) {
          if (src.error) lines.push(item({ lane: o.label, source: src.source, error: src.error }));
          for (const x of src.items || []) lines.push(item({ lane: o.label, ...x }));
        }
      }
      lines.push("");
    }
    lines.push(word("filings.manifest_exhibits"), "", v.marking, "", ...priv(v.privileged));
    for (const e of (v.sections && v.sections.exhibits ? v.sections.exhibits.items : [])) lines.push(`- ${e.sha256}`);
    lines.push("");
    return lines.join("\n");
  }

  /* R22: the two floors the in-band quartet carries: the bar of the project a draft or packet draws on (`strength`
     R14, as `review` and `case-authoring` read it); with no project (an overridden premise, no determination), or no
     module answering, none is declared, and `floorsOf` says that is not a floor of zero. */
  /** @param {unknown} project */
  #bar(project) {
    if (!str(project) || !this.strength || typeof this.strength.projectBar !== "function") return null;
    const b = this.#call(() => unstated(this.strength).projectBar(str(project)));
    return isObj(b) ? b : null;
  }

  /* R22: bytes leaving the instance: `face` (the text a member approved or the packet's rendering, R24's disclosure
     first where it applies), then the in-band block, its hash over `face` by the one hasher (`inbandQuartet`). */
  /** @param {string} face @param {StampAsk} ask */
  async #stamped(face, { what, date, author, project, review = null, stake = null }) {
    /* R46 (K2832): a press review copy's embargo and release times ride in the stamp's subject content beside the text */
    const subject = review ? { text: face, embargo_until: review.embargo_until ?? null, release_at: review.release_at ?? null } : face;
    const { quartet } = await inbandQuartet({
      subject,
      over: review
        ? `${what}: an object of the text above the line "${INBAND_RULE}" (without the line break before it) as \`text\`, with `
          + "the review copy's `embargo_until` and `release_at`; hash JSON.stringify(object, null, 1) as UTF-8"
        : `${what}: the text above the line "${INBAND_RULE}", without the line break before it, as a JSON string; `
          + "hash JSON.stringify(text, null, 1) as UTF-8",
      date, author, bar: this.#bar(project), group: this.#groupFields(stake) });
    return { bytes: `${face}\n${inbandBlock(quartet)}`, inband: quartet };
  }

  /* R22 (T45), R61 (T50): the group's public identity and declared stake (`public-read.groupFields`, its R34, for the
     action's project, its R36), passed as the quartet's `group`, outside what its hash covers (so a joint text's
     fingerprint, R36, is computed without them). `stake` is {project, matter}: the action's project and R60's answer,
     which stands as `matter_stake` beside the team's own `stake`, never in its place. With no module answering, null,
     and the quartet carries no group. */
  /** @param {GroupStake | null} [stake] */
  #groupFields(stake = null) {
    const p = this.publicRead;
    const project = stake && str(stake.project) ? str(stake.project) : null;
    const g = p && typeof p.groupFields === "function" ? unstated(this.#call(() => p.groupFields(project ? { project } : {}))) : null;
    return isObj(g) ? { ...g, matter_stake: stake ? stake.matter ?? null : g.matter_stake ?? null } : null;
  }

  /** R11, R22: hands a member the packet's bytes, carrying the in-band quartet, and records who exported which version,
   *  when and for which counsel, with the digest of the bytes handed over. */
  /** @param {CounselPacketExportArgs} [args] */
  async counselPacketExport({ id = null, version = null, author = null, viewer = null } = {}) {
    const who = str(author);
    /* DEC-49 REGION is-packet-export */
    if (!who || isMachineIdentity(who))
      return { ok: /** @type {false} */ (false), reason: "MACHINE_CANNOT_EXPORT",
               detail: who ? localize("filings.index.who_is_a_machine_identity_only_a_member_hands", "'{who}' is a machine identity: only a member hands a packet to counsel", { who: who.slice(0, 60) })
                           : localize("filings.index.no_member_is_named_as_the_one_exporting", "no member is named as the one exporting") };
    const read = this.counselPacketRead({ id, version, viewer });
    if (!read.ok) return read;
    /* END DEC-49 REGION is-packet-export */
    const at = this.#when();
    /** @type {{ basis: string } | null} */
    const row = this.#one(`SELECT basis FROM counsel_packets WHERE packet_id=? AND version=?`, read.id, read.version);
    const project = (parse(row && row.basis) || {}).project ?? null;
    /* R61: the packet's action, as the exporting member reads it, gives the project and the matter's stake (R60) */
    const a = this.#action(read.action, viewer);
    const stakeProject = (a && str(a.project)) || project;
    const { bytes, inband } = await this.#stamped(Filings.render(read),
      { what: localize("filings.index.counsel_packet_id_version_version", "counsel packet {id} version {version}", { id: String(read.id), version: String(read.version) }), date: at, author: who, project,
        stake: { project: stakeProject, matter: a ? this.#matterStake(a, stakeProject) : null } });
    const sha = sha256HexSync(bytes);
    this.sql.exec(`INSERT INTO counsel_packet_exports (packet_id, version, action_id, author, at, counsel, sha, inband)
                   VALUES (?,?,?,?,?,?,?,?)`, read.id, read.version, read.action, who, at, json(read.head.counsel), sha, json(inband));
    return { ok: /** @type {true} */ (true), id: read.id, version: read.version, action: read.action, format: "text/markdown", bytes, sha, inband,
             counsel: read.head.counsel, exported_by: who, at, marking: read.marking, disclosure: read.disclosure,
             fileable: false };
  }

  /* ---------------------------------------------------------------- R13: filingsFor */

  /* R13 (K316): the first `n` rows of `q` (ordered, without LIMIT) whose basis the viewer may see; the others are read
     past, never named or counted. Read a page at a time, each page spread before the next read, so no cursor is left
     open while sight is asked. Its rows are of the kind its caller names (R2), each with the basis sight is asked of. */
  /** @template {Row & { readonly basis: string | null }} T @param {number} n @param {string} q @param {...unknown} a
   *  @returns {T[]} */
  #seenRows(n, viewer, q, ...a) {
    /** @type {T[]} */
    const out = [];
    for (let offset = 0; out.length < n; offset += FILINGS_FOR_MAX) {
      /** @type {T[]} */
      const page = this.#rows(`${q} LIMIT ? OFFSET ?`, ...a, FILINGS_FOR_MAX, offset);
      for (const r of page) if (out.length < n && this.#sees(parse(r.basis), viewer)) out.push(r);
      if (page.length < FILINGS_FOR_MAX) break;
    }
    return out;
  }

  /** R13: the action's drafts and counsel packets, in creation order; the read `escalation` uses. A draft or packet
   *  version drawing on a determination or consequence in a project the viewer may not see is left out, and nothing of
   *  it is named (K316). R50 (T46): each draft answers `second_needed`, so `affordances` offers `filingsent` only on a
   *  draft that needs no further approval. */
  /** @param {FilingsForArgs} [args] */
  filingsFor({ action = null, viewer = null } = {}) {
    const a = this.#action(action, viewer);
    if (!a) return this.#noAction(action);
    /* R50 (T46; N930): the action as the plane reads it, read once for R42's rule over every draft listed */
    const plane = this.#action(a.id, MACHINE_READER);
    /* R23: the action's communications are listed among its drafts, marked a communication. */
    /** @type {DraftListed[]} */
    const drafts = this.#seenRows(FILINGS_FOR_MAX + 1, viewer,
      `SELECT d.filing_id, d.tier, d.preparer, d.prepared_at, d.basis, d.form, d.purpose, d.template, d.marks, ap.approved_by,
              ap.at AS approved_at, ap.sha, s.ord, s.sent_on, s.recorded_by, s.recorded_at, s.review_copy, s.reference,
              sa.approved_by AS second_by, sa.at AS second_at
         FROM (SELECT filing_id, tier, preparer, prepared_at, basis, 'filing' AS form, NULL AS purpose, template, marks
                 FROM filing_drafts WHERE action_id=?
               UNION ALL
               SELECT filing_id, NULL AS tier, preparer, prepared_at, basis, 'communication' AS form, purpose, NULL AS template, marks
                 FROM communication_drafts WHERE action_id=?) d
         LEFT JOIN filing_approvals ap ON ap.filing_id=d.filing_id
         LEFT JOIN filing_sendings s ON s.filing_id=d.filing_id
         LEFT JOIN filing_second_approvals sa ON sa.filing_id=d.filing_id
        ORDER BY d.prepared_at, d.filing_id`, a.id, a.id);
    /** @type {PacketRow[]} */
    const versions = this.#seenRows(FILINGS_FOR_MAX + 1, viewer,
      `SELECT * FROM counsel_packets WHERE action_id=? ORDER BY at, packet_id, version`, a.id);
    return {
      ok: /** @type {true} */ (true), action: a.id,
      drafts: drafts.slice(0, FILINGS_FOR_MAX).map((d) => ({
        filing: d.filing_id, form: d.form,
        ...(d.form === "communication" ? { purpose: d.purpose } : { tier: d.tier, template: this.#templateShown(parse(d.template), viewer) }),
        label: proposalLabel(d.preparer, d.form === "communication" ? "communication" : "filing_draft"), at: d.prepared_at,
        approval: d.approved_by ? { approved_by: d.approved_by, at: d.approved_at, sha: d.sha } : null,
        /* T45: R42's second approval, R36's partners' signatures, R44's voice, R46's review copy */
        second_approval: d.second_by ? { approved_by: d.second_by, at: d.second_at, given: Filings.#secondGiven(d.second_by, d.second_at) } : null,
        /* R50 (T46; N930): true exactly when R42 would ask a second approval of its sending not yet recorded; a draft
           already sent, or the member's own notes (never sent, R44), is asked none */
        second_needed: !d.second_by && !d.recorded_by && (parse(d.marks) || {}).voice !== "self"
          && this.#secondNeeded({ ...d, action_id: a.id }, viewer, plane).needed,
        signatories: /** @type {{ organisation: string, role: string | null, body_sha: string, account: string, recorded_by: string, at: string }[]} */ (
          this.#rows(`SELECT organisation, role, body_sha, account, recorded_by, at FROM joint_signatories WHERE filing_id=?
                                  ORDER BY at, organisation`, d.filing_id)),
        voice: (parse(d.marks) || {}).voice ?? null,
        /* R54 (T47): the venue's reference, null when the member gave none */
        sending: d.recorded_by ? { ord: d.ord, sent_on: d.sent_on, recorded_by: d.recorded_by, at: d.recorded_at, reference: d.reference ?? null,
                                   ...(d.review_copy ? { review_copy: parse(d.review_copy) } : {}) } : null })),
      drafts_truncated: drafts.length > FILINGS_FOR_MAX,
      packets: versions.slice(0, FILINGS_FOR_MAX).map((r) => {
        const causes = this.#basisChanged(parse(r.basis) || {}, viewer);
        return { packet: r.packet_id, version: Number(r.version), purpose: r.purpose ?? "claim", counsel: parse(r.counsel), assembled_by: r.author, at: r.at,
                 reason: r.reason ?? null, template: this.#templateShown(parse(r.template), viewer),
                 basis_changed: causes.length ? { causes } : null,
                 exports: /** @type {{ author: string, at: string, counsel: string, sha: string }[]} */ (this.#rows(`SELECT author, at, counsel, sha FROM counsel_packet_exports WHERE packet_id=? AND version=?
                                       ORDER BY export_id`, r.packet_id, r.version))
                   .map((e) => ({ exported_by: e.author, at: e.at, counsel: parse(e.counsel), sha: e.sha })) };
      }),
      packets_truncated: versions.length > FILINGS_FOR_MAX,
    };
  }

  /** R53 (T47; DEC-212): each filing draft or communication a member approved (R6) and nobody has recorded sent (R7), on
   *  an action the viewer may see, drawing on no project the viewer may not see (K316, as R13 lists them), oldest
   *  approval first: `{filing, action, project, approved_by, approved_at}`, `project` the action's (else the one its
   *  draft drew on, else null); at most `FILINGS_FOR_MAX`, `truncated` saying more are held. The read `action-producers`
   *  R25's "request left unsent" item draws on. Writes nothing. */
  /** @param {ApprovedUnsentArgs} [args] @returns {ApprovedUnsentAnswer} */
  approvedUnsent({ viewer = null } = {}) {
    /** @type {ApprovedUnsentItem[]} */
    const items = [];
    let truncated = false;
    for (let offset = 0; !truncated; offset += FILINGS_FOR_MAX) {
      /** @type {UnsentRow[]} */
      const page = this.#rows(`SELECT ap.filing_id, ap.action_id, ap.approved_by, ap.at,
                                      COALESCE(d.basis, c.basis) AS basis
                                 FROM filing_approvals ap
                                 LEFT JOIN filing_sendings s ON s.filing_id=ap.filing_id
                                 LEFT JOIN filing_drafts d ON d.filing_id=ap.filing_id
                                 LEFT JOIN communication_drafts c ON c.filing_id=ap.filing_id
                                WHERE s.filing_id IS NULL
                                ORDER BY ap.at, ap.filing_id LIMIT ? OFFSET ?`, FILINGS_FOR_MAX, offset);
      for (const r of page) {
        const a = this.#action(r.action_id, viewer);
        const basis = parse(r.basis);
        if (!a || !this.#sees(basis, viewer)) continue;
        if (items.length === FILINGS_FOR_MAX) { truncated = true; break; }
        items.push({ filing: r.filing_id, action: r.action_id, project: a.project || (isObj(basis) ? str(basis.project) : null),
                     approved_by: r.approved_by, approved_at: r.at });
      }
      if (page.length < FILINGS_FOR_MAX) break;
    }
    return { ok: /** @type {true} */ (true), items, truncated,
             says: items.length ? word("filings.says.approved_recorded_sent") : word("filings.says.approved_draft_communication") };
  }

  /* ---------------------------------------------------------------- R14: candidate theories */

  /** R14: a candidate theory and remedy against named standards, stored apart and labelled; any credential may propose. */
  /** @param {TheoryProposeArgs} [args] */
  theoryPropose({ packet = null, action = null, theory = null, remedy = null, standards = null, why = null,
                  proposer = null, viewer = null } = {}) {
    const who = str(proposer);
    /* DEC-49 REGION is-theory-propose */
    if (!who) return { ok: /** @type {false} */ (false), reason: "THEORY_NO_PROPOSER", detail: localize("filings.index.no_stamped_proposer_a_proposal_names", "no stamped proposer: a proposal names who made it") };
    let actionId = str(action), packetId = null;
    if (str(packet)) {
      const rows = this.#packet(packet, viewer);
      if (!rows) return this.#noPacket(packet);
      packetId = rows[0].packet_id; actionId = rows[0].action_id;
    }
    const a = this.#action(actionId, viewer);
    if (!a) return this.#noAction(actionId);
    const t = typeof theory === "string" ? theory.trim() : "";
    const rem = remedy == null ? null : String(remedy).trim() || null;
    if (!t || t.length > THEORY_TEXT_MAX || (rem !== null && rem.length > THEORY_TEXT_MAX))
      return { ok: /** @type {false} */ (false), reason: "NO_THEORY", max: THEORY_TEXT_MAX,
               detail: localize("filings.index.state_the_candidate_theory_and_any", "state the candidate theory, and any remedy, each in at most {max} characters", { max: THEORY_TEXT_MAX }) };
    const list = (Array.isArray(standards) ? standards : typeof standards === "string" ? standards.split(",") : [])
      .map((s) => String(s ?? "").trim()).filter(Boolean);
    if (!list.length) return { ok: /** @type {false} */ (false), reason: "THEORY_NO_STANDARDS", detail: localize("filings.index.a_candidate_theory_names_the_standards", "a candidate theory names the standards it rests on") };
    const reads = this.standards && typeof this.standards.standardRead === "function"
      ? list.map((s) => this.#call(() => unstated(this.standards).standardRead({ id: s, viewer }))) : null;
    if (!reads || reads.some((r) => !r))
      return { ok: /** @type {false} */ (false), reason: "THEORY_STANDARD_UNREADABLE",
               detail: localize("filings.index.no_module_answers_a_standards_read", "no module answers a standard's read here, so the standards named cannot be read") };
    /* standards' own refusal (its NO_SUCH_STANDARD, C-112) passes through as it came, naming the standard. */
    const refused = reads.find((r) => r.ok === false);
    if (refused) return refused;
    const w = typeof why === "string" ? why.trim() : "";
    if (!w || w.length > THEORY_WHY_MAX)
      return { ok: /** @type {false} */ (false), reason: "THEORY_WHY_REFUSED", max: THEORY_WHY_MAX, detail: localize("filings.index.say_why_in_at_most_n_characters", "say why in at most {max} characters", { max: THEORY_WHY_MAX }) };
    /* END DEC-49 REGION is-theory-propose */
    const at = this.#when();
    return this.record.transact(() => {
      const minted = this.record.allocId("THY", at.slice(0, 4));
      /* record-core's answer is an id, or its `MintExhausted`, which alone carries `ok` (R62); a sequential prefix never exhausts. */
      if ("ok" in minted) return minted;
      const { id } = minted;
      this.sql.exec(`INSERT INTO theory_proposals (theory_id, action_id, packet_id, theory, remedy, standards, why, proposer, at)
                     VALUES (?,?,?,?,?,?,?,?,?)`, id, a.id, packetId, t, rem, json([...new Set(list)]), w, who, at);
      return { ok: /** @type {true} */ (true), proposal: { id, action: a.id, packet: packetId, theory: t, remedy: rem, standards: [...new Set(list)],
                                     why: w, label: proposalLabel(who, "theory"), at },
               evidence: false,
               says: word("filings.says.candidate_theory_remedy_stored") };
    });
  }

  /* ---------------------------------------------------------------- R32: a template from an approved draft */

  /** R32 (K922 (1)): a member starts a template draft from an approved filing draft (R6), or a draft of a new version of a
   *  named template, by handing the approved text and `from: {filing, sha}` to `filing-templates.templateDraft` (its R3)
   *  and answering its answer. A new template's `project` is the one the request names, else the action's, else the project the draft drew on (C65), its `kind` to the
   *  action's, its `use` to `file` and its `profiles` to those that give the action's kind (else `general`); the R26
   *  library is gone (K921), and its rows are `filing-templates`' to migrate (K927). */
  /* Its argument is left unstated (`TemplateSaveArgs` names what it is handed): stated, `filing-templates`' unstated
     `templateRead` and `templateDraft` arguments would refuse what it hands on (ARCH, "A conversion leaves unstated what
     a provider cannot yet take"). */
  templateSave({ filing = null, template = null, project = null, name = null, kind = null, use = null, profiles = null,
                 notes = null, author = null, viewer = null } = {}) {
    const d = this.#draft(filing, viewer);
    if (!d) return this.#noFiling(filing);
    /** @type {{ text: string, sha: string } | null} */
    const approved = this.#one(`SELECT text, sha FROM filing_approvals WHERE filing_id=?`, d.filing_id);
    /* DEC-49 REGION is-template-save */
    if (!approved) return { ok: /** @type {false} */ (false), reason: "TEMPLATE_FROM_UNAPPROVED", filing: d.filing_id,
                            detail: localize("filings.index.a_template_is_drafted_from_a_draft", "a template is drafted from a draft a member has approved") };
    /* END DEC-49 REGION is-template-save */
    const t = this.filingTemplates;
    if (!t || typeof t.templateDraft !== "function")
      return templatesRow({ ok: false, reason: "NO_SUCH_TEMPLATE", template: str(template),
                            detail: localize("filings.index.no_module_answers_the_templates_drafted", "no module answers the team's templates here, so no template can be drafted") });
    const named = template != null && template !== "";
    /* R67 (T51; DEC-377; R17): a filing that needs counsel first (the action's governing tier, now, is 3) is kept as a
       template only as a brief. `filing-templates` judges the kind's tier in the profiles (its R1); this judges the
       action's, which the draft's own tier (1 or 2 when it was prepared) no longer says once the action's was raised.
       The refusal is that module's own row for it (`TEMPLATE_TIER3_FILE`, its R1), answered as it gives it. A new
       template keeps the `use` it is asked for (`file` by default); a new version keeps its template's. */
    const act = this.#action(d.action_id, viewer);
    if (act && this.governingTier(act).tier === 3) {
      const read = named ? this.#call(() => t.templateRead({ template, viewer })) : null;
      const kept = named ? (read && read.ok !== false && read.template ? read.template.use : null) : use ?? "file";
      if (kept === "file")
        return templatesRow({ ok: false, reason: "TEMPLATE_TIER3_FILE", filing: d.filing_id, kind: unstated(d).kind || act.kind || null,
                              detail: localize("filings.index.a_filing_that_needs_counsel_first_is_kept_only_as_a_brief",
                                "this filing needs counsel first (the governing tier is 3): it is kept as a template only as a brief (use: brief)") });
    }
    const defaults = {};
    if (!named) {
      const v = this.#view();
      const actionKind = unstated(d).kind || (this.#action(d.action_id, viewer) || {}).kind || null;
      const entry = v.view && Array.isArray(v.view.action_kinds) ? v.view.action_kinds.find((k) => k.kind === (kind ?? actionKind)) : null;
      const givers = entry ? [entry.profile, ...(Array.isArray(entry.bases) ? entry.bases.map((b) => b.profile) : [])].filter(Boolean) : [];
      /* C65 (T51): the project the request names, else the action's, else the basis's, as the module's other acts take it
         (`a.project || basis.project`): an action resting on no determination has none in its basis */
      defaults.project = str(project) || str(act && act.project) || str((parse(d.basis) || {}).project) || null;
      defaults.kind = kind ?? actionKind;
      defaults.use = use ?? "file";
      defaults.profiles = profiles ?? (givers.length ? [...new Set(givers)] : "general");
      defaults.name = name;
    }
    return t.templateDraft({ ...(named ? { template } : defaults), text: approved.text, notes,
                             from: { filing: d.filing_id, sha: approved.sha }, author, viewer });
  }

  /* ---------------------------------------------------------------- R15, R21: the available-actions block */

  /** R15's block for these live determinations: the kinds of the view against each determination's offices, each with
   *  its tier and words; for Tier 3 kinds the standards, the factual basis, the counsel sentence and the legal
   *  organisations; the risk classification in the metadata. Never a template or packet content. */
  /* `v` is left as `#view` answers it, as `governingTier` leaves it: stated, a kind's optional `tier` read through
     `[1, 2, 3].includes` and the view read in closures would need a run-time check (ARCH, "A conversion leaves unstated
     what a provider cannot yet take"). */
  /** @param {readonly DetSeen[]} dets */
  #block(dets, v) {
    const kinds = (v.view && Array.isArray(v.view.action_kinds) ? v.view.action_kinds : []).map((k) => {
      const tier = [1, 2, 3].includes(k.tier) ? k.tier : "undetermined";
      const out = { kind: k.kind, label: k.label ?? null, tier, words: TIER_WORDS[tier], source: `profile:${k.profile}/action_kinds/${k.kind}` };
      if (tier === 3) {
        const orgs = (Array.isArray(v.view.legal_organisations) ? v.view.legal_organisations : [])
          .filter((o) => Array.isArray(o.evaluates) && o.evaluates.includes(k.kind))
          .map((o) => ({ name: o.name, contacts: o.contacts, source: `profile:${o.profile}/legal_organisations` }));
        out.counsel = COUNSEL_SENTENCE;
        out.legal_organisations = orgs;
        if (!orgs.length) out.legal_organisations_says = word("filings.profile_names_legal");
      }
      return out;
    });
    const offices = Array.isArray(v.view && v.view.counterparties) ? v.view.counterparties : [];
    const tier3 = kinds.some((k) => k.tier === 3);
    return {
      kinds,
      metadata: { risk_classification: Object.fromEntries(kinds.map((k) => [k.kind, k.tier])) },
      determinations: dets.map((d) => {
        const actor = isObj(d.act && d.act.actor) ? unstated(d.act.actor) : {};
        const match = offices.find((o) => o.role === actor.role && o.body === actor.body) || null;
        return {
          determination: d.id,
          office: { role: actor.role ?? null, body: actor.body ?? null,
                    in_profile: !!match, ...(match ? { level: match.level ?? null, elected: match.elected ?? null } : {}),
                    says: match ? word("filings.says.office_active_profile") : word("filings.says.office_active_profile_lists") },
          ...(tier3 ? { tier3: {
            standards: d.standards.filter((s) => s.outcome === "noncompliant").map((s) => s.id),
            factual_basis: d.findings.map((f) => ({ finding: f.id, case: f.case ?? null, edition: f.edition ?? null })),
            counsel: COUNSEL_SENTENCE } } : {}),
          /* R27 (DEC-36): what conformance withheld from the viewer is left out; this states only that it was. */
          ...(d.withheld ? { out_of_view: true } : {}),
        };
      }),
      says: !v.view ? word("filings.says.kind_listed", { why: v.why })
        : dets.length ? word("filings.says.kinds_group_pursue") : word("filings.says.live_determination_rests"),
    };
  }

  /** R21: R15's block for one determination, for `escalation` (its R8). */
  /** @param {AvailableActionsArgs} [args] */
  availableActions({ determination = null, viewer = null } = {}) {
    /* DEC-49 REGION is-available-actions */
    const raw = this.conformance && typeof this.conformance.determinationRead === "function"
      ? this.#call(() => unstated(this.conformance).determinationRead({ id: str(determination), viewer })) : null;
    if (!raw)
      return { ok: /** @type {false} */ (false), reason: "DETERMINATION_UNREADABLE", determination: str(determination),
               detail: localize("filings.index.no_module_answers_a_determinations_read", "no module answers a determination's read here, so none is readable") };
    /* conformance's own refusal (its NO_SUCH_DETERMINATION) passes through as it came: absent and unseen, one answer. */
    if (raw.ok === false) return raw;
    const d = this.#det(determination, viewer);
    /* END DEC-49 REGION is-available-actions */
    return { ok: /** @type {true} */ (true), determination: d.id, live: d.live, ...this.#block([unstated(d)], this.#view()) };
  }

  /** R15: the block `public-read` carries beside a published case edition (its R8, was publication R36; K651): the live determinations of the
   *  case's own project resting on any of its findings, read by the plane. */
  /** @param {EvidenceBlockArgs} [args] */
  evidenceBlock({ caseId = null, edition = null, findings = [] } = {}) {
    /** @type {Row | null} publication's `cases` (its R40), a read contract joined here, read column by column */
    const owner = this.#one(`SELECT project_id FROM cases WHERE case_id=?`, String(caseId ?? ""));
    const seen = new Map();
    if (this.conformance && typeof this.conformance.determinationsFor === "function")
      for (const f of Array.isArray(findings) ? findings : []) {
        const page = this.#call(() => unstated(this.conformance).determinationsFor({ finding: f, live: true, viewer: MACHINE_READER }));
        for (const it of page && page.ok !== false && Array.isArray(page.items) ? page.items : []) {
          const id = str(isObj(it) ? it.id : it);
          if (!id || seen.has(id)) continue;
          const d = this.#det(id, MACHINE_READER);
          if (!d || !d.live) continue;
          if (owner && d.project && d.project !== owner.project_id) continue;
          if (!d.findings.some((x) => x.case === caseId)) continue;
          seen.set(id, d);
        }
      }
    const dets = [...seen.values()].sort((a, b) => (a.id < b.id ? -1 : 1));
    const b = this.#block(dets, this.#view());
    if (!this.conformance || typeof this.conformance.determinationsFor !== "function")
      return { case: caseId, edition, ...b, determinations_read: false,
               says: word("filings.says.module_answers_determinations") };
    return { case: caseId, edition, ...b, determinations_read: true };
  }
}

/* The one instance per host, and so `filingsOf`'s answer: a `Filings`. Its services' answers are the ones the code
   builds; a caller reads a union's members after the check that tells them apart. */
/** @type {WeakMap<FilingsHost, Filings>} */
const instances = new WeakMap();

/** K61: the one instance per host, created on the first call with `deps`. It creates its tables, declares them to purge
 *  (K23, R19) and registers the available-actions block with `public-read` (its R8, was publication R36; K651; R15).
 *  @param {FilingsHost} host @param {FilingsDeps | null} [deps] read on the first call for that host only
 *  @returns {Filings} */
export function filingsOf(host, deps) {
  let f = instances.get(host);
  if (!f) {
    const d = deps || {};
    const storage = d.storage || host.storage;
    const record = d.record || recordOf(host);
    f = new Filings({ ...d, host, storage, record });
    const made = f;
    instances.set(host, f);
    f.migrate();
    record.declarePurge("filings", unstated(FILINGS_TABLES));
    f.publicRead.registerEvidenceBlock("filings", "available_actions", (arg) => made.evidenceBlock(arg));
    /* R64 (case-inputs R19; N880 (U4)): once per host, as `action-replies` registers its open requests (case-inputs R8): the
       `case-inputs` handed in, or the host's own when the composition root's environment is handed in. A source already
       held (`PROVIDER_DECLARED`) stands. */
    /** @type {CaseInputs | null} */
    let ci = null;
    if (d.caseInputs !== null && (d.caseInputs || d.env)) {
      try { ci = unstated(d.caseInputs) || caseInputsOf(host); } catch { ci = null; }
    }
    if (ci && typeof ci.registerMinutesComparisons === "function")
      ci.registerMinutesComparisons("filings", { minutesComparisonsOn: (args) => made.minutesComparisonsOn(args || {}) });
  }
  return f;
}

/** Which purge declaration names one of this module's tables (record-core R21: each owner declares its own).
 *  @param {string | { readonly name?: unknown } | null | undefined} t a table's name, or a declaration naming one
 *  @returns {boolean} */
export function filingsOwns(t) {
  const name = typeof t === "string" ? t : t && t.name;
  return FILINGS_TABLES.some((x) => x.name === name);
}

/** The module's ops (K3), as entries of the plane's one op map, which the plane composes and control-plane's routes
 *  spread (`control-plane/dispatch.mjs`). `viewer` and `author` are the control plane's stamps, read from the query after
 *  the body, so a caller's own copy never wins. */
/* T45: the marks a member states at preparation, read from the body (R34, R37, R39, R43, R44, R48). */
/** @param {JsonObject} b the op's request body */
const marksOf = (b) => ({ voice: b.voice ?? null, audience: b.audience ?? null, language: b.language ?? null,
                          own_doing: b.own_doing ?? null, names_pending: b.names_pending ?? null, textcheck: b.textcheck ?? null });

/** @param {Filings} f @param {URL} url the request, its query carrying the control plane's stamps
 *  @param {unknown} body the op's request body as sent */
export function filingsOps(f, url, body) {
  /** @param {string} k */
  const q = (k) => url.searchParams.get(k);
  /** @type {JsonObject} the op's request body, read member by member: this module's own door (R2) */
  const b = /** @type {JsonObject} */ (body && typeof body === "object" ? body : {});
  return {
    filingprepare: () => f.filingPrepare({ action: b.action ?? q("action"), template: b.template ?? q("template"),
                                           text: b.text ?? null, fills: b.fills ?? null, ...marksOf(b), preparer: q("author"), viewer: q("viewer") }),
    communicationprepare: () => f.communicationPrepare({ action: b.action ?? q("action"), text: b.text, purpose: b.purpose,
                                                         from: b.from ?? null, fills: b.fills ?? null, ...marksOf(b), preparer: q("author"),
                                                         viewer: q("viewer") }),
    templatesave: () => f.templateSave({ filing: b.filing ?? q("filing"), template: b.template ?? q("template"),
                                         project: b.project ?? null, name: b.name ?? null, kind: b.kind ?? null, use: b.use ?? null,
                                         profiles: b.profiles ?? null, notes: b.notes ?? null, author: q("author"), viewer: q("viewer") }),
    filingapprove: () => f.filingApprove({ filing: b.filing ?? q("filing"), text: b.text, release: b.release ?? null,
                                           resolutions: b.resolutions ?? null, textcheck: b.textcheck ?? null,
                                           author: q("author"), viewer: q("viewer") }),
    filingsecondapprove: () => f.filingSecondApprove({ filing: b.filing ?? q("filing"), author: q("author"), viewer: q("viewer") }),
    jointsignatory: () => f.jointSignatory({ filing: b.filing ?? q("filing"), organisation: b.organisation ?? null, body_sha: b.body_sha ?? null,
                                             account: b.account ?? null, author: q("author"), viewer: q("viewer") }),
    holdnoticeprepare: () => f.holdNoticePrepare({ place: b.place ?? null, preparer: q("author"), viewer: q("viewer") }),
    templatesforaction: () => f.templatesForAction({ action: q("action") ?? b.action ?? null, viewer: q("viewer") }),
    filingsent: () => f.filingRecordSent({ filing: b.filing ?? q("filing"), at: b.at ?? q("at"), medium: b.medium ?? null,
                                           artifactSha: b.artifactSha ?? b.artifact_sha ?? null, account: b.account ?? null,
                                           reference: b.reference ?? null,
                                           author: q("author"), viewer: q("viewer") }),
    counselpacket: () => f.counselPacket({ action: b.action ?? q("action"), counsel: b.counsel ?? null,
                                           template: b.template ?? q("template"), reason: b.reason, purpose: b.purpose ?? null,
                                           challenged: b.challenged ?? null, author: q("author"), viewer: q("viewer") }),
    counselpacketread: () => f.counselPacketRead({ id: q("id"), version: q("version"), viewer: q("viewer") }),
    counselpacketexport: () => f.counselPacketExport({ id: b.id ?? q("id"), version: b.version ?? q("version"),
                                                       author: q("author"), viewer: q("viewer") }),
    filingsfor: () => f.filingsFor({ action: q("action"), viewer: q("viewer") }),
    filingread: () => f.filingRead({ filing: b.filing ?? q("filing"), viewer: q("viewer") }),
    stakeatpreparation: () => f.stakeAtPreparation({ action: q("action") ?? b.action ?? null, viewer: q("viewer") }),
    theorypropose: () => f.theoryPropose({ packet: b.packet ?? null, action: b.action ?? null, theory: b.theory, remedy: b.remedy,
                                           standards: b.standards, why: b.why, proposer: q("author"), viewer: q("viewer") }),
    availableactions: () => f.availableActions({ determination: q("determination"), viewer: q("viewer") }),
  };
}

/* R68 (T51; K4168, K4202; op-declarations R80, R81; op-grades R49; test-support R15): the ops this module serves that the screens
   send, declared by their owner beside the ops map: each row's class, weight and description are the op's existing rows', its
   fields are what the arm reads. `filingrecordsent` is the name the screens send; the door resolves it to the arm `filingsent`
   (`OP_ALIASES`). What an arm refuses only in some cases (the words of a communication when its purpose names none to
   assemble; counsel at a governing tier of 3; the project of a template whose draft rested on no determination) is not
   a field it refuses without, so it is accepted and not required. */
const MEMBER_ACTS = ["admin", "member", "probe"];
const MARKS = ["voice", "audience", "language", "own_doing", "names_pending", "textcheck"];
export const DECLARED_OPS = Object.freeze({
  filingprepare: { classes: MEMBER_ACTS, mutating: true, weight: "reversible", description: "act.filingprepare.does",
    fields: { accepts: ["action", "template", "text", "fills", ...MARKS], requires: ["action"] } },
  communicationprepare: { classes: MEMBER_ACTS, mutating: true, weight: "undetermined",
    description: localize("filings.declared.communicationprepare", "a machine or a member prepares a draft message, briefing or statement for an action, stored apart and labeled as its preparer's; never sent until a member approves it (filings R23)"),
    fields: { accepts: ["action", "text", "purpose", "from", "fills", ...MARKS], requires: ["action", "purpose"] } },
  filingapprove: { classes: MEMBER_ACTS, mutating: true, weight: "terminal", description: "act.filingapprove.does",
    fields: { accepts: ["filing", "text", "release", "resolutions", "textcheck"], requires: ["filing"] } },
  filingrecordsent: { classes: MEMBER_ACTS, mutating: true, weight: "reasoned", description: "act.filingrecordsent.does",
    fields: { accepts: ["filing", "at", "medium", "artifact_sha", "artifactSha", "account", "reference"],
              requires: ["filing", "at", ["account", "artifact_sha", "artifactSha"]] } },
  filingsecondapprove: { classes: ["admin", "member"], machineClasses: [], mutating: true, weight: "terminal",
    description: localize("filings.declared.filingsecondapprove", "filing-directed: keyed by filing id; a member other than the approver records the second approval a project's setting asks, at most once; moves no bundle"),
    fields: { accepts: ["filing"], requires: ["filing"] } },
  jointsignatory: { classes: ["admin", "member"], machineClasses: [], mutating: true, weight: "undetermined",
    description: localize("filings.declared.jointsignatory", "filing-directed: keyed by (filing, partner organisation); a member records that the partner approved the same text by its own act; no shared plan is made; moves no bundle"),
    fields: { accepts: ["filing", "organisation", "body_sha", "account"], requires: ["filing", "organisation", "body_sha", "account"] } },
  counselpacket: { classes: MEMBER_ACTS, mutating: true, weight: "reasoned", description: "act.counselpacket.does",
    fields: { accepts: ["action", "counsel", "template", "reason", "purpose", "challenged"], requires: ["action", "reason"] } },
  holdnoticeprepare: { classes: MEMBER_ACTS, mutating: true, weight: "undetermined",
    description: localize("filings.declared.holdnoticeprepare", "a member prepares a plain notice telling members what to keep outside Civicsmith for a hold in place, assembled from the record and labeled as a draft; a member sends it by her own hand (filings R47)"),
    fields: { accepts: ["place"], requires: ["place"] } },
  templatesave: { classes: MEMBER_ACTS, mutating: true, weight: "undetermined",
    description: localize("filings.declared.templatesave", "draft-directed: a member starts a template draft from an approved filing draft, keyed by the draft; writes the template library's rows and moves no bundle"),
    fields: { accepts: ["filing", "template", "project", "name", "kind", "use", "profiles", "notes"], requires: ["filing", ["name", "template"]] } },
});
