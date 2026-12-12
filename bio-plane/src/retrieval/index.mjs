/* retrieval — runs the query language over the record and says what it could not see (build/requirements/retrieval.md).
 *
 * It keeps each bundle's metadata projection and text index current with its promotion (R1–R4); answers searches at
 * bundle grain, the page carrying what later modules register (R78), and at meaning grain with the four-level
 * statement (R5–R16, R54); checks the index against the corpus (R17); holds a member's selections (R18–R22, R51, R52);
 * answers one capture's content-axis state (R23–R27); and reads the frontier (R35–R50, `frontier.mjs`). It builds no SQL of its own for a search — `query-language` compiles every
 * statement — and runs none that lacks the viewer's gate (R28). It mints nothing: a hit is an address (R32).
 *
 * K61: `retrievalOf(ctx, deps)` answers the one instance per Durable Object; it reaches record-core, membership,
 * promotion, extraction and observation-log through their factories on the same `ctx`; provenance-routes' standing
 * route mark (its R8) is joined in `listBundles`' own statement and read through its `routeFinding` (its R5);
 * observation-log's services and vocabulary (its R1, R9–R13, R18–R21) are read through `observationOf` below, which a
 * test may replace. */
import { recordOf } from "../record-core/index.mjs";
import { membershipOf, viewerPredicate, hiddenBundles, listenerRefusal, MODULE_ORDER } from "../membership/index.mjs";
import { promotionOf, stepContext } from "../promotion/index.mjs";
import { extractionOf, CAPTURE_TEXT_CAPTURE_UNIT_BOUND } from "../extraction/index.mjs";
import { observationLogOf, OBSERVATION_STATES, DEFINITIVE_STATES, CONTENT_AXIS_STATES, CONTENT_AXIS_UNDETERMINED,
         MISSING_ROW_CAUSES, MEANING_MISSING_ROW_CAUSES, CONTENT_EVIDENCE_IS_ONE_SIDED, MEANING_EVIDENCE_IS_ONE_SIDED,
         INTERNET_EVIDENCE_IS_ONE_SIDED, INTERNET_FRONTIER_EMPTY_CAUSES, LEAD_VOCABULARY,
         DOCUMENT_EVIDENCE_IS_ONE_SIDED, contentAxisFor, observationCoverage, causesNotRuledOut, missingCause }
  from "../observation-log/index.mjs";
import * as QL from "../query.mjs";
import { compile, textOf, FTS_COLUMNS, GATE_MARK, FIELDS, DEFAULT_FACETS, IDS_MAX,
         meaningVocabulary, MEANING, cachedNotes, MEANING_AXIS_CAP, MARK_OPEN, MARK_CLOSE } from "../query.mjs";
import { localFactsOf, TEAM_ZONE_PATH } from "../local-facts/index.mjs";
import { combine as combineProfiles } from "../../../jurisdictions/index.mjs";
import { normalizeType } from "../record-grammar/types.mjs";
import { routeFinding } from "../provenance-routes/index.mjs";
import { MEANING_READ_CHECKS, SELECTION_CHECKS } from "./checks.mjs";
import { projectionOf, PROJECTION_COLS, PROJECTION_LIMIT_DEFAULT, PROJECTION_LIMIT_MAX } from "./projection.mjs";
import { meaningLevels } from "./levels.mjs";
import { PROJECTION_COLUMNS, PROJECTION_INDEXED, PROJECTION_TABLE, PROJECTION_RELATION, PROJECTION_SCHEMA, FTS_SCHEMA,
         SELECTION_SCHEMA, RETRIEVAL_PURGE, SELECTION_ID_CHUNK } from "./schema.mjs";
import { Frontier, FRONTIER_LIMIT_DEFAULT, FRONTIER_LIMIT_MAX, FRONTIER_INTERNET_NOTE } from "./frontier.mjs";
import { FIELD_VIEWS, FIELD_VIEW_PREFIX, TERMS_TABLE, TERMS_SCHEMA, TERM_FIELDS, fieldRelation, termRows } from "./fields.mjs";
import { retrievalBrowseOf, BROWSE_SCOPES } from "../retrieval-browse/index.mjs";
import { kindsOf, unitsByRowid, partialReads, unitKey, PARTIAL_LISTED_MAX } from "./units.mjs";
import { say } from "./words.mjs";
import { localize } from "../setup-words/index.mjs";
/** @import { RecordCore, Row, SqlValue, SqlHandle, Hid, TableEntry, BundleImage, InlineFile, BlobFile } from "../record-core/index.mjs" */
/** @import { Membership, ViewerGate, SqlHandle as StoreSql } from "../membership/index.mjs" */
/** @import { ListenerRefused } from "../member-roster/index.mjs" */
/** @import { StepContext, PromotedFile } from "../promotion/index.mjs" */
/** @import { ObservationLog } from "../observation-log/index.mjs" */
/** @import { Plan, Statement, CompileArgs, FieldRelation, Relation, CachedNote, ArmVocabulary, TextColumns, SavedForm } from "../query.mjs" */
/** @import { Combination } from "../../../jurisdictions/types.mjs" */
/** @import { RouteFinding } from "../provenance-routes/index.mjs" */
/** @import { QueryNode, PlanSort, ArmUse } from "../query.mjs" */
/** @import { Projection, ActionFactsFn } from "./projection.mjs" */
/** @import { AxisTally, AxisMember, MeaningLevels, NotRead, LevelsScope } from "./levels.mjs" */
/** R35–R50: what `frontier` is asked (`frontier.mjs`), offered here with the module's other kinds. @typedef {import("./frontier.mjs").FrontierArgs} FrontierArgs */
/** R36–R49: one entry of a frontier's lists (`frontier.mjs`). @typedef {import("./frontier.mjs").FrontierEntry} FrontierEntry */
/** R35–R50: `frontier`'s answer, its `tally` among its members (`frontier.mjs`). @typedef {import("./frontier.mjs").FrontierAnswer} FrontierAnswer */
/** @import { TermRow } from "./fields.mjs" */ /** @typedef {import("./fields.mjs").TermProviders} TermProviders */
/** @import { PartialRead, Progress, UnitRef, UnitAddress } from "./units.mjs" */
/** @import { HostReads, PlaneHost, PassageRow, SelectionRead, RetrievalBrowse } from "../retrieval-browse/index.mjs" */
/** `retrieval-browse`'s kinds this module hands on and answers as it states them (its R4, R11, R14).
 *  @typedef {import("../retrieval-browse/index.mjs").Deps} BrowseDeps @typedef {Parameters<RetrievalBrowse["registerRecordedBy"]>[1]} RecordedReadFn
 *  @typedef {Parameters<RetrievalBrowse["registerBrowseMarks"]>[1]} BrowseMarksFn
 *  @typedef {Parameters<RetrievalBrowse["findIn"]>[0]} FindArgs @typedef {ReturnType<RetrievalBrowse["findIn"]>} FindAnswer
 *  @typedef {Parameters<RetrievalBrowse["browse"]>[0]} BrowseArgs @typedef {ReturnType<RetrievalBrowse["browse"]>} BrowseAnswer */

/* ---- the kinds this module accepts and hands back (S4) ----
   A kind of another module is that module's to state: record-core's rows and instance, membership's gate,
   promotion's step context, extraction's drift list, observation-log's log and vocabulary, query-language's plan and
   statements, local-facts', jurisdictions' and provenance-routes' answers are used as they state them, and named from
   them. */

/** A viewer's stamp, as the control plane hands it in (membership R43 reads it): a member's or a machine's credential; none, or one the gate does not
 *  recognise, sees nothing (fail closed). @typedef {string | null | undefined} Viewer */
/** An object read member by member, each member checked where it is read (a caller's arguments, a drift, a registration's answer).
 *  @typedef {{readonly [key: string]: unknown}} Fields */
/** R88: the refusal of a query whose OR crosses the two routes.
 *  @typedef {{ok: false, reason: "ROUTES_CROSSED", code: "ROUTES_CROSSED", routes: string[], detail: string}} RoutesCrossed */
/** A registration's refusal: the reason, the module (and field) named, the module already holding the slot, and why.
 *  @typedef {{ok: false, reason: string, module?: unknown, field?: unknown, declaredBy?: string, detail?: string}} RegistrationRefused */
/** A registration accepted, naming the module (and the field registered). @typedef {{ok: true, module: string, field?: string}} Registered */
/** R12, R55: what inquiry's resolver answers for one leg: the letter the record can earn, and why the authored one does not stand (null when it does).
 *  @typedef {{readonly grade?: SqlValue | undefined, readonly why?: SqlValue | undefined}} LegGrade */
/** R12: inquiry's leg-grade resolver (its R52), called once per page with the bounded legs; it answers one entry per leg in order (anything that is not a list
 *  passes every leg unchanged).
 *  @typedef {(legs: {grade: SqlValue | undefined, target_id: string}[]) => (LegGrade | null | undefined)[] | null | undefined} LegGradesFn */
/** A value an answer carries: a stored value, a flag, or a list or an object of such values.
 *  @typedef {SqlValue | boolean | undefined | CellList | {readonly [key: string]: Cell}} Cell */
/** A list an answer carries. @typedef {readonly Cell[]} CellList */
/** A row as an answer carries it: a statement's columns, with what this module or a registered decoration added.
 *  @typedef {{readonly [key: string]: Cell}} OutRow */
/** The keys a decoration adds to a row or a hit. @typedef {{readonly [key: string]: Cell}} Decoration */
/** R56: the single-bundle projection's decoration (`actions`' action block, `inquiry`'s conclusion, `ai-runs`' surfacing): handed the row and `{viewer,
 *  nowMs}`, it answers an object whose keys are added to the row (or a promise of one); anything else, or a throw, adds nothing.
 *  @typedef {(row: Row, ctx: {viewer: Viewer, nowMs: string | number | null}) => Decoration | PromiseLike<Decoration | null | undefined> | null | undefined} ProjectionDecoration */
/** R78: the search page's decoration (`inquiry`'s `projects`): handed the page's hits, frozen, and `{viewer}`, it answers synchronously one plain object or
 *  null per hit, in the page's order; anything else, or a throw, adds nothing.
 *  @typedef {(hits: readonly Readonly<OutRow>[], ctx: {viewer: Viewer}) => (Decoration | null)[] | PromiseLike<unknown> | null | undefined} SearchDecoration */
/** R69: the governing zone and where it was read (`local-facts` or `profiles`), or, with none, why.
 *  @typedef {{zone: string, source: "local-facts" | "profiles", why: null} | {zone: null, source: null, why: "no_profiles" | "profiles_disagree" | "no_zone_stated"}} ZoneRead */
/** R5: `projection`'s arguments: one bundle (`bundleId`), or the corpus arms (`jsonPath` and `jsonEquals` filter on the frontmatter's tail), paged by `limit`
 *  and `after`; the viewer the gate is compiled for; `nowMs` handed to the decorations.
 *  @typedef {{bundleId?: string | null, jsonPath?: string | null, jsonEquals?: SqlValue, limit?: unknown, after?: string | null, viewer?: Viewer, nowMs?: string | number | null}} ProjectionArgs */
/** IC-24 / REC-59: a corpus arm's page, in op=list's envelope: the rows, the bound applied, the next cursor (null at the end) and the total the viewer may see.
 *  @typedef {{bundles: Row[], limit: number, cursor: SqlValue | undefined, total: SqlValue | undefined}} ProjectionPage */
/** R6–R9, R10, R87: a search's or a meaning read's arguments: `compile`'s query (as query-language's `CompileArgs` reads it; `facets` false runs none), and
 *  this module's own: the scope (a key of `BROWSE_SCOPES`), the mode (`page`, `ids` or `count`), the facet strategy, and whether a zero is widened.
 *  @typedef {Object} SearchArgs
 *  @property {unknown} [q]
 *  @property {Viewer} [viewer]
 *  @property {string | null | undefined} [sort]
 *  @property {string | null | undefined} [dir]
 *  @property {unknown} [limit]
 *  @property {unknown} [offset]
 *  @property {string[] | null | undefined} [ids]
 *  @property {string[] | false | null | undefined} [facets]
 *  @property {unknown} [implicitOp]
 *  @property {unknown} [snippetChars]
 *  @property {unknown} [rows]
 *  @property {unknown} [scope]
 *  @property {unknown} [mode]
 *  @property {unknown} [facetMode]
 *  @property {unknown} [widen] @property {unknown} [rowLimit] @property {unknown} [rowOffset] @property {unknown} [zone] */
/** R87: an unknown scope, refused, naming the scopes.
 *  @typedef {{ok: false, reason: "SCOPE_UNKNOWN", code: "SCOPE_UNKNOWN", scopes: string[], detail: string}} ScopeUnknown */
/** R87: the input as a scope narrows it: no scope (the input as given), or the scope's key with its ids intersected.
 *  @typedef {{key: null, input: SearchArgs, truncated?: undefined, undetermined?: undefined} | {key: string, truncated: boolean, undetermined: string | null, input: SearchArgs}} ScopedInput */
/** @typedef {{refusal: ScopeUnknown} | ScopedInput} Scoped */
/** R87: what an answer says of the scope applied. @typedef {{scope: string | null, scope_truncated?: true, scope_undetermined?: string}} ScopeSaid */
/** R7: a facet's value (never null: NULL is absence, not a value). @typedef {string | number | bigint | Uint8Array | ArrayBuffer} FacetValue */
/** R7: the facet counts, by field: each value and how many rows hold it, count descending then value ascending.
 *  @typedef {{[field: string]: {value: FacetValue | SqlValue | undefined, n: SqlValue | undefined}[]}} Facets */
/** R9: the wider OR reading a zero AND offers. @typedef {{interpretation: "OR", total: SqlValue, q: string, detail: string}} Widen */
/** R6–R9, R78, R87: `op=search`'s answer. `hits` on a page, `ids` and `truncated` for select-all, `facets` when they ran. @typedef {Object} SearchAnswer
 *  @property {{q: string, terms: string[], match: string | null, sort: PlanSort, warnings: string[], mode: string} & ScopeSaid} query
 *  @property {{scope: string, applied: number}} gate
 *  @property {SqlValue} total
 *  @property {number} limit
 *  @property {number} offset
 *  @property {OutRow[]} [hits]
 *  @property {(SqlValue | undefined)[]} [ids]
 *  @property {boolean} [truncated]
 *  @property {Facets} [facets]
 *  @property {CachedNote[]} [cached]
 *  @property {Widen | null} [widen] */
/** C-23.1, C-23.2: a meaning read refused for its `rows` (DEC-49's shape).
 *  @typedef {{ok: false, reason: "MEANING_ROWS_NO_ARM" | "MEANING_ROWS_UNKNOWN_ARM", check: string, translation: string, detail: string}} MeaningRefused */
/** R10–R16, R54, R89: `op=meaningrows`' answer: the arm, its table, grain and identity, the rows at that grain with the count, bounds and gated total, the
 *  wider OR reading a zero offers, and the four-level statement.
 *  @typedef {MeaningLevels & {ok: true, arm: string, table: string, grain: string, identity: ReadonlyArray<string>, query: {q: string, warnings: string[], meaningArms: ArmUse[]} & ScopeSaid, gate: {scope: string, applied: number}, cached: CachedNote[], rows: OutRow[], count: number, limit: number, offset: number, total: SqlValue, widen: Widen | null}} MeaningAnswer */
/** R16: the fields the surface knows (each T33 field saying whether it is available here, and by which route), the text index's columns, the default facets,
 *  the ids bound, the scopes, the meaning arms and the syntax sentences.
 *  @typedef {{fields: {[field: string]: SearchField}, ftsColumns: ReadonlyArray<string>, defaultFacets: ReadonlyArray<string>, idsMax: number, scopes: {key: string, kinds: string[], only: string | null}[], meaning: {[arm: string]: ArmVocabulary}, syntax: string[]}} SearchFields */
/** R16: one field the surface knows: its type, whether it is free text, its column, and whether (and by which route) it is available. @typedef {{type: string, freeText: boolean, column: string, available: boolean, route?: string | null | undefined}} SearchField */
/** R17: one finding of the index check, naming its bundle.
 *  @typedef {{bundleId: SqlValue | undefined, finding: "NO_FTS_ID", detail: string} | {bundleId: SqlValue | undefined, finding: "NO_INDEX_ROW", ftsId: SqlValue} | {bundleId: SqlValue | undefined, finding: "DIVERGED", columns: string[], chars: {[column: string]: number[]}}} IndexFinding */
/** R17: `op=searchindexcheck`'s answer.
 *  @typedef {{checked: number, findings: IndexFinding[], orphans: (SqlValue | undefined)[], counts: {bundles: SqlValue | undefined, indexed: SqlValue | undefined, keyed: SqlValue | undefined}, limit: number, cursor: SqlValue | undefined | null, orphans_limit: number, orphans_truncated: boolean, ok: boolean}} IndexCheck */
/** R63: a bundle of the roster, with its standing route's finding. @typedef {{[column: string]: SqlValue | RouteFinding | undefined}} ListedBundle */
/** R18: a selection's arguments: the query (or the ids of an enumeration), the viewer it is resolved for, its owner.
 *  @typedef {{q?: unknown, viewer?: Viewer, owner?: string | null, sort?: string | null, dir?: string | null, ids?: readonly unknown[] | null, kind?: string | null}} SelectionArgs */
/** R18–R22: a selection act refused. @typedef {{ok: false, reason: string, detail?: string, limit?: number, got?: number}} SelectionRefused */
/** R18: a selection made.
 *  @typedef {{ok: true, handle: string, kind: string, n: number, q: string, expires: string, ttlSeconds: number, gate: {applied: number}}} SelectionMade */
/** A row of this module's own `selections` table, as it was written.
 *  @typedef {{handle: string, owner: string, kind: string, q: string, sort_field: string | null, sort_dir: string | null, created: string, touched: string, expires: string, n: number, digest: string}} SelectionRow */
/** A row of this module's own `selection_items` table. @typedef {{ord: number, bundle_id: string, bundle_sha: string}} SelectionItem */
/** R21: a selection as the owner's list gives it.
 *  @typedef {{handle: string, kind: string, q: string, n: number, created: string, touched: string, expires: string}} SelectionListed */
/** R19: a revised item of an enumeration: its bundle, the sha selected and the sha now, and how the revision is classified.
 *  @typedef {{bundleId: SqlValue | undefined, was: SqlValue | undefined, now: SqlValue | undefined, class: string, readonly operation?: SqlValue | undefined}} Revised */
/** R19, R20: what moved since a selection was made.
 *  @typedef {{revised: Revised[], purged: (SqlValue | undefined)[], hidden: (SqlValue | undefined)[], added: number, removed: number, kind: string, digestChanged?: true, detail?: string}} Drift */
/** R19, R20, R77: a selection resolved: its members now, with the drift; `SET_MOVED` at `weight: "refuse"` when the answer changed.
 *  @typedef {{ok: true, handle: string, kind: string, q: string, owner: string, n: number, snapshotN: number, weight: string, moved: boolean, reason?: undefined, code?: undefined, check?: undefined, translation?: undefined, detail?: undefined, drift: Drift, members: (SqlValue | undefined)[], expires: string, gate: {applied: number}} | {ok: false, handle: string, kind: string, q: string, owner: string, n: number, snapshotN: number, weight: string, moved: boolean, reason: "SET_MOVED", code: "SET_MOVED", check: string, translation: string, detail: string, drift: Drift, members: (SqlValue | undefined)[], expires: string, gate: {applied: number}}} SelectionAnswer */
/** K61: the host a Retrieval is made for: the Durable Object's `ctx`, with its storage, read and never written. @typedef {{readonly storage: RetrievalStorage}} RetrievalHost */
/** K61: `retrievalOf`'s dependencies, read on the first call only; each provider defaults to its factory on the host. @typedef {{readonly record?: RecordCore, readonly membership?: Membership, readonly promotion?: RetrievalPromotion | null, readonly extraction?: RetrievalExtraction, readonly storage?: RetrievalStorage, readonly observation?: ObservationReads | null, readonly now?: (() => unknown) | null, readonly selectionNow?: (() => unknown) | null, readonly order?: readonly string[] | null, readonly terms?: TermProviders | null, readonly localFacts?: LocalFactsReads | null, readonly combine?: CombineFn | null, readonly money?: object | null, readonly entities?: BrowseDeps["entities"], readonly recorders?: BrowseDeps["recorders"]}} RetrievalDeps */
/** R58, R91: one op this module serves that the screens send: who may send it, whether it writes, its weight, its description, and the fields it accepts and
 *  requires. @typedef {{classes: string[], mutating: boolean, weight: string, description: string, fields: {accepts: string[], requires: string[]}}} DeclaredOp */
/** R70: the saved-query form `runSaved` reads (`query-language` R30's `SavedQueryForm`, as this code reads it): `v` 1 and
 *  `q` are checked; `implicitOp`, `sort` and `dir` are handed on to the compiler, an absent one read as none.
 *  @typedef {{readonly v: 1, readonly q: string, readonly implicitOp?: "and" | "or" | null | undefined, readonly sort?: string | null | undefined, readonly dir?: "asc" | "desc" | null | undefined}} RunSavedForm */
/** R70: a saved query's run: its ids in the compiler's order (at most `limit`), the gated total, whether more were held, the digest of the whole ordered set,
 *  and when it ran.
 *  @typedef {{ok: true, ids: (SqlValue | undefined)[], total: SqlValue, truncated: boolean, limit: number, digest: string, at: string, warnings: string[]}} SavedRun */
/** D-724 (R27): a run of units a partial index skipped, by name.
 *  @typedef {{says: string, from: SqlValue | undefined, to: SqlValue | undefined, units: SqlValue | undefined, side: SqlValue, first: {extent: unknown, seq: SqlValue | undefined}, last: {extent: unknown, seq: SqlValue | undefined}}} SkippedRun */
/** REC-94 / IC-95 (R23–R27): one capture's content-axis state, or that it is not found (none asked, or not held, or in a bundle the viewer may not see,
 *  answered alike).
 *  @typedef {{found: false, capture_sha?: string, capture_held?: false, vocabulary: typeof import("../observation-log/index.mjs").CONTENT_AXIS_STATES, undetermined_value: string, note: string} | {found: true, capture_sha: string, capture_held: true, missing_cause: string | null, missing_causes: typeof import("../observation-log/index.mjs").MISSING_ROW_CAUSES, bundle_id: SqlValue | undefined, indexed: string, determined: boolean, why: string, extraction: {state: SqlValue | undefined, condition: SqlValue | undefined, detail: SqlValue | undefined, authority_kind: SqlValue | undefined, authority: SqlValue | undefined, actor_class: SqlValue | undefined, actor: SqlValue | undefined, at: SqlValue | undefined, seq: SqlValue | undefined} | null, index: {state: SqlValue | undefined, bound: SqlValue | undefined, detail: SqlValue | undefined, authority_kind: string, actor_class: SqlValue | undefined, actor: SqlValue | undefined, at: SqlValue | undefined, seq: SqlValue | undefined, skipped: SkippedRun[], skipped_limit: number, skipped_truncated: boolean} | null, undetermined_value: string, vocabulary: typeof import("../observation-log/index.mjs").CONTENT_AXIS_STATES, states: string[]}} ContentAxisAnswer */
