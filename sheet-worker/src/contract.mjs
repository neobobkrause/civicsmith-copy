/* sheet-worker's contract and its fixed numbers, in a module that imports NO ENGINE, so a node-side suite and the
 * build script read the same constants the worker runs on (the ocr-worker precedent: `engine.mjs` imports the wasm
 * as a Workers module type, which node cannot resolve).
 */

/* ---- the engine (R13) --------------------------------------------------------------------------------------- */

import { boundOf } from "../../bio-plane/src/read-bounds.mjs";
import { localize, word } from "../../bio-plane/src/setup-words/index.mjs";

export const ENGINE_NAME = "ironcalc";
/** The IronCalc commit the engine is built from (`engine/Cargo.toml`), with the `xlsx` feature's reader: npm's
 *  `@ironcalc/wasm` reads no XLSX (courts-workbooks.md §3(c)). */
export const ENGINE_VERSION = "4deab8f6e6a858744f8966f67f70f4ed8d29c78d";
/** The vendored `assets/sheet-engine.wasm`: its byte length and SHA-256, as `scripts/build-engine.mjs` printed them. */
export const WASM_BYTES = 1866957;
export const WASM_SHA256 = "6cb03bcc9e5cf23e189b45fd88373b44576ec297b76db1675a430ee1254ced3d";
/** The custom section the build appends, naming the commit and the code it was appended to. */
export const ENGINE_SECTION = "bio-engine";
/** The calls the glue makes into the wasm; a module without every one of them is not this engine. */
export const ENGINE_EXPORTS = Object.freeze(["memory", "book_load", "book_evaluate", "inspect", "engine_commit",
  "__wbg_book_free"]);

/* ---- the bounds (R3, R14) ------------------------------------------------------------------------------------ *
 * Measured by SHEET-WORKER #1 (T33, 2026-10-05) running this engine build over the 288 corpus workbooks
 * (courts-workbooks.md §3) in V8 (node), the engine Workers run, against the platform's limits: 128 MB per isolate and
 * the 300,000 ms CPU ceiling the configuration declares. Memory binds first: the instance's linear memory runs at
 * 3 to 7 times a workbook's unzipped size. Under these bounds the largest memory measured was 59.2 MB (8.85 MB
 * unzipped, 17,823 formulas; the largest frame ocr-worker measured completing in an isolate is 61.3 MB) and the
 * longest load plus evaluation 13.3 s. Above them sit the 10.3 MB Annual Progress Reports (74-75 MB, about 57 s) and
 * five workbooks of 14-30 MB that did not finish in 600 s. The job's record holds the full figures. The three values are
 * the `sheet_worker` rows of runtime-limits' `READ_BOUNDS` (R14), read through `boundOf` and typed nowhere else. */

/** Unzipped bytes of every part of the package, counted as they decompress. @type {number} */
export const MAX_UNZIPPED_BYTES = boundOf("sheet_worker", "bytes");
/** `<c>` elements across the worksheets. @type {number} */
export const MAX_CELLS = boundOf("sheet_worker", "cells");
/** Milliseconds the engine may spend loading before evaluation is not started: a backstop, since every load under the
 *  bounds took at most 6.3 s, and evaluation took at most 1.1 times its load, so a load within this leaves evaluation
 *  inside the CPU ceiling. Read after a turn boundary (workerd advances its clock only between turns).
 *  @type {number} */
export const TIME_BUDGET_MS = boundOf("sheet_worker", "ms");

/* ---- the switch (R2) ------------------------------------------------------------------------------------------ */

/** The instance setting that enables recompute; any value but exactly "on" leaves the member answering NOT_ENABLED. */
export const SETTING = "SHEET_RECOMPUTE";
/** @param {{ readonly SHEET_RECOMPUTE?: unknown } | null | undefined} env the instance's settings @returns {boolean} */
export const enabledIn = (env) => (env && env[SETTING]) === "on";

/* ---- namespaces and plane ops (R11) --------------------------------------------------------------------------- */

/** Exactly the two namespaces the plane's gate holds, a copy because a fleet member cannot import the plane;
 *  control-plane pins this export equal to its own gate (as `ocr-worker` R16). */
export const NAMESPACES = Object.freeze(["bio", "scratch"]);
/** The plane ops this member calls: none. It is called by the plane and reads only `CAPTURES.get`. */
export const PLANE_OPS = Object.freeze({});

/* ---- the kinds the member and its engine take and answer --------------------------------------------------- *
 * Stated here, in the module's interface file, so a user's tests name them through it; `member.mjs` and
 * `enginecore.mjs` import them. Kinds only: nothing here runs. */

/**
 * @typedef {Object} InspectRefused what the engine's container reader answers for bytes that are not a workbook
 * @property {boolean} zip whether the bytes opened as a zip container
 * @property {false} workbook
 * @property {string} why
 */
