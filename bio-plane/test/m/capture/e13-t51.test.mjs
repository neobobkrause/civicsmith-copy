/* capture, fix round 5 (K4530; E13; PERFORMANCE P10: Held 3.0-4.7 s against the 2 s bar, full rows about 150 ms each): the full
   `heldcaptures` read of a screen's worth of documents (27 rows, limit 500) asks the evidence store as little as it can and begins what it
   asks in lanes of `HELD_PAGE_LANES`. At the module's interface over this module's fixture and acquisition's real archive listing.
   R77 (the row's `whole`), R91 (the page's lanes and wait). The golden is the answer the unchanged code gave for the same store,
   recorded once (E13_WRITE_GOLDEN=1 on that code), never written by hand. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { fresh, bucket, sha } from "./fixture.mjs";
import { provenance as acquisitionProvenance } from "../acquisition/fixture.mjs";
import { acquisitionOf, MULTIPART_KEEP_MAX } from "../../../src/acquisition/index.mjs";
import { PROVENANCE_SCHEMA } from "../../../src/provenance/schema.mjs";

const MiB = 1024 * 1024;
const PART = 8 * MiB;   // R86: a capture within one part is its own whole
const LANES = 8;   // R91: the lanes a page is read in
const ADMIN = "class:admin";
const NOW = "2026-03-12T00:00:00Z";
/** @param {number} ms @returns {Promise<void>} */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** @import { Capture } from '../../../src/capture/index.mjs' */
/** The rows of a list `heldCaptures` answered (a refusal has none: the test fails there).
 *  @template T @param {{readonly ok: true, readonly held: T} | {readonly ok: false}} r @returns {T} */
const heldOf = (r) => { assert.ok(r.ok); return r.held; };
/** @param {{readonly ok: true, readonly held: readonly {readonly bundle_id: string}[]} | {readonly ok: false}} r */
const ids = (r) => heldOf(r).map((x) => x.bundle_id);
const GOLDEN = new URL("./e13-golden.json", import.meta.url);

/* The walker's screen: the copy holds `n` documents; the store answers after `latency` ms; `calls` counts the heads and the most in flight at once. */
/** The copy, its evidence bucket (each `head` counted), provenance's register stand-in and what it registered.
 *  @typedef {{readonly c: Capture, readonly s: {readonly sql: {exec(q: string, ...args: unknown[]): unknown}}, readonly b: {readonly held: Map<string, Uint8Array>, head: (k: string) => Promise<unknown>},
 *    readonly prov: {readonly homes: {[digest: string]: string}}, readonly registered: string[], readonly calls: {head: number, flight: number, peak: number, keys: string[]}}} World */
/** @param {{latency?: number}} [o] @returns {World} */
function world({ latency = 0 } = {}) {
  const b = bucket();
  /** @type {{head: number, flight: number, peak: number, keys: string[]}} */
  const calls = { head: 0, flight: 0, peak: 0, keys: [] };
  const head = b.head.bind(b);
  /** @param {string} k */
  b.head = async (k) => {
    calls.head++; calls.keys.push(k);
    calls.flight++; calls.peak = Math.max(calls.peak, calls.flight);
    try { if (latency) await sleep(latency); return await head(k); } finally { calls.flight--; }
  };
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
  return { ...f, b, prov, registered, calls };
}
/* One document: its bytes (held whole in the store unless `inStore` is false), and the size its register row records (`size`: a number, or
   null where the register recorded none; by default the bytes' own length, as keeping records it). */
/** @param {World} w @param {number} i @param {{size?: number | null, inStore?: boolean}} [o] */
function held(w, i, { size = undefined, inStore = true } = {}) {
  const bytes = new TextEncoder().encode(`<html>document ${i} ${"x".repeat(200 + i)}</html>`);
  const d = sha(bytes);
  if (inStore) w.b.held.set(`bio/captures/${d}`, bytes);
  const id = `INFO-${String(i).padStart(3, "0")}`;
  const created = `2026-01-${String(1 + (i % 28)).padStart(2, "0")}T00:00:00Z`;
  w.s.sql.exec(`INSERT INTO bundles (bundle_id, object_type, group_id, title, current_state, created, last_updated, bundle_sha, row_version)
                VALUES (?, 'information', 'g', ?, 'collected', ?, ?, 'x', 1)`, id, `title ${id}`, created, created);
  w.s.sql.exec(`INSERT INTO register (capture_sha, bundle_id, path, bytes) VALUES (?, ?, 'x', ?)`, d, id, size === undefined ? bytes.length : size);
  /* the register document profiles the capture as a page, so the archive grouping (R77) asks the store nothing of it */
  w.s.sql.exec(`INSERT INTO files (bundle_id, path, content, blob_sha, bytes, sha256) VALUES (?, 'data/provenance.json', ?, NULL, 1, 'x')`,
               id, JSON.stringify({ documents: [{ capture: { sha256: d }, profile: { format: { format: "html" } } }] }));
  w.prov.homes[d] = id;
  w.registered.push(d);
  return { id, d };
}
/** @param {World} w @param {{size?: number | null, inStore?: boolean}} [opts] */
const fill = (w, n = 27, opts = {}) => Array.from({ length: n }, (_, i) => held(w, i, opts));
/** @param {string} d */
const keyOf = (d) => `bio/captures/${d}`;

