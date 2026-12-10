/* plane R77 (T51 fix round 5; E2; K4530), the platform check L on workerd under Miniflare, with the real Durable Object alarm and the real
   object storage: a reading that never returns (the isolate killed in the middle of it) is found started by the next runtime over the
   same storage, counted as an interrupted run, and not run first again; the ledger of the round before gains its columns. The runtimes
   are Miniflare's, which enforces no 128 MB and no CPU limit: the numbers of a read at the object's real share are the job's record's. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Miniflare } from "miniflare";

/** A value read by member: the plane's own answer, read by member (R2). @typedef {{readonly [member: string]: unknown}} Members */
/** Any value but undefined and null is read by member, as the language reads one. @param {unknown} v @returns {v is Members} */
const isThere = (v) => v !== undefined && v !== null;
/** A member of an answer by its path, read as `v.a.b` reads it: of undefined or null it throws a `TypeError`, as reading a
 *  member of either did (the plane's own answer, read back by its own tests, R2). @param {unknown} v @param {...string} path @returns {unknown} */
const at = (v, ...path) => {
  let x = v;
  for (const k of path) {
    if (x === undefined || x === null) throw new TypeError(`Cannot read properties of ${x} (reading '${k}')`);
    x = isThere(x) ? x[k] : undefined;   /* past the line above there is a value, so its member is read */
  }
  return x;
};
/** A list a value holds, its elements read member by member. @typedef {readonly unknown[]} Listed */
/** @param {unknown} v @returns {v is Listed} */
const isList = (v) => Array.isArray(v);
/** A list the code below calls a list's method on; anything else throws a `TypeError`, as that call did.
 *  @param {unknown} v @param {string} what @returns {Listed} */
const list = (v, what) => { if (!isList(v)) throw new TypeError(`${what} is not a function`); return v; };
/* The few members of Miniflare this file uses past its door (the tool's description of `miniflare` leaves the namespace's
   kind unresolved): a Durable Object namespace by its binding, a stub by an id from a name, and the stub's fetch, whose
   answer's JSON is read here. */
/** @typedef {{status: number, json(): Promise<unknown>, text(): Promise<string>}} StubAnswer */
/** @typedef {{fetch(url: string, init?: {method: string, body: string}): Promise<StubAnswer>}} Stub */
/** @typedef {{idFromName(name: string): unknown, get(id: unknown): Stub}} Namespace */
/** @param {unknown} v @returns {v is Namespace} */
const isNamespace = (v) => typeof v === "object" && v !== null && "get" in v && typeof v.get === "function" && "idFromName" in v && typeof v.idFromName === "function";
/** The store's namespace, as Miniflare answers it; one that is none throws the `TypeError` calling it did.
 *  @param {Miniflare} mf @returns {Promise<Namespace>} */
const storeNamespace = async (mf) => {
  /** @type {unknown} Miniflare's answer, whose kind its description leaves unresolved: guarded below */
  const ns = await mf.getDurableObjectNamespace("STORE");
  if (!isNamespace(ns)) throw new TypeError("ns.idFromName is not a function");
  return ns;
};
/** @param {number} ms @returns {Promise<void>} */
const pause = (ms) => new Promise((res) => setTimeout(res, ms));

const ENTRY = fileURLToPath(new URL("./l75-entry.mjs", import.meta.url));
const persist = mkdtempSync(join(tmpdir(), "plane-l77-"));
const boot = () => new Miniflare({
  modules: true, modulesRoot: "/", scriptPath: ENTRY, script: readFileSync(ENTRY, "utf8"),
  modulesRules: [{ type: "ESModule", include: ["**/*.mjs"] }],
  compatibilityDate: "2026-07-01", compatibilityFlags: ["nodejs_compat"],
  durableObjects: { STORE: { className: "Held", useSQLite: true } },
  r2Buckets: ["CAPTURES", "PUBLISHED"], bindings: { INSTANCE_NAME: "l77", VERSION: "test" },
  durableObjectsPersist: persist,
});
/** @param {Miniflare} mf @param {string} path @returns {Promise<unknown>} the entry's own route's answer (R2) */
const ask = async (mf, path) => {
  const ns = await storeNamespace(mf);
  const r = await ns.get(ns.idFromName("bio")).fetch(`http://do/l75/${path}`);
  const t = await r.text(); assert.equal(r.status, 200, t); return JSON.parse(t);
};
const d = "c".repeat(64);

test("R77 L: on workerd a run that never returns is stamped started with its try counted; the next runtime over the storage reaps it as an interrupted run and does not run it first again", { timeout: 120_000 }, async () => {
  const first = boot();
  try {
    const filed = await ask(first, `hang?sha=${d}`);
    assert.deepEqual(at(filed, "owed"), { ok: true });
    /** @type {unknown} */
    let s;
    for (let i = 0; i < 100; i++) { s = await ask(first, `state?sha=${"0".repeat(64)}`); if (at(s, "readHeld", "length")) break; await pause(100); }
    assert.equal(at(s, "readHeld", "length"), 1, "the alarm began the read");
    const [row] = list(at(s, "pending"), "s.pending");
    assert.equal(at(row, "attempts"), 1, "its try was counted before the owner ran");
    assert.equal(at(row, "running"), true);
  } finally { await first.dispose(); }   /* the isolate is gone: the run never returned */
  const second = boot();
  try {
    /** @type {unknown} */
    let row;
    for (let i = 0; i < 100; i++) { const s = await ask(second, `state?sha=${"0".repeat(64)}`); [row] = list(at(s, "pending"), "s.pending"); if (row && Number(at(row, "interrupted")) >= 1) break; await pause(100); }   /* `>=` with a number reads its side as a number */
    assert.equal(at(row, "interrupted"), 1, "found started and not finished: an interrupted run");
    assert.equal(at(row, "state"), "owed");
    assert.equal(at(row, "running"), false);
  } finally { await second.dispose(); }
});
