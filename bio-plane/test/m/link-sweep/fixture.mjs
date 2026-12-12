/* link-sweep over the modules it uses, each the real one where it writes or reads the record (record-core, membership,
   promotion, provenance, capture, observation-log), on a real SQLite
   database (node:sqlite) standing in for a Durable Object's storage, under the real `monitoring` (its R65 `sweepHost`, R66
   `registerSweep`). What stands in, and why: monitoring's own later readers it is handed (intent, publication) are
   absent, since no sweep reads them; project-stage's R1 (`stages` maps a
   project to its stage, for R4's closed test); the host governor, host-governor's own class with its admission, its report
   and its held read replaced, which records every call and admits at once; the evidence bucket, an
   in-memory R2 stand-in. A test scripts capture's `acquire` on the instance where it says so. Every test drives
   `link-sweep` at its interface. */
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { recordOf, RECORD_SCHEMA } from "../../../src/record-core/index.mjs";
import { membershipOf } from "../../../src/membership/index.mjs";
import { promotionOf } from "../../../src/promotion/index.mjs";
import { observationLogOf } from "../../../src/observation-log/index.mjs";
import { provenanceOf } from "../../../src/provenance/index.mjs";
import { HostGovernor, GOVERNOR } from "../../../src/host-governor/index.mjs";
import { captureOf } from "../../../src/capture/index.mjs";
import { acquireRefusals } from "../acquisition/fixtures.mjs";
import { captureRequestsOf } from "../../../src/capture-requests/index.mjs";
import { linkSweepOf, DECLARED_OPS } from "../../../src/link-sweep/index.mjs";
import { parseFrontmatter } from "../../../src/record-grammar/index.mjs";
import { monitoringOf, MONITOR_PAUSE_SETTING as PAUSE_SETTING } from "../../../src/monitoring/index.mjs";
/** @import { LinkSweep } from '../../../src/link-sweep/sweep.mjs' */
/** @import { BundleImage, EvidenceBucket } from '../../../src/record-core/index.mjs' */
/** @import { CaptureRequests } from '../../../src/capture-requests/index.mjs' */
/** @import { PromoteAnswer } from '../../../src/promotion/index.mjs' */

/** A provider's answer, or a value past its stated kind, handed as it is: its kind left unstated until the provider takes what
 *  this file hands (ARCH, PR 2039: a conversion leaves unstated what a provider cannot yet take). @param v */
const unstated = (v) => v;

/** A value a column of this storage's tables holds, as node:sqlite hands it back (no table here holds a blob).
 *  @typedef {string | number | bigint | null} StoredValue */
/** A row a statement answers, column to value. @typedef {{readonly [column: string]: StoredValue}} StoredRow */
/** What node:sqlite binds to a statement's parameter. @typedef {null | number | bigint | string | Uint8Array} Bindable */
/**
 * workerd's cursor over a statement's rows (K316): read by iterating it, by `next()`, by `toArray()` (the rows not yet
 * read) or by `one()` (the next row, or null when none is left).
 * @typedef {{[Symbol.iterator]: () => Iterator<StoredRow, undefined, undefined>, next: () => IteratorResult<StoredRow, undefined>,
 *            toArray: () => StoredRow[], one: () => StoredRow | null}} Cursor
 */
/** The storage's SQL: one statement with its bindings, answering a cursor. @typedef {{exec: (q: string, ...args: unknown[]) => Cursor}} TestSql */
/**
 * The stand-in storage: its SQL, the node:sqlite database under it (`db`) for a test's own statements, and a
 * transaction as a savepoint.
 * @typedef {Object} TestStorage
 * @property {DatabaseSync} db
 * @property {TestSql} sql
 * @property {<T>(fn: () => T) => T} transactionSync runs `fn` as one savepoint, rolled back when it throws
 * @property {undefined} [storage] none: this is the storage, not a Durable Object's state
 */
