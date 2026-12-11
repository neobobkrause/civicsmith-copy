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

export { infoMd, provDoc };
export const sha = (b) => createHash("sha256").update(typeof b === "string" ? Buffer.from(b, "utf8") : Buffer.from(b)).digest("hex");
export const enc = (s) => new TextEncoder().encode(s);
export const T0 = Date.parse("2026-10-08T12:00:00.000Z");
export const DAY = 86_400_000;

/* An R2 bucket stand-in: `head`, `get`, `put` by key, every call recorded. */
export function bucket() {
  const held = new Map(), sums = new Map(), calls = [];
  return {
    held, calls,
    /* R2 keeps the SHA-256 a `put` was given (record-core's evidence store passes it) and answers it in `checksums` */
    async head(k) { calls.push(["head", k]); return held.has(k) ? { key: k, size: held.get(k).length, ...(sums.has(k) ? { checksums: { sha256: sums.get(k) } } : {}) } : null; },
    /* `range` is R2's option: the object's `size` is the whole's, the body and `arrayBuffer` the range alone */
    async get(k, opts) {
      calls.push(["get", k]);
      if (!held.has(k)) return null;
      const all = held.get(k);
      const r = opts && opts.range;
      const b = r ? all.subarray(r.offset, r.offset + r.length) : all;
      return { key: k, size: all.length, body: new Response(b).body, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) };
    },
    async put(k, bytes, opts) {
      calls.push(["put", k, opts]); held.set(k, new Uint8Array(bytes));
      if (opts && /^[0-9a-f]{64}$/.test(String(opts.sha256))) sums.set(k, Uint8Array.from(String(opts.sha256).match(/../g), (h) => parseInt(h, 16)).buffer); else sums.delete(k);
      return { key: k };
    },
  };
}

const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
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
/**
 * A scripted verdict: what a script's engine answers for one file (R3, R14, R54).
 * @typedef {Object} ScriptedVerdict
 * @property {string} result `clean`, `found`, `suspicious`, `unknown`, `not_scanned`, `encrypted`, ...
 * @property {string[]} [findings]
 * @property {string} [reason]
 * @property {string} [detail]
 * @property {string} [engine_version]
 * @property {string} [scanned_at]
 */
/**
 * One engine's verdict of a provider scan (`/provider/scan`).
 * @typedef {Object} ScriptedEngineVerdict
 * @property {string} engine
 * @property {string} result
 * @property {string[]} [findings]
 * @property {string} [reason]
 * @property {string} [detail]
 * @property {string} [engine_version]
 * @property {string} [scanned_at]
 */
/**
 * A scripted refusal of a provider call or a render.
 * @typedef {Object} ScriptedRefusal
 * @property {string} [code]
 * @property {string} [class]
 * @property {string} [detail]
 * @property {number} [status] the answer's status (default 422 for a render)
 */
/**
 * A scripted render: the view's bytes with its page counts.
 * @typedef {Object} ScriptedRender
 * @property {Uint8Array} bytes
 * @property {number} [pages]
 * @property {number} [sourcePages]
 * @property {boolean} [truncated]
 */
/**
 * A scripted safe copy (`/provider/cdr`).
 * @typedef {Object} ScriptedCopy
 * @property {Uint8Array} bytes
 * @property {string[]} removed
 */
/**
 * The signature state `/version` answers (file-scanner R6, R34): set by a script, written by `stage` and `end`.
 * @typedef {Object} ScriptedSignatures
 * @property {{[set: string]: number} | null} [versions]
 * @property {string | null} [published]
 * @property {string | null} [mirrored_at]
 * @property {string | null} [last_attempt]
 * @property {string | null} [last_error]
 * @property {string} [stage]
 * @property {string} [stage_at]
 */
/**
 * A file named in a request: its whole digest, its parts or null, and `derived` for a safe copy (R2's area).
 * @typedef {Object} ScannerTarget
 * @property {string} capture_sha
 * @property {string[] | null} [parts]
 * @property {string} [area]
 */
/**
 * A tool's spec as this module sends it (R23: no member, file name or address), credentials among its fields.
 * @typedef {Object} ScannerToolSpec
 * @property {string} provider_id
 * @property {string} [tool_id]
 * @property {string} [host]
 * @property {string} [region]
 * @property {{[field: string]: string}} [config]
 * @property {{[field: string]: string}} [credentials]
 */
