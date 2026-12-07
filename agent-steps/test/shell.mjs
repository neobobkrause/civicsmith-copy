/* A test shell for `agent-steps` (R43): the least a caller must be to drive `driveHarness`. NOT a `.test.mjs`: a fixture
 * the suites share. It answers `POST /run` from a body the way the Worker shell's wire does (the fields the suites read,
 * under the wire's names), so a suite moved from `agent-worker` drives `driveHarness` through `fetch(request, env)`
 * unchanged but for its import. It imports nothing of `agent-worker` (P4). The suites that assert the shell's own wire
 * (R28's answer in full, the body checks, the cascade) stay in `agent-worker`; its sentences are not copied here (K3810):
 * the host's refusals carry codes and the facts the shell hands in, and no prose. */
import { driveHarness, modelHalf, MAX_STEPS, SEGMENT_END_BY } from "../src/index.mjs";
import { segmentMeter, DEFAULT_MAX_SEGMENT_BYTES } from "../../agent-model/src/model.mjs";
import { member } from "../src/kinds.mjs";
/** @import { Json, JsonList, JsonObject } from '../../agent-harness/src/harness.mjs' */
/** @import { Asked, Host, PlaneBody, Refused } from '../src/kinds.mjs' */

/**
 * @typedef {Object} PlaneInit a request to the stub plane: its method, headers and body
 * @property {string} [method]
 * @property {Record<string, string>} headers
 * @property {string} [body]
 */
/**
 * @typedef {Object} ShellEnv the test shell's `env`: the plane's binding, the clock and the segment's bounds
 * @property {{fetch: (url: string, init: PlaneInit) => Promise<Response>}} PLANE
 * @property {(() => number) | null | undefined} [CLOCK]
 * @property {Json | undefined} [MAX_TURNS_PER_SEGMENT]
 * @property {Json | undefined} [MAX_SEGMENT_BYTES]
 * @property {Json | undefined} [VERSION]
 */
/**
 * @typedef {{[key: string]: Json | undefined, store?: string | null, run_id: string, credential?: string | null,
 *   account?: JsonObject | null, turns?: Json, judgements?: Json, max_steps?: Json}} RunBody a `/run` body, as the
 *   suites send it
 */

const PLANE_ORIGIN = "http://plane";
/** @param {Json} obj @param {number} [status] @returns {Response} */
export const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { "content-type": "application/json" } });
/** @param {string} code @param {string} detail @param {number} status @param {JsonObject} [extra] @returns {Response} */
const refusal = (code, detail, status, extra) => {
  /** @type {JsonObject} */
  const said = { ok: false, reason: code, code, detail, worker: "test-shell" };
  for (const [k, v] of Object.entries(extra || {})) said[k] = v;
  return json(said, status);
};

/**
 * @param {ShellEnv} env @param {string} op @param {string | null | undefined} credential
 * @param {string | null | undefined} store @param {JsonObject | null} [query] @param {Json} [body]
 * @returns {Promise<Asked>}
 */
export async function askPlane(env, op, credential, store, query = null, body = null) {
  let url = `${PLANE_ORIGIN}/?op=${op}${store == null ? "" : `&store=${encodeURIComponent(store)}`}`;
  for (const [k, v] of Object.entries(query || {})) if (v != null && v !== "") url += `&${k}=${encodeURIComponent(String(v))}`;
  /** @type {Record<string, string>} */
  const headers = {};
  if (credential) headers.authorization = `Bearer ${credential}`;
  /** @type {PlaneInit} */
  let init = { headers };
  if (body != null) {
    /** @type {Record<string, string>} */
    const posted = { ...headers };
    posted["content-type"] = "application/json";
    init = { method: "POST", headers: posted, body: JSON.stringify(body) };
  }
  /** @type {Response} */
  let res;
  try {
    res = await env.PLANE.fetch(url, init);
  } catch (e) {
    const said = e && typeof e === "object" && "message" in e ? e.message : undefined;
    return { reached: false, detail: String(said || e).slice(0, 200) };
  }
  /** @type {Json} */
  let parsed = null;
  /* The stub plane answers JSON: its parsed body is plain JSON. */
  try { parsed = /** @type {Json} */ (await res.json()); } catch { parsed = null; }
  if (parsed == null) return { reached: false, detail: `unreadable answer ${res.status}` };
  return { reached: true, status: res.status, body: parsed };
}

