/* control-plane's record fixture (K856): one Durable Object's storage at the plane's shape — node:sqlite behind `sql.exec`
   answering a cursor, `transactionSync` a savepoint that rolls back on a throw, as workerd's does — with the modules the
   record store's door routes to here, and the modules a promotion's registered steps reach, composed from earlier modules
   only (all in this module's `uses`), each built and migrated in the order the composition root uses, with
   instance-setup started, and an in-memory evidence bucket. The door is this module's `dispatch` over a route map of capture's own routes, the doorbell's
   (T42) and `controlPlaneRoutes`, so no suite here constructs plane's class (P4). `record({step: true})` also registers this
   module's promotion step (R42) at the rank the composition root gives it, with `probes` (`{module: {check, project}}`)
   registered beside it, and routes provenance's ops (`op=testify`) with provenance-routes' beside them (`op=provenancechain`,
   `provenanceroute`, `provenanceroutes`; N512). attestation and provenance-routes are built directly after provenance,
   as the composition root builds them (provenance, attestation, provenance-routes). */
import { DatabaseSync } from "node:sqlite";
import { readModuleList } from "../../../src/setup-words/build.mjs";
import "./harness.mjs";
import { dispatch, controlPlaneRoutes } from "../../../src/store-door/dispatch.mjs";
import { recordOf } from "../../../src/record-core/index.mjs";
import { membershipOf, MODULE_ORDER } from "../../../src/membership/index.mjs";
import { credentialsOf } from "../../../src/credentials/index.mjs";
import { promotionOf } from "../../../src/promotion/index.mjs";
import { provenanceOf } from "../../../src/provenance/index.mjs";
import { provenanceOps } from "../../../src/provenance/ops.mjs";
import { attestationOf } from "../../../src/attestation/index.mjs";
import { provenanceRoutesOf, provenanceRouteOps } from "../../../src/provenance-routes/index.mjs";
import { OBSERVATION_LOG_MODULE } from "../../../src/observation-log/index.mjs";
import { promotionStep } from "../../../src/store-door/step.mjs";
import { calibrationOf } from "../../../src/calibration/index.mjs";
import { extractionOf } from "../../../src/extraction/index.mjs";
import { contentOf } from "../../../src/content/index.mjs";
import { entitiesOf } from "../../../src/entities/index.mjs";
import { connectionsOf } from "../../../src/connections/index.mjs";
import { progressionsOf } from "../../../src/progressions/index.mjs";
import { biasOf } from "../../../src/bias/index.mjs";
import { observationLogOf } from "../../../src/observation-log/index.mjs";
import { retrievalOf } from "../../../src/retrieval/index.mjs";
import { registerInquiryGrammar } from "../../../src/inquiry-grammar/index.mjs";
import { inquiryOf } from "../../../src/inquiry/index.mjs";
import { basisVersionsOf } from "../../../src/basis-versions/index.mjs";
import { contradictionOf } from "../../../src/contradiction/index.mjs";
import { aiRunsOf } from "../../../src/ai-runs/index.mjs";
import { aiUseOf } from "../../../src/ai-use/index.mjs";
import { answersOf } from "../../../src/answers/index.mjs";
import { runProductionsOf } from "../../../src/run-productions/index.mjs";
import { captureRequestsOf } from "../../../src/capture-requests/index.mjs";
import { intentOf } from "../../../src/intent/index.mjs";
import { captureOf, captureOps } from "../../../src/capture/index.mjs";
import { doorbellOf, doorbellOps } from "../../../src/doorbell/index.mjs";
import { instanceSetupOf } from "../../../src/setup.mjs";
/** @import { JsonObject } from "./harness.mjs" */
/** @import { AgentWorkerBinding } from "../../../src/ai-runs/index.mjs" */
/** @import { StepCheck, StepProjection } from "../../../src/promotion/index.mjs" */
/** @import { EvidenceBytes, MultipartUpload } from "../../../src/record-core/index.mjs" */

/** A value a column of these tests' tables holds, as node:sqlite hands it back: no table the record's modules write here
 *  holds a blob, and no integer is read as a bigint. @typedef {string | number | null} StoredValue */
/** A row a statement answers, column to value. @typedef {{readonly [column: string]: StoredValue}} StoredRow */
/** What node:sqlite binds to a statement's parameter. @typedef {null | number | bigint | string | Uint8Array} Bindable */
/**
 * workerd's cursor over a statement's rows: read by iterating it, by `toArray()` (the rows not yet read) or by `one()`
 * (the one row left, else it throws).
 * @typedef {{next: () => IteratorResult<StoredRow, undefined>, [Symbol.iterator]: () => Cursor, toArray: () => StoredRow[], one: () => StoredRow}} Cursor
 */