/**
 * A request body as this module sends it to the scanner (R23), each part present where its path takes it.
 * @typedef {Object} ScannerRequestBody
 * @property {string} [store]
 * @property {ScannerTarget[]} [targets] `/scan`
 * @property {ScannerTarget} [target] `/render`, `/provider/scan`, `/provider/sandbox`, `/provider/cdr`
 * @property {string} [route] `/render`
 * @property {ScannerToolSpec} [tool] every `/provider/...` path
 * @property {string} [vendor_ref] `/provider/sandbox/result`
 * @property {string} [submitted_at] `/provider/sandbox/result`
 * @property {{period: {from: string, to: string}, counts: {[kind: string]: number | null}}} [record] `/provider/forward` (R35)
 */
/**
 * What the scripted scanner answers, each part optional (the comment above says each default).
 * @typedef {Object} ScannerScript
 * @property {(sha: string) => ScriptedVerdict | "hang" | "fail"} [clamav]
 * @property {{[providerId: string]: (sha: string) => ScriptedEngineVerdict[] | ScriptedRefusal}} [provider]
 * @property {{[providerId: string]: (sha: string) => ScriptedVerdict | ScriptedRefusal}} [sandbox]
 * @property {{[providerId: string]: string}} [sandboxEngine]
 * @property {number} [polls]
 * @property {(sha: string) => ScriptedCopy | ScriptedRefusal} [cdr]
 * @property {(sha: string) => ScriptedVerdict} [copyScan]
 * @property {{[providerId: string]: () => object}} [refresh]
 * @property {{[providerId: string]: {passed: boolean, detail?: string}}} [test]
 * @property {(params: URLSearchParams) => Response} [mirror]
 * @property {boolean} [runTrace]
 * @property {object} [bounds]
 * @property {string | (() => string)} [rendererVersion]
 * @property {ScriptedSignatures} [signatures]
 * @property {object[]} [lists] the reputation lists `/version` answers
 * @property {(sha: string, route: string) => Uint8Array | ScriptedRender | ScriptedRefusal} [render]
 * @property {{[path: string]: Promise<unknown> | undefined}} [gate]
 * @property {Set<string>} [throwOn] the paths (without their slash) whose request throws, as an unreachable binding does
 * @property {(body: ScannerRequestBody) => object} [forward]
 */
/**
 * One request the scripted scanner was sent.
 * @typedef {Object} ScannerCall
 * @property {string} path
 * @property {string} search
 * @property {ScannerRequestBody | null} body the request's JSON body, null for a GET
 * @property {string} method
 */
/**
 * The scripted scanner: the `FILE_SCANNER` binding as `file-scanner` answers (its Provides state), every request recorded.
 * @typedef {Object} ScannerDouble
 * @property {ScannerCall[]} calls every request, in order
 * @property {(name: string) => void} stage the run reaches a later stage (file-scanner's own write, scripted)
 * @property {(error?: string | null) => void} end the run ends, `error` its `last_error` (null on success)
 * @property {(req: Request) => Promise<Response>} fetch
 */
/**
 * @param {ScannerScript} [script]
 * @param {{now?: () => number}} [opts] the clock the answers are stamped by
 * @returns {ScannerDouble}
 */