/** An object the bucket holds, as `get` answers it. @typedef {{key: string, size: number, arrayBuffer: () => Promise<ArrayBuffer>}} HeldObject */
/** The evidence bucket stand-in, record-core's `EvidenceBucket` (the R2 binding's shape, no multipart upload), with what it
 *  holds by key. @typedef {EvidenceBucket & {held: Map<string, Uint8Array>}} TestBucket */
/** What the module's scope check (R12) answers: why an address is refused, or the sweep's scope.
 *  @typedef {{ok: false, reason: string, detail?: string, scope?: undefined} | {ok: true, scope: string[], reason?: undefined, detail?: undefined}} ScopeAnswer */
/** The scope check the module registers with capture-requests (R12; capture-requests R45), as a test calls it.
 *  @typedef {(a: {sweep?: string | null, locators?: readonly string[], run?: string | null, target?: string | null}) => ScopeAnswer} ScopeCheck */
/** What a test's own capture-requests wrapper recorded: each registration the real one accepted.
 *  @typedef {{module: string, fn: ScopeCheck}} Registration */
/** A bundle's file as a test promotes it, inline. @typedef {{path: string, text: string, bytes: number, sha256: string}} InlineBundleFile */
/** A bundle's file as a test promotes it, a blob's reference. @typedef {{path: string, blobSha: string | null, sha256: string, bytes: number | undefined}} BlobBundleFile */
/** A bundle's file as a test promotes it: inline `text`, or a blob's reference. @typedef {InlineBundleFile | BlobBundleFile} BundleFile */
/** A register entry as a test promotes it. @typedef {{sha256: string, path: string, encoding: string, bytes: number}} RegisterEntry */
/** A sweep's fields as a test writes them into `data/gathering.json` (R1), any of them a test's own. @typedef {{[field: string]: unknown}} SweepFields */
/** What a test hands `world`: whether the evidence bucket is held, and the capture-requests link-sweep is handed (absent: the
 *  real one, recorded; null: none). @typedef {{evidence?: boolean, captureRequests?: null}} WorldOptions */
/** The project-stage stand-in (its R1): each call recorded, the stage `stages` names, else forming.
 *  @typedef {{calls: Array<{project: string, viewer?: string}>, projectStage: (a: {project: string, viewer?: string}) => {project: string, stage: string}}} ProjectStageStandIn */
/** What link-sweep hands capture's `acquire` beside the body (R5, R6): the request's address, purpose, origin and scope, and the
 *  digest of the capture it holds, where it holds one.
 *  @typedef {{cls: string, member: boolean, captureRequest: {locator: string, purpose: string, agent: null, render: boolean,
 *            origin: {kind: string, matched_sweep: string, deeming_actor: string}, scope: string[], heldSha?: string}}} SweepAcquireOpts */
/** One scripted address: a capture of `body` (its `type`; `existed` as capture answers it), a refusal with status `fail`, a
 *  redirect out of scope to `redirect`, or `governed`. @typedef {{body?: string, type?: string, existed?: boolean, fail?: number,
 *  redirect?: string, governed?: boolean}} SiteEntry */
/** One seed of a run (R5): its outcome, and what the outcome carries. @typedef {{seed: string, outcome: string, sha?: string, file?: string,
 *  why?: unknown, unread?: string, target?: string | null, reason?: string, reachability?: unknown}} RunSeed */
/** A run's `detail` (R5-R8, R10), as the module writes it into its own `sweep_runs`.
 *  @typedef {{seeds: RunSeed[], candidates: number, matched: number, documents: Array<{address: string, bundle: string}>,
 *            skipped: {already_swept: number, already_held: number, budget_spent: number}, excluded: Array<{address: string, format: string}>,
 *            failed: Array<{address: string, reason: string, detail?: unknown}>, redirected: Array<{address: string, target: string | null}>,
 *            cut: number, budget: {per_run: number, requests: number}, note?: string}} RunDetail */
/** A `sweep_runs` row (the module's own table), its `detail` decoded. @typedef {{readonly [column: string]: unknown, detail: RunDetail}} RunRow */

