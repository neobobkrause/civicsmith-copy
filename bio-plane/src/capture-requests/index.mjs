/* capture-requests — the AI's capture requests: the door, the drain, the reads (requirements:
 * `build/requirements/capture-requests.md`; K58, K102, K103, K109, N35, N39, N63). Extracted from `legacy-store` in
 * T7 (T6-8) per `build/extraction/capture-requests.md`.
 *
 * THE SPINE, AND IT IS THE MODULE: THE AI DOES NOT CAPTURE. IT REQUESTS, AND THE DAEMON CAPTURES WITH PROVENANCE
 * PRESERVED. Bob, 2026-08-05: *"capturing a document (with provenance preserved) is something the daemon does
 * (sometimes at the suggestion of an AI)."* So the requester holds no capture write at all and never touches the
 * provenance chain, which is the foundation the whole trust model rests on. `captureRequest` writes a ROW and cannot
 * fetch; `drain` fetches and cannot be reached by a caller except as the daemon's verb.
 *
 * THE FENCE IS IN PROCESS (K58). The drain fires `capture`'s trusted in-process arm with the row's own address,
 * purpose, agent and render flag, which is exactly what the conduct check judged; nothing outside this module's drain
 * can reach that arm, and `op=acquire` refuses `via: "capture-request"` from any caller (C-28.13, acquisition R1).
 *
 * DEC-47's CONDUCT IS ENFORCED ONCE, AT THE DRAIN. The authorisation question is CLOSED — the inquiry and the session
 * launch ARE the authorisation, and a member asked to approve forty URLs *"has not done the research and cannot judge
 * them"*. What remains is behaviour: a UA with a contact URL, a purpose token, and rate. All three fire in
 * `is-capture-conduct` and nowhere else. AND ROBOTS.TXT IS NOT ONE OF THEM (BOB-3, RULED 2026-08-07): there is no
 * robots rule here and the drain fetches no `robots.txt`.
 *
 * ATTRIBUTION STATES BOTH PRINCIPALS (DEC-27(b), DEC-55.4). The act is the DAEMON'S, performed AT THE SESSION'S
 * REQUEST, and the record names the plane-credential principal AND the Claude-account principal — never a token
 * value, and never a person's name in the actor slot. A record naming one of the two is the defect, so the composer
 * refuses and the capture is not made.
 *
 * Reached through `captureRequestsOf(ctx, deps)` (K61); every module it uses is reached through its own factory on
 * the same storage, and a test may pass its own. */
import { isPublicHttpsLocator } from "../record-grammar/locator.mjs";
import { MACHINE_AUTHOR_PREFIX } from "../record-grammar/actors.mjs";
import { normalizeType } from "../record-grammar/types.mjs";
import { createSha256 } from "../record-grammar/sha256.mjs";
import { RENDER_CAPTURE_CHECKS, civicsmithUserAgent } from "../acquisition/index.mjs";
import { recordOf, stampInstant } from "../record-core/index.mjs";
import { viewerPredicate, listenerRefusal, MODULE_ORDER } from "../membership/index.mjs";
import { promotionOf } from "../promotion/index.mjs";
import { governorOf } from "../host-governor/index.mjs";
import { captureOf } from "../capture/index.mjs";
import { credentialsOf } from "../capture-sources/credentials.mjs";
import { observationLogOf } from "../observation-log/index.mjs";
import { inquiryOf } from "../inquiry/index.mjs";
import { runPrincipalGate, runPrincipalOf } from "../run-rules/index.mjs";
import { normalizeAddress } from "../subresources.mjs";
import { standardsOf } from "../standards/index.mjs";
import { stepsOf } from "../steps/index.mjs";
import { migrateCaptureRequests } from "./schema.mjs";
import { CAPTURE_REQUEST_CHECKS, CAPTURE_SOURCE_CHECKS, CAPTURE_PURPOSES, CAPTURE_UA_MODES, CAPTURE_UA_MODE_ALIASES,
         uaModeOf, userAgentIsLegible } from "./checks.mjs";
import { word, localize } from "../setup-words/index.mjs";

/** @import { RecordCore, Hid, JsonValue, OpsUrl } from "../record-core/index.mjs" */
/** @import { ListenerRefused } from "../member-roster/index.mjs" */
/** @import { ObservationLog } from "../observation-log/index.mjs" */
/** @import { HostGovernor } from "../host-governor/index.mjs" */
/** @import { CaptureCredentials, FetchCredential } from "../capture-sources/credentials.mjs" */
/** @import { Steps } from "../steps/index.mjs" */
/** @import { Standards, Refused as StandardsRefused } from "../standards/index.mjs" */
/** @import { CheckRow, CaptureRequestCode } from "./checks.mjs" */

/* ------------------------------------------------------------------ the kinds this module reads and answers */

/** A column's value as SQL hands it back. @typedef {string | number | bigint | null} CrValue */
/** A row as SQL answers it, before this module decodes its own tables. @typedef {{readonly [column: string]: CrValue}} Columns */
/** The host's SQL handle, the part this module calls. @typedef {{readonly exec: (query: string, ...bindings: unknown[]) => Iterable<Columns, undefined, undefined>}} CrSql */
/** The host's storage, the part this module reads (its SQL), as the Durable Object hands it with its synchronous
 *  transaction. @typedef {{readonly sql: CrSql, readonly transactionSync?: <T>(fn: () => T) => T, readonly storage?: undefined}} CrStorage */
/** What `captureRequestsOf` is handed: a Durable Object's state, whose `storage` holds the SQL handle. @typedef {{readonly storage: CrStorage}} CaptureRequestsHost */
/** The instance's bindings, each by its name. @typedef {{readonly [binding: string]: unknown}} CaptureRequestsEnv */
/** A caller's arguments, each read and judged here. @typedef {{readonly [name: string]: unknown}} Args */
/** The promotion instance `promotionOf` answers. @typedef {ReturnType<typeof promotionOf>} Promotion */

/**
 * A row of `capture_requests` as this module's own table holds it (./schema.mjs).
 * @typedef {Object} RequestRow
 * @property {string} request
 * @property {string | null} run
 * @property {string | null} target
 * @property {string} address
 * @property {string} host
 * @property {string} purpose
 * @property {string} ua_mode
 * @property {string} principal_plane
 * @property {string | null} principal_claude
 * @property {string} state requested | draining | captured | refused | expired
 * @property {string | null} code
 * @property {string | null} detail
 * @property {string | null} capture_sha
 * @property {number} attempts
 * @property {string} requested_at
 * @property {string} updated
 * @property {string} expires
 * @property {string | null} captured_at
 * @property {string | null} lead_inquiry
 * @property {string | null} run_woken_at
 * @property {number} render 0 or 1
 * @property {string | null} source_reason
 * @property {string | null} sweep
 * @property {number | null} co_archive 0, 1 or null
 * @property {string | null} step
 */
/**
 * A row of `records_requests` as this module's own table holds it.
 * @typedef {Object} RecordsRow
 * @property {string} request
 * @property {string} standard
 * @property {string} citation JSON
 * @property {string} addressee JSON
 * @property {string} opened_by
 * @property {string} opened_at
 * @property {string} state open | answered
 * @property {string | null} answer
 * @property {string | null} answer_capture
 * @property {string | null} answer_note
 * @property {string | null} answered_by
 * @property {string | null} answered_at
 */
/**
 * A row of `capture_request_platforms` as this module's own table holds it.
 * @typedef {Object} PlatformRow
 * @property {string} mark
 * @property {string} host
 * @property {string} kind
 * @property {string} scope
 * @property {string} marked_by
 * @property {string} marked_at
 * @property {string | null} withdrawn_at
 * @property {string | null} withdrawn_by
 */

/**
 * The fields of a request the attribution is composed from (R10): a stored row, or any part of one.
 * @typedef {Object} AttributionFields
 * @property {string | null} [run]
 * @property {string | null} [target]
 * @property {unknown} [principal_plane] read as text, trimmed
 * @property {unknown} [principal_claude] read as text, trimmed
 */
/**
 * R10, R56: the daemon's act at a member's own request: her stamp is its one principal.
 * @typedef {{ok: true, actor: string, machine_attributed: true,
 *            at_the_request_of: {member: string, inquiry: string | null, run?: undefined},
 *            principals: {plane: string, claude?: undefined}, statement: string,
 *            code?: undefined, plane?: undefined, claude?: undefined}} MemberAttribution
 */
/**
 * R10: the daemon's act at a run's request: the run and both its principals.
 * @typedef {{ok: true, actor: string, machine_attributed: true,
 *            at_the_request_of: {run: string | null | undefined, inquiry: string | null | undefined, member?: undefined},
 *            principals: {plane: string, claude: string}, statement: string,
 *            code?: undefined, plane?: undefined, claude?: undefined}} RunAttribution
 */
/** R10: an attribution composed. @typedef {MemberAttribution | RunAttribution} Attributed */
/**
 * R10's attribution, or its refusal when it cannot state both principals.
 * @typedef {Attributed | {ok: false, code: "CAPTURE_ATTRIBUTION_ONE_PRINCIPAL", plane: string | null, claude: string | null,
 *            actor?: undefined, machine_attributed?: undefined, at_the_request_of?: undefined, principals?: undefined,
 *            statement?: undefined}} Attribution
 */
/**
 * R6–R8, R56: a request written, or the standing one answered for the same key.
 * @typedef {Object} CaptureRequestAnswer
 * @property {true} ok
 * @property {string} request
 * @property {string | null} run
 * @property {string | null} target
 * @property {string} address
 * @property {string} host
 * @property {string} purpose
 * @property {string} ua_mode
 * @property {string | null} lead_inquiry
 * @property {boolean} render
 * @property {string | null} sweep
 * @property {boolean | null} co_archive
 * @property {string | null} step
 * @property {string} state
 * @property {boolean} requested
 * @property {boolean} already
 * @property {string} [requested_at]
 * @property {string} [expires]
 * @property {{plane: string, claude: string | null}} principals
 * @property {string} [detail]
 * @property {boolean | null} [drains] R56: whether a member's request will be drained
 * @property {undefined} [reason]
 * @property {undefined} [code]
 * @property {undefined} [check]
 * @property {undefined} [translation]
 * @property {undefined} [fields]
 * @property {undefined} [site_kind]
 */
/**
 * R1–R8, R56: the door's fields as a caller in process sends them (`captureRequest`'s first argument). The door reads
 * each and judges it, and refuses what it does not accept, so it also takes any other value.
 * @typedef {Object} CaptureRequestFieldsIn
 * @property {string | null} [run] R1: the running run the request is a production of; absent, a member's own (R56)
 * @property {unknown} [address] R2: a public https address
 * @property {string | null} [target] R3: the inquiry the capture is for
 * @property {unknown} [purpose] R5: a purpose token
 * @property {unknown} [render] R46: whether to render
 * @property {string | null} [step] R55: the run's step the request carries
 * @property {string | null} [lead_inquiry] R3
 * @property {string | null} [sweep] R45
 * @property {unknown} [co_archive] R50
 * @property {unknown} [site_kind] R40
 * @property {unknown} [lead] R3: `lead_inquiry`'s other name
 * @property {unknown} [ua_mode] R14
 * @property {unknown} [uaMode] R14: `ua_mode`'s other name
 */
/** The control plane's stamps on a door call, and an in-process caller's stated instant. @typedef {{viewer?: unknown, caller?: unknown, at?: unknown}} CaptureRequestStamps */
/** R1–R8, R56: the door's answer: a request written or the standing one, or a refusal. @typedef {Refusal | CaptureRequestAnswer} CaptureRequestResult */
/**
 * R1–R8, R56: the door as a user module calls it (`CaptureRequests#captureRequest`), for a dependency it is handed.
 * @typedef {{captureRequest: (a?: CaptureRequestFieldsIn, stamps?: CaptureRequestStamps) => CaptureRequestResult}} CaptureRequestDoor
 */
/**
 * One request as every read answers it (R24, R25, R40): its fields less the principals, and the attribution.
 * @typedef {Object} RequestView
 * @property {string} request
 * @property {string | null} run
 * @property {string | null} target
 * @property {string} address
 * @property {string} host
 * @property {string} purpose
 * @property {string} ua_mode
 * @property {string} state
 * @property {string | null} code
 * @property {string | null} detail
 * @property {string | null} capture_sha
 * @property {number} attempts
 * @property {string} requested_at
 * @property {string} updated
 * @property {string} expires
 * @property {string | null} captured_at
 * @property {string | null} lead_inquiry
 * @property {string | null} run_woken_at
 * @property {boolean} render
 * @property {string | null} source_reason
 * @property {string | null} sweep
 * @property {boolean | null} co_archive
 * @property {string | null} step
 * @property {{state: string, content: string, code: string | null, check: string | null, translation: string | null} | null} render_deferral
 * @property {Attribution} attribution
 */
/** R23, R26: a bounded read's page. @typedef {{count: number, limit: number, truncated: boolean, requests: RequestView[]}} RequestPage */
/**
 * R29: a run's outstanding requests and its completions not yet told to it, each bounded.
 * @typedef {{run: string | null, outstanding: RequestView[], outstanding_truncated: boolean, completions: RequestView[],
 *            completions_truncated: boolean}} RunWaits
 */
/**
 * R51–R53: a records request as every answer gives it.
 * @typedef {Object} RecordsEntry
 * @property {string} request
 * @property {string} standard
 * @property {JsonValue} citation the JSON stored, parsed; null when it does not parse
 * @property {JsonValue} addressee the JSON stored, parsed; null when it does not parse
 * @property {string} opened_by
 * @property {string} opened_at
 * @property {string} state
 * @property {string | null} answer
 * @property {string | null} answer_capture
 * @property {string | null} answer_note
 * @property {string | null} answered_by
 * @property {string | null} answered_at
 */
/**
 * standards' R17 answer for a standard that answered nothing here, in its shape (no row of this module's).
 * @typedef {{ok: false, reason: "NO_SUCH_STANDARD", code: "NO_SUCH_STANDARD", check: null, translation: null,
 *            standard: string | null, detail: string}} StandardRefusal
 */
/**
 * R46: a platform mark as every answer gives it.
 * @typedef {{mark: string, host: string, kind: string, scope: string, marked_by: string, marked_at: string,
 *            withdrawn_at: string | null, withdrawn_by: string | null}} MarkEntry
 */
/** The fields R46's MEMBER_CAPTURE_ONLY carries beside its row. @typedef {{route: string, request?: string, site_kind?: string, address?: string}} MemberOnlyFields */
/**
 * R42: a request back in the queue, or its refusal (C-28.18, or R46's MEMBER_CAPTURE_ONLY).
 * @typedef {(RowRefusal & {request: string | null, route?: undefined, site_kind?: undefined} & NotRequeued)
 *   | (RowRefusal & MemberOnlyFields & NotRequeued)
 *   | {ok: true, request: string, state: "requested", attempts: number, code: string | null, source_reason: string | null,
 *      expires: string, detail: string, reason?: undefined, check?: undefined, translation?: undefined, route?: undefined,
 *      site_kind?: undefined}} ReturnOfRetry
 */
/** A retry's fields its refusals have none of. @typedef {{state?: undefined, attempts?: undefined, source_reason?: undefined, expires?: undefined}} NotRequeued */
/** A records request's fields its refusals have none of.
 *  @typedef {{citation?: undefined, addressee?: undefined, opened_by?: undefined, opened_at?: undefined, state?: undefined,
 *             answer?: undefined, answer_capture?: undefined, answer_note?: undefined, answered_by?: undefined,
 *             answered_at?: undefined, already?: undefined}} NoEntry */
/** The fields a records request's refusal carries beside its row. @typedef {{request?: string | null, standard?: string, held?: string}} RecordsExtra */
/** A refusal's fields a records request's answer has none of. @typedef {{reason?: undefined, code?: undefined, check?: undefined, translation?: undefined, detail?: undefined}} NoRefusal */
/** R51: a records request opened (or the open one), or why not. @typedef {(RowRefusal & RecordsExtra & NoEntry) | StandardsRefused | StandardRefusal | ({ok: true, already: boolean} & RecordsEntry & NoRefusal)} ReturnOfOpen */
/** R52: a records request's answer recorded, or why not. @typedef {(RowRefusal & RecordsExtra & NoEntry) | ({ok: true} & RecordsEntry & NoRefusal)} ReturnOfAnswer */
/** R46: a mark's refusal (C-28.22). @typedef {RowRefusal & {host?: null, already?: undefined, mark?: undefined}} MarkRefusal */
/** R46: a host marked (or its standing mark), or why not. @typedef {MarkRefusal | ({ok: true, already: boolean, mark: MarkEntry, host?: undefined} & NoRefusal)} ReturnOfMark */
/** R46: a mark withdrawn, none standing, or why not. @typedef {MarkRefusal | ({ok: true, already: true, host: string, mark?: undefined} & NoRefusal) | ({ok: true, already: false, mark: MarkEntry, host?: undefined} & NoRefusal)} ReturnOfUnmark */
/**
 * R44, R45: a registration recorded; a refusal's fields it has none of.
 * @typedef {{ok: true, module: string, reason?: undefined, code?: undefined, check?: undefined, translation?: undefined,
 *            detail?: undefined}} Registered
 */
/** R40: the source's reason and whether it ends the request. @typedef {{reason: string, terminal: boolean}} SourceReason */
/**
 * R25: the reason a render was held, read off the family that minted its code.
 * @typedef {{code: string | null, family: "C-83" | "C-28" | "C-108" | null, check: string | null, translation: string | null}} HoldReason
 */
/**
 * A refusal this module answers: its code and row, its detail, and the fields its site carries beside them.
 * @typedef {{ok: false, reason: string, code: string, check: string | null, translation: string | null, detail: string,
 *            readonly [field: string]: unknown}} Refusal
 */
/**
 * One of this module's own refusal rows, as its one site for the code answers it (DEC-49).
 * @typedef {{ok: false, reason: CaptureRequestCode, code: CaptureRequestCode, check: string, translation: string, detail: string}} RowRefusal
 */
/** Fields a refusal's site carries beside its row. @typedef {{readonly [field: string]: unknown}} Extra */
/**
 * A drain verdict's refusal, terminal or holding (R13, R14): its code, detail, and whether the look is governed.
 * @typedef {Object} DrainRefusal
 * @property {false} ok
 * @property {boolean} terminal
 * @property {CaptureRequestCode} code
 * @property {string} detail
 * @property {string} [check]
 * @property {string} [translation]
 * @property {boolean | undefined} [governed]
 * @property {string | null | undefined} [condition]
 */
/**
 * The drain's conduct verdict that a request may be fetched (R14): the agent it carries, the attribution, and the sweep
 * that admitted it with the sweep's scope.
 * @typedef {Object} ConductPass
 * @property {true} ok
 * @property {string} ua
 * @property {Attributed} attribution
 * @property {string | null} [sweep]
 * @property {string[]} [scope]
 */
/**
 * R45: the sweep's answer, admitted with its scope or refused.
 * @typedef {{ok: true, scope: string[]} | DrainRefusal} SweepAnswer
 */
/**
 * What `settle` writes for a refusal or hold (R13).
 * @typedef {Object} Settlement
 * @property {boolean} terminal
 * @property {string} code
 * @property {string | null | undefined} check
 * @property {string | null | undefined} translation
 * @property {string} detail
 * @property {boolean | undefined} governed
 * @property {string | null | undefined} condition
 * @property {string | null} [sourceReason]
 * @property {{state: string, content: string} | null} [render]
 * @property {string | null} [route]
 * @property {boolean} [countAttempt]
 * @property {SettledEntry[]} [into]
 */
/** A render's state as the drain and the reads answer it (R17, R18, R25). @typedef {{state: string, content: string}} RenderState */
/**
 * One refused or held row as the drain answers it (R13).
 * @typedef {Object} SettledEntry
 * @property {string} request
 * @property {string} address
 * @property {string} host
 * @property {string} code
 * @property {string | null} check
 * @property {string | null} translation
 * @property {string | null} source_reason
 * @property {string} detail
 * @property {RenderState} [render]
 * @property {string} [route]
 */
/** @typedef {SettledEntry} DrainEntry */
/**
 * One row the drain released at its expiry (R20).
 * @typedef {Object} ExpiredEntry
 * @property {string} request
 * @property {string} address
 * @property {string} host
 * @property {string | null} code
 * @property {string | null} check
 * @property {string | null} translation
 * @property {string | null} source_reason
 * @property {RenderState | null} render
 * @property {string} expires
 * @property {string} detail
 */
/**
 * R38: a requested capture's promotion, or the promotion's refusal relayed.
 * @typedef {{ok: true, bundle_id: string, reason?: undefined, detail?: undefined}
 *   | {ok: false, reason?: unknown, detail: string, bundle_id?: undefined}} PromoteResult
 */
/**
 * R55: a requested capture tied to its step, or why not.
 * @typedef {{ok: true, step: string | null, reason?: undefined, detail?: undefined}
 *   | {ok: false, step: string | null, reason?: string | null, detail: string}} StepTie
 */
/**
 * One row the drain captured (R15, R38, R39, R55).
 * @typedef {Object} CapturedEntry
 * @property {string} request
 * @property {string} address
 * @property {string | null} sha
 * @property {string | null} grade
 * @property {Attributed} attribution
 * @property {boolean} already_held
 * @property {PromoteResult} [promoted]
 * @property {StepTie} [step_product]
 */
/**
 * One tick's answer (R11–R22).
 * @typedef {Object} DrainAnswer
 * @property {boolean} configured
 * @property {true} [busy]
 * @property {unknown} actor
 * @property {string} at
 * @property {number} drained
 * @property {CapturedEntry[]} captured
 * @property {SettledEntry[]} refused
 * @property {SettledEntry[]} held
 * @property {ExpiredEntry[]} expired
 * @property {number} remaining
 * @property {string} [detail]
 */
/** R12 (N224): the scheduler's rank, answering the items reordered. @typedef {(items: object[], now: number) => unknown} RankFn */
/**
 * R15–R19: what one fire came back with: a filed capture, or why not.
 * @typedef {{ok: true, sha: string | null | undefined, grade: string | null | undefined, existed: boolean, document: CapturedDocument | null,
 *            sweepRefused?: undefined, renderCode?: undefined}
 *   | {ok: false, reason: unknown, status: number | null, sweepRefused?: true, renderCode?: string | null, platform?: boolean,
 *      renderState?: string | null, detail?: string | null}} Fired
 */