/** The storage's SQL: one statement with its bindings, answering a cursor; and the object's measured size, which a test
 *  sets (G42; 0 until it does). @typedef {{exec: (q: string, ...a: unknown[]) => Cursor, readonly databaseSize: number}} TestSql */
/**
 * The Durable Object's storage at the plane's shape: its SQL, a transaction as a savepoint, and an alarm that is never
 * set.
 * @typedef {Object} TestStorage
 * @property {TestSql} sql
 * @property {<T>(fn: () => T) => T} transactionSync runs `fn` as one savepoint, rolled back when it throws
 * @property {() => Promise<null>} getAlarm
 * @property {() => Promise<void>} setAlarm
 * @property {() => Promise<void>} deleteAlarm
 * @property {undefined} [storage] never present: a storage is not a Durable Object's state
 */
/**
 * The Durable Object's state the record's modules are made for: its storage, its id (equal to no other), and the
 * runtime's two hooks, run at once and ignored.
 * @typedef {Object} TestHost
 * @property {TestStorage} storage
 * @property {{equals: () => boolean, toString: () => string}} id
 * @property {<T>(fn: () => T) => T} blockConcurrencyWhile
 * @property {() => void} waitUntil
 */
/**
 * The in-memory evidence bucket, R2's shape: an object's size, its bytes read whole, and a write, which keeps the bytes
 * of an `ArrayBuffer` or a byte view (any other value is kept as no bytes); it has no multipart upload.
 * @typedef {Object} TestBucket
 * @property {(k: string) => Promise<{size: number} | null>} head
 * @property {(k: string) => Promise<{arrayBuffer: () => Promise<ArrayBuffer>} | null>} get
 * @property {(k: string, b: EvidenceBytes) => Promise<{}>} put
 * @property {(key: string) => Promise<MultipartUpload>} [createMultipartUpload] never present
 */
/**
 * The Worker environment each module is handed: the record-object binding, whose id is the name it is asked for; the
 * evidence bucket; the instance's name; and, unbound here, the bindings the modules read where they are bound.
 * @typedef {Object} TestEnv
 * @property {{idFromName: (name: string) => string}} STORE
 * @property {TestBucket} CAPTURES
 * @property {string} INSTANCE_NAME
 * @property {unknown} [STORE_LOCATION]
 * @property {unknown} [STORE_GENERATION]
 * @property {AgentWorkerBinding} [AGENT_WORKER]
 * @property {unknown} [INSTANCE_AI_TOKEN]
 * @property {unknown} [AI_RUN_LEASE_MS]
 * @property {unknown} [AI_RUN_DISPATCH_WAIT_MS]
 * @property {unknown} [CIVICSMITH_TEST_INSTANCE]
 * @property {unknown} [BIAS_DEBT_DELAY_MS]
 * @property {unknown} [BIAS_DEBT_BATCH]
 */
/** The step a suite registers in place of this module's own, or a probe beside it (promotion R39).
 *  @typedef {{check?: StepCheck | null, project?: StepProjection | null}} TestStep */
/**
 * What a suite asks of `record`: whether this module's promotion step is registered (`true`), or a step of the suite's
 * own in its place; the probes registered beside it, by module; and the seal secret credentials is built with.
 * @typedef {Object} RecordOptions
 * @property {boolean | TestStep} [step]
 * @property {{readonly [module: string]: TestStep}} [probes]
 * @property {string | null} [sealSecret]
 */
/** The door's answer as a test reads it: the status, and the body parsed as JSON, always an object as the door builds it
 *  (its envelope, its refusals, a route's own refusal). @typedef {{status: number, json: JsonObject}} DoorReply */

/** @param {unknown} v @returns {Bindable} */
const bind = (v) => (v === undefined ? null : typeof v === "boolean" ? (v ? 1 : 0) : /** @type {Bindable} a binding a module of the record hands its SQL, which node:sqlite judges as given */ (v));
/** @param {StoredRow[]} rows @returns {Cursor} */
function cursor(rows) {
  let i = 0;
  /** @type {Cursor} */
  const c = {
    next() {
      const value = rows[i];
      if (i < rows.length && value !== undefined) { i++; return { done: false, value }; }
      return { done: true, value: undefined };
    },
    [Symbol.iterator]() { return c; },
    toArray() { const out = rows.slice(i); i = rows.length; return out; },
    one() {
      const rest = c.toArray();
      const only = rest[0];
      if (rest.length !== 1 || only === undefined) throw new Error(`expected one row, got ${rest.length}`);
      return only;
    },
  };
  return c;
}