/** @param {unknown} v @returns {Bindable} */
const bind = (v) => (v === undefined ? null : typeof v === "boolean" ? (v ? 1 : 0) : /** @type {Bindable} a test's own binding, which node:sqlite judges */ (v));
/** A Durable Object's storage over an in-memory SQLite database (the plane's cursor shape, K316, K313). @returns {TestStorage} */
export function storage() {
  const db = new DatabaseSync(":memory:");
  let n = 0;
  /** @param {StoredRow[]} rows @returns {Cursor} */
  const cursor = (rows) => { const it = rows[Symbol.iterator]();
    return { [Symbol.iterator]() { return it; }, next: () => it.next(), toArray: () => [...it],
             one: () => { const r = it.next(); return r.done ? null : r.value; } }; };
  /** @type {TestSql} */
  const sql = {
    exec(q, ...args) {
      /* the pattern's group always takes part in a match, so `?? ""` never applies */
      for (const m of String(q).matchAll(/\b(?:LIKE|GLOB)\s+'((?:[^']|'')*)'/gi))
        if (Buffer.byteLength(m[1] ?? "") > 50) throw new Error("LIKE or GLOB pattern too complex");
      const st = db.prepare(q);
      return cursor(st.columns().length ? /** @type {StoredRow[]} the rows of the tables these tests write, none a blob */ (st.all(...args.map(bind)).map((r) => ({ ...r }))) : (st.run(...args.map(bind)), []));
    },
  };
  return {
    db, sql,
    /** @template T @param {() => T} fn @returns {T} */
    transactionSync(fn) {
      const sp = `sp${n++}`;
      db.exec(`SAVEPOINT ${sp}`);
      try { const r = fn(); db.exec(`RELEASE ${sp}`); return r; }
      catch (e) { db.exec(`ROLLBACK TO ${sp}`); db.exec(`RELEASE ${sp}`); throw e; }
    },
  };
}

/** @param {string | Uint8Array} b @returns {string} */
export const sha = (b) => createHash("sha256").update(typeof b === "string" ? Buffer.from(b, "utf8") : Buffer.from(b)).digest("hex");
export const NOW_MS = Date.parse("2026-09-28T12:00:00Z");
export const NOW = "2026-09-20T00:00:00Z";
export const DAY = 86400000, WEEK = 7 * DAY;

/** An evidence bucket (the R2 binding's shape). @returns {TestBucket} */
export function bucket() {
  const held = new Map(/** @type {Array<[string, Uint8Array]>} */ ([]));
  /** @param {string} k @param {Uint8Array} b @returns {HeldObject} */
  const obj = (k, b) => ({ key: k, size: b.length,
    arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) });
  return {
    held,
    async head(k) { const b = held.get(k); return b !== undefined ? { key: k, size: b.length } : null; },
    async get(k) { const b = held.get(k); return b !== undefined ? obj(k, b) : null; },
    /* bytes, or a string or a stream, which `new Uint8Array` reads as a length, as it always has */
    async put(k, bytes) { held.set(k, typeof bytes === "string" || !("byteLength" in bytes) ? new Uint8Array(Number(bytes)) : new Uint8Array(bytes)); return { key: k }; },
  };
}

/** The host governor stand-in, as capture, capture-requests and monitoring reach host-governor's: its own class over no
 *  storage, with every admission and report recorded and admitted at once, and no host ever held. */
export class GovernorStandIn extends HostGovernor {
  /** Each call, its name then what it was handed. @type {Array<ReadonlyArray<unknown>>} */
  calls = [];
  /** Admitted with no wait, at host-governor's default appetite (its R3, R6).
   *  @param {{readonly host?: unknown} | null | undefined} q @returns {{admitted: true, wait_ms: number, appetite_per_min: number}} */
  governorAdmit(q) { this.calls.push(["admit", q?.host]); return { admitted: true, wait_ms: 0, appetite_per_min: GOVERNOR.defaultAppetitePerMin }; }
  /** Recorded as nothing, whatever the status (host-governor R10's answer).
   *  @param {{readonly host?: unknown, readonly status?: unknown} | null | undefined} r @returns {{recorded: true, ignored: number}} */
  governorReport(r) { this.calls.push(["report", r?.host, r?.status]); return { recorded: true, ignored: Number(r?.status) || 0 }; }
  /** @returns {boolean} never: the stand-in holds no host */
  isHeld() { return false; }
}
/** host-governor as capture reaches it, every call recorded. @returns {GovernorStandIn} */
export function governor() { return new GovernorStandIn(); }

