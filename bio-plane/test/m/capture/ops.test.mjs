/* capture: the op handlers at the module's interface (ops.mjs): op=capture (R21), op=links (R27, R29, with the
   control plane's viewer stamp) and op=acquire's forward (R73, acquisition R8, K72 (8), N103). The control plane's
   envelope helpers are stand-ins; the Durable Object stub answers through the module's own routes. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { fresh, bucket, sha, receipt, register, network } from "./fixture.mjs";
import { captureOps } from "../../../src/capture/index.mjs";
import { captureObjectOp, linksOp, acquireOp, withReading, captureOp } from "../../../src/capture/ops.mjs";
import { ACQUIRE_GRADE_NOTE } from "../../../src/capture/index.mjs";

/** @import { Capture, Fields } from "../../../src/capture/index.mjs" */
/** @import { StoreRead, StorePost, CaptureStub, AcquireAnswer, Acquired, CaptureEnv } from "../../../src/capture/ops.mjs" */

/** Whether a value is an object whose fields can be read by name. @param {unknown} v @returns {v is Fields} */
const isObj = (v) => typeof v === "object" && v !== null;
/** An answer, or a field of one, that the test reads as an object; anything else fails the test. @param {unknown} v @returns {Fields} */
const obj = (v) => (isObj(v) ? v : assert.fail(`expected an object, got ${String(v)}`));
/** A reply's JSON body, read as the object each test expects. @param {Response} r */
const bodyOf = async (r) => obj(await r.json());
/** An op's answer where the test expects one of its own ops (never null, the answer for another module's op).
 *  @template T @param {T | null} v @returns {T} */
const answered = (v) => (v === null ? assert.fail("the op answered null") : v);
/** The reply an acquire answers where the test expects a reply. @template R @param {Acquired<R>} a @returns {R} */
const responseOf = (a) => (a.answer === undefined ? a.response : assert.fail("expected a reply, got the filed capture"));
/** The filed capture an acquire answers where the test expects one. @template R @param {Acquired<R>} a @returns {AcquireAnswer} */
const answerOf = (a) => (a.answer === undefined ? assert.fail("expected the filed capture, got a reply") : a.answer);

/** @param {unknown} o @param {number} [status] */
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });
/** @param {string} op @param {string} argument @param {string} shape @param {string} error */
const requiredArgument = (op, argument, shape, error) => ({ reason: "REQUIRED_ARGUMENT_MISSING", op, argument, shape, error });
/** @param {string} op @param {string} error */
const storageAbsent = (op, error) => json({ ok: false, reason: "EVIDENCE_STORAGE_NOT_CONFIGURED", op, error }, 503);
// fixtures-contract: answer-envelope door-helpers
/** @param {string} op */
const storeSilent = (op) => json({ ok: false, reason: "STORE_DID_NOT_ANSWER", op }, 502);
/* The control plane's envelope reader (index.mjs `doAnswer`), as it is handed to the ops (N247). */
/** @param {Promise<Response>} res @returns {Promise<StoreRead>} */
const doAnswer = async (res) => { /** @type {unknown} */ let out = null; try { out = await (await res).json(); } catch { out = null; }
  return out && isObj(out) && out.ok === true ? { answered: true, result: out.result } : { answered: false, result: undefined }; };
/** A stub over the module's own routes; it is also asked directly with a Request.
 *  @param {Capture} c @returns {{fetch: (req: string | Request, init?: StorePost) => Promise<Response>}} */
const stubOf = (c) => ({ async fetch(req, init) {
  const r = typeof req === "string" ? new Request(req, init) : req;
  const url = new URL(r.url);
  const body = r.method === "POST" ? JSON.parse(await r.text() || "null") : null;
  const arm = captureOps(c, url, body, c.env)[url.pathname.slice(1)];
  return json({ ok: true, result: await (arm ? arm() : assert.fail(`no route ${url.pathname}`)) });
} });
const silent = { async fetch() { return json({ ok: false }, 500); } };

