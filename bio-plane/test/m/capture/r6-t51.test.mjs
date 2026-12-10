/* capture, fix round 6 of T51 (K4570, K4571; the plan's G2, G4, G6, G12a, G12d): what a large web capture hands the act and the notice
   (`fetch_done`; `heldAt`'s look is bounded), a held row's capture is the document's whole and never one of its parts, the picker row
   names its format, the archive grouping asks the store nothing for a digest acquisition holds as no archive, and the door never
   turns a kept capture into a failed act when its reading cannot be had. At the module's interface (its exported services, its
   routes and `captureOp`) over this module's fixture. R77 (rows), R91 (the page's work), R96 (the look), R104 (fetch_done), R105 (the
   bound of the look), R73 (the act's answer). */
import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { fresh, bucket, network, receipt, sha, governor, provenance, H, unreached } from "./fixture.mjs";
import * as acquisition from "../../../src/acquisition/index.mjs";
import { acquisitionOf } from "../../../src/acquisition/index.mjs";
import { provenance as acquisitionProvenance } from "../acquisition/fixture.mjs";
import { PROVENANCE_SCHEMA } from "../../../src/provenance/schema.mjs";
import { captureOps } from "../../../src/capture/index.mjs";
import { captureOp } from "../../../src/capture/ops.mjs";
/** @import { Answered, Handlers, OpEnv, ReadResult, Stub } from "../../../src/capture/ops.mjs" */
/** @import { ByteRange } from "./fixture.mjs" */

const MiB = 1024 * 1024;
const ADMIN = "class:admin";
const NOW = "2026-03-12T00:00:00Z";
/** The first row a draw of the held captures answers. @template R @param {{readonly held: readonly R[]} | {readonly ok: boolean}} a @returns {R} */
const firstHeld = (a) => { assert.ok("held" in a); const r = a.held[0]; assert.ok(r !== undefined); return r; };

/* ---- G6, G12d (R77): the row's capture is the document's whole ---- */

/* A document of a multipart upload: its register holds the parts and, when `wholeRow`, the whole's own row (provenance R72, `whole` 1); its
   register document states `parts`. The parts' digests sort BELOW the whole's, as the walker's 0115 did. */
/** @param {{wholeRow?: boolean, size?: number, inStore?: string, stated?: boolean}} [o] */
function multipart({ wholeRow = true, size = 41502904, inStore = "whole", stated = true } = {}) {
  const b = bucket();
  const f = fresh({ evidence: b, env: {} });
  if (wholeRow) f.s.db.exec(`ALTER TABLE register ADD COLUMN whole INTEGER NOT NULL DEFAULT 0`);
  const whole = H("f0"), parts = ["10", "11", "12", "13", "14"].map((x) => H(x));
  f.s.sql.exec(`INSERT INTO bundles (bundle_id, object_type, group_id, title, current_state, created, last_updated, bundle_sha, row_version)
                VALUES ('INFO-1', 'information', 'g', 'the 40 MB file', 'collected', '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z', 'x', 1)`);
  const at = "2026-01-01T00:00:00Z";
  parts.forEach((p, i) => f.s.sql.exec(`INSERT INTO register (capture_sha, bundle_id, path, bytes, registered) VALUES (?, 'INFO-1', ?, ?, ?)`,
                                       p, `snapshots/upload-${whole}.part00${i}`, i < 4 ? 8 * MiB : size - 4 * 8 * MiB, at));
  if (wholeRow) f.s.sql.exec(`INSERT INTO register (capture_sha, bundle_id, path, bytes, registered, whole) VALUES (?, 'INFO-1', 'x', ?, ?, 1)`, whole, size, at);
  const doc = { capture: { sha256: whole, bytes: size, method: "uploaded" }, profile: { format: { format: "pdf" } },
                ...(stated ? { parts: parts.map((p, i) => ({ file: `x.part00${i}`, sha256: p, bytes: i < 4 ? 8 * MiB : size - 4 * 8 * MiB })) } : {}) };
  f.s.sql.exec(`INSERT INTO files (bundle_id, path, content, blob_sha, bytes, sha256) VALUES ('INFO-1', 'data/provenance.json', ?, NULL, 1, 'x')`,
               JSON.stringify({ documents: [doc] }));
  f.s.sql.exec(`INSERT INTO capture_actors (capture_sha, actor, at) VALUES (?, 'member:m1', '2026-01-01T00:00:00Z')`, whole);
  receipt(f.s, { address: `upload:${whole}`, capture: whole, via: "upload", first: "2026-01-01T00:00:00Z" });
  /* the part of the store the walker's 0115 had: each part held, the whole held or not */
  for (const p of parts) b.held.set(`bio/captures/${p}`, new Uint8Array(8));
  if (inStore === "whole") b.held.set(`bio/captures/${whole}`, new Uint8Array(8));
  return { ...f, b, whole, parts };
}

