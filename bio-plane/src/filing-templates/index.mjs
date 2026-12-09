/* filing-templates — the group's governed library of filing templates (requirements:
 * `build/requirements/filing-templates.md`; Bob's direction K903 (6), his answers K921 and K924; the design
 * `build/plan/draft-filing-templates.md` §3 as §5 amends it; BOB's readings K927).
 *
 * A template is wording, with named blanks, that a group may file in its own name (`use: file`, Tier 1 and 2 kinds) or
 * send to counsel as the basis of a briefing (`use: brief`, any tier). It is versioned, never edited: a version's text
 * is revised while it is a draft (every revision kept), then fixed when it goes to review; members review it, and
 * professionals review it through a revocable grant; a member who is not its sole author approves it after the
 * reviews its tier requires. Every approved version is offered for a filing (an earlier one reads `updated`), the
 * latest by default; a retired template offers none. A machine proposes wording and comments, labelled, and nothing
 * else (R22). The profile's templates are read here as approved versions, read-only (R15), and since T45 offered only
 * when attributed as v0.2 rule 11 asks, each by its own name (R26), never a court petition (R28). It also publishes the
 * closed set of blanks every template and filing uses (R19, `./blanks.mjs`). T48 (R33): it holds the quoting sentence a
 * request for comment carries and its one check, `rfcQuotingRefusal`, which approving a file version and offering a
 * profile template of that kind both answer through.
 *
 * A NEW MODULE (T21, layer 9; K921). Copied from `filings` (K624 (1)): `FILING_BLANKS` and `FILING_TEXT_MAX`
 * (`./blanks.mjs`), `templateSave`'s checks (name, kind, text, tier, name taken) into R1 and R2's judges, `templatesFor`'s
 * read into R14's, and the library's rows (`./checks.mjs`); `filings`' T21 job deleted its copies. Its migration takes
 * every template `filings` R26 saved as a draft of origin `group` (K927): offered only once reviewed and approved.
 *
 * REACHED as `filingTemplatesOf(host, deps)` (K61): one instance per host, created on the first call. At creation it
 * creates its tables, declares them to record-core's purge (R17), registers its opaque ids' seed and runs the migration.
 * `deps` (each reached through its factory on the same host unless given; a test passes its own):
 *   record          layer 2: `transact`, `mintOpaqueId`, `getSetting` (the active profiles), `declarePurge`,
 *                   `registerMintSeed`.
 *   membership      `isJoinedParticipant`, `isProjectOwner` (R54), `isAdministrator` (R64), `memberFacts` (R68),
 *                   `expertiseList` (R24), `inSight` (R80), `positionalMember` (R76); and `viewerPredicate` (R43).
 *   jurisdictions   `get` (default the module itself): R1's profiles and tiers, R15's templates.
 *   now             the instance clock, milliseconds (default `env.BIO_NOW_MS`, else the wall clock).
 *
 * READ CONTRACTS: record-core's `bundles`, through membership's sight; `filings`' `filing_templates` (its retired R26
 * library's table, written by nothing since T21; K986), read by the migration only, never written. No place, law,
 * venue or wording is named here (R18). */

import { recordOf, stampInstant, mintExhausted } from "../record-core/index.mjs";
import { membershipOf, viewerPredicate } from "../membership/index.mjs";
import * as jurisdictionsModule from "../../../jurisdictions/index.mjs";
import { isMachineIdentity } from "../record-grammar/actors.mjs";
import { proposalLabel } from "../record-grammar/labels.mjs";
import { sha256HexSync } from "../record-grammar/sha256.mjs";
import { RISK_TIERS, PRODUCT_KINDS } from "../action-grammar/index.mjs";
import { FILING_BLANKS, FILING_TEXT_MAX, blanksOf } from "./blanks.mjs";
import { word, localize } from "../setup-words/index.mjs";
import { FILING_TEMPLATE_CHECKS, rowOf } from "./checks.mjs";
import { FILING_TEMPLATES_TABLES, FILING_TEMPLATES_MINT_SEED, migrateFilingTemplates } from "./schema.mjs";
/** @import { RecordCore, RecordStorage, SqlHandle, SqlValue, Row, MintExhausted } from '../record-core/index.mjs' */
/** @import { Membership } from '../membership/index.mjs' */
/** @import { Profile, ActionKind, Template as ProfileTemplate } from '../../../jurisdictions/types.mjs' */
/** @import { ProposalLabel } from '../record-grammar/labels.mjs' */
/** @import { BlanksHeld } from './blanks.mjs' */

/* ---------------------------------------------------------------- the kinds this module states */

/** A value as JSON carries it, read back from a JSON column this module wrote (R2: its own channel).
 *  @typedef {string | number | boolean | null | JsonList | JsonFields} Json */
/** @typedef {Json[]} JsonList */
/** A JSON object read back from this module's own columns, member by member. @typedef {{[key: string]: Json}} JsonFields */
/** An object a caller hands in, read member by member (R2: a caller's argument, guarded here).
 *  @typedef {{readonly [name: string]: unknown}} Members */

/** A member as an act records them: their id and their name at the time (R16). @typedef {{id: string, name: string}} Who */
/** A version's state (R21). @typedef {"draft" | "in_review" | "approved" | "updated" | "withdrawn"} VersionState */
/** A template's tier: the strictest its profiles state for its kind, or `undetermined` (the Terms).
 *  @typedef {1 | 2 | 3 | "undetermined"} Tier */
/** A template's profiles: the ids it is written for, or `general` (R1). @typedef {"general" | string[]} Profiles */
/** A template's scope: its project's, or the group's once widened (R1, R10). @typedef {"group" | {project: string | null}} Scope */
/** A template's widening or retirement (R10, R11): who and when, with the event's detail as stored (`from`, `reason`).
 *  @typedef {{[key: string]: Json, by: Who, at: string}} Ending */
/** A group template, read from its row and its events (R1, R10, R11). Its origin is `group` (`imported` is reserved and
 *  never written in this version).
 *  @typedef {{id: string, origin: "group" | "imported", kind: string | null, use: string, profiles: Profiles, name: string,
 *    project: string | null, bundle_id: string | null, scope: Scope, widened: Ending | null, retired: Ending | null,
 *    created_at: string, created_by: Who, migrated_from: string | null}} GroupTemplate */
/** A profile's template, as R15 reads it: an approved version of origin `profile`, scope `group`, read-only.
 *  @typedef {{id: string, origin: "profile", kind: string, use: string, profiles: string[], name: string, scope: "group",
 *    project: null, bundle_id: null, widened: null, retired: null, created_at: string, profileTemplate: ProfileTemplate,
 *    court: boolean, tier: Tier}} ProfileEntry */
/** A template of either origin. @typedef {GroupTemplate | ProfileEntry} Template */
/** A version a caller may see: its template and number. @typedef {{t: Template, n: number}} Resolved */

/** One stored event of a template or a version (R7, R10, R11), as this module wrote it.
 *  @typedef {{version: number | null, event: string, actor: string, actor_name: string, detail: string | null, at: string}} EventRow */
/** A version's latest revision: its text and sha (R2, R4). @typedef {{text: string, sha: string}} Revision */
/** A proposal as stored (R6). @typedef {{proposal_id: string, template_id: string | null, kind: string | null, text: string,
 *    sha: string, why: string, proposer: string, run: string | null, model: string | null, skill_pack: string | null,
 *    at: string}} ProposalRow */
/** A review grant as stored (R8). @typedef {{grant_id: string, template_id: string, version: number, bundle_id: string | null,
 *    recipient: string, organisation: string}} GrantRow */
/** A grant's open door: the grant, its template and version (R8, R9). @typedef {{grant: GrantRow, t: GroupTemplate, n: number}} Door */

/** R5: one who wrote the version: a member who revised it, or the run whose proposal was adopted.
 *  @typedef {{kind: "member", member: string, name: string, at: string}
 *    | {kind: "run", proposal: string, run: string | null, model: string | null, skill_pack: string | null,
 *       label: ProposalLabel<string>, at: string}} Contributor */
/** A professional reviewer through a grant (R8, R9): the grant, as the recipient stated themselves.
 *  @typedef {{grant: string, name: string, organisation: string | null, credential: string | null, credential_says: string}} GrantReviewer */
/** A member reviewer (R9), with their expertise as recorded at the review. @typedef {{id: string, name: string, expertise: Json}} MemberReviewer */
/** R9: one review of a group version, marked whether it stands.
 *  @typedef {{kind: string, outcome: string, scope: string, comment: string | null, sha: string, at: string,
 *    reviewer: GrantReviewer | MemberReviewer, stands: boolean}} Review */
/** R15: a profile review's reviewer, as the profile names them. @typedef {{name: string, organisation?: string,
 *    credential?: string, credential_says?: string}} ProfileReviewer */
/** R15: one review a profile template carries, as the profile states it.
 *  @typedef {{kind: string, outcome: string, scope: string, comment: null, at: string | null, stands: true,
 *    reviewer: ProfileReviewer}} ProfileReview */
/** What `#summary` counts: a review's `kind` and `outcome`, and whether it stands on a sha.
 *  @typedef {{kind: string, outcome: string, stands: boolean, sha?: string}} Counted */
/** R9, R10: the standing reviews counted by kind and by outcome; a kind or outcome outside these is counted under its
 *  own name as well.
 *  @typedef {{[kindOrOutcome: string]: number, member: number, professional: number, no_concerns: number, concerns: number,
 *    changes_requested: number}} Summary */
/** R12: one edit of a draft's notes. @typedef {{text: string, by: {id: string, name: string | null} | null, carried: boolean,
 *    at: string}} NoteEdit */
/** R12: a note added after draft. @typedef {{text: string, by: Who, at: string}} NoteAdded */
/** R12: a version's notes. @typedef {{text: string, carried: boolean, edits: NoteEdit[], added: NoteAdded[]}} Notes */
/** R10: a group version's approval: who and when, with the approval's detail as stored (tier, tier_words, profiles,
 *  reason, sha). @typedef {{[key: string]: Json, by: Who, at: string}} Approval */
/** R11: how a group version ended: withdrawn, or with its retired template.
 *  @typedef {{ending: "withdrawn", by: Who, at: string, reason: Json} | ({ending: "retired"} & Ending)} Ended */
/** R7, R20: a member asked to review. @typedef {{member: string, name: string, asked_by: Who, at: string}} Reviewer */
/** R4: one revision as a version lists it. @typedef {{sha: string, by: Who, adopted?: string, at: string}} RevisionListed */
/** R2: a group version whole, with its attribution (R5, R9, R10, R12, R16).
 *  @typedef {{id: string, template: string, version: number, text: string, sha: string, state: string, notes: Notes,
 *    author: Who, contributors: Contributor[], derived_from: Json, reviews: Review[], reviews_summary: Summary,
 *    approved: Approval | null, updated_by: string | null, ended: Ended | null, submitted: {by: Who, at: string} | null,
 *    reviewers: Reviewer[], revisions: RevisionListed[], created_at: string}} GroupVersion */
/** R15: a profile template's approval, as the profile states it.
 *  @typedef {{by: {name: string}, at: string | null, tier: Tier, profiles: string[], reason: null, basis: string | null,
 *    profile: string | undefined}} ProfileApproval */
/** R15: a profile template as an approved version, with the attribution the profile carries.
 *  @typedef {{id: string, template: string, version: number, text: string, sha: string, state: "approved", notes: Notes,
 *    author: {name: string}, contributors: Array<{kind: "member", name: string}>, derived_from: null, reviews: ProfileReview[],
 *    reviews_summary: Summary, approved: ProfileApproval, updated_by: null, ended: null, submitted: null, reviewers: never[],
 *    revisions: never[], created_at: string | null, sources: Array<{citation: string}>, purpose: string | null}} ProfileVersion */
/** A version whole, of either origin. @typedef {GroupVersion | ProfileVersion} VersionView */
/** R14: a version as a list shows it. @typedef {{id: string, version: number} & ListedMeta} Listed */
/** R14: what a list shows of a version beside its id and number.
 *  @typedef {{state: string, author: Who | {name: string},
 *    contributors: Contributor[] | Array<{kind: "member", name: string}>, reviews: Summary,
 *    approved: {by: Who | {name: string}, at: string | null, tier: Json | undefined, reason: Json} | null, created_at: string | null,
 *    updated_by?: string, ended?: Ended, default?: true}} ListedMeta */
/** R14: a template's head, as a list or a read shows it.
 *  @typedef {{id: string, kind: string | null, use: string, profiles: Profiles, name: string, scope: Scope, origin: string,
 *    retired?: Ending, written_for?: boolean, versions?: Listed[]}} Head */
/** R3: where a draft's words came from: an approved filing draft and its sha (through `filings` only), a version, or a
 *  proposal. @typedef {{filing: string | null, sha: string} | {version: string} | {proposal: string}} Derived */
/** R3: a draft's source as read: what it is derived from, its text (none for a filing's, whose text comes with it), and
 *  the proposal it adopts. @typedef {{derived: Derived, text: string | undefined, proposal?: string}} Source */
/** What `templateDraft` is handed (R3); `author` and `viewer` are the control plane's stamps. Each is guarded here.
 *  @typedef {{template?: unknown, project?: unknown, kind?: unknown, use?: unknown, profiles?: unknown, name?: unknown,
 *    text?: unknown, from?: unknown, notes?: unknown, author?: unknown, viewer?: unknown, via?: unknown}} DraftArgs */
/** R3: a new draft. @typedef {{ok: true, template: string, version: string, sha: string, state: "draft",
 *    derived_from?: Derived, says: string}} Drafted */
/** What `templateRevise` is handed (R4, R12). @typedef {{version?: unknown, text?: unknown, adopt?: unknown, notes?: unknown,
 *    author?: unknown, viewer?: unknown}} ReviseArgs */
/** R4: a draft revised. @typedef {{ok: true, version: string, sha: string, state: "draft", adopted?: string,
 *    revisions: number}} Revised */
/** What `templatePropose` is handed (R6); `proposer` is the control plane's stamp.
 *  @typedef {{template?: unknown, kind?: unknown, text?: unknown, why?: unknown, proposer?: unknown, viewer?: unknown,
 *    run?: unknown, model?: unknown, skill_pack?: unknown}} ProposeArgs */
/** R6: a proposal stored, labelled. @typedef {{ok: true, proposal: {id: string, template: string | null, kind: string | null,
 *    sha: string, why: string, at: string, label: ProposalLabel<string>}, evidence: false, says: string}} Proposed */
/** What `templateSubmit` is handed (R7). @typedef {{version?: unknown, reviewers?: unknown, author?: unknown,
 *    viewer?: unknown}} SubmitArgs */
/** R7: a draft in review. @typedef {{ok: true, version: string, state: "in_review", sha: string,
 *    reviewers: Array<{member: string, name: string}>, grants: string[]}} Submitted */
/** What `templateReviewGrant` is handed (R8); `secretSha` is the control plane's fingerprint of the secret it made.
 *  @typedef {{version?: unknown, recipient?: unknown, organisation?: unknown, secretSha?: unknown, by?: unknown,
 *    viewer?: unknown}} GrantArgs */
/** R8: a review grant opened. @typedef {{ok: true, grant: string, version: string, recipient: string, organisation: string,
 *    by: Who, at: string, says: string}} GrantOpened */
/** What `templateGrantRevoke` is handed (R8). @typedef {{grant?: unknown, by?: unknown, viewer?: unknown}} RevokeArgs */
/** R8: a grant's revocation, the first one recorded. @typedef {{ok: true, grant: string, existed: boolean,
 *    revoked: {by: Who, at: string}}} Revoked */
/** What `templateReview` is handed (R9); through a grant's door, `secretSha`.
 *  @typedef {{version?: unknown, outcome?: unknown, scope?: unknown, comment?: unknown, credential?: unknown, sha?: unknown,
 *    author?: unknown, secretSha?: unknown, viewer?: unknown}} ReviewArgs */
/** A member's expertise as a review records it (R9). @typedef {{label: string, confirmed: boolean}} Expertise */
/** R9: who reviews: the grant's recipient, or a member with their expertise.
 *  @typedef {{kind: "professional", id: string, name: string, organisation: string}
 *    | {kind: "member", id: string, name: string, expertise: Expertise[]}} Reviewing */
/** R9: a review recorded. @typedef {{ok: true, version: string, review: {kind: "professional" | "member", outcome: string,
 *    scope: string, sha: string, at: string, reviewer: {grant: string, name: string, organisation: string,
 *    credential: string | null, credential_says: string} | {id: string, name: string, expertise: Expertise[]}}}} Reviewed */
/** What `templateApprove` is handed (R10); `widen` is `true`, `"true"`, `"1"` or `1` to widen.
 *  @typedef {{version?: unknown, widen?: unknown, reason?: unknown, by?: unknown, viewer?: unknown}} ApproveArgs */
/** R10: an approval's detail, as stored and answered. @typedef {{tier: Tier, tier_words: string | null, profiles: Profiles,
 *    reason: string | null, sha: string}} ApprovalDetail */
/** R10: a version approved; the earlier approved one, if any, is `updated`.
 *  @typedef {{ok: true, version: string, state: "approved", approved: {by: Who, at: string} & ApprovalDetail,
 *    updated: string | null, says: string}} Approved */
/** R10: a project template widened to the group, or already widened.
 *  @typedef {{ok: true, template: string, existed: boolean, widened: Ending, scope: "group"}} Widened */
/** What `templateRetire` is handed (R11). @typedef {{template?: unknown, version?: unknown, reason?: unknown, by?: unknown,
 *    viewer?: unknown}} RetireArgs */
/** R11: a template retired. @typedef {{ok: true, template: string, retired: {by: Who, at: string, reason: string},
 *    says: string}} Retired */
/** R11: a version withdrawn. @typedef {{ok: true, version: string, state: "withdrawn",
 *    withdrawn: {by: Who, at: string, reason: string}}} Withdrawn */
/** What `templateComment` is handed (R12, R13); `note` is `true`, `"true"`, `"1"` or `1` for a note.
 *  @typedef {{template?: unknown, version?: unknown, text?: unknown, note?: unknown, author?: unknown, secretSha?: unknown,
 *    viewer?: unknown}} CommentArgs */
/** R13: who comments: a grant's recipient, a labelled run, or a member.
 *  @typedef {{kind: "grant", id: string, name: string, organisation: string}
 *    | {kind: "run", id: string, name: string, label: ProposalLabel<string>}
 *    | {kind: "member", id: string, name: string}} Commenter */
/** R13: a comment's author as stored. @typedef {{kind: string, id: string, name: string, organisation: string | null,
 *    label?: undefined}} StoredCommenter */
/** R13: a comment's author as acting or as stored, read for its attribution. @typedef {Commenter | StoredCommenter} CommentBy */
/** R13: a comment's attribution. @typedef {{kind: "grant", grant: string, name: string, organisation: string | null | undefined}
 *    | {kind: "run", label: ProposalLabel<string>} | {kind: "member", id: string, name: string}} CommentAuthor */
