/* store-door R4 (was control-plane R46; DEC-113; K1252, K1253): a purge of held material is refused in the record store's
   door. Driven through `dispatch(req, store)` with the reader `plane` hands it (`store.purgeHeld`, actions R60) and the
   object's namespace (`store.namespace()`, plane R2, R14): a purge of the real record runs only when the reader answers
   exactly `false`, and is otherwise refused 409 PURGE_HOLD_IN_PLACE (C-69.5) before record-core's arm runs; `scratch` is
   never refused for a hold. A record fixture shows nothing is cleared, read for proof or written. Moved from
   control-plane's `purge-hold.test.mjs` at the split (K1974); the Worker's relay of the refusal stays control-plane's. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { go as ask } from "./harness.mjs";
import { record } from "./record.mjs";
import { recordOf, recordCoreOps } from "../../../src/record-core/index.mjs";
const { DISPATCH_CHECKS } = await import("../../../src/answer-envelope/checks.mjs");
/** @import { DoorReply, DoorStore, Json, JsonObject } from "./harness.mjs" */

/** What the hold reader is asked: the bundle a purge names, or null for the whole store. @typedef {{bundleId: string | null}} HoldAsked */
/** A hold reader as a fake store's caller hands it: answers what it is asked. @typedef {(asked: HoldAsked) => unknown} HoldReader */
/** What a fake store records: how often its purge route ran, and what its hold reader was asked. @typedef {{routes: number, asked: HoldAsked[]}} HoldLog */

/** Whether a fake's `held` is a reader it asks, rather than the answer itself. @param {unknown} held @returns {held is HoldReader} */
const isReader = (held) => typeof held === "function";
/** A member of the door's answer read as the object the test relies on it being. @param {Json | undefined} v @returns {JsonObject} */
function obj(v) {
  assert.ok(v !== null && typeof v === "object" && !Array.isArray(v), `an object: ${JSON.stringify(v)}`);
  return v;
}
/** A member of the door's answer read as the text the test relies on it being. @param {Json | undefined} v @returns {string} */
function str(v) {
  assert.ok(typeof v === "string", `a text: ${JSON.stringify(v)}`);
  return v;
}

/* A store whose purge route and reader record what reached them. */
/** @param {{namespace?: unknown, held?: unknown}} [shape] @returns {{s: DoorStore, log: HoldLog}} */
function store({ namespace = "bio", held } = {}) {
  /** @type {HoldLog} */
  const log = { routes: 0, asked: [] };
// fixtures-own: input a route map handed to the door under test; the purge route only counts that it ran
  /** @type {DoorStore} */
  const s = { namespace: () => namespace, routes: () => ({ purge: () => { log.routes++; return { ok: true, scope: "all" }; } }) };
  if (held !== undefined) s.purgeHeld = (a) => { log.asked.push(a); return isReader(held) ? held(a) : held; };
  return { s, log };
}
/** @param {DoorStore} s @param {string} path @returns {Promise<DoorReply>} */
const go = (s, path) => ask(s, path, { method: "POST" });

/** @param {DoorReply} r @param {string | null} bundleId */
function isHoldRefusal(r, bundleId) {
  const row = DISPATCH_CHECKS.PURGE_HOLD_IN_PLACE;
  assert.equal(r.status, 409);
  assert.deepEqual([r.json.ok, r.json.reason, r.json.code, r.json.check, r.json.translation, r.json.bundleId],
                   [false, "PURGE_HOLD_IN_PLACE", "PURGE_HOLD_IN_PLACE", "C-69.5", row.translation, bundleId]);
  assert.match(str(r.json.detail), /Nothing was removed/);
  /* it names nothing but the bundleId asked: no action, project or member */
  assert.deepEqual(Object.keys(r.json).sort(), ["bundleId", "check", "code", "detail", "error", "ok", "reason", "translation"]);
}

test("R4 (C-69.5): in `bio`, a purge the reader answers `true` for is refused 409 PURGE_HOLD_IN_PLACE before the purge route runs, the whole store (bundleId absent or empty, asked as null) and a single bundle alike; the reader is asked with the bundleId as record-core's arm reads it (negative control: answered `false`, the purge runs)", async () => {
  /** @type {[string, string | null][]} */
  const asks = [["", null], ["&bundleId=", null], ["&bundleId=PROJ-1", "PROJ-1"], ["&bundleId=INFO-2026-0001-x", "INFO-2026-0001-x"]];
  for (const [q, bundleId] of asks) {
    const { s, log } = store({ held: true });
    isHoldRefusal(await go(s, `purge?confirm=bio${q}`), bundleId);
    assert.deepEqual([log.routes, log.asked], [0, [{ bundleId }]], q);
    const ok = store({ held: false });
    const r = await go(ok.s, `purge?confirm=bio${q}`);
    assert.deepEqual([r.status, r.json, ok.log.routes, ok.log.asked], [200, { ok: true, result: { ok: true, scope: "all" } }, 1, [{ bundleId }]], q);
  }
});