test("R77 G6 (fix round 6): a 5-part upload whose parts sort below the whole is a row whose capture is the whole and its size the whole's, 41,502,904 bytes, in the full and the picker rows", async () => {
  const w = multipart();
  const full = firstHeld(await w.c.heldCaptures({ viewer: ADMIN, now: NOW }));
  assert.ok(full.capture !== null && "bytes" in full);
  assert.equal(full.capture.sha256, w.whole, "the whole, not the lowest-sorting part");
  assert.equal(full.bytes, 41502904);
  assert.equal(full.actor, "member:m1", "the actor is the whole's: an upload records it under the whole");
  assert.equal(full.format, "pdf", "the format is the document's");
  const pick = firstHeld(await w.c.heldCaptures({ viewer: ADMIN, fields: "picker", now: NOW }));
  assert.ok(pick.capture !== null);
  assert.equal(pick.capture.sha256, w.whole);
  assert.equal(pick.actor, "member:m1");
});

test("R77 G6 (fix round 6): a document whose register holds only the parts (no whole row yet) and whose register document states its parts still answers the whole (controls: a one-part document is its own capture)", async () => {
  const w = multipart({ wholeRow: false });
  const full = firstHeld(await w.c.heldCaptures({ viewer: ADMIN, now: NOW }));
  assert.ok(full.capture !== null && "bytes" in full);
  assert.equal(full.capture.sha256, w.whole);
  assert.equal(full.bytes, 41502904);
  const one = fresh({ evidence: bucket() });
  const d = H("a1");
  one.s.sql.exec(`INSERT INTO bundles (bundle_id, object_type, group_id, title, current_state, created, last_updated, bundle_sha, row_version)
                  VALUES ('INFO-2', 'information', 'g', 't', 'collected', '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z', 'x', 1)`);
  one.s.sql.exec(`INSERT INTO register (capture_sha, bundle_id, path, bytes) VALUES (?, 'INFO-2', 'x', 100)`, d);
  const oneRow = firstHeld(await one.c.heldCaptures({ viewer: ADMIN, now: NOW }));
  assert.ok(oneRow.capture !== null);
  assert.equal(oneRow.capture.sha256, d);
});

test("R77 G12d (fix round 6): a 40 MB 5-part row answers `whole` from the store under the whole's digest, never from the first part's size: true when the whole is kept, false when it is not, even though a part is held", async () => {
  /** @type {[string, boolean][]} */
  const stores = [["whole", true], ["parts", false]];
  for (const [inStore, want] of stores) {
    const w = multipart({ inStore });
    /** @type {string[]} */
    const heads = [];
    const head = w.b.head.bind(w.b);
    w.b.head = /** @param {string} k */ async (k) => { heads.push(k); return head(k); };
    const r = firstHeld(await w.c.heldCaptures({ viewer: ADMIN, now: NOW }));
    assert.equal(r.whole, want, inStore);
    assert.deepEqual(heads, [`bio/captures/${w.whole}`], "the store was asked once, about the whole");
  }
  const old = multipart({ wholeRow: false, inStore: "parts" });
  assert.equal(firstHeld(await old.c.heldCaptures({ viewer: ADMIN, now: NOW })).whole, false, "no whole row in the register: the stated whole is still what is asked");
});

/* ---- G12a (R77, R91): the archive grouping asks nothing for what is no archive ---- */