/** R13: a comment recorded. @typedef {{ok: true, comment: {template: string, version: string, text: string, note: boolean,
 *    by: CommentAuthor, at: string}}} Commented */
/** What `templateComments` is handed (R13). @typedef {{template?: unknown, version?: unknown, limit?: unknown, author?: unknown,
 *    secretSha?: unknown, viewer?: unknown}} CommentsArgs */
/** R13: a template's or a version's comments, newest last.
 *  @typedef {{ok: true, template: string, version?: string, limit: number, truncated: boolean,
 *    comments: Array<{version: string, text: string, note: boolean, by: CommentAuthor, at: string}>}} CommentsRead */
/** What `templatesFor` is handed (R14). @typedef {{kind?: unknown, profile?: unknown, use?: unknown, state?: unknown,
 *    viewer?: unknown}} ListArgs */
/** R14: the templates the viewer may see. @typedef {{ok: true, state: string, kind: string | null, profile: string | null,
 *    use: string | null, templates: Head[], truncated: boolean}} TemplatesListed */
/** R6, R14: an open proposal as listed. @typedef {{id: string, template: string | null, kind: string | null, text: string,
 *    sha: string, why: string, at: string, label: ProposalLabel<string>}} ProposalListed */
/** R14: the open proposals. @typedef {{ok: true, state: "proposed", kind: string | null, truncated: boolean,
 *    proposals: ProposalListed[], says: string}} ProposalsListed */
/** What `templateRead` is handed (R14, R15). @typedef {{template?: unknown, version?: unknown, author?: unknown,
 *    secretSha?: unknown, viewer?: unknown}} ReadArgs */
/** R14: a proposal adopted into a version. @typedef {{id: string, sha: string, why: string, at: string,
 *    label: ProposalLabel<string>}} AdoptedListed */
/** R14, R15: one version whole, with its template's head, whether it is offered and why not.
 *  @typedef {{ok: true, template: Head, version: VersionView & {proposals_adopted: AdoptedListed[]}, comments: number,
 *    offered: boolean, default?: true, not_offered?: TemplateRefusal, blank_unknown?: TemplateRefusal}} TemplateReadAnswer */
/** What `offeredVersion` is handed (R25, R26). @typedef {{template?: unknown, name?: unknown, project?: unknown,
 *    version?: unknown, viewer?: unknown}} OfferArgs */
/** R25: the version offered, with its metadata as R14 lists it. @typedef {{ok: true, template: string, version: string,
 *    number: number, use: string, kind: string | null, profiles: Profiles, origin: "group" | "imported" | "profile",
 *    name: string, sha: string, text: string} & ListedMeta} Offered */
/** What `templateByHandle` is handed (R34). @typedef {{name?: unknown, project?: unknown, version?: unknown,
 *    viewer?: unknown}} ByHandleArgs */
/** R34: the text of the version a handle names, as R25 offers it. @typedef {{ok: true, template: string, version: string,
 *    sha: string, name: string, origin: "group" | "imported" | "profile", default: boolean, text: string, blanks: string[],
 *    label: string | null}} ByHandle */
/** What `unofferedFor` is handed (R35). @typedef {{kind?: unknown, viewer?: unknown}} UnofferedArgs */
/** R35: a profile template not offered for want of attribution. @typedef {{handle: string | null, name: string,
 *    lacks: string[]}} Unoffered */
/** What `reviewsRequested` is handed (R20). @typedef {{after?: unknown, limit?: unknown, viewer?: unknown}} RequestedArgs */
/** R20: one (version, member) pair asked to review. @typedef {{template: string, version: string, name: string,
 *    kind: string | null, project: string | null, member: string, member_name: string, asked_by: Who,
 *    asked_at: string}} ReviewAsked */
/** R20: a page of the reviews asked. @typedef {{ok: true, items: ReviewAsked[], limit: number, truncated: boolean,
 *    cursor: string | null}} ReviewsAsked */
/** The acts and reads the ops call, as `FilingTemplates` answers them.
 *  @typedef {{readonly templateDraft: (args?: DraftArgs) => Drafted | TemplateRefusal | MintExhausted,
 *    readonly templateRevise: (args?: ReviseArgs) => Revised | TemplateRefusal,
 *    readonly templatePropose: (args?: ProposeArgs) => Proposed | TemplateRefusal | MintExhausted,
 *    readonly templateSubmit: (args?: SubmitArgs) => Submitted | TemplateRefusal,
 *    readonly templateReviewGrant: (args?: GrantArgs) => GrantOpened | TemplateRefusal | MintExhausted,
 *    readonly templateGrantRevoke: (args?: RevokeArgs) => Revoked | TemplateRefusal,
 *    readonly templateReview: (args?: ReviewArgs) => Reviewed | TemplateRefusal | NoTemplateGrant,
 *    readonly templateApprove: (args?: ApproveArgs) => Approved | Widened | TemplateRefusal | MintExhausted,
 *    readonly templateRetire: (args?: RetireArgs) => Retired | Withdrawn | TemplateRefusal,
 *    readonly templateComment: (args?: CommentArgs) => Commented | TemplateRefusal | NoTemplateGrant,
 *    readonly templateComments: (args?: CommentsArgs) => CommentsRead | TemplateRefusal | NoTemplateGrant,
 *    readonly templatesFor: (args?: ListArgs) => TemplatesListed | ProposalsListed | TemplateRefusal,
 *    readonly templateByHandle: (args?: ByHandleArgs) => ByHandle | TemplateRefusal,
 *    readonly templateRead: (args?: ReadArgs) => TemplateReadAnswer | TemplateRefusal | NoTemplateGrant}} TemplatesActs */
/** The ops this module answers, as entries of the plane's one route map.
 *  @typedef {{templatedraft: () => Drafted | TemplateRefusal | MintExhausted,
 *    templaterevise: () => Revised | TemplateRefusal,
 *    templatepropose: () => Proposed | TemplateRefusal | MintExhausted,
 *    templatesubmit: () => Submitted | TemplateRefusal,
 *    templatereviewgrant: () => GrantOpened | TemplateRefusal | MintExhausted,
 *    templategrantrevoke: () => Revoked | TemplateRefusal,
 *    templatereview: () => Reviewed | TemplateRefusal | NoTemplateGrant,
 *    templateapprove: () => Approved | Widened | TemplateRefusal | MintExhausted,
 *    templateretire: () => Retired | Withdrawn | TemplateRefusal,
 *    templatecomment: () => Commented | TemplateRefusal | NoTemplateGrant,
 *    templatecomments: () => CommentsRead | TemplateRefusal | NoTemplateGrant,
 *    templates: () => TemplatesListed | ProposalsListed | TemplateRefusal,
 *    templatebyhandle: () => ByHandle | TemplateRefusal,
 *    templateread: () => TemplateReadAnswer | TemplateRefusal | NoTemplateGrant}} TemplatesOps */
/** What R1's judge is handed: the template's own fields (a proposal for a kind hands its kind alone, R6).
 *  @typedef {{kind: unknown, use?: unknown, profiles?: Profiles, name?: unknown, project?: string | null}} ShapeArgs */

/** The fields a refusal of this module names beside its code and sentence; a caller of `blankUnknownRefusal` or
 *  `rfcQuotingRefusal` adds its own among them (`filings` names its `filing`).
 *  @typedef {{template?: string | null, version?: string, state?: string | null, kind?: string | null,
 *    profile?: string | null | undefined, name?: string | null, use?: string | null, max?: number, max_bytes?: number,
 *    blank?: string, blanks?: string[], sentence?: string, key?: string, lacks?: string[], outcomes?: readonly string[],
 *    states?: readonly string[], sha?: string, tier?: Tier, needs?: string, reviews?: Summary, grant?: string | null,
 *    reviewer?: string, retired?: Ending | null, ended?: Ended, filing?: string | null}} RefusalFields */
/** A refusal this module answers: its code, the sentence why, and the fields it names; one of this module's own codes
 *  carries its `code`, `check` and `translation` (DEC-49, `withRow`).
 *  @typedef {{ok: false, reason: string, detail: string, code?: string, check?: string, translation?: string}
 *    & RefusalFields} TemplateRefusal */
/** R8: the one dead answer through a grant's door.
 *  @typedef {{ok: false, reason: "NO_TEMPLATE_GRANT", code: "NO_TEMPLATE_GRANT", check: string, translation: string,
 *    detail: string}} NoTemplateGrant */
/** A value `withRow` may carry a row onto: an answer of this module's, or a refusal another module or a caller made.
 *  @typedef {{readonly ok?: boolean, readonly reason?: string, readonly code?: string, readonly check?: string}} Rowable */

export { FILING_BLANKS, FILING_TEXT_MAX, blanksOf } from "./blanks.mjs";
export { FILING_TEMPLATE_CHECKS, FILING_TEMPLATES_WORDS } from "./checks.mjs";
export { FILING_TEMPLATES_SCHEMA, FILING_TEMPLATES_TABLES } from "./schema.mjs";

/* ---------------------------------------------------------------- the vocabularies (R21) */

/** R21: a version's states (the Terms; K924: an earlier approved version is `updated`, never retired). */
export const TEMPLATE_STATES = Object.freeze(["draft", "in_review", "approved", "updated", "withdrawn"]);
/** R21: a template's uses. */
export const TEMPLATE_USES = Object.freeze(["file", "brief"]);
/** R21: a review's outcomes (R9). */
export const REVIEW_OUTCOMES = Object.freeze(["no_concerns", "concerns", "changes_requested"]);
/** The Terms: where a template comes from (`imported` reserved, never written in this version). */
export const TEMPLATE_ORIGINS = Object.freeze(["group", "profile", "imported"]);

/* ---------------------------------------------------------------- bounds */

export const TEMPLATE_NAME_MAX = 200;      // R1
export const TEMPLATE_NOTES_MAX = 8000;    // R12
export const PROPOSAL_WHY_MAX = 1000;      // R6
export const GRANT_FIELD_MAX = 200;        // R8
export const REVIEW_SCOPE_MAX = 200;       // R9
export const REVIEW_COMMENT_MAX = 4000;    // R9
export const REVIEW_CREDENTIAL_MAX = 200;  // R9
export const APPROVAL_REASON_MAX = 1000;   // R10
export const ENDING_REASON_MAX = 500;      // R11
export const COMMENT_MAX = 4000;           // R13
export const COMMENTS_MAX = 500;           // R13
export const TEMPLATES_FOR_MAX = 200;      // R14
export const REVIEWS_REQUESTED_MAX = 500;  // R20
/** The note a template migrated from `filings` carries (K921, K927). */
export const MIGRATED_NOTE = "kept before templates were reviewed (K921)";
/** R14: what `state` may ask for instead of the offered versions. */
export const TEMPLATES_STATES_LISTED = Object.freeze(["draft", "in_review", "withdrawn", "retired", "proposed"]);

const KIND_RE = /^[a-z][a-z0-9_]*$/;
const SHA_RE = /^[0-9a-f]{64}$/;
const VERSION_RE = /^(.+)@([1-9][0-9]*)$/;
const WELL_FORMED = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
/** A text's trimmed words, or null for anything else or a blank. @param {unknown} v @returns {string | null} */
const str = (v) => (typeof v === "string" && v.trim() ? v.trim() : null);
/** A value as this module writes it to a JSON column. @param {unknown} v @returns {string} */
const json = (v) => JSON.stringify(v ?? null);
/** What `JSON.parse` answers is JSON throughout, so only its outermost kind is asked (R2: text this module wrote).
 *  @param {unknown} v @returns {v is Json} */
const isJson = (v) => v === null || typeof v === "string" || typeof v === "number" || typeof v === "boolean" || typeof v === "object";
/** JSON text read back, or null when it is none (a value is read as `JSON.parse` reads it, as text).
 *  @param {unknown} s @returns {Json} */
const parse = (s) => { try { const v = JSON.parse(String(s)); return isJson(v) ? v : null; } catch { return null; } };
/** A JSON object read back, member by member: what a JSON column of this module's holds when it holds an object, else no
 *  members (as `(v || {})` reads it, a JSON column of this module's holding an object or nothing).
 *  @param {Json} v @returns {JsonFields} */
const fieldsOf = (v) => (v !== null && typeof v === "object" && !Array.isArray(v) ? v : {});
/** A list a caller hands in, read item by item; null for anything that is not one.
 *  @param {unknown} v @returns {unknown[] | null} */
const itemsOf = (v) => (Array.isArray(v) ? v : null);
/** A request's body read member by member: any object (R2: an op's own door). @param {unknown} v @returns {v is Members} */
const isBody = (v) => !!v && typeof v === "object";
/** A value the module's own reads guarantee, or a TypeError where they did not.
 *  @template T @param {T | null | undefined} v @param {string} what @returns {T} */
const sure = (v, what) => { if (v === null || v === undefined) throw new TypeError(`filing-templates: ${what}`); return v; };
/** @param {unknown} v @returns {v is Members} */
const isMembers = (v) => !!v && typeof v === "object" && !Array.isArray(v);
/** @param {string} s @returns {number} */
const utf8 = (s) => new TextEncoder().encode(s).length;
/** @param {unknown} v @param {number} max @returns {boolean} */
const oneLine = (v, max) => typeof v === "string" && !!v.trim() && v.trim().length <= max && !/[\n\r]/.test(v) && !WELL_FORMED.test(v);
/** @param {unknown} v @param {number} max @param {number} [min] @returns {boolean} */
const textUpTo = (v, max, min = 1) => typeof v === "string" && v.trim().length >= min && v.length <= max && !WELL_FORMED.test(v);
/** @param {unknown} v @param {number} dflt @param {number} max @returns {number} */
const clamp = (v, dflt, max) => { const n = Math.floor(Number(v)); return v !== null && v !== undefined && v !== "" && Number.isFinite(n) ? Math.min(Math.max(n, 1), max) : dflt; };
/** @param {unknown} v @returns {string[]} */
const listOf = (v) => (itemsOf(v) ?? (typeof v === "string" ? v.split(",") : [])).map((x) => String(x ?? "").trim()).filter(Boolean);
/** @type {readonly string[]} */
const OFFERED = Object.freeze(["approved", "updated"]);

/* Readers of this module's own rows (R2: its own tables, as it wrote them). */
/** A text column written NOT NULL. @param {SqlValue | undefined} v @returns {string} */
const textOf = (v) => String(v);
/** A text column that may be null. @param {SqlValue | undefined} v @returns {string | null} */
const textOrNull = (v) => (v === null || v === undefined ? null : String(v));
/** An integer column written NOT NULL. @param {SqlValue | undefined} v @returns {number} */
const numOf = (v) => Number(v);
/** An integer column that may be null. @param {SqlValue | undefined} v @returns {number | null} */
const numOrNull = (v) => (v === null || v === undefined ? null : Number(v));
/** A stored event. @param {Row} r @returns {EventRow} */
const eventRow = (r) => ({ version: numOrNull(r.version), event: textOf(r.event), actor: textOf(r.actor), actor_name: textOf(r.actor_name),
                           detail: textOrNull(r.detail), at: textOf(r.at) });
/** A stored proposal. @param {Row} r @returns {ProposalRow} */
const proposalRow = (r) => ({ proposal_id: textOf(r.proposal_id), template_id: textOrNull(r.template_id), kind: textOrNull(r.kind),
                              text: textOf(r.text), sha: textOf(r.sha), why: textOf(r.why), proposer: textOf(r.proposer),
                              run: textOrNull(r.run), model: textOrNull(r.model), skill_pack: textOrNull(r.skill_pack), at: textOf(r.at) });
/** A stored grant. @param {Row} r @returns {GrantRow} */
const grantRow = (r) => ({ grant_id: textOf(r.grant_id), template_id: textOf(r.template_id), version: numOf(r.version),
                           bundle_id: textOrNull(r.bundle_id), recipient: textOf(r.recipient), organisation: textOf(r.organisation) });
/** A group template's origin as its row holds it: `group`, or the reserved `imported`.
 *  @param {SqlValue | undefined} v @returns {"group" | "imported"} */
const groupOrigin = (v) => (v === "imported" ? "imported" : "group");
/** A group template's profiles as its row holds them: `general`, or the JSON list of the ids it was written for.
 *  @param {SqlValue | undefined} v @returns {Profiles} */
const profilesOf = (v) => {
  if (v === "general") return "general";
  const l = parse(v);
  return Array.isArray(l) && l.every((x) => typeof x === "string") ? l.map(String) : [];
};
/** A tier a profile states, when it is one of the three. @param {unknown} v @returns {1 | 2 | 3 | null} */
const tierIn = (v) => (v === 1 || v === 2 || v === 3 ? v : null);

/* DEC-49: a refusal of this module's own carries its code, its row and the member's translation; one another module
   answered passes through as it came. */
/** An answer as it came, or, for a refusal of one of this module's codes that carries no `check` yet, the same refusal
 *  with its `code`, `check` and `translation`.
 *  @template {Rowable} T
 *  @param {T} r
 *  @returns {T} */
export function withRow(r) {
  if (!r || typeof r !== "object" || r.ok !== false || typeof r.reason !== "string" || r.check) return r;
  const row = rowOf(r.reason);
  return row ? { ...r, code: r.code ?? r.reason, check: row.check, translation: row.translation } : r;
}
/** @param {string} code @param {string} detail @param {RefusalFields | null} [extra] @returns {TemplateRefusal} */
const refuse = (code, detail, extra) => withRow({ ok: false, reason: code, detail, ...(extra || {}) });

/** R8: THE ONE DEAD ANSWER through a grant's door. A secret never issued, one revoked, one whose version left review,
 *  a malformed one, and a live one asked for another version all receive THIS, built from no argument, so its bytes
 *  cannot vary with anything the caller sent or the record holds. Writes nothing and never throws.
 *  @returns {NoTemplateGrant} */
export function noTemplateGrant() {
  const row = FILING_TEMPLATE_CHECKS.NO_TEMPLATE_GRANT;
  /* DEC-49 REGION is-no-template-grant */
  return { ok: false, reason: "NO_TEMPLATE_GRANT", code: "NO_TEMPLATE_GRANT", check: row.check, translation: row.translation,
           detail: localize("filing-templates.index.nothing_answers_to_this_review", "nothing answers to this review link: a link is read only while its grant is open and its version is in draft or in review; any other answers exactly as one that never existed.") };
  /* END DEC-49 REGION is-no-template-grant */
}

/** R30, R32 (K231, K3124: one code, one site): THE ONE ANSWER of C-125.4 `TEMPLATE_BLANK_UNKNOWN`, a provided service.
 *  The refusal with its row, naming the first blank of `text` outside FILING_BLANKS (`blanksOf`, R19), `extra`'s fields
 *  merged; or null when every blank `text` names is in FILING_BLANKS. R2's text check (R3, R4, R6) and R15's profile
 *  read answer through it, and `filings` calls it for a member's own words (its R56). `notOffered` says, in the
 *  detail, that the template is not offered (R15's read). Writes nothing and never throws.
 *  @param {unknown} text any value; only a string holds blanks (`blanksOf`)
 *  @template {object} [E={}] the caller's own fields, merged into the answer (R32)
 *  @param {E | null} [extra] the caller's own fields; a value that is not an object adds none
 *  @param {unknown} [notOffered] exactly `true` says the template is not offered
 *  @returns {(TemplateRefusal & E) | null} */