test("R4: a failure to ask refuses too — a reader that throws, one never handed, and any answer but exactly `false` (a truthy or falsy non-boolean, a promise, undefined); a namespace unknown, not a function or throwing is the real record's, and asked", async () => {
  const answers = [() => { throw new Error("hold table unreadable"); }, 0, "", null, "false", 1, {}, Promise.resolve(false)];
  for (const held of answers) {
    const { s, log } = store({ held: typeof held === "function" ? held : () => held });
    isHoldRefusal(await go(s, "purge?confirm=bio&bundleId=B-1"), "B-1");
    assert.equal(log.routes, 0, String(held));
  }
  const none = store({});
  isHoldRefusal(await go(none.s, "purge?confirm=bio"), null);
  assert.equal(none.log.routes, 0);
  for (const namespace of [undefined, null, "", "Scratch", "nonsense"]) {
    const { s, log } = store({ namespace, held: true });
    isHoldRefusal(await go(s, "purge"), null);
    assert.deepEqual([log.routes, log.asked.length], [0, 1], String(namespace));
  }
  /* a namespace that is not a function, or one that throws, is the real record's: asked, and refused. One that is not a
     function is outside the door's stated `DoorStore` (whose code reads it as the real record's), so it is set as a
     plain write sets it, not through the stated kind */
  for (const ns of ["scratch", () => { throw new Error("x"); }, undefined]) {
    const { s, log } = store({ held: true });
    Reflect.set(s, "namespace", ns);
    isHoldRefusal(await go(s, "purge"), null);
    assert.equal(log.asked.length, 1, String(ns));
  }
});

test("R4: a purge reaching the `scratch` store is never refused for a hold — the reader is not asked, even one answering `true`, throwing or absent (negative control: the same reader refuses in `bio`)", async () => {
  for (const held of [true, () => { throw new Error("x"); }, undefined]) {
    const { s, log } = store({ namespace: "scratch", held });
    const r = await go(s, "purge?confirm=scratch&bundleId=B-1");
    assert.deepEqual([r.status, r.json.ok, log.routes, log.asked], [200, true, 1, []]);
  }
  const { s } = store({ namespace: "bio", held: true });
  assert.equal((await go(s, "purge")).status, 409);
});

test("R4: only `op=purge` is held — every other route runs without the reader being asked, and a route no module serves is still `unknown op` (negative control: purge is asked)", async () => {
  /** @type {HoldAsked[]} */
  const asked = [];
  /** @type {DoorStore} */
  const s = { namespace: () => "bio", purgeHeld: (a) => { asked.push(a); return true; },
              routes: () => ({ stats: () => "s", purgeproof: () => "p", allocid: () => "a" }) };
  for (const op of ["stats", "purgeproof", "allocid"]) assert.deepEqual((await go(s, op)).json, { ok: true, result: op[0] }, op);
  assert.deepEqual((await go(s, "nosuch")).json, { ok: false, error: "unknown op: nosuch" });
  assert.equal(asked.length, 0);
  /* purge with no route in the map: unknown op, nothing asked */
  assert.deepEqual((await go(s, "purge")).json, { ok: false, error: "unknown op: purge" });
  assert.equal(asked.length, 0);
// fixtures-own: input a route map handed to the door under test; the purge route only counts that it ran
  s.routes = () => ({ purge: () => ({ ok: true }) });
  assert.equal((await go(s, "purge")).status, 409);
  assert.equal(asked.length, 1);
});

test("R4: against a real record, a refused purge clears nothing and reads nothing for proof — the record's proof counts and its rows are unchanged — while an allowed one runs record-core's arm (its R72) and answers its scope", async () => {
  const { ctx, db } = await record();
  const rc = recordOf(ctx);
  rc.allocId("INFO", "2026");
  const before = rc.proofCounts();
  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all().map((t) => String(t.name));
  const snapshot = () => Object.fromEntries(tables.map((t) => {
    const counted = db.prepare(`SELECT COUNT(*) AS n FROM "${t}"`).get();
    assert.ok(counted);
    /** @type {[string, unknown]} the table's row count */
    const entry = [t, counted.n];
    return entry;
  }));
  const rows0 = snapshot();
  let proofReads = 0;
  const orig = rc.proofCounts.bind(rc);
  rc.proofCounts = () => { proofReads++; return orig(); };
  /** @param {boolean} held @returns {DoorStore} */
  const door = (held) => ({ namespace: () => "bio", purgeHeld: () => held,
                            routes: (url, body) => ({ purge: recordCoreOps(rc, url, body).purge }) });
  const r = await go(door(true), "purge?confirm=bio");
  assert.equal(r.status, 409);
  assert.equal(r.json.reason, "PURGE_HOLD_IN_PLACE");
  assert.equal(proofReads, 0, "the proof was read");
  assert.deepEqual(snapshot(), rows0, "a row changed");
  assert.deepEqual(orig(), before);
  /* negative control: cleared by the same door when the reader answers false */
  const ok = (await go(door(false), "purge?confirm=bio")).json;
  assert.equal(ok.ok, true);
  assert.equal(obj(ok.result).ok, true);
  assert.ok(proofReads >= 2);
});