/** The real capture-requests (its R45 slot answers `registerSweepScope(module, fn)`: one registration whoever makes it),
 *  wrapped only to record what it accepted, so a test reaches the registered check.
 *  @param {CaptureRequests} real */
export function recordingCaptureRequests(real) {
  /** @type {Registration[]} */
  const registered = [];
  return { registered,
    /** @param {string} module @param {ScopeCheck} fn */
    registerSweepScope(module, fn) {
    const r = real.registerSweepScope(module, fn);
    if (r && r.ok) registered.push({ module, fn });
    return r; } };
}

/** An information bundle; `lines` are extra front-matter lines.
 *  @param {string} id @param {string} locator @param {{lines?: string[]}} [options] @returns {string} */
export function infoMd(id, locator, { lines = [] } = {}) {
  return ["---", `id: ${id}`, "object_type: information", "schema: information@2",
    `title: "List ${id}"`, "current_state: collected", "prior_state: null",
    `created: ${NOW}`, `last_updated: ${NOW}`,
    "produced_by:", "  mode: assisted", "  capability_tier: session",
    "group: test-group", "references: []", "state_history: []",
    "annotations_open: 0", "reeval_pending:", "  flag: false", "  since: null",
    "  source: null", "visuals: []", "criticality: supporting", "source_status: unchanged",
    "source:", `  locator: ${locator}`, "  authority: Town Clerk", `  retrieved: ${NOW}`,
    "monitoring:", "  enabled: false", ...lines, "---", "",
    "## Summary", "", "A list.", "", "## Provenance Notes", "",
    "## Session Log", "", "### Session 1", "", "Captured.", "", "## Review Notes", "",
  ].join("\n");
}

/** A sweep as R1 states it, with `over` replacing any field. @param {{readonly [field: string]: unknown}} [over] @returns {SweepFields} */
export function sweepDef(over = {}) {
  return { id: "minutes", title: "Council minutes", ratified: true, sources: ["https://records.example.org/council"],
           seeds: ["https://records.example.org/council/index.html"], match: { terms: ["minutes"] }, cadence: "weekly",
           budget: { per_run: 10, backlog: 20 }, ...over };
}

/** The test world: the record's modules on one storage, the stand-ins, monitoring and link-sweep over them. Its answer carries
 *  capture's and monitoring's instances, whose kinds those providers do not yet state, so it is left to the checker.
 *  @param {WorldOptions} [options] */