/** @param {number} n */
function nullFormat(n) {
  const b = bucket();
  const calls = { head: 0, get: 0 };
  /* each of the store's reads counted, then answered as the store answers it (`head` takes the key, `get` the key and its options) */
  const head = b.head.bind(b);
  b.head = /** @param {string} k */ async (k) => { calls.head++; return head(k); };
  const get = b.get.bind(b);
  b.get = /** @param {string} k @param {{readonly range?: ByteRange | Headers | null | undefined} | null} [o] */ async (k, o) => { calls.get++; return get(k, o); };
  const f = fresh({ evidence: b, env: {} });
  for (const t of PROVENANCE_SCHEMA.split("\n").filter((l) => !l.trim().startsWith("--")).join("\n").split(";")) if (t.trim()) f.s.db.exec(t);
  /** @type {string[]} */
  const registered = [];
  const prov = acquisitionProvenance({ sql: { exec: f.rows }, registered });
  /** @type {*} acquisition's provenance stand-in as this module's store takes it, left unstated until acquisition's fixture answers
      provenance's `CaptureGrade` (its `why`) */
  const register = prov;
  f.c.provenance = register;
  /** @type {*} the host handed to acquisition, left unstated until acquisition's storage takes record-core's `SqlHandle`
      (its `AcquisitionStorage` states membership's, whose rows hold no bytes) */
  const host = { storage: f.s };
  f.c.acquisition = acquisitionOf(host, { record: f.core, provenance: prov, membership: { isAdministrator: () => false } });
  /** @type {{id: string, d: string}[]} */
  const docs = [];
  for (let i = 0; i < n; i++) {
    const body = new TextEncoder().encode(`plain document ${i} ${"x".repeat(50 + i)}`);
    const d = sha(body), id = `INFO-${String(i).padStart(3, "0")}`;
    b.held.set(`bio/captures/${d}`, body);
    f.s.sql.exec(`INSERT INTO bundles (bundle_id, object_type, group_id, title, current_state, created, last_updated, bundle_sha, row_version)
                  VALUES (?, 'information', 'g', 't', 'collected', '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z', 'x', 1)`, id);
    f.s.sql.exec(`INSERT INTO register (capture_sha, bundle_id, path, bytes) VALUES (?, ?, 'x', ?)`, d, id, body.length);
    /* the register document profiles the capture with NO format: the case the walker's slow rows were */
    f.s.sql.exec(`INSERT INTO files (bundle_id, path, content, blob_sha, bytes, sha256) VALUES (?, 'data/provenance.json', ?, NULL, 1, 'x')`,
                 id, JSON.stringify({ documents: [{ capture: { sha256: d }, profile: {} }] }));
    prov.homes[d] = id; registered.push(d);
    docs.push({ id, d });
  }
  return { ...f, b, calls, docs };
}

test("R77 R91 G12a (fix round 6; acquisition's notArchivesAmong): 20 captures profiled with no format, drawn in full twice, make no store call at all the second time", async () => {
  assert.equal(typeof acquisition.notArchivesAmong, "function", "acquisition exports notArchivesAmong (G12a, merge 2): red by name until it merges");
  const w = nullFormat(20);
  await w.c.heldCaptures({ viewer: ADMIN, limit: 500, now: NOW });
  const before = w.calls.head + w.calls.get;
  let listed = 0;
  const archiveList = w.c.archiveList.bind(w.c);
  w.c.archiveList = (args) => { listed++; return archiveList(args); };
  await w.c.heldCaptures({ viewer: ADMIN, limit: 500, now: NOW });
  assert.equal(listed, 0, "the second draw does not even ask the archive listing about them");
  assert.equal(w.calls.head + w.calls.get, before, "the second draw asks the store for none of them");
});

test("R77 G12a (fix round 6): the picker row names the format the register document profiles the capture as (null where it names none)", async () => {
  const w = multipart();
  assert.equal(firstHeld(await w.c.heldCaptures({ viewer: ADMIN, fields: "picker", now: NOW })).format, "pdf");
  const n = nullFormat(1);
  assert.equal(firstHeld(await n.c.heldCaptures({ viewer: ADMIN, fields: "picker", now: NOW })).format, null);
});

/* ---- G2 (R104): fetch_done ---- */

