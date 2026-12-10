/* screens-intake T51 fix round 5, E7 through the door (BOB #250's B28; R-SEAM, K4427 (2)): the capture screen's address press on a held copy that has no
 * reading, over the REAL plane (Miniflare) and the real merged providers, no scripted `heldat`, `reading` or `readheld`. The copy is made by the member's
 * own acts: `acquire` of an address (the outbound fetch is the only stand-in, answering the page's bytes), the screen's own promotion
 * (`CAPTURE_SCREEN.parts.promoteDocument`) with the whole object deleted from `CAPTURES` first, so the copy is stored with no reading (the door's read after
 * `promote` finds no whole; it is owed to the alarm), and the whole put back before the press, as screens-inquiry's `fr5-seam` does. The page is
 * interface-shell's served page over a forwarder that sends every op it asks to the real door as the founder and records it. */
import "../../sandbox.mjs";
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Miniflare } from "miniflare";
import { registerDeclared } from "../../declared-ops.mjs";
import { registerDeclaredOps } from "../../../src/op-declarations/index.mjs";
import { OPS } from "../../../src/op-declarations/index.mjs";
import { boot } from "../interface-shell/harness.mjs";
import { SCREENS } from "../../../src/screens-intake/index.mjs";
import { CAPTURE_SCREEN } from "../../../src/screens-intake/capture.mjs";
/** @import { RequestInit, Request as MfRequest, Response as MfResponse } from "miniflare" */
/** @import { Page, PageRequest } from "../interface-shell/harness.mjs" */

/* ------------------------------------------------------------------ reading what the door answers
 *
 * The door's answers and the store's are this module's own (R2, case 6): read member by member, as the plain reads
 * they replace read them. */
/** A value read by member. @typedef {{readonly [member: string]: unknown}} Members */
/** @param {unknown} v @returns {v is Members} */
const isMembers = (v) => v !== null && typeof v === "object";
/** `v.a.b`: a step from null or undefined throws a TypeError, as that read would; a step from a value that is no object
 *  reads undefined. @param {unknown} v @param {...string} path @returns {unknown} */
const get = (v, ...path) => {
  let at = v;
  for (const k of path) {
    if (at === null || at === undefined) throw new TypeError(`Cannot read properties of ${at} (reading '${k}')`);
    at = isMembers(at) ? at[k] : undefined;
  }
  return at;
};
/** The query a call sends: `{ op, ...query }`, as the spread makes it, the op first and then each of the query's own
 *  members (one named `op` taking its value). @param {string} op @param {{readonly [name: string]: string}} query
 *  @returns {{[name: string]: string}} */
const withOp = (op, query) => {
  /** @type {{[name: string]: string}} */
  const out = { op };
  for (const [k, v] of Object.entries(query)) out[k] = v;
  return out;
};
/** `{ ...query, op }`, as the spread makes it: the query's own members, then the op. @param {{readonly [name: string]: string}} query
 *  @param {string} op @returns {{[name: string]: string}} */
const opAfter = (query, op) => {
  /** @type {{[name: string]: string}} */
  const out = {};
  for (const [k, v] of Object.entries(query)) out[k] = v;
  out.op = op;
  return out;
};
/** `const { a, b, ...rest } = v`: v's own members but those named, as object rest takes them; null or undefined throws
 *  the TypeError destructuring it did. @param {unknown} v @param {...string} named @returns {Members} */
const rest = (v, ...named) => {
  if (v === null || v === undefined) throw new TypeError(`Cannot destructure '${v}' as it is ${v}.`);
  /** @type {{[member: string]: unknown}} */
  const out = {};
  /* an object's own members, a text's characters; a number or a boolean has none */
  const entries = isMembers(v) ? Object.entries(v) : typeof v === "string" ? Object.entries(v) : [];
  for (const [k, x] of entries) if (!named.includes(k)) out[k] = x;
  return out;
};
/* A stand-in past a provider's stated kind, handed as it is: its kind left unstated until the provider takes what this
   file hands (ARCH, "A conversion leaves unstated what a provider cannot yet take"). op-declarations' registration
   takes owners' rows of a kind test-support's collector does not state; the screens are handed to interface-shell's
   page, whose screen contract is left unstated. */
/** @param v */
const unstated = (v) => v;
/* The bucket Miniflare answers (the tool's description of `miniflare` leaves its kind unresolved): the members this
   suite uses. */
/** @typedef {{head(key: string): Promise<unknown>, delete(key: string): Promise<unknown>, put(key: string, value: Uint8Array): Promise<unknown>}} Bucket */
/** @param {unknown} v @returns {v is Bucket} */
const isBucket = (v) => isMembers(v) && typeof v.head === "function" && typeof v.delete === "function" && typeof v.put === "function";

