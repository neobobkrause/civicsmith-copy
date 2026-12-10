/* capture, fix round 4 (K4429; P10 of the performance lane, `heldcaptures` for a screen that lists documents and draws a few): the
   page is read as picker rows first, and the heavy fields only for the documents on screen, named by `bundle_ids`; the evidence
   store's reads and the archive groupings of one page overlap, and no document is read twice. At the module's interface over this
   module's fixture, acquisition's real archive listing, the evidence store's round trip and an examination's cost stated. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { fresh, bucket, network, sha } from "./fixture.mjs";
import { makeZip } from "../../make-zip.mjs";
import { provenance as acquisitionProvenance } from "../acquisition/fixture.mjs";
import { captureOps, HELD_IDS_MAX } from "../../../src/capture/index.mjs";
import { acquisitionOf } from "../../../src/acquisition/index.mjs";
import { PROVENANCE_SCHEMA } from "../../../src/provenance/schema.mjs";
/** @import { Capture } from "../../../src/capture/index.mjs" */
/** @import { AcquireAnswer } from "../../../src/acquisition/index.mjs" */
/** @import { FixtureProvenance } from "../acquisition/fixture.mjs" */
/** @import { ByteRange, FixtureStorage } from "./fixture.mjs" */
/** What the page asked of the store and the examination. @typedef {{head: number, get: number, exam: Map<unknown, number>, touched: Set<string>}} Calls */
/** The parts of a world the helpers below use.
 *  @typedef {{c: Capture, b: {held: Map<string, Uint8Array>}, s: FixtureStorage, prov: FixtureProvenance, registered: string[], calls: Calls}} World */

const ADMIN = "class:admin";
/** @param {number} ms @returns {Promise<void>} */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** @param {number} ms */
const spin = (ms) => { const end = performance.now() + ms; while (performance.now() < end); };
/** @param {{readonly held: readonly {readonly bundle_id: string}[]} | {readonly ok: boolean}} r @returns {string[]} */
const ids = (r) => { assert.ok("held" in r); return r.held.map((x) => x.bundle_id); };
/** A page's rows. @template R @param {{readonly held: readonly R[]} | {readonly ok: boolean}} r @returns {readonly R[]} */
const heldOf = (r) => { assert.ok("held" in r); return r.held; };

/* The walker's case: the copy holds 27 documents; the evidence store answers in `latency` ms; the examination costs `exam` ms of the
   thread. `calls` counts what the page asked of each. */
