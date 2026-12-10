/* plane R93 (fix round 7, G82; K4426 (4); diagnosis-R7-screens.md S4), the platform check L: DOES THE READING TICK HOLD THE OBJECT'S ONE THREAD, AND WHO OWNS THE STRETCH?
   On workerd under Miniflare, the plane's own Worker and `Store` (`r7-contention-entry.mjs`): a file is held as the capture screen files one and its
   reading is owed to the ledger, whose own alarm reads it piece by piece; while it does, twelve cheap reads (`op=whoami`, the real door) are asked at a
   time, over and over, and each is timed by THIS TEST's clock outside the object (R-CLOCK: no clock inside the object counts compute).
   Two measures are made. (1) The CONTROL: the reading owner is a stub that answers at once, so what runs is the plane's own consumer and alarm
   and nothing of a read: the cheap read's p95 is asserted under 500 ms. That is the plane's share, and it is held. (2) The REAL reads (a 12 MiB CSV, the
   17 MiB stated bound, a 21 MB PDF): the p95 and the longest wait are PRINTED, not asserted: the stretch is `readHeld`'s own (reading-pipeline's piece), a
   module this one does not own, so the assertion waits for the owner L names (G82's rule). On local workerd every isolate shares one thread, so a
   request that never enters the object (`/version`) waits as long: the number shows the longest stretch without a yield, which the object's own
   requests wait behind in production too. HEAVY: run alone, five times (a timing assertion on a shared host is flake-prone). */
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Miniflare } from "miniflare";
import { firstOfThree } from "./three-measurements.mjs";
import { synthPdf } from "../extraction/bigpdf.mjs";

const ENTRY = fileURLToPath(new URL("./r7-contention-entry.mjs", import.meta.url));
/** A real pause of `ms` milliseconds. @param {number} ms @returns {Promise<void>} */
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const boot = () => new Miniflare({
  modules: true, modulesRoot: "/", scriptPath: ENTRY, script: readFileSync(ENTRY, "utf8"),
  modulesRules: [{ type: "ESModule", include: ["**/*.mjs"] }],
  compatibilityDate: "2026-07-01", compatibilityFlags: ["nodejs_compat"],
  durableObjects: { STORE: { className: "Contended", useSQLite: true } },
  r2Buckets: ["CAPTURES", "PUBLISHED"],
  bindings: { INSTANCE_NAME: "town", VERSION: "test", ADMIN_TOKEN: "adm-r7", DAEMON_TOKEN: "dmn-r7", PROBE_TOKEN: "prb-r7" },
  durableObjectsPersist: mkdtempSync(join(tmpdir(), "plane-r7-")),
  /* the OCR member, answering after 25 s (G67's L: the scan ticks of 29-31 s were the member's wait) */
  serviceBindings: { OCR_WORKER: async () => { await pause(OCR_MS); return new Response("page 1 read"); } },
});
const OCR_MS = 25_000;
const BAR_MS = 500, BURST = 12;
/** @param {readonly number[]} a @param {number} q @returns {number | undefined} the q-quantile (none of an empty list) */
const pct = (a, q) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; };

/** An object, read by member: the plane's own door's and its own entry's answers (R2). @typedef {{readonly [member: string]: unknown}} Members */
/** @param {unknown} v @returns {v is Members} */
const isMembers = (v) => v !== null && typeof v === "object";
/** A member read off a value as the language reads it: of undefined or null it throws a `TypeError`, as reading a member
 *  of either did; of any other value it is that member, or undefined. @param {unknown} v @param {...string} path @returns {unknown} */
const at = (v, ...path) => {
  let x = v;
  for (const k of path) {
    if (x === undefined || x === null) throw new TypeError(`Cannot read properties of ${x} (reading '${k}')`);
    x = isMembers(x) ? x[k] : undefined;   /* a step from a value that is no object reads undefined (none here reads a text's own member) */
  }
  return x;
};
/** A list a value holds, its elements read member by member. @typedef {readonly unknown[]} Listed */
/** @param {unknown} v @returns {v is Listed} */
const isList = (v) => Array.isArray(v);
/** A list the code below calls `map` on or takes apart; anything else throws a `TypeError`, as doing so did.
 *  @param {unknown} v @param {string} what @returns {Listed} */
const list = (v, what) => { if (!isList(v)) throw new TypeError(`${what}.map is not a function`); return v; };
/** A value the code below reads a member of: absent, it throws the `TypeError` reading a member of undefined threw.
 *  @template T @param {T | undefined} v @param {string} what @returns {T} */
