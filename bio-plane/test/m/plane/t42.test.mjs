/* plane T42's composition (R35's `caseAccount`, R36, R37, R38; N826, N832, N839; K2611, K2630, K2634, K2635, K2656):
   the transcriber registered with extraction and the door's `pagetranscribe` arm (R36), doorbell composed after capture
   and the public knock through `doorbellPublicOp` (R37), case-account built before review (R38) and handed to
   control-plane's owner map (R35). Each module's own behaviour is its own tests'; these check the composition through the
   plane's interface: construction over a storage, the route map, the object's door, the Worker's hooks (`publicOp`,
   `gatedOp`), the transcriber the plane registers, and the Worker under Miniflare. Each test carries a negative control
   (K874). */
import "../../../src/store-assembly/register.mjs";   /* R68: the start's registration before any op table is read */
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { store, storage, Store, disclosed, assembledOver } from "./fixture.mjs";
import { Miniflare } from "miniflare";
import { doorbellOf, doorbellOps } from "../../../src/doorbell/index.mjs";
import { captureOf } from "../../../src/capture/index.mjs";
import { caseAccountOf } from "../../../src/case-account/index.mjs";
import { caseAuthoringOf } from "../../../src/case-authoring/index.mjs";
import { reviewOf } from "../../../src/review/index.mjs";
import { aiRunsOf } from "../../../src/ai-runs/index.mjs";
import { aiUseOf } from "../../../src/ai-use/index.mjs";
import { extractionOf } from "../../../src/extraction/index.mjs";
import { credentialsOf } from "../../../src/credentials/index.mjs";
import { aiAccountsOf } from "../../../src/ai-accounts/index.mjs";
import { recordOf } from "../../../src/record-core/index.mjs";
import { CIVICSMITH_TEST_SET } from "../../../src/run-rules/index.mjs";
import { assistantGateOf } from "../../../src/store-assembly/ask.mjs";
import { transcriberOf, renderPages, TRANSCRIBE_PAGES_MAX, TRANSCRIBE_IMAGE_MAX_BYTES, TRANSCRIBE_LOAD_MAX, PAGES_MAX, OWED } from "../../../src/store-assembly/transcribe.mjs";
import { pendingOf } from "../../../src/store-assembly/pending.mjs";
import { publicOp, gatedOp } from "../../../src/plane/door.mjs";
import * as AGENT_WORKER_OPS from "../../../../agent-worker/src/ops.mjs";
import { renderPageToPixels } from "../../../../pdf-worker/src/pagepixels.mjs";
import { pageRefusal } from "../../../../pdf-worker/test/pdf-pixels-fixtures.mjs";   /* pdf-pixels' published refusals, made by its real renderers */
import { word } from "../../../src/setup-words/index.mjs";
/** @import { PlaneHost } from "../../../src/plane/store.mjs" */
/** @import { AiCredential } from "../../../src/plane/door.mjs" */
/** @import { SqlValue, FixtureObject } from "./fixture.mjs" */

/* A stand-in past a provider's stated kind, handed as it is: its kind left unstated until the provider takes what this
   file hands (ARCH, "A conversion leaves unstated what a provider cannot yet take"). Here: the gated hook's arguments as
   this test hands them to the plane's `gatedOp`, which states every stamp of an authenticated caller (`GatedHookArgs`)
   where the test hands only those its case names (filling the rest would change what the door is handed). */
/** @param v */
const unstated = (v) => v;
/** The fixture's state, a stand-in over node:sqlite, as the Store takes it and hands it to each module's `…Of` (plane's
 *  `PlaneHost`, which store-assembly leaves unstated). @param {PlaneHost} ctx @returns {PlaneHost} */
const host = (ctx) => ctx;
/** A value that is neither undefined nor null, read by member: the plane's own door's and hooks' answers (R2). @typedef {{readonly [member: string]: unknown}} Members */
/** @param {unknown} v @returns {v is Members} */
const isMembers = (v) => v !== undefined && v !== null;
/** A member read off a value as the language reads it: of undefined or null it throws a `TypeError`, as reading a member
 *  of either did; of any other value it is that member, or undefined. @param {unknown} v @param {...string} path @returns {unknown} */
