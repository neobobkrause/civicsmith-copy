/* capture, T35 (T35-22) at the module's interface: the DEC-149 rows (plan rule 4: field and identifier names stay; "the
   plane" and "the instance" go; member-facing text names the thing; each string named by a test; since T50 (N1116,
   N1160) those sentences are read by key through setup-words and say "team", so each is asserted as `word(key, vars)`,
   never as English; R15's `archive-unpack` kind. The doorbell's DEC-149 rows and R85 (now doorbell R20) moved with it to
   `doorbell` (T42, K2607). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { fresh, bucket, governor, network, granted, sha } from "./fixture.mjs";
import { TASK_KINDS } from "../../../src/capture/index.mjs";
import { acquireOp } from "../../../src/capture/ops.mjs";
import { word } from "../../../src/setup-words/index.mjs";
import { TSA_ENDPOINTS, ARCHIVE_SAVE_BASE } from "../../../src/tsa.mjs";
/** @import { ReplyValue, StoreRead, CaptureStub } from "../../../src/capture/ops.mjs" */

/** What `v.<path…>` reads, as a plain read gives it; reading through null or undefined fails the test, as the plain read throws.
 *  @param {unknown} v @param {...string} path @returns {unknown} */
const pick = (v, ...path) => path.reduce((/** @type {unknown} */ o, k) => {
  if (o === null || o === undefined) return assert.fail(`cannot read ${k} of ${String(o)}`);
  return Reflect.get(Object(o), k);
}, v);
/** `v` as a list; anything else fails the test, as reading it as one would.
 *  @param {unknown} v @returns {unknown[]} */
const listOf = (v) => { if (!Array.isArray(v)) return assert.fail("a list"); return v; };
/** Whether `v` is JSON as parsed: text, a number, a boolean, null, or a list or record of such (what `json()` answers always is).
 *  @param {unknown} v @returns {v is ReplyValue} */
const isReply = (v) => v === null || typeof v === "string" || typeof v === "number" || typeof v === "boolean" ||
  (Array.isArray(v) ? v.every(isReply) : typeof v === "object" && Object.values(v).every(isReply));
/** @param {ReplyValue} o @param {number} [status] */
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });
// fixtures-contract: answer-envelope door-helpers
/** @param {string} op */
const storeSilent = (op) => json({ ok: false, reason: "STORE_DID_NOT_ANSWER", op }, 502);
/** @param {Promise<Response>} res @returns {Promise<StoreRead>} */
const doAnswer = async (res) => { /** @type {ReplyValue} */ let out = null; try { const parsed = await (await res).json(); out = isReply(parsed) ? parsed : null; } catch { out = null; }
  return out && typeof out === "object" && !Array.isArray(out) && out.ok === true ? { answered: true, result: out.result } : { answered: false, result: undefined }; };

/* ---- DEC-149 rows (plan rule 4; `build/plan/draft-T35-dec149-l1-l7.md` rows 178–188) ---- */

/* R68's world: a held capture, attestation's real `attest`, the network scripted (as knocker.test.mjs's). */
const LOCATOR = "https://a.example/page";
function reWorld() {
  const b = bucket();
  const f = fresh({ evidence: b, gov: governor(), env: { INSTANCE_NAME: "i" } });
  const bytes = new TextEncoder().encode("the captured page");
  const d = sha(bytes);
  b.held.set(`bio/captures/${d}`, bytes);
  return { ...f, d };
}
/** @param {string} d @param {string} archived @param {(() => Response) | null} [replay] */
const scripted = (d, archived, replay = null) => network((/** @type {string} */ url) => {
  if (url === TSA_ENDPOINTS[0]) return new Response(granted(d));
  if (url === ARCHIVE_SAVE_BASE + LOCATOR) return new Response("", { headers: { "content-location": archived.replace("https://web.archive.org", "") } });
  /* a function, so the scripted network calls it rather than cloning (and so buffering) a streamed answer */
  if (replay && url.includes("id_/")) return replay;
  return null;
});

test("R68, DEC-149 M (`#replayMatches`): a co-archive whose locator is no raw replay reads undetermined, with capture.match_basis.archived_locator_replay", async () => {
  const w = reWorld();
  const net = scripted(w.d, "https://web.archive.org/web/2026100712/https://a.example/page");
  let r;
  try { r = await w.c.reattest({ captureSha: w.d, locator: LOCATOR }); } finally { net.restore(); }
  const co = listOf(pick(r, "late_attestations")).find((o) => pick(o, "kind") === "co_archive");
  assert.deepEqual([pick(co, "matches"), pick(co, "match_basis")], ["undetermined", word("capture.match_basis.archived_locator_replay")]);
});