/**
 * The register document `capture` files for a capture, the parts this module reads (capture R15, R38).
 * @typedef {Object} CapturedDocument
 * @property {string} [file]
 * @property {string} [retrieved]
 * @property {{sha256?: string, grade?: string, bytes?: number} | null} [capture]
 * @property {BlobRef | null} [shell]
 * @property {BlobRef[]} [parts]
 */
/** A file of a capture's register document (its primary, a render's shell, a streamed capture's parts). @typedef {{file?: unknown, sha256?: unknown, bytes?: unknown}} BlobRef */
/**
 * `capture`'s answer to the drain's fire, the parts this module reads.
 * @typedef {Object} CaptureArmBody
 * @property {unknown} [ok]
 * @property {CapturedDocument | null | undefined} [document]
 * @property {unknown} [existed]
 * @property {unknown} [held]
 * @property {unknown} [unchanged]
 * @property {{sha256?: string} | null} [capture]
 * @property {unknown} [reason]
 * @property {unknown} [error]
 * @property {unknown} [detail]
 * @property {unknown} [status]
 * @property {{state?: unknown} | null} [render]
 */
/**
 * R15, R16: what the drain hands `capture`'s arm: the row's own address, purpose, agent and render flag, and beside them
 * the credential admitted for it (R41), the capture held of it (R39), the member's co-archive choice (R50) and the
 * origin it is filed under with a sweep's scope (R38, R45).
 * @typedef {Object} CaptureRequestFields
 * @property {string} locator
 * @property {string} purpose
 * @property {string | null} agent
 * @property {boolean} render
 * @property {FetchCredential} [credential]
 * @property {string | null} [heldSha]
 * @property {boolean} [coArchive]
 * @property {{kind?: string, matched_sweep: string | null, deeming_actor: string | null}} [origin]
 * @property {string[] | undefined} [scope]
 */
/**
 * `capture`'s trusted in-process arm (K58) and its `captured-for` seam (its R83), as this module calls them.
 * @typedef {Object} CaptureArm
 * @property {(body: {}, opts: {cls: string, member: boolean, storeName: string, captureRequest: CaptureRequestFields}) => Promise<{body?: CaptureArmBody | null, status?: unknown} | null | undefined>} acquire
 * @property {(kind: string, module: string, read: (a: string | CapturedForArgs) => CapturedFor | null) => unknown} [registerReader]
 */
/**
 * ai-runs' run sight (its R28): the run's facts a producer gates on, or null.
 * @typedef {{runFor: (run: string, viewer: unknown) => {status?: unknown, principal_plane?: unknown, principal_claude?: unknown} | null | undefined}} RunSight
 */
/**
 * R29's wait source, which ai-runs' wake reads (its R16, R17).
 * @typedef {Object} WaitSource
 * @property {() => number} tickMs
 * @property {(iso: unknown, limit: unknown) => Array<{run: string, outstanding: number}>} holds
 * @property {(limit: unknown) => string[]} woken
 * @property {(run: unknown, limit: unknown) => Array<{request: string, state: string}>} completions
 * @property {(requests: unknown, iso: string | null) => number} markWoken
 */
/** ai-runs' registration of a wait source (its R41). @typedef {{registerWaitSource: (module: string, source: WaitSource) => unknown}} WaitRegistry */
/** inquiry's R44 read of the member agent recorded on an inquiry. @typedef {{memberUserAgent: (id: unknown) => unknown}} MemberAgents */
/** R45: link-sweep's scope check, answered at once or as a promise. @typedef {(a: {sweep: string, locators: string[], run: string | null, target: string | null}) => unknown} SweepCheck */
/** R44: a listener told after each request written. @typedef {(a: {request: string, run: string | null, expires: string}) => unknown} FiledListener */
/** R48: what capture's `captured-for` reader is handed. @typedef {{captures?: unknown, viewer?: unknown, asks?: unknown, document?: unknown}} CapturedForArgs */
/** R48: one question a document was captured for. @typedef {{question: string, asker: string | null, title: CrValue | null, visible: boolean, waiting: boolean}} CapturedForQuestion */
/** R48: the questions a document was captured for. @typedef {{questions: CapturedForQuestion[]}} CapturedFor */

/**
 * What `captureRequestsOf` and the class are handed (see the class). Each module's instance on this storage, or a
 * test's own.
 * @typedef {{
 *   readonly record?: RecordCore,
 *   readonly observations?: ObservationLog,
 *   readonly governor?: HostGovernor,
 *   readonly capture?: CaptureArm,
 *   readonly credentials?: CaptureCredentials | null,
 *   readonly runs?: RunSight,
 *   readonly env?: CaptureRequestsEnv,
 *   readonly now?: (() => unknown) | null,
 *   readonly storeName?: string | (() => unknown) | null,
 *   readonly configured?: (() => unknown) | null,
 *   readonly promotion?: Promotion,
 *   readonly order?: readonly string[] | null,
 *   readonly inquiry?: MemberAgents,
 *   readonly standards?: Standards | (() => Standards),
 *   readonly steps?: Steps | (() => Steps) | null,
 *   readonly aiRuns?: WaitRegistry | null
 * }} CaptureRequestsDeps
 */

export { CAPTURE_REQUEST_CHECKS, CAPTURE_SOURCE_CHECKS, CAPTURE_PURPOSES, CAPTURE_UA_MODES, CAPTURE_UA_MODE_ALIASES,
         uaModeOf, userAgentIsLegible };

export const CAPTURE_REQUESTS_MODULE = "capture-requests";

/** R12: how many requests one drain tick acts on, and how many per host. The per-host figure is ONE and it is DEC-47's
 *  rate rule in its smallest honest form: *"a stranger's server has no relationship with this instance"*, so a tick
 *  does not burst one host even when the token bucket would admit it. */
export const CAPTURE_REQUEST_TICK_BATCH = 10;
export const CAPTURE_REQUEST_PER_HOST_PER_TICK = 1;
/** R6: how long a request stays interesting. SCRATCH, on `capture_sessions`' shape: a work list with an expiry. */
export const CAPTURE_REQUEST_TTL_MS = 86_400_000;
/** R37: the cadence between drain ticks while work waits. */
export const CAPTURE_REQUEST_TICK_MS = 60_000;
/** R23, R26: a read's default bound and its ceiling. */
export const CAPTURE_REQUEST_READ_LIMIT = 200;
export const CAPTURE_REQUEST_READ_MAX = 1000;
/** R29: a run's outstanding requests and its completions, each bounded. */
export const CAPTURE_REQUEST_WAIT_BATCH = 25;
/** R12 (N224): with the scheduler's rank, a tick reads this many times its batch of `requested` rows to rank. */
export const CAPTURE_REQUEST_RANK_READ = 10;
/** R38 (N141): the slug of the information bundle a requested capture is promoted as (`INFO-<year>-<n>-requested`). */
export const CAPTURE_REQUEST_BUNDLE_SLUG = "requested";
/** R5: the request's states; the terminal ones end a request. */
export const CAPTURE_REQUEST_STATES = Object.freeze(["requested", "draining", "captured", "refused", "expired"]);
export const CAPTURE_REQUEST_TERMINAL = Object.freeze(["captured", "refused", "expired"]);
/** R40: why a source turned a request away. */
export const SOURCE_REASONS = Object.freeze(["login", "paywall", "user-agent", "other"]);
/** R35: the figure this module reports to record-core's counts (its R63). */
export const CAPTURE_REQUESTS_COUNT_KEYS = Object.freeze(["captureRequests"]);
/** R18: the two render results `capture` decides after the page was fetched, by their C-83 check (C-83.6, C-83.7). */
const RENDER_NOT_A_PAGE_CHECK = "C-83.6";
const RENDER_FAILED_CHECK = "C-83.7";
/** R46 (T33-51; K1492 (2), (4)): the two kinds of site a run may judge an address to be, each captured only by a
 *  member's own act in their own browser. */
export const SITE_KINDS = Object.freeze(["personal", "platform"]);
/** R46: the one sentence every MEMBER_CAPTURE_ONLY refusal carries, routing the page to the members. */
export const MEMBER_ROUTE = word("capture-requests.page_captured_member");
/** R46: the kind of mark a member puts on a host (R41's scope record for a platform), and its one scope. */
export const PLATFORM_KIND = "platform";
/** R49 (T35; K1881): the longest address a capture request may carry, in characters; a longer one is refused whole. */
export const CAPTURE_REQUEST_ADDRESS_MAX = 2048;
/** R52 (T35): the four answers a records request may record, and the most a withheld ground may say. */
export const RECORDS_ANSWERS = Object.freeze(["produced", "none_exists", "withheld", "no_answer"]);
export const RECORDS_GROUND_MAX = 1000;
/** R55 (steps R11): the arrival kind this module answers for a step's wait. */
export const CAPTURE_REQUEST_ARRIVAL_KIND = "capture_request";
/** R4: the fields that would make a request a capture. */
export const CAPTURE_FIELDS = Object.freeze(["capture_sha", "sha256", "bytes", "content", "provenance_chain", "via", "retrieved"]);
/* The three families' rows by code, for the reads that name a row by a code they were handed (R25, R17, R18). */
/** @type {ReadonlyMap<string, CheckRow>} */
const RENDER_ROWS = new Map(Object.entries(RENDER_CAPTURE_CHECKS));
/** C-83's row for `code`, or null when C-83 has none. @param {string} code @returns {CheckRow | null} */
const renderRowOf = (code) => (Object.prototype.hasOwnProperty.call(RENDER_CAPTURE_CHECKS, code) ? RENDER_ROWS.get(code) ?? null : null);
/** @type {ReadonlyMap<string, CheckRow>} */
const REQUEST_ROWS = new Map(Object.entries(CAPTURE_REQUEST_CHECKS));
/** @type {ReadonlyMap<string, CheckRow>} */
const SOURCE_ROWS = new Map(Object.entries(CAPTURE_SOURCE_CHECKS));

/** R40: the source's HTTP answer as its reason, and whether it ends the request. A login is asked by 401 (and a proxy's
 *  407); a payment by 402; an agent the source refuses by 403 and 406 (D-94 measured a 403 as the answer to an agent a
 *  source will not admit); 451 and every other refusal are `other`. The five named statuses are TERMINAL (`refused`,
 *  which a member can retry with what the source asked for, R42); every other answer from the source (a 404, a 429, a
 *  5xx) holds the row, reason `other`, until it expires. */
/** @param {unknown} status @returns {SourceReason} */
export function sourceReasonOf(status) {
  const s = Number(status);
  if (s === 401 || s === 407) return { reason: "login", terminal: true };
  if (s === 402) return { reason: "paywall", terminal: true };
  if (s === 403 || s === 406) return { reason: "user-agent", terminal: true };
  if (s === 451) return { reason: "other", terminal: true };
  return { reason: "other", terminal: false };
}

/** R25: THE REASON A RENDER WAS HELD, in DEC-49 words, read off the family that MINTED the code: C-83 for a render
 *  `capture` could not do, C-28 for the drain's own holds, C-108 for the source's refusal. A code in none, or no code,
 *  answers `check` and `translation` null, stated as such rather than given a sentence nobody minted. */
/** @param {string | null | undefined} code @returns {HoldReason} */
export function renderHoldReason(code) {
  /** @param {object} fam @param {ReadonlyMap<string, CheckRow>} rows @returns {CheckRow | null} */
  const own = (fam, rows) => (code && Object.prototype.hasOwnProperty.call(fam, code) ? rows.get(code) ?? null : null);
  const family = own(RENDER_CAPTURE_CHECKS, RENDER_ROWS) ? "C-83" : own(CAPTURE_REQUEST_CHECKS, REQUEST_ROWS) ? "C-28"
    : own(CAPTURE_SOURCE_CHECKS, SOURCE_ROWS) ? "C-108" : null;
  const row = own(RENDER_CAPTURE_CHECKS, RENDER_ROWS) || own(CAPTURE_REQUEST_CHECKS, REQUEST_ROWS)
    || own(CAPTURE_SOURCE_CHECKS, SOURCE_ROWS);
  return { code: code ?? null, family, check: row ? row.check : null, translation: row ? row.translation : null };
}

/** R10: THE ATTRIBUTION, composed in ONE place, refusing rather than half-stating.
 *
 *  DEC-27(b): *"the assistant captured this, at Anna's request"* — the record states BOTH. Here that is three names and
 *  not two: the ACTOR is the daemon and is MACHINE-SHAPED (REC-2's `token:<class>`, never a person's name), and behind
 *  it stand the run's two principals, which are different principals and not two spellings of one.
 *
 *  TRIMMED, and that is not tidiness: a principal of whitespace reads as present while naming nobody, the worse
 *  direction of the two. THE ACT IS VISIBLY THE MACHINE'S BY CONSTRUCTION, and there is deliberately NO REFUSAL FOR
 *  IT: `actor` is `MACHINE_AUTHOR_PREFIX` concatenated with a literal, so it cannot be a person's name, and a branch
 *  refusing one would be a gate for a condition this code cannot produce (C-28.12 stays unallocated). */
/** @param {AttributionFields | null | undefined} row @returns {Attribution} */
export function captureRequestAttribution(row) {
  const actor = `${MACHINE_AUTHOR_PREFIX}daemon`;
  const plane = String((row && row.principal_plane) || "").trim();
  const claude = String((row && row.principal_claude) || "").trim();
  /* R56 (T47): A MEMBER'S OWN REQUEST, made by her act with no run, has one principal and it is the whole of it: no
     session asked and no cascade paid, so the one-principal refusal is asked only of a run's request. */
  if (row && isMemberRequest(row))
    return {
      ok: true, actor, machine_attributed: true,
      at_the_request_of: { member: plane.slice("member:".length), inquiry: row.target || null },
      principals: { plane },
      statement: word("capture-requests.daemon_captured_request", { plane: String(plane) }),
    };
  if (!row || !plane || !claude)
    return { ok: false, code: "CAPTURE_ATTRIBUTION_ONE_PRINCIPAL", plane: plane || null, claude: claude || null };
  return {
    ok: true, actor, machine_attributed: true,
    at_the_request_of: { run: row.run, inquiry: row.target },
    principals: { plane, claude },
    /* The sentence a surface renders, composed from the fields above so it cannot say something they do not. */
    statement: word("capture-requests.daemon_captured_investigative", { run: String(row.run), plane: String(plane), claude: String(claude) }),
  };
}

/** R56 (T47): a member's session stamp, `member:<id>` and nothing after it (membership R43's id): the control plane
 *  stamps a session so, and a member's minted credential `member:<id>/<tokenId>`, which is not her own act. */
const MEMBER_SESSION = /^member:[A-Za-z0-9._:-]{1,128}$/;
/** @param {unknown} stamp @returns {string | null} */
export function memberSession(stamp) {
  const s = typeof stamp === "string" ? stamp.trim() : "";
  return MEMBER_SESSION.test(s) ? s : null;
}

/** R56: whether a row is a member's own request: no run, its plane principal a member's session. */
/** @param {AttributionFields | null | undefined} row @returns {boolean} */
export function isMemberRequest(row) {
  return !!row && (row.run === null || row.run === undefined || String(row.run).trim() === "")
    && memberSession(row.principal_plane) !== null;
}

/** A row just written and read back by its key; one not found is read as `null`'s members are.
 *  @template T @param {T | null} r @returns {T} */
const written = (r) => {
  if (r === null) throw new TypeError(`Cannot read properties of ${r} (reading 'request')`);
  return r;
};
/** A mark just written and read back by its key; one not found is read as `null`'s members are.
 *  @param {PlatformRow | null} r @returns {PlatformRow} */
const markRead = (r) => {
  if (r === null) throw new TypeError(`Cannot read properties of ${r} (reading 'mark')`);
  return r;
};
/** A listener registered for R44's notice. @param {unknown} v @returns {v is FiledListener} */
const isFiledListener = (v) => typeof v === "function";
/** R45's registered scope check. @param {unknown} v @returns {v is SweepCheck} */
const isSweepCheck = (v) => typeof v === "function";
/** A caller's arguments: any object, its members read one by one. @param {unknown} v @returns {v is Args} */
const isArgs = (v) => !!v && typeof v === "object";
/** Whether `v` is a list (`Array.isArray`), whose entries are read one by one, each as unknown.
 *  @param {unknown} v @returns {v is readonly unknown[]} */
const isList = (v) => Array.isArray(v);
/** A promise, or anything else with a `then` to call. @typedef {{then: (onFulfilled: null, onRejected: () => void) => unknown}} Thenable */
/** Whether a listener's answer has a `then` to call (R44: its rejection is swallowed where it lands).
 *  @param {unknown} v @returns {v is Thenable} */
const isThenable = (v) => !!v && (typeof v === "object" || typeof v === "function") && "then" in v
  && typeof v.then === "function";
/** A count's row (`SELECT count(*) AS c`), its figure read as every count here reads it.
 *  @param {Columns | null} r @returns {CrValue | undefined} */
const countOf = (r) => {
  if (!r) throw new TypeError(`Cannot read properties of ${r} (reading 'c')`);
  return r.c;
};

/** R56: the sentence a member's request carries while unattended capture is not configured (R11). */
export const MEMBER_REQUEST_WAITS = word("capture-requests.request_kept_waits");
export const MEMBER_REQUEST_DRAINS = word("capture-requests.requested_group_civicsmith");

/** R11, R37: whether the instance's unattended capture is configured: a daemon or administrator credential is bound
 *  (runtime-limits R26's `bound`: presence only). With the arm in process (K58) the drain no longer needs `env.SELF`
 *  and spends no credential; the bound credential is the unattended act's standing. */
/** @param {CaptureRequestsEnv | null | undefined} env @returns {boolean} */
export function unattendedBound(env) {
  return !!(env && ((typeof env.DAEMON_TOKEN === "string" && env.DAEMON_TOKEN !== "")
                 || (typeof env.ADMIN_TOKEN === "string" && env.ADMIN_TOKEN !== "")));
}

/** A body field as text: a string as it is, a number or boolean spelled, anything else empty — so no value a caller
 *  sends can make the door throw (R7). */
/** @param {unknown} v @returns {string} */
const text = (v) => (typeof v === "string" ? v : typeof v === "number" || typeof v === "boolean" ? String(v) : "");
/** @param {unknown} v @returns {string} */
const shown = (v) => { try { return String(JSON.stringify(v) ?? typeof v).slice(0, 40); } catch { return typeof v; } };
/** @param {unknown} limit @param {number} dflt @param {number} max @returns {number} */
const clamp = (limit, dflt, max) => {
  const n = Math.floor(Number(limit));
  return Math.max(1, Math.min(Number.isFinite(n) && n > 0 ? n : dflt, max));
};
/** An instant as milliseconds: a finite number, or a parseable date string; else null. */
/** @param {unknown} v @returns {number | null} */
const instantMs = (v) => {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v === "string" && v.trim()) { const t = Date.parse(v); return Number.isFinite(t) ? t : null; }
  return null;
};
/** @param {number} bytes @returns {string} */
const randomHex = (bytes) => [...crypto.getRandomValues(new Uint8Array(bytes))]
  .map((b) => b.toString(16).padStart(2, "0")).join("");

export class CaptureRequests {
  /** @type {CrSql} */
  #sql;
  /** @type {CaptureRequestsDeps} */
  #deps;
  #draining = false;
  /** @type {Array<{module: string, fn: unknown, seq: number}>} */
  #filed = [];     // R44: {module, fn, seq}
  /** @type {{module: string, fn: unknown} | null} */
  #sweepScope = null;   // R45: {module, fn}, link-sweep's scope check

  /** `deps`: `record`, `observations`, `governor`, `capture`, `credentials` (each module's instance on this storage),
   *  `runs` (ai-runs' run sight, R28 of ai-runs: `runFor(run, viewer)` answering the run's `status`,
   *  `principal_plane` and `principal_claude`, or null), `env`, `now()` (milliseconds; a test may inject its clock),
   *  `storeName`, `configured()` (R11; `unattendedBound(env)` by default), `promotion` (R38), `order` (R44: the
   *  modules' total order, membership's `MODULE_ORDER` unless a test passes its own), `inquiry` (R14: its R44
   *  `memberUserAgent(id)`), `steps` (R55: its R2 read by key, R9's `recordProduct`, R11's arrival registration).
   *  @param {CrStorage} storage @param {CaptureRequestsDeps} [deps] */
  constructor(storage, deps = {}) {
    this.#sql = storage.sql;
    this.#deps = deps;
  }

  /** @returns {void} */
  migrate() { migrateCaptureRequests(this.#sql); }

  /** @param {string} q @param {unknown[]} a @returns {Columns[]} */
  #rows(q, ...a) { return [...this.#sql.exec(q, ...a)]; }
  /** @param {string} q @param {unknown[]} a @returns {Columns | null} */
  #one(q, ...a) { const r = this.#rows(q, ...a); return r.length ? r[0] ?? null : null; }
  /* This module's own tables, decoded where read (R2, R16: its own channel). */
  /** @param {string} q @param {unknown[]} a @returns {RequestRow[]} */
  #requests(q, ...a) { return /** @type {RequestRow[]} */ (/** @type {unknown} */ (this.#rows(q, ...a))); }
  /** @param {string} q @param {unknown[]} a @returns {RequestRow | null} */
  #request(q, ...a) { return /** @type {RequestRow | null} */ (/** @type {unknown} */ (this.#one(q, ...a))); }
  /** @param {string} q @param {unknown[]} a @returns {RecordsRow[]} */
  #recordsRows(q, ...a) { return /** @type {RecordsRow[]} */ (/** @type {unknown} */ (this.#rows(q, ...a))); }
  /** @param {string} q @param {unknown[]} a @returns {RecordsRow | null} */
  #recordsRow(q, ...a) { return /** @type {RecordsRow | null} */ (/** @type {unknown} */ (this.#one(q, ...a))); }
  /** @param {string} q @param {unknown[]} a @returns {PlatformRow[]} */
  #platformRows(q, ...a) { return /** @type {PlatformRow[]} */ (/** @type {unknown} */ (this.#rows(q, ...a))); }
  /** @param {string} q @param {unknown[]} a @returns {PlatformRow | null} */
  #platformRow(q, ...a) { return /** @type {PlatformRow | null} */ (/** @type {unknown} */ (this.#one(q, ...a))); }
  /** @returns {number} */
  #nowMs() { const n = this.#deps.now ? Number(this.#deps.now()) : Date.now(); return Number.isFinite(n) ? n : Date.now(); }
  /** @returns {CaptureRequestsEnv} */
  #env() { return this.#deps.env || {}; }
  /** @returns {string} */
  #storeName() {
    const n = typeof this.#deps.storeName === "function" ? this.#deps.storeName() : this.#deps.storeName;
    return typeof n === "string" && n ? n : "bio";
  }
  /** @param {Record<string, unknown>} entry @param {string} at @returns {unknown} */
  #observe(entry, at) {
    const o = this.#deps.observations;
    if (!o) throw new TypeError(`Cannot read properties of ${o} (reading 'observe')`);
    return o.observe(entry, at, 0);
  }
  /** @param {string} m @returns {number} */
  #rank(m) { const order = this.#deps.order; const o = isList(order) ? order : MODULE_ORDER; const i = o.indexOf(m); return i === -1 ? Infinity : i; }