test("R104 G2 (fix round 6): recordFetchDone records one row per session and fetchesDone lists them oldest first, paged by cursor, bounded; a second record for a session, a blank session, a machine opener record nothing (controls)", () => {
  const { c } = fresh();
  /** @typedef {{session: string, document: string, opener: string, project?: string | null, at?: string}} FetchDone */
  /** @param {FetchDone | null | undefined} o */
  const rec = (o) => c.recordFetchDone(o);
  assert.deepEqual(rec({ session: "s1", document: "INFO-1", opener: "member:ann", project: "P-1", at: "2026-10-22T10:00:00Z" }), { recorded: true });
  assert.deepEqual(rec({ session: "s1", document: "INFO-9", opener: "member:bob", project: "P-2", at: "2026-10-22T11:00:00Z" }), { recorded: false }, "once for a session");
  assert.deepEqual(rec({ session: "s2", document: "INFO-2", opener: "member:ann", project: null, at: "2026-10-22T09:00:00Z" }), { recorded: true });
  /** @type {(FetchDone | null | undefined)[]} */
  const bads = [{ session: "", document: "D", opener: "member:ann" }, { session: "s3", document: "", opener: "member:ann" },
                { session: "s3", document: "D", opener: "" }, { session: "s3", document: "D", opener: "class:admin" }, null, undefined];
  for (const bad of bads)
    assert.deepEqual(rec(bad), { recorded: false }, JSON.stringify(bad));
  const all = c.fetchesDone({});
  assert.deepEqual(all.fetches.map((x) => x.session), ["s2", "s1"], "oldest first by instant");
  const second = all.fetches[1];
  assert.ok(second !== undefined);
  assert.deepEqual(second, { session: "s1", document: "INFO-1", opener: "member:ann", project: "P-1", at: "2026-10-22T10:00:00Z", cursor: second.cursor });
  const one = c.fetchesDone({ limit: 1 });
  assert.deepEqual([one.fetches.length, one.truncated, typeof one.next], [1, true, "string"]);
  assert.deepEqual(c.fetchesDone({ limit: 1, after: one.next }).fetches.map((x) => x.session), ["s1"]);
  const oneFirst = one.fetches[0];
  assert.ok(oneFirst !== undefined);
  const [afterFirst] = c.fetchesDone({ limit: 1, after: oneFirst.cursor }).fetches;
  assert.ok(afterFirst !== undefined);
  assert.equal(afterFirst.session, "s1");
});

/* ---- G2 (R96, R105): heldAt's look is bounded ---- */

const ADDR = "https://big.example/file.pdf";
function looked() {
  const f = fresh({ gov: governor() });
  f.s.sql.exec(`INSERT INTO members (member_id, cover, role, status, created, updated) VALUES ('m1', 'c', 'member', 'active', '2026-01-01', '2026-01-01')`);
  /** the stand-in, as a grade is laid on it @type {object} */
  const stand = provenance(f.s);
  f.c.provenance = Object.assign(stand, { captureGrade: () => ({ grade: "B", route: "direct", determined: true, basis: "measured", why: "fetched" }) });
  const d = H("a1");
  f.s.sql.exec(`INSERT INTO bundles (bundle_id, object_type, group_id, title, current_state, created, last_updated, bundle_sha, row_version)
                VALUES ('INFO-1', 'information', 'g', 't', 'collected', '2026-02-01T00:00:00Z', '2026-02-01T00:00:00Z', 'x', 1)`);
  f.s.sql.exec(`INSERT INTO register (capture_sha, bundle_id, path, bytes) VALUES (?, 'INFO-1', 'x', 100)`, d);
  receipt(f.s, { address: ADDR, capture: d, first: "2026-02-01T10:00:00Z" });
  f.s.sql.exec(`INSERT INTO files (bundle_id, path, content, blob_sha, bytes, sha256) VALUES ('INFO-1', 'data/provenance.json', ?, NULL, 1, 'x')`,
               JSON.stringify({ documents: [{ capture: { sha256: d, method: "fetched" } }] }));
  return f;
}
/* a throttled upstream: chunks of 1 MiB on demand, a count of the bytes pulled, optionally a declared length */
/** @param {{length?: number | null, total?: number}} [o] */
function stream({ length = null, total = 100 * MiB } = {}) {
  const pulled = { bytes: 0 };
  const body = new ReadableStream({ pull(ctl) { if (pulled.bytes >= total) return ctl.close(); pulled.bytes += MiB; ctl.enqueue(new Uint8Array(MiB)); } }, { highWaterMark: 0 });
  return { pulled, response: () => (length === null ? new Response(body, { status: 200, headers: {} })
                                                    : new Response(body, { status: 200, headers: { "content-length": String(length) } })) };
}