await registerDeclared(fileURLToPath(new URL("../../../../", import.meta.url)), unstated(registerDeclaredOps));

const SRC = fileURLToPath(new URL("../../../src/plane/index.mjs", import.meta.url));
const ADM = "adm-e7-0123456789abcdef", PASSWORD = "the founder's long password, E7", ORIGIN = "https://group.example";
const ADDRESS = "https://docs.example.org/pub/estimated-tax.txt";
/* the label is in the form of the millisecond stamp that stood where it stands (thirteen digits); the plane and its store are this run's own, so it need differ from no other */
const LABEL = 1_765_000_000_001;
const LINES = `Estimated Tax for Individuals ${LABEL}\nPayment vouchers are due in four instalments\nthe third line of the form\n`;
const BYTES = Buffer.from(LINES);
const SHA = createHash("sha256").update(BYTES).digest("hex");
const WORDS = "Payment vouchers are due in four instalments";

const mf = new Miniflare({
  modules: true, modulesRoot: "/", scriptPath: SRC, script: readFileSync(SRC, "utf8"),
  modulesRules: [{ type: "ESModule", include: ["**/*.mjs"] }],
  compatibilityDate: "2026-07-01", compatibilityFlags: ["nodejs_compat"],
  durableObjects: { STORE: { className: "Store", useSQLite: true } }, r2Buckets: ["CAPTURES", "PUBLISHED"],
  bindings: { ADMIN_TOKEN: ADM, MEMBER_TOKEN: "mem-e7-0123456789abcdef", PROBE_TOKEN: "prb-e7-0123456789abcdef", VERSION: "4.7.2", INSTANCE_NAME: "e7-town",
              GOVERNOR_APPETITE_PER_MIN: "600000", GOVERNOR_SUBRESOURCE_STAGGER_MS: "0" },
  outboundService: (/** @type {MfRequest<{}>} */ req) => new URL(req.url).pathname.endsWith("/estimated-tax.txt")
    ? new Response(BYTES, { headers: { "content-type": "text/plain", "content-length": String(BYTES.length) } }) : new Response("not scripted", { status: 404 }),
});
after(() => mf.dispose());
/** @param {string} url @param {RequestInit<{}>} [init] @returns {Promise<MfResponse>} */
const door = (url, init = {}) => mf.dispatchFetch(new URL(url, ORIGIN).href, init);

/** The founder's session, as a request's header. @typedef {{authorization: string}} Auth */
/** @returns {Promise<Auth>} */
async function founder() {
  const claimed = await door("/api/?op=claim", { method: "POST", body: JSON.stringify({ bootstrapToken: ADM, password: PASSWORD }) });
  await claimed.arrayBuffer();
  const signed = await (await door("/api/?op=login", { method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ handle: "admin", password: PASSWORD, device: "own" }) })).json();
  assert.equal(get(signed, "ok"), true, JSON.stringify(signed).slice(0, 300));
  return { authorization: `Bearer ${get(signed, "result", "token")}` };
}
/** What the screen's kit sends with an op. @typedef {{query?: {[name: string]: string}, body?: unknown}} Ask */
/* each request a literal handed straight to the door, so no value of an open kind is handed into it (R6) */
/** @param {Auth} auth */
const screenCall = (auth) => ({ now: () => Date.now(), digest: async (/** @type {string} */ s) => createHash("sha256").update(s).digest("hex"),
  /** @param {string} op @param {Ask} [ask] @returns {Promise<unknown>} */
  call: async (op, { query = {}, body } = {}) => {
    const u = new URLSearchParams(withOp(op, query)), headers = { ...auth, "content-type": "application/json" };
    return (await (body === undefined ? door(`/api/?${u}`, { method: "GET", headers })
                                      : door(`/api/?${u}`, { method: "POST", headers, body: JSON.stringify(body) }))).json();
  } });
/** A real wait of `ms` (R22, listed): the promise a timer resolves. @param {number} ms @returns {Promise<void>} */
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
/** @param {Page} p @param {() => unknown} done @param {number} [ms] @returns {Promise<boolean>} */
const until = async (p, done, ms = 30000) => {
  const end = Date.now() + ms;
  for (;;) { await p.settle(20); if (done()) return true; if (Date.now() > end) return false; await pause(100); }
};
/* every op the page asks, forwarded to the real door as the founder, and noted. The table is built member by member,
   the object `Object.fromEntries` made, so no host kind is handed to the page as the product's (R15). */