export function blankUnknownRefusal(text, extra = null, notOffered = false) {
  const { unknown } = blanksOf(text);
  if (!unknown) return null;
  /** @type {object} the caller's own fields, merged as given; a value that is not an object adds none */
  const own = extra && typeof extra === "object" ? extra : {};
  /* DEC-49 REGION is-template-blank */
  const r = refuse("TEMPLATE_BLANK_UNKNOWN", notOffered === true
    ? localize("filing-templates.index.blank_is_not_a_blank_filings_fill_not_offered", "{{{blank}}} is not a blank filings fill, so this template is not offered", { blank: unknown })
    : localize("filing-templates.index.blank_is_not_a_blank_filings_fill", "{{{blank}}} is not a blank filings fill", { blank: unknown }),
                { ...own, blank: unknown });
  /* END DEC-49 REGION is-template-blank */
  /* R32: the answer carries the caller's own fields beside the row's */
  return /** @type {TemplateRefusal & E} */ (r);
}

/** R33 (T48; N880; Actions D13, H17; v0.2 rule 8): the sentence every request for comment carries, moved here from
 *  `filings` (its `KEYED["rfc.quoting"]`) unchanged. Read by key (T50, N1130; DEC-260) from `words.json`'s
 *  `filing-templates.rfc_quoting_sentence` through setup-words' `word`, the same words (K2953; `filings` R52). */
const RFC_QUOTING_KEY = "filing-templates.rfc_quoting_sentence";
export const RFC_QUOTING_SENTENCE = word(RFC_QUOTING_KEY);
/* R33: the product kind whose file templates must hold it (`action-grammar`'s PRODUCT_KINDS, its R2). */
const RFC_KIND = PRODUCT_KINDS.find((k) => k === "request_for_comment");

/** R33 (K231: one code, one site): THE ONE ANSWER of C-115.47 `RFC_QUOTING_MISSING`, a provided service (`filings` R57
 *  asks it). The refusal with its row, `extra`'s fields merged, when `text` does not hold RFC_QUOTING_SENTENCE; null
 *  when it does. Pure: writes nothing and never throws.
 *  @template {object} [E={}] the caller's own fields, merged into the answer
 *  @param {unknown} text any value; only a string can hold the sentence
 *  @param {E | null} [extra] the caller's own fields; a value that is not an object adds none
 *  @returns {(TemplateRefusal & E) | null} */
export function rfcQuotingRefusal(text, extra = null) {
  if (typeof text === "string" && text.includes(RFC_QUOTING_SENTENCE)) return null;
  /** @type {object} the caller's own fields, merged as given; a value that is not an object adds none */
  const own = extra && typeof extra === "object" ? extra : {};
  /* DEC-49 REGION is-rfc-quoting-missing */
  const r = refuse("RFC_QUOTING_MISSING", localize("filing-templates.index.a_request_for_comment_carries_the_quoting_sentence", "a request for comment carries the sentence that the reply may be quoted unless it says otherwise"),
                { ...own, sentence: RFC_QUOTING_SENTENCE, key: RFC_QUOTING_KEY });
  /* END DEC-49 REGION is-rfc-quoting-missing */
  /* R33: the answer carries the caller's own fields beside the row's */
  return /** @type {TemplateRefusal & E} */ (r);
}

/** R26: a template's handle: its name case-folded, each run of characters other than ASCII letters and digits one `-`,
 *  no `-` at either end ("Records request" → `records-request`); null for a name with no ASCII letter or digit.
 *  @param {unknown} name any value; only a string has a handle
 *  @returns {string | null} */
export function templateHandle(name) {
  if (typeof name !== "string") return null;
  const h = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return h || null;
}
/** R26: how `name` names a template: `@` and a handle. */
export const TEMPLATE_NAME_REF_RE = /^@[a-z0-9]+(-[a-z0-9]+)*$/;

/** A version's id, `<template>@<version>` (the Terms); each part is written as a template literal writes it.
 *  @param {string} template @param {Json | undefined} version @returns {string} */
export const versionId = (template, version) => `${template}@${version}`;
/** A version id's parts. @typedef {{template: string, version: number}} VersionParts */
/** The parts of a version id, or null.
 *  @param {unknown} v any value; only a string names a version
 *  @returns {VersionParts | null} */
export function parseVersionId(v) {
  const m = typeof v === "string" ? VERSION_RE.exec(v.trim()) : null;
  /* `VERSION_RE`'s two groups always take part in a match */
  return m ? { template: String(m[1]), version: Number(m[2]) } : null;
}

/** A Durable Object's storage, as this module and record-core read it: its SQL handle (and record-core's transaction).
 *  @typedef {RecordStorage & {readonly sql: SqlHandle}} TemplatesStorage */
/** The instance bindings this module reads: the instance clock, milliseconds, where the environment sets one.
 *  @typedef {{readonly BIO_NOW_MS?: string | number}} TemplatesEnv */
/** The host this module is reached on: a Durable Object's state, its storage and bindings.
 *  @typedef {{readonly storage: TemplatesStorage, readonly env?: TemplatesEnv | null}} TemplatesHost */
/** The profiles R1 and R15 read, by id (`jurisdictions`' `get`, or a test's own).
 *  @typedef {{readonly get: (id: string) => Profile | null}} ProfileReader */
/** What `filingTemplatesOf` is handed beside the host, each reached on the same host unless given.
 *  @typedef {{readonly storage?: TemplatesStorage, readonly record?: RecordCore, readonly membership?: Membership,
 *    readonly jurisdictions?: ProfileReader | null, readonly now?: (() => unknown) | null,
 *    readonly env?: TemplatesEnv | null}} TemplatesDeps */
/** What `new FilingTemplates` is handed: the storage and the layer-2 services, with the rest of `TemplatesDeps`.
 *  @typedef {{readonly storage: TemplatesStorage, readonly record: RecordCore, readonly membership: Membership,
 *    readonly jurisdictions?: ProfileReader | null, readonly now?: (() => unknown) | null,
 *    readonly env?: TemplatesEnv | null}} TemplatesParts */

export class FilingTemplates {
  /** @param {TemplatesParts} parts */
  constructor({ storage, record, membership, jurisdictions = null, now = null, env = null }) {
    /** @type {SqlHandle} */
    this.sql = storage.sql;
    /** @type {RecordCore} */
    this.record = record;
    /** @type {Membership} */
    this.membership = membership;
    /** @type {ProfileReader} */
    this.jur = jurisdictions && typeof jurisdictions === "object" ? jurisdictions : jurisdictionsModule;
    /** @type {(() => unknown) | null} */
    this.now = typeof now === "function" ? now : null;
    /** @type {TemplatesEnv} */
    this.env = env && typeof env === "object" ? env : {};
  }

  /** Creates the tables; idempotent. @returns {void} */
  migrate() { migrateFilingTemplates(this.sql); }