/** The host (R43): the six functions, exactly. */
/** @type {Readonly<Host<ShellEnv>>} */
export const HOST = Object.freeze({
  askPlane, refusal,
  planeSilent: (/** @type {Asked} */ asked) => refusal("PLANE_SILENT", "plane silent", 502, { detail_from_binding: asked.detail }),
  planeRefused: (/** @type {string} */ runId, /** @type {string | null | undefined} */ store, /** @type {PlaneBody} */ asked) => json({ ok: false, reason: "PLANE_REFUSED", code: "PLANE_REFUSED", worker: "test-shell", run_id: runId, store,
    detail: "plane refused", plane_status: asked.status, plane: asked.body }, 403),
  modelSilent: (/** @type {JsonObject} */ silent, /** @type {string} */ runId) => refusal("MODEL_SILENT", "model silent", 502, { run_id: runId, detail_from_model: silent?.detail ?? null }),
  modelRefused: (/** @type {JsonObject} */ refused, /** @type {string} */ runId) => refusal("MODEL_REFUSED", "model refused", 502, { run_id: runId, model_status: refused?.status ?? null,
    model_error: refused?.type ?? null, model_message: refused?.message ?? null }),
});

/** @param {JsonObject | null} account @returns {JsonObject} */
const referenceOf = (account) => {
  /** @type {JsonObject} */
  let reference;
  if (member(account, "kind") === "signin") reference = { kind: "signin", member: member(account, "member"), secret: member(account, "secret") };
  else reference = { kind: "apikey", key: member(account, "secret") };
  return reference;
};
/** @param {Refused[] | undefined} list @returns {JsonList} */
const refusalCodes = (list) => {
  /** @type {JsonList} */
  const codes = [];
  for (const r of list || []) { const c = r && (r.code ?? r.reason); if (typeof c === "string" && c && !codes.includes(c)) codes.push(c); }
  return codes;
};

/** A list as plain JSON, or none. @param {ReadonlyArray<Json> | undefined} xs @returns {JsonList | undefined} */
const listOf = (xs) => (xs ? [...xs] : undefined);

/** One segment over `driveHarness` with `host`, answered under the wire's names (test fixture; not the shell's R28). */
/**
 * @param {Readonly<Host<ShellEnv>>} host @param {ShellEnv} env @param {RunBody} body @param {{runner?: object | null}} [opts]
 * @returns {Promise<Response>}
 */
export async function runSegment(host, env, body, { runner = null } = {}) {
  const store = body.store, runId = body.run_id, credential = body.credential, account = body.account ?? null;
  const bound = Number(env.MAX_TURNS_PER_SEGMENT) > 0 ? Number(env.MAX_TURNS_PER_SEGMENT) : 120;
  const requested = body.turns == null ? bound : Number(body.turns);
  const bytesBound = Number(env.MAX_SEGMENT_BYTES) > 0 ? Number(env.MAX_SEGMENT_BYTES) : DEFAULT_MAX_SEGMENT_BYTES;
  const meter = segmentMeter({ turnsBound: requested, bytesBound });
  const modelMode = !Array.isArray(body.judgements);
  const model = modelMode ? modelHalf({ reference: referenceOf(account), runner, meter, suggestions: account?.suggestions, traced: {} }) : null;
  const progress = { started: false };
  const drive = await driveHarness(host, env, {
    runId, store, credential, account, model, judgements: Array.isArray(body.judgements) ? body.judgements : [],
    maxSteps: Number(body.max_steps) > 0 ? Math.min(Number(body.max_steps), MAX_STEPS) : MAX_STEPS, deadline: null, progress,
  });
  if (drive.refusal) return drive.refusal;
  /** @type {JsonObject} */
  const end = { ...drive.segmentEnd };
  end.refusals = refusalCodes(drive.refusals);
  if (end) await askPlane(env, "airuntick", credential, store, null, { run: runId, segment_end: end }).catch(() => null);
  const t = drive.target, f = drive.fanout;
  /** @type {JsonObject | undefined} */
  let target;
  if (t) target = { id: t.id, basis: t.basis };
  /** @type {JsonObject | undefined} */
  let fanout;
  if (f) fanout = { of_pass: f.of_pass, levels: [...f.levels], scope: [...f.scope], contracts: f.contracts };
  return json({
    ok: true, run_id: runId, store, stage: "harness", turns_run: meter.turns, judgement_source: modelMode ? "model" : "body",
    mode: drive.mode, trace: listOf(drive.trace), passes: drive.passes, ended: drive.ended, logged: drive.logged,
    log_refused: listOf(drive.logRefused), present_unbacked: drive.presentUnbacked, submitted: drive.submitted, refusals: listOf(drive.refusals),
    adjusted: drive.adjusted, verbatim_resubmits: drive.verbatimResubmits, resumed_from: drive.resumedFrom, target,
    fanout, reports_taken: drive.reportsTaken, reports_refused: drive.reportsRefused,
    citations_reread: drive.citationsReread, holdings: drive.holdings, budget: listOf(drive.budget),
    segment: { turns_requested: requested, turns_run: meter.turns, bytes_sent: meter.bytes, bytes_bound: bytesBound, stopped: drive.segmentStopped ?? null },
  });
}

export { SEGMENT_END_BY };
/* A suite's `/run` request carries a JSON body of the wire's names. */
export default { fetch: async (/** @type {Request} */ req, /** @type {ShellEnv} */ env) => runSegment(HOST, env, /** @type {RunBody} */ (await req.json())) };