test("R68, DEC-149 M (`#replayMatches`): a replay over 256 MiB reads undetermined, with capture.match_basis.replay_larger_group", async () => {
  const w = reWorld();
  const chunk = new Uint8Array(4 << 20);
  let sent = 0;
  const big = () => new Response(new ReadableStream({ pull(ctl) { if (sent > 260 << 20) ctl.close(); else { sent += chunk.length; ctl.enqueue(chunk); } } }));
  const net = scripted(w.d, "https://web.archive.org/web/20261007120000/https://a.example/page", big);
  let r;
  try { r = await w.c.reattest({ captureSha: w.d, locator: LOCATOR }); } finally { net.restore(); }
  const co = listOf(pick(r, "late_attestations")).find((o) => pick(o, "kind") === "co_archive");
  assert.deepEqual([pick(co, "matches"), pick(co, "match_basis")], ["undetermined", word("capture.match_basis.replay_larger_group")]);
});

test("R39, DEC-149 M (`renderAdmit`): a render over the concurrency cap waits, with capture.why.renders_running_group", () => {
  const { c } = fresh();
  const at = "2026-10-07T12:00:00Z";
  assert.equal(c.renderAdmit({ allowanceMs: 10000, reserveMs: 1000, cap: 1, at }).state, "admitted");
  const w = c.renderAdmit({ allowanceMs: 10000, reserveMs: 1000, cap: 1, at });
  assert.deepEqual([w.state, pick(w, "why")], ["waiting", word("capture.why.renders_running_group", { running: 1, cap_n: 1 })]);
});

test("R73, DEC-149 M (`acquireOp`): op=acquire with no evidence storage answers the storage-absent refusal with capture.response.group_civicsmith_evidence", async () => {
  /** @type {Array<[string, string]>} */
  const said = [];
  /** @param {string} op @param {string} error */
  const storageAbsent = (op, error) => { said.push([op, error]); return json({ ok: false, reason: "EVIDENCE_STORAGE_NOT_CONFIGURED", op, error }, 503); };
  const out = await acquireOp(new Request("https://p/", { method: "POST", body: "{}" }), {}, /** @type {CaptureStub} not reached: the storage-absent refusal answers first */ (/** @type {unknown} */ (null)),
                              { json, storeSilent, storageAbsent, doAnswer, cls: "member", member: true, sessMember: "m1", storeName: "bio" });
  assert.equal(out.response?.status, 503);
  assert.deepEqual(said, [["acquire", word("capture.response.group_civicsmith_evidence")]]);
});

/* ---- R15 (T35; K1940): the `archive-unpack` kind ---- */

test("R15 R45 (T35): taskEnqueue takes the archive-unpack kind, deduped on (kind, digest) apart from authority-undetermined; each drainer reads its own kind", async () => {
  const { c } = fresh();
  assert.ok(TASK_KINDS.includes("archive-unpack"));
  const A = "a".repeat(64);
  const u = await c.taskEnqueue({ kind: "archive-unpack", captureSha: A, subject: "continue the unpack", at: "2026-10-07T12:00:00Z" });
  assert.deepEqual([u.ok, pick(u, "queued"), pick(u, "kind")], [true, true, "archive-unpack"]);
  assert.equal(pick(await c.taskEnqueue({ kind: "archive-unpack", captureSha: A }), "deduped"), true);
  assert.equal(pick(await c.taskEnqueue({ captureSha: A, at: "2026-10-07T12:00:01Z" }), "queued"), true, "the other kind for the same digest is its own event");
  assert.deepEqual(c.taskEvents({ kind: "archive-unpack" }).map((e) => [e.kind, e.captureSha]), [["archive-unpack", A]]);
  assert.deepEqual(c.taskEvents({ kind: "authority-undetermined" }).map((e) => e.kind), ["authority-undetermined"]);
  assert.equal(c.taskEvents().length, 2, "with no kind, every event, as before");
  assert.deepEqual([c.taskEventCount(), c.taskEventCount({ kind: "archive-unpack" })], [2, 1]);
});