/**
 * @typedef {Object} InspectRead what the engine's container reader saw of a workbook (R3 checks 2-4), unzipped by it
 * @property {true} zip
 * @property {true} workbook
 * @property {string} main_part
 * @property {number} unzipped_bytes counted as the parts decompressed; a floor when over_unzipped
 * @property {boolean} over_unzipped
 * @property {number} max_unzipped_bytes
 * @property {number | null} cells null when reading stopped over the unzipped bound
 * @property {boolean | null} over_cells null when reading stopped over the unzipped bound
 * @property {number} max_cells
 * @property {number} worksheets
 * @property {{ parts: number, formulas: number, defined_names: number }} external
 * @property {boolean} macros
 */
/** @typedef {InspectRefused | InspectRead} Inspected */
/**
 * @typedef {Object} EngineCell one formula cell as the engine evaluated it (R4-R6)
 * @property {string} sheet
 * @property {string} cell
 * @property {string} formula
 * @property {"number" | "text" | "boolean" | "error"} type
 * @property {number | string | boolean | null} value
 * @property {string} [error] the engine's error code, on an error
 * @property {string} [cause] R5's cause, on an error
 * @property {string} [function] the function the cause names
 * @property {string} [via] the cell the cause was followed to
 * @property {string} [message] the engine's own message
 * @property {boolean} volatile
 */
/**
 * @typedef {Object} Evaluated what the engine answers for an evaluated workbook
 * @property {string[]} sheets
 * @property {{ formula_cells: number, errors: number, volatile: number }} counts
 * @property {number} spill_cells
 * @property {EngineCell[]} cells
 */
/** @typedef {{ maxUnzippedBytes: number, maxCells: number }} InspectBounds */
/**
 * @typedef {Object} Engine the engine as `member.mjs` takes it
 * @property {string} name
 * @property {string} version
 * @property {{ bytes: number, sha256: string }} wasm
 * @property {() => string | null} check
 * @property {() => string | null} open
 * @property {(bytes: Uint8Array, bounds: InspectBounds) => Inspected} inspect
 * @property {(bytes: Uint8Array) => void} load
 * @property {() => Evaluated} evaluate
 * @property {() => number | null} memoryBytes
 * @property {() => void} close
 */

/**
 * @typedef {Object} CapturedObject what `CAPTURES.get` hands back for a key that holds bytes
 * @property {() => Promise<ArrayBufferLike>} arrayBuffer
 */
/**
 * @typedef {Object} CaptureBucket the member's one binding, of which it calls only `get` (R10)
 * @property {(key: string) => Promise<CapturedObject | null>} get
 */
/**
 * @typedef {Object} WorkerEnv the instance's settings and bindings the member reads
 * @property {CaptureBucket} [CAPTURES]
 * @property {string} [SHEET_RECOMPUTE]
 * @property {string} [VERSION]
 */
/**
 * @typedef {Object} WorkerRequest the request as the member reads it
 * @property {string} method
 * @property {string} url
 * @property {() => Promise<unknown>} json
 */
/** @typedef {{ maxUnzippedBytes: number, maxCells: number, timeBudgetMs: number }} Bounds */
/** @typedef {"ENGINE_ABSENT" | "NOT_A_WORKBOOK" | "OVER_BOUND" | "EXTERNAL_LINKS" | "ENGINE_FAILED" | "TIME_LIMIT"} WorkbookRefusal */
/**
 * @typedef {Object} RefusalExtra what a refusal adds beside its reason
 * @property {"unzipped_bytes" | "cells"} [measure]
 * @property {number | null} [measured]
 * @property {"at_least" | "exact"} [measured_is]
 * @property {number} [bound]
 * @property {number} [links]
 * @property {{ parts: number, formulas: number, defined_names: number }} [external]
 * @property {"load" | "evaluate"} [stage]
 * @property {string} [engine_error]
 * @property {number} [elapsed_ms]
 * @property {number} [budget_ms]
 */
/**
 * @typedef {Object} RefusalHead
 * @property {false} ok
 * @property {WorkbookRefusal} reason
 * @property {string} not_recomputed
 * @property {string} why
 * @property {string} detail
 */
/** @typedef {RefusalHead & RefusalExtra} Refusal R3's refusal of one workbook */
/**
 * @typedef {Object} AnswerCell one formula cell of a recomputed workbook (R4, R5, R6)
 * @property {{ kind: "sheet-cell", ref: string, sheet: string, cell: string }} source
 * @property {string} formula
 * @property {number | string | boolean | null} value
 * @property {"number" | "text" | "boolean" | "error"} type
 * @property {string | undefined} [error]
 * @property {string | undefined} [cause]
 * @property {string} [function]
 * @property {string} [via]
 * @property {string} [engine_message]
 * @property {string} [not_recomputed]
 * @property {boolean} [volatile]
 */