export function world({ evidence = true, captureRequests = undefined } = {}) {
  const st = storage();
  /** @type {{readonly storage: TestStorage}} */
  const host = { storage: st };
  const bare = RECORD_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n");
  for (const t of bare.split(";")) if (t.trim()) st.db.exec(t);
  const clock = { ms: NOW_MS };
  const bkt = evidence ? bucket() : null;
  const record = recordOf(host, { evidence: bkt, evidencePrefix: "bio/captures/" });
  record.migrate();
  const membership = membershipOf(host, { record });
  membership.migrate();
  const promotion = promotionOf(host, { record, membership, now: () => new Date(clock.ms).toISOString() });
  promotion.registerFact("producingGroup", "instance-setup", () => "test-group");
  const gov = governor();
  /* provenance's own instance on this host (its tables: register, captured_locators), the one capture is handed */
  const provenance = provenanceOf(host, { record, membership, promotion });
  const capture = captureOf(host, { record, env: {}, governor: gov, provenance });
  capture.migrate();
  provenance.migrate();
  const obs = observationLogOf(host, { record, membership, provenance, extraction: null });
  obs.migrate();
  /** @type {{[project: string]: string}} */
  const stages = {};
  /** @type {ProjectStageStandIn} */
  const projectStage = { calls: [], projectStage(a) { this.calls.push(a); return { project: a.project, stage: stages[a.project] ?? "forming" }; } };
  const recorded = () => {
    const real = captureRequestsOf(host, { record, capture, governor: gov, promotion, observations: obs });
    real.migrate();
    return recordingCaptureRequests(real);
  };
  const cr = captureRequests === undefined ? recorded() : captureRequests;
  const mon = monitoringOf(host, { record, membership, promotion, capture, observationLog: obs, governor: gov, env: {},
    now: () => clock.ms, intent: null, publication: null });
  /* the project-stage stand-in and the recording capture-requests are not the providers' own kinds (each records its calls): each
     kind is left unstated where it is handed (ARCH, PR 2039) */
  /** @type {LinkSweep} */
  const s = linkSweepOf(host, { record, membership, promotion, capture, observationLog: obs, projectStage: unstated(projectStage), monitoring: mon,
    captureRequests: cr ? unstated(cr) : undefined, now: () => clock.ms });
  let n = 0;
  const w = {
    st, host, record, membership, promotion, provenance, capture, obs, gov, bkt, s, mon, clock, stages, projectStage, captureRequests: cr,
    /** @param {string} q @param {...unknown} x @returns {StoredRow[]} */
    rows: (q, ...x) => [...st.sql.exec(q, ...x)],
    /** @param {string} id @returns {string | null} */
    text: (id) => { const f = record.readFile(id, "bundle.md"); return f ? (typeof f === "string" ? f : "text" in f ? f.text ?? null : null) : null; },
    /** @param {string} id */
    fm: (id) => { const t = w.text(id); return t ? parseFrontmatter(t).data : null; },
    /** @param {string} id @returns {StoredRow[]} */
    manifest: (id) => [...st.sql.exec(`SELECT snap_key, writer, operation, author, base FROM manifest WHERE bundle_id=? ORDER BY rowid`, id)],
    /** @returns {StoredRow[]} */
    looks: () => [...st.sql.exec(`SELECT * FROM observation_log ORDER BY seq`)],
    /** Monitoring R30's pause, as its setting holds it. @param {boolean} on */
    pause(on) { record.setSetting(PAUSE_SETTING, on ? { paused: true, by: "class:admin", at: "2026-09-28T00:00:00Z" } : { paused: false }, "class:admin"); },
    /** Hold `bytes` in the evidence bucket under their digest. @param {string | Uint8Array} bytes @returns {string} */
    hold(bytes) {
      const h = sha(bytes);
      if (!bkt) throw new TypeError("fixture: hold() needs the evidence bucket (world({ evidence: true }))");
      bkt.held.set(`bio/captures/${h}`, new Uint8Array(typeof bytes === "string" ? Buffer.from(bytes) : Buffer.from(bytes))); return h; },
    /** Promote `id` with `text` as its bundle.md, `reg` its register (documents[]), by a member.
     *  @param {string} id @param {string} text
     *  @param {{reg?: unknown[] | null, files?: BundleFile[], register?: RegisterEntry[], author?: string}} [options]
     *  @returns {PromoteAnswer} */
    promote(id, text, { reg = null, files = [], register = [], author = "member:alice" } = {}) {
      /** @type {InlineBundleFile[]} */
      const all = [{ path: "bundle.md", text, bytes: Buffer.byteLength(text), sha256: sha(text) }];
      if (reg) { const p = JSON.stringify({ documents: reg }); all.push({ path: "data/provenance.json", text: p, bytes: Buffer.byteLength(p), sha256: sha(p) }); }
      const head = record.head(id);
      return promotion.promote({ bundleId: id, base: head ? head.bundleSha : null, snapKey: `20260920T000000Z_fx${String(++n).padStart(4, "0")}`,
        author, meta: { object_type: "information", group: "test-group", title: `List ${id}`, current_state: "collected",
                        created: NOW, last_updated: NOW },
        files: [...all, ...files], register });
    },
    /** A bundle holding a capture of `bytes` taken at `locator`: registered, and a receipt at the address.
     *  @param {string} id @param {string} locator @param {string} bytes @param {{row?: {readonly [field: string]: unknown}}} [options]
     *  @returns {{cap: string, file: string, r: PromoteAnswer}} */
    held(id, locator, bytes, { row = {} } = {}) {
      const cap = w.hold(bytes);
      const file = `snapshots/base-${cap.slice(0, 8)}`;
      const doc = { file, locator, retrieved: NOW, authority: "Town Clerk", origin: { kind: "named_request" }, attestation_attempts: [],
                    capture: { sha256: cap, method: "direct", grade: "B", actor_class: "daemon", encoding: "binary",
                               bytes: Buffer.byteLength(bytes), content_type: "text/plain" }, ...row };
      const r = w.promote(id, infoMd(id, locator), { reg: [doc], files: [{ path: file, blobSha: cap, sha256: cap, bytes: Buffer.byteLength(bytes) }],
        register: [{ sha256: cap, path: file, encoding: "binary", bytes: Buffer.byteLength(bytes) }] });
      if (!r.ok) throw new Error(`fixture: ${id} not promoted: ${JSON.stringify(r).slice(0, 600)}`);
      return { cap, file, r };
    },
    /** The participants of `project`: `owner` its owner, `joined` participants who own nothing (membership's table).
     *  @param {string} project @param {{owner?: string | null, joined?: string[]}} [options] */
    inProject(project, { owner = "carol", joined = [] } = {}) {
      /** @param {string} m @param {number} own */
      const part = (m, own) => st.sql.exec(`INSERT INTO project_participants (project_id, member_id, state, owner, created, updated)
        VALUES (?, ?, 'joined', ?, ?, ?) ON CONFLICT(project_id, member_id) DO UPDATE SET owner=excluded.owner`, project, m, own, NOW, NOW);
      if (owner) part(owner, 1);
      for (const m of joined) part(m, 0);
    },
  };
  return w;
}

