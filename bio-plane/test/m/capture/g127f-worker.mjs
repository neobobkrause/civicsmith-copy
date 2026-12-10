/* The Worker the platform check of capture R113 (G127f) runs under Miniflare: a minimal Durable Object over REAL DO SQLite and a REAL R2 bucket binding that holds
   capture's `Capture` as the plane's store does (record-core's tables, the evidence bucket, capture's own tables), with the real provenance over the same storage and the governor stood in
   (this check is of the multipart path, not of provenance). One command per request, so the parts of one upload arrive in separate requests, as they do from
   a browser; the object lives between them. A test helper, not product code. */
import { DurableObject } from "cloudflare:workers";
import { Capture } from "../../../src/capture/index.mjs";
import { recordOf } from "../../../src/record-core/index.mjs";
import { membershipOf } from "../../../src/membership/index.mjs";
import { credentialsOf } from "../../../src/credentials/index.mjs";
import { provenanceOf } from "../../../src/provenance/index.mjs";
/** @import { EvidenceBucket, Row } from '../../../src/record-core/index.mjs' */
/** @import { PartedBucket } from '../../../src/capture/index.mjs' */
/** @import { CaptureGovernor } from '../../../src/acquisition/index.mjs' */

/** What the probe reads of the R2 bucket beside what capture asks of it: an object's size, and the keys under a prefix.
 *  @typedef {{head: (key: string) => Promise<{size: number} | null>, list: (o: {prefix: string}) => Promise<{objects: {key: string}[]}>}} ProbeBucketReads */
/** The evidence bucket binding, as record-core, capture and the probe read it. @typedef {ProbeBucketReads & EvidenceBucket & PartedBucket} ProbeBucket */
/** The Durable Object's SQL: a statement's rows, read once. @typedef {{exec(query: string, ...bindings: unknown[]): Iterable<Row, undefined, undefined>, readonly databaseSize?: number}} ProbeSql */
/** The Durable Object's storage: its SQL and its transaction. @typedef {{sql: ProbeSql, transactionSync: <T>(fn: () => T) => T, storage?: undefined}} ProbeStorage */
/** The Durable Object's state, as the probe reads it. @typedef {{storage: ProbeStorage}} ProbeState */
/** The probe object's environment: the evidence bucket. @typedef {{CAPTURES: ProbeBucket}} ProbeEnv */
/** A probe object's id. @typedef {{toString: () => string}} ProbeId */
/** The probe object's stub. @typedef {{fetch: (request: Request) => Promise<Response>}} ProbeStub */
/** The Worker's environment: the probe objects' namespace. @typedef {{PROBE: {idFromName: (name: string) => ProbeId, get: (id: ProbeId) => ProbeStub}}} WorkerEnv */
/** The ceilings a `begin` may lower (capture's `UploadBounds`, R86, R111). @typedef {{readonly capture?: number | null | undefined, readonly request?: number | null | undefined, readonly part?: number | null | undefined}} ProbeBounds */
/** What `begin` is sent (the probe's own request body): the upload's digest, size and statement, and its ceilings.
 *  @typedef {{sha256?: unknown, bytes?: unknown, statement?: unknown, name?: unknown, type?: unknown, by?: unknown, bounds?: ProbeBounds | null | undefined, key?: ((digest: string) => string) | null | undefined}} BeginBody */
/** What `complete` is sent (the probe's own request body): the upload and its parts. @typedef {{upload?: unknown, parts?: unknown}} CompleteBody */

/** @param {string} d @returns {string} */
const KEY = (d) => `bio/captures/${d}`;
/* The governor capture holds: the probe's commands (a parted upload) fetch nothing, so none reaches it; each member throws. */
/** @returns {CaptureGovernor} */
const unreachedGovernor = () => ({
  governorAdmit() { throw new Error("probe: the governor's governorAdmit was reached"); },
  governorReport() { throw new Error("probe: the governor's governorReport was reached"); },
  governorConfig() { throw new Error("probe: the governor's governorConfig was reached"); },
  isHeld() { throw new Error("probe: the governor's isHeld was reached"); },
});

export class Probe extends DurableObject {
  /** @param {ProbeState} ctx @param {ProbeEnv} env */
  constructor(ctx, env) {
    super(ctx, env);
    /** the state the base keeps @type {ProbeState} */
    this.ctx;
    /** the environment the base keeps @type {ProbeEnv} */
    this.env;
    const core = recordOf(ctx, { evidence: env.CAPTURES, evidencePrefix: "bio/captures/" });
    core.migrate();
    membershipOf(ctx, { record: core }).migrate();
    const credentials = credentialsOf(ctx, { record: core });
    credentials.migrate();
    const provenance = provenanceOf(ctx, { record: core, membership: membershipOf(ctx, { record: core }) });
    provenance.migrate();
    /** @type {Capture} */
    this.c = new Capture(ctx.storage, { record: core, env: { ...env, INSTANCE_NAME: "probe", VERSION: "0" }, governor: unreachedGovernor(), provenance, credentials });
    this.c.migrate();
    this.c.evidenceKey = KEY;
    /** @type {string} */
    this.inst = crypto.randomUUID();   /* which in-memory object answered: it changes when workerd took the object out of memory */
  }

  /** @param {Request} request @returns {Promise<Response>} */
  async fetch(request) {
    const url = new URL(request.url), q = (/** @type {string} */ k) => url.searchParams.get(k);
    const by = q("by") || "m1";
    /* the probe's own request body, as the check sends it */
    const json = async () => await request.json();
    /** @type {unknown} */
    let out;
    if (q("cmd") === "begin") { const b = /** @type {BeginBody} the probe's own request body */ (await json()); out = await this.c.beginPartedUpload({ ...b, by, bounds: b.bounds ?? null }); }
    else if (q("cmd") === "part")
      out = await this.c.putUploadPart({ upload: q("upload"), index: Number(q("index")), sha256: q("sha256"), bytes: request.body, by,
                                         declared: request.headers.has("content-length") ? Number(request.headers.get("content-length")) : null });
    else if (q("cmd") === "complete") { const b = /** @type {CompleteBody} the probe's own request body */ (await json()); out = await this.c.completePartedUpload({ upload: b.upload, parts: b.parts, by, at: "2026-10-24T12:00:00Z" }); }
    else if (q("cmd") === "abort") out = await this.c.abortPartedUpload({ upload: q("upload"), by });
    else if (q("cmd") === "state") {
      const h = await this.env.CAPTURES.head(KEY(String(q("sha256"))));
      const listed = await this.env.CAPTURES.list({ prefix: "bio/captures/" });
      out = { ok: true, inst: this.inst, size: h ? h.size : null, objects: listed.objects.map((o) => o.key), receipts: [...this.ctx.storage.sql.exec(`SELECT capture_sha FROM captured_locators`)].map((r) => r.capture_sha),
              rows: [...this.ctx.storage.sql.exec(`SELECT count(*) AS n FROM parted_uploads`)][0]?.n };
    // fixtures-own: harness the probe Worker's own reply to a command it was not sent, not any module's answer
    } else out = { ok: false, reason: "UNKNOWN_COMMAND" };
    return new Response(JSON.stringify(out), { headers: { "content-type": "application/json" } });
  }
}

export default {
  /** @param {Request} request @param {WorkerEnv} env @returns {Promise<Response>} */
  async fetch(request, env) { return env.PROBE.get(env.PROBE.idFromName("one")).fetch(request); },
};