/** What the page's plane hands back for an op: the door's status and its JSON. @typedef {{status: number, json: unknown}} DoorAnswer */
/** @param {Auth} auth @param {string[]} seen @returns {{[op: string]: (req: PageRequest) => Promise<DoorAnswer>}} */
const forwarded = (auth, seen) => {
  /** @type {{[op: string]: (req: PageRequest) => Promise<DoorAnswer>}} */
  const table = {};
  for (const op of Object.keys(OPS)) table[op] = async (req) => {
    seen.push(op);
    const u = new URLSearchParams(opAfter(req.query, op)), headers = { ...auth, "content-type": "application/json" };
    const r = req.body === undefined ? await door(`/api/?${u}`, { method: "GET", headers })
                                     : await door(`/api/?${u}`, { method: "POST", headers, body: JSON.stringify(req.body) });
    /** @type {unknown} */
    const json = await r.json().catch(() => null);
    return { status: r.status, json };
  };
  return table;
};
/** @param {Page} p */
const main = (p) => p.doc.getElementById("cs-main");
/** @param {Page} p @param {{[id: string]: string}} values */
const fill = (p, values) => { for (const [id, v] of Object.entries(values)) p.doc.getElementById(id).value = v; };
/* press the act and let every request it makes be answered by the real door */
/** @param {Page} p @param {string} op */
async function press(p, op) {
  await p.click(main(p).querySelector(`button[data-act="${op}"]`));
  for (let i = 0; i < 12; i++) { await p.settle(20); await pause(20); }
}
/** @param {Auth} auth @returns {Promise<unknown>} */
const readingOf = async (auth) => get(await (await door(`/api/?op=reading&sha256=${SHA}`, { headers: { authorization: auth.authorization } })).json(), "result");

test("R38 (E7, the real plane) the address press on a held copy stored with no reading sends readheld and op=reading then has the words in text_units; pressed again, nothing more is sent", async () => {
  const auth = await founder();
  const cs = screenCall(auth);
  const first = await (await door("/api/?op=acquire", { method: "POST", headers: { authorization: auth.authorization, "content-type": "application/json" }, body: JSON.stringify({ locator: ADDRESS }) })).json();
  assert.equal(get(first, "ok"), true, JSON.stringify(first).slice(0, 400));
  assert.equal(get(first, "document", "capture", "sha256"), SHA);
  /* the member's capture screen promotes the document with the whole gone from the store: stored with no reading (as a record filed before R123, or a reading deferred) */
  const bare = rest(get(first, "document"), "reading", "text_units");
  /** @type {unknown} Miniflare's answer, whose kind its description leaves unresolved: guarded below */
  const captures = await mf.getR2Bucket("CAPTURES");
  const key = `bio/captures/${SHA}`;
  if (!isBucket(captures)) throw new TypeError("captures.head is not a function");
  assert.ok(await captures.head(key), "the capture is held whole under its digest");
  await captures.delete(key);
  const made = await CAPTURE_SCREEN.parts.promoteDocument(cs, { doc: bare, title: "estimated-tax.txt", locator: bare.locator, project: "" });
  assert.equal(get(made, "refused"), undefined, JSON.stringify(made).slice(0, 400));
  assert.equal(get(await readingOf(auth), "found"), false, "before: the stored copy holds no reading (the walker's INFO-2026-0042)");
  await captures.put(key, BYTES);

  /** @type {string[]} */
  const seen = [];
  const p = await boot({ screens: unstated(SCREENS), plane: forwarded(auth, seen), path: "/app/capture/address" });
  await until(p, () => !!p.doc.getElementById("ci-address"));
  fill(p, { "ci-address": ADDRESS });
  await press(p, "acquire");
  await until(p, () => main(p).querySelectorAll('[data-reading="read"]').length === 1);
  assert.ok(!seen.includes("acquire"), "nothing is fetched or captured again: the address is held");
  assert.equal(seen.filter((o) => o === "readheld").length, 1, "readheld is sent, once");
  const after = await readingOf(auth);
  assert.equal(get(after, "found"), true, "the reading is stored");
  assert.ok(JSON.stringify(get(after, "text_units")).includes(WORDS), "and the words are in text_units (R-STOP)");
  assert.equal(main(p).querySelectorAll('[data-reading="read"]').length, 1, "the page says the text now held");

  /* control: the copy now has text; pressing again sends nothing more */
  await press(p, "acquire");
  await until(p, () => seen.filter((o) => o === "heldat").length >= 2);
  assert.equal(seen.filter((o) => o === "readheld").length, 1, "a copy with text sends no readheld");
  assert.ok(!seen.includes("acquire"));
});
