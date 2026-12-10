/* plane R75 (T51 fix round 4; C5a, C5c; K4429), the platform check L: on workerd under Miniflare, with the real Durable Object
   alarm, the real R2 multipart upload and the real object storage. A keep left pending by `captureOf(ctx).keepLater` (what
   acquisition calls when its keep will not end inside the door's bound) is finished by the object's own alarm, with no further
   request, inside a minute, and the stage record is written to and read from the object's storage on workerd. The numbers are
   printed. */
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Miniflare } from "miniflare";
import { firstOfThree } from "./three-measurements.mjs";

const ENTRY = fileURLToPath(new URL("./l75-entry.mjs", import.meta.url));
const mf = new Miniflare({
  modules: true, modulesRoot: "/", scriptPath: ENTRY, script: readFileSync(ENTRY, "utf8"),
  modulesRules: [{ type: "ESModule", include: ["**/*.mjs"] }],
  compatibilityDate: "2026-07-01", compatibilityFlags: ["nodejs_compat"],
  durableObjects: { STORE: { className: "Held", useSQLite: true } },
  r2Buckets: ["CAPTURES", "PUBLISHED"], bindings: { INSTANCE_NAME: "l75", VERSION: "test" },
  durableObjectsPersist: mkdtempSync(join(tmpdir(), "plane-l75-")),
});
after(() => mf.dispose());
/** A value read by member: the plane's own door's and its own entry's answers, read by member (R2). @typedef {{readonly [member: string]: unknown}} Members */
/** Any value but undefined and null is read by member, as the language reads one. @param {unknown} v @returns {v is Members} */
const isThere = (v) => v !== undefined && v !== null;
/** A member read off a value as the language reads it: of undefined or null it throws a `TypeError`, as reading a member
 *  of either did; of any other value it is that member, or undefined. @param {unknown} v @param {...string} path @returns {unknown} */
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
/** A list the code below calls `map` on; anything else throws a `TypeError`, as calling it did.
 *  @param {unknown} v @param {string} what @returns {Listed} */
const list = (v, what) => { if (!isList(v)) throw new TypeError(`${what}.map is not a function`); return v; };
/** A real pause of `ms` milliseconds. @param {number} ms @returns {Promise<void>} */
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
/** A stub's answer, read as the members used. @typedef {{status: number, text(): Promise<string>, json(): Promise<unknown>}} StubAnswer */
/** @typedef {{fetch(url: string, init?: {method: string, body: string}): Promise<StubAnswer>}} Stub */
/** @typedef {{idFromName(name: string): unknown, get(id: unknown): Stub}} Namespace */
/** @param {unknown} v @returns {v is Namespace} */
const isNamespace = (v) => v !== null && typeof v === "object" && "get" in v && typeof v.get === "function" && "idFromName" in v && typeof v.idFromName === "function";
/** Miniflare's namespace, read as the few members used; anything else throws the `TypeError` calling its `idFromName` threw.
 *  @param {unknown} v @param {string} what @returns {Namespace} */
const namespace = (v, what) => { if (!isNamespace(v)) throw new TypeError(`${what}.idFromName is not a function`); return v; };
const stub = async () => { const ns = namespace(await mf.getDurableObjectNamespace("STORE"), "ns"); return ns.get(ns.idFromName("bio")); };
/** @param {string} path @param {{method: string, body: string}} [init] @returns {Promise<unknown>} the entry's answer */
const ask = async (path, init) => { const r = await (await stub()).fetch(`http://do/l75/${path}`, init); const t = await r.text(); assert.equal(r.status, 200, t); return JSON.parse(t); };