const at = (v, ...path) => {
  let x = v;
  for (const k of path) {
    if (!isMembers(x)) throw new TypeError(`Cannot read properties of ${x} (reading '${k}')`);
    x = x[k];
  }
  return x;
};
/** A value the code below reads a member of, or calls: absent, it throws the `TypeError` reading or calling undefined threw.
 *  @template T @param {T | undefined} v @param {string} what @returns {T} */
const must = (v, what) => { if (v === undefined) throw new TypeError(`Cannot read properties of undefined (${what})`); return v; };
/** A text `assert.match` is handed: any other value throws the `TypeError` it threw. @param {unknown} v @param {string} what @returns {string} */
const text = (v, what) => { if (typeof v !== "string") throw new TypeError(`The "string" argument must be of type string (${what})`); return v; };

/** An evidence store a test holds bytes in, as `hold` puts them. @typedef {{put(k: string, v: Uint8Array): Promise<unknown>}} Evidence */
/** What `stored` reads of a plane: its evidence, and its state's SQL.
 *  @typedef {{readonly evidence: Evidence, readonly ctx: {readonly storage: {readonly sql: {readonly exec: (q: string, ...args: (SqlValue | boolean | undefined)[]) => unknown}}}}} Held */

const SENTINEL = "sk-ant-SENTINEL-T42-0000";
const SCAN = new Uint8Array(readFileSync(fileURLToPath(new URL("../../../../pdf-worker/test/fixtures/scan-dct-page.pdf", import.meta.url))));
/** @param {string | Uint8Array} b */
const shaOf = (b) => createHash("sha256").update(b).digest("hex");

/* The evidence bucket (`CAPTURES`), in memory, counting its reads. */
function bucket() {
  const held = new Map(/** @type {Array<[string, Uint8Array]>} */ ([]));
  /** @type {Array<[string, string]>} each read, and the key read */
  const calls = [];
  const object = (/** @type {string} */ k, /** @type {Uint8Array} */ b) => ({ key: k, size: b.length, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) });
  return { calls, held,
    async put(/** @type {string} */ k, /** @type {unknown} */ v) { const b = v instanceof Uint8Array ? v : new TextEncoder().encode(String(v)); held.set(k, b); return { key: k, size: b.length }; },
    async get(/** @type {string} */ k) { calls.push(["get", k]); return held.has(k) ? object(k, must(held.get(k), "held.get(k)")) : null; },
    async head(/** @type {string} */ k) { calls.push(["head", k]); return held.has(k) ? { key: k, size: must(held.get(k), "held.get(k)").length } : null; },
    async delete(/** @type {string} */ k) { held.delete(k); },
    async list() { return { objects: [...held.keys()].map((key) => ({ key })), truncated: false }; } };
}

/* A plane built by hand over a fresh storage, so a test may hand the transcriber its set before construction (K61: a
   factory reads its deps on the first call only). `ann` holds an API-key account; the group's keep-away is off. */
