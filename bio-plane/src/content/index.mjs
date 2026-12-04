/* content — the unit the record points at (requirements: `build/requirements/content.md`). A reference to a part of
 * a captured document, up to and including the whole: the extent grammar (`./extent.mjs`), the content address, the
 * content row minted over it and what it may claim on the transcription axis, a member's typed transcription of a
 * part and a second member's attestation of it, and, for one cited passage, whether a newer capture exists and
 * whether the passage is carried into it (`./notice.mjs`), or how it compares with a capture a caller found at
 * another address (R55), without moving anything. It never moves a reference: the record points where a member
 * pointed (R34).
 *
 * Extracted from the legacy modules (T5-3; K73, K102): `store.mjs` (the content writer REC-82, the reads REC-83,
 * transcription REC-87, the machine mint SK-7, the version notice's per-passage half D-394 / REC-221, and, by K73 (1),
 * the capture's text attestations CPDF-10 and the citation context `contentContextFor` with its readers),
 * `schema.mjs` (the four tables, now `./schema.mjs`) and `bio-checks.mjs` (the extent relation, the mint's
 * undetermined statement; in T19 the grammar's core, copied into `./extent-core.mjs`, R48). The legacy code's comments
 * moved with it, shortened where they only restated the code. Nothing in this module imports the catalogue: the
 * record's grammar is `record-grammar`'s, the extent algebra `text-chain`'s (see `./extent.mjs`).
 *
 * REACHED as `contentOf(host, deps)` (K61): one instance per host (the Durable Object's `ctx`), created on the first
 * call with `deps`, returned to every later caller. At creation it declares its tables explicitly to record-core (R54, R39).
 * `deps`:
 *   record, membership, provenance   the modules it uses, through their factories on the same host unless a test
 *                                    passes its own.
 *   extraction   `extractionOf(host)` unless a test passes its own: `readingOf` (its R30), `unitsOf` (R36),
 *                `capturesReadFor` (R51) and `onReading` (R24), with which this module registers its stale mark.
 *                `noSha` (its R63), the one `NO_SHA` answer, is imported from the module itself, never from `deps`.
 *   now          the module's clock, an ISO instant (default: the wall clock); a mint or act with no `at` reads it.
 * At creation it also registers its stale mark with extraction (R22), its check and mint on provenance's testimony
 * slot (R49) and its figures with record-core (R51). Its route arms are `./ops.mjs`' `contentOps` (R50).
 *
 * Its refusal rows are `./checks.mjs`' (R38): C-52 moved there from the catalogue and C-80.3 copied (T18), C-45 copied
 * with the extent core (T19, R48). */

import { isMachineIdentity } from "../record-grammar/actors.mjs";
import { normalizeType, OBJECT_TYPES } from "../record-grammar/types.mjs";
import { CONTENT_MINTED_BY_PLANE, CONTENT_MINT_STATES, contentMintState } from "../record-grammar/labels.mjs";
import { sha256HexSync } from "../record-grammar/sha256.mjs";
import { TRANSCRIBE_CHECKS, VERSION_NOTICE_CHECKS } from "./checks.mjs";
import { checkChain, checkAttestation, derivationCap, gradeCeiling, extentCovers, describeChain, a1ToRowCol }
  from "../textchain.mjs";
import { getFormat } from "../formats.mjs";
import { cropImage } from "../../../pdf-worker/src/imagecrop.mjs";
import { recordOf } from "../record-core/index.mjs";
import { membershipOf, viewerPredicate, listenerRefusal, MODULE_ORDER } from "../membership/index.mjs";
import { provenanceOf } from "../provenance/index.mjs";
import { extractionOf, noSha } from "../extraction/index.mjs";
import { CONTENT_SCHEMA, CONTENT_TABLES, migrateContent } from "./schema.mjs";
import {
  CONTENT_EXTENT_CHECKS, CONTENT_EXTENT_KINDS, checkContentExtent, canonicalExtent, describeExtent, contentIdFor,
  contentCitedAs, citationExtent, citationContentId, legContentId, mintUndetermined, pdfPageBoxUndetermined, unitTargetOf,
  unitChainKind,
} from "./extent.mjs";
import { VERSION_NOTICE_ADDRESSES_MAX, VERSION_NOTICE_STATES, VERSION_NOTICE_GRADES, extentBoundUnheld, gradeAcross,
         affectsOf, heldTextAt, typedCellsAt, extentBox, normUnits, searchedOf, splitRun, kindAt } from "./notice.mjs";
import { readRange as acquisitionReadRange } from "../acquisition/index.mjs";
import { word, localize } from "../setup-words/index.mjs";
import { boundOf } from "../read-bounds.mjs";
/** @import { RecordCore, RecordStorage, SqlValue } from "../record-core/index.mjs" */
/** @import { Membership, SqlHandle as MemberSqlHandle, SqlRow } from "../membership/index.mjs" */
/** @import { ListenerRefused } from "../member-roster/index.mjs" */
/** @import { Chain, GradeCeiling, Refusal as ChainRefusal } from "../textchain.mjs" */
/** @import { ContentMintState } from "../record-grammar/labels.mjs" */
/** @import { Crop, CropRefusal } from "../../../pdf-worker/src/imagecrop.mjs" */
/** @import { Extent, GrammarRefusal, CaptureContext, ContainerExtent, ContainerSheet, ContainerSlide, ContainerTable,
 *            ContainerImage, PageBoxes, Rect, CitationExtent } from "./extent.mjs" */
/** @import { Undetermined } from "./extent-core.mjs" */
/** @import { NoticeRow, NoticeMemo, HeldText, UnitsGiven, UnitGiven, SheetCells, CellGiven, TypedCellAt, CellsReason,
 *            Candidate, NewerCandidate, RowNotice, PassageNotice, NoticeRefusal, ChainRead, Searched, Grade, GradeName,
 *            Affects, HeldTextReason, NewestCapture, FoundAt, RunAddress, NoticeState } from "./notice.mjs" */
/** @import { TranscribeCode } from "./checks.mjs" */

/* ======================================================================= *
 * THE KINDS THIS MODULE STATES (R11–R62).
 * ======================================================================= */

/** A value read member by member, each member as given and judged where it is read. @typedef {{readonly [member: string]: unknown}} Members */

/* ---- what this module asks of the modules it is handed (seams: their own types are not yet stated) ---- */

/**
 * Seam (`extraction`, not yet converted): the whole stored reading as `readingOf` hands it (its R30; `reading-pipeline`
 * R12), the members this module reads: the page boxes (R9, R42), the typed cells by sheet and the sheets held without
 * being listed (R52), and the office metadata (R53).
 * @typedef {{readonly page_boxes?: PageBoxes | null, readonly cells?: SheetCells | null, readonly cells_held?: readonly unknown[] | null,
 *   readonly metadata?: OfficeMetadataGiven | null}} ReadingBody
 */
/**
 * Seam (`extraction`, `office-readers` R31): an office file's statement of its own authorship, as its reading holds it (R53).
 * @typedef {{readonly author?: string | null, readonly lastModifiedBy?: string | null, readonly created?: string | null,
 *   readonly modified?: string | null, readonly source?: string | null}} OfficeMetadataGiven
 */
/** The names of the office metadata R53 answers. @typedef {"author" | "lastModifiedBy" | "created" | "modified" | "source"} OfficeMetadataName */
/**
 * Seam (`extraction`, `reading-pipeline` R12): the container's own extent as the reading stores it (R42; CAP-12), each
 * level as the format entry itemised it.
 * @typedef {{readonly sheets?: ContainerSheet[] | null, readonly paragraphs?: number | null, readonly slides?: ContainerSlide[] | null,
 *   readonly tables?: ContainerTable[] | null, readonly images?: ContainerImage[] | null, readonly levels?: string[] | null,
 *   readonly container?: string | null, readonly images_why?: string | null}} ContainerExtentGiven
 */
/**
 * Seam (`extraction`, not yet converted): `readingOf`'s answer (its R30), the persisted reading's facts this module bounds
 * a citation by: the whole reading, its chain, its page count, the container extent, the page boxes, the text container
 * and the capture's format.
 * @typedef {{readonly reading?: ReadingBody | null, readonly chain?: Chain | null, readonly pageCount?: number | null,
 *   readonly containerExtent?: ContainerExtentGiven | null, readonly pageBoxes?: PageBoxes | null,
 *   readonly textContainer?: string | null, readonly captureFormat?: string | null}} ReadingGiven
 */
/** R42: the reading's facts as this module holds them for one context. @typedef {{text_source: Chain | null, page_count: number | null, container_extent?: ContainerExtentGiven | null, text_container: string | null, page_boxes: PageBoxes | null}} HeldReading */
/** Seam (`extraction`): a page of `unitsOf` (its R36, R93), with `next` the `seq` to ask after when more follows. @typedef {UnitsGiven & {readonly next?: number | null}} UnitsPageGiven */
/** Seam (`extraction`): what `unitsOf` is asked: the page after the unit `after`, at most `maxBytes` of text. @typedef {{after?: number | null | undefined, maxBytes?: number}} UnitsAsk */
/** Seam (`extraction`, its R51): one capture a bundle's readings carry, its digest or a row naming it. @typedef {string | {readonly capture_sha: string}} CaptureReadGiven */
/** Seam (`extraction`, its R98): the rows and columns of a held sheet `cellsOf` is asked to make (R52). @typedef {{fromRow: number, toRow: number, fromCol: number, toCol: number}} CellsAsk */
/** Seam (`extraction`, its R98): the rows `cellsOf` made cells for. @typedef {{readonly sheet?: string | null, readonly from_row?: number | null, readonly to_row?: number | null}} CellsInterpretedGiven */
/**
 * Seam (`extraction`, its R98): `cellsOf`'s answer: the cells made, the rows interpreted and the row to ask from next, or
 * none with its reason.
 * @typedef {{readonly cells?: (CellGiven | null)[] | null, readonly interpreted?: CellsInterpretedGiven | null, readonly next_row?: number | null,
 *   readonly reason?: unknown, readonly why?: unknown}} CellsGiven
 */
/** R22, R41 (extraction R24): what a replaced reading tells its listeners: the capture, the chain after, the units before. @typedef {{readonly captureSha: string, readonly chainAfter: Chain | null | undefined, readonly unitsBefore?: UnitsGiven | null}} ReadingReplaced */
/**
 * Seam (`extraction`, not yet converted): what this module asks of it (R22, R30, R36, R46, R51, R52, R58, R60):
 * `readingOf` (its R30), `unitsOf` (R36, R93), `capturesReadFor` (R51), `cellsOf` (R98, absent in a stand-in that holds
 * no file) and `onReading` (R24), where the stale mark is registered.
 * @typedef {object} ExtractionSeam
 * @property {(captureSha: string | undefined) => ReadingGiven | null} readingOf
 * @property {(captureSha: string | undefined, ask: UnitsAsk) => UnitsPageGiven | null} unitsOf
 * @property {(bundleId: string) => readonly CaptureReadGiven[] | null | undefined} capturesReadFor
 * @property {((captureSha: string, sheet: string, ask: CellsAsk) => Promise<CellsGiven | null>) | undefined} [cellsOf]
 * @property {(module: string, fn: (e: ReadingReplaced) => {staled: number}) => unknown} onReading
 */
/** Seam (`provenance`, its R12): one capture the register holds for a bundle, in first-held order. @typedef {{readonly capture_sha: string}} HeldCaptureGiven */
/** Seam (`provenance`, its R29 `versionChain`): what this module asks of a version chain. @typedef {{addressNorm: string, at?: string, limit: number, offset?: number, viewer: unknown}} VersionChainAsk */
/** Seam (`provenance`): one version of a chain, as this module reads it. @typedef {{readonly capture_sha: string, readonly bundle_id: string, readonly first_retrieved: string}} VersionGiven */
/**
 * Seam (`provenance`, its R29): `versionChain`'s answer, the chain's total and the anchor's place in it and the page of
 * versions asked, or a refusal with its reason.
 * @typedef {{readonly ok: true, readonly total: number, readonly at_index: number, readonly versions: readonly VersionGiven[]}
 *   | {readonly ok: false, readonly reason: string}} VersionChainGiven
 */
/** R49 (provenance R52): the testimony path's fields this module reads. @typedef {{captureSha?: string, bundleId?: string, author?: string, recordedAt?: string | null}} Testimony */
/**
 * R49: the check and the projection this module registers on provenance's testimony slot.
 * @typedef {{check: (t: Testimony) => GrammarRefusal | null, project: (t: Testimony) => {content_id: string}}} TestimonySpec
 */
/**
 * Seam (`provenance`, not yet converted): what this module asks of it (R11, R29, R49, R59): `capturesOf` (its R12),
 * `versionChain` (R29) and, where it has the slot, `onTestimony` (R52). It is handed on whole to `readRange` (R59).
 * @typedef {object} ProvenanceSeam
 * @property {(bundleId: string) => readonly HeldCaptureGiven[]} capturesOf
 * @property {(ask: VersionChainAsk) => VersionChainGiven} versionChain
 * @property {((module: string, spec: TestimonySpec) => {readonly ok?: unknown, readonly code?: unknown, readonly reason?: unknown} | null | undefined) | undefined} [onTestimony]
 * @property {((sha: string) => readonly {readonly sha256: string, readonly bytes: number}[] | null) | undefined} [partsOf] the parts of a whole held in parts (its R78), which `readRange` asks; this module never calls it
 */
/** R59: the capture store `readRange` reads through: record-core's evidence store and provenance's parts. @typedef {{core: RecordCore, provenance: ProvenanceSeam}} CaptureStore */
/**
 * `acquisition.readRange` (its R113) as this module calls it: a capture's bytes `[offset, offset + length)` by its
 * whole digest, or a refusal. Acquisition's own, or a test's.
 * @typedef {(store: CaptureStore, sha: string, offset: number, length: number) => Promise<Uint8Array | {readonly ok: boolean, readonly reason: string}>} ReadRange
 */

/* ---- the module's own construction (K61) ---- */

/** R39: the storage this module's tables are in: a Durable Object's storage (record-core R39) with its SQL handle, as membership reads it too (its `StoreContext`). @typedef {RecordStorage & {sql: MemberSqlHandle}} ContentStorage */
/** The host: a Durable Object's state, with its storage. @typedef {{storage: ContentStorage}} ContentHost */
/**
 * What `new Content` takes (the header's `deps`, R22, R49, R51, R59).
 * @typedef {object} ContentOptions
 * @property {ContentStorage} storage
 * @property {RecordCore} record
 * @property {Membership} membership
 * @property {ProvenanceSeam} provenance
 * @property {ExtractionSeam} extraction
 * @property {(() => string) | null} [now] the module's clock, answering an ISO instant; none is the wall clock
 * @property {ReadRange | null} [readRange] `acquisition.readRange` or a test's own (R59); none is acquisition's
 */
/**
 * What `contentOf` reads on its first call; each module defaults to its factory on the same host.
 * @typedef {object} ContentDeps
 * @property {ContentStorage} [storage]
 * @property {RecordCore} [record]
 * @property {Membership} [membership]
 * @property {ProvenanceSeam} [provenance]
 * @property {ExtractionSeam} [extraction]
 * @property {(() => string) | null} [now]
 * @property {ReadRange | null} [readRange]
 */
/** R41: one registration on the stale slot, in module order. @typedef {{module: string, fn: (notice: StaleNotice) => unknown, seq: number}} StaleListener */

/* ---- the rows of this module's own tables (R39, R45) ---- */

/** R45: a `content` row as read (`ROW_COLS`). @typedef {{content_id: string, capture_sha: string, bundle_id: string, extent_kind: string, extent: string, ref: string, chain: string | null, derivation_cap: string | null, page_count: number | null, minted_by: string, at: string, stale: number, cited_as: string}} ContentRow */
/** CPDF-10: a `text_attestations` row as read. @typedef {{capture_sha: string, bundle_id: string | null, attestor: string, at: string, extent_kind: string, extent_page: number | null, extent_rect: string | null, note: string | null, chain: string | null}} TextAttestationRow */
/** R24: a `transcriptions` row as read. @typedef {{content_id: string, capture_sha: string, bundle_id: string, transcriber: string, text: string, text_sha256: string, at: string}} TranscriptionRow */
/** R25: a `transcription_attestations` row as read. @typedef {{content_id: string, attestor: string, at: string, note: string | null}} TranscriptionAttestationRow */
/** R25, R26: a typing with its attestations. @typedef {{content_id: string, transcriber: string, at: string, text_sha256: string, attestations: TranscriptionAttestationRow[]}} TypingHeld */
/** CPDF-10: a `text_attestations` row as the standings read it. @typedef {{capture_sha: string, attestor: string, at: string, extent_kind: string, extent_page: number | null, extent_rect: string | null, chain: string | null}} CaptureAttestationRow */
/** The capture's text attestations over a set of captures, by capture, and whether the read was cut. @typedef {{by: Map<string, CaptureAttestationRow[]>, truncated: boolean}} AttestationsOver */
/** The typings among a set of rows, by content id, and whether their attestations were cut. @typedef {{by: Map<string, TypingHeld>, truncated: boolean}} TypingsOver */
/** R58: a row whose part's kind is looked up: its capture, its extent's kind and its extent (stored JSON or an object). @typedef {{readonly capture_sha: string, readonly extent_kind: string, readonly extent: unknown}} KindedRow */

/* ---- what the module hands back ---- */

/** R16: a row's mint label. @typedef {{by: string | null, state: ContentMintState, machine_work: boolean, says: string}} MintLabel */
/** CPDF-10: a text attestation's extent, in `checkAttestation`'s grammar. @typedef {{kind: "document"} | {kind: "page", page: number} | {kind: "region", source: {kind: "pdf-page", ref: string, page: number, rect: readonly unknown[]}}} AttestExtent */
/** CPDF-10: a stored text attestation's extent, its rectangle as read back. @typedef {{kind: "document"} | {kind: "page", page: number | null} | {kind: "region", source: {kind: "pdf-page", ref: string, page: number | null, rect: unknown}}} StoredAttestExtent */
/** R21, `text-chain.gradeCeiling`: one attestation as the ceiling reads it. @typedef {{member: string, at: string, extent: AttestExtent | StoredAttestExtent}} Covering */
/** R21: the members of an extent its target and its attestation scope are read from. @typedef {{readonly kind?: unknown, readonly page?: unknown, readonly rect?: unknown}} ExtentView */
/** R21: a target a row presents to `text-chain`. @typedef {{page?: unknown, rect?: unknown}} ContentTarget */
/** R43: what the attestation act is handed (the plane stamps `member` and `viewer`). @typedef {{readonly captureSha?: unknown, readonly member?: unknown, readonly at?: unknown, readonly extent?: unknown, readonly note?: unknown, readonly viewer?: unknown}} AttestTextArgs */
/** R43: an attestation `text-chain.checkAttestation` admitted: its member, its instant and its extent. @typedef {{member: string, at: string, extent: AttestExtent}} AdmittedAttestation */
/** R43: `NO_READING`, a capture not read or not visible. @typedef {{ok: false, reason: "NO_READING", detail: string}} NoReading */
/** C-52, R23–R26, R43: a refusal of the transcription's family, its row's fields and its own. @typedef {{ok: false, reason: TranscribeCode, code: TranscribeCode, check: string, translation: string, detail: string, readonly [field: string]: unknown}} TranscribeRefusal */
/**
 * R43: an attestation of a capture's text recorded.
 * @typedef {{ok: true, capture_sha: string, attestor: string, at: string, extent: AttestExtent, chain_at_attestation: Chain | null, why: string}} TextAttested
 */
/** R44: one attestation over a capture, as read. @typedef {{bundle_id: string | null, attestor: string, at: string, extent: StoredAttestExtent, note: string | null, stale: boolean, chain_at_attestation: unknown}} TextAttestationRead */
/**
 * R44: the attestations over a capture and the ceiling they give a target.
 * @typedef {{ok: true, capture_sha: string, count: number, limit: number, truncated: boolean, chain: Chain | null, chain_says: string,
 *   attestations: TextAttestationRead[], ceiling: GradeCeiling}} AttestationsRead
 */
/** R44, seam (`extraction`, not yet converted, its R63): `noSha`'s one answer when no digest is named (`ok` false, `reason` and `code` `NO_SHA`, which extraction does not yet state). @typedef {{ok: boolean, reason: string, code: string, check: string, translation: string, detail: string}} NoSha */
/** R12: what `mint` is handed. @typedef {{bundleId: unknown, captureSha: string | undefined, extent: unknown, mintedBy?: unknown, at?: unknown, context?: CaptureContext | null, ctx?: CaptureContext | null}} MintArgs */
/** R12, R13: a row minted or found, and the bound not held where one was not (R8). @typedef {{ok: true, content_id: string, minted: boolean, undetermined?: Undetermined}} Minted */
/** R15: what marking a passage citable is handed. @typedef {{bundleId?: unknown, extent?: unknown, mintedBy?: unknown, viewer?: unknown, at?: unknown}} ContentMintArgs */
/**
 * R15: a marking refused.
 * @typedef {{ok: false, reason: "NO_MINTER" | "NO_TARGET", detail: string}
 *   | {ok: false, reason: "NO_SUCH_BUNDLE" | "NO_BYTES_HELD", target: string, detail: string}
 *   | {ok: false, reason: "NOT_A_DOCUMENT", target: string, target_type: string, detail: string}} ContentMintRefusal
 */