const must = (v, what) => { if (v === undefined) throw new TypeError(`Cannot read properties of undefined (${what})`); return v; };
/** A figure of a ledger row (store-assembly's `LastRun` states each a number or null), as `+`, `<` and `>=` read it: a
 *  number as itself, null as 0; anything else throws a `TypeError`. @param {unknown} v @param {string} what @returns {number} */
const figure = (v, what) => { if (typeof v !== "number" && v !== null) throw new TypeError(`${what} is not a number or null`); return Number(v); };
/** A stub's answer, read as the member used. @typedef {{json(): Promise<unknown>}} StubAnswer */
/** @typedef {{fetch(url: string, init?: {method: string, body: Uint8Array}): Promise<StubAnswer>}} Stub */
/** @typedef {{idFromName(name: string): unknown, get(id: unknown): Stub}} Namespace */
/** @param {unknown} v @returns {v is Namespace} */
const isNamespace = (v) => v !== null && typeof v === "object" && "get" in v && typeof v.get === "function" && "idFromName" in v && typeof v.idFromName === "function";
/** Miniflare's namespace, read as the few members used; anything else throws the `TypeError` calling its `idFromName` threw.
 *  @param {unknown} v @param {string} what @returns {Namespace} */
const namespace = (v, what) => { if (!isNamespace(v)) throw new TypeError(`${what}.idFromName is not a function`); return v; };
/** What a reading's watch saw: the cheap reads' waits, the seconds it took, and the ledger's last run as the entry answered it.
 *  @typedef {{waits: number[], seconds: number, last: unknown}} Watched */

/** one cheap read through the real door, timed by this test's clock @param {Miniflare} mf */
async function cheap(mf) {
  const t = performance.now();
  const r = await mf.dispatchFetch("http://x/api/?op=whoami", { headers: { authorization: "Bearer adm-r7" } });
  const body = await r.json();
  assert.equal(at(body, "ok"), true);
  return performance.now() - t;
}
/** twelve at a time, over and over, until the object owes nothing; the waits, the seconds it took, and the ledger's last run
 *  @param {Miniflare} mf @param {Stub} stub @param {unknown} sha the digest, as the entry answered it @returns {Promise<Watched>} */
async function whileReading(mf, stub, sha) {
  /** @type {number[]} */
  const waits = [];
  const t0 = performance.now();
  for (;;) {
    waits.push(...await Promise.all(Array.from({ length: BURST }, () => cheap(mf))));
    const s = await (await stub.fetch(`http://do/r7/state?sha=${sha}`)).json();
    await pause(25);
    if (at(s, "pending", "length") === 0) return { waits, seconds: (performance.now() - t0) / 1000, last: at(s, "last") };
    assert.ok(performance.now() - t0 < 600_000, "the reading did not end in ten minutes");
  }
}
/** @param {string} label @param {readonly number[]} idle @param {Watched} w */
const line = (label, idle, w) => `# R93 L ${label}: cheap read idle p95 ${must(pct(idle, .95), "pct(idle, .95)").toFixed(0)} ms; while the tick runs p50 ${must(pct(w.waits, .5), "pct(w.waits, .5)").toFixed(0)} p95 ${must(pct(w.waits, .95), "pct(w.waits, .95)").toFixed(0)} max ${Math.max(...w.waits).toFixed(0)} ms (n=${w.waits.length}, ${w.seconds.toFixed(1)} s); last run ${JSON.stringify(list(w.last, "w.last").map((l) => [at(l, "kind"), at(l, "outcome"), at(l, "last_ms"), at(l, "own_ms"), at(l, "wait_ms")]))}`;

const mf = boot();
after(() => mf.dispose());
const ns = namespace(await mf.getDurableObjectNamespace("STORE"), "ns");
const stub = ns.get(ns.idFromName("bio"));
/** @param {string} name @param {Uint8Array | null} [body] */
const seed = async (name, body) => (await stub.fetch(`http://do/r7/seed?case=${name}`, body ? { method: "POST", body } : undefined)).json();
/** @param {unknown} sha */
const owe = async (sha) => (await stub.fetch(`http://do/r7/owe?sha=${sha}`)).json();
await cheap(mf);   /* the Worker and the object warm */
/** @type {number[]} */
const idle = []; for (let i = 0; i < 5; i++) idle.push(...await Promise.all(Array.from({ length: BURST }, () => cheap(mf))));