/** @param {{testSet?: object | null, worker?: object | null, evidence?: Evidence, account?: boolean}} [options] */
async function plane({ testSet = null, worker = null, evidence = bucket(), account = true } = {}) {
  const st = storage();
  const env = { STORE: { idFromName: (/** @type {string} */ n) => n }, ACCOUNT_SEAL_SECRET: "a-long-seal-secret-for-the-t42-test", CAPTURES: evidence,
                ...(worker ? { AGENT_WORKER: worker } : {}) };
  /* R40 (T46): a test's own set is ai-runs', handed through `assistantGateOf` before construction */
  if (testSet) assistantGateOf(host(st.ctx), { testSet });
  /** @type {FixtureObject} */
  const s = new Store(st.ctx, env);
  /* the class holds no route map (plane R1): the map is the assembled store's over the same storage */
  const assembled = assembledOver(st.ctx, env);
  s.routes = (url, body = null, grant = null) => assembled.routes(url, body, grant);
  for (const p of st.blocked) await p;
  const ctx = st.ctx, sql = ctx.storage.sql;
  sql.exec(`INSERT INTO members (member_id, cover, handle, role, status, capabilities, created, updated)
            VALUES ('ada', 'Cover ada', 'h_ada', 'admin', 'active', '["contribute"]', 't', 't')`);
  assert.equal(credentialsOf(host(ctx)).aiKeepAwaySet({ on: false, by: "ada" }).ok, true);
  sql.exec(`INSERT INTO members (member_id, cover, handle, role, status, capabilities, created, updated)
            VALUES ('ann', 'Cover ann', 'h_ann', 'member', 'active', '["contribute"]', 't', 't')`);
  if (account) {
    await disclosed(ctx);   /* R44 (T47): the disclosure first, as the assembled plane asks */
    const r = await credentialsOf(host(ctx)).accountReferenceSet({ member: "member:ann", kind: "apikey", secret: SENTINEL, by: "member:ann" });
    assert.equal(r.ok, true, JSON.stringify(r));
  }
  /** @param {string} path @param {unknown} [body] */
  const routes = (path, body = null) => must(s.routes, "s.routes").call(s, new URL("http://do" + path), body);
  /** @param {string} path @param {unknown} [body] @returns {Promise<unknown>} the route's answer, read back as JSON */
  const call = async (path, body = null) => {
    const op = new URL("http://do" + path).pathname.slice(1);
    const map = routes(path, body);
    return JSON.parse(JSON.stringify(await must(map[op], "routes(path, body)[op]").call(map) ?? null));
  };
  return { s, ctx, env, evidence, routes, call, rows: (/** @type {string} */ q, /** @type {(SqlValue | boolean | undefined)[]} */ ...a) => [...sql.exec(q, ...a)] };
}
/** @param {Evidence} evidence @param {Uint8Array} bytes */
const hold = async (evidence, bytes) => { const d = shaOf(bytes); await evidence.put(`bio/captures/${d}`, bytes); return d; };

/* ===== R37 ===== */




test("R113 (was R37, in part; doorbell R20): the public hook's knock is doorbell's handler: it forwards `/knock` with the country the door read, refuses an empty knock KNOCK_EMPTY (C-85.5) before the store, and answers no other op", async () => {
  /** @type {string[]} the addresses the store was asked */
  const seen = [];
  const stub = { fetch: async (/** @type {unknown} */ r) => { seen.push(String(r instanceof Request ? r.url : r));
    return new Response(JSON.stringify({ ok: true, result: { ok: true, knockId: "k" } }), { headers: { "content-type": "application/json" } }); } };
  const env = { STORE: { idFromName: (/** @type {string} */ n) => n, get: () => stub } };
  /** @param {string} op @param {string | null} body @param {string} [country] */
  const hook = (op, body, country = "US") => { const url = new URL(`http://x/api/?op=${op}`);
    return publicOp({ req: new Request(url, { method: "POST", body }), url, env, op, stub, fp: "f", presentedAi: { cred: null },
                      credential: null, country }); };
  const ok = await hook("knock", JSON.stringify({ contentText: "a tip" }));
  assert.equal(ok.status, 200);
  assert.ok(seen.some((u) => /^http:\/\/do\/knock\?.*country=US/.test(u)), seen.join(" "));
  const knocks = () => seen.filter((u) => u.startsWith("http://do/knock?")).length;
  const empty = await hook("knock", JSON.stringify({ contentText: "" }));
  const eb = await empty.json();
  assert.deepEqual([empty.status, at(eb, "reason"), at(eb, "check")], [400, "KNOCK_EMPTY", "C-85.5"]);
  assert.equal(knocks(), 1, "refused before the store's knock (only its refusal is counted, doorbell R19)");
  /* negative control: another public op is not the knock's (the bootstrap report answers it) */
  await hook("bootstrap", null);
  assert.equal(seen.filter((u) => u.startsWith("http://do/knock")).length, 1);
});

/* capture's `plane.test.mjs`:66–75, carried and re-pointed (K2630, K2634): the knock at the whole plane's door. */
const SRC = fileURLToPath(new URL("../../../src/plane/index.mjs", import.meta.url));
const mf = new Miniflare({
  modules: true, modulesRoot: "/", scriptPath: SRC, script: readFileSync(SRC, "utf8"),
  modulesRules: [{ type: "ESModule", include: ["**/*.mjs"] }],
  compatibilityDate: "2026-07-01", compatibilityFlags: ["nodejs_compat"],
  durableObjects: { STORE: { className: "Store", useSQLite: true } }, r2Buckets: ["CAPTURES", "PUBLISHED"],
  bindings: { ADMIN_TOKEN: "t42-adm", MEMBER_TOKEN: "t42-mem", VERSION: "test" },
});
after(() => mf.dispose());
/** The door's answer as the tests read it: its status, its text, and the text parsed (null where it is no JSON).
 *  @param {number} status @param {string} text */