test("R21: op=capture puts by digest, refuses a body hashing to anything else naming both, never rewrites, gets with 206 and a sanitised name, and answers storage absent", async () => {
  const b = bucket();
  const env = /** @type {CaptureEnv} the part this test uses: the fixture bucket's get, head and put */ ({ CAPTURES: b });
  /** @param {string} s */
  const key = (s) => `bio/captures/${s}`;
  const h = { json, storageAbsent, requiredArgument, key, storeName: "bio", cls: "member" };
  /** @param {string} method @param {string} qs @param {string | null} [body] @param {{[name: string]: string}} [headers] */
  const call = (method, qs, body, headers = {}) => captureObjectOp(new Request(`https://p/?op=capture&${qs}`, { method, headers, ...(body ? { body } : {}) }),
                                                                   new URL(`https://p/?op=capture&${qs}`), env, h);
  const bytes = "evidence bytes", d = sha(bytes);
  const bad = await bodyOf(await call("PUT", "sha256=nothex"));
  assert.equal(bad.reason, "REQUIRED_ARGUMENT_MISSING");
  assert.equal((await bodyOf(await call("PUT", `sha256=${d.toUpperCase()}`, bytes))).ok, true, "the parameter is read lowercased");
  b.held.clear();
  const wrong = await call("PUT", `sha256=${sha("other")}`, bytes);
  const w = await bodyOf(wrong);
  assert.deepEqual([wrong.status, w.reason, w.expected, w.got], [400, "INTEGRITY", sha("other"), d]);
  const first = await bodyOf(await call("PUT", `sha256=${d}`, bytes));
  assert.deepEqual([first.ok, first.existed, first.bytes], [true, false, bytes.length]);
  const put = b.calls.find((c) => c[0] === "put" && c[1] === key(d));
  if (!put) assert.fail("the put was made");
  /* what the put was told (the bucket stand-in records it unknown), read as `given.sha256` reads it */
  const given = put[2];
  assert.ok(typeof given === "object" && given !== null && "sha256" in given && given.sha256, "stored with its checksum");
  const puts = b.calls.filter((c) => c[0] === "put").length;
  const again = await bodyOf(await call("POST", `sha256=${d}`, bytes));
  assert.deepEqual([again.existed, b.calls.filter((c) => c[0] === "put").length], [true, puts], "not rewritten");
  const got = await call("GET", `sha256=${d}&dl=re port<>.pdf`);
  assert.equal(got.status, 200); assert.equal(got.headers.get("x-capture-sha256"), d);
  assert.equal(got.headers.get("content-disposition"), 'attachment; filename="re port.pdf"');
  assert.equal(await got.text(), bytes);
  assert.equal((await call("GET", `sha256=${d}`, null, { range: "bytes=0-3" })).status, 206);
  const nf = await call("GET", `sha256=${sha("none")}`);
  assert.deepEqual([nf.status, (await bodyOf(nf)).reason], [404, "EVIDENCE_NOT_HELD"]);
  const absent = await captureObjectOp(new Request("https://p/?op=capture"), new URL(`https://p/?op=capture&sha256=${d}`), {}, h);
  assert.deepEqual([absent.status, (await bodyOf(absent)).reason], [503, "EVIDENCE_STORAGE_NOT_CONFIGURED"]);
});

test("R27 R29: op=links answers what points at an address, a capture's links, and a host's navigation changes, each through the caller's viewer; silence is never an empty answer", async () => {
  const { c, s } = fresh();
  s.sql.exec(`INSERT INTO members (member_id, cover, role, status, created, updated) VALUES ('dave', 'd', 'member', 'active', 'x', 'x')`);
  register(s, "a".repeat(64), "PROJ-1", { type: "project" });
  c.recordLinks({ sourceCapture: "a".repeat(64), capturedAt: "2026-01-01T00:00:00Z", links: [{ ref: "u", address: "https://t.example/u", address_norm: "https://t.example/u" }] });
  c.recordLinks({ sourceCapture: "b".repeat(64), capturedAt: "2026-01-01T00:00:00Z", links: [{ ref: "u", address: "https://t.example/u", address_norm: "https://t.example/u" }] });
  const st = stubOf(c);
  /** @param {string} qs @param {string} viewer */
  const op = async (qs, viewer) => { const r = await linksOp(new URL(`https://p/?op=links&${qs}`), st, { json, storeSilent, doAnswer, viewer }); return { status: r.status, body: await bodyOf(r) }; };
  assert.equal((await op("address=HTTPS://T.EXAMPLE/u", "class:admin")).body.count, 2, "the address is normalised");
  assert.equal((await op("address=https://t.example/u", "member:dave")).body.count, 1);
  assert.equal((await op(`capture=${"a".repeat(64)}`, "member:dave")).body.resolved, 0);
  assert.equal((await op(`capture=${"b".repeat(64)}`, "member:dave")).body.resolved, 1);
  receipt(s, { address: "https://h.example/p", capture: "c".repeat(64), first: "2026-01-01T00:00:00Z" });
  c.recordLinks({ sourceCapture: "c".repeat(64), capturedAt: "2026-01-01T00:00:00Z",
                  links: [{ ref: "n", address: "https://h.example/n", address_norm: "https://h.example/n", chrome: true, chrome_basis: "<nav>" }] });
  assert.equal((await op("host=h.example", "member:dave")).body.observations, 1);
  const need = await op("", "member:dave");
  assert.deepEqual([need.status, need.body.reason], [400, "NEED_CAPTURE_OR_ADDRESS"]);
  const sil = await linksOp(new URL("https://p/?op=links&address=https://t.example/u"), silent, { json, storeSilent, doAnswer, viewer: "class:admin" });
  assert.equal(sil.status, 502);
});