/**
 * @typedef {Object} Work what the recompute's work counted (`runtime-limits`' meter report), and the instance's memory
 * @property {number} work_calls
 * @property {number} work_bytes
 * @property {{ [label: string]: { calls: number, bytes: number } }} segments
 * @property {null} measured_ms
 * @property {string} note
 * @property {number | null} wasm_memory_bytes
 */
/**
 * @typedef {Object} Recomputed R4's answer for a recomputed workbook
 * @property {true} ok
 * @property {string} engine
 * @property {string} engine_version
 * @property {string} wasm_sha256
 * @property {boolean} macros_present
 * @property {{ formula_cells: number, errors: number, volatile: number }} counts
 * @property {string[]} notes
 * @property {AnswerCell[]} cells
 * @property {Work} work
 */
/**
 * @typedef {Object} Member
 * @property {(req: WorkerRequest, env: WorkerEnv | undefined) => Promise<Response>} fetch
 * @property {(bytes: Uint8Array) => Promise<Refusal | Recomputed>} recompute
 */

/**
 * @typedef {Object} MemberOptions what `makeMember` may be handed beside the engine, so a suite can reach each refusal;
 * the worker hands none and the defaults hold
 * @property {Bounds} [bounds]
 * @property {() => number} [now]
 * @property {() => Promise<unknown>} [turn]
 */
/* ---- answers --------------------------------------------------------------------------------------------------- */

/** The words that mark what this member did not recompute. @type {string} */
export const NOT_RECOMPUTED = word("workbooks.recomputed");

/** The volatile functions R6 names. The engine marks a formula cell volatile when it calls one of them. */
export const VOLATILE_FUNCTIONS = Object.freeze(["NOW", "TODAY", "RAND", "RANDBETWEEN", "OFFSET", "INDIRECT", "CELL",
  "INFO"]);

/** The causes R5 names for a cell whose result is an error value. */
export const CAUSES = Object.freeze(["unsupported_function", "implicit_intersection", "circular", "not_implemented",
  "undetermined"]);

/** R3's refusals, in the order they are checked; the first that applies is the one reported. */
export const WORKBOOK_REFUSALS = Object.freeze(["ENGINE_ABSENT", "NOT_A_WORKBOOK", "OVER_BOUND", "EXTERNAL_LINKS",
  "ENGINE_FAILED", "TIME_LIMIT"]);

/**
 * Each refusal's words, by its reason.
 * @typedef {Object} RefusalWords
 * @property {string} BAD_SHA
 * @property {string} BAD_STORE
 * @property {string} NAMESPACE_UNKNOWN
 * @property {string} R2_NOT_CONFIGURED
 * @property {string} NOT_FOUND
 * @property {string} NOT_ENABLED
 * @property {string} ENGINE_ABSENT
 * @property {string} NOT_A_WORKBOOK
 * @property {string} OVER_BOUND
 * @property {string} EXTERNAL_LINKS
 * @property {string} ENGINE_FAILED
 * @property {string} TIME_LIMIT
 * @property {string} UNKNOWN
 */
/** @type {Readonly<RefusalWords>} */
export const REFUSALS = Object.freeze({
  BAD_SHA: "capture_sha must be 64 hex characters",
  BAD_STORE: localize("sheet-worker.contract.store_must_be_named_this", "store must be named: this member reads a capture from one namespace and guesses none"),
  NAMESPACE_UNKNOWN: "no namespace by that name exists, so nothing was read; the two that exist are listed beside "
    + "this message. This is not NOT_FOUND, which says the namespace exists and holds no such capture",
  R2_NOT_CONFIGURED: "this member holds no CAPTURES binding, so it cannot read the bytes",
  NOT_FOUND: localize("sheet-worker.contract.no_capture_with_that_sha_in", "no capture with that sha in that store"),
  NOT_ENABLED: localize("sheet-worker.contract.recompute_is_not_enabled_here", "workbook recompute is not enabled on this instance; an administrator enables it after the release deploys this member"),
  ENGINE_ABSENT: localize("sheet-worker.contract.the_engine_did_not_load", "the engine did not load as the pinned build, so no workbook is recomputed"),
  NOT_A_WORKBOOK: "the bytes are not an OOXML spreadsheet",
  OVER_BOUND: localize("sheet-worker.contract.the_workbook_is_larger_than", "the workbook is larger than this member recomputes; nothing of it was recomputed"),
  EXTERNAL_LINKS: localize("sheet-worker.contract.the_workbook_refers_to_other", "the workbook refers to other workbooks, whose values are not here"),
  ENGINE_FAILED: localize("sheet-worker.contract.the_engine_refused_or_failed", "the engine refused or failed on this workbook"),
  TIME_LIMIT: localize("sheet-worker.contract.loading_the_workbook_took_longer", "loading the workbook took longer than the time budget, so evaluation was not started"),
  UNKNOWN: "POST /recompute or GET /version only",
});