/**
 * R15: a passage marked citable: whether it was minted now and the row (R16), read back after the mint (each field of
 * the row is absent only where it could not be read back).
 * @typedef {{ok: true, minted: boolean, capture_sha: string, undetermined?: Undetermined, content_id?: string, bundle_id?: string,
 *   extent_kind?: string, extent?: Extent | null, ref?: string, chain?: Chain | null, derivation_cap?: string | null,
 *   page_count?: number | null, minted_by?: string, at?: string, stale?: boolean, cited_as?: string, resolves?: true,
 *   mint?: MintLabel, says?: string}} ContentMinted
 */
/** R27, R28: one citation a basis carries, read member by member. @typedef {{readonly target?: unknown, readonly extent_capture?: unknown, readonly at?: unknown, readonly [member: string]: unknown}} CitationGiven */
/** R27: one citation's resolution: its target, whether it is a document, its capture and that capture's context, and its extent. @typedef {{target: string, isInfo: boolean, authored: string | null, captureSha: string | null | undefined, ctx: CaptureContext | {chain: null, pageCount: null, container: null} | undefined, extent: CitationExtent}} CitationResolved */
/** R27: a set of citations resolved once, by index. @typedef {Map<number, CitationResolved>} CitationPlan */
/** C-45.5, C-45.6: a named row resolved, or refused. @typedef {{ok: true, content_id: string} | ExtentRefusalRow} RowFound */
/** C-45.5, C-45.6: a refusal naming a row. @typedef {{ok: false, check: string, code: "CONTENT_ROW_UNKNOWN" | "CONTENT_ROW_NOT_THIS_TARGET", translation: string, detail: string}} ExtentRefusalRow */
/** R27: one finding a citation earns, C-45's fields. @typedef {{check: string, code: string, translation: string, detail: string}} CitationFinding */
/** R27: how a citation is named in a finding: a function of its index, or a prefix. @typedef {((i: number) => string) | string} CitationLabel */
/**
 * R28: the row a citation resolves to, or a stated null with its reason.
 * @typedef {{content_id: string, minted: boolean, undetermined?: Undetermined}
 *   | {content_id: null, null_case: "INQUIRY_TARGET" | "NO_BYTES_HELD", why: string}
 *   | {content_id: null, null_case: "REFUSED", why: string, refusal: GrammarRefusal}} CitationResolution
 */
/** R16: a row behind an id, with its label and its sentence. @typedef {{content_id: string, capture_sha: string, bundle_id: string, extent_kind: string, extent: Extent | null, ref: string, chain: Chain | null, derivation_cap: string | null, page_count: number | null, minted_by: string, at: string, stale: boolean, cited_as: string, resolves: true, mint: MintLabel, says: string}} ContentRowRead */
/** `inquiry`'s promote projection: one referent whose standing is filled in place. @typedef {{content_id: string, extent_kind?: string, stale?: boolean, minted_by?: string, mint?: MintLabel | null, says?: string | null}} ProjectedReferent */
/** R21: the transcription axis of a row. @typedef {GradeCeiling | {ceiling: null, determinant: null, by: string[], applies?: boolean, why: string}} TranscriptionAxis */
/** R19, R35: the capture axis, the document's. @typedef {{grain: "document", from: string, why: string}} CaptureAxis */
/** R20: the connection axis a caller still owns, by bundle. @typedef {{readonly [bundleId: string]: {readonly [field: string]: unknown}}} ConnectionByBundle */
/**
 * R20: the legacy connection axis beside a standing.
 * @typedef {{determined: true, grain: "document", readonly [field: string]: unknown}
 *   | {determined: false, grain: "document" | "portion", grade: null, undetermined_because: string, empty_level: string, why: string}} ConnectionAxis
 */
/**
 * R19–R21, R58: one row's standing.
 * @typedef {object} Standing
 * @property {string} content_id
 * @property {string} bundle_id
 * @property {string} capture_sha
 * @property {string} extent_kind
 * @property {Extent} extent
 * @property {string} ref
 * @property {Chain | null} chain
 * @property {string | null} [part_kind]
 * @property {string | null} derivation_cap
 * @property {number | null} page_count
 * @property {string} minted_by
 * @property {string} at
 * @property {boolean} stale
 * @property {string} cited_as
 * @property {MintLabel} mint
 * @property {TranscriptionAxis} transcription
 * @property {CaptureAxis} capture
 * @property {true} [attestations_truncated]
 * @property {string} says
 * @property {ConnectionAxis} [connection]
 */
/** R20: the standings by content id. @typedef {{[contentId: string]: Standing}} Standings */
/** R23: what the transcription act is handed (the plane stamps `transcriber` and `viewer`). @typedef {{bundleId?: unknown, extent?: unknown, text?: unknown, transcriber?: unknown, viewer?: unknown, at?: unknown}} TranscribeArgs */
/**
 * R24: a typing recorded (or found).
 * @typedef {{ok: true, minted: boolean, content_id: string, bundle_id: string, capture_sha: string, extent_kind: string, extent: Extent,
 *   ref: string, transcriber: string, text_sha256: string, bytes: number, chain: Chain, chain_says: string, derivation_cap: string | null,
 *   transcription: TranscriptionAxis | null, says: string}} Transcribed
 */
/** R25: what the attestation of a typing is handed (the plane stamps `attestor` and `viewer`). @typedef {{contentId?: unknown, attestor?: unknown, viewer?: unknown, at?: unknown, note?: unknown}} TranscriptionAttestArgs */
/**
 * R25: a typing attested: the ceiling before and after.
 * @typedef {{ok: true, content_id: string, transcriber: string, attestor: string, at: string, extent: AttestExtent | null,
 *   ceiling_before: TranscriptionAxis | null, transcription: TranscriptionAxis | null, says: string}} TranscriptionAttested
 */
/** R26: what one typing's read is handed. @typedef {{id?: unknown, viewer?: unknown}} TranscriptionReadArgs */
/** R26: one attestation of a typing, the typist's own not counting. @typedef {{attestor: string, at: string, note: string | null, counts: boolean}} TypingAttestationRead */
/**
 * R26: one typing, its text and its attestations.
 * @typedef {{ok: true, content_id: string, bundle_id: string, capture_sha: string, extent_kind: string | null, extent: Extent | null,
 *   ref: string | null, transcriber: string, at: string, text: string, text_sha256: string, chain: Chain | null, chain_says: string,
 *   derivation_cap: string | null, transcription: TranscriptionAxis | null, attestations: TypingAttestationRead[],
 *   attestations_truncated?: true, says: string}} TranscriptionReadAnswer
 */
/** R57: what the typings' listing is handed. @typedef {{bundleId?: unknown, limit?: unknown, after?: unknown, viewer?: unknown}} TranscriptionsOfArgs */
/**
 * R57: the listing refused.
 * @typedef {{ok: false, reason: "NO_TARGET", detail: string}
 *   | {ok: false, reason: "NO_SUCH_BUNDLE", target: string, detail: string}
 *   | {ok: false, reason: "NOT_A_DOCUMENT", target: string, target_type: string, detail: string}} TranscriptionsRefusal
 */
/**
 * R57: one typing as listed.
 * @typedef {{content_id: string, bundle_id: string, capture_sha: string, extent_kind: string, extent: Extent | null, ref: string,
 *   transcriber: string, at: string, text_sha256: string, attestations: {attestor: string, at: string, counts: boolean}[]}} TypingListed
 */
/**
 * R57: a page of a document's typings.
 * @typedef {{ok: true, bundle_id: string, transcriptions: TypingListed[], count: number, limit: number, after: string | null,
 *   truncated: boolean, cursor: string | null, attestations_truncated?: true}} TranscriptionsPage
 */
/** R46: a passage's text not held, and why. @typedef {{text: null, reason: string, why: string, searched?: Searched}} PassageNotHeld */
/** R46, R60: a passage's text held, or not and why. @typedef {{text: string, searched?: Searched} | PassageNotHeld} PassageHeld */
/** R52: a `content` row as the cells read reads it. @typedef {{content_id: string, capture_sha: string, extent_kind: string, extent: string, stale: number}} CellsRow */
/** R52: no cells answered, and why. @typedef {{cells: null, reason: string, why: string}} CellsNotRead */
/**
 * R52: the typed cells of a held sheet row inside its extent, the rows made from a held file (`interpreted`), and where a
 * range over the call's bound stopped; or none and why.
 * @typedef {{content_id: string, capture_sha: string, extent_kind: string, extent: Extent | null, cells: TypedCellAt[],
 *   interpreted?: {sheet: string, from_row: number | null | undefined, to_row: number | null | undefined}, cells_truncated?: true, next_row?: number}
 *   | CellsNotRead} CellsRead
 */
/**
 * R53: an office capture's statement of its own authorship, each as the file writes it, or none and why.
 * @typedef {{capture_sha: string, metadata: {author: string | null, lastModifiedBy: string | null, created: string | null, modified: string | null, source: string | null}}
 *   | {metadata: null, reason: string, why: string}} OfficeMetadataRead
 */
/**
 * R32: a crop refused, with the reason and what it names.
 * @typedef {{ok: false, reason: "NO_SUCH_CONTENT", target: string | null, detail: string}
 *   | {ok: false, reason: "CROP_NOT_A_PAGE_IMAGE", content_id: string, extent_kind: string, detail: string}
 *   | {ok: false, reason: "CROP_NO_EVIDENCE_STORE", content_id: string, detail: string}
 *   | {ok: false, reason: "CROP_CAPTURE_NOT_HELD", content_id: string, capture_sha: string, detail: string}
 *   | {ok: false, reason: "CROP_NOT_DERIVABLE", content_id: string, derived: true, pdf_pixels_reason: string | null, pdf_pixels_why: string | null, detail: string}
 *   | {ok: false, reason: "CROP_CAPTURE_MISMATCH", content_id: string, capture_sha: string, cropped_from: string | null, detail: string}} CropRefused
 */
/**
 * R32, N119: a crop served as a derived rendition: `pdf-pixels`' crop (its `Crop`), its file as standard base64.
 * @typedef {object} CropServed
 * @property {true} ok
 * @property {true} derived
 * @property {"crop"} rendition
 * @property {string} why
 * @property {{kind: "image", page: number, rect: number[]}} of
 * @property {string} capture_sha256
 * @property {{name: string | null, axis_aligned: boolean, filters: string[]}} placement
 * @property {string} route
 * @property {string} mediaType
 * @property {number | null} width
 * @property {number | null} height
 * @property {true | null} upright
 * @property {string} file_sha256
 * @property {string} [pixels_sha256]
 * @property {string} bytes_base64
 * @property {string} content_id
 * @property {string} capture_sha
 * @property {string} says
 */
/** R17: what the fixed-key read is handed. @typedef {{id?: unknown, viewer?: unknown, extras?: unknown}} ContentReadArgs */
/**
 * R17: the fixed-key read refused.
 * @typedef {{ok: false, reason: "FIXED_KEY_ONLY", rejected: unknown[], detail: string}
 *   | {ok: false, reason: "NO_ID", detail: string}
 *   | {ok: false, reason: "NO_SUCH_CONTENT", target: string, detail: string}} ContentReadRefusal
 */
/** R19: one attestation that bears on a row. @typedef {{attestor: string, at: string, extent: AttestExtent | StoredAttestExtent | null, stale: boolean}} BearingAttestation */
/**
 * R19: the fixed-key read's answer: the row's standing, the connection axis named as absent, and the attestations.
 * @typedef {object} ContentReadAnswer
 * @property {true} ok
 * @property {string} content_id
 * @property {string} bundle_id
 * @property {string} capture_sha
 * @property {string} extent_kind
 * @property {Extent} extent
 * @property {string} ref
 * @property {Chain | null} chain
 * @property {string | null} [part_kind]
 * @property {string | null} derivation_cap
 * @property {number | null} page_count
 * @property {string} minted_by
 * @property {string} at
 * @property {boolean} stale
 * @property {string} cited_as
 * @property {MintLabel} mint
 * @property {TranscriptionAxis} transcription
 * @property {true} [attestations_truncated]
 * @property {string} says
 * @property {ConnectionAxis} connection
 * @property {CaptureAxis} capture
 * @property {{covering: BearingAttestation[], all: BearingAttestation[], count: number, truncated?: true, why: string}} attestations
 */
/** R22, R41: what `markStale` is handed beside the capture and chain. @typedef {{unitsBefore?: UnitsGiven | null, unitsAfter?: UnitsGiven | null}} MarkStaleOptions */
/**
 * R41: one row a re-read staled whose passage it affects or cannot tell.
 * @typedef {{content_id: string, bundle_id: string, capture_sha: string, ref: string, grade: GradeName, affects: Affects,
 *   reason: string, why: string, found_at: FoundAt | null, similarity: number | null, stale: true, searched?: Searched}} StaleRow
 */
/**
 * R41: the notice each stale listener is called with, once per re-read.
 * @typedef {{capture_sha: string, chain: Chain, staled: number, graded: number, rows: StaleRow[], ungraded: number, ungraded_after: string | null,
 *   ungraded_affects: "undetermined" | null, ungraded_why: string | null, says: string}} StaleNotice
 */

export * from "./extent.mjs";
export { CONTENT_SCHEMA, CONTENT_TABLES } from "./schema.mjs";
export { VERSION_NOTICE_ADDRESSES_MAX, VERSION_NOTICE_STATES, VERSION_NOTICE_GRADES, VERSION_NOTICE_SIMILAR, typedCellsAt }
  from "./notice.mjs";
export { CONTENT_MINTED_BY_PLANE, CONTENT_MINT_STATES, contentMintState };
export { TRANSCRIBE_CHECKS, VERSION_NOTICE_CHECKS } from "./checks.mjs";
export { contentOps } from "./ops.mjs";

/** The one bound on a typing (R23, C-52.7): the per-unit cap one passage of the text index is stored to
 *  (`CAPTURE_TEXT_UNIT_CAP`, M-20's 131,072 B). Refused over it, never truncated. @type {number} */
export const TRANSCRIPTION_MAX_BYTES = 128 * 1024;
/** C-52.10 (R25, R43; DEC-88): the longest note an attestation keeps, in characters (code points). @type {number} */
export const ATTEST_NOTE_MAX = 2000;
/** The attestation reads' page bound (CPDF-10): enough to work with on a screen, far short of a dump. @type {number} */
export const TEXT_SOURCE_LIMIT_DEFAULT = 200;
/** @type {number} */
export const TEXT_SOURCE_LIMIT_MAX = 5000;
/** R17: `op=content` is FIXED-KEY; these are the only parameters it understands. R18 (D-675): the plane's own
 *  `store` parameter names which Durable Object the call reached and nothing inside it, so it is accepted. @type {Set<string>} */
export const CONTENT_READ_PARAMS = new Set(["id", "viewer", "store"]);
/** R20: how many content rows one `standings` read resolves. @type {number} */
export const CONTENT_EARNED_MAX = 200;
/** R41 (N117): how many of the rows one re-read stales are read back and graded, in ONE read, inside the writer's
 *  transaction. The rest are marked by the same one UPDATE, counted by the same read, and told as ungraded. @type {number} */
export const STALE_GRADED_MAX = 200;
/** R57: how many typings one `transcriptions` read lists by default, and at most. @type {number} */
export const TRANSCRIPTIONS_LIMIT_DEFAULT = 50;
/** @type {number} */
export const TRANSCRIPTIONS_LIMIT_MAX = 200;
/** R46, R60: one page of a capture's units is read at most this many characters of text (extraction R93's page, about 1 MiB), the pages
 *  followed by `next` until the reading's last unit, so a reading of more than 4,096 units is read whole and never from its first page alone. @type {number} */
export const UNITS_PAGE_CHARS = 1048576;
/** R46, R60: the most unit text one capture's held units are read to (32 MiB of characters, `READ_BOUNDS` content.held_text_chars). Past it the reading is held as
 *  `partial` with `searched` naming how far it was read, never as `whole`, so a document too large to hold in one object is stated and not graded
 *  as if it were all read. @type {number} */
export const HELD_TEXT_CHARS_MAX = boundOf("content", "held_text_chars");
/** R58: how many pages of units a lookup of a unit's kind scans (one capture, 16 MiB of unit text) before it answers that the reading names none. @type {number} */
export const KIND_SCAN_PAGES_MAX = boundOf("content", "kind_scan_pages");
/** R59: the bytes a crop reads from a capture at a time through `readRange`. */
const RANGE_BYTES = 8 * 1048576;
/** R51: the figures this module reports for `op=stats` and purge's proof, through record-core's `registerCounts`. @type {readonly string[]} */
export const CONTENT_COUNT_KEYS = Object.freeze(["content", "contentStale"]);

/** A plain object (truthy, an object, not a list), read member by member. @param {unknown} v @returns {v is Members} */
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
/** One read's memo of the captures' text units (R47): a Map the caller holds. @param {unknown} m @returns {m is NoticeMemo} */
const isMemo = (m) => m instanceof Map;
/** A fresh memo for one read (R47). @returns {NoticeMemo} */
const freshMemo = () => new Map([]);
/** A list's entries, or null for anything that is not a list (`Array.isArray`). @param {unknown} v @returns {readonly unknown[] | null} */
const listOf = (v) => (Array.isArray(v) ? /** @type {readonly unknown[]} a list read entry by entry, each entry as given */ (v) : null);
/** R41: a registered stale listener's own check, restating `listenerRefusal`'s (any function may be a listener).
 *  @param {unknown} v @returns {v is (notice: StaleNotice) => unknown} */
const isStaleListenerFn = (v) => typeof v === "function";
/** C-52.10: what is wrong with an attestor's note, or null when it is one: a string with something other than white
 *  space in it, at most `ATTEST_NOTE_MAX` characters.
 *  @param {unknown} note @returns {string | null} */
const noteFault = (note) =>
  note === undefined || note === null ? word("content.text.carries_note")
  : typeof note !== "string" ? word("content.text.carries_note_text", { note: String(Array.isArray(note) ? "a list" : typeof note) })
  : !note.trim() ? word("content.text.carries_note_2")
  : [...note].length > ATTEST_NOTE_MAX ? word("content.text.carries_note_characters", { note: String([...note].length), attest_note_max: String(ATTEST_NOTE_MAX) })
  : null;
/** One of this module's JSON columns, parsed, or null where it is null or does not parse. @param {string | null | undefined} s @returns {unknown} */
const safeJson = (s) => { try { return s == null ? null : JSON.parse(s); } catch { return null; } };
/** A stored extent's fields (R2, R45: this module's own column, canonical JSON of an object), or null. @param {string | null} s @returns {Members | null} */
const storedFields = (s) => /** @type {Members | null} a stored canonical extent (R2, R45: this module's own column) */ (safeJson(s));
/** A stored extent (R2, R45: this module's own column), or null. @param {string | null} s @returns {Extent | null} */
const storedExtent = (s) => /** @type {Extent | null} a stored canonical extent (R2, R45: this module's own column) */ (safeJson(s));
/** A stored chain (R12: this module's own column, the chain as it stood at mint), or null. @param {string | null} s @returns {Chain | null} */
const storedChain = (s) => /** @type {Chain | null} a stored chain (R12, R43: this module's own column) */ (safeJson(s));
const ROW_COLS = `content_id, capture_sha, bundle_id, extent_kind, extent, ref, chain, derivation_cap, page_count,
                  minted_by, at, stale, cited_as`;

/** R16 — THE MINT LABEL, derived in ONE place and put on every surface that shows a content row (SK-7, Bob's 5.7).
 *  Present on EVERY row, not only machine-minted ones: a key that appears only when the answer is "machine" makes
 *  absence carry the meaning. `machine_work` is the plane's own answer and `says` the published sentence.
 *  @template T
 *  @param {T} mintedBy the row's `minted_by`, as stored or handed
 *  @returns {{by: T | null, state: ContentMintState, machine_work: boolean, says: string}} */
export function mintLabel(mintedBy) {
  const state = contentMintState(mintedBy);
  return { by: mintedBy ?? null, state, machine_work: state === "machine_marked", says: CONTENT_MINT_STATES[state] };
}

/** THE TARGET a content row presents to `text-chain` (R21): `{}` for `document` (a page attestation does not cover
 *  a whole-document row, by `extentCovers`' own rule), the page and rect of a `pdf-page` or an image on a PDF page,
 *  and null for a kind whose coverage this module cannot evaluate, which is never answered with the whole
 *  document's ceiling.
 *  @param {string} kind @param {unknown} extent the row's extent, read member by member @returns {ContentTarget | null} */