test("R73 (acquisition R8) N103: op=acquire forwards to the service with the control plane's stamps and answers the filed capture alone: no reading, no reading inputs, no second read of the primary", async () => {
  const b = bucket();
  const f = fresh({ evidence: b, env: { INSTANCE_NAME: "i" } });
  const st = stubOf(f.c);
  const env = { CAPTURES: b };
  const net = network({ "https://a.example/t.txt": () => new Response("plain text body", { headers: { "content-type": "text/plain" } }),
                        "https://a.example/u.txt": () => new Response("other text body", { headers: { "content-type": "text/plain" } }) });
  try {
    const h = { json, storeSilent, storageAbsent, doAnswer, cls: "member", member: true, sessMember: "m1", storeName: "bio" };
    const get = await acquireOp(new Request("https://p/?op=acquire"), env, st, h);
    assert.equal(responseOf(get).status, 405);
    const none = await acquireOp(new Request("https://p/", { method: "POST", body: "{}" }), {}, st, h);
    assert.equal(responseOf(none).status, 503);
    const reads = () => b.calls.filter((c) => c[0] === "get").length;
    const r0 = reads();
    const out = await acquireOp(new Request("https://p/", { method: "POST", body: JSON.stringify({ locator: "https://a.example/t.txt" }) }), env, st, h);
    const byOp = reads() - r0;
    assert.deepEqual(Object.keys(out), ["answer"], "the op answers the filed capture and nothing for a reader");
    const filed = answerOf(out);
    assert.equal(filed.ok, true);
    assert.equal("reading" in filed.document, false, "the service does not read");
    assert.equal(filed.document.capture?.actor_class, "member", "the stamps reached the service");
    assert.equal(filed.document.capture?.sha256, sha("plain text body"));
    /* the service alone, over a capture of the same shape, reads the store exactly as often: the op adds no read */
    const r1 = reads();
    await st.fetch(new Request("http://x/acquire?cls=member&member=1&sessMember=m1&store=bio", { method: "POST", body: JSON.stringify({ locator: "https://a.example/u.txt" }) }));
    assert.equal(byOp, reads() - r1, "no second read of the primary by the op");
    const composed = withReading(filed, { reading: { found: false }, textUnits: [{ u: 1 }], textUnitsOverBound: 0 });
    assert.deepEqual(Object.keys(composed.document).slice(0, 6), ["file", "locator", "retrieved", "profile", "reading", "text_units"]);
    const refused = await acquireOp(new Request("https://p/", { method: "POST", body: JSON.stringify({ locator: "http://x" }) }), env, st, h);
    assert.equal(responseOf(refused).status, 400);
    const sil = await acquireOp(new Request("https://p/", { method: "POST", body: "{}" }), env, silent, h);
    assert.equal(responseOf(sil).status, 502);
  } finally { net.restore(); }
});

/* The legacy-index map's §4.4 plain move (K649 (7)): the door hands its op to capture's two dispatchers, which answer
   each of their ops exactly as the handler it names and null for any other, so the door routes on. */