  /* ==================================================================== *
   * R1–R9 — THE DOOR. It writes a row. It fetches NOTHING.
   *
   * Read this function looking for an outbound call and there is none, which is the module's whole claim expressed as
   * an absence: R9's test drives the door with a capture, a governor and credentials that fail the test when touched.
   * ==================================================================== */
  /** @param {unknown} [a] the request's fields, as the caller sent them (`CaptureRequestFieldsIn`; any other value is judged)
   *  @param {CaptureRequestStamps} [stamps] the control plane's stamps, and an in-process
   *  caller's stated instant
   *  @returns {CaptureRequestResult} */
  captureRequest(a = {}, { viewer = null, caller = null, at = null } = {}) {
    /** @type {Args} */
    const args = isArgs(a) ? a : {};
    /** @param {CaptureRequestCode} code @param {string} detail @param {{readonly [field: string]: unknown}} [extra] @returns {Refusal} */
    const refusal = (code, detail, extra) => {
      const row = CAPTURE_REQUEST_CHECKS[code];
      return { ok: false, reason: code, code, check: row.check, translation: row.translation, detail, ...(extra || {}) };
    };

    /* DEC-49 REGION is-capture-request
     *
     * THE SPAN `CAPTURE_REQUEST_CHECKS`' door rows name (REC-71). A REGION and not the whole function, so a refusal
     * that arrives here later is not conscripted into this family by a `where` that claims too much. Every code is a
     * STRING LITERAL at its site, which is what makes arm C of the DEC-49 guard able to COMPARE them. */
    /* R1, REC-168 (INVESTIGATIVE-SESSION.md §11 item 5): A REQUEST THAT NAMES A RUN IS A PRODUCTION OF THAT RUN, so it
       names a RUNNING run whose PRINCIPAL is the caller. REC-165's three questions, in order: (a) SIGHT — a run whose
       context this viewer cannot see answers exactly as a never-minted id does, byte for byte but for the id; (b)
       POSITION — REC-152's `runPrincipalGate`, the caller being the control plane's `principal` stamp, never a field
       sent, its refusal relayed field by field; (c) STATUS — the run is running. */
    const run = text(args.run).trim();
    /* R56 (T47; N969): A MEMBER'S OWN REQUEST, "Ask for this later": no run, under her own session's stamp (never a
       machine's, an AI credential's or none, which R1 refuses as before). R1 is not asked; she is the asker. */
    const mine = run ? null : memberSession(caller);
    const runs = this.#deps.runs;
    if (run && !runs) throw new TypeError(`Cannot read properties of ${runs} (reading 'runFor')`);
    const runRow = run && runs ? runs.runFor(run, viewer) : null;
    if (!runRow && !mine)
      return refusal("CAPTURE_REQUEST_NO_RUN",
        run ? localize("capture-requests.index.no_run_named_run_is", "no run named '{run}' is running in this store. DEC-47 makes the SESSION LAUNCH the authorisation for reaching a public source, so a request that cannot name a live session is a fetch nothing authorised.", { run: String(run.slice(0, 60)) })
            : localize("capture-requests.index.pass_run_the_run_asking", "pass run=<the run asking>: the inquiry and the session launch ARE the authorisation (DEC-47), and a request naming no session names no authorisation."),
        { run: run || null });
    const notPrincipal = mine || !runRow ? null : runPrincipalGate({ caller, principal: runRow.principal_plane,
                                                          act: "requesting a capture under a run" });
    /* RELAYED FIELD BY FIELD AND NEVER SPREAD (REC-165's relay: a spread is a return whose VERDICT the DEC-49 guard
       cannot read). The code, check and translation are the gate's own (C-22.12's literal stays there). */
    if (notPrincipal)
      return { ok: false, reason: notPrincipal.code, code: notPrincipal.code, check: notPrincipal.check,
               translation: notPrincipal.translation, detail: notPrincipal.detail, run,
               note: word("capture-requests.note.capture_request_names") };
    if (!mine && runRow && runRow.status !== "running")
      return refusal("CAPTURE_REQUEST_NO_RUN",
        localize("capture-requests.index.no_run_named_run_is_2", "no run named '{run}' is running in this store. DEC-47 makes the SESSION LAUNCH the authorisation for reaching a public source, so a request that cannot name a live session is a fetch nothing authorised.", { run: String(run.slice(0, 60)) }),
        { run });

    /* R2: a public locator with a host this module can read; the host is derived here, lower-cased, and stored, so
       the drain's rate rule reads one column instead of re-parsing a locator inside the enforcement point. */
    const address = text(args.address).trim();
    if (!isPublicHttpsLocator(address))
      return refusal("CAPTURE_REQUEST_NOT_PUBLIC",
        localize("capture-requests.index.v1_is_not_a_public", "'{v1}' is not a public https locator. DEC-47 scopes what a session may reach to \"areas that anybody can go through\", and this address is not one on its face.", { v1: String(address.slice(0, 80) || "(none)") }), { address: address || null });
    /** @type {string | null} */
    let host = null;
    try { host = new URL(address).host.toLowerCase(); } catch { host = null; }
    if (!host)
      return refusal("CAPTURE_REQUEST_NOT_PUBLIC",
        localize("capture-requests.index.no_host_readable", "this address has no host your team's Civicsmith can read, and the per-host pacing DEC-47 requires is computed from one."), { address });
    /* R49 (T35; F2 as Bob ruled it, K1880; K1881's bound): AN ADDRESS THE RECORD ALREADY HOLDS, query and fragment
       included, within 2,048 characters; judged here and again at the drain (R14), before anything is written. */
    /* R56: not asked of a member's own request: R49 guards what a run read (K1880), and she may fetch any public address
       herself through op=acquire, so her deferring it widens nothing. */
    const unheld = mine ? null : this.#addressRefused(address, viewer);
    if (unheld) return unheld;

    /* R3: the question the request is accountable to, readable by this viewer; an unseen and an absent one alike. */
    const target = text(args.target).trim();
    /* R56: a member's request may name no question; one it names is judged as a run's is. */
    if (!(mine && !target) && !this.#inquiryInSight(target, viewer))
      return refusal("CAPTURE_REQUEST_NOT_AN_INQUIRY",
        `${target.slice(0, 60) || "(none)"} is not a question readable here. A requested capture is `
        + `accountable to the question it was asked under, and a fetch belonging to nothing is a fetch `
        + `nobody can account for afterwards.`, { target: target || null });

    /* R3, PL-15 / D-213 — THE LEAD, OPTIONAL by construction. When present it must be a question this caller can
       read, exactly as `target` must (a lead under an unseen bundle would let this door probe for a project), and it
       may not be the target: a "lead" pointing back at the question already being worked is ordinary evidence
       wearing the notification's clothes. Refused rather than normalised to NULL. */
    const lead = text(args.lead_inquiry ?? args.lead).trim();
    if (lead) {
      if (!this.#inquiryInSight(lead, viewer))
        return refusal("CAPTURE_REQUEST_LEAD_NOT_AN_INQUIRY",
          `${lead.slice(0, 60)} is not a question readable here. A lead says which OTHER question this `
          + `evidence bears on, so it names a question or it names nothing — a document, a project or a `
          + `record id nothing answers to would give the notification a home that cannot hold it.`,
          { lead_inquiry: lead });
      if (lead === target)
        return refusal("CAPTURE_REQUEST_LEAD_IS_THE_TARGET",
          `this request names ${lead.slice(0, 60)} as both the question it was made under and the `
          + `question the evidence bears on. That is ordinary evidence for this question, which needs `
          + `no lead: a lead exists to give evidence for ANOTHER question a home (D-213), and one `
          + `pointing back here would file a notification about this question saying evidence for a `
          + `different one was found.`, { lead_inquiry: lead, target });
    }

    /* R55 (T41-25; N820): THE STEP the request is work for, optional. When named it must be one the run's principal
       sees (`steps` R2, read as that principal's viewer stamp, as the drain judges R49); an unseen step, an absent one,
       a value that is not text and a step nobody here can read are answered alike, before anything is written. */
    const stepRaw = args.step ?? null;
    const step = typeof stepRaw === "string" ? stepRaw.trim() : stepRaw === null ? "" : null;
    const asker = mine || runPrincipalOf(runRow ? runRow.principal_plane : undefined);
    if (step === null || (step && !this.#stepSeen(step, asker)))
      return refusal("CAPTURE_REQUEST_NO_STEP",
        `${step ? step.slice(0, 60) : shown(stepRaw)} is not a step this request's asker can see here. A request made `
        + `for a step is tied to it, so it names one its asker can see. Nothing was requested or written.`,
        { step: step || null });

    /* R4, THE SPINE AT THE DOOR. A request that arrives carrying bytes, a digest or a provenance hop is a caller
       trying to be the fetcher. Refused BY NAME rather than by dropping the fields. */
    const brought = CAPTURE_FIELDS.filter((k) => args[k] !== undefined && args[k] !== null && args[k] !== "");
    if (brought.length)
      return refusal("CAPTURE_REQUEST_CARRIES_A_CAPTURE",
        localize("capture-requests.index.this_request_carries_brought_and", "this request carries {brought}, and a request carries none of them. The AI does not capture: it REQUESTS, and the daemon captures with provenance preserved (DEC-47's structural gate, DEC-60).", { brought: String(brought.join(", ")) }), { fields: brought });

    /* R5, D-491 / IC-276 — THE RENDER FLAG, READ STRICTLY BECAUSE READING IT LOOSELY IS THE DEFECT. Absent, null and
       `false` are the document as the site serves it; `true` the page as a visitor saw it; ANY OTHER VALUE IS
       REFUSED BY NAME (C-83.1's argument at this door: a `render: "yes"` normalised to 0 files the served shell). */
    const renderRaw = args.render ?? null;
    if (renderRaw !== null && renderRaw !== false && renderRaw !== true)
      return refusal("CAPTURE_REQUEST_RENDER_MALFORMED",
        `render=${shown(renderRaw)} is not a value this door reads. Send `
        + `render: true for the page as a visitor saw it, or nothing for the document as the site `
        + `serves it.`, { render: null });
    const render = renderRaw === true ? 1 : 0;

    /* R46 (T33-51; K1492 (2), (4)) — THE RUN'S JUDGEMENT OF THE SITE, under its skill's doctrine. A private person's own
       site, or a person's page on a login-gated platform, is captured only by a member's own act in their own browser,
       so a request naming either is refused by name and routed to the members BEFORE ANYTHING IS WRITTEN (the standing
       row of R6 included: no answer of this door says the daemon holds such a page in hand). Absent, null or blank is an
       ordinary public page; any other value is refused by name, never read as none. */
    const siteRaw = args.site_kind ?? null;
    const siteKind = typeof siteRaw === "string" ? siteRaw.trim() : siteRaw;
    if (siteKind !== null && siteKind !== "") {
      if (!(typeof siteKind === "string" && SITE_KINDS.includes(siteKind)))
        return refusal("CAPTURE_REQUEST_SITE_KIND_UNKNOWN",
          `site_kind=${shown(siteRaw)} is not a kind this door reads. Send site_kind: "personal" for a private `
          + `person's own site, "platform" for a page on a platform that asks for a login, or nothing for an `
          + `ordinary public page.`, { site_kind: null });
      return memberCaptureOnly({ site_kind: siteKind, address,
        detail: localize("capture-requests.index.address_was_judged_v1_member", "{address} was judged {v1}. {MEMBER_ROUTE}", { address: String(address.slice(0, 80)), v1: String(siteKind === "personal" ? "a private person's own site"
                                                                         : "a page on a login-gated platform"), MEMBER_ROUTE: String(MEMBER_ROUTE) }) });
    }

    /* R50 (T35; K1888 (4)): THE MEMBER'S CO-ARCHIVE CHOICE for this capture. Absent or null leaves it to the group's
       setting at the fetch; `true` or `false` is a member's choice, taken only under a member's stamp (`member:<id>`, or
       a credential that member minted); anything else is refused by name. Before anything is written. */
    const coRaw = args.co_archive ?? null;
    if (coRaw !== null && coRaw !== true && coRaw !== false)
      return coArchiveRefusal("malformed", localize("capture-requests.index.co_archive_shown_is_not", "co_archive={shown} is not a choice this door reads. Send co_archive: true or false, or nothing to let the team's setting decide.", { shown: String(shown(coRaw)) }));
    if (coRaw !== null && !runPrincipalOf(caller).startsWith("member:"))
      return coArchiveRefusal("not-a-members", localize("capture-requests.index.the_choice_about_a_public", "the choice about a public archive copy is a member's, and this request was not made under a member's own credential. Send no co_archive to let the team's setting decide."));
    const coArchive = coRaw === null ? null : coRaw ? 1 : 0;

    /* END DEC-49 REGION is-capture-request */

    /* R8: the PLANE principal is the caller's stamp (REC-168), the CLAUDE principal the run's: it is the account the
       run's budget is paid from, which the request does not choose. Neither is taken from the body, and neither is
       JUDGED here (R32): attribution, like conduct, is judged once, at the drain, where a row that outlived the door's
       rules is judged again before anything leaves. `purpose` and `ua_mode` ride the row as sent,
       save that R14's alias is written as the mode it names (`civicos` as `civicsmith`, DEC-124): a request is always
       written with `civicsmith`. */
    /* R56: a member's request is an acquisition unless it says otherwise. */
    const purpose = text(args.purpose).trim() || (mine ? "acquire" : "");
    const uaMode = uaModeOf(text(args.ua_mode ?? args.uaMode ?? "civicsmith").trim());
    const callerPlane = text(caller).trim();
    /* R45: THE SWEEP the request asks to be filed under (`"<bundle>#<id>"`), recorded as sent and judged only at the
       drain, with conduct (R9, R32): whether the sweep admits it can change while the row waits. Absent, null or blank
       is an ordinary request. A value that is not text is recorded as what was sent, so the drain refuses it by name
       rather than this door dropping it and filing an ordinary request nobody asked for. */
    const sweepRaw = args.sweep ?? null;
    const sweep = typeof sweepRaw === "string" ? (sweepRaw.trim() || null) : sweepRaw === null ? null : shown(sweepRaw);

    /* R6: IDEMPOTENT ON (run, address, render). A run that asks twice for the same document has asked once: the second
       ask returns the standing row, never this call's fields. `render` is in the key because the rendered page and
       the served document are not the same document (D-64). */
    /* R56: a member's request is idempotent on (her stamp, address, render) over her requests with no run. */
    const standing = mine
      ? this.#request(`SELECT * FROM capture_requests WHERE run IS NULL AND principal_plane=? AND address=? AND render=?
                     AND state IN ('requested','draining','captured')`, callerPlane, address, render)
      : this.#request(
        `SELECT * FROM capture_requests WHERE run=? AND address=? AND render=? AND state IN ('requested','draining','captured')`,
        run, address, render);
    /* R56: whether the request will be drained, said to the member so it is never silently parked. */
    const drains = mine ? this.configured() : null;
    /* The member is told, at the end of the answer, whether her request will be drained. */
    const toldDetail = drains ? MEMBER_REQUEST_DRAINS : MEMBER_REQUEST_WAITS;
    if (standing && mine)
      return { ok: true, request: standing.request, run: standing.run ?? null, target: standing.target ?? null, address,
               host: standing.host, purpose: standing.purpose, ua_mode: uaModeOf(standing.ua_mode),
               lead_inquiry: standing.lead_inquiry ?? null, render: standing.render === 1,
               sweep: standing.sweep ?? null, co_archive: coArchiveOf(standing.co_archive),
               step: standing.step ?? null,
               state: standing.state, requested: false, already: true,
               principals: { plane: standing.principal_plane, claude: standing.principal_claude ?? null },
               drains, detail: toldDetail };
    if (standing)
      return { ok: true, request: standing.request, run: standing.run ?? null, target: standing.target ?? null, address,
               host: standing.host, purpose: standing.purpose, ua_mode: uaModeOf(standing.ua_mode),
               lead_inquiry: standing.lead_inquiry ?? null, render: standing.render === 1,
               sweep: standing.sweep ?? null, co_archive: coArchiveOf(standing.co_archive),
               step: standing.step ?? null,
               state: standing.state, requested: false, already: true,
               principals: { plane: standing.principal_plane, claude: standing.principal_claude ?? null } };

    /* R6, R7: THE TIME IS THE IN-PROCESS CALLER'S STATED INSTANT (`at`, a test or the scheduler's replay) OR THIS
       INSTANCE'S CLOCK, never a body's `at` (the op handler passes none), so each request's expiry follows its own
       instant (N188 (3)). THE ID IS MINTED HERE, never a body's `request`: one naming the id could collide with a held
       one. A drawn id already held is drawn again, so the door never throws on the key. */
    const nowMs = instantMs(at) ?? this.#nowMs();
    const now = stampInstant("second", nowMs);
    const expires = stampInstant("second", nowMs + CAPTURE_REQUEST_TTL_MS);
    /** @type {string | null} */
    let request = null;
    for (let i = 0; i < 8 && !request; i++) {
      const id = `CR-${now.replace(/[-:TZ]/g, "")}-${randomHex(6)}`;
      if (!this.#one(`SELECT 1 AS x FROM capture_requests WHERE request=?`, id)) request = id;
    }
    this.#sql.exec(
      `INSERT INTO capture_requests (request, run, target, address, host, purpose, ua_mode,
         principal_plane, principal_claude, state, attempts, requested_at, updated, expires, lead_inquiry, render, sweep,
         co_archive, step)
       VALUES (?,?,?,?,?,?,?,?,?,'requested',0,?,?,?,?,?,?,?,?)`,
      request, run || null, target || null, address, host, purpose, uaMode, callerPlane,
      mine || !runRow ? null : String(runRow.principal_claude ?? ""),
      now, now, expires, lead || null, render, sweep, coArchive, step || null);
    const written = this.#request(`SELECT * FROM capture_requests WHERE request=?`, request);
    /* R44 (N223): every listener told once, after the write, in the modules' total order; none can change the row or
       the answer. A rejection is swallowed where it lands. */
    for (const l of this.#filed) {
      try {
        if (!written) throw new TypeError(`Cannot read properties of ${written} (reading 'run')`);
        /* `listenerRefusal` admits only a function. */
        if (!isFiledListener(l.fn)) continue;
        const r = l.fn({ request: written.request, run: written.run, expires: written.expires });
        if (isThenable(r)) r.then(null, () => {});
      } catch { /* isolated */ }
    }
    if (!written) throw new TypeError(`Cannot read properties of ${written} (reading 'run')`);
    const said = localize("capture-requests.index.requested_your_teams_civicsmith_does", "requested. Your team's Civicsmith does not fetch on a caller's timing: the daemon drains this queue, and DEC-47's conduct rules are applied there.");
    /* A member's answer says, in `detail`'s place, whether it will be drained, and adds `drains` at its end. */
    if (mine)
      return { ok: true, request: written.request, run: written.run, target: written.target, address: written.address,
               host: written.host, purpose: written.purpose, ua_mode: written.ua_mode,
               lead_inquiry: written.lead_inquiry ?? null, render: written.render === 1,
               sweep: written.sweep ?? null, co_archive: coArchiveOf(written.co_archive),
               step: written.step ?? null,
               state: written.state, requested: true, already: false,
               requested_at: written.requested_at, expires: written.expires,
               principals: { plane: written.principal_plane, claude: written.principal_claude ?? null },
               detail: toldDetail, drains };
    return { ok: true, request: written.request, run: written.run, target: written.target, address: written.address,
             host: written.host, purpose: written.purpose, ua_mode: written.ua_mode,
             lead_inquiry: written.lead_inquiry ?? null, render: written.render === 1,
             sweep: written.sweep ?? null, co_archive: coArchiveOf(written.co_archive),
             step: written.step ?? null,
             state: written.state, requested: true, already: false,
             requested_at: written.requested_at, expires: written.expires,
             principals: { plane: written.principal_plane, claude: written.principal_claude ?? null },
             detail: said };
  }

  /** Is `id` an inquiry this viewer can see (membership's predicate over record-core's `bundles` read contract)? A
   *  legacy `focus` or `problem` spelling reads as an inquiry (`normalizeType`). An unseen and an absent id alike. */
  /** @param {string | null} id @param {unknown} viewer @returns {boolean} */
  #inquiryInSight(id, viewer) {
    if (!id) return false;
    const gate = viewerPredicate(viewer);
    const b = this.#one(`SELECT b.bundle_id, b.object_type FROM bundles b WHERE b.bundle_id=? AND (${gate.sql})`,
                        id, ...gate.args);
    return !!b && normalizeType(b.object_type) === "inquiry";
  }

  /** `steps`' instance (K61), or null when none is reachable here. */
  /** @returns {Steps | null} */
  #steps() {
    const s = this.#deps.steps;
    try { return typeof s === "function" ? s() : s || null; } catch { return null; }
  }

  /** R55: whether `viewer` sees the step `id`, as `steps` answers its read by key (its R2, R4): an answer naming that
   *  step. No steps reachable, a refusal, null or a throw see none (fail closed). */
  /** @param {string} id @param {string} viewer @returns {boolean} */
  #stepSeen(id, viewer) {
    try {
      const steps = this.#steps();
      if (!steps || typeof steps.step !== "function" || !viewer) return false;
      const a = steps.step({ step: id, viewer });
      return !!a && typeof a === "object" && a.ok !== false && a.step === id;
    } catch { return false; }
  }

  /** R55: the capture a request for a step filed, tied to that step through `steps`' in-process door (its R9,
   *  `recordProduct({step, record: {kind: "capture", id}, by})`, `by` the row's plane principal). Its answer is relayed
   *  and changes nothing of the row; never throws. */
  /** @param {RequestRow} q @param {string} sha @returns {Promise<StepTie>} */
  async #tieToStep(q, sha) {
    try {
      const steps = this.#steps();
      if (!steps || typeof steps.recordProduct !== "function")
        return { ok: false, step: q.step, detail: "no steps are reachable here, so the capture was filed and not tied to its step" };
      const a = await steps.recordProduct({ step: q.step, record: { kind: "capture", id: sha }, by: q.principal_plane });
      if (a && a.ok !== false) return { ok: true, step: q.step };
      return { ok: false, step: q.step, reason: (a && (a.reason || a.code)) || null,
               detail: String((a && a.detail) || "the step did not take the capture").slice(0, 300) };
    } catch {
      return { ok: false, step: q.step, detail: localize("capture-requests.index.tie_to_step_not_complete", "the tie to the step did not complete and your team's Civicsmith did not record why") };
    }
  }

  /** R55, steps R11: the arrival a step's wait on a capture request reads (`registerArrivalSource("capture_request",
   *  read, "capture-requests")`): `true` when the request is captured, `false` while it is not (waiting, refused or
   *  expired: nothing arrived), and null for a blank or unknown id, which steps reads as undetermined. Synchronous;
   *  writes nothing; never throws. */
  /** @param {unknown} id @returns {boolean | null} */
  arrived(id) {
    try {
      const key = text(id).trim();
      const r = key ? this.#one(`SELECT state FROM capture_requests WHERE request = ?`, key) : null;
      return r ? r.state === "captured" : null;
    } catch { return null; }
  }

  /** R49 (T35; F2, K1880; K1881): null when `address` is within 2,048 characters and is one the record already holds
   *  for `viewer`, else R49's refusal. Held means equal, character for character once scheme and host are lower-cased,
   *  to an acquisition receipt's address or retrieval locator (provenance's `captured_locators`, its R48), or to a held
   *  capture's outbound link with its fragment (capture's `links`, its R27, R57), of a capture the viewer may see
   *  (membership R43 through the register's bundle; a capture filed in no bundle is visible). Candidates are sought on
   *  the indexed `address_norm`, then compared exactly. A read that fails holds nothing (fail closed). Never throws. */
  /** @param {string} address @param {unknown} viewer @returns {(RowRefusal & {bound?: number, length?: number, address?: string}) | null} */
  #addressRefused(address, viewer) {
    const a = String(address ?? "");
    if (a.length > CAPTURE_REQUEST_ADDRESS_MAX)
      return addressRefusal("too-long", `this address is ${a.length} characters long and a capture request carries at `
        + `most ${CAPTURE_REQUEST_ADDRESS_MAX}; it was refused whole, never cut.`, { bound: CAPTURE_REQUEST_ADDRESS_MAX,
          length: a.length });
    if (this.#addressHeld(a, viewer)) return null;
    return addressRefusal("not-held", `${a.slice(0, 120)} is not an address the record already holds. The assistant's `
      + `reading may go anywhere, but only an address the record already holds is captured for it: one a held document `
      + `was captured from, or one a held document links to, exactly as written, its query and anchor included.`,
      { address: a.slice(0, 300) });
  }

  /** @param {string} address @param {unknown} viewer @returns {boolean} */
  #addressHeld(address, viewer) {
    try {
      const want = schemeHostLower(address);
      if (!want || viewerPredicate(viewer).scope === "DENY") return false;
      const key = normalizeAddress(want);
      /** @param {CrValue | undefined} sha */
      const seen = (sha) => this.#captureSeen(sha, viewer);
      /** @param {string} q @param {unknown[]} args @returns {Columns[]} */
      const has = (q, ...args) => { try { return this.#rows(q, ...args); } catch { return []; } };
      for (const r of has(`SELECT address, retrieval_locator, capture_sha FROM captured_locators WHERE address_norm = ?`, key))
        if ((schemeHostLower(r.address) === want || schemeHostLower(r.retrieval_locator) === want) && seen(r.capture_sha))
          return true;
      for (const r of has(`SELECT address, fragment, source_capture FROM links WHERE address_norm = ?`, key)) {
        const raw = String(r.address ?? "");
        const full = raw.includes("#") || !r.fragment ? raw : `${raw}#${r.fragment}`;
        if (schemeHostLower(full) === want && seen(r.source_capture)) return true;
      }
      /* A retrieval locator differs from its receipt's address (an archived copy's own locator): sought by itself. */
      for (const r of has(`SELECT retrieval_locator, capture_sha FROM captured_locators WHERE retrieval_locator IN (?, ?)`,
                          address, want))
        if (schemeHostLower(r.retrieval_locator) === want && seen(r.capture_sha)) return true;
      return false;
    } catch { return false; }
  }

  /** Whether `viewer` may see the capture `sha`: filed in no bundle, or in a bundle the viewer sees (membership R43,
   *  through provenance's `register`, its R48). */
  /** @param {unknown} sha @param {unknown} viewer @returns {boolean} */
  #captureSeen(sha, viewer) {
    if (typeof sha !== "string" || !sha) return false;
    /** @type {Columns[]} */
    let filed = [];
    try { filed = this.#rows(`SELECT bundle_id FROM register WHERE capture_sha = ?`, sha); } catch { filed = []; }
    if (!filed.length) return true;
    const gate = viewerPredicate(viewer);
    if (gate.scope === "DENY") return false;
    if (gate.scope === "member") return true;
    return !!this.#one(`SELECT 1 AS x FROM register r JOIN bundles b ON b.bundle_id = r.bundle_id
                         WHERE r.capture_sha = ? AND (${gate.sql}) LIMIT 1`, sha, ...gate.args);
  }

  /** R10's composer, as a method for the reads' callers. */
  /** @param {AttributionFields | null | undefined} row @returns {Attribution} */
  attribution(row) { return captureRequestAttribution(row); }

  /** R44 (N223, K259): a later module registers once at start for the notice after each request written (R6). Its
   *  refusals are membership's `listenerRefusal` (R81); listeners run in the modules' total order (R83). */
  /** @param {unknown} module @param {unknown} fn a FiledListener; anything else is refused
   *  @returns {ListenerRefused | Registered} */
  onRequestFiled(module, fn) {
    const refused = listenerRefusal(this.#filed, module, fn);
    if (refused) return refused;
    /* `listenerRefusal` admits only a non-empty string. */
    const name = String(module);
    this.#filed.push({ module: name, fn, seq: this.#filed.length });
    this.#filed.sort((a, b) => (this.#rank(a.module) - this.#rank(b.module)) || (a.seq - b.seq));
    return { ok: true, module: name };
  }

  /** R45 (K1099; K31's pattern, this module being earlier than `link-sweep`, P4): the one scope check, registered once
   *  at start by `link-sweep` (its R12). A second registration, whoever makes it, is refused `LISTENER_DECLARED` naming the
   *  holder, and a malformed one `LISTENER_MALFORMED`, both through membership's `listenerRefusal` (its R81).
   *
   *  The check is `fn({sweep, locators, run, target})`, answered at once or as a promise: `{ok: true, scope}` when the
   *  sweep is ratified and not held and every locator is in its scope, `scope` being its in-scope prefixes (the
   *  sweep's `sources`, link-sweep R1), which ride the fetch so `acquisition` judges each redirect against them (its
   *  R31); anything else, a throw included, refuses the request (`reason`, one of `unknown`, `unratified`, `held` or
   *  `out-of-scope`, and `detail` are carried into the refusal when given). */
  /** @param {unknown} module @param {unknown} fn a SweepCheck; anything else is refused
   *  @returns {ListenerRefused | Registered} */
  registerSweepScope(module, fn) {
    const refused = listenerRefusal(this.#sweepScope, module, fn);
    if (refused) return refused;
    /* `listenerRefusal` admits only a non-empty string. */
    const name = String(module);
    this.#sweepScope = { module: name, fn };
    return { ok: true, module: name };
  }

  /* ==================================================================== *
   * R11–R22, R37–R41 — THE DRAIN: THE ONLY THING IN THIS PLANE THAT TURNS A REQUEST INTO A FETCH.
   * ==================================================================== */

  /** R11, R37: whether unattended capture is configured here. Never throws. */
  /** @returns {boolean} */
  configured() {
    try { return this.#deps.configured ? !!this.#deps.configured() : unattendedBound(this.#env()); }
    catch { return false; }
  }

  /** R37: the number of `requested` rows, and 0 whenever unattended capture is not configured, so an idle or
   *  unconfigured instance holds no alarm. Synchronous; writes nothing; never throws. */
  /** @returns {number} */
  drainPending() {
    try {
      if (!this.configured()) return 0;
      return Number(countOf(this.#one(`SELECT count(*) AS c FROM capture_requests WHERE state='requested'`))) || 0;
    } catch { return 0; }
  }

  /** R37: the cadence between drain ticks while work waits: the binding `CAPTURE_REQUEST_TICK_MS` when it reads as a
   *  number ≥ 0, else 60,000. An absent or empty binding is not a number. Synchronous; never throws. */
  /** @returns {number} */
  drainIntervalMs() {
    try {
      const raw = this.#env().CAPTURE_REQUEST_TICK_MS;
      if (raw === undefined || raw === null || (typeof raw === "string" && raw.trim() === "")) return CAPTURE_REQUEST_TICK_MS;
      const v = Number(raw);
      return Number.isFinite(v) && v >= 0 ? v : CAPTURE_REQUEST_TICK_MS;
    } catch { return CAPTURE_REQUEST_TICK_MS; }
  }

  /** @returns {number} */
  #remaining() { return Number(countOf(this.#one(`SELECT count(*) AS c FROM capture_requests WHERE state='requested'`))) || 0; }

  /** op=capturerequestdrain, and the scheduler's `capture-request-drain` consumer, which passes its rank (R12, N224:
   *  scheduler R10, `rank(items, now)` answering the items reordered).
   *  @param {{limit?: unknown, actor?: unknown, now?: unknown, rank?: RankFn | null}} [args]
   *  @returns {Promise<DrainAnswer>} */
  async drain({ limit = null, actor = "consumer", now = null, rank = null } = {}) {
    const nowMs = typeof now === "number" && Number.isFinite(now) ? now : this.#nowMs();
    const at = stampInstant("second", nowMs);
    if (!this.configured())
      return { configured: false, actor, at, drained: 0, captured: [], refused: [], held: [], expired: [], remaining: 0,
               detail: localize("capture-requests.index.no_daemon_credential_bound", "no daemon credential is bound: your team's Civicsmith drains nothing and holds no alarm for it") };
    /* R11: NOT RE-ENTRANT. The tick awaits its fetches, and a second tick while one is out would judge the same rows
       and could send the same fetch twice. */
    if (this.#draining)
      return { configured: true, busy: true, actor, at, drained: 0, captured: [], refused: [], held: [], expired: [],
               remaining: this.#remaining() };
    this.#draining = true;
    try {
      const cap = Math.max(1, Math.min(Number(limit) || CAPTURE_REQUEST_TICK_BATCH, CAPTURE_REQUEST_TICK_BATCH));

      /* R21: A ROW LEFT `draining` BY A TICK THAT DID NOT FINISH IS NOT LEFT THERE. No tick is running (the flag
         above), so every `draining` row is one an interrupted tick left: it goes back to `requested`, where R20 below
         releases it when it is past `expires` and the batch otherwise judges it again. Left, it would hold its run
         (R29) and block a new ask for its key (R6) indefinitely. */
      this.#sql.exec(`UPDATE capture_requests SET state='requested', updated=? WHERE state='draining'`, at);

      /* R20, D-523, D-581: EVERY NON-TERMINAL ROW PAST ITS `expires`, PLAIN OR RENDER, IS RELEASED, never fetched.
         `expired` is a state of its own: not `refused` (nothing refused the ask; the time it was valid for ran out)
         and not `captured` (nothing was filed). Its last code is KEPT, so the record says what it was held under.
         Bounded by the tick's batch and BEFORE the batch is selected, so an expired row never takes a slot. */
      /** @type {ExpiredEntry[]} */
      const expired = [];
      for (const q of this.#requests(
        `SELECT * FROM capture_requests WHERE state='requested' AND expires <= ? ORDER BY expires, request LIMIT ?`, at, cap)) {
        const renderRow = q.render === 1;
        const reason = renderHoldReason(q.code);
        const why = String(q.detail || "").slice(0, 400);
        const said = word("capture-requests.held_request_expired", { check: String(reason.check || "no catalogued check"), code: String(q.code || word("capture-requests.code_attempted")), expires: String(q.expires), why: String(renderRow
                                  ? localize("capture-requests.index.render_never_performed", "The render was never performed and nothing was filed for it, so what the page showed is UNDETERMINED")
                                  : localize("capture-requests.index.nothing_fetched_after_expiry", "Nothing was fetched or filed for it after that, so what the address holds is UNDETERMINED")), check_2: String(why ? localize("capture-requests.index.reason_last_given", " — the reason last given: {why}", { why: String(why) }) : localize("capture-requests.index.no_further_detail", " — no further detail was carried")) });
        this.#sql.exec(`UPDATE capture_requests SET state='expired', detail=?, updated=? WHERE request=? AND state='requested'`,
                       said.slice(0, 600), at, q.request);
        /* A held render is GOVERNED (D-491: every C-83 admission refusal is a fact about US), condition
           `render-deferred`; a plain row's expiry says nothing about us or the source, so it is not governed. */
        this.#observe({
          ...lookAuthority(q), level: "document", subjectKind: "address", subject: q.address,
          state: "LOOKED_INDETERMINATE", governed: renderRow, condition: renderRow ? "render-deferred" : null,
          detail: `${reason.check || "no catalogued check"} ${q.code || "(no code)"}: the request expired `
                + `UNDETERMINED at ${q.expires} and is released — ${why || "no detail was carried"}`,
        }, at);
        expired.push({ request: q.request, address: q.address, host: q.host,
                       code: q.code ?? null, check: reason.check, translation: reason.translation,
                       source_reason: q.source_reason ?? null,
                       render: renderRow ? { state: "expired", content: "undetermined" } : null,
                       expires: q.expires, detail: said });
      }

      /* R12: `requested` rows oldest first, none past its `expires`. Given the scheduler's rank (N224), the tick reads
         at most ten times its batch, oldest first, and takes its batch in the rank's order; without one, or when the
         rank fails, oldest first. */
      const ranking = typeof rank === "function";
      const read = this.#requests(
        `SELECT * FROM capture_requests WHERE state='requested' AND expires > ? ORDER BY requested_at, request LIMIT ?`,
        at, ranking ? cap * CAPTURE_REQUEST_RANK_READ : cap);
      /** @type {Array<RequestRow | undefined>} */
      const queued = ranking ? this.#ranked(read, rank, nowMs).slice(0, cap) : read;
      /** @type {CapturedEntry[]} */
      const captured = [];
      /** @type {SettledEntry[]} */
      const refused = [];
      /** @type {SettledEntry[]} */
      const held = [];
      const hostsThisTick = new Map(/** @type {Array<[string, number]>} */ ([]));
      /* R13: a refusal or hold writes code, detail (and R40's reason), `attempts + 1` when judged by conduct, and moves
         the row to `refused` when terminal or leaves it `requested`; the observation log is told every time, in its
         own vocabulary: LOOKED_INDETERMINATE, `governed` exactly when the reason is this instance's own pacing or
         renderer (D-104's split). */
      /** @param {RequestRow | undefined} q @param {Settlement} settlement */
      const settle = (q, { terminal, code, check, translation, detail, governed, condition, sourceReason = null,
                           render = null, route = null, countAttempt = true, into }) => {
        const said = String(detail || "").slice(0, 600);
        if (!q) throw new TypeError(`Cannot read properties of ${q} (reading 'request')`);
        this.#sql.exec(
          `UPDATE capture_requests SET state=?, code=?, detail=?, source_reason=?, attempts=attempts+?, updated=? WHERE request=?`,
          terminal ? "refused" : "requested", code, said, sourceReason,
          countAttempt ? 1 : 0, at, q.request);
        this.#observe({
          ...lookAuthority(q), level: "document", subjectKind: "address", subject: q.address,
          state: "LOOKED_INDETERMINATE", governed: governed === true, condition: condition || null,
          detail: `${check || "no catalogued check"} ${code}: ${String(detail || "").slice(0, 400)}`,
        }, at);
        /** @type {SettledEntry} */
        const entry = {
          request: q.request, address: q.address, host: q.host, code, check: check ?? null,
          translation: translation ?? null, source_reason: sourceReason, detail: String(detail || "") };
        if (render) entry.render = render;
        if (route) entry.route = route;
        (into || (terminal ? refused : held)).push(entry);
      };

      /* R40, K103 (3): THE SOURCE TURNED THE REQUEST AWAY, and it says why: a login, a payment, an agent it will not
         admit, or another reason it gave. Terminal, so a member can supply what it asked for and retry (R41, R42); the
         source's own answer is the detail. */
      /** @param {RequestRow} q @param {{status: unknown}} r @returns {Settlement} */
      const sourceRefused = (q, r) => {
        /* DEC-49 REGION is-capture-source-refused */
        const why = sourceReasonOf(r.status);
        const row = CAPTURE_SOURCE_CHECKS.CAPTURE_SOURCE_REFUSED;
        return { terminal: true, code: "CAPTURE_SOURCE_REFUSED", check: row.check, translation: row.translation,
                 sourceReason: why.reason,
                 detail: `the source answered HTTP ${r.status} for ${q.address} (${why.reason}); nothing was captured`,
                 governed: false, condition: null, countAttempt: false };
        /* END DEC-49 REGION is-capture-source-refused */
      };
      /* R19, D-584: ANY OTHER FAILURE HOLDS THE ROW under C-28.17. When the source answered (a status), its reason is
         `other` (R40) and its answer is the detail; a fetch that never got an answer states no source reason, because
         nothing the source said decided it. */
      /** @param {RequestRow} q @param {{reason: unknown, status: unknown}} r @returns {Settlement} */
      const fetchFailed = (q, r) => {
        /* DEC-49 REGION is-capture-fetch-failed */
        const row = CAPTURE_REQUEST_CHECKS.CAPTURE_FETCH_FAILED;
        const fromSource = r.reason === "SOURCE_REFUSED";
        const ours = r.reason === "HOST_COOLING_OFF";
        return { terminal: false, code: "CAPTURE_FETCH_FAILED", check: row.check, translation: row.translation,
                 sourceReason: fromSource ? "other" : null,
                 detail: fromSource ? `the source answered HTTP ${r.status} for ${q.address}; nothing was captured`
                                    : `the fetch did not land: ${String(r.reason || "").slice(0, 200)}`,
                 governed: ours, condition: ours ? "governor-holding-host" : null, countAttempt: false };
        /* END DEC-49 REGION is-capture-fetch-failed */
      };

      for (const q of queued) {
        const verdict = await this.#conduct(q, nowMs, hostsThisTick);
        if (!verdict.ok) {
          const row = CAPTURE_REQUEST_CHECKS[verdict.code];
          settle(q, { terminal: verdict.terminal, code: verdict.code, check: row.check, translation: row.translation,
                      detail: verdict.detail, governed: verdict.governed, condition: verdict.condition });
          continue;
        }
        /* A passing verdict names a row (the attribution refuses none). */
        if (!q) continue;

        /* R15: `draining` IS SET HERE, by the drain, in the tick that then fetches; one fetch is counted for the
           host; the fire carries the row's address, purpose, agent (member-browser only) and render, and nothing
           else of the row. */
        this.#sql.exec(`UPDATE capture_requests SET state='draining', attempts=attempts+1, updated=? WHERE request=?`,
                       at, q.request);
        hostsThisTick.set(q.host, (hostsThisTick.get(q.host) || 0) + 1);
        const r = await this.#fire(q, verdict);
        /* The C-83 row of a render `capture` refused (R17, R18), read off `acquisition`'s rows by its code. */
        const renderRow = !r.ok && r.renderCode ? renderRowOf(r.renderCode) : null;

        if (r.ok) {
          /* R15, R39: captured, the detail the attribution statement; the digest `capture` filed. A capture whose
             bytes the record already held (`existed: true`, or the source's `304` on the held capture) is recorded as
             THAT capture, never as a new one. */
          this.#sql.exec(
            `UPDATE capture_requests SET state='captured', code=NULL, detail=?, source_reason=NULL, capture_sha=?, captured_at=?, updated=? WHERE request=?`,
            verdict.attribution.statement, r.sha || null, at, at, q.request);
          this.#observe({
            ...lookAuthority(q), level: "document", subjectKind: "address", subject: q.address,
            state: "PRESENT", governed: false, resultKind: "capture", resultRef: r.sha || null,
            detail: verdict.attribution.statement,
          }, at);
          /* R38 (N141): a NEW capture is promoted at `collected` as an information bundle; one already held has its
             home and makes none (R39). The promotion's refusal changes nothing of the row: the capture is filed. */
          const promoted = r.existed === true || !r.document ? null : this.#promoteCapture(q, r.document, verdict.attribution, at);
          /* R55: a request made for a step ties its capture (new or already held, R39) to that step. */
          const tied = q.step && r.sha ? await this.#tieToStep(q, r.sha) : null;
          /** @type {CapturedEntry} */
          const entry = { request: q.request, address: q.address, sha: r.sha || null, grade: r.grade ?? null,
                          attribution: verdict.attribution, already_held: r.existed === true };
          if (promoted) entry.promoted = promoted;
          if (tied) entry.step_product = tied;
          captured.push(entry);
        } else if (r.sweepRefused) {
          /* R45: the fetch met a locator outside the sweep: refused, nothing filed; the redirect was fetched, so the
             host's slot stays spent. */
          const out = sweepOutOfScope(`${q.sweep} does not reach every locator of this request: ${r.detail}`);
          settle(q, { terminal: out.terminal, code: out.code, check: out.check, translation: out.translation, detail: out.detail,
                      governed: false, condition: null, countAttempt: false });
        } else if (r.renderCode && renderRow) {
          const why = String(r.detail || r.reason || "").slice(0, 400);
          if (renderRow.check === RENDER_NOT_A_PAGE_CHECK) {
            /* R18, D-582: decided AFTER the page was fetched, so the host's slot stays spent; the address serves no
               page to render, which will not change on the next tick, so the row is refused. The source served what
               it served: not governed. */
            settle(q, { terminal: true, code: r.renderCode, check: renderRow.check, translation: renderRow.translation,
                        detail: why || "the address served something that is not a single HTML page",
                        governed: false, condition: null, countAttempt: false });
          } else if (renderRow.check === RENDER_FAILED_CHECK) {
            /* R18, D-582: the page WAS fetched and our renderer failed on it: the slot stays spent (nothing is given
               back that was used), the row is held, and the look is ours (governed, `render-deferred`). */
            settle(q, { terminal: false, code: r.renderCode, check: renderRow.check, translation: renderRow.translation,
                        detail: why, governed: true, condition: "render-deferred", countAttempt: false,
                        render: { state: "deferred", content: "undetermined" } });
          } else {
            /* R17, D-491 / IC-276 — A RENDER THIS INSTANCE COULD NOT DO IS HELD, AND THE SERVED SHELL IS NEVER FILED
               IN ITS PLACE. `capture` decides these before it fetches anything, so THE HOST'S SLOT IS GIVEN BACK:
               left counted, a plain request behind a render this instance cannot do would starve until the render
               row expired. The state is `capture`'s own word (`waiting` for C-83.8), else `deferred`. */
            hostsThisTick.set(q.host, Math.max(0, (hostsThisTick.get(q.host) || 1) - 1));
            settle(q, { terminal: false, code: r.renderCode, check: renderRow.check, translation: renderRow.translation,
                        detail: why, governed: true, condition: "render-deferred", countAttempt: false,
                        render: { state: r.renderState || "deferred", content: "undetermined" } });
          }
        } else if (r.reason === "SOURCE_REFUSED" && r.platform && sourceReasonOf(r.status).reason === "login") {
          /* R46: a source asking a login on a host a member has marked a platform is not a refusal a supplied login
             answers (R42 refuses its retry): the page is a member's own to capture, so the row is refused
             MEMBER_CAPTURE_ONLY and routed to the members, R40's reason kept, the source's answer in the detail. */
          const m = memberCaptureOnly({ detail: `the source answered HTTP ${r.status} for ${q.address} (login), and `
                                              + `${q.host} is marked a login-gated platform. ${MEMBER_ROUTE}` });
          settle(q, { terminal: true, code: m.code, check: m.check, translation: m.translation, detail: m.detail,
                      sourceReason: "login", route: m.route, governed: false, condition: null, countAttempt: false });
        } else if (r.reason === "SOURCE_REFUSED" && sourceReasonOf(r.status).terminal) {
          settle(q, sourceRefused(q, r));
        } else {
          /* Our own governor holding the host between conduct and the fire is our pacing: governed. */
          settle(q, fetchFailed(q, r));
        }
      }
      return { configured: true, actor, at, drained: captured.length + refused.length + held.length,
               captured, refused, held, expired, remaining: this.#remaining() };
    } finally { this.#draining = false; }
  }

  /** R12 (N224): the rows in the rank's order. Each is offered as `{kind: "request", id, waitingSince, cadenceMs}`
   *  (`waitingSince` its `requested_at` in milliseconds; `cadenceMs` R37's, by which the rank puts work waiting longer
   *  than one cadence first) and carries its place under a symbol the rank's copies keep; a row the rank drops or
   *  cannot place follows in oldest-first order. A rank that throws or answers no list leaves the order as read. */
  /** @param {RequestRow[]} read @param {RankFn} rank @param {number} now @returns {Array<RequestRow | undefined>} */
  #ranked(read, rank, now) {
    if (read.length < 2) return read;
    const PLACE = Symbol("place");
    const cadenceMs = this.drainIntervalMs();
    const items = read.map((r, i) => ({ kind: "request", id: r.request, waitingSince: instantMs(r.requested_at),
                                        cadenceMs, [PLACE]: i }));
    /** @type {unknown} */
    let answer;
    try { answer = rank(items, now); } catch { return read; }
    if (!isList(answer)) return read;
    /** @type {Array<RequestRow | undefined>} */
    const order = [];
    /** @type {Set<number>} */
    const taken = new Set(/** @type {number[]} */ ([]));
    for (const x of answer) {
      const i = x && typeof x === "object" && PLACE in x ? x[PLACE] : undefined;
      if (typeof i === "number" && Number.isInteger(i) && !taken.has(i)) { taken.add(i); order.push(read[i]); }
    }
    for (let i = 0; i < read.length; i++) if (!taken.has(i)) order.push(read[i]);
    return order;
  }

  /** R14: DEC-47's CONDUCT, and this is the ONE place it is applied; R45's sweep scope is judged here too, among the
   *  rules about what the request says and before rate. */
  /** @param {RequestRow | undefined} q @param {number} nowMs @param {Map<string, number>} hostsThisTick
   *  @returns {Promise<ConductPass | DrainRefusal>} */
  async #conduct(q, nowMs, hostsThisTick) {
    /* DEC-49 REGION is-capture-conduct
     *
     * THE SPAN `CAPTURE_REQUEST_CHECKS`' conduct and attribution rows name (REC-71). ORDER IS DELIBERATE. Attribution
     * first, because a capture nobody can account for should not be made even if every other rule passes; then the
     * two rules about WHAT WE SAY (purpose, agent), which cost nothing; then RATE last, because it is the only one that
     * is TEMPORARY — a request refused for what it says is never also reported as merely paced. */
    const attribution = captureRequestAttribution(q);
    if (!attribution.ok)
      return { ok: false, terminal: true, code: "CAPTURE_ATTRIBUTION_ONE_PRINCIPAL",
               detail: localize("capture-requests.index.this_request_names_v1_v2", "this request names {v1}{v2}{v3}, and DEC-27(b) requires the record to state BOTH: whose plane scope the writes ran under, and WHICH LEVEL of the Claude-account cascade paid. No fetch is made for an act the record could not attribute.", { v1: String(attribution.plane && !attribution.claude ? "only the plane principal" : ""), v2: String(!attribution.plane && attribution.claude ? "only the Claude-account principal" : ""), v3: String(!attribution.plane && !attribution.claude ? "neither principal" : "") }) };
    /* The attribution refuses an absent row, so a row is named from here on. */
    if (!q) throw new TypeError(`Cannot read properties of ${q} (reading 'principal_plane')`);
    /* R49 (T35; K1880), DIRECTLY AFTER ATTRIBUTION: the address judged again, so a row filed before R49 held, or returned
       by R42, is never fetched for an address the record does not hold. Terminal. Sight is the asking member's (the
       row's plane principal), as the door judged it with that member's viewer. */
    const mine = isMemberRequest(q);
    const unheld = mine ? null : this.#addressRefused(q.address, runPrincipalOf(q.principal_plane));
    if (unheld) return { ...unheld, ok: false, terminal: true };
    /* CONDUCT 2 — THE PURPOSE TOKEN, before the agent because it is a COMPONENT of the agent. */
    if (!CAPTURE_PURPOSES.includes(q.purpose))
      return { ok: false, terminal: true, code: "CAPTURE_CONDUCT_NO_PURPOSE",
               detail: localize("capture-requests.index.v1_is_not_one_of", "'{v1}' is not one of the purposes your team's Civicsmith can truthfully name: {CAPTURE_PURPOSES}. DEC-47 requires an investigation fetch to introduce or reuse a purpose token DELIBERATELY, and borrowing a word that means something else is the disguise SOURCE-ACCESS.md rules out.", { v1: String(String(q.purpose || "").slice(0, 40) || "(none)"), CAPTURE_PURPOSES: String(CAPTURE_PURPOSES.join(", ")) }) };
    /* CONDUCT 1 — THE AGENT, and there are exactly TWO legible forms, legible for different reasons: the member's own
       browser agent because a member actually used it (BOB-3: delegated, never invented), the Civicsmith form because
       of the contact component D-94 measured. So the rule is applied per form. A row stored under the name written
       before T31 (`civicos`) is judged as the mode that name means (DEC-124). */
    const mode = uaModeOf(q.ua_mode);
    if (!CAPTURE_UA_MODES.includes(mode))
      return { ok: false, terminal: true, code: "CAPTURE_CONDUCT_UA_ILLEGIBLE",
               detail: `'${String(q.ua_mode || "").slice(0, 40) || "(none)"}' is not one of the legible `
                     + `agent forms: ${CAPTURE_UA_MODES.join(", ")}. BIO does not disguise its requests, `
                     + `and a mode this door cannot express is a string nobody could account for.` };
    /** @type {string | null} */
    let ua;
    if (mode === "member-browser") {
      ua = this.#memberAgent(q.target);
      if (!ua)
        return { ok: false, terminal: true, code: "CAPTURE_CONDUCT_UA_UNRECORDED",
                 detail: `this request asked to fetch as the member's own browser and `
                       + `${q.target} records no member agent. BOB-3 permits DELEGATING an agent a `
                       + `member actually used; composing one would be inventing a client that does `
                       + `not exist, which is the fabricated-Mozilla case wearing the ruling's clothes.` };
    } else {
      /* The honest product string, composed by `acquisition`'s ONE composer (its R24) — the string it sends. */
      const env = this.#env();
      ua = civicsmithUserAgent(env.VERSION, env.INSTANCE_NAME, q.purpose);
      if (!userAgentIsLegible(ua))
        return { ok: false, terminal: true, code: "CAPTURE_CONDUCT_UA_ILLEGIBLE",
                 detail: `the agent this fetch would carry names no contact anybody could reach. D-94's `
                       + `ladder MEASURED that removing the contact component flips admission 200 to 403 `
                       + `uniformly, so this is the component that decides whether the fetch happens at `
                       + `all — and being blocked honestly is a fact we can record.` };
    }
    /* R45 — THE SWEEP, when the request names one: terminal like the rules above, because it is about what the request
       says, and before rate, so a request its sweep does not admit is never reported as merely paced. */
    /* R56: a member's own request is filed under no sweep (its deeming actor is her, never a run or a sweep): one
       naming a sweep is refused by name, never filed as an ordinary request nobody asked for. */
    if (q.sweep != null && mine)
      return sweepOutOfScope(`a member's own request is filed under no sweep, and this one names ${String(q.sweep).slice(0, 80)}; `
                             + `${q.address} was not fetched under it`);
    const sweep = q.sweep == null ? null : await this.#sweepAdmits(q, q.sweep);
    if (sweep && !sweep.ok) return sweep;
    /* CONDUCT 3 — RATE, and BOTH halves are NON-TERMINAL: a held request is still queued. The governor's read is
       NON-CONSUMING (host-governor R14): `capture`'s governed fetch spends the token on the way out. */
    if (this.#hostHeld(q.host, nowMs))
      return { ok: false, terminal: false, governed: true, condition: "governor-holding-host",
               code: "CAPTURE_CONDUCT_HOST_HELD",
               detail: localize("capture-requests.index.host_is_in_cool_off", "{host} is in cool-off: it refused us or asked us to slow down, and the per-host governor is holding the interval it named. DEC-47 bounds discovery more tightly than re-fetch because a stranger's server has no relationship with your team's Civicsmith.", { host: String(q.host) }) };
    if ((hostsThisTick.get(q.host) || 0) >= CAPTURE_REQUEST_PER_HOST_PER_TICK)
      return { ok: false, terminal: false, governed: true, condition: "governor-holding-host",
               code: "CAPTURE_CONDUCT_TICK_SPENT",
               detail: `this tick has already fetched from ${q.host} once. A person opens a few tabs `
                     + `and then reads; a loop opens forty, so the drain spreads requests across ticks `
                     + `rather than emptying the queue at one host's expense.` };
    /* END DEC-49 REGION is-capture-conduct */
    if (sweep) return { ok: true, ua, attribution, sweep: q.sweep, scope: sweep.scope };
    return { ok: true, ua, attribution };
  }

  /** R45: whether the sweep the row names admits it, as `link-sweep`'s registered scope check answers: `{ok: true,
   *  scope}`, or R45's refusal. A name not of the shape `"<bundle>#<id>"` names no sweep and is refused without asking;
   *  with no check registered nothing can say the sweep admits the request, so it is refused; a check that throws, or
   *  answers anything but `ok: true` with a non-empty list of prefixes, refuses it. Never throws. */
  /** @param {RequestRow} q @param {string} named the sweep the row names @returns {Promise<SweepAnswer>} */
  async #sweepAdmits(q, named) {
    const name = String(named);
    if (!SWEEP_NAME.test(name))
      return sweepOutOfScope(localize("capture-requests.index.not_a_sweep_name", "'{name}' is not a sweep's name (\"<bundle>#<id>\"), so no sweep admits this request", { name: String(name.slice(0, 80)) }));
    const check = this.#sweepScope;
    if (!check)
      return sweepOutOfScope(localize("capture-requests.index.no_scope_check_is_registered", "no scope check is registered in your team's Civicsmith, so nothing can say that {name} is ratified, not held and reaches {address}", { name: String(name), address: String(q.address) }));
    /** @type {unknown} */
    let answered = null;
    /* `listenerRefusal` admits only a function. */
    try { answered = isSweepCheck(check.fn) ? await check.fn({ sweep: name, locators: [q.address], run: q.run, target: q.target }) : null; }
    catch { answered = null; }
    const a = answered && (typeof answered === "object" || typeof answered === "function") ? sweepVerdictOf(answered)
      : answered ? {} : null;
    /** @type {readonly unknown[]} */
    const given = a && a.ok === true && isList(a.scope) ? a.scope : [];
    /** @type {string[]} */
    const scope = [];
    for (const p of given) if (typeof p === "string" && p !== "") scope.push(p);
    if (a && a.ok === true && scope.length && scope.length === given.length) return { ok: true, scope };
    const why = a && SWEEP_REFUSALS[String(a.reason)] ? SWEEP_REFUSALS[String(a.reason)] : "does not admit this request";
    const said = a && typeof a.detail === "string" && a.detail.trim() ? ` (${a.detail.trim().slice(0, 200)})` : "";
    return sweepOutOfScope(`${name} ${why}${said}; ${q.address} was not fetched under it`);
  }

  /** @param {string} host @param {number} nowMs @returns {boolean} */
  #hostHeld(host, nowMs) {
    try { return !!this.#deps.governor?.isHeld(host, nowMs); } catch { return false; }
  }

  /** R14 (N295, K342): the member agent RECORDED on the inquiry, as inquiry answers it (its R44 `memberUserAgent`: the
   *  control plane's stamp at the inquiry's creation, else its document's `member_user_agent`), or null: answered
   *  honestly rather than defaulted, because a default here is the invented client BOB-3 does not license. Inquiry
   *  is the one reader of that record (K231); this module never reads the document's line itself. */
  /** @param {string | null} target @returns {string | null} */
  #memberAgent(target) {
    try {
      const ua = this.#deps.inquiry?.memberUserAgent(target);
      return typeof ua === "string" && ua.trim() !== "" ? ua.trim() : null;
    } catch { return null; }
  }

  /** R15, R16, K58: THE FETCH, through `capture`'s trusted in-process arm, handed the draining row's own address,
   *  purpose, agent and render flag — what the conduct check judged. R41 (K103): the one credential a member supplied
   *  for this request's scope, when one is admitted, rides beside them (capture-sources R56, read with the row's
   *  plane principal, target and host); none is admitted, the fetch goes without, and the source's refusal stands.
   *
   *  WHAT COMES BACK OUT: a filed capture's digest, grade and whether the bytes were already held (R39); a render
   *  `capture` refused, named by its C-83 code (read off `acquisition`'s rows, never a spelling invented here) and its own
   *  word for the hold (D-520); otherwise the reason and, for a source's answer, its status. D-205: a thrown error's
   *  message is never carried, because it can carry a query string and a query string can carry a credential. */
  /** @param {RequestRow} q @param {ConductPass} verdict @returns {Promise<Fired>} */
  async #fire(q, verdict) {
    try {
      /** @type {FetchCredential | null | undefined} */
      let credential = null;
      const credentials = this.#deps.credentials;
      if (credentials && typeof credentials.credentialsForFetch === "function") {
        const c = await credentials.credentialsForFetch({ host: q.host, principalPlane: q.principal_plane,
                                                                     target: q.target });
        credential = c && Array.isArray(c.credentials) && c.credentials.length ? c.credentials[0] : null;
      }
      /* R46: a supplied login never goes to a host a member has marked a login-gated platform: the daemon does not
         sign in to such a platform on anyone's behalf (K1492 (4)). */
      const platform = this.#platformMarked(q.host);
      if (platform && credential && credential.kind === "login") credential = null;
      /* R39 (N262): the capture this module's own record holds of the same address and render; R38: the sweep origin,
         the target inquiry the matched scope and the run with both principals the deeming actor (capture R60, R61). */
      const held = this.#request(
        `SELECT capture_sha FROM capture_requests WHERE address=? AND render=? AND state='captured' AND capture_sha IS NOT NULL
          AND request<>? ORDER BY captured_at DESC, request DESC LIMIT 1`, q.address, q.render, q.request);
      const capture = this.#deps.capture;
      if (!capture) throw new TypeError(`Cannot read properties of ${capture} (reading 'acquire')`);
      const storeName = this.#storeName();
      /** @type {CaptureRequestFields} */
      const captureRequest = { locator: q.address, purpose: q.purpose,
                               agent: q.ua_mode === "member-browser" ? verdict.ua : null, render: q.render === 1 };
      if (credential) captureRequest.credential = credential;
      if (held) captureRequest.heldSha = held.capture_sha;
      /* R50: the member's co-archive choice, unchanged (acquisition R43); none when the group's setting decides. */
      if (q.co_archive === 0 || q.co_archive === 1) captureRequest.coArchive = q.co_archive === 1;
      /* R45: a request its sweep admitted is filed under that sweep, the run its deeming actor, and carries the sweep's
         scope, so every redirect is judged against it (acquisition R31). */
      if (verdict.sweep) {
        captureRequest.origin = { kind: "sweep", matched_sweep: verdict.sweep, deeming_actor: deemingActor(verdict.attribution) };
        captureRequest.scope = verdict.scope;
      } else {
        captureRequest.origin = { matched_sweep: q.target ?? null, deeming_actor: deemingActor(verdict.attribution) };
      }
      const res = await capture.acquire({}, { cls: "daemon", member: false, storeName, captureRequest });
      const out = res && res.body;
      /* Read only for whether it names a document. */
      const doc = out && out.ok ? out.document : null;
      if (out && doc) return { ok: true, sha: doc.capture && doc.capture.sha256, grade: doc.capture && doc.capture.grade,
                        existed: out.existed === true || out.held === true, document: doc };
      /* R39, capture R61: the source answered that the held capture is still what it serves; no document, no bytes. */
      if (out && out.ok && out.unchanged === true && out.capture && out.capture.sha256)
        return { ok: true, sha: out.capture.sha256, grade: null, existed: true, document: null };
      const reason = (out && (out.reason || out.error)) || `http ${res && res.status}`;
      /* R45: `acquisition` refused the sweep's fetch for its scope (a redirect out of it, C-128.2, or no scope, C-128.1):
         a locator of this request is outside the sweep, and its detail says which. */
      if (verdict.sweep && (reason === "SWEEP_REDIRECT_OUT_OF_SCOPE" || reason === "SWEEP_SCOPE_MISSING"))
        return { ok: false, reason, sweepRefused: true, status: null,
                 detail: String((out && out.detail) || reason).slice(0, 300) };
      const renderCode = q.render === 1 && typeof reason === "string"
        && Object.prototype.hasOwnProperty.call(RENDER_CAPTURE_CHECKS, reason) ? reason : null;
      return { ok: false, reason, status: out && Number.isFinite(Number(out.status)) ? Number(out.status) : null,
               renderCode, platform,
               renderState: renderCode && out && out.render && (out.render.state === "waiting" || out.render.state === "deferred")
                 ? out.render.state : null,
               detail: renderCode ? String((out && out.detail) || "").slice(0, 400) : null };
    } catch {
      return { ok: false, reason: word("capture-requests.fetch_complete_group"), status: null };
    }
  }

  /** R38 (N141, K102, K181): THE CAPTURE PROMOTED AT `collected`, NEVER HIGHER, as a plane-composed `information`
   *  bundle through `promotion.promote` under the daemon's machine-shaped actor (R10). DEC-47 makes the inquiry the
   *  authorisation, so the capture's origin (filed by `capture` from the drain's own values, R15) is `sweep`, the target
   *  inquiry its matched scope and the run with both principals its deeming actor. The bundle holds the capture's
   *  register document as `capture` answered it, the primary (and a render's shell, a streamed capture's parts) as
   *  blobs, and one register row. No `group`: `promote` writes the instance's recorded one or refuses (C-64.1). Answers
   *  `{ok: true, bundle_id}`, or `{ok: false, reason?, detail}` (the promotion's own refusal relayed); never throws. */
  /** @param {RequestRow} q @param {CapturedDocument} doc @param {Attribution & {ok: true}} attribution @param {string} at
   *  @returns {PromoteResult} */
  #promoteCapture(q, doc, attribution, at) {
    try {
      const promotion = this.#deps.promotion;
      if (!promotion || typeof promotion.promote !== "function")
        return { ok: false, detail: "no promotion is reachable here, so the capture was filed and not promoted" };
      /** @type {{sha256?: string, grade?: string, bytes?: number}} */
      const cap = doc.capture || {};
      if (typeof doc.file !== "string" || !/^[0-9a-f]{64}$/.test(String(cap.sha256 || "")) || !Number.isSafeInteger(cap.bytes))
        return { ok: false, detail: "capture's answer named no primary file, digest and size to promote" };
      const retrieved = typeof doc.retrieved === "string" && doc.retrieved ? doc.retrieved : at;
      /** @param {string} t */
      const enc = (t) => {
        const b = new TextEncoder().encode(t);
        return { text: t, bytes: b.length, sha256: createSha256().update(b).hex() };
      };
      const record = this.#deps.record;
      if (!record) throw new TypeError(`Cannot read properties of ${record} (reading 'transact')`);
      return record.transact(() => {
        /* record-core's own refusal (its R62) relayed by its code, as the promotion's is below; never minted here. */
        const minted = record.allocId("INFO", at.slice(0, 4));
        if ("ok" in minted) return { ok: false, reason: minted.code, detail: String(minted.detail).slice(0, 300) };
        const id = `${minted.id}-${CAPTURE_REQUEST_BUNDLE_SLUG}`;
        const title = word("capture-requests.requested_capture", { address: String(q.address) }).replace(/[\p{Cc}]+/gu, " ").slice(0, 200);
        const md = ["---",
          `id: ${id}`, "object_type: information", "schema: information@2",
          `title: ${JSON.stringify(title)}`, "current_state: collected", "prior_state: null",
          `created: "${at}"`, `last_updated: "${at}"`,
          "produced_by:", "  mode: agent", "  capability_tier: session",
          "references: []", "state_history: []", "annotations_open: 0",
          "reeval_pending:", "  flag: false", "  since: null", "  source: null",
          "visuals: []", "criticality: supporting", "source_status: unchanged",
          "source:", `  locator: ${JSON.stringify(q.address)}`, `  retrieved: ${retrieved}`,
          "monitoring:", "  enabled: false", "  frequency: none",
          "---", "", "## Summary", "",
          (q.run ? localize("capture-requests.index.document_served_run", "The document served at {address}, captured by the daemon at an investigative session's request under {target}{sweep_note}.", { address: String(q.address), target: String(q.target), sweep_note: q.sweep ? localize("capture-requests.index.filed_under_the_sweep", ", filed under the sweep {sweep}", { sweep: String(q.sweep) }) : "" })
                 /* R56: a member's own request, asked for later by her act. */
                 : localize("capture-requests.index.document_served_member", "The document served at {address}, captured by the daemon at the request of {plane}{target_note}.", { address: String(q.address), plane: String(q.principal_plane), target_note: q.target ? localize("capture-requests.index.under_the_question", " under {target}", { target: String(q.target) }) : "" }))
          + localize("capture-requests.index.bytes_exactly_as_served", " Its bytes are `{file}`, exactly as served; nothing here summarises them.", { file: String(doc.file) }), "",
          "## Provenance Notes", "",
          word("capture-requests.requested_collected_filed", { statement: String(attribution.statement), requested_at: String(q.requested_at), request: String(q.request), at: String(at) }), "",
          "## Session Log", "",
          `### Session ${at} | Collected | ${attribution.actor}`,
          word("capture-requests.trigger_capture_request", { request: String(q.request), run: String(q.run ? `run ${q.run}` : `asked by ${q.principal_plane}`) }),
          word("capture-requests.changes_created_daemon"), "",
          "## Review Notes", ""].join("\n");
        /** @param {BlobRef | null | undefined} f */
        const blob = (f) => (f && typeof f.file === "string" && /^[0-9a-f]{64}$/.test(String(f.sha256 || ""))
          && Number.isSafeInteger(f.bytes) ? { path: f.file, blobSha: f.sha256, sha256: f.sha256, bytes: f.bytes } : null);
        const blobs = [blob({ file: doc.file, sha256: cap.sha256, bytes: cap.bytes }), blob(doc.shell),
                       ...(Array.isArray(doc.parts) ? doc.parts.map(blob) : [])].filter((f) => f !== null);
        const seen = new Set(/** @type {unknown[]} */ ([]));
        const files = [{ path: "bundle.md", ...enc(md) },
                       { path: "data/provenance.json", ...enc(JSON.stringify({ documents: [doc] }, null, 2)) },
                       ...blobs.filter((f) => (seen.has(f.path) ? false : seen.add(f.path)))];
        const p = promotion.promote({
          bundleId: id, base: null, snapKey: `${at.replace(/[-:]/g, "")}_${randomHex(4)}`, author: attribution.actor,
          files,
          meta: { object_type: "information", title, current_state: "collected", prior_state: null,
                  created: at, last_updated: at, criticality: "supporting" },
          register: [{ sha256: cap.sha256, path: doc.file, encoding: "binary", bytes: cap.bytes }],
        });
        /* The promotion's own refusal, relayed by its code, never minted here. */
        if (p && p.ok) return { ok: true, bundle_id: id };
        return { ok: false, reason: (p && (p.reason || p.code)) || null,
                 detail: String((p && p.detail) || "the promotion was refused").slice(0, 300) };
      });
    } catch {
      return { ok: false, detail: localize("capture-requests.index.promotion_did_not_complete", "the promotion did not complete and your team's Civicsmith did not record why") };
    }
  }

  /* ==================================================================== *
   * R23–R29 — THE READS.
   * ==================================================================== */

  /** One row as every read answers it (R24, R25, R40): the request's fields less the principals, `ua_mode` the mode it
   *  names (R14: a stored `civicos` answers `civicsmith`, in every read and so in every feed item built on R26), `render`
   *  a boolean, the render deferral, the source's reason and the attribution composed by R10. */
  /** @param {RequestRow} r @returns {RequestView} */
  static project(r) {
    return {
      request: r.request, run: r.run, target: r.target, address: r.address, host: r.host,
      purpose: r.purpose, ua_mode: uaModeOf(r.ua_mode), state: r.state, code: r.code, detail: r.detail,
      capture_sha: r.capture_sha, attempts: r.attempts, requested_at: r.requested_at,
      updated: r.updated, expires: r.expires, captured_at: r.captured_at,
      lead_inquiry: r.lead_inquiry ?? null, run_woken_at: r.run_woken_at ?? null,
      render: r.render === 1, source_reason: r.source_reason ?? null, sweep: r.sweep ?? null,
      co_archive: coArchiveOf(r.co_archive), step: r.step ?? null,
      /* R25, D-523: what became of a render this instance could not do, in the drain's and op=queue's words. */
      render_deferral: (r.render === 1 && (r.state === "expired" || (r.state === "requested" && r.code)))
        ? (({ code, check, translation }) => ({ state: r.state === "expired" ? "expired" : "deferred",
            content: "undetermined", code, check, translation }))(renderHoldReason(r.code))
        : null,
      attribution: captureRequestAttribution(r),
    };
  }

  /** The gate over a bundle-id column: membership's predicate (R43) over record-core's `bundles` read contract. A row
   *  whose bundle the viewer cannot see, or which no longer exists, is withheld; an absent or unrecognised stamp sees
   *  none; a machine credential sees every row. */
  /** @param {string} col @param {unknown} viewer @returns {{sql: string, args: readonly unknown[]}} */
  static #gate(col, viewer) {
    const gate = viewerPredicate(viewer);
    if (gate.scope === "member") return { sql: "1=1", args: [] };
    if (gate.scope === "DENY") return { sql: "0=1", args: [] };
    return { sql: `EXISTS (SELECT 1 FROM bundles b WHERE b.bundle_id = ${col} AND (${gate.sql}))`, args: gate.args };
  }

  /** R23 as R56 amends it: a request row is seen by the viewers who see `col`'s bundle (its target, or for R26's leads
   *  its lead); a member's own request with no target by her alone (her session's viewer stamp), never a machine's. */
  /** @param {string} col @param {unknown} viewer @returns {{sql: string, args: readonly unknown[]}} */
  static #rowGate(col, viewer) {
    const base = CaptureRequests.#gate(col, viewer);
    const her = viewerPredicate(viewer).member;
    return { sql: `((cr.target IS NOT NULL AND ${base.sql}) OR (cr.target IS NULL AND cr.run IS NULL AND cr.principal_plane = ?))`,
             args: [...base.args, her ? `member:${her}` : "\u0000"] };
  }

  /** R42, R56: whether `viewer` sees a request row: its target's sight, or for a member's request with no target, hers. */
  /** @param {RequestRow | null} row @param {unknown} viewer @returns {boolean} */
  #rowSeen(row, viewer) {
    if (!row) return false;
    if (row.target) return this.#inquiryInSight(row.target, viewer);
    const her = viewerPredicate(viewer).member;
    return isMemberRequest(row) && !!her && row.principal_plane === `member:${her}`;
  }

  /** observation-log R13's `sweep` resolution for a look this module wrote (R28): the request's target and lead, or for
   *  a member's request with no target, whether the viewer is she (R56). Null for an unknown id. */
  /** @param {unknown} request @param {unknown} viewer @returns {string[] | boolean | null} */
  lookSight(request, viewer) {
    const r = request ? this.#request(`SELECT run, target, lead_inquiry, principal_plane FROM capture_requests WHERE request = ? LIMIT 1`,
                                  String(request)) : null;
    if (!r) return null;
    if (!r.target && isMemberRequest(r)) return this.#rowSeen(r, viewer);
    /** @type {string[]} */
    const named = [];
    for (const b of [r.target, r.lead_inquiry]) if (b) named.push(b);
    return named;
  }

  /** @param {string[]} where @param {unknown[]} args @param {string} order @param {unknown} limit @param {string} gateCol
   *  @param {unknown} viewer @returns {RequestPage} */
  #bounded(where, args, order, limit, gateCol, viewer) {
    const cap = clamp(limit, CAPTURE_REQUEST_READ_LIMIT, CAPTURE_REQUEST_READ_MAX);
    const seen = CaptureRequests.#rowGate(gateCol, viewer);
    /* CAP + 1 SO THE ANSWER CAN SAY IT WAS CUT (REC-57), and nothing says how many the gate withheld. */
    const found = this.#requests(
      `SELECT cr.* FROM capture_requests cr WHERE ${[...where, `(${seen.sql})`].join(" AND ")} ORDER BY ${order} LIMIT ?`,
      ...args, ...seen.args, cap + 1);
    const rows = found.slice(0, cap);
    return { count: rows.length, limit: cap, truncated: found.length > cap, requests: rows.map(CaptureRequests.project) };
  }

  /** R23–R25, op=capturerequests: rows whose target the viewer can see, filtered by run, target and state, oldest
   *  first. */
  /** @param {{run?: unknown, target?: unknown, state?: unknown, limit?: unknown, viewer?: unknown}} [filters]
   *  @returns {RequestPage} */
  captureRequests({ run = null, target = null, state = null, limit = null, viewer = null } = {}) {
    /** @type {string[]} */
    const where = [];
    /** @type {string[]} */
    const args = [];
    if (run) { where.push("cr.run=?"); args.push(String(run)); }
    if (target) { where.push("cr.target=?"); args.push(String(target)); }
    if (state) { where.push("cr.state=?"); args.push(String(state)); }
    return this.#bounded(where, args, "cr.requested_at, cr.request", limit, "cr.target", viewer);
  }

  /** R26, R27: the queue's producers' reads, each bounded in SQL on an index (D-581: no walk over every terminal row).
   *  `completed`: captured rows by target; `leads`: captured rows with a lead, by the lead; `rendersHeld`: render rows
   *  expired, or requested with a code, by target. */
  /** @param {{viewer?: unknown, limit?: unknown}} [page] @returns {RequestPage} */
  completed({ viewer = null, limit = null } = {}) {
    return this.#bounded(["cr.state='captured'"], [], "cr.captured_at, cr.request", limit, "cr.target", viewer);
  }
  /** @param {{viewer?: unknown, limit?: unknown}} [page] @returns {RequestPage} */
  leads({ viewer = null, limit = null } = {}) {
    return this.#bounded(["cr.state='captured'", "cr.lead_inquiry IS NOT NULL", "cr.lead_inquiry <> ''"], [],
                         "cr.captured_at, cr.request", limit, "cr.lead_inquiry", viewer);
  }
  /** @param {{viewer?: unknown, limit?: unknown}} [page] @returns {RequestPage} */
  rendersHeld({ viewer = null, limit = null } = {}) {
    return this.#bounded(["cr.render = 1", "(cr.state = 'expired' OR (cr.state = 'requested' AND cr.code IS NOT NULL))"], [],
                         "cr.updated, cr.request", limit, "cr.target", viewer);
  }

  /** R43 (N169): one request by id, as R24 answers a row (with R25's `render_deferral`), when its target is one the
   *  viewer can see; null for a blank id, an unknown one or an unseen one alike. One read by key; writes nothing; never
   *  throws. */
  /** @param {unknown} [a] `{request, viewer}` @returns {RequestView | null} */
  requestById(a = {}) {
    try {
      /** @type {Args} */
      const given = isArgs(a) ? a : {};
      const { request = null, viewer = null } = given;
      const id = text(request).trim();
      if (!id) return null;
      const seen = CaptureRequests.#rowGate("cr.target", viewer);
      const r = this.#request(`SELECT cr.* FROM capture_requests cr WHERE cr.request = ? AND (${seen.sql}) LIMIT 1`,
                          id, ...seen.args);
      return r ? CaptureRequests.project(r) : null;
    } catch { return null; }
  }

  /** R28: a request's target and lead inquiry, either absent when not set, or null for an unknown id
   *  (observation-log's `sweep` authority resolution, R13 of observation-log). */
  /** @param {unknown} request @returns {{target?: string, lead_inquiry?: string} | null} */
  bundlesOf(request) {
    const r = request ? this.#request(`SELECT target, lead_inquiry FROM capture_requests WHERE request = ? LIMIT 1`, String(request)) : null;
    if (!r) return null;
    /** @type {{target?: string, lead_inquiry?: string}} */
    const named = {};
    if (r.target) named.target = r.target;
    if (r.lead_inquiry) named.lead_inquiry = r.lead_inquiry;
    return named;
  }

  /** R29, D-583: a run's outstanding requests (`requested` or `draining`, not past `expires`) and its completions not
   *  yet told to it (`captured`, `refused` and `expired` with `run_woken_at` null), each bounded by 25 and saying when
   *  it was cut. A run's wait is bounded by its requests' own expiry. */
  /** @param {{run?: string | null, now?: unknown}} [args] @returns {RunWaits} */
  waits({ run, now = null } = {}) {
    const iso = stampInstant("second", typeof now === "number" && Number.isFinite(now) ? now : this.#nowMs());
    const n = CAPTURE_REQUEST_WAIT_BATCH;
    const out = this.#requests(
      `SELECT * FROM capture_requests WHERE run = ? AND state IN ('requested','draining') AND expires > ?
        ORDER BY requested_at, request LIMIT ?`, String(run ?? ""), iso, n + 1);
    const done = this.#requests(
      `SELECT * FROM capture_requests WHERE run = ? AND state IN ('captured','refused','expired') AND run_woken_at IS NULL
        ORDER BY updated, request LIMIT ?`, String(run ?? ""), n + 1);
    return { run: run ?? null, outstanding: out.slice(0, n).map(CaptureRequests.project), outstanding_truncated: out.length > n,
             completions: done.slice(0, n).map(CaptureRequests.project), completions_truncated: done.length > n };
  }

  /** R29: stamps `run_woken_at` on each named completion of a run not yet woken; answers how many were stamped. */
  /** @param {{requests?: unknown, at?: string | null}} [args] @returns {{marked: number, at: string}} */
  markWoken({ requests = [], at = null } = {}) {
    const iso = at || stampInstant("second", this.#nowMs());
    let marked = 0;
    /** @type {readonly unknown[]} */
    const named = isList(requests) ? requests : [];
    for (const id of named) {
      /* R56: a member's request has no run to wake, so it is never stamped as one's completion. */
      const r = this.#request(`SELECT request FROM capture_requests WHERE request = ? AND run_woken_at IS NULL AND run IS NOT NULL
                             AND state IN ('captured','refused','expired')`, String(id));
      if (!r) continue;
      this.#sql.exec(`UPDATE capture_requests SET run_woken_at = ? WHERE request = ?`, iso, r.request);
      marked++;
    }
    return { marked, at: iso };
  }

  /** ai-runs R41 (K182): the wait source this module registers with ai-runs, over R29's rows. All synchronous.
   *  `holds` answers running runs with outstanding, unexpired requests and how many; `woken` running runs with
   *  completions (`captured`, `refused`, `expired`: D-583) not yet told to them; `completions` one run's; `markWoken`
   *  stamps them. Nothing is held while unattended capture is not configured, because nothing will complete. Whether a
   *  run is running is ai-runs' own answer (`runFor`, read with a machine viewer). */
  /** @returns {WaitSource} */
  waitSource() {
    /* N188 (1): each walk reads in keyset pages of the answer's bound, and at most `CAPTURE_REQUEST_READ_MAX` rows in
       all, so a table of finished runs' leftovers never makes one call unbounded. */
    /** @param {string} q @param {unknown[]} args @param {(r: Columns) => CrValue | undefined} keyOf
     *  @param {(r: Columns) => boolean} take */
    const walk = (q, args, keyOf, take) => {
      /** @type {CrValue | undefined} */
      let after = "";
      let scanned = 0;
      for (;;) {
        const page = this.#rows(q, ...args, after, CAPTURE_REQUEST_WAIT_BATCH);
        for (const r of page) { if (take(r) === false) return; }
        scanned += page.length;
        if (page.length < CAPTURE_REQUEST_WAIT_BATCH || scanned >= CAPTURE_REQUEST_READ_MAX) return;
        const last = page[page.length - 1];
        if (!last) throw new TypeError(`Cannot read properties of ${last} (reading 'run')`);
        after = keyOf(last);
      }
    };
    /** @param {CrValue | undefined} run */
    const running = (run) => {
      try { const r = this.#deps.runs?.runFor(String(run), "class:daemon"); return !!r && r.status === "running"; }
      catch { return false; }
    };
    /** @param {unknown} limit */
    const bound = (limit) => clamp(limit, CAPTURE_REQUEST_WAIT_BATCH, CAPTURE_REQUEST_READ_MAX);
    return {
      tickMs: () => this.drainIntervalMs(),
      holds: (iso, limit) => {
        if (!this.configured()) return [];
        /** @type {Array<{run: string, outstanding: number}>} */
        const out = [];
        const n = bound(limit);
        walk(`SELECT run, count(*) AS outstanding FROM capture_requests
               WHERE state IN ('requested','draining') AND expires > ? AND run > ? GROUP BY run ORDER BY run LIMIT ?`,
             [String(iso)], (r) => r.run, (r) => {
               if (running(r.run)) out.push({ run: String(r.run), outstanding: Number(r.outstanding) });
               return out.length < n;
             });
        return out;
      },
      woken: (limit) => {
        /** @type {string[]} */
        const out = [];
        const n = bound(limit);
        walk(`SELECT DISTINCT run FROM capture_requests
               WHERE state IN ('captured','refused','expired') AND run_woken_at IS NULL AND run > ? ORDER BY run LIMIT ?`,
             [], (r) => r.run, (r) => {
               if (running(r.run)) out.push(String(r.run));
               return out.length < n;
             });
        return out;
      },
      completions: (run, limit) => this.#requests(
        `SELECT request, state FROM capture_requests
          WHERE run = ? AND state IN ('captured','refused','expired') AND run_woken_at IS NULL
          ORDER BY updated, request LIMIT ?`, String(run ?? ""), bound(limit)).map((r) => ({ request: r.request, state: r.state })),
      markWoken: (requests, iso) => this.markWoken({ requests, at: iso }).marked,
    };
  }

  /** R48 (N587; DEC-141, K1618, K1645): `capture`'s `captured-for` reader (capture R83), registered at creation. For
   *  `{document, captures, viewer}` it answers, synchronously, the questions the document was captured for: from the
   *  requests whose filed capture (`capture_sha`, R15, R39) is one of `captures`, one entry per (`target`,
   *  `principal_plane`): `question` the target, `asker` the plane principal (the member who asked, never the Claude
   *  principal), `visible` by R23's sight, `title` the target's title when visible, `title` and `asker` null when not,
   *  and `waiting` whether the target inquiry is open (`open`, or its alias `surfaced`: inquiry R1), whatever the viewer
   *  sees, because capture records every waiting question with a set-aside (its R79). A document no request was filed
   *  into answers `questions: []`; `lead_inquiry` is not a question the document was captured for. (T50; N1117, K3627;
   *  capture R83, R94) `asks`, `[{question, asker}]` (the asks `acquire`'s `for` recorded for those captures), adds one
   *  entry for each of its pairs, by the same sight, title, `asker` and `waiting` rules; a pair that is both a request's
   *  and an ask's is answered once, and an ask that names no question is skipped. It writes nothing, and a failure inside
   *  it answers nothing (null), never a partial list. */
  /** @param {CapturedForArgs} [a] @returns {CapturedFor | null} */
  capturedFor(a = {}) {
    try {
      /** @type {CapturedForArgs} */
      const given = isArgs(a) ? a : {};
      const { captures = [], viewer = null, asks = [] } = given;
      /** @type {readonly unknown[]} */
      const listed = isList(captures) ? captures : [];
      /** @type {string[]} */
      const named = [];
      for (const x of listed) if (typeof x === "string" && x) named.push(x);
      const shas = [...new Set(named)];
      const pairs = new Map(/** @type {Array<[string, {target: string, principal_plane: string | null}]>} */ ([]));
      for (let i = 0; i < shas.length; i += CAPTURED_FOR_CHUNK) {
        const part = shas.slice(i, i + CAPTURED_FOR_CHUNK);
        /* Its own table's rows, each naming a target (R2, R16). */
        const found = /** @type {Array<{target: string, principal_plane: string}>} */ (/** @type {unknown} */ (this.#rows(
          `SELECT DISTINCT target, principal_plane FROM capture_requests
            WHERE state='captured' AND target IS NOT NULL AND capture_sha IN (${part.map(() => "?").join(",")})`, ...part)));
        for (const r of found) {
          const key = JSON.stringify([r.target, r.principal_plane]);
          if (!pairs.has(key)) pairs.set(key, r);
        }
      }
      /** @type {readonly unknown[]} */
      const asked = isList(asks) ? asks : [];
      for (const k of asked) {
        if (!k || typeof k !== "object") continue;
        const question = "question" in k ? k.question : undefined;
        if (typeof question !== "string" || !question) continue;
        const askerGiven = "asker" in k ? k.asker : undefined;
        const asker = typeof askerGiven === "string" && askerGiven ? askerGiven : null;
        const key = JSON.stringify([question, asker]);
        if (!pairs.has(key)) pairs.set(key, { target: question, principal_plane: asker });
      }
      const seen = CaptureRequests.#gate("q.bundle_id", viewer);
      /** @type {CapturedForQuestion[]} */
      const questions = [];
      for (const r of [...pairs.values()].sort((x, y) => (x.target < y.target ? -1 : x.target > y.target ? 1
                                                         : String(x.principal_plane) < String(y.principal_plane) ? -1 : 1))) {
        const b = this.#one(`SELECT q.title, q.current_state, (${seen.sql}) AS seen FROM bundles q WHERE q.bundle_id = ?`,
                            ...seen.args, r.target);
        const visible = !!b && !!b.seen;
        questions.push({ question: r.target, asker: visible ? (r.principal_plane || null) : null,
                         title: visible ? (b.title ?? null) : null, visible,
                         waiting: !!b && typeof b.current_state === "string" && OPEN_INQUIRY_STATES.includes(b.current_state) });
      }
      return { questions };
    } catch { return null; }
  }

  /** R35: the census figure this module reports through record-core's `registerCounts` (its R63), for `op=stats` and
   *  purge's proof. PL-4 / IS-4: the outbound work list is the only figure in the store that says how much traffic this
   *  instance is about to send to somebody else's server, and a purge that reported scope ALL while it stood would leave
   *  a leftover visible from OUTSIDE the instance. A COUNT AND NOTHING ELSE. `hid` (the bundles the caller may not see,
   *  `{sql, args}`, or null for a direct internal call) drops the rows whose lead names one, as the store's counter
   *  did; `COALESCE`, because a NULL lead names no bundle and `NULL NOT IN (…)` would drop the row. */
  /** @param {Hid | null} [hid] @returns {{captureRequests: number}} */
  counts(hid = null) {
    const hidden = hid !== null && typeof hid === "object" && typeof hid.sql === "string";
    /** @type {readonly unknown[]} */
    const args = hidden && Array.isArray(hid.args) ? hid.args : [];
    return { captureRequests: Number(countOf(this.#one(
      `SELECT count(*) AS c FROM capture_requests${hidden ? ` WHERE COALESCE(lead_inquiry, '') NOT IN ${hid.sql}` : ""}`,
      ...args))) || 0 };
  }

  /* ==================================================================== *
   * R41–R42 — RETRY WITH WHAT A MEMBER SUPPLIED.
   * ==================================================================== */

  /** R42 (op=capturerequestretry): a `refused` request whose reason is the source's (R40), under a target the viewer
   *  can see, returns to `requested` with `attempts`, its last code and reason kept and `expires` now + 24 h; the drain
   *  judges it again under R14, fetching with what R41 holds for its scope. Any other request is refused
   *  C-28.18 and nothing is written. Never throws. */
  /** @param {unknown} [a] `{request}` @param {{viewer?: unknown, caller?: unknown}} [stamps]
   *  @returns {ReturnOfRetry} */
  captureRequestRetry(a = {}, { viewer = null } = {}) {
    /** @type {Args} */
    const args = isArgs(a) ? a : {};
    const request = text(args.request).trim();
    /* DEC-49 REGION is-capture-request-retry */
    const row = request ? this.#request(`SELECT * FROM capture_requests WHERE request=?`, request) : null;
    if (!row || row.state !== "refused" || row.source_reason === null || !SOURCE_REASONS.includes(row.source_reason)
        || !this.#rowSeen(row, viewer)) {
      const c = CAPTURE_REQUEST_CHECKS.CAPTURE_REQUEST_NOT_RETRYABLE;
      return { ok: false, reason: "CAPTURE_REQUEST_NOT_RETRYABLE", code: "CAPTURE_REQUEST_NOT_RETRYABLE",
               check: c.check, translation: c.translation, request: request || null,
               detail: "only a request the source itself turned away, under a question you can see, goes back into "
                     + "the queue. Nothing was changed." };
    }
    /* END DEC-49 REGION is-capture-request-retry */
    /* R46: a source that asked a login on a host a member has marked a login-gated platform is not answered with a
       supplied login: the request is the members' own to capture, and nothing is written. Asked only after the gate
       above, so an unseen request still answers alike. */
    if (row.source_reason === "login" && this.#platformMarked(row.host))
      return memberCaptureOnly({ request, site_kind: PLATFORM_KIND,
               detail: `${row.host} is marked a login-gated platform, so this request is not retried with a login. `
                     + `${MEMBER_ROUTE} Nothing was changed.` });
    const nowMs = this.#nowMs();
    const now = stampInstant("second", nowMs);
    const expires = stampInstant("second", nowMs + CAPTURE_REQUEST_TTL_MS);
    this.#sql.exec(`UPDATE capture_requests SET state='requested', expires=?, updated=? WHERE request=? AND state='refused'`,
                   expires, now, request);
    return { ok: true, request, state: "requested", attempts: row.attempts, code: row.code,
             source_reason: row.source_reason, expires,
             detail: "back in the queue. The drain judges it again and fetches with what a member supplied for this "
                   + "request's scope, if anything." };
  }

  /* ==================================================================== *
   * R51–R53 — RECORDS REQUESTS FOR A POLICY KNOWN ONLY BY CITATION (T35; N646, POLICIES L2 PO3; K1724, K1740).
   *
   * The group's own record that it asked a policy's issuer for its text, and of the answer, each a member's act. A row
   * here carries no address, is never drained and fetches nothing; nothing here sends it to anyone (`actions`' records
   * request may name its id). The request and its answer are the search a "not found" entry holds.
   * ==================================================================== */

  /** `standards`' instance (K61): the read of a standard's sight, issuer, `held` and citation (its R5). */
  /** @returns {Standards | undefined} */
  #standards() {
    const s = this.#deps.standards;
    return typeof s === "function" ? s() : s;
  }

  /** R5 of standards as this viewer reads it: `{ok: true, …}` or its refusal (NO_SUCH_STANDARD for an absent or unseen
   *  one alike, standards R17, relayed whole), never a throw. */
  /** @param {string} id @param {unknown} viewer */
  #standardFor(id, viewer) {
    try {
      const standards = this.#standards();
      if (!standards) throw new TypeError(`Cannot read properties of ${standards} (reading 'standardRead')`);
      const a = standards.standardRead({ id, viewer });
      return a && typeof a === "object" ? a : null;
    } catch { return null; }
  }

  /** @param {RecordsRow} r @returns {RecordsEntry} */
  static #recordsEntry(r) {
    /* Its own stored JSON, written by `recordsRequestOpen` (R2, R16). */
    /** @param {string} t @returns {JsonValue} */
    const parse = (t) => { try { return /** @type {JsonValue} */ (JSON.parse(t)); } catch { return null; } };
    return { request: r.request, standard: r.standard, citation: parse(r.citation), addressee: parse(r.addressee),
             opened_by: r.opened_by, opened_at: r.opened_at, state: r.state, answer: r.answer ?? null,
             answer_capture: r.answer_capture ?? null, answer_note: r.answer_note ?? null,
             answered_by: r.answered_by ?? null, answered_at: r.answered_at ?? null };
  }

  /** R51 (op=recordsrequestopen): a member opens the group's records request for a standard held `cited`. Refusals in
   *  order, each writing nothing: a machine or empty `by`; a standard absent or unseen (standards' own answer); one not
   *  held `cited`. An `open` request for the standard answers with `already: true`. Never throws. */
  /** @param {unknown} [a] `{standard, by}` @param {{viewer?: unknown}} [stamps]
   *  @returns {ReturnOfOpen} */
  recordsRequestOpen(a = {}, { viewer = null } = {}) {
    try {
      /** @type {Args} */
      const args = isArgs(a) ? a : {};
      const by = runPrincipalOf(args.by);
      if (!by.startsWith("member:"))
        return recordsRefusal("machine", "a records request is opened by a member's own act. Nothing was written.");
      const standard = text(args.standard).trim();
      const st = this.#standardFor(standard, viewer);
      if (!st || st.ok !== true) return st && st.ok === false ? st : this.#standardsUnreadable(standard);
      if (st.held !== "cited")
        return recordsRefusal("not-cited", `${standard.slice(0, 80)} is held '${String(st.held ?? "text")}', not 'cited': `
          + `a records request is opened for a policy known only by a citation. Nothing was written.`,
          { standard, held: st.held ?? "text" });
      const standing = this.#recordsRow(`SELECT * FROM records_requests WHERE standard=? AND state='open' ORDER BY opened_at LIMIT 1`,
                                 standard);
      if (standing) return { ok: true, already: true, ...CaptureRequests.#recordsEntry(standing) };
      const nowMs = this.#nowMs();
      const at = stampInstant("second", nowMs);
      /** @type {string | null} */
      let request = null;
      for (let i = 0; i < 8 && !request; i++) {
        const id = `RR-${at.replace(/[-:TZ]/g, "")}-${randomHex(6)}`;
        if (!this.#one(`SELECT 1 AS x FROM records_requests WHERE request=?`, id)) request = id;
      }
      const citation = { cite: st.cite ?? null, cited_by: st.cited_by ?? null };
      const addressee = st.owner && typeof st.owner === "object" ? st.owner : { issuer: st.issuer ?? null };
      this.#sql.exec(`INSERT INTO records_requests (request, standard, citation, addressee, opened_by, opened_at, state)
                      VALUES (?, ?, ?, ?, ?, ?, 'open')`,
                     request, standard, JSON.stringify(citation), JSON.stringify(addressee), by, at);
      return { ok: true, already: false,
               ...CaptureRequests.#recordsEntry(written(this.#recordsRow(`SELECT * FROM records_requests WHERE request=?`, request))) };
    } catch {
      return recordsRefusal("unknown-request", "the records request could not be opened, and the reason was not "
        + "recorded. Nothing was written.", { request: null });
    }
  }

  /** standards' answer for a standard it did not answer at all (no instance reachable): as absent, through its R17's
   *  shape, so this module mints nothing of its own for that condition. */
  /** @param {string} standard @returns {StandardRefusal} */
  #standardsUnreadable(standard) {
    return { ok: false, reason: "NO_SUCH_STANDARD", code: "NO_SUCH_STANDARD", check: null, translation: null,
             standard: standard || null, detail: "no standard answers to that id here." };
  }

  /** R52 (op=recordsrequestanswer): a member records the issuer's answer, once. Refusals in order, each writing
   *  nothing: a machine `by`; no request the viewer can see; one already answered; an answer outside the four; a
   *  `produced` naming no capture the viewer may see; a `withheld` with no ground. Moves the row to `answered` and
   *  changes nothing else. Never throws. */
  /** @param {unknown} [a] `{request, answer, capture, note, by}` @param {{viewer?: unknown}} [stamps]
   *  @returns {ReturnOfAnswer} */
  recordsRequestAnswer(a = {}, { viewer = null } = {}) {
    try {
      /** @type {Args} */
      const args = isArgs(a) ? a : {};
      const by = runPrincipalOf(args.by);
      const request = text(args.request).trim();
      if (!by.startsWith("member:"))
        return recordsRefusal("machine", "the answer to a records request is recorded by a member's own act. Nothing "
          + "was written.");
      const row = request ? this.#recordsRow(`SELECT * FROM records_requests WHERE request=?`, request) : null;
      if (!row || !this.#standardSeen(row.standard, viewer))
        return recordsRefusal("unknown-request", "no records request you can see answers to that id. Nothing was "
          + "written.", { request: request || null });
      if (row.state === "answered")
        return recordsRefusal("answered", `${request} already holds its answer (${row.answer}), and an answer is never `
          + `replaced. Nothing was written.`, { request });
      const answer = typeof args.answer === "string" ? args.answer.trim() : args.answer;
      if (!(typeof answer === "string" && RECORDS_ANSWERS.includes(answer)))
        return recordsRefusal("unknown-answer", localize("capture-requests.index.answer_shown_is_not_one", "answer={shown} is not one of {RECORDS_ANSWERS}. Nothing was written.", { shown: String(shown(args.answer)), RECORDS_ANSWERS: String(RECORDS_ANSWERS.join(", ")) }), { request });
      const capture = answer === "produced" ? text(args.capture).trim() : "";
      if (answer === "produced" && !(/^[0-9a-f]{64}$/.test(capture) && this.#captureHeld(capture, viewer)))
        return recordsRefusal("no-capture", `an answer of 'produced' names the capture of what the issuer produced, one `
          + `the record holds and you can see; ${capture ? `${capture.slice(0, 64)} is not` : "none was named"}. Nothing `
          + `was written.`, { request });
      const note = answer === "withheld" && typeof args.note === "string" ? args.note.trim() : "";
      if (answer === "withheld" && (!note || note.length > RECORDS_GROUND_MAX))
        return recordsRefusal("no-ground", `an answer of 'withheld' records the issuer's stated ground in at most `
          + `${RECORDS_GROUND_MAX} characters; ${note ? `this one is ${note.length}` : "none was given"}. Nothing was `
          + `written.`, { request });
      const at = stampInstant("second", this.#nowMs());
      this.#sql.exec(`UPDATE records_requests SET state='answered', answer=?, answer_capture=?, answer_note=?, answered_by=?,
                        answered_at=? WHERE request=? AND state='open'`,
                     answer, capture || null, note || null, by, at, request);
      return { ok: true, ...CaptureRequests.#recordsEntry(written(this.#recordsRow(`SELECT * FROM records_requests WHERE request=?`, request))) };
    } catch {
      return recordsRefusal("unknown-request", localize("capture-requests.index.the_answer_could_not_be", "the answer could not be recorded, and the reason was not recorded. Nothing was written."), { request: null });
    }
  }

  /** Whether the record holds the capture `sha` (a receipt or a register entry) and the viewer may see it. */
  /** @param {string} sha @param {unknown} viewer @returns {boolean} */
  #captureHeld(sha, viewer) {
    /** @param {string} q */
    const held = (q) => { try { return !!this.#one(q, sha); } catch { return false; } };
    return (held(`SELECT 1 AS x FROM captured_locators WHERE capture_sha = ? LIMIT 1`)
            || held(`SELECT 1 AS x FROM register WHERE capture_sha = ? LIMIT 1`))
      && viewerPredicate(viewer).scope !== "DENY" && this.#captureSeen(sha, viewer);
  }

  /** R53: whether `viewer` may read the standard (standards' own sight, which keeps a policy from confidential material
   *  at that material's sight, K1740). */
  /** @param {string} standard @param {unknown} viewer @returns {boolean} */
  #standardSeen(standard, viewer) {
    const st = this.#standardFor(standard, viewer);
    return !!st && st.ok === true;
  }

  /** R53 (op=recordsrequests): the records requests whose standard the viewer may read, filtered by `standard` and
   *  `state`, in id order after `after`; `limit` 200 by default, clamped 1…1,000, with `truncated` and `next`. An unseen
   *  row is absent and counted nowhere. Writes nothing; never throws. */
  /** @param {{standard?: unknown, state?: unknown, after?: unknown, limit?: unknown, viewer?: unknown}} [filters]
   *  @returns {{count: number, limit: number, truncated: boolean, next: string | null, requests: RecordsEntry[]}} */
  recordsRequests({ standard = null, state = null, after = null, limit = null, viewer = null } = {}) {
    const cap = clamp(limit, CAPTURE_REQUEST_READ_LIMIT, CAPTURE_REQUEST_READ_MAX);
    try {
      if (viewerPredicate(viewer).scope === "DENY") return { count: 0, limit: cap, truncated: false, next: null, requests: [] };
      const where = ["request > ?"], base = [text(after)];
      if (standard) { where.push("standard = ?"); base.push(text(standard)); }
      if (state) { where.push("state = ?"); base.push(text(state)); }
      /** @type {RecordsRow[]} */
      const out = [];
      const seen = new Map(/** @type {Array<[string, boolean]>} */ ([]));
      let cursor = text(after), more = true;
      while (out.length <= cap && more) {
        const page = this.#recordsRows(`SELECT * FROM records_requests WHERE ${where.join(" AND ")} ORDER BY request LIMIT ?`,
                                cursor, ...base.slice(1), CAPTURE_REQUEST_READ_LIMIT);
        more = page.length === CAPTURE_REQUEST_READ_LIMIT;
        for (const r of page) {
          cursor = r.request;
          if (!seen.has(r.standard)) seen.set(r.standard, this.#standardSeen(r.standard, viewer));
          if (seen.get(r.standard)) out.push(r);
          if (out.length > cap) break;
        }
      }
      const rows = out.slice(0, cap);
      const truncated = out.length > cap;
      const last = rows[rows.length - 1];
      if (truncated && !last) throw new TypeError(`Cannot read properties of ${last} (reading 'request')`);
      return { count: rows.length, limit: cap, truncated, next: truncated && last ? last.request : null,
               requests: rows.map(CaptureRequests.#recordsEntry) };
    } catch { return { count: 0, limit: cap, truncated: false, next: null, requests: [] }; }
  }

  /** R53: one records request by id when its standard is one the viewer may read; null for a blank, unknown or unseen
   *  id alike. Writes nothing; never throws. */
  /** @param {unknown} [a] `{request, viewer}` @returns {RecordsEntry | null} */
  recordsRequestById(a = {}) {
    try {
      /** @type {Args} */
      const given = isArgs(a) ? a : {};
      const { request = null, viewer = null } = given;
      const id = text(request).trim();
      if (!id) return null;
      const r = this.#recordsRow(`SELECT * FROM records_requests WHERE request=?`, id);
      return r && this.#standardSeen(r.standard, viewer) ? CaptureRequests.#recordsEntry(r) : null;
    } catch { return null; }
  }

  /* ==================================================================== *
   * R46 — THE HOSTS A MEMBER HAS MARKED A LOGIN-GATED PLATFORM (R41's scope record, kind `platform`).
   * ==================================================================== */

  /** R46: whether a standing mark names `host` (exact, lower-cased). A read that fails answers true: a host this
   *  module cannot say is unmarked is not signed in to. Never throws. */
  /** @param {unknown} host @returns {boolean} */
  #platformMarked(host) {
    try {
      const h = String(host || "").toLowerCase();
      return !!this.#one(`SELECT 1 AS x FROM capture_request_platforms WHERE host=? AND withdrawn_at IS NULL LIMIT 1`, h);
    } catch { return true; }
  }

  /** The person a mark is made or withdrawn by: a member's viewer stamp (`member:<id>`) or the administrator (`admin`,
   *  or the admin class), never a machine class; else null. */
  /** @param {unknown} viewer @returns {string | null} */
  static #marker(viewer) {
    const gate = viewerPredicate(viewer);
    if (gate.scope === "DENY") return null;
    if (gate.member) return gate.member;
    return viewer === "admin" || viewer === "class:admin" ? "admin" : null;
  }

  /** @param {string} detail @param {{host?: null}} [extra] @returns {MarkRefusal} */
  #platformRefused(detail, extra = {}) {
    /* DEC-49 REGION is-capture-platform-mark */
    const row = CAPTURE_REQUEST_CHECKS.CAPTURE_PLATFORM_MARK_REFUSED;
    return { ok: false, reason: "CAPTURE_PLATFORM_MARK_REFUSED", code: "CAPTURE_PLATFORM_MARK_REFUSED", check: row.check,
             translation: row.translation, detail, ...extra };
    /* END DEC-49 REGION is-capture-platform-mark */
  }

  /** R46: a member marks `host` a login-gated platform, for every request (group-wide; no secret is held). A host
   *  already marked answers its standing mark with `already: true` and writes nothing. Refused
   *  CAPTURE_PLATFORM_MARK_REFUSED for a viewer who is not a member or the administrator, or a host that is not a bare
   *  host name. Never throws. */
  /** @param {unknown} [a] `{host}` @param {{viewer?: unknown}} [stamps]
   *  @returns {ReturnOfMark} */
  markPlatform(a = {}, { viewer = null } = {}) {
    try {
      /** @type {Args} */
      const args = isArgs(a) ? a : {};
      const by = CaptureRequests.#marker(viewer);
      if (!by) return this.#platformRefused("only a member, or the administrator, marks a host a platform. Nothing was written.");
      const host = platformHost(args.host);
      if (!host)
        return this.#platformRefused(`'${text(args.host).slice(0, 80) || "(none)"}' is not a host name (no scheme, path, port `
                                     + "or user part). Nothing was written.", { host: null });
      const standing = this.#platformRow(`SELECT * FROM capture_request_platforms WHERE host=? AND withdrawn_at IS NULL LIMIT 1`, host);
      if (standing) return { ok: true, already: true, mark: CaptureRequests.#markEntry(standing) };
      const nowMs = this.#nowMs();
      const at = stampInstant("second", nowMs);
      /** @type {string | null} */
      let mark = null;
      for (let i = 0; i < 8 && !mark; i++) {
        const id = `PLM-${at.replace(/[-:TZ]/g, "")}-${randomHex(6)}`;
        if (!this.#one(`SELECT 1 AS x FROM capture_request_platforms WHERE mark=?`, id)) mark = id;
      }
      this.#sql.exec(`INSERT INTO capture_request_platforms (mark, host, kind, scope, marked_by, marked_at)
                      VALUES (?, ?, ?, 'group', ?, ?)`, mark, host, PLATFORM_KIND, by, at);
      return { ok: true, already: false,
               mark: CaptureRequests.#markEntry(markRead(this.#platformRow(`SELECT * FROM capture_request_platforms WHERE mark=?`, mark))) };
    } catch {
      return this.#platformRefused("the mark could not be written, and the reason was not recorded. Nothing was written.");
    }
  }

  /** R46: withdraws the standing mark on `host`; the row stays with who withdrew it and when. A host with no standing
   *  mark answers `already: true` and writes nothing. Refused as `markPlatform` refuses. Never throws. */
  /** @param {unknown} [a] `{host}` @param {{viewer?: unknown}} [stamps]
   *  @returns {ReturnOfUnmark} */
  unmarkPlatform(a = {}, { viewer = null } = {}) {
    try {
      /** @type {Args} */
      const args = isArgs(a) ? a : {};
      const by = CaptureRequests.#marker(viewer);
      if (!by) return this.#platformRefused("only a member, or the administrator, withdraws a platform mark. Nothing was written.");
      const host = platformHost(args.host);
      if (!host)
        return this.#platformRefused(`'${text(args.host).slice(0, 80) || "(none)"}' is not a host name (no scheme, path, port `
                                     + "or user part). Nothing was written.", { host: null });
      const standing = this.#platformRow(`SELECT * FROM capture_request_platforms WHERE host=? AND withdrawn_at IS NULL LIMIT 1`, host);
      if (!standing) return { ok: true, already: true, host };
      const at = stampInstant("second", this.#nowMs());
      this.#sql.exec(`UPDATE capture_request_platforms SET withdrawn_at=?, withdrawn_by=? WHERE mark=?`, at, by, standing.mark);
      return { ok: true, already: false,
               mark: CaptureRequests.#markEntry(markRead(this.#platformRow(`SELECT * FROM capture_request_platforms WHERE mark=?`, standing.mark))) };
    } catch {
      return this.#platformRefused("the withdrawal could not be written, and the reason was not recorded. Nothing was written.");
    }
  }

  /** R46: the marks, standing and withdrawn, oldest first, for any recognised viewer (they are group-wide and hold no
   *  secret); an absent or unrecognised stamp sees none. Bounded as R23. Never throws. */
  /** @param {{viewer?: unknown, limit?: unknown}} [page]
   *  @returns {{count: number, limit: number, truncated: boolean, marks: MarkEntry[]}} */
  platformHosts({ viewer = null, limit = null } = {}) {
    const cap = clamp(limit, CAPTURE_REQUEST_READ_LIMIT, CAPTURE_REQUEST_READ_MAX);
    try {
      if (viewerPredicate(viewer).scope === "DENY") return { count: 0, limit: cap, truncated: false, marks: [] };
      const found = this.#platformRows(`SELECT * FROM capture_request_platforms ORDER BY marked_at, rowid LIMIT ?`, cap + 1);
      const marks = found.slice(0, cap).map(CaptureRequests.#markEntry);
      return { count: marks.length, limit: cap, truncated: found.length > cap, marks };
    } catch { return { count: 0, limit: cap, truncated: false, marks: [] }; }
  }

  /** @param {PlatformRow} r @returns {MarkEntry} */
  static #markEntry(r) {
    return { mark: r.mark, host: r.host, kind: r.kind, scope: r.scope, marked_by: r.marked_by, marked_at: r.marked_at,
             withdrawn_at: r.withdrawn_at ?? null, withdrawn_by: r.withdrawn_by ?? null };
  }
}

/** R48: the states in which an inquiry is open (inquiry R1: `open` and its alias `surfaced`), and how many capture
 *  digests one read binds. */
const OPEN_INQUIRY_STATES = Object.freeze(["open", "surfaced"]);
const CAPTURED_FOR_CHUNK = 100;

/** R45: a sweep's full name, `"<bundle>#<id>"` (link-sweep R1: the id `^[a-z0-9][a-z0-9-]{0,39}$`). */
const SWEEP_NAME = /^[^\s#]{1,200}#[a-z0-9][a-z0-9-]{0,39}$/;
/** R45: what the scope check's `reason` says, in the refusal's words. */
/** @type {Readonly<{[reason: string]: string}>} */
const SWEEP_REFUSALS = Object.freeze({
  unknown: localize("capture-requests.index.is_not_a_sweep_your_team", "is not a sweep your team's Civicsmith holds"), unratified: "is not ratified", held: "is held",
  "out-of-scope": "does not reach this address",
});

/** R45: the members of the scope check's answer this module reads. @typedef {{ok?: unknown, scope?: unknown, reason?: unknown, detail?: unknown}} SweepVerdict */
/** @param {object} v the scope check's answer @returns {SweepVerdict} */
const sweepVerdictOf = (v) => ({ ok: "ok" in v ? v.ok : undefined, scope: "scope" in v ? v.scope : undefined,
                                 reason: "reason" in v ? v.reason : undefined, detail: "detail" in v ? v.detail : undefined });

/** R45: the one site of CAPTURE_SWEEP_OUT_OF_SCOPE (C-28.19), terminal; the drain's conduct and its fire both answer
 *  through it. */
/** @param {string} detail
 *  @returns {{ok: false, terminal: true, code: "CAPTURE_SWEEP_OUT_OF_SCOPE", check: string, translation: string, detail: string,
 *             governed?: undefined, condition?: undefined}} */
function sweepOutOfScope(detail) {
  /* DEC-49 REGION is-capture-sweep-scope */
  const row = CAPTURE_REQUEST_CHECKS.CAPTURE_SWEEP_OUT_OF_SCOPE;
  return { ok: false, terminal: true, code: "CAPTURE_SWEEP_OUT_OF_SCOPE", check: row.check, translation: row.translation,
           detail: `${detail}. A request filed under a sweep answers to what members ratified for it; nothing was filed `
                 + `under this one` };
  /* END DEC-49 REGION is-capture-sweep-scope */
}

/** R46: the one site of MEMBER_CAPTURE_ONLY (C-28.20), terminal, routing the page to the members (`route: "member"`);
 *  the door, the drain and the retry each answer through it. `extra` rides beside the refusal's fields. */
/** @template {Extra} E @param {E} extra @returns {RowRefusal & {route: string} & E} */
function memberCaptureOnly(extra) {
  /* DEC-49 REGION is-capture-member-only */
  const row = CAPTURE_REQUEST_CHECKS.MEMBER_CAPTURE_ONLY;
  return { ok: false, reason: "MEMBER_CAPTURE_ONLY", code: "MEMBER_CAPTURE_ONLY", check: row.check,
           translation: row.translation, route: "member", ...extra,
           detail: String(extra.detail || MEMBER_ROUTE) };
  /* END DEC-49 REGION is-capture-member-only */
}

/** R49 (T35): the one site of C-28.23 and C-28.24, terminal; the door and the drain's conduct both answer through it.
 *  `extra` rides beside the refusal's fields. */
/** @template {{bound?: number, length?: number, address?: string}} E
 *  @param {"too-long" | "not-held"} kind @param {string} detail @param {E} extra @returns {E & RowRefusal} */
function addressRefusal(kind, detail, extra) {
  /* DEC-49 REGION is-capture-address-held */
  const code = kind === "too-long" ? "CAPTURE_REQUEST_ADDRESS_TOO_LONG" : "CAPTURE_REQUEST_ADDRESS_NOT_HELD";
  const row = CAPTURE_REQUEST_CHECKS[code];
  return { ...extra, ok: false, reason: code, code, check: row.check, translation: row.translation, detail };
  /* END DEC-49 REGION is-capture-address-held */
}

/** R50 (T35): the one site of C-28.25 and C-28.26, the door's refusals of a co-archive choice. */
/** @param {"malformed" | "not-a-members"} kind @param {string} detail @returns {RowRefusal & {co_archive: null}} */
function coArchiveRefusal(kind, detail) {
  /* DEC-49 REGION is-capture-co-archive */
  const code = kind === "malformed" ? "CAPTURE_REQUEST_CO_ARCHIVE_MALFORMED" : "CAPTURE_REQUEST_CO_ARCHIVE_NOT_A_MEMBERS";
  const row = CAPTURE_REQUEST_CHECKS[code];
  return { ok: false, reason: code, code, check: row.check, translation: row.translation, detail, co_archive: null };
  /* END DEC-49 REGION is-capture-co-archive */
}

/** R51, R52 (T35): the one site of C-28.27–C-28.33, the records requests' refusals, each code a literal. */
/** @param {"machine" | "not-cited" | "no-capture" | "no-ground" | "answered" | "unknown-answer" | "unknown-request"} kind
 *  @param {string} detail @param {RecordsExtra} [extra] @returns {RowRefusal & RecordsExtra} */
function recordsRefusal(kind, detail, extra = {}) {
  /* DEC-49 REGION is-records-request */
  const code = kind === "machine" ? "MACHINE_CANNOT_REQUEST_RECORDS"
    : kind === "not-cited" ? "RECORDS_REQUEST_NOT_CITED"
    : kind === "no-capture" ? "RECORDS_ANSWER_NO_CAPTURE"
    : kind === "no-ground" ? "RECORDS_ANSWER_NO_GROUND"
    : kind === "answered" ? "RECORDS_REQUEST_ANSWERED"
    : kind === "unknown-answer" ? "RECORDS_ANSWER_UNKNOWN"
    : "NO_SUCH_RECORDS_REQUEST";
  const row = CAPTURE_REQUEST_CHECKS[code];
  return { ...extra, ok: false, reason: code, code, check: row.check, translation: row.translation, detail };
  /* END DEC-49 REGION is-records-request */
}

/** R50: a stored co-archive choice as every answer gives it: `true`, `false`, or null (the group's setting decides). */
/** @param {unknown} v @returns {boolean | null} */
function coArchiveOf(v) { return v === 1 || v === true ? true : v === 0 || v === false ? false : null; }

/** R49: an address with its scheme and host lower-cased and nothing else touched (no parsing that re-encodes), or null
 *  when it has no `scheme://authority`. A user part or port keeps its case; only the host name is lowered. */
/** @param {unknown} v @returns {string | null} */
function schemeHostLower(v) {
  if (typeof v !== "string") return null;
  const m = /^([A-Za-z][A-Za-z0-9+.-]*):\/\/([^/?#]*)([\s\S]*)$/.exec(v);
  if (!m) return null;
  /* The pattern's three groups always take part in a match, so each is a string. */
  const [, scheme = "", authority = "", rest = ""] = m;
  const at = authority.lastIndexOf("@");
  const user = at === -1 ? "" : authority.slice(0, at + 1);
  const hostPort = at === -1 ? authority : authority.slice(at + 1);
  const hp = /^(\[[^\]]*\]|[^:]*)(.*)$/.exec(hostPort);
  if (!hp) throw new TypeError(`Cannot read properties of ${hp} (reading '1')`);
  const [, hostName = "", port = ""] = hp;
  return `${scheme.toLowerCase()}://${user}${hostName.toLowerCase()}${port}${rest}`;
}

/** A host as a mark names it: a bare host name, lower-cased, no scheme, path, port or user part; else null. */
/** @param {unknown} v @returns {string | null} */
function platformHost(v) {
  const h = typeof v === "string" ? v.trim().toLowerCase() : "";
  return /^(?=.{1,253}$)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/.test(h) ? h : null;
}

/** R38: the deeming actor of a requested capture's sweep origin: the run and both principals (R10), never a token. */
/** @param {Attribution} attribution @returns {string | null} */
function deemingActor(attribution) {
  const a = attribution && attribution.ok ? attribution : null;
  if (a && a.at_the_request_of.member !== undefined) return a.principals.plane;   /* R56: hers, never a run's */
  return a ? word("capture-requests.run_paid", { run: String(a.at_the_request_of.run), plane: String(a.principals.plane), claude: String(a.principals.claude) }) : null;
}

/** The look's authority for a request: the run that asked (the door requires one, so the `sweep` arm is reached only
 *  by a row that names none). */
/** @param {RequestRow} q @returns {{authorityKind: string, authority: string | null, actorClass: string}} */
function lookAuthority(q) {
  return q && q.run
    ? { authorityKind: "run", authority: String(q.run), actorClass: "machine" }
    : { authorityKind: "sweep", authority: q && q.request ? String(q.request) : null, actorClass: "plane" };
}

/**
 * One of this module's tables with its classes (record-core R21, R46).
 * @typedef {{readonly name: string, readonly keys?: readonly string[], readonly clears?: readonly string[],
 *            readonly purge: string, readonly expunge: string, readonly export: string, readonly sight: string,
 *            readonly derive: string, readonly version_chain: boolean}} TableDeclaration
 */
/** R47 (plan T33, Rules (6); record-core R21): this module's tables with their classes, as declared at creation. */
/** @type {readonly TableDeclaration[]} */
export const CAPTURE_REQUESTS_TABLES = Object.freeze([
  Object.freeze({ name: "capture_requests", keys: Object.freeze(["target"]), clears: Object.freeze(["lead_inquiry"]),
                  purge: "clear", expunge: "none", export: "admin-only", sight: "bundle", derive: "stored",
                  version_chain: false }),
  Object.freeze({ name: "capture_request_platforms", purge: "exempt", expunge: "none", export: "admin-only",
                  sight: "group", derive: "stored", version_chain: false }),
  /* R53 (T35): the records requests, record and not scratch, keyed to the standard they name (purged with it), at its
     sight, exported. */
  Object.freeze({ name: "records_requests", keys: Object.freeze(["standard"]), purge: "clear", expunge: "none",
                  export: "yes", sight: "bundle", derive: "stored", version_chain: false }),
]);

/** @type {WeakMap<object, CaptureRequests>} */
const instances = new WeakMap();

/** A host's storage; a storage handed in bare is its own.
 *  @param {CaptureRequestsHost | (CrStorage & {readonly storage?: undefined})} host @returns {CrStorage} */
const storageOf = (host) => (host && host.storage ? host.storage : host);

/** K61: the one capture-requests instance for `host` (the Durable Object's `ctx`, with its `storage`); `deps` are read
 *  on the first call only (see the class). At creation it declares its tables to record-core with their classes (R47),
 *  `capture_requests` keyed to a bundle by `target` with `lead_inquiry` cleared (R35), registers its figure with record-core's counts (R35), and registers R28 as observation-log's `sweep` resolver (its R13, N39).
 *  @param {CaptureRequestsHost} host @param {CaptureRequestsDeps} [deps] @returns {CaptureRequests}
 *  @throws {Error} when record-core refuses its table declaration or its figures (a defect of the wiring) */
export function captureRequestsOf(host, deps = {}) {
  const storage = storageOf(host);
  let c = instances.get(storage);
  if (!c) {
    const env = deps.env || {};
    const record = deps.record || recordOf(host);
    /* `env` is handed to capture and the governor only when a caller supplied it: capture refuses a second, different
       `env` rather than run against either silently (capture R58), and an empty one would differ from the plane's. */
    const withEnv = deps.env ? { env } : {};
    const observations = deps.observations || observationLogOf(host);
    const governor = deps.governor || (deps.env ? governorOf(host, { env }) : governorOf(host, {}));
    /** @type {CaptureArm} */
    const capture = deps.capture || captureOf(host, withEnv);
    /* CAPTURE-SOURCES #2's note: the key rides the first `credentialsOf` call. */
    const credentials = deps.credentials === undefined ? credentialsOf(host, { key: env.CAPTURE_CREDENTIALS_KEY ?? null })
                                                       : deps.credentials;
    /* R38 (N141): the one promotion on this storage, through which a requested capture enters the record. */
    const promotion = deps.promotion || promotionOf(host, { record });
    /* R14 (N295): the member-browser agent is inquiry's R44 answer. Reached when the drain asks, not at creation, so
       the one inquiry on this host is the one the plane built with its own deps. */
    const inquiry = deps.inquiry || { memberUserAgent: (/** @type {unknown} */ id) => inquiryOf(host).memberUserAgent(id) };
    /* R51–R53 (T35): standards' read of a standard (its R5), reached when first asked, so the one standards instance
       on this host is the one the plane built with its own deps. */
    const standards = deps.standards || (() => standardsOf(host, undefined));
    /* R55 (T41-25): `steps`' instance (its R2, R9, R11), the one on this host, built on the record this module uses. */
    const steps = deps.steps === undefined
      ? stepsOf(host, { record, observationLog: observations, promotion }) : deps.steps;
    /** @type {CaptureRequestsDeps} */
    const d = { ...deps, env, record, observations, governor, capture, credentials, promotion, inquiry, standards, steps };
    const made = new CaptureRequests(storage, d);
    c = made;
    instances.set(storage, made);
    /* R47, R35 (plan T33, Rules (6)): both tables declared explicitly through record-core's `declareTable` (its R21).
       `capture_requests` keyed to a bundle by `target` (a bundle's purge deletes its requests), with the sight of the
       inquiry it names, and `lead_inquiry` a pointer a bundle's purge clears where it names the bundle, on rows that stay
       (record-core R46's `clears` form, K775 (4)). R46's platform marks are group-wide and hold no secret; resetting the
       corpus does not lift them (purge-exempt), since a lifted mark would let the daemon sign in to a platform. A
       refused declaration is thrown: a table purge cannot find would outlive the purge that claims it cleared. */
    if (typeof record.declareTable === "function") {
      const declared = record.declareTable(CAPTURE_REQUESTS_MODULE, CAPTURE_REQUESTS_TABLES.map((t) => ({ ...t })));
      if (declared && declared.ok === false)
        throw new Error(`capture-requests: record-core refused its table declaration: ${declared.reason} (${declared.table})`);
    }
    /* R35: the census counts it (record-core R63). A record with no seam (a test's stand-in) is not asked. */
    if (typeof record.registerCounts === "function") {
      const counted = record.registerCounts(CAPTURE_REQUESTS_MODULE, [...CAPTURE_REQUESTS_COUNT_KEYS], (hid) => made.counts(hid));
      if (counted && counted.ok === false)
        throw new Error(`capture-requests: record-core refused its figures: ${counted.reason}`);
    }
    observations.registerAuthority("sweep", (request, viewer) => made.lookSight(request, viewer));
    /* R48 (N587; DEC-141): the seam by which a held document's questions and askers reach `capture`, earlier in the
       order (its R83). A capture with no seam (a test's stand-in) is not asked. */
    if (capture && typeof capture.registerReader === "function")
      capture.registerReader("captured-for", CAPTURE_REQUESTS_MODULE, (a) => made.capturedFor(typeof a === "string" ? {} : a));
    /* R55, steps R11: a step's wait on a capture request is answered by this module's rows. */
    if (steps && typeof steps !== "function" && typeof steps.registerArrivalSource === "function")
      steps.registerArrivalSource(CAPTURE_REQUEST_ARRIVAL_KIND, (id) => made.arrived(id), CAPTURE_REQUESTS_MODULE);
    /* R29, ai-runs R41 (K182): the wake reads this module's rows through the wait source, when ai-runs is given. */
    const aiRuns = deps.aiRuns;
    if (aiRuns && typeof aiRuns.registerWaitSource === "function")
      aiRuns.registerWaitSource(CAPTURE_REQUESTS_MODULE, made.waitSource());
  }
  return c;
}

/* R57, R58 (T51 fix round; K4189, K4202; op-declarations R80): the ops this module's ops map serves that the screens send,
   each declared by its owner. Each row copies its op's existing hand rows (`classes` and `mutating` from op-declarations,
   the ground as `weight` and the NON_ACTS reason as `description` from op-grades), never chosen. `fields.accepts` is
   every body or query field the arm reads except the stamps (`viewer`, and `principal`, the control plane's caller stamp,
   which the rule excludes as it excludes `by` where an arm reads the same stamp under that name);
   `fields.requires` is each field the arm refuses without, as its refusal carries it. */
export const DECLARED_OPS = Object.freeze({
  capturerequest: {
    classes: ["admin", "member", "probe"],
    mutating: true,
    weight: "substrate",
    description: "the investigative session's request for a capture (§4 group 1), keyed by run and address, or (capture-requests R56) a member's own request for later, keyed by her stamp and address: writes a row and fetches nothing — the daemon captures, and DEC-47's conduct is applied at that drain. Not object-directed; the completion reaches a member as a queue CONDITION, not as an act",
    fields: {
      accepts: ["run", "address", "target", "lead_inquiry", "lead", "purpose", "ua_mode", "render", "step", "co_archive",
                "site_kind", "sweep", "capture_sha", "sha256", "bytes", "content", "provenance_chain", "via", "retrieved"],
      requires: ["address"],
    },
  },
  capturerequestretry: {
    classes: ["admin", "member"],
    mutating: true,
    weight: "substrate",
    description: "request-directed: retries a capture request the source refused, keyed by request id; travels with the request in op=capturerequests",
    fields: { accepts: ["request"], requires: ["request"] },
  },
  /* R59 (fix round 10; K5182): a read, so its weight is `read` and its description the read sentence, as a read's hand row
     states it; its query fields are the filters its arm reads, the viewer stamp excluded. */
  capturerequests: {
    classes: ["admin", "member", "probe"],
    mutating: false,
    weight: "read",
    description: localize("capture-requests.index.declared_capturerequests", "read: the capture requests whose target the viewer can see, filtered by run, target and state, oldest first, bounded; writes nothing"),
    fields: { accepts: ["run", "target", "state", "limit"], requires: [] },
  },
});

/** The op handlers the control plane routes to (K3): `capturerequest`, `capturerequestdrain`, `capturerequests`,
 *  `capturerequestretry`. The viewer and the caller's principal come from the QUERY STRING, where the control plane
 *  stamped them, and never from the body. */
/**
 * The op handlers' table, each a function of no arguments answering its method's answer.
 * @typedef {Object} CaptureRequestsOps
 * @property {() => Refusal | CaptureRequestAnswer} capturerequest
 * @property {() => Promise<DrainAnswer>} capturerequestdrain
 * @property {() => RequestPage} capturerequests
 * @property {() => ReturnOfRetry} capturerequestretry
 * @property {() => ReturnOfMark} capturerequestplatformmark
 * @property {() => ReturnOfUnmark} capturerequestplatformunmark
 * @property {() => {count: number, limit: number, truncated: boolean, marks: MarkEntry[]}} capturerequestplatformhosts
 * @property {() => ReturnOfOpen} recordsrequestopen
 * @property {() => ReturnOfAnswer} recordsrequestanswer
 * @property {() => {count: number, limit: number, truncated: boolean, next: string | null, requests: RecordsEntry[]}} recordsrequests
 */
/** @param {CaptureRequests} c @param {OpsUrl} url @param {unknown} body @returns {CaptureRequestsOps} */
export function captureRequestsOps(c, url, body) {
  /** @param {string} k */
  const q = (k) => url.searchParams.get(k);
  /** @type {Args} */
  const b = isArgs(body) ? body : {};
  return {
    capturerequest: () => c.captureRequest(b, { viewer: q("viewer"), caller: q("principal") }),
    /* R12, R20: the tick's clock is this module's, never a body's (as R6's door reads no `at`): a caller stating one
       could release every waiting request at once. Only an in-process caller (the scheduler, a test) states `now`. */
    capturerequestdrain: () => c.drain({ limit: b.limit ?? null, actor: b.actor || "consumer" }),
    capturerequests: () => c.captureRequests({ run: q("run"), target: q("target"), state: q("state"),
                                               limit: q("limit"), viewer: q("viewer") }),
    capturerequestretry: () => c.captureRequestRetry({ request: b.request ?? q("request") },
                                                     { viewer: q("viewer"), caller: q("principal") }),
    /* R46: a member's mark of a login-gated platform and its withdrawal, the host from the body and the actor from the
       query (op-declarations: `member`); the marks a read, bounded as the other reads are. */
    capturerequestplatformmark: () => c.markPlatform(b, { viewer: q("viewer") }),
    capturerequestplatformunmark: () => c.unmarkPlatform(b, { viewer: q("viewer") }),
    capturerequestplatformhosts: () => c.platformHosts({ viewer: q("viewer"), limit: q("limit") }),
    /* R51–R53 (T35): `by` is the control plane's principal stamp, never a body field. */
    recordsrequestopen: () => c.recordsRequestOpen({ standard: b.standard ?? null, by: q("principal") },
                                                   { viewer: q("viewer") }),
    recordsrequestanswer: () => c.recordsRequestAnswer({ request: b.request ?? null, answer: b.answer, capture: b.capture,
                                                         note: b.note, by: q("principal") }, { viewer: q("viewer") }),
    recordsrequests: () => c.recordsRequests({ standard: q("standard"), state: q("state"), after: q("after"),
                                               limit: q("limit"), viewer: q("viewer") }),
  };
}