test("R93 (G82) L control: while the plane's own consumer and alarm run a reading whose owner answers at once, twelve cheap reads through the real door wait under 500 ms at p95", { timeout: 300_000 }, async () => {
  const held = await seed("csv2");
  /* each measurement is a reading run anew: the owner's double is set again (its five pieces, then read) and the reading owed again (`three-measurements.mjs`) */
  await firstOfThree(async (nth) => {
    await stub.fetch("http://do/r7/stub");
    await owe(at(held, "sha"));
    const w = await whileReading(mf, stub, at(held, "sha"));
    console.log(line(`control (stub owner), measurement ${nth + 1}`, idle, w));
    assert.equal(at(w.last, "length"), 1);
    assert.equal(at(w.last, "0", "outcome"), "finished");
    return w;
  }, (w) => (pct(w.waits, .95) ?? NaN) < BAR_MS ? null : `p95 ${must(pct(w.waits, .95), "pct(w.waits, .95)").toFixed(0)} ms`);   /* none compares false, as undefined did */
});

/* the real reads: reported, not asserted against the bar (the stretch is reading-pipeline's); each must end, and state its own time (R91) */
/** One real read's case, by the seed's name and its label. @param {string} name @param {string} label */
const realRead = (name, label) => async () => {
  const body = name === "pdf21" ? new Uint8Array(synthPdf({ pages: 1300, linesPerPage: 120, targetBytes: 21_000_000 })) : null;
  /* a file already read (the control's) is another digest in the same object: the cases differ in size and shape */
  const held = await seed(name, body);
  await stub.fetch("http://do/r7/real");   /* the real owner back */
  await owe(at(held, "sha"));
  const w = await whileReading(mf, stub, at(held, "sha"));
  console.log(line(label, idle, w));
  assert.equal(at(w.last, "length"), 1);
  assert.equal(at(w.last, "0", "outcome"), "finished");
  assert.ok(figure(at(w.last, "0", "own_ms"), "own_ms") + figure(at(w.last, "0", "wait_ms"), "wait_ms") === at(w.last, "0", "last_ms"));
  assert.equal(at(w.last, "0", "last_mem"), null, "workerd reports no memory: NULL, never 0 (R92)");
};
test("R93 (G82) L: a 12 MiB CSV is read by the object's own alarm to its end; the cheap read's wait while it does is reported", { timeout: 900_000 }, realRead("csv12", "a 12 MiB CSV"));
test("R93 (G82) L: the 17 MiB CSV (csv-reader's stated bound) is read by the object's own alarm to its end; the cheap read's wait while it does is reported", { timeout: 900_000 }, realRead("csvmax", "the 17 MiB CSV (csv-reader's stated bound)"));
test("R93 (G82) L: a 21 MB PDF (1,300 pages) is read by the object's own alarm to its end; the cheap read's wait while it does is reported", { timeout: 900_000 }, realRead("pdf21", "a 21 MB PDF (1,300 pages)"));

test("R91 (G67) L: an `ocr` row whose owner awaits the OCR member's 25 s answer states the wait apart: `wait_ms` is the member's, `own_ms` is the row's, over the real service binding", { timeout: 300_000 }, async () => {
  /* each measurement is a row of its own (another digest), so the member is awaited anew (`three-measurements.mjs`) */
  await firstOfThree(async (nth) => {
    const sha = (nth ? String(nth) : "e") + "e".repeat(63);
    await stub.fetch(`http://do/r7/ocr?sha=${sha}`);
    const w = await whileReading(mf, stub, sha);
    const [last] = list(w.last, "w.last");
    console.log(line(`an ocr row awaiting the member for 25 s, measurement ${nth + 1}`, idle, w));
    assert.equal(at(last, "kind"), "ocr");
    assert.equal(at(last, "outcome"), "finished");
    assert.equal(at(last, "last_ms"), figure(at(last, "own_ms"), "own_ms") + figure(at(last, "wait_ms"), "wait_ms"));
    return { w, last };
  }, ({ w, last }) => {
    if (!(figure(at(last, "wait_ms"), "wait_ms") >= OCR_MS - 1000 && figure(at(last, "wait_ms"), "wait_ms") <= OCR_MS + 3000)) return `wait_ms ${at(last, "wait_ms")}`;
    if (!(figure(at(last, "own_ms"), "own_ms") < 2000)) return `own_ms ${at(last, "own_ms")}: the 10 s bar is the row's own`;
    /* the object's other requests were not held by the member's wait: the cheap reads stayed under the bar while it ran */
    return (pct(w.waits, .95) ?? NaN) < BAR_MS ? null : `p95 ${must(pct(w.waits, .95), "pct(w.waits, .95)").toFixed(0)} ms`;
  });
});
