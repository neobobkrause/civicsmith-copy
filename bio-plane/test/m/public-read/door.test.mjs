/* public-read — the door's half of the public read path (`door.mjs`, moved from `src/index.mjs` by the legacy-index
   map's §4.4 move, K649 (7)): `verify` and `publishedmanifest` answered with no credential from the published store
   (R1, R4, R10), their argument refusal, the store's refusal relayed and a silence answered as one (R9), and
   `publishedcase`/`publishedbytes` handed to the Worker's routes (R3, R5). The plane's helpers are bound as
   `control-plane` R23 and R25 state them; the published store is the store's op map over a real world. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { world, stubOf, bucket } from "./fixture.mjs";
import { publicReadDoorOp, PUBLIC_READ_DOOR_OPS } from "../../../src/public-read/door.mjs";
import { bindPublishedPlane } from "../../../src/publication/worker.mjs";
/** @import { DoorAnswer, DoorHelpers } from "../../../src/public-read/door.mjs" */
/** @import { PublishedPlane } from "../../../src/publication/worker.mjs" */
/** @import { Bucket, Query } from "./fixture.mjs" */

/* What these tests read of the door's answers, decoded from this module's own bytes (R2), each member as read. */
/** A refusal, decoded. @typedef {{reason: unknown, op?: unknown, correlation?: unknown}} RefusalRead */
/** The door's verify, decoded. @typedef {{ok: unknown, published: unknown, matches: unknown}} VerifyAnswerRead */
/** The door's publishedcase, decoded. @typedef {{caseId: unknown, findings: {body: {state: unknown}}[]}} CaseAnswerRead */
/** The door's publishedlist, decoded. @typedef {{cases: {case_id: unknown}[]}} ListAnswerRead */
/** A stub the door asks. @typedef {{fetch: (req: Request) => Promise<Response>}} DoorStub */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** @param {object} o @param {number} [status] */
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });
/** @param {Promise<Response>} res @returns {Promise<DoorAnswer>} */
async function doAnswer(res) {
  /** @type {Response | null} */
  let r = null;
  /** @type {unknown} */
  let out = null;
  try { r = await res; out = await r.json(); } catch { out = null; }
  if (!out || typeof out !== "object" || Array.isArray(out)) return { answered: false, result: undefined };
  /* a body was read, so the reply was awaited */
  if (!r) throw new TypeError("no reply was read");
  const reply = { status: typeof r.status === "number" ? r.status : 200, body: out };
  if (("ok" in out ? out.ok : undefined) === true) return { answered: true, result: "result" in out ? out.result : undefined, reply };
  if (("ok" in out ? out.ok : undefined) === false && reply.status < 500) return { answered: false, refused: true, result: undefined, reply };
  const reason = "reason" in out ? out.reason : undefined, said = "correlation" in out ? out.correlation : undefined;
  const correlation = reason === "STORE_INTERNAL_ERROR" && typeof said === "string" && UUID.test(said)
    ? said : undefined;
  return correlation ? { answered: false, result: undefined, correlation } : { answered: false, result: undefined };
}
/** @param {DoorAnswer} out @param {object} [extra] */
const storeRefusal = (out, extra = {}) => {
  /* as reading `.body` of nothing: a TypeError where the answer carries no reply */
  if (!out.reply) throw new TypeError("the store's refusal carries no reply");
  return json({ ...out.reply.body, ...extra }, out.reply.status);
};
/** @param {string} op @param {string} [correlation] */
const storeSilent = (op, correlation = undefined) =>
  json({ ok: false, reason: "STORE_DID_NOT_ANSWER", op, detail: "the store did not answer", correlation }, 502);
// fixtures-contract: answer-envelope door-helpers
/** @param {string} op @param {string} argument @param {string} shape @param {string} [error] */
const requiredArgument = (op, argument, shape, error) => ({ ok: false, reason: "REQUIRED_ARGUMENT_MISSING", op, argument, shape, error });
/** @type {DoorHelpers} */
const HELPERS = { json, requiredArgument, storeSilent, storeRefusal, doAnswer };
class StoreSilent extends Error {
  /** @param {string} op */
  constructor(op) { super(op); this.op = op; }
}
/** @type {PublishedPlane & {StoreSilent: typeof StoreSilent}} the plane's helpers, and a silence class the binding does not read */
const PLANE = { ...HELPERS, StoreSilent, STORE_SILENT_REASON: "STORE_DID_NOT_ANSWER", STORE_SILENT_DETAIL: "silent",
                PUBLISHED_STORE: "bio" };
bindPublishedPlane(PLANE);
/** The first of a list, as reading a member of it reads it: a TypeError where the list is empty.
 *  @template T @param {T[]} list @param {string} what @returns {T} */
const firstOf = (list, what) => {
  const first = list[0];
  if (first === undefined) throw new TypeError(`${what} lists nothing`);
  return first;
};

const F = "INQ-2026-0001";
function publishedCase() {
  const w = world();
  w.member("olive");
  const proj = w.project("Parks", "olive");
  w.inquiry(F);
  const pin = w.head(F);
  w.prepare("CASE-2026-0001", 1, { project: proj, roles: [{ target: F, version_sha: pin }] });
  w.signCase("CASE-2026-0001", 1, { project: proj, roster: [{ bundle_id: F, version_sha: pin }] });
  const text = w.text(F);
  w.signFinding(F, { shas: [{ sha256: pin, path: "bundle.md", kind: "bundle", bytes: Buffer.byteLength(text) }] });
  const env = { PUBLISHED: bucket() };
  env.PUBLISHED.m.set(`bio/published/${pin}`, new TextEncoder().encode(text));
  return { w, env, pin, text };
}
/** @param {string} op @param {Query} q @param {{PUBLISHED?: Bucket}} env @param {DoorStub} stub */
const doorOp = (op, q, env, stub) => {
  const url = new URL(`https://plane/?op=${op}`);
  for (const [k, v] of Object.entries(q)) url.searchParams.set(k, String(v));
  return publicReadDoorOp(op, url, env, stub, HELPERS);
};
/** The door's answer, as a test reads its members: a TypeError, as reading a member of null, where it answered none.
 *  @param {string} op @param {Query} q @param {{PUBLISHED?: Bucket}} env @param {DoorStub} stub */