const answered = (status, text) => {
  /** @type {unknown} the plane's own door's answer, read by member (R2) */
  let body = null;
  try { body = JSON.parse(text); } catch { body = null; }
  return { status, body, text };
};
/* each request written out at its call, as it is sent: a GET; a POST of a body; a POST of a body from a stated address */
/** @param {string} q */
const sendGet = async (q) => { const res = await mf.dispatchFetch(`http://x/api/?${q}`, { method: "GET" }); return answered(res.status, await res.text()); };
/** @param {string} q @param {string} body */
const sendPost = async (q, body) => { const res = await mf.dispatchFetch(`http://x/api/?${q}`, { method: "POST", body }); return answered(res.status, await res.text()); };
/** @param {string} q @param {string} from the caller's address @param {string} body */
const sendPostFrom = async (q, from, body) => { const res = await mf.dispatchFetch(`http://x/api/?${q}`, { method: "POST", headers: { "cf-connecting-ip": from }, body }); return answered(res.status, await res.text()); };

test("R113 (was R37, in part; K2630, K2634; doorbell R1, R11; carried from capture's plane.test.mjs:66–75): op=knock is reached at the whole plane's door with no token, through doorbell's doorbellPublicOp, and answers as the doorbell does; GET is 405 and an empty knock KNOCK_EMPTY (C-85.5)", async () => {
  const k = await sendPostFrom("op=knock", "203.0.113.8", JSON.stringify({ contentText: "a tip for the group" }));
  assert.equal(k.status, 200, k.text);
  assert.deepEqual([at(k.body, "ok"), at(k.body, "sha256"), at(k.body, "bytes")], [true, shaOf(Buffer.from("a tip for the group")), "a tip for the group".length]);
  assert.match(text(at(k.body, "received"), "k.body.received"), /inbox awaiting member review/);
  assert.equal((await sendGet("op=knock")).status, 405);
  const empty = await sendPost("op=knock", JSON.stringify({ contentText: "" }));
  assert.deepEqual([empty.status, at(empty.body, "reason"), at(empty.body, "check")], [400, "KNOCK_EMPTY", "C-85.5"]);
  /* negative control: the inbox the knock landed in is a member's, never read with no token */
  const inbox = await sendGet("op=inboxlist");
  assert.notEqual(inbox.status, 200, inbox.text);
});

/* ===== R38, R35 ===== */



/* ===== R36: the transcriber ===== */









/* ===== R36: the door's arm, and the act end to end ===== */

test("R112 (was R36, in part; K2635, K2656; control-plane R74): the gated hook answers op=pagetranscribe through extraction's pageTranscribeOp: the store is asked `/pagetranscribe` with the door's stamps and the project; a malformed digest and no evidence storage are refused before the store", async () => {
  /** @type {string[]} the addresses the store was asked */
  const seen = [];
  const stub = { fetch: async (/** @type {unknown} */ r) => { seen.push(String(r instanceof Request ? r.url : r));
    return new Response(JSON.stringify({ ok: true, result: { status: 200, body: { ok: true, op: "pagetranscribe" } } }), { headers: { "content-type": "application/json" } }); } };
  /** @param {{get: () => Promise<null>} | null} [captures] the evidence storage, or none */
  const env = (captures = { get: async () => null }) => ({ STORE: { idFromName: (/** @type {string} */ n) => n, get: () => stub }, ...(captures ? { CAPTURES: captures } : {}) });
  const d = "c".repeat(64);
  /** @param {string} q @param {object} [e] the bindings handed to the hook @param {string} [op] */
  const arm = (q, e = env(), op = "pagetranscribe") => { const url = new URL(`http://x/api/?op=${op}&${q}`);
    return gatedOp(unstated({ req: new Request(url, { method: "POST" }), url, env: e, op, cls: "member", viaSession: true,
      sessMember: "member:ann", sessViewer: "member:ann", sessIdentity: "member:ann", sessRights: [], sessCaps: ["contribute"],
      aiCred: null, storeName: "bio", stub })); };
  const ok = await arm(`sha256=${d}&project=PROJ-1`);
  assert.equal(at(ok, "status"), 200);
  const asked = new URL(String(seen.at(-1)));
  assert.equal(asked.pathname, "/pagetranscribe");
  assert.deepEqual(Object.fromEntries(asked.searchParams), { sha256: d, cls: "member", session: "1", caps: "contribute",
    viewer: "member:ann", author: "member:ann", store: "bio", project: "PROJ-1" });
  const n = seen.length;
  const bad = await arm("sha256=nope");
  assert.equal(at(bad, "status"), 400);
  assert.equal(at(await arm(`sha256=${d}`, env(null)), "ok"), false, word("acquisition.why.evidence_storage"));
  assert.equal(seen.length, n, "refused before the store");
  /* negative control: pdfstructure's arm asks its own route */
  await arm(`sha256=${d}`, env(), "pdfstructure");
  assert.equal(new URL(String(seen.at(-1))).pathname, "/pdfstructure");
});

