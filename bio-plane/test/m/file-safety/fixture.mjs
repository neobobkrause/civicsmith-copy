/* file-safety's test fixture: the module over the modules it uses, each the real one (record-core, membership,
   credentials with a seal secret, provenance, acquisition), on node:sqlite standing in for a Durable Object's
   storage (provenance's own fixture's `storage`); an evidence bucket that is both record-core's evidence store
   (`bio/captures/<sha>`) and the Worker's `CAPTURES` binding (where the derived files go); and a scripted
   `FILE_SCANNER` binding that answers as `file-scanner`'s Provides state (R1–R8, R19–R31), recording every request so a
   test reads exactly what this module sent it (R23). Members are written as membership's tables hold them; a capture
   arrives as acquisition does it, through provenance's real `recordReceipt` (R1's listener). */
import { createHash } from "node:crypto";
import { storage, infoMd, provDoc } from "../provenance/fixture.mjs";
import { recordOf, RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
import { membershipOf } from "../../../src/membership/index.mjs";
import { credentialsOf } from "../../../src/credentials/index.mjs";
import { provenanceOf } from "../../../src/provenance/index.mjs";
import { acquisitionOf } from "../../../src/acquisition/index.mjs";
import { fileSafetyOf } from "../../../src/file-safety/index.mjs";
import { EICAR_FOUND } from "../../../../file-scanner/src/providers/routes.mjs";
/** @import { DatabaseSync } from "node:sqlite" */
/** @import { RecordCore } from "../../../src/record-core/index.mjs" */
/** @import { Membership, SqlHandle, SqlRow } from "../../../src/membership/index.mjs" */
/** @import { Credentials, MovedServices } from "../../../src/credentials/index.mjs" */
/** @import { Acquisition } from "../../../src/acquisition/index.mjs" */
/** @import { FileSafety, ToolSpec, CountsRecord, Registrar, Ledger, Fields } from "../../../src/file-safety/index.mjs" */

/* ===== the kinds this fixture hands out ===== */

/**
 * provenance's fixture's storage: node:sqlite at a Durable Object storage's shape.
 * @typedef {Object} TestStorage
 * @property {DatabaseSync} db the database itself
 * @property {SqlHandle} sql `exec` as workerd's, answering a cursor of rows
 * @property {<T>(fn: () => T) => T} transactionSync runs `fn` in a savepoint, rolled back when it throws
 * @property {never} [storage] a storage is not a Durable Object's state
 */
/** A Durable Object's state over the test storage. @typedef {{storage: TestStorage}} TestHost */

/** One call the stand-in bucket was asked, in order. @typedef {["head", string] | ["get", string] | ["put", string, object | undefined]} BucketCall */
/** What the stand-in bucket's `head` answers. @typedef {{key: string, size: number, checksums?: {sha256: ArrayBufferLike}}} BucketHead */
/** What the stand-in bucket's `get` answers: `size` the whole object's, the body and `arrayBuffer` the range asked. @typedef {{key: string, size: number, body: ReadableStream<Uint8Array> | null, arrayBuffer: () => Promise<ArrayBuffer>}} BucketObject */
/** R2's option of a ranged read. @typedef {{range?: {offset: number, length: number}}} BucketGetOptions */
/** The bytes a `put` may be handed (record-core's `EvidenceBytes`). @typedef {ArrayBuffer | Uint8Array | string | ReadableStream<Uint8Array>} BucketBytes */
/**
 * An R2 bucket stand-in.
 * @typedef {Object} TestBucket
 * @property {Map<string, Uint8Array>} held the objects held, by key
 * @property {BucketCall[]} calls every call, in order
 * @property {(k: string) => Promise<BucketHead | null>} head
 * @property {(k: string, opts?: BucketGetOptions) => Promise<BucketObject | null>} get
 * @property {(k: string, bytes: BucketBytes, opts?: object) => Promise<{key: string}>} put
 * @property {never} [createMultipartUpload] this stand-in has no multipart upload
 */

/** A part of a whole as this module sends it: provenance's `sha256` and `bytes`, as it gave them (a member it gave as undefined is
 *  absent once sent). @typedef {{sha256?: unknown, bytes?: unknown}} SentPart */
/** A target as this module sends it: `parts` null for a capture held whole, else its parts in order.
 *  @typedef {{capture_sha: string, parts: SentPart[] | null, area?: string}} SentTarget */
/**
 * The JSON body this module sends `file-scanner` (its `ScannerRequest`, with the counts record it forwards), as the
 * scripted scanner reads it.
 * @typedef {{store?: string, target?: SentTarget, targets?: SentTarget[], route?: string, tool?: ToolSpec, vendor_ref?: string,
 *   submitted_at?: string, record?: CountsRecord}} SentBody
 */
/** One request the scripted scanner was sent. @typedef {{path: string, search: string, body: SentBody | null, method: string}} ScannerCall */

/** A verdict's fields a script answers (file-scanner's Terms). @typedef {{result: string, findings?: string[], reason?: string, detail?: string, engine_version?: string, scanned_at?: string}} ScriptVerdict */
/** One engine's verdict a provider's script answers. @typedef {ScriptVerdict & {engine: string}} ScriptEngineVerdict */
/** A provider's refusal a script answers (e.g. PRIVATE_MODE_NOT_HONOURED). @typedef {{code: string, detail?: string}} ScriptRefusal */
/** A render's bytes with its page counts. @typedef {{bytes: Uint8Array, pages?: number, sourcePages?: number, truncated?: boolean}} ScriptRendered */
/** A render's refusal (`status` the HTTP status, 422 when none). @typedef {{code?: string, class?: string, detail?: string, status?: number}} ScriptRenderRefusal */
/** A CDR's rebuilt copy. @typedef {{bytes: Uint8Array, removed: string[]}} ScriptCopy */
/** A reputation list refresh's answer. @typedef {{ok?: boolean, code?: string, list_version?: string | null, fetched_at?: string | null, error?: string, detail?: string}} ScriptRefresh */
/** A tool test's answer. @typedef {{passed: boolean, detail: string}} ScriptTest */
/**
 * The signature state `/version` answers (file-scanner R6, R34); `binding.stage` and `binding.end` write into it.
 * @typedef {{versions?: {readonly [set: string]: number | null} | null, published?: string | null, mirrored_at?: string | null,
 *   last_attempt?: string | null, last_error?: string | null, stage?: string, stage_at?: string, request?: unknown}} ScriptSignatures
 */
/**
 * What a test scripts of the scanner (see `scanner` below).
 * @typedef {Object} ScannerScript
 * @property {(sha: string) => ScriptVerdict | "hang" | "fail"} [clamav]
 * @property {{readonly [providerId: string]: (sha: string) => ScriptEngineVerdict[] | ScriptRefusal}} [provider]
 * @property {{readonly [providerId: string]: (sha: string) => ScriptVerdict | ScriptRefusal}} [sandbox]
 * @property {{readonly [providerId: string]: string}} [sandboxEngine] the engine a sandbox's verdict names (default its id)
 * @property {number} [polls]
 * @property {(sha: string) => ScriptCopy | ScriptRefusal} [cdr]
 * @property {(sha: string) => ScriptVerdict} [copyScan]
 * @property {{readonly [providerId: string]: () => ScriptRefresh}} [refresh]
 * @property {{readonly [providerId: string]: ScriptTest}} [test]
 * @property {(params: URLSearchParams) => Response | Promise<Response>} [mirror]
 * @property {boolean} [runTrace]
 * @property {unknown} [bounds]
 * @property {string | (() => string | undefined)} [rendererVersion] a function may give undefined: /version then states no `renderer_version`
 * @property {ScriptSignatures | null} [signatures]
 * @property {unknown[]} [lists] the `reputation_lists` /version answers
 * @property {(sha: string, route: string | undefined) => Uint8Array | ScriptRendered | ScriptRenderRefusal} [render]
 * @property {{readonly [path: string]: Promise<unknown>}} [gate]
 * @property {Set<string>} [throwOn] the paths whose call throws, as an unreachable scanner's does
 * @property {(body: SentBody | null) => unknown} [forward]
 */
/**
 * The script with its defaults filled.
 * @typedef {ScannerScript & {clamav: (sha: string) => ScriptVerdict | "hang" | "fail", provider: {readonly [providerId: string]: (sha: string) => ScriptEngineVerdict[] | ScriptRefusal},
 *   sandbox: {readonly [providerId: string]: (sha: string) => ScriptVerdict | ScriptRefusal}, test: {readonly [providerId: string]: ScriptTest}, polls: number}} ScannerState
 */
/**
 * The scripted `FILE_SCANNER` binding.
 * @typedef {Object} TestScanner
 * @property {ScannerCall[]} calls every request, in order
 * @property {(name: string) => void} stage the run reaches a later stage
 * @property {(error?: string | null) => void} end the run ends (`error` its `last_error`, null on success)
 * @property {(req: Request) => Promise<Response>} fetch
 */
/** The Worker's environment the world hands the module. @typedef {{CAPTURES: TestBucket, FILE_SCANNER?: TestScanner}} TestEnv */

/** A capture's home, as provenance's `homeOf` answers it (its R4). @typedef {{bundleId: string, path: string, encoding: string, bytes: number, registered: string, authored: boolean}} TestHome */
/**
 * A receipt row as provenance's `receipts` answers it (its R16).
 * @typedef {{address_norm: string, address: string, capture_sha: string, via: string, retrieval_locator: string | null, first_retrieved: string,
 *   last_retrieved: string, observations: number, reputation: unknown, uploads: unknown[] | null}} TestReceiptRow
 */
/** provenance's receipts (its R16, R60). @typedef {{address_norm?: string | null, capture_sha?: string | null, rows: TestReceiptRow[], observations: number}} TestReceipts */
/**
 * A receipt as provenance's `recordReceipt` takes it (its R1).
 * @typedef {{address?: string, addressNorm: string, captureSha: string, retrieved?: string, via?: string, retrievalLocator?: string | null,
 *   reputation?: unknown, by?: string | null, statement?: string | null, context?: unknown}} TestReceipt
 */
/** What one receipt listener did. @typedef {{module: string, outcome: string, answer?: unknown, error?: string}} TestListenerOutcome */
/**
 * provenance's answer to a receipt.
 * @typedef {{recorded: false} | {recorded: true, address_norm: string, via: string, observation: string, listeners: TestListenerOutcome[]}} TestReceiptAnswer
 */
/**
 * The provenance instance, as these tests ask it (provenance states no kind of its own; these are its methods' answers as it
 * gives them).
 * @typedef {Object} TestProvenance
 * @property {() => unknown} migrate
 * @property {(module: string, fn: (event: unknown) => unknown) => unknown} onReceipt
 * @property {(sha: string) => TestHome | null} homeOf
 * @property {(q: {captureSha: string}) => TestReceipts} receiptsOfCapture
 * @property {(q: {addressNorm?: string | null}) => TestReceipts} receipts
 * @property {(sha: string) => unknown} partsOf
 * @property {(sha: string) => unknown} fetchedByThisCopy
 * @property {(r: TestReceipt) => TestReceiptAnswer} recordReceipt
 * @property {(sha: string) => Fields} captureGrade
 * @property {(q: {sha?: string | null, bundle?: string | null}) => Fields} registerHolds
 * @property {(q: {addressNorm?: string | null, at?: string | null, limit?: number | null, offset?: number, viewer?: string | null}) => Fields} versionChain
 */

/**
 * What a world is made with. `scan` the scanner's script; `bound` false leaves the scanner unbound; `now` the clock's start;
 * `homed` files each capture (R51).
 * @typedef {{scan?: ScannerScript, bound?: boolean, now?: number, scanWaitMs?: number, homed?: boolean, callBoundMs?: number,
 *   registerJob?: Registrar | null, ledger?: Ledger | null}} WorldOptions
 */
/** How `capture` receives the bytes. @typedef {{address?: string | null, via?: string, locator?: string | null, reputation?: unknown, homed?: boolean}} CaptureOptions */
/**
 * How `tool` adds a tool.
 * @typedef {{use?: string, monthlyLimit?: number, config?: {readonly [name: string]: unknown}, credentials?: {readonly [name: string]: unknown} | null,
 *   template?: unknown, confirmRetention?: boolean}} ToolOptions
 */
/** One statement's rows. @typedef {(q: string, ...a: unknown[]) => SqlRow[]} Exec */
/**
 * A world: the modules on one storage, a clock the test moves, the bucket and the scanner.
 * @typedef {Object} World
 * @property {TestStorage} st
 * @property {TestHost} host
 * @property {RecordCore} record
 * @property {Membership} membership
 * @property {Credentials & MovedServices} credentials
 * @property {TestProvenance} prov
 * @property {Acquisition} acq
 * @property {FileSafety} fs
 * @property {TestEnv} env
 * @property {TestBucket} bucket
 * @property {TestScanner | null} scanner null when the world is not `bound`
 * @property {{now: number}} clock
 * @property {Exec} exec
 * @property {Exec} rows
 * @property {(q: string, ...a: unknown[]) => SqlRow | null} row the first row, or null
 * @property {(ms: number) => void} tick
 * @property {(bytes: Uint8Array | string, opts?: CaptureOptions) => Promise<string>} capture
 * @property {(captureSha: string, bundleId: string, opts?: {project?: string | null}) => void} home
 * @property {() => void} homeAll
 * @property {(bundleId: string, text: string, opts?: {path?: string}) => void} promoted
 * @property {(id?: string, member?: string) => void} project
 * @property {(path: string) => ScannerCall[]} calls
 * @property {(providerId: string, opts?: ToolOptions) => Promise<string>} tool
 * @property {() => {[table: string]: string}} tables
 */

export { infoMd, provDoc };
/** @param {string | Uint8Array} b @returns {string} */
export const sha = (b) => createHash("sha256").update(typeof b === "string" ? Buffer.from(b, "utf8") : Buffer.from(b)).digest("hex");
/** @param {string} s @returns {Uint8Array} */
export const enc = (s) => new TextEncoder().encode(s);
export const T0 = Date.parse("2026-10-08T12:00:00.000Z");
export const DAY = 86_400_000;

/** Whether a value has members to read. @param {unknown} x @returns {x is Fields} */
const isFields = (x) => typeof x === "object" && x !== null;
/** Whether a value is a list. @param {unknown} x @returns {x is ReadonlyArray<unknown>} */
const isList = (x) => Array.isArray(x);
/** A member of a script's map by its name (a provider id, a path), or undefined when the map has none of that name.
 *  @template T @param {{readonly [name: string]: T}} map @param {string} name @returns {T | undefined} */
const named = (map, name) => {
  for (const [k, v] of Object.entries(map)) if (k === name) return v;
  return undefined;
};
/** A value a request must carry, or the TypeError reading it from nothing gives.
 *  @template T @param {T | undefined | null} v @param {string} what @returns {T} */
const need = (v, what) => {
  if (v === undefined || v === null) throw new TypeError(`Cannot read properties of undefined (reading '${what}')`);
  return v;
};
/** Whether a value is a target as this module sends one. @param {unknown} v @returns {v is SentTarget} */
const isTarget = (v) => typeof v === "object" && v !== null && "capture_sha" in v && typeof v.capture_sha === "string"
  && "parts" in v && (v.parts === null || (isList(v.parts) && v.parts.every(isFields)))
  && (!("area" in v) || typeof v.area === "string");
/** Whether a value is a tool spec as this module sends one (file-scanner R21). @param {unknown} v @returns {v is ToolSpec} */
const isToolSpec = (v) => typeof v === "object" && v !== null && "provider_id" in v && typeof v.provider_id === "string"
  && "tool_id" in v && typeof v.tool_id === "string" && (!("region" in v) || typeof v.region === "string")
  && (!("host" in v) || typeof v.host === "string") && "config" in v && "credentials" in v
  && "handling_confirmed" in v && typeof v.handling_confirmed === "boolean" && "monthly_limit_left" in v && typeof v.monthly_limit_left === "number";
/** Whether a value is a counts record (R35). @param {unknown} v @returns {v is CountsRecord} */
const isCountsRecord = (v) => typeof v === "object" && v !== null && "period" in v && typeof v.period === "object" && v.period !== null
  && "from" in v.period && typeof v.period.from === "string" && "to" in v.period && typeof v.period.to === "string"
  && "counts" in v && isFields(v.counts) && Object.values(v.counts).every((n) => typeof n === "number");
/** Whether a request body is one this module sends: each member it holds of the kind stated. @param {unknown} v @returns {v is SentBody} */
const isSentBody = (v) => typeof v === "object" && v !== null
  && (!("store" in v) || typeof v.store === "string")
  && (!("target" in v) || isTarget(v.target))
  && (!("targets" in v) || (isList(v.targets) && v.targets.every(isTarget)))
  && (!("route" in v) || typeof v.route === "string")
  && (!("tool" in v) || isToolSpec(v.tool))
  && (!("vendor_ref" in v) || typeof v.vendor_ref === "string")
  && (!("submitted_at" in v) || typeof v.submitted_at === "string")
  && (!("record" in v) || isCountsRecord(v.record));

/* An R2 bucket stand-in: `head`, `get`, `put` by key, every call recorded. */
/** @returns {TestBucket} */
export function bucket() {
  const held = new Map(/** @type {Array<[string, Uint8Array]>} */ ([]));
  const sums = new Map(/** @type {Array<[string, ArrayBufferLike]>} */ ([]));
  /** @type {BucketCall[]} */
  const calls = [];
  return {
    held, calls,
    /* R2 keeps the SHA-256 a `put` was given (record-core's evidence store passes it) and answers it in `checksums` */
    async head(k) {
      calls.push(["head", k]);
      const all = held.get(k), sum = sums.get(k);
      return all ? { key: k, size: all.length, ...(sum ? { checksums: { sha256: sum } } : {}) } : null;
    },
    /* `range` is R2's option: the object's `size` is the whole's, the body and `arrayBuffer` the range alone */
    async get(k, opts) {
      calls.push(["get", k]);
      const all = held.get(k);
      if (!all) return null;
      const r = opts && opts.range;
      const b = r ? all.subarray(r.offset, r.offset + r.length) : all;
      /* the range's bytes in an ArrayBuffer of their own, as `b.buffer.slice(b.byteOffset, b.byteOffset + b.length)` */
      const arrayBuffer = async () => { const out = new ArrayBuffer(b.length); new Uint8Array(out).set(b); return out; };
      return { key: k, size: all.length, body: new Response(b).body, arrayBuffer };
    },
    async put(k, bytes, opts) {
      calls.push(["put", k, opts]);
      /* as the typed array's constructor takes each: bytes copied; a string read as a length; a stream, no bytes */
      held.set(k, bytes instanceof Uint8Array || bytes instanceof ArrayBuffer ? new Uint8Array(bytes)
        : typeof bytes === "string" ? new Uint8Array(Number(bytes)) : new Uint8Array(0));
      const given = opts && "sha256" in opts ? opts.sha256 : undefined;
      if (opts && /^[0-9a-f]{64}$/.test(String(given))) sums.set(k, Uint8Array.from(String(given).match(/../g) ?? [], (h) => parseInt(h, 16)).buffer); else sums.delete(k);
      return { key: k };
    },
  };
}

/** @param {unknown} body @param {number} [status] @returns {Response} */
const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
/** A verdict's fields as a script gave them (a refusal spread in has no `result`), and the clock's instant.
 *  @typedef {{result?: string, findings?: string[], reason?: string, detail?: string, engine_version?: string, scanned_at?: string, now: number}} VerdictFields */
/**
 * A verdict as the scripted scanner answers it (file-scanner's Terms).
 * @typedef {{capture_sha: string, tool: string, engine: string, engine_version: string, signatures: {main: number, daily: number, bytecode: number, published: string} | null,
 *   scanned_at: string, result: string | undefined, findings: string[], reason?: string, detail?: string, latency_ms: number}} ScannerVerdict
 */
/** @param {string} capture_sha @param {string} tool @param {string} engine @param {VerdictFields} fields @returns {ScannerVerdict} */
const verdict = (capture_sha, tool, engine, fields) => ({ capture_sha, tool, engine, engine_version: fields.engine_version ?? "1.0",
  signatures: tool === "clamav" ? { main: 62, daily: 27000, bytecode: 335, published: "2026-10-08T00:00:00Z" } : null,
  scanned_at: fields.scanned_at ?? new Date(fields.now).toISOString(), result: fields.result,
  findings: fields.findings ?? [], ...(fields.reason ? { reason: fields.reason } : {}), ...(fields.detail ? { detail: fields.detail } : {}), latency_ms: 1 });

/* The scripted scanner. `script` decides each answer, by capture digest and tool:
     clamav(sha)          → {result, findings?, reason?} | "hang" (never answers) | "fail" (the request refused)
     provider[id](sha)    → [{engine, result, findings?}] | {code} (a refusal, e.g. PRIVATE_MODE_NOT_HONOURED)
     sandbox[id](sha)     → {result, findings?} once polled `polls` times | {code}
     cdr(sha)             → {bytes, removed} | {code}
     copyScan(sha)        → the verdict for a safe copy's scan, read from the derived area (default: clean); a copy
                            target without `area: "derived"` is read from captures/ and answered NOT_FOUND, as R2 reads it
     refresh[id]()        → a reputation list refresh's answer (default {ok, list_version, fetched_at}); `NO_LOCAL_LIST`
                            for a tool with no local list
     test[id]             → {passed, detail}
     mirror(params)       → /mirror's answer (default: 202 {ok, started}, file-scanner R6 `?async=1`)
     runTrace: true       → /mirror?async=1 leaves the trace file-scanner R6 (fix round 4, C84) states, as the real handler does:
                            `last_attempt` now, `last_error` RUN_STARTED, `stage` seed, `stage_at` now, at the start; the invocation is then
                            cancelled (nothing follows) until a test calls `binding.stage(name)` or `binding.end(error)`
     bounds               → the `bounds` /version answers (default {}; R58's test gives the real `BOUNDS`)
     rendererVersion      → the `renderer_version` /version answers, or a function giving it (default "libreoffice 7; poppler 24"; R59's test changes it between batches)
     signatures           → the signature state /version answers (default: a set published an hour ago); `null` versions and
                            `published` is a scanner that has mirrored none
     render(sha, route)   → bytes | {bytes, pages, sourcePages, truncated} | {code, class?, detail?, status?}
     gate                 → {scan, render, "provider/scan", "provider/cdr", ...}: a promise per path, awaited before that path answers (a test opens it;
                            R55: a call that takes as long as the test likes)
   Every request is recorded as `{path, body}`. */
/** @param {ScannerScript} [script] @param {{now?: () => number}} [opts] @returns {TestScanner} */
export function scanner(script = {}, { now = () => T0 } = {}) {
  /** @type {ScannerCall[]} */
  const calls = [];
  /** @type {ScannerState} */
  const s = { clamav: () => ({ result: "clean" }), provider: {}, sandbox: {}, test: {}, polls: 1, ...script };
  const polled = new Map(/** @type {Array<[string, number]>} */ ([]));
  const derived = new Set(/** @type {string[]} */ ([]));   /* the copies made, which R2 holds in the derived area only */
  /** The signature state a run writes into (`Object.assign` of none throws, as it did). @returns {ScriptSignatures} */
  const sigs = () => need(s.signatures, "signatures");
  /** @type {TestScanner} */
  const binding = {
    calls,
    /* the run reaches a later stage, or ends (`error` its `last_error`, null on success): file-scanner's own writes, scripted */
    stage(name) { Object.assign(sigs(), { stage: name, stage_at: new Date(now()).toISOString() }); },
    end(error = null) { const g = sigs(); delete g.stage; delete g.stage_at; Object.assign(g, { last_error: error }); },
    async fetch(req) {
      const u = new URL(req.url);
      /** @type {unknown} */
      const sent = req.method === "POST" ? await req.json() : null;
      /* what this module sends is a `SentBody`; anything else the scanner was never sent */
      if (sent !== null && !isSentBody(sent)) throw new TypeError(`the scripted scanner was sent a body it does not read at ${u.pathname}`);
      const body = sent;
      calls.push({ path: u.pathname, search: u.search, body, method: req.method });
      const at = now();
      const gate = s.gate && named(s.gate, u.pathname.slice(1));
      if (gate) await gate;
      if (s.throwOn && s.throwOn.has(u.pathname.slice(1))) throw new Error("the scanner is not reached");
      if (u.pathname === "/version") return reply({ ok: true, name: "file-scanner", version: "1.0.0", clamav_version: "1.4.3",
        signatures: s.signatures ?? { versions: { main: 62 }, published: new Date(at - 3_600_000).toISOString(), mirrored_at: null, last_attempt: null, last_error: null },
        providers: {}, reputation_lists: s.lists ?? [], renderer_version: typeof s.rendererVersion === "function" ? s.rendererVersion() : s.rendererVersion ?? "libreoffice 7; poppler 24", bounds: s.bounds ?? {} });
      /* file-scanner R6 (fix round 3, C84): `POST /mirror?async=1` starts a run and answers 202 at once; `mirror(search)` scripts another answer */
      if (u.pathname === "/mirror") {
        if (s.runTrace && !s.mirror && s.signatures) Object.assign(s.signatures, { last_attempt: new Date(at).toISOString(), last_error: "RUN_STARTED", stage: "seed", stage_at: new Date(at).toISOString() });
        return s.mirror ? s.mirror(u.searchParams) : reply({ ok: true, started: true }, 202);
      }
      if (u.pathname === "/scan") {
        /** @type {ScannerVerdict[]} */
        const out = [];
        for (const t of need(body?.targets, "targets")) {
          if (t.area === "derived") { const c = s.copyScan ? s.copyScan(t.capture_sha) : { result: "clean" };
            out.push(verdict(t.capture_sha, "clamav", "clamav", { ...c, now: at })); continue; }
          if (derived.has(t.capture_sha)) { out.push(verdict(t.capture_sha, "clamav", "clamav", { result: "not_scanned", reason: "NOT_FOUND", now: at })); continue; }
          const c = s.clamav(t.capture_sha);
          if (c === "hang") return new Promise(() => {});
          if (c === "fail") return reply({ ok: false, code: "R2_NOT_CONFIGURED" }, 503);
          out.push(verdict(t.capture_sha, "clamav", "clamav", { ...c, now: at }));
        }
        return reply({ ok: true, verdicts: out });
      }
      if (u.pathname === "/render") {
        const target = need(body?.target, "target");
        const given = s.render ? s.render(target.capture_sha, body?.route) : enc(`%PDF-1.4 safe view of ${target.capture_sha}`);
        /** @type {(ScriptRendered & {headers?: {[name: string]: string}}) | ScriptRenderRefusal} */
        let r;
        if (given instanceof Uint8Array) r = { bytes: given, headers: { "x-pages": "2", "x-source-pages": "3", "x-truncated": "true" } };
        else if ("bytes" in given && given.bytes) { const pages = given.pages ?? 2, source = given.sourcePages ?? 3; r = { ...given, headers: { "x-pages": String(pages), "x-source-pages": String(source),
          "x-truncated": String(given.truncated ?? pages < source) } }; }
        else r = given;
        if (!("bytes" in r) || !r.bytes) return reply({ ok: false, ...r }, ("status" in r ? r.status : undefined) ?? 422);
        return new Response(r.bytes, { status: 200, headers: { "content-type": "application/pdf", "x-derived-sha256": sha(r.bytes), ...r.headers } });
      }
      if (u.pathname === "/provider/scan") {
        const id = need(body?.tool, "tool").provider_id, sha0 = need(body?.target, "target").capture_sha;
        const script0 = named(s.provider, id);
        const r = script0 ? script0(sha0) : [{ engine: id, result: "clean" }];
        if (!Array.isArray(r)) return reply({ ok: false, ...r }, 502);
        return reply({ ok: true, verdicts: r.map((v) => verdict(sha0, id, v.engine, { ...v, now: at })) });
      }
      if (u.pathname === "/provider/sandbox") {
        const id = need(body?.tool, "tool").provider_id, target = need(body?.target, "target");
        const script0 = named(s.sandbox, id);
        const r = script0 ? script0(target.capture_sha) : { result: "clean" };
        if ("code" in r && r.code) return reply({ ok: false, code: r.code }, 502);
        return reply({ ok: true, state: "submitted", vendor_ref: `ref-${target.capture_sha.slice(0, 8)}`, poll_after_ms: 60_000 });
      }
      if (u.pathname === "/provider/sandbox/result") {
        const id = need(body?.tool, "tool").provider_id, ref = body?.vendor_ref;
        const n = (polled.get(String(ref)) || 0) + 1;
        polled.set(String(ref), n);
        if (n < s.polls) return reply({ ok: true, state: "running", poll_after_ms: 60_000 });
        const target = [...calls].reverse().find((c) => c.path === "/provider/sandbox" && `ref-${need(c.body?.target, "target").capture_sha.slice(0, 8)}` === ref);
        const sha0 = need(need(target?.body?.target, "body").capture_sha, "capture_sha");
        const script0 = named(s.sandbox, id);
        const r = script0 ? script0(sha0) : { result: "clean" };
        const engine = (s.sandboxEngine && named(s.sandboxEngine, id)) ?? id;
        /* a refusal at the result spreads into the verdict as it is (no `result`), as before */
        return reply({ ok: true, state: "done", verdicts: [verdict(sha0, id, engine, { ...r, now: at })] });
      }
      if (u.pathname === "/provider/cdr") {
        const target = need(body?.target, "target"), tool = need(body?.tool, "tool");
        const r = s.cdr ? s.cdr(target.capture_sha) : { bytes: enc(`rebuilt ${target.capture_sha}`), removed: ["macros"] };
        if ("code" in r) { if (r.code) return reply({ ok: false, code: r.code }, 422); throw new TypeError("a CDR answer holds no bytes"); }
        derived.add(sha(r.bytes));
        return new Response(r.bytes, { status: 200, headers: { "content-type": "application/pdf", "x-derived-sha256": sha(r.bytes),
          "x-of": target.capture_sha, "x-output-type": "application/pdf", "x-removed": JSON.stringify(r.removed), "x-tool": tool.provider_id } });
      }
      if (u.pathname === "/provider/refresh") {
        const id = need(body?.tool, "tool").provider_id;
        const script0 = s.refresh && named(s.refresh, id);
        /** @type {ScriptRefresh} */
        const r = script0 ? script0() : { ok: true, list_version: "v1", fetched_at: new Date(at).toISOString() };
        return reply(r, r.ok === false && r.code ? 400 : 200);
      }
      if (u.pathname === "/provider/test") {
        const t = named(s.test, need(body?.tool, "tool").provider_id) ?? { passed: true, detail: EICAR_FOUND };
        return reply({ ok: true, ...t });
      }
      if (u.pathname === "/provider/forward") return reply(s.forward ? s.forward(body) : { ok: true, sent_at: new Date(at).toISOString() });
      return reply({ ok: false, code: "UNKNOWN" }, 404);
    },
  };
  return binding;
}

/* A world: the modules on one storage, a clock the test moves, the bucket and the scanner. `scan` false leaves the
   scanner unbound. Members: `m1`, `m2` (members), `boss` (an active administrator). */
/** @param {WorldOptions} [options] @returns {World} */
export function world({ scan = {}, bound = true, now = T0, scanWaitMs = 50, homed = false, callBoundMs = undefined, registerJob = null, ledger = null } = {}) {
  /** @type {TestStorage} */
  const st = storage();
  /** @type {TestHost} */
  const host = { storage: st };
  const bare = RECORD_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  for (const t of bare.split(";")) if (t.trim()) st.db.exec(t);
  const clock = { now };
  const b = bucket();
  const record = recordOf(host, { evidence: b, evidencePrefix: "bio/captures/" });
  record.migrate();
  const membership = membershipOf(host, { record });
  membership.migrate();
  const credentials = credentialsOf(host, { record, membership, sealSecret: "a test seal secret of good length" });
  credentials.migrate();
  /** @type {TestProvenance} */
  const prov = provenanceOf(host, { record, membership, now: () => new Date(clock.now).toISOString() });
  prov.migrate();
  /** @type {Acquisition} */
  const acq = acquisitionOf(host, { record, provenance: prov, membership });
  const fsScanner = bound ? scanner(scan, { now: () => clock.now }) : null;
  /** @type {TestEnv} */
  const env = { CAPTURES: b, ...(fsScanner ? { FILE_SCANNER: fsScanner } : {}) };
  const fs = fileSafetyOf(host, { record, membership, credentials, provenance: prov, acquisition: acq, env, now: () => clock.now, scanWaitMs,
                                  ...(callBoundMs !== undefined ? { callBoundMs } : {}), registerJob, ledger });
  fs.migrate();
  /** @type {Exec} */
  const exec = (q, ...a) => [...st.sql.exec(q, ...a)];
  for (const [m, role] of [["m1", "member"], ["m2", "member"], ["boss", "admin"]])
    exec(`INSERT INTO members (member_id, cover, role, status, created, updated) VALUES (?, ?, ?, 'active', '2026-01-01', '2026-01-01')`, m, `cover ${m}`, role);
  /** @type {World} */
  const w = {
    st, host, record, membership, credentials, prov, acq, fs, env, bucket: b, scanner: fsScanner, clock, exec,
    rows: exec, row: (q, ...a) => exec(q, ...a)[0] ?? null,
    tick(ms) { clock.now += ms; },
    /** Bytes held as a capture: stored, then a receipt as acquisition writes one (R1). */
    async capture(bytes, opts = {}) {
      const { address = null, via = "direct", locator = null, reputation = undefined } = opts;
      const filed = opts.homed === undefined ? homed : opts.homed;
      const data = typeof bytes === "string" ? enc(bytes) : bytes;
      const s = sha(data);
      await b.put(`bio/captures/${s}`, data, { sha256: s }); /* as record-core's evidence store puts a capture (its R38) */
      const a = address || `https://files.example/${s.slice(0, 12)}`;
      prov.recordReceipt({ address: a, addressNorm: a, captureSha: s, retrieved: new Date(clock.now).toISOString().replace(/\.\d+Z$/, "Z"),
                           via, retrievalLocator: locator ?? a, ...(reputation !== undefined ? { reputation } : {}) });
      /* R51 (D6): a member's sight is judged by the capture's home, and a capture with none is refused to a member, so a capture
         is filed as the screen files it, in a bundle outside every project, when the world is `homed` (file-safety's own tests;
         another module's tests that use this world keep the unfiled capture they always had) or the call says so */
      if (filed && !exec(`SELECT 1 FROM register WHERE capture_sha = ?`, s).length) w.home(s, `INFO-AUTO-${s.slice(0, 8)}`);
      return s;
    },
    /** Register a capture under a bundle (its home), as a promotion would: the bundle row and the register row. */
    home(captureSha, bundleId, { project = null } = {}) {
      exec(`DELETE FROM register WHERE capture_sha = ? AND bundle_id LIKE 'INFO-AUTO-%'`, captureSha);
      exec(`INSERT OR IGNORE INTO bundles (bundle_id, object_type, group_id, title, current_state, created, last_updated, bundle_sha, row_version, project)
            VALUES (?, 'information', 'g', 't', 'collected', '2026-01-01', '2026-01-01', 'x', 1, ?)`, bundleId, project);
      exec(`INSERT INTO register (capture_sha, bundle_id, path, encoding, bytes, registered, authored) VALUES (?, ?, 'snapshots/x', 'binary', 1, '2026-01-01T00:00:00Z', 0)`,
           captureSha, bundleId);
    },
    /** Files every capture the record holds a receipt for and no register row names, as `capture` does (R51): the members an archive's
     *  unpack cut are captures of their own, filed as the screen files them. */
    homeAll() {
      for (const r of prov.receipts({}).rows || [])
        if (!exec(`SELECT 1 FROM register WHERE capture_sha = ?`, r.capture_sha).length) w.home(r.capture_sha, `INFO-AUTO-${r.capture_sha.slice(0, 8)}`);
    },
    /** A promoted Information document holding one capture, as a promotion leaves it: its bundle row, its live files
     *  (the capture, `bundle.md`, `data/provenance.json`) and its register row. */
    promoted(bundleId, text, { path = "snapshots/doc.pdf" } = {}) {
      /** @type {string} */
      const md = infoMd(bundleId);
      const docs = JSON.stringify({ documents: [provDoc({ path, text })] });
      exec(`INSERT INTO bundles (bundle_id, object_type, group_id, title, current_state, created, last_updated, bundle_sha, row_version)
            VALUES (?, 'information', 'g', 't', 'collected', '2026-01-01', '2026-01-01', ?, 1)`, bundleId, sha(md + docs));
      /** @type {[string, string][]} */
      const live = [["bundle.md", md], [path, text], ["data/provenance.json", docs]];
      for (const [p, t] of live)
        exec(`INSERT INTO files (bundle_id, path, content, bytes, sha256) VALUES (?, ?, ?, ?, ?)`, bundleId, p, t, Buffer.byteLength(t), sha(t));
      exec(`INSERT INTO register (capture_sha, bundle_id, path, encoding, bytes, registered, authored) VALUES (?, ?, ?, 'utf8', ?, '2026-01-01T00:00:00Z', 0)`,
           sha(text), bundleId, path, Buffer.byteLength(text));
    },
    /** A project only `m1` takes part in. */
    project(id = "PROJ-1", member = "m1") {
      exec(`INSERT OR IGNORE INTO bundles (bundle_id, object_type, group_id, title, current_state, created, last_updated, bundle_sha, row_version)
            VALUES (?, 'project', 'g', 'p', 'active', '2026-01-01', '2026-01-01', 'x', 1)`, id);
      exec(`INSERT INTO project_participants (project_id, member_id, state, created, updated) VALUES (?, ?, 'active', '2026-01-01', '2026-01-01')`, id, member);
    },
    calls: (path) => (fsScanner ? fsScanner.calls.filter((c) => c.path === path) : []),
    /** Add a tool and test it on, as an administrator does (R28, R29). */
    async tool(providerId, { use = "on_request", monthlyLimit, config = {}, credentials = null, template = null, confirmRetention = false } = {}) {
      const cat = fs.securityToolCatalogue({ viewer: "member:boss" });
      if (!cat.ok) throw new TypeError("Cannot read properties of undefined (reading 'find')");
      const entry = need(cat.offered.find((d) => d.provider_id === providerId), "credentials");
      const listed = isList(entry.credentials) && entry.credentials.length ? entry.credentials : ["api_key"];
      /** @type {[string, string][]} */
      const named0 = listed.map((n) => [String(n), `secret-${n}`]);
      const creds = credentials ?? Object.fromEntries(named0);
      /* a required region or host the test does not name: the entry's first region, a host of its own (R28, T38) */
      if (!template) {
        const { providerById } = await import("../../../../file-scanner/src/providers/catalogue.mjs");
        const hosts = need(providerById(providerId), "hosts").hosts;
        const fill = { region: hosts && !Array.isArray(hosts) ? Object.keys(hosts)[0] : undefined, host: `${providerId}.example.org` };
        /** @type {[string, string | undefined][]} */
        const filled = entry.config.filter((f) => f.required && (f.name === "region" || f.name === "host"))
          .map((f) => [f.name, f.name === "region" ? fill.region : fill.host]);
        config = { ...Object.fromEntries(filled), ...config };
      }
      /* the digest the catalogue answers for the entry, a generic template's own included (R28, T38) */
      const added = await fs.securityToolAdd({ providerId, template, config, credentials: creds, handlingDigest: entry.handling_digest, confirmRetention,
                                               use, monthlyLimit, by: "boss" });
      const toolId = added && "tool_id" in added && typeof added.tool_id === "string" ? added.tool_id : null;
      if (!added || !added.ok || toolId === null) throw new Error(`tool not added: ${added && "code" in added ? added.code : undefined}`);
      const t = await fs.securityToolTest({ toolId, by: "boss" });
      if (!("state" in t) || t.state !== "on") throw new Error(`tool not on: ${t.detail}`);
      return toolId;
    },
    /** Every row this module's tables hold, as text. */
    tables() {
      return Object.fromEntries(["fs_files", "fs_notes", "fs_holds", "fs_deeper", "fs_copies", "fs_tools", "fs_tool_usage", "fs_tool_events", "fs_counts"]
        .map((t) => [t, JSON.stringify(exec(`SELECT * FROM ${t}`))]));
    },
  };
  return w;
}

/* A minimal PDF: plain, or with an OpenAction script. */
/** @param {boolean} [active] @param {string} [tag] @returns {Uint8Array} */
export const pdf = (active = false, tag = "") => enc(`%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R${active ? "/OpenAction<</S/JavaScript/JS(app.alert(1))>>" : ""}>>endobj\n`
  + `2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj\ntrailer<</Root 1 0 R>>\n%${tag}\n%%EOF`);

/* A world whose captures are filed (R51: a member's sight is judged by a capture's home), as file-safety's own tests use it. */
/** @param {WorldOptions} [opts] @returns {World} */
export const filedWorld = (opts = {}) => world({ homed: true, ...opts });