test("R21 R27 R73 (K649 (7)): captureOp answers links, capture, archivelookup and acquire through their handlers with the door's stamps, hands an acquire's filed document to the door's reader and adds the grade note; any other op, knock included (doorbell's, T42), is null", async () => {
  const b = bucket();
  const f = fresh({ evidence: b, env: { INSTANCE_NAME: "i" } });
  const st = stubOf(f.c);
  const env = /** @type {CaptureEnv} the part this test uses: the fixture bucket's get, head and put */ ({ CAPTURES: b });
  let reached = 0;
  const store = () => { reached++; return st; };
  /** @type {Array<[unknown, boolean]>} */
  const read = [];
  const h = { json, storeSilent, doAnswer, storageAbsent, requiredArgument, cls: "member", member: true, sessMember: "m1", storeName: "bio",
              key: (/** @type {string} */ s) => `bio/captures/${s}`, viewer: "class:admin",
              /** @param {AcquireAnswer} answer @param {CaptureStub} at */
              readAcquired: async (answer, at) => { read.push([answer.document.capture?.sha256, at === st]); return { body: { ok: true, document: answer.document, read: true } }; } };
  /** @param {string} qs @param {{method?: string, body?: string}} [init] */
  const req = (qs, init) => new Request(`https://p/?${qs}`, init);
  /* not this module's: null, and the store is never reached */
  for (const op of ["knock", "attest", "governorstate", "pdfstructure", "nonsense", ""])
    assert.equal(await captureOp(op, req(`op=${op}`), new URL(`https://p/?op=${op}`), env, store, h), null, op);
  assert.equal(reached, 0);
  /* capture: the object op with the door's key and class */
  const bytes = "held bytes", d = sha(bytes);
  const put = await bodyOf(answered(await captureOp("capture", req(`op=capture&sha256=${d}`, { method: "PUT", body: bytes }), new URL(`https://p/?op=capture&sha256=${d}`), env, store, h)));
  assert.deepEqual([put.ok, put.existed, put.store, put.tokenClass], [true, false, "bio", "member"]);
  assert.ok(b.held.has(`bio/captures/${d}`), "under the door's key");
  assert.equal(reached, 0, "the object op asks no store");
  /* links: the door's viewer reaches the read */
  f.c.recordLinks({ sourceCapture: "a".repeat(64), capturedAt: "2026-01-01T00:00:00Z", links: [{ ref: "u", address: "https://t.example/u", address_norm: "https://t.example/u" }] });
  const links = await bodyOf(answered(await captureOp("links", req("op=links&address=https://t.example/u"), new URL("https://p/?op=links&address=https://t.example/u"), env, store, h)));
  assert.deepEqual([links.ok, links.count], [true, 1]);
  /* archivelookup: forwarded to the service */
  const al = answered(await captureOp("archivelookup", req("op=archivelookup", { method: "POST", body: JSON.stringify({ address: "https://t.example/d" }) }),
                             new URL("https://p/?op=archivelookup"), env, store, h));
  assert.notEqual(al.status, 502, "the store answered");
  /* acquire: filed by the service, read by the door's reader over the same store, the note added */
  const net = network({ "https://a.example/t.txt": () => new Response("plain text body", { headers: { "content-type": "text/plain" } }) });
  try {
    const r = answered(await captureOp("acquire", req("op=acquire", { method: "POST", body: JSON.stringify({ locator: "https://a.example/t.txt" }) }),
                              new URL("https://p/?op=acquire"), env, store, h));
    const body = await bodyOf(r);
    assert.equal(r.status, 200);
    assert.deepEqual([body.read, body.note, obj(obj(body.document).capture).actor], [true, ACQUIRE_GRADE_NOTE, "m1"]);
    assert.deepEqual(read, [[sha("plain text body"), true]], "the reader was handed the filed capture and the op's store");
    /* a refusal from the service answers as the handler does, and no reader is asked */
    const refused = answered(await captureOp("acquire", req("op=acquire", { method: "POST", body: JSON.stringify({ locator: "http://x" }) }),
                                    new URL("https://p/?op=acquire"), env, store, h));
    assert.equal(refused.status, 400);
    assert.equal(read.length, 1);
    /* the reader's own refusal is the answer */
    const own = answered(await captureOp("acquire", req("op=acquire", { method: "POST", body: JSON.stringify({ locator: "https://a.example/t.txt" }) }),
                                new URL("https://p/?op=acquire"), env, store, { ...h, readAcquired: async () => ({ response: json({ ok: false, reason: "READ_REFUSED" }, 409) }) }));
    assert.deepEqual([own.status, (await bodyOf(own)).reason], [409, "READ_REFUSED"]);

  } finally { net.restore(); }
});