/* R42: the order promotion ranks its steps by, as the composition root gives it: the modules' total order with this
   module's step at the rank `legacy-store`'s step had, after every module of layers 1-10 and before the first module of
   layer 11 in `build/modules.json` (`wizard-scripts` since N544; N548). */
const LAYERS = readModuleList();
const firstLater = (LAYERS.modules || LAYERS).find((m) => m.layer > 10 && m.id !== "control-plane");
if (!firstLater) throw new Error("the module list holds no module after layer 10");
export const FIRST_LATER = firstLater.id;
export const STEP_ORDER = Object.freeze((() => {
  const o = MODULE_ORDER.filter((m) => m !== "control-plane");
  const at = o.indexOf(FIRST_LATER);
  return [...o.slice(0, at), "control-plane", ...o.slice(at)];
})());

/* capture's instance, handed to doorbell and observation-log, meets neither one's stated kind of it (doorbell's `DoorbellCapture`: the
   evidence bucket `CAPTURES`; observation-log's `CaptureDep`: `on`'s listener), and the door's body meets capture's map's stated `OpsFields`
   only once read (store-assembly hands it on unstated too): left unstated (ARCH, "A conversion leaves unstated what a provider cannot yet take") */
/** @param v */
const unstated = (v) => v;

/** A record and its door. `go(path, method, body)` asks the door; `ctx` and `db` are the object's.
 *  @param {RecordOptions} [options] */