/* A stored reading of the scan, filed in `bundleId`: the bundle row record-core's contract holds, and the reading
   extraction writes (its R34), as a promotion leaves them. */
/** @param {Held} x @param {string} [bundleId] */
async function stored(x, bundleId = "B-T42") {
  const d = await hold(x.evidence, SCAN);
  x.ctx.storage.sql.exec(`INSERT INTO bundles (bundle_id, object_type, group_id, title, current_state, created, last_updated, bundle_sha, row_version)
                          VALUES (?, 'information', 'g', 't', 'collected', '2026-01-01', '2026-01-01', 'x', 1)`, bundleId);
  const w = extractionOf(host(x.ctx)).writeReading({ bundleId, captureSha: d, reading: { content_type: "generic", reader_version: 1,
    read_from_text: false, found: false, entities: [], facts: {}, at: "2026-09-01T00:00:00Z", basis: "b", text_source: null,
    page_count: 1 } });
  assert.notEqual(w && at(w, "ok"), false, JSON.stringify(w));
  return d;
}
const stamps = (/** @type {string} */ d) => `/pagetranscribe?sha256=${d}&cls=member&session=1&caps=contribute&viewer=member:ann&author=member:ann&store=bio`;



test("R6 (control-plane R17; CONTROL-PLANE #29 J1, B3): the gated hook stamps an `ai` credential's principal as the viewer its arms receive (pdfstructure's, the queue's, affordances'), as the generic forward does; a binding class is `class:<cls>`", async () => {
  /** @param {string} op @param {string} cls @param {AiCredential | null} aiCred */
  const run = async (op, cls, aiCred) => {
    /** @type {string[]} the addresses the store was asked */
    const seen = [];
    const stub = { fetch: async (/** @type {unknown} */ r) => { seen.push(String(r instanceof Request ? r.url : r));
      return new Response(JSON.stringify({ ok: true, result: { status: 200, body: { ok: true } } }), { headers: { "content-type": "application/json" } }); } };
    const env = { STORE: { idFromName: (/** @type {string} */ n) => n, get: () => stub }, CAPTURES: { get: async () => null } };
    const url = new URL(`http://x/api/?op=${op}&sha256=${"c".repeat(64)}`);
    await gatedOp(unstated({ req: new Request(url), url, env, op, cls, viaSession: false, sessMember: null, sessViewer: null,
      sessIdentity: null, sessRights: [], sessCaps: [], aiCred, storeName: "bio", stub }));
    return seen.map((u) => new URL(u).searchParams.get("viewer")).filter((v) => v !== null);
  };
  const ai = { principal: "member:ann", tokenId: "t1" };
  assert.deepEqual(await run("pdfstructure", "ai", ai), ["member:ann"]);
  const aff = await run("affordances", "ai", ai);
  assert.ok(aff.length > 0 && aff.every((v) => v === "member:ann"), JSON.stringify(aff));
  /* negative control: a binding class is stamped as its class, never a principal */
  assert.deepEqual(await run("pdfstructure", "admin", null), ["class:admin"]);
});

/* ---- R106 (fix round 9, G126e; K4835): the transcriber reads by ranges and names what it left ---- */