const door = async (op, q, env, stub) => {
  const r = await doorOp(op, q, env, stub);
  if (!r) throw new TypeError(`the door answered nothing for ${op}`);
  return r;
};
/** @param {() => Response} res */
const replying = (res) => ({ async fetch() { return res(); } });

test("R1 R10 the door's verify answers with no credential from the published store, the sha lowercased; a malformed sha is the argument refusal at 400", async () => {
  const { w, env, pin } = publishedCase();
  const r = await door("verify", { sha256: pin.toUpperCase() }, env, stubOf(w));
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { ok: true, ...w.pr.verifySha(pin) });
  const none = /** @type {VerifyAnswerRead} */ (await (await door("verify", { sha256: "0".repeat(64) }, env, stubOf(w))).json());
  assert.deepEqual([none.ok, none.published, none.matches], [true, false, []]);
  for (const bad of ["", "abc", "g".repeat(64)]) {
    const b = await door("verify", { sha256: bad }, env, stubOf(w));
    assert.equal(b.status, 400);
    assert.deepEqual(await b.json(), { ...requiredArgument("verify", "sha256", "<64 lowercase hex>"),
                                       error: "verify requires sha256=<64 lowercase hex>" });
  }
});

test("R4 R10 the door's publishedmanifest answers the whole projection wrapped as `result`, with no credential", async () => {
  const { w, env } = publishedCase();
  const r = await door("publishedmanifest", {}, env, stubOf(w));
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { ok: true, result: w.pr.publishedManifest() });
});

test("R9 R18 the door's verify, publishedmanifest and publicread answer the store's own refusal with its status and sentence, and a reply that is no answer as STORE_DID_NOT_ANSWER, with the correlation id when given", async () => {
  const refused = () => Response.json({ ok: false, reason: "BAD_JSON", detail: "the body was not JSON" }, { status: 400 });
  // fixtures-contract: store-door store-replies
  const internal = () => Response.json({ ok: false, reason: "STORE_INTERNAL_ERROR", correlation: "0f0e0d0c-0b0a-4908-8706-050403020100" }, { status: 500 });
  const stack = () => Response.json({ ok: false, error: "Error: boom\n    at Store.fetch (store.mjs:1:1)" }, { status: 500 });
  /** @type {[string, Query][]} */
  const asks = [["verify", { sha256: "a".repeat(64) }], ["publishedmanifest", {}], ["publicread", { name: "noticespublic" }]];
  for (const [op, q] of asks) {
    const r = await door(op, q, {}, replying(refused));
    assert.deepEqual([r.status, await r.json()], [400, { ok: false, reason: "BAD_JSON", detail: "the body was not JSON" }], op);
    const i = await door(op, q, {}, replying(internal));
    const ib = /** @type {RefusalRead} */ (await i.json());
    assert.deepEqual([i.status, ib.reason, ib.op, ib.correlation], [502, "STORE_DID_NOT_ANSWER", op, "0f0e0d0c-0b0a-4908-8706-050403020100"], op);
    const s = await door(op, q, {}, replying(stack));
    const text = await s.text();
    assert.equal(s.status, 502, op);
    assert.doesNotMatch(text, /boom|store\.mjs/, op);
    assert.equal("correlation" in /** @type {object} */ (JSON.parse(text)), false, op);
  }
});

test("R3 R5 the door hands publishedcase and publishedbytes to the Worker's routes; any other op is not its own and answers null", async () => {
  const { w, env, pin, text } = publishedCase();
  const c = await door("publishedcase", { id: "CASE-2026-0001" }, env, stubOf(w));
  assert.equal(c.status, 200);
  const cb = /** @type {CaseAnswerRead} */ (await c.json());
  assert.deepEqual([cb.caseId, firstOf(cb.findings, "the door's publishedcase").body.state], ["CASE-2026-0001", "published"]);
  const b = await door("publishedbytes", { sha256: pin }, env, stubOf(w));
  assert.deepEqual([b.status, await b.text()], [200, text]);
  assert.deepEqual(PUBLIC_READ_DOOR_OPS, ["verify", "publishedmanifest", "publishedlist", "publishedcase", "publishedbytes",
                                          "publicread", "docketpublic", "docketfeed", "credit"]);
  for (const op of ["caseflags", "casedocument", "instancegroup", ""])
    assert.equal(await doorOp(op, {}, env, stubOf(w)), null, op);
});

test("R2 R10 the door's publishedlist answers the published list (`cases` and `bundles`) with no credential, from the published store and never the bootstrap read", async () => {
  const { w, env } = publishedCase();
  /** @type {string[]} */
  const asked = [];
  const stub = { fetch(/** @type {Request} */ req) { asked.push(new URL(req.url).pathname); return stubOf(w).fetch(req); } };
  const r = await door("publishedlist", {}, env, stub);
  assert.equal(r.status, 200);
  const body = /** @type {ListAnswerRead} */ (await r.json());
  assert.deepEqual(body, { ok: true, ...w.read("publishedlist") });
  assert.ok(Array.isArray(body.cases) && body.cases.some((c) => c.case_id === "CASE-2026-0001"), "the case is listed");
  assert.deepEqual(asked, ["/publishedlist"]);
});