export async function record({ step = false, probes = {}, sealSecret = null } = {}) {
  const db = new DatabaseSync(":memory:");
  /** @type {TestSql} */
  const sql = {
    exec(q, ...a) {
      const st = db.prepare(q);
      if (!st.columns().length) { st.run(...a.map(bind)); return cursor([]); }
      const rows = st.all(...a.map(bind)).map((r) => ({ ...r }));
      return cursor(/** @type {StoredRow[]} the rows of the tables the record's modules write, none a blob */ (rows));
    },
    get databaseSize() { return size; },
  };
  let size = 0;   /* G42: settable, so a test sets the object's measured size (`setSize(n)`) */
  let n = 0;
  /** @template T @param {() => T} fn @returns {T} */
  const transactionSync = (fn) => {
    const sp = `sp${n++}`;
    db.exec(`SAVEPOINT ${sp}`);
    try { const r = fn(); db.exec(`RELEASE ${sp}`); return r; }
    catch (e) { db.exec(`ROLLBACK TO ${sp}`); db.exec(`RELEASE ${sp}`); throw e; }
  };
  const objects = new Map(/** @type {Array<[string, Uint8Array]>} */ ([]));
  const bucket = {
    /** @param {string} k @returns {Promise<{size: number} | null>} */
    async head(k) { const b = objects.get(k); return objects.has(k) && b ? { size: b.length } : null; },
    /** @param {string} k @returns {Promise<{arrayBuffer: () => Promise<ArrayBuffer>} | null>} */
    async get(k) { const b = objects.get(k); return b ? { arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) } : null; },
    /** @param {string} k @returns {Promise<{}>} `b` left unstated: it keeps the bytes of an `ArrayBuffer` or a byte view, and any other value (a string, a stream) as no bytes, so it takes less than the `EvidenceBytes` it is handed */
    async put(k, b) { objects.set(k, new Uint8Array(b)); return {}; },
  };
  /** @type {TestHost} */
  const ctx = { storage: { sql, transactionSync, getAlarm: async () => null, setAlarm: async () => {}, deleteAlarm: async () => {} },
                id: { equals: () => false, toString: () => "do" }, blockConcurrencyWhile: (fn) => fn(), waitUntil() {} };
  /** @type {TestEnv} */
  const env = { STORE: { idFromName: (x) => x }, CAPTURES: bucket, INSTANCE_NAME: "test" };
  /* ai-runs states its env's STORE as a StoreBinding with `get` and a typed id, which its code reads only in a try and
     after a typeof check; the stand-in above meets its code, not that statement, so it is handed on unstated until
     ai-runs states its own code (ARCH #72, 10 Dec 2026: "A conversion leaves unstated what a provider cannot yet take"). */
  /** @type {any} */
  const runsEnv = env;
  /* built in the composition root's order, each module the promotion's steps reach registering at start */
  const record = recordOf(ctx, { evidence: bucket, evidencePrefix: () => "bio/captures/" });
  const promotion = step ? promotionOf(ctx, { order: STEP_ORDER }) : promotionOf(ctx);
  /* T34 (R57): credentials built first with a seal secret when a suite asks for one, so accounts can be held */
  if (sealSecret) credentialsOf(ctx, { record, sealSecret });
  /* provenance made with no deps: it reads neither a signing key nor an instance name (its `ProvenanceDeps`) */
  observationLogOf(ctx, { extraction: null, provenance: provenanceOf(ctx) });
  /* N512: provenance's split, each built after provenance in the module order */
  attestationOf(ctx, { record, provenance: provenanceOf(ctx), signingKey: null });
  provenanceRoutesOf(ctx, { record, promotion, instanceName: "test" });
  /* extraction's own instance, which content holds as its `extraction` (the same object), listened to by the log */
  const extraction = extractionOf(ctx, { env, promotion, calibration: calibrationOf(ctx) });
  contentOf(ctx, { extraction });
  observationLogOf(ctx).listenTo(extraction);
  observationLogOf(ctx).attachMeaning({ entities: entitiesOf(ctx) });
  const retrieval = retrievalOf(ctx, { now: () => Date.now() });
  registerInquiryGrammar(record);
  basisVersionsOf(ctx, { retrieval });
  /* ai-use (T41-22; plane R31): the one instance every reader of AI use shares, built before ai-runs reads it */
  aiUseOf(ctx);
  /* answers (its R30 `askAccount`, which store-door R10 asks before a draft) reads the account through credentials, handed
     as plane hands it */
  answersOf(ctx, { credentials: credentialsOf(ctx) });
  aiRunsOf(ctx, runsEnv);
  observationLogOf(ctx).attachMeaning({ connections: connectionsOf(ctx, { env }) });
  biasOf(ctx, { env });
  runProductionsOf(ctx, { aiRuns: aiRunsOf(ctx, runsEnv) });
  intentOf(ctx);
  /* R42: where the composition root registers the step, after layer 10's modules are built and before capture */
  if (step) {
    for (const [module, p] of Object.entries(probes)) promotion.registerStep(module, p);
    promotion.registerStep("control-plane", typeof step === "object" ? step : promotionStep(ctx));
  }
  const capture = captureOf(ctx, { env });
  /* T42 (N826): the doorbell, built on capture's instance for the storage as the composition root builds it; its routes
     (the knock, the inbox, the doorbell's own pull) answer for the doorbell's, not capture's copy */
  doorbellOf(ctx, { capture: unstated(capture) });
  captureRequestsOf(ctx, { env, storeName: () => "bio", now: () => Date.now(), runs: aiRunsOf(ctx, runsEnv), aiRuns: aiRunsOf(ctx, runsEnv) });
  observationLogOf(ctx).listenToCapture(unstated(capture));
  /* the migration pass, in the composition root's order, for every owner this module uses (host-governor's tables are
     made by capture's own governor) */
  record.migrate();
  for (const m of [calibrationOf(ctx), membershipOf(ctx), credentialsOf(ctx), provenanceOf(ctx), provenanceRoutesOf(ctx), contentOf(ctx), connectionsOf(ctx),
                   basisVersionsOf(ctx), inquiryOf(ctx), captureOf(ctx), extractionOf(ctx), observationLogOf(ctx), runProductionsOf(ctx),
                   captureRequestsOf(ctx), aiRunsOf(ctx, runsEnv), entitiesOf(ctx), contradictionOf(ctx), progressionsOf(ctx), biasOf(ctx),
                   intentOf(ctx), retrievalOf(ctx)]) m.migrate();
  /* instance-setup started, as the composition root starts it: it provides the producing group a promotion reads */
  await instanceSetupOf(ctx, env).start();
  const store = { routes: (/** @type {URL} */ url, /** @type {unknown} */ body) => ({ ...captureOps(captureOf(ctx), url, unstated(body), env),
                                            ...doorbellOps(doorbellOf(ctx), url, body),
                                            ...(step ? provenanceOps(provenanceOf(ctx), url, body, { observer: OBSERVATION_LOG_MODULE }) : {}),
                                            ...(step ? provenanceRouteOps(provenanceRoutesOf(ctx), url, body) : {}),
                                            ...controlPlaneRoutes(ctx, url, body) }),
                  membership: () => membershipOf(ctx) };
  /** @param {string} path @param {string} [method] @param {unknown} [body] @returns {Promise<DoorReply>} */
  const go = async (path, method = "GET", body) => {
    /** @type {Response} */
    const r = await dispatch(new Request(`http://do/${path}`, body === undefined ? { method } : { method, body: JSON.stringify(body) }), store);
    return { status: r.status, json: /** @type {JsonObject} the door's own answer, a JSON object as it builds it */ (await r.json()) };
  };
  return { ctx, db, env, go, objects, promotion, setSize: (/** @type {number} */ n) => { size = n; } };
}