/** The ops `retrievalRoutes` answers, each a call of its method (`findin` and `browse` answer as `retrieval-browse` does). @typedef {Object} RetrievalRouteMap
 *  @property {() => FrontierAnswer} frontier
 *  @property {() => ContentAxisAnswer} contentaxis
 *  @property {() => ReturnOfProjection} projection
 *  @property {() => SearchAnswer | ScopeUnknown | RoutesCrossed} search
 *  @property {() => MeaningAnswer | MeaningRefused | ScopeUnknown | RoutesCrossed} meaningrows
 *  @property {() => SearchFields} searchfields
 *  @property {() => Promise<SelectionMade | SelectionRefused>} select
 *  @property {() => SelectionAnswer | SelectionRefused} selection
 *  @property {() => {ok: false, reason: "NO_OWNER"} | {ok: true, ttlSeconds: number, selections: readonly SelectionListed[], caps: {maxItems: number, maxPerOwner: number}, bytes: SqlValue | undefined}} selectionlist
 *  @property {() => {ok: false, reason: "NO_OWNER" | "SELECTION_NOT_YOURS"} | {ok: true, released: number}} selectionrelease
 *  @property {() => IndexCheck} searchindexcheck
 *  @property {() => {[column: string]: (SqlValue | undefined)[]}} projectionplan
 *  @property {() => {ok: true, scope: string, text: boolean}} projectionclear
 *  @property {() => {reprojected: number, reindexed: number, limit: number, remaining: SqlValue | undefined}} reproject
 *  @property {() => ListedBundle[] | {bundles: ListedBundle[], limit: number, cursor: Cell, total: SqlValue | undefined}} list
 *  @property {() => {generated: string, version: number, bundles: Row[]}} index
 *  @property {() => BundleImage | null} image
 *  @property {() => InlineFile | BlobFile | null} file
 *  @property {() => BrowseAnswer} browse
 *  @property {() => FindAnswer} findin */
/** R5: `projection`'s answer: one bundle's row (null when absent or hidden), decorated, or a corpus arm's page.
 *  @typedef {Row | OutRow | Promise<OutRow> | null | ProjectionPage} ReturnOfProjection */
/** A tally of the statements that carried the viewer's gate (R28). @typedef {{applied: number}} Tally */
/** R39: `ai-runs`' tail over `observation_log` leaving out the run rows a viewer may not see: `{sql, args}` (anything else, or a throw, is the fail-closed
 *  tail). @typedef {(viewer: Viewer) => {readonly sql?: string, readonly args?: readonly SqlValue[]} | null | undefined} HiddenRunTailFn */
/** R39: a WHERE tail over `observation_log` and its bound values. @typedef {{sql: string, args: readonly SqlValue[]}} RunTail */
/** R52: a later module's listener, told of each selection made. @typedef {(created: {handle: string, expires: string}) => unknown} SelectionListener */
/** R61, R62, R68, R72: the relations every compile names: the projection through this module's own relation, each registered or live T33 field through its
 *  relation, and money's words where handed.
 *  @typedef {Readonly<RelationSet>} Relations @typedef {{projection: Readonly<Relation>, fields?: Readonly<{[field: string]: Readonly<FieldRelation>}>, money?: object}} RelationSet */
/** R69: jurisdictions' combined view of the active profiles (`combine`), or a test's own. @typedef {(ids: unknown) => Combination | null | undefined} CombineFn */
/** K61: what a Retrieval is made of. `storage`, `record` and `membership` are required; `promotion` is joined where it has `registerStep`; `extraction` and
 *  `observation` are read by the content reads and the frontier; `now` and `selectionNow` are the two clocks (milliseconds; the wall clock when not a
 *  function); `order` the modules' total order; `terms` R68's providers; `localFacts` (undefined: the host's, made when first asked; null: none), `combine` and
 *  `host` R69's sources; `money` query-language's money words; `entities` and `recorders` are handed to `retrieval-browse`. @typedef {{readonly storage: RetrievalStorage, readonly record: RecordCore, readonly membership: Membership, readonly promotion?: RetrievalPromotion | null, readonly extraction: RetrievalExtraction | null, readonly observation?: ObservationReads | null, readonly now?: (() => unknown) | null, readonly selectionNow?: (() => unknown) | null, readonly order?: readonly string[] | null, readonly terms?: TermProviders | null, readonly localFacts?: LocalFactsReads | null, readonly combine?: CombineFn | null, readonly host?: PlaneHost | null, readonly money?: object | null, readonly entities?: BrowseDeps["entities"], readonly recorders?: BrowseDeps["recorders"]}} RetrievalParts */

/** @param {unknown} v @returns {v is Fields} any object, a list among them, as `v && typeof v === "object"` reads it */
const isFields = (v) => !!v && typeof v === "object";
/** @param {unknown} v @returns {v is {then: (...args: unknown[]) => unknown}} a value with a `then` to call, as
 *  `v && typeof v.then === "function"` reads it */
const isThenable = (v) => (typeof v === "object" || typeof v === "function") && v !== null && "then" in v
  && typeof v.then === "function";
/** A list read item by item, each item checked where it is read. @typedef {readonly unknown[]} List */
/** @param {unknown} v @returns {v is List} a list, as `Array.isArray` reads it */
const isList = (v) => Array.isArray(v);
/** @param {unknown} v @returns {v is Decoration} a decoration's object, as `v && typeof v === "object"` reads it */
const isDecoration = (v) => !!v && typeof v === "object";
/** @param {unknown} v @returns {unknown} the frontmatter's `conclusion`, as `v.conclusion` reads it of an object */
const conclusionOf = (v) => {
  if (v === null || v === undefined) throw new TypeError(`Cannot read properties of ${v} (reading 'conclusion')`);
  return isFields(v) ? v.conclusion : undefined;
};
/* A stored value an answer's row carries, as it is (a row's columns are stored values; anything else reads as none). */
/** @param {Cell} c @returns {SqlValue | undefined} */
const sqlOf = (c) => (c === null || typeof c === "string" || typeof c === "number" || typeof c === "bigint"
  || c instanceof Uint8Array || c instanceof ArrayBuffer ? c : undefined);
/** A passage row's unit address. @param {OutRow} r @returns {UnitAddress} */
const unitOf = (r) => ({ capture_sha: sqlOf(r.capture_sha), extent_kind: sqlOf(r.extent_kind), extent: sqlOf(r.extent) });
/* This module's own selection rows, decoded where they are read back (R2): `selections` and `selection_items` hold
   what `selectionCreate` wrote. */
/** @param {Row | null} r @returns {SelectionRow | null} */
const selectionRow = (r) => /** @type {SelectionRow | null} */ (r);
/** @param {readonly Row[]} rows @returns {readonly SelectionItem[]} */
const selectionItems = (rows) => /** @type {readonly SelectionItem[]} */ (rows);
/** @param {readonly Row[]} rows @returns {readonly SelectionListed[]} */
const selectionsListed = (rows) => /** @type {readonly SelectionListed[]} */ (rows);
/* The ids an op's body carries (this module's own door, R2): a list, as the request sent it, else none. */
/** @param {unknown} body @returns {string[] | null} */
const bodyIds = (body) => {
  const ids = isFields(body) ? body.ids : undefined;
  return isList(ids) ? /** @type {string[]} */ ([...ids]) : null;
};
/* The last of a page's rows, which the caller holds to be non-empty. */
/** @param {readonly Row[]} rows @returns {Row} */
const lastOf = (rows) => {
  const r = rows[rows.length - 1];
  if (r === undefined) throw new TypeError("Cannot read properties of undefined (reading 'bundle_id')");
  return r;
};
/** @param {unknown} v @returns {v is ActionFactsFn} */
const isActionFacts = (v) => typeof v === "function";
/** @param {unknown} v @returns {v is LegGradesFn} */
const isLegGrades = (v) => typeof v === "function";
/** @param {unknown} v @returns {v is ProjectionDecoration} */
const isProjectionDecoration = (v) => typeof v === "function";
/** @param {unknown} v @returns {v is SearchDecoration} */
const isSearchDecoration = (v) => typeof v === "function";
/** @param {unknown} v @returns {v is HiddenRunTailFn} */
const isHiddenRunTail = (v) => typeof v === "function";
/** @param {unknown} v @returns {v is SelectionListener} */
const isSelectionListener = (v) => typeof v === "function";
/** R28 (D-15): a statement without the viewer's gate never reaches the store. @returns {never} */
const refuseUngated = () => { throw new Error("REFUSED: a retrieval statement reached the store without the viewer visibility gate (D-15)"); };
/** @param {unknown} v @returns {v is string} */
const isText = (v) => typeof v === "string";
/** A TEXT column's value as text or NULL: a string as it is, NULL (or none) as null, anything else as its text.
 *  @param {SqlValue | undefined} v @returns {string | null} */
const textCell = (v) => (v === null || v === undefined ? null : typeof v === "string" ? v : String(v));
/** A passage row as `retrieval-browse` reads it (its R14), as `capture_text`'s NOT NULL text and integer columns hold it.
 *  @param {Row} r @returns {r is Row & PassageRow} */
const isPassageRow = (r) => typeof r.capture_sha === "string" && typeof r.seq === "number" && typeof r.extent === "string"
  && (r.snippet === undefined || r.snippet === null || typeof r.snippet === "string");
/* A text-index row's columns by name, as `textOf` answers them (every one of `FTS_COLUMNS`). */
/** @param {TextColumns} t @returns {Map<string, string>} */
const textColumns = (t) => new Map([["title", t.title], ["body", t.body], ["meta", t.meta], ["locator", t.locator], ["authority", t.authority]]);
/* A member of the observation reads, read as `this.observation.<member>` reads it: a retrieval made without them throws
   the TypeError reading a member of null throws. */
/** @template T @param {T | null} o @param {string} member @returns {T} */
const observed = (o, member) => {
  if (o === null) throw new TypeError(`Cannot read properties of null (reading '${member}')`);
  return o;
};
/** The store this module reads and writes: the Durable Object's `ctx.storage` (or a test's stand-in), its SQL handle.
 *  @typedef {{readonly sql: StoreSql}} RetrievalStorage */
/** local-facts as the zone read asks it (its R2, R21): a fact's status by path, read for whether it governs and its value. @typedef {{readonly factStatus?: (ask: {path: string}) => {readonly ok?: unknown, readonly governs?: {readonly origin?: unknown, readonly value?: unknown} | null} | null | undefined}} LocalFactsReads */
/** promotion as this module joins it (R1): its step registration, answering an object (`ok: false` on a refusal).
 *  @typedef {{readonly registerStep?: ((module: string, step: {project: (c: StepContext) => null}) => {readonly ok?: unknown} | null | undefined) | undefined}} RetrievalPromotion */
/** extraction's drift obligations (its R38) as the frontier reads them: per capture, the calibration a worse measurement superseded;
 *  `truncated` when the list was cut.
 *  @typedef {{readonly capture_sha?: SqlValue | undefined, readonly superseded_calibration?: SqlValue | undefined}[] & {truncated?: boolean}} DriftEntries */
/** extraction as this module reads it: its drift obligations (its R38) and, where it has one, its reading progress (its R108).
 *  @typedef {{readonly driftFor: (supersededId: null) => DriftEntries | null | undefined, readonly progressOf?: ((shas: string[]) => Progress | null | undefined) | undefined}} RetrievalExtraction */
/** observation-log's vocabulary as this module publishes it (its R9–R13, R18–R21), each as observation-log states it. @typedef {Object} ObservationVocabulary
 *  @property {typeof import("../observation-log/index.mjs").OBSERVATION_STATES} OBSERVATION_STATES
 *  @property {typeof import("../observation-log/index.mjs").DEFINITIVE_STATES} DEFINITIVE_STATES
 *  @property {typeof import("../observation-log/index.mjs").CONTENT_AXIS_STATES} CONTENT_AXIS_STATES
 *  @property {typeof import("../observation-log/index.mjs").CONTENT_AXIS_UNDETERMINED} CONTENT_AXIS_UNDETERMINED
 *  @property {typeof import("../observation-log/index.mjs").MISSING_ROW_CAUSES} MISSING_ROW_CAUSES
 *  @property {typeof import("../observation-log/index.mjs").MEANING_MISSING_ROW_CAUSES} MEANING_MISSING_ROW_CAUSES
 *  @property {typeof import("../observation-log/index.mjs").CONTENT_EVIDENCE_IS_ONE_SIDED} CONTENT_EVIDENCE_IS_ONE_SIDED
 *  @property {typeof import("../observation-log/index.mjs").MEANING_EVIDENCE_IS_ONE_SIDED} MEANING_EVIDENCE_IS_ONE_SIDED
 *  @property {typeof import("../observation-log/index.mjs").INTERNET_EVIDENCE_IS_ONE_SIDED} INTERNET_EVIDENCE_IS_ONE_SIDED
 *  @property {typeof import("../observation-log/index.mjs").INTERNET_FRONTIER_EMPTY_CAUSES} INTERNET_FRONTIER_EMPTY_CAUSES
 *  @property {typeof import("../observation-log/index.mjs").LEAD_VOCABULARY} LEAD_VOCABULARY
 *  @property {typeof import("../observation-log/index.mjs").DOCUMENT_EVIDENCE_IS_ONE_SIDED} DOCUMENT_EVIDENCE_IS_ONE_SIDED */
/** What this module asks observation-log's `contentAxisFor` (its R10): the latest extraction's state and reason, and the index's, as the rows hold them, and
 *  the missing-row cause where there is an absence to explain.
 *  @typedef {{observed?: SqlValue | undefined, unitIndex?: boolean, unitsComplete?: boolean | null, reason?: SqlValue | undefined, missingCause?: string | null, indexObserved?: SqlValue | undefined, indexReason?: SqlValue | undefined}} AxisAsk */
/** observation-log's services and vocabulary as this module reads them (`observationOf`'s answer; a test may hand its own): its rules (`contentAxisFor`,
 *  `observationCoverage`, `causesNotRuledOut`, `missingCause`), each as it states it, and its log's reads. @typedef {Object} ObservationReads
 *  @property {ObservationVocabulary} vocabulary
 *  @property {(ask: AxisAsk) => {state: string, determined: boolean, why: string, missing_cause?: string}} contentAxisFor
 *  @property {typeof import("../observation-log/index.mjs").observationCoverage} observationCoverage
 *  @property {typeof import("../observation-log/index.mjs").causesNotRuledOut} causesNotRuledOut
 *  @property {(ask: {hasArtifact?: boolean, registeredAt?: SqlValue | undefined, firstRowAt?: string | null}) => string} missingCause
 *  @property {(kind: string, subject: SqlValue | undefined, entered: SqlValue | undefined) => string} missingMeaningCause
 *  @property {(level: string) => string | null} firstRowAt
 *  @property {(level: string, opts: {limit: number, subjectKind?: string}) => Row[]} latest
 *  @property {(level: string, kind: SqlValue | undefined, subject: SqlValue | undefined) => {last_verified: SqlValue | undefined | null, unreachable_since: SqlValue | undefined | null}} verification
 *  @property {(row: Row, viewer: Viewer) => boolean} rowVisible
 *  @property {(viewer: Viewer, identity: unknown) => {sql: string, args: string[]} | null} leadReach
 *  @property {(kind: SqlValue | undefined, ref: SqlValue | undefined, viewer: Viewer) => boolean} leadReferentVisible */

export { MEANING_READ_CHECKS, SELECTION_CHECKS } from "./checks.mjs";
export { projectionOf, PROJECTION_COLS, PROJECTION_LIMIT_DEFAULT, PROJECTION_LIMIT_MAX } from "./projection.mjs";
export { meaningLevels } from "./levels.mjs";
export { SELECTION_ID_CHUNK, PROJECTION_TABLE, PROJECTION_RELATION } from "./schema.mjs";
export { FIELD_VIEWS, FIELD_VIEW_PREFIX, TERMS_TABLE, TERM_FIELDS } from "./fields.mjs";
export { PART_KINDS, PARTIAL_LISTED_MAX } from "./units.mjs";
/* R90: the names retrieval exported from `findin.mjs` and `browse.mjs`, now `retrieval-browse`'s (its R14). */
export { retrievalBrowseOf, FIND_KINDS, FIND_MATCHERS, FIND_CAPTURES_PER_CALL, FIND_IDS_MAX, FIND_ITEMS_DEFAULT,
         FIND_ITEMS_MAX, FIND_WORDS_MAX, FIND_TERM_MAX, FIND_EVENT_TYPES, FIND_PEOPLE_KINDS, FIND_ORIGIN, FIND_ROW_CELLS_MAX,
         matchMoney, matchDates, matchRequirements, cutWords, extentOfSource, RECORDED_BY_MODULES, RECORDED_BY_LIMIT,
         RECORDED_NONE_REGISTERED, BROWSE_KINDS, BROWSE_ONLY, BROWSE_SCOPES, BROWSE_LIMIT_DEFAULT, BROWSE_LIMIT_MAX,
         BROWSE_MARKS_MAX, BROWSE_ID_CHUNK } from "../retrieval-browse/index.mjs";
/* R33, R71: the names of the tables this module declares. */
/** @type {readonly string[]} */
export const RETRIEVAL_TABLES = Object.freeze([...RETRIEVAL_PURGE.map((t) => t.name), TERMS_TABLE]);
export { FRONTIER_LIMIT_DEFAULT, FRONTIER_LIMIT_MAX, FRONTIER_INTERNET_NOTE };

/* ---- S-10 step 5: selections ----
 *
 * KEEP-ALIVE, 300 seconds, refreshed on read. The same number and the same shape as `leases`, deliberately: a Worker
 * holds no connection, so a closed tab is unobservable and the plane can only require proof of life. A view that is
 * still on screen keeps its selection alive by using it; one that is gone stops paying. Bob's decision, 2026-07-25,
 * explicitly provisional: only operational experience will say whether 300s is right. */
/** @type {number} */
export const SELECTION_TTL_MS = 300000;
/** @type {number} */
export const SELECTION_MAX_ITEMS = 10000;   // an enumeration above this is REFUSED, never downgraded
/** @type {number} */
export const SELECTION_MAX_PER_OWNER = 32;
/* R51: the sweep's wake is the lifetime plus this margin after `now`. */
/** @type {number} */
export const SELECTION_SWEEP_MARGIN_MS = 30000;
/* R70: the ids a saved query's run answers by default. */
/** @type {number} */
export const SAVED_LIMIT_DEFAULT = 200;

/* Facet counts, two ways, because which is faster is a measurement (D-32). `scan` is the default: the bench measures
   it faster on every shape at 20,000 bundles. Both are kept and asserted to agree exactly (R7). */
/** @type {string} */
export const FACET_MODE_DEFAULT = "scan";

/* REC-57: the orphan list's own bound on `op=searchindexcheck` (R17), separate from the page's `limit`. */
/** @type {number} */
export const SEARCH_ORPHAN_MAX = 100;

/* D-724 (R27): the most skipped-unit RUNS `contentAxis` serves for one capture, PUBLISHED on the answer with
   `skipped_truncated`. Not a guess: extraction's loop can write at most one run more than the units it indexes (its
   unit bound), and the wire sends at most ~1,018 — so the bound plus 1,024 covers every run either route can produce,
   and a longer list is cut and SAID to be cut. */
/** @type {number} */
export const CAPTURE_TEXT_SKIPPED_RUNS_MAX = CAPTURE_TEXT_CAPTURE_UNIT_BOUND + 1024;
/* D-724: the words a skipped unit is served in. */
/** @type {string} */
export const CAPTURE_TEXT_SKIPPED_SAYS = say("retrieval.capture_text_skipped_says");

/* R17, R61: the text-index keys a bundle claims, through its projection row. */
const CLAIMED = `SELECT p.fts_id FROM ${PROJECTION_TABLE} p JOIN bundles cb ON cb.bundle_id = p.bundle_id
                  WHERE p.fts_id IS NOT NULL`;

/* R63: the standing route mark's columns as `listBundles` joins them, never left on a published row. */
const ROUTE_MARK_COLUMNS = Object.freeze(["route_seq", "route_at", "route_by", "route_finding", "route_state_at",
  "route_register", "route_undetermined", "route_documents_n"]);

/* R62: a table, key or column a registration names is an SQL identifier, nothing else (query-language R7: no name
   enters a statement that the caller did not state as one). */
const SQL_IDENT = /^[A-Za-z_][A-Za-z0-9_]*$/;

/* A CPDF-10 column this module WROTE as JSON, read back: null rather than a throw on a malformed value. */
/** @param {SqlValue | undefined} s @returns {unknown} */
const safeJson = (s) => { try { return s == null ? null : JSON.parse(String(s)); } catch { return null; } };

/* A cheap order-sensitive digest. It answers "is this the same ordered set" and nothing else, which is exactly what a
   query selection needs and all it can afford at O(1) storage. */
/** @param {readonly (SqlValue | undefined)[]} ids the bundle ids, in order @returns {string} */
function digestOf(ids) {
  let h1 = 0x811c9dc5, h2 = 0x01000193;
  /* A bundle id is text; a value that is not has no `length` to walk, as it never had (a number's is undefined). */
  for (const s of ids) if (typeof s === "string") for (let i = 0; i < s.length; i++) {
    h1 = Math.imul(h1 ^ s.charCodeAt(i), 0x01000193) >>> 0;
    h2 = Math.imul(h2 + s.charCodeAt(i) + i, 0x85ebca6b) >>> 0;
  }
  return (h1 >>> 0).toString(16).padStart(8, "0") + (h2 >>> 0).toString(16).padStart(8, "0");
}

/* R88: the two routes a search reads apart, as the refusal names them: `passages` (a `passage:` term, read at meaning
   grain) and `fields` (the record's own text and fields, and every other arm). */
const ROUTES = Object.freeze(["fields", "passages"]);

/* R88: whether an `OR` of the parsed query (`query-language`'s `ast`, R1) joins, at any depth, a `passage:` term to a term
   of another route: some branch of one `OR` holds a passage term and another branch of the same `OR` holds any other. An
   `AND` (the default) joins the routes without crossing them, and a `NOT` keeps its operand's route. */
/** @param {QueryNode | null} ast @returns {boolean} */
function routesCrossed(ast) {
  /** @param {QueryNode | null | undefined} n @returns {Set<string>} */
  const routesOf = (n) => !n || typeof n !== "object" ? new Set()
    : n.op === "not" ? routesOf(n.kid)
    : Array.isArray(n.kids) ? new Set(n.kids.flatMap((k) => [...routesOf(k)]))
    : new Set([n.op === "meaning" && n.arm === "passage" ? "passages" : "fields"]);
  /** @param {QueryNode | null | undefined} n @returns {boolean} */
  const walk = (n) => {
    if (!n || typeof n !== "object") return false;
    if (n.op === "not") return walk(n.kid);
    if (!Array.isArray(n.kids)) return false;
    if (n.op === "or") {
      const sets = n.kids.map(routesOf);
      if (sets.some((s, i) => s.has("passages") && sets.some((t, j) => j !== i && t.has("fields")))) return true;
    }
    return n.kids.some(walk);
  };
  return walk(ast);
}