export function scanner(script = {}, { now = () => T0 } = {}) {
  const calls = [];
  const s = { clamav: () => ({ result: "clean" }), provider: {}, sandbox: {}, test: {}, polls: 1, ...script };
  const polled = new Map();
  const derived = new Set();   /* the copies made, which R2 holds in the derived area only */
  /* the scripted signature state `stage` and `end` write into: a script that scripts none has none to write */
  const sigs = () => { if (!s.signatures) throw new TypeError("no signature state is scripted"); return s.signatures; };
  /** @type {ScannerDouble} */
  const binding = {
    calls,
    /* the run reaches a later stage, or ends (`error` its `last_error`, null on success): file-scanner's own writes, scripted */
    /** @param {string} name */
    stage(name) { Object.assign(sigs(), { stage: name, stage_at: new Date(now()).toISOString() }); },
    /** @param {string | null} [error] */
    end(error = null) { const g = sigs(); delete g.stage; delete g.stage_at; Object.assign(g, { last_error: error }); },
    async fetch(req) {
      const u = new URL(req.url);
      const body = req.method === "POST" ? await req.json() : null;
      calls.push({ path: u.pathname, search: u.search, body, method: req.method });
      const at = now();
      if (s.gate && s.gate[u.pathname.slice(1)]) await s.gate[u.pathname.slice(1)];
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
        const out = [];
        for (const t of body.targets) {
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
        const r = s.render ? s.render(body.target.capture_sha, body.route) : enc(`%PDF-1.4 safe view of ${body.target.capture_sha}`);
        /** @type {{bytes: Uint8Array, headers: {[name: string]: string}}} */
        let view;
        if (r instanceof Uint8Array) view = { bytes: r, headers: { "x-pages": "2", "x-source-pages": "3", "x-truncated": "true" } };
        else if ("bytes" in r && r.bytes) { const pages = r.pages ?? 2, source = r.sourcePages ?? 3; view = { bytes: r.bytes, headers: { "x-pages": String(pages),
          "x-source-pages": String(source), "x-truncated": String(r.truncated ?? pages < source) } }; }
        else return reply({ ok: false, ...r }, ("status" in r ? r.status : undefined) ?? 422);
        return new Response(view.bytes, { status: 200, headers: { "content-type": "application/pdf", "x-derived-sha256": sha(view.bytes), ...view.headers } });
      }
      if (u.pathname === "/provider/scan") {
        const id = body.tool.provider_id, sha0 = body.target.capture_sha;
        const r = s.provider[id] ? s.provider[id](sha0) : [{ engine: id, result: "clean" }];
        if (!Array.isArray(r)) return reply({ ok: false, ...r }, 502);
        return reply({ ok: true, verdicts: r.map((v) => verdict(sha0, id, v.engine, { ...v, now: at })) });
      }
      if (u.pathname === "/provider/sandbox") {
        const id = body.tool.provider_id;
        const r = s.sandbox[id] ? s.sandbox[id](body.target.capture_sha) : { result: "clean" };
        if ("code" in r && r.code) return reply({ ok: false, code: r.code }, 502);
        return reply({ ok: true, state: "submitted", vendor_ref: `ref-${body.target.capture_sha.slice(0, 8)}`, poll_after_ms: 60_000 });
      }
      if (u.pathname === "/provider/sandbox/result") {
        const id = body.tool.provider_id, ref = body.vendor_ref;
        const n = (polled.get(ref) || 0) + 1;
        polled.set(ref, n);
        if (n < s.polls) return reply({ ok: true, state: "running", poll_after_ms: 60_000 });
        const target = [...calls].reverse().find((c) => c.path === "/provider/sandbox" && `ref-${c.body.target.capture_sha.slice(0, 8)}` === ref);
        const sha0 = target.body.target.capture_sha;
        const r = s.sandbox[id] ? s.sandbox[id](sha0) : { result: "clean" };
        return reply({ ok: true, state: "done", verdicts: [verdict(sha0, id, s.sandboxEngine?.[id] ?? id, { ...r, now: at })] });
      }
      if (u.pathname === "/provider/cdr") {
        const r = s.cdr ? s.cdr(body.target.capture_sha) : { bytes: enc(`rebuilt ${body.target.capture_sha}`), removed: ["macros"] };
        if ("code" in r && r.code) return reply({ ok: false, code: r.code }, 422);
        if (!("bytes" in r)) throw new TypeError("a scripted safe copy holds its bytes");
        derived.add(sha(r.bytes));
        return new Response(r.bytes, { status: 200, headers: { "content-type": "application/pdf", "x-derived-sha256": sha(r.bytes),
          "x-of": body.target.capture_sha, "x-output-type": "application/pdf", "x-removed": JSON.stringify(r.removed), "x-tool": body.tool.provider_id } });
      }
      if (u.pathname === "/provider/refresh") {
        const id = body.tool.provider_id;
        const r = s.refresh && s.refresh[id] ? s.refresh[id]() : { ok: true, list_version: "v1", fetched_at: new Date(at).toISOString() };
        return reply(r, r.ok === false && r.code ? 400 : 200);
      }
      if (u.pathname === "/provider/test") {
        const t = s.test[body.tool.provider_id] ?? { passed: true, detail: EICAR_FOUND };
        return reply({ ok: true, ...t });
      }
      if (u.pathname === "/provider/forward") return reply(s.forward ? s.forward(/** @type {ScannerRequestBody} the body this module sent, read back from its own request */ (body)) : { ok: true, sent_at: new Date(at).toISOString() });
      return reply({ ok: false, code: "UNKNOWN" }, 404);
    },
  };
  return binding;
}

