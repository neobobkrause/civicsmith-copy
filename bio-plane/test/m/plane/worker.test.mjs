/* plane: the Worker's entry (R6), driven in the runtime the product deploys to (Miniflare, workerd), the deployment
   config that names it (R7), and the legacy files it replaced, gone (R8). */
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { join, dirname, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { Store as PlaneStore } from "./fixture.mjs";
import { Miniflare } from "miniflare";
/** @import { Request as MiniflareRequest } from "miniflare" */

/** A value read by member. @typedef {{readonly [member: string]: unknown}} Members */
/** Any value but undefined and null is read by member, as the language reads one. @param {unknown} v @returns {v is Members} */
const isThere = (v) => v !== undefined && v !== null;
/** A member read off a value as the language reads it: of undefined or null it throws a `TypeError`, as reading a member
 *  of either did; of any other value it is that member, or undefined. The Worker's answers and this module's own files
 *  (`wrangler.jsonc`, `package.json`, its lock) are read so (R2). @param {unknown} v @param {...string} path @returns {unknown} */
const field = (v, ...path) => {
  let x = v;
  for (const k of path) {
    if (!isThere(x)) throw new TypeError(`Cannot read properties of ${x} (reading '${k}')`);
    x = x[k];
  }
  return x;
};

const PLANE = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const SRC = join(PLANE, "src");
const ENTRY = join(SRC, "plane", "index.mjs");
const { BOOTSTRAP_FACT_KEYS } = await import("../../../src/setup.mjs");
const entry = await import("../../../src/plane/index.mjs");   /* ENTRY, after the fixture, which answers `cloudflare:workers` */
const { PLANE_LIMITS } = await import("../../../src/control-plane/index.mjs");

/** @type {Miniflare} */
let MF;
const mf = new Miniflare({
  modules: true, modulesRoot: "/", scriptPath: ENTRY, script: readFileSync(ENTRY, "utf8"),
  modulesRules: [{ type: "ESModule", include: ["**/*.mjs"] }],
  compatibilityDate: "2026-07-01", compatibilityFlags: ["nodejs_compat"],
  durableObjects: { STORE: { className: "Store", useSQLite: true } }, r2Buckets: ["CAPTURES", "PUBLISHED"],
  bindings: { ADMIN_TOKEN: "adm-plane", MEMBER_TOKEN: "mem-plane", PROBE_TOKEN: "prb-plane", DAEMON_TOKEN: "dmn-plane",
              VERSION: "9.9.9", INSTANCE_NAME: "plane-test" },
  serviceBindings: { SELF: async (/** @type {MiniflareRequest<{}>} */ request) => MF.dispatchFetch(request) },
});
MF = mf;
after(() => mf.dispose());
/* admission R20 (F1; K2166): a credential travels in the `Authorization` header, never in the address. */
/** @param {string} q @param {string | null} [token] */
const get = async (q, token = null) => {
  const r = await (token ? mf.dispatchFetch(`http://x/api/?${q}`, { headers: { authorization: `Bearer ${token}` } }) : mf.dispatchFetch(`http://x/api/?${q}`, {}));
  return { status: r.status, body: await r.json() };
};

test("R6 R79: the Worker's module exports `default { fetch, scheduled }` and `Store`, and nothing else", () => {
  assert.deepEqual(Object.keys(entry).sort(), ["Store", "default"]);
  assert.equal(entry.Store, PlaneStore, "the class is R1's");
  assert.deepEqual(Object.keys(entry.default), ["fetch", "scheduled"]);
  assert.equal(typeof entry.default.fetch, "function");
  assert.equal(typeof entry.default.scheduled, "function", "the watchdog's cron (R79)");
  assert.equal(entry.default.fetch.limits, PLANE_LIMITS, "the fetch is control-plane's door (`makeFetch`)");
});

test("R6: in the runtime, the door answers through the hooks: the version, the interface page at the root, a public read bound to the plane, the bootstrap report and an admitted op's handler", async () => {
  const v = await mf.dispatchFetch("http://x/version");
  assert.equal(await v.text(), "9.9.9\n");
  const page = await mf.dispatchFetch("http://x/");
  assert.equal(page.status, 200);
  assert.match(page.headers.get("content-type") || "", /text\/html/);
  await page.arrayBuffer();
  /* public-read's door, over the plane binding R6 hands it: a published case no one published is its own refusal. */
  const published = await get("op=publishedcase&id=CASE-2026-0001-none");
  assert.equal(published.status, 404, JSON.stringify(published.body));
  assert.equal(field(published.body, "code"), "NOT_PUBLISHED");
  const boot = await get("op=bootstrap");   /* the public hook's last arm: instance-setup's bootstrap report */
  assert.equal(boot.status, 200);
  assert.equal(field(boot.body, "ok"), true);
  assert.equal(field(boot.body, "version") ?? ((/** @type {unknown} */ result) => (result === undefined || result === null ? undefined : field(result, "version")))(field(boot.body, "result")), "9.9.9");
  const aff = await get("op=affordances", "adm-plane");   /* the gated hook: affordances' handler */
  assert.equal(aff.status, 200, JSON.stringify(aff.body));
  assert.ok(Array.isArray(field(aff.body, "result", "catalog")));
  const q = await get("op=queue", "adm-plane");   /* queue's door */
  assert.equal(q.status, 200, JSON.stringify(q.body));
  const stats = await get("op=stats", "adm-plane");   /* the generic forward to the store's frame (R1, R5) */
  assert.equal(stats.status, 200);
  assert.equal(typeof field(stats.body, "result", "bundles"), "number");
  /* negative control (admission R20, C-38.10; K2166): the same credential in the address admits nothing; the door refuses
     it by name, 400 `CREDENTIAL_IN_ADDRESS`, before any store is asked, and its answer never carries the credential. */
  const inAddress = await get("op=stats&token=adm-plane");
  assert.equal(inAddress.status, 400, JSON.stringify(inAddress.body));
  assert.equal(field(inAddress.body, "ok"), false);
  assert.equal(field(inAddress.body, "code"), "CREDENTIAL_IN_ADDRESS");
  assert.equal(field(inAddress.body, "reason"), "CREDENTIAL_IN_ADDRESS");
  assert.equal(field(inAddress.body, "check"), "C-38.10");
  assert.equal(field(inAddress.body, "result"), undefined, "no stats answered");
  assert.equal(JSON.stringify(inAddress.body).includes("adm-plane"), false, "the credential is in no answer");
  /* and beside a valid header it is still refused: the address is never read as a credential */
  const both = await mf.dispatchFetch("http://x/api/?op=stats&token=adm-plane", { headers: { authorization: "Bearer adm-plane" } });
  const bothBody = await both.json();
  assert.deepEqual([both.status, field(bothBody, "code"), field(bothBody, "check")], [400, "CREDENTIAL_IN_ADDRESS", "C-38.10"]);
});

test("R7, R21, R27 (N625, K1683; rev. 2 §4): `wrangler.jsonc`'s `main` names the Worker's entry, its bindings as the deployment has them, `SHEET_WORKER` and `FILE_SCANNER` (the fleet member `file-scanner`) among its services", () => {
  const cfg = jsonc(readFileSync(join(PLANE, "wrangler.jsonc"), "utf8"));
  assert.equal(field(cfg, "main"), "src/plane/index.mjs");
  assert.ok(existsSync(join(PLANE, "src/plane/index.mjs")));   /* the file `main` names, as the line above holds it */
  assert.deepEqual(field(cfg, "durable_objects"), { bindings: [{ name: "STORE", class_name: "Store" }] });
  assert.equal(typeof field(entry, String(field(cfg, "durable_objects", "bindings", "0", "class_name"))), "function", "the class the binding names is exported");
  assert.deepEqual(field(cfg, "migrations"), [{ tag: "v1", new_sqlite_classes: ["Store"] }]);
  assert.deepEqual(field(cfg, "r2_buckets"), [{ binding: "CAPTURES", bucket_name: "bio-captures" }, { binding: "PUBLISHED", bucket_name: "bio-published" }]);
  assert.deepEqual(field(cfg, "services"), [{ binding: "PDF_WORKER", service: "pdf-worker" }, { binding: "AGENT_WORKER", service: "agent-worker" },
                                  { binding: "OCR_WORKER", service: "ocr-worker" }, { binding: "SHEET_WORKER", service: "sheet-worker" },
                                  { binding: "FILE_SCANNER", service: "file-scanner" }, { binding: "SELF", service: "bio-plane" }]);
  assert.deepEqual(field(cfg, "browser"), { binding: "BROWSER" });
  assert.equal(field(cfg, "account_id"), "20b533579290b9b93168345edd3b7f72");
  assert.deepEqual(field(cfg, "compatibility_flags"), ["nodejs_compat"]);
});

/* instance-setup R95 (T51; K4076): `op=bootstrap` states its seven facts only to a credentialed caller, handed by the plane's
   public hook as the control plane resolves it. The key set is read from instance-setup's own declaration. */
const FACTS = BOOTSTRAP_FACT_KEYS;

test("R6 (T51; instance-setup R95, K4076): the public hook hands `op=bootstrap` the caller as the control plane resolved it: an admin-class token is told the seven facts; control: no credential, a member's token or an unknown one is answered the key set without them", async () => {
  const admin = await get("op=bootstrap", "adm-plane");
  assert.equal(admin.status, 200, JSON.stringify(admin.body));
  for (const k of FACTS) assert.ok(Object.hasOwn(/** @type {object} the Worker's own answer (R2), read as it is */ (admin.body), k), `${k} stated to an administrator`);
  /** @type {Array<[string, string | null]>} */
  const callers = [["no credential", null], ["a member token", "mem-plane"], ["an unknown token", "zz-unknown"]];
  for (const [who, token] of callers) {
    const r = await get("op=bootstrap", token);
    assert.equal(r.status, 200, who);
    assert.equal(field(r.body, "ok"), true, who);
    for (const k of FACTS) assert.equal(Object.hasOwn(/** @type {object} the Worker's own answer (R2), read as it is */ (r.body), k), false, `${k} withheld from ${who}`);
  }
});

test("R7, R64: `package.json`'s `test` runs the module tests and `test:system` the old system suites; no other `test:*` entry; the build holds no render step", () => {
  const pkg = JSON.parse(readFileSync(join(PLANE, "package.json"), "utf8"));
  const scripts = /** @type {{readonly [name: string]: unknown}} this module's own package.json (R2), read as it is */ (field(pkg, "scripts"));
  assert.equal(scripts.test, 'node --import ./test/platform-sqlite.mjs --test "test/m/**/*.test.mjs"');   /* G123h: the module runner's preload too */
  assert.equal(scripts["test:system"], 'node --test "test/system/**/*.test.mjs"');
  assert.deepEqual(Object.keys(scripts).filter((k) => k.startsWith("test")), ["test", "test:system"]);
  /* R64 (T51-125; K3832): the build holds no render step: `build` is the bundle alone and `embed:sign` is gone; the others stay */
  assert.equal(scripts.build, "node scripts/build-plane.mjs");
  assert.equal(Object.hasOwn(scripts, "embed:sign"), false);
  assert.equal(Object.values(scripts).some((v) => /embed:sign|embed-signpage/.test(/** @type {string} a script's line, tested as it is */ (v))), false);
  for (const k of /** @type {const} */ (["deploy", "dev"])) assert.equal(typeof scripts[k], "string", `${k} kept`);
});

test("R7 (T39; N810, K2346): `devDependencies` hold `pdfjs-dist` at an exact version, with its lock, so doc-clean's R5 pdf.js oracle runs wherever the module tests run", () => {
  /** @param {string} v */
  const exact = (v) => /^\d+\.\d+\.\d+$/.test(v);
  const pkg = JSON.parse(readFileSync(join(PLANE, "package.json"), "utf8"));
  const v = /** @type {string} this module's own package.json (R2), tested as it is */ (field(pkg, "devDependencies", "pdfjs-dist"));
  assert.ok(exact(v), `pdfjs-dist is pinned exactly, not ${v}`);
  const lock = JSON.parse(readFileSync(join(PLANE, "package-lock.json"), "utf8"));
  assert.equal(field(lock, "packages", "", "devDependencies", "pdfjs-dist"), v, "the lock's root holds the same pin");
  assert.equal(field(lock, "packages", "node_modules/pdfjs-dist", "version"), v, "the lock resolves that version");
  /* negative control: a range is not an exact version */
  for (const r of ["^4.10.38", "~4.10.38", "4.x", ">=4.10.38", "latest"]) assert.equal(exact(r), false, r);
});

test("R8: `store.mjs`, `schema.mjs` and `src/index.mjs` do not exist (bundler's `planeMember` re-pointed, K846; N463), and no file imports the three", async () => {
  assert.equal(existsSync(join(SRC, "store.mjs")), false, "src/store.mjs");
  assert.equal(existsSync(join(SRC, "schema.mjs")), false, "src/schema.mjs");
  assert.equal(existsSync(join(SRC, "index.mjs")), false, "src/index.mjs");
  /* No module, no test (the module tests and the old suites kept for the release, K619) and no script imports them. */
  /** @type {string[]} */
  const offenders = [];
  for (const root of [SRC, join(PLANE, "test"), join(PLANE, "scripts")])
    for (const f of files(root)) offenders.push(...legacyImports(f, readFileSync(f, "utf8")));
  assert.deepEqual(offenders, []);
  /* Negative control: the scan names each of the three when a file imports it, statically or dynamically. */
  const probe = join(PLANE, "test", "probe.mjs");
  assert.deepEqual(legacyImports(probe, `import { Store } from "../src/store.mjs";\nconst s = await import("../src/schema.mjs");\nexport { default } from '../src/index.mjs';`),
    ["test/probe.mjs → src/store.mjs", "test/probe.mjs → src/schema.mjs", "test/probe.mjs → src/index.mjs"]);
});

/* The relative imports in `text` (file `f`) of the three legacy files, the plane's own, relative to `bio-plane/`. */
/** @param {string} f @param {string} text @returns {string[]} */
function legacyImports(f, text) {
  /** @type {string[]} */
  const out = [];
  for (const m of text.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*)["']([^"']+\.mjs)["']/g)) {
    const spec = m[1];   /* the pattern's one group, in every match */
    if (spec === undefined) throw new TypeError("Cannot read properties of undefined (reading 'startsWith')");
    if (!spec.startsWith(".")) continue;
    const target = relative(PLANE, join(dirname(f), spec));
    if (/^src\/(?:store|schema|index)\.mjs$/.test(target)) out.push(`${relative(PLANE, f)} → ${target}`);
  }
  return out;
}

/** @param {string} dir @returns {string[]} */
function files(dir) {
  /** @type {string[]} */
  const out = [];
  for (const n of readdirSync(dir)) {
    if (n === "node_modules") continue;
    const p = join(dir, n);
    if (statSync(p).isDirectory()) out.push(...files(p));
    else if (/\.m?js$/.test(n)) out.push(p);
  }
  return out;
}

/* JSON with `//` comments, outside strings. */
/** @param {string} text @returns {unknown} */
function jsonc(text) {
  let out = "", inStr = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inStr) { out += c; if (c === "\\") out += text[++i]; else if (c === '"') inStr = false; continue; }
    if (c === '"') { inStr = true; out += c; continue; }
    if (c === "/" && text[i + 1] === "/") { while (i < text.length && text[i] !== "\n") i++; out += "\n"; continue; }
    out += c;
  }
  return JSON.parse(out);
}