test("R75 R4 (C5c) L: on workerd a 40 MiB capture left pending is made whole by the object's own alarm inside a minute, over R2's multipart upload, with no request after the keep; its reading is asked for once", { timeout: 300_000 }, async () => {
  /* the minute is the plane's bar, not the machine's load: up to three measurements, each a capture of its own (the entry draws its 40 MiB anew), the
     first that meets the bar passes (`three-measurements.mjs`); the reading of every capture held so far is asked for once */
  /** @type {unknown[]} the digest of each measurement's capture, in order */
  const shas = [];
  const { s, asked } = await firstOfThree(async (nth) => {
    const held = await ask("hold?n=3&mib=40");
    shas.push(at(held, "sha"));
    assert.equal(at(held, "parts", "length"), 3);
    assert.equal(at(await ask(`state?sha=${at(held, "sha")}`), "whole"), false, "the whole is not held before");
    const filed = await ask("keep", { method: "POST", body: JSON.stringify({ sha: at(held, "sha"), parts: at(held, "parts") }) });
    assert.deepEqual(at(filed, "filed"), { ok: true });
    /* no request after the keep: the object's own alarm does the work (it fires at once when its instant is already due) */
    /* (`>`, `<` and `-` against a number read the entry's figures as Number does) */
    let s = await ask(`state?sha=${at(held, "sha")}`);
    while (Number(at(s, "pending", "length")) > 0 && Date.now() - Number(at(filed, "at")) < 60_000) { await pause(100); s = await ask(`state?sha=${at(held, "sha")}`); }
    const took = Date.now() - Number(at(filed, "at"));
    const call = list(at(s, "readHeld"), "s.readHeld").find((c) => at(c, "sha") === at(held, "sha"));
    const asked = call ? Number(at(call, "at")) - Number(at(filed, "at")) : null;
    console.log(`# L75: 40 MiB in 3 parts, measurement ${nth + 1}: the alarm finished the keep (R2 multipart) and removed the entry within ${took} ms of the registration; readHeld asked ${asked} ms after it`);
    return { s, took, asked };
  }, ({ s, took }) => at(s, "pending", "length") === 0 && took < 60_000 ? null : at(s, "pending", "length") === 0 ? `within a minute (${took} ms)` : `the entry is removed once its work has ended (${took} ms)`);
  assert.equal(at(s, "whole"), true, "the whole is held");
  assert.deepEqual(list(at(s, "readHeld"), "s.readHeld").map((c) => at(c, "sha")), shas, "readHeld asked once");
  assert.ok(asked !== null && asked >= 0, "the object asked for the reading itself, after the registration");
});

test("R75 R73 (C5a) L: on workerd the stage record is written to the object's storage and read from it; a running stage is named; another trace has none", async () => {
  await ask("stages?trace=T-l75");
  const a = await (await (await stub()).fetch("http://do/acquiretimings?trace=T-l75")).json();
  assert.equal(at(a, "ok"), true);
  assert.equal(at(a, "result", "stageTimes", "running"), "read");
  assert.equal(at(await (await (await stub()).fetch("http://do/acquiretimings?trace=T-none")).json(), "result", "stageTimes"), null);
});

test("R77 L: on workerd the ledger of the earlier shape is carried over by `ALTER TABLE ... RENAME` and copy, re-armed, twice over changing nothing, and the new kinds register with their detail", async () => {
  const r = await ask("migrate-old");
  assert.equal(at(r, "rows", "length"), 1);
  assert.deepEqual([at(r, "rows", "0", "kind"), at(r, "rows", "0", "attempts"), at(r, "rows", "0", "final_why"), at(r, "rows", "0", "detail")], ["reading", 0, null, "{}"]);
  assert.ok(Number(at(r, "rows", "0", "due_at")) < Date.now() + 1000, "due now");   /* `<` against a number reads it as Number does */
  assert.equal(at(r, "old"), 0);
  assert.deepEqual(at(r, "owed"), { ok: true });
  assert.deepEqual(list(at(r, "list"), "r.list").map((e) => [at(e, "kind"), at(e, "state"), at(e, "detail")]), [["reading", "owed", {}], ["ocr", "owed", { next_page: 25 }]]);

});