test("R96 R105 G2 (fix round 6): a look at a source that declares more than 8 MiB reads no body at all, and one that declares nothing is read no further than 8 MiB; both answer undetermined with `large: true` at once, and the outcome is still R8's (control: a small body is compared as before)", async () => {
  /** @type {(number | null)[]} */
  const declaredLengths = [100 * MiB, null];
  for (const declared of declaredLengths) {
    const f = looked();
    const up = stream({ length: declared });
    const net = network({ [ADDR]: () => up.response() });
    try {
      const r = await f.c.heldAt({ address: ADDR, check: true, viewer: ADMIN, member: "member:m1" });
      assert.ok("held" in r && "changed" in r && r.changed !== null && r.changed !== undefined && "large" in r.changed && "basis" in r.changed);
      assert.deepEqual([r.held, r.changed.state, r.changed.large], [true, "undetermined", true], String(declared));
      assert.equal(typeof r.changed.basis, "string");
      if (declared !== null) assert.equal(up.pulled.bytes, 0, "a declared length over the bound: not a byte pulled");
      else assert.ok(up.pulled.bytes <= 9 * MiB, `no more than the bound and a chunk (${up.pulled.bytes})`);
      const reach = f.c.sourceReachability({ addressNorm: ADDR });
      assert.ok(reach.known === true);
      assert.equal(reach.last_outcome, "success");
    } finally { net.restore(); }
  }
  const f = looked();
  const small = new TextEncoder().encode("small");
  f.s.sql.exec(`UPDATE register SET capture_sha = ? WHERE bundle_id = 'INFO-1'`, sha(small));
  f.s.sql.exec(`UPDATE captured_locators SET capture_sha = ?`, sha(small));
  f.s.sql.exec(`UPDATE files SET content = ? WHERE bundle_id = 'INFO-1'`, JSON.stringify({ documents: [{ capture: { sha256: sha(small), method: "fetched" } }] }));
  const net = network({ [ADDR]: () => new Response(small) });
  try {
    const r = await f.c.heldAt({ address: ADDR, check: true, viewer: ADMIN, member: "member:m1" });
    assert.ok("changed" in r && r.changed !== null && r.changed !== undefined);
    assert.deepEqual([r.changed.state, "large" in r.changed], ["unchanged", false]);
  } finally { net.restore(); }
});

/* ---- G4 (R73): the door never turns a kept capture into a failed act ---- */

/** @param {unknown} o @param {number} [status] @returns {Response} */
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });
/** @param {Promise<Response>} res @returns {Promise<Answered>} */
const doAnswer = async (res) => {
  const r = await res; const out = await r.json();
  assert.ok(typeof out === "object" && out !== null);
  if (!("ok" in out && out.ok === true)) return { answered: false };
  /* the envelope this module's own Durable Object answered (`acquireStore` below): decoded here, as the control plane's reader decodes it */
  const result = /** @type {{status?: number, body?: unknown} & {[k: string]: unknown} | undefined} */ ("result" in out ? out.result : undefined);
  if (result === undefined) return { answered: true, reply: { status: r.status, body: out } };
  return { answered: true, result, reply: { status: r.status, body: out } };
};
// fixtures-contract: answer-envelope door-helpers
/** @param {string} op */
const storeSilent = (op) => json({ ok: false, reason: "STORE_DID_NOT_ANSWER", op }, 502);
/** @type {{[k: string]: unknown}} */
const kept = { ok: true, existed: false, document: { file: "f", locator: "https://t.example/d", capture: { sha256: H("ab") } } };
/** @returns {Stub} */
const acquireStore = () => ({ fetch: async () => json({ ok: true, result: { status: 200, body: kept } }) });
/** @param {() => Promise<ReadResult>} readAcquired @returns {Handlers} */
const parts = (readAcquired) => ({ json, storeSilent, doAnswer, storageAbsent: () => json({}, 503), cls: "member", member: true, sessMember: "member:ann", storeName: "bio",
                                   requiredArgument: unreached("requiredArgument"), key: unreached("key"), readAcquired });