/** The list bundle `list` in `project` (alice owns it, bob a joined member), carrying `sweeps` and `daemon`, written by
 *  `author`; the seeds' snapshots a run filed are carried forward. Its answer carries `world`'s, left to the checker.
 *  @param {{list?: string, project?: string | null, sweeps?: unknown, daemon?: unknown, opts?: WorldOptions}} [options] */
export function listWorld({ list = "INFO-2026-0950-list", project = "PROJ-2026-0950-sweep", sweeps = undefined, daemon = undefined,
                            opts = {} } = {}) {
  const w = world(opts);
  w.inProject(project || "PROJ-2026-0950-none", { owner: "alice", joined: ["bob"] });
  /** @param {unknown} sw @param {{d?: unknown, author?: string, extra?: {readonly [field: string]: unknown}}} [options] */
  const write = (sw, { d = daemon, author = "member:alice", extra = {} } = {}) => {
    const t = JSON.stringify({ ...(d ? { daemon: d } : {}), sweeps: sw, ...extra });
    /** @type {BundleImage} */
    const img = w.record.readImage(list) || {};
    const kept = Object.entries(img).flatMap(([path, v]) => path.startsWith("snapshots/") && typeof v === "object"
      ? [/** @type {BlobBundleFile} */ ({ path, blobSha: v.blobSha, sha256: v.sha256, bytes: v.bytes })] : []);
    return w.promote(list, infoMd(list, "https://records.example.org/list", { lines: project ? [`project: ${project}`] : [] }),
      { files: [{ path: "data/gathering.json", text: t, bytes: Buffer.byteLength(t), sha256: sha(t) }, ...kept], author });
  };
  if (sweeps) { const r = write(sweeps); if (!r.ok) throw new Error(JSON.stringify(r).slice(0, 400)); }
  return { w, write, list, project, /** @param {string} [id] @returns {string} */ name: (id = "minutes") => `${list}#${id}` };
}

/* capture's acquire as a scripted site: `map` maps a locator to {body, type} (a capture), {redirect} (refused out of
   scope), {fail} (refused with that status), {governed}, or {existed: true}. Every call recorded. */