test("R77 R91 E13 (P10): the full read of 27 documents whose register recorded the size they were kept at asks the evidence store for none of them, and answers `whole: true` for each, in the page's order", async () => {
  const w = world({ latency: 20 });
  const docs = fill(w, 27);
  const r = await w.c.heldCaptures({ viewer: ADMIN, limit: 500, now: NOW });
  assert.equal(heldOf(r).length, 27);
  assert.equal(w.calls.head, 0, "27 documents, 27 distinct fingerprints, and the store was asked about none: the register's size says");
  assert.ok(heldOf(r).every((x) => x.whole === true));
  assert.deepEqual(new Set(ids(r)), new Set(docs.map((d) => d.id)));
});

test("R77 R91 E13 (P10): a document whose register recorded no size, or a capture held in parts (a whole may be owed), is asked of the store once, each fingerprint once, at most HELD_PAGE_LANES at a time and more than one at a time; a capture held in one part is not asked", async () => {
  const w = world({ latency: 30 });
  const small = fill(w, 6);                                   // sizes recorded within one part: their own whole, not asked
  const edge = held(w, 50, { size: PART });                    // exactly one part: not asked
  const parts = Array.from({ length: 3 }, (_, k) => held(w, 150 + k, { size: PART + 1 + k * MiB }));   // in parts, whole kept: asked
  const owed = held(w, 160, { size: 20 * MiB, inStore: false });                              // in parts, the keep not yet run: asked, false
  const unknown = Array.from({ length: 14 }, (_, k) => held(w, 100 + k, { size: null }));   // no size recorded: asked
  const past = Array.from({ length: 4 }, (_, k) => held(w, 200 + k, { size: MULTIPART_KEEP_MAX + 1 + k }));   // past the bound: asked
  const gone = held(w, 300, { size: MULTIPART_KEEP_MAX + 9, inStore: false });                    // past the bound, no whole object: asked, false
  const r = await w.c.heldCaptures({ viewer: ADMIN, limit: 500, now: NOW });
  assert.equal(heldOf(r).length, 6 + 1 + 3 + 1 + 14 + 4 + 1);
  const asked = [...unknown, ...parts, owed, ...past, gone].map((x) => keyOf(x.d)).sort();
  assert.deepEqual([...w.calls.keys].sort(), asked, "exactly the unsized, the in-parts and the past-the-bound fingerprints, none twice, none of those held in one part");
  assert.ok(w.calls.peak > 1, `the heads overlap (peak ${w.calls.peak})`);
  assert.ok(w.calls.peak <= LANES, `at most ${LANES} at once (peak ${w.calls.peak})`);
  const whole = new Map(heldOf(r).map((x) => [x.bundle_id, x.whole]));
  assert.ok([...small, edge].every((x) => whole.get(x.id) === true));
  assert.ok(parts.every((x) => whole.get(x.id) === true), "in parts with a whole object held: whole");
  assert.equal(whole.get(owed.id), false, "in parts and the whole not yet made (its keep owed): not whole, as the store says");
  assert.ok(unknown.every((x) => whole.get(x.id) === true), "an unsized copy held whole reads whole");
  assert.ok(past.every((x) => whole.get(x.id) === true), "a copy past the bound with a whole object (keepPast, R103) reads whole: the size alone does not say false");
  assert.equal(whole.get(gone.id), false, "past the bound and no whole object: held in parts");
});

test("R77 E13 (P10): the full read's rows are the page's rows in the page's order whatever the order the store answers in", async () => {
  const w = world();
  fill(w, 12, { size: null });
  /** @type {string[]} */
  const heads = [];
  const head = w.b.head.bind(w.b);
  /** @param {string} k */
  w.b.head = async (k) => { heads.push(k); await sleep(k.charCodeAt(k.length - 1) % 7); return head(k); };   // answers out of order
  const picker = await w.c.heldCaptures({ viewer: ADMIN, limit: 500, fields: "picker", now: NOW });
  const full = await w.c.heldCaptures({ viewer: ADMIN, limit: 500, now: NOW });
  assert.deepEqual(ids(full), ids(picker), "the page's order");
  assert.equal(heads.length, 12);
});

/* The answer is unchanged: for a store consistent with its register (the sizes kept are the sizes held, an unsized copy or one past the
   bound held whole or not), the full read answers byte for byte what the code before E13 answered (E13_WRITE_GOLDEN=1 on that code). */
function goldenWorld() {
  const w = world();
  const sized = fill(w, 12);
  const unsized = Array.from({ length: 6 }, (_, k) => held(w, 100 + k, { size: null }));
  const unsizedGone = held(w, 150, { size: null, inStore: false });
  const parts = Array.from({ length: 2 }, (_, k) => held(w, 160 + k, { size: PART + 1 + k * MiB }));
  const partsOwed = held(w, 170, { size: 20 * MiB, inStore: false });
  const past = Array.from({ length: 3 }, (_, k) => held(w, 200 + k, { size: MULTIPART_KEEP_MAX + 1 + k }));
  const pastGone = held(w, 250, { size: MULTIPART_KEEP_MAX + 2, inStore: false });
  return { w, all: [...sized, ...unsized, unsizedGone, ...parts, partsOwed, ...past, pastGone] };
}
test("R77 E13 (P10): the full read answers byte for byte what the code before E13 answered, for a store consistent with its register (a recorded answer, compared)", async () => {
  const { w } = goldenWorld();
  const got = await w.c.heldCaptures({ viewer: ADMIN, limit: 500, now: NOW });
  const text = JSON.stringify(got, null, 1);
  if (process.env.E13_WRITE_GOLDEN === "1") { writeFileSync(GOLDEN, text + "\n"); return; }
  assert.equal(text + "\n", readFileSync(GOLDEN, "utf8"));
  const wholes = heldOf(got).map((x) => x.whole);
  assert.ok(wholes.includes(true) && wholes.includes(false), "the golden holds both answers");
});