function contentTarget(kind, extent) {
  if (kind === "document") return {};
  /** @type {Members} */
  const e = isObj(extent) ? extent : {};
  const page = e.page;
  if (kind === "pdf-page" || (kind === "image" && Number.isInteger(page)))
    return { page: typeof page === "number" && Number.isInteger(page) ? page : null, rect: listOf(e.rect) };
  return null;
}

/** THE ATTESTATION EXTENT OF A TRANSCRIPTION: exactly the portion the member typed, in `checkAttestation`'s grammar,
 *  so `extentCovers` answers the question it always answers. Null for a portion no attestation could scope (R23's
 *  C-52.5, refused before a typing of one can exist).
 *  @param {string} kind @param {unknown} extent the row's extent, read member by member @returns {AttestExtent | null} */
function transcriptionAttestExtent(kind, extent) {
  /** @type {Members} */
  const e = isObj(extent) ? extent : {};
  if (kind === "document") return { kind: "document" };
  const page = e.page, rect = listOf(e.rect);
  if ((kind === "pdf-page" || kind === "image") && typeof page === "number" && Number.isInteger(page) && page >= 0)
    return rect && rect.length === 4
      ? { kind: "region", source: { kind: "pdf-page", ref: `p${page}`, page, rect } }
      : { kind: "page", page };
  return null;
}

/** The wire form of a stored text attestation row, in ONE place.
 *  @param {{extent_kind: string, extent_page: number | null, extent_rect: string | null}} a @returns {StoredAttestExtent} */
function attestationShape(a) {
  return a.extent_kind === "document" ? { kind: "document" }
       : a.extent_kind === "page" ? { kind: "page", page: a.extent_page }
       : { kind: "region", source: { kind: "pdf-page", ref: `p${a.extent_page}`, page: a.extent_page,
                                     rect: safeJson(a.extent_rect) } };
}

/** R21/R25: what a transcription's attestations may raise — every attestation by somebody OTHER than the typist,
 *  scoped to the typed portion. Excluded here as well as refused at the act, so a row that somehow held one still
 *  could not rise on one member's word.
 *  @param {TypingHeld | null | undefined} tx @param {string} kind @param {unknown} extent the row's extent @returns {Covering[]} */
function transcriptionCovering(tx, kind, extent) {
  const scope = transcriptionAttestExtent(kind, extent);
  if (!tx || !scope) return [];
  return tx.attestations.filter((a) => a.attestor !== tx.transcriber)
    .map((a) => ({ member: a.attestor, at: a.at, extent: scope }));
}

/** @param {unknown} extent @returns {string} */
const staleSays = (extent) =>
  word("content.text.passage_cited_stood", { extent: String(describeExtent(extent)) });

/** R58 (`extraction` R107): the closed list of the kinds a unit names and the word a member reads for each; `body` is the unmarked one. @type {Readonly<{body: string, footnote: string, endnote: string, header: string, footer: string, comment: string, tracked_deletion: string, text_box: string, speaker_note: string, master_text: string, cell_note: string}>} */
export const PART_KIND_WORDS = Object.freeze({
  body: localize("content.part_kind.body", "body"),
  footnote: localize("content.part_kind.footnote", "footnote"),
  endnote: localize("content.part_kind.endnote", "endnote"),
  header: localize("content.part_kind.header", "header"),
  footer: localize("content.part_kind.footer", "footer"),
  comment: localize("content.part_kind.comment", "comment"),
  tracked_deletion: localize("content.part_kind.tracked_deletion", "tracked deletion"),
  text_box: localize("content.part_kind.text_box", "text box"),
  speaker_note: localize("content.part_kind.speaker_note", "speaker note"),
  master_text: localize("content.part_kind.master_text", "master text"),
  cell_note: localize("content.part_kind.cell_note", "cell note"),
});
/** R58: the kinds a unit may name. @typedef {"body" | "footnote" | "endnote" | "header" | "footer" | "comment" | "tracked_deletion" | "text_box" | "speaker_note" | "master_text" | "cell_note"} PartKind */
/** R58: whether `k` is a kind in the closed list (an own name of `PART_KIND_WORDS`). @param {unknown} k @returns {k is PartKind} */
const isPartKind = (k) => typeof k === "string" && Object.keys(PART_KIND_WORDS).includes(k);
/** R58: a row's human form with its part's kind beside the extent, for a kind other than `body`.
 *  @param {string} ref @param {string | null} kind @returns {string} */
const refWithKind = (ref, kind) => (kind && kind !== "body" && isPartKind(kind) && PART_KIND_WORDS[kind]
  ? localize("content.ref.with_part_kind", "{ref} ({kind})", { ref: String(ref), kind: String(PART_KIND_WORDS[kind]) }) : ref);

export class Content {
  /** @param {ContentOptions} options */
  constructor({ storage, record, membership, provenance, extraction, now = null, readRange = null }) {
    /** @type {ContentStorage} */
    this.storage = storage;
    /** @type {MemberSqlHandle} */
    this.sql = storage.sql;
    /** @type {RecordCore} */
    this.record = record;
    /** @type {Membership} */
    this.membership = membership;
    /** @type {ProvenanceSeam} */
    this.provenance = provenance;
    /** @type {ExtractionSeam} */
    this.extraction = extraction;
    /** @type {() => string} the module's clock, an ISO instant */
    this.now = typeof now === "function" ? now : () => new Date().toISOString();
    /* R59: `acquisition.readRange` (its R113), handed in as `deps.readRange` (a test's own, or acquisition's): a capture's bytes by its whole digest */
    /** @type {ReadRange} */
    this.readRange = typeof readRange === "function" ? readRange : acquisitionReadRange;
    /** @type {StaleListener[]} */
    this.staleListeners = [];
  }

  /** @param {string} q @param {...unknown} a @returns {SqlRow[]} */
  #rows(q, ...a) { return [...this.sql.exec(q, ...a)]; }
  /** @param {string} q @param {...unknown} a @returns {SqlRow | null} */
  #one(q, ...a) { const r = this.#rows(q, ...a); return r.length ? r[0] ?? null : null; }

  /** The module's tables (R39), with the migrations an earlier store's shape needs. @returns {void} */
  migrate() { migrateContent(this.sql); }

  /** R37: may `viewer` see bundle `bundleId`? membership's one predicate (its R43) over record-core's `bundles` read
   *  contract (its R37). An absent or unrecognised viewer sees nothing (the predicate's deny arm).
   *  @param {unknown} bundleId bound as SQLite binds it @param {unknown} viewer @returns {boolean} */
  sees(bundleId, viewer) {
    const gate = viewerPredicate(viewer);
    if (gate.scope === "DENY") return false;
    return !!this.#one(`SELECT 1 AS x FROM bundles b WHERE b.bundle_id=? AND (${gate.sql})`, bundleId, ...gate.args);
  }