/** @param {{latency?: number, exam?: number}} [o] */
function world({ latency = 0, exam = 0 } = {}) {
  const b = bucket();
  /** @type {Map<unknown, number>} */
  const examined = new Map([]);
  /** @type {Set<string>} */
  const touched = new Set();
  /** @type {Calls} */
  const calls = { head: 0, get: 0, exam: examined, touched };
  /* each of the store's reads counted and slowed, then answered as the store answers it (`head` takes the key, `get` the key and its options) */
  const head = b.head.bind(b);
  b.head = /** @param {string} k */ async (k) => { calls.head++; calls.touched.add(k); if (latency) await sleep(latency); return head(k); };
  const get = b.get.bind(b);
  b.get = /** @param {string} k @param {{readonly range?: ByteRange | Headers | null | undefined} | null} [o] */ async (k, o) => { calls.get++; calls.touched.add(k); if (latency) await sleep(latency); return get(k, o); };
  const f = fresh({ evidence: b, env: { INSTANCE_NAME: "inst", VERSION: "9.9.9" } });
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
  f.c.registerReader("batch-examination", "ratification", (id) => { calls.exam.set(id, (calls.exam.get(id) || 0) + 1); spin(exam); return { eligible: true }; });
  return { ...f, b, prov, registered, calls };
}
/** @param {World} w @param {number} i @param {{state?: string}} [o] */
function held(w, i, { state = "collected" } = {}) {
  const bytes = new TextEncoder().encode(`<html>document ${i} ${"x".repeat(2000)}</html>`);
  const d = sha(bytes);
  w.b.held.set(`bio/captures/${d}`, bytes);
  const id = `INFO-${String(i).padStart(3, "0")}`;
  const created = `2026-01-${String(1 + (i % 28)).padStart(2, "0")}T00:00:00Z`;
  w.s.sql.exec(`INSERT INTO bundles (bundle_id, object_type, group_id, title, current_state, created, last_updated, bundle_sha, row_version)
                VALUES (?, 'information', 'g', ?, ?, ?, ?, 'x', 1)`, id, `title ${id}`, state, created, created);
  w.s.sql.exec(`INSERT INTO register (capture_sha, bundle_id, path) VALUES (?, ?, 'x')`, d, id);
  w.prov.homes[d] = id;
  w.registered.push(d);
  return id;
}
/** @param {World} w @param {number} [n] */
const fill = (w, n = 27) => Array.from({ length: n }, (_, i) => held(w, i));
/** @param {{calls: Calls}} w */
const fresh0 = (w) => { w.calls.head = 0; w.calls.get = 0; w.calls.exam.clear(); w.calls.touched.clear(); };
/** @param {World} w @param {string} id */
const digestOf = (w, id) => { const [row] = w.s.sql.exec("SELECT capture_sha FROM register WHERE bundle_id = ?", id); assert.ok(row !== undefined); return row.capture_sha; };
/** @param {unknown} d */
const keyOf = (d) => `bio/captures/${d}`;
/* the call as the door runs it */
/** @param {{c: Capture}} w @param {string} query */
const door = (w, query) => captureOps(w.c, new URL(`http://x/?op=heldcaptures&viewer=${ADMIN}&${query}`), {}, w.c.env).heldcaptures();

test("R77 R91 R102 (P10): a screen of 27 documents reads the page as picker rows, which ask the evidence store and the examination nothing, and the heavy fields of the 10 on screen, asking each of those once; the whole read asks all 27 (control)", async () => {
  const w = world({ latency: 40, exam: 15 });
  const all = fill(w);
  const began = performance.now();
  const picker = await w.c.heldCaptures({ viewer: ADMIN, limit: 500, fields: "picker" });
  assert.equal(heldOf(picker).length, 27);
  assert.deepEqual([w.calls.head, w.calls.get, w.calls.exam.size], [0, 0, 0], "the picker asks neither the store nor the examination");
  const shown = ids(picker).slice(0, 10);
  const detail = await w.c.heldCaptures({ viewer: ADMIN, limit: 500, bundle_ids: shown });
  const took = performance.now() - began;
  assert.deepEqual(ids(detail), shown, "the 10 on screen, in the page's order");
  assert.equal(w.calls.exam.size, 10, "the examination was asked of the 10 on screen only");
  assert.ok([...w.calls.exam.values()].every((n) => n === 1), "and each once");
  assert.deepEqual([...w.calls.touched].sort(), shown.map((id) => keyOf(digestOf(w, id))).sort(), "the evidence store was asked about the captures of the 10 on screen and no other");
  assert.ok(heldOf(detail).every((r) => "eligible" in r && r.eligible === true && r.whole === true && r.capture && "grade" in r.capture && "captured_for" in r && "age_days" in r),
    "they carry R77's full fields");
  if (process.env.P10_NUMBERS) console.log("P10 picker+10 full:", Math.round(took), "ms");
  assert.ok(took < 1000, `the two reads took ${Math.round(took)} ms with a 40 ms store and a 15 ms examination, under the second the walker's row asks`);
  /* control: the same screen read whole asks every document, which is what the fix avoids */
  fresh0(w);
  const whole = await w.c.heldCaptures({ viewer: ADMIN, limit: 500 });
  assert.equal(heldOf(whole).length, 27);
  assert.equal(w.calls.exam.size, 27);
  assert.equal(w.calls.touched.size, 27 - shown.length, "every capture of the page was read, but the 10 this instance proved held on the first read (G78)");
  assert.deepEqual(ids(whole), ids(picker), "same rows, same order");
  assert.deepEqual(all.slice().sort(), ids(whole).slice().sort());
});