/* A world: the modules on one storage, a clock the test moves, the bucket and the scanner. `scan` false leaves the
   scanner unbound. Members: `m1`, `m2` (members), `boss` (an active administrator). */
export function world({ scan = {}, bound = true, now = T0, scanWaitMs = 50, homed = false, callBoundMs = undefined, registerJob = null, ledger = null } = {}) {
  const st = storage();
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
  const prov = provenanceOf(host, { record, membership, now: () => new Date(clock.now).toISOString() });
  prov.migrate();
  const acq = acquisitionOf(host, { record, provenance: prov, membership });
  const fsScanner = bound ? scanner(scan, { now: () => clock.now }) : null;
  const env = { CAPTURES: b, ...(fsScanner ? { FILE_SCANNER: fsScanner } : {}) };
  const fs = fileSafetyOf(host, { record, membership, credentials, provenance: prov, acquisition: acq, env, now: () => clock.now, scanWaitMs, callBoundMs, registerJob, ledger });
  fs.migrate();
  const exec = (q, ...a) => [...st.sql.exec(q, ...a)];
  for (const [m, role] of [["m1", "member"], ["m2", "member"], ["boss", "admin"]])
    exec(`INSERT INTO members (member_id, cover, role, status, created, updated) VALUES (?, ?, ?, 'active', '2026-01-01', '2026-01-01')`, m, `cover ${m}`, role);
  const w = {
    st, host, record, membership, credentials, prov, acq, fs, env, bucket: b, scanner: fsScanner, clock, exec,
    rows: exec, row: (q, ...a) => exec(q, ...a)[0] ?? null,
    tick(ms) { clock.now += ms; },
    /** Bytes held as a capture: stored, then a receipt as acquisition writes one (R1). */
    async capture(bytes, { address = null, via = "direct", locator = null, reputation = undefined, homed: filed = homed } = {}) {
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
      const md = infoMd(bundleId), docs = JSON.stringify({ documents: [provDoc({ path, text })] });
      exec(`INSERT INTO bundles (bundle_id, object_type, group_id, title, current_state, created, last_updated, bundle_sha, row_version)
            VALUES (?, 'information', 'g', 't', 'collected', '2026-01-01', '2026-01-01', ?, 1)`, bundleId, sha(md + docs));
      for (const [p, t] of [["bundle.md", md], [path, text], ["data/provenance.json", docs]])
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
      const entry = cat.offered.find((d) => d.provider_id === providerId);
      const creds = credentials ?? Object.fromEntries((entry.credentials.length ? entry.credentials : ["api_key"]).map((n) => [n, `secret-${n}`]));
      /* a required region or host the test does not name: the entry's first region, a host of its own (R28, T38) */
      if (!template) {
        const { providerById } = await import("../../../../file-scanner/src/providers/catalogue.mjs");
        const prov = providerById(providerId);
        const hosts = prov ? prov.hosts : null;
        const fill = { region: hosts && !Array.isArray(hosts) ? Object.keys(hosts)[0] : undefined, host: `${providerId}.example.org` };
        config = { ...Object.fromEntries(entry.config.filter((f) => f.required && f.name in fill).map((f) => [f.name, fill[f.name]])), ...config };
      }
      /* the digest the catalogue answers for the entry, a generic template's own included (R28, T38) */
      const added = await fs.securityToolAdd({ providerId, template, config, credentials: creds, handlingDigest: entry.handling_digest, confirmRetention,
                                               use, monthlyLimit, by: "boss" });
      if (!added.ok) throw new Error(`tool not added: ${added.code}`);
      const t = await fs.securityToolTest({ toolId: added.tool_id, by: "boss" });
      if (t.state !== "on") throw new Error(`tool not on: ${t.detail}`);
      return added.tool_id;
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
export const pdf = (active = false, tag = "") => enc(`%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R${active ? "/OpenAction<</S/JavaScript/JS(app.alert(1))>>" : ""}>>endobj\n`
  + `2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj\ntrailer<</Root 1 0 R>>\n%${tag}\n%%EOF`);

/* A world whose captures are filed (R51: a member's sight is judged by a capture's home), as file-safety's own tests use it. */
export const filedWorld = (opts = {}) => world({ homed: true, ...opts });
