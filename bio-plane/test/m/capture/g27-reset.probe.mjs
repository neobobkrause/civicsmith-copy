/* capture R73 (fix round 6, G27; plan rule 4), platform check L: the door's read after a kept acquire when the object is reset between the
 * acquire and the read, on workerd. A probe, not a test (no `.test.mjs`: it boots workerd under Miniflare):
 *   node g27-reset.probe.mjs <dir>
 * It writes <dir>/probe.mjs, a Durable Object (SQLite) whose `/acquire` answers a kept capture and whose `/extractread` aborts the object
 * (`ctx.abort`, the reset a memory limit causes) on its first call, counted in the object's storage so it survives the reset, and answers
 * from the second. It then drives `captureOp("acquire")` as the plane's door does (stubs of the live namespace, the reader of `reader.mjs`,
 * written to extraction's `acquireReadingOp` contract, behind `readAcquired`) and prints: whether the first read failed, whether the SAME stub answers after the reset (what
 * Cloudflare says may not be relied on), the number of stubs the door made, and the document read. Workerd here enforces no memory limit
 * (diagnosis-R6-G4.md), so the reset is made by `ctx.abort`, which is the same reset the platform makes at the limit. */
import { mkdirSync, writeFileSync, readFileSync, mkdtempSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { Miniflare } from "miniflare";
import { captureOp } from "../../../src/capture/ops.mjs";
import { readerFor } from "./reader.mjs";
/** @import { ReplyValue, StoreRead, CaptureBucket, CaptureHandlers } from "../../../src/capture/ops.mjs" */

const dir = process.argv[2];
if (!dir) { console.error("usage: g27-reset.probe.mjs <dir>"); process.exit(2); }
mkdirSync(dir, { recursive: true });
const ENTRY = join(dir, "probe.mjs");
const SHA = "ab".padEnd(64, "0");
/* Whether `v` is a value JSON carries (what a reply's `json()` reads always is). */
/** @param {unknown} v @returns {v is ReplyValue} */
const isReply = (v) => v === null || v === undefined || typeof v === "string" || typeof v === "number" || typeof v === "boolean"
  || (typeof v === "object" && Object.values(v).every(isReply));
writeFileSync(ENTRY, `
import { DurableObject } from "cloudflare:workers";
const kept = { ok: true, existed: false, document: { file: "f", locator: "https://t.example/d", capture: { sha256: ${JSON.stringify(SHA)} } } };
export class Probe extends DurableObject {
  async fetch(req) {
    const u = new URL(req.url);
    if (u.pathname === "/acquire") return Response.json({ ok: true, result: { status: 200, body: kept } });
    if (u.pathname === "/extractread") {
      const n = ((await this.ctx.storage.get("reads")) || 0) + 1;
      await this.ctx.storage.put("reads", n); await this.ctx.storage.sync();
      if (n === 1) { this.ctx.abort("the object was reset"); throw new Error("the object was reset"); }
      return Response.json({ ok: true, result: { reading: { read: true }, text_units: 1 } });
    }
    return new Response("?", { status: 404 });
  }
}
export default { async fetch() { return new Response("probe"); } };
`);

const mf = new Miniflare({
  modules: true, modulesRoot: "/", scriptPath: ENTRY, script: readFileSync(ENTRY, "utf8"),
  modulesRules: [{ type: "ESModule", include: ["**/*.mjs"] }],
  compatibilityDate: "2026-07-01", compatibilityFlags: ["nodejs_compat"],
  durableObjects: { PROBE: { className: "Probe", useSQLite: true } }, durableObjectsPersist: mkdtempSync(join(tmpdir(), "capture-g27-")),
});
try {
  const ns = await mf.getDurableObjectNamespace("PROBE");
  let stubs = 0;
  const store = () => { stubs++; return ns.get(ns.idFromName("p")); };
  /** @param {ReplyValue} o @param {number} [status] */
  const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });
  /** @param {Promise<Response>} res @returns {Promise<StoreRead>} */
  const doAnswer = async (res) => { try { const r = await res; const out = await r.json(); return isReply(out) && typeof out === "object" && out !== null && "ok" in out && out.ok === true ? { answered: true, result: "result" in out ? out.result : undefined, reply: { status: r.status, body: out } } : { answered: false }; } catch { return { answered: false }; } };
  // fixtures-contract: answer-envelope door-helpers
  const h = { json, storeSilent: (/** @type {string} */ op) => json({ ok: false, reason: "STORE_DID_NOT_ANSWER", op }, 502), doAnswer, storageAbsent: () => json({}, 503),
    cls: "member", member: true, sessMember: "member:ann", storeName: "bio",
    readAcquired: readerFor({ doAnswer, storeSilent: (/** @type {string} */ op) => json({ ok: false, reason: "STORE_DID_NOT_ANSWER", op }, 502) }) };
  const quiet = console.error;
  console.error = () => {};
  /** @type {Response | null | undefined} */
  let res;
  try {
    res = await captureOp("acquire", new Request("https://p/?op=acquire", { method: "POST", body: JSON.stringify({ locator: "https://t.example/d" }) }),
      new URL("https://p/?op=acquire"), { CAPTURES: /** @type {CaptureBucket} the part op=acquire reads: that it can put */ (/** @type {unknown} */ ({ put() {}, get() {} })) }, store,
      /** @type {CaptureHandlers<Response>} the part op=acquire reaches */ (/** @type {unknown} */ (h)));
  } finally { console.error = quiet; }
  if (!res) throw new TypeError("Cannot read properties of null (reading 'json')");
  /** @type {unknown} */
  const b = await res.json();
  /* the door's reply is the acquire's answer: its document, and `reading_pending` when the reading was deferred */
  const doc = typeof b === "object" && b !== null && "document" in b ? b.document : undefined;
  if (typeof doc !== "object" || doc === null) throw new TypeError("Cannot read properties of undefined (reading 'reading')");
  const pending = typeof b === "object" && b !== null && "reading_pending" in b ? b.reading_pending : undefined;
  /* The same stub after the reset: does it answer? (Cloudflare: reusing a stub after it throws is not to be relied on.) */
  await mf.dispatchFetch("http://probe/").catch(() => {});
  const ns2 = await mf.getDurableObjectNamespace("PROBE");
  const same = ns2.get(ns2.idFromName("p"));
  console.log(JSON.stringify({ status: res.status, read: ("reading" in doc ? doc.reading : undefined) ?? null, reading_pending: pending ?? false, stubs_made: stubs,
    same_stub_after_reset_answers: await same.fetch("http://x/extractread").then((/** @type {Response} */ r) => r.ok, () => false) }));
} finally { await mf.dispose(); }