test("R77 R102 (P10): `bundle_ids` selects which rows are answered, not which documents are in the list: a row is the page's row for a viewer who may see it, one the list does not hold is no row, and the order, `limit`, `truncated` and `next` are the page's", async () => {
  const w = world();
  const all = fill(w, 12);
  held(w, 90, { state: "verified" });
  const base = await w.c.heldCaptures({ viewer: ADMIN, limit: 500, fields: "picker" });
  const [a, b, c] = ids(base).slice(3, 6);
  const pick = await w.c.heldCaptures({ viewer: ADMIN, bundle_ids: [c, "INFO-NONE", a, "INFO-090", b] });
  assert.deepEqual(ids(pick), ids(base).filter((x) => [a, b, c].includes(x)), "only the listed documents the list holds, in the page's order");
  const paged = await w.c.heldCaptures({ viewer: ADMIN, bundle_ids: [a, b, c], limit: 2 });
  assert.ok("held" in paged);
  assert.equal(paged.held.length, 2);
  assert.equal(paged.truncated, true);
  const rest = await w.c.heldCaptures({ viewer: ADMIN, bundle_ids: [a, b, c], limit: 2, after: paged.next });
  assert.deepEqual([...ids(paged), ...ids(rest)], ids(pick), "`next` continues the same selection");
  assert.deepEqual(heldOf(await w.c.heldCaptures({ viewer: ADMIN, bundle_ids: [], fields: "picker" })).length, all.length, "an empty list selects nothing: the whole list");
  assert.deepEqual(heldOf(await w.c.heldCaptures({ viewer: "", bundle_ids: [a] })), [], "a viewer who may not see the document gets no row for it");
  /* with the picker too, and the route's comma list */
  assert.deepEqual(ids(await w.c.heldCaptures({ viewer: ADMIN, fields: "picker", bundle_ids: [b, a] })), ids(base).filter((x) => [a, b].includes(x)));
  assert.deepEqual(ids(await door(w, `bundle_ids=${c},${a}`)), ids(base).filter((x) => [a, c].includes(x)), "op=heldcaptures takes the ids as a comma list");
  /* beside `bundle_id`, which keeps its meaning (the one document's read), both apply */
  assert.deepEqual(ids(await w.c.heldCaptures({ viewer: ADMIN, bundle_id: a, bundle_ids: [a, b] })), [a]);
  assert.deepEqual(ids(await w.c.heldCaptures({ viewer: ADMIN, bundle_id: a, bundle_ids: [b] })), []);
});