/* R9: a conjunction holding a NOT has no wider reading to offer: `query-language` reads its OR as the union of the NOT's
   complement with the words, which counts every record (F-B10 (c)), so none is offered. */
/** @param {QueryNode | null | undefined} ast @returns {boolean} */
const holdsNot = (ast) => !!ast && typeof ast === "object" && (ast.op === "not" || (Array.isArray(ast.kids) && ast.kids.some(holdsNot)));

/* R88: the refusal, with no row run. */
/** @returns {RoutesCrossed} */
const crossedRefusal = () => ({ ok: false, reason: "ROUTES_CROSSED", code: "ROUTES_CROSSED", routes: [...ROUTES],
  detail: "an OR joins a passage: term (the passages route) to a term of another route (the fields route: the record's "
        + "own text and fields); each route is counted by its own read, so ask them apart or join them with AND" });

/* R87: the scopes `searchFields` publishes, `retrieval-browse`'s `BROWSE_SCOPES` as it gives them (its R13). */
const SCOPE_KEYS = Object.freeze(BROWSE_SCOPES.map((s) => s.key));
const SCOPE_NONE = Object.freeze([""]);   // a scope holding no id reads no bundle: the ids arm of a compile never reads an empty list as "none"

/** @param {number} [n] @returns {string} */
const rand = (n = 12) => [...crypto.getRandomValues(new Uint8Array(n))]
  .map((b) => b.toString(16).padStart(2, "0")).join("");

/* HAS THIS ANSWER CHANGED AT ALL — the ONE place the plane asks that, and it is deliberately NOT `moved` (REC-55).
   `moved` means PER-ROW movement. A QUERY selection stores no rows, so a query whose membership SWAPS AT A CONSTANT
   COUNT has `moved` false over a set that is not the set the operator saw; its whole account of movement is the digest.
   On an ENUMERATED selection `digestChanged` is never set, so this is exactly `moved` there. R59 (N142): the one rule
   R20's SET_MOVED and `citation`'s set-moved note read; a boolean, pure, never throws (a drift it cannot read is no
   digest change). */
/** @param {unknown} drift a selection's drift, or anything else (read as no digest change)
 *  @param {unknown} moved whether a row moved; only `true` is a move
 *  @returns {boolean} */
export function answerChanged(drift, moved) {
  if (moved === true) return true;
  try { return isFields(drift) && drift.digestChanged === true; } catch { return false; }
}

export class Retrieval {
  /** @type {RecordCore} record-core's instance */ record;
  /** @type {Membership} membership's instance */ membership;
  /** @type {RetrievalPromotion | null | undefined} promotion, joined where it has `registerStep` */ promotion;
  /** @type {RetrievalExtraction | null} extraction as this module reads it, or none */ extraction;
  /** @type {ObservationReads | null} observation-log's services and vocabulary */ observation;
  /** @type {Frontier} the frontier's reader (`frontier.mjs`) */ frontierReader;
  /** @type {RetrievalStorage} */ #storage;
  /** @type {StoreSql} */ #sql;
  /** @type {() => unknown} */ #now;
  /** @type {() => unknown} */ #selectionNow;
  /** @type {readonly string[]} */ #order;
  /** @type {{module: string, fn: ActionFactsFn} | null} */
  #actionFacts = null;          // R53: {module, fn}
  /** @type {{module: string, fn: LegGradesFn} | null} */
  #legGrades = null;            // R12: {module, fn}
  /** @type {{module: string, fn: ProjectionDecoration, seq: number}[]} */
  #decorations = [];            // the single-bundle projection's decorations: {module, fn}
  /** @type {{module: string, fn: SearchDecoration, seq: number}[]} */
  #searchDecorations = [];      // R78: the search page's decorations: {module, fn, seq}
  /** @type {{module: string, fn: HiddenRunTailFn} | null} */
  #hiddenRuns = null;           // R39: {module, fn}
  /** @type {{module: string, fn: SelectionListener, seq: number}[]} */
  #selectionListeners = [];     // R52: {module, fn, seq}
  /** @type {{module: string, field: string, table: string, key: string, col: string, seq: number}[]} */
  #fields = [];                 // R62: {module, field, table, key, col, seq}
  /* R61, R62: the second argument of every `compile` this module runs: the projection through this module's own
     relation (query-language R25), and each registered field through its owner's (its R26). */
  /** @type {Relations} */
  #via = Object.freeze({ projection: PROJECTION_RELATION });
  #stepped = false;
  /* R68: the T33 fields whose view exists, field → relation, and the providers of the projected ones. */
  /** @type {Map<string, Readonly<FieldRelation>>} */
  #live = new Map([]);
  /** @type {SqlValue | undefined} */
  #schemaSeen = null;           // R68: the schema version the views were last checked at
  /** @type {TermProviders | null} */
  #terms = null;
  /* R69: where the governing time zone is read (local-facts R2; jurisdictions R41 as its fallback). */
  /** @type {LocalFactsReads | null | undefined} */ #localFacts;
  /** @type {CombineFn | null} */ #combine;
  /** @type {PlaneHost | null} */ #host;
  /* query-language's money words (its R28), injected until it reads `money` itself (K1563 (1); its J2). */
  /** @type {object | null} */
  #money = null;