  /** @param {string} q @param {...(SqlValue | undefined)} a @returns {Row[]} */
  #rows(q, ...a) { return [...this.sql.exec(q, ...a)]; }
  /** @param {string} q @param {...(SqlValue | undefined)} a @returns {Row | null} */
  #one(q, ...a) { for (const r of this.sql.exec(q, ...a)) return r; return null; }
  /* A count (`COUNT(*) AS c`), which always answers one row. */
  /** @param {string} q @param {...(SqlValue | undefined)} a @returns {number} */
  #count(q, ...a) { return numOf(this.#one(q, ...a)?.c); }
  /** A provider's answer, or null where it throws. @template T @param {() => T} fn @returns {T | null} */
  #call(fn) { try { return fn(); } catch { return null; } }
  /** A provider's answer, or `dflt` where it throws. @template T, D @param {() => T} fn @param {D} dflt @returns {T | D} */
  #callOr(fn, dflt) { try { return fn(); } catch { return dflt; } }
  /** @returns {number} */
  #nowMs() {
    if (this.now) { const n = Number(this.now()); if (Number.isFinite(n) && n >= 0) return n; }
    const v = Number(this.env.BIO_NOW_MS);
    return Number.isFinite(v) && v >= 0 ? v : Date.now();
  }
  /** @returns {string} */
  #when() { return stampInstant("second", this.#nowMs()); }

  /* ================================================================ who acts (R16, R22) */

  /* The member an identity names (membership R76), or null for a machine, the bare founder or nobody. */
  /** @param {unknown} identity @returns {string | null} */
  #member(identity) {
    if (!str(identity) || isMachineIdentity(identity)) return null;
    return this.#call(() => this.membership.positionalMember(null, String(identity).trim()));
  }
  /* R16: a member's name at the time of the act, by value: their handle, else their id. */
  /** @param {string} memberId @returns {string} */
  #nameOf(memberId) {
    const f = this.#call(() => this.membership.memberFacts(memberId));
    return (f && str(f.handle)) || memberId;
  }
  /** @param {string | null} memberId @returns {Who | null} */
  #who(memberId) { return memberId ? { id: memberId, name: this.#nameOf(memberId) } : null; }

  /* R22: a machine, or a call stamped with nobody, is refused by shape before anything else is asked. `act` is the
     fence's family: drafting (R3, R4, R7, R8), reviewing (R9), or approving and ending (R10, R11). */
  /** @param {"draft" | "review" | "approve"} act @param {unknown} who @returns {TemplateRefusal | null} */
  #machine(act, who) {
    if (str(who) && !isMachineIdentity(who)) return null;
    /* DEC-49 REGION is-template-member */
    const code = act === "review" ? "MACHINE_CANNOT_REVIEW_TEMPLATE"
      : act === "approve" ? "MACHINE_CANNOT_APPROVE_TEMPLATE" : "MACHINE_CANNOT_DRAFT_TEMPLATE";
    return refuse(code, str(who)
      ? localize("filing-templates.index.string_is_a_machine_identity", "'{String}' is a machine identity: a machine proposes wording and comments, labeled, and nothing else", { String: String(String(who).trim().slice(0, 60)) })
      : localize("filing-templates.index.no_member_is_named_as_the_one_acting", "no member is named as the one acting: this call carries nobody"));
    /* END DEC-49 REGION is-template-member */
  }

  /* ================================================================ the one-condition answers */

  /* R3, R24, R25: absent and invisible are one answer. */
  /** @param {unknown} asked @returns {TemplateRefusal} */
  #noTemplate(asked) {
    /* DEC-49 REGION is-no-such-template */
    return refuse("NO_SUCH_TEMPLATE", localize("filing-templates.index.no_template_by_that_id_is_readable_here", "no template by that id is readable here; one you may not see answers the same"),
                  { template: str(typeof asked === "string" ? asked : null) });
    /* END DEC-49 REGION is-no-such-template */
  }
  /** @param {Template | null} t @param {string} detail @returns {TemplateRefusal} */
  #scope(t, detail) {
    /* DEC-49 REGION is-template-scope */
    return refuse("TEMPLATE_SCOPE_REFUSED", detail, { template: t ? t.id : null });
    /* END DEC-49 REGION is-template-scope */
  }
  /* Asked only of a retired template. */
  /** @param {Template} t @returns {TemplateRefusal} */
  #retired(t) {
    /* DEC-49 REGION is-template-retired */
    return refuse("TEMPLATE_RETIRED", localize("filing-templates.index.the_template_was_retired_reason", "the template was retired: {reason}", { reason: String(t.retired?.reason) }),
                  { template: t.id, retired: t.retired });
    /* END DEC-49 REGION is-template-retired */
  }
  /** @param {Template} t @param {number} n @param {string} state @returns {TemplateRefusal} */
  #notADraft(t, n, state) {
    /* DEC-49 REGION is-not-a-draft */
    return refuse("NOT_A_DRAFT", localize("filing-templates.index.the_version_is_state_past", "the version is {state}, past draft: its text is fixed", { state: String(state) }), { version: versionId(t.id, n), state });
    /* END DEC-49 REGION is-not-a-draft */
  }
  /** @param {Template} t @param {number} n @param {string} state @returns {TemplateRefusal} */
  #notInReview(t, n, state) {
    /* DEC-49 REGION is-not-in-review */
    return refuse("NOT_IN_REVIEW", localize("filing-templates.index.the_version_is_state_not", "the version is {state}, not in review", { state: String(state) }), { version: versionId(t.id, n), state });
    /* END DEC-49 REGION is-not-in-review */
  }
  /** @param {Template} t @param {string} detail @returns {TemplateRefusal} */
  #notAnApprover(t, detail) {
    /* DEC-49 REGION is-not-an-approver */
    return refuse("NOT_AN_APPROVER", detail, { template: t.id });
    /* END DEC-49 REGION is-not-an-approver */
  }
  /** @param {string} detail @returns {TemplateRefusal} */
  #fromRefusal(detail) {
    /* DEC-49 REGION is-template-from */
    return refuse("TEMPLATE_FROM_REFUSED", detail);
    /* END DEC-49 REGION is-template-from */
  }

  /* ================================================================ the profiles (R1, R15) */

  /* The active view's profile ids, as record-core holds the setting (a list, or its JSON text). */
  /** @returns {string[]} */
  #activeIds() {
    const held = this.#call(() => this.record.getSetting("jurisdiction_profiles"));
    const ids = typeof held === "string" ? parse(held) : held;
    return Array.isArray(ids) ? ids.flatMap((x) => (typeof x === "string" && x ? [x] : [])) : [];
  }
  /** @param {unknown} id @returns {Profile | null} */
  #profile(id) { return typeof id === "string" ? this.#call(() => this.jur.get(id)) : null; }
  /** @param {Profile | null} profile @param {unknown} kind @returns {ActionKind | null} */
  #kindIn(profile, kind) {
    return profile && Array.isArray(profile.action_kinds) ? profile.action_kinds.find((k) => k && k.kind === kind) || null : null;
  }
  /* The Terms: the tier of a template's kind, the strictest across the profiles it names (for a `general` one,
     across the active view), undetermined when none states one. */
  /** @param {unknown} kind @param {Profiles | undefined} profiles @returns {Tier} */
  #tierOf(kind, profiles) {
    /* A general template's profiles are the active ones: the strictest across the view's profiles, which the combined
       view itself would withhold where they disagree (jurisdictions R15) and never read as the lower. */
    /** @type {Array<1 | 2 | 3>} */
    const tiers = [];
    for (const p of Array.isArray(profiles) ? profiles : this.#activeIds()) {
      const e = this.#kindIn(this.#profile(p), kind);
      const tier = e ? tierIn(e.tier) : null;
      if (tier !== null) tiers.push(tier);
    }
    return tiers.length ? tiers.reduce((a, b) => (b > a ? b : a)) : "undetermined";
  }

  /* R15: the profile's templates, every template each active profile's kinds carry (T45: a kind's `templates`,
     `jurisdictions` R81, or its single `template`, read as that set of one), each an approved version of origin
     `profile`, scope `group`, its profiles the profile it is in. R26 (T45): its name is its own (R87 (b)); a single
     `template` written without one is named by its kind's label, as before T45. */
  /** @returns {ProfileEntry[]} */
  #profileTemplates() {
    /** @type {ProfileEntry[]} */
    const out = [];
    for (const pid of this.#activeIds()) {
      const p = this.#profile(pid);
      for (const k of p && Array.isArray(p.action_kinds) ? p.action_kinds : []) {
        if (!k) continue;
        const set = Array.isArray(k.templates) ? k.templates : k.template ? [{ ...k.template, purpose: "initial" }] : [];
        for (const t of set) {
          if (!t || typeof t !== "object" || typeof t.text !== "string" || !str(t.id)) continue;
          if (out.some((x) => x.id === t.id)) continue;
          out.push({ id: t.id, origin: "profile", kind: k.kind, use: t.use, profiles: [pid], name: str(t.name) || str(k.label) || k.kind,
                     scope: "group", project: null, bundle_id: null, widened: null, retired: null,
                     created_at: str(t.approved_at) || "", profileTemplate: t, court: !!(k.venue && k.venue.how === "court"),
                     tier: tierIn(k.tier) ?? "undetermined" });
        }
      }
    }
    return out;
  }
  /* R28: the first profile, of those a template names (for a `general` one, the active view's), whose venue for the
     kind is filed with a court (`venue.how: court`), or null. */
  /** @param {unknown} kind @param {Profiles | null | undefined} profiles @returns {string | null} */
  #courtIn(kind, profiles) {
    for (const p of Array.isArray(profiles) ? profiles : this.#activeIds()) {
      const e = this.#kindIn(this.#profile(p), kind);
      if (e && e.venue && e.venue.how === "court") return p;
    }
    return null;
  }
  /** @param {string | null} kind @param {string | undefined} profile @param {RefusalFields} [extra] @returns {TemplateRefusal} */
  #courtPetition(kind, profile, extra = {}) {
    /* DEC-49 REGION is-court-petition */
    return refuse("TEMPLATE_COURT_PETITION", localize("filing-templates.index.the_kinds_venue_in_the", "the kind's venue in the profile '{String}' is a court: no template the team files in its own name is kept for it until a licensed professional can certify one; a brief template may serve it", { String: String(String(profile).slice(0, 60)) }),
      { kind, profile, ...extra });
    /* END DEC-49 REGION is-court-petition */
  }
  /* R15 (T45; v0.2 rule 11): what a profile template's attribution lacks of a named writer, the public sources it was
     written from, a professional's review with no concerns, and an approver other than its writer. */
  /** @param {ProfileTemplate} p @returns {string[]} */
  static #lacks(p) {
    /** @type {string[]} */
    const out = [];
    const writer = str(p.authored_by);
    if (!writer) out.push("writer");
    if (!(Array.isArray(p.sources) && p.sources.some((x) => x && str(x.citation)))) out.push("sources");
    if (!(Array.isArray(p.reviews) && p.reviews.some((r) => r && r.kind === "professional" && r.outcome === "no_concerns" && str(r.reviewer))))
      out.push("professional_review");
    if (!str(p.approved_by) || (writer && str(p.approved_by) === writer)) out.push("approver");
    return out;
  }
  /* R15, R28: why a profile template is not offered, as a refusal, or null (a group template: null). In order: a blank
     outside FILING_BLANKS (R30, R32's one site), a file template on a court's kind, an attribution that lacks a part. */
  /** @param {Template | null} t @returns {TemplateRefusal | null} */
  #profileRefusal(t) {
    if (!t || t.origin !== "profile") return null;
    const blank = blankUnknownRefusal(t.profileTemplate.text, { template: t.id }, true);
    if (blank) return blank;
    if (t.use === "file" && t.court) return this.#courtPetition(t.kind, t.profiles[0], { template: t.id });
    const lacks = FilingTemplates.#lacks(t.profileTemplate);
    /* DEC-49 REGION is-profile-offered */
    if (lacks.length)
      return refuse("TEMPLATE_NOT_REVIEWED", localize("filing-templates.index.the_profiles_template_is_not", "the profile's template is not offered: its attribution lacks {lacks}", { lacks: String(lacks.join(", ")) }),
                    { template: t.id, lacks });
    /* END DEC-49 REGION is-profile-offered */
    /* R33: a file template of the request-for-comment kind lacking the quoting sentence is not offered either */
    if (t.use === "file" && t.kind === RFC_KIND) return rfcQuotingRefusal(t.profileTemplate.text, { template: t.id });
    return null;
  }

  /* ================================================================ templates and their sight (R24) */

  /** @param {unknown} id @returns {GroupTemplate | null} */
  #groupTemplate(id) {
    const r = typeof id === "string" ? this.#one(`SELECT * FROM tpl_templates WHERE template_id=?`, id) : null;
    if (!r) return null;
    /** @param {string} e */
    const ev = (e) => this.#one(`SELECT actor, actor_name, detail, at FROM tpl_events WHERE template_id=? AND version IS NULL
                                  AND event=? ORDER BY eid LIMIT 1`, r.template_id, e);
    /** @param {Row | null} e @returns {Ending | null} */
    const end = (e) => {
      if (!e) return null;
      /** @type {Ending} */
      const head = { by: { id: textOf(e.actor), name: textOf(e.actor_name) }, at: textOf(e.at) };
      return { ...head, ...fieldsOf(parse(e.detail)) };
    };
    const w = ev("widened"), x = ev("retired");
    const profiles = profilesOf(r.profiles);
    return { id: textOf(r.template_id), origin: groupOrigin(r.origin), kind: textOrNull(r.kind), use: textOf(r.use), profiles,
             name: textOf(r.name), project: textOrNull(r.project), bundle_id: textOrNull(r.bundle_id),
             scope: w ? "group" : { project: textOrNull(r.project) },
             widened: end(w), retired: end(x), created_at: textOf(r.created_at),
             created_by: { id: textOf(r.created_by), name: textOf(r.created_name) }, migrated_from: textOrNull(r.migrated_from) };
  }
  /* R24: a project's template is seen by whoever may see its project (membership's one rule); a group or profile
     template by every member (a viewer the rule admits to anything). */
  /** @param {Template | null} t @param {unknown} viewer @returns {boolean} */
  #canSee(t, viewer) {
    if (!t) return false;
    if (t.origin === "profile" || t.widened) return viewerPredicate(viewer).scope !== "DENY";
    return !!t.bundle_id && this.#call(() => this.membership.inSight(t.bundle_id, viewer)) === true;
  }
  /** @param {unknown} id @param {unknown} viewer @returns {Template | null} */
  #template(id, viewer) {
    const key = str(id);
    if (!key) return null;
    const t = this.#groupTemplate(key) || this.#profileTemplates().find((p) => p.id === key) || null;
    return t && this.#canSee(t, viewer) ? t : null;
  }

  /* ================================================================ versions (R2, R5, R9, R10, R12) */

  /** @param {string} tid @returns {EventRow[]} */
  #events(tid) { return this.#rows(`SELECT * FROM tpl_events WHERE template_id=? ORDER BY eid`, tid).map(eventRow); }
  /** @param {EventRow[]} events @param {number} n @returns {VersionState} */
  #stateOf(events, n) {
    /** @param {string} e */
    const has = (e) => events.some((x) => x.version === n && x.event === e);
    return has("withdrawn") ? "withdrawn" : has("updated") ? "updated" : has("approved") ? "approved"
      : has("submitted") ? "in_review" : "draft";
  }
  /** @param {string} tid @returns {number[]} */
  #numbers(tid) { return this.#rows(`SELECT version FROM tpl_versions WHERE template_id=? ORDER BY version`, tid).map((r) => numOf(r.version)); }
  /* A group version's latest revision: every version is written with its first, in the same transaction (R2, R4). */
  /** @param {string} tid @param {number} n @returns {Revision} */
  #latestRevision(tid, n) {
    const r = this.#one(`SELECT * FROM tpl_revisions WHERE template_id=? AND version=? ORDER BY rid DESC LIMIT 1`, tid, n);
    if (!r) throw new TypeError(`filing-templates: the version ${versionId(tid, n)} holds no revision`);
    return { text: textOf(r.text), sha: textOf(r.sha) };
  }
  /* The version of `t` named by a version id or a number (a profile template's own number), or null. */
  /** @param {Template} t @param {unknown} asked @returns {number | null} */
  #versionOf(t, asked) {
    const p = parseVersionId(asked);
    const n = p ? (p.template === t.id ? p.version : null) : /^[1-9][0-9]*$/.test(String(asked ?? "").trim()) ? Number(String(asked).trim()) : null;
    if (n === null) return null;
    if (t.origin === "profile") return n === Number(t.profileTemplate.version) ? n : null;
    return this.#one(`SELECT 1 AS x FROM tpl_versions WHERE template_id=? AND version=?`, t.id, n) ? n : null;
  }
  /* A version id the viewer may see: its template and number, or null. */
  /** @param {unknown} asked @param {unknown} viewer @returns {Resolved | null} */
  #resolve(asked, viewer) {
    const p = parseVersionId(asked);
    const t = p ? this.#template(p.template, viewer) : null;
    const n = t ? this.#versionOf(t, asked) : null;
    return t && n !== null ? { t, n } : null;
  }
  /* The latest approved version (R14's default), or null. */
  /** @param {Template} t @param {EventRow[]} events @returns {number | null} */
  #latestApproved(t, events) {
    if (t.origin === "profile") return Number(t.profileTemplate.version);
    const ns = this.#numbers(t.id).filter((n) => this.#stateOf(events, n) === "approved");
    return ns.length ? ns[ns.length - 1] ?? null : null;
  }
  /** @param {Template} t @param {EventRow[]} events @returns {number | null} */
  #openVersion(t, events) {
    return this.#numbers(t.id).find((n) => ["draft", "in_review"].includes(this.#stateOf(events, n))) ?? null;
  }

  /* R5: every member who revised the version and every adopted proposal's run, in time order, each dated; written by
     R3, R4 and R6's adoption alone (it is read from their rows). */
  /** @param {string} tid @param {number} n @returns {Contributor[]} */
  #contributors(tid, n) {
    /** @type {Contributor[]} */
    const out = [];
    /** @type {Set<string>} */
    const members = new Set();
    for (const r of this.#rows(`SELECT author, author_name, adopted, at FROM tpl_revisions WHERE template_id=? AND version=?
                                 ORDER BY rid`, tid, n)) {
      const author = textOf(r.author), adopted = textOrNull(r.adopted), at = textOf(r.at);
      if (!members.has(author)) { members.add(author); out.push({ kind: "member", member: author, name: textOf(r.author_name), at }); }
      if (adopted && !out.some((c) => c.kind === "run" && c.proposal === adopted)) {
        const row = this.#one(`SELECT * FROM tpl_proposals WHERE proposal_id=?`, adopted);
        const p = row ? proposalRow(row) : null;
        if (p) out.push({ kind: "run", proposal: p.proposal_id, run: p.run ?? null, model: p.model ?? null,
                          skill_pack: p.skill_pack ?? null, label: proposalLabel(p.proposer, "template"), at });
      }
    }
    return out;
  }
  /* R9: every review of the version, each marked whether it stands (a reviewer's latest of that sha). */
  /** @param {string} tid @param {number} n @returns {Review[]} */
  #reviews(tid, n) {
    const rows = this.#rows(`SELECT * FROM tpl_reviews WHERE template_id=? AND version=? ORDER BY rvid`, tid, n);
    const latest = new Map(/** @type {Array<[string, SqlValue | undefined]>} */ ([]));
    for (const r of rows) latest.set(`${r.kind}|${r.reviewer}|${r.sha}`, r.rvid);
    return rows.map((r) => {
      /** @type {GrantReviewer | MemberReviewer} */
      let reviewer;
      if (r.kind === "professional")
        reviewer = { grant: textOf(r.reviewer), name: textOf(r.reviewer_name), organisation: textOrNull(r.organisation),
                     credential: textOrNull(r.credential), credential_says: word("filing-templates.credential_says.reviewer_stated_verified") };
      else reviewer = { id: textOf(r.reviewer), name: textOf(r.reviewer_name), expertise: parse(r.expertise) || [] };
      return { kind: textOf(r.kind), outcome: textOf(r.outcome), scope: textOf(r.scope), comment: textOrNull(r.comment), sha: textOf(r.sha),
               at: textOf(r.at), reviewer, stands: latest.get(`${r.kind}|${r.reviewer}|${r.sha}`) === r.rvid };
    });
  }
  /* A kind or outcome outside the summary's own is counted under its name, from nothing (NaN), as `+=` counts it. */
  /** @param {Counted[]} reviews @param {string | null} sha @returns {Summary} */
  static #summary(reviews, sha) {
    /** @type {Summary} */
    const s = { member: 0, professional: 0, no_concerns: 0, concerns: 0, changes_requested: 0 };
    for (const r of reviews) if (r.stands && (!sha || r.sha === sha)) { s[r.kind] = Number(s[r.kind]) + 1; s[r.outcome] = Number(s[r.outcome]) + 1; }
    return s;
  }
  /* R12: a version's notes: the latest edit, every edit with its author and time, and the notes added after draft. */
  /** @param {string} tid @param {number} n @returns {Notes} */
  #notes(tid, n) {
    /** @type {NoteEdit[]} */
    const edits = this.#rows(`SELECT text, author, author_name, carried, at FROM tpl_notes WHERE template_id=? AND version=?
                               ORDER BY nid`, tid, n)
      .map((e) => ({ text: textOf(e.text), by: e.author ? { id: textOf(e.author), name: textOrNull(e.author_name) } : null,
                     carried: e.carried === 1, at: textOf(e.at) }));
    const last = edits[edits.length - 1] || null;
    const added = this.#added(tid, n);
    return { text: last ? last.text : "", carried: !!(last && last.carried), edits, added };
  }

  /* R2: one version whole, with its attribution (R5, R9, R10, R12, R16). */
  /* R12: the notes added to a version after draft (comments marked `note`). */
  /** @param {string} tid @param {number} n @returns {NoteAdded[]} */
  #added(tid, n) {
    return this.#rows(`SELECT text, author, author_name, at FROM tpl_comments WHERE template_id=? AND version=? AND note=1
                               ORDER BY cid`, tid, n).map((a) => ({ text: textOf(a.text), by: { id: textOf(a.author), name: textOf(a.author_name) }, at: textOf(a.at) }));
  }

  /* R10: an approval event as a version reads it: who and when, with its detail as stored. */
  /** @param {EventRow | null} ap @returns {Approval | null} */
  #approval(ap) {
    if (!ap) return null;
    /** @type {Approval} */
    const head = { by: { id: ap.actor, name: ap.actor_name }, at: ap.at };
    return { ...head, ...fieldsOf(parse(ap.detail)) };
  }

  /* R2: one version whole, with its attribution (R5, R9, R10, R12, R16). A group version is read only once resolved
     (its row and its first revision are written together, R2). */
  /** @param {Template} t @param {number} n @param {EventRow[]} events @returns {VersionView} */
  #versionView(t, n, events) {
    if (t.origin === "profile") return this.#profileVersion(t);
    const v = this.#one(`SELECT * FROM tpl_versions WHERE template_id=? AND version=?`, t.id, n);
    const rev = this.#latestRevision(t.id, n);
    if (!v) throw new TypeError(`filing-templates: no version ${versionId(t.id, n)} is held`);
    const state = this.#stateOf(events, n);
    /** @param {string} e */
    const ev = (e) => events.find((x) => x.version === n && x.event === e) || null;
    /** @param {EventRow} e @returns {Who} */
    const by = (e) => ({ id: e.actor, name: e.actor_name });
    const ap = ev("approved"), up = ev("updated"), wd = ev("withdrawn"), sub = ev("submitted");
    const reviews = this.#reviews(t.id, n);
    return {
      id: versionId(t.id, n), template: t.id, version: n, text: rev.text, sha: rev.sha, state,
      notes: this.#notes(t.id, n), author: { id: textOf(v.author), name: textOf(v.author_name) },
      contributors: this.#contributors(t.id, n), derived_from: parse(v.derived_from), reviews,
      reviews_summary: FilingTemplates.#summary(reviews, rev.sha),
      approved: this.#approval(ap),
      updated_by: up ? versionId(t.id, fieldsOf(parse(up.detail)).by) : null,
      ended: wd ? { ending: "withdrawn", by: by(wd), at: wd.at, reason: fieldsOf(parse(wd.detail)).reason ?? null }
        : t.retired ? { ending: "retired", ...t.retired } : null,
      submitted: sub ? { by: by(sub), at: sub.at } : null,
      reviewers: this.#rows(`SELECT member, member_name, asked_by, asked_name, at FROM tpl_reviewers WHERE template_id=? AND version=?
                              ORDER BY member`, t.id, n)
        .map((r) => ({ member: textOf(r.member), name: textOf(r.member_name), asked_by: { id: textOf(r.asked_by), name: textOf(r.asked_name) },
                       at: textOf(r.at) })),
      revisions: this.#rows(`SELECT sha, author, author_name, adopted, at FROM tpl_revisions WHERE template_id=? AND version=?
                              ORDER BY rid`, t.id, n)
        .map(/** @returns {RevisionListed} */ (r) => {
          const sha = textOf(r.sha), by = { id: textOf(r.author), name: textOf(r.author_name) }, at = textOf(r.at);
          if (r.adopted) return { sha, by, adopted: textOf(r.adopted), at };
          return { sha, by, at };
        }),
      created_at: textOf(v.created_at),
    };
  }
  /* R15: a profile template as an approved version, with the attribution the profile carries. */
  /** @param {ProfileEntry} t @returns {ProfileVersion} */
  #profileVersion(t) {
    const p = t.profileTemplate;
    /** @type {ProfileReview[]} */
    const reviews = (Array.isArray(p.reviews) ? p.reviews : []).map((r) => {
      /** @type {ProfileReviewer} */
      const reviewer = { name: r.reviewer };
      if (r.organisation) reviewer.organisation = r.organisation;
      if (r.credential) {
        reviewer.credential = r.credential;
        reviewer.credential_says = word("filing-templates.credential_says.profile_states_verified");
      }
      return { kind: r.kind, outcome: r.outcome, scope: r.scope, comment: null, at: r.at ?? null, stands: true, reviewer };
    });
    const n = Number(p.version);
    return {
      id: versionId(t.id, n), template: t.id, version: n, text: p.text, sha: sha256HexSync(p.text), state: "approved",
      notes: { text: typeof p.notes === "string" ? p.notes : "", carried: false, edits: [],
               added: this.#added(t.id, n) },
      author: { name: p.authored_by }, contributors: (Array.isArray(p.contributors) ? p.contributors : []).map((c) => ({ kind: "member", name: c })),
      derived_from: null, reviews, reviews_summary: FilingTemplates.#summary(reviews, null),
      approved: { by: { name: p.approved_by }, at: p.approved_at ?? null, tier: t.tier, profiles: t.profiles, reason: null,
                  basis: p.basis ?? null, profile: t.profiles[0] },
      updated_by: null, ended: null, submitted: null, reviewers: [], revisions: [], created_at: p.approved_at ?? null,
      sources: (Array.isArray(p.sources) ? p.sources : []).filter((x) => x && str(x.citation)).map((x) => ({ citation: x.citation })),
      purpose: str(p.purpose),
    };
  }
  /* R14: a version as a list shows it. */
  /** @param {VersionView} view @param {boolean} isDefault @returns {Listed} */
  #listed(view, isDefault) {
    return { id: view.id, version: view.version, state: view.state, author: view.author, contributors: view.contributors,
             reviews: view.reviews_summary, approved: view.approved ? { by: view.approved.by, at: view.approved.at,
             tier: view.approved.tier, reason: view.approved.reason ?? null } : null,
             created_at: view.created_at, ...(view.updated_by ? { updated_by: view.updated_by } : {}),
             ...(view.ended ? { ended: view.ended } : {}), ...(isDefault ? { default: true } : {}) };
  }
  /** @param {Template} t @returns {Head} */
  static #head(t) {
    /** @type {Head} */
    const head = { id: t.id, kind: t.kind, use: t.use, profiles: t.profiles, name: t.name, scope: t.scope, origin: t.origin };
    if (t.retired) head.retired = t.retired;
    return head;
  }

  /* ================================================================ the judges (R1, R2, R12) */

  /** @param {unknown} v @returns {Profiles} */
  #parseProfiles(v) {
    if (v === "general") return "general";
    const l = listOf(v);
    return l.length === 1 && l[0] === "general" ? "general" : l;
  }
  /* R1: the template's own fields, in R1's order. A proposal for a kind asks only the first (R6). */
  /** @param {ShapeArgs} args @returns {TemplateRefusal | null} */
  #shapeRefusal({ kind, use, profiles, name, project }) {
    /* DEC-49 REGION is-template-shape */
    if (typeof kind !== "string" || !KIND_RE.test(kind))
      return refuse("TEMPLATE_KIND_REFUSED", localize("filing-templates.index.a_kind_is_lower_case_letters_digits_and_underscores", "a kind is lower-case letters, digits and underscores, beginning with a letter"),
                    { kind: typeof kind === "string" ? kind.slice(0, 60) : null });
    const listed = Array.isArray(profiles) ? profiles : [];
    for (const p of listed) {
      const held = this.#profile(p);
      if (held && !this.#kindIn(held, kind))
        return refuse("TEMPLATE_KIND_UNKNOWN", localize("filing-templates.index.the_profile_p_holds_no", "the profile '{p}' holds no action kind '{kind}'", { p: String(p), kind: String(kind) }), { kind, profile: p });
    }
    if (!(typeof use === "string" && TEMPLATE_USES.includes(use)))
      return refuse("TEMPLATE_USE_REFUSED", localize("filing-templates.index.a_templates_use_is_file_or_brief", "a template's use is file or brief"), { use: typeof use === "string" ? use.slice(0, 20) : null });
    if (profiles !== "general") {
      if (!listed.length) return refuse("TEMPLATE_PROFILE_UNKNOWN", localize("filing-templates.index.a_template_names_the_profiles_it_is_written_for", "a template names the profiles it is written for, or general"), { profile: null });
      const missing = listed.find((p) => !this.#profile(p));
      if (missing) return refuse("TEMPLATE_PROFILE_UNKNOWN", localize("filing-templates.index.no_profile_missing_is_held", "no profile '{missing}' is held", { missing: String(missing.slice(0, 60)) }), { profile: missing.slice(0, 60) });
    }
    if (use === "file" && this.#tierOf(kind, profiles) === 3)
      return refuse("TEMPLATE_TIER3_FILE", localize("filing-templates.index.the_kinds_tier_is_3_no_file_template_is_kept", "the kind's tier is 3: no file template is kept for it; a brief template may serve it"), { kind });
    const court = use === "file" ? this.#courtIn(kind, profiles) : null;
    if (court) return this.#courtPetition(kind, court);
    if (!oneLine(name, TEMPLATE_NAME_MAX) || typeof name !== "string")
      return refuse("TEMPLATE_NAME_REFUSED", localize("filing-templates.index.a_template_is_named_in", "a template is named in one line of 1 to {TEMPLATE_NAME_MAX} characters", { TEMPLATE_NAME_MAX: String(TEMPLATE_NAME_MAX) }), { max: TEMPLATE_NAME_MAX });
    const taken = this.#rows(`SELECT template_id FROM tpl_templates WHERE project IS ? AND name=?`, project, name.trim())
      .map((r) => this.#groupTemplate(r.template_id)).find((t) => t && !t.retired && !t.widened);
    if (taken) return refuse("TEMPLATE_NAME_TAKEN", localize("filing-templates.index.the_scopes_library_already_holds_a_template_by_this_name", "the scope's library already holds a template by this name"), { name: name.trim() });
    /* END DEC-49 REGION is-template-shape */
    return null;
  }
  /* R2, R12: a text and any notes. */
  /** @param {unknown} text @param {unknown} [notes] @returns {TemplateRefusal | null} */
  #textRefusal(text, notes) {
    /* DEC-49 REGION is-template-text */
    if (typeof text !== "string" || !text.trim() || WELL_FORMED.test(text) || utf8(text) > FILING_TEXT_MAX)
      return refuse("TEMPLATE_TEXT_REFUSED", localize("filing-templates.index.a_templates_words_are_non", "a template's words are non-empty UTF-8 text of at most {FILING_TEXT_MAX} bytes", { FILING_TEXT_MAX: String(FILING_TEXT_MAX) }),
                    { max_bytes: FILING_TEXT_MAX });
    const blank = blankUnknownRefusal(text, { blanks: Object.keys(FILING_BLANKS) });
    if (blank) return blank;
    if (notes !== undefined && notes !== null && (typeof notes !== "string" || notes.length > TEMPLATE_NOTES_MAX || WELL_FORMED.test(notes)))
      return refuse("TEMPLATE_NOTES_REFUSED", localize("filing-templates.index.a_versions_notes_are_text", "a version's notes are text of at most {TEMPLATE_NOTES_MAX} characters", { TEMPLATE_NOTES_MAX: String(TEMPLATE_NOTES_MAX) }), { max: TEMPLATE_NOTES_MAX });
    /* END DEC-49 REGION is-template-text */
    return null;
  }
  /** @param {unknown} notes @returns {TemplateRefusal | null} */
  #notesRefusal(notes) {
    if (notes === undefined || notes === null) return null;
    return this.#textRefusal("x", notes);
  }

  /* R3, R4, R6: a proposal the viewer may see (one for a named template is seen as its template; one for a kind by every
     member), or null. */
  /** @param {unknown} id @param {unknown} viewer @returns {ProposalRow | null} */
  #proposal(id, viewer) {
    const row = str(id) ? this.#one(`SELECT * FROM tpl_proposals WHERE proposal_id=?`, str(id)) : null;
    if (!row) return null;
    const p = proposalRow(row);
    if (p.template_id) return this.#template(p.template_id, viewer) ? p : null;
    return viewerPredicate(viewer).scope !== "DENY" ? p : null;
  }

  /* Opaque ids (R1, R6, R8): never a counter; one already held here, in `filings`' library or by a profile template is
     drawn again. */
  /** @param {string} prefix @param {string} year @returns {string | null} */
  #mint(prefix, year) {
    const filings = this.#callOr(() => this.#rows(`PRAGMA table_info(filing_templates)`).some((c) => c.name === "template_id"), false);
    const profileIds = new Set(prefix === "TPL" ? this.#profileTemplates().map((t) => t.id) : []);
    return this.record.mintOpaqueId(prefix, year, "", (id) =>
      profileIds.has(id)
      || !!this.#one(`SELECT 1 AS x FROM tpl_templates WHERE template_id=? UNION ALL SELECT 1 FROM tpl_proposals WHERE proposal_id=?
                      UNION ALL SELECT 1 FROM tpl_grants WHERE grant_id=?`, id, id, id)
      || (filings && !!this.#one(`SELECT 1 AS x FROM filing_templates WHERE template_id=?`, id)));
  }

  /* ================================================================ R3: templateDraft */

  /** R3 (`op=templatedraft`): a new template and its first draft, or a new draft version of a named template. `from`
   *  is a version id, a proposal id, or, only through `filings`' own service (its R32), `{filing, sha}`; `via: "op"`
   *  marks a call that came through the op, where `{filing, sha}` is refused.
   *  @param {DraftArgs} [args]
   *  @returns {Drafted | TemplateRefusal | MintExhausted} */
  templateDraft({ template = null, project = null, kind = null, use = null, profiles = null, name = null, text = undefined,
                  from = null, notes = null, author = null, viewer = null, via = null } = {}) {
    const machine = this.#machine("draft", author);
    if (machine) return machine;
    /** @type {Template | null} */
    let t = null;
    if (template !== null && template !== undefined && template !== "") {
      t = this.#template(template, viewer);
      if (!t) return this.#noTemplate(template);
    }
    const member = this.#member(author);
    const scopeProject = t ? t.project : str(project);
    /* DEC-49 REGION is-template-draft */
    if (!scopeProject || !member || !this.#call(() => this.membership.isJoinedParticipant(scopeProject, member)))
      return this.#scope(t, t && t.origin === "profile" ? localize("filing-templates.index.a_profiles_template_is_read_only_here_draft_from_it", "a profile's template is read-only here: draft the team's own from it (from=)")
        : localize("filing-templates.index.a_template_is_drafted_by_a_joined_participant", "a template is drafted by a joined participant of its project"));
    /** @type {EventRow[]} */
    let events = [];
    if (t) {
      events = this.#events(t.id);
      const open = this.#openVersion(t, events);
      if (open !== null)
        return refuse("TEMPLATE_DRAFT_OPEN", localize("filing-templates.index.version_open_is_stateof_finish", "version {open} is {stateOf}: finish or withdraw it first", { open: String(open), stateOf: String(this.#stateOf(events, open)) }),
                      { version: versionId(t.id, open), state: this.#stateOf(events, open) });
      if (t.retired) return this.#retired(t);
    }
    /* END DEC-49 REGION is-template-draft */
    const prof = t ? t.profiles : this.#parseProfiles(profiles);
    if (!t) {
      const shape = this.#shapeRefusal({ kind, use, profiles: prof, name, project: scopeProject });
      if (shape) return shape;
    }
    /* `from`, read before the text so an absent text takes its source's; judged after the text (R3's order). */
    /** @type {Source | null} */
    let source = null;
    /** @type {string | null} */
    let fromBad = null;
    if (from !== null && from !== undefined && from !== "") {
      if (isMembers(from)) {
        if (via === "op") fromBad = localize("filing-templates.index.a_filings_text_becomes_a_template_only_through_filings", "a filing's text becomes a template only through filings' own act (op=templatesave)");
        else if (!str(from.filing) || typeof from.sha !== "string" || !SHA_RE.test(from.sha))
          fromBad = localize("filing-templates.index.a_filing_source_is_the_approved_drafts_id_and_sha", "a filing source is {filing, sha}: the approved draft's id and its text's SHA-256");
        else source = { derived: { filing: str(from.filing), sha: from.sha }, text: undefined };
      } else if (typeof from === "string" && parseVersionId(from)) {
        const r = this.#resolve(from, viewer);
        if (!r) fromBad = localize("filing-templates.index.no_version_from_is_readable_here", "no version '{from}' is readable here", { from: from.slice(0, 80) });
        else source = { derived: { version: versionId(r.t.id, r.n) }, text: this.#versionView(r.t, r.n, this.#events(r.t.id)).text };
      } else if (typeof from === "string") {
        const p = this.#proposal(from, viewer);
        if (!p) fromBad = localize("filing-templates.index.no_proposal_from_is_readable_here", "no proposal '{from}' is readable here", { from: from.slice(0, 80) });
        else source = { derived: { proposal: p.proposal_id }, text: p.text, proposal: p.proposal_id };
      } else fromBad = localize("filing-templates.index.from_names_a_version_a_proposal_or_an_approved_filing_draft", "from names a version, a proposal, or (through filings) an approved filing draft");
    }
    const body = text === undefined || text === null ? (source ? source.text : text) : text;
    const bad = this.#textRefusal(body, notes);
    if (bad) return bad;
    if (fromBad) return this.#fromRefusal(fromBad);
    const at = this.#when();
    const name_ = this.#nameOf(member);
    return this.record.transact(() => {
      /* a new template's id is minted here; a named template's is its own (never empty) */
      const tid = t ? t.id : this.#mint("TPL", at.slice(0, 4));
      if (!tid) return mintExhausted("TPL");
      if (!t) {
        /* R1's judge has passed `name` as one line of text */
        this.sql.exec(`INSERT INTO tpl_templates (template_id, bundle_id, project, kind, use, profiles, name, origin, created_by,
                         created_name, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
          tid, scopeProject, scopeProject, kind, use, prof === "general" ? "general" : json(prof), String(name).trim(), "group", member, name_, at);
      }
      const bundle = t ? t.bundle_id : scopeProject;
      const prev = t ? Math.max(0, ...this.#numbers(tid)) : 0;
      const n = prev + 1;
      this.sql.exec(`INSERT INTO tpl_versions (template_id, version, bundle_id, author, author_name, derived_from, created_at)
                     VALUES (?,?,?,?,?,?,?)`, tid, n, bundle, member, name_, source ? json(source.derived) : null, at);
      const sha = sha256HexSync(body);
      this.sql.exec(`INSERT INTO tpl_revisions (template_id, version, bundle_id, text, sha, author, author_name, adopted, at)
                     VALUES (?,?,?,?,?,?,?,?,?)`, tid, n, bundle, body, sha, member, name_, source && source.proposal ? source.proposal : null, at);
      /* R12: a new version starts with its predecessor's notes, marked as carried; then any edit of the author's. */
      if (prev) {
        const was = this.#one(`SELECT text, author, author_name FROM tpl_notes WHERE template_id=? AND version=? ORDER BY nid DESC LIMIT 1`, tid, prev);
        if (was) this.sql.exec(`INSERT INTO tpl_notes (template_id, version, bundle_id, text, author, author_name, carried, at)
                                VALUES (?,?,?,?,?,?,1,?)`, tid, n, bundle, was.text, was.author, was.author_name, at);
      }
      if (typeof notes === "string")
        this.sql.exec(`INSERT INTO tpl_notes (template_id, version, bundle_id, text, author, author_name, carried, at)
                       VALUES (?,?,?,?,?,?,0,?)`, tid, n, bundle, notes, member, name_, at);
      return { ok: true, template: tid, version: versionId(tid, n), sha, state: "draft",
               ...(source ? { derived_from: source.derived } : {}),
               says: word("filing-templates.says.draft_offered_filing") };
    });
  }

  /* ================================================================ R4: templateRevise */

  /** R4 (`op=templaterevise`): a new revision of a draft's text (or a proposal's, `adopt`), every earlier one kept; and
   *  any edit of its notes (R12).
   *  @param {ReviseArgs} [args]
   *  @returns {Revised | TemplateRefusal} */
  templateRevise({ version = null, text = undefined, adopt = null, notes = null, author = null, viewer = null } = {}) {
    const machine = this.#machine("draft", author);
    if (machine) return machine;
    const r = this.#resolve(version, viewer);
    if (!r) return this.#noTemplate(parseVersionId(version)?.template ?? version);
    const { t, n } = r;
    const member = this.#member(author);
    if (!t.project || !member || !this.#call(() => this.membership.isJoinedParticipant(t.project, member)))
      return this.#scope(t, t.origin === "profile" ? localize("filing-templates.index.a_profiles_template_is_read_only_here", "a profile's template is read-only here") : localize("filing-templates.index.a_draft_is_revised_by_a_joined_participant", "a draft is revised by a joined participant of its project"));
    const state = this.#stateOf(this.#events(t.id), n);
    /* DEC-49 REGION is-template-revise */
    if (state !== "draft") return this.#notADraft(t, n, state);
    /* END DEC-49 REGION is-template-revise */
    const p = adopt !== null && adopt !== undefined && adopt !== "" ? this.#proposal(adopt, viewer) : null;
    const adopting = adopt !== null && adopt !== undefined && adopt !== "";
    const body = text !== undefined && text !== null ? text : p ? p.text : undefined;
    const notesOnly = body === undefined && !adopting && typeof notes === "string";
    if (!notesOnly) { const bad = this.#textRefusal(body, notes); if (bad) return bad; }
    else { const bad = this.#notesRefusal(notes); if (bad) return bad; }
    if (adopting && !p) return this.#fromRefusal(localize("filing-templates.index.no_proposal_from_is_readable_here", "no proposal '{from}' is readable here", { from: String(adopt).slice(0, 80) }));
    const at = this.#when();
    const name_ = this.#nameOf(member);
    return this.record.transact(() => {
      let sha = this.#latestRevision(t.id, n).sha;
      if (!notesOnly) {
        sha = sha256HexSync(body);
        this.sql.exec(`INSERT INTO tpl_revisions (template_id, version, bundle_id, text, sha, author, author_name, adopted, at)
                       VALUES (?,?,?,?,?,?,?,?,?)`, t.id, n, t.bundle_id, body, sha, member, name_, p ? p.proposal_id : null, at);
      }
      if (typeof notes === "string")
        this.sql.exec(`INSERT INTO tpl_notes (template_id, version, bundle_id, text, author, author_name, carried, at)
                       VALUES (?,?,?,?,?,?,0,?)`, t.id, n, t.bundle_id, notes, member, name_, at);
      const revisions = this.#count(`SELECT COUNT(*) AS c FROM tpl_revisions WHERE template_id=? AND version=?`, t.id, n);
      if (p) return { ok: true, version: versionId(t.id, n), sha, state: "draft", adopted: p.proposal_id, revisions };
      return { ok: true, version: versionId(t.id, n), sha, state: "draft", revisions };
    });
  }

  /* ================================================================ R6: templatePropose */

  /** R6 (`op=templatepropose`): any credential proposes wording, for a named template or for a kind, stored apart and
   *  labelled; it is a template's text only when a member takes it as `from` or `adopt`s it. `run`, `model` and
   *  `skill_pack` are the run's own statement of itself (R5 lists them as stated).
   *  @param {ProposeArgs} [args]
   *  @returns {Proposed | TemplateRefusal | MintExhausted} */
  templatePropose({ template = null, kind = null, text = undefined, why = null, proposer = null, viewer = null,
                    run = null, model = null, skill_pack = null } = {}) {
    const who = str(proposer);
    /* DEC-49 REGION is-template-propose */
    if (!who) return refuse("TEMPLATE_NO_PROPOSER", localize("filing-templates.index.no_stamped_proposer_a_proposal_names_who_made_it", "no stamped proposer: a proposal names who made it"));
    /** @type {Template | null} */
    let t = null;
    if (template !== null && template !== undefined && template !== "") {
      t = this.#template(template, viewer);
      if (!t) return this.#noTemplate(template);
    } else if (typeof kind !== "string" || !KIND_RE.test(kind)) {
      const r = this.#shapeRefusal({ kind: typeof kind === "string" ? kind : "" });
      if (r) return r;
    }
    const bad = this.#textRefusal(text);
    if (bad) return bad;
    if (!textUpTo(why, PROPOSAL_WHY_MAX) || typeof why !== "string")
      return refuse("TEMPLATE_WHY_REFUSED", localize("filing-templates.index.say_why_in_1_to", "say why in 1 to {PROPOSAL_WHY_MAX} characters", { PROPOSAL_WHY_MAX: String(PROPOSAL_WHY_MAX) }), { max: PROPOSAL_WHY_MAX });
    /* END DEC-49 REGION is-template-propose */
    const at = this.#when();
    /** @param {unknown} v @returns {string | null} */
    const cut = (v) => (str(v) ? String(v).trim().slice(0, 200) : null);
    return this.record.transact(() => {
      const id = this.#mint("TPP", at.slice(0, 4));
      if (!id) return mintExhausted("TPP");
      const sha = sha256HexSync(text);
      /* with no template named, `kind` has passed R1's first judge as a kind's text */
      const k = t ? t.kind : typeof kind === "string" ? kind : null;
      this.sql.exec(`INSERT INTO tpl_proposals (proposal_id, bundle_id, template_id, kind, text, sha, why, proposer, run, model,
                       skill_pack, at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
        id, t ? t.bundle_id : null, t ? t.id : null, k, text, sha, why.trim(), who, cut(run), cut(model), cut(skill_pack), at);
      return { ok: true, proposal: { id, template: t ? t.id : null, kind: k, sha, why: why.trim(), at,
                                     label: proposalLabel(who, "template") },
               evidence: false, says: word("filing-templates.says.proposed_wording_stored") };
    });
  }

  /* ================================================================ R7: templateSubmit */

  /* R8: a grant is live while it is not revoked and its version is a draft or in review. */
  /** @param {string} tid @param {number} n @param {EventRow[]} events @returns {GrantRow[]} */
  #liveGrants(tid, n, events) {
    if (!["draft", "in_review"].includes(this.#stateOf(events, n))) return [];
    return this.#rows(`SELECT g.* FROM tpl_grants g WHERE g.template_id=? AND g.version=?
                         AND NOT EXISTS (SELECT 1 FROM tpl_grant_revocations r WHERE r.grant_id=g.grant_id) ORDER BY g.grant_id`, tid, n)
      .map(grantRow);
  }

  /** R7 (`op=templatesubmit`): a draft goes to review, its text and sha fixed, with the members asked to review it.
   *  @param {SubmitArgs} [args]
   *  @returns {Submitted | TemplateRefusal} */
  templateSubmit({ version = null, reviewers = null, author = null, viewer = null } = {}) {
    const machine = this.#machine("draft", author);
    if (machine) return machine;
    const r = this.#resolve(version, viewer);
    if (!r) return this.#noTemplate(parseVersionId(version)?.template ?? version);
    const { t, n } = r;
    const member = this.#member(author);
    if (!t.project || !member || !this.#call(() => this.membership.isJoinedParticipant(t.project, member)))
      return this.#scope(t, t.origin === "profile" ? localize("filing-templates.index.a_profiles_template_is_read_only_here", "a profile's template is read-only here") : localize("filing-templates.index.a_draft_is_submitted_by_a_joined_participant", "a draft is submitted by a joined participant of its project"));
    const events = this.#events(t.id);
    const state = this.#stateOf(events, n);
    if (state !== "draft") return this.#notADraft(t, n, state);
    const asked = [...new Set(listOf(reviewers).map((x) => (x.includes(":") ? x : `member:${x}`)))];
    /** @type {string[]} */
    const ids = [];
    /* DEC-49 REGION is-template-submit */
    for (const a of asked) {
      const id = this.#member(a);
      const facts = id ? this.#call(() => this.membership.memberFacts(id)) : null;
      const standing = id && ((facts && facts.status === "active") || this.#call(() => this.membership.isAdministrator(id)) === true);
      /* no id stands for nobody: `!id` answers as `!standing` does */
      if (!id || !standing || !this.#canSee(t, `member:${id}`))
        return refuse("REVIEWER_UNKNOWN", localize("filing-templates.index.a_is_not_a_member", "'{a}' is not a member who can read the template", { a: String(a.slice(0, 80)) }), { reviewer: a.slice(0, 80) });
      ids.push(id);
    }
    if (!ids.length && !this.#liveGrants(t.id, n, events).length)
      return refuse("NO_REVIEWERS", localize("filing-templates.index.name_a_member_to_review_it_or_open_a_review_grant", "name a member to review it, or open a review grant on the version first"));
    /* END DEC-49 REGION is-template-submit */
    const at = this.#when();
    const sha = this.#latestRevision(t.id, n).sha;
    const name_ = this.#nameOf(member);
    return this.record.transact(() => {
      this.sql.exec(`INSERT INTO tpl_events (template_id, version, bundle_id, event, actor, actor_name, detail, at)
                     VALUES (?,?,?,?,?,?,?,?)`, t.id, n, t.bundle_id, "submitted", member, name_, json({ sha, reviewers: ids }), at);
      for (const id of ids)
        this.sql.exec(`INSERT INTO tpl_reviewers (template_id, version, member, bundle_id, member_name, asked_by, asked_name, at)
                       VALUES (?,?,?,?,?,?,?,?)`, t.id, n, id, t.bundle_id, this.#nameOf(id), member, name_, at);
      return { ok: true, version: versionId(t.id, n), state: "in_review", sha,
               reviewers: ids.map((id) => ({ member: id, name: this.#nameOf(id) })),
               grants: this.#liveGrants(t.id, n, this.#events(t.id)).map((g) => g.grant_id) };
    });
  }

  /* ================================================================ R8: review grants */

  /** R8 (`op=templatereviewgrant`): a participant of the template's project opens a revocable door to one draft or
   *  in-review version for a named non-member, by a secret whose SHA-256 the control plane took.
   *  @param {GrantArgs} [args]
   *  @returns {GrantOpened | TemplateRefusal | MintExhausted} */
  templateReviewGrant({ version = null, recipient = null, organisation = null, secretSha = null, by = null, viewer = null } = {}) {
    const machine = this.#machine("draft", by);
    if (machine) return machine;
    const r = this.#resolve(version, viewer);
    if (!r) return this.#noTemplate(parseVersionId(version)?.template ?? version);
    const { t, n } = r;
    const member = this.#member(by);
    if (!t.project || !member || !this.#call(() => this.membership.isJoinedParticipant(t.project, member)))
      return this.#scope(t, t.origin === "profile" ? localize("filing-templates.index.a_profiles_template_is_read_only_here", "a profile's template is read-only here") : localize("filing-templates.index.a_review_grant_is_opened_by_a_joined_participant", "a review grant is opened by a joined participant of the template's project"));
    const state = this.#stateOf(this.#events(t.id), n);
    if (!["draft", "in_review"].includes(state)) return this.#notInReview(t, n, state);
    /* DEC-49 REGION is-template-grant */
    if (!oneLine(recipient, GRANT_FIELD_MAX) || !oneLine(organisation, GRANT_FIELD_MAX)
        || typeof recipient !== "string" || typeof organisation !== "string")
      return refuse("GRANT_RECIPIENT_REFUSED", localize("filing-templates.index.the_reviewer_and_their_organisation", "the reviewer and their organisation, each one line of 1 to {GRANT_FIELD_MAX} characters", { GRANT_FIELD_MAX: String(GRANT_FIELD_MAX) }),
                    { max: GRANT_FIELD_MAX });
    const s = typeof secretSha === "string" ? secretSha.trim() : "";
    if (!SHA_RE.test(s) || this.#one(`SELECT 1 AS x FROM tpl_grants WHERE secret_sha=?`, s))
      return refuse("GRANT_NO_SECRET", localize("filing-templates.index.no_fresh_secret_digest_was_stamped_for_this_grant", "no fresh secret digest was stamped for this grant: your team's Civicsmith makes the secret"));
    /* END DEC-49 REGION is-template-grant */
    const at = this.#when();
    return this.record.transact(() => {
      const id = this.#mint("TRG", at.slice(0, 4));
      if (!id) return mintExhausted("TRG");
      const name_ = this.#nameOf(member);
      this.sql.exec(`INSERT INTO tpl_grants (grant_id, template_id, version, bundle_id, recipient, organisation, secret_sha, actor,
                       actor_name, at) VALUES (?,?,?,?,?,?,?,?,?,?)`,
        id, t.id, n, t.bundle_id, recipient.trim(), organisation.trim(), s, member, name_, at);
      return { ok: true, grant: id, version: versionId(t.id, n), recipient: recipient.trim(), organisation: organisation.trim(),
               by: { id: member, name: name_ }, at,
               says: word("filing-templates.says.reviewer_reads_comments") };
    });
  }

  /** R8 (`op=templategrantrevoke`): a grant's revocation, recorded with the revoker and instant; a second answers the
   *  first, unchanged.
   *  @param {RevokeArgs} [args]
   *  @returns {Revoked | TemplateRefusal} */
  templateGrantRevoke({ grant = null, by = null, viewer = null } = {}) {
    const machine = this.#machine("draft", by);
    if (machine) return machine;
    const row = str(grant) ? this.#one(`SELECT * FROM tpl_grants WHERE grant_id=?`, str(grant)) : null;
    const g = row ? grantRow(row) : null;
    const t = g ? this.#template(g.template_id, viewer) : null;
    /* DEC-49 REGION is-template-grant-revoke */
    if (!g || !t) return refuse("NO_SUCH_GRANT", localize("filing-templates.index.no_review_grant_by_that_id_is_readable_here", "no review grant by that id is readable here"), { grant: str(grant) });
    /* END DEC-49 REGION is-template-grant-revoke */
    const member = this.#member(by);
    if (!member || !this.#call(() => this.membership.isJoinedParticipant(t.project, member)))
      return this.#scope(t, localize("filing-templates.index.a_review_grant_is_revoked_by_a_joined_participant", "a review grant is revoked by a joined participant of the template's project"));
    const held = this.#one(`SELECT actor, actor_name, at FROM tpl_grant_revocations WHERE grant_id=?`, g.grant_id);
    if (held) return { ok: true, grant: g.grant_id, existed: true, revoked: { by: { id: textOf(held.actor), name: textOf(held.actor_name) }, at: textOf(held.at) } };
    const at = this.#when();
    const name_ = this.#nameOf(member);
    this.sql.exec(`INSERT INTO tpl_grant_revocations (grant_id, bundle_id, actor, actor_name, at) VALUES (?,?,?,?,?)`,
                  g.grant_id, g.bundle_id, member, name_, at);
    return { ok: true, grant: g.grant_id, existed: false, revoked: { by: { id: member, name: name_ }, at } };
  }

  /* R8: the door: a live grant for `secretSha`, as {grant, t, n}, or null (the dead answer). */
  /** @param {unknown} secretSha @returns {Door | null} */
  #door(secretSha) {
    const s = typeof secretSha === "string" ? secretSha.trim() : "";
    if (!SHA_RE.test(s)) return null;
    const row = this.#one(`SELECT * FROM tpl_grants WHERE secret_sha=?
                           AND NOT EXISTS (SELECT 1 FROM tpl_grant_revocations r WHERE r.grant_id=tpl_grants.grant_id)`, s);
    const g = row ? grantRow(row) : null;
    const t = g ? this.#groupTemplate(g.template_id) : null;
    if (!g || !t || !["draft", "in_review"].includes(this.#stateOf(this.#events(t.id), g.version))) return null;
    return { grant: g, t, n: g.version };
  }
  /* Through a door, a version asked must be the grant's own; absent, it is. */
  /** @param {Door} d @param {unknown} asked @returns {boolean} */
  static #doorAdmits(d, asked) {
    if (asked === null || asked === undefined || asked === "") return true;
    const p = parseVersionId(asked);
    return p ? p.template === d.t.id && p.version === d.n : String(asked).trim() === String(d.n);
  }
  /** @param {unknown} s @returns {boolean} */
  static #hasSecret(s) { return s !== null && s !== undefined && s !== ""; }

  /* ================================================================ R9: templateReview */

  /** R9 (`op=templatereview`): one review against the version's present sha, by a member who may see the template or
   *  through a live grant.
   *  @param {ReviewArgs} [args]
   *  @returns {Reviewed | TemplateRefusal | NoTemplateGrant} */
  templateReview({ version = null, outcome = null, scope = null, comment = null, credential = null, sha = null,
                   author = null, secretSha = null, viewer = null } = {}) {
    /** @type {Template} */
    let t;
    /** @type {number} */
    let n;
    /** @type {Reviewing} */
    let reviewer;
    if (FilingTemplates.#hasSecret(secretSha)) {
      const d = this.#door(secretSha);
      if (!d || !FilingTemplates.#doorAdmits(d, version)) return noTemplateGrant();
      ({ t, n } = d);
      reviewer = { kind: "professional", id: d.grant.grant_id, name: d.grant.recipient, organisation: d.grant.organisation };
    } else {
      const machine = this.#machine("review", author);
      if (machine) return machine;
      const r = this.#resolve(version, viewer);
      const member = this.#member(author);
      if (!r || !member) return this.#noTemplate(parseVersionId(version)?.template ?? version);
      ({ t, n } = r);
      const ex = this.#call(() => this.membership.expertiseList({ memberId: member }));
      reviewer = { kind: "member", id: member, name: this.#nameOf(member),
                   expertise: ex && Array.isArray(ex.expertise) ? ex.expertise.filter((e) => e.state !== "withdrawn")
                     .map((e) => ({ label: e.label, confirmed: e.confirmed === true })) : [] };
    }
    const state = t.origin === "profile" ? "approved" : this.#stateOf(this.#events(t.id), n);
    if (state !== "in_review") return this.#notInReview(t, n, state);
    const present = this.#latestRevision(t.id, n).sha;
    /* DEC-49 REGION is-template-review */
    if (!(typeof outcome === "string" && REVIEW_OUTCOMES.includes(outcome)) || !oneLine(scope, REVIEW_SCOPE_MAX)
        || (comment !== null && comment !== undefined && !textUpTo(comment, REVIEW_COMMENT_MAX, 0))
        || (reviewer.kind === "professional" && credential !== null && credential !== undefined && !oneLine(credential, REVIEW_CREDENTIAL_MAX))
        || typeof scope !== "string")
      return refuse("REVIEW_REFUSED", localize("filing-templates.index.outcome_is_one_of_review", "outcome is one of {REVIEW_OUTCOMES}; scope 1 to {REVIEW_SCOPE_MAX} characters; comment at most {REVIEW_COMMENT_MAX}; credential at most {REVIEW_CREDENTIAL_MAX}", { REVIEW_OUTCOMES: String(REVIEW_OUTCOMES.join(", ")), REVIEW_SCOPE_MAX: String(REVIEW_SCOPE_MAX), REVIEW_COMMENT_MAX: String(REVIEW_COMMENT_MAX), REVIEW_CREDENTIAL_MAX: String(REVIEW_CREDENTIAL_MAX) }), { outcomes: REVIEW_OUTCOMES });
    if (sha !== null && sha !== undefined && sha !== "" && sha !== present)
      return refuse("REVIEW_STALE", localize("filing-templates.index.the_text_reviewed_is_not_the_versions_present_text", "the text reviewed is not the version's present text"), { sha: present });
    /* END DEC-49 REGION is-template-review */
    const at = this.#when();
    /* a professional's credential, trimmed (`str`), else none */
    const cred = reviewer.kind === "professional" ? str(credential) : null;
    this.sql.exec(`INSERT INTO tpl_reviews (template_id, version, bundle_id, sha, kind, reviewer, reviewer_name, organisation,
                     credential, expertise, outcome, scope, comment, at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      t.id, n, t.bundle_id, present, reviewer.kind, reviewer.id, reviewer.name, reviewer.kind === "professional" ? reviewer.organisation : null, cred,
      reviewer.kind === "member" ? json(reviewer.expertise) : null, outcome, scope.trim(), str(comment) ? comment : null, at);
    return { ok: true, version: versionId(t.id, n), review: {
      kind: reviewer.kind, outcome, scope: scope.trim(), sha: present, at,
      reviewer: reviewer.kind === "professional"
        ? { grant: reviewer.id, name: reviewer.name, organisation: reviewer.organisation, credential: cred, credential_says: word("filing-templates.credential_says.stated_verified") }
        : { id: reviewer.id, name: reviewer.name, expertise: reviewer.expertise } } };
  }

  /* ================================================================ R10: templateApprove */

  /** R10 (`op=templateapprove`): an owner of the template's project approves an in-review version after the reviews its
   *  tier requires, the earlier approved version then `updated`; with `widen`, an administrator makes an approved
   *  project template group-wide.
   *  @param {ApproveArgs} [args]
   *  @returns {Approved | Widened | TemplateRefusal | MintExhausted} */
  templateApprove({ version = null, widen = false, reason = null, by = null, viewer = null } = {}) {
    const machine = this.#machine("approve", by);
    if (machine) return machine;
    const r = this.#resolve(version, viewer);
    if (!r) return this.#noTemplate(parseVersionId(version)?.template ?? version);
    const { t, n } = r;
    const member = this.#member(by);
    /** @type {EventRow[]} */
    const events = t.origin === "profile" ? [] : this.#events(t.id);
    const state = t.origin === "profile" ? "approved" : this.#stateOf(events, n);
    const widening = widen === true || widen === "true" || widen === "1" || widen === 1;
    const name_ = member ? this.#nameOf(member) : null;
    /* DEC-49 REGION is-template-approve */
    if (widening) {
      if (t.origin === "profile") return this.#notAnApprover(t, localize("filing-templates.index.a_profiles_template_is_already_offered_to_the_whole_team", "a profile's template is already offered to the whole team"));
      if (!OFFERED.includes(state) || t.retired)
        return refuse("TEMPLATE_NOT_APPROVED", localize("filing-templates.index.the_version_is_v1_only", "the version is {v1}: only an approved project template is widened", { v1: String(t.retired ? localize("filing-templates.index.of_a_retired_template", "of a retired template") : state) }),
                      { version: versionId(t.id, n), state });
      if (!member || this.#call(() => this.membership.isAdministrator(member)) !== true)
        return this.#notAnApprover(t, localize("filing-templates.index.an_administrator_makes_a_template_team_wide", "an administrator makes a template team-wide"));
      if (t.widened) return { ok: true, template: t.id, existed: true, widened: t.widened, scope: "group" };
      const at = this.#when();
      this.sql.exec(`INSERT INTO tpl_events (template_id, version, bundle_id, event, actor, actor_name, detail, at)
                     VALUES (?,NULL,?,?,?,?,?,?)`, t.id, t.bundle_id, "widened", member, name_, json({ from: { project: t.project } }), at);
      /* a member's name, read above, is never null */
      return { ok: true, template: t.id, existed: false, scope: "group", widened: { by: { id: member, name: name_ ?? member }, at } };
    }
    if (state !== "in_review") return this.#notInReview(t, n, state);
    if (!member || this.#call(() => this.membership.isProjectOwner(t.project, member)) !== true)
      return this.#notAnApprover(t, localize("filing-templates.index.an_owner_of_the_templates_project_approves_it", "an owner of the template's project approves it"));
    const v = this.#one(`SELECT author FROM tpl_versions WHERE template_id=? AND version=?`, t.id, n);
    if (!v) throw new TypeError(`filing-templates: no version ${versionId(t.id, n)} is held`);
    const author = textOf(v.author);
    const others = this.#contributors(t.id, n).filter((c) => c.kind === "member" && c.member !== author);
    if (author === member && !others.length)
      return refuse("APPROVER_IS_AUTHOR", localize("filing-templates.index.you_are_the_versions_author_and_its_only_member_contributor", "you are the version's author and its only member contributor: another member approves it"),
                    { version: versionId(t.id, n) });
    const sha = this.#latestRevision(t.id, n).sha;
    const standing = this.#reviews(t.id, n).filter((x) => x.stands && x.sha === sha);
    const tier = this.#tierOf(t.kind, t.profiles);
    const why = textUpTo(reason, APPROVAL_REASON_MAX) && typeof reason === "string" ? reason.trim() : null;
    const needs = tier === 1 ? "member" : "professional";
    const blocking = standing.filter((x) => x.outcome === "changes_requested");
    const met = standing.some((x) => x.kind === needs && x.outcome === "no_concerns") || (needs === "professional" && !!why);
    if (blocking.length || !met)
      return refuse("REVIEWS_INSUFFICIENT", blocking.length ? localize("filing-templates.index.a_review_requesting_changes_stands", "a review requesting changes stands")
        : tier === 1 ? localize("filing-templates.index.a_tier_1_kind_needs_one_members_review", "a Tier 1 kind needs one member's review with no concerns")
        : localize("filing-templates.index.v1_needs_a_professionals_review", "{v1} needs a professional's review with no concerns, or the approver's reason for going without one (1 to {APPROVAL_REASON_MAX} characters)", { v1: String(tier === "undetermined" ? localize("filing-templates.index.an_undetermined_tier", "an undetermined tier") : localize("filing-templates.index.tier_number", "Tier {tier}", { tier: String(tier) })), APPROVAL_REASON_MAX: String(APPROVAL_REASON_MAX) }),
        { version: versionId(t.id, n), tier, needs, reviews: FilingTemplates.#summary(standing, sha) });
    /* END DEC-49 REGION is-template-approve */
    /* R33: after the reviews, a file version of the request-for-comment kind must hold the quoting sentence */
    const quoting = t.use === "file" && t.kind === RFC_KIND ? rfcQuotingRefusal(this.#latestRevision(t.id, n).text, { version: versionId(t.id, n) }) : null;
    if (quoting) return quoting;
    const at = this.#when();
    const prev = this.#latestApproved(t, events);
    return this.record.transact(() => {
      /** @type {"1" | "2" | "3" | "undetermined"} the tier as `RISK_TIERS` keys it */
      const tierKey = tier === "undetermined" ? "undetermined" : tier === 1 ? "1" : tier === 2 ? "2" : "3";
      const detail = { tier, tier_words: RISK_TIERS[tierKey] ?? null, profiles: t.profiles, reason: why, sha };
      this.sql.exec(`INSERT INTO tpl_events (template_id, version, bundle_id, event, actor, actor_name, detail, at)
                     VALUES (?,?,?,?,?,?,?,?)`, t.id, n, t.bundle_id, "approved", member, name_, json(detail), at);
      if (prev !== null && prev !== n)
        this.sql.exec(`INSERT INTO tpl_events (template_id, version, bundle_id, event, actor, actor_name, detail, at)
                       VALUES (?,?,?,?,?,?,?,?)`, t.id, prev, t.bundle_id, "updated", member, name_, json({ by: n }), at);
      return { ok: true, version: versionId(t.id, n), state: "approved",
               approved: { by: { id: member, name: name_ ?? member }, at, ...detail },
               updated: prev !== null && prev !== n ? versionId(t.id, prev) : null,
               says: word("filing-templates.says.approved_offered_filing") };
    });
  }

  /* ================================================================ R11: templateRetire */

  /** R11 (`op=templateretire`): without `version`, an approver of its scope retires the whole template; with it, its
   *  author withdraws a draft or in-review version. Nothing is deleted.
   *  @param {RetireArgs} [args]
   *  @returns {Retired | Withdrawn | TemplateRefusal} */
  templateRetire({ template = null, version = null, reason = null, by = null, viewer = null } = {}) {
    const machine = this.#machine("approve", by);
    if (machine) return machine;
    const named = template ?? parseVersionId(version)?.template ?? null;
    const t = this.#template(named, viewer);
    if (!t) return this.#noTemplate(named);
    const member = this.#member(by);
    const why = textUpTo(reason, ENDING_REASON_MAX);
    if (version === null || version === undefined || version === "") {
      const approver = t.origin !== "profile" && !!member && (t.widened
        ? this.#call(() => this.membership.isAdministrator(member)) === true
        : this.#call(() => this.membership.isProjectOwner(t.project, member)) === true);
      if (!approver) return this.#notAnApprover(t, t.origin === "profile" ? localize("filing-templates.index.a_profiles_template_is_read_only_here", "a profile's template is read-only here")
        : t.widened ? localize("filing-templates.index.an_administrator_retires_a_team_wide_template", "an administrator retires a team-wide template") : localize("filing-templates.index.an_owner_of_the_templates_project_retires_it", "an owner of the template's project retires it"));
      /* DEC-49 REGION is-template-retire */
      if (!why || typeof reason !== "string") return refuse("TEMPLATE_REASON_REFUSED", localize("filing-templates.index.give_the_reason_in_1", "give the reason in 1 to {ENDING_REASON_MAX} characters", { ENDING_REASON_MAX: String(ENDING_REASON_MAX) }), { max: ENDING_REASON_MAX });
      if (t.retired) return refuse("TEMPLATE_ALREADY_ENDED", localize("filing-templates.index.the_template_was_already_retired", "the template was already retired"), { template: t.id, ended: { ending: "retired", ...t.retired } });
      /* END DEC-49 REGION is-template-retire */
      const at = this.#when();
      const name_ = this.#nameOf(member);
      this.sql.exec(`INSERT INTO tpl_events (template_id, version, bundle_id, event, actor, actor_name, detail, at)
                     VALUES (?,NULL,?,?,?,?,?,?)`, t.id, t.bundle_id, "retired", member, name_, json({ reason: reason.trim() }), at);
      return { ok: true, template: t.id, retired: { by: { id: member, name: name_ }, at, reason: reason.trim() },
               says: word("filing-templates.says.retired_versions_offered") };
    }
    const n = this.#versionOf(t, version);
    if (n === null) return this.#noTemplate(named);
    const events = t.origin === "profile" ? [] : this.#events(t.id);
    const v = t.origin === "profile" ? null : this.#one(`SELECT author FROM tpl_versions WHERE template_id=? AND version=?`, t.id, n);
    if (!v || !member || v.author !== member) return this.#scope(t, localize("filing-templates.index.a_version_is_withdrawn_by_its_author", "a version is withdrawn by its author"));
    const state = this.#stateOf(events, n);
    if (OFFERED.includes(state)) return this.#notADraft(t, n, state);
    /* DEC-49 REGION is-template-retire */
    if (!why || typeof reason !== "string") return refuse("TEMPLATE_REASON_REFUSED", localize("filing-templates.index.give_the_reason_in_1_2", "give the reason in 1 to {ENDING_REASON_MAX} characters", { ENDING_REASON_MAX: String(ENDING_REASON_MAX) }), { max: ENDING_REASON_MAX });
    /* a version is withdrawn exactly when its events hold its withdrawal (`#stateOf`) */
    const e = state === "withdrawn" ? events.find((x) => x.version === n && x.event === "withdrawn") : undefined;
    if (e) {
      return refuse("TEMPLATE_ALREADY_ENDED", localize("filing-templates.index.the_version_was_already_withdrawn", "the version was already withdrawn"), { version: versionId(t.id, n),
        ended: { ending: "withdrawn", by: { id: e.actor, name: e.actor_name }, at: e.at, reason: fieldsOf(parse(e.detail)).reason ?? null } });
    }
    /* END DEC-49 REGION is-template-retire */
    const at = this.#when();
    const name_ = this.#nameOf(member);
    this.sql.exec(`INSERT INTO tpl_events (template_id, version, bundle_id, event, actor, actor_name, detail, at)
                   VALUES (?,?,?,?,?,?,?,?)`, t.id, n, t.bundle_id, "withdrawn", member, name_, json({ reason: reason.trim() }), at);
    return { ok: true, version: versionId(t.id, n), state: "withdrawn", withdrawn: { by: { id: member, name: name_ }, at, reason: reason.trim() } };
  }

  /* ================================================================ R12, R13: comments and notes */

  /** R13 (`op=templatecomment`): a comment on a version, attributed to the member, the grant or a labelled run; with
   *  `note`, a note added (R12) by a member who may revise, once the version has left draft.
   *  @param {CommentArgs} [args]
   *  @returns {Commented | TemplateRefusal | NoTemplateGrant} */
  templateComment({ template = null, version = null, text = null, note = false, author = null, secretSha = null, viewer = null } = {}) {
    /** @type {Template | null} */
    let t;
    /** @type {number | null} */
    let n;
    /** @type {Commenter | null} */
    let by;
    if (FilingTemplates.#hasSecret(secretSha)) {
      const d = this.#door(secretSha);
      if (!d || (template && str(template) !== d.t.id) || !FilingTemplates.#doorAdmits(d, version)) return noTemplateGrant();
      ({ t, n } = d);
      by = { kind: "grant", id: d.grant.grant_id, name: d.grant.recipient, organisation: d.grant.organisation };
    } else {
      t = this.#template(template ?? parseVersionId(version)?.template, viewer);
      n = t ? this.#versionOf(t, version) : null;
      if (!t || n === null) return this.#noTemplate(template);
      const who = str(author);
      const member = this.#member(author);
      by = !who ? null : isMachineIdentity(who) ? { kind: "run", id: who, name: who, label: proposalLabel(who, "template") }
        : member ? { kind: "member", id: member, name: this.#nameOf(member) } : null;
    }
    const isNote = note === true || note === "true" || note === "1" || note === 1;
    /* DEC-49 REGION is-template-comment */
    if (!by || !textUpTo(text, COMMENT_MAX) || typeof text !== "string")
      return refuse("COMMENT_REFUSED", by ? localize("filing-templates.index.a_comment_is_1_to", "a comment is 1 to {COMMENT_MAX} characters", { COMMENT_MAX: String(COMMENT_MAX) }) : localize("filing-templates.index.a_comment_names_who_wrote_it", "a comment names who wrote it: this call carries nobody"),
                    { max: COMMENT_MAX });
    if (isNote) {
      if (by.kind !== "member" || !t.project || !this.#call(() => this.membership.isJoinedParticipant(t.project, by.id)))
        return this.#scope(t, localize("filing-templates.index.a_note_is_added_by_a_member_who_may_revise", "a note is added by a member who may revise the template"));
      if (this.#stateOf(this.#events(t.id), n) === "draft")
        return refuse("COMMENT_REFUSED", localize("filing-templates.index.a_drafts_notes_are_edited_by_revising_it", "a draft's notes are edited by revising it (op=templaterevise, notes=)"), { max: COMMENT_MAX });
    }
    /* END DEC-49 REGION is-template-comment */
    const at = this.#when();
    this.sql.exec(`INSERT INTO tpl_comments (template_id, version, bundle_id, text, note, kind, author, author_name, organisation, at)
                   VALUES (?,?,?,?,?,?,?,?,?,?)`, t.id, n, t.bundle_id, text, isNote ? 1 : 0, by.kind, by.id, by.name,
                  by.kind === "grant" ? by.organisation : null, at);
    return { ok: true, comment: { template: t.id, version: versionId(t.id, n), text, note: isNote, by: FilingTemplates.#by(by), at } };
  }
  /** @param {CommentBy} b @returns {CommentAuthor} */
  static #by(b) {
    return b.kind === "grant" ? { kind: "grant", grant: b.id, name: b.name, organisation: b.organisation }
      : b.kind === "run" ? { kind: "run", label: b.label ?? proposalLabel(b.id, "template") } : { kind: "member", id: b.id, name: b.name };
  }

  /** R13 (`op=templatecomments`): a template's comments (or one version's), newest last, `limit` in [1, 500]; a grant's
   *  door reads only its own version's.
   *  @param {CommentsArgs} [args]
   *  @returns {CommentsRead | TemplateRefusal | NoTemplateGrant} */
  templateComments({ template = null, version = null, limit = null, author = null, secretSha = null, viewer = null } = {}) {
    /** @type {Template | null} */
    let t;
    /** @type {number | null} */
    let n = null;
    if (FilingTemplates.#hasSecret(secretSha)) {
      const d = this.#door(secretSha);
      if (!d || (template && str(template) !== d.t.id) || !FilingTemplates.#doorAdmits(d, version)) return noTemplateGrant();
      ({ t, n } = d);
    } else {
      t = this.#template(template ?? parseVersionId(version)?.template, viewer);
      if (!t) return this.#noTemplate(template);
      if (version !== null && version !== undefined && version !== "") { n = this.#versionOf(t, version); if (n === null) return this.#noTemplate(template); }
    }
    const max = clamp(limit, COMMENTS_MAX, COMMENTS_MAX);
    const rows = this.#rows(`SELECT * FROM tpl_comments WHERE template_id=? ${n !== null ? "AND version=?" : ""} ORDER BY cid LIMIT ?`,
                            t.id, ...(n !== null ? [n] : []), max + 1);
    return { ok: true, template: t.id, ...(n !== null ? { version: versionId(t.id, n) } : {}), limit: max,
             truncated: rows.length > max,
             comments: rows.slice(0, max).map((c) => ({ version: versionId(t.id, numOf(c.version)), text: textOf(c.text), note: c.note === 1,
               by: FilingTemplates.#by({ kind: textOf(c.kind), id: textOf(c.author), name: textOf(c.author_name), organisation: textOrNull(c.organisation) }),
               at: textOf(c.at) })) };
  }

  /* ================================================================ R14, R15: the reads */

  /** @param {unknown} viewer @returns {Template[]} */
  #visibleTemplates(viewer) {
    const group = this.#rows(`SELECT template_id FROM tpl_templates ORDER BY created_at DESC, template_id DESC`)
      .flatMap((r) => { const t = this.#groupTemplate(r.template_id); return t && this.#canSee(t, viewer) ? [t] : []; });
    const prof = this.#profileTemplates().filter((t) => this.#canSee(t, viewer));
    return [...group, ...prof].sort((a, b) => (a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : a.id < b.id ? 1 : -1));
  }

  /** R14 (`op=templates`): the templates the viewer may see, newest first, at most 200, with `truncated`. By default
   *  every offered version, the latest approved marked `default: true`; `state` lists instead drafts, versions in
   *  review, withdrawn versions, retired templates' versions, or open proposals (`proposed`).
   *  @param {ListArgs} [args]
   *  @returns {TemplatesListed | ProposalsListed | TemplateRefusal} */
  templatesFor({ kind = null, profile = null, use = null, state = null, viewer = null } = {}) {
    const st = str(state);
    /* DEC-49 REGION is-templates-state */
    if (st && st !== "offered" && !TEMPLATES_STATES_LISTED.includes(st))
      return refuse("TEMPLATES_STATE_REFUSED", localize("filing-templates.index.state_is_offered_or_one", "state is offered or one of {TEMPLATES_STATES_LISTED}", { TEMPLATES_STATES_LISTED: String(TEMPLATES_STATES_LISTED.join(", ")) }), { states: TEMPLATES_STATES_LISTED });
    /* END DEC-49 REGION is-templates-state */
    const k = str(kind), p = str(profile), u = str(use);
    if (st === "proposed") {
      const rows = this.#rows(`SELECT * FROM tpl_proposals p WHERE NOT EXISTS (SELECT 1 FROM tpl_revisions r WHERE r.adopted=p.proposal_id)
                                 ORDER BY at DESC, proposal_id DESC`).map(proposalRow)
        .filter((x) => (!k || x.kind === k) && this.#proposal(x.proposal_id, viewer));
      return { ok: true, state: "proposed", kind: k, truncated: rows.length > TEMPLATES_FOR_MAX,
               proposals: rows.slice(0, TEMPLATES_FOR_MAX).map((x) => ({ id: x.proposal_id, template: x.template_id ?? null, kind: x.kind,
                 text: x.text, sha: x.sha, why: x.why, at: x.at, label: proposalLabel(x.proposer, "template") })),
               says: word("filing-templates.says.proposed_wording_offered") };
    }
    /** @type {Head[]} */
    const out = [];
    for (const t of this.#visibleTemplates(viewer)) {
      if ((k && t.kind !== k) || (u && t.use !== u)) continue;
      if (p && t.profiles !== "general" && !t.profiles.includes(p)) continue;
      /** @type {EventRow[]} */
      const events = t.origin === "profile" ? [] : this.#events(t.id);
      const numbers = t.origin === "profile" ? [Number(t.profileTemplate.version)] : this.#numbers(t.id);
      /** @param {number} n @returns {VersionState} */
      const stateOf = (n) => (t.origin === "profile" ? "approved" : this.#stateOf(events, n));
      /** @type {number[]} */
      let pick;
      if (!st || st === "offered") {
        if (t.retired || this.#profileRefusal(t)) continue;
        pick = numbers.filter((n) => OFFERED.includes(stateOf(n)));
      } else if (st === "retired") pick = t.retired ? numbers : [];
      else pick = t.retired ? [] : numbers.filter((n) => stateOf(n) === st);
      if (!pick.length) continue;
      const dflt = !st || st === "offered" ? this.#latestApproved(t, events) : null;
      /* the head, then what the list adds to it, in this order */
      const head = FilingTemplates.#head(t);
      if (p) head.written_for = t.profiles !== "general" && t.profiles.includes(p);
      head.versions = pick.slice().reverse().map((n) => this.#listed(this.#versionView(t, n, events), n === dflt));
      out.push(head);
    }
    return { ok: true, state: st || "offered", kind: k, profile: p, use: u, templates: out.slice(0, TEMPLATES_FOR_MAX),
             truncated: out.length > TEMPLATES_FOR_MAX };
  }

  /** R14, R15 (`op=templateread`): one version (the latest approved by default, else the latest) with its whole
   *  attribution, the proposals adopted into it and its comments' count; a grant's door reads only its own version.
   *  @param {ReadArgs} [args]
   *  @returns {TemplateReadAnswer | TemplateRefusal | NoTemplateGrant} */
  templateRead({ template = null, version = null, author = null, secretSha = null, viewer = null } = {}) {
    /** @type {Template | null} */
    let t;
    /** @type {number | null} */
    let n;
    if (FilingTemplates.#hasSecret(secretSha)) {
      const d = this.#door(secretSha);
      if (!d || (template && str(template) !== d.t.id) || !FilingTemplates.#doorAdmits(d, version)) return noTemplateGrant();
      ({ t, n } = d);
    } else {
      t = this.#template(template ?? parseVersionId(version)?.template, viewer);
      if (!t) return this.#noTemplate(template);
      /** @type {EventRow[]} */
      const events = t.origin === "profile" ? [] : this.#events(t.id);
      n = version !== null && version !== undefined && version !== "" ? this.#versionOf(t, version)
        : this.#latestApproved(t, events) ?? Math.max(...this.#numbers(t.id));
      if (n === null || !Number.isFinite(n)) return this.#noTemplate(template);
    }
    /** @type {EventRow[]} */
    const events = t.origin === "profile" ? [] : this.#events(t.id);
    const view = this.#versionView(t, n, events);
    const adopted = this.#rows(`SELECT DISTINCT p.* FROM tpl_proposals p JOIN tpl_revisions r ON r.adopted=p.proposal_id
                                 WHERE r.template_id=? AND r.version=? ORDER BY p.proposal_id`, t.id, n)
      .map(proposalRow).map((x) => ({ id: x.proposal_id, sha: x.sha, why: x.why, at: x.at, label: proposalLabel(x.proposer, "template") }));
    const not = this.#profileRefusal(t);
    return { ok: true, template: FilingTemplates.#head(t), version: { ...view, proposals_adopted: adopted },
             comments: this.#count(`SELECT COUNT(*) AS c FROM tpl_comments WHERE template_id=? AND version=?`, t.id, n),
             offered: OFFERED.includes(view.state) && !t.retired && !not,
             ...(view.state === "approved" && n === this.#latestApproved(t, events) ? { default: true } : {}),
             ...(not ? { not_offered: not } : {}),
             ...(not && not.blank ? { blank_unknown: not } : {}) };
  }

  /* ================================================================ R25: offeredVersion */

  /* R26: the one template `name` (`@<handle>`) names among those not retired that the viewer may see, the most specific
     scope first: `project`'s own templates (when given), then the group's (widened), then the active profiles'. The
     first scope holding the handle answers; two there are ambiguous. As `{t}`, or a refusal; writes nothing. */
  /** @param {unknown} name @param {unknown} project @param {unknown} viewer
   *  @returns {{t: Template} | (TemplateRefusal & {t?: undefined})} */
  #byName(name, project, viewer) {
    /* DEC-49 REGION is-template-ref */
    if (typeof name !== "string" || !TEMPLATE_NAME_REF_RE.test(name))
      return refuse("TEMPLATE_REF_REFUSED", localize("filing-templates.index.a_template_is_named_as_at_and_its_names_handle", "a template is named as @ and its name's handle: lower-case letters and digits, runs joined by single hyphens"), { name: typeof name === "string" ? name.slice(0, 80) : null });
    const handle = name.slice(1), proj = str(project);
    /** @param {Template} t */
    const fits = (t) => t && !t.retired && templateHandle(t.name) === handle && this.#canSee(t, viewer);
    const group = this.#rows(`SELECT template_id FROM tpl_templates ORDER BY template_id`).map((r) => this.#groupTemplate(r.template_id));
    /** @type {Template[][]} */
    const scopes = [
      proj ? group.flatMap((t) => (t && !t.widened && t.project === proj ? [t] : [])) : [],
      group.flatMap((t) => (t && t.widened ? [t] : [])),
      this.#profileTemplates(),
    ];
    for (const scope of scopes) {
      const hits = scope.filter(fits);
      if (hits.length > 1)
        return refuse("TEMPLATE_NAME_AMBIGUOUS", localize("filing-templates.index.two_templates_you_can_see_go_by_that_name_in_the_same_scope", "two templates you can see go by that name in the same scope, so neither was chosen: name the template by its id"), { name });
      const [hit] = hits;
      if (hits.length === 1 && hit) return { t: hit };
    }
    /* END DEC-49 REGION is-template-ref */
    return this.#noTemplate(null);
  }

  /** R25 (`filings` R28, R31): the version of `template` a filing or briefing may use, with its metadata; the latest
   *  approved when `version` is absent. R26: `name` (`@<handle>`, with `project` when the draft has one) in place of
   *  `template` names it as the library does. Writes nothing.
   *  @param {OfferArgs} [args]
   *  @returns {Offered | TemplateRefusal} */
  offeredVersion({ template = null, name = null, project = null, version = null, viewer = null } = {}) {
    /** @param {unknown} v */
    const given = (v) => v !== null && v !== undefined && v !== "";
    if (given(template) === given(name)) {
      /* DEC-49 REGION is-template-ref */
      return refuse("TEMPLATE_REF_REFUSED", given(template) ? localize("filing-templates.index.a_template_is_named_by_its_id_or_by_its_name_not_both", "a template is named by its id or by its name, not both")
        : localize("filing-templates.index.no_template_is_named_give_its_id_or_its_name", "no template is named: give its id, or @ and its name"));
      /* END DEC-49 REGION is-template-ref */
    }
    /** @type {Template | null} */
    let t;
    if (given(name)) {
      const found = this.#byName(name, project, viewer);
      if (!found.t) return found;
      t = found.t;
    } else {
      t = this.#template(template, viewer);
      if (!t) return this.#noTemplate(template);
    }
    if (t.retired) return this.#retired(t);
    const not = this.#profileRefusal(t);
    if (not) return not;
    /** @type {EventRow[]} */
    const events = t.origin === "profile" ? [] : this.#events(t.id);
    const latest = this.#latestApproved(t, events);
    const n = version === null || version === undefined || version === "" ? latest : this.#versionOf(t, version);
    const state = n === null ? null : t.origin === "profile" ? "approved" : this.#stateOf(events, n);
    /* DEC-49 REGION is-offered-version */
    /* `state` is null exactly when `n` is */
    if (n === null || state === null)
      return refuse("TEMPLATE_NOT_OFFERED", version ? localize("filing-templates.index.no_such_version_of_this_template", "no such version of this template") : localize("filing-templates.index.the_template_has_no_approved_version", "the template has no approved version"),
        { template: t.id });
    if (!OFFERED.includes(state))
      return refuse("TEMPLATE_NOT_OFFERED", localize("filing-templates.index.the_version_is_state_only", "the version is {state}: only an approved or updated version is offered", { state: String(state) }),
        { template: t.id, version: versionId(t.id, n), state });
    /* END DEC-49 REGION is-offered-version */
    const view = this.#versionView(t, n, events);
    const { id, version: number, ...meta } = this.#listed(view, n === latest);
    return { ok: true, template: t.id, version: id, number, use: t.use, kind: t.kind, profiles: t.profiles, origin: t.origin,
             name: t.name, sha: view.sha, text: view.text, ...meta };
  }

  /* ================================================================ R34, R35: the guide's reads */

  /* R34: the kind's own label, the kind of draft a template is: the label the first profile holding the kind gives it
     (a template's profiles, for a `general` one the active view's), else the kind itself. */
  /** @param {Template} t @returns {string | null} */
  #labelOf(t) {
    for (const p of Array.isArray(t.profiles) ? t.profiles : this.#activeIds()) {
      const e = this.#kindIn(this.#profile(p), t.kind);
      if (e && str(e.label)) return e.label.trim();
    }
    return t.kind;
  }

  /** R34 (`op=templatebyhandle`, a read for a member's session; T51-163, N1046): the text of the version `name` (`@`
   *  and a handle, R26) names, for the version R25 offers: `{template, version, sha, name, origin, default, text,
   *  blanks, label}`. Refusals are R26's and R25's in their order, writing nothing; a version not offered answers its
   *  refusal, never its text. A grant's door (R9) does not reach it: no secret is read.
   *  @param {ByHandleArgs} [args]
   *  @returns {ByHandle | TemplateRefusal} */
  templateByHandle({ name = null, project = null, version = null, viewer = null } = {}) {
    const o = this.offeredVersion({ name, project, version, viewer });
    if (!o.ok) return o;
    /* the template R25 has just offered this viewer */
    return { ok: true, template: o.template, version: o.version, sha: o.sha, name: o.name, origin: o.origin,
             default: o.default === true, text: o.text, blanks: blanksOf(o.text).blanks,
             label: this.#labelOf(sure(this.#template(o.template, viewer), `the template ${o.template} is no longer read`)) };
  }

  /** R35 (T51-163, N858 D8; `filings` R65): the profile templates of `kind` in the active view that R15 does not offer
   *  for want of attribution, each `{handle, name, lacks}`, `lacks` R15's parts (`writer`, `sources`,
   *  `professional_review`, and `second_approval` for R15's `approver`); a kind whose venue is filed with a court
   *  answers `[]` (R28). A pure read of the view and the attribution: writes nothing and never throws.
   *  @param {UnofferedArgs} [args]
   *  @returns {Unoffered[]} */
  unofferedFor({ kind = null, viewer = null } = {}) {
    const k = str(kind);
    if (!k || this.#courtIn(k, null)) return [];
    /** @type {Unoffered[]} */
    const out = [];
    for (const t of this.#profileTemplates()) {
      if (t.kind !== k || !this.#canSee(t, viewer)) continue;
      const lacks = FilingTemplates.#lacks(t.profileTemplate).map((p) => (p === "approver" ? "second_approval" : p));
      if (lacks.length) out.push({ handle: templateHandle(t.name), name: t.name, lacks });
    }
    return out;
  }

  /* ================================================================ R20: reviewsRequested */

  /** R20 (`queue-producers` R20): every (version, member) pair where the member was asked to review, the version is in
   *  review, and the member has given no review of its present sha, each with the template's `project` (its scope's;
   *  null for a group template; N476); at most 500 per page in (version id, member) order after `after` (a previous
   *  page's `cursor`, or a version id, read as after all its members). Writes nothing.
   *  @param {RequestedArgs} [args]
   *  @returns {ReviewsAsked} */
  reviewsRequested({ after = null, limit = null, viewer = null } = {}) {
    const max = clamp(limit, REVIEWS_REQUESTED_MAX, REVIEWS_REQUESTED_MAX);
    const from = str(after);
    const at = from ? /^(.+)#([^#]*)$/.exec(from) : null;
    const vid = `(r.template_id || '@' || r.version)`;
    const seek = at ? { sql: `AND (${vid} > ? OR (${vid} = ? AND r.member > ?))`, args: [at[1], at[1], at[2]] }
      : from ? { sql: `AND ${vid} > ?`, args: [from] } : { sql: "", args: [] };
    const rows = this.#rows(`SELECT r.*, ${vid} AS vid FROM tpl_reviewers r
      WHERE EXISTS (SELECT 1 FROM tpl_events e WHERE e.template_id=r.template_id AND e.version=r.version AND e.event='submitted')
        AND NOT EXISTS (SELECT 1 FROM tpl_events e WHERE e.template_id=r.template_id AND e.version=r.version
                          AND e.event IN ('approved','updated','withdrawn'))
        AND NOT EXISTS (SELECT 1 FROM tpl_reviews v WHERE v.template_id=r.template_id AND v.version=r.version AND v.kind='member'
                          AND v.reviewer=r.member AND v.sha=(SELECT x.sha FROM tpl_revisions x WHERE x.template_id=r.template_id
                            AND x.version=r.version ORDER BY x.rid DESC LIMIT 1))
        ${seek.sql}
      ORDER BY vid, r.member`, ...seek.args);
    const seen = new Map(/** @type {Array<[SqlValue | undefined, Template | null]>} */ ([]));
    /** @type {ReviewAsked[]} */
    const items = [];
    let truncated = false;
    for (const r of rows) {
      if (!seen.has(r.template_id)) seen.set(r.template_id, this.#template(r.template_id, viewer));
      const t = seen.get(r.template_id);
      if (!t) continue;
      if (items.length === max) { truncated = true; break; }
      /* the template's `scope`'s project (R1), as `#template` answers it: null once widened, never the `project` field */
      const project = t.scope && typeof t.scope === "object" ? t.scope.project ?? null : null;
      items.push({ template: t.id, version: textOf(r.vid), name: t.name, kind: t.kind, project, member: textOf(r.member),
                   member_name: textOf(r.member_name), asked_by: { id: textOf(r.asked_by), name: textOf(r.asked_name) }, asked_at: textOf(r.at) });
    }
    const tail = items[items.length - 1];
    return { ok: true, items, limit: max, truncated, cursor: truncated && tail ? `${tail.version}#${tail.member}` : null };
  }

  /* ================================================================ the migration from filings (K927) */

  /** Each template `filings` R26 saved becomes a template of origin `group` with one `draft` version, author its saver,
   *  `derived_from` its filing draft, and a carried note (K921, K927): offered only once reviewed and approved. A row
   *  already migrated is passed over, so it runs at every start and changes nothing the second time. `filings`'
   *  table is read, never written.
   *  @returns {{migrated: number}} */
  migrateFromFilings() {
    /** @type {Array<SqlValue | undefined>} */
    const none = [];
    const cols = this.#callOr(() => this.#rows(`PRAGMA table_info(filing_templates)`).map((c) => c.name), none);
    if (!["template_id", "name", "text", "from_filing", "action_id", "author", "at"].every((c) => cols.includes(c))) return { migrated: 0 };
    const rows = this.#rows(`SELECT f.* FROM filing_templates f WHERE NOT EXISTS
                               (SELECT 1 FROM tpl_templates t WHERE t.migrated_from=f.template_id) ORDER BY f.at, f.template_id`);
    let migrated = 0;
    for (const f of rows) {
      const project = str(fieldsOf(parse(f.basis)).project);
      const bundle = project || str(f.action_id);
      const member = this.#member(f.author) || str(f.author) || "unrecorded";
      const name_ = this.#nameOf(member);
      const at = str(f.at) || this.#when();
      const ok = this.record.transact(() => {
        const id = this.#mint("TPL", at.slice(0, 4));
        if (!id) return mintExhausted("TPL");
        this.sql.exec(`INSERT INTO tpl_templates (template_id, bundle_id, project, kind, use, profiles, name, origin, created_by,
                         created_name, created_at, migrated_from) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
          id, bundle, project, typeof f.kind === "string" && KIND_RE.test(f.kind) ? f.kind : null, "file", "general",
          String(f.name), "group", member, name_, at, f.template_id);
        const sha = sha256HexSync(String(f.text));
        this.sql.exec(`INSERT INTO tpl_versions (template_id, version, bundle_id, author, author_name, derived_from, created_at)
                       VALUES (?,1,?,?,?,?,?)`, id, bundle, member, name_, json({ filing: f.from_filing, sha }), at);
        this.sql.exec(`INSERT INTO tpl_revisions (template_id, version, bundle_id, text, sha, author, author_name, adopted, at)
                       VALUES (?,1,?,?,?,?,?,NULL,?)`, id, bundle, String(f.text), sha, member, name_, at);
        this.sql.exec(`INSERT INTO tpl_notes (template_id, version, bundle_id, text, author, author_name, carried, at)
                       VALUES (?,1,?,?,?,?,1,?)`, id, bundle, MIGRATED_NOTE, member, name_, at);
        return { ok: true };
      });
      if (ok && ok.ok) migrated++;
    }
    return { migrated };
  }
}

/* The reads and acts answer their own refusals with code, check and translation (DEC-49): each, named here written out
   in this order, is wrapped once so that its answer passes through `withRow`. */
/**
 * @template {unknown[]} A
 * @template {Rowable} R
 * @param {(this: FilingTemplates, ...a: A) => R} fn
 * @returns {(this: FilingTemplates, ...a: A) => R}
 */
const rowing = (fn) => function (...a) { return withRow(fn.apply(this, a)); };
FilingTemplates.prototype.templateDraft = rowing(FilingTemplates.prototype.templateDraft);
FilingTemplates.prototype.templateRevise = rowing(FilingTemplates.prototype.templateRevise);
FilingTemplates.prototype.templatePropose = rowing(FilingTemplates.prototype.templatePropose);
FilingTemplates.prototype.templateSubmit = rowing(FilingTemplates.prototype.templateSubmit);
FilingTemplates.prototype.templateReviewGrant = rowing(FilingTemplates.prototype.templateReviewGrant);
FilingTemplates.prototype.templateGrantRevoke = rowing(FilingTemplates.prototype.templateGrantRevoke);
FilingTemplates.prototype.templateReview = rowing(FilingTemplates.prototype.templateReview);
FilingTemplates.prototype.templateApprove = rowing(FilingTemplates.prototype.templateApprove);
FilingTemplates.prototype.templateRetire = rowing(FilingTemplates.prototype.templateRetire);
FilingTemplates.prototype.templateComment = rowing(FilingTemplates.prototype.templateComment);
FilingTemplates.prototype.templateComments = rowing(FilingTemplates.prototype.templateComments);
FilingTemplates.prototype.templatesFor = rowing(FilingTemplates.prototype.templatesFor);
FilingTemplates.prototype.templateRead = rowing(FilingTemplates.prototype.templateRead);
FilingTemplates.prototype.offeredVersion = rowing(FilingTemplates.prototype.offeredVersion);
FilingTemplates.prototype.templateByHandle = rowing(FilingTemplates.prototype.templateByHandle);
FilingTemplates.prototype.reviewsRequested = rowing(FilingTemplates.prototype.reviewsRequested);

/** @type {WeakMap<TemplatesHost, FilingTemplates>} */
const instances = new WeakMap();

/** K61: the one instance per host; at creation it creates and declares its tables (R17), registers its opaque ids'
 *  seed (record-core R70) and runs the migration from `filings` (K927).
 *  @param {TemplatesHost} host
 *  @param {TemplatesDeps} [deps] read on the first call for that host only
 *  @returns {FilingTemplates} the same instance for every caller on one host */
export function filingTemplatesOf(host, deps) {
  let f = instances.get(host);
  if (!f) {
    /** @type {TemplatesDeps} */
    const d = deps || {};
    const storage = d.storage || host.storage;
    const record = d.record || recordOf(host);
    const membership = d.membership || membershipOf(host, { record });
    f = new FilingTemplates({ ...d, storage, record, membership, env: d.env ?? host.env ?? null });
    instances.set(host, f);
    f.migrate();
    record.declarePurge("filing-templates", [...FILING_TEMPLATES_TABLES]);
    record.registerMintSeed("filing-templates", FILING_TEMPLATES_MINT_SEED.map((x) => [...x]));
    f.migrateFromFilings();
  }
  return f;
}

/** Which purge declaration names one of this module's tables (record-core R21): a table's name, or anything with a
 *  `name`.
 *  @param {unknown} t
 *  @returns {boolean} */
export function filingTemplatesOwns(t) {
  const name = typeof t === "string" ? t : (typeof t === "object" || typeof t === "function") && t !== null && "name" in t ? t.name : undefined;
  return typeof name === "string" && FILING_TEMPLATES_TABLES.includes(name);
}

/** The module's ops (K3, the `actionClocksOps` pattern): `author` and `viewer` are the control plane's stamps (`author`
 *  stands for R3's author, R6's proposer and R8, R10, R11's `by`), read from the query and never from the body, so a
 *  caller's own copy never wins. `secretSha` (R8's new grant's fingerprint and the grant doors' of R9, R13 and R14) is
 *  read from the body only, whatever the request's method, where the control plane sets it after removing any a caller
 *  sent; a `secretSha` in the query is never read, so a digest there alone mints no grant and opens no door (R27;
 *  N761). `op-declarations` declares them (its R8), `control-plane` routes them (its R44, R64) and `plane` composes
 *  them (its R11). A `{filing, sha}` source is refused here (R3). */
/** @param {TemplatesActs} m the instance (`filingTemplatesOf`), or anything with its acts and reads
 *  @param {URL} url @param {unknown} body the request's body, guarded here (its own door)
 *  @returns {TemplatesOps} */
export function filingTemplatesOps(m, url, body) {
  /** @param {string} k */
  const q = (k) => url.searchParams.get(k);
  /** @param {string} k */
  const has = (k) => url.searchParams.has(k);
  /** @type {Members} */
  const b = isBody(body) ? body : {};
  /** @param {string} k @returns {unknown} */
  const pick = (k) => (b[k] !== undefined && b[k] !== null ? b[k] : has(k) ? q(k) : null);
  const stamps = { viewer: q("viewer") };
  /* R27: the fingerprint's one channel, so no digest travels in an internal address. */
  const door = { secretSha: b.secretSha ?? null };
  return {
    templatedraft: () => m.templateDraft({ template: pick("template"), project: pick("project"), kind: pick("kind"), use: pick("use"),
      profiles: pick("profiles"), name: pick("name"), text: b.text, from: pick("from"), notes: b.notes ?? null,
      author: q("author"), via: "op", viewer: stamps.viewer }),
    templaterevise: () => m.templateRevise({ version: pick("version"), text: b.text, adopt: pick("adopt"), notes: b.notes ?? null,
      author: q("author"), viewer: stamps.viewer }),
    templatepropose: () => m.templatePropose({ template: pick("template"), kind: pick("kind"), text: b.text, why: b.why ?? null,
      run: pick("run"), model: pick("model"), skill_pack: pick("skill_pack"), proposer: q("author"), viewer: stamps.viewer }),
    templatesubmit: () => m.templateSubmit({ version: pick("version"), reviewers: pick("reviewers"), author: q("author"), viewer: stamps.viewer }),
    templatereviewgrant: () => m.templateReviewGrant({ version: pick("version"), recipient: pick("recipient"),
      organisation: pick("organisation"), by: q("author"), secretSha: door.secretSha, viewer: stamps.viewer }),
    templategrantrevoke: () => m.templateGrantRevoke({ grant: pick("grant"), by: q("author"), viewer: stamps.viewer }),
    templatereview: () => m.templateReview({ version: pick("version"), outcome: pick("outcome"), scope: pick("scope"),
      comment: b.comment ?? null, credential: pick("credential"), sha: pick("sha"), author: q("author"), secretSha: door.secretSha, viewer: stamps.viewer }),
    templateapprove: () => m.templateApprove({ version: pick("version"), widen: pick("widen") ?? false, reason: b.reason ?? null,
      by: q("author"), viewer: stamps.viewer }),
    templateretire: () => m.templateRetire({ template: pick("template"), version: pick("version"), reason: b.reason ?? null,
      by: q("author"), viewer: stamps.viewer }),
    templatecomment: () => m.templateComment({ template: pick("template"), version: pick("version"), text: b.text ?? null,
      note: pick("note") ?? false, author: q("author"), secretSha: door.secretSha, viewer: stamps.viewer }),
    /* control-plane R59: the template doors take a POST, so the two reads take their arguments from the body too */
    templatecomments: () => m.templateComments({ template: pick("template"), version: pick("version"), limit: pick("limit"),
      author: q("author"), secretSha: door.secretSha, viewer: stamps.viewer }),
    templates: () => m.templatesFor({ kind: q("kind"), profile: q("profile"), use: q("use"), state: q("state"), viewer: stamps.viewer }),
    /* R34: a member's session reads a template's text by its handle; no digest is read, so no grant's door reaches it */
    templatebyhandle: () => m.templateByHandle({ name: pick("name"), project: pick("project"), version: pick("version"), viewer: stamps.viewer }),
    templateread: () => m.templateRead({ template: pick("template"), version: pick("version"), author: q("author"), secretSha: door.secretSha, viewer: stamps.viewer }),
  };
}