  /** @param {unknown} viewer @returns {(id: string | null) => string | null} */
  #redactor(viewer) {
    const gate = viewerPredicate(viewer);
    if (gate.scope === "member") return (id) => id ?? null;
    if (gate.scope === "DENY") return (id) => (id ? null : id ?? null);
    /** @type {Map<string, boolean>} */
    const memo = new Map([]);
    return (id) => {
      if (!id) return id ?? null;
      if (!memo.has(id)) memo.set(id, this.sees(id, viewer));
      return memo.get(id) ? id : null;
    };
  }

  /** @param {string} bundleId @returns {string | null} */
  #typeOf(bundleId) {
    const b = this.record.bundleInfo(bundleId);
    return b ? normalizeType(b.type) : null;
  }

  /* ===================================================================== *
   * THE CAPTURE A CITATION ADDRESSES (R11; D-580, K49).
   * ===================================================================== */

  /** R11: a non-empty `authored` capture held for the bundle wins, and one NOT held answers null — never replaced by a
   *  resolved one, which would mint a row against bytes the member did not name. Otherwise the bundle's FIRST-HELD
   *  capture by `provenance.capturesOf` (this instance's own clock, never a document's stated date), never the newest:
   *  the answer must be stable under later captures, or a resolver would re-point an authored citation at bytes the
   *  member never read (Bob, 2026-09-14, 5.8). A document intaken with a provenance document and no register row has
   *  its captures only on its readings; those are asked only when provenance holds none, in the readings' own order
   *  (never compared with the register's clock, D-580). No capture held answers null, stated by the caller.
   *  @param {unknown} bundleId @param {unknown} [authored] @returns {string | null} */
  captureFor(bundleId, authored = null) {
    if (typeof bundleId !== "string" || !bundleId) return null;
    const held = this.provenance.capturesOf(bundleId).map((c) => c.capture_sha);
    const read = () => (this.extraction.capturesReadFor(bundleId) || []).map((c) => (typeof c === "string" ? c : c.capture_sha));
    if (typeof authored === "string" && authored.trim()) {
      const a = authored.trim();
      return held.includes(a) || read().includes(a) ? a : null;
    }
    if (held.length) return held[0] ?? null;
    const r = read();
    return r.length ? r[0] ?? null : null;
  }

  /* ===================================================================== *
   * A CAPTURE'S HELD UNITS (R46, R60; extraction R36, R93, R107).
   * ===================================================================== */

  /** Every unit of a capture, read page by page (extraction's `unitsOf` answers at most a page and `next` when more follows; a reading of more
   *  than 4,096 units is read whole by following it), with the index's own state and counters from the first page. Followed no further than
   *  `HELD_TEXT_CHARS_MAX` characters of text, or while a page makes progress: a reading stopped there is held `partial` (never `whole`) with
   *  `read_through` the units read and `total` the units written, so the answer says how far it was read. Throws what `unitsOf` throws.
   *  @param {string} captureSha @returns {UnitsPageGiven} */
  #rawUnits(captureSha) {
    let page = this.extraction.unitsOf(captureSha, { maxBytes: UNITS_PAGE_CHARS });
    /** @type {UnitsPageGiven} */
    const head = page && typeof page === "object" ? page : { units: [], state: null };
    /** @type {UnitGiven[]} */
    const units = [];
    let chars = 0, cut = false;
    for (;;) {
      const us = page && Array.isArray(page.units) ? page.units : [];
      for (const u of us) { units.push(u); chars += u && typeof u.text === "string" ? u.text.length : 0; }
      const next = page && Number.isInteger(page.next) ? page.next : null;
      if (next === null) break;
      if (chars > HELD_TEXT_CHARS_MAX) { cut = true; break; }
      page = this.extraction.unitsOf(captureSha, { after: next, maxBytes: UNITS_PAGE_CHARS });
      if (!page || !Array.isArray(page.units) || !page.units.length) { cut = true; break; }
    }
    const written = head.counts && head.counts.written;
    return { ...head, units,
             ...(cut ? { state: "partial", read_through: units.length,
                         total: typeof written === "number" && Number.isInteger(written) ? written : null } : {}) };
  }

  /** R58: the kind of the unit stored at exactly each of `rows`' extents (`{capture_sha, extent_kind, extent}`, `extent` JSON or object), read through
   *  `unitsOf` page by page until every one is found or `KIND_SCAN_PAGES_MAX` pages are read: a Map keyed `<sha>\u0000<canonical extent>` to the
   *  kind in the closed list, or `null` where the unit names none or none is held there (a reading stored before the kind: undetermined, never `body`).
   *  A document, a PDF page and an image carry no kind and are not looked up. An element carried as chunks is its first chunk's. Never throws.
   *  @param {readonly KindedRow[]} rows @param {Map<string, string | null> | null} [memo] @returns {Map<string, string | null>} */
  #partKinds(rows, memo = null) {
    /** @type {Map<string, string | null>} */
    const out = new Map([]);
    /** @type {Map<string, Map<string, RunAddress>>} */
    const want = new Map([]);
    for (const r of rows) {
      if (!r || r.extent_kind === "document" || r.extent_kind === "pdf-page" || r.extent_kind === "image") continue;
      const ext = typeof r.extent === "string" ? safeJson(r.extent) : r.extent;
      if (!isObj(ext)) continue;
      const full = { ...ext, kind: r.extent_kind };
      const key = `${r.capture_sha}\u0000${canonicalExtent(full)}`;
      if (memo && memo.has(`kind\u0000${key}`)) { out.set(key, memo.get(`kind\u0000${key}`) ?? null); continue; }
      if (!want.has(r.capture_sha)) want.set(r.capture_sha, new Map([]));
      want.get(r.capture_sha)?.set(key, splitRun(full));
      out.set(key, null);
    }
    for (const [sha, wanted] of want) {
      try {
        /** @type {number | null | undefined} */
        let after = null;
        for (let pages = 0; pages < KIND_SCAN_PAGES_MAX && wanted.size; pages++) {
          const page = this.extraction.unitsOf(sha, after === null ? { maxBytes: UNITS_PAGE_CHARS } : { after, maxBytes: UNITS_PAGE_CHARS });
          for (const u of page && Array.isArray(page.units) ? page.units : []) {
            if (!u || typeof u !== "object") continue;
            const at = splitRun(u.extent);
            const named = typeof u.kind === "string" && isPartKind(u.kind) && PART_KIND_WORDS[u.kind] ? u.kind : null;
            for (const [key, w] of wanted)
              if (w.extent === at.extent && (w.run === null ? at.run === null || at.run === 0 : at.run === w.run)) { out.set(key, named); wanted.delete(key); }
          }
          after = page && Number.isInteger(page.next) ? page.next : null;
          if (after === null) break;
        }
      } catch { /* a reading that cannot be read names no kind */ }
    }
    if (memo) for (const [key, kind] of out) memo.set(`kind\u0000${key}`, kind);
    return out;
  }

  /* ===================================================================== *
   * THE CAPTURE'S CONTEXT (K73 (1); R7, R12, R30): everything the checker needs about a capture, from ONE read of the
   * persisted reading (extraction R30), so the write path and every later caller ask the same question the same way.
   * ===================================================================== */

  /** R42: a capture's context, from one read of its persisted reading (extraction R30); `searched` false leaves out
   *  how far a reading not held whole was searched (R60).
   *  @param {string | undefined} captureSha @param {{searched?: boolean}} [options] @returns {CaptureContext} */
  contentContextFor(captureSha, { searched: withSearched = true } = {}) {
    const r = this.extraction.readingOf(captureSha);
    const held = !!r;
    /** @type {HeldReading | null} */
    const reading = r ? { text_source: r.chain ?? null, page_count: r.pageCount ?? null,
                          ...(r.containerExtent !== undefined ? { container_extent: r.containerExtent } : {}),
                          text_container: r.textContainer ?? null,
                          page_boxes: r.pageBoxes ?? (isObj(r.reading) ? r.reading.page_boxes ?? null : null) } : null;
    const container = Object.assign(this.#containerExtentFor(captureSha, reading),
      containerKindOf(reading, r ? r.captureFormat ?? null : null, held));
    const searched = held && withSearched ? this.#searchedFor(captureSha) : null;
    return { chain: chainOfReading(reading), pageCount: this.#pageSetFor(captureSha, reading),
             pageBoxes: reading ? reading.page_boxes ?? null : null, container, ...(searched ? { searched } : {}) };
  }

  /** R60: `{through, total}` for a capture whose reading is not whole (`searchedOf`), asked of the index's state alone (a page past every unit, so no
   *  text is read), else null. Never throws.
   *  @param {string | undefined} captureSha @returns {Searched | null} */
  #searchedFor(captureSha) {
    try { return searchedOf(normUnits(this.extraction.unitsOf(captureSha, { after: Number.MAX_SAFE_INTEGER }))); } catch { return null; }
  }

  /** THE CAPTURE'S PAGE SET (CAP-9 / D-345): the reading's own page count wins outright where it exists. Where there
   *  is none it answers from what the record actually holds: the pages the chain's scoped steps name, unioned with the
   *  pages any attestation covers (aggregated in SQL, never walked: attestations per capture are unbounded), as the
   *  highest page seen plus one. None is NULL: undetermined and stated, never a refusal (a fence tighter than its rule
   *  would push a member toward citing the whole document, which claims MORE).
   *  @param {string | undefined} captureSha @param {HeldReading | null} reading @returns {number | null} */
  #pageSetFor(captureSha, reading) {
    const stored = reading && typeof reading === "object" ? reading.page_count : undefined;
    if (typeof stored === "number" && Number.isInteger(stored) && stored > 0) return stored;
    let max = -1;
    const chain = chainOfReading(reading);
    for (const step of Array.isArray(chain) ? chain : []) {
      const e = step && typeof step === "object" ? step.extent : null;
      const pages = isObj(e) ? listOf(e.pages) : null;
      if (!isObj(e) || e.kind !== "pages" || !pages) continue;
      for (const p of pages) if (typeof p === "number" && Number.isInteger(p) && p > max) max = p;
    }
    const m = this.#one(`SELECT max(extent_page) AS hi FROM text_attestations WHERE capture_sha=? AND extent_page IS NOT NULL`,
                        captureSha);
    const hi = m ? m.hi : null;
    if (typeof hi === "number" && Number.isInteger(hi) && hi > max) max = hi;
    return max < 0 ? null : max + 1;
  }

  /** REC-85 / CAP-12 / FW-19 / D-420 — THE CONTAINER'S OWN EXTENT, as the reading holds it: the sheets, the paragraph
   *  count, the slide list, the table and image lists. The stored figure or nothing: nothing in the record names a
   *  sheet, paragraph or shape except a member's own citation, and deriving a container from what was cited would let
   *  the first citation define the workbook. EVERY ABSENCE IS STATED WITH THE EMPTY LEVEL NAMED, and a level the
   *  container has no notion of is not reported as a gap. An empty `tables` or `images` list is a MEASURED ZERO.
   *  @param {string | undefined} captureSha @param {HeldReading | null} reading */
  #containerExtentFor(captureSha, reading) {
    const held = reading && typeof reading === "object" && reading.container_extent
      && typeof reading.container_extent === "object" ? reading.container_extent : null;
    const sheets = held && Array.isArray(held.sheets) && held.sheets.length ? held.sheets : null;
    const paragraphs = held && typeof held.paragraphs === "number" && Number.isInteger(held.paragraphs) && held.paragraphs > 0 ? held.paragraphs : null;
    const slides = held && Array.isArray(held.slides) && held.slides.length ? held.slides : null;
    const tables = held && Array.isArray(held.tables) ? held.tables : null;
    const images = held && Array.isArray(held.images) ? held.images : null;
    const notion = held && Array.isArray(held.levels) ? held.levels : [];
    /** @type {string[]} */
    const missing = [];
    if (notion.includes("sheets") && !sheets) missing.push(word("content.push.workbook_sheet_list"));
    if (notion.includes("paragraphs") && paragraphs === null) missing.push(word("content.push.paragraph_count"));
    if (notion.includes("slides") && !slides) missing.push(word("content.push.deck_slide_list"));
    if (notion.includes("tables") && !tables) missing.push(word("content.push.document_table_list"));
    if (notion.includes("images") && !images) missing.push(word("content.push.container_image_list"));
    if (held && notion.includes("paragraphs") && !notion.includes("tables"))
      missing.push(localize("content.index.document_table_list_before_wire", "the document's table list (this capture was acquired before the wire carried it — FW-19)"));
    if (held && notion.length && !notion.includes("images"))
      missing.push(localize("content.index.container_image_list_before_wire", "the container's image list (this capture was acquired before the wire carried it — FW-19)"));
    if (sheets && !sheets.some((s) => Number.isInteger(s && s.rows) || Number.isInteger(s && s.cols)))
      missing.push(localize("content.index.every_sheet_row_column_extent", "every sheet's row and column extent (this capture was acquired before the wire read that figure, or its format fixes no grid — OpenDocument sets no maximum table size, so a .ods workbook states a NULL bound rather than borrowing one — D-359), so an unknown SHEET is bounded and a cell within a known sheet is not"));
    if (slides && !slides.some((s) => Number.isInteger(s && s.shapes)))
      missing.push(localize("content.index.every_slide_shape_count", "every slide's shape count (this capture was acquired before the wire read that figure, no slide's part in it could be read, or the deck was over the text size bound and only its length was read — D-359, COFF-13), so a slide past the deck is bounded and a shape within a known slide is not"));
    if (!held) missing.push(localize("content.index.container_own_extent_absent", "the container's own extent — no sheet list, paragraph count or slide list was persisted for this capture, and, if it is a PDF, no list of the images its pages paint (a PDF acquired before D-420 carries none)"));
    const containerName = held && typeof held.container === "string" ? held.container : null;
    const pdfImages = containerName === "pdf" && images ? images : null;
    const short = `${String(captureSha).slice(0, 12)}…`;
    const pageImagesWhy = pdfImages ? null
      : containerName === "pdf"
        ? word("content.text.record_holds_list", { short: String(short), recorded: String(held && typeof held.images_why === "string" ? held.images_why.slice(0, 120) : "no reason recorded") })
        : held
          ? localize("content.index.capture_short_is_itemised_as", "capture {short} is itemised as a {v1} and not as a PDF, so this record holds no list of images painted on its pages and whether an image is painted at this address is UNDETERMINED and stated, not refused", { short: String(short), v1: String(containerName || "container") })
          : localize("content.index.this_record_holds_no_list", "this record holds no list of the images the pages of capture {short} paint — a PDF acquired before D-420 persisted none, and nothing was persisted at all for a capture no format entry itemised — so whether an image is painted at this address is UNDETERMINED and stated, not refused. Re-acquiring the document records the list", { short: String(short) });
    return {
      sheets, paragraphs, slides, tables, images,
      container_name: containerName, page_images_why: pageImagesWhy,
      held: !!(sheets || paragraphs !== null || slides || tables || images),
      empty_level: missing.length ? missing.join("; ") : null,
      why: missing.length
        ? word("content.why.record_hold_capture", { missing: String(missing.join("; ")), short: String(short) })
        : localize("content.index.container_extent_format_entry", "the record holds this capture's container extent as the format entry itemised it at acquire (CAP-12), so an address outside it is refused by name and one inside it mints"),
    };
  }

  /* ===================================================================== *
   * THE CAPTURE'S TEXT ATTESTATIONS (CPDF-10; K73 (1)). A member's testimony that a document's text matches the image
   * of the page over a stated extent. Its refusals are `text-chain.checkAttestation`'s (C-35.10, C-35.11), `NO_READING`,
   * then the attestor's note (C-52.10, R43; DEC-88), all before anything is written. The chain is SNAPSHOTTED: an attestation is testimony about text AS IT STOOD, so a later re-read makes it `stale`, never
   * deleted — a member's testimony is not ours to remove.
   * ===================================================================== */

  /** R43: a member's attestation of a capture's text over an extent, recorded, or refused.
   *  @param {AttestTextArgs} [pkg] @returns {ChainRefusal | NoReading | TranscribeRefusal | TextAttested} */
  attestText(pkg = {}) {
    const sha = typeof pkg.captureSha === "string" ? pkg.captureSha : "";
    const given = { member: pkg.member, at: pkg.at || this.now(), extent: pkg.extent };
    const bad = checkAttestation(given);
    if (bad) return bad;
    const att = /** @type {AdmittedAttestation} admitted by `text-chain.checkAttestation` (C-35.10, C-35.11): a member, an instant and an extent of its grammar */ (given);
    const r = sha ? this.extraction.readingOf(sha) : null;
    const bundleId = r ? this.#readingBundle(sha) : null;
    if (!r)
      return { ok: false, reason: "NO_READING",
               detail: localize("content.index.nothing_in_this_store_has", "nothing in this store has been read at that capture hash, so there is no text to attest to. Attesting is about what a document SAYS, and this record does not yet hold what this one says") };
    /* The viewer is the control plane's stamp and it is asked (K134): a capture filed in a bundle the viewer may not
       see answers exactly as one never read; an absent stamp sees nothing. */
    if (!bundleId || !this.sees(bundleId, pkg.viewer))
      return { ok: false, reason: "NO_READING",
               detail: localize("content.index.nothing_in_this_store_has_2", "nothing in this store has been read at that capture hash, so there is no text to attest to. Attesting is about what a document SAYS, and this record does not yet hold what this one says") };
    /* DEC-49 REGION is-text-attest */
    const fault = noteFault(pkg.note);
    if (fault)
      return this.#transcribeRefusal("ATTEST_NO_NOTE",
        localize("content.index.this_attestation_fault_the_note", "this attestation {fault}. The note is the attestor's own words on what they compared — the page or passage read, and against what — and it is kept with the attestation, so a later reader can weigh it", { fault: String(fault) }),
        { capture_sha: sha, max_chars: ATTEST_NOTE_MAX });
    /* END DEC-49 REGION is-text-attest */
    const chain = r.chain ?? null;
    const e = att.extent;
    const page = e.kind === "page" ? e.page : (e.kind === "region" ? e.source.page : null);
    const rect = e.kind === "region" ? JSON.stringify(e.source.rect) : null;
    return this.record.transact(() => {
      /* ONE PER (capture, attestor, extent), A REPEAT REPLACING IT (R43). The table's key holds the page and rect, which
         are NULL for a document or page extent, and SQLite keys every NULL apart, so `INSERT OR REPLACE` alone would
         keep both: the held one is removed first, matched with `IS`. */
      this.sql.exec(
        `DELETE FROM text_attestations
          WHERE capture_sha=? AND attestor=? AND extent_kind=? AND extent_page IS ? AND extent_rect IS ?`,
        sha, att.member, e.kind, page, rect);
      this.sql.exec(
        `INSERT INTO text_attestations
           (capture_sha,bundle_id,attestor,at,extent_kind,extent_page,extent_rect,note,chain)
         VALUES (?,?,?,?,?,?,?,?,?)`,
        sha, bundleId, att.member, att.at, e.kind, page, rect,
        pkg.note,
        chain == null ? null : JSON.stringify(chain));
      return { ok: true, capture_sha: sha, attestor: att.member, at: att.at, extent: e,
               chain_at_attestation: chain,
               why: word("content.why.checked_text_against", { member: String(att.member), page: String(e.kind === "document"
                       ? word("content.why.whole_document") : e.kind === "page" ? `page ${e.page}` : localize("content.index.a_region_of_page", "a region of page {page}", { page: String(e.source.page) })) }) };
    });
  }

  /** The bundle a capture is filed in: its register home (provenance R48's read contract), else the reading's.
   *  @param {string} captureSha @returns {SqlValue | null | undefined} */
  #readingBundle(captureSha) {
    const reg = this.#one(`SELECT bundle_id FROM register WHERE capture_sha=?`, captureSha);
    if (reg) return reg.bundle_id;
    const has = this.#one(`SELECT name FROM sqlite_master WHERE type='table' AND name='readings'`);
    const rd = has ? this.#one(`SELECT bundle_id FROM readings WHERE capture_sha=?`, captureSha) : null;
    return rd ? rd.bundle_id : null;
  }

  /** Every attestation over a capture, bounded (a diligent group can produce hundreds over one scanned book), plus
   *  what they mean for a target region (`gradeCeiling`). A null chain on either side is not staleness. No digest is
   *  extraction's one `NO_SHA` answer (its R63; N285, K275): the code is minted there, never here.
   *  @param {unknown} captureSha @param {unknown} [target] the region a leg would cite (`gradeCeiling`'s target)
   *  @param {unknown} [viewer] @param {unknown} [limit] @returns {AttestationsRead | NoSha} */
  attestationsFor(captureSha, target = null, viewer = null, limit = null) {
    if (typeof captureSha !== "string" || !captureSha) return noSha("attestations are read by a capture sha256");
    const r = this.extraction.readingOf(captureSha);
    const chain = r ? r.chain ?? null : null;
    const live = chain == null ? null : JSON.stringify(chain);
    const keep = this.#redactor(viewer);
    const cap = Math.max(1, Math.min(Math.floor(Number(limit) || TEXT_SOURCE_LIMIT_DEFAULT), TEXT_SOURCE_LIMIT_MAX));
    const page = /** @type {TextAttestationRow[]} its rows (CPDF-10, R39: this module's own table) */ (this.#rows(
      `SELECT capture_sha, bundle_id, attestor, at, extent_kind, extent_page, extent_rect, note, chain
         FROM text_attestations WHERE capture_sha=? ORDER BY at, attestor LIMIT ?`, captureSha, cap + 1));
    const attestations = page.slice(0, cap).map((a) => ({
      bundle_id: keep(a.bundle_id), attestor: a.attestor, at: a.at, extent: attestationShape(a), note: a.note,
      stale: (a.chain != null && live != null && a.chain !== live),
      chain_at_attestation: safeJson(a.chain),
    }));
    const ceiling = gradeCeiling(chain, target,
      attestations.filter((a) => !a.stale).map((a) => ({ member: a.attestor, at: a.at, extent: a.extent })));
    return { ok: true, capture_sha: captureSha, count: attestations.length, limit: cap, truncated: page.length > cap,
             chain, chain_says: describeChain(chain), attestations, ceiling };
  }

  /* ===================================================================== *
   * MINT OR FIND (R12–R14; REC-82 / IC-83 / DEC-23 / D-164). Every write is `INSERT OR IGNORE`: an edge depends on
   * the row, so a re-promotion finds exactly what it found last time, and two members citing one passage land on ONE
   * row, whose `minted_by` and `at` record who FIRST cited it and when.
   * ===================================================================== */

  /** R12, R13: the row at `extent` over `captureSha`, minted or found, or R7's refusal; `context` (or `ctx`) the
   *  capture's context when the caller holds it.
   *  @param {MintArgs} args @returns {Minted | GrammarRefusal} */
  mint({ bundleId, captureSha, extent, mintedBy = CONTENT_MINTED_BY_PLANE, at = null, context = null, ctx = null }) {
    const c = context || ctx || this.contentContextFor(captureSha, { searched: false });
    const bad = checkContentExtent(extent, c);
    if (bad) return bad;
    const admitted = /** @type {Extent} admitted by this module's own grammar (R1, R7) */ (extent);
    /* FW-19 / IC-125: a `bytes` row has no chain and no cap, both written NULL with `cited_as` saying why; the chain
       is also left out of its address, so a re-read never moves it and never stales it. */
    const citedAs = contentCitedAs(extent);
    const chain = citedAs === "bytes" ? null : c.chain;
    const id = contentIdFor(captureSha, extent, chain);
    const before = this.#one(`SELECT content_id FROM content WHERE content_id=?`, id);
    if (!before) {
      const target = unitTargetOf(admitted);
      this.sql.exec(
        `INSERT OR IGNORE INTO content
           (content_id,capture_sha,bundle_id,extent_kind,extent,ref,chain,derivation_cap,
            page_count,minted_by,at,stale,cited_as,chain_kind)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,0,?,?)`,
        id, captureSha, bundleId, admitted.kind, canonicalExtent(extent), describeExtent(extent),
        chain == null ? null : JSON.stringify(chain),
        /* THE CAP IS ASKED ABOUT THE EXTENT, not about the document (D-252); NULL is undetermined and STATED. */
        citedAs === "bytes" ? null : derivationCap(chain, target),
        c.pageCount ?? null, mintedBy, at || this.now(), citedAs,
        /* R14 (D-686, D-710): how THIS unit was read, asked of the same target as the cap. */
        citedAs === "bytes" ? null : unitChainKind(chain, target));
    }
    const undetermined = mintUndetermined(extent, c);
    return { ok: true, content_id: id, minted: !before, ...(undetermined ? { undetermined } : {}) };
  }

  /** R15 — SK-7 (Bob's 5.7): MARKING A PASSAGE AS CITABLE, as an act a credential performs. It writes no edge and
   *  grants nothing about the text (attesting stays C-35.10's). `mintedBy` is the control plane's stamp and an absent
   *  one is refused rather than defaulted. The viewer gate runs BEFORE the object type, so the two refusals cannot be
   *  told apart by a caller guessing ids. The answer comes back through `contentRow`, labelled by the one helper.
   *  @param {ContentMintArgs} args @returns {ContentMintRefusal | GrammarRefusal | ContentMinted} */
  contentMint({ bundleId, extent, mintedBy, viewer = null, at = null }) {
    if (typeof mintedBy !== "string" || !mintedBy.trim())
      return { ok: false, reason: "NO_MINTER",
               detail: localize("content.index.no_minter_names_who", "a content row records WHO marked the passage as citable, and this call carries nobody. The plane stamps that from the credential that asked, so an empty one means the act arrived by a route that does not attribute it — which is refused rather than filled in") };
    if (typeof bundleId !== "string" || !bundleId.trim())
      return { ok: false, reason: "NO_TARGET", detail: localize("content.index.marking_passage_citable", "marking a passage citable names the document the passage is in") };
    const kind = this.#typeOf(bundleId);
    if (!kind || !this.sees(bundleId, viewer))
      return { ok: false, reason: "NO_SUCH_BUNDLE", target: bundleId,
               detail: localize("content.index.no_document_is_addressed_by", "no document is addressed by {bundleId} in this record", { bundleId: String(bundleId) }) };
    if (kind !== "information")
      return { ok: false, reason: "NOT_A_DOCUMENT", target: bundleId, target_type: kind ?? null,
               detail: localize("content.index.bundleid_is_not_a_document", "{bundleId} is not a document, so it has no part to point at. The content axis ranges over documents (DEC-21): an inquiry rests on things, it is not a thing with pages. This is stated rather than met with a document-extent row invented for it (IC-83 AMENDMENT 2)", { bundleId: String(bundleId) }) };
    const sha = this.captureFor(bundleId);
    if (!sha)
      return { ok: false, reason: "NO_BYTES_HELD", target: bundleId,
               detail: localize("content.index.this_record_holds_no_capture", "this record holds no capture of {bundleId}, so there are no bytes for a content row to address. A content id is hash(capture, extent, chain) and there is no capture to hash. Absence here is a fact about what was captured and never evidence about what the document says", { bundleId: String(bundleId) }) };
    const out = this.record.transact(() => this.mint({ bundleId, captureSha: sha,
      extent: isObj(extent) ? extent : { kind: "document" }, mintedBy: mintedBy.trim(), at }));
    if (!out.ok) return out;
    return { ok: true, minted: out.minted, capture_sha: sha, ...this.contentRow(out.content_id),
             ...(out.undetermined ? { undetermined: out.undetermined } : {}) };
  }

  /* ===================================================================== *
   * CITATIONS (R27, R28), for the modules whose edges cite.
   * ===================================================================== */

  /** THE WHOLE SET OF CITATIONS, RESOLVED ONCE: for each, the capture it is about and that capture's context,
   *  memoised per target and per capture so a basis citing one document for four legs pays for one resolution.
   *  @param {unknown} citations a list of citations; anything else is none @returns {CitationPlan} */
  citationPlan(citations) {
    const list = listOf(citations) || [];
    /** @type {CitationPlan} */
    const plan = new Map([]);
    /** @type {Map<string, string | null>} */
    const byTarget = new Map([]);
    /** @type {Map<string, CaptureContext>} */
    const byCapture = new Map([]);
    for (let i = 0; i < list.length; i++) {
      const cit = list[i];
      if (!isObj(cit) || typeof cit.target !== "string") continue;
      const isInfo = normalizeType(OBJECT_TYPES[cit.target.split("-")[0] ?? ""]) === "information";
      const authored = typeof cit.extent_capture === "string" ? cit.extent_capture : null;
      const key = `${cit.target}\u0000${authored || ""}`;
      if (!byTarget.has(key)) byTarget.set(key, isInfo ? this.captureFor(cit.target, authored) : null);
      const sha = byTarget.get(key);
      if (sha != null && !byCapture.has(sha)) byCapture.set(sha, this.contentContextFor(sha, { searched: false }));
      plan.set(i, { target: cit.target, isInfo, authored, captureSha: sha,
                    ctx: sha == null ? { chain: null, pageCount: null, container: null } : byCapture.get(sha),
                    extent: citationExtent(cit) });
    }
    return plan;
  }

  /** C-45.5 / C-45.6: the row a citation names outright, resolved or refused by name. The capture is deliberately not
   *  compared: a member may name a row minted against an earlier capture of the same document (5.8).
   *  @param {unknown} contentId @param {string} targetId @param {string} label @returns {RowFound} */
  #rowFor(contentId, targetId, label) {
    /* DEC-49 REGION is-content-row */
    const id = typeof contentId === "string" ? contentId.trim() : "";
    const row = /** @type {{content_id: string, bundle_id: string, extent_kind: string, ref: string, stale: number} | null} its row (R45: this module's own table) */ (
      this.#one(`SELECT content_id, bundle_id, extent_kind, ref, stale FROM content WHERE content_id=?`, id));
    if (!row)
      return { ok: false, check: CONTENT_EXTENT_CHECKS.CONTENT_ROW_UNKNOWN.check,
               code: "CONTENT_ROW_UNKNOWN",
               translation: CONTENT_EXTENT_CHECKS.CONTENT_ROW_UNKNOWN.translation,
               detail: localize("content.index.label_names_content_id_id", "{label} names content_id '{id}…', and this record holds no such part. The id is an address taken over the document, the passage and the transcription chain, so nothing can be found for one nothing minted", { label: String(label), id: String(id.slice(0, 16)) }) };
    if (row.bundle_id !== targetId)
      return { ok: false, check: CONTENT_EXTENT_CHECKS.CONTENT_ROW_NOT_THIS_TARGET.check,
               code: "CONTENT_ROW_NOT_THIS_TARGET",
               translation: CONTENT_EXTENT_CHECKS.CONTENT_ROW_NOT_THIS_TARGET.translation,
               detail: localize("content.index.label_rests_on_targetid_and", "{label} rests on '{targetId}' and names a part of '{bundle_id}' ({ref}): the leg and the part it points at are about two different documents", { label: String(label), targetId: String(targetId), bundle_id: String(row.bundle_id), ref: String(row.ref) }) };
    /* END DEC-49 REGION is-content-row */
    return { ok: true, content_id: row.content_id };
  }

  /** R27: every refusal a set of citations earns, one context per capture per call, never thrown. In the checker's
   *  order: a named row first (a citation naming one has no extent to judge); then the target class; then the
   *  capture; then the extent. `label(i)` names a citation in the finding.
   *  @param {unknown} citations a list of citations; anything else is none @param {CitationLabel} [label]
   *  @param {CitationPlan | null} [plan] @returns {CitationFinding[]} */
  citationRefusals(citations, label = (i) => `citation[${i}]`, plan = null) {
    const list = listOf(citations) || [];
    const p0 = plan || this.citationPlan(list);
    /** @type {(i: number) => string} */
    const lab = typeof label === "function" ? label : (i) => `${label}[${i}]`;
    /** @type {CitationFinding[]} */
    const errs = [];
    for (let i = 0; i < list.length; i++) {
      const cit = list[i];
      if (!isObj(cit) || typeof cit.target !== "string") continue;
      const p = p0.get(i);
      if (!p) continue;
      const named = legContentId(cit);
      if (!p.isInfo) {
        const e0 = p.extent;
        const kind0 = "kind" in e0 ? e0.kind : undefined;
        if (kind0 !== "document" || named)
          errs.push({ check: CONTENT_EXTENT_CHECKS.CONTENT_EXTENT_UNREADABLE.check, code: "CONTENT_EXTENT_UNREADABLE",
            translation: CONTENT_EXTENT_CHECKS.CONTENT_EXTENT_UNREADABLE.translation,
            detail: localize("content.index.lab_names_v1_on_target", "{lab} names {v1} on '{target}', which is an inquiry rather than a document. An inquiry has no bytes and no pages, so there is no part of it to point at (DEC-21)", { lab: String(lab(i)), v1: String(named ? `content_id '${named.slice(0, 16)}…'` : `extent '${String(kind0).slice(0, 40)}'`), target: String(cit.target) }) });
        continue;
      }
      if (named) {
        const got = this.#rowFor(named, cit.target, lab(i));
        if (!got.ok) errs.push({ check: got.check, code: got.code, translation: got.translation, detail: got.detail });
        continue;
      }
      const sha = p.captureSha, ext = p.extent;
      if (!sha) {
        if (("kind" in ext ? ext.kind : undefined) !== "document")
          errs.push({ check: CONTENT_EXTENT_CHECKS.CONTENT_EXTENT_NO_CHAIN.check, code: "CONTENT_EXTENT_NO_CHAIN",
            translation: CONTENT_EXTENT_CHECKS.CONTENT_EXTENT_NO_CHAIN.translation,
            detail: localize("content.index.lab_cites_describeextent_of_target", "{lab} cites {describeExtent} of '{target}', and this record holds no capture of that document at all{v1}", { lab: String(lab(i)), describeExtent: String(describeExtent(ext)), target: String(cit.target), v1: String(typeof cit.extent_capture === "string" && cit.extent_capture.trim()
                      ? localize("content.index.under_the_capture_the_leg", " under the capture the leg names ({capture}…)", { capture: cit.extent_capture.trim().slice(0, 16) }) : ``) }) });
        continue;
      }
      const bad = checkContentExtent(ext, p.ctx);
      if (bad) errs.push({ check: bad.check, code: bad.code, translation: bad.translation, detail: `${lab(i)}: ${bad.detail}` });
    }
    return errs;
  }

  /** The retired legacy store's order of the same pass (`#contentLegRefusals(legs, plan, label)`), kept for
   *  `basis-versions`, which calls it so.
   *  @param {unknown} legs @param {CitationPlan | null} plan @param {CitationLabel} [label] @returns {CitationFinding[]} */
  legRefusals(legs, plan, label) { return this.citationRefusals(legs, label, plan); }

  /** R28: the row a citation resolves to. A named content id is used as it is; otherwise the plane mints R5's extent
   *  over R11's capture. The two legitimate nulls come back as themselves, never collapsed (IC-83 AMENDMENT 2): a
   *  non-document target (`INQUIRY_TARGET`) and no capture held (`NO_BYTES_HELD`), each with its reason.
   *  @param {unknown} citation @returns {CitationResolution} */
  resolveCitation(citation) {
    /** @type {Members} */
    const cit = isObj(citation) ? citation : {};
    const target = typeof cit.target === "string" ? cit.target : "";
    const named = citationContentId(cit);
    if (named) return { content_id: named, minted: false };
    const isInfo = normalizeType(OBJECT_TYPES[target.split("-")[0] ?? ""]) === "information";
    if (!isInfo)
      return { content_id: null, null_case: "INQUIRY_TARGET",
               why: localize("content.index.v1_is_an_inquiry_rather", "{v1} is an inquiry rather than a document. An inquiry has no capture and therefore no part to point at — the content axis ranges over documents (DEC-21), and this is undetermined and stated rather than a document-extent row invented for it", { v1: String(target || "this target") }) };
    const sha = this.captureFor(target, typeof cit.extent_capture === "string" ? cit.extent_capture : null);
    if (!sha)
      return { content_id: null, null_case: "NO_BYTES_HELD",
               why: word("content.why.record_holds_capture", { target: String(target) }) };
    const out = this.mint({ bundleId: target, captureSha: sha, extent: citationExtent(cit),
                            mintedBy: CONTENT_MINTED_BY_PLANE, at: cit.at || null });
    if (!out.ok) return { content_id: null, null_case: "REFUSED", why: out.detail || out.code, refusal: out };
    return { content_id: out.content_id, minted: out.minted, ...(out.undetermined ? { undetermined: out.undetermined } : {}) };
  }

  /* ===================================================================== *
   * THE TESTIMONY PATH'S MINT (R49; provenance R28, R52). A member's firsthand observation (`op=testify`) is promoted
   * with its words as the bundle's one capture; this module's share of that promotion runs in provenance's testimony
   * slot, at the place the legacy store's promotion step ran it: the extent check before anything is written, so the
   * mint after it cannot refuse, and the mint inside the same transaction, so an authored bundle never exists without
   * the content row its readers expect.
   * ===================================================================== */

  /** R49, the check: the `document` extent over the path's capture, against the context the mint will see (R7, R42).
   *  A refusal refuses the promotion as it came; nothing is written.
   *  @param {Testimony} [testimony] @returns {GrammarRefusal | null} */
  testimonyCheck({ captureSha } = {}) {
    return checkContentExtent({ kind: "document" }, this.contentContextFor(captureSha, { searched: false }));
  }

  /** R49, the projection: the row at the `document` extent over the path's capture, under the same (null) chain as the
   *  words' passage index, so a `passage:` hit and a citation address one passage under one id; minted by the path's
   *  author at its recording instant (R12, R13). A refused mint throws, naming its code, so the whole promotion rolls
   *  back rather than leave an authored bundle without its content row.
   *  @param {Testimony} [testimony] @returns {{content_id: string}} @throws {Error} when the mint is refused */
  testimonyProject({ bundleId, captureSha, author, recordedAt } = {}) {
    const m = this.mint({ bundleId, captureSha, extent: { kind: "document" }, mintedBy: author, at: recordedAt });
    /* a refusal of the grammar always names its code (C-45), so the code is the whole of what the message names */
    if (!m.ok) throw new Error(`MK-1: the observation's content row was refused after the extent was checked: ${m.code}`);
    return { content_id: m.content_id };
  }

  /* ===================================================================== *
   * ITS FIGURES (R51; record-core R63), for `op=stats` and purge's proof.
   * ===================================================================== */

  /** R51: `content` (every row) and `contentStale` (the rows marked stale), each keyed on `bundle_id`, as the legacy
   *  store's `#counts` took them: with `hid` (`{sql, args}`, the bundles the caller may not see) a row whose bundle is
   *  in it is left out, and a row naming no bundle is counted; with none, every row. Synchronous; writes nothing.
   *  @param {unknown} [hid] record-core's `Hid` (its R63), or none @returns {{content: number, contentStale: number}} */
  counts(hid = null) {
    const hidSql = isObj(hid) && typeof hid.sql === "string" ? hid.sql : null;
    const hidden = hidSql !== null;
    const args = hidden && isObj(hid) ? listOf(hid.args) || [] : [];
    /** @param {string | null} where @returns {number} */
    const n = (where) => {
      const conds = [...(where ? [where] : []), ...(hidden ? [`COALESCE(bundle_id, '') NOT IN ${hidSql}`] : [])];
      return /** @type {{c: number}} the count (R51: this module's own table) */ (
        this.#one(`SELECT count(*) AS c FROM content${conds.length ? ` WHERE ${conds.join(" AND ")}` : ""}`,
                  ...(hidden ? args : []))).c;
    };
    return { content: n(null), contentStale: n("stale=1") };
  }

  /* ===================================================================== *
   * THE ROW AND ITS STANDING (R16, R17–R21).
   * ===================================================================== */

  /** R16: the row behind an id, with its mint label and the one sentence a reader needs about its standing, or null.
   *  What makes "a stale row still resolves, saying so" a behaviour rather than a claim.
   *  @param {unknown} contentId @returns {ContentRowRead | null} */
  contentRow(contentId) {
    const r = /** @type {ContentRow | null} its row (R45: this module's own table) */ (this.#one(`SELECT ${ROW_COLS} FROM content WHERE content_id=?`, contentId));
    if (!r) return null;
    const ext = { kind: r.extent_kind, ...(storedFields(r.extent) || {}) };
    return { ...r, extent: storedExtent(r.extent), chain: storedChain(r.chain), stale: !!r.stale, resolves: true,
             mint: mintLabel(r.minted_by),
             says: r.stale ? staleSays(ext) : word("content.says.record_holds", { ext: String(describeExtent(ext)) }) };
  }

  /** Fill in each projected referent's standing, in ONE query over the ids, mutating the rows in place (`inquiry`'s
   *  promote projection, the retired legacy store's until T19: a leg that carried its referent finds a row a machine
   *  may have minted, and the label says so).
   *  @param {ProjectedReferent[]} rows @returns {void} */
  projectStandings(rows) {
    const ids = [...new Set(rows.map((r) => r.content_id))];
    /** @type {Map<string, {content_id: string, extent_kind: string, extent: string, minted_by: string, stale: number}>} */
    const by = new Map([]);
    for (const r of /** @type {{content_id: string, extent_kind: string, extent: string, minted_by: string, stale: number}[]} its rows (R45: this module's own table) */ (
      this.#rows(`SELECT content_id, extent_kind, extent, minted_by, stale FROM content
                                  WHERE content_id IN (SELECT value FROM json_each(?))`, JSON.stringify(ids))))
      by.set(r.content_id, r);
    for (const r of rows) {
      const row = by.get(r.content_id);
      if (!row) { r.stale = false; r.says = null; r.mint = null; continue; }
      r.extent_kind = row.extent_kind;
      r.stale = !!row.stale;
      r.minted_by = row.minted_by;
      r.mint = mintLabel(row.minted_by);
      const ext = { kind: row.extent_kind, ...(storedFields(row.extent) || {}) };
      r.says = row.stale ? staleSays(ext) : word("content.says.record_holds", { ext: String(describeExtent(ext)) });
    }
  }

  /** The capture's text attestations over a set of captures, in ONE bounded read; truncation stated.
   *  @param {readonly unknown[]} captures @returns {AttestationsOver} */
  #attestationsOver(captures) {
    const ids = [...new Set((listOf(captures) || []).filter((c) => typeof c === "string" && c))];
    /** @type {Map<string, CaptureAttestationRow[]>} */
    const by = new Map([]);
    if (!ids.length) return { by, truncated: false };
    const cap = Math.min(TEXT_SOURCE_LIMIT_DEFAULT * ids.length, TEXT_SOURCE_LIMIT_MAX);
    const page = /** @type {CaptureAttestationRow[]} its rows (CPDF-10, R39: this module's own table) */ (this.#rows(
      `SELECT capture_sha, attestor, at, extent_kind, extent_page, extent_rect, chain
         FROM text_attestations WHERE capture_sha IN (SELECT value FROM json_each(?))
        ORDER BY capture_sha, at, attestor LIMIT ?`, JSON.stringify(ids), cap + 1));
    for (const a of page.slice(0, cap)) {
      if (!by.has(a.capture_sha)) by.set(a.capture_sha, []);
      by.get(a.capture_sha)?.push(a);
    }
    return { by, truncated: page.length > cap };
  }

  /** The transcriptions among a set of rows, with their own attestations, in two bounded reads.
   *  @param {readonly unknown[]} contentIds @returns {TypingsOver} */
  #transcriptionsOver(contentIds) {
    const ids = [...new Set((listOf(contentIds) || []).filter((c) => typeof c === "string" && c))];
    /** @type {Map<string, TypingHeld>} */
    const by = new Map([]);
    if (!ids.length) return { by, truncated: false };
    const rows = /** @type {{content_id: string, transcriber: string, at: string, text_sha256: string}[]} its rows (R24, R39: this module's own table) */ (this.#rows(
      `SELECT content_id, transcriber, at, text_sha256 FROM transcriptions
        WHERE content_id IN (SELECT value FROM json_each(?)) LIMIT ?`, JSON.stringify(ids), ids.length));
    if (!rows.length) return { by, truncated: false };
    for (const r of rows) by.set(r.content_id, { ...r, attestations: [] });
    const cap = Math.min(TEXT_SOURCE_LIMIT_DEFAULT * rows.length, TEXT_SOURCE_LIMIT_MAX);
    const page = /** @type {TranscriptionAttestationRow[]} its rows (R25, R39: this module's own table) */ (this.#rows(
      `SELECT content_id, attestor, at, note FROM transcription_attestations
        WHERE content_id IN (SELECT value FROM json_each(?)) ORDER BY content_id, at, attestor LIMIT ?`,
      JSON.stringify(rows.map((r) => r.content_id)), cap + 1));
    for (const a of page.slice(0, cap)) by.get(a.content_id)?.attestations.push(a);
    return { by, truncated: page.length > cap };
  }

  /** ONE ROW'S STANDING: its ceiling on the transcription axis (R21) and the sentence that says which. The capture's
   *  attestations are judged against the ROW's own chain (an attestation made against a transcription the citation
   *  never saw did not check the text it points at); a TYPING is raised only by attestations of that typing, by
   *  members other than the typist (REC-87). `connectionByBundle`, when a caller hands it, adds the earned read's
   *  connection axis (see `standings`).
   *  @param {ContentRow} r @param {AttestationsOver} atts @param {TypingsOver | null} [txs]
   *  @param {ConnectionByBundle | null} [connectionByBundle] @param {Map<string, string | null> | null} [kinds] @returns {Standing} */
  #standing(r, atts, txs = null, connectionByBundle = null, kinds = null) {
    const extent = /** @type {Extent} the row's own extent, its kind and its stored fields (R2, R45: this module's own columns) */ (
      { kind: r.extent_kind, ...(storedFields(r.extent) || {}) });
    /* R58: where a caller asked the units' kinds, the part's kind beside the extent (`null`: the unit names none) and in the row's human form */
    const partKind = kinds ? kinds.get(`${r.capture_sha}\u0000${canonicalExtent(extent)}`) ?? null : null;
    const chain = storedChain(r.chain);
    const target = contentTarget(r.extent_kind, extent);
    const tx = txs && txs.by ? txs.by.get(r.content_id) : null;
    const covering = tx ? transcriptionCovering(tx, r.extent_kind, extent)
      : (atts.by.get(r.capture_sha) || [])
        .filter((a) => !(a.chain != null && r.chain != null && a.chain !== r.chain))
        .map((a) => ({ member: a.attestor, at: a.at, extent: attestationShape(a) }));
    const transcription = r.cited_as === "bytes"
      ? { ceiling: null, determinant: null, by: [], applies: false,
          why: word("content.why.row_cites_itself", { extent: String(describeExtent(extent)) }) }
      : target == null
      ? { ceiling: null, determinant: null, by: [],
          why: word("content.why.extent_covers_evaluated", { extent_kind: String(r.extent_kind) }) }
      : gradeCeiling(chain, target, covering);
    /** @type {Standing} */
    const out = {
      content_id: r.content_id, bundle_id: r.bundle_id, capture_sha: r.capture_sha,
      extent_kind: r.extent_kind, extent, ref: kinds ? refWithKind(r.ref, partKind) : r.ref, chain,
      ...(kinds ? { part_kind: partKind } : {}),
      derivation_cap: r.derivation_cap, page_count: r.page_count,
      minted_by: r.minted_by, at: r.at, stale: !!r.stale,
      cited_as: r.cited_as ?? "text",
      mint: mintLabel(r.minted_by),
      transcription,
      /* The capture axis is the DOCUMENT's (DEC-4): one value, keyed by bundle, never a per-portion copy (R19, R35). */
      capture: { grain: "document", from: `earned.capture[${r.bundle_id}]`,
        why: localize("content.index.capture_axis_answered_once", "the capture axis is answered once, for the DOCUMENT, and never per portion: there is no per-portion capture grade in this record and inventing one would be a third scale (DEC-4). What that one answer states is the weakest link of how the BYTES arrived and what any machine transcription of this document's text is measured at — so a portion of an OCR'd document is bounded exactly as the document is, under earned.capture") },
      ...(atts.truncated || (tx && txs && txs.truncated) ? { attestations_truncated: true } : {}),
      says: r.stale ? staleSays(extent) : word("content.says.record_holds", { ext: String(describeExtent(extent)) }),
    };
    if (connectionByBundle) out.connection = legacyConnectionAxis(r, extent, connectionByBundle);
    return out;
  }

  /** R20: what each row earns, for at most 200 ids, in a fixed number of set-based reads (the rows, the attestations
   *  over their captures, the typings among them), each without a connection axis. A caller that still owns the
   *  connection axis (`inquiry`'s earned read, the legacy store's earned registry until T19, until `connections` takes
   *  it) hands its per-bundle map as `connectionByBundle` and gets that axis back beside each standing.
   *  @param {unknown} contentIds a list of content ids; anything else is none @param {ConnectionByBundle | null} [connectionByBundle]
   *  @returns {Standings} */
  standings(contentIds, connectionByBundle = null) {
    const ids = [...new Set((listOf(contentIds) || [])
      .filter((c) => typeof c === "string" && c))].slice(0, CONTENT_EARNED_MAX);
    /** @type {Standings} */
    const out = {};
    if (!ids.length) return out;
    const rows = /** @type {ContentRow[]} its rows (R45: this module's own table) */ (this.#rows(`SELECT ${ROW_COLS} FROM content WHERE content_id IN (SELECT value FROM json_each(?)) LIMIT ?`,
                            JSON.stringify(ids), ids.length));
    if (!rows.length) return out;
    const atts = this.#attestationsOver(rows.map((r) => r.capture_sha));
    const txs = this.#transcriptionsOver(rows.map((r) => r.content_id));
    const kinds = this.#partKinds(rows);
    for (const r of rows) out[r.content_id] = this.#standing(r, atts, txs, connectionByBundle, kinds);
    return out;
  }

  /** R17–R19: THE FIXED-KEY `content` READ. One key, one row, nothing else accepted: every other parameter is
   *  refused BY NAME (declared as the accepted set, never a denylist of predicate spellings). Absent and invisible are
   *  ONE answer: the id is a hash, so an answer that told them apart would confirm a passage exists in a project the
   *  caller was never invited to.
   *  @param {ContentReadArgs} [args] @returns {ContentReadRefusal | ContentReadAnswer} */
  contentRead({ id, viewer = null, extras = [] } = {}) {
    const unknown = [...new Set((listOf(extras) || []).filter((k) => typeof k !== "string" || !CONTENT_READ_PARAMS.has(k)))].sort();
    if (unknown.length)
      return { ok: false, reason: "FIXED_KEY_ONLY", rejected: unknown,
               detail: localize("content.index.the_content_read_is_fixed", "the content read is FIXED-KEY: it resolves ONE row by content_id and takes no predicate and no paging (D-222 puts the content-grain query arm in stage C, behind D-225's caps). This call carried {unknown}, which it refuses rather than ignores — a parameter silently dropped is a filter the caller believes was applied", { unknown: String(unknown.join(", ")) }) };
    if (typeof id !== "string" || !id) return { ok: false, reason: "NO_ID", detail: localize("content.index.content_requires_id", "content requires ?id=<content_id>") };
    const r = /** @type {ContentRow | null} its row (R45: this module's own table) */ (this.#one(`SELECT ${ROW_COLS} FROM content WHERE content_id=?`, id));
    if (!r || !this.sees(r.bundle_id, viewer))
      return { ok: false, reason: "NO_SUCH_CONTENT", target: id,
               detail: localize("content.index.no_content_row_addressed", "no content row is addressed by this id in this record. A content id is hash(capture, canonical extent, chain) — it is minted when a leg first cites the passage, so an id nothing has cited does not exist yet") };
    const txs = this.#transcriptionsOver([r.content_id]);
    const tx = txs.by.get(r.content_id) || null;
    /** @type {AttestationsOver} */
    const atts = tx ? { by: new Map([]), truncated: false } : this.#attestationsOver([r.capture_sha]);
    const standing = this.#standing(r, atts, txs, null, this.#partKinds([r]));
    const target = contentTarget(r.extent_kind, standing.extent);
    const txScope = tx ? transcriptionAttestExtent(r.extent_kind, standing.extent) : null;
    /** @type {BearingAttestation[]} */
    const all = tx
      ? tx.attestations.map((a) => ({ attestor: a.attestor, at: a.at, extent: txScope, stale: false }))
      : (atts.by.get(r.capture_sha) || []).map((a) => ({
          attestor: a.attestor, at: a.at, extent: attestationShape(a),
          stale: (a.chain != null && r.chain != null && a.chain !== r.chain) }));
    const covering = target == null ? []
      : all.filter((a) => !a.stale && extentCovers(a.extent, target) && !(tx && a.attestor === tx.transcriber));
    const { capture, ...row } = standing;
    return {
      ok: true, ...row,
      /* THE CONNECTION AXIS IS NAMED AS ABSENT RATHER THAN OMITTED: it is a fact about an inquiry's subject, and this
         read names no inquiry. */
      connection: { determined: false, grain: r.extent_kind === "document" ? "document" : "portion",
        grade: null, undetermined_because: "NO_SUBJECT_IN_THIS_READ",
        empty_level: localize("content.index.connection_empty_level_question", "the question — a connection grade is earned against an inquiry's subject entity, and this read resolves a ROW rather than a LEG"),
        why: localize("content.index.connection_ask_earnedbasis", "ask op=earnedbasis with the inquiry whose leg cites this row: a connection is what the record earns between THIS document and THAT question's subject, and it has no value independent of a question") },
      capture,
      attestations: { covering, all, count: all.length,
        ...(atts.truncated || txs.truncated ? { truncated: true } : {}),
        why: tx
          ? localize("content.index.this_row_is_a_members", "this row is a member's TYPING (op=transcription reads its text). Only an attestation OF THAT TYPING, by a member other than {transcriber} who typed it, raises its ceiling. Attestations of the capture's machine text are about different text and are not listed", { transcriber: String(tx.transcriber) })
          : localize("content.index.attestation_raises_ceiling", "an attestation raises this row's ceiling only if its extent COVERS this row's extent (textchain's extentCovers) AND it was made against the transcription this row was minted under. A page attestation does not cover a whole-document row, and an attestation over another page does not cover this one") },
    };
  }

  /* ===================================================================== *
   * STALE (R22, R41).
   * ===================================================================== */

  /** R41: a module that tells members what they cite (inquiry, K31's pattern) registers once; on each re-read that
   *  stales a row whose passage the new text affects or cannot be told, `fn` is called ONCE with the re-read's notice
   *  (`markStale`): the graded rows it must tell, and the count of rows past the bound, ungraded and so undetermined.
   *  N202: a malformed or repeated registration is refused by membership's `listenerRefusal` (its R81), the one site
   *  of LISTENER_MALFORMED and LISTENER_DECLARED; the listeners run in the modules' total order (`MODULE_ORDER`, its
   *  R83; an unknown module last, in the order it registered).
   *  @param {unknown} module the registering module's name @param {unknown} fn its listener, called with a `StaleNotice`
   *  @returns {ListenerRefused | {ok: true}} */
  onStale(module, fn) {
    const refused = listenerRefusal(this.staleListeners, module, fn);
    if (refused) return refused;
    /* Unreachable: `listenerRefusal` answers null only for a non-empty string `module` and a function `fn`. */
    if (typeof module !== "string" || !isStaleListenerFn(fn)) throw new TypeError("content: a registration listenerRefusal passed is malformed");
    this.staleListeners.push({ module, fn, seq: this.staleListeners.length });
    /** @param {string} m @returns {number} */
    const rank = (m) => { const i = MODULE_ORDER.indexOf(m); return i === -1 ? Infinity : i; };
    this.staleListeners.sort((a, b) => (rank(a.module) - rank(b.module)) || (a.seq - b.seq));
    return { ok: true };
  }

  /** R22: RE-EXTRACTION MOVED THE CHAIN — mark, never delete. Every row over the capture whose recorded chain differs
   *  from the new non-null chain becomes `stale`, one way (un-staling would be the record deciding an old citation is
   *  current again); nothing is deleted or moved; a null chain marks nothing (an unrecorded chain is not one that
   *  moved). A member's TYPING is never staled: its chain is `typed(member)` over the BYTES, which cannot change under
   *  a row that names them. Returns the count.
   *  THE BOUND (N117; the store's REC-66 / D-227 shape): this runs inside the writer's transaction (extraction R24), so
   *  a re-read costs ONE read and ONE update however many rows it stales. The read returns at most `STALE_GRADED_MAX`
   *  rows, in content-id order, each carrying the total in the same statement; the UPDATE marks them all.
   *  R41: with a listener registered, each row read is graded old text against new — `unitsBefore`, the capture's units
   *  as they stood, and `unitsAfter`, as the replacing reading wrote them (default: the index as it stands at the call,
   *  which is the new one only when the call follows the write, as extraction's R24 listener does); without the old
   *  units the grade is UNDETERMINED and says so. Every listener is then called ONCE for the re-read, never per row,
   *  with the rows whose grade is affected or undetermined, and the rows past the bound counted as ungraded, which is
   *  undetermined and told as such.
   *  @param {string} captureSha @param {Chain | null | undefined} chain the new reading's chain; none marks nothing
   *  @param {MarkStaleOptions} [options] @returns {number} the rows marked */
  markStale(captureSha, chain, { unitsBefore = null, unitsAfter = null } = {}) {
    const listed = Array.isArray(chain) ? chain : null;
    const live = listed ? JSON.stringify(listed) : null;
    if (live == null || !listed) return 0;
    const where = `capture_sha=? AND chain IS NOT NULL AND chain<>? AND stale=0
                   AND content_id NOT IN (SELECT content_id FROM transcriptions WHERE capture_sha=?)`;
    const hit = /** @type {(NoticeRow & {n: number})[]} its rows and their count (R45: this module's own table) */ (this.#rows(
      `SELECT content_id, capture_sha, bundle_id, extent_kind, extent, ref, cited_as, count(*) OVER () AS n
         FROM content WHERE ${where} ORDER BY content_id LIMIT ?`, captureSha, live, captureSha, STALE_GRADED_MAX));
    const n = hit[0] ? hit[0].n : 0;
    if (!n) return 0;
    this.sql.exec(`UPDATE content SET stale=1 WHERE ${where}`, captureSha, live, captureSha);
    if (!this.staleListeners.length) return n;
    const before = normUnits(unitsBefore);
    const after = normUnits(unitsAfter && Array.isArray(unitsAfter.units) ? unitsAfter : this.#rawUnits(captureSha));
    const searched = searchedOf(after);
    /** @type {StaleRow[]} */
    const rows = [];
    for (const row of hit) {
      const fields = storedFields(row.extent);
      const extent = fields ? /** @type {Extent} the row's own extent (R2, R45: this module's own columns) */ ({ kind: row.extent_kind, ...fields }) : null;
      /** @type {Grade} */
      const g = before.units.length ? gradeAcross(row, extent, before, after)
        : { grade: "UNDETERMINED", affects: "undetermined", reason: "cited_text_not_held",
            why: localize("content.index.cited_text_no_longer_held", "the text this row was cited under is no longer held beside the new reading, so whether the re-read changed the passage cannot be told"),
            found_at: null, similarity: null };
      if (g.affects === "unaffected") continue;
      rows.push({ content_id: row.content_id, bundle_id: row.bundle_id, capture_sha: row.capture_sha, ref: row.ref,
                  grade: g.grade, affects: g.affects, reason: g.reason, why: g.why,
                  found_at: g.found_at ?? null, similarity: g.similarity ?? null, stale: true,
                  ...(searched ? { searched } : {}) });
    }
    const ungraded = n - hit.length;
    if (!rows.length && !ungraded) return n;
    /** @type {StaleNotice} */
    const notice = {
      capture_sha: captureSha, chain: listed, staled: n, graded: hit.length, rows, ungraded,
      ungraded_after: ungraded ? hit[hit.length - 1]?.content_id ?? null : null,
      ungraded_affects: ungraded ? "undetermined" : null,
      ungraded_why: ungraded
        ? localize("content.index.this_re_read_staled_n", "this re-read staled {n} rows and {STALE_GRADED_MAX} were graded; the other {ungraded} (the capture's stale rows whose content_id sorts after ungraded_after) were marked stale and not graded, so whether the re-read changed their passages is UNDETERMINED", { n: String(n), STALE_GRADED_MAX: String(STALE_GRADED_MAX), ungraded: String(ungraded) })
        : null,
      says: localize("content.index.document_reread_text_under", "the document was re-read and the text under your citation may have changed. Nothing moved: keep the citation as it stands, or adopt the passage under the new reading"),
    };
    for (const l of this.staleListeners) l.fn(notice);
    return n;
  }

  /* ===================================================================== *
   * TRANSCRIBE (R23–R26; REC-87 / IC-127 / IC-128, Bob's 5.2). A member selects a portion of a document and types what
   * it says: AUTHORED text, its cap UNDETERMINED and STATED, raised only by a SECOND member's attestation. The portion
   * is a content row minted through `mint` under the chain `[typed(member)]`; the text lives in `transcriptions`.
   * ===================================================================== */

  /** @param {TranscribeCode} code @param {string} detail @param {Members | null} [extra] @returns {TranscribeRefusal} */
  #transcribeRefusal(code, detail, extra) {
    const row = TRANSCRIBE_CHECKS[code];
    return { ok: false, reason: code, code, check: row.check, translation: row.translation, detail, ...(extra || {}) };
  }

  /** R23, R24: a member's typing of a portion of a document, recorded, or refused (C-52, then R7's grammar).
   *  @param {TranscribeArgs} [args] @returns {TranscribeRefusal | GrammarRefusal | ChainRefusal | Transcribed} */
  transcribe({ bundleId = null, extent = null, text = null, transcriber = null, viewer = null, at = null } = {}) {
    /** @param {TranscribeCode} code @param {string} detail @param {Members | null} [extra] @returns {TranscribeRefusal} */
    const refusal = (code, detail, extra) => this.#transcribeRefusal(code, detail, extra);
    const who = typeof transcriber === "string" ? transcriber.trim() : "";
    const target = typeof bundleId === "string" ? bundleId.trim() : "";
    /* DEC-49 REGION is-transcribe-act */
    if (!who || isMachineIdentity(who))
      return refusal("TRANSCRIBE_NOT_A_MEMBER",
        who ? localize("content.index.who_is_a_machine_credential", "'{who}' is a machine credential. Typing what a page says is a person's act in their own name; a machine's reading of a page is OCR, a different step kind", { who: String(who.slice(0, 60)) })
            : localize("content.index.transcriber_nobody", "this call carries nobody. The plane stamps the transcriber from the credential that asked, so an empty one means the act arrived by a route that does not attribute it"));
    const kind = target ? this.#typeOf(target) : null;
    const seen = kind ? this.sees(target, viewer) : false;
    if (!kind || !seen || kind !== "information")
      return refusal("TRANSCRIBE_NO_DOCUMENT",
        !target ? localize("content.index.pass_bundleid_info_document", "pass bundleId=<INFO-…>: the document whose page you transcribed")
        : kind && seen ? localize("content.index.target_is_not_a_document", "{target} is not a document, so it has no page to transcribe (DEC-21)", { target: String(target) })
          : localize("content.index.no_document_is_addressed_by_2", "no document is addressed by {target} in this record", { target: String(target.slice(0, 60)) }),
        { target: target || null });
    const sha = this.captureFor(target);
    if (!sha)
      return refusal("TRANSCRIBE_NO_BYTES",
        localize("content.index.this_record_holds_no_capture_2", "this record holds no capture of {target}, so there is no copy to have typed from. Absence here is a fact about what was captured, never about what the document says", { target: String(target) }), { target });
    const bare = extent == null || (isObj(extent) && Object.keys(extent).length === 0);
    if (bare)
      return refusal("TRANSCRIBE_NO_PORTION",
        localize("content.index.no_portion_was_selected", "no portion was selected. A transcription is of a PART the member read — a page or a region of one, or the whole document NAMED as such — and a typing with no stated part would be read as covering all of it"),
        { target });
    /* END DEC-49 REGION is-transcribe-act */
    const typed = typeof text === "string" ? text : "";
    const bytes = new TextEncoder().encode(typed).length;
    const digest = sha256HexSync(typed);
    /** @type {Chain} */
    const chain = [{ step: "typed", member: who, text_sha256: digest }];
    /* THE EXTENT GRAMMAR IS ASKED UNDER THE TYPING'S OWN CHAIN, NOT THE CAPTURE'S: a scanned title no engine could
       read is a capture with no chain, and the member's typing IS the transcription over the portion. */
    /** @type {CaptureContext} */
    const ctx = { ...this.contentContextFor(sha, { searched: false }), chain };
    const bad = checkContentExtent(isObj(extent) ? extent : null, ctx);
    if (bad) return bad;
    const admitted = /** @type {Extent} admitted by this module's own grammar (R1, R7) */ (extent);
    const ekind = admitted.kind;
    /* DEC-49 REGION is-transcribe-portion */
    if (contentCitedAs(extent) === "bytes" || transcriptionAttestExtent(ekind, admitted) == null)
      return refusal("TRANSCRIBE_PORTION_UNREADABLE",
        localize("content.index.describeextent_is_a_part_no", "{describeExtent} is a part no typing can be checked against — a second member's attestation needs a document, a page or a region of a page to scope to, and a transcription nobody could ever attest would stand undetermined for good", { describeExtent: String(describeExtent(extent)) }), { target, extent_kind: ekind ?? null });
    if (!typed.trim())
      return refusal("TRANSCRIBE_NO_TEXT",
        localize("content.index.the_typed_text_is_empty", "the typed text is empty. Nothing is prefilled: the text is what the member read off {describeExtent}, typed by them", { describeExtent: String(describeExtent(extent)) }), { target });
    if (bytes > TRANSCRIPTION_MAX_BYTES)
      return refusal("TRANSCRIBE_TEXT_TOO_LONG",
        localize("content.index.bytes_b_typed_over_the", "{bytes} B typed, over the {TRANSCRIPTION_MAX_BYTES} B one passage is stored to (CAPTURE_TEXT_UNIT_CAP). Refused rather than cut: a typing silently truncated would be text the member did not type, standing in their name", { bytes: String(bytes), TRANSCRIPTION_MAX_BYTES: String(TRANSCRIPTION_MAX_BYTES) }), { target, bytes, limit: TRANSCRIPTION_MAX_BYTES });
    /* END DEC-49 REGION is-transcribe-portion */
    const chainBad = checkChain(chain);
    if (chainBad) return chainBad;
    const when = typeof at === "string" && at.trim() ? at.trim() : this.now();
    const out = this.record.transact(() => {
      const m = this.mint({ bundleId: target, captureSha: sha, extent, mintedBy: who, at: when, context: ctx });
      if (!m.ok) return m;
      this.sql.exec(
        `INSERT OR IGNORE INTO transcriptions (content_id,capture_sha,bundle_id,transcriber,text,text_sha256,at)
         VALUES (?,?,?,?,?,?,?)`, m.content_id, sha, target, who, typed, digest, when);
      return m;
    });
    if (!out.ok) return out;
    const standing = this.#transcriptionStanding(out.content_id);
    return {
      ok: true, minted: out.minted, content_id: out.content_id, bundle_id: target, capture_sha: sha,
      extent_kind: ekind, extent: standing ? standing.extent : admitted, ref: describeExtent(extent),
      transcriber: who, text_sha256: digest, bytes, chain, chain_says: describeChain(chain),
      derivation_cap: standing ? standing.derivation_cap : null,
      transcription: standing ? standing.transcription : null,
      says: localize("content.index.who_typed_describeextent_what_a", "{who} typed {describeExtent}. What a member types is authored text: its fidelity is UNDETERMINED, stated, until a DIFFERENT member checks it against the page and attests it (op=transcriptionattest). The typist's own attestation is refused{v1}", { who: String(who), describeExtent: String(describeExtent(extent)), v1: String(out.minted ? `` : localize("content.index.exact_typing_already_recorded", ". This exact typing by {who} was already recorded, and is found rather than written again", { who: String(who) })) }),
    };
  }

  /** @param {string} contentId @returns {Standing | null} */
  #transcriptionStanding(contentId) {
    const r = /** @type {ContentRow | null} its row (R45: this module's own table) */ (this.#one(`SELECT ${ROW_COLS} FROM content WHERE content_id=?`, contentId));
    if (!r) return null;
    return this.#standing(r, { by: new Map([]), truncated: false }, this.#transcriptionsOver([contentId]));
  }

  /** The transcription a content id names, or C-52.8. Absent, invisible and not-a-typing are ONE answer.
   *  @param {unknown} contentId @param {unknown} viewer @returns {TranscribeRefusal | {ok: true, t: TranscriptionRow}} */
  #transcriptionOf(contentId, viewer) {
    const id = typeof contentId === "string" ? contentId.trim() : "";
    /* DEC-49 REGION is-transcription-source */
    const t = id ? /** @type {TranscriptionRow | null} its row (R24, R39: this module's own table) */ (this.#one(`SELECT content_id, capture_sha, bundle_id, transcriber, text, text_sha256, at
                                FROM transcriptions WHERE content_id=?`, id)) : null;
    if (!t || !this.sees(t.bundle_id, viewer))
      return this.#transcribeRefusal("TRANSCRIPTION_NOT_FOUND",
        id ? localize("content.index.no_transcription_readable_here_is", "no transcription readable here is addressed by content_id '{id}…'", { id: String(id.slice(0, 16)) })
           : localize("content.index.pass_contentid_content_id", "pass contentId=<the content id op=transcribe returned>"), { content_id: id || null });
    /* END DEC-49 REGION is-transcription-source */
    return { ok: true, t };
  }

  /** R25: A SECOND MEMBER ATTESTS A TYPING. `checkAttestation` (C-35.10, C-35.11) unchanged, the scope DERIVED from the
   *  typed portion and never taken from the caller; the typist is refused BY NAME (C-52.9); then the attestor's note,
   *  their words on what they compared (C-52.10; DEC-88), before anything is written. One attestation per (row,
   *  attestor), a repeat replacing it and kept with its note; the typing itself is unchanged.
   *  @param {TranscriptionAttestArgs} [args] @returns {TranscribeRefusal | ChainRefusal | TranscriptionAttested} */
  transcriptionAttest({ contentId = null, attestor = null, viewer = null, at = null, note = null } = {}) {
    const src = this.#transcriptionOf(contentId, viewer);
    if (!src.ok) return src;
    const { t } = src;
    const row = /** @type {{extent_kind: string, extent: string} | null} its row (R45: this module's own table) */ (this.#one(`SELECT extent_kind, extent FROM content WHERE content_id=?`, t.content_id));
    const scope = row ? transcriptionAttestExtent(row.extent_kind, storedExtent(row.extent)) : null;
    const att = { member: attestor, at: typeof at === "string" && at.trim() ? at.trim() : this.now(), extent: scope };
    const bad = checkAttestation(att);
    if (bad) return bad;
    const who = String(attestor).trim();
    /* DEC-49 REGION is-transcription-attest */
    if (who === t.transcriber)
      return this.#transcribeRefusal("TRANSCRIPTION_SELF_ATTEST",
        localize("content.index.who_typed_this_transcription_at", "{who} typed this transcription ({at}). An attestation is a SECOND member checking it against the page; the typist's own is not evidence and would raise the ceiling on one member's word", { who: String(who), at: String(t.at) }),
        { content_id: t.content_id, transcriber: t.transcriber });
    const fault = noteFault(note);
    if (fault)
      return this.#transcribeRefusal("ATTEST_NO_NOTE",
        localize("content.index.this_attestation_of_transcriber_s", "this attestation of {transcriber}'s typing {fault}. The note is the attestor's own words on what they compared — the typed text against which page or region — and it is kept with the attestation", { transcriber: String(t.transcriber), fault: String(fault) }),
        { content_id: t.content_id, max_chars: ATTEST_NOTE_MAX });
    /* END DEC-49 REGION is-transcription-attest */
    const before = this.#transcriptionStanding(t.content_id);
    this.sql.exec(`INSERT OR REPLACE INTO transcription_attestations (content_id,bundle_id,attestor,at,note) VALUES (?,?,?,?,?)`,
      t.content_id, t.bundle_id, who, att.at, note);
    const after = this.#transcriptionStanding(t.content_id);
    return {
      ok: true, content_id: t.content_id, transcriber: t.transcriber, attestor: who, at: att.at, extent: scope,
      ceiling_before: before ? before.transcription : null,
      transcription: after ? after.transcription : null,
      says: word("content.says.checked_typing_against", { who: String(who), transcriber: String(t.transcriber) }),
    };
  }

  /** R26: one typing, its text, who typed it, who has attested it (the typist's own `counts: false`), and what a leg
   *  citing it may claim.
   *  @param {TranscriptionReadArgs} [args] @returns {TranscribeRefusal | TranscriptionReadAnswer} */
  transcriptionRead({ id = null, viewer = null } = {}) {
    const src = this.#transcriptionOf(id, viewer);
    if (!src.ok) return src;
    const { t } = src;
    const standing = this.#transcriptionStanding(t.content_id);
    const txs = this.#transcriptionsOver([t.content_id]);
    const tx = txs.by.get(t.content_id);
    return {
      ok: true, content_id: t.content_id, bundle_id: t.bundle_id, capture_sha: t.capture_sha,
      extent_kind: standing ? standing.extent_kind : null, extent: standing ? standing.extent : null,
      ref: standing ? standing.ref : null,
      transcriber: t.transcriber, at: t.at, text: t.text, text_sha256: t.text_sha256,
      chain: standing ? standing.chain : null,
      chain_says: describeChain(standing ? standing.chain : null),
      derivation_cap: standing ? standing.derivation_cap : null,
      transcription: standing ? standing.transcription : null,
      attestations: (tx ? tx.attestations : []).map((a) => ({ attestor: a.attestor, at: a.at, note: a.note,
                                                              counts: a.attestor !== t.transcriber })),
      ...(txs.truncated ? { attestations_truncated: true } : {}),
      says: word("content.says.typed_authored_text", { transcriber: String(t.transcriber), portion: String(standing ? standing.ref : "this portion") }),
    };
  }

  /** R57: THE TYPINGS OF ONE DOCUMENT, listed (`op=transcriptions`), in content-id order, a page at a time: each portion
   *  typed (its row's extent and `ref`), who typed it, when, the digest of the text (the text itself is
   *  `transcriptionRead`'s) and the attestations of it, each with `counts` false for the typist's own as R26 says. A
   *  document the viewer may not see answers exactly as an absent one (R37); one that is not a document is refused by
   *  name, after sight. `cursor` is the last content id listed when more remain, else null. Writes nothing.
   *  @param {TranscriptionsOfArgs} [args] @returns {TranscriptionsRefusal | TranscriptionsPage} */
  transcriptionsOf({ bundleId = null, limit = null, after = null, viewer = null } = {}) {
    const target = typeof bundleId === "string" ? bundleId.trim() : "";
    if (!target)
      return { ok: false, reason: "NO_TARGET",
               detail: localize("content.index.listing_typings_names_document", "listing a document's typings names the document: pass bundleId=<INFO-…>") };
    const kind = this.#typeOf(target);
    if (!kind || !this.sees(target, viewer))
      return { ok: false, reason: "NO_SUCH_BUNDLE", target,
               detail: localize("content.index.no_document_is_addressed_by_3", "no document is addressed by {target} in this record", { target: String(target.slice(0, 60)) }) };
    if (kind !== "information")
      return { ok: false, reason: "NOT_A_DOCUMENT", target, target_type: kind,
               detail: localize("content.index.target_has_no_typings", "{target} is not a document, so nobody has typed any page of it (DEC-21)", { target: String(target.slice(0, 60)) }) };
    const want = Math.floor(Number(limit));
    const cap = want >= 1 ? Math.min(want, TRANSCRIPTIONS_LIMIT_MAX) : TRANSCRIPTIONS_LIMIT_DEFAULT;
    const from = typeof after === "string" ? after : "";
    const page = /** @type {{content_id: string, bundle_id: string, capture_sha: string, transcriber: string, at: string, text_sha256: string, extent_kind: string, extent: string, ref: string}[]} its rows (R24, R45: this module's own tables) */ (this.#rows(
      `SELECT t.content_id, t.bundle_id, t.capture_sha, t.transcriber, t.at, t.text_sha256, c.extent_kind, c.extent, c.ref
         FROM transcriptions t JOIN content c ON c.content_id = t.content_id
        WHERE t.bundle_id=? AND t.content_id>? ORDER BY t.content_id LIMIT ?`, target, from, cap + 1));
    const truncated = page.length > cap;
    const rows = page.slice(0, cap);
    const txs = this.#transcriptionsOver(rows.map((r) => r.content_id));
    const transcriptions = rows.map((r) => {
      const tx = txs.by.get(r.content_id);
      return { content_id: r.content_id, bundle_id: r.bundle_id, capture_sha: r.capture_sha,
               extent_kind: r.extent_kind, extent: storedExtent(r.extent), ref: r.ref,
               transcriber: r.transcriber, at: r.at, text_sha256: r.text_sha256,
               attestations: (tx ? tx.attestations : []).map((a) => ({ attestor: a.attestor, at: a.at,
                                                                      counts: a.attestor !== r.transcriber })) };
    });
    return { ok: true, bundle_id: target, transcriptions, count: transcriptions.length, limit: cap, after: from || null,
             truncated, cursor: truncated ? rows[rows.length - 1]?.content_id ?? null : null,
             ...(txs.truncated ? { attestations_truncated: true } : {}) };
  }

  /* ===================================================================== *
   * THE NOTICE FOR ONE CITED PASSAGE (R29–R31; D-394 / REC-221). Writes nothing: §18.1's strongest guarantee that a
   * proposal is never mistaken for a re-pointing is to make it impossible to persist one.
   * ===================================================================== */

  /** R30: the extent test asked of the NEWER capture. `holds` only on a positive test; an existing row at that extent
   *  of the newer capture is FOUND and named, never minted.
   *  @param {Extent | null} extent @param {string} newerSha
   *  @returns {{holds: boolean, reason: string, existing_content_id: string | null, why: string}} */
  #extentTestAcross(extent, newerSha) {
    /** @param {Extent} e @returns {string | null} */
    const existing = (e) => /** @type {{content_id: string} | null} its row (R45: this module's own table) */ (
      this.#one(`SELECT content_id FROM content WHERE capture_sha=? AND extent=? ORDER BY content_id LIMIT 1`,
                newerSha, canonicalExtent(e)))?.content_id ?? null;
    if (!isObj(extent) || typeof extent.kind !== "string")
      return { holds: false, reason: "extent_unreadable", existing_content_id: null,
               why: word("content.why.cited_passage_extent") };
    if (extent.kind === "document")
      return { holds: true, reason: "whole_document", existing_content_id: existing(extent),
               why: word("content.why.citation_whole_document") };
    const ctx = this.contentContextFor(newerSha, { searched: false });
    const bad = checkContentExtent(extent, ctx);
    const said = bad ? String(bad.detail || bad.code).slice(0, 240) : "";
    if (bad && bad.code === "CONTENT_EXTENT_OUT_OF_RANGE")
      return { holds: false, reason: "outside_newer_capture", existing_content_id: null,
               why: word("content.why.newer_capture_hold", { said: String(said) }) };
    if (bad && bad.code === "CONTENT_EXTENT_NO_CHAIN")
      return { holds: false, reason: "newer_capture_unread", existing_content_id: null,
               why: localize("content.index.nobody_has_read_newer", "nobody has read the newer capture yet, so the record holds no text of it at any extent to test against — that is a fact about this record, not about the document") };
    if (bad)
      return { holds: false, reason: "not_testable", existing_content_id: null,
               why: word("content.why.extent_test_asked", { code: String(bad.code), said: String(said) }) };
    const unheld = extentBoundUnheld(extent, ctx, pdfPageBoxUndetermined);
    if (unheld)
      return { holds: false, reason: "bound_not_held", existing_content_id: null,
               why: word("content.why.extent_exists_tested", { unheld: String(unheld) }) };
    return { holds: true, reason: "extent_in_newer_capture", existing_content_id: existing(extent),
             why: word("content.why.exists_newer_capture", { extent: String(describeExtent(extent)) }) };
  }

  /** A capture's held text with its typed cells, memoised in `memo` under its sha for one read (R47, R55).
   *  @param {string} captureSha @param {NoticeMemo} memo @returns {HeldText} */
  #unitsOf(captureSha, memo) {
    if (!memo.has(captureSha))
      memo.set(captureSha, { ...normUnits(this.#rawUnits(captureSha)), cells: this.#officeOf(captureSha).cells });
    return /** @type {HeldText} the capture's held text, memoised under its sha (R47: this module's own memo) */ (memo.get(captureSha));
  }

  /** N161: the notice for ONE row a caller has read from `content` through R45's read contract (`{content_id,
   *  capture_sha, bundle_id, extent_kind, extent, ref, cited_as}`, `extent` as stored), for `viewer`'s version chains.
   *  No sight gate and no C-80.3: the caller gates the row (R37). Reevaluation calls it per passage with one `memo` for
   *  its read, because one newer capture is usually asked about by every leg citing it. Writes nothing; never throws:
   *  a row that is not an object, or a read that fails, answers null.
   *  @param {unknown} row R47's row (`NoticeRow`); anything that is not an object answers null @param {unknown} viewer
   *  @param {unknown} [memo] one read's memo (`NoticeMemo`); anything that is not a Map is a fresh one @returns {RowNotice | null} */
  noticeForRow(row, viewer, memo = freshMemo()) {
    if (!isObj(row)) return null;
    const given = /** @type {NoticeRow} R45's read contract: a row of this module's own table, read by the caller (R47) */ (row);
    try { return this.#noticeForRow(given, viewer, isMemo(memo) ? memo : freshMemo()); } catch { return null; }
  }

  /** @param {NoticeRow} row @param {unknown} viewer @param {NoticeMemo} memo @returns {RowNotice} */
  #noticeForRow(row, viewer, memo) {
    const extent = storedFields(row.extent);
    const cap = VERSION_NOTICE_ADDRESSES_MAX;
    /* The addresses the capture was retrieved from: provenance's `captured_locators` (its R48 read contract). */
    const addrRows = /** @type {{address_norm: string}[]} provenance's `captured_locators`, by its R48 read contract */ (this.#rows(
      `SELECT DISTINCT address_norm FROM captured_locators WHERE capture_sha=? ORDER BY address_norm LIMIT ?`,
      row.capture_sha, cap + 1));
    const addresses = addrRows.slice(0, cap).map((r) => r.address_norm);
    /** @type {ChainRead[]} */
    const chains = [];
    /** @type {Map<string, VersionGiven>} */
    const newerBySha = new Map([]);
    for (const addr of addresses) {
      const at = this.provenance.versionChain({ addressNorm: addr, at: row.capture_sha, limit: 1, viewer });
      if (!at.ok) {
        chains.push({ address_norm: addr, read: false, reason: at.reason,
                      why: word("content.why.capture_version_chain") });
        continue;
      }
      const after = at.total - 1 - at.at_index;
      /** @type {VersionGiven | null} */
      let newest = null;
      if (after > 0) {
        const last = this.provenance.versionChain({ addressNorm: addr, limit: 1, offset: at.total - 1, viewer });
        newest = last.ok && last.versions[0] ? last.versions[0] : null;
      }
      chains.push({ address_norm: addr, read: true, versions: at.total, position: at.at_index, newer_count: after,
                    newest: newest && { capture_sha: newest.capture_sha, bundle_id: newest.bundle_id,
                                        first_retrieved: newest.first_retrieved } });
      if (newest && !newerBySha.has(newest.capture_sha)) newerBySha.set(newest.capture_sha, newest);
    }
    const read = chains.filter((c) => c.read);
    const allRead = addresses.length > 0 && read.length === addresses.length && addrRows.length <= cap;
    const newer = newerBySha.size > 0 ? true : allRead ? false : null;
    const fullExtent = extent ? /** @type {Extent} the row's own extent (R2, R45: this module's own columns) */ ({ kind: row.extent_kind, ...extent }) : null;
    /** @type {NewerCandidate[]} */
    const candidates = [...newerBySha.values()].map((v) => ({
      bundle_id: v.bundle_id, first_retrieved: v.first_retrieved,
      ...this.#candidateAt(row, fullExtent, v.capture_sha, memo,
        localize("content.index.candidate_same_extent_newer", "a CANDIDATE: a passage at the same extent of the newer capture. It is not established to be the same passage; extent-match is a sufficient signal for a candidate and never evidence of identity")) }));
    /** @type {NoticeState} */
    const state = newer === true
      ? (candidates.length && candidates.every((c) => c.matched) ? "newer_capture_matched" : "newer_capture_undetermined")
      : newer === false ? "no_newer_capture" : "chain_unread";
    const unread = !addresses.length
      ? word("content.text.record_holds_address")
      : addrRows.length > cap
        ? word("content.text.capture_seen_addresses", { cap: String(cap) })
        : word("content.text.least_address_version");
    /* R58: the kind of the passage's own part, read from the unit at exactly the row's extent */
    const own = fullExtent ? kindAt(this.#unitsOf(row.capture_sha, memo), fullExtent) : null;
    const partKind = own && isPartKind(own) && PART_KIND_WORDS[own] ? own : null;
    return {
      content_id: row.content_id, capture_sha: row.capture_sha, bundle_id: row.bundle_id,
      extent_kind: row.extent_kind, ref: refWithKind(row.ref, partKind), part_kind: partKind,
      state, newer, chain_read: newer === false ? true : read.length > 0, affects: affectsOf(state, candidates),
      chains, addresses_asked: addresses.length, addresses_truncated: addrRows.length > cap,
      candidates,
      says: state === "no_newer_capture" ? null : VERSION_NOTICE_STATES[state],
      why: state === "no_newer_capture"
        ? word("content.why.version_chain_capture")
        : state === "chain_unread" ? unread : null,
    };
  }

  /** ONE CANDIDATE (R30, R31), the shape R47's `candidates` and R55's answer share: the extent test asked of capture
   *  `sha` (nothing minted) and the grade read from both captures' units, `memo` carrying them between calls. `held`
   *  is the sentence a candidate whose extent holds says.
   *  @param {NoticeRow} row @param {Extent | null} fullExtent @param {string} sha @param {NoticeMemo} memo @param {string} held
   *  @returns {Candidate} */
  #candidateAt(row, fullExtent, sha, memo, held) {
    const test = this.#extentTestAcross(fullExtent, sha);
    const older = this.#unitsOf(row.capture_sha, memo), newer = this.#unitsOf(sha, memo);
    const g = gradeAcross(row, fullExtent, older, newer);
    /* R60: a reading not held whole says how far it was searched, the newer capture's first (its text is what the passage is looked for in) */
    const searched = searchedOf(newer) || searchedOf(older);
    return { capture_sha: sha,
             extent: test.holds ? fullExtent : null, matched: test.holds, reason: test.reason, why: test.why,
             existing_content_id: test.existing_content_id,
             grade: g.grade, affects: g.affects, grade_reason: g.reason, grade_why: g.why,
             found_at: g.found_at, similarity: g.similarity, ...(searched ? { searched } : {}),
             candidate_only: true, identity: "not_established",
             says: test.holds ? held : "UNDETERMINED: " + test.why };
  }

  /** R55 (N589, K1624): the passage of a row read through R45's contract (R47's `row`) compared with ONE capture the
   *  caller found itself, held at another address (reevaluation R36), exactly as R30 and R31 compare it with a newer
   *  capture on its own chain: one candidate in R47's shape, or null. It reads no version chain and decides neither
   *  that the capture is newer nor that it holds the same work or portion (the caller does), and asks no sight (the
   *  caller gates the row and the capture, R37). Null for a row that is not an object, a capture that is not 64
   *  lowercase hex or is the row's own (a candidate is never the same passage), or a read that fails. Writes nothing;
   *  never throws.
   *  @param {unknown} row R47's row (`NoticeRow`); anything that is not an object answers null @param {unknown} captureSha
   *  @param {unknown} [memo] one read's memo (`NoticeMemo`); anything that is not a Map is a fresh one @returns {Candidate | null} */
  passageAcross(row, captureSha, memo = freshMemo()) {
    if (!isObj(row) || typeof captureSha !== "string" || !/^[0-9a-f]{64}$/.test(captureSha)
        || captureSha === row.capture_sha) return null;
    const given = /** @type {NoticeRow} R45's read contract: a row of this module's own table, read by the caller (R47) */ (row);
    try {
      const extent = storedFields(given.extent);
      return this.#candidateAt(given, extent ? /** @type {Extent} the row's own extent (R2, R45: this module's own columns) */ ({ kind: given.extent_kind, ...extent }) : null, captureSha,
        isMemo(memo) ? memo : freshMemo(),
        localize("content.index.candidate_same_extent_compared", "a CANDIDATE: a passage at the same extent of the capture compared, held at another address. It is not established to be the same passage, nor that capture the same work; extent-match is a sufficient signal for a candidate and never evidence of identity"));
    } catch { return null; }
  }

  /** R29–R31: one cited passage against the newer captures of its document, for a viewer. An absent or invisible
   *  passage is C-80.3. The chains are the ones this viewer sees, and the answer says so.
   *  @param {{contentId?: unknown, viewer?: unknown}} [args] @returns {NoticeRefusal | PassageNotice} */
  passageNotice({ contentId = null, viewer = null } = {}) {
    const cid = String(contentId ?? "").trim();
    const r = cid ? /** @type {NoticeRow | null} its row (R45: this module's own table) */ (this.#one(`SELECT content_id, capture_sha, bundle_id, extent_kind, extent, ref, cited_as
                                 FROM content WHERE content_id=?`, cid)) : null;
    /* DEC-49 REGION is-passage-notice */
    if (!r || !this.sees(r.bundle_id, viewer)) {
      const row = VERSION_NOTICE_CHECKS.VERSION_NOTICE_NO_CONTENT;
      return { ok: false, reason: "VERSION_NOTICE_NO_CONTENT", code: "VERSION_NOTICE_NO_CONTENT", check: row.check,
               translation: row.translation, detail: localize("content.index.no_cited_passage_by_the", "no cited passage by the id '{cid}' is readable here.", { cid: String(cid.slice(0, 80)) }),
               content: cid };
    }
    /* END DEC-49 REGION is-passage-notice */
    return { ok: true, ...this.#noticeForRow(r, viewer, new Map([])), states: VERSION_NOTICE_STATES, grades: VERSION_NOTICE_GRADES,
             wrote: false, proposal_only: true,
             visible_to: localize("content.index.version_chains_visible_to", "the version chains here are the ones visible to you; a version filed in a project you were not invited to is not in them") };
  }

  /* ===================================================================== *
   * THE PASSAGE'S TEXT (R46; N215, K249), for a later module that reads what a cited passage says (consequences R2).
   * ===================================================================== */

  /** R46: the text of a held row's passage, or null. A typing (R24) answers its text byte for byte; any other row the
   *  text the capture's index holds at exactly the row's extent, by the one rule R31 grades a cited passage by
   *  (`heldTextAt`). Null for a row not held, one marked stale (R22: the index now holds the newer reading's text at
   *  that extent, which may not be the text cited; N264), one cited as `bytes` (R4), or text not held whole there: a
   *  caller reads null as the passage held in a form not read, never as empty text. No viewer: a caller that shows the
   *  text asks sight first (R37). Writes nothing; never throws.
   *  @param {unknown} contentId @returns {string | null} */
  passageText(contentId) {
    const held = this.passageHeld(contentId);
    return held && typeof held.text === "string" ? held.text : null;
  }

  /** R46, R60: `passageText` with what it could not say. `{text}` for a passage held (a typing's text, or the text at its extent; `searched` too where
   *  the reading it is read from is not whole), `{text: null, reason, why}` otherwise (`not_held`, `stale`, `cited_as_bytes`, or `heldTextAt`'s own
   *  reason), and `searched: {through, total}` beside a text read from a reading that is not whole or a null owed to one. Never throws.
   *  @param {unknown} contentId @returns {PassageHeld} */
  passageHeld(contentId) {
    /** @param {string} reason @param {string} why @param {{searched?: Searched}} [more] @returns {PassageNotHeld} */
    const no = (reason, why, more = {}) => ({ text: null, reason, why, ...more });
    try {
      const id = typeof contentId === "string" ? contentId.trim() : "";
      const r = id ? /** @type {{content_id: string, capture_sha: string, extent_kind: string, extent: string, cited_as: string, stale: number} | null} its row (R45: this module's own table) */ (
        this.#one(`SELECT content_id, capture_sha, extent_kind, extent, cited_as, stale FROM content
                                  WHERE content_id=?`, id)) : null;
      if (!r) return no("not_held", localize("content.index.no_content_row_by_that", "this record holds no content row by that id"));
      if (r.stale)
        return no("stale", localize("content.index.passage_cited_under_earlier", "the row was cited under an earlier reading of its document, and the text held now is the newer reading's, which may not be the text cited"));
      if (r.cited_as === "bytes") return no("cited_as_bytes", localize("content.index.image_cited_as_bytes", "the passage is an image cited as its bytes, so it has no text"));
      const typed = /** @type {{text: string} | null} its row (R24: this module's own table) */ (this.#one(`SELECT text FROM transcriptions WHERE content_id=?`, r.content_id));
      if (typed) return typeof typed.text === "string" ? { text: typed.text } : no("not_held", localize("content.index.no_content_row_by_that", "this record holds no content row by that id"));
      const e = storedFields(r.extent);
      if (!isObj(e)) return no("extent_unreadable", localize("content.notice.cited_extent_unreadable", "the cited passage's extent could not be read back from its row"));
      const units = normUnits(this.#rawUnits(r.capture_sha));
      const searched = searchedOf(units);
      const held = heldTextAt(/** @type {Extent} the row's own extent (R2, R45: this module's own columns) */ ({ ...e, kind: r.extent_kind }),
                              { ...units, cells: this.#officeOf(r.capture_sha).cells });
      return typeof held.text === "string" ? { text: held.text, ...(searched ? { searched } : {}) }
        : no(held.reason, held.why, searched ? { searched } : {});
    } catch { return no("not_read", localize("content.index.passage_could_not_be_read", "the row's text could not be read")); }
  }

  /* ===================================================================== *
   * WHAT AN OFFICE CAPTURE'S READING STATES ABOUT ITSELF (R52, R53; T33-24, C:A-5, K1448, K1505 (11)). Read, never
   * computed: a cell's value is the file's stored lexical value and a formula's cached value the file's statement
   * (nothing here recalculates); the metadata is what the file says of its own authorship, and this module asserts no
   * act over it.
   * ===================================================================== */

  /** THE ONE READER of the typed cells and the metadata a capture's reading holds (`extraction.readingOf`'s `reading`):
   *  `cells` the per-sheet map `{<sheet name>: cells list | null}` (null when the reading holds none; `null` for a sheet
   *  whose cells are held, not listed), `held` the sheet names the reading says are held, not listed (`cells_held`),
   *  `metadata` the office readers' object (null when none), `read` whether the capture was read at all. Never throws.
   *  @param {unknown} captureSha
   *  @returns {{read: boolean, cells: SheetCells | null, held: string[], metadata: OfficeMetadataGiven | null}} */
  #officeOf(captureSha) {
    /** @type {ReadingGiven | null} */
    let r = null;
    try { r = typeof captureSha === "string" && captureSha ? this.extraction.readingOf(captureSha) : null; } catch { r = null; }
    const reading = r && isObj(r.reading) ? r.reading : null;
    const heldList = reading ? listOf(reading.cells_held) : null;
    return { read: !!r, cells: reading && isObj(reading.cells) ? reading.cells : null,
             held: heldList ? heldList.filter((n) => typeof n === "string") : [],
             metadata: reading && isObj(reading.metadata) ? reading.metadata : null };
  }

  /** R52: the typed cells of a held `sheet-cell` or `sheet-range` row's capture inside its extent, as the reader states
   *  them (`office-readers` R30), in row then column order: `{content_id, capture_sha, extent_kind, extent, cells}`, or
   *  `{cells: null, reason, why}` for a row not held, stale (R22), of another extent kind, or whose reading holds no
   *  typed cells for that sheet. A sheet the reading says it holds without listing (`cells_held`: its text is read whole,
   *  its cells are not all interpreted at intake) has the extent's cells made from the held file by `extraction.cellsOf`
   *  and the answer adds `interpreted: {sheet, from_row, to_row}`, the rows the cells were made for; a range over the
   *  call's bound adds `cells_truncated: true` and `next_row`, never a silently shorter list; a failure to make them is
   *  `reason: "not_read"`. No viewer (R46's terms): a caller that shows them asks sight first (R37). Writes nothing in
   *  the record; never throws.
   *  @param {unknown} contentId @param {unknown} [opts] `{fromRow}`, the row to read from @returns {Promise<CellsRead>} */
  async cellsAt(contentId, opts = null) {
    const fromRow = isObj(opts) ? opts.fromRow : null;
    /** @param {string} reason @param {string} why @returns {CellsNotRead} */
    const no = (reason, why) => ({ cells: null, reason, why });
    try {
      const id = typeof contentId === "string" ? contentId.trim() : "";
      const r = id ? /** @type {CellsRow | null} its row (R45: this module's own table) */ (this.#one(`SELECT content_id, capture_sha, extent_kind, extent, stale FROM content WHERE content_id=?`, id))
        : null;
      if (!r) return no("not_held", localize("content.index.no_content_row_by_that", "this record holds no content row by that id"));
      if (r.stale)
        return no("stale", localize("content.index.row_cited_under_earlier", "the row was cited under an earlier reading of its document, and the cells held now are the newer reading's, which may not be the cells cited"));
      const e = storedExtent(r.extent);
      if (r.extent_kind !== "sheet-cell" && r.extent_kind !== "sheet-range")
        return no("not_a_sheet_extent", localize("content.index.the_row_cites_a_extent", "the row cites a {extent_kind} extent, which names no cells of a sheet", { extent_kind: String(r.extent_kind) }));
      /** @type {Members} */
      const extent = { ...(isObj(e) ? e : {}), kind: r.extent_kind };
      /* K4922: a window of a range over the call's bound is read call after call, each from the row the last named `next_row`; the row is inside the extent */
      /** @type {number | null} */
      let from = null;
      if (fromRow !== null && fromRow !== undefined) {
        const box = extentBox(extent);
        if (typeof fromRow !== "number" || !Number.isInteger(fromRow) || fromRow < 1 || !box || fromRow < box.r0 || fromRow > box.r1)
          return no("from_row_outside_extent", localize("content.index.from_row_outside_extent", "row {fromRow} is not a row of the cited cells, so there is nothing to read from it", { fromRow: String(typeof fromRow === "number" || typeof fromRow === "string" ? String(fromRow).slice(0, 20) : typeof fromRow) }));
        from = fromRow;
      }
      const office = this.#officeOf(r.capture_sha);
      const sheet = typeof extent.sheet === "string" ? extent.sheet.trim() : "";
      if (office.held.includes(sheet) && !(office.cells && Array.isArray(office.cells[sheet])))
        return await this.#heldCellsAt(r, e, extent, sheet, from);
      const got = typedCellsAt(extent, office.cells);
      if (!got.cells) return no(got.reason, got.why);
      if (from !== null) got.cells = got.cells.filter((c) => (a1ToRowCol(c.source.cell) || { row: 0 }).row >= from);
      return { content_id: r.content_id, capture_sha: r.capture_sha, extent_kind: r.extent_kind, extent: e, cells: got.cells };
    } catch {
      return no("not_read", localize("content.index.row_cells_could_not", "the row's cells could not be read"));
    }
  }

  /** R52's held arm: the extent's rows and columns asked of `extraction.cellsOf` (its ranged read of the held file),
   *  its rows passed through `typedCellsAt` so the column box and reversed corners are honoured exactly as for a listed
   *  sheet. Never throws: a read that fails is `not_read`.
   *  @param {CellsRow} r @param {Extent | null} e @param {Members} extent @param {string} sheet @param {number | null} [from]
   *  @returns {Promise<CellsRead>} */
  async #heldCellsAt(r, e, extent, sheet, from = null) {
    /** @param {string} reason @param {string} why @returns {CellsNotRead} */
    const no = (reason, why) => ({ cells: null, reason, why });
    const notRead = () => no("not_read", localize("content.index.row_cells_could_not", "the row's cells could not be read"));
    const box = extentBox(extent);
    /* with no box, `typedCellsAt` answers no cells, with its reason (an extent naming no readable cell or range) */
    if (!box) { const bad = typedCellsAt(extent, { [sheet]: [] }); return bad.cells === null ? no(bad.reason, bad.why) : notRead(); }
    if (typeof this.extraction.cellsOf !== "function") return notRead();
    /** @type {CellsGiven | null} */
    let got = null;
    try { got = await this.extraction.cellsOf(r.capture_sha, sheet, { fromRow: from ?? box.r0, toRow: box.r1, fromCol: box.c0, toCol: box.c1 }); }
    catch { return notRead(); }
    if (!got || !Array.isArray(got.cells))
      return got && typeof got.reason === "string" && got.reason !== "bytes_not_held"
        ? no(got.reason, typeof got.why === "string" ? got.why : localize("content.index.row_cells_could_not", "the row's cells could not be read"))
        : notRead();
    const inside = typedCellsAt(extent, { [sheet]: got.cells });
    if (!inside.cells) return no(inside.reason, inside.why);
    const next = typeof got.next_row === "number" && Number.isInteger(got.next_row) ? got.next_row : null;
    const rows = isObj(got.interpreted) ? got.interpreted : { sheet, from_row: from ?? box.r0, to_row: next === null ? box.r1 : next - 1 };
    return { content_id: r.content_id, capture_sha: r.capture_sha, extent_kind: r.extent_kind, extent: e, cells: inside.cells,
             interpreted: { sheet: rows.sheet ?? sheet, from_row: rows.from_row, to_row: rows.to_row },
             ...(next === null ? {} : { cells_truncated: true, next_row: next }) };
  }

  /** R53: the metadata an office capture's reading holds (`office-readers` R31), `{capture_sha, metadata: {author,
   *  lastModifiedBy, created, modified, source}}` each as the file writes it, or `{metadata: null, reason, why}` when
   *  the capture was never read, is not an office document, or its reading holds none. What the file states about
   *  itself, read by `events` for an edit act; it is never a fact here. Writes nothing; never throws.
   *  @param {unknown} captureSha @returns {OfficeMetadataRead} */
  officeMetadataOf(captureSha) {
    /** @param {string} reason @param {string} why @returns {{metadata: null, reason: string, why: string}} */
    const no = (reason, why) => ({ metadata: null, reason, why });
    try {
      const sha = typeof captureSha === "string" ? captureSha.trim() : "";
      const held = this.#officeOf(sha);
      if (!held.read) return no("never_read", localize("content.index.no_reading_of_that", "this record holds no reading of that capture"));
      const m = held.metadata;
      if (m) {
        /** @param {OfficeMetadataName} k @returns {string | null} */
        const v = (k) => (m[k] === undefined ? null : m[k]);
        return { capture_sha: sha, metadata: { author: v("author"), lastModifiedBy: v("lastModifiedBy"),
                                               created: v("created"), modified: v("modified"), source: v("source") } };
      }
      const kind = this.contentContextFor(sha, { searched: false }).container;
      if (kind && kind.office === false)
        return no("not_office", localize("content.index.v1_so_it_states_no", "{v1}, so it states no office metadata", { v1: String(kind.kind_why || localize("content.index.capture_not_office_document", "the capture is not an office document")) }));
      return no("none_held", localize("content.index.reading_holds_no_office", "the capture's reading holds no office metadata (its file has no readable core-properties part, or it was read before readings carried it)"));
    } catch {
      return no("not_read", localize("content.index.capture_metadata_could_not", "the capture's metadata could not be read"));
    }
  }

  /* ===================================================================== *
   * THE CROP (R32; D-419, K70).
   * ===================================================================== */

  /** R59: the whole bytes of a capture by its whole digest, read through `readRange` in ranges of `RANGE_BYTES` to the end, or null when the record holds
   *  none (the first range refused) or a range fails. Never throws.
   *  @param {string} captureSha @returns {Promise<Uint8Array | null>} */
  async #capturedBytes(captureSha) {
    /** @type {CaptureStore} */
    const store = { core: this.record, provenance: this.provenance };
    /** @type {Uint8Array[]} */
    const chunks = [];
    let total = 0;
    try {
      for (;;) {
        const got = await this.readRange(store, captureSha, total, RANGE_BYTES);
        if (!(got instanceof Uint8Array)) return null;
        if (got.length) { chunks.push(got); total += got.length; }
        if (got.length < RANGE_BYTES) break;
      }
    } catch { return null; }
    if (!total) return null;
    if (chunks.length === 1) return chunks[0] ?? null;
    const all = new Uint8Array(total);
    let at = 0;
    for (const c of chunks) { all.set(c, at); at += c.length; }
    return all;
  }

  /** R32: the crop of an image cited by page and rectangle, cut through `pdf-pixels` from the capture's own bytes in
   *  the evidence store, its file as `bytes_base64` (N119), and served as a DERIVED RENDITION that says so
   *  (EXTRACTION-BREADTH §3.4: "the viewer shows the crop; the crop is not the evidence"). Writes nothing. A crop from bytes whose digest is not the row's capture is
   *  refused rather than shown.
   *  @param {{contentId?: unknown, viewer?: unknown}} [args] @returns {Promise<CropRefused | CropServed>} */
  async cropOf({ contentId = null, viewer = null } = {}) {
    const id = typeof contentId === "string" ? contentId.trim() : "";
    const r = id ? /** @type {{content_id: string, capture_sha: string, bundle_id: string, extent_kind: string, extent: string} | null} its row (R45: this module's own table) */ (
      this.#one(`SELECT content_id, capture_sha, bundle_id, extent_kind, extent FROM content WHERE content_id=?`, id))
      : null;
    if (!r || !this.sees(r.bundle_id, viewer))
      return { ok: false, reason: "NO_SUCH_CONTENT", target: id || null,
               detail: localize("content.index.no_content_row_addressed_2", "no content row is addressed by this id in this record") };
    /** @type {Members} */
    const e = storedFields(r.extent) || {};
    if (r.extent_kind !== "image" || e.part != null || !Number.isInteger(e.page))
      return { ok: false, reason: "CROP_NOT_A_PAGE_IMAGE", content_id: r.content_id, extent_kind: r.extent_kind,
               detail: r.extent_kind !== "image"
                 ? localize("content.index.this_row_cites_a_extent", "this row cites a {extent_kind} extent, and only an image on a PDF page has a crop", { extent_kind: String(r.extent_kind) })
                 : localize("content.index.image_member_of_container", "this row cites an image that is a member of a container (an embedded part), whose bytes are the image itself rather than a rectangle of a page; there is nothing to cut out of it") };
    const store = this.record.evidenceStore();
    if (!store)
      return { ok: false, reason: "CROP_NO_EVIDENCE_STORE", content_id: r.content_id,
               detail: localize("content.index.no_evidence_store_set_up", "your team's Civicsmith has no evidence store set up, so the capture's bytes cannot be read and no crop was made. That is a fact about how your team's Civicsmith is set up, not about the image") };
    /* R59: the capture's bytes by its WHOLE digest through `acquisition.readRange` (its R113), whether it is held whole or in parts: a range at a time
       to the end (a range reaching past it answers the bytes that exist, one at or past it an empty array), never by resolving a part */
    const bytes = await this.#capturedBytes(r.capture_sha);
    if (!bytes)
      return { ok: false, reason: "CROP_CAPTURE_NOT_HELD", content_id: r.content_id, capture_sha: r.capture_sha,
               detail: localize("content.index.evidence_store_holds_no", "the evidence store holds no object under this row's capture, so no crop was made") };
    const out = await cropImage(bytes, { kind: "image", page: e.page, rect: listOf(e.rect) });
    if (!out || out.ok !== true)
      return { ok: false, reason: "CROP_NOT_DERIVABLE", content_id: r.content_id, derived: true,
               pdf_pixels_reason: out && typeof out.reason === "string" ? out.reason : null,
               pdf_pixels_why: out && typeof out.why === "string" ? out.why : null,
               detail: localize("content.index.image_could_not_be_cut", "the image this row's extent names could not be cut out of its document; pdf-pixels' own reason is beside this one") };
    if (out.capture_sha256 !== r.capture_sha)
      return { ok: false, reason: "CROP_CAPTURE_MISMATCH", content_id: r.content_id, capture_sha: r.capture_sha,
               cropped_from: out.capture_sha256 ?? null,
               detail: localize("content.index.crop_taken_from_bytes", "the crop was taken from bytes whose sha256 is not the capture this row names, so it is not handed back") };
    /* N119: the wire form is the module's, so every route hands back one encoding: the rendition's file as standard
       base64 (`bytes_base64`, D-419), whose `file_sha256` the answer states. Raw octets would reach JSON as an object
       keyed by index. */
    const { bytes: file, ...rest } = out;
    return { ...rest, bytes_base64: base64Of(file), ok: true, derived: true, content_id: r.content_id,
             capture_sha: r.capture_sha,
             says: localize("content.index.derived_rendition_for_display", "a derived rendition for display: the evidence is the capture's bytes plus the extent, and this crop is not itself evidence") };
  }
}

/* ======================================================================= *
 * PURE HELPERS.
 * ======================================================================= */

/** Standard base64 of a byte array, in chunks (a crop can be megabytes; one spread would overflow the call stack).
 *  @param {Uint8Array} bytes @returns {string} */
function base64Of(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
  let bin = "";
  for (let i = 0; i < b.length; i += 0x8000) bin += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(bin);
}

/** The chain a held reading carries (R42), or null. @param {HeldReading | null} reading @returns {Chain | null} */
function chainOfReading(reading) {
  const chain = reading && typeof reading === "object" ? reading.text_source ?? null : null;
  return Array.isArray(chain) ? chain : null;
}

/** D-440 — IS THIS CAPTURE AN OFFICE CONTAINER, whose own bytes can hold an embedded media part? THREE-VALUED: `true`
 *  (the format registry's entry for the capture's format walks parts), `false` (a registered format with no parts
 *  walk), `null` (the record does not hold which format, STATED in `kind_why`). A property of the registry, never a
 *  list of slugs. The format comes from the capture's provenance profile, else the reading's own `text_container`.
 *  @param {HeldReading | null} reading @param {string | null} captureFormat @param {boolean} held
 *  @returns {{format: string | null, office: boolean | null, kind_why: string}} */
function containerKindOf(reading, captureFormat, held) {
  const fromReading = reading && typeof reading === "object" && typeof reading.text_container === "string"
    && reading.text_container.trim() ? reading.text_container.trim() : null;
  const format = captureFormat || fromReading;
  const source = captureFormat ? word("content.text.capture_provenance_profile") : word("content.text.capture_reading");
  if (format && format !== "undetermined") {
    const entry = getFormat(format);
    if (entry) {
      const office = typeof entry.parts === "function";
      return { format, office,
               kind_why: word("content.kind_why.records_capture_format", { source: String(source), format: String(format), office_clause: String(office ? word("content.kind_why.office_container_bytes") : word("content.kind_why.office_container_bytes_hold")) }) };
    }
    return { format, office: null,
             kind_why: word("content.kind_why.records_capture_format_build", { source: String(source), format: String(format.slice(0, 40)) }) };
  }
  const ext = reading && typeof reading === "object" && reading.container_extent
    && typeof reading.container_extent === "object" ? reading.container_extent : null;
  if (ext && Array.isArray(ext.levels) && ext.levels.length)
    return { format: null, office: true,
             kind_why: localize("content.index.reading_carries_container_extent", "the capture's reading carries a container extent an office entry itemised, so it is an office container, though no format key was recorded") };
  return { format: null, office: null,
           kind_why: !held
             ? word("content.kind_why.record_holds_reading")
             : format === "undetermined"
               ? localize("content.index.format_registry_could_not", "the format registry could not determine this capture's format at acquire, so whether it is a container is UNDETERMINED")
               : localize("content.index.record_does_not_hold_format", "this record does not hold this capture's format (it was promoted before the format was projected, and its reading names no container), so whether it is a container is UNDETERMINED") };
}

/** THE LEGACY CONNECTION AXIS on a standing, for the earned registry that still composes it (`standings`'
 *  `connectionByBundle`), until `connections` takes a portion's connection grade (R20, the Suggestions). A `document`
 *  row earns exactly what the document earns; a portion is undetermined and stated, never borrowed from the document
 *  (Bob, 2026-09-14, 5.1).
 *  @param {ContentRow} r @param {Extent} extent @param {ConnectionByBundle} connectionByBundle @returns {ConnectionAxis} */
function legacyConnectionAxis(r, extent, connectionByBundle) {
  const doc = connectionByBundle && connectionByBundle[r.bundle_id] ? connectionByBundle[r.bundle_id] : null;
  if (r.extent_kind === "document")
    return doc ? { determined: true, grain: "document", ...doc }
      : { determined: false, grain: "document", grade: null, undetermined_because: "NO_RESOLUTION",
          empty_level: localize("content.index.connection_no_captured_resolution", "connection — no captured resolution of this document to the subject"),
          why: localize("content.index.no_capture_resolves_subject", "no capture of this document resolves to this inquiry's subject at A, B or C, so this row earns nothing on the connection axis. The honest leg is testimony (grade D, with an author and a date) or no grade at all. Absence here is a fact about what the recogniser matched, never evidence about what the document says") };
  return { determined: false, grain: "portion", grade: null, undetermined_because: "READING_POSITION_ABSENT",
           empty_level: localize("content.index.position_within_reading", "position within the reading — reading_refs records THAT a reference was read in this document and not WHERE it was read (I2, FW-17)"),
           why: localize("content.index.this_leg_cites_describeextent_and", "this leg cites {describeExtent} and refers only to that portion (Bob, 2026-09-14). Whether any resolution of this document to the subject was established inside it is undetermined and stated, never borrowed from the whole document. The document-grain answer is under earned.connection for {bundle_id}, and it is the DOCUMENT's, not this portion's", { describeExtent: String(describeExtent(extent)), bundle_id: String(r.bundle_id) }) };
}

/** @type {WeakMap<object, Content>} */
const instances = new WeakMap();

/** The one content instance for `host` (the Durable Object's `ctx`, with its `storage`); `deps` are read on the first
 *  call only. At creation it declares its tables explicitly (R54, R39; record-core R21).
 *  @param {ContentHost} host @param {ContentDeps | null} [deps] @returns {Content} */
export function contentOf(host, deps) {
  let c = instances.get(host);
  if (!c) {
    /** @type {ContentDeps} */
    const d = deps || {};
    const record = d.record || recordOf(host);
    const membership = d.membership || membershipOf(host, { record });
    const provenance = d.provenance || provenanceOf(host);
    const extraction = d.extraction || extractionOf(host);
    const made = new Content({ ...d, storage: d.storage || host.storage, record, membership, provenance, extraction });
    c = made;
    instances.set(host, made);
    declareTables(record);
    /* R22 (REC-82): the stale mark on every replaced reading, registered with extraction (its R24; K31's pattern). */
    /* R41: the capture's units as they stood before the write (extraction R24's `unitsBefore`, K141) are graded against
       the units the write left, which the index holds at this call (the listener runs after the write). */
    made.extraction.onReading("content", (e) => ({ staled: made.markStale(e.captureSha, e.chainAfter, { unitsBefore: e.unitsBefore ?? null }) }));
    joinTestimony(made);
    registerFigures(made);
  }
  return c;
}

/** R54 (plan T33, Rules (6)), R39: the four tables declared explicitly through record-core's `declareTable` (its R21),
 *  each keyed to its bundle by `bundle_id` and cleared by purge, seen as that bundle is seen (R37), and every other
 *  class as `declarePurge`'s default form gives it. A refusal (another module holding one of them, or content
 *  declaring twice) is a defect of the wiring and throws.
 *  @type {Readonly<{purge: "clear", expunge: "none", export: "admin-only", sight: "bundle", derive: "stored", version_chain: false}>} */
export const CONTENT_TABLE_CLASSES = Object.freeze({
  purge: "clear", expunge: "none", export: "admin-only", sight: "bundle", derive: "stored", version_chain: false,
});
/** @param {RecordCore} record @returns {void} @throws {Error} when record-core refuses the tables */
function declareTables(record) {
  const answer = record.declareTable("content", CONTENT_TABLES.map((name) => ({ name, ...CONTENT_TABLE_CLASSES })));
  if (answer && answer.ok === false)
    throw new Error(`content: record-core refused its tables: ${answer.code || answer.reason}${answer.table ? ` (${answer.table})` : ""}`);
}

/** R49: the testimony path's check and mint, registered once on provenance's testimony slot (its R52), which
 *  control-plane's promotion step runs (its R42, `src/control-plane/step.mjs`) where the retired legacy store's step
 *  ran them. A provenance with no slot (a test's
 *  stand-in) is left alone; a refusal (content registering twice) is a defect of the wiring and throws. */
/** @param {Content} c @returns {void} @throws {Error} when provenance refuses the registration */
function joinTestimony(c) {
  const p = c.provenance;
  if (!p || typeof p.onTestimony !== "function") return;
  const answer = p.onTestimony("content", { check: (t) => c.testimonyCheck(t), project: (t) => c.testimonyProject(t) });
  if (answer && answer.ok === false) throw new Error(`content: provenance refused its testimony registration: ${answer.code || answer.reason}`);
}

/** R51: this module's figures, registered with record-core's `registerCounts` (its R63) once per storage, when the
 *  instance is first made. A record with no seam (a test's stand-in) is left alone; a refusal (another module reporting
 *  one of these figures, or content registering twice) is a defect of the wiring and throws. */
/** @param {Content} c @returns {void} @throws {Error} when record-core refuses the figures */
function registerFigures(c) {
  const record = c.record;
  if (!record || typeof record.registerCounts !== "function") return;
  const answer = record.registerCounts("content", [...CONTENT_COUNT_KEYS], (hid) => c.counts(hid));
  if (answer && answer.ok === false)
    throw new Error(`content: record-core refused its figures: ${answer.reason}${answer.heldBy ? ` (held by ${answer.heldBy})` : ""}`);
}