  /** @param {RetrievalParts} parts */
  constructor({ storage, record, membership, promotion, extraction, observation = null, now = null, selectionNow = null,
                order = null, terms = null, localFacts = undefined, combine = combineProfiles, host = null, money = null,
                entities = undefined, recorders = null }) {
    this.#storage = storage;
    this.#sql = storage.sql;
    this.record = record;
    this.membership = membership;
    this.promotion = promotion;
    this.extraction = extraction;
    this.observation = observation;
    this.#now = typeof now === "function" ? now : () => Date.now();
    this.#selectionNow = typeof selectionNow === "function" ? selectionNow : () => Date.now();
    /* The modules' total order listeners and decorations run in: membership's `MODULE_ORDER` (its R83), unless a test
       hands its own. */
    this.#order = isList(order) ? order : MODULE_ORDER;
    this.#terms = terms && typeof terms === "object" ? Object.freeze(/** @type {TermProviders} */ ({ ...terms })) : null;
    /* `undefined`: the host's own local-facts, made when first asked (R69); `null`: none. */
    this.#localFacts = localFacts;
    this.#host = host;
    this.#money = money && typeof money === "object" ? money : null;
    this.#combine = typeof combine === "function" ? combine : null;
    this.frontierReader = new Frontier(this);
    /* R90: "Find in this" and browse are `retrieval-browse`'s (its R14); it is handed the five reads whose rules stay
       here: R28's gate (`sight`, `planOf`, `runQuery`), R69's locale and R77's selection read. */
    this.browseModule = retrievalBrowseOf({ sql: unstated(this.#sql), membership, host, order, entities, recorders, ...this.hostReads() });
  }

  /** R90: the five host reads `retrieval-browse` is handed (its R14), each this module's own read answering the same values as
   *  that module states them: the ids it compiles over and a selection's members are bundle ids (text), and a passage row
   *  holds `capture_text`'s text and integer columns. @returns {Required<HostReads>} */
  hostReads() {
    return {
      sight: (viewer) => this.sight(viewer),
      planOf: (input) => {
        const plan = this.planOf({ ...input, ids: input.ids.filter(isText) });
        /* `rows: "passage"` names a meaning arm, so `meaning()` answers a statement (query-language: null only with no arm). */
        return { statements: { meaning: () => plan.statements.meaning() ?? refuseUngated() } };
      },
      runQuery: (statement, tally) => this.runQuery(statement, tally).filter(isPassageRow),
      localeOf: () => this.localeOf(),
      selectionRead: (args) => {
        const read = this.selectionRead(args);
        /** @type {SelectionRead} */
        const refused = { ok: false, ...(read.reason === undefined ? {} : { reason: read.reason }), ...(read.detail === undefined ? {} : { detail: read.detail }) };
        return read.ok === true ? { ok: true, members: read.members.filter(isText) } : refused;
      },
    };
  }

  /** @param {string} q @param {...unknown} a @returns {Row[]} */
  #rows(q, ...a) { return [...this.#sql.exec(q, ...a)]; }
  /** @param {string} q @param {...unknown} a @returns {Row | null} */
  #one(q, ...a) { const r = this.#rows(q, ...a); return r.length ? r[0] ?? null : null; }
  /** The one row an aggregate statement (`count(*)`, `MAX`) answers, which it always answers; none throws as reading a
   *  member of none does. @param {string} q @param {...unknown} a @returns {Row} */
  #agg(q, ...a) {
    const r = this.#one(q, ...a);
    if (r === null) throw new TypeError("Cannot read properties of null");
    return r;
  }
  /* The frontier's reads (`frontier.mjs`), which is this module's own file. */
  /** @param {string} q @param {...unknown} a @returns {Row[]} */
  rowsOf(q, ...a) { return this.#rows(q, ...a); }
  /** @param {string} q @param {...unknown} a @returns {Row | null} */
  oneOf(q, ...a) { return this.#one(q, ...a); }
  /** The projection's clock, in milliseconds: the injected `now`, else the wall clock. @returns {number} */
  nowMs() { const v = Number(this.#now()); return Number.isFinite(v) ? v : Date.now(); }
  /* The selections' clock (R18–R22): the wall clock unless a caller injects its own. */
  #selNowMs() { const v = Number(this.#selectionNow()); return Number.isFinite(v) ? v : Date.now(); }
  #nowIso() { return new Date(this.#selNowMs()).toISOString(); }
  /** @param {string} m */
  #rank(m) { const i = this.#order.indexOf(m); return i === -1 ? Infinity : i; }

  /* ---- storage (K4) ---- */

  /** R58, R61: this module's storage at every start, idempotent: the projection table and its indexes (with the
   *  one-time move of an older store's columns off `bundles`), the text index (R33's keyed form, rebuilt in place from
   *  an older store's table), the selections, and the bounded backfill (R3). */
  migrate() {
    for (const s of PROJECTION_SCHEMA) this.#sql.exec(s);
    this.#moveOffBundles();
    const fts = this.#rows(`PRAGMA table_info(bundles_fts)`).map((r) => r.name);
    if (fts.length && !fts.includes("bundle_id")) {
      /* R33: an older store's text index has no bundle key. It is REBUILT IN PLACE, rows copied under their own
         rowids and never re-derived, so search keeps working through the start that migrates it; an index row no
         bundle claims (an orphan, R17) is copied with a null key and stays an orphan. */
      this.record.transact(() => {
        this.#sql.exec(FTS_SCHEMA.replace("IF NOT EXISTS bundles_fts", "bundles_fts_keyed"));
        this.#sql.exec(`INSERT INTO bundles_fts_keyed (rowid, ${FTS_COLUMNS.join(", ")}, bundle_id)
                        SELECT f.rowid, ${FTS_COLUMNS.map((c) => `f.${c}`).join(", ")}, b.bundle_id
                          FROM bundles_fts f LEFT JOIN ${PROJECTION_TABLE} b ON b.fts_id = f.rowid`);
        this.#sql.exec(`DROP TABLE bundles_fts`);
        this.#sql.exec(`ALTER TABLE bundles_fts_keyed RENAME TO bundles_fts`);
      });
    } else this.#sql.exec(FTS_SCHEMA);
    for (const s of SELECTION_SCHEMA) this.#sql.exec(s);
    for (const s of TERMS_SCHEMA) this.#sql.exec(s);
    this.#fieldViews(true);
    /* Backfill. Rows written before these columns existed carry an empty projection. Re-derive from the stored
       bundle.md, which is the authority anyway. Bounded per start because a Durable Object has a CPU budget: a large
       store finishes over successive starts rather than timing out on one. */
    return this.reproject({ limit: 500 });
  }

  /* R58, R61 (N283, K327): an older store held the projection as columns of `bundles`. They are copied into
     `bundle_projection` once, a row already there kept, and then leave `bundles` with their indexes (the names this
     module and legacy-store created: `bundles_<column>`, `bundles_fts_id`), in one transaction, so a start that fails
     part-way leaves the store as it found it. A store with none of the columns on `bundles` does nothing here, which is
     every start after the first. */
  #moveOffBundles() {
    const have = new Set(this.#rows(`PRAGMA table_info(bundles)`).map((r) => r.name));
    const held = PROJECTION_COLUMNS.map(([c]) => c).filter((c) => have.has(c));
    if (!held.length) return 0;
    return this.record.transact(() => {
      this.#sql.exec(`INSERT OR IGNORE INTO ${PROJECTION_TABLE} (bundle_id, ${held.join(", ")})
                      SELECT bundle_id, ${held.join(", ")} FROM bundles`);
      for (const c of [...PROJECTION_INDEXED, "fts_id"]) this.#sql.exec(`DROP INDEX IF EXISTS bundles_${c}`);
      for (const c of held) this.#sql.exec(`ALTER TABLE bundles DROP COLUMN ${c}`);
      return held.length;
    });
  }

  /* ---- registrations (K31, K75 (2), K80, K96) ---- */

  /** R1 (K31): the projection and the text index join every promotion, inside its transaction.
   *  @returns {boolean} whether this instance is joined */
  joinPromotion() {
    if (this.#stepped || !this.promotion || typeof this.promotion.registerStep !== "function") return false;
    const r = this.promotion.registerStep("retrieval", { project: (/** @type {StepContext} */ c) => {
      const { bundleId, files } = stepContext(c);
      const md = (files || []).find((f) => f && f.path === "bundle.md");
      this.#writeProjection(bundleId, md && typeof md.text === "string" ? md.text : null);
      this.#writeText(bundleId, files || []);
      this.#writeTerms(bundleId, files || []);
      return null;
    } });
    this.#stepped = !(r && r.ok === false);
    return this.#stepped;
  }

  /** R53: the six action columns are what `actions.actionFacts` answers, registered once.
   *  @param {unknown} module the registering module's name @param {unknown} fn `actionFacts(bundleMd, nowMs)`
   *  @returns {Registered | RegistrationRefused} */
  registerActionFacts(module, fn) {
    if (typeof module !== "string" || !module || !isActionFacts(fn))
      return { ok: false, reason: "FACTS_MALFORMED", detail: "a registration names its module and its function" };
    if (this.#actionFacts)
      return { ok: false, reason: "FACTS_DECLARED", module, declaredBy: this.#actionFacts.module,
               detail: localize("retrieval.index.action_facts_once", "the action facts are registered once") };
    this.#actionFacts = { module, fn };
    return { ok: true, module };
  }

  /** R12, R55: the leg-grade resolver, inquiry's (its R52), registered under inquiry's name: `fn(legs)` answers, for
   *  each capture-axis leg with a letter and a target that is not an inquiry, `{grade, why}` — the letter the record can
   *  earn for that target, and why the authored one does not stand (null when it does). It is called once per page.
   *  @param {unknown} module the registering module's name @param {unknown} fn the resolver, a `LegGradesFn`
   *  @returns {Registered | RegistrationRefused} */
  registerLegGrades(module, fn) {
    if (typeof module !== "string" || !module || !isLegGrades(fn))
      return { ok: false, reason: "RESOLVER_MALFORMED", detail: "a registration names its module and its function" };
    if (this.#legGrades)
      return { ok: false, reason: "RESOLVER_DECLARED", module, declaredBy: this.#legGrades.module };
    this.#legGrades = { module, fn };
    return { ok: true, module };
  }

  /** R56: the single-bundle `projection` answer's decorations (`actions`' action block, `inquiry`'s no-project conclusion,
   *  `ai-runs`' surfacing): `fn(row, {viewer, nowMs})` answers an object (or a promise of one) whose keys are added to
   *  the row. One registration per module, applied in the modules' order.
   *  @param {unknown} module the registering module's name @param {unknown} fn the decoration, a `ProjectionDecoration`
   *  @returns {Registered | RegistrationRefused} */
  registerProjectionDecoration(module, fn) {
    if (typeof module !== "string" || !module || !isProjectionDecoration(fn))
      return { ok: false, reason: "DECORATION_MALFORMED", detail: "a registration names its module and its function" };
    if (this.#decorations.some((d) => d.module === module))
      return { ok: false, reason: "DECORATION_DECLARED", module };
    this.#decorations.push({ module, fn, seq: this.#decorations.length });
    this.#decorations.sort((a, b) => (this.#rank(a.module) - this.#rank(b.module)) || (a.seq - b.seq));
    return { ok: true, module };
  }

  /** R78 (N830; K2480; as R56): the `search` page's decorations (`inquiry`'s `projects` on a question's row, its R60):
   *  `fn(hits, {viewer})` answers synchronously an array holding one object, or null, per hit, in the page's order, whose
   *  keys are added to that hit. One registration per module, applied in the modules' order; R56's two refusals.
   *  @param {unknown} module the registering module's name @param {unknown} fn the decoration, a `SearchDecoration`
   *  @returns {Registered | RegistrationRefused} */
  registerSearchDecoration(module, fn) {
    if (typeof module !== "string" || !module || !isSearchDecoration(fn))
      return { ok: false, reason: "DECORATION_MALFORMED", detail: "a registration names its module and its function" };
    if (this.#searchDecorations.some((d) => d.module === module))
      return { ok: false, reason: "DECORATION_DECLARED", module };
    this.#searchDecorations.push({ module, fn, seq: this.#searchDecorations.length });
    this.#searchDecorations.sort((a, b) => (this.#rank(a.module) - this.#rank(b.module)) || (a.seq - b.seq));
    return { ok: true, module };
  }

  /* R78: the page's hits with each registered decoration's keys, in the modules' order. A decoration is handed frozen
     copies, so it cannot change a hit; an answer that is not an array of one plain object or null per hit (a throw, a
     promise, a short array) adds nothing; a key R6 answers is never replaced. With nothing added, the hits themselves. */
  /** @param {OutRow[]} hits @param {Viewer} viewer @returns {OutRow[]} */
  #decorateHits(hits, viewer) {
    if (!this.#searchDecorations.length || !hits.length) return hits;
    const own = hits.map((h) => new Set(Object.keys(h)));
    const shown = Object.freeze(hits.map((h) => Object.freeze({ ...h })));
    /** @param {Decoration | null} v */
    const plain = (v) => v === null || (typeof v === "object" && [Object.prototype, null].includes(Object.getPrototypeOf(v)));
    /** @type {{[key: string]: Cell}[]} */
    const added = hits.map(() => ({}));
    let any = false;
    for (const d of this.#searchDecorations) {
      /** @type {(Decoration | null)[] | PromiseLike<unknown> | null | undefined} */
      let v;
      try { v = d.fn(shown, { viewer }); } catch { continue; }
      if (isThenable(v)) { Promise.resolve(v).catch(() => {}); continue; }
      if (!Array.isArray(v) || v.length !== hits.length || !v.every(plain)) continue;
      v.forEach((o, i) => {
        if (!o) return;
        const keep = Object.keys(o).filter((k) => !own[i]?.has(k));
        if (keep.length) { /** @type {{[key: string]: Cell}} */ const a = { ...added[i] }; for (const k of keep) a[k] = o[k]; added[i] = a; any = true; }
      });
    }
    return any ? hits.map((h, i) => { const a = added[i] ?? {}; return Object.keys(a).length ? { ...h, ...a } : h; }) : hits;
  }

  /** R39, R57 (K80): the rows the frontier tallies leave out for a viewer — a run's rows in a project the viewer cannot
   *  see — as `fn(viewer)` answering a WHERE tail `{sql, args}` over `observation_log` (`ai-runs` registers it).
   *  @param {unknown} module the registering module's name @param {unknown} fn the tail, a `HiddenRunTailFn`
   *  @returns {Registered | RegistrationRefused} */
  registerHiddenRunTail(module, fn) {
    if (typeof module !== "string" || !module || !isHiddenRunTail(fn))
      return { ok: false, reason: "TAIL_MALFORMED", detail: "a registration names its module and its function" };
    if (this.#hiddenRuns) return { ok: false, reason: "TAIL_DECLARED", module, declaredBy: this.#hiddenRuns.module };
    this.#hiddenRuns = { module, fn };
    return { ok: true, module };
  }

  /** R39: the tail for `viewer`. With no registration, a run's rows are left out for every viewer but a machine
   *  credential (whose gate admits every bundle): what this module cannot resolve it does not count for someone who
   *  may not see it.
   *  @param {Viewer} viewer @returns {RunTail} */
  hiddenRunTail(viewer) {
    if (this.#hiddenRuns) {
      try {
        const t = this.#hiddenRuns.fn(viewer);
        if (t && typeof t.sql === "string") return { sql: t.sql, args: isList(t.args) ? t.args : [] };
      } catch { /* fall through to the fail-closed tail */ }
    }
    if (viewer !== undefined && viewerPredicate(viewer).scope === "member") return { sql: "", args: [] };
    return { sql: ` AND authority_kind <> 'run'`, args: [] };
  }

  /** R62 (N136, N137; K75 (2)): a later module that holds the column of one of `query-language`'s fields in a table
   *  of its own registers it once at start, `{table, key, col}`, `key` equalling `bundles.bundle_id`. Every compile
   *  this module runs then names the relation to `query-language` (its R26), so the field reads it there. A field
   *  outside `FIELDS`, a projection column (R2, read through this module's own relation, R61), or a name that is not an
   *  SQL identifier is refused FIELD_MALFORMED; a field registered twice, FIELD_DECLARED. Registrations apply in the
   *  modules' total order.
   *  @param {unknown} module the registering module's name
   *  @param {unknown} field one of query-language's `FIELDS`
   *  @param {unknown} relation `{table, key, col}`, each an SQL identifier
   *  @returns {Registered | RegistrationRefused} */
  registerField(module, field, relation) {
    /** @param {string} detail @returns {RegistrationRefused} */
    const bad = (detail) => ({ ok: false, reason: "FIELD_MALFORMED", module, field, detail });
    if (typeof module !== "string" || !module) return bad("a registration names its module");
    if (typeof field !== "string" || !Object.prototype.hasOwnProperty.call(FIELDS, field))
      return bad("a registration names one of the query language's fields");
    const def = FIELDS[field];
    if (def === undefined) throw new TypeError(`Cannot read properties of undefined (reading 'proj')`);
    if (def.proj || PROJECTION_COLS.includes(def.col))
      return bad(`${field} is a projection column, which this module holds itself`);
    const { table, key, col } = isFields(relation) ? relation : {};
    if (!(typeof table === "string" && SQL_IDENT.test(table) && typeof key === "string" && SQL_IDENT.test(key)
          && typeof col === "string" && SQL_IDENT.test(col)))
      return bad("a relation is a table, a key and a column, each an SQL identifier");
    const held = this.#fields.find((f) => f.field === field);
    if (held) return { ok: false, reason: "FIELD_DECLARED", module, field, declaredBy: held.module,
                       detail: localize("retrieval.index.field_registered_once", "a field is registered once") };
    this.#fields.push({ module, field, table, key, col, seq: this.#fields.length });
    this.#fields.sort((a, b) => (this.#rank(a.module) - this.#rank(b.module)) || (a.seq - b.seq));
    this.#via = Object.freeze({ projection: PROJECTION_RELATION,
      fields: Object.freeze(Object.fromEntries(this.#fields.map((f) =>
        [f.field, Object.freeze({ table: f.table, key: f.key, col: f.col })]))) });
    return { ok: true, module, field };
  }

  /** R52 (N202): a later module's listener, called after each successful `selectionCreate` with `{handle, expires}`, in
   *  the modules' total order. A malformed registration, or a second by the same module, is refused by membership's
   *  `listenerRefusal` (its R81), the one site of LISTENER_MALFORMED and LISTENER_DECLARED.
   *  @param {unknown} module the registering module's name @param {unknown} fn the listener, a `SelectionListener`
   *  @returns {Registered | ListenerRefused} */
  onSelectionCreated(module, fn) {
    const refused = listenerRefusal(this.#selectionListeners, module, fn);
    if (refused) return refused;
    /* membership's `listenerRefusal` answers null only for a module named by text and a function (its R81). */
    if (typeof module !== "string" || !isSelectionListener(fn)) throw new TypeError("listenerRefusal admitted a malformed listener");
    this.#selectionListeners.push({ module, fn, seq: this.#selectionListeners.length });
    this.#selectionListeners.sort((a, b) => (this.#rank(a.module) - this.#rank(b.module)) || (a.seq - b.seq));
    return { ok: true, module };
  }

  /** R76, R86 (R90): the two registrations are `retrieval-browse`'s (its R4, R11); the slot is the module's. */
  /** @param {unknown} module @param {RecordedReadFn} fn */
  registerRecordedBy(module, fn) { return this.browseModule.registerRecordedBy(module, fn); }
  /** @param {unknown} module @param {BrowseMarksFn} fn */
  registerBrowseMarks(module, fn) { return this.browseModule.registerBrowseMarks(module, fn); }
  /** R90: the reads a find calls, in order, as `retrieval-browse` holds them (`answers`' and `citation`'s tests read it). */
  recordedReads() { return this.browseModule.recordedReads(); }

  /* ---- the T33 fields, the local day, the compile (R68, R69) ---- */

  /** R68: makes the view of every T33 field whose relation can now exist, and answers the fields that are live. A
   *  field is live when `query-language` knows it (its `FIELDS`), every table and column its view reads exists, and,
   *  for a projected field, a provider was handed (else nothing would ever fill it, and a relation that is always
   *  empty would read as "no bundle has it" rather than as unavailable). `force` re-creates the live views (at
   *  `migrate()`, so a changed body replaces the old). A view that cannot be created leaves its field unavailable.
   *  @returns {Map<string, Readonly<FieldRelation>>} */
  #fieldViews(force = false) {
    /* A table an owner creates moves SQLite's schema version, so an unchanged version has nothing new to find. */
    const version = (() => { try { return this.#one(`PRAGMA schema_version`)?.schema_version ?? null; } catch { return null; } })();
    if (!force && version !== null && version === this.#schemaSeen) return this.#live;
    for (const v of FIELD_VIEWS) {
      if (!Object.prototype.hasOwnProperty.call(FIELDS, v.field)) continue;
      if (this.#live.has(v.field) && !force) continue;
      if (v.route === "projected" && !(this.#terms && typeof this.#terms[v.field] === "function")) continue;
      let ok = true;
      for (const [table, cols] of Object.entries(v.needs)) {
        const have = new Set(this.#rows(`PRAGMA table_info(${table})`).map((r) => r.name));
        if (!cols.every((c) => have.has(c))) { ok = false; break; }
      }
      if (!ok) { this.#live.delete(v.field); continue; }
      try {
        this.#sql.exec(`DROP VIEW IF EXISTS ${FIELD_VIEW_PREFIX}${v.field}`);
        this.#sql.exec(`CREATE VIEW ${FIELD_VIEW_PREFIX}${v.field} AS ${v.sql}`);
        this.#live.set(v.field, fieldRelation(v.field));
      } catch { this.#live.delete(v.field); }
    }
    try { this.#schemaSeen = this.#one(`PRAGMA schema_version`)?.schema_version ?? null; } catch { this.#schemaSeen = null; }
    return this.#live;
  }

  /** R68: one bundle's projected values, from the providers (the owners' own rules), as rows of `bundle_terms`.
   *  @param {string} bundleId @param {readonly PromotedFile[]} files @returns {TermRow[]} */
  #termRowsOf(bundleId, files) {
    return termRows(bundleId, this.#terms, { bundleId, files });
  }

  /* R68: a bundle's projected values replace its rows, in the caller's transaction (the promotion's, or reproject's). */
  /** @param {string} bundleId @param {readonly PromotedFile[]} files @returns {number} */
  #writeTerms(bundleId, files) {
    if (!this.#terms) return 0;
    const rows = this.#termRowsOf(bundleId, files);
    this.#sql.exec(`DELETE FROM ${TERMS_TABLE} WHERE bundle_id=?`, bundleId);
    for (const r of rows)
      this.#sql.exec(`INSERT OR IGNORE INTO ${TERMS_TABLE} (bundle_id, field, value) VALUES (?,?,?)`, r.bundle_id, r.field, r.value);
    return rows.length;
  }

  /** R69: the time zone that governs on this instance: the team's own zone when the team stated one (local-facts R21),
   *  else local-facts' governing value (its R2) for the active profiles' `time_zone`, else the active profiles' own
   *  (`jurisdictions` R41, through their combined view), else null. Two
   *  profiles governing different zones govern none. Never throws. `{why: true}` answers `{zone, source, why}` instead
   *  of the zone alone (G62's logging): `source` is `local-facts` or `profiles` (null with no zone) and, with no zone,
   *  `why` a code, `no_profiles`, `profiles_disagree` or `no_zone_stated` (null with one); no sentence.
   *  @param {{why?: unknown}} [options]
   *  @returns {ZoneRead | string | null} */
  zone({ why = false } = {}) {
    const r = this.#zoneRead();
    return why === true ? r : r.zone;
  }

  /* local-facts' instance, made on its first use; its construction creates and declares its tables, a write. With
     `teamOnly` it is made only where its table exists: a team's zone is stated into that table (local-facts R21), so a
     database without it has no stated zone to read, and the read writes nothing (R32). Not cached while the table is
     absent, so a zone stated later is read. */
  /** @param {boolean} teamOnly @returns {LocalFactsReads | null} */
  #localFactsFor(teamOnly) {
    if (this.#localFacts !== undefined) return this.#localFacts;
    if (!this.#host) { this.#localFacts = null; return null; }
    if (teamOnly && !this.#rows(`SELECT 1 AS n FROM sqlite_master WHERE type='table' AND name='local_fact_acts'`).length) return null;
    this.#localFacts = localFactsOf(this.#host);
    return this.#localFacts;
  }

  /** @returns {ZoneRead} */
  #zoneRead() {
    /** @param {string} zone @param {"local-facts" | "profiles"} source @returns {ZoneRead} */
    const found = (zone, source) => ({ zone, source, why: null });
    /** @param {"no_profiles" | "profiles_disagree" | "no_zone_stated"} why @returns {ZoneRead} */
    const none = (why) => ({ zone: null, source: null, why });
    /** @type {unknown} */
    let ids = null;
    try { ids = this.record.getSetting("jurisdiction_profiles"); } catch { ids = null; }
    /** @param {unknown} z @returns {string | null} */
    const ok = (z) => (typeof z === "string" && z !== "" ? z : null);
    try {
      /* local-facts R21: a zone the team stated governs first, with or without an installed place profile */
      const lf = this.#localFactsFor(true);
      if (lf && typeof lf.factStatus === "function") {
        const team = lf.factStatus({ path: TEAM_ZONE_PATH });
        const stated = team && team.ok !== false && team.governs && team.governs.origin === "corrected" ? ok(team.governs.value) : null;
        if (stated) return found(stated, "local-facts");
      }
    } catch { /* fall through to the profiles */ }
    if (!isList(ids) || !ids.length) return none("no_profiles");
    try {
      const lf = this.#localFactsFor(false);
      if (lf && typeof lf.factStatus === "function") {
        /** @type {Set<string>} */
        const zones = new Set();
        for (const id of ids) {
          const r = typeof id === "string" ? lf.factStatus({ path: `${id}/time_zone` }) : null;
          const z = r && r.ok !== false && r.governs ? ok(r.governs.value) : null;
          if (z) zones.add(z);
        }
        if (zones.size === 1) for (const z of zones) return found(z, "local-facts");
        if (zones.size > 1) return none("profiles_disagree");
      }
    } catch { /* fall through to the profiles */ }
    try {
      const c = this.#combine ? this.#combine(ids) : null;
      const z = c && c.ok && c.view && c.view.time_zone ? ok(c.view.time_zone.value) : null;
      return z ? found(z, "profiles") : none("no_zone_stated");
    } catch { return none("no_zone_stated"); }
  }

  /** R61, R62, R68: the relations every compile names: the projection, each registered field (R62), and each live T33
   *  field no registration holds (R68).
   *  @returns {Relations} */
  #relations() {
    const live = this.#fieldViews(false);
    const money = this.#money ? { money: this.#money } : {};
    if (!live.size) return this.#money ? Object.freeze({ ...this.#via, ...money }) : this.#via;
    const held = this.#via.fields;
    const fields = { ...Object.fromEntries([...live].filter(([f]) => !(held && held[f]))), ...(held || {}) };
    return Object.freeze({ projection: PROJECTION_RELATION, fields: Object.freeze(fields), ...money });
  }

  /** R72 (N584; K1609): the relations every compile this module runs names (`query-language` R26's `fields`, each
   *  `{table, key, col}`, with the projection and money's words beside them), as a run compiles with them at this
   *  moment, frozen, so `answers`' saved-form check (its R15) compiles a form against the T33 fields a run reads.
   *  Synchronous; writes nothing but the views R68 already keeps; never throws: a read that fails answers the relations
   *  R61–R62 name.
   *  @returns {Relations} */
  relations() {
    try { return this.#relations(); } catch { return this.#via; }
  }

  /** R68, R69: every compile this module runs: the relations, and the governing zone (`query-language` R27). A caller
   *  that checks a form first (R70) hands the zone and relations it checked with, so the check and the run are one.
   *  @param {SearchArgs | CompileArgs} input @param {ZoneRead | string | null} [zone] @param {Relations} [relations] @returns {Plan} */
  #compile(input, zone = this.zone(), relations = this.relations()) {
    /* query-language reads `facets` false as absent (only a non-empty list is not `DEFAULT_FACETS`); false is this module's own "runs none". */
    return compile({ ...input, facets: input.facets || null, zone }, relations);
  }

  /* ---- sight ---- */

  /** Whether `viewer` may see bundle `id` (membership R43), memoised per call site. A machine credential sees every
   *  bundle; an absent or unrecognised stamp sees none (fail closed); a member is asked of `inSight`.
   *  @param {Viewer} viewer @returns {(id: unknown) => boolean} */
  sight(viewer) {
    const gate = viewerPredicate(viewer);
    if (gate.scope === "member") return (id) => !!id;
    if (gate.scope === "DENY") return () => false;
    /** @type {Map<unknown, boolean>} */
    const memo = new Map([]);
    return (id) => {
      if (!id) return false;
      if (!memo.has(id)) memo.set(id, this.membership.inSight(id, viewer));
      return memo.get(id) ?? false;
    };
  }

  /* ---- the projection and the text index (R1–R5) ---- */

  /** R2, R53: this instance's projection of a bundle.md, with the registered action facts.
   *  @param {unknown} bundleMdText @param {number} [nowMs] @returns {Projection} */
  projectionOf(bundleMdText, nowMs = this.nowMs()) {
    return projectionOf(bundleMdText, nowMs, this.#actionFacts ? this.#actionFacts.fn : null);
  }

  /* Write the projection for one bundle, into its own row of `bundle_projection` (R61). Called inside promote's
     transaction, so the projection can never be a revision behind the document. The text-index key is not written
     here (`#ftsIdFor`). */
  /** @param {string} bundleId @param {unknown} bundleMdText @returns {Projection} */
  #writeProjection(bundleId, bundleMdText) {
    const p = this.projectionOf(bundleMdText, this.nowMs());
    this.#sql.exec(`INSERT INTO ${PROJECTION_TABLE} (bundle_id, ${PROJECTION_COLS.join(", ")})
                    VALUES (?, ${PROJECTION_COLS.map(() => "?").join(", ")})
                    ON CONFLICT(bundle_id) DO UPDATE SET ${PROJECTION_COLS.map((c) => `${c}=excluded.${c}`).join(", ")}`,
      bundleId, ...PROJECTION_COLS.map((c) => p[c]));
    return p;
  }

  /* The integer the text index is keyed on. Allocated once per bundle and never reassigned while the bundle exists, so
     a revision replaces its own index row rather than orphaning one. MAX+1 rather than a sequence because it is
     allocated inside promote's transaction, and a Durable Object runs one transaction at a time. The MAX is taken over
     the index's own rows too, so a new key never lands on an orphan (R17) and overwrites the evidence of one. */
  /** @param {string} bundleId @returns {SqlValue} */
  #ftsIdFor(bundleId) {
    const cur = this.#one(`SELECT fts_id FROM ${PROJECTION_TABLE} WHERE bundle_id=?`, bundleId);
    if (cur && cur.fts_id !== null && cur.fts_id !== undefined) return cur.fts_id;
    /* Each aggregate is an integer (this module's own `fts_id` and the index's rowids). */
    const next = Math.max(Number(this.#agg(`SELECT COALESCE(MAX(fts_id), 0) AS m FROM ${PROJECTION_TABLE}`).m || 0),
                          Number(this.#agg(`SELECT COALESCE(MAX(rowid), 0) AS m FROM bundles_fts`).m || 0)) + 1;
    this.#sql.exec(`INSERT INTO ${PROJECTION_TABLE} (bundle_id, fts_id) VALUES (?, ?)
                    ON CONFLICT(bundle_id) DO UPDATE SET fts_id=excluded.fts_id`, bundleId, next);
    return next;
  }

  /* Delete-then-insert rather than an FTS5 UPDATE, because a revision can change which files exist and an in-place
     update of a virtual table row is the shape that leaves stale terms behind. */
  /** @param {string} bundleId @param {readonly PromotedFile[]} files @returns {{fts_id: SqlValue, chars: number}} */
  #writeText(bundleId, files) {
    const fid = this.#ftsIdFor(bundleId);
    const t = textColumns(textOf(bundleId, files));
    this.#sql.exec(`DELETE FROM bundles_fts WHERE rowid=?`, fid);
    this.#sql.exec(
      `INSERT INTO bundles_fts (rowid, ${FTS_COLUMNS.join(", ")}, bundle_id) VALUES (?, ${FTS_COLUMNS.map(() => "?").join(", ")}, ?)`,
      fid, ...FTS_COLUMNS.map((c) => t.get(c)), bundleId);
    return { fts_id: fid, chars: FTS_COLUMNS.reduce((n, c) => n + (t.get(c) ?? "").length, 0) };
  }

  /* A bundle's live files (record-core's `files` read contract, its R37). */
  /** @param {SqlValue | undefined} bundleId @returns {PromotedFile[]} */
  #filesOf(bundleId) {
    /* record-core's `files.path` is text, never null (its R37). */
    return this.#rows(`SELECT path, content FROM files WHERE bundle_id=?`, bundleId)
      .map(/** @returns {PromotedFile} */ (r) => ({ path: String(r.path), text: r.content }));
  }

  /** R3: re-derive the projection and the text index for rows that lack one, at most `limit` (clamped 1–5,000, 500 by
   *  default) per call. A row is stale if it has no projection or no text index, which covers a row written before
   *  either existed and a row whose index was cleared for repair. Idempotent. REC-57: `limit` is CLAMPED HERE RATHER
   *  THAN TRUSTED, and the answer publishes the bound it applied; `remaining` is this backfill's honest "run me
   *  again".
   *  @param {{limit?: unknown}} [options]
   *  @returns {{reprojected: number, reindexed: number, limit: number, remaining: SqlValue | undefined}} */
  reproject({ limit = 500 } = {}) {
    const cap = Math.max(1, Math.min(Math.floor(Number(limit) || 500), 5000));
    /* A bundle with no projection row at all is stale on both counts. */
    const STALE = `FROM bundles b LEFT JOIN ${PROJECTION_TABLE} p ON p.bundle_id = b.bundle_id
                   WHERE p.fm_json IS NULL OR p.fts_id IS NULL`;
    const stale = this.#rows(
      `SELECT b.bundle_id, p.fm_json IS NULL AS need_proj, p.fts_id IS NULL AS need_text ${STALE}
        ORDER BY b.bundle_id LIMIT ?`, cap);
    let n = 0, t = 0;
    for (const r of stale) {
      /* record-core's `bundles.bundle_id` is text, never null. */
      const id = String(r.bundle_id);
      const files = this.#filesOf(r.bundle_id);
      const md = files.find((f) => f.path === "bundle.md");
      if (!md || md.text === null) continue;
      if (r.need_proj) { this.#writeProjection(id, md.text); this.#writeTerms(id, files); n++; }
      if (r.need_text) { this.#writeText(id, files); t++; }
    }
    return { reprojected: n, reindexed: t, limit: cap,
             remaining: this.#agg(`SELECT count(*) c ${STALE}`).c };
  }

  /* ---- R71: the derived tables' rebuilds (record-core R77) ----
   *
   * Each answers the rows its table should hold for `scope` (null: every bundle; `{bundle_id}`: one), from the stored
   * files alone, as R3's `reproject` derives them, so record-core's `rebuildAndCompare` holds them equal to what the
   * promotion wrote. The text-index key is an allocation, not a derivation (R1: allocated once, never reassigned), so
   * the projection's `fts_id` is the one held and the index's rows are the bundles that hold one, each under its key
   * (`rowid`, which a rebuild keeps and the comparison does not read); a bundle with no key yet is `reproject`'s. */
  /** @param {unknown} scope @returns {Row[]} */
  #rebuildScope(scope) {
    const id = isFields(scope) ? scope.bundle_id : null;
    return this.#rows(`SELECT b.bundle_id, p.fts_id FROM bundles b LEFT JOIN ${PROJECTION_TABLE} p ON p.bundle_id = b.bundle_id
                        ${id != null ? "WHERE b.bundle_id = ?" : ""} ORDER BY b.bundle_id`, ...(id != null ? [id] : []));
  }

  /** R71: the projection rows `scope` should hold (null: every bundle; `{bundle_id}`: one).
   *  @param {unknown} [scope] @returns {{[column: string]: SqlValue | undefined}[]} */
  rebuildProjection(scope = null) {
    /** @type {{[column: string]: SqlValue | undefined}[]} */
    const out = [];
    for (const r of this.#rebuildScope(scope)) {
      const md = this.#filesOf(r.bundle_id).find((f) => f.path === "bundle.md");
      if (!md || md.text === null) continue;
      const p = this.projectionOf(md.text, this.nowMs());
      /** @type {{[column: string]: SqlValue | undefined}} */ const row = { bundle_id: r.bundle_id };
      for (const c of PROJECTION_COLS) row[c] = p[c];
      row.fts_id = r.fts_id ?? null; out.push(row);
    }
    return out;
  }

  /** R71: the text-index rows `scope` should hold, each under its key.
   *  @param {unknown} [scope] @returns {{[column: string]: SqlValue | undefined}[]} */
  rebuildText(scope = null) {
    /** @type {{[column: string]: SqlValue | undefined}[]} */
    const out = [];
    for (const r of this.#rebuildScope(scope)) {
      if (r.fts_id === null || r.fts_id === undefined) continue;
      const t = textColumns(textOf(r.bundle_id, this.#filesOf(r.bundle_id)));
      /** @type {{[column: string]: SqlValue | undefined}} */ const row = { rowid: r.fts_id };
      for (const c of FTS_COLUMNS) row[c] = t.get(c);
      row.bundle_id = r.bundle_id; out.push(row);
    }
    return out;
  }

  /** R71: the `bundle_terms` rows `scope` should hold.
   *  @param {unknown} [scope] @returns {TermRow[]} */
  rebuildTerms(scope = null) {
    /** @type {TermRow[]} */
    const out = [];
    for (const r of this.#rebuildScope(scope)) out.push(...this.#termRowsOf(String(r.bundle_id), this.#filesOf(r.bundle_id)));
    return out;
  }

  /** R4: EXPLAIN QUERY PLAN for representative filters, so a test can assert the index is USED rather than trusting
   *  that creating it was enough. A test seam.
   *  @returns {{[column: string]: (SqlValue | undefined)[]}} */
  projectionPlan() {
    /** @type {{[column: string]: (SqlValue | undefined)[]}} */
    const out = {};
    for (const c of ["source_status", "produced_mode", "schema_id", "reeval_flag"])
      out[c] = this.#rows(`EXPLAIN QUERY PLAN SELECT bundle_id FROM ${PROJECTION_TABLE} WHERE ${c} = ?`, "x")
        .map((r) => r.detail);
    return out;
  }

  /** R4: clear a projection (and by default its index row, since the two are one derived structure with one backfill)
   *  so the backfill path can be exercised against a row that looks like it predates the columns. A test seam.
   *  @param {{bundleId?: string | null, text?: boolean}} [options]
   *  @returns {{ok: true, scope: string, text: boolean}} */
  projectionClear({ bundleId = null, text = true } = {}) {
    const set = PROJECTION_COLS.map((c) => `${c}=NULL`).join(", ");
    if (bundleId) this.#sql.exec(`UPDATE ${PROJECTION_TABLE} SET ${set} WHERE bundle_id=?`, bundleId);
    else this.#sql.exec(`UPDATE ${PROJECTION_TABLE} SET ${set}`);
    /* R68: the projected values go with the projection, and `reproject` writes them back with it. */
    if (bundleId) this.#sql.exec(`DELETE FROM ${TERMS_TABLE} WHERE bundle_id=?`, bundleId);
    else this.#sql.exec(`DELETE FROM ${TERMS_TABLE}`);
    if (text) {
      if (bundleId) {
        const r = this.#one(`SELECT fts_id FROM ${PROJECTION_TABLE} WHERE bundle_id=?`, bundleId);
        if (r && r.fts_id != null) this.#sql.exec(`DELETE FROM bundles_fts WHERE rowid=?`, r.fts_id);
        this.#sql.exec(`UPDATE ${PROJECTION_TABLE} SET fts_id=NULL WHERE bundle_id=?`, bundleId);
      } else {
        this.#sql.exec(`DELETE FROM bundles_fts`);
        this.#sql.exec(`UPDATE ${PROJECTION_TABLE} SET fts_id=NULL`);
      }
    }
    return { ok: true, scope: bundleId || "ALL", text };
  }

  /** R5: the projected metadata for one bundle, or a json_extract query over the per-schema tail.
   *
   *  REC-25 / F-8: the D-15 viewer gate. FAIL CLOSED — an absent or unrecognised viewer compiles to the deny predicate,
   *  so a caller that reaches this read without a server-stamped identity sees nothing. An invisible bundle answers
   *  EXACTLY as an absent one (null), because "hidden" said out loud is half the leak.
   *
   *  The single-bundle answer carries the registered decorations (an action's derived clock, an inquiry's no-project
   *  conclusion and surfacing); the corpus arms are the capped retrieval filter over cached columns and carry none.
   *  @param {ProjectionArgs} [args]
   *  @returns {ReturnOfProjection} */
  projection({ bundleId = null, jsonPath = null, jsonEquals = null, limit = null, after = null,
               viewer = null, nowMs = null } = {}) {
    const cols = ["b.bundle_id", "b.object_type", "b.group_id", "b.title", "b.current_state",
                  "b.prior_state", "b.created", "b.last_updated", "b.criticality",
                  "b.bundle_sha", ...PROJECTION_COLS.map((c) => "bp." + c)].join(", ");
    /* R61: the bundle's own row, and its projection beside it (null columns for a bundle not yet projected). */
    const FROM = `bundles b LEFT JOIN ${PROJECTION_TABLE} bp ON bp.bundle_id = b.bundle_id`;
    const gate = viewerPredicate(viewer);
    if (bundleId) {
      const row = this.#one(`SELECT ${cols} FROM ${FROM} WHERE b.bundle_id=? AND (${gate.sql})`, bundleId, ...gate.args);
      if (!row || !this.#decorations.length) return row;
      /** @type {unknown[]} */
      const parts = [];
      for (const d of this.#decorations) {
        /** @type {unknown} */
        let v = null;
        try { v = d.fn(row, { viewer, nowMs }); } catch { v = null; }
        parts.push(v);
      }
      /** @param {readonly unknown[]} vals @returns {OutRow} */
      const merge = (vals) => vals.reduce(/** @param {OutRow} acc @returns {OutRow} */ (acc, v) => (isDecoration(v) ? { ...acc, ...v } : acc), { ...row });
      return parts.some(isThenable)
        ? Promise.all(parts.map((v) => Promise.resolve(v).catch(() => null))).then(merge)
        : merge(parts);
    }
    /* IC-24 / REC-59: THE TWO CORPUS ARMS, IN op=list's PAGED ENVELOPE `{ bundles, limit, cursor, total }`, rather than
       a twelfth spelling of "there is more". THE CAP IS UNCONDITIONAL. */
    const asked = Number(limit);
    const cap = Number.isFinite(asked) && asked > 0 ? Math.min(PROJECTION_LIMIT_MAX, Math.floor(asked)) : PROJECTION_LIMIT_DEFAULT;
    const filtered = jsonPath !== null && jsonEquals !== null;
    /* ONE predicate, built once and reused for the page and the count. The CURSOR is deliberately NOT in the count:
       `total` answers "how many are there", not "how many are left". */
    const base = [`(${gate.sql})`];
    /** @type {unknown[]} */
    const baseArgs = [...gate.args];
    if (filtered) { base.unshift(`json_extract(bp.fm_json, ?) = ?`); baseArgs.unshift(jsonPath, jsonEquals); }
    const pageWhere = after ? [...base, `b.bundle_id > ?`] : base;
    const pageArgs = after ? [...baseArgs, after] : baseArgs;
    const bundles = this.#rows(
      `SELECT ${cols} FROM ${FROM} WHERE ${pageWhere.join(" AND ")} ORDER BY b.bundle_id LIMIT ?`, ...pageArgs, cap);
    return {
      bundles,
      limit: cap,          // the bound ACTUALLY APPLIED after clamping (REC-57)
      cursor: bundles.length === cap ? lastOf(bundles).bundle_id : null,
      /* COUNTS WHAT THIS VIEWER MAY SEE, through the same gate predicate: a total over rows the caller cannot read
         would say "something is hidden", which is half the leak (D-15). */
      total: this.#agg(`SELECT COUNT(*) AS n FROM ${FROM} WHERE ${base.join(" AND ")}`, ...baseArgs).n,
    };
  }

  /* ---- S-10 step 3: the retrieval surface (R6–R16, R28) ----
   *
   * The store builds no SQL. Every statement comes from compile(), and this method refuses to execute one that does not
   * carry the viewer gate, so a query path that skipped D-15's single compilation point fails loudly instead of quietly
   * returning more than the viewer may see (R28). */
  /** R28: runs one compiled statement, refusing (a throw) one that lacks the viewer's gate, and counts it in `tally`.
   *  @param {Statement | null | undefined} stmt @param {Tally} tally @returns {Row[]}
   *  @throws {Error} REFUSED when the statement carries no gate */
  runQuery(stmt, tally) {
    if (!stmt || typeof stmt.sql !== "string" || !stmt.sql.includes(GATE_MARK)) refuseUngated();
    tally.applied++;
    return this.#rows(stmt.sql, ...stmt.args);
  }

  /* R87: `input.scope`, a key of `BROWSE_SCOPES`, as the ids `retrieval-browse`'s `scopeMembers` names for the viewer (its
     R13: bundles the viewer's gate passes, at most 5,000), intersected with any `ids` the caller gave. `null` scope: the
     input as it is. An unknown key is refused SCOPE_UNKNOWN naming `scopes`. The compile gates the same ids again (R28). */
  /** @param {SearchArgs} input @returns {Scoped} */
  #scoped(input) {
    const asked = input.scope;
    if (asked === undefined || asked === null || asked === "") return { key: null, input };
    const key = String(asked);
    if (!SCOPE_KEYS.includes(key))
      return { refusal: { ok: false, reason: "SCOPE_UNKNOWN", code: "SCOPE_UNKNOWN", scopes: [...SCOPE_KEYS],
                          detail: localize("retrieval.index.no_scope_called_stringify_the", "no scope called {stringify}; the scopes are {SCOPE_KEYS}", { stringify: String(JSON.stringify(key.slice(0, 40))), SCOPE_KEYS: String(SCOPE_KEYS.join(", ")) }) } };
    const held = this.browseModule.scopeMembers({ scope: key, viewer: input.viewer ?? null });
    const found = held && held.ok === true ? held : null;   /* a refusal carries no ids, truncation or marks' why */
    /** @type {string[]} */
    let ids = found && Array.isArray(found.ids) ? found.ids : [];
    if (Array.isArray(input.ids) && input.ids.length) { const given = new Set(input.ids); ids = ids.filter((id) => given.has(id)); }
    return { key, truncated: !!(found && found.truncated),
             undetermined: found && found.undetermined && typeof found.undetermined.why === "string" ? found.undetermined.why : null,
             input: { ...input, ids: ids.length ? ids : [...SCOPE_NONE] } };
  }

  /* R87: what the answer says of the scope applied: the key (or null), `scope_truncated` only when the scope held more ids
     than the bound, and `scope_undetermined` (why) when its marks could not be read, so an empty answer is not read as a
     fact about the record. */
  /** @param {ScopedInput} sc @returns {ScopeSaid} */
  #scopeSaid(sc) {
    /** @type {ScopeSaid} */ const said = { scope: sc.key };
    if (sc.truncated) said.scope_truncated = true;
    if (sc.undetermined) said.scope_undetermined = sc.undetermined;
    return said;
  }

  /* R92: the documents the rows name, `{bundle_id, title}` by id, and for `withConclusion` the frontmatter's conclusion
     too. The rows came through the viewer's gate (R28), so the ids read here are ones the viewer may see. */
  /** @param {readonly unknown[]} ids @param {boolean} withConclusion
   *  @returns {Map<unknown, {title: SqlValue, conclusion: string | null}>} */
  #documentsOf(ids, withConclusion) {
    /** @type {Map<unknown, {title: SqlValue, conclusion: string | null}>} */
    const out = new Map([]);
    const uniq = [...new Set(ids.flatMap((i) => (typeof i === "string" && i ? [i] : [])))];
    for (let i = 0; i < uniq.length; i += SELECTION_ID_CHUNK) {   /* R98: within the plane's 100-variable bound (D-36) */
      const part = uniq.slice(i, i + SELECTION_ID_CHUNK), marks = part.map(() => "?").join(",");
      const sel = withConclusion ? ", bp.fm_json AS fm" : "", join = withConclusion
        ? ` LEFT JOIN ${PROJECTION_TABLE} bp ON bp.bundle_id = b.bundle_id` : "";
      for (const r of this.#rows(`SELECT b.bundle_id, b.title${sel} FROM bundles b${join} WHERE b.bundle_id IN (${marks})`, ...part)) {
        let conclusion = null;
        if (withConclusion && r.fm) { try { /** @type {unknown} */ const parsed = JSON.parse(String(r.fm)); const c = conclusionOf(parsed); conclusion = typeof c === "string" && c.trim() ? c.trim() : null; } catch { conclusion = null; } }
        out.set(r.bundle_id, { title: r.title ?? null, conclusion });
      }
    }
    return out;
  }

  /* R92: a question's excerpt, cut from "title, conclusion" (never `bundle.md`, which holds its markdown, ids and
     hashes) around the first of the query's terms it holds, `snip` words long, the matches in `MARK_OPEN`/`MARK_CLOSE` and the cuts in `…`
     as R6's snippet has them; with no term in those words, their start. */
  /** @param {SqlValue | undefined} title @param {string | null} conclusion @param {readonly string[] | null | undefined} terms
   *  @param {unknown} snip @returns {string | null} */
  static #questionExcerpt(title, conclusion, terms, snip) {
    const words = [title, conclusion].filter((t) => typeof t === "string" && t.trim()).join(" ").split(/\s+/).filter(Boolean);
    if (!words.length) return null;
    const needles = (terms || []).map((t) => String(t).toLowerCase().replace(/\*$/, "").replace(/^"|"$/g, "").trim())
      .flatMap((t) => t.split(/\s+/)).filter((t) => /[\p{L}\p{N}]/u.test(t));
    const at = words.findIndex((w) => needles.some((n) => w.toLowerCase().includes(n)));
    const n = Math.min(64, Math.max(4, Math.floor(Number(snip)) || 12));
    const from = at < 0 ? 0 : Math.max(0, Math.min(at - Math.floor(n / 2), words.length - n));
    const part = words.slice(from, from + n).map((w) => {
      const low = w.toLowerCase(), hit = needles.find((x) => low.includes(x));
      if (!hit) return w;
      const i = low.indexOf(hit);
      return w.slice(0, i) + MARK_OPEN + w.slice(i, i + hit.length) + MARK_CLOSE + w.slice(i + hit.length);
    });
    return (from > 0 ? "\u2026 " : "") + part.join(" ") + (from + n < words.length ? " \u2026" : "");
  }

  /* R92: each hit names its document (`document {bundle_id, title}`), and a question's text excerpt is built from its
     title and conclusion. R95, R96: each hit also names the part it was found in (`kind`, null where undetermined) and
     where (`capture_sha`, `extent_kind`, `extent`, `ref`), all null for a hit that is not a passage's. Added before R78's
     decorations, which therefore cannot replace any of it. */
  /** @param {Row[]} hits @param {Plan} plan @param {SearchArgs} input @returns {OutRow[]} */
  #namedHits(hits, plan, input) {
    if (!hits.length) return [];
    const asks = hits.some((h) => normalizeType(h.object_type) === "inquiry" && h.snippet_from === "text" && h.snippet != null);
    const docs = this.#documentsOf(hits.map((h) => h.bundle_id), asks);
    /* R95, R96 (`query-language` R34): the unit a passage snippet came from, read by the `rowid` the hit names. */
    const units = unitsByRowid((q, ...a) => this.#rows(q, ...a),
      hits.filter((h) => h.snippet_from === "passage").map((h) => h.snippet_unit));
    return hits.map((h) => {
      const d = docs.get(h.bundle_id) || { title: h.title ?? null, conclusion: null };
      const u = h.snippet_from === "passage" ? units.get(h.snippet_unit) : null;
      /** @type {{[key: string]: Cell}} */
      const out = { ...h, .../** @type {OutRow} */ ({ document: { bundle_id: h.bundle_id, title: d.title },
                    kind: u ? u.kind : null, capture_sha: u ? u.capture_sha : null,
                    extent_kind: u ? u.extent_kind : null, extent: u ? u.extent : null, ref: u ? u.ref : null }) };
      if (normalizeType(h.object_type) === "inquiry" && h.snippet_from === "text" && h.snippet != null)
        out.snippet = Retrieval.#questionExcerpt(d.title, d.conclusion, plan.terms, input.snippetChars) ?? h.snippet;
      return out;
    });
  }

  /** R6–R9, R78, R87: `op=search`. Synchronous: a page's decorations (R78) answer synchronously too.
   *  @param {SearchArgs} [given] @returns {SearchAnswer | ScopeUnknown | RoutesCrossed} */
  search(given = {}) {
    const sc = this.#scoped(given);
    if ("refusal" in sc) return sc.refusal;
    const input = sc.input;
    const mode = input.mode === "ids" ? "ids" : input.mode === "count" ? "count" : "page";
    const plan = this.#compile(input);
    if (routesCrossed(plan.ast)) return crossedRefusal();
    const tally = { applied: 0 };
    const total = this.runQuery(plan.statements.count(), tally)[0]?.n ?? 0;
    /** @type {SearchAnswer} */
    const out = {
      query: { q: String(input.q ?? ""), terms: plan.terms, match: plan.match,
               sort: plan.sort, warnings: plan.warnings, mode, ...this.#scopeSaid(sc) },
      /* The gate is reported, not assumed. `scope` is DENY when the caller presented no recognisable viewer, which is
         the fail-closed answer, and `applied` counts the statements that carried the gate. */
      gate: { scope: plan.gate, applied: 0 },
      total, limit: plan.limit, offset: plan.offset,
    };
    if (mode === "page") {
      /* R78: the registered decorations add keys to the page's hits, and to nothing else in the answer. */
      out.hits = this.#decorateHits(this.#namedHits(this.runQuery(plan.statements.page(), tally), plan, input), input.viewer ?? null);
    } else if (mode === "ids") {
      /* Select-all: every id in the set, ordered identically to the page so the set an operator selected is the set
         they were looking at. */
      const ids = this.runQuery(plan.statements.ids(), tally).map((r) => r.bundle_id);
      out.ids = ids;
      out.truncated = ids.length >= IDS_MAX;
    }
    const facetsRan = input.facets !== false && mode !== "count";
    if (facetsRan) out.facets = this.#facetCounts(plan, tally, input.facetMode);
    /* REC-108 / D-379 (R8): WHAT THIS ANSWER READ FROM A CACHE, SAID IN THE ANSWER, for the routes this answer actually
       EXECUTED — a facet route only when facets ran, a sort route only when rows were ordered. */
    out.cached = cachedNotes(plan.cached, { facets: facetsRan, ordered: mode !== "count" });
    /* R9: the affordance that makes AND safe. A bare conjunction that returns zero is re-run as OR and the wider count
       is offered. It costs one extra query only in the case that already returned nothing. */
    out.widen = null;
    if (total === 0 && plan.widenable && !holdsNot(plan.ast) && input.widen !== false) {
      const or = this.#compile({ ...input, implicitOp: "or" });
      /* R88: the OR reading is never offered across routes, since it would count what the query was refused for. */
      const n = routesCrossed(or.ast) ? 0 : this.runQuery(or.statements.count(), tally)[0]?.n ?? 0;
      if (Number(n) > 0) out.widen = { interpretation: "OR", total: n, q: String(input.q ?? ""),
                               detail: localize("retrieval.index.no_record_matches_all", "no record matches all of these terms; this many match any of them") };
    }
    out.gate.applied = tally.applied;
    return out;
  }

  /** R7: facet counts, `scan` (one statement, tallied here) or `groupby` (SQLite aggregates). NULL is absence, not a
   *  value, and both forms exclude it; both order by count descending then value ascending. */
  /** @param {Plan} plan @param {Tally} tally @param {unknown} mode @returns {Facets} */
  #facetCounts(plan, tally, mode) {
    const use = mode === "groupby" || mode === "scan" ? mode : FACET_MODE_DEFAULT;
    /** @type {Facets} */
    const out = {};
    for (const f of plan.facetFields) out[f] = [];
    if (!plan.facetFields.length) return out;
    if (use === "groupby") {
      for (const stmt of plan.statements.facets())
        for (const r of this.runQuery(stmt, tally)) (out[String(r.field)] ||= []).push({ value: r.value, n: r.n });
      return out;
    }
    const stmt = plan.statements.facetScan();
    if (!stmt) return out;
    const rows = this.runQuery(stmt, tally);
    const cols = plan.facetCols;
    /** @type {Map<FacetValue, number>[]} */
    const tallies = plan.facetFields.map(() => new Map([]));
    for (const row of rows) {
      for (const [i, col] of cols.entries()) {
        const v = row[col];
        if (v === null || v === undefined) continue;
        const m = tallies[i];
        if (m === undefined) throw new TypeError("Cannot read properties of undefined (reading 'set')");
        m.set(v, (m.get(v) || 0) + 1);
      }
    }
    plan.facetFields.forEach((name, i) => {
      out[name] = [...(tallies[i] ?? new Map([])).entries()]
        .map(([value, n]) => ({ value, n }))
        .sort((a, b) => b.n - a.n || (a.value < b.value ? -1 : a.value > b.value ? 1 : 0));
    });
    return out;
  }

  /** PL-9 / D-222 OPTION C — THE MEANING-GRAIN READ (R10–R15, R54). THE ARM CHOOSES THE SET, THIS RETURNS THE GRAIN:
   *  `q` is PL-8's language verbatim, and `compile()` returns the meaning statement shape; `runQuery` executes it and
   *  THROWS if it arrives without the gate. `total` IS COUNTED THROUGH THE SAME JOINS AND THE SAME PREDICATE as the
   *  rows, which is what makes hidden identical to absent here, and NOTHING publishes how many rows the gate removed
   *  (REC-36). THE REFUSALS ARE DEC-49's SHAPE, from this module's own rows (C-23.1, C-23.2).
   *  @param {SearchArgs} [given] @returns {MeaningAnswer | MeaningRefused | ScopeUnknown | RoutesCrossed} */
  meaningRows(given = {}) {
    const known = Object.keys(MEANING);
    /** @param {"MEANING_ROWS_NO_ARM" | "MEANING_ROWS_UNKNOWN_ARM"} key @param {string} detail @returns {MeaningRefused} */
    const refuse = (key, detail) => {
      const row = MEANING_READ_CHECKS[key];
      return { ok: false, reason: key, check: row.check, translation: row.translation, detail };
    };
    const sc = this.#scoped(given);
    if ("refusal" in sc) return sc.refusal;
    const input = sc.input;
    const asked = input.rows == null ? "" : String(input.rows).trim().toLowerCase();
    if (!asked)
      return refuse("MEANING_ROWS_NO_ARM",
        localize("retrieval.index.op_meaningrows_answers_at_meaning", "op=meaningrows answers at MEANING grain and must be told which: rows={known}. Each reads a different table and answers a different question, so there is no default that would not be answering something you did not ask.", { known: String(known.join("|")) }));
    if (!known.includes(asked))
      return refuse("MEANING_ROWS_UNKNOWN_ARM",
        localize("retrieval.index.no_meaning_of_the_kind", "no meaning of the kind {stringify} is held. The kinds that are: {map}", { stringify: String(JSON.stringify(asked)), map: String(known.map((k) => `${k} (${MEANING[k]?.rowGrain})`).join("; ")) }));
    /** @type {CompileArgs} */
    const compileArgs = {
      q: String(input.q ?? ""), viewer: input.viewer ?? null,
      ids: Array.isArray(input.ids) && input.ids.length ? input.ids : null,
      rows: asked, rowLimit: input.limit, rowOffset: input.offset,
      /* R79: the caller's snippet length (query-language R12 clamps it to 4-64); none leaves R12's default. */
      snippetChars: Number(input.snippetChars) || undefined,
    };
    const plan = this.#compile(compileArgs);
    if (routesCrossed(plan.ast)) return crossedRefusal();
    const tally = { applied: 0 };
    /* The count FIRST, so a statement that somehow lost the gate throws before any row is assembled. */
    const total = this.runQuery(plan.statements.meaning({ mode: "count" }), tally)[0]?.n ?? 0;
    /* A meaning-grain compile always plans the meaning arm (`rows` names one of `MEANING`'s). */
    const meaning = plan.meaning;
    if (meaning === null) throw new TypeError("Cannot read properties of null (reading 'arm')");
    const rows = this.#namedRows(meaning.arm, this.#legEarnedCapture(meaning.arm, this.runQuery(plan.statements.meaning(), tally)));
    /* REC-90 — THE FOUR-LEVEL STATEMENT (R13), on the same gate and the same scope. */
    /** @type {Row} */
    const lv = this.runQuery(plan.statements.meaning({ mode: "levels" }), tally)[0] || {};
    /* REC-92 (R14) — THE CONTENT-AXIS TALLY, ONLY for an arm that searches the text index. */
    const axis = meaning.fts ? this.#contentAxisTally(plan, tally) : null;
    const obs = this.observation;
    /* R9 at meaning grain: a conjunction that finds no rows is re-run as OR and the wider count offered, as `search` does. */
    /** @type {Widen | null} */
    let widen = null;
    if (total === 0 && plan.widenable && !holdsNot(plan.ast) && input.widen !== false) {
      const or = this.#compile({ ...compileArgs, implicitOp: "or" });
      const n = routesCrossed(or.ast) ? 0 : this.runQuery(or.statements.meaning({ mode: "count" }), tally)[0]?.n ?? 0;
      if (Number(n) > 0) widen = { interpretation: "OR", total: n, q: String(input.q ?? ""),
                           detail: localize("retrieval.index.no_record_matches_all", "no record matches all of these terms; this many match any of them") };
    }
    return {
      ok: true,
      /* The GRAIN travels with the answer, in words: an inquiry resting on four legs is FOUR rows here and ONE row
         through op=search, and both are right. */
      arm: meaning.arm, table: meaning.table,
      grain: meaning.grain, identity: meaning.identity,
      query: { q: String(input.q ?? ""), warnings: plan.warnings, meaningArms: plan.meaningArms, ...this.#scopeSaid(sc) },
      gate: { scope: plan.gate, applied: tally.applied },
      /* REC-108 / D-379: only the FILTER route can run at this grain. */
      cached: cachedNotes(plan.cached, { facets: false, ordered: false }),
      rows, count: rows.length,
      limit: meaning.limit, offset: meaning.offset, total, widen,
      ...this.#withExistenceOnly(meaningLevels(meaning.level, Number(lv.documents || 0), Number(lv.documents_with_rows || 0), Number(total),
                       { arm: meaning.arm, matched: meaning.matched, axis,
                         vocab: obs ? { states: obs.vocabulary.CONTENT_AXIS_STATES,
                                        undetermined: obs.vocabulary.CONTENT_AXIS_UNDETERMINED } : null }), input.viewer ?? null),
    };
  }

  /* R92: a passage row names the document holding its unit, `document {bundle_id, title}`. R95: and the part's `kind`, read
     by the unit's address (null where the unit was stored before the kind: undetermined, never `body`). */
  /** @param {string} arm @param {OutRow[]} rows @returns {OutRow[]} */
  #namedRows(arm, rows) {
    if (arm !== "passage" || !Array.isArray(rows) || !rows.length) return rows;
    const docs = this.#documentsOf(rows.map((r) => r && r.bundle_id), false);
    const kinds = kindsOf((q, ...a) => this.#rows(q, ...a), rows.flatMap((r) => (r && r.capture_sha != null ? [unitOf(r)] : [])));
    return rows.map((r) => (r ? { ...r, ...(docs.has(r.bundle_id) ? /** @type {OutRow} */ ({ document: { bundle_id: r.bundle_id, title: docs.get(r.bundle_id)?.title } }) : /** @type {OutRow} */ ({})),
                                  .../** @type {OutRow} */ ({ kind: kinds.get(unitKey(unitOf(r))) ?? null }) } : r));
  }

  /* R89: R13's `scope` also names the projects the viewer's sight of is existence only (`membership` R44), each
     `{project, name}` as R77 gives them (never its `owners`), and their count: the projects, never a count of the
     documents in them, and never a project the viewer has no sight of at all (R29's exception). */
  /** @param {MeaningLevels} levels @param {Viewer} viewer @returns {MeaningLevels} */
  #withExistenceOnly(levels, viewer) {
    /** @type {{project: string, name: string | null}[]} */
    const seen = [];
    try {
      if (typeof this.membership.existenceAct === "function")
        for (const { bundle_id: held } of this.#rows(`SELECT bundle_id FROM bundles WHERE object_type = 'project' ORDER BY bundle_id`)) {
          /* record-core's `bundles.bundle_id` is text, never null. */
          const id = String(held);
          const act = this.membership.existenceAct(id, viewer);
          if (act && act.project === id) seen.push({ project: act.project, name: act.name ?? null });
        }
    } catch { seen.splice(0); }
    /** @type {LevelsScope} */
    const scope = { ...levels.scope };
    scope.existence_only_projects = seen; scope.existence_only_count = seen.length;
    return { ...levels, scope };
  }

  /** REC-114 / D-383 (R12) — A LEG LISTING'S CAPTURE LETTER, RESOLVED AGAINST WHAT THE RECORD CAN EARN FOR THAT LEG'S
   *  TARGET, WITH THE AUTHORED LETTER BESIDE IT. DEC-4 bounds the capture axis by transcription fidelity, and this is a
   *  reader of that one rule, swept to the ruling already made: this method decides NOTHING about grades — inquiry's
   *  registered resolver does (its R52, over its earned registry, inquiry R13), called ONCE for the whole page. The
   *  three conditions: capture axis only (a connection leg's earned answer is a value the write already pins); a leg
   *  actually carrying a letter (null stays null); and a target that is NOT an inquiry (a capture grade on an INQ- leg
   *  ranges over no document). With no resolver registered every leg passes unchanged (R55). BOTH DERIVED FIELDS ARE
   *  ALWAYS PRESENT, as `rowColumns` publishes them. */
  /** @param {string} arm @param {Row[]} rows @returns {OutRow[]} */
  #legEarnedCapture(arm, rows) {
    if (!Array.isArray(rows)) return rows;
    if (arm !== "leg" || !rows.length) return [...rows];
    /** @param {Row} r */
    const bounded = (r) => !!r && r.grade_axis === "capture" && r.grade != null
      && typeof r.target_id === "string" && !!r.target_id
      && normalizeType(r.target_type) !== "inquiry";
    /* The bounded legs, each with its letter and its target (text, as `bounded` holds it). */
    const legs = rows.flatMap((r) => (bounded(r) && typeof r.target_id === "string" ? [{ grade: r.grade, target_id: r.target_id }] : []));
    /** @type {(LegGrade | null | undefined)[] | null | undefined} */
    let resolved = null;
    if (legs.length && this.#legGrades) {
      try { resolved = this.#legGrades.fn(legs.map((r) => ({ grade: r.grade, target_id: r.target_id }))); }
      catch { resolved = null; }
    }
    let i = 0;
    return rows.map((r) => {
      if (!bounded(r)) return { ...r, grade: r ? r.grade : null, grade_authored: r ? r.grade : null, grade_why: null };
      const res = Array.isArray(resolved) ? resolved[i++] : (i++, null);
      /* No resolver (R55), or one that answers null for a leg whose authored letter stands. */
      if (!res || typeof res !== "object") return { ...r, grade: r.grade, grade_authored: r.grade, grade_why: null };
      return { ...r, grade: res.grade ?? null, grade_authored: r.grade, grade_why: res.why ?? null };
    });
  }

  /** REC-92 / CONTENT-SEARCH-DESIGN.md §4.4 (R14) — THE CONTENT-AXIS TALLY. IT DECIDES NOTHING: observation-log's
   *  `contentAxisFor` is the decision, called once per capture against the raw columns the `axis` statement returned.
   *  Five buckets (the four states and UNDETERMINED); a state this tally does not know is counted UNDETERMINED and never
   *  dropped. K102: the captures with no extraction row are split by the missing-row cause into `never_looked` and
   *  `undetermined` and counted apart (`not_read`), so "nobody has read" is said only of the first.
   *  @param {Plan} plan @param {Tally} tally @returns {AxisTally} */
  #contentAxisTally(plan, tally) {
    const obs = observed(this.observation, "vocabulary");
    const V = obs.vocabulary;
    const raw = this.runQuery(plan.statements.meaning({ mode: "axis" }), tally);
    /* The statement over-fetched by one, so truncation is OBSERVED rather than inferred from equality with the bound. */
    const truncated = raw.length > MEANING_AXIS_CAP;
    const page = truncated ? raw.slice(0, MEANING_AXIS_CAP) : raw;
    /* ONE read of the level's watermark for the whole set: it names no bundle, so it is not a gated read. */
    const firstAt = obs.firstRowAt("content");
    /** @type {{[state: string]: number}} */
    const counts = {};
    for (const k of [...Object.keys(V.CONTENT_AXIS_STATES), V.CONTENT_AXIS_UNDETERMINED]) counts[k] = 0;
    /** @type {NotRead} */
    const notRead = { never_looked: 0, undetermined: 0 };
    for (const r of page) {
      const missing = r.extract_state ? null
        : obs.missingCause({ hasArtifact: !!r.has_reading, registeredAt: r.registered, firstRowAt: firstAt });
      if (!r.extract_state) {
        if (missing === "never_looked") notRead.never_looked += 1; else notRead.undetermined += 1;
      }
      const axis = obs.contentAxisFor({
        observed: r.extract_state || null,
        unitIndex: true,
        unitsComplete: r.index_state == null ? null : r.index_state === "PRESENT",
        indexObserved: r.index_state == null ? null : r.index_state,
        indexReason: r.index_state == null ? null : (r.index_bound || r.index_detail || null),
        reason: r.extract_state ? (r.extract_condition || r.extract_detail || null) : null,
        missingCause: missing,
      });
      if (Object.prototype.hasOwnProperty.call(counts, axis.state)) counts[axis.state] = (counts[axis.state] ?? 0) + 1;
      else counts[V.CONTENT_AXIS_UNDETERMINED] = (counts[V.CONTENT_AXIS_UNDETERMINED] ?? 0) + 1;
    }
    /* R97: the captures in scope whose reading is not whole are counted apart, with how far each had got. */
    const partial = partialReads((q, ...a) => this.#rows(q, ...a), page.map((r) => r.capture_sha),
      typeof observed(this.extraction, "progressOf").progressOf === "function" ? (shas) => this.extraction?.progressOf?.(shas) : null);
    /** @type {{captures_counted: number, truncated: boolean, bound: number, [key: string]: AxisMember}} */
    const head = { captures_counted: page.length, truncated, bound: MEANING_AXIS_CAP };
    /** @type {{not_read: NotRead, partial: number, partial_reads: PartialRead[], partial_truncated: boolean, vocabulary: typeof import("../observation-log/index.mjs").CONTENT_AXIS_STATES, undetermined_value: string, [key: string]: AxisMember}} */
    const tail = {
      not_read: notRead,
      partial: partial.length, partial_reads: partial.slice(0, PARTIAL_LISTED_MAX),
      partial_truncated: partial.length > PARTIAL_LISTED_MAX,
      /* THE VOCABULARY TRAVELS WITH THE TALLY, PL-17's rule. */
      vocabulary: V.CONTENT_AXIS_STATES, undetermined_value: V.CONTENT_AXIS_UNDETERMINED,
    };
    return { ...head, ...counts, ...tail };
  }

  /** R16: the fields the surface knows, so a UI builds its own controls from the plane's vocabulary rather than a copy
   *  of it that drifts; the meaning arms DERIVED from the compiler's registry; and the syntax sentences.
   *  @returns {SearchFields} */
  searchFields() {
    /* R68: a T33 field says whether it is available here, and if so by which route (`read contract` or
       `projected`); every other field is read where it stands and is always available. */
    const live = this.#relations().fields || {};
    const t33 = new Map(FIELD_VIEWS.map((v) => [v.field, v]));
    /** @type {{[field: string]: SearchField}} */
    const fields = {};
    for (const [k, f] of Object.entries(FIELDS))
      if (t33.has(k)) fields[k] = { type: f.type, freeText: !!f.fts, column: f.col, available: !!live[k],
                                    route: this.#via.fields && this.#via.fields[k] ? "registered" : live[k] ? t33.get(k)?.route : null };
      else fields[k] = { type: f.type, freeText: !!f.fts, column: f.col, available: true };
    return {
      fields,
      ftsColumns: FTS_COLUMNS, defaultFacets: DEFAULT_FACETS, idsMax: IDS_MAX,
      /* R87: the scopes a search is narrowed to, `retrieval-browse`'s (its R13), named in no language. */
      scopes: BROWSE_SCOPES.map((s) => ({ key: s.key, kinds: [...s.kinds], only: s.only })),
      meaning: meaningVocabulary(),
      syntax: [
        say("retrieval.syntax.bare_words_ranked"),
        say("retrieval.syntax.quoted_phrase_unit"),
        say("retrieval.syntax.term_prefix_match"),
        say("retrieval.syntax.term_term_exclude"),
        say("retrieval.syntax.parentheses_nest"),
        /* R54 (K105): the proximity operator, stated in the published grammar. */
        say("retrieval.syntax.near_finds_words"),
        say("retrieval.syntax.field_value_filters"),
        localize("retrieval.index.field_compare_range", "field:>value, field:<value, field:a..b compare and range"),
        say("retrieval.syntax.field_asks_field"),
        say("retrieval.syntax.fm_path_fm"),
        say("retrieval.syntax.leg_resolves_concerns"),
        /* REC-90: `content:` searches WHAT HAS BEEN CITED OR MARKED CITABLE, never the text of the documents
           themselves — `passage:` is that question. */
        localize("retrieval.index.content_reaches_layer", "content: reaches the CONTENT layer -- the passages somebody has cited or marked citable: content:pdf-page by extent kind, content:stale for citations made under a transcription the record has replaced, content:machine by who minted it, content:ocr by the chain's last step, content:cap<C by the derivation cap, content:uncited for marked-but-unused passages"),
        localize("retrieval.index.content_searches_citations", "content: does NOT search the text of the documents -- it searches what has been cited or marked citable in them, so an empty answer is a fact about citation and never about what a document says"),
        say("retrieval.syntax.passage_searches_documents"),
        say("retrieval.syntax.content_cap_undetermined"),
        say("retrieval.syntax.content_chain_apply"),
        say("retrieval.syntax.content_cap_apply"),
        localize("retrieval.index.meaning_arm_takes", "a meaning arm takes a bare word (leg:cuts_against), a sub-field (leg:ground=*) or a comparison (resolves:>=B on the bare field, leg:grade>=B or content:cap<C on a named one)"),
        say("retrieval.syntax.leg_asks_record"),
        say("retrieval.syntax.sort_field_sort"),
      ],
    };
  }

  /** R17: the verifier for the claim that the index cannot diverge from the corpus. It re-derives the expected text row
   *  for every visible bundle from the stored files and compares it against what the index holds. Paginated and
   *  resumable by cursor. REC-30: every finding NAMES a bundle, so the page carries the D-15 predicate; `orphans` are
   *  index rows no bundle claims, which name nothing and stay whole. D-464: `indexed` drops the rows a bundle the gate
   *  does NOT pass claims (membership's `hiddenBundles`, its R88: the one spelling of that set) and keeps every orphan,
   *  so parity is `indexed` against `keyed` plus the orphans, over what the caller can see.
   *  @param {{after?: string | null, limit?: unknown, viewer?: Viewer}} [args] @returns {IndexCheck} */
  searchIndexCheck({ after = "", limit = 200, viewer = null } = {}) {
    const cap = Math.max(1, Math.min(1000, Math.floor(Number(limit) || 200)));
    const gate = viewerPredicate(viewer);
    const rows = this.#rows(
      `SELECT b.bundle_id, bp.fts_id FROM bundles b LEFT JOIN ${PROJECTION_TABLE} bp ON bp.bundle_id = b.bundle_id
        WHERE b.bundle_id > ? AND (${gate.sql}) ORDER BY b.bundle_id LIMIT ?`,
      after ?? "", ...gate.args, cap);
    /** @type {IndexFinding[]} */
    const findings = [];
    for (const r of rows) {
      if (r.fts_id === null || r.fts_id === undefined) {
        findings.push({ bundleId: r.bundle_id, finding: "NO_FTS_ID", detail: localize("retrieval.index.record_no_text_index_key", "the record has no text index key") });
        continue;
      }
      const have = this.#one(`SELECT ${FTS_COLUMNS.join(", ")} FROM bundles_fts WHERE rowid=?`, r.fts_id);
      if (!have) {
        findings.push({ bundleId: r.bundle_id, finding: "NO_INDEX_ROW", ftsId: r.fts_id });
        continue;
      }
      const want = textColumns(textOf(r.bundle_id, this.#filesOf(r.bundle_id)));
      const bad = FTS_COLUMNS.filter((c) => String(have[c] ?? "") !== String(want.get(c) ?? ""));
      /** @type {{[column: string]: number[]}} */ const chars = {};
      for (const c of bad) chars[c] = [String(have[c] ?? "").length, String(want.get(c) ?? "").length];
      if (bad.length) findings.push({ bundleId: r.bundle_id, finding: "DIVERGED", columns: bad, chars });
    }
    /* Orphans: an index row no bundle claims. It matters because fts_id is allocated as MAX+1, so an orphan can be
       inherited by a later bundle and hand it a deleted document's text. A bundle claims a row through its projection's
       key (R61). */
    const orphans = this.#rows(
      `SELECT rowid AS fts_id FROM bundles_fts WHERE rowid NOT IN (${CLAIMED}) LIMIT ?`,
      SEARCH_ORPHAN_MAX).map((r) => r.fts_id);
    const last = rows.length ? lastOf(rows).bundle_id : null;
    return {
      checked: rows.length, findings, orphans,
      counts: { bundles: this.#agg(`SELECT count(*) c FROM bundles b WHERE (${gate.sql})`, ...gate.args).c,
                indexed: this.#indexedCount(hiddenBundles(viewer)),
                keyed: this.#agg(`SELECT count(*) c FROM bundles b JOIN ${PROJECTION_TABLE} bp ON bp.bundle_id = b.bundle_id
                                   WHERE bp.fts_id IS NOT NULL AND (${gate.sql})`, ...gate.args).c },
      limit: cap,
      cursor: rows.length === cap ? last : null,
      orphans_limit: SEARCH_ORPHAN_MAX,
      orphans_truncated: orphans.length >= SEARCH_ORPHAN_MAX,
      ok: findings.length === 0 && orphans.length === 0,
    };
  }

  /* R17, R60: the text index's rows less those a hidden bundle claims through its key (R1); an orphan (a row no bundle
     claims) names nothing and stays, so a reader's parity still sees it. The one spelling of R17's rule. */
  /** @param {{readonly sql: string, readonly args: readonly unknown[]} | null} hid @returns {SqlValue | undefined} */
  #indexedCount(hid) {
    if (!hid) return this.#agg(`SELECT count(*) c FROM bundles_fts`).c;
    return this.#agg(`SELECT count(*) c FROM bundles_fts WHERE rowid NOT IN
                        (${CLAIMED} AND p.bundle_id IN ${hid.sql})`, ...hid.args).c;
  }

  /** R60 (N171, K209; for `queue`): `{indexed, selections, selectionItems}`, the text index's rows, the held selections
   *  and their items. `hid` (`{sql, args}`, a parenthesised set of the bundle ids the caller may not see, as
   *  run-productions' `counts`) leaves out the index rows a hidden bundle claims (R17's `indexed` rule), the items
   *  naming a hidden bundle, and a selection holding such an item (R29: no count includes what the caller may not see,
   *  and a selection's existence is a fact about the bundles in it). With no `hid`, every row counts. Synchronous,
   *  writes nothing, never throws: a figure it cannot read is null, never a zero.
   *  @param {unknown} [hid] record-core's `Hid`, or none
   *  @returns {{indexed: number | null, selections: number | null, selectionItems: number | null, readonly [figure: string]: number | null}} */
  counts(hid = null) {
    const h = isFields(hid) && typeof hid.sql === "string"
      ? { sql: hid.sql, args: isList(hid.args) ? hid.args : [] } : null;
    /** @param {() => SqlValue | undefined} f */
    const read = (f) => { try { const n = Number(f()); return Number.isFinite(n) ? n : null; } catch { return null; } };
    return {
      indexed: read(() => this.#indexedCount(h)),
      selections: read(() => (h
        ? this.#agg(`SELECT count(*) c FROM selections WHERE handle NOT IN
                       (SELECT handle FROM selection_items WHERE bundle_id IN ${h.sql})`, ...h.args).c
        : this.#agg(`SELECT count(*) c FROM selections`).c)),
      selectionItems: read(() => (h
        ? this.#agg(`SELECT count(*) c FROM selection_items WHERE COALESCE(bundle_id, '') NOT IN ${h.sql}`, ...h.args).c
        : this.#agg(`SELECT count(*) c FROM selection_items`).c)),
    };
  }

  /* ---- the bundle roster and the gated whole-bundle reads (R63–R65) ----
   *
   * `record-core` (layer 2) holds these reads ungated, for the in-process readers (the audit, a whole-image walk); it
   * cannot gate them by membership's sight or provenance-routes' marks. These are the member-facing doors, each through
   * the one gate (membership R43, R80): an absent or unrecognised viewer sees nothing (fail closed), and a bundle the
   * viewer may not see answers exactly as an absent one. */

  /** REC-63: the standing route mark's joined `route_*` columns folded into ONE published field, `route`,
   *  provenance-routes' `routeFinding` over it (its R5), and removed from the row, so a reader meets the composed
   *  finding rather than loose columns it would have to interpret. */
  /** @param {Row} r @returns {ListedBundle} */
  static #withRoute(r) {
    const mark = r.route_finding === null || r.route_finding === undefined ? null : {
      seq: r.route_seq, at: r.route_at, by: r.route_by, finding: r.route_finding,
      state_at: r.route_state_at, register_state: r.route_register,
      undetermined: r.route_undetermined, documents_n: r.route_documents_n,
    };
    /** @type {ListedBundle} */
    const out = { ...r };
    out.route = routeFinding(r.object_type, mark);
    for (const k of ROUTE_MARK_COLUMNS) delete out[k];
    return out;
  }

  /** R63 (`op=list`): the bundles the viewer's gate passes, in id order, each with its standing route mark's finding.
   *  ONE LEFT JOIN against the highest `seq` (provenance-routes R8's read contract), never a read per row: the arm
   *  with no limit is unbounded by contract. REC-60 / D-225 kept that arm: a bound applied must be published, and this arm applies none, so a bare
   *  array that is COMPLETE tells no lie; its named consumers (the browser, the audit, the migration verifier) need it
   *  whole, and `roster.test.mjs` (R63) holds it complete. Paging is opt-in: a positive `limit` answers the envelope
   *  `{bundles, limit, cursor, total}`, `limit` the bound applied after the 5,000 ceiling (REC-57) and `total` what the
   *  VIEWER may see of the same `type` and `state` (a total over rows the caller cannot read would say "something is
   *  hidden"; a total narrowed by `after` would say the page is the whole set).
   *  @param {{type?: string | null, state?: string | null, after?: string | null, limit?: unknown, viewer?: Viewer}} [args]
   *  @returns {ListedBundle[] | {bundles: ListedBundle[], limit: number, cursor: Cell, total: SqlValue | undefined}} */
  listBundles({ type = null, state = null, after = null, limit = null, viewer = null } = {}) {
    const gate = viewerPredicate(viewer);
    /* R93: the bundle's project, the empty text for a project-less bundle, read in this same statement. */
    let q = `SELECT b.bundle_id, b.object_type, b.current_state, b.title, b.last_updated, b.bundle_sha,
                    COALESCE(b.project, '') AS project,
                    m.seq AS route_seq, m.at AS route_at, m.by AS route_by, m.finding AS route_finding,
                    m.state_at AS route_state_at, m.register_state AS route_register,
                    m.undetermined AS route_undetermined, m.documents_n AS route_documents_n
               FROM bundles b
               LEFT JOIN provenance_route_marks m
                 ON m.bundle_id = b.bundle_id
                AND m.seq = (SELECT MAX(x.seq) FROM provenance_route_marks x WHERE x.bundle_id = b.bundle_id)`;
    const w = [`(${gate.sql})`];
    /** @type {unknown[]} */
    const a = [...gate.args];
    /* The record stores canonical types only, so a legacy alias (`focus`, `problem`) is matched in its canonical form
       (the record grammar's R5) rather than answered with an empty page, as `query-language` does for `type:`. */
    if (type) { w.push(`b.object_type=?`); a.push(normalizeType(type)); }
    if (state) { w.push(`b.current_state=?`); a.push(state); }
    /* R63: the total counts the viewer's bundles that match `type` and `state` as the page does, never narrowed by `after`. */
    const counted = { where: w.join(" AND "), args: [...a] };
    if (after) { w.push(`b.bundle_id > ?`); a.push(after); }
    q += ` WHERE ${w.join(" AND ")} ORDER BY b.bundle_id`;
    const asked = Number(limit);
    if (!Number.isFinite(asked) || asked <= 0)
      return this.#rows(q, ...a).map(Retrieval.#withRoute);
    const cap = Math.min(PROJECTION_LIMIT_MAX, Math.floor(asked));
    const raw = this.#rows(`${q} LIMIT ?`, ...a, cap), rows = raw.map(Retrieval.#withRoute);
    return { bundles: rows, limit: cap,
             cursor: rows.length === cap ? raw[raw.length - 1]?.bundle_id : null,
             total: this.#agg(`SELECT COUNT(*) AS n FROM bundles b WHERE ${counted.where}`, ...counted.args).n };
  }

  /** R64 (`op=index`): the index projection, every bundle R63's gate passes, in id order. It names no locator: there is
   *  no substrate path to leak. REC-25 / F-8: Membership §7.9 names the index as the one place the graph could escape,
   *  so the gate applies here as everywhere, fail closed.
   *  @param {{viewer?: Viewer}} [args] @returns {{generated: string, version: number, bundles: Row[]}} */
  buildIndex({ viewer = null } = {}) {
    const gate = viewerPredicate(viewer);
    return {
      generated: new Date().toISOString(),
      version: 2,
      bundles: this.#rows(
        `SELECT b.bundle_id AS id, b.object_type, b.current_state, b.title, b.last_updated, b.bundle_sha AS sha256
           FROM bundles b WHERE (${gate.sql}) ORDER BY b.bundle_id`, ...gate.args),
    };
  }

  /** R65 (`op=image`): record-core's whole image of a bundle (its R15), only when membership's `inSight` admits the
   *  viewer (its R80); otherwise null, exactly as for an absent bundle.
   *  @param {{id?: string | null, viewer?: Viewer}} [args] @returns {BundleImage | null} */
  readImage({ id = null, viewer = null } = {}) {
    return id && this.#sees(id, viewer) ? this.record.readImage(id) : null;
  }

  /** R65 (`op=file`): record-core's one file (its R13, R14), on the same terms. A path that is not text names no
   *  file record-core holds (its `files.path` is text), so it answers null as record-core's read of it does.
   *  @param {{id?: string | null, path?: string | null, viewer?: Viewer}} [args] @returns {InlineFile | BlobFile | null} */
  readFile({ id = null, path = null, viewer = null } = {}) {
    return id && this.#sees(id, viewer) ? (typeof path === "string" ? this.record.readFile(id, path) : null) : null;
  }

  /** @param {unknown} id @param {Viewer} viewer */
  #sees(id, viewer) {
    if (!id || !viewer) return false;
    try { return this.membership.inSight(id, viewer) === true; } catch { return false; }
  }

  /* ---- selections (R18–R22, R51, R52) ---- */

  /** R22: removes every expired selection and answers how many; it runs before every selection act.
   *  @returns {number} */
  sweepSelections() {
    const now = this.#nowIso();
    const dead = this.#rows(`SELECT handle FROM selections WHERE expires < ?`, now).map((r) => r.handle);
    for (const h of dead) {
      this.#sql.exec(`DELETE FROM selection_items WHERE handle=?`, h);
      this.#sql.exec(`DELETE FROM selections WHERE handle=?`, h);
    }
    return dead.length;
  }

  /** R51: the selection sweep's next wake: null when no selection is held, else `now` + the lifetime + 30 s. Pure over
   *  the table; writes nothing; never throws.
   *  @param {unknown} now milliseconds @returns {number | null} */
  sweepWake(now) {
    try {
      const held = this.#one(`SELECT count(*) c FROM selections`);
      return held && Number(held.c) > 0 ? Number(now) + SELECTION_TTL_MS + SELECTION_SWEEP_MARGIN_MS : null;
    } catch { return null; }
  }

  /** R18: create a selection. `kind` is decided by what the caller supplied, not by size: an explicit id list is an
   *  enumeration, a bare query is a query selection. Bob settled that select-all means the query, 2026-07-25.
   *  @param {SelectionArgs} [args] @returns {Promise<SelectionMade | SelectionRefused>} */
  async selectionCreate({ q = "", viewer = null, owner = null, sort = null, dir = null, ids = null, kind = null } = {}) {
    if (!owner) return { ok: false, reason: "NO_OWNER", detail: localize("retrieval.index.selection_owned_by_credential", "a selection is owned by the credential that made it") };
    this.sweepSelections();
    const wanted = kind || (isList(ids) && ids.length ? "enumerated" : "query");
    if (wanted !== "query" && wanted !== "enumerated")
      return { ok: false, reason: "BAD_KIND", detail: localize("retrieval.index.selection_kind_query_enumerated", "a selection is 'query' or 'enumerated'") };
    const tally = { applied: 0 };
    /** @type {Row[]} */
    let members = [];
    if (wanted === "enumerated") {
      const list = [...new Set((ids || []).map(String))];
      if (!list.length) return { ok: false, reason: "EMPTY", detail: localize("retrieval.index.enumerated_needs_one_id", "an enumerated selection needs at least one id") };
      if (list.length > SELECTION_MAX_ITEMS)
        return { ok: false, reason: "TOO_LARGE", limit: SELECTION_MAX_ITEMS, got: list.length,
                 detail: localize("retrieval.index.an_enumeration_this_large_is", "an enumeration this large is refused rather than quietly turned into a query selection, because that would change what the operator's click meant. Select by query instead.") };
      /* Chunked, because SQLite bounds how many variables one statement binds. Every chunk still goes through compile()
         and therefore through the viewer gate: an id the viewer may not see never enters the selection. */
      for (let i = 0; i < list.length; i += SELECTION_ID_CHUNK) {
        const plan = this.#compile({ q, viewer, sort, dir, ids: list.slice(i, i + SELECTION_ID_CHUNK) });
        members.push(...this.runQuery(plan.statements.snapshot(), tally));
      }
    } else {
      const plan = this.#compile({ q, viewer, sort, dir });
      members = this.runQuery(plan.statements.snapshot(), tally);
    }
    const handle = "sel-" + rand(12);
    const now = new Date(this.#selNowMs());
    const rec = {
      handle, owner, kind: wanted, q: String(q ?? ""),
      sort_field: sort || null, sort_dir: dir || null,
      created: now.toISOString(), touched: now.toISOString(),
      expires: new Date(now.getTime() + SELECTION_TTL_MS).toISOString(),
      n: members.length, digest: digestOf(members.map((m) => m.bundle_id)),
    };
    this.record.transact(() => {
      /* Over the per-owner cap, the OLDEST is collected rather than the new one refused: a selection is derived and
         losing one costs a click. */
      const mine = this.#rows(`SELECT handle FROM selections WHERE owner=? ORDER BY created`, owner);
      for (const old of mine.slice(0, Math.max(0, mine.length + 1 - SELECTION_MAX_PER_OWNER))) {
        this.#sql.exec(`DELETE FROM selection_items WHERE handle=?`, old.handle);
        this.#sql.exec(`DELETE FROM selections WHERE handle=?`, old.handle);
      }
      this.#sql.exec(
        `INSERT INTO selections (handle,owner,kind,q,sort_field,sort_dir,created,touched,expires,n,digest)
         VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
        rec.handle, rec.owner, rec.kind, rec.q, rec.sort_field, rec.sort_dir,
        rec.created, rec.touched, rec.expires, rec.n, rec.digest);
      /* A query selection stores NO items: the criterion is the intent, and the digest says whether it moved. */
      if (rec.kind === "enumerated")
        members.forEach((m, i) => this.#sql.exec(
          `INSERT INTO selection_items (handle,ord,bundle_id,bundle_sha) VALUES (?,?,?,?)`,
          rec.handle, i, m.bundle_id, m.bundle_sha));
    });
    /* R52: every registered listener, once, in the modules' order; one that throws or rejects changes nothing here. */
    for (const l of this.#selectionListeners) {
      try { await l.fn({ handle: rec.handle, expires: rec.expires }); } catch { /* isolated */ }
    }
    return { ok: true, handle: rec.handle, kind: rec.kind, n: rec.n, q: rec.q,
             expires: rec.expires, ttlSeconds: SELECTION_TTL_MS / 1000,
             gate: { applied: tally.applied } };
  }

  /* How a revision is classified, from the manifest's own record of who wrote it (record-core R41–R42 through the
     latest entry): "Latest" is `created DESC, rowid DESC` (D-171), because two revisions can tie on the document's time
     and a snap key's lexical order is not a clock. */
  /** @param {SqlValue | undefined} bundleId @returns {{class: "unknown" | "authored", operation?: undefined} | {class: "mechanical", operation: SqlValue}} */
  #revisionKind(bundleId) {
    const m = this.#one(
      `SELECT writer, operation FROM manifest WHERE bundle_id=? ORDER BY created DESC, rowid DESC LIMIT 1`, bundleId);
    if (!m) return { class: "unknown" };
    if (m.writer !== "mechanical") return { class: "authored" };
    return { class: "mechanical", operation: m.operation || null };
  }

  /** R19, R20: resolve a selection to its current membership, with a drift report. `weight` is the ACTION's weight:
   *  `report` proceeds and says what moved; `refuse` stops when the answer changed, because a state transition landing
   *  on a set the operator did not see is the accountability failure the record exists to prevent.
   *  @param {{handle?: string | null | undefined, viewer?: Viewer, owner?: string | null | undefined, weight?: string | undefined}} [args]
   *  @returns {SelectionAnswer | SelectionRefused} */
  selectionResolve({ handle, viewer = null, owner = null, weight = "report" } = {}) {
    /* DEC-49 REGION is-selection-known — C-33.20. */
    this.sweepSelections();
    const sel = selectionRow(this.#one(`SELECT * FROM selections WHERE handle=?`, handle ?? null));
    if (!sel) return { ok: false, reason: "NO_SUCH_SELECTION", detail: "unknown, released, or expired" };
    /* END DEC-49 REGION is-selection-known */
    /* Ownership is enforced, not inferred from the handle being hard to guess. */
    /* DEC-49 REGION is-selection-yours — C-33.59. */
    if (!owner || sel.owner !== owner)
      return { ok: false, reason: "SELECTION_NOT_YOURS", detail: localize("retrieval.index.selection_readable_by_credential", "a selection is readable only by the credential that made it") };
    /* END DEC-49 REGION is-selection-yours */
    const now = new Date(this.#selNowMs());
    const expires = new Date(now.getTime() + SELECTION_TTL_MS).toISOString();
    this.#sql.exec(`UPDATE selections SET touched=?, expires=? WHERE handle=?`, now.toISOString(), expires, handle);
    return this.#selectionAnswer(sel, viewer, weight, expires);
  }

  /** R77 (N729; K1991, K2092): what `selectionResolve` answers at `weight: "report"` — the members re-resolved under
   *  the current viewer, with the drift; NO_SUCH_SELECTION for an unknown, released or expired handle, SELECTION_NOT_YOURS (R99) for
   *  another owner's — and it writes nothing: no sweep, no extended life, no column of any selection row changed, so an
   *  expired selection not yet swept answers NO_SUCH_SELECTION and stays as it was. `expires` is the selection's own.
   *  Never throws: a selection that cannot be read answers as one not held. Not an op (`answers` R28 reads it).
   *  @param {unknown} args `{handle, viewer, owner}`
   *  @returns {SelectionAnswer | SelectionRefused} */
  selectionRead(args) {
    /** @type {SelectionRefused} */
    const none = { ok: false, reason: "NO_SUCH_SELECTION", detail: "unknown, released, or expired" };
    try {
      const { handle = null, viewer = null, owner = null } = isFields(args) ? args : {};
      const sel = typeof handle === "string" && handle ? selectionRow(this.#one(`SELECT * FROM selections WHERE handle=?`, handle)) : null;
      if (!sel || sel.expires < this.#nowIso()) return none;
      if (!owner || sel.owner !== owner)
        return { ok: false, reason: "SELECTION_NOT_YOURS", detail: localize("retrieval.index.selection_readable_by_credential", "a selection is readable only by the credential that made it") };
      return this.#selectionAnswer(sel, viewer, "report", sel.expires);
    } catch { return { ...none, detail: localize("retrieval.index.selection_not_read_not_held", "the selection could not be read, so it is answered as one not held") }; }
  }

  /* R19, R20, R77: one selection's answer under `viewer` at `weight`, `expires` the life it now has. */
  /** @param {SelectionRow} sel @param {unknown} viewer @param {string} weight @param {string} expires
   *  @returns {SelectionAnswer} */
  #selectionAnswer(sel, viewer, weight, expires) {
    const handle = sel.handle;
    const tally = { applied: 0 };
    const { members, drift } = this.#selectionMembers(sel, viewer, tally);
    const moved = drift.revised.length + drift.removed + drift.added > 0;
    /* DEC-49 REGION is-selection-moved — C-33.32. THE REFUSE GATE ASKS THE ANSWER-CHANGED QUESTION, not the per-row
       one (REC-55); `moved` itself is PUBLISHED UNCHANGED and still means per-row movement. */
    const stopped = answerChanged(drift, moved) && weight === "refuse";
    /* The refusal answers `ok: false` with its five members and no members of the set; the answer otherwise `ok: true`
       with none of them (the keys in one order either way). */
    if (stopped) return {
      ok: false, handle, kind: sel.kind, q: sel.q, owner: sel.owner,
      n: members.length, snapshotN: sel.n, weight, moved,
      reason: "SET_MOVED", code: "SET_MOVED", check: SELECTION_CHECKS.SET_MOVED.check,
      translation: SELECTION_CHECKS.SET_MOVED.translation,
      detail: localize("retrieval.index.this_action_changes_state_so", "this action changes state, so it will not run against a set that moved since it was selected. Look at the selection again and re-select."),
      drift, members: [],
      expires,
      gate: { applied: tally.applied },
    };
    return {
      ok: true, handle, kind: sel.kind, q: sel.q, owner: sel.owner,
      n: members.length, snapshotN: sel.n, weight, moved,
      drift, members: members.map((m) => m.bundle_id),
      expires,
      gate: { applied: tally.applied },
    };
    /* END DEC-49 REGION is-selection-moved */
  }

  /* R19's re-resolution of a selection's members under the current viewer, and its drift; read-only (it is the read
     both `selectionResolve` and `selectionRead` make, and only the former extends the selection's life). */
  /** @param {SelectionRow} sel @param {unknown} viewer @param {Tally} tally
   *  @returns {{members: {readonly bundle_id?: SqlValue | undefined, readonly bundle_sha?: SqlValue | undefined}[], drift: Drift}} */
  #selectionMembers(sel, viewer, tally) {
    const handle = sel.handle;
    /** @type {Drift} */
    const drift = { revised: [], purged: [], hidden: [], added: 0, removed: 0, kind: sel.kind };
    /** @type {{readonly [column: string]: SqlValue | undefined}[]} */
    let members;
    if (sel.kind === "enumerated") {
      const stored = selectionItems(this.#rows(`SELECT ord, bundle_id, bundle_sha FROM selection_items WHERE handle=? ORDER BY ord`, handle));
      /* Re-run through the compiler with the CURRENT viewer, so an item the viewer may no longer see leaves the
         selection: a frozen selection that preserved access past a revocation would be a leak that outlives it. */
      /** @type {Map<SqlValue | undefined, SqlValue | undefined>} */
      const visible = new Map([]);
      const idList = stored.map((r) => r.bundle_id);
      for (let i = 0; i < idList.length; i += SELECTION_ID_CHUNK) {
        const plan = this.#compile({ q: "", viewer, sort: sel.sort_field, dir: sel.sort_dir,
                               ids: idList.slice(i, i + SELECTION_ID_CHUNK) });
        for (const r of this.runQuery(plan.statements.snapshot(), tally)) visible.set(r.bundle_id, r.bundle_sha);
      }
      members = [];
      for (const s of stored) {
        if (!visible.has(s.bundle_id)) {
          const exists = this.#one(`SELECT bundle_id FROM bundles WHERE bundle_id=?`, s.bundle_id);
          (exists ? drift.hidden : drift.purged).push(s.bundle_id);
          continue;
        }
        const nowSha = visible.get(s.bundle_id);
        if (nowSha !== s.bundle_sha)
          drift.revised.push({ bundleId: s.bundle_id, was: s.bundle_sha, now: nowSha, ...this.#revisionKind(s.bundle_id) });
        members.push({ bundle_id: s.bundle_id, bundle_sha: nowSha });
      }
      drift.removed = drift.purged.length + drift.hidden.length;
      /* Never added: the operator picked items, not a criterion. */
    } else {
      const plan = this.#compile({ q: sel.q, viewer, sort: sel.sort_field, dir: sel.sort_dir });
      members = [...this.runQuery(plan.statements.snapshot(), tally)];
      const digest = digestOf(members.map((m) => m.bundle_id));
      if (digest !== sel.digest) {
        drift.added = Math.max(0, members.length - sel.n);
        drift.removed = Math.max(0, sel.n - members.length);
        drift.digestChanged = true;
        drift.detail = "the criterion now answers differently; which rows moved is not recoverable "
                     + "because a query selection stores the criterion rather than the rows";
      }
    }
    return { members, drift };
  }

  /** R21: the owner's selections newest first, the caps, and the instance's selection bytes. D-464: a row naming a
   *  bundle the caller cannot see is not in the bytes (the complement of the one gate, membership's `hiddenBundles`,
   *  its R88); `viewer === undefined` is a direct internal call and stays whole.
   *  @param {{owner?: string | null, viewer?: Viewer}} [args]
   *  @returns {{ok: false, reason: "NO_OWNER"} | {ok: true, ttlSeconds: number, selections: readonly SelectionListed[], caps: {maxItems: number, maxPerOwner: number}, bytes: SqlValue | undefined}} */
  selectionList({ owner = null, viewer } = {}) {
    this.sweepSelections();
    if (!owner) return { ok: false, reason: "NO_OWNER" };
    return {
      ok: true, ttlSeconds: SELECTION_TTL_MS / 1000,
      selections: selectionsListed(this.#rows(
        `SELECT handle, kind, q, n, created, touched, expires FROM selections WHERE owner=? ORDER BY created DESC`, owner)),
      caps: { maxItems: SELECTION_MAX_ITEMS, maxPerOwner: SELECTION_MAX_PER_OWNER },
      bytes: (() => {
        const hid = viewer === undefined ? null : hiddenBundles(viewer);
        return this.#agg(`SELECT COALESCE(SUM(length(bundle_id)+length(bundle_sha)+8), 0) b FROM selection_items`
          + (hid ? ` WHERE bundle_id NOT IN ${hid.sql}` : ""), ...(hid ? hid.args : [])).b;
      })(),
    };
  }

  /** R21: releases one of the owner's selections, or all of them, and answers how many.
   *  @param {{handle?: string | null, owner?: string | null}} [args]
   *  @returns {{ok: false, reason: "NO_OWNER" | "SELECTION_NOT_YOURS"} | {ok: true, released: number}} */
  selectionRelease({ handle = null, owner = null } = {}) {
    if (!owner) return { ok: false, reason: "NO_OWNER" };
    const sel = handle ? this.#one(`SELECT owner FROM selections WHERE handle=?`, handle) : null;
    if (handle && (!sel || sel.owner !== owner)) return { ok: false, reason: "SELECTION_NOT_YOURS" };
    /* Each count is an integer. */
    const before = Number(this.#agg(`SELECT count(*) c FROM selections WHERE owner=?`, owner).c);
    this.record.transact(() => {
      if (handle) {
        this.#sql.exec(`DELETE FROM selection_items WHERE handle=?`, handle);
        this.#sql.exec(`DELETE FROM selections WHERE handle=?`, handle);
      } else {
        for (const r of this.#rows(`SELECT handle FROM selections WHERE owner=?`, owner))
          this.#sql.exec(`DELETE FROM selection_items WHERE handle=?`, r.handle);
        this.#sql.exec(`DELETE FROM selections WHERE owner=?`, owner);
      }
    });
    return { ok: true, released: before - Number(this.#agg(`SELECT count(*) c FROM selections WHERE owner=?`, owner).c) };
  }

  /* ---- the saved query (R70; K1481) ---- */

  /** R70: runs a saved-query form (`query-language` R30) for its owner, under that member's sight now, and answers
   *  `{ok, ids, total, truncated, limit, digest, at}`: the ids in the compiler's order (its R10), at most `limit` (200 by
   *  default, at most `IDS_MAX`), `total` the gated count, `truncated` when `total` exceeds the ids given, and `digest`
   *  R20's digest of the whole ordered set (every id the select-all reaches), so a caller tells a changed answer. A
   *  viewer that is not the owner (an administrator, a machine, another member) is refused `NOT_YOUR_QUERY` exactly as
   *  an absent query is, before anything runs. A form that does not compile as saved is refused with
   *  `query-language`'s refusal. It writes nothing: no selection, no observation, no row of its own (R32).
   *  @param {{form?: RunSavedForm | null | undefined, owner?: unknown, viewer?: unknown, limit?: unknown}} [args]
   *  @returns {SavedRun | SavedForm | {ok: false, reason: "NOT_YOUR_QUERY", code: "NOT_YOUR_QUERY", detail: string}} */
  runSaved({ form = null, owner = null, viewer = null, limit = null } = {}) {
    /** @type {{ok: false, reason: "NOT_YOUR_QUERY", code: "NOT_YOUR_QUERY", detail: string}} */
    const notYours = { ok: false, reason: "NOT_YOUR_QUERY", code: "NOT_YOUR_QUERY",
                       detail: localize("retrieval.index.no_saved_query_of_yours", "no saved query of yours answers to that") };
    const isForm = !!form && typeof form === "object" && !Array.isArray(form) && form.v === 1 && typeof form.q === "string";
    if (!isForm || !form || typeof owner !== "string" || !owner || typeof viewer !== "string" || viewer !== owner) return notYours;
    /* N584: the check that the form compiles as saved is made with R72's relations and R69's zone, the ones `answers`
       checks it with when the question is set, and the run compiles with the same two, so a date term or a T33 field
       that compiled then is neither dropped nor refused now. */
    const zone = this.zone(), relations = this.relations();
    /** @type {SavedForm | {ok: true}} */
    const saved = typeof QL.savedForm === "function"
      ? QL.savedForm({ q: form.q, implicitOp: form.implicitOp, sort: form.sort, dir: form.dir, zone }, relations)
      : { ok: true };
    if (!saved || saved.ok !== true) return saved && typeof saved === "object" ? saved : notYours;
    const asked = Number(limit);
    const cap = limit == null || !Number.isFinite(asked) || asked < 1 ? SAVED_LIMIT_DEFAULT
      : Math.min(IDS_MAX, Math.floor(asked));
    const plan = this.#compile({ q: form.q, implicitOp: form.implicitOp === "or" ? "or" : undefined,
                                 sort: form.sort ?? null, dir: form.dir ?? null, viewer }, zone, relations);
    const tally = { applied: 0 };
    const total = this.runQuery(plan.statements.count(), tally)[0]?.n ?? 0;
    const all = this.runQuery(plan.statements.ids(), tally).map((r) => r.bundle_id);
    const ids = all.slice(0, cap);
    return { ok: true, ids, total, truncated: Number(total) > ids.length, limit: cap, digest: digestOf(all),
             at: new Date(this.nowMs()).toISOString(), warnings: plan.warnings };
  }

  /* ---- the content axis of one capture (R23–R27, K73) ---- */

  /** REC-94 / IC-95 — THE PER-CAPTURE CONTENT-AXIS STATE, a fixed-key read: one capture, one answer, no scan.
   *  THE CAPTURE IS LOOKED UP FIRST AND THE FENCE RETURNS BEFORE THE LOG IS READ AT ALL (R23): a capture this record
   *  does not hold and one in a bundle this viewer may not see answer byte-identically, and a fence that refused one
   *  field of an answer it otherwise returned would not be a fence (REC-30: the row is withheld WHOLE). The register is
   *  provenance's read contract (its R48). THE EXTRACTION AXIS AND THE INDEX AXIS ARE KEPT APART (R24): each is read by
   *  its own authority, `extract` and `derive`.
   *  @param {{captureSha?: unknown, viewer?: Viewer}} [args] @returns {ContentAxisAnswer} */
  contentAxis({ captureSha = null, viewer = null } = {}) {
    const obs = observed(this.observation, "vocabulary");
    const V = obs.vocabulary;
    const sha = typeof captureSha === "string" ? captureSha.trim() : "";
    if (!sha)
      return { found: false, vocabulary: V.CONTENT_AXIS_STATES,
               undetermined_value: V.CONTENT_AXIS_UNDETERMINED,
               note: say("retrieval.note.content_axis_read") };
    const owner = this.#one(`SELECT bundle_id, registered FROM register WHERE capture_sha = ? LIMIT 1`, sha);
    const held = owner && this.sight(viewer)(owner.bundle_id) ? owner : null;
    if (!held)
      return { found: false, capture_sha: sha, capture_held: false,
               vocabulary: V.CONTENT_AXIS_STATES,
               undetermined_value: V.CONTENT_AXIS_UNDETERMINED,
               note: say("retrieval.note.record_holds_capture", { content_axis_states: Object.keys(V.CONTENT_AXIS_STATES)[3] }) };
    const latest = this.#one(
      `SELECT state, condition, detail, authority_kind, authority, actor_class, actor, at, seq
         FROM observation_log
        WHERE level = 'content' AND subject_kind = 'capture' AND subject = ? AND authority_kind = 'extract'
        ORDER BY seq DESC LIMIT 1`, sha);
    const indexRow = this.#one(
      `SELECT state, bound, detail, actor_class, actor, at, seq FROM observation_log
        WHERE level = 'content' AND subject_kind = 'capture' AND subject = ? AND authority_kind = 'derive'
        ORDER BY seq DESC LIMIT 1`, sha);
    /* D-724 (R27): the runs of units a partial index skipped, by name, bounded and the bound published. Read from
       extraction's `capture_text_skipped`, as the reading's index wrote it. */
    const skipped = indexRow
      ? this.#rows(`SELECT first_seq, last_seq, units, first_extent, first_ref, last_extent, last_ref, side
                      FROM capture_text_skipped WHERE capture_sha = ? ORDER BY first_seq LIMIT ?`,
                   sha, CAPTURE_TEXT_SKIPPED_RUNS_MAX + 1)
      : [];
    const skippedTruncated = skipped.length > CAPTURE_TEXT_SKIPPED_RUNS_MAX;
    if (skippedTruncated) skipped.splice(CAPTURE_TEXT_SKIPPED_RUNS_MAX);
    const hasReading = !!this.#one(`SELECT 1 x FROM readings WHERE capture_sha = ?`, sha);
    const axis = obs.contentAxisFor({
      observed: latest ? latest.state : null,
      unitIndex: true,
      unitsComplete: indexRow ? indexRow.state === "PRESENT" : null,
      indexObserved: indexRow ? indexRow.state : null,
      indexReason: indexRow ? (indexRow.bound || indexRow.detail || null) : null,
      reason: latest ? (latest.condition || latest.detail || null) : null,
      /* COMPUTED ONLY WHEN THERE IS AN ABSENCE TO EXPLAIN, through observation-log's one rule (its R11). */
      missingCause: latest ? null
        : obs.missingCause({ hasArtifact: hasReading, registeredAt: held.registered,
                                          firstRowAt: obs.firstRowAt("content") }),
    });
    return {
      found: true, capture_sha: sha, capture_held: true,
      missing_cause: axis.missing_cause ?? null,
      missing_causes: V.MISSING_ROW_CAUSES,
      bundle_id: held.bundle_id,
      indexed: axis.state, determined: axis.determined, why: axis.why,
      extraction: latest
        ? { state: latest.state, condition: latest.condition, detail: latest.detail,
            authority_kind: latest.authority_kind, authority: latest.authority,
            actor_class: latest.actor_class, actor: latest.actor, at: latest.at, seq: latest.seq }
        : null,
      /* REC-91 — THE INDEX'S OWN ROW, beside the extraction's: WHICH BOUND bit, and (D-724) WHICH UNITS ARE NOT INDEXED,
         BY NAME, one entry per run of consecutive skipped units in reading order. NULL when there is no index row, which
         is every capture promoted before the index writer existed (R26: it reads as it was indexed then). */
      index: indexRow
        ? { state: indexRow.state, bound: indexRow.bound, detail: indexRow.detail,
            authority_kind: "derive",
            actor_class: indexRow.actor_class, actor: indexRow.actor,
            at: indexRow.at, seq: indexRow.seq,
            skipped: skipped.map((k) => ({
              says: CAPTURE_TEXT_SKIPPED_SAYS,
              from: k.first_ref, to: k.last_ref, units: k.units, side: k.side ?? null,
              first: { extent: safeJson(k.first_extent), seq: k.first_seq },
              last: { extent: safeJson(k.last_extent), seq: k.last_seq } })),
            skipped_limit: CAPTURE_TEXT_SKIPPED_RUNS_MAX, skipped_truncated: skippedTruncated }
        : null,
      undetermined_value: V.CONTENT_AXIS_UNDETERMINED,
      vocabulary: V.CONTENT_AXIS_STATES,
      states: Object.keys(V.OBSERVATION_STATES),
    };
  }

  /** R90: `op=findin` (`retrieval-browse` R1–R9). @param {FindArgs} [args] @returns {FindAnswer} */
  findIn(args = {}) { return this.browseModule.findIn(args); }

  /** R90: a host read of `retrieval-browse` (its R14): a compile for its `term` kind, through the compiler (R28): a compile with this module's relations and zone. */
  /** @param {SearchArgs | CompileArgs} input @returns {Plan} */
  planOf(input) { return this.#compile(input); }

  /** R90: a host read of `retrieval-browse`, R69's source. The primary language subtag of the active profiles' `locale` (`jurisdictions` R37), lower-cased, or null
   *  when no profile is active or none states one (profiles that disagree have it withheld, its R15).
   *  @returns {string | null} */
  localeOf() {
    /** @type {unknown} */
    let ids = null;
    try { ids = this.record.getSetting("jurisdiction_profiles"); } catch { ids = null; }
    if (!isList(ids) || !ids.length || !this.#combine) return null;
    try {
      const c = this.#combine(ids);
      const v = c && c.ok && c.view && c.view.locale ? c.view.locale.value : null;
      return typeof v === "string" && v ? (v.split("-")[0] ?? "").toLowerCase() : null;
    } catch { return null; }
  }

  /** R90: `op=browse` (`retrieval-browse` R10–R12). @param {BrowseArgs} [args] @returns {BrowseAnswer} */
  browse(args = {}) { return this.browseModule.browse(args); }

  /** R35–R50: `op=frontier` (`frontier.mjs`). @param {FrontierArgs} [args] @returns {FrontierAnswer} */
  frontier(args = {}) { return this.frontierReader.read(args); }
}

/** observation-log's services and vocabulary as this module reads them (its R1, R9–R13, R18, R19, R21): the one
 *  place the two modules meet, so a test may hand its own. The missing-row probes (the pre-log artifact of a capture,
 *  a reference, an entity) read the tables their owners state: extraction's `readings`, entities' `resolutions`,
 *  connections' `connections`.
 *  @param {ObservationLog} o observation-log's instance
 *  @param {SqlHandle} sql the store the missing-row probes read
 *  @returns {ObservationReads} */
export function observationOf(o, sql) {
  /** @param {string} q @param {...unknown} a @returns {Row | null} */
  const one = (q, ...a) => { const r = [...sql.exec(q, ...a)]; return r.length ? r[0] ?? null : null; };
  /** @type {{readonly [kind: string]: string}} */
  const PROBE = { capture: `SELECT 1 x FROM readings WHERE capture_sha = ?`,
                  reference: `SELECT 1 x FROM resolutions WHERE ref = ? LIMIT 1`,
                  entity: `SELECT 1 x FROM connections WHERE entity_id = ? LIMIT 1` };
  return {
    vocabulary: { OBSERVATION_STATES, DEFINITIVE_STATES, CONTENT_AXIS_STATES, CONTENT_AXIS_UNDETERMINED, MISSING_ROW_CAUSES,
                  MEANING_MISSING_ROW_CAUSES, CONTENT_EVIDENCE_IS_ONE_SIDED, MEANING_EVIDENCE_IS_ONE_SIDED,
                  INTERNET_EVIDENCE_IS_ONE_SIDED, INTERNET_FRONTIER_EMPTY_CAUSES, LEAD_VOCABULARY,
                  DOCUMENT_EVIDENCE_IS_ONE_SIDED },
    /* The asks' values are read from TEXT columns (string or NULL), handed on as observation-log states them. */
    contentAxisFor: (ask) => contentAxisFor({ ...ask, observed: textCell(ask.observed), reason: textCell(ask.reason),
                                              indexObserved: textCell(ask.indexObserved), indexReason: textCell(ask.indexReason) }),
    missingCause: (ask) => missingCause({ ...ask, registeredAt: isText(ask.registeredAt) ? ask.registeredAt : null }),
    observationCoverage, causesNotRuledOut,
    /* §5.1 at the meaning level (K80): an unrecognised subject kind takes the weakest cause, never the strongest. */
    missingMeaningCause(kind, subject, entered) {
      if (!Object.prototype.hasOwnProperty.call(PROBE, kind)) return "purged";
      let held = false;
      try { held = !!one(PROBE[kind] ?? "", subject); } catch { held = false; }
      return o.missingCauseAt("meaning", { hasArtifact: held, registeredAt: isText(entered) ? entered : null });
    },
    firstRowAt: (level) => o.firstRowAt(level),
    latest: (level, opts) => o.latest(level, opts),
    verification: (level, kind, subject) => o.verification(level, kind, subject),
    rowVisible: (row, viewer) => o.rowVisible(row, viewer),
    leadReach: (viewer, identity) => o.leadReach(viewer, identity),
    leadReferentVisible: (kind, ref, viewer) => o.referentVisible(kind, ref, viewer),
  };
}

/* A host or sql handed on to a provider whose stated row type does not yet take every value node:sqlite and the Durable
   Object answer (retrieval-browse's `SqlValue` and observation-log's `Storage` leave out `Uint8Array`): left unstated, a
   place outside the standard until the provider states it (ARCH: "A converted user follows what its providers now
   state"). Nothing changes at run time. */
/** @param {any} v @returns {any} */
const unstated = (v) => v;

/** @type {WeakMap<object, Retrieval>} */
const instances = new WeakMap();

/** K61: the one Retrieval for `host` (the Durable Object's `ctx`, with its `storage`); `deps` are read on the first
 *  call only: `record`, `membership`, `promotion`, `extraction` (each defaulting to its factory on `host`),
 *  `observation` (`observationOf` over observation-log's factory by default), `now` (milliseconds; the clock the
 *  projection's action facts are judged at), `selectionNow` (the selections' clock, the wall clock by default),
 *  and `order` (the modules' total order listeners and decorations run in; membership's `MODULE_ORDER` by default). At creation it declares its
 *  tables to purge (R33), joins every promotion (R1) and registers its figures (R67). `recorders` are the four recording
 *  modules R73 reads, each the host's own unless handed, reached on the first find (in the plane every module is made
 *  at boot, before any request, so no find makes one; R69's precedent).
 *  @param {RetrievalHost} host the Durable Object's `ctx`
 *  @param {RetrievalDeps} [deps]
 *  @returns {Retrieval}
 *  @throws {Error} when record-core refuses the table declaration or the figures */
export function retrievalOf(host, deps) {
  let r = instances.get(host);
  if (!r) {
    /** @type {RetrievalDeps} */
    const d = deps || {};
    const record = d.record || recordOf(host);
    const membership = d.membership || membershipOf(host, { record });
    const promotion = d.promotion || promotionOf(host);
    const extraction = d.extraction || extractionOf(host);
    const storage = d.storage || (host.storage ?? host);
    const observation = d.observation || observationOf(observationLogOf(unstated(host)), storage.sql);
    r = new Retrieval({ ...d, storage, record, membership, promotion, extraction, observation, host: unstated(host) });
    instances.set(host, r);
    const answer = typeof record.declareTable === "function"
      ? record.declareTable("retrieval", [...retrievalTables(r)])
      : record.declarePurge("retrieval", [...RETRIEVAL_PURGE]);
    if (answer && answer.ok === false)
      throw new Error(`retrieval: record-core refused its table declaration: ${answer.reason} (${answer.table})`);
    r.joinPromotion();
    registerFigures(r);
  }
  return r;
}

/** R33, R61, R71 (plan T33, Rules (6)): every table this module holds, declared explicitly through record-core's
 *  `declareTable` (its R21), keyed as R33 keys them: the projection, R68's projected values and the text index
 *  derived-rebuildable (R30), each rebuilt from the stored files (`rebuildProjection`, `rebuildTerms`, `rebuildText`)
 *  and seen with the bundle it names; the selections and their items stored, seen by their owner alone (R18), cleared
 *  only by the whole-store purge. The classes R71 does not name are `declarePurge`'s defaults.
 *  @param {Retrieval} r @returns {TableEntry[]} */
export function retrievalTables(r) {
  /** @param {string} name @param {(scope: unknown) => unknown[]} rebuild @param {string[]} key @returns {TableEntry} */
  const derived = (name, rebuild, key) => ({ purge: "clear", expunge: "none", export: "admin-only", version_chain: false,
                                             name, keys: ["bundle_id"], sight: "bundle", derive: "derived-rebuildable", rebuild, key });
  /** @param {string} name @returns {TableEntry} */
  const stored = (name) => ({ purge: "clear", expunge: "none", export: "admin-only", version_chain: false,
                              name, keys: [], sight: "owner", derive: "stored" });
  return [
    derived(PROJECTION_TABLE, (scope) => r.rebuildProjection(scope), ["bundle_id"]),
    derived("bundles_fts", (scope) => r.rebuildText(scope), ["bundle_id"]),
    stored("selection_items"),
    stored("selections"),
    derived(TERMS_TABLE, (scope) => r.rebuildTerms(scope), ["bundle_id", "field", "value"]),
  ];
}

/* R67: the figures R60 answers, registered with record-core's `registerCounts` (its R63) under these names, once per
   storage, when the instance is first made. */
/** @type {readonly string[]} */
export const RETRIEVAL_COUNT_KEYS = Object.freeze(["indexed", "selections", "selectionItems"]);

/** R67: a record with no seam (a test's stand-in) is left alone; a refusal (another module reporting one of these
 *  figures, or retrieval registering twice) is a defect of the wiring and throws. */
/** @param {Retrieval} r */
function registerFigures(r) {
  const record = r.record;
  if (!record || typeof record.registerCounts !== "function") return;
  const answer = record.registerCounts("retrieval", [...RETRIEVAL_COUNT_KEYS], (hid) => r.counts(hid));
  if (answer && answer.ok === false)
    throw new Error(`retrieval: record-core refused its figures: ${answer.reason}${answer.heldBy ? ` (held by ${answer.heldBy})` : ""}`);
}

/** R58, K3: the ops this module answers (R78 adds none: its decorations reach `op=search`'s page through `search`), as entries of the store's op map (its dispatcher spreads them in). `url` carries
 *  the control plane's stamps (`viewer`, `owner`, `identity`), never taken from the caller's own parameters there. */
/* The names `retrievalRoutes` answers (R58, R66, R90): this module's own list, which its test pins the map against. */
/** @type {readonly string[]} */
export const RETRIEVAL_ROUTE_OPS = Object.freeze(["browse", "contentaxis", "file", "findin", "frontier", "image", "index", "list",
  "meaningrows", "projection", "projectionclear", "projectionplan", "reproject", "search", "searchfields", "searchindexcheck",
  "select", "selection", "selectionlist", "selectionrelease"]);

/** The ops, each answering `r`'s read of the request: `url`'s parameters (the control plane's stamps among them) and
 *  the request's body.
 *  @param {Retrieval} r @param {URL} url @param {unknown} body the request's body, as the door parsed it
 *  @returns {RetrievalRouteMap} */
export function retrievalRoutes(r, url, body) {
  const q = url.searchParams;
  return {
    frontier: () => r.frontier({ level: q.get("level") || "document", viewer: q.get("viewer"),
                                 identity: q.get("identity"), limit: q.get("limit") }),
    contentaxis: () => r.contentAxis({ captureSha: q.get("captureSha"), viewer: q.get("viewer") }),
    projection: () => r.projection({ bundleId: q.get("id"), jsonPath: q.get("jsonPath"), jsonEquals: q.get("jsonEquals"),
                                     limit: q.get("limit"), after: q.get("after"), viewer: q.get("viewer"),
                                     nowMs: q.get("now") }),
    search: () => r.search({
      q: q.get("q") ?? "", viewer: q.get("viewer"), sort: q.get("sort"), dir: q.get("dir"),
      limit: q.get("limit"), offset: q.get("offset"), mode: q.get("mode"),
      facets: ((f) => (f === "none" ? false : f ? f.split(",") : null))(q.get("facets")),
      /* D-32: which facet strategy ran, so the bench can drive BOTH through the real op. */
      facetMode: q.get("facetmode"),
      widen: q.get("widen") !== "0",
      snippetChars: Number(q.get("snippet")) || 12,
      scope: q.get("scope"),
    }),
    meaningrows: () => r.meaningRows({ q: q.get("q") ?? "", rows: q.get("rows"), viewer: q.get("viewer"),
                                       limit: q.get("limit"), offset: q.get("offset"),
                                       snippetChars: Number(q.get("snippet")) || undefined, scope: q.get("scope"),
                                       ids: bodyIds(body) }),
    searchfields: () => r.searchFields(),
    select: () => r.selectionCreate({ q: q.get("q") ?? "", viewer: q.get("viewer"), owner: q.get("owner"),
                                      sort: q.get("sort"), dir: q.get("dir"), kind: q.get("kind"),
                                      ids: bodyIds(body) }),
    selection: () => r.selectionResolve({ handle: q.get("handle"), viewer: q.get("viewer"), owner: q.get("owner"),
                                          weight: q.get("weight") === "refuse" ? "refuse" : "report" }),
    selectionlist: () => r.selectionList({ owner: q.get("owner"), viewer: q.has("viewer") ? q.get("viewer") : undefined }),
    selectionrelease: () => r.selectionRelease({ handle: q.get("handle"), owner: q.get("owner") }),
    searchindexcheck: () => r.searchIndexCheck({ after: q.get("after") || "", limit: q.get("limit"), viewer: q.get("viewer") }),
    projectionplan: () => r.projectionPlan(),
    projectionclear: () => r.projectionClear(/** @type {{bundleId?: string | null, text?: boolean}} */ (body || {})),
    reproject: () => r.reproject(/** @type {{limit?: unknown}} */ (body || {})),
    /* R66: the bundle roster and the gated whole-bundle reads (R63–R65). */
    list: () => r.listBundles({ type: q.get("type"), state: q.get("state"), after: q.get("after") || null,
                                limit: q.get("limit"), viewer: q.get("viewer") }),
    index: () => r.buildIndex({ viewer: q.get("viewer") }),
    image: () => r.readImage({ id: q.get("id"), viewer: q.get("viewer") }),
    file: () => r.readFile({ id: q.get("id"), path: q.get("path"), viewer: q.get("viewer") }),
    /* R73: "Find in this" (`owed:findin`): the scope, kinds, term, limit and cursor from the body (or the query, the
       scope as JSON and the kinds comma-separated); the viewer and owner the control plane's stamps. */
    /* R85: "Browse" (`owed:browse`): what the viewer may see, newest first, with no words; the viewer the control plane's stamp. */
    browse: () => {
      /** @type {Fields} */
      const b = isFields(body) ? body : {};
      return r.browse({ kinds: b.kinds ?? q.get("kinds"), only: b.only ?? q.get("only"), since: b.since ?? q.get("since"),
                        after: b.after ?? q.get("after"), limit: b.limit ?? q.get("limit"), viewer: q.get("viewer") });
    },
    findin: () => {
      /** @type {Fields} */
      const b = isFields(body) ? body : {};
      /** @type {unknown} */
      const scopeQ = (() => { try { return q.has("scope") ? JSON.parse(String(q.get("scope"))) : null; } catch { return undefined; } })();
      return r.findIn({ scope: b.scope ?? scopeQ, kinds: b.kinds ?? q.get("kinds"), term: b.term ?? q.get("term"),
                        limit: b.limit ?? q.get("limit"), cursor: b.cursor ?? q.get("cursor"),
                        viewer: q.get("viewer"), owner: q.get("owner") });
    },
  };
}

/* R91 (T51; K4168; op-declarations R80, op-grades R49): the ops this module serves that the screens send, declared by their owner beside
   the ops map: each row's class, weight and description are the op's existing rows', its fields are what the arm reads. */
/** @type {Readonly<{[op: string]: DeclaredOp}>} */
export const DECLARED_OPS = Object.freeze({
  findin: { classes: ["admin","member","probe"], mutating: false, weight: "read", description: localize("retrieval.declared.findin", "read: what a scope holds of the kinds asked, each match with its words and extent, found by search; it records nothing; writes nothing"),
    fields: { accepts: ["scope","kinds","term","limit","cursor"], requires: ["scope","kinds"] } },
  select: { classes: ["admin","member","probe"], mutating: true, weight: "caller-owned", description: localize("retrieval.declared.select", "selection lifecycle, owned by the credential that made it"),
    fields: { accepts: ["q","sort","dir","kind","ids"], requires: [] } },
  selectionrelease: { classes: ["admin","member","probe"], mutating: true, weight: "caller-owned", description: localize("retrieval.declared.selectionrelease", "selection lifecycle, owned by the credential that made it"),
    fields: { accepts: ["handle"], requires: [] } },
  frontier: { classes: ["admin","member","probe"], mutating: false, weight: "read", description: "act.frontier.label.finder",
    fields: { accepts: ["level","limit"], requires: [] } },
  search: { classes: ["admin","member","probe"], mutating: false, weight: "read", description: "act.search.label.finder",
    fields: { accepts: ["q","sort","dir","limit","offset","mode","facets","facetmode","widen","snippet","scope"], requires: [] } },
  list: { classes: ["admin","member","probe"], mutating: false, weight: "read", description: localize("retrieval.declared.list", "read: the bundles the viewer may see, in id order, each with its standing route; writes nothing"),
    fields: { accepts: ["type","state","after","limit"], requires: [] } },
});