/** @param w the world (`world`'s answer), left unstated: its `capture` is capture's instance, whose kind capture does not yet state
 *  @param {{readonly [locator: string]: SiteEntry}} map @returns {Array<{locator: string, opts: SweepAcquireOpts}>} */
export function site(w, map) {
  /** @type {Array<{locator: string, opts: SweepAcquireOpts}>} */
  const calls = [];
  w.capture.acquire = async (/** @type {unknown} */ body, /** @type {SweepAcquireOpts} */ opts) => {
    const cr = opts.captureRequest;
    calls.push({ locator: cr.locator, opts });
    const s = map[cr.locator];
    if (!s || s.fail) return acquireRefusals({ kind: "source_refused" });
    if (s.redirect) return { status: 422, body: { ok: false, reason: "SWEEP_REDIRECT_OUT_OF_SCOPE", code: "SWEEP_REDIRECT_OUT_OF_SCOPE", target: s.redirect } };
    if (s.governed) return { status: 429, body: { ok: false, reason: "HOST_COOLING_OFF" } };
    if (s.body === undefined) throw new TypeError(`site: ${cr.locator} has no body, fail, redirect or governed`);
    const bytes = Buffer.from(s.body);
    const h = sha(bytes);
    if (cr.heldSha === h) return { status: 200, body: { ok: true, existed: true, unchanged: true, capture: { sha256: h } } };
    if (!w.bkt) throw new TypeError("site: a capture needs the evidence bucket (world({ evidence: true }))");
    w.bkt.held.set(`bio/captures/${h}`, new Uint8Array(bytes));
    return { status: 200, body: { ok: true, existed: s.existed === true, document: {
      file: `snapshots/c-${h.slice(0, 8)}`, locator: cr.locator, retrieved: new Date(w.clock.ms).toISOString().replace(/\.\d+Z$/, "Z"),
      authority: "the sweep", origin: cr.origin, attestation_attempts: [],
      capture: { sha256: h, method: "direct", grade: "B", actor_class: "daemon", encoding: "binary", bytes: bytes.length,
                 content_type: s.type || "text/html" } } } };
  };
  return calls;
}

/** An op this module declares (R15). @typedef {keyof typeof DECLARED_OPS} OpName */
export const SEED = "https://records.example.org/council/index.html";
/** The query the door hands an op: the caller's own params, then each stamp the op's row declares (`viewer` when it declares
 *  none, op-declarations' default), set to the caller's id. The arm reads a member only from these, never from a copy the
 *  caller wrote, so a test builds its stamps here and not by hand.
 *  @param {OpName} op @param {string} who @returns {URLSearchParams} */
export const doorQuery = (op, who) => {
  const row = DECLARED_OPS[op];
  return new URLSearchParams({ op, ...Object.fromEntries((("stamps" in row ? row.stamps : undefined) ?? ["viewer"]).map((s) => [s, who])) });
};
/** @param {string} p @returns {string} */
export const U = (p) => `https://records.example.org/council/${p}`;
/** @param {ReadonlyArray<ReadonlyArray<string>>} links each `[href, text]` @returns {string} */
export const page = (links) => `<html><body>${links.map(([href, text]) => `<a href="${href}">${text}</a>`).join("\n")}</body></html>`;
/** @param {{rows: (q: string, ...args: unknown[]) => StoredRow[]}} w @returns {RunRow[]} */
export const runsOf = (w) => w.rows(`SELECT * FROM sweep_runs ORDER BY sweep, seq`).map((r) => ({ ...r, detail: /** @type {RunDetail} the module's own row, decoded */ (JSON.parse(String(r.detail))) }));
/** @param {{rows: (q: string, ...args: unknown[]) => StoredRow[]}} w @returns {StoredRow[]} */
export const filedBundles = (w) => w.rows(`SELECT b.bundle_id, b.current_state, b.project FROM bundles b WHERE b.bundle_id LIKE 'INFO-%-gathered' ORDER BY b.bundle_id`);