const post = () => new Request("https://p/?op=acquire", { method: "POST", body: JSON.stringify({ locator: "https://t.example/d" }) });
/* an evidence store bound, never read or written by the acquire (which asks only that one is bound) */
/** @type {OpEnv} */
const env = { CAPTURES: { async get() { return null; }, async head() { return null; }, async put() { return null; } } };

test("R73 G4 (fix round 6): an extraction deferral {reading_pending, sha, diag} is relayed unchanged beside the document, 200; a read that throws or answers nothing is a 200 with the kept capture, reading_pending, its digest and a diag naming the failure, never a 502 (control: a read that answers is relayed as before)", async () => {
  /** @type {{[k: string]: unknown}} */
  const deferral = { ...kept };
  deferral.reading_pending = true; deferral.sha = H("ab"); deferral.diag = { name: "Error", message: "stub went away" };
  const relayed = await captureOp("acquire", post(), new URL("https://p/?op=acquire"), env, acquireStore, parts(async () => ({ body: deferral })));
  assert.ok(relayed !== null);
  assert.equal(relayed.status, 200);
  const rb = await relayed.json();
  assert.ok(typeof rb === "object" && rb !== null && "reading_pending" in rb && "sha" in rb && "diag" in rb && "document" in rb);
  const rbDoc = rb.document;
  assert.ok(typeof rbDoc === "object" && rbDoc !== null && "capture" in rbDoc);
  const rbCapture = rbDoc.capture;
  assert.ok(typeof rbCapture === "object" && rbCapture !== null && "sha256" in rbCapture);
  assert.deepEqual([rb.reading_pending, rb.sha, rb.diag, rbCapture.sha256], [true, H("ab"), deferral.diag, H("ab")]);
  /** @type {string[]} */
  const logged = [];
  const quiet = mock.property(console, "error", /** @param {...unknown} a */ (...a) => { logged.push(a.join(" ")); });
  try {
    /** @type {(() => Promise<ReadResult>)[]} */
    const readers = [async () => { throw new Error("the stub went away"); }, async () => undefined, async () => ({})];
    for (const readAcquired of readers) {
      const res = await captureOp("acquire", post(), new URL("https://p/?op=acquire"), env, acquireStore, parts(readAcquired));
      assert.ok(res !== null);
      assert.equal(res.status, 200, "a kept capture is never a failed act");
      const b = await res.json();
      assert.ok(typeof b === "object" && b !== null && "ok" in b && "reading_pending" in b && "sha" in b && "document" in b && "diag" in b);
      const bDoc = b.document;
      assert.ok(typeof bDoc === "object" && bDoc !== null && "capture" in bDoc);
      const bCapture = bDoc.capture;
      assert.ok(typeof bCapture === "object" && bCapture !== null && "sha256" in bCapture);
      assert.deepEqual([b.ok, b.reading_pending, b.sha, bCapture.sha256], [true, true, H("ab"), H("ab")]);
      const diag = b.diag;
      assert.ok(typeof diag === "object" && diag !== null && "message" in diag);
      assert.equal(typeof diag.message, "string");
    }
  } finally { quiet.mock.restore(); }
  assert.ok(logged.length >= 1, "the failure is logged once for the deploy to name");
  const ok = await captureOp("acquire", post(), new URL("https://p/?op=acquire"), env, acquireStore, parts(async () => {
    /** @type {{[k: string]: unknown}} */
    const read = { ...kept };
    read.reading = { read: true };
    return { body: read };
  }));
  assert.ok(ok !== null);
  const ob = await ok.json();
  assert.ok(typeof ob === "object" && ob !== null && "reading" in ob);
  assert.deepEqual(["reading_pending" in ob ? ob.reading_pending : undefined, "diag" in ob ? ob.diag : undefined, ob.reading], [undefined, undefined, { read: true }]);
});