test("R77 R102 (P10): an archive's row asked by `bundle_ids` still groups its files beside it; a file asked alone, whose archive is a row of the list, is no row of its own", async () => {
  const w = world();
  fill(w, 2);
  const z = makeZip([{ name: "a.txt", data: "ay" }, { name: "b.txt", data: "bee" }]);
  const net = network({ "https://files.example/set.zip": () => new Response(z, { headers: { "content-type": "application/zip" } }) });
  /** @type {AcquireAnswer | undefined} */
  let r;
  try { r = await w.c.acquire({ locator: "https://files.example/set.zip" }, { cls: "member", member: true, sessMember: "m1", storeName: "bio" }); }
  finally { net.restore(); }
  assert.ok(r !== undefined);
  assert.equal(r.body.ok, true);
  /** @param {string} id @param {string} digest */
  const promote = (id, digest) => {
    w.s.sql.exec(`INSERT INTO bundles (bundle_id, object_type, group_id, title, current_state, created, last_updated, bundle_sha, row_version)
                  VALUES (?, 'information', 'g', ?, 'collected', '2026-03-01T00:00:00Z', '2026-03-01T00:00:00Z', 'x', 1)`, id, `title ${id}`);
    w.s.sql.exec(`INSERT INTO register (capture_sha, bundle_id, path) VALUES (?, ?, 'x')`, digest, id);
    w.prov.homes[digest] = id;
  };
  promote("INFO-ZIP", sha(z));
  const unpack = r.body.unpack;
  assert.ok(typeof unpack === "object" && unpack !== null && !Array.isArray(unpack));
  const unpacked = unpack.documents || [];
  assert.ok(Array.isArray(unpacked));
  const files = unpacked.map((d) => {
    assert.ok(typeof d === "object" && d !== null && !Array.isArray(d));
    const container = d.container, capture = d.capture;
    assert.ok(typeof container === "object" && container !== null && !Array.isArray(container));
    assert.ok(typeof capture === "object" && capture !== null && !Array.isArray(capture) && typeof capture.sha256 === "string");
    promote(`INFO-ZIP-${container.index}`, capture.sha256); return `INFO-ZIP-${container.index}`; });
  assert.equal(files.length, 2);
  const asked = await w.c.heldCaptures({ viewer: ADMIN, bundle_ids: ["INFO-ZIP"] });
  assert.deepEqual(ids(asked), ["INFO-ZIP"]);
  assert.ok(asked.ok);
  const [archiveRow] = asked.held;
  assert.ok(archiveRow !== undefined && "files" in archiveRow);
  const shownFiles = archiveRow.files;
  assert.ok(Array.isArray(shownFiles));
  assert.deepEqual(shownFiles.map((f) => f.document), files, "the files beside their archive, though they were not named");
  assert.deepEqual(ids(await w.c.heldCaptures({ viewer: ADMIN, bundle_ids: [files[0]] })), [], "beside its archive, a file is not a row of its own");
});

test("R77 R102 (P10): a `bundle_ids` that is not a list of document ids, or names more than HELD_IDS_MAX, is the required-argument refusal naming it, nothing read", async () => {
  const w = world();
  fill(w, 3);
  for (const bad of [{ a: 1 }, 7, [1, 2], ["", "x"], [{}], Array.from({ length: HELD_IDS_MAX + 1 }, (_, i) => `INFO-${i}`)]) {
    const r = await w.c.heldCaptures({ viewer: ADMIN, bundle_ids: bad });
    assert.equal(r.ok, false, JSON.stringify(bad).slice(0, 40));
    assert.ok(r.ok === false && "argument" in r);
    assert.equal(r.reason, "REQUIRED_ARGUMENT_MISSING");
    assert.equal(r.argument, "bundle_ids");
  }
  assert.equal(w.calls.exam.size, 0, "nothing was asked of the examination");
  const exactly = await w.c.heldCaptures({ viewer: ADMIN, bundle_ids: Array.from({ length: HELD_IDS_MAX }, (_, i) => `INFO-${String(i).padStart(3, "0")}`) });
  assert.equal(exactly.ok, true, "control: HELD_IDS_MAX ids are accepted");
});

test("R77 R91 R102 (P10): the page's reads of the evidence store and its archive groupings overlap: the first grouping is asked before any of the store's heads for the page has answered, not after they all end", async () => {
  const w = world({ latency: 30 });
  fill(w, 6);
  let headsDone = 0;
  /** @type {number | null} */
  let doneAtFirstProbe = null;
  const head = w.b.head.bind(w.b);
  w.b.head = /** @param {string} k */ async (k) => { const r = await head(k); headsDone++; return r; };
  const list = w.c.archiveList.bind(w.c);
  w.c.archiveList = (args) => { if (doneAtFirstProbe === null) doneAtFirstProbe = headsDone; return list(args); };
  const r = await w.c.heldCaptures({ viewer: ADMIN, limit: 500 });
  assert.equal(heldOf(r).length, 6);
  assert.ok(heldOf(r).every((row) => row.whole === true), "every head answered");
  assert.equal(doneAtFirstProbe, 0, "no head had answered when the first grouping was asked");
});
